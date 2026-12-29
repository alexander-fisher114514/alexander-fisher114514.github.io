#!/usr/bin/env node
/**
 * Read-only Altare pipeline sync client for the `seo_data` bucket.
 *
 * Contract:
 * - GET https://triss-hub.go.altare.global/api/pipeline/seo_data
 * - GET https://triss-hub.go.altare.global/api/pipeline/seo_data/<path>
 * - Flat JSON filenames only: ^[a-zA-Z0-9._-]{1,120}\.json$
 * - Max file size: 2 MB (2,097,152 bytes)
 * - Security: Token read ONLY from process.env.TRISS_HUB_TOKEN.
 *   Logs ONLY method, bucket, path, bytes, and HTTP status code — NEVER secrets or body content.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_ALTARE_BASE_URL = 'https://triss-hub.go.altare.global';
export const SEO_DATA_BUCKET = 'seo_data';
export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const FLAT_JSON_FILENAME_RE = /^[a-zA-Z0-9._-]{1,120}\.json$/;
const DEFAULT_USER_AGENT = "TrissToolbox-AstroScaffold/0.1 (+https://triss-hub.go.altare.global)";

export function validateSeoDataFilename(relPath) {
  if (typeof relPath !== 'string' || !relPath) {
    throw new Error('seo_data path must be a non-empty string');
  }
  if (relPath.startsWith('/') || relPath.includes('\\') || relPath.includes('/') || relPath.includes('..')) {
    throw new Error(`Invalid seo_data path '${relPath}': flat <filename>.json required`);
  }
  if (!FLAT_JSON_FILENAME_RE.test(relPath)) {
    throw new Error(`Invalid seo_data filename '${relPath}': must match ${FLAT_JSON_FILENAME_RE.source}`);
  }
  return relPath;
}

export function buildSeoDataUrl(baseUrl = DEFAULT_ALTARE_BASE_URL, relPath = null) {
  const cleanBase = (baseUrl || DEFAULT_ALTARE_BASE_URL).replace(/\/+$/, '');
  if (relPath === null) {
    return `${cleanBase}/api/pipeline/${SEO_DATA_BUCKET}`;
  }
  const cleanName = validateSeoDataFilename(relPath);
  return `${cleanBase}/api/pipeline/${SEO_DATA_BUCKET}/${encodeURIComponent(cleanName)}`;
}

export function formatSafeAuditLog(method, relPath, byteCount, statusCode) {
  // Strictly logs ONLY method, bucket, path, bytes, and HTTP status code.
  return `altare ${method} bucket=${SEO_DATA_BUCKET} path=${relPath} bytes=${byteCount} status=${statusCode}`;
}

function getTokenFromEnv(tokenEnv = 'TRISS_HUB_TOKEN') {
  const token = (process.env[tokenEnv] || '').trim();
  if (!token) {
    throw new Error(`Missing Altare token in environment variable '${tokenEnv}'`);
  }
  return token;
}

async function safeFetchBytes(url, { tokenEnv = 'TRISS_HUB_TOKEN', timeoutMs = 30000 } = {}) {
  const token = getTokenFromEnv(tokenEnv);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'User-Agent': DEFAULT_USER_AGENT,
      },
      signal: controller.signal,
    });
    const arrayBuf = await resp.arrayBuffer();
    const bytes = Buffer.from(arrayBuf);
    return { status: resp.status, bytes };
  } catch (err) {
    const reason = err instanceof Error ? err.name : 'NetworkError';
    throw new Error(`Altare GET request failed (${reason})`);
  } finally {
    clearTimeout(timer);
  }
}

export async function listSeoDataFiles(options = {}) {
  const baseUrl = options.baseUrl || process.env.TRISS_HUB_BASE_URL || DEFAULT_ALTARE_BASE_URL;
  const url = buildSeoDataUrl(baseUrl, null);
  const { status, bytes } = await safeFetchBytes(url, options);
  console.info(formatSafeAuditLog('LIST', '/', bytes.length, status));

  if (status < 200 || status >= 300) {
    throw new Error(`Altare LIST bucket=${SEO_DATA_BUCKET} failed with HTTP ${status}`);
  }

  const parsed = JSON.parse(bytes.toString('utf-8'));
  const rawList = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.files)
      ? parsed.files
      : Array.isArray(parsed?.items)
        ? parsed.items
        : Array.isArray(parsed?.data)
          ? parsed.data
          : [];

  const filenames = [];
  for (const entry of rawList) {
    const candidate =
      typeof entry === 'string'
        ? entry
        : entry && typeof entry === 'object'
          ? String(entry.path || entry.name || '')
          : '';
    if (FLAT_JSON_FILENAME_RE.test(candidate)) {
      filenames.push(candidate);
    }
  }
  return filenames.sort();
}

export async function fetchSeoDataFile(relPath, options = {}) {
  const cleanName = validateSeoDataFilename(relPath);
  const baseUrl = options.baseUrl || process.env.TRISS_HUB_BASE_URL || DEFAULT_ALTARE_BASE_URL;
  const url = buildSeoDataUrl(baseUrl, cleanName);
  const { status, bytes } = await safeFetchBytes(url, options);
  console.info(formatSafeAuditLog('GET', cleanName, bytes.length, status));

  if (status < 200 || status >= 300) {
    throw new Error(`Altare GET bucket=${SEO_DATA_BUCKET} path=${cleanName} failed with HTTP ${status}`);
  }
  if (bytes.length > MAX_FILE_BYTES) {
    throw new Error(`Downloaded file '${cleanName}' exceeds 2 MB limit (${bytes.length} bytes)`);
  }
  return bytes;
}

export async function pullSeoDataBucket(outDir, options = {}) {
  const targetDir = path.resolve(outDir);
  fs.mkdirSync(targetDir, { recursive: true });
  const files = await listSeoDataFiles(options);
  const saved = [];
  for (const name of files) {
    const bytes = await fetchSeoDataFile(name, options);
    // Validate JSON syntax without printing payload
    JSON.parse(bytes.toString('utf-8'));
    const outPath = path.join(targetDir, name);
    fs.writeFileSync(outPath, bytes);
    saved.push(outPath);
  }
  return saved;
}

function parseArgs(argv) {
  const args = {
    action: 'dry-run',
    outDir: path.resolve(process.cwd(), 'data/seo_data_cache'),
    singlePath: null,
    baseUrl: process.env.TRISS_HUB_BASE_URL || DEFAULT_ALTARE_BASE_URL,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i];
    if (tok === '--list') args.action = 'list';
    else if (tok === '--pull') args.action = 'pull';
    else if (tok === '--dry-run') args.action = 'dry-run';
    else if (tok === '--out-dir' && argv[i + 1]) args.outDir = path.resolve(argv[++i]);
    else if (tok === '--path' && argv[i + 1]) args.singlePath = argv[++i];
    else if (tok === '--base-url' && argv[i + 1]) args.baseUrl = argv[++i];
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.action === 'dry-run') {
    const listUrl = buildSeoDataUrl(args.baseUrl, null);
    const sampleUrl = buildSeoDataUrl(args.baseUrl, 'sample.json');
    console.info(`altare DRY_RUN list_endpoint=${listUrl} item_endpoint_example=${sampleUrl}`);
    return;
  }

  if (args.action === 'list') {
    const files = await listSeoDataFiles({ baseUrl: args.baseUrl });
    console.info(`altare LIST_COMPLETE bucket=${SEO_DATA_BUCKET} count=${files.length}`);
    for (const f of files) {
      console.info(`  - ${f}`);
    }
    return;
  }

  if (args.action === 'pull') {
    if (args.singlePath) {
      const cleanName = validateSeoDataFilename(args.singlePath);
      const bytes = await fetchSeoDataFile(cleanName, { baseUrl: args.baseUrl });
      fs.mkdirSync(args.outDir, { recursive: true });
      fs.writeFileSync(path.join(args.outDir, cleanName), bytes);
      console.info(`altare PULL_COMPLETE bucket=${SEO_DATA_BUCKET} count=1`);
      return;
    }
    const saved = await pullSeoDataBucket(args.outDir, { baseUrl: args.baseUrl });
    console.info(`altare PULL_COMPLETE bucket=${SEO_DATA_BUCKET} count=${saved.length}`);
  }
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main().catch((err) => {
    console.error(`altare ERROR: ${err instanceof Error ? err.message : 'Unexpected error'}`);
    process.exit(1);
  });
}
