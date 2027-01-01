import type { APIRoute } from 'astro';
import { getAllModels, getAllTools, getSnapshotDate } from '../lib/hub-data';

export const GET: APIRoute = ({ site }) => {
  const base = (site?.toString() || 'https://alexander-fisher114514.github.io').replace(/\/+$/, '');
  const models = getAllModels();
  const tools = getAllTools();
  const lastmod = getSnapshotDate();

  // Strictly exclude /go/* and /404
  const paths = [
    '/',
    '/models/',
    '/rankings/',
    '/rankings/capability/',
    ...models.map((m) => `/models/${m.slug}/`),
    '/news/',
    '/news/changes/',
    '/news/archive/',
    '/tools/',
    ...tools.map((t) => `/tools/${t.slug}/`),
    '/perks/',
    '/perks/bundles/',
    '/about/',
    '/disclosure/',
  ];

  const urlsXml = paths
    .map(
      (p) => `  <url>
    <loc>${base}${p}</loc>
    <lastmod>${lastmod}</lastmod>
  </url>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlsXml}
</urlset>
`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
};
