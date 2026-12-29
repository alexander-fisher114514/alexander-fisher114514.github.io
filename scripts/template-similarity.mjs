/**
 * v2 low-template gate (red-team hardening, 2026-12-29).
 *
 * Compares the visible article text of one page with its sibling pages using
 * 8-word shingles. A page may not share more than half of its shingles with
 * the union of its siblings (MAX_TEMPLATE_SHARED_SHINGLE_RATIO = 0.5).
 */

export function stripTags(html) {
  return String(html ?? '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function shingles(text, n = 8) {
  const tokens = String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const set = new Set();
  if (tokens.length === 0) return set;
  if (tokens.length < n) {
    set.add(tokens.join(' '));
    return set;
  }
  for (let i = 0; i <= tokens.length - n; i += 1) {
    set.add(tokens.slice(i, i + n).join(' '));
  }
  return set;
}

/**
 * Share of textA's shingles that also appear in the union of otherTexts.
 * Identical text -> 1, disjoint text -> 0.
 */
export function sharedRatio(textA, otherTexts, n = 8) {
  const a = shingles(textA, n);
  if (a.size === 0) return 0;
  const others = new Set();
  for (const text of otherTexts ?? []) {
    for (const shingle of shingles(text, n)) {
      others.add(shingle);
    }
  }
  let shared = 0;
  for (const shingle of a) {
    if (others.has(shingle)) shared += 1;
  }
  return shared / a.size;
}

/**
 * Visible text of the page's <article data-article-body="true"> block, with a
 * fallback to the <main> block for pages that do not carry the marker.
 */
export function extractArticleText(html) {
  const article = String(html ?? '').match(
    /<article\b[^>]*data-article-body="true"[^>]*>([\s\S]*?)<\/article>/i
  );
  if (article) return stripTags(article[1]);
  const main = String(html ?? '').match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  return stripTags(main ? main[1] : html);
}

/* CLI: pnpm run template:similarity [distDir] — prints the shared shingle ratio
   of every built compare page against its siblings and exits 1 when any page
   is above the threshold. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const distDir = path.resolve(process.argv[2] ?? 'dist');
  const compareDir = path.join(distDir, 'compare');
  const threshold = 0.5;
  if (!existsSync(compareDir)) {
    console.error(`template-similarity: no compare directory under ${distDir}`);
    process.exit(1);
  }
  const slugs = readdirSync(compareDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((slug) => existsSync(path.join(compareDir, slug, 'index.html')));
  const pages = slugs
    .map((slug) => ({
      slug,
      html: readFileSync(path.join(compareDir, slug, 'index.html'), 'utf-8'),
    }))
    .filter((page) => page.html.includes('data-compare-canonical="true"') && !page.html.includes('data-redirect-page="true"'))
    .map((page) => ({ slug: page.slug, text: extractArticleText(page.html) }));
  let failed = false;
  for (const page of pages) {
    const others = pages.filter((other) => other.slug !== page.slug).map((other) => other.text);
    const ratio = sharedRatio(page.text, others);
    const status = ratio <= threshold ? 'ok' : 'over-threshold';
    if (status !== 'ok') failed = true;
    console.info(
      `template-similarity page=/compare/${page.slug}/ shared=${ratio.toFixed(3)} threshold=${threshold} status=${status}`
    );
  }
  if (pages.length === 0) console.info('template-similarity pages=0');
  if (failed) process.exit(1);
}
