/**
 * v2 sitemap builder (red-team hardening, 2026-12-29).
 *
 * Rules:
 * - No <changefreq>, no <priority>.
 * - <lastmod> only moves when the page's content hash changes; the value is the
 *   page's own data `data-updated-at` date, never the build clock.
 * - Only pages whose <main> carries data-indexable="true" (and that do not ship
 *   a noindex robots meta) are listed. Redirect pages have no <main> and are
 *   therefore never listed.
 * - State lives in data/sitemap-state.json: { pages: { [urlPath]: { contentHash, lastmod } } }.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const SITEMAP_FALLBACK_UPDATED_AT = '2026-12-29';

/**
 * Decide the <lastmod> for one URL.
 * Same content hash + valid previous lastmod -> keep the previous lastmod.
 * Anything else -> the page's data updatedAt (which must be YYYY-MM-DD).
 * The current clock is never used.
 */
export function resolveLastmod(prevEntry, contentHash, updatedAt) {
  if (!ISO_DATE_RE.test(String(updatedAt ?? ''))) {
    throw new Error(`resolveLastmod: updatedAt must be YYYY-MM-DD, got "${updatedAt}"`);
  }
  if (
    prevEntry &&
    typeof prevEntry === 'object' &&
    prevEntry.contentHash === contentHash &&
    ISO_DATE_RE.test(String(prevEntry.lastmod ?? ''))
  ) {
    return { lastmod: prevEntry.lastmod, changed: false };
  }
  return { lastmod: updatedAt, changed: true };
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSitemapXml(entries) {
  const urls = (entries ?? []).map((entry) => {
    if (!entry || !entry.loc) {
      throw new Error('buildSitemapXml: every entry needs a loc');
    }
    if (!ISO_DATE_RE.test(String(entry.lastmod ?? ''))) {
      throw new Error(`buildSitemapXml: ${entry.loc} needs a YYYY-MM-DD lastmod`);
    }
    return `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>\n    <lastmod>${entry.lastmod}</lastmod>\n  </url>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

export function buildSitemapIndexXml(sitemaps) {
  const items = (sitemaps ?? []).map((item) => {
    const loc = typeof item === 'string' ? item : item?.loc;
    if (!loc) throw new Error('buildSitemapIndexXml: every sitemap needs a loc');
    const lastmod = typeof item === 'object' && item?.lastmod ? item.lastmod : null;
    if (lastmod && !ISO_DATE_RE.test(String(lastmod))) {
      throw new Error(`buildSitemapIndexXml: invalid lastmod for ${loc}`);
    }
    return [
      '  <sitemap>',
      `    <loc>${escapeXml(loc)}</loc>`,
      ...(lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : []),
      '  </sitemap>',
    ].join('\n');
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...items,
    '</sitemapindex>',
    '',
  ].join('\n');
}

function walkHtml(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '_astro') continue;
      walkHtml(full, acc);
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      acc.push(full);
    }
  }
  return acc;
}

function htmlToUrlPath(distDir, filePath) {
  const rel = path.relative(distDir, filePath).split(path.sep).join('/');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return `/${rel.slice(0, -'index.html'.length)}`;
  return `/${rel}`;
}

/**
 * Collect pages that are allowed in the sitemap:
 * <main ... data-indexable="true"> and no noindex robots meta.
 */
export function collectIndexablePages(distDir) {
  const pages = [];
  for (const filePath of walkHtml(distDir)) {
    const html = fs.readFileSync(filePath, 'utf-8');
    const mainMatch = html.match(/<main\b[^>]*>/i);
    if (!mainMatch) continue;
    const mainTag = mainMatch[0];
    if (!/data-indexable\s*=\s*"true"/i.test(mainTag)) continue;
    if (/<meta[^>]+name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html)) continue;
    const updatedMatch = mainTag.match(/data-updated-at\s*=\s*"([^"]*)"/i);
    const updatedAt =
      updatedMatch && ISO_DATE_RE.test(updatedMatch[1]) ? updatedMatch[1] : SITEMAP_FALLBACK_UPDATED_AT;
    pages.push({
      path: filePath,
      urlPath: htmlToUrlPath(distDir, filePath),
      updatedAt,
      contentHash: crypto.createHash('sha256').update(html).digest('hex'),
    });
  }
  pages.sort((a, b) => a.urlPath.localeCompare(b.urlPath));
  return pages;
}

export function runSitemapV2({ distDir, siteUrl, statePath }) {
  const base = String(siteUrl || 'https://example.invalid').replace(/\/+$/, '');
  const pages = collectIndexablePages(distDir);
  let prevState = { pages: {} };
  if (statePath && fs.existsSync(statePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(statePath, 'utf-8'));
      if (parsed && typeof parsed === 'object' && parsed.pages) prevState = parsed;
    } catch {
      prevState = { pages: {} };
    }
  }
  const nextPages = {};
  const entries = [];
  let changed = 0;
  let unchanged = 0;
  for (const page of pages) {
    const prev = prevState.pages[page.urlPath];
    const { lastmod, changed: didChange } = resolveLastmod(prev, page.contentHash, page.updatedAt);
    if (didChange) changed += 1;
    else unchanged += 1;
    nextPages[page.urlPath] = { contentHash: page.contentHash, lastmod };
    entries.push({ loc: `${base}${page.urlPath}`, lastmod });
  }
  fs.writeFileSync(path.join(distDir, 'sitemap-0.xml'), buildSitemapXml(entries), 'utf-8');
  fs.writeFileSync(
    path.join(distDir, 'sitemap-index.xml'),
    buildSitemapIndexXml([`${base}/sitemap-0.xml`]),
    'utf-8'
  );
  if (statePath) {
    fs.mkdirSync(path.dirname(statePath), { recursive: true });
    fs.writeFileSync(
      statePath,
      `${JSON.stringify({ version: 'sitemap-state-v2', pages: nextPages }, null, 2)}\n`,
      'utf-8'
    );
  }
  console.info(`sitemap-v2 pages=${pages.length} changed=${changed} unchanged=${unchanged}`);
  return { pages: pages.length, changed, unchanged, entries };
}
