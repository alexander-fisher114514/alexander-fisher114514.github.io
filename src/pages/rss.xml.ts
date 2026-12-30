import type { APIRoute } from 'astro';
import {
  NEWS_CATEGORY_LABELS,
  SITE_NAME,
  SITE_SUBTITLE,
  getActive10dNews,
  getChangelogNews,
  getClassifiedPerks,
} from '../lib/hub-data';

function escXml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export const GET: APIRoute = ({ site }) => {
  const base = (site?.toString() || 'https://alexander-fisher114514.github.io').replace(/\/+$/, '');
  const recentNews = getActive10dNews();
  const changes = getChangelogNews();
  const { evergreen } = getClassifiedPerks();

  const seenIds = new Set<string>();
  const feedEntries: { title: string; link: string; date: string; desc: string; guid: string }[] = [];

  for (const item of [...recentNews, ...changes]) {
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    feedEntries.push({
      title: `[${item.impact_level}级 · ${NEWS_CATEGORY_LABELS[item.category]}] ${item.title}`,
      link: `${base}/news/#${item.id}`,
      date: new Date(`${item.publish_date}T08:00:00Z`).toUTCString(),
      desc: `${item.summary} 实操建议：${item.so_what}`,
      guid: `${base}/news/#${item.id}`,
    });
  }

  for (const perk of evergreen.slice(0, 5)) {
    feedEntries.push({
      title: `[常青福利已核验] ${perk.title} — ${perk.benefit_headline}`,
      link: `${base}/perks/#${perk.slug}`,
      date: new Date(`${perk.last_verified_at}T08:00:00Z`).toUTCString(),
      desc: `${perk.description || perk.benefit_headline}（门槛：${perk.requirements.region_note}）`,
      guid: `${base}/perks/#${perk.slug}`,
    });
  }

  const itemsXml = feedEntries
    .map(
      (it) => `    <item>
      <title>${escXml(it.title)}</title>
      <link>${escXml(it.link)}</link>
      <guid isPermaLink="true">${escXml(it.guid)}</guid>
      <pubDate>${escXml(it.date)}</pubDate>
      <description>${escXml(it.desc)}</description>
    </item>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escXml(`${SITE_NAME} · ${SITE_SUBTITLE}`)}</title>
    <link>${escXml(`${base}/`)}</link>
    <description>${escXml('近 10 天 AI 模型要闻、价格异动日志与已核验合规开发者福利订阅源')}</description>
    <language>zh-cn</language>
${itemsXml}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
    },
  });
};
