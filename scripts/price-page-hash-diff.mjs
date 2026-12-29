#!/usr/bin/env node
/**
 * Lightweight price-page freshness watch — daily text-hash diff, zero dependencies.
 *
 * Fetches every official pricing page listed in data/price-watch-pages.json,
 * strips markup and dynamic noise, hashes the visible text with sha256 and
 * compares the digest against data/price-hashes/state.json.  A human-readable
 * digest of what changed is written to data/price-hashes/CHANGES.md and a
 * machine-readable report to data/price-hashes/latest-report.json.
 *
 * Usage:
 *   node scripts/price-page-hash-diff.mjs [options]
 *
 * Options:
 *   --pages <file>        Page manifest (default: data/price-watch-pages.json)
 *   --out-dir <dir>       Output directory (default: data/price-hashes)
 *   --state <file>        State file (default: <out-dir>/state.json)
 *   --timeout-ms <n>      Per-request timeout in ms (default: 45000)
 *   --retries <n>         Retries per page after the first attempt (default: 1)
 *   --concurrency <n>     Parallel fetches (default: 4)
 *   --only <id[,id...]>   Only watch the given page ids (repeatable)
 *   --dry-run             Do not write state.json (report is still produced)
 *   --no-report           Skip writing latest-report.json / CHANGES.md
 *   --help                Show this help
 *
 * Exit codes:
 *   0  run completed — no matter whether pages changed or failed to fetch
 *   1  configuration / manifest error
 *
 * No secrets are read or written.  Fetch failures never abort the run: they
 * are recorded on the page entry and keep the last known good hash.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const STATE_SCHEMA_VERSION = 'price-page-hash-state-v1';
export const REPORT_SCHEMA_VERSION = 'price-page-hash-report-v1';
export const PAGES_SCHEMA_VERSION = 'price-watch-pages-v1';
export const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');

const DEFAULTS = {
  pages: 'data/price-watch-pages.json',
  outDir: 'data/price-hashes',
  timeoutMs: 45000,
  retries: 1,
  concurrency: 4,
};

// ---------------------------------------------------------------------------
// CLI parsing
// ---------------------------------------------------------------------------

export function parseArgs(argv) {
  const opts = {
    pages: DEFAULTS.pages,
    outDir: DEFAULTS.outDir,
    state: null,
    timeoutMs: DEFAULTS.timeoutMs,
    retries: DEFAULTS.retries,
    concurrency: DEFAULTS.concurrency,
    only: [],
    dryRun: false,
    noReport: false,
    help: false,
  };
  const needValue = (flag, value) => {
    if (value === undefined || value.startsWith('--')) {
      throw new Error(`Option ${flag} requires a value`);
    }
    return value;
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    let flag = arg;
    let inline;
    const eq = arg.indexOf('=');
    if (arg.startsWith('--') && eq > 0) {
      flag = arg.slice(0, eq);
      inline = arg.slice(eq + 1);
    }
    const value = () => (inline !== undefined ? inline : argv[++i]);
    switch (flag) {
      case '--pages':
        opts.pages = needValue(flag, value());
        break;
      case '--out-dir':
        opts.outDir = needValue(flag, value());
        break;
      case '--state':
        opts.state = needValue(flag, value());
        break;
      case '--timeout-ms': {
        const raw = needValue(flag, value());
        const n = Number(raw);
        if (!Number.isFinite(n) || n < 1000) throw new Error(`--timeout-ms must be a number >= 1000, got "${raw}"`);
        opts.timeoutMs = Math.floor(n);
        break;
      }
      case '--retries': {
        const raw = needValue(flag, value());
        const n = Number(raw);
        if (!Number.isInteger(n) || n < 0) throw new Error(`--retries must be an integer >= 0, got "${raw}"`);
        opts.retries = n;
        break;
      }
      case '--concurrency': {
        const raw = needValue(flag, value());
        const n = Number(raw);
        if (!Number.isInteger(n) || n < 1) throw new Error(`--concurrency must be an integer >= 1, got "${raw}"`);
        opts.concurrency = n;
        break;
      }
      case '--only': {
        const raw = needValue(flag, value());
        for (const id of raw.split(',')) {
          const trimmed = id.trim();
          if (trimmed) opts.only.push(trimmed);
        }
        break;
      }
      case '--dry-run':
        opts.dryRun = true;
        break;
      case '--no-report':
        opts.noReport = true;
        break;
      case '--help':
      case '-h':
        opts.help = true;
        break;
      default:
        throw new Error(`Unknown option: ${arg}`);
    }
  }
  return opts;
}

const HELP_TEXT = `Usage: node scripts/price-page-hash-diff.mjs [options]

  --pages <file>       Page manifest (default: ${DEFAULTS.pages})
  --out-dir <dir>      Output directory (default: ${DEFAULTS.outDir})
  --state <file>       State file (default: <out-dir>/state.json)
  --timeout-ms <n>     Per-request timeout (default: ${DEFAULTS.timeoutMs})
  --retries <n>        Retries per page after the first attempt (default: ${DEFAULTS.retries})
  --concurrency <n>    Parallel fetches (default: ${DEFAULTS.concurrency})
  --only <id[,id...]>  Watch only these page ids (repeatable)
  --dry-run            Do not write state.json
  --no-report          Do not write latest-report.json / CHANGES.md
  --help               Show this help
`;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function resolveFromCwd(p) {
  return path.isAbsolute(p) ? p : path.resolve(process.cwd(), p);
}

function sha256(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isoNow() {
  return new Date().toISOString();
}

function shortHash(hash) {
  if (!hash) return '—';
  return `${hash.slice(0, 12)}…`;
}

function decodeEntities(text) {
  const named = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
    middot: '·',
    mdash: '—',
    ndash: '–',
    hellip: '…',
    copy: '©',
    reg: '®',
    trade: '™',
    yen: '¥',
    times: '×',
    laquo: '«',
    raquo: '»',
    ldquo: '“',
    rdquo: '”',
    lsquo: '‘',
    rsquo: '’',
  };
  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]{1,31});/g, (match, body) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        try {
          return String.fromCodePoint(code);
        } catch {
          return ' ';
        }
      }
      return ' ';
    }
    const key = body.toLowerCase();
    return Object.prototype.hasOwnProperty.call(named, key) ? named[key] : match;
  });
}

/**
 * Extract visible text from an HTML document and normalise it so that markup
 * churn, tracking scripts and per-request tokens do not change the hash.
 */
export function extractVisibleText(html, { contentType = 'text/html' } = {}) {
  if (typeof html !== 'string') return '';
  let text = html;
  const looksLikeHtml = /html/i.test(contentType) || /<[a-z][\s\S]*>/i.test(text.slice(0, 5000));
  if (looksLikeHtml) {
    text = text
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style|noscript|template|svg|canvas|iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
      .replace(/<(script|style|noscript|template|svg|canvas|iframe|object|embed)\b[^>]*\/>/gi, ' ')
      // drop the <head> metadata block, keep <body> content if present
      .replace(/<head\b[^>]*>[\s\S]*?<\/head\s*>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&[a-zA-Z#0-9]+;/g, (m) => m);
    text = decodeEntities(text);
  }
  return normalizeText(text);
}

/**
 * Normalise text: strip invisible characters, collapse whitespace and replace
 * obviously dynamic tokens (ISO timestamps, UUIDs, long hex ids, epoch stamps).
 */
export function normalizeText(input) {
  let text = String(input ?? '');
  // zero-width and control characters
  text = text.replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g, '');
  // ISO-8601 timestamps (with time part) — e.g. 2026-12-29T07:15:00.000Z
  text = text.replace(/\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:?\d{2})?\b/g, ' <timestamp> ');
  // UUIDs
  text = text.replace(/\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b/g, ' <uuid> ');
  // long hex / base36-ish request ids (16+ chars)
  text = text.replace(/\b[0-9a-fA-F]{16,}\b/g, ' <token> ');
  // epoch timestamps in seconds / milliseconds
  text = text.replace(/\b1\d{9}(?:\d{3})?\b/g, ' <epoch> ');
  // common "generated at" clock fragments like 07:15:03
  text = text.replace(/\b\d{1,2}:\d{2}:\d{2}\b/g, ' <clock> ');
  // collapse all whitespace runs to single spaces
  text = text.replace(/\s+/g, ' ').trim();
  return text;
}

// ---------------------------------------------------------------------------
// Manifest / state IO
// ---------------------------------------------------------------------------

export function loadManifest(pagesPath) {
  const raw = fs.readFileSync(pagesPath, 'utf8');
  let doc;
  try {
    doc = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Invalid JSON in ${pagesPath}: ${err.message}`);
  }
  const pages = Array.isArray(doc) ? doc : doc?.pages;
  if (!Array.isArray(pages) || pages.length === 0) {
    throw new Error(`${pagesPath} must contain a non-empty "pages" array`);
  }
  const seen = new Set();
  const normalized = pages.map((page, idx) => {
    const id = String(page?.id ?? '').trim();
    const vendor = String(page?.vendor ?? '').trim();
    const label = String(page?.label ?? '').trim();
    const url = String(page?.url ?? '').trim();
    const category = String(page?.category ?? 'other').trim() || 'other';
    if (!id) throw new Error(`pages[${idx}] is missing "id"`);
    if (!/^[a-z0-9][a-z0-9._-]*$/i.test(id)) throw new Error(`pages[${idx}] id "${id}" has invalid characters`);
    if (seen.has(id)) throw new Error(`Duplicate page id: ${id}`);
    seen.add(id);
    if (!vendor) throw new Error(`pages[${idx}] (${id}) is missing "vendor"`);
    if (!label) throw new Error(`pages[${idx}] (${id}) is missing "label"`);
    if (!/^https?:\/\//i.test(url)) throw new Error(`pages[${idx}] (${id}) has invalid url "${url}"`);
    return { id, vendor, label, url, category };
  });
  return {
    schemaVersion: typeof doc === 'object' && !Array.isArray(doc) ? doc.schemaVersion ?? null : null,
    updatedAt: typeof doc === 'object' && !Array.isArray(doc) ? doc.updatedAt ?? null : null,
    pages: normalized,
  };
}

export function loadState(statePath) {
  if (!fs.existsSync(statePath)) return null;
  try {
    const doc = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    if (!doc || typeof doc !== 'object' || typeof doc.pages !== 'object' || doc.pages === null) {
      throw new Error('state file has no pages map');
    }
    return doc;
  } catch (err) {
    // A corrupt state file must not break the watch: treat as no baseline.
    console.warn(`[price-watch] WARN could not read state ${statePath} (${err.message}); treating as first run`);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Fetching
// ---------------------------------------------------------------------------

function describeError(err) {
  if (!err) return 'unknown error';
  if (err.name === 'TimeoutError' || err.name === 'AbortError') return 'timeout';
  const cause = err.cause ? ` (${err.cause.code || err.cause.message || err.cause})` : '';
  return `${err.message || String(err)}${cause}`;
}

export async function fetchPage(url, { timeoutMs, retries, userAgent, fetchImpl = fetch }) {
  let lastError = 'unknown error';
  let lastStatus = 0;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const res = await fetchImpl(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          'user-agent': userAgent,
          accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8',
          'cache-control': 'no-cache',
        },
      });
      lastStatus = res.status;
      const contentType = res.headers.get('content-type') || '';
      if (res.status === 429 || res.status >= 500) {
        // drain the body so the socket can be reused, then retry
        await res.text().catch(() => '');
        lastError = `HTTP ${res.status}`;
      } else if (!res.ok) {
        await res.text().catch(() => '');
        return { ok: false, status: res.status, finalUrl: res.url || url, contentType, error: `HTTP ${res.status}` };
      } else {
        const body = await res.text();
        return { ok: true, status: res.status, finalUrl: res.url || url, contentType, body };
      }
    } catch (err) {
      lastError = describeError(err);
    }
    if (attempt < retries) await sleep(1500 * (attempt + 1));
  }
  return { ok: false, status: lastStatus, finalUrl: url, contentType: '', error: lastError };
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
  return results;
}

// ---------------------------------------------------------------------------
// Core run
// ---------------------------------------------------------------------------

/**
 * Watch every manifest page and produce a report + next state.
 * Pure-ish: performs network fetches but writes nothing.
 */
export async function runWatch({ manifest, prevState, options, log = console.log }) {
  const now = isoNow();
  // Baseline run = no state file yet: record every hash, report nothing as changed.
  const baseline = !prevState;
  const prevPages = prevState?.pages ?? {};

  const results = await runPool(manifest.pages, options.concurrency, async (page) => {
    const fetched = await fetchPage(page.url, {
      timeoutMs: options.timeoutMs,
      retries: options.retries,
      userAgent: options.userAgent || DEFAULT_USER_AGENT,
      fetchImpl: options.fetchImpl || fetch,
    });
    const prev = prevPages[page.id] || null;
    const entry = {
      id: page.id,
      vendor: page.vendor,
      label: page.label,
      category: page.category,
      url: page.url,
      finalUrl: fetched.finalUrl || page.url,
      status: fetched.ok ? 'ok' : 'error',
      httpStatus: fetched.status || 0,
      hash: null,
      previousHash: prev?.hash ?? null,
      changed: false,
      changeType: 'unchanged',
      firstSeen: prev?.firstSeen ?? null,
      lastChanged: prev?.lastChanged ?? null,
      error: fetched.ok ? null : fetched.error || 'fetch failed',
      textLength: 0,
    };

    if (!fetched.ok) {
      entry.hash = prev?.hash ?? null;
      entry.changeType = 'fetch_failed';
      entry.firstSeen = prev?.firstSeen ?? null;
      entry.lastChanged = prev?.lastChanged ?? null;
      return { entry, pageState: { ...(prev ?? {}), url: page.url, lastStatus: fetched.status || 0, lastError: entry.error } };
    }

    const text = extractVisibleText(fetched.body, { contentType: fetched.contentType });
    if (!text) {
      entry.status = 'error';
      entry.error = 'no visible text extracted';
      entry.hash = prev?.hash ?? null;
      entry.changeType = 'fetch_failed';
      return { entry, pageState: { ...(prev ?? {}), url: page.url, lastStatus: fetched.status, lastError: entry.error } };
    }
    const hash = sha256(text);
    entry.hash = hash;
    entry.textLength = text.length;

    if (baseline) {
      // Baseline run: every page is recorded, nothing counts as a change.
      entry.changed = false;
      entry.changeType = 'baseline';
      entry.firstSeen = prev?.firstSeen ?? now;
      entry.lastChanged = null;
      return { entry, pageState: { hash, firstSeen: entry.firstSeen, lastChanged: null, lastStatus: fetched.status, lastError: null, url: page.url } };
    }

    if (!prev || !prev.hash) {
      // Page was added to the manifest after the baseline.
      entry.changed = true;
      entry.changeType = 'new';
      entry.firstSeen = now;
      entry.lastChanged = now;
      return { entry, pageState: { hash, firstSeen: now, lastChanged: now, lastStatus: fetched.status, lastError: null, url: page.url } };
    }

    if (prev.hash !== hash) {
      entry.changed = true;
      entry.changeType = 'changed';
      entry.previousHash = prev.hash;
      entry.firstSeen = prev.firstSeen ?? now;
      entry.lastChanged = now;
      return { entry, pageState: { hash, firstSeen: entry.firstSeen, lastChanged: now, lastStatus: fetched.status, lastError: null, url: page.url } };
    }

    entry.changeType = 'unchanged';
    entry.firstSeen = prev.firstSeen ?? now;
    entry.lastChanged = prev.lastChanged ?? null;
    return { entry, pageState: { hash, firstSeen: entry.firstSeen, lastChanged: entry.lastChanged, lastStatus: fetched.status, lastError: null, url: page.url } };
  });

  const entries = results.map((r) => r.entry);
  const nextPages = { ...prevPages };
  for (const r of results) {
    const existing = prevPages[r.entry.id];
    const next = r.pageState;
    // Keep the stored state deterministic: only rewrite when something real changed.
    const sameAsExisting =
      existing &&
      existing.hash === next.hash &&
      existing.firstSeen === next.firstSeen &&
      (existing.lastChanged ?? null) === (next.lastChanged ?? null) &&
      (existing.lastStatus ?? 0) === (next.lastStatus ?? 0) &&
      (existing.lastError ?? null) === (next.lastError ?? null) &&
      existing.url === next.url;
    nextPages[r.entry.id] = sameAsExisting ? existing : next;
  }

  const summary = {
    total: entries.length,
    ok: entries.filter((e) => e.status === 'ok').length,
    failed: entries.filter((e) => e.status !== 'ok').length,
    changed: entries.filter((e) => e.changed && e.changeType === 'changed').length,
    new: entries.filter((e) => e.changeType === 'new').length,
    unchanged: entries.filter((e) => e.changeType === 'unchanged').length,
    baseline: entries.filter((e) => e.changeType === 'baseline').length,
  };
  summary.attention = summary.changed + summary.new > 0;

  const stateChanged =
    !prevState ||
    JSON.stringify(sortObject(prevPages)) !== JSON.stringify(sortObject(nextPages));

  const nextState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    baseline: true,
    createdAt: prevState?.createdAt ?? now,
    updatedAt: stateChanged ? now : prevState?.updatedAt ?? now,
    pages: sortObject(nextPages),
  };

  const report = {
    schemaVersion: REPORT_SCHEMA_VERSION,
    generatedAt: now,
    baseline: Boolean(baseline),
    dryRun: Boolean(options.dryRun),
    pagesFile: options.pagesLabel || DEFAULTS.pages,
    summary,
    pages: entries,
  };

  return { report, nextState, stateChanged: Boolean(stateChanged) };
}

function sortObject(obj) {
  const out = {};
  for (const key of Object.keys(obj).sort()) out[key] = obj[key];
  return out;
}

// ---------------------------------------------------------------------------
// Markdown rendering
// ---------------------------------------------------------------------------

export function renderChangesMarkdown(report) {
  const s = report.summary;
  const when = report.generatedAt;
  const lines = [];
  lines.push(`# Pricing page change digest — ${when}`);
  lines.push('');
  lines.push(`- Run at: \`${when}\``);
  lines.push(`- Baseline run: ${report.baseline ? 'yes' : 'no'}`);
  lines.push(
    `- Summary: ${s.total} watched · ${s.ok} fetched · ${s.failed} failed · ${s.changed} changed · ${s.new} new`,
  );
  lines.push('');

  const changed = report.pages.filter((p) => p.changeType === 'changed');
  const added = report.pages.filter((p) => p.changeType === 'new');
  const failed = report.pages.filter((p) => p.status !== 'ok');

  if (changed.length > 0) {
    lines.push('## Changed pages');
    lines.push('');
    lines.push('| Vendor | Page | Previous hash | New hash | Detected at |');
    lines.push('| --- | --- | --- | --- | --- |');
    for (const p of changed) {
      lines.push(
        `| ${escapeCell(p.vendor)} | [${escapeCell(p.label)}](${p.url}) | \`${shortHash(p.previousHash)}\` | \`${shortHash(p.hash)}\` | ${p.lastChanged ?? when} |`,
      );
    }
    lines.push('');
    lines.push('Full hashes:');
    lines.push('');
    for (const p of changed) {
      lines.push(`- **${p.vendor} — ${p.label}** (\`${p.id}\`)`);
      lines.push(`  - previous: \`${p.previousHash}\``);
      lines.push(`  - current:  \`${p.hash}\``);
    }
    lines.push('');
  } else {
    lines.push('## Changed pages');
    lines.push('');
    lines.push('None — no previously watched page changed its hash.');
    lines.push('');
  }

  if (added.length > 0) {
    lines.push('## New pages added to the manifest');
    lines.push('');
    for (const p of added) {
      lines.push(`- **${p.vendor} — ${p.label}** ([link](${p.url})) · \`${shortHash(p.hash)}\` · first seen ${p.firstSeen}`);
    }
    lines.push('');
  }

  if (failed.length > 0) {
    lines.push('## Fetch failures (hash kept from last good run)');
    lines.push('');
    lines.push('| Vendor | Page | HTTP | Error |');
    lines.push('| --- | --- | --- | --- |');
    for (const p of failed) {
      lines.push(
        `| ${escapeCell(p.vendor)} | [${escapeCell(p.label)}](${p.url}) | ${p.httpStatus || '—'} | ${escapeCell(p.error || 'error')} |`,
      );
    }
    lines.push('');
  }

  lines.push('---');
  lines.push('');
  lines.push('Generated by `scripts/price-page-hash-diff.mjs`. State lives in `data/price-hashes/state.json`.');
  lines.push('');
  return lines.join('\n');
}

function escapeCell(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

export async function main(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    console.error(`[price-watch] ${err.message}`);
    return 1;
  }
  if (opts.help) {
    console.log(HELP_TEXT);
    return 0;
  }

  const pagesPath = resolveFromCwd(opts.pages);
  const outDir = resolveFromCwd(opts.outDir);
  const statePath = opts.state ? resolveFromCwd(opts.state) : path.join(outDir, 'state.json');

  let manifest;
  try {
    manifest = loadManifest(pagesPath);
  } catch (err) {
    console.error(`[price-watch] manifest error: ${err.message}`);
    return 1;
  }

  let pages = manifest.pages;
  if (opts.only.length > 0) {
    const wanted = new Set(opts.only);
    const unknown = opts.only.filter((id) => !manifest.pages.some((p) => p.id === id));
    if (unknown.length > 0) {
      console.error(`[price-watch] unknown page id(s) for --only: ${unknown.join(', ')}`);
      return 1;
    }
    pages = manifest.pages.filter((p) => wanted.has(p.id));
  }

  const prevState = loadState(statePath);
  const startedAt = Date.now();
  console.log(
    `[price-watch] watching ${pages.length} page(s) · ${!prevState ? 'baseline=new' : 'baseline=no'} · timeout=${opts.timeoutMs}ms · retries=${opts.retries} · concurrency=${opts.concurrency}${opts.dryRun ? ' · dry-run' : ''}`,
  );

  const { report, nextState, stateChanged } = await runWatch({
    manifest: { ...manifest, pages },
    prevState,
    options: { ...opts, pagesLabel: path.relative(REPO_ROOT, pagesPath) || opts.pages },
  });

  for (const p of report.pages) {
    const tag = p.status !== 'ok' ? 'FAIL' : p.changeType === 'changed' ? 'CHANGED' : p.changeType === 'new' ? 'NEW' : p.changeType === 'baseline' ? 'BASE' : 'ok';
    const hashPart = p.hash ? shortHash(p.hash) : 'no-hash';
    console.log(
      `[price-watch] ${tag.padEnd(7)} ${p.id} · HTTP ${p.httpStatus || 0} · ${hashPart} · ${p.textLength} chars${p.error ? ` · ${p.error}` : ''}`,
    );
  }

  const s = report.summary;
  console.log(
    `[price-watch] done in ${((Date.now() - startedAt) / 1000).toFixed(1)}s · total=${s.total} ok=${s.ok} failed=${s.failed} changed=${s.changed} new=${s.new}${report.baseline ? ' (baseline run)' : ''}`,
  );
  if (s.changed + s.new > 0) {
    console.log('[price-watch] CHANGES DETECTED:');
    for (const p of report.pages.filter((x) => x.changed)) {
      console.log(`  - ${p.vendor} / ${p.label} (${p.changeType}) ${shortHash(p.previousHash)} -> ${shortHash(p.hash)}`);
    }
  } else if (!report.baseline) {
    console.log('[price-watch] no pricing page changes detected');
  }

  fs.mkdirSync(outDir, { recursive: true });

  if (!opts.noReport) {
    const reportPath = path.join(outDir, 'latest-report.json');
    fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
    const changesPath = path.join(outDir, 'CHANGES.md');
    const shouldWriteChanges =
      report.baseline || s.changed + s.new > 0 || s.failed > 0 || !fs.existsSync(changesPath);
    if (shouldWriteChanges) {
      fs.writeFileSync(changesPath, renderChangesMarkdown(report));
    }
  }

  if (opts.dryRun) {
    console.log(`[price-watch] dry-run: state not written (${statePath})`);
  } else if (stateChanged) {
    fs.mkdirSync(path.dirname(statePath), { recursive: true });
    fs.writeFileSync(statePath, `${JSON.stringify(nextState, null, 2)}\n`);
    console.log(`[price-watch] state updated: ${statePath}`);
  } else {
    console.log(`[price-watch] state unchanged: ${statePath}`);
  }

  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(
    (code) => {
      process.exitCode = code;
    },
    (err) => {
      console.error(`[price-watch] fatal: ${err?.stack || err}`);
      process.exitCode = 1;
    },
  );
}
