import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import {
  DATA_DIR,
  SCHEMA_FILES,
  THINKING_TIERS,
  assertFetchableSource,
  compileAllSchemas,
  loadSources,
  readJson,
  sourceMap,
  validateWithSchema,
} from './data-foundation-lib.mjs';
import { assertMeasurementRows, findBannedTopicHits, rebuildFacts, runA5Checks } from './qa-a5.mjs';

await compileAllSchemas();
const sourcesDoc = await loadSources();
const sources = sourceMap(sourcesDoc);
const catalogDoc = await readJson(path.join(DATA_DIR, 'catalog.json'));
const measurementDoc = await readJson(path.join(DATA_DIR, 'measurements.json'));
const pricingDoc = await readJson(path.join(DATA_DIR, 'pricing.json'));
const leaderboardDoc = await readJson(path.join(DATA_DIR, 'leaderboards.json'));
const factsDoc = await readJson(path.join(DATA_DIR, 'model-facts.json'));
const tiersDoc = await readJson(path.join(DATA_DIR, 'livebench-tiers.json'));
const news = await readJson(path.join(DATA_DIR, '..', 'news', 'news.json'));
const tools = await readJson(path.join(DATA_DIR, '..', 'tools', 'tools.json'));
const perks = await readJson(path.join(DATA_DIR, '..', 'perks', 'perks.json'));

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

test('all reference schemas compile with their exact filenames', () => {
  assert.deepEqual(Object.values(SCHEMA_FILES).sort(), [
    'news-item.schema.json',
    'perk-item.schema.json',
    'tool-item.schema.json',
  ]);
});

test('news, tools and perks validate against their schemas', () => {
  for (const item of news) validateWithSchema('news_item', item);
  for (const item of tools) validateWithSchema('tool_item', item);
  for (const item of perks) validateWithSchema('perk_item', item);
});

test('catalog rows keep tiers separate and never invent a model', () => {
  assert.equal(catalogDoc.models.length, 29);
  const ids = catalogDoc.models.map((model) => model.canonical_model_id);
  assert.equal(new Set(ids).size, ids.length);
  for (const model of catalogDoc.models) {
    for (const tier of model.reasoning_tiers ?? []) {
      assert.ok(THINKING_TIERS.includes(tier), `${model.canonical_model_id}: unknown tier ${tier}`);
    }
  }
});

test('measurement rows never use 0 as a missing value', () => {
  assert.equal(assertMeasurementRows(measurementDoc.rows, sources), true);
  const zeroFilled = measurementDoc.rows.filter((row) => row.value === 0 && row.missing_reason);
  assert.equal(zeroFilled.length, 0);
});

test('pricing rows carry a positive price and a source', () => {
  for (const row of pricingDoc.rows) {
    assert.ok(sources.has(row.source_id), `${row.canonical_model_id}: unknown source`);
    assert.ok(row.input_per_mtok > 0 && row.output_per_mtok > 0, `${row.canonical_model_id}: zero price`);
  }
});

test('fact layer covers every catalog model with the same field list', () => {
  assert.equal(factsDoc.rows.length, catalogDoc.models.length);
  const keys = factsDoc.fields.map((field) => field.key);
  assert.equal(new Set(keys).size, keys.length);
  for (const row of factsDoc.rows) {
    assert.deepEqual(Object.keys(row.values).sort(), [...keys].sort(), `${row.model_key}: field drift`);
  }
});

test('fact layer matches an independent recompute from measurements', () => {
  const expected = rebuildFacts({
    catalog: catalogDoc,
    measurements: measurementDoc,
    pricing: pricingDoc,
    tiers: tiersDoc,
    fields: factsDoc.fields,
  });
  const byKey = new Map(factsDoc.rows.map((row) => [row.model_key, row]));
  for (const row of expected) {
    const actual = byKey.get(row.model_key);
    assert.ok(actual, `model-facts missing ${row.model_key}`);
    for (const field of factsDoc.fields) {
      assert.equal(
        actual.values[field.key] ?? null,
        row.values[field.key] ?? null,
        `${row.model_key}/${field.key} drifted`,
      );
    }
    assert.equal(actual.tier?.label ?? null, row.tier?.label ?? null, `${row.model_key}: tier drifted`);
  }
});

test('fact layer never carries a computed score, error or rank', () => {
  const banned = [
    'capability_score',
    'standard_error',
    'rank',
    'rank_low',
    'rank_high',
    'tier_group',
    'value_score',
    'composite_score',
    'normalized',
  ];
  for (const row of factsDoc.rows) {
    for (const key of banned) {
      assert.ok(!(key in row), `${row.model_key}: ${key} must not exist`);
      assert.ok(!(key in row.values), `${row.model_key}: values.${key} must not exist`);
    }
  }
});

test('fact layer coverage numbers equal the actual counts', () => {
  for (const field of factsDoc.fields) {
    const counted = factsDoc.rows.filter((row) => row.values[field.key] !== null).length;
    assert.equal(field.coverage, counted, `${field.key} coverage`);
  }
});

test('每个字段的说明写清来源口径，本站折算必须明说', () => {
  const field = (key) => factsDoc.fields.find((item) => item.key === key);
  assert.match(field('cost_per_task_usd').note_zh, /本站折算/, '单任务成本是 api_usd ÷ tasks，必须标本站折算');
  assert.match(field('arena_elo').note_zh, /text\/latest|overall/, 'Arena Elo 必须写明是哪一榜');
  assert.match(field('arena_elo').note_zh, /风格控制/, 'Arena Elo 必须说明未做风格控制');
  for (const item of factsDoc.fields) {
    assert.ok(item.note_zh.length > 0, `${item.key} 缺字段说明`);
  }
});

test('有值就有测试日，同一条上游记录的日期必须一致', () => {
  const sourceOf = new Map(factsDoc.fields.map((field) => [field.key, field.source_id]));
  const rows = factsDoc.rows;
  const dates = new Map();

  for (const row of rows) {
    for (const [key, value] of Object.entries(row.values)) {
      if (value === null) {
        assert.equal(row.measured_at[key], null, `${row.model_key}.${key}: 缺测却带日期`);
        continue;
      }
      assert.ok(row.measured_at[key], `${row.model_key}.${key}: 有值却没有测试日`);
      const sourceId = sourceOf.get(key);
      const bucket = dates.get(`${row.model_key}|${sourceId}`) ?? new Map();
      bucket.set(key, row.measured_at[key]);
      dates.set(`${row.model_key}|${sourceId}`, bucket);
    }
  }

  // LiveBench 七个字段同出 2026-12-16 版表：日期必须等于该版本发布日，且彼此相同。
  const release = `${tiersDoc.release.slice(0, 4)}-${tiersDoc.release.slice(4, 6)}-${tiersDoc.release.slice(6, 8)}`;
  for (const [key, bucket] of dates) {
    if (!key.endsWith('|livebench')) continue;
    const unique = new Set(bucket.values());
    assert.equal(unique.size, 1, `${key}: 同一版 LiveBench 派生的字段日期不一致：${[...unique].join(' / ')}`);
    assert.equal([...unique][0], release, `${key}: LiveBench 派生字段日期应为 ${release}`);
  }
});

test('a model with no measurement stays null instead of being filled', () => {
  const missing = factsDoc.rows.filter((row) => row.values.livebench_reasoning === null);
  assert.ok(missing.length > 0, 'catalog should keep some models without LiveBench');
  for (const row of missing) {
    assert.equal(row.tier, null, `${row.model_key}: no measurement but has a tier`);
  }
});

test('anti-crypto and anti-Xiaohongshu scanner catches banned topics', () => {
  assert.ok(findBannedTopicHits('buy bitcoin with crypto exchange').includes('crypto'));
  assert.ok(findBannedTopicHits('关注小红书账号').includes('xiaohongshu'));
  assert.deepEqual(findBannedTopicHits('Triss-Tools model pricing'), []);
});

test('A5 gate passes on committed data', async () => {
  const result = await runA5Checks({ checkDist: false, silent: true });
  assert.equal(result.ok, true, result.checks.filter((item) => !item.ok).map((item) => item.error).join('; '));
  assert.equal(result.summary.models, 29);
  assert.equal(result.summary.sources, 16);
});
