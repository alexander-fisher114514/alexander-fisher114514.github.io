import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import { CARDS_DIR, DATA_DIR, readJson } from './data-foundation-lib.mjs';
import {
  LLM_DIMENSIONS,
  OVERALL_DIMENSIONS,
  contextLogScore,
  dualValueScore,
  subscriptionValueScore,
} from './ranking-lib.mjs';
import { buildRankingsDoc } from './build-rankings.mjs';

const config = await readJson(path.join(DATA_DIR, 'ranking-weights.json'));
const rankings = await readJson(path.join(DATA_DIR, 'rankings.json'));
const subscriptions = await readJson(path.join(DATA_DIR, 'subscriptions.json'));
const normalized = await readJson(path.join(DATA_DIR, 'normalized.json'));
const cardFiles = (await fs.readdir(CARDS_DIR)).filter((file) => file.endsWith('.json'));
const cards = await Promise.all(cardFiles.map((file) => readJson(path.join(CARDS_DIR, file))));

test('ranking weights: LLM and overall weights each sum to 1 with explicit gates', () => {
  const llmSum = Object.values(config.llm.weights).reduce((sum, value) => sum + value, 0);
  const overallSum = Object.values(config.overall.weights).reduce((sum, value) => sum + value, 0);
  assert.ok(Math.abs(llmSum - 1) < 0.0001, `llm weights sum ${llmSum}`);
  assert.ok(Math.abs(overallSum - 1) < 0.0001, `overall weights sum ${overallSum}`);
  assert.deepEqual(Object.keys(config.llm.weights).sort(), [...LLM_DIMENSIONS].sort());
  assert.equal(config.llm.eligibility.min_present_of_3, 2);
  assert.equal(config.overall.eligibility.min_present_of_8, 5);
  assert.deepEqual(Object.keys(config.overall.weights).sort(), [...OVERALL_DIMENSIONS].sort());
  // Plan A (2026-12-31): reliability (constant 50 across every model) weight is 0 and
  // the remaining six weights are renormalized proportionally to the old
  // 24.5 / 24.5 / 21 / 10 / 5 / 10 shares (÷ 0.95) so the active weights sum to 1.
  const w = config.overall.weights;
  assert.equal(w.reliability, 0);
  const activeSum = Object.entries(w)
    .filter(([key]) => key !== 'reliability')
    .reduce((sum, [, value]) => sum + value, 0);
  assert.ok(Math.abs(activeSum - 1) < 0.0001, `active overall weights sum ${activeSum}`);
  for (const [key, base] of Object.entries({ reasoning: 0.245, coding_tools: 0.245, language_instruction: 0.21, effective_context: 0.1, speed: 0.05, value_dual: 0.1 })) {
    assert.ok(Math.abs(w[key] - base / 0.95) < 1e-5, `${key} ${w[key]} vs ${base / 0.95}`);
  }
  assert.ok(w.value_dual > 0.05 && w.value_dual <= 0.11);
});

test('context score uses a log10 absolute scale: 32K=10, 2M=99, 200K~49, 1M~84', () => {
  const scale = config.context_scale;
  assert.equal(contextLogScore(32000, scale), 10);
  assert.equal(contextLogScore(2000000, scale), 99);
  const at200k = contextLogScore(200000, scale);
  const at1m = contextLogScore(1000000, scale);
  assert.ok(at200k > 44 && at200k < 55, `200K -> ${at200k}`);
  assert.ok(at1m > 80 && at1m < 88, `1M -> ${at1m}`);
  // 1,000,000 vs 1,048,576 must no longer be a 10 vs 96.52 cliff
  assert.ok(Math.abs(contextLogScore(1048576, scale) - at1m) < 2);
  assert.equal(contextLogScore(null, scale), null);
  assert.equal(contextLogScore(0, scale), null);
  // monotonic
  assert.ok(contextLogScore(500000, scale) > contextLogScore(200000, scale));
});

test('normalized effective_context now equals the log-scaled context score', () => {
  for (const row of normalized.rows) {
    const window = row.source_metrics.effective_context.context_window;
    assert.equal(row.source_metrics.effective_context.metric, 'log10_absolute_context_window');
    assert.equal(row.dimensions.effective_context, contextLogScore(window, config.context_scale), row.model_key);
    if (window === null) assert.equal(row.dimensions.effective_context, null);
  }
});

test('subscription score: $5 -> 99, $200 -> 10, cheaper is higher, null stays null', () => {
  const dv = config.dual_value;
  assert.equal(subscriptionValueScore(5, dv), 99);
  assert.equal(subscriptionValueScore(200, dv), 10);
  const at20 = subscriptionValueScore(20, dv);
  assert.ok(at20 > 60 && at20 < 70, `$20 -> ${at20}`);
  assert.ok(subscriptionValueScore(8, dv) > at20);
  assert.ok(subscriptionValueScore(100, dv) < at20);
  assert.equal(subscriptionValueScore(null, dv), null);
  assert.equal(subscriptionValueScore(0, dv), null);
});

test('dual-track value blends 60% API + 40% official subscription and never invents a score', () => {
  const dv = config.dual_value;
  assert.equal(dualValueScore(23.9, 65.55, dv), Math.round((23.9 * 0.6 + 65.55 * 0.4) * 100) / 100);
  assert.equal(dualValueScore(50, null, dv), 50);
  assert.equal(dualValueScore(null, 60, dv), 60);
  assert.equal(dualValueScore(null, null, dv), null);
  // null API score with a real subscription: Opus 5.6 gets a real dual value; Muse Ember has neither.
  const opus = rankings.rows.find((row) => row.slug === 'anthropic-claude-opus-5-6');
  assert.equal(opus.value.api_score, null);
  assert.ok(opus.value.subscription_score > 0);
  assert.equal(opus.value.dual_score, opus.value.subscription_score);
  const muse = rankings.rows.find((row) => row.slug === 'meta-muse-ember-1-1');
  assert.equal(muse.value.dual_score, null);
  assert.equal(muse.value.subscription_score, null);
});

test('eligibility gates: sparse models are pending, never ranked', () => {
  const llmRanked = new Set(rankings.rankings.llm.map((row) => row.canonical_model_id));
  const llmPending = new Set(rankings.rankings.llm_pending.map((row) => row.canonical_model_id));
  const overallRanked = new Set(rankings.rankings.overall.map((row) => row.canonical_model_id));
  const overallPending = new Set(rankings.rankings.overall_pending.map((row) => row.canonical_model_id));
  assert.equal(llmRanked.size + llmPending.size, rankings.rows.length);
  assert.equal(overallRanked.size + overallPending.size, rankings.rows.length);
  for (const id of llmRanked) assert.equal(llmPending.has(id), false);
  for (const id of overallRanked) assert.equal(overallPending.has(id), false);
  // Gemini 4 Argon (3/8 dims, 1/3 hard dims) must never take top ranks again
  const argon = rankings.rows.find((row) => row.slug === 'google-gemini-4-argon');
  assert.equal(argon.llm.eligible, false);
  assert.equal(argon.llm.rank, null);
  assert.equal(argon.llm.score, null);
  assert.equal(argon.overall.eligible, false);
  assert.equal(argon.overall.rank, null);
  assert.equal(argon.overall.score, null);
  assert.ok(overallPending.has(argon.canonical_model_id));
  // Every ranked row meets its gate and every pending row does not
  for (const row of rankings.rows) {
    assert.equal(row.llm.eligible, row.llm.present >= config.llm.eligibility.min_present_of_3);
    assert.equal(row.overall.eligible, row.overall.present >= config.overall.eligibility.min_present_of_8);
  }
});

test('top ranks tell the right story: GPT-6.3 Astra leads 纯 LLM 能力榜; DeepSeek no longer beats it overall', () => {
  assert.equal(rankings.rankings.llm[0].canonical_model_id, 'openai/gpt-6.3-astra');
  const llmAstra = rankings.rankings.llm.findIndex((row) => row.slug === 'openai-gpt-6-3-astra');
  const llmDeepSeek = rankings.rankings.llm.findIndex((row) => row.slug === 'deepseek-deepseek-v4-1-flash-1214');
  assert.ok(llmAstra < llmDeepSeek);
  const overallAstra = rankings.rankings.overall.findIndex((row) => row.slug === 'openai-gpt-6-3-astra');
  const overallDeepSeek = rankings.rankings.overall.findIndex((row) => row.slug === 'deepseek-deepseek-v4-1-flash-1214');
  assert.ok(overallAstra >= 0 && overallDeepSeek >= 0);
  assert.ok(overallAstra < overallDeepSeek, 'GPT-6.3 Astra should rank above DeepSeek V4.1 Flash in 综合榜');
  // Scores are strictly non-increasing and ranks are 1..N
  rankings.rankings.llm.forEach((row, idx) => {
    assert.equal(row.rank, idx + 1);
    if (idx > 0) assert.ok(row.score <= rankings.rankings.llm[idx - 1].score);
  });
  rankings.rankings.overall.forEach((row, idx) => {
    assert.equal(row.rank, idx + 1);
    if (idx > 0) assert.ok(row.score <= rankings.rankings.overall[idx - 1].score);
  });
});

test('Plan A: reasoning is single-source LiveBench; the 3 former OpenRouter fallbacks stay null (待测)', () => {
  const reasoning = rankings.by_dimension.reasoning;
  assert.ok(reasoning.ranked.length > 0);
  for (const item of reasoning.ranked) assert.equal(item.source, 'livebench');
  // No normalized row sources reasoning from the OpenRouter snapshot any more.
  for (const row of normalized.rows) {
    assert.equal(row.source_metrics.reasoning.alternate_source, undefined, row.model_key);
    if (row.dimensions.reasoning === null) assert.equal(row.source_metrics.reasoning.source, null, row.model_key);
  }
  for (const id of ['tencent/hy4', 'stepfun/step-5', 'baidu/ernie-5.5-flash-preview']) {
    const row = rankings.rows.find((item) => item.canonical_model_id === id);
    assert.ok(row, `missing row ${id}`);
    assert.equal(row.dims.reasoning, null, `${id} reasoning`);
    assert.equal(row.raw.reasoning, null, `${id} raw reasoning`);
    assert.equal(row.sources.reasoning, null, `${id} reasoning source`);
    assert.ok(reasoning.pending.some((item) => item.canonical_model_id === id), `${id} in reasoning pending`);
    assert.equal(row.llm.present, 0, `${id} llm present`);
    assert.equal(row.llm.eligible, false, `${id} llm eligible`);
    assert.equal(row.llm.score, null, `${id} llm score`);
    assert.equal(row.overall.eligible, false, `${id} overall eligible`);
    assert.equal(row.overall.score, null, `${id} overall score`);
  }
  // The 3 dropped out of 综合榜 because their only reasoning evidence was the OpenRouter mirror.
  assert.equal(rankings.rankings.overall.length, 23);
  assert.equal(rankings.rankings.overall_pending.length, 6);
});

test('Plan A: reliability (weight 0) never moves the overall score; weighted present dims drive it', () => {
  const reliabilityValues = new Set(rankings.rows.map((row) => row.dims.reliability).filter((value) => value !== null));
  assert.deepEqual([...reliabilityValues], [50]);
  for (const row of rankings.rows) {
    if (!row.overall.eligible) continue;
    let sum = 0;
    let total = 0;
    for (const [key, weight] of Object.entries(config.overall.weights)) {
      if (!weight) continue;
      const value = row.dims[key];
      if (typeof value !== 'number') continue;
      sum += value * weight;
      total += weight;
    }
    const expected = Math.round((sum / total) * 100) / 100;
    assert.equal(row.overall.score, expected, `${row.slug} overall score`);
  }
});

test('by-dimension ranking lists all 7 single-dimension views with null rows at the bottom as pending', () => {
  assert.deepEqual(Object.keys(rankings.by_dimension), config.by_dimension.map((item) => item.key));
  assert.equal(Object.keys(rankings.by_dimension).length, 7);
  for (const [key, view] of Object.entries(rankings.by_dimension)) {
    assert.ok(view.source_name.length > 0, `${key} needs a source name`);
    assert.equal(view.ranked.length + view.pending.length, rankings.rows.length);
    const rankedIds = new Set(view.ranked.map((item) => item.canonical_model_id));
    for (const pending of view.pending) assert.equal(rankedIds.has(pending.canonical_model_id), false);
    view.ranked.forEach((item, idx) => {
      assert.equal(item.rank, idx + 1);
      assert.ok(Number.isFinite(item.score), `${key}/${item.display_name} score`);
      if (idx > 0) assert.ok(item.score <= view.ranked[idx - 1].score);
    });
  }
  // coding_tools stays single-source locked to LiveBench
  for (const item of rankings.by_dimension.coding_tools.ranked) {
    assert.equal(item.source, 'livebench');
  }
  // Argon has no LiveBench coding score -> pending, never zero
  const codingPending = rankings.by_dimension.coding_tools.pending.map((item) => item.slug);
  assert.ok(codingPending.includes('google-gemini-4-argon'));
  // Context view is no longer a 10 vs 96 cliff
  const ctx = rankings.by_dimension.effective_context.ranked;
  assert.ok(ctx[ctx.length - 1].score >= 60, 'lowest context score should not be 10 anymore');
});

test('subscriptions snapshot is sanitized and maps official plans to the 29-model lineup', () => {
  assert.equal(subscriptions.schema_version, 1);
  assert.equal(subscriptions.plans.length, 68);
  assert.equal(subscriptions.fx_cny_per_usd, 7.2);
  const ids = new Set(subscriptions.plans.map((plan) => plan.id));
  assert.equal(ids.size, subscriptions.plans.length);
  for (const plan of subscriptions.plans) {
    if (plan.monthly_usd_equiv !== null) assert.ok(plan.monthly_usd_equiv >= 0);
    for (const key of ['id', 'provider', 'plan_name', 'official_url', 'verified_at']) {
      assert.ok(plan[key], `${plan.id} missing ${key}`);
    }
  }
  // Major vendors' consumer tiers are present as verified official plans
  for (const expected of [
    'openai-chatgpt-plus',
    'openai-chatgpt-pro-100',
    'anthropic-claude-pro',
    'anthropic-claude-max',
    'anthropic-claude-ultra',
    'google-ai-pro',
    'google-ai-plus',
    'xai-x-subscription-plus',
  ]) {
    assert.ok(ids.has(expected), `missing ${expected}`);
  }
  // DeepSeek and Baidu have no consumer subscription (only free chat entries)
  for (const modelId of ['deepseek/deepseek-v4.1-flash-1214', 'baidu/ernie-5.5-flash-preview']) {
    const row = rankings.rows.find((item) => item.canonical_model_id === modelId);
    assert.equal(row.subscription.status, 'no_consumer_subscription');
    assert.equal(row.subscription.min_monthly_usd, null);
    assert.ok(row.subscription.note);
  }
  // Opus 5.6 is covered by Claude Pro at $20
  const opus = rankings.rows.find((row) => row.canonical_model_id === 'anthropic/claude-opus-5.6');
  assert.equal(opus.subscription.status, 'paid');
  assert.equal(opus.subscription.min_monthly_usd, 20);
  assert.equal(opus.subscription.min_plan_name, 'Claude Pro');
});

test('model cards carry the new rankings & dual-track value (no stale composite)', () => {
  assert.equal(cards.length, 29);
  const rankingByModel = new Map(rankings.rows.map((row) => [row.canonical_model_id, row]));
  for (const card of cards) {
    const row = rankingByModel.get(card.canonical_model_id);
    assert.ok(row, `missing ranking row for ${card.canonical_model_id}`);
    assert.equal(card.variants[0].composite_score, row.overall.score, `${card.slug} composite_score`);
    assert.equal(card.variants[0].value_score, row.value.dual_score, `${card.slug} value_score`);
    assert.equal(card.ranking.llm_score, row.llm.score);
    assert.equal(card.ranking.overall_score, row.overall.score);
    assert.equal(card.ranking.context_score, row.dims.effective_context);
    assert.equal(card.ranking.subscription_status, row.subscription.status);
  }
});

test('rankings.json matches a fresh recomputation from committed data', async () => {
  const fresh = await buildRankingsDoc(rankings.generated_at);
  assert.deepEqual(fresh, rankings);
});
