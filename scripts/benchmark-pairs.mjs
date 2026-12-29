#!/usr/bin/env node
/**
 * Template A two-sided benchmark sampler for the OpenOrange `man` model pool.
 *
 * One fixed prompt set (data/benchmarks/prompt-set-v1.json, 30 prompts) is sent
 * to both sides of each priority pair over an OpenAI-compatible
 * `/chat/completions` endpoint. Each pair writes:
 *   data/benchmarks/<slug>.csv          raw per-row measurements (resumable)
 *   data/benchmarks/<slug>.summary.json per-side TTFT p50/p95, mean tokens/s, error rate
 *
 * Safety rules:
 * - Config comes from the environment only:
 *     OPENORANGE_API_KEY, OPENORANGE_BASE_URL (default https://man.openorange.cloud/v1),
 *     OPENORANGE_MODELS_A / OPENORANGE_MODELS_B (comma separated; optional `family=model` tags)
 * - The key is never printed, persisted or written into a CSV; logs say `key=redacted`
 *   and error text is scrubbed before it reaches disk.
 * - `--dry-run` makes zero network requests and produces deterministic sample rows.
 * - A 5xx / 503 response or a body containing "degraded" / "No capacity" marks the
 *   whole run as skipped (exit code 2) and writes no error rows.
 * - Resume: rows already present with status=ok are skipped on the next run.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const REPO_ROOT = path.resolve(__dirname, '..');

export const DEFAULT_BASE_URL = 'https://man.openorange.cloud/v1';
export const DEFAULT_DATA_DIR = path.join(REPO_ROOT, 'data', 'benchmarks');
export const DEFAULT_PROMPT_SET = path.join(DEFAULT_DATA_DIR, 'prompt-set-v1.json');
export const DEFAULT_MAX_TOKENS = 800;
export const SUMMARY_SCHEMA_VERSION = 'benchmark-pair-summary-v1';

export const CSV_COLUMNS = [
  'prompt_id',
  'category',
  'side',
  'model',
  'ttft_ms',
  'total_ms',
  'output_tokens',
  'tokens_per_sec',
  'status',
  'error',
  'checked_at',
  'tokens_estimated',
];

/** Priority pairs for Template A. Side A is the left family, side B the right family. */
export const PAIRS = [
  { slug: 'chatgpt-vs-claude', sideA: 'chatgpt', sideB: 'claude' },
  { slug: 'claude-vs-gemini', sideA: 'claude', sideB: 'gemini' },
  { slug: 'claude-vs-deepseek', sideA: 'claude', sideB: 'deepseek' },
  { slug: 'chatgpt-vs-gemini', sideA: 'chatgpt', sideB: 'gemini' },
];

export const EXPECTED_CATEGORY_COUNTS = {
  summary: 8,
  code: 8,
  'long-form': 7,
  structured: 7,
};

/* ------------------------------------------------------------------ */
/* small helpers                                                       */
/* ------------------------------------------------------------------ */

export function redactText(text, secret) {
  let out = String(text ?? '');
  if (secret && String(secret).length > 0) {
    out = out.split(String(secret)).join('redacted');
  }
  return out;
}

function toNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function round(n, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(n * factor) / factor;
}

function hashInt(input) {
  return crypto.createHash('sha256').update(String(input)).digest().readUInt32BE(0);
}

/* ------------------------------------------------------------------ */
/* CSV                                                                 */
/* ------------------------------------------------------------------ */

function csvEscape(value) {
  const s = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function parseCsv(text) {
  const src = String(text ?? '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const pushRow = () => {
    row.push(field);
    field = '';
    if (row.length > 1 || row[0] !== '') rows.push(row);
    row = [];
  };
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      pushRow();
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) pushRow();
  return rows;
}

export function rowsToObjects(table) {
  if (!Array.isArray(table) || table.length === 0) return [];
  const header = table[0].map((h) => String(h).trim());
  return table.slice(1).map((cells) => {
    const obj = {};
    header.forEach((key, idx) => {
      obj[key] = cells[idx] ?? '';
    });
    return obj;
  });
}

export function toCsv(rows) {
  const lines = [CSV_COLUMNS.join(',')];
  for (const row of rows) {
    lines.push(CSV_COLUMNS.map((col) => csvEscape(row[col] ?? '')).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function readCsvRows(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const table = parseCsv(fs.readFileSync(filePath, 'utf-8'));
  if (table.length === 0) return [];
  const header = table[0].map((h) => String(h).trim());
  for (const required of ['prompt_id', 'side', 'status']) {
    if (!header.includes(required)) {
      throw new Error(`Existing CSV ${path.basename(filePath)} is missing column "${required}"`);
    }
  }
  return rowsToObjects(table);
}

function writeFileAtomic(filePath, content) {
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, content, 'utf-8');
  fs.renameSync(tmp, filePath);
}

/* ------------------------------------------------------------------ */
/* stats                                                               */
/* ------------------------------------------------------------------ */

/** Linear-interpolation percentile (R-7 / numpy default). Returns null for empty input. */
export function percentile(values, p) {
  const nums = (Array.isArray(values) ? values : [])
    .map((v) => toNumber(v))
    .filter((v) => v !== null)
    .sort((a, b) => a - b);
  if (nums.length === 0) return null;
  if (nums.length === 1) return round(nums[0], 2);
  const idx = (nums.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const value = nums[lo] + (nums[hi] - nums[lo]) * (idx - lo);
  return round(value, 2);
}

export function mean(values) {
  const nums = (Array.isArray(values) ? values : []).map((v) => toNumber(v)).filter((v) => v !== null);
  if (nums.length === 0) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

export function summarizeSide(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const okRows = list.filter((r) => r.status === 'ok');
  const errorRows = list.filter((r) => r.status === 'error');
  const skippedRows = list.filter((r) => r.status === 'skipped');
  const attempts = okRows.length + errorRows.length;
  const ttfts = okRows.map((r) => toNumber(r.ttft_ms)).filter((v) => v !== null);
  const tps = okRows.map((r) => toNumber(r.tokens_per_sec)).filter((v) => v !== null);
  return {
    rows: list.length,
    ok: okRows.length,
    error: errorRows.length,
    skipped: skippedRows.length,
    error_rate: attempts > 0 ? round(errorRows.length / attempts, 4) : 0,
    ttft_ms_p50: percentile(ttfts, 0.5),
    ttft_ms_p95: percentile(ttfts, 0.95),
    tokens_per_sec_mean: tps.length > 0 ? round(mean(tps), 2) : null,
    estimated_token_rows: okRows.filter((r) => String(r.tokens_estimated).toLowerCase() === 'true').length,
  };
}

function latestModel(rows) {
  const withModel = rows.filter((r) => r.model);
  if (withModel.length === 0) return null;
  return String(withModel[withModel.length - 1].model);
}

export function summarizePair({
  slug,
  sideA,
  sideB,
  modelA = null,
  modelB = null,
  rows = [],
  promptIds = [],
  promptSetId = 'prompt-set-v1',
  promptCount = promptIds.length,
  dryRun = false,
  generatedAt = new Date().toISOString(),
}) {
  const rowsA = rows.filter((r) => r.side === 'A');
  const rowsB = rows.filter((r) => r.side === 'B');
  const a = {
    family: sideA,
    model: modelA ?? latestModel(rowsA),
    ...summarizeSide(rowsA),
  };
  const b = {
    family: sideB,
    model: modelB ?? latestModel(rowsB),
    ...summarizeSide(rowsB),
  };
  const okA = new Set(rowsA.filter((r) => r.status === 'ok').map((r) => r.prompt_id));
  const okB = new Set(rowsB.filter((r) => r.status === 'ok').map((r) => r.prompt_id));
  const both = promptIds.filter((id) => okA.has(id) && okB.has(id)).length;
  return {
    schema_version: SUMMARY_SCHEMA_VERSION,
    slug,
    prompt_set_id: promptSetId,
    prompt_count: promptCount,
    generated_at: generatedAt,
    dry_run: Boolean(dryRun),
    models: { A: a.model, B: b.model },
    sides: { A: a, B: b },
    prompts_ok_both_sides: both,
    complete: promptIds.length > 0 && both === promptIds.length,
  };
}

/* ------------------------------------------------------------------ */
/* prompt set + model config                                           */
/* ------------------------------------------------------------------ */

export function validatePromptSet(doc) {
  if (!doc || typeof doc !== 'object') throw new Error('prompt set must be a JSON object');
  if (!Array.isArray(doc.prompts)) throw new Error('prompt set is missing a prompts array');
  if (doc.prompts.length !== 30) {
    throw new Error(`prompt set must contain exactly 30 prompts, got ${doc.prompts.length}`);
  }
  const seen = new Set();
  const counts = {};
  for (const prompt of doc.prompts) {
    if (!prompt || typeof prompt.id !== 'string' || prompt.id.trim() === '') {
      throw new Error('every prompt needs a non-empty string id');
    }
    if (seen.has(prompt.id)) throw new Error(`duplicate prompt id: ${prompt.id}`);
    seen.add(prompt.id);
    if (typeof prompt.category !== 'string' || prompt.category.trim() === '') {
      throw new Error(`prompt ${prompt.id} is missing a category`);
    }
    if (typeof prompt.prompt !== 'string' || prompt.prompt.trim() === '') {
      throw new Error(`prompt ${prompt.id} is missing prompt text`);
    }
    counts[prompt.category] = (counts[prompt.category] || 0) + 1;
  }
  for (const [category, expected] of Object.entries(EXPECTED_CATEGORY_COUNTS)) {
    const actual = counts[category] || 0;
    if (actual !== expected) {
      throw new Error(`prompt category "${category}" must have ${expected} prompts, got ${actual}`);
    }
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  if (total !== 30) throw new Error(`prompt set must have 30 prompts in total, got ${total}`);
  return { counts, total };
}

/**
 * Parse a comma-separated model list. Each entry is either `model` or `family=model`
 * (e.g. `chatgpt=gpt-5.1,claude=claude-sonnet-4-5`). Only `=` is treated as the
 * family delimiter so model ids that contain `:` or `/` stay intact.
 */
export function parseModelList(raw) {
  return String(raw ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const idx = entry.indexOf('=');
      if (idx > 0) {
        const family = entry.slice(0, idx).trim().toLowerCase();
        const model = entry.slice(idx + 1).trim();
        if (family && model) return { family, model };
      }
      return { family: null, model: entry };
    });
}

export function resolveModelForFamily(entries, family) {
  const list = Array.isArray(entries) ? entries : [];
  const tagged = list.find((e) => e.family === family);
  if (tagged) return tagged.model;
  const untagged = list.find((e) => !e.family);
  return untagged ? untagged.model : null;
}

/* ------------------------------------------------------------------ */
/* health + streaming                                                  */
/* ------------------------------------------------------------------ */

export function isDegradedResponse(status, text) {
  const code = Number(status);
  if (Number.isFinite(code) && code >= 500) return true;
  const lower = String(text ?? '').toLowerCase();
  return lower.includes('degraded') || lower.includes('no capacity');
}

export function estimateTokens(text) {
  const chars = String(text ?? '').length;
  if (chars === 0) return 0;
  return Math.max(1, Math.round(chars / 4));
}

async function safeText(res) {
  try {
    return await res.text();
  } catch {
    return '';
  }
}

/** GET {baseUrl}/models. Returns { status: 'ok'|'skipped'|'error', httpStatus, reason }. */
export async function checkHealth({ baseUrl, apiKey, fetchImpl = fetch }) {
  const url = `${String(baseUrl).replace(/\/+$/, '')}/models`;
  let res;
  try {
    res = await fetchImpl(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
    });
  } catch (error) {
    return {
      status: 'error',
      httpStatus: null,
      reason: `network error: ${redactText(error?.message || String(error), apiKey)}`,
    };
  }
  const text = await safeText(res);
  if (isDegradedResponse(res.status, text)) {
    return {
      status: 'skipped',
      httpStatus: res.status,
      reason: `degraded upstream (HTTP ${res.status})`,
    };
  }
  if (res.status === 404 || res.status === 405) {
    return { status: 'ok', httpStatus: res.status, reason: 'models endpoint unavailable; relying on first completion request' };
  }
  if (!res.ok) {
    return {
      status: 'error',
      httpStatus: res.status,
      reason: `HTTP ${res.status}: ${redactText(String(text).slice(0, 200), apiKey)}`,
    };
  }
  return { status: 'ok', httpStatus: res.status, reason: '' };
}

/**
 * One streaming /chat/completions call.
 * Returns { ok, degraded, httpStatus, ttftMs, totalMs, outputTokens, tokensEstimated, tokensPerSec, error }.
 */
export async function streamChatCompletion({
  baseUrl,
  apiKey,
  model,
  prompt,
  maxTokens = DEFAULT_MAX_TOKENS,
  fetchImpl = fetch,
}) {
  const url = `${String(baseUrl).replace(/\/+$/, '')}/chat/completions`;
  const started = performance.now();
  let res;
  try {
    res = await fetchImpl(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        stream: true,
        stream_options: { include_usage: true },
        max_tokens: maxTokens,
        temperature: 0,
      }),
    });
  } catch (error) {
    return {
      ok: false,
      degraded: false,
      httpStatus: null,
      error: `network error: ${redactText(error?.message || String(error), apiKey)}`,
    };
  }
  if (!res.ok) {
    const text = await safeText(res);
    return {
      ok: false,
      degraded: isDegradedResponse(res.status, text),
      httpStatus: res.status,
      error: `HTTP ${res.status}${text ? `: ${redactText(String(text).slice(0, 200), apiKey)}` : ''}`,
    };
  }

  let ttftMs = null;
  let totalMs = null;
  let outputTokens = null;
  let tokensEstimated = false;
  let outputText = '';
  const contentType = String(res.headers?.get?.('content-type') || '').toLowerCase();

  if (contentType.includes('application/json')) {
    const data = await res.json();
    totalMs = performance.now() - started;
    ttftMs = totalMs;
    const choice = data?.choices?.[0];
    const content = choice?.message?.content ?? choice?.delta?.content ?? choice?.text ?? '';
    outputText = typeof content === 'string' ? content : JSON.stringify(content ?? '');
    const usageTokens = toNumber(data?.usage?.completion_tokens);
    if (usageTokens !== null && usageTokens > 0) {
      outputTokens = Math.round(usageTokens);
    } else {
      outputTokens = estimateTokens(outputText);
      tokensEstimated = true;
    }
  } else {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    const handleLine = (line) => {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) return;
      const payload = trimmed.slice(5).trim();
      if (!payload || payload === '[DONE]') return;
      let json;
      try {
        json = JSON.parse(payload);
      } catch {
        return;
      }
      const usageTokens = toNumber(json?.usage?.completion_tokens);
      if (usageTokens !== null && usageTokens > 0) outputTokens = Math.round(usageTokens);
      const choice = json?.choices?.[0];
      const delta = choice?.delta ?? choice?.message;
      let piece = '';
      if (typeof delta?.content === 'string') piece = delta.content;
      else if (typeof delta?.reasoning_content === 'string') piece = delta.reasoning_content;
      if (piece) {
        if (ttftMs === null) ttftMs = performance.now() - started;
        outputText += piece;
      }
    };
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 1);
        handleLine(line);
      }
    }
    if (buffer.trim()) handleLine(buffer);
    totalMs = performance.now() - started;
    if (ttftMs === null) ttftMs = totalMs;
    if (outputTokens === null) {
      outputTokens = estimateTokens(outputText);
      tokensEstimated = true;
    }
  }

  if (!outputTokens || outputTokens <= 0) {
    return { ok: false, degraded: false, httpStatus: res.status, error: 'empty completion' };
  }
  const generationMs = totalMs - ttftMs;
  const tokensPerSec = generationMs > 0 ? outputTokens / (generationMs / 1000) : outputTokens / (totalMs / 1000);
  return {
    ok: true,
    degraded: false,
    httpStatus: res.status,
    // Keep sub-millisecond precision: rounding to an integer turned a fast
    // stub/local response into 0ms and broke the TTFT > 0 contract.
    ttftMs: round(ttftMs, 2),
    totalMs: round(totalMs, 2),
    outputTokens,
    tokensEstimated,
    tokensPerSec: round(tokensPerSec, 2),
    error: '',
  };
}

/* ------------------------------------------------------------------ */
/* dry-run simulation                                                  */
/* ------------------------------------------------------------------ */

const SIM_BASE_TTFT = { summary: 260, code: 380, 'long-form': 520, structured: 320 };
const SIM_TOKENS = {
  summary: [140, 260],
  code: [220, 520],
  'long-form': [600, 1100],
  structured: [180, 360],
};

/** Deterministic synthetic row so dry-run output and tests are reproducible. */
export function simulateRow({ slug, prompt, side, model, checkedAt = new Date().toISOString() }) {
  const seed = `${slug}|${prompt.id}|${side}`;
  const h = hashInt(seed);
  const hLatency = hashInt(`${seed}|latency`);
  const hUsage = hashInt(`${seed}|usage`);
  if (h % 37 === 0) {
    return {
      prompt_id: prompt.id,
      category: prompt.category,
      side,
      model,
      ttft_ms: '',
      total_ms: '',
      output_tokens: '',
      tokens_per_sec: '',
      status: 'error',
      error: 'simulated: HTTP 429 rate_limit_exceeded',
      checked_at: checkedAt,
      tokens_estimated: 'false',
    };
  }
  const baseTtft = SIM_BASE_TTFT[prompt.category] ?? 300;
  const ttft = baseTtft + (hLatency % 420);
  const [minTokens, maxTokens] = SIM_TOKENS[prompt.category] ?? [180, 420];
  const tokens = minTokens + (hUsage % (maxTokens - minTokens + 1));
  const tps = round(32 + (hUsage % 5800) / 100, 2);
  const total = Math.round(ttft + (tokens / tps) * 1000);
  const estimated = h % 9 === 0;
  return {
    prompt_id: prompt.id,
    category: prompt.category,
    side,
    model,
    ttft_ms: ttft,
    total_ms: total,
    output_tokens: tokens,
    tokens_per_sec: tps,
    status: 'ok',
    error: '',
    checked_at: checkedAt,
    tokens_estimated: estimated ? 'true' : 'false',
  };
}

/* ------------------------------------------------------------------ */
/* runner                                                              */
/* ------------------------------------------------------------------ */

function sortRows(rows, prompts) {
  const order = new Map(prompts.map((p, i) => [p.id, i]));
  return rows.slice().sort((a, b) => {
    const ai = order.has(a.prompt_id) ? order.get(a.prompt_id) : Number.MAX_SAFE_INTEGER;
    const bi = order.has(b.prompt_id) ? order.get(b.prompt_id) : Number.MAX_SAFE_INTEGER;
    if (ai !== bi) return ai - bi;
    if (a.prompt_id !== b.prompt_id) return String(a.prompt_id).localeCompare(String(b.prompt_id));
    if (a.side !== b.side) return a.side === 'A' ? -1 : 1;
    return 0;
  });
}

/** Resolve `--pair`: either a known PAIRS slug, or an ad-hoc `slug:familyA:familyB` spec. */
export function resolvePairSelection(pairSlug) {
  if (!pairSlug) return PAIRS;
  const known = PAIRS.filter((p) => p.slug === pairSlug);
  if (known.length > 0) return known;
  if (String(pairSlug).includes(':')) {
    const [slug, sideA, sideB] = String(pairSlug).split(':').map((v) => v.trim());
    if (slug && sideA && sideB) return [{ slug, sideA, sideB }];
  }
  return [];
}
/**
 * Run the benchmark. Never calls fetch in dry-run mode.
 * Returns { exitCode, skipped, results: [{ slug, csvPath, summaryPath, summary }] }.
 */
export async function runBenchmark(options = {}) {
  const {
    dryRun = false,
    pairSlug = null,
    limit = null,
    outDir = DEFAULT_DATA_DIR,
    promptSetPath = DEFAULT_PROMPT_SET,
    env = process.env,
    log = (line) => console.info(line),
    fetchImpl = fetch,
    now = () => new Date(),
    maxTokens = DEFAULT_MAX_TOKENS,
  } = options;

  const apiKey = String(env.OPENORANGE_API_KEY ?? '');
  const baseUrl = String(env.OPENORANGE_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const modelsA = parseModelList(env.OPENORANGE_MODELS_A);
  const modelsB = parseModelList(env.OPENORANGE_MODELS_B);
  const safeLog = (line) => log(redactText(String(line), apiKey));

  if (!dryRun && !apiKey) {
    throw new Error('OPENORANGE_API_KEY is required unless --dry-run is set (key=redacted)');
  }

  const promptSet = JSON.parse(fs.readFileSync(promptSetPath, 'utf-8'));
  validatePromptSet(promptSet);
  const allPrompts = promptSet.prompts;
  if (limit !== null && limit !== undefined) {
    if (!Number.isInteger(limit) || limit <= 0) {
      throw new Error(`--limit must be a positive integer, got ${limit}`);
    }
  }
  const prompts = limit ? allPrompts.slice(0, limit) : allPrompts;
  const selectedPairs = pairSlug ? resolvePairSelection(pairSlug) : PAIRS;
  if (selectedPairs.length === 0) {
    throw new Error(`unknown pair "${pairSlug}". Known pairs: ${PAIRS.map((p) => p.slug).join(', ')}`);
  }

  fs.mkdirSync(outDir, { recursive: true });
  safeLog(
    `benchmark config key=redacted base_url=${baseUrl} dry_run=${dryRun} pairs=${selectedPairs
      .map((p) => p.slug)
      .join(',')} limit=${limit ?? 'all'}`
  );

  if (!dryRun) {
    const health = await checkHealth({ baseUrl, apiKey, fetchImpl });
    if (health.status === 'skipped') {
      safeLog(`benchmark health status=skipped http=${health.httpStatus ?? 'none'} reason=degraded exit_code=2 key=redacted`);
      return { exitCode: 2, skipped: true, reason: health.reason, results: [] };
    }
    if (health.status === 'error') {
      safeLog(`benchmark health status=error http=${health.httpStatus ?? 'none'} reason=${health.reason} key=redacted`);
      return { exitCode: 1, skipped: false, reason: health.reason, results: [] };
    }
    safeLog(`benchmark health status=ok http=${health.httpStatus ?? 'none'} key=redacted`);
  } else {
    safeLog('benchmark health status=skipped reason=dry-run key=redacted');
  }

  const results = [];
  for (const pair of selectedPairs) {
    const modelA = resolveModelForFamily(modelsA, pair.sideA) || (dryRun ? `dry-${pair.sideA}` : null);
    const modelB = resolveModelForFamily(modelsB, pair.sideB) || (dryRun ? `dry-${pair.sideB}` : null);
    if (!modelA || !modelB) {
      throw new Error(
        `missing model for pair ${pair.slug}: set OPENORANGE_MODELS_A / OPENORANGE_MODELS_B ` +
          `(e.g. ${pair.sideA}=<model> and ${pair.sideB}=<model>)`
      );
    }
    safeLog(
      `benchmark pair=${pair.slug} model_a=${modelA} model_b=${modelB} prompt_set=${promptSet.id ?? 'prompt-set-v1'} prompts=${prompts.length} key=redacted`
    );

    const csvPath = path.join(outDir, `${pair.slug}.csv`);
    const summaryPath = path.join(outDir, `${pair.slug}.summary.json`);
    const existing = readCsvRows(csvPath);
    const rowMap = new Map(existing.map((r) => [`${r.prompt_id}|${r.side}`, r]));
    const okKeys = new Set(existing.filter((r) => r.status === 'ok').map((r) => `${r.prompt_id}|${r.side}`));

    const tasks = [];
    for (const prompt of prompts) {
      for (const [side, family, model] of [
        ['A', pair.sideA, modelA],
        ['B', pair.sideB, modelB],
      ]) {
        const key = `${prompt.id}|${side}`;
        if (okKeys.has(key)) continue;
        tasks.push({ prompt, side, family, model, key });
      }
    }
    const resumeSkipped = prompts.length * 2 - tasks.length;
    safeLog(`benchmark resume pair=${pair.slug} resume_skipped=${resumeSkipped} attempted=${tasks.length}`);

    let interrupted = false;
    let attempted = 0;
    for (const task of tasks) {
      attempted += 1;
      let row;
      if (dryRun) {
        row = simulateRow({
          slug: pair.slug,
          prompt: task.prompt,
          side: task.side,
          model: task.model,
          checkedAt: now().toISOString(),
        });
      } else {
        const result = await streamChatCompletion({
          baseUrl,
          apiKey,
          model: task.model,
          prompt: task.prompt.prompt,
          maxTokens,
          fetchImpl,
        });
        if (result.degraded) {
          safeLog(
            `benchmark skipped pair=${pair.slug} prompt=${task.prompt.id} side=${task.side} http=${result.httpStatus ?? 'none'} reason=degraded exit_code=2 key=redacted`
          );
          interrupted = true;
          break;
        }
        const checkedAt = now().toISOString();
        if (result.ok) {
          row = {
            prompt_id: task.prompt.id,
            category: task.prompt.category,
            side: task.side,
            model: task.model,
            ttft_ms: result.ttftMs,
            total_ms: result.totalMs,
            output_tokens: result.outputTokens,
            tokens_per_sec: result.tokensPerSec,
            status: 'ok',
            error: '',
            checked_at: checkedAt,
            tokens_estimated: result.tokensEstimated ? 'true' : 'false',
          };
        } else {
          row = {
            prompt_id: task.prompt.id,
            category: task.prompt.category,
            side: task.side,
            model: task.model,
            ttft_ms: '',
            total_ms: '',
            output_tokens: '',
            tokens_per_sec: '',
            status: 'error',
            error: redactText(result.error || 'unknown error', apiKey),
            checked_at: checkedAt,
            tokens_estimated: 'false',
          };
        }
      }
      rowMap.set(task.key, row);
      writeFileAtomic(csvPath, toCsv(sortRows([...rowMap.values()], allPrompts)));
      safeLog(
        `benchmark row pair=${pair.slug} prompt=${task.prompt.id} side=${task.side} model=${task.model} status=${row.status} ` +
          `ttft_ms=${row.ttft_ms === '' ? 'na' : row.ttft_ms} total_ms=${row.total_ms === '' ? 'na' : row.total_ms} ` +
          `tokens=${row.output_tokens === '' ? 'na' : row.output_tokens} tokens_per_sec=${
            row.tokens_per_sec === '' ? 'na' : row.tokens_per_sec
          } estimated=${row.tokens_estimated}${dryRun ? ' dry_run=true' : ''}`
      );
    }

    if (interrupted) {
      return { exitCode: 2, skipped: true, reason: 'degraded upstream mid-run', results };
    }

    const finalRows = sortRows([...rowMap.values()], allPrompts);
    if (finalRows.length > 0) writeFileAtomic(csvPath, toCsv(finalRows));

    const summary = summarizePair({
      slug: pair.slug,
      sideA: pair.sideA,
      sideB: pair.sideB,
      modelA,
      modelB,
      rows: finalRows,
      promptIds: allPrompts.map((p) => p.id),
      promptSetId: promptSet.id ?? 'prompt-set-v1',
      promptCount: allPrompts.length,
      dryRun,
      generatedAt: now().toISOString(),
    });
    writeFileAtomic(summaryPath, `${JSON.stringify(summary, null, 2)}\n`);
    safeLog(
      `benchmark summary pair=${pair.slug} rows=${finalRows.length} a_ok=${summary.sides.A.ok} a_err=${summary.sides.A.error} ` +
        `b_ok=${summary.sides.B.ok} b_err=${summary.sides.B.error} a_p50=${summary.sides.A.ttft_ms_p50 ?? 'na'} ` +
        `b_p50=${summary.sides.B.ttft_ms_p50 ?? 'na'} complete=${summary.complete} attempted=${attempted} dry_run=${dryRun}`
    );
    results.push({ slug: pair.slug, csvPath, summaryPath, summary, attempted });
  }

  return { exitCode: 0, skipped: false, results };
}

/* ------------------------------------------------------------------ */
/* CLI                                                                 */
/* ------------------------------------------------------------------ */

export function parseArgs(argv) {
  const args = { dryRun: false, pair: null, limit: null, outDir: null, promptSet: null, help: false };
  const list = Array.isArray(argv) ? argv : [];
  for (let i = 0; i < list.length; i += 1) {
    const token = list[i];
    const readValue = (name) => {
      if (token.includes('=')) return token.slice(token.indexOf('=') + 1);
      const next = list[i + 1];
      if (next === undefined || next.startsWith('--')) throw new Error(`--${name} requires a value`);
      i += 1;
      return next;
    };
    if (token === '--dry-run') args.dryRun = true;
    else if (token === '--help' || token === '-h') args.help = true;
    else if (token === '--pair' || token.startsWith('--pair=')) args.pair = readValue('pair');
    else if (token === '--limit' || token.startsWith('--limit=')) {
      const raw = readValue('limit');
      const n = Number(raw);
      if (!Number.isInteger(n) || n <= 0) throw new Error(`--limit must be a positive integer, got "${raw}"`);
      args.limit = n;
    } else if (token === '--out-dir' || token.startsWith('--out-dir=')) args.outDir = readValue('out-dir');
    else if (token === '--prompt-set' || token.startsWith('--prompt-set=')) args.promptSet = readValue('prompt-set');
    else throw new Error(`unknown argument: ${token}`);
  }
  return args;
}

const USAGE = `Usage: node scripts/benchmark-pairs.mjs [options]

Options:
  --dry-run             Simulate rows locally (no network requests)
  --pair <slug>         Run one pair: ${PAIRS.map((p) => p.slug).join(', ')}
                        or ad-hoc spec slug:familyA:familyB (e.g. claude-vs-openai-luna:claude:openai-luna)
  --limit <N>           Only run the first N prompts (debugging)
  --out-dir <dir>       Output directory (default: data/benchmarks)
  --prompt-set <file>   Prompt set JSON (default: data/benchmarks/prompt-set-v1.json)
  -h, --help            Show this help

Environment:
  OPENORANGE_API_KEY    Required for real runs; never logged or written to disk
  OPENORANGE_BASE_URL   Default: ${DEFAULT_BASE_URL}
  OPENORANGE_MODELS_A   Comma-separated side A models, optional family=model tags
  OPENORANGE_MODELS_B   Comma-separated side B models, optional family=model tags

Exit codes: 0 = done, 1 = config/request error, 2 = upstream degraded (run skipped)`;

async function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`benchmark ERROR ${error?.message || error}`);
    process.exitCode = 1;
    return;
  }
  if (args.help) {
    console.info(USAGE);
    return;
  }
  try {
    const result = await runBenchmark({
      dryRun: args.dryRun,
      pairSlug: args.pair,
      limit: args.limit,
      outDir: args.outDir ? path.resolve(args.outDir) : DEFAULT_DATA_DIR,
      promptSetPath: args.promptSet ? path.resolve(args.promptSet) : DEFAULT_PROMPT_SET,
      env: process.env,
    });
    process.exitCode = result.exitCode;
    if (result.skipped) {
      console.info(`benchmark run skipped reason=${result.reason || 'degraded'} exit_code=2 key=redacted`);
    }
  } catch (error) {
    console.error(`benchmark ERROR ${redactText(error?.message || error, process.env.OPENORANGE_API_KEY)}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  await main();
}
