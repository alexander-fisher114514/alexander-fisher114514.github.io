/**
 * Post-build feeds for the Triss-Tools static site (2026-12-30).
 *
 * Writes two plain files into dist/ after `astro build`:
 * - /rss.xml   RSS 2.0 feed, brand Triss-Tools, real (non-skeleton, non-redirect) pages only
 * - /llms.txt  llmstxt.org-style index of the same pages, brand Triss-Tools
 *
 * Everything is derived from the built HTML (title, meta description,
 * data-updated-at, data-page-kind), so the brand name and page list never
 * drift from the pages themselves. No build clock is written into the feed.
 */
import fs from 'node:fs';
import path from 'node:path';

const BRAND = 'Triss-Tools';

function decodeEntities(text) {
  return String(text ?? '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&middot;/g, '·')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–');
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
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

/** Collect real, publicly readable pages: built HTML, not a redirect, not a skeleton preview. */
export function collectFeedPages(distDir) {
  const pages = [];
  for (const filePath of walkHtml(distDir)) {
    const html = fs.readFileSync(filePath, 'utf-8');
    if (html.includes('data-redirect-page="true"')) continue;
    const mainTag = html.match(/<main\b[^>]*>/i)?.[0] ?? '';
    if (!mainTag) continue;
    if (/data-skeleton-preview\s*=\s*"true"/i.test(mainTag)) continue;
    if (/data-affiliate-go-slot=/i.test(html)) continue;
    const kind = mainTag.match(/data-page-kind\s*=\s*"([^"]+)"/i)?.[1] ?? 'page';
    const updatedAt = mainTag.match(/data-updated-at\s*=\s*"([^"]+)"/i)?.[1] ?? '';
    const rawTitle = decodeEntities(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '').trim();
    const title = rawTitle
      .replace(new RegExp(`\\s*[|｜—-]\\s*${BRAND}\\s*$`), '')
      .replace(new RegExp(`^${BRAND}\\s*[|｜—-]\\s*`), '')
      .trim();
    const description = decodeEntities(
      html.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1] ?? ''
    ).trim();
    pages.push({
      urlPath: htmlToUrlPath(distDir, filePath),
      kind,
      title: title || BRAND,
      description,
      updatedAt,
    });
  }
  pages.sort((a, b) => {
    if (a.updatedAt !== b.updatedAt) return a.updatedAt < b.updatedAt ? 1 : -1;
    return a.urlPath.localeCompare(b.urlPath);
  });
  return pages;
}

export function buildRssXml(siteUrl, pages, brand = BRAND) {
  const base = String(siteUrl || 'https://example.invalid').replace(/\/+$/, '');
  const items = pages.map((page) => {
    const pubDate = /^\d{4}-\d{2}-\d{2}$/.test(page.updatedAt)
      ? `    <pubDate>${page.updatedAt}T00:00:00+08:00</pubDate>\n`
      : '';
    return [
      '    <item>',
      `      <title>${escapeXml(page.title)}</title>`,
      `      <link>${escapeXml(`${base}${page.urlPath}`)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(`${base}${page.urlPath}`)}</guid>`,
      `      <description>${escapeXml(page.description)}</description>`,
      pubDate ? pubDate.trimEnd() : null,
      '    </item>',
    ]
      .filter(Boolean)
      .join('\n');
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(brand)}</title>`,
    `    <link>${escapeXml(`${base}/`)}</link>`,
    `    <description>${escapeXml(
      `${brand}：大模型 API 价格、云 GPU 每小时报价与开发者工具平替的静态编辑台，价格逐条标注官方来源与核验日期。`
    )}</description>`,
    '    <language>zh-Hans</language>',
    `    <atom:link href="${escapeXml(`${base}/rss.xml`)}" rel="self" type="application/rss+xml" />`,
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}

const SECTION_BY_KIND = [
  ['价格与榜单', new Set(['hub', 'model-pricing', 'free-tier'])],
  ['关于与披露', new Set(['trust'])],
];

export function buildLlmsTxt(siteUrl, pages, brand = BRAND) {
  const base = String(siteUrl || 'https://example.invalid').replace(/\/+$/, '');
  const lines = [
    `# ${brand}`,
    '',
    `> ${brand} 是一个静态编辑站点，整理大模型 API 价格、云 GPU 按小时报价与开发者工具平替方案。每条价格都标注官方来源链接与核验日期；合作推广链接逐处标注，不影响排序与结论。`,
    '',
    '网站品牌：Triss-Tools。微信公众号「小特的效率库」保留原名，用于同一编辑内容的引流标注。',
    '',
  ];
  const used = new Set();
  for (const [heading, kinds] of SECTION_BY_KIND) {
    const group = pages.filter((page) => kinds.has(page.kind));
    if (group.length === 0) continue;
    lines.push(`## ${heading}`, '');
    for (const page of group) {
      used.add(page.urlPath);
      const note = page.description ? `: ${page.description}` : '';
      lines.push(`- [${page.title}](${base}${page.urlPath})${note}`);
    }
    lines.push('');
  }
  const rest = pages.filter((page) => !used.has(page.urlPath));
  if (rest.length > 0) {
    lines.push('## 其他页面', '');
    for (const page of rest) {
      const note = page.description ? `: ${page.description}` : '';
      lines.push(`- [${page.title}](${base}${page.urlPath})${note}`);
    }
    lines.push('');
  }
  lines.push('## 订阅与索引', '');
  lines.push(`- [RSS 订阅](${base}/rss.xml)`);
  lines.push(`- [站点地图](${base}/sitemap-index.xml)`);
  lines.push('');
  return lines.join('\n');
}

export function runFeedsV2({ distDir, siteUrl }) {
  const pages = collectFeedPages(distDir);
  fs.writeFileSync(path.join(distDir, 'rss.xml'), buildRssXml(siteUrl, pages), 'utf-8');
  fs.writeFileSync(path.join(distDir, 'llms.txt'), buildLlmsTxt(siteUrl, pages), 'utf-8');
  console.info(`feeds-v2 rss_items=${pages.length} files=rss.xml,llms.txt`);
  return { pages: pages.length };
}
