import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  assignTiers,
  buildCapabilityBoard,
  dimensionScore,
  dimensionStandardError,
  dimensionVariance,
  evaluateModel,
  loadConfig,
  mulberry32,
  normalCdf,
  winProbability,
} from './capability-board.mjs';

const root = process.cwd();
const config = loadConfig(root);
const measurements = JSON.parse(
  fs.readFileSync(path.join(root, 'data/models/measurements.json'), 'utf8'),
);

const dim = (key) => config.dimensions.find((d) => d.key === key);
const fullValues = (model) => {
  const values = {};
  for (const d of config.dimensions) {
    const row = measurements.rows.find(
      (r) => r.canonical_model_id === model && r.metric === d.metric,
    );
    values[d.metric] = row?.value ?? null;
  }
  return values;
};
// 取第一个三项齐全的模型作样本，避免把任何模型名次写进测试。
const rankedModel = measurements.rows.find(
  (row) => row.metric === config.dimensions[0].metric && typeof row.value === 'number',
)?.canonical_model_id;

test('dimension weights sum to 1 and cover the three frozen dimensions', () => {
  const total = config.dimensions.reduce((sum, d) => sum + d.weight, 0);
  assert.ok(Math.abs(total - 1) < 1e-9, `weights sum ${total}`);
  assert.deepEqual(
    config.dimensions.map((d) => [d.key, d.lower, d.upper, d.weight, d.n]),
    [
      ['reasoning', 70, 100, 0.5, 202],
      ['coding', 30, 100, 0.25, 22],
      ['agentic', 10, 100, 0.25, 18],
    ],
  );
});

test('single dimension score maps the scale and clamps to 0-100', () => {
  const reasoning = dim('reasoning');
  assert.equal(dimensionScore(85, reasoning), 50);
  assert.equal(dimensionScore(70, reasoning), 0);
  assert.equal(dimensionScore(100, reasoning), 100);
  assert.equal(dimensionScore(60, reasoning), 0, 'below the lower bound clamps to 0');
  assert.equal(dimensionScore(110, reasoning), 100, 'above the upper bound clamps to 100');
  const coding = dim('coding');
  assert.equal(dimensionScore(65, coding), 50);
  assert.equal(dimensionScore(10, coding), 0);
});

test('standard error follows 100 x sqrt(max(0.02, p(1-p)) / n)', () => {
  const coding = dim('coding');
  const expected = 100 * Math.sqrt((0.6 * 0.4) / 22);
  assert.ok(Math.abs(dimensionStandardError(60, coding) - expected) < 1e-12);
  const agentic = dim('agentic');
  const floored = 100 * Math.sqrt(0.02 / 18);
  assert.ok(Math.abs(dimensionStandardError(99.9, agentic) - floored) < 1e-12);
});

test('error propagation is not clamped when a raw score falls off the scale', () => {
  const reasoning = dim('reasoning');
  const variance = dimensionVariance(10, reasoning);
  assert.ok(variance > 0, 'variance must stay positive even when the score clamps to 0');
  const scaled = (100 / (reasoning.upper - reasoning.lower)) * dimensionStandardError(10, reasoning);
  assert.ok(Math.abs(variance - Math.pow(reasoning.weight * scaled, 2)) < 1e-12);
});

test('a model missing any dimension is pending with no score, rank or reweighting', () => {
  const values = fullValues(rankedModel);
  values[dim('coding').metric] = null;
  const entry = evaluateModel(rankedModel, values, config);
  assert.equal(entry.status, 'pending');
  assert.equal(entry.score, undefined);
  assert.equal(entry.rank, undefined);
  assert.match(entry.reasons.join(''), /缺测/);

  const board = buildCapabilityBoard({
    measurements: {
      rows: measurements.rows.map((row) =>
        row.canonical_model_id === rankedModel && row.metric === dim('coding').metric
          ? { ...row, value: null }
          : row,
      ),
    },
    config,
  });
  assert.ok(!board.rows.some((row) => row.model_key === rankedModel));
  assert.ok(board.pending.some((row) => row.model_key === rankedModel));
  assert.equal(board.summary.ranked + board.summary.pending, board.rows.length + board.pending.length);
});

test('a model without a source tier falls to the pending board', () => {
  const unknown = 'example/unknown-model';
  const entry = evaluateModel(unknown, fullValues(rankedModel), config);
  assert.equal(entry.status, 'pending');
  assert.match(entry.reasons.join(''), /档位/);
});

test('tiers do not depend on the simulation seed', () => {
  const seeds = [1, 42, 20270101, 999999];
  const signatures = seeds.map((seed) => {
    const board = buildCapabilityBoard({
      measurements,
      config: { ...config, simulation: { ...config.simulation, seed } },
    });
    return board.tiers.map((tier) => tier.members.join(',')).join('|');
  });
  for (const signature of signatures) assert.equal(signature, signatures[0]);
  assert.deepEqual(signatures[0].split('|').length, 4, 'expected four tiers');
});

test('rank intervals are reproducible for a fixed seed and stay inside 1..N', () => {
  const first = buildCapabilityBoard({ measurements, config });
  const second = buildCapabilityBoard({ measurements, config });
  const total = first.summary.ranked;
  for (const row of first.rows) {
    const mirror = second.rows.find((r) => r.model_key === row.model_key);
    assert.deepEqual([row.rank_low, row.rank_high], [mirror.rank_low, mirror.rank_high]);
    assert.ok(row.rank_low >= 1 && row.rank_high <= total, `${row.model_key} interval out of range`);
    assert.ok(row.rank_low <= row.rank && row.rank <= row.rank_high, `${row.model_key} rank outside interval`);
  }
});

test('adding or removing a model does not change another model score or variance', () => {
  const baseline = buildCapabilityBoard({ measurements, config });
  const dropped = baseline.rows[baseline.rows.length - 1].model_key;
  const trimmed = buildCapabilityBoard({
    measurements: {
      rows: measurements.rows.filter((row) => row.canonical_model_id !== dropped),
    },
    config,
  });
  for (const row of trimmed.rows) {
    const mirror = baseline.rows.find((r) => r.model_key === row.model_key);
    assert.equal(row.score, mirror.score, `${row.model_key} score moved`);
    assert.equal(row.variance, mirror.variance, `${row.model_key} variance moved`);
  }
  assert.equal(trimmed.summary.ranked, baseline.summary.ranked - 1);
});

test('tier assignment only splits when the leader is 90% likely to win', () => {
  const base = { variance: 25, standard_error: 5 };
  const ranked = [
    { model_key: 'a', score: 80, ...base },
    { model_key: 'b', score: 79.9, ...base },
    { model_key: 'c', score: 70, ...base },
  ];
  const tiers = assignTiers(ranked, 0.9);
  assert.deepEqual(tiers.map((t) => t.members), [['a', 'b'], ['c']]);
  assert.ok(winProbability(ranked[0], ranked[1]) < 0.9);
  assert.ok(winProbability(ranked[0], ranked[2]) >= 0.9);
});

test('normal cdf and seeded generator are stable', () => {
  assert.ok(Math.abs(normalCdf(0) - 0.5) < 1e-9);
  assert.ok(Math.abs(normalCdf(1.2815515655446004) - 0.9) < 1e-6);
  const a = mulberry32(7);
  const b = mulberry32(7);
  for (let i = 0; i < 5; i += 1) assert.equal(a(), b());
});
