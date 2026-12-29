#!/usr/bin/env node
/**
 * #246 Template C — weekly LLM API price diff + ntfy push scaffold.
 *
 * Compares two price snapshots and pushes a short change summary to an ntfy
 * topic. Credentials and routing come ONLY from environment variables:
 *   NTFY_TOPIC  (required to push; never logged)
 *   NTFY_URL    (optional base URL, defaults to https://ntfy.sh)
 *
 * Logs never contain the topic name, the request body, or any secret value —
 * only change counts and HTTP status.
 *
 * Usage:
 *   node scripts/weekly-price-diff.mjs --prev a.json --next b.json [--dry-run] [--out diff.json]
 *
 * Snapshot shape:
 *   {
 *     "schema_version": "price-snapshot-v1",
 *     "generated_at": "2026-12-28",
 *     "rows": [
 *       { "provider": "openai", "model": "model-a", "input_per_million": 1.0, "output_per_million": 2.0 }
 *     ]
 *   }
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_NTFY_BASE_URL = 'https://ntfy.sh';
export const SNAPSHOT_SCHEMA_VERSION = 'price-snapshot-v1';

function assertNumber(value, label) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error(`Invalid snapshot value at ${label}: expected a non-negative number`);
  }
  return value;
}

/**
 * Normalise a snapshot document into a keyed map.
 * Accepts either the canonical snapshot shape or a bare `rows` array.
 */
export function normalizeSnapshot(doc) {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    throw new Error('Snapshot must be an object with a rows array');
  }
  const rows = Array.isArray(doc.rows) ? doc.rows : null;
  if (!rows) {
    throw new Error('Snapshot is missing the rows array');
  }
  const map = new Map();
  rows.forEach((row, idx) => {
    if (!row || typeof row !== 'object') {
      throw new Error(`Snapshot row ${idx} must be an object`);
    }
    const provider = String(row.provider ?? '').trim();
    const model = String(row.model ?? '').trim();
    if (!provider || !model) {
      throw new Error(`Snapshot row ${idx} needs provider and model strings`);
    }
    const key = `${provider.toLowerCase()}::${model.toLowerCase()}`;
    if (map.has(key)) {
      throw new Error(`Duplicate snapshot row for ${key}`);
    }
    map.set(key, {
      key,
      provider,
      model,
      input: assertNumber(row.input_per_million, `rows[${idx}].input_per_million`),
      output: assertNumber(row.output_per_million, `rows[${idx}].output_per_million`),
    });
  });
  return {
    schemaVersion: typeof doc.schema_version === 'string' ? doc.schema_version : SNAPSHOT_SCHEMA_VERSION,
    generatedAt: typeof doc.generated_at === 'string' ? doc.generated_at : null,
    rows: map,
  };
}

function deltaPercent(from, to) {
  if (from === 0) {
    return to === 0 ? 0 : 100;
  }
  return Math.round(((to - from) / from) * 1000) / 10;
}

/**
 * Diff two snapshots. Returns per-field price changes plus added/removed rows.
 */
export function diffSnapshots(prevDoc, nextDoc) {
  const prev = prevDoc instanceof Map ? prevDoc : normalizeSnapshot(prevDoc).rows;
  const next = nextDoc instanceof Map ? nextDoc : normalizeSnapshot(nextDoc).rows;

  const changed = [];
  const added = [];
  const removed = [];

  for (const [key, nextRow] of next) {
    const prevRow = prev.get(key);
    if (!prevRow) {
      added.push({ key, provider: nextRow.provider, model: nextRow.model });
      continue;
    }
    for (const field of ['input', 'output']) {
      if (prevRow[field] !== nextRow[field]) {
        changed.push({
          key,
          provider: nextRow.provider,
          model: nextRow.model,
          field: field === 'input' ? 'input_per_million' : 'output_per_million',
          from: prevRow[field],
          to: nextRow[field],
          deltaPercent: deltaPercent(prevRow[field], nextRow[field]),
        });
      }
    }
  }
  for (const [key, prevRow] of prev) {
    if (!next.has(key)) {
      removed.push({ key, provider: prevRow.provider, model: prevRow.model });
    }
  }

  const totalChanges = changed.length + added.length + removed.length;
  return { changed, added, removed, totalChanges, hasChanges: totalChanges > 0 };
}

function formatDelta(delta) {
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta}%`;
}

/**
 * Build the ntfy title + body. No secrets, no URLs with tokens.
 */
export function formatNtfyMessage(diff) {
  const title = diff.hasChanges
    ? `LLM API price diff: ${diff.totalChanges} change(s)`
    : 'LLM API price diff: no changes';
  const lines = [];
  if (diff.changed.length > 0) {
    lines.push('Changed rates:');
    for (const item of diff.changed.slice(0, 20)) {
      lines.push(
        `- ${item.provider} / ${item.model} ${item.field}: ${item.from} -> ${item.to} (${formatDelta(item.deltaPercent)})`
      );
    }
  }
  if (diff.added.length > 0) {
    lines.push('New rows:');
    for (const item of diff.added.slice(0, 20)) {
      lines.push(`- ${item.provider} / ${item.model}`);
    }
  }
  if (diff.removed.length > 0) {
    lines.push('Removed rows:');
    for (const item of diff.removed.slice(0, 20)) {
      lines.push(`- ${item.provider} / ${item.model}`);
    }
  }
  if (lines.length === 0) {
    lines.push('No rate differences between the two snapshots.');
  }
  return { title, body: lines.join('\n') };
}

/**
 * Push a message to ntfy. Reads NTFY_TOPIC / NTFY_URL from the passed env only.
 * Never logs the topic or body.
 */
export async function pushNtfy(message, { env = process.env, fetchImpl = globalThis.fetch } = {}) {
  const topic = typeof env.NTFY_TOPIC === 'string' ? env.NTFY_TOPIC.trim() : '';
  if (!topic) {
    throw new Error('NTFY_TOPIC is not set in the environment');
  }
  if (/[\s/]/.test(topic)) {
    throw new Error('NTFY_TOPIC must be a single topic name without slashes or spaces');
  }
  const base = (typeof env.NTFY_URL === 'string' && env.NTFY_URL.trim()) || DEFAULT_NTFY_BASE_URL;
  const endpoint = `${base.replace(/\/+$/, '')}/${encodeURIComponent(topic)}`;
  if (typeof fetchImpl !== 'function') {
    throw new Error('No fetch implementation available for ntfy push');
  }
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      Title: message.title,
      'Content-Type': 'text/plain; charset=utf-8',
    },
    body: message.body,
  });
  return { ok: response.ok, status: response.status };
}

/**
 * Safe log line: never includes topic, URL, headers or body.
 */
export function formatSafeNtfyLog(action, changeCount, status) {
  return `ntfy ${String(action).toUpperCase()} topic=redacted changes=${changeCount} status=${status}`;
}

function parseArgs(argv) {
  const args = { prev: null, next: null, dryRun: false, out: null };
  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i];
    if (tok === '--prev' && argv[i + 1]) args.prev = path.resolve(argv[++i]);
    else if (tok === '--next' && argv[i + 1]) args.next = path.resolve(argv[++i]);
    else if (tok === '--out' && argv[i + 1]) args.out = path.resolve(argv[++i]);
    else if (tok === '--dry-run') args.dryRun = true;
  }
  return args;
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

export async function runWeeklyPriceDiff({ prev, next, dryRun = false, out = null, env = process.env, fetchImpl } = {}) {
  if (!prev || !next) {
    throw new Error('Both --prev and --next snapshot files are required');
  }
  const prevDoc = normalizeSnapshot(readJson(prev));
  const nextDoc = normalizeSnapshot(readJson(next));
  const diff = diffSnapshots(prevDoc.rows, nextDoc.rows);
  const message = formatNtfyMessage(diff);

  console.info(
    `price-diff COMPLETE prev=${path.basename(prev)} next=${path.basename(next)} changed=${diff.changed.length} added=${diff.added.length} removed=${diff.removed.length} total=${diff.totalChanges}`
  );

  if (out) {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(
      out,
      `${JSON.stringify({ generatedAt: new Date().toISOString(), ...diff, message }, null, 2)}\n`,
      'utf-8'
    );
    console.info(`price-diff WROTE ${path.basename(out)}`);
  }

  if (dryRun) {
    console.info(formatSafeNtfyLog('dry-run', diff.totalChanges, 0));
    return { diff, message, pushed: false };
  }

  if (!diff.hasChanges) {
    console.info(formatSafeNtfyLog('skip', diff.totalChanges, 0));
    return { diff, message, pushed: false };
  }

  const result = await pushNtfy(message, { env, fetchImpl });
  console.info(formatSafeNtfyLog('push', diff.totalChanges, result.status));
  if (!result.ok) {
    throw new Error(`ntfy push failed with status ${result.status}`);
  }
  return { diff, message, pushed: true };
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  const args = parseArgs(process.argv.slice(2));
  runWeeklyPriceDiff(args).catch((err) => {
    console.error(`price-diff ERROR: ${err instanceof Error ? err.message : 'Unexpected error'}`);
    process.exit(1);
  });
}
