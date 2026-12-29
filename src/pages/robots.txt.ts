import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
  const base = (site?.toString() || 'https://example.invalid').replace(/\/+$/, '');
  // /go/ holds affiliate redirect placeholders; they stay noindex and are also
  // kept out of crawling here (A0 Phase 1 requirement).
  const body = `User-agent: *\nAllow: /\nDisallow: /go/\n\nSitemap: ${base}/sitemap-index.xml\n`;
  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
