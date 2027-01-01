import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import { CARDS_DIR, DATA_DIR, readJson } from './data-foundation-lib.mjs';
import { dualValueScore, subscriptionValueScore } from './ranking-lib.mjs';
import { buildRankingsDoc } from './build-rankings.mjs';

const config = await readJson(path.join(DATA_DIR, 'ranking-weights.json'));
const rankings = await readJson(path.join(DATA_DIR, 'rankings.json'));
const subscriptions = await readJson(path.join(DATA_DIR, 'subscriptions.json'));
const normalized = await readJson(path.join(DATA_DIR, 'normalized.json'));
const cardFiles = (await fs.readdir(CARDS_DIR)).filter((file) => file.endsWith('.json'));
const cards = await Promise.all(cardFiles.map((file) => readJson(path.join(CARDS_DIR, file))));

test('v1.2 retires the composite boards and keeps six single-dimension views', () => {
  assert.equal(config.llm, undefined, 'composite LLM board config must be gone');
  assert.equal(config.overall, undefined, 'composite overall board config must be gone');
  assert.equal(rankings.rankings, undefined, 'composite board output must be gone');
  assert.deepEqual(Object.keys(rankings.by_dimension), config.by_dimension.map((item) => item.key));
  assert.equal(config.version, '1.2.0');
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
  }
});

test('by-dimension ranking lists all six single-dimension views with null rows at the bottom as pending', () => {
  assert.deepEqual(Object.keys(rankings.by_dimension), config.by_dimension.map((item) => item.key));
  assert.equal(Object.keys(rankings.by_dimension).length, 6);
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
  // Agent long-task view is LiveBench-sourced and never invents scores for models without one
  for (const item of rankings.by_dimension.agentic.ranked) assert.equal(item.source, 'livebench');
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

test('model cards carry the capability score and dual-track value (no stale composite)', async () => {
  assert.equal(cards.length, 29);
  const capability = await readJson(path.join(DATA_DIR, 'capability.json'));
  const capabilityByModel = new Map(
    [...capability.rows, ...capability.pending].map((row) => [row.model_key, row]),
  );
  const rankingByModel = new Map(rankings.rows.map((row) => [row.canonical_model_id, row]));
  for (const card of cards) {
    const row = rankingByModel.get(card.canonical_model_id);
    const cap = capabilityByModel.get(card.canonical_model_id);
    assert.ok(row, `missing ranking row for ${card.canonical_model_id}`);
    assert.ok(cap, `missing capability row for ${card.canonical_model_id}`);
    assert.equal(card.variants[0].composite_score, cap.score ?? null, `${card.slug} composite_score`);
    assert.equal(card.variants[0].value_score, row.value.dual_score, `${card.slug} value_score`);
    assert.equal(card.ranking.capability_score, cap.score ?? null, `${card.slug} capability_score`);
    assert.equal(card.ranking.dual_value_score, row.value.dual_score);
    assert.equal(card.ranking.llm_score, undefined, 'retired board field must be gone');
    assert.equal(card.ranking.overall_score, undefined, 'retired board field must be gone');
    assert.equal(card.ranking.context_score, undefined, 'retired dimension field must be gone');
    assert.equal(card.ranking.subscription_status, row.subscription.status);
  }
});

test('rankings.json matches a fresh recomputation from committed data', async () => {
  const fresh = await buildRankingsDoc(rankings.generated_at);
  assert.deepEqual(fresh, rankings);
});
