import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import {
  CARDS_DIR,
  DATA_DIR,
  NORMALIZATION_DIMENSIONS,
  SCHEMA_FILES,
  THINKING_TIERS,
  alternateRowsToCarry,
  assertFetchableSource,
  compileAllSchemas,
  loadSources,
  readJson,
  sourceMap,
  validateWithSchema,
} from './data-foundation-lib.mjs';
import {
  NORMALIZATION_PARAMS,
  buildNormalized,
  quantile,
  speedComponentScores,
  speedCoverage,
  speedRaw,
  valueRaw,
  winsorScore,
} from './normalize-models.mjs';
import { assertMeasurementRows, findBannedTopicHits, runA5Checks } from './qa-a5.mjs';

await compileAllSchemas();
const sourcesDoc = await loadSources();
const sources = sourceMap(sourcesDoc);
const catalogDoc = await readJson(path.join(DATA_DIR, 'catalog.json'));
const measurementDoc = await readJson(path.join(DATA_DIR, 'measurements.json'));
const pricingDoc = await readJson(path.join(DATA_DIR, 'pricing.json'));
const leaderboardDoc = await readJson(path.join(DATA_DIR, 'leaderboards.json'));
const normalizedDoc = await readJson(path.join(DATA_DIR, 'normalized.json'));
const capabilityVisuals = await readJson(path.join(DATA_DIR, 'capability-visuals.json'));
const cardFiles = (await fs.readdir(CARDS_DIR)).filter((file) => file.endsWith('.json'));
const cards = await Promise.all(cardFiles.map((file) => readJson(path.join(CARDS_DIR, file))));

test('sources.yaml matches the reference registry: 16 sources, ids unique', () => {
  assert.equal(sourcesDoc.sources.length, 16);
  const ids = sourcesDoc.sources.map((source) => source.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(sources.get('arenagalleri').tier, 'P2');
  assert.equal(sources.get('swebench').tier, 'P3');
  assert.match(sources.get('swebench').caveat, /Verified/);
});

test('blocked and historical sources can never be fetched', () => {
  assert.throws(() => assertFetchableSource(sources.get('benchlm')), /blocked/);
  assert.throws(() => assertFetchableSource(sources.get('superclue')), /blocked|web_reference/);
  assert.throws(() => assertFetchableSource(sources.get('swebench')), /historical/);
});

test('all six reference schemas compile with their exact filenames', () => {
  assert.deepEqual(Object.values(SCHEMA_FILES).sort(), [
    'model-card.schema.json',
    'news-item.schema.json',
    'perk-item.schema.json',
    'tool-item.schema.json',
  ]);
});

test('capability visuals expose seven LiveBench subitems with one score source', () => {
  assert.equal(capabilityVisuals.subitems.length, 7);
  const counted = capabilityVisuals.subitems.filter((item) => item.counted);
  assert.deepEqual(counted.map((item) => item.key), ['reasoning', 'coding', 'agentic']);
  const weightTotal = counted.reduce((sum, item) => sum + item.weight, 0);
  assert.ok(Math.abs(weightTotal - 1) < 1e-6, `counted weights sum to ${weightTotal}`);
  assert.deepEqual(counted.map((item) => item.sample_n), [202, 22, 18]);
  const design = capabilityVisuals.subitems.find((item) => item.key === 'design');
  assert.equal(design.grading, 'llm_vision_votes');
  assert.equal(design.counted, false);
  for (const row of capabilityVisuals.rows) {
    for (const [key, cell] of Object.entries(row.subitems)) {
      const spec = capabilityVisuals.subitems.find((item) => item.key === key);
      if (!spec.counted) assert.equal(cell.score, null, `${row.model_key}/${key} 明细项不得有单维分`);
    }
  }
});

test('雷达图组件与七维预设权重已下线，页面不再出现第二套分数', async () => {
  for (const gone of ['src/lib/radar.ts', 'src/lib/radar-samples.ts', 'data/models/radar-weights.json']) {
    await assert.rejects(fs.stat(path.join(process.cwd(), gone)), `${gone} 必须已删除`);
  }
  for (const page of ['src/pages/models/index.astro', 'src/pages/models/[slug].astro', 'src/pages/index.astro']) {
    const source = await fs.readFile(path.join(process.cwd(), page), 'utf8');
    assert.ok(!/weightedScore|radar-weights|preset/i.test(source), `${page} 不得再引用预设加权分`);
  }
});

test('model cards validate against model-card.schema.json and keep tiers separate', () => {
  assert.ok(cards.length >= 20 && cards.length <= 30);
  const ids = new Set();
  for (const card of cards) {
    validateWithSchema('model_card', card);
    assert.equal(card.is_fixture_example, false);
    assert.equal(ids.has(card.canonical_model_id), false);
    ids.add(card.canonical_model_id);
    assert.deepEqual(Object.keys(card.dimensions), NORMALIZATION_DIMENSIONS);
    assert.equal(card.canonical_model_id.includes('@'), false);
    for (const variant of card.variants) {
      assert.ok(THINKING_TIERS.includes(variant.thinking_tier));
      assert.notEqual(variant.ttft_ms, 0);
      assert.notEqual(variant.tps, 0);
      assert.notEqual(variant.est_cost_per_task_usd, 0);
    }
  }
});

test('fixtures never enter the live catalog or ledgers', () => {
  for (const rows of [catalogDoc.models, measurementDoc.rows, pricingDoc.rows, leaderboardDoc.rows, normalizedDoc.rows, cards]) {
    assert.ok(rows.every((row) => row.is_fixture_example === false));
  }
});

test('catalog keeps 20-30 models with canonical ids free of tier markers', () => {
  assert.ok(catalogDoc.models.length >= 20 && catalogDoc.models.length <= 30);
  for (const model of catalogDoc.models) {
    assert.match(model.canonical_model_id, /^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*$/);
    assert.equal(model.canonical_model_id.includes('@'), false);
    assert.equal(/[()]/.test(model.canonical_model_id), false);
    assert.ok(model.reasoning_tiers.includes(model.primary_reasoning_tier));
  }
});

test('missing measurements are null, never zero', () => {
  assertMeasurementRows(measurementDoc.rows, sources);
  const nulls = measurementDoc.rows.filter((row) => row.value === null);
  assert.ok(nulls.length > 0);
  assert.ok(nulls.every((row) => typeof row.missing_reason === 'string' && row.missing_reason.length > 0));
});

test('zero-filled missing data is rejected', () => {
  const bad = [{
    model_key: 'openai/gpt-6.3-astra@xhigh',
    canonical_model_id: 'openai/gpt-6.3-astra',
    source_id: 'openrouter',
    metric: 'ttft_ms',
    value: 0,
    missing_reason: 'openrouter_latency_last_30m_null',
  }];
  assert.throws(() => assertMeasurementRows(bad, sources), /zero/i);
});

test('null without a missing reason is rejected', () => {
  const bad = [{
    model_key: 'openai/gpt-6.3-astra@xhigh',
    canonical_model_id: 'openai/gpt-6.3-astra',
    source_id: 'openrouter',
    metric: 'ttft_ms',
    value: null,
    missing_reason: null,
  }];
  assert.throws(() => assertMeasurementRows(bad, sources), /missing_reason/);
});

test('winsorization maps P5-P95 to 10-99 and clamps to 5-99', () => {
  const distribution = { p5: 0, p95: 100 };
  assert.equal(winsorScore(0, distribution), 10);
  assert.equal(winsorScore(100, distribution), 99);
  assert.equal(winsorScore(-50, distribution), 10);
  assert.equal(winsorScore(150, distribution), 99);
  assert.equal(winsorScore(50, distribution), 54.5);
  assert.equal(winsorScore(null, distribution), null);
  assert.equal(winsorScore(10, { p5: 10, p95: 10 }), 50);
});

test('quantile is linear and preserves nulls', () => {
  assert.equal(quantile([], 0.5), null);
  assert.equal(quantile([4], 0.95), 4);
  assert.equal(quantile([0, 10], 0.5), 5);
  assert.equal(quantile([0, 10, 20, 30], 0.5), 15);
});

test('speed is 0.4*ttft_score + 0.6*tps_score and reports partial coverage', () => {
  const components = speedComponentScores({ ttft_ms: 500, tps: 100 });
  assert.equal(components.ttft_score, 2);
  assert.equal(components.tps_score, 100);
  const expected = Math.log1p(0.4 * 2 + 0.6 * 100);
  assert.ok(Math.abs(speedRaw({ ttft_ms: 500, tps: 100 }) - expected) < 1e-12);
  assert.ok(Math.abs(speedRaw({ tps: 100 }) - Math.log1p(60)) < 1e-12);
  assert.equal(speedRaw({}), null);
  assert.equal(speedCoverage({ ttft_ms: 500, tps: 100 }), 'both');
  assert.equal(speedCoverage({ tps: 100 }), 'tps_only');
  assert.equal(speedCoverage({}), 'none');
});

test('value is -ln(cost_per_task_usd)', () => {
  assert.ok(Math.abs(valueRaw(1)) < 1e-12);
  assert.ok(Math.abs(valueRaw(10) + Math.log(10)) < 1e-12);
  assert.equal(valueRaw(0), null);
  assert.equal(valueRaw(null), null);
});

test('normalization exposes exactly the seven reference dimensions', () => {
  assert.deepEqual(normalizedDoc.dimensions, NORMALIZATION_DIMENSIONS);
  assert.equal(normalizedDoc.dimensions.length, 7);
  assert.deepEqual(normalizedDoc.params, NORMALIZATION_PARAMS);
});

test('normalized nulls are preserved and scores stay inside 5-99', () => {
  for (const row of normalizedDoc.rows) {
    for (const dimension of NORMALIZATION_DIMENSIONS) {
      const raw = row.raw[dimension];
      const score = row.dimensions[dimension];
      if (raw === null) assert.equal(score, null);
      else assert.ok(score >= 5 && score <= 99, `${row.model_key}/${dimension}=${score}`);
    }
  }
});

test('normalized rows match a fresh recomputation', () => {
  const recomputed = buildNormalized({ catalogDoc, measurementDoc, pricingDoc });
  assert.deepEqual(recomputed.rows, normalizedDoc.rows);
  assert.deepEqual(recomputed.distributions, normalizedDoc.distributions);
});

test('data:fetch carries over alternate_source rows without duplicating them', () => {
  const isAlternate = (row) => row.source_record?.alternate_source === true;
  const fetched = measurementDoc.rows.filter((row) => !isAlternate(row));
  const carried = alternateRowsToCarry(fetched, measurementDoc.rows);
  assert.equal(carried.length, 8);
  assert.deepEqual(alternateRowsToCarry(measurementDoc.rows, measurementDoc.rows), []);
  const rebuilt = buildNormalized({ catalogDoc, measurementDoc: { rows: [...fetched, ...carried] }, pricingDoc });
  assert.deepEqual(rebuilt.rows, normalizedDoc.rows);
});

test('Arena comparisons stay inside one publish date', () => {
  const arenaRows = leaderboardDoc.rows.filter((row) => row.source_id === 'arena_ai');
  assert.ok(arenaRows.length > 0);
  assert.equal(new Set(arenaRows.map((row) => row.leaderboard_publish_date)).size, 1);
  assert.ok(arenaRows.every((row) => row.same_date_comparison_required === true));
});

test('SWE-bench Verified is excluded from current overall scores', () => {
  assert.ok(normalizedDoc.params.excluded_metrics.includes('swe-bench-verified'));
  const metricNames = [
    ...measurementDoc.rows.map((row) => row.metric),
    ...leaderboardDoc.rows.map((row) => `${row.board} ${row.metric}`),
    ...normalizedDoc.rows.flatMap((row) => Object.values(row.source_metrics).map((meta) => meta.metric)),
  ];
  assert.equal(metricNames.some((name) => /swe[-_ ]?bench[-_ ]?verified/i.test(String(name))), false);
});

test('anti-crypto and anti-Xiaohongshu scanner catches banned topics', () => {
  assert.ok(findBannedTopicHits('buy bitcoin with crypto exchange').includes('crypto'));
  assert.ok(findBannedTopicHits('关注小红书账号').includes('xiaohongshu'));
  assert.deepEqual(findBannedTopicHits('Triss-Tools model pricing'), []);
});

test('A5 gate passes on committed data', async () => {
  const result = await runA5Checks({ checkDist: false, silent: true });
  assert.equal(result.ok, true, result.checks.filter((item) => !item.ok).map((item) => item.error).join('; '));
  assert.equal(result.summary.model_cards, 29);
  assert.equal(result.summary.sources, 16);
});
