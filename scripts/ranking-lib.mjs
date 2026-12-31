// Ranking library: three ranking views (LLM ability / overall / by-dimension)
// plus the API + official subscription dual-track value metric.
//
// Pure functions only: every number here is derived from data/models/normalized.json,
// data/models/subscriptions.json and data/models/ranking-weights.json. Nothing is
// fabricated; null stays null and never becomes a 0 score.

export const EIGHT_DIMENSIONS = [
  'reasoning',
  'coding_tools',
  'language_instruction',
  'multimodal',
  'effective_context',
  'reliability',
  'speed',
  'value',
];

export const LLM_DIMENSIONS = ['reasoning', 'coding_tools', 'language_instruction'];

export const OVERALL_DIMENSIONS = [
  'reasoning',
  'coding_tools',
  'language_instruction',
  'effective_context',
  'speed',
  'value_dual',
  'reliability',
];

export const SOURCE_NAMES = {
  livebench: 'LiveBench',
  arena_ai: 'Arena.ai',
  models_dev: 'models.dev',
  openrouter: 'OpenRouter',
  ai_decathlon: 'AI 十项全能',
  litellm_prices: 'LiteLLM 定价库',
  epoch_ai: 'Epoch AI',
};

export function round2(value) {
  return Math.round(value * 100) / 100;
}

function isNum(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Log10 absolute context score: 32K tokens -> 10, 2M tokens -> 99.
 * 200K ≈ 49, 1M ≈ 84 (instead of the old 10 vs 96.52 cliff between 1,000,000
 * and 1,048,576 caused by winsorizing over a near-degenerate log1p sample).
 */
export function contextLogScore(tokens, scale) {
  if (!isNum(tokens) || tokens <= 0) return null;
  const lo = Math.log10(scale.min_tokens);
  const hi = Math.log10(scale.max_tokens);
  const ratio = (Math.log10(tokens) - lo) / (hi - lo);
  const clamped = Math.max(0, Math.min(1, ratio));
  return round2(scale.score_min + clamped * (scale.score_max - scale.score_min));
}

/** Official subscription track score from the cheapest covering paid plan (USD/month). */
export function subscriptionValueScore(monthlyUsd, dv) {
  if (!isNum(monthlyUsd) || monthlyUsd <= 0) return null;
  const hi = Math.log10(dv.sub_price_max_usd);
  const lo = Math.log10(dv.sub_price_min_usd);
  const ratio = (hi - Math.log10(monthlyUsd)) / (hi - lo);
  const clamped = Math.max(0, Math.min(1, ratio));
  return round2(dv.sub_score_min + clamped * (dv.sub_score_max - dv.sub_score_min));
}

/** Dual-track value: 0.6 API + 0.4 official subscription; renormalized when one track is missing. */
export function dualValueScore(apiScore, subscriptionScore, dv) {
  const hasApi = isNum(apiScore);
  const hasSub = isNum(subscriptionScore);
  if (!hasApi && !hasSub) return null;
  if (hasApi && !hasSub) return round2(apiScore);
  if (!hasApi && hasSub) return round2(subscriptionScore);
  const total = dv.api_weight + dv.subscription_weight;
  return round2((apiScore * dv.api_weight + subscriptionScore * dv.subscription_weight) / total);
}

/**
 * Weighted mean over present dimensions only (weights renormalized over what
 * exists). Callers must apply the eligibility gate first.
 */
export function weightedPresentScore(scores, weights) {
  let sum = 0;
  let total = 0;
  for (const [key, weight] of Object.entries(weights)) {
    if (!isNum(weight) || weight <= 0) continue;
    const value = scores[key];
    if (!isNum(value)) continue;
    sum += value * weight;
    total += weight;
  }
  return total > 0 ? round2(sum / total) : null;
}

function planSortKey(plan) {
  return [plan.monthly_usd_equiv ?? Number.POSITIVE_INFINITY, plan.price_usd_monthly ?? Number.POSITIVE_INFINITY, plan.id];
}

function compareByKeys(a, b) {
  for (let i = 0; i < Math.max(planSortKey(a).length, planSortKey(b).length); i += 1) {
    const ka = planSortKey(a)[i];
    const kb = planSortKey(b)[i];
    if (ka === kb) continue;
    if (ka === undefined) return -1;
    if (kb === undefined) return 1;
    if (typeof ka === 'number' && typeof kb === 'number') return ka - kb;
    return String(ka).localeCompare(String(kb));
  }
  return 0;
}

function publicPlan(plan) {
  return {
    id: plan.id,
    provider: plan.provider,
    plan_name: plan.plan_name,
    plan_type: plan.plan_type,
    region: plan.region,
    currency: plan.currency,
    price_usd_monthly: plan.price_usd_monthly ?? null,
    price_cny_monthly: plan.price_cny_monthly ?? null,
    monthly_usd_equiv: plan.monthly_usd_equiv ?? null,
    annual_price_usd: plan.annual_price_usd ?? null,
    annual_price_cny: plan.annual_price_cny ?? null,
    billing_cycle: plan.billing_cycle ?? null,
    bundled_credit_usd_monthly: plan.bundled_credit_usd_monthly ?? null,
    bundled_credit_kind: plan.bundled_credit_kind ?? null,
    quota_disclosure: plan.quota_disclosure ?? null,
    limits_details: plan.limits_details ?? null,
    api_vs_sub_note: plan.api_vs_sub_note ?? null,
    official_url: plan.official_url ?? null,
    verified_at: plan.verified_at ?? null,
  };
}

export function indexSubscriptions(subscriptionsDoc) {
  const byModel = new Map();
  for (const plan of subscriptionsDoc.plans || []) {
    for (const modelId of plan.model_ids || []) {
      if (!byModel.has(modelId)) byModel.set(modelId, []);
      byModel.get(modelId).push(plan);
    }
  }
  return byModel;
}

/**
 * Subscription profile for one model: paid plans sorted cheap-first, free tiers,
 * and a status used for the badge on pages.
 *  - paid: at least one paid first-party plan covers the model
 *  - no_consumer_subscription: only free tiers exist (DeepSeek / Baidu)
 *  - not_mapped: no official first-party plan verified to cover the model
 */
export function subscriptionProfile(canonicalModelId, cardProvider, subscriptionsDoc, subIndex) {
  const plans = subIndex.get(canonicalModelId) || [];
  const paid = plans.filter((p) => isNum(p.monthly_usd_equiv) && p.monthly_usd_equiv > 0).sort(compareByKeys);
  const free = plans.filter((p) => p.monthly_usd_equiv === 0).sort(compareByKeys);
  const pricedByQuote = plans.filter((p) => !isNum(p.monthly_usd_equiv));
  const cheapest = paid[0] || null;
  let status = 'not_mapped';
  if (cheapest) status = 'paid';
  else if (free.length > 0) status = 'no_consumer_subscription';
  const note = subscriptionsDoc.model_notes?.[canonicalModelId] || null;
  const providerNote = subscriptionsDoc.provider_status_notes?.[cardProvider] || null;
  const statusLabel =
    status === 'paid'
      ? '官方订阅可覆盖'
      : status === 'no_consumer_subscription'
        ? '无 C 端订阅 · 仅 API 按量'
        : '暂无已核实的一方订阅档';
  return {
    status,
    status_label: statusLabel,
    note: note || providerNote,
    provider_note: providerNote,
    min_monthly_usd: cheapest ? cheapest.monthly_usd_equiv : null,
    min_plan_id: cheapest ? cheapest.id : null,
    min_plan_name: cheapest ? cheapest.plan_name : null,
    min_plan_provider: cheapest ? cheapest.provider : null,
    min_plan_price_native: cheapest
      ? cheapest.price_usd_monthly !== null && cheapest.price_usd_monthly !== undefined
        ? cheapest.price_usd_monthly
        : cheapest.price_cny_monthly
      : null,
    min_plan_currency: cheapest ? cheapest.currency : null,
    paid_plans: paid.map(publicPlan),
    free_plans: free.map(publicPlan),
    unpriced_plans: pricedByQuote.map(publicPlan),
    earliest_paid_annual_usd: cheapest ? cheapest.annual_price_usd ?? null : null,
    verified_at: subscriptionsDoc.verified_at || null,
  };
}

function presentCount(dims, keys) {
  let count = 0;
  for (const key of keys) if (isNum(dims[key])) count += 1;
  return count;
}

function missingDims(dims, keys) {
  return keys.filter((key) => !isNum(dims[key]));
}

/**
 * Compute the three ranking views from normalized rows + subscriptions + weights.
 * Returns a doc ready to be written to data/models/rankings.json.
 */
export function buildRankings({ normalizedDoc, cards, subscriptionsDoc, config, generatedAt, snapshotDate }) {
  const subIndex = indexSubscriptions(subscriptionsDoc);
  const cardsByModel = new Map((cards || []).map((card) => [card.canonical_model_id, card]));
  const dv = config.dual_value;
  const llmGate = config.llm.eligibility.min_present_of_3;
  const overallGate = config.overall.eligibility.min_present_of_8;

  const rows = normalizedDoc.rows.map((row) => {
    const card = cardsByModel.get(row.canonical_model_id);
    const displayName = row.display_name;
    const provider = card?.provider || null;
    const slug = card?.slug || String(row.canonical_model_id).toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const apiDims = { ...row.dimensions };
    const contextWindow = row.source_metrics?.effective_context?.context_window ?? null;
    const contextScore = contextLogScore(contextWindow, config.context_scale);
    const apiValueScore = apiDims.value ?? null;
    const sub = subscriptionProfile(row.canonical_model_id, provider, subscriptionsDoc, subIndex);
    const subScore = sub.min_monthly_usd === null ? null : subscriptionValueScore(sub.min_monthly_usd, dv);
    const dualScore = dualValueScore(apiValueScore, subScore, dv);

    const dims = {
      reasoning: apiDims.reasoning ?? null,
      coding_tools: apiDims.coding_tools ?? null,
      language_instruction: apiDims.language_instruction ?? null,
      multimodal: apiDims.multimodal ?? null,
      effective_context: contextScore,
      reliability: apiDims.reliability ?? null,
      speed: apiDims.speed ?? null,
      value: apiValueScore,
      value_dual: dualScore,
    };

    const llmPresent = presentCount(dims, LLM_DIMENSIONS);
    const llmEligible = llmPresent >= llmGate;
    const overallPresent = presentCount(dims, EIGHT_DIMENSIONS.map((k) => (k === 'value' ? 'value_dual' : k)));
    const overallEligible = overallPresent >= overallGate;

    const llmScore = llmEligible ? weightedPresentScore(dims, config.llm.weights) : null;
    const overallScore = overallEligible ? weightedPresentScore(dims, config.overall.weights) : null;

    return {
      slug,
      canonical_model_id: row.canonical_model_id,
      model_key: row.model_key,
      display_name: displayName,
      provider,
      tier: row.reasoning_tier,
      dims,
      raw: {
        reasoning: row.raw.reasoning ?? null,
        coding_tools: row.raw.coding_tools ?? null,
        language_instruction: row.raw.language_instruction ?? null,
        effective_context: contextWindow,
        reliability: row.raw.reliability ?? null,
        speed: row.raw.speed ?? null,
        value: row.raw.value ?? null,
        cost_per_task_usd: row.source_metrics?.value?.cost_per_task_usd ?? null,
        tps: row.source_metrics?.speed?.tps ?? null,
        ttft_ms: row.source_metrics?.speed?.ttft_ms ?? null,
      },
      sources: {
        reasoning: row.source_metrics?.reasoning?.source ?? null,
        coding_tools: row.source_metrics?.coding_tools?.source ?? null,
        language_instruction: row.source_metrics?.language_instruction?.source ?? null,
        effective_context: 'models_dev',
        reliability: row.source_metrics?.reliability?.source ?? null,
        speed: row.source_metrics?.speed?.tps_source ?? row.source_metrics?.speed?.ttft_source ?? null,
        value: row.source_metrics?.value?.source ?? null,
      },
      value: {
        api_score: apiValueScore,
        api_cost_per_task_usd: row.source_metrics?.value?.cost_per_task_usd ?? null,
        subscription_score: subScore,
        dual_score: dualScore,
        min_monthly_usd: sub.min_monthly_usd,
        subscription_status: sub.status,
      },
      llm: {
        eligible: llmEligible,
        gate: llmGate,
        present: llmPresent,
        missing: missingDims(dims, LLM_DIMENSIONS),
        score: llmScore,
        rank: null,
      },
      overall: {
        eligible: overallEligible,
        gate: overallGate,
        present: overallPresent,
        missing: missingDims(
          Object.fromEntries(EIGHT_DIMENSIONS.map((k) => [k, k === 'value' ? dims.value_dual : dims[k]])),
          EIGHT_DIMENSIONS,
        ),
        score: overallScore,
        rank: null,
      },
      subscription: sub,
    };
  });

  const rankSort = (a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.present !== a.present) return b.present - a.present;
    return String(a.display_name).localeCompare(String(b.display_name));
  };

  const llmRanked = rows
    .filter((r) => r.llm.eligible && isNum(r.llm.score))
    .sort((a, b) => rankSort({ ...a.llm, display_name: a.display_name }, { ...b.llm, display_name: b.display_name }));
  llmRanked.forEach((row, index) => {
    row.llm.rank = index + 1;
  });
  const llmPending = rows
    .filter((r) => !r.llm.eligible)
    .sort((a, b) => b.llm.present - a.llm.present || String(a.display_name).localeCompare(String(b.display_name)));
  llmPending.forEach((row) => {
    row.llm.rank = null;
  });

  const overallRanked = rows
    .filter((r) => r.overall.eligible && isNum(r.overall.score))
    .sort((a, b) =>
      rankSort({ ...a.overall, display_name: a.display_name }, { ...b.overall, display_name: b.display_name }),
    );
  overallRanked.forEach((row, index) => {
    row.overall.rank = index + 1;
  });
  const overallPending = rows
    .filter((r) => !r.overall.eligible)
    .sort((a, b) => b.overall.present - a.overall.present || String(a.display_name).localeCompare(String(b.display_name)));
  overallPending.forEach((row) => {
    row.overall.rank = null;
  });

  const byDimension = {};
  for (const spec of config.by_dimension) {
    const key = spec.key;
    let scoreOf;
    let rawOf;
    if (key === 'value') {
      scoreOf = (row) => row.value.dual_score;
      rawOf = (row) => row.raw.cost_per_task_usd;
    } else if (key === 'effective_context') {
      scoreOf = (row) => row.dims.effective_context;
      rawOf = (row) => row.raw.effective_context;
    } else if (key === 'speed') {
      scoreOf = (row) => row.dims.speed;
      rawOf = (row) => row.raw.tps;
    } else {
      scoreOf = (row) => row.dims[key];
      rawOf = (row) => row.raw[key];
    }
    const ranked = rows
      .map((row) => ({ row, score: scoreOf(row), raw: rawOf(row) }))
      .filter((item) => isNum(item.score))
      .sort((a, b) => b.score - a.score || String(a.row.display_name).localeCompare(String(b.row.display_name)))
      .map((item, index) => ({
        rank: index + 1,
        slug: item.row.slug,
        canonical_model_id: item.row.canonical_model_id,
        display_name: item.row.display_name,
        provider: item.row.provider,
        score: item.score,
        raw: item.raw,
        source: item.row.sources[key] || null,
        value:
          key === 'value'
            ? {
                api_score: item.row.value.api_score,
                subscription_score: item.row.value.subscription_score,
                cost_per_task_usd: item.row.value.api_cost_per_task_usd,
                min_monthly_usd: item.row.value.min_monthly_usd,
                subscription_status: item.row.value.subscription_status,
              }
            : null,
      }));
    const pending = rows
      .filter((row) => !isNum(scoreOf(row)))
      .sort((a, b) => String(a.display_name).localeCompare(String(b.display_name)))
      .map((row) => ({
        slug: row.slug,
        canonical_model_id: row.canonical_model_id,
        display_name: row.display_name,
        provider: row.provider,
      }));
    byDimension[key] = {
      key,
      label_zh: spec.label_zh,
      source_name: spec.source_name,
      source_note: spec.source_note,
      raw_label: spec.raw_label,
      raw_unit: spec.raw_unit,
      ranked,
      pending,
    };
  }

  return {
    schema_version: 1,
    generated_at: generatedAt,
    snapshot_date: snapshotDate,
    config_version: config.version,
    formulas: {
      context_scale: config.context_scale,
      dual_value: config.dual_value,
      llm: config.llm,
      overall: config.overall,
    },
    rows,
    rankings: {
      llm: llmRanked.map((row) => ({
        rank: row.llm.rank,
        slug: row.slug,
        canonical_model_id: row.canonical_model_id,
        display_name: row.display_name,
        provider: row.provider,
        score: row.llm.score,
        present: row.llm.present,
        dims: { ...row.dims },
        value: { ...row.value },
      })),
      llm_pending: llmPending.map((row) => ({
        slug: row.slug,
        canonical_model_id: row.canonical_model_id,
        display_name: row.display_name,
        provider: row.provider,
        present: row.llm.present,
        gate: row.llm.gate,
        missing: row.llm.missing,
      })),
      overall: overallRanked.map((row) => ({
        rank: row.overall.rank,
        slug: row.slug,
        canonical_model_id: row.canonical_model_id,
        display_name: row.display_name,
        provider: row.provider,
        score: row.overall.score,
        present: row.overall.present,
        dims: { ...row.dims },
        value: { ...row.value },
      })),
      overall_pending: overallPending.map((row) => ({
        slug: row.slug,
        canonical_model_id: row.canonical_model_id,
        display_name: row.display_name,
        provider: row.provider,
        present: row.overall.present,
        gate: row.overall.gate,
        missing: row.overall.missing,
      })),
    },
    by_dimension: byDimension,
  };
}

/** Convenience: row lookup by canonical_model_id. */
export function rankingRowByModel(rankingsDoc, canonicalModelId) {
  return (rankingsDoc.rows || []).find((row) => row.canonical_model_id === canonicalModelId) || null;
}
