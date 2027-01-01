#!/usr/bin/env node
// DeepSeek API pipeline assist — backend-only draft generator.
//
// Boundaries (see docs/DEEPSEEK_PIPELINE.md):
// - Never imported by the site build, pages, components or public/ assets.
// - The API key is only ever read from the environment variable DEEPSEEK_API_KEY
//   (a GitHub Actions secret filled by the repository owner).
// - Logs never contain the key, Authorization headers, request bodies or raw
//   response bodies: only run_id / model / calls / prompt_tokens /
//   completion_tokens / status / duration_ms.
// - Missing key, 401, 402, 429, 5xx, timeouts and network errors degrade
//   gracefully to a "skipped" or "error" result file; exit 0 by default
//   (pass --strict to exit 1 when the run is not fully "ok").
//
// Zero new npm dependencies: plain Node ESM with the built-in fetch.

import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const DEFAULT_BASE_URL = 'https://api.deepseek.com';
export const DEFAULT_MODEL = 'deepseek-flash';
export const DEFAULT_TIMEOUT_MS = 60000;
export const DEFAULT_OUTPUT_PATH = 'pipeline-out/deepseek-assist-result.json';
export const DEFAULT_RETRY_BASE_MS = 1000;
export const MAX_RETRIES = 1;
export const REDACTED = '[REDACTED]';

const SCRIPT_PATH = fileURLToPath(import.meta.url);

/** Mask any secret-looking text. Never pass secrets through unredacted. */
export function redact(value, secrets = []) {
  let text = String(value ?? '');
  for (const secret of secrets) {
    if (typeof secret === 'string' && secret.length >= 6) {
      text = text.split(secret).join(REDACTED);
    }
  }
  text = text.replace(/sk-[A-Za-z0-9_-]{8,}/g, REDACTED);
  text = text.replace(/Bearer\s+[A-Za-z0-9._-]{8,}/gi, `Bearer ${REDACTED}`);
  return text;
}

function parseIntEnv(raw, name, fallback, errors) {
  if (raw === undefined || raw === null) return fallback;
  const text = String(raw).trim();
  if (text === '') return fallback;
  if (!/^\d+$/.test(text)) {
    errors.push(`${name} 必须是正整数（已忽略该值）`);
    return fallback;
  }
  const value = Number(text);
  if (!Number.isSafeInteger(value) || value <= 0) {
    errors.push(`${name} 必须是正整数（已忽略该值）`);
    return fallback;
  }
  return value;
}

/** Read configuration from env. Returns { config, errors }; errors never include secret values. */
export function loadConfig(env = process.env) {
  const errors = [];
  const apiKey = String(env.DEEPSEEK_API_KEY ?? '').trim();
  const hasKey = apiKey.length > 0;

  let baseUrl = String(env.DEEPSEEK_BASE_URL ?? '').trim() || DEFAULT_BASE_URL;
  baseUrl = baseUrl.replace(/\/+$/, '');
  try {
    const parsed = new URL(baseUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      errors.push('DEEPSEEK_BASE_URL 必须是 http(s) URL');
    }
  } catch {
    errors.push('DEEPSEEK_BASE_URL 不是合法 URL');
  }

  const model = String(env.DEEPSEEK_MODEL ?? '').trim() || DEFAULT_MODEL;
  const timeoutMs = parseIntEnv(env.DEEPSEEK_TIMEOUT_MS, 'DEEPSEEK_TIMEOUT_MS', DEFAULT_TIMEOUT_MS, errors);
  // No hard-coded application cap by default (owner decision 2027-01-02);
  // optional env vars can still impose one per run.
  const maxRequests = parseIntEnv(env.DEEPSEEK_MAX_REQUESTS, 'DEEPSEEK_MAX_REQUESTS', null, errors);
  const maxTokens = parseIntEnv(env.DEEPSEEK_MAX_TOKENS, 'DEEPSEEK_MAX_TOKENS', null, errors);
  const retryBaseMs = parseIntEnv(env.DEEPSEEK_RETRY_BASE_MS, 'DEEPSEEK_RETRY_BASE_MS', DEFAULT_RETRY_BASE_MS, errors);

  return {
    config: {
      apiKey,
      hasKey,
      baseUrl,
      model,
      timeoutMs,
      maxRequests,
      maxTokens,
      retryBaseMs,
      maxRetries: MAX_RETRIES,
    },
    errors,
  };
}

/** Validate a JSON task list: array of { id, prompt, system? }. */
export function validateTasks(data) {
  const errors = [];
  if (!Array.isArray(data)) {
    return { tasks: [], errors: ['输入必须是数组：[{ "id": "...", "prompt": "..." }]'] };
  }
  if (data.length === 0) {
    return { tasks: [], errors: ['输入任务列表为空'] };
  }
  const tasks = [];
  const seen = new Set();
  data.forEach((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      errors.push(`第 ${index + 1} 项不是对象`);
      return;
    }
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    if (!id) errors.push(`第 ${index + 1} 项缺少非空字符串 id`);
    else if (seen.has(id)) errors.push(`id 重复：${id}`);
    if (id) seen.add(id);
    const prompt = typeof item.prompt === 'string' ? item.prompt : '';
    if (!prompt.trim()) errors.push(`第 ${index + 1} 项缺少非空字符串 prompt`);
    let system;
    if (item.system !== undefined && item.system !== null) {
      if (typeof item.system !== 'string') errors.push(`第 ${index + 1} 项 system 必须是字符串`);
      else system = item.system;
    }
    if (id && prompt.trim()) {
      tasks.push(system === undefined ? { id, prompt } : { id, prompt, system });
    }
  });
  return { tasks, errors };
}

export function buildRequestBody(task, config) {
  const messages = [];
  if (task.system) messages.push({ role: 'system', content: task.system });
  messages.push({ role: 'user', content: task.prompt });
  const body = {
    model: config.model,
    messages,
    stream: false,
  };
  if (config.maxTokens !== null && config.maxTokens !== undefined) {
    body.max_tokens = config.maxTokens;
  }
  return body;
}

function normalizeUsage(usage) {
  const prompt = Number.isFinite(usage?.prompt_tokens) ? Math.max(0, usage.prompt_tokens) : 0;
  const completion = Number.isFinite(usage?.completion_tokens) ? Math.max(0, usage.completion_tokens) : 0;
  const total = Number.isFinite(usage?.total_tokens) ? Math.max(0, usage.total_tokens) : prompt + completion;
  return { prompt_tokens: prompt, completion_tokens: completion, total_tokens: total };
}

/**
 * One HTTP request to the DeepSeek chat-completions endpoint.
 * Error bodies are deliberately never read or stored, only the status code.
 */
export async function requestOnce(task, config, { fetchImpl = globalThis.fetch } = {}) {
  const url = `${config.baseUrl}/chat/completions`;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, config.timeoutMs);
  const started = Date.now();
  try {
    let response;
    try {
      response = await fetchImpl(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify(buildRequestBody(task, config)),
        signal: controller.signal,
      });
    } catch (error) {
      if (timedOut || error?.name === 'AbortError' || controller.signal?.aborted) {
        return { ok: false, errorCode: 'timeout', retryable: false, httpStatus: null, durationMs: Date.now() - started };
      }
      return {
        ok: false,
        errorCode: 'network_error',
        retryable: false,
        httpStatus: null,
        detail: redact(error?.message ?? String(error), [config.apiKey]),
        durationMs: Date.now() - started,
      };
    }

    if (!response || response.ok !== true) {
      const status = Number.isInteger(response?.status) ? response.status : 0;
      try {
        await response?.body?.cancel?.();
      } catch {
        // ignore
      }
      const retryable = status === 429 || (status >= 500 && status <= 599);
      return {
        ok: false,
        errorCode: status ? `http_${status}` : 'bad_response',
        retryable,
        httpStatus: status || null,
        durationMs: Date.now() - started,
      };
    }

    let payload;
    try {
      payload = await response.json();
    } catch (error) {
      if (timedOut || error?.name === 'AbortError' || controller.signal?.aborted) {
        return { ok: false, errorCode: 'timeout', retryable: false, httpStatus: response.status, durationMs: Date.now() - started };
      }
      return { ok: false, errorCode: 'bad_response', retryable: false, httpStatus: response.status, durationMs: Date.now() - started };
    }

    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== 'string') {
      return { ok: false, errorCode: 'bad_response', retryable: false, httpStatus: response.status, durationMs: Date.now() - started };
    }
    return {
      ok: true,
      content: redact(content, [config.apiKey]),
      usage: normalizeUsage(payload?.usage),
      httpStatus: response.status,
      durationMs: Date.now() - started,
    };
  } finally {
    clearTimeout(timer);
  }
}

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function defaultNow() {
  return Date.now();
}

export function makeRunId(nowMs = Date.now()) {
  const stamp = new Date(nowMs).toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
  return `ds-${stamp}-${crypto.randomBytes(3).toString('hex')}`;
}

/**
 * Run the task list against the API with bounded retry (only 429/5xx, once).
 * Returns the result document; logs one redacted summary line via `log`.
 */
export async function runAssist({
  tasks,
  config,
  fetchImpl = globalThis.fetch,
  sleep = defaultSleep,
  log = () => {},
  now = defaultNow,
  runId,
} = {}) {
  const run_id = runId || makeRunId(now());
  const startedMs = now();
  const stats = { calls: 0, prompt_tokens: 0, completion_tokens: 0 };
  const results = [];
  let abortReason = null;

  for (const task of tasks) {
    if (abortReason) {
      results.push({ id: task.id, status: 'skipped', error: abortReason, attempts: 0 });
      continue;
    }
    let lastFailure = null;
    let attempts = 0;
    let delivered = null;
    for (let attempt = 0; attempt <= config.maxRetries; attempt += 1) {
      if (config.maxRequests !== null && config.maxRequests !== undefined && stats.calls >= config.maxRequests) {
        if (!lastFailure) {
          delivered = { id: task.id, status: 'skipped', error: 'max_requests_reached', attempts };
        }
        break;
      }
      stats.calls += 1;
      attempts += 1;
      const outcome = await requestOnce(task, config, { fetchImpl });
      if (outcome.ok) {
        stats.prompt_tokens += outcome.usage.prompt_tokens;
        stats.completion_tokens += outcome.usage.completion_tokens;
        delivered = {
          id: task.id,
          status: 'ok',
          content: outcome.content,
          usage: outcome.usage,
          http_status: outcome.httpStatus,
          attempts,
          duration_ms: outcome.durationMs,
        };
        break;
      }
      lastFailure = outcome;
      if (!outcome.retryable) break;
      const hasBudget = config.maxRequests === null || config.maxRequests === undefined || stats.calls < config.maxRequests;
      if (attempt < config.maxRetries && hasBudget) {
        const delay = Math.min(config.retryBaseMs * 2 ** attempt, 8000);
        await sleep(delay);
      }
    }
    if (!delivered) {
      if (lastFailure) {
        delivered = {
          id: task.id,
          status: 'error',
          error: lastFailure.errorCode,
          http_status: lastFailure.httpStatus ?? null,
          ...(lastFailure.detail ? { detail: lastFailure.detail } : {}),
          attempts,
          duration_ms: lastFailure.durationMs ?? 0,
        };
      } else {
        delivered = { id: task.id, status: 'skipped', error: 'max_requests_reached', attempts };
      }
    }
    results.push(delivered);
    if (delivered.status === 'error' && (delivered.error === 'http_401' || delivered.error === 'http_402')) {
      abortReason = `aborted_after_${delivered.error}`;
    }
  }

  const tasksOk = results.filter((r) => r.status === 'ok').length;
  const attemptedError = results.some((r) => r.status === 'error');
  let status;
  if (tasksOk === tasks.length) status = 'ok';
  else if (tasksOk > 0) status = 'partial';
  else if (attemptedError) status = 'error';
  else status = 'skipped';

  const durationMs = Math.max(0, now() - startedMs);
  const result = {
    run_id,
    model: config.model,
    status,
    reason: null,
    dry_run: false,
    started_at: new Date(startedMs).toISOString(),
    duration_ms: durationMs,
    calls: stats.calls,
    tasks_total: tasks.length,
    tasks_ok: tasksOk,
    prompt_tokens: stats.prompt_tokens,
    completion_tokens: stats.completion_tokens,
    limits: {
      max_requests: config.maxRequests ?? null,
      max_tokens: config.maxTokens ?? null,
      timeout_ms: config.timeoutMs,
    },
    base_url_host: safeHost(config.baseUrl),
    results,
  };
  log(JSON.stringify(summaryLine(result)));
  return result;
}

function safeHost(baseUrl) {
  try {
    return new URL(baseUrl).host;
  } catch {
    return null;
  }
}

/** The ONLY shape ever printed to logs: 7 fields, no prompts, no bodies, no keys. */
export function summaryLine(result) {
  return {
    run_id: result.run_id,
    model: result.model,
    calls: result.calls,
    prompt_tokens: result.prompt_tokens,
    completion_tokens: result.completion_tokens,
    status: result.status,
    duration_ms: result.duration_ms,
  };
}

export function buildSkippedResult({ tasks, config, reason, runId, now = defaultNow, startedMs = now() }) {
  const run_id = runId || makeRunId(startedMs);
  const durationMs = Math.max(0, now() - startedMs);
  return {
    run_id,
    model: config.model,
    status: 'skipped',
    reason,
    dry_run: false,
    started_at: new Date(startedMs).toISOString(),
    duration_ms: durationMs,
    calls: 0,
    tasks_total: tasks.length,
    tasks_ok: 0,
    prompt_tokens: 0,
    completion_tokens: 0,
    limits: {
      max_requests: config.maxRequests ?? null,
      max_tokens: config.maxTokens ?? null,
      timeout_ms: config.timeoutMs,
    },
    base_url_host: safeHost(config.baseUrl),
    results: tasks.map((task) => ({ id: task.id, status: 'skipped', error: reason, attempts: 0 })),
  };
}

async function atomicWriteJson(absPath, data) {
  await fsp.mkdir(path.dirname(absPath), { recursive: true });
  const tmp = `${absPath}.tmp-${process.pid}-${Date.now()}`;
  await fsp.writeFile(tmp, `${JSON.stringify(data, null, 2)}\n`, { encoding: 'utf8', mode: 0o644 });
  await fsp.rename(tmp, absPath);
}

async function readJsonSafe(absPath) {
  try {
    return JSON.parse(await fsp.readFile(absPath, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * Write the result atomically. On failure (skipped/error) a previously valid
 * (ok/partial) result file is preserved untouched; the failure metadata goes
 * to a sibling "*.error.json" file instead.
 */
export async function writeResult(result, outputPath) {
  const abs = path.resolve(outputPath);
  if (result.status === 'skipped' || result.status === 'error') {
    const previous = await readJsonSafe(abs);
    if (previous && (previous.status === 'ok' || previous.status === 'partial')) {
      const sidecar = abs.endsWith('.json') ? `${abs.slice(0, -5)}.error.json` : `${abs}.error.json`;
      await atomicWriteJson(sidecar, result);
      return { written: sidecar, preserved: abs };
    }
  }
  await atomicWriteJson(abs, result);
  return { written: abs, preserved: null };
}

export function parseArgs(argv) {
  const opts = { input: null, output: DEFAULT_OUTPUT_PATH, dryRun: false, strict: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--input') {
      opts.input = argv[i + 1] ?? null;
      i += 1;
      if (opts.input === null) return { error: '--input 需要一个路径' };
    } else if (arg.startsWith('--input=')) {
      opts.input = arg.slice('--input='.length);
    } else if (arg === '--output') {
      opts.output = argv[i + 1] ?? null;
      i += 1;
      if (opts.output === null) return { error: '--output 需要一个路径' };
    } else if (arg.startsWith('--output=')) {
      opts.output = arg.slice('--output='.length);
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--strict') {
      opts.strict = true;
    } else if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else {
      return { error: `未知参数：${arg}` };
    }
  }
  if (!opts.help && !opts.input) return { error: '缺少 --input <path>' };
  return opts;
}

const USAGE = `用法：node scripts/pipeline/deepseek-assist.mjs --input <tasks.json> [--output <result.json>] [--dry-run] [--strict]
环境变量：DEEPSEEK_API_KEY（必需，只在 GitHub Secrets 配置）、DEEPSEEK_BASE_URL、DEEPSEEK_MODEL、
DEEPSEEK_TIMEOUT_MS、DEEPSEEK_MAX_REQUESTS、DEEPSEEK_MAX_TOKENS（后三者默认不设上限）。`;

/** CLI entry point. Injectable deps make it unit-testable without network. */
export async function main(argv, deps = {}) {
  const env = deps.env ?? process.env;
  const stdout = deps.stdout ?? ((line) => process.stdout.write(`${line}\n`));
  const stderr = deps.stderr ?? ((line) => process.stderr.write(`${line}\n`));
  const fetchImpl = deps.fetchImpl ?? globalThis.fetch;
  const sleep = deps.sleep ?? defaultSleep;
  const now = deps.now ?? defaultNow;

  const opts = parseArgs(argv);
  if (opts.error) {
    stderr(`[deepseek-assist] ERROR: ${opts.error}`);
    stderr(USAGE);
    return 2;
  }
  if (opts.help) {
    stdout(USAGE);
    return 0;
  }

  const { config, errors: configErrors } = loadConfig(env);
  if (configErrors.length > 0) {
    for (const message of configErrors) stderr(`[deepseek-assist] ERROR: ${message}`);
    return 2;
  }

  let raw;
  try {
    raw = await fsp.readFile(opts.input, 'utf8');
  } catch {
    stderr(`[deepseek-assist] ERROR: 无法读取输入文件：${opts.input}`);
    return 2;
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    stderr('[deepseek-assist] ERROR: 输入文件不是合法 JSON');
    return 2;
  }
  const { tasks, errors: taskErrors } = validateTasks(data);
  if (taskErrors.length > 0) {
    for (const message of taskErrors) stderr(`[deepseek-assist] ERROR: ${message}`);
    return 2;
  }

  const runId = deps.runId ?? makeRunId(now());
  const startedMs = now();

  if (opts.dryRun) {
    const summary = {
      run_id: runId,
      model: config.model,
      calls: 0,
      prompt_tokens: 0,
      completion_tokens: 0,
      status: 'dry-run',
      duration_ms: Math.max(0, now() - startedMs),
    };
    stdout(JSON.stringify(summary));
    return 0;
  }

  if (!config.hasKey) {
    stderr('[deepseek-assist] WARN: DEEPSEEK_API_KEY 未配置，已优雅跳过（exit 0，不发起任何请求）。');
    const result = buildSkippedResult({ tasks, config, reason: 'missing_api_key', runId, now, startedMs });
    await writeResult(result, opts.output);
    stdout(JSON.stringify(summaryLine(result)));
    return opts.strict ? 1 : 0;
  }

  const result = await runAssist({
    tasks,
    config,
    fetchImpl,
    sleep,
    now: () => now(),
    runId,
    log: (line) => stdout(line),
  });
  // V8 may have cached the start time for a sub-millisecond run.
  result.started_at = new Date(startedMs).toISOString();
  await writeResult(result, opts.output);
  if (result.status !== 'ok') {
    stderr(`[deepseek-assist] WARN: 运行结束但状态为 ${result.status}（tasks_ok=${result.tasks_ok}/${result.tasks_total}）。`);
  }
  return opts.strict && result.status !== 'ok' ? 1 : 0;
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === SCRIPT_PATH;
if (isDirectRun) {
  main(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error) => {
      // Never print raw error contents that could carry secrets.
      process.stderr.write(`[deepseek-assist] ERROR: unexpected failure (${redact(error?.name ?? 'Error')})\n`);
      process.exitCode = 1;
    });
}
