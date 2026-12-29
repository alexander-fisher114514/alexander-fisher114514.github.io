#!/usr/bin/env node
/**
 * v2 IndexNow push (red-team hardening, 2026-12-29).
 *
 * IndexNow is honoured by Bing, Yandex, Seznam, Naver, Yep, Internet Archive
 * and Amazonbot. It has no direct effect on Google indexing, which still relies
 * on crawling and internal links.
 *
 * Safety rules:
 * - INDEXNOW_KEY comes from the environment and is never hard-coded.
 * - One POST carries at most 10,000 URLs; larger lists are chunked.
 * - --dry-run reads the sitemap and prints the plan without any network call.
 * - Logs print counts and status codes only, never the key.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const MAX_URLS_PER_POST = 10000;
export const DEFAULT_ENDPOINT = 'https://api.indexnow.org/indexnow';

export function chunkUrls(urls, size = MAX_URLS_PER_POST) {
  if (!Number.isInteger(size) || size <= 0) {
    throw new Error(`chunkUrls: size must be a positive integer, got ${size}`);
  }
  const out = [];
  const list = Array.isArray(urls) ? urls : [];
  for (let i = 0; i < list.length; i += size) {
    out.push(list.slice(i, i + size));
  }
  return out;
}

export function extractUrlsFromSitemap(xml) {
  const urls = [];
  const re = /<loc>\s*([^<\s]+)\s*<\/loc>/g;
  let match;
  while ((match = re.exec(String(xml ?? ''))) !== null) {
    urls.push(match[1].trim());
  }
  return urls;
}

export function buildIndexNowPayload({ host, key, keyLocation, urlList }) {
  if (!host) throw new Error('buildIndexNowPayload: host is required');
  if (!key) throw new Error('buildIndexNowPayload: key is required');
  if (!keyLocation) throw new Error('buildIndexNowPayload: keyLocation is required');
  if (!Array.isArray(urlList) || urlList.length === 0) {
    throw new Error('buildIndexNowPayload: urlList must be a non-empty array');
  }
  if (urlList.length > MAX_URLS_PER_POST) {
    throw new Error(`buildIndexNowPayload: at most ${MAX_URLS_PER_POST} URLs per POST`);
  }
  return { host, key, keyLocation, urlList };
}

export async function pushIndexNow(urls, options = {}) {
  const {
    env = process.env,
    fetchImpl = fetch,
    endpoint = DEFAULT_ENDPOINT,
    dryRun = false,
  } = options;
  const key = env.INDEXNOW_KEY;
  if (!key && !dryRun) {
    throw new Error(
      'INDEXNOW_KEY is not set. Export INDEXNOW_KEY (and host the key file at /<key>.txt) or pass --dry-run.'
    );
  }
  const list = (Array.isArray(urls) ? urls : []).filter(
    (url) => typeof url === 'string' && /^https?:\/\//i.test(url)
  );
  if (list.length === 0) {
    throw new Error('pushIndexNow: no absolute URLs to submit');
  }
  const base = String(env.SITE_URL || new URL(list[0]).origin).replace(/\/+$/, '');
  const host = new URL(base).host;
  const keyLocation = env.INDEXNOW_KEY_LOCATION || `${base}/${key || 'dry-run'}.txt`;
  const chunks = chunkUrls(list, MAX_URLS_PER_POST);
  if (dryRun) {
    return { chunks: chunks.length, urls: list.length, skipped: true, statuses: [], host };
  }
  const statuses = [];
  for (const chunk of chunks) {
    const payload = buildIndexNowPayload({ host, key, keyLocation, urlList: chunk });
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(payload),
    });
    statuses.push(response.status);
  }
  return { chunks: chunks.length, urls: list.length, statuses, host };
}

/** Log line that is safe to print: counts, status codes, and key=redacted. */
export function formatSafeIndexNowLog(action, { urls = 0, chunks = 0, status = 'n/a' } = {}) {
  return `indexnow ${String(action).toUpperCase()} urls=${urls} chunks=${chunks} status=${status} key=redacted`;
}

function parseArgs(argv) {
  const args = { dryRun: false, sitemap: null, endpoint: DEFAULT_ENDPOINT };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') args.dryRun = true;
    else if (arg === '--sitemap') args.sitemap = argv[++i];
    else if (arg === '--endpoint') args.endpoint = argv[++i];
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const sitemapPath = path.resolve(root, args.sitemap || 'dist/sitemap-0.xml');
  if (!fs.existsSync(sitemapPath)) {
    throw new Error(`Sitemap not found: ${sitemapPath}. Run the build first.`);
  }
  const urls = extractUrlsFromSitemap(fs.readFileSync(sitemapPath, 'utf-8'));
  const result = await pushIndexNow(urls, {
    env: process.env,
    endpoint: args.endpoint,
    dryRun: args.dryRun,
  });
  if (result.skipped) {
    console.info(formatSafeIndexNowLog('dry-run', { urls: result.urls, chunks: result.chunks, status: 'skipped' }));
    return;
  }
  // Host the key file next to the built sitemap so IndexNow can verify the key.
  const distDir = path.join(root, 'dist');
  if (fs.existsSync(distDir) && process.env.INDEXNOW_KEY) {
    fs.writeFileSync(path.join(distDir, `${process.env.INDEXNOW_KEY}.txt`), process.env.INDEXNOW_KEY, 'utf-8');
    console.info('indexnow KEYFILE written=dist/<redacted>.txt');
  }
  console.info(
    formatSafeIndexNowLog('push', {
      urls: result.urls,
      chunks: result.chunks,
      status: result.statuses.join(','),
    })
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`indexnow ERROR ${error?.message || error}`);
    process.exitCode = 1;
  });
}
