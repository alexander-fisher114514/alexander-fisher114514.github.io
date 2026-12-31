import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DATA_DIR,
  NORMALIZATION_DIMENSIONS,
  isPositiveNumber,
  readJson,
  round,
  writeJson,
} from './data-foundation-lib.mjs';

export const NORMALIZATION_PARAMS = {
  winsor_p_low: 5,
  winsor_p_high: 95,
  score_min: 10,
  score_max: 99,
  clamp_min: 5,
  clamp_max: 99,
  speed_formula: '0.4 * ttft_score + 0.6 * tps_score',
  excluded_metrics: ['swe-bench-verified'],
  context_scale: 'log10_absolute',
  context_min_tokens: 32000,
  context_max_tokens: 2000000,
};

// Log10 absolute context scale: 32K tokens -> 10, 2M tokens -> 99 (rounded to 2dp).
// Fixes the old winsorized log1p cliff: 1,000,000 scored 10 while 1,048,576 scored 96.52.
// With this scale 200K ≈ 49 and 1M ≈ 84, so context differences stay realistic.
export function contextScore(contextWindow, params = NORMALIZATION_PARAMS) {
  if (!isPositiveNumber(contextWindow)) return null;
  const lo = Math.log10(params.context_min_tokens);
  const hi = Math.log10(params.context_max_tokens);
  const ratio = (Math.log10(contextWindow) - lo) / (hi - lo);
  const clamped = Math.max(0, Math.min(1, ratio));
  return round(params.score_min + clamped * (params.score_max - params.score_min), 2);
}

export const DIMENSION_METRICS = {
  reasoning: 'livebench_reasoning',
  coding_tools: 'livebench_coding',
  language_instruction: 'arena_elo',
  multimodal: 'multimodal_benchmark',
  effective_context: 'log1p(context_window)',
  reliability: 'uptime_pct',
  speed: '0.4*ttft_score+0.6*tps_score',
  value: 'cost_per_task_usd',
};

// Alternate sources fill a dimension only when its primary raw value is null. Their
// distributions are fixed so they never shift the scores of primary-sourced models.
// Plan A (2026-12-31): reasoning is single-source locked to livebench_reasoning as
// well — the OpenRouter snapshot mirror (aa_intelligence_index@openrouter_snapshot)
// used to fill reasoning for 3 models and is no longer mixed into the ranking, so a
// model without a LiveBench Reasoning score stays null (待测) on this dimension.
// coding_tools stays single-source locked to livebench_coding: neither AI Decathlon
// (aiarb_total) nor the OpenRouter snapshot may fill or rank it.
export const ALTERNATE_METRICS = {};

export function quantile(values, p) {
  const nums = (Array.isArray(values) ? values : [])
    .filter((value) => typeof value === 'number' && Number.isFinite(value))
    .sort((a, b) => a - b);
  if (nums.length === 0) return null;
  if (nums.length === 1) return nums[0];
  const index = (nums.length - 1) * p;
  const low = Math.floor(index);
  const high = Math.ceil(index);
  return nums[low] + (nums[high] - nums[low]) * (index - low);
}

export function speedComponentScores({ ttft_ms = null, tps = null } = {}) {
  return {
    ttft_score: isPositiveNumber(ttft_ms) ? 1000 / ttft_ms : null,
    tps_score: isPositiveNumber(tps) ? tps : null,
  };
}

export function speedRaw({ ttft_ms = null, tps = null } = {}) {
  const { ttft_score, tps_score } = speedComponentScores({ ttft_ms, tps });
  if (ttft_score === null && tps_score === null) return null;
  // Spec: speed = 0.4 * ttft_score + 0.6 * tps_score. The composite is
  // log-scaled so a single fast provider cannot dominate the P5-P95 window.
  const composite = 0.4 * (ttft_score ?? 0) + 0.6 * (tps_score ?? 0);
  return composite > 0 ? Math.log1p(composite) : null;
}

export function speedCoverage({ ttft_ms = null, tps = null } = {}) {
  const hasTtft = isPositiveNumber(ttft_ms);
  const hasTps = isPositiveNumber(tps);
  if (hasTtft && hasTps) return 'both';
  if (hasTps) return 'tps_only';
  if (hasTtft) return 'ttft_only';
  return 'none';
}

export function valueRaw(costPerTaskUsd) {
  return isPositiveNumber(costPerTaskUsd) ? -Math.log(costPerTaskUsd) : null;
}

export function winsorScore(raw, distribution, params = NORMALIZATION_PARAMS) {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  const p5 = distribution?.p5;
  const p95 = distribution?.p95;
  if (typeof p5 !== 'number' || typeof p95 !== 'number' || !Number.isFinite(p5) || !Number.isFinite(p95)) return null;
  if (p95 <= p5) return 50;
  const clipped = Math.min(p95, Math.max(p5, raw));
  const mapped = params.score_min + ((clipped - p5) / (p95 - p5)) * (params.score_max - params.score_min);
  return round(Math.min(params.clamp_max, Math.max(params.clamp_min, mapped)), 2);
}

function indexMeasurements(measurementDoc) {
  const byModel = new Map();
  for (const row of measurementDoc.rows || []) {
    if (!byModel.has(row.model_key)) byModel.set(row.model_key, new Map());
    const metrics = byModel.get(row.model_key);
    if (!metrics.has(row.metric) || metrics.get(row.metric).value === null) metrics.set(row.metric, row);
  }
  return byModel;
}

function pickMetric(metrics, metric) {
  const row = metrics?.get(metric);
  return row && typeof row.value === 'number' && Number.isFinite(row.value) ? row : null;
}

function applyAlternates(row, metrics) {
  for (const [dimension, { metric, distribution }] of Object.entries(ALTERNATE_METRICS)) {
    if (row.raw[dimension] !== null) continue;
    const alternate = pickMetric(metrics, metric);
    if (!alternate) continue;
    row.raw[dimension] = alternate.value;
    row.dimensions[dimension] = winsorScore(alternate.value, distribution);
    row.source_metrics[dimension] = {
      metric,
      value: alternate.value,
      source: alternate.source_id,
      reasoning_tier: alternate.reasoning_tier,
      measured_at: alternate.measured_at,
      alternate_source: true,
    };
  }
}

export function buildNormalized({ catalogDoc, measurementDoc, pricingDoc }) {
  const measurementIndex = indexMeasurements(measurementDoc);
  const pricingIndex = new Map((pricingDoc?.rows || []).map((row) => [row.canonical_model_id, row]));

  const rows = (catalogDoc.models || []).map((model) => {
    const modelKey = `${model.canonical_model_id}@${model.primary_reasoning_tier}`;
    const metrics = measurementIndex.get(modelKey) || new Map();
    const ttft = pickMetric(metrics, 'ttft_ms');
    const tps = pickMetric(metrics, 'tps');
    const cost = pickMetric(metrics, 'cost_per_task_usd');
    const pricing = pricingIndex.get(model.canonical_model_id);
    const costValue = cost?.value ?? pricing?.cost_per_task_usd ?? null;
    const reasoning = pickMetric(metrics, 'livebench_reasoning');
    const coding = pickMetric(metrics, 'livebench_coding');
    const language = pickMetric(metrics, 'arena_elo');
    const reliability = pickMetric(metrics, 'uptime_pct');
    const contextWindow = isPositiveNumber(model.context_window) ? model.context_window : null;
    const speed = speedRaw({ ttft_ms: ttft?.value ?? null, tps: tps?.value ?? null });
    const components = speedComponentScores({ ttft_ms: ttft?.value ?? null, tps: tps?.value ?? null });

    const raw = {
      reasoning: reasoning?.value ?? null,
      coding_tools: coding?.value ?? null,
      language_instruction: language?.value ?? null,
      multimodal: null,
      effective_context: contextWindow === null ? null : Math.log1p(contextWindow),
      reliability: reliability?.value ?? null,
      speed,
      value: valueRaw(costValue),
    };

    const sourceMetrics = {
      reasoning: {
        metric: 'livebench_reasoning',
        value: reasoning?.value ?? null,
        source: reasoning?.source_id ?? null,
        reasoning_tier: reasoning?.reasoning_tier ?? null,
      },
      coding_tools: {
        metric: 'livebench_coding',
        value: coding?.value ?? null,
        source: coding?.source_id ?? null,
        reasoning_tier: coding?.reasoning_tier ?? null,
      },
      language_instruction: {
        metric: 'arena_elo',
        value: language?.value ?? null,
        source: language?.source_id ?? null,
        reasoning_tier: language?.reasoning_tier ?? null,
      },
      multimodal: {
        metric: 'multimodal_benchmark',
        value: null,
        source: null,
        note: 'No commercial multimodal benchmark is included in PR-1.',
      },
      effective_context: {
        metric: 'log10_absolute_context_window',
        context_window: contextWindow,
        score_method: 'log10_absolute_32k_to_2m_to_10_99',
        source: 'models_dev',
      },
      reliability: {
        metric: 'uptime_pct',
        value: reliability?.value ?? null,
        source: reliability?.source_id ?? null,
      },
      speed: {
        metric: '0.4*ttft_score+0.6*tps_score',
        ttft_ms: ttft?.value ?? null,
        tps: tps?.value ?? null,
        ttft_score: components.ttft_score,
        tps_score: components.tps_score,
        ttft_source: ttft?.source_id ?? null,
        tps_source: tps?.source_id ?? null,
        coverage: speedCoverage({ ttft_ms: ttft?.value ?? null, tps: tps?.value ?? null }),
      },
      value: {
        metric: '-ln(cost_per_task_usd)',
        cost_per_task_usd: costValue,
        source: cost?.source_id ?? pricing?.cost_per_task_source ?? null,
      },
    };

    return {
      model_key: modelKey,
      canonical_model_id: model.canonical_model_id,
      display_name: model.display_name,
      reasoning_tier: model.primary_reasoning_tier,
      dimensions: Object.fromEntries(NORMALIZATION_DIMENSIONS.map((dimension) => [dimension, null])),
      raw,
      coverage: {
        speed: speedCoverage({ ttft_ms: ttft?.value ?? null, tps: tps?.value ?? null }),
        multimodal: false,
      },
      source_metrics: sourceMetrics,
      commercial_ok: true,
      is_fixture_example: false,
    };
  });

  const distributions = {};
  for (const dimension of NORMALIZATION_DIMENSIONS) {
    const values = rows.map((row) => row.raw[dimension]).filter((value) => typeof value === 'number' && Number.isFinite(value));
    distributions[dimension] = {
      p5: quantile(values, NORMALIZATION_PARAMS.winsor_p_low / 100),
      p95: quantile(values, NORMALIZATION_PARAMS.winsor_p_high / 100),
      n: values.length,
    };
  }

  for (const row of rows) {
    for (const dimension of NORMALIZATION_DIMENSIONS) {
      if (dimension === 'effective_context') {
        row.dimensions[dimension] = contextScore(row.source_metrics.effective_context.context_window, NORMALIZATION_PARAMS);
        continue;
      }
      row.dimensions[dimension] = winsorScore(row.raw[dimension], distributions[dimension]);
    }
    applyAlternates(row, measurementIndex.get(row.model_key));
  }

  return {
    schema_version: 1,
    commercial_mode: true,
    params: NORMALIZATION_PARAMS,
    dimensions: [...NORMALIZATION_DIMENSIONS],
    distributions,
    rows,
  };
}

export async function writeNormalized() {
  const [catalogDoc, measurementDoc, pricingDoc] = await Promise.all([
    readJson(path.join(DATA_DIR, 'catalog.json')),
    readJson(path.join(DATA_DIR, 'measurements.json')),
    readJson(path.join(DATA_DIR, 'pricing.json')),
  ]);
  const normalized = buildNormalized({ catalogDoc, measurementDoc, pricingDoc });
  const doc = {
    schema_version: 1,
    generated_at: new Date().toISOString(),
    checked_at: catalogDoc.checked_at || '2026-12-29',
    ...normalized,
  };
  await writeJson(path.join(DATA_DIR, 'normalized.json'), doc);
  const scored = doc.rows.reduce(
    (count, row) => count + Object.values(row.dimensions).filter((value) => value !== null).length,
    0,
  );
  console.info(`data:normalize OK models=${doc.rows.length} dimensions=${doc.dimensions.length} scored_values=${scored}`);
  return doc;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await writeNormalized();
}
