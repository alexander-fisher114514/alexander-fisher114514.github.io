/**
 * Cloudflare Pages Function for /go/[slug]
 * Executes 302 Found redirect with Cache-Control: no-store and status-machine fallback.
 */
import registry from '../../data/affiliate-links.json';

export async function onRequestGet(context) {
  const slug = String(context.params?.slug || '').toLowerCase();
  const url = new URL(context.request.url);
  const srcPage = url.searchParams.get('src') || 'direct';
  const slot = url.searchParams.get('slot') || 'direct';

  const entry = (registry.links || []).find((item) => item.slug === slug);
  let target = '/perks/';

  if (entry) {
    if (entry.status === 'active' && typeof entry.target_url === 'string' && entry.target_url.startsWith('https://')) {
      target = entry.target_url;
    } else if (typeof entry.official_url === 'string' && entry.official_url.startsWith('https://')) {
      target = entry.official_url;
    }
  }

  console.info(
    JSON.stringify({
      event: 'go_redirect',
      slug,
      status: entry?.status || 'not_found',
      src_page: srcPage,
      slot,
      utc: new Date().toISOString(),
    })
  );

  const destination = target.startsWith('https://') ? target : new URL(target, url.origin).toString();
  return new Response(null, {
    status: 302,
    headers: {
      Location: destination,
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}
