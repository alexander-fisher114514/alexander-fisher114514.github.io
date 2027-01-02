// 构建前置校验：只查「搬运是否诚实」——来源、缺测、许可、以及有没有偷偷造分。
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BLOCKED_SOURCE_IDS,
  HISTORICAL_SOURCE_IDS,
  DATA_DIR,
  ROOT,
  THINKING_TIERS,
  compileAllSchemas,
  loadSources,
  readJson,
  readText,
  sourceMap,
} from './data-foundation-lib.mjs';

const STRICT_POSITIVE_METRICS = new Set(['ttft_ms', 'tps', 'agent_tps', 'cost_per_task_usd']);

// 这些键名一旦出现在数据里，就说明自研合成层又回来了。
const BANNED_COMPOSITE_KEYS = [
  'capability_score',
  'standard_error',
  'capability_se',
  'capability_tier',
  'rank_low',
  'rank_high',
  'rank_interval',
  'dual_score',
  'dual_value_score',
  'api_score',
  'api_value_score',
  'subscription_score',
  'subscription_value_score',
  'value_score',
  'composite_score',
  'normalized_score',
  'zscore',
  'percentile_score',
];

const BANNED_PATTERNS = [
  { name: 'crypto', pattern: /\b(bitcoin|ethereum|cryptocurrency|crypto\s+(?:exchange|token|airdrop|casino|wallet)|web3|airdrop)\b/i },
  { name: 'crypto-cn', pattern: /区块链|加密货币|炒币|虚拟货币/ },
  { name: 'xiaohongshu', pattern: /xiaohongshu|小红书|rednote/i },
];

// 页面文案里不该再出现的自研口径；「不合成综合分」这类否定说明允许保留。
const NEGATION = /不|未|无|没有|下线|弃用|删除|禁止|不等于/;
const RETIRED_COPY = [
  { name: 'capability-score', pattern: /能力分/ },
  { name: 'tier-group', pattern: /第一梯队|能力梯队|梯队与名次/ },
  { name: 'rank-interval', pattern: /名次区间/ },
  { name: 'p5-p95', pattern: /P5[–-]P95/ },
  { name: 'value-score', pattern: /性价比分|综合分(?!析)/ },
];

function fail(message) {
  throw new Error(message);
}

function check(name, fn) {
  try {
    return { name, ok: true, details: fn() ?? null };
  } catch (error) {
    return { name, ok: false, error: String(error?.message || error) };
  }
}

async function checkAsync(name, fn) {
  try {
    return { name, ok: true, details: (await fn()) ?? null };
  } catch (error) {
    return { name, ok: false, error: String(error?.message || error) };
  }
}

async function listFiles(dir, ext) {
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
      else if (entry.name.endsWith(ext)) out.push(full);
    }
  }
  await walk(dir);
  return out;
}

export function findRetiredCopyHits(text) {
  const hits = [];
  for (const { name, pattern } of RETIRED_COPY) {
    const global = new RegExp(pattern.source, `${pattern.flags}g`);
    for (const match of text.matchAll(global)) {
      const head = text.slice(0, match.index);
      const sentenceStart = Math.max(
        head.lastIndexOf('。'),
        head.lastIndexOf('；'),
        head.lastIndexOf('\n'),
      );
      const before = head.slice(sentenceStart === -1 ? Math.max(0, head.length - 40) : sentenceStart);
      if (!NEGATION.test(before)) hits.push(name);
    }
  }
  return hits;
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
  return true;
}

// LiveBench 表里只有子项列、没有独立 metric 的字段，从 livebench_reasoning 行的 source_record 取。
const RECORD_FIELDS = { livebench_browser: 'browser', livebench_data_analysis: 'data_analysis' };

// 从 measurements.json 独立重算事实层，逐字段比对；不读 model-facts.json 里的结果。
export function rebuildFacts({ catalog, measurements, pricing, tiers, fields }) {
  const priceByModel = new Map(pricing.rows.map((row) => [row.canonical_model_id, row]));
  const valuesByModel = new Map();
  const metaByModel = new Map();
  for (const row of measurements.rows) {
    if (row.value === null) continue;
    const bucket = valuesByModel.get(row.canonical_model_id) ?? {};
    bucket[row.metric] = row.value;
    if (row.metric === 'livebench_reasoning' && row.source_record) {
      for (const [metricKey, recordField] of Object.entries(RECORD_FIELDS)) {
        const raw = row.source_record[recordField];
        const parsed = raw === undefined || raw === '' ? null : Number(raw);
        if (Number.isFinite(parsed)) bucket[metricKey] = parsed;
      }
    }
    valuesByModel.set(row.canonical_model_id, bucket);
    const meta = metaByModel.get(row.canonical_model_id) ?? {};
    meta[row.metric] = { measured_at: row.measured_at ?? null };
    metaByModel.set(row.canonical_model_id, meta);
  }
  const rows = catalog.models.map((model) => {
    const key = model.canonical_model_id;
    const values = valuesByModel.get(key) ?? {};
    const price = priceByModel.get(key) ?? null;
    const tierLabel = tiers.by_model[key] ?? null;
    return {
      model_key: key,
      display_name: model.display_name,
      provider: model.vendor,
      tier: tierLabel ? { label: tierLabel, release: tiers.release, source_id: 'livebench' } : null,
      values: Object.fromEntries(fields.map((field) => [field.key, values[field.key] ?? null])),
      specs: {
        context_window: model.context_window ?? price?.context_window ?? null,
        max_output_tokens: model.max_output_tokens ?? null,
        input_per_mtok: price?.input_per_mtok ?? null,
        output_per_mtok: price?.output_per_mtok ?? null,
      },
    };
  });
  return rows;
}

export async function runA5Checks({ checkDist = false, silent = true } = {}) {
  await compileAllSchemas();
  const sourcesDoc = await loadSources();
  const sources = sourceMap(sourcesDoc);

  const catalogDoc = await readJson(path.join(DATA_DIR, 'catalog.json'));
  const measurementDoc = await readJson(path.join(DATA_DIR, 'measurements.json'));
  const pricingDoc = await readJson(path.join(DATA_DIR, 'pricing.json'));
  const leaderboardDoc = await readJson(path.join(DATA_DIR, 'leaderboards.json'));
  const factsDoc = await readJson(path.join(DATA_DIR, 'model-facts.json'));
  const tiersDoc = await readJson(path.join(DATA_DIR, 'livebench-tiers.json'));

  const checks = [];

  checks.push(
    check('sources_policy', () => {
      const ids = sourcesDoc.sources.map((source) => source.id);
      if (new Set(ids).size !== ids.length) fail('duplicate source ids');
      return { sources: ids.length };
    }),
  );

  checks.push(
    check('schemas_compile', () => {
      compileAllSchemas();
      return { ok: true };
    }),
  );

  checks.push(
    check('catalog_schema', () => {
      assertNoFixture(catalogDoc.models, 'catalog');
      for (const model of catalogDoc.models) {
        if (!model.canonical_model_id || !model.display_name) fail('catalog row missing identity');
        for (const tier of model.reasoning_tiers ?? []) {
          if (!THINKING_TIERS.includes(tier)) fail(`${model.canonical_model_id}: unknown tier ${tier}`);
        }
      }
      return { models: catalogDoc.models.length };
    }),
  );

  checks.push(
    check('measurement_schema', () => {
      assertNoFixture(measurementDoc.rows, 'measurements');
      assertMeasurementRows(measurementDoc.rows, sources);
      return { rows: measurementDoc.rows.length };
    }),
  );

  checks.push(
    check('pricing_schema', () => {
      assertNoFixture(pricingDoc.rows, 'pricing');
      for (const row of pricingDoc.rows) {
        assertAllowedSources([row.source_id], sources, `pricing ${row.canonical_model_id}`);
        if (row.input_per_mtok === 0 && row.output_per_mtok === 0) fail(`${row.canonical_model_id}: zero pricing`);
      }
      return { rows: pricingDoc.rows.length };
    }),
  );

  checks.push(
    check('facts_shape', () => {
      if (!Array.isArray(factsDoc.fields) || factsDoc.fields.length === 0) fail('model-facts has no fields');
      if (factsDoc.rows.length !== catalogDoc.models.length) {
        fail(`model-facts rows ${factsDoc.rows.length} != catalog models ${catalogDoc.models.length}`);
      }
      for (const row of factsDoc.rows) {
        for (const key of BANNED_COMPOSITE_KEYS) {
          if (key in row || key in (row.specs ?? {})) fail(`${row.model_key}: composite key ${key} present`);
        }
      }
      return { rows: factsDoc.rows.length, fields: factsDoc.fields.length };
    }),
  );

  checks.push(
    check('facts_recompute', () => {
      const expected = rebuildFacts({
        catalog: catalogDoc,
        measurements: measurementDoc.rows ? measurementDoc : measurementDoc,
        pricing: pricingDoc,
        tiers: tiersDoc,
        fields: factsDoc.fields,
      });
      const byKey = new Map(factsDoc.rows.map((row) => [row.model_key, row]));
      for (const row of expected) {
        const actual = byKey.get(row.model_key);
        if (!actual) fail(`model-facts missing ${row.model_key}`);
        for (const field of factsDoc.fields) {
          const want = row.values[field.key] ?? null;
          const got = actual.values[field.key] ?? null;
          if (want !== got) fail(`${row.model_key}/${field.key}: committed ${got} != recomputed ${want}`);
        }
        if ((row.specs.context_window ?? null) !== (actual.specs.context_window ?? null)) {
          fail(`${row.model_key}: context_window drifted`);
        }
        if ((row.specs.input_per_mtok ?? null) !== (actual.specs.input_per_mtok ?? null)) {
          fail(`${row.model_key}: input price drifted`);
        }
        const wantTier = row.tier?.label ?? null;
        const gotTier = actual.tier?.label ?? null;
        if (wantTier !== gotTier) fail(`${row.model_key}: tier ${gotTier} != ${wantTier}`);
      }
      return { rows: expected.length };
    }),
  );

  checks.push(
    check('facts_coverage_matches', () => {
      for (const field of factsDoc.fields) {
        const counted = factsDoc.rows.filter((row) => row.values[field.key] !== null).length;
        if (field.coverage !== counted) fail(`${field.key}: coverage ${field.coverage} != ${counted}`);
      }
      return { fields: factsDoc.fields.length };
    }),
  );

  checks.push(
    check('swe_bench_verified_excluded', () => {
      const metricNames = [
        ...measurementDoc.rows.map((row) => row.metric),
        ...leaderboardDoc.rows.map((row) => `${row.board} ${row.metric}`),
        ...factsDoc.fields.map((field) => field.key),
      ];
      if (metricNames.some((name) => /swe[-_ ]?bench[-_ ]?verified/i.test(String(name)))) {
        fail('SWE-bench Verified appears in score-bearing metrics');
      }
      return { excluded: true };
    }),
  );

  checks.push(
    await checkAsync('no_composite_keys_in_data', async () => {
      const hits = [];
      for (const file of await listFiles(path.join(ROOT, 'data'), '.json')) {
        const text = await readText(file);
        for (const key of BANNED_COMPOSITE_KEYS) {
          if (text.includes(`"${key}"`)) hits.push(`${path.relative(ROOT, file)}:${key}`);
        }
      }
      if (hits.length > 0) fail(`composite keys found: ${hits.slice(0, 8).join(', ')}`);
      return { files: 'ok' };
    }),
  );

  checks.push(
    await checkAsync('anti_crypto_anti_xiaohongshu', async () => {
      const hits = [];
      scanBanned(await readText(path.join(ROOT, 'sources.yaml')), 'sources.yaml', hits);
      for (const file of await listFiles(path.join(ROOT, 'data'), '.json')) {
        scanBanned(await readText(file), path.relative(ROOT, file), hits);
      }
      for (const file of await listFiles(path.join(ROOT, 'dist'), '.html')) {
        scanBanned(await readText(file), path.relative(ROOT, file), hits);
      }
      if (hits.length > 0) fail(`banned topic hits: ${hits.map((hit) => `${hit.label}:${hit.pattern}`).join(', ')}`);
      return { hits: 0 };
    }),
  );

  checks.push(
    await checkAsync('dist_artifacts', async () => {
      if (!checkDist) return { dist_checked: false };
      const distDir = path.join(ROOT, 'dist');
      const requiredFiles = [
        'index.html',
        'models/index.html',
        'rankings/index.html',
        'rankings/capability/index.html',
        'rankings/experimental/index.html',
        'rankings/arena-chinese/index.html',
        'about/index.html',
        'disclosure/index.html',
        'llms.txt',
        'sitemap.xml',
        'robots.txt',
      ];
      for (const relPath of requiredFiles) {
        try {
          await fs.access(path.join(distDir, relPath));
        } catch {
          fail(`missing required dist artifact: ${relPath}`);
        }
      }
      const sitemapXml = await readText(path.join(distDir, 'sitemap.xml'));
      if (sitemapXml.includes('/go/')) fail('sitemap.xml must exclude /go/*');
      const hits = [];
      // 下线说明页要讲清下线了什么，允许出现旧口径名词。
      const allowlist = new Set(['rankings/capability/index.html']);
      for (const file of await listFiles(distDir, '.html')) {
        const rel = path.relative(distDir, file).split(path.sep).join('/');
        if (allowlist.has(rel)) continue;
        const text = await readText(file);
        for (const name of findRetiredCopyHits(text)) hits.push(`${rel}:${name}`);
      }
      if (hits.length > 0) fail(`retired wording still rendered: ${hits.slice(0, 8).join(', ')}`);
      return { dist_checked: true };
    }),
  );

  const ok = checks.every((item) => item.ok);
  if (!silent) {
    for (const item of checks) {
      console.info(`${item.ok ? 'PASS' : 'FAIL'} ${item.name}${item.ok ? '' : ` :: ${item.error}`}`);
    }
  }
  return {
    ok,
    checks,
    summary: {
      sources: sourcesDoc.sources.length,
      models: catalogDoc.models.length,
      fact_rows: factsDoc.rows.length,
      measurement_rows: measurementDoc.rows.length,
      null_measurements: measurementDoc.rows.filter((row) => row.value === null).length,
      pricing_rows: pricingDoc.rows.length,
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
    `A5 PASS sources=${result.summary.sources} models=${result.summary.models} fact_rows=${result.summary.fact_rows} measurements=${result.summary.measurement_rows} nulls=${result.summary.null_measurements} dist=${checkDist}`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
