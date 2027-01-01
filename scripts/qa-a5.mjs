import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BLOCKED_SOURCE_IDS,
  CARDS_DIR,
  COMMERCIAL_SOURCE_IDS,
  DATA_DIR,
  HISTORICAL_SOURCE_IDS,
  NORMALIZATION_DIMENSIONS,
  PRESET_IDS,
  RADAR_AXIS_DIMENSIONS,
  RADAR_EXCLUDED_DIMENSIONS,
  ROOT,
  SCHEMA_FILES,
  THINKING_TIERS,
  assertCommercialMode,
  compileAllSchemas,
  loadSources,
  readJson,
  readText,
  sourceMap,
  validateSourcesDoc,
  validateWithSchema,
} from './data-foundation-lib.mjs';
import { NORMALIZATION_PARAMS, buildNormalized } from './normalize-models.mjs';
import { buildRankings } from './ranking-lib.mjs';

const STRICT_POSITIVE_METRICS = new Set(['ttft_ms', 'tps', 'agent_tps', 'cost_per_task_usd']);
const BANNED_PATTERNS = [
  { name: 'crypto', pattern: /\b(bitcoin|ethereum|cryptocurrency|crypto\s+(?:exchange|token|airdrop|casino|wallet)|web3|airdrop)\b/i },
  { name: 'crypto-cn', pattern: /区块链|加密货币|炒币|虚拟货币/ },
  { name: 'xiaohongshu', pattern: /xiaohongshu|小红书|rednote/i },
];

function fail(message) {
  throw new Error(message);
}

function check(name, fn) {
  try {
    const details = fn();
    return { name, ok: true, details: details ?? null };
  } catch (error) {
    return { name, ok: false, error: String(error?.message || error) };
  }
}

async function checkAsync(name, fn) {
  try {
    const details = await fn();
    return { name, ok: true, details: details ?? null };
  } catch (error) {
    return { name, ok: false, error: String(error?.message || error) };
  }
}

async function listHtmlFiles(dir) {
  const out = [];
  async function walk(current) {
    let entries;
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.name.endsWith('.html')) out.push(full);
    }
  }
  await walk(dir);
  return out;
}

async function listJsonFiles(dir) {
  const out = [];
  async function walk(current) {
    let entries;
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.name.endsWith('.json')) out.push(full);
    }
  }
  await walk(dir);
  return out;
}

export function findBannedTopicHits(text) {
  return BANNED_PATTERNS.filter(({ pattern }) => pattern.test(text)).map(({ name }) => name);
}

function scanBanned(text, label, hits) {
  for (const name of findBannedTopicHits(text)) hits.push({ label, pattern: name });
}

function assertAllowedSources(sourceIds, sources, label) {
  for (const sourceId of sourceIds) {
    const source = sources.get(sourceId);
    if (!source) fail(`${label}: unknown source ${sourceId}`);
    if (source.commercial_ok !== true) fail(`${label}: non-commercial source ${sourceId}`);
    if (BLOCKED_SOURCE_IDS.includes(sourceId)) fail(`${label}: blocked source ${sourceId}`);
    if (HISTORICAL_SOURCE_IDS.includes(sourceId)) fail(`${label}: historical-only source ${sourceId}`);
  }
}

function assertNoFixture(rows, label) {
  const fixtures = rows.filter((row) => row.is_fixture_example !== false);
  if (fixtures.length > 0) fail(`${label}: ${fixtures.length} fixture rows present`);
}

export function assertMeasurementRows(rows, sources) {
  for (const row of rows) {
    assertAllowedSources([row.source_id], sources, `measurement ${row.model_key}/${row.metric}`);
    if (STRICT_POSITIVE_METRICS.has(row.metric) && row.value === 0) {
      fail(`${row.model_key}/${row.metric}: zero used as a measurement`);
    }
    if (row.value === 0 && row.missing_reason !== null) {
      fail(`${row.model_key}/${row.metric}: missing value filled with 0`);
    }
    if (row.value === null && !row.missing_reason) {
      fail(`${row.model_key}/${row.metric}: null value lacks missing_reason`);
    }
  }
  const zeroFilled = rows.filter((row) => row.value === 0 && row.missing_reason);
  if (zeroFilled.length > 0) fail(`${zeroFilled.length} zero-filled missing rows`);
  return true;
}

async function readCards() {
  const files = (await fs.readdir(CARDS_DIR)).filter((file) => file.endsWith('.json')).sort();
  return Promise.all(files.map(async (file) => ({ file, card: await readJson(path.join(CARDS_DIR, file)) })));
}

export async function runA5Checks({ checkDist = false, silent = true } = {}) {
  await compileAllSchemas();
  const sourcesDoc = await loadSources();
  const sources = sourceMap(sourcesDoc);
  const checks = [];

  checks.push(
    check('commercial_mode', () => {
      assertCommercialMode(sourcesDoc);
      const commercial = sourcesDoc.sources.filter((source) => source.commercial_ok === true);
      const blocked = sourcesDoc.sources.filter((source) => source.commercial_ok === false);
      if (commercial.length !== 11 || blocked.length !== 5) fail('expected 11 commercial + 5 blocked sources');
      return { commercial: commercial.length, blocked: blocked.length };
    }),
  );

  checks.push(
    check('sources_policy', () => {
      validateSourcesDoc(sourcesDoc);
      for (const id of COMMERCIAL_SOURCE_IDS) {
        if (sources.get(id).commercial_ok !== true) fail(`${id} must be commercial_ok`);
      }
      for (const id of BLOCKED_SOURCE_IDS) {
        if (sources.get(id).commercial_ok !== false) fail(`${id} must be commercial_ok:false`);
      }
      if (!sources.get('epoch_ai').citation?.bibtex?.includes('@')) {
        fail('epoch_ai must carry BibTeX attribution');
      }
      if (!String(sources.get('artificial_analysis').endpoints?.v2_models || '').includes('/api/v2/')) {
        fail('artificial_analysis must use /api/v2/* only');
      }
      return { sources: sourcesDoc.sources.length };
    }),
  );

  checks.push(
    check('schemas_compile', () => {
      for (const name of Object.keys(SCHEMA_FILES)) {
        if (!SCHEMA_FILES[name].endsWith('.schema.json')) fail(`${name} filename must end with .schema.json`);
      }
      return { schemas: Object.keys(SCHEMA_FILES) };
    }),
  );

  const radarWeights = await readJson(path.join(DATA_DIR, 'radar-weights.json'));
  checks.push(
    check('radar_weights_schema', () => {
      validateWithSchema('radar_metrics', radarWeights);
      const keys = radarWeights.axes.map((axis) => axis.key);
      if (JSON.stringify(keys) !== JSON.stringify(RADAR_AXIS_DIMENSIONS)) {
        fail(`radar axes must be ${RADAR_AXIS_DIMENSIONS.join(', ')}`);
      }
      // Every axis must read from the matching normalization dimension, and the
      // excluded spec/cost dimensions must be declared instead of silently dropped.
      for (const axis of radarWeights.axes) {
        const expected = NORMALIZATION_DIMENSIONS.indexOf(axis.key);
        if (axis.dim_index !== expected) fail(`${axis.key}: dim_index must be ${expected}`);
      }
      const excluded = (radarWeights.excluded_axes ?? []).map((axis) => axis.key);
      if (JSON.stringify(excluded) !== JSON.stringify(RADAR_EXCLUDED_DIMENSIONS)) {
        fail(`excluded_axes must be ${RADAR_EXCLUDED_DIMENSIONS.join(', ')}`);
      }
      for (const key of RADAR_EXCLUDED_DIMENSIONS) {
        if (keys.includes(key)) fail(`${key} must not be a radar axis`);
      }
      const presetIds = radarWeights.presets.map((preset) => preset.id);
      if (JSON.stringify(presetIds) !== JSON.stringify(PRESET_IDS)) fail(`radar presets must be ${PRESET_IDS.join(', ')}`);
      for (const preset of radarWeights.presets) {
        const weightKeys = Object.keys(preset.weights);
        if (weightKeys.length !== RADAR_AXIS_DIMENSIONS.length) fail(`${preset.id}: weight count mismatch`);
        for (const key of RADAR_AXIS_DIMENSIONS) {
          if (typeof preset.weights[key] !== 'number') fail(`${preset.id}: missing weight ${key}`);
        }
        const total = Object.values(preset.weights).reduce((sum, value) => sum + value, 0);
        if (Math.abs(total - 1) > 0.001) fail(`${preset.id}: weights sum to ${total}`);
      }
      return { presets: presetIds.length };
    }),
  );

  const cardFiles = await readCards();
  checks.push(
    check('model_cards_schema', () => {
      if (cardFiles.length < 20 || cardFiles.length > 30) fail(`expected 20-30 model cards, got ${cardFiles.length}`);
      const ids = new Set();
      const slugs = new Set();
      for (const { file, card } of cardFiles) {
        validateWithSchema('model_card', card);
        if (card.is_fixture_example !== false) fail(`${file}: fixture card in live catalog`);
        if (ids.has(card.canonical_model_id)) fail(`duplicate canonical_model_id ${card.canonical_model_id}`);
        if (slugs.has(card.slug)) fail(`duplicate slug ${card.slug}`);
        ids.add(card.canonical_model_id);
        slugs.add(card.slug);
        const keys = Object.keys(card.dimensions);
        if (JSON.stringify(keys) !== JSON.stringify(NORMALIZATION_DIMENSIONS)) {
          fail(`${file}: dimensions must be the eight reference keys`);
        }
        for (const variant of card.variants) {
          if (!THINKING_TIERS.includes(variant.thinking_tier)) fail(`${file}: bad thinking_tier ${variant.thinking_tier}`);
          if (variant.ttft_ms === 0 || variant.tps === 0 || variant.est_cost_per_task_usd === 0) {
            fail(`${file}: missing measurement filled with 0`);
          }
        }
        if (card.external_notes?.swebench_verified_historical !== null) {
          fail(`${file}: SWE-bench Verified must stay historical/null`);
        }
        assertAllowedSources(card.sources.map((source) => source.source_id), sources, file);
      }
      return { cards: cardFiles.length };
    }),
  );

  const affiliateLinks = await readJson(path.join(ROOT, 'data', 'affiliate-links.json'));
  checks.push(
    check('affiliate_links_schema', () => {
      validateWithSchema('affiliate_link', affiliateLinks);
      for (const link of affiliateLinks.links) {
        if (link.is_crypto_free !== true) fail(`${link.slug}: affiliate link must stay crypto-free`);
        if (link.status === 'active' && !link.target_url) fail(`${link.slug}: active link needs a target`);
      }
      return { links: affiliateLinks.links.length };
    }),
  );

  const [newsItems, toolItems, perkItems] = await Promise.all([
    readJson(path.join(ROOT, 'data', 'news', 'news.json')),
    readJson(path.join(ROOT, 'data', 'tools', 'tools.json')),
    readJson(path.join(ROOT, 'data', 'perks', 'perks.json')),
  ]);

  checks.push(
    check('news_tools_perks_schemas', () => {
      if (!Array.isArray(newsItems) || newsItems.length < 5) fail('expected >= 5 news items');
      assertNoFixture(newsItems, 'news');
      for (const item of newsItems) validateWithSchema('news_item', item);

      if (!Array.isArray(toolItems) || toolItems.length < 6) fail('expected >= 6 tool items');
      assertNoFixture(toolItems, 'tools');
      for (const item of toolItems) validateWithSchema('tool_item', item);

      if (!Array.isArray(perkItems) || perkItems.length < 5) fail('expected >= 5 perk items');
      assertNoFixture(perkItems, 'perks');
      for (const item of perkItems) {
        validateWithSchema('perk_item', item);
        if (item.is_crypto_excluded_checked !== true) fail(`${item.slug}: crypto check required`);
      }
      return { news: newsItems.length, tools: toolItems.length, perks: perkItems.length };
    }),
  );

  const [catalogDoc, measurementDoc, pricingDoc, leaderboardDoc, normalizedDoc] = await Promise.all([
    readJson(path.join(DATA_DIR, 'catalog.json')),
    readJson(path.join(DATA_DIR, 'measurements.json')),
    readJson(path.join(DATA_DIR, 'pricing.json')),
    readJson(path.join(DATA_DIR, 'leaderboards.json')),
    readJson(path.join(DATA_DIR, 'normalized.json')),
  ]);

  checks.push(
    check('catalog_schema', () => {
      const ids = catalogDoc.models.map((model) => model.canonical_model_id);
      if (new Set(ids).size !== ids.length) fail('duplicate canonical_model_id');
      for (const model of catalogDoc.models) {
        if (!model.reasoning_tiers.includes(model.primary_reasoning_tier)) {
          fail(`${model.canonical_model_id}: primary tier not in reasoning_tiers`);
        }
        if (model.canonical_model_id.includes('@') || /[()]/.test(model.canonical_model_id)) {
          fail(`${model.canonical_model_id}: canonical id carries a tier/variant marker`);
        }
        assertAllowedSources(model.sources || [], sources, model.canonical_model_id);
      }
      assertNoFixture(catalogDoc.models, 'catalog');
      return { models: catalogDoc.models.length };
    }),
  );

  checks.push(
    check('measurement_schema', () => {
      assertNoFixture(measurementDoc.rows, 'measurements');
      assertMeasurementRows(measurementDoc.rows, sources);
      const modelKeys = new Set(measurementDoc.rows.map((row) => row.model_key));
      for (const model of catalogDoc.models) {
        const key = `${model.canonical_model_id}@${model.primary_reasoning_tier}`;
        if (!modelKeys.has(key)) fail(`no measurements for ${key}`);
      }
      return { rows: measurementDoc.rows.length, null_rows: measurementDoc.rows.filter((row) => row.value === null).length };
    }),
  );

  checks.push(
    check('pricing_schema', () => {
      assertNoFixture(pricingDoc.rows, 'pricing');
      const catalogIds = new Set(catalogDoc.models.map((model) => model.canonical_model_id));
      const pricingIds = new Set(pricingDoc.rows.map((row) => row.canonical_model_id));
      if (pricingIds.size !== pricingDoc.rows.length) fail('duplicate pricing rows');
      for (const id of catalogIds) if (!pricingIds.has(id)) fail(`missing pricing row for ${id}`);
      for (const row of pricingDoc.rows) {
        assertAllowedSources([row.source_id], sources, `pricing ${row.canonical_model_id}`);
        if (row.cost_per_task_usd === 0) fail(`${row.canonical_model_id}: cost_per_task_usd is 0`);
      }
      return { rows: pricingDoc.rows.length };
    }),
  );

  checks.push(
    check('leaderboard_schema', () => {
      assertNoFixture(leaderboardDoc.rows, 'leaderboards');
      for (const row of leaderboardDoc.rows) {
        assertAllowedSources([row.source_id], sources, `leaderboard ${row.board}/${row.model_name_raw}`);
        if (row.metric === 'swe_bench_verified' || row.board === 'swe-bench-verified') {
          fail('SWE-bench Verified must stay out of current overall scores');
        }
      }
      const arenaDates = [...new Set(leaderboardDoc.rows.filter((row) => row.source_id === 'arena_ai').map((row) => row.leaderboard_publish_date))];
      if (arenaDates.length > 1) fail(`Arena rows span multiple publish dates: ${arenaDates.join(', ')}`);
      if (arenaDates.length === 1 && !/^\d{4}-\d{2}-\d{2}$/.test(arenaDates[0])) fail('Arena publish date is malformed');
      return { rows: leaderboardDoc.rows.length, arena_publish_date: arenaDates[0] || null };
    }),
  );

  checks.push(
    check('normalization_schema', () => {
      assertNoFixture(normalizedDoc.rows, 'normalized');
      if (JSON.stringify(normalizedDoc.dimensions) !== JSON.stringify(NORMALIZATION_DIMENSIONS)) {
        fail('normalization dimensions must be the eight reference keys');
      }
      if (JSON.stringify(normalizedDoc.params) !== JSON.stringify(NORMALIZATION_PARAMS)) {
        fail('normalization params changed');
      }
      if (!normalizedDoc.params.excluded_metrics.includes('swe-bench-verified')) {
        fail('SWE-bench Verified must be excluded from overall scores');
      }
      for (const row of normalizedDoc.rows) {
        for (const dimension of NORMALIZATION_DIMENSIONS) {
          const raw = row.raw[dimension];
          const score = row.dimensions[dimension];
          if (raw === null && score !== null) fail(`${row.model_key}/${dimension}: null raw has a score`);
          if (raw !== null && score === null) fail(`${row.model_key}/${dimension}: raw value has no score`);
          if (score !== null && (score < 5 || score > 99)) fail(`${row.model_key}/${dimension}: score ${score} outside 5-99`);
        }
      }
      return { rows: normalizedDoc.rows.length };
    }),
  );

  checks.push(
    check('normalization_recompute', () => {
      const recomputed = buildNormalized({ catalogDoc, measurementDoc, pricingDoc });
      if (JSON.stringify(recomputed.rows) !== JSON.stringify(normalizedDoc.rows)) {
        fail('normalized rows do not match a fresh recomputation');
      }
      if (JSON.stringify(recomputed.distributions) !== JSON.stringify(normalizedDoc.distributions)) {
        fail('normalized distributions do not match a fresh recomputation');
      }
      return { rows: recomputed.rows.length };
    }),
  );

  const [subscriptionsDoc, rankingConfig, rankingsDoc] = await Promise.all([
    readJson(path.join(DATA_DIR, 'subscriptions.json')),
    readJson(path.join(DATA_DIR, 'ranking-weights.json')),
    readJson(path.join(DATA_DIR, 'rankings.json')),
  ]);

  checks.push(
    check('subscriptions_schema', () => {
      if (subscriptionsDoc.schema_version !== 1) fail('subscriptions schema_version must be 1');
      if (!Array.isArray(subscriptionsDoc.plans) || subscriptionsDoc.plans.length !== 68) {
        fail(`expected 68 official first-party plans, got ${subscriptionsDoc.plans?.length}`);
      }
      const ids = new Set();
      for (const plan of subscriptionsDoc.plans) {
        if (ids.has(plan.id)) fail(`duplicate subscription plan id ${plan.id}`);
        ids.add(plan.id);
        for (const key of ['provider', 'plan_name', 'official_url', 'verified_at']) {
          if (!plan[key]) fail(`${plan.id}: missing ${key}`);
        }
        if (plan.monthly_usd_equiv !== null && !(plan.monthly_usd_equiv >= 0)) fail(`${plan.id}: negative price`);
        if (plan.price_usd_monthly !== null && !(plan.price_usd_monthly >= 0)) fail(`${plan.id}: negative USD price`);
        if (plan.price_cny_monthly !== null && !(plan.price_cny_monthly >= 0)) fail(`${plan.id}: negative CNY price`);
      }
      if (subscriptionsDoc.fx_cny_per_usd !== 7.2) fail('fx_cny_per_usd must stay documented at 7.2');
      return { plans: subscriptionsDoc.plans.length };
    }),
  );

  checks.push(
    check('rankings_schema', () => {
      const llmSum = Object.values(rankingConfig.llm.weights).reduce((sum, value) => sum + value, 0);
      const overallSum = Object.values(rankingConfig.overall.weights).reduce((sum, value) => sum + value, 0);
      if (Math.abs(llmSum - 1) > 0.0001) fail(`llm weights sum to ${llmSum}`);
      if (Math.abs(overallSum - 1) > 0.0001) fail(`overall weights sum to ${overallSum}`);
      if (rankingsDoc.rows.length !== normalizedDoc.rows.length) fail('rankings row count mismatch');
      const llmRanked = rankingsDoc.rankings.llm.length;
      const overallRanked = rankingsDoc.rankings.overall.length;
      if (llmRanked + rankingsDoc.rankings.llm_pending.length !== rankingsDoc.rows.length) fail('llm ranked+pending mismatch');
      if (overallRanked + rankingsDoc.rankings.overall_pending.length !== rankingsDoc.rows.length) fail('overall ranked+pending mismatch');
      for (const [id, gateKey, presentKey] of [
        ['llm', 'min_present_of_3', 'llm'],
        ['overall', 'min_present_of_8', 'overall'],
      ]) {
        const gate = rankingConfig[id].eligibility[gateKey];
        for (const row of rankingsDoc.rows) {
          if (row[presentKey].eligible !== (row[presentKey].present >= gate)) fail(`${row.model_key}: ${id} gate mismatch`);
          if (row[presentKey].eligible && row[presentKey].rank === null) fail(`${row.model_key}: eligible but unranked`);
          if (!row[presentKey].eligible && row[presentKey].score !== null) fail(`${row.model_key}: ineligible but scored`);
        }
      }
      for (const [key, view] of Object.entries(rankingsDoc.by_dimension)) {
        if (!view.source_name) fail(`by_dimension ${key} lacks a source name`);
        if (view.ranked.length + view.pending.length !== rankingsDoc.rows.length) fail(`by_dimension ${key} row count mismatch`);
        const overlap = view.ranked.filter((item) => view.pending.some((p) => p.canonical_model_id === item.canonical_model_id));
        if (overlap.length > 0) fail(`by_dimension ${key}: pending rows also ranked`);
      }
      if (Object.keys(rankingsDoc.by_dimension).length !== 7) fail('expected 7 by-dimension views');
      const recomputed = buildRankings({
        normalizedDoc,
        cards: cardFiles.map(({ card }) => card),
        subscriptionsDoc,
        config: rankingConfig,
        generatedAt: rankingsDoc.generated_at,
        snapshotDate: rankingsDoc.snapshot_date,
      });
      if (JSON.stringify(recomputed) !== JSON.stringify(rankingsDoc)) fail('rankings.json does not match a fresh recomputation');
      return { llm_ranked: llmRanked, overall_ranked: overallRanked, by_dimension: 7 };
    }),
  );

  checks.push(
    check('swe_bench_verified_excluded', () => {
      const metricNames = [
        ...measurementDoc.rows.map((row) => row.metric),
        ...leaderboardDoc.rows.map((row) => `${row.board} ${row.metric}`),
        ...normalizedDoc.rows.flatMap((row) => Object.values(row.source_metrics).map((meta) => meta.metric)),
      ];
      if (metricNames.some((name) => /swe[-_ ]?bench[-_ ]?verified/i.test(String(name)))) {
        fail('SWE-bench Verified appears in score-bearing metrics');
      }
      return { excluded: true };
    }),
  );

  checks.push(
    await checkAsync('anti_crypto_anti_xiaohongshu', async () => {
      const hits = [];
      scanBanned(await readText(path.join(ROOT, 'sources.yaml')), 'sources.yaml', hits);
      for (const file of await listJsonFiles(path.join(ROOT, 'data'))) {
        scanBanned(await readText(file), path.relative(ROOT, file), hits);
      }
      for (const file of await listHtmlFiles(path.join(ROOT, 'dist'))) {
        scanBanned(await readText(file), path.relative(ROOT, file), hits);
      }
      if (hits.length > 0) fail(`banned topic hits: ${hits.map((hit) => `${hit.label}:${hit.pattern}`).join(', ')}`);
      return { hits: 0 };
    }),
  );

  checks.push(
    await checkAsync('go_disclosure_and_robots', async () => {
      const robotsSource = await readText(path.join(ROOT, 'src', 'pages', 'robots.txt.ts'));
      if (!robotsSource.includes('Disallow: /go/')) fail('robots.txt source lacks Disallow: /go/');
      if (!checkDist) return { dist_checked: false };
      const distDir = path.join(ROOT, 'dist');
      const requiredFiles = [
        'index.html',
        'models/index.html',
        'rankings/index.html',
        'news/index.html',
        'news/changes/index.html',
        'news/archive/index.html',
        'tools/index.html',
        'perks/index.html',
        'perks/bundles/index.html',
        'about/index.html',
        'disclosure/index.html',
        'rss.xml',
        'llms.txt',
        'sitemap.xml',
        'robots.txt',
        '404.html',
      ];
      for (const relPath of requiredFiles) {
        try {
          await fs.access(path.join(distDir, relPath));
        } catch {
          fail(`missing required dist artifact: ${relPath}`);
        }
      }
      const robots = await readText(path.join(distDir, 'robots.txt'));
      if (!robots.includes('Disallow: /go/')) fail('dist robots.txt lacks Disallow: /go/');
      const sitemapXml = await readText(path.join(distDir, 'sitemap.xml'));
      if (sitemapXml.includes('/go/')) fail('sitemap.xml must exclude /go/*');
      const goDir = path.join(distDir, 'go');
      const entries = await fs.readdir(goDir, { withFileTypes: true });
      const pages = entries.filter((entry) => entry.isDirectory());
      if (pages.length < 2) fail('expected at least two /go/ landing pages');
      for (const page of pages) {
        const html = await readText(path.join(goDir, page.name, 'index.html'));
        if (!html.includes('data-affiliate-go-slot')) fail(`${page.name}: missing go slot marker`);
        if (!/noindex/i.test(html)) fail(`${page.name}: missing noindex`);
        if (!html.includes('/disclosure/')) fail(`${page.name}: missing disclosure link`);
        if (!html.includes('推广')) fail(`${page.name}: missing Chinese affiliate disclosure`);
        const site = new URL(process.env.SITE_URL || 'https://alexander-fisher114514.github.io');
        for (const [anchor] of html.matchAll(/<a\s[^>]*>/gi)) {
          const href = anchor.match(/\shref\s*=\s*["']([^"']+)["']/i)?.[1];
          if (!href || new URL(href, site).origin === site.origin) continue;
          const rel = anchor.match(/\srel\s*=\s*["']([^"']+)["']/i)?.[1] ?? '';
          if (!rel.toLowerCase().split(/\s+/).includes('sponsored') || !html.includes('推广链接')) {
            fail(`${page.name}: external affiliate link lacks sponsored disclosure`);
          }
        }
      }
      return { dist_checked: true, go_pages: pages.length };
    }),
  );

  const ok = checks.every((item) => item.ok);
  if (!silent) {
    for (const item of checks) console.info(`${item.ok ? 'PASS' : 'FAIL'} ${item.name}${item.ok ? '' : ` :: ${item.error}`}`);
  }
  return {
    ok,
    checks,
    summary: {
      sources: sourcesDoc.sources.length,
      models: catalogDoc.models.length,
      model_cards: cardFiles.length,
      measurement_rows: measurementDoc.rows.length,
      pricing_rows: pricingDoc.rows.length,
      leaderboard_rows: leaderboardDoc.rows.length,
      normalized_rows: normalizedDoc.rows.length,
      null_measurements: measurementDoc.rows.filter((row) => row.value === null).length,
    },
  };
}

async function main() {
  const checkDist = process.argv.includes('--check-dist');
  const result = await runA5Checks({ checkDist, silent: false });
  if (!result.ok) {
    console.error(`A5 FAIL checks=${result.checks.filter((item) => !item.ok).length}`);
    process.exitCode = 1;
    return;
  }
  console.info(
    `A5 PASS sources=${result.summary.sources} cards=${result.summary.model_cards} measurements=${result.summary.measurement_rows} nulls=${result.summary.null_measurements} pricing=${result.summary.pricing_rows} leaderboards=${result.summary.leaderboard_rows} dist=${checkDist}`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
