import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CARDS_DIR,
  DATA_DIR,
  NORMALIZATION_DIMENSIONS,
  PRESET_IDS,
  loadSources,
  readJson,
  round,
  sourceEndpoint,
  sourceMap,
  writeJson,
} from './data-foundation-lib.mjs';

const DIMENSION_COPY = {
  reasoning: '复杂推理、数学与多步规划',
  coding_tools: '编码、修 Bug 与工具调用 Agent',
  language_instruction: '中文写作、格式约束与指令遵循',
  multimodal: '看图、识表与音视频理解',
  effective_context: '长文档检索与多轮不遗忘',
  reliability: '低幻觉、少误拒答与稳定在线',
  speed: '交互式首字延迟与吞吐',
  value: '完成单次有效任务的总成本',
};

const PALETTES = [
  ['#2563EB', '#DBEAFE'],
  ['#7C3AED', '#EDE9FE'],
  ['#059669', '#D1FAE5'],
  ['#DC2626', '#FEE2E2'],
  ['#D97706', '#FEF3C7'],
  ['#0891B2', '#CFFAFE'],
  ['#DB2777', '#FCE7F3'],
  ['#4F46E5', '#E0E7FF'],
];

const CN_DIRECT_VENDORS = new Set(['Alibaba', 'DeepSeek', 'Moonshot AI', 'Z.ai', 'MiniMax', 'Tencent', 'Baidu', 'Xiaomi']);

function slugify(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function paletteFor(vendor) {
  const code = [...String(vendor)].reduce((sum, char) => sum + char.codePointAt(0), 0);
  return PALETTES[code % PALETTES.length];
}

function initials(vendor) {
  const cleaned = String(vendor || 'AI').replace(/[^A-Za-z0-9]/g, '');
  return (cleaned.slice(0, 2) || 'AI').toUpperCase();
}

function presetScore(dimensions, weights) {
  let weighted = 0;
  let totalWeight = 0;
  for (const [key, weight] of Object.entries(weights)) {
    const score = dimensions[key];
    if (typeof score !== 'number' || !Number.isFinite(score) || weight <= 0) continue;
    weighted += score * weight;
    totalWeight += weight;
  }
  return totalWeight > 0 ? round(weighted / totalWeight, 2) : null;
}

function dimensionCard(row, dimension) {
  const score = row.dimensions[dimension];
  const meta = row.source_metrics[dimension];
  const refs = [];
  if (meta?.source) refs.push(meta.source);
  if (meta?.ttft_source) refs.push(meta.ttft_source);
  if (meta?.tps_source) refs.push(meta.tps_source);
  if (dimension === 'effective_context') refs.push('models_dev');
  if (score === null) {
    return {
      score: null,
      highlights: [],
      pitfalls: [dimension === 'multimodal'
        ? 'PR-1 未纳入商用可用的多模态基准，保持 null（不补 0）。'
        : '缺少商用可用的公开测量，保持 null（不补 0）。'],
      best_for: '待补充',
      source_refs: [...new Set(refs)],
    };
  }
  return {
    score,
    highlights: [`P5–P95 稳健归一化得分 ${score}（原始指标：${meta?.metric || dimension}）。`],
    pitfalls: [],
    best_for: DIMENSION_COPY[dimension],
    source_refs: [...new Set(refs)],
  };
}

function sourceUrlFor(sourceId, sources) {
  const source = sources.get(sourceId);
  if (!source) return null;
  const keys = {
    models_dev: 'full',
    openrouter: 'models',
    litellm_prices: 'prices',
    artificial_analysis: 'v2_models',
    modeldial_radar: 'latest_snapshot',
    arena_ai: 'parquet',
    livebench: 'table',
    epoch_ai: 'notable_models',
    ai_decathlon: 'scores',
    arenagalleri: null,
    swebench: 'leaderboards_json',
  };
  const key = keys[sourceId];
  if (!key) return source.url || null;
  try {
    return sourceEndpoint(source, key);
  } catch {
    return source.url || null;
  }
}

function buildChannels({ model, pricing, normalized, sources }) {
  const speed = normalized.source_metrics.speed;
  const offers = Array.isArray(pricing?.offers) && pricing.offers.length > 0
    ? pricing.offers
    : [{
      source_id: 'models_dev',
      provider: model.vendor,
      input_per_mtok: null,
      output_per_mtok: null,
      cache_read_per_mtok: null,
      context_window: model.context_window,
      source_url: sourceUrlFor('models_dev', sources),
    }];
  return offers.map((offer) => {
    const canonicalProvider = model.canonical_model_id.split('/')[0];
    const isOfficial = offer.source_id === 'models_dev' && offer.provider === canonicalProvider;
    return {
      channel_name: offer.provider || offer.source_id,
      channel_type: isOfficial ? 'official' : 'aggregator',
      input_price_per_m: offer.input_per_mtok ?? null,
      output_price_per_m: offer.output_per_mtok ?? null,
      cached_input_price_per_m: offer.cache_read_per_mtok ?? null,
      currency: 'USD',
      cn_accessible: CN_DIRECT_VENDORS.has(model.vendor) ? 'direct' : 'proxy_needed',
      zdr_supported: null,
      quantization: null,
      ttft_ms: speed?.ttft_ms ?? null,
      tps: speed?.tps ?? null,
      is_affiliate: false,
      go_slug: null,
      official_url: offer.source_url || sourceUrlFor(offer.source_id, sources),
      promo_note: null,
    };
  });
}

function buildCard({ model, normalized, pricing, radarWeights, sources, checkedAt, measurementIndex }) {
  const slug = slugify(model.canonical_model_id);
  const licenseType = model.open_weights === true ? 'open_weights' : 'proprietary';
  const modalities = model.modalities || {
    input: ['text'],
    output: ['text'],
    is_text_only: true,
  };
  const dimensions = Object.fromEntries(
    NORMALIZATION_DIMENSIONS.map((dimension) => [dimension, dimensionCard(normalized, dimension)]),
  );
  const balanced = radarWeights.presets.find((preset) => preset.id === 'balanced')?.weights || {};
  const composite = presetScore(normalized.dimensions, balanced);
  const speed = normalized.source_metrics.speed;
  const aiarb = measurementIndex.get(`${model.canonical_model_id}@${model.primary_reasoning_tier}`)?.get('aiarb_total');
  const contextText = model.context_window ? `${Math.round(model.context_window / 1000)}K` : '未公开';
  const oneLiner = `${model.vendor} ${model.display_name}：${model.primary_reasoning_tier} 档，${contextText} 上下文。`.slice(0, 80);
  const sourceEntries = (model.sources || []).map((sourceId) => {
    const source = sources.get(sourceId);
    return {
      source_id: sourceId,
      source_url: sourceUrlFor(sourceId, sources) || '',
      snapshot_date: checkedAt,
      license: source?.license || 'unknown',
    };
  });
  const card = {
    is_fixture_example: false,
    canonical_model_id: model.canonical_model_id,
    slug,
    display_name: model.display_name,
    provider: model.vendor,
    license_type: licenseType,
    release_date: model.release_date || null,
    modalities: {
      input: modalities.input,
      output: modalities.output,
      is_text_only: modalities.is_text_only,
    },
    capabilities: model.capabilities || {},
    avatar: {
      image_url: null,
      placeholder_code: initials(model.vendor),
      placeholder_palette: paletteFor(model.vendor),
      creator_credit: null,
      license_note: null,
    },
    positioning: {
      summary_one_liner: oneLiner,
      tags: [
        model.vendor,
        `${model.primary_reasoning_tier} reasoning`,
        licenseType === 'open_weights' ? 'open weights' : 'proprietary',
        modalities.is_text_only ? 'text' : 'multimodal',
      ],
      best_tier: model.primary_reasoning_tier,
    },
    variants: [{
      variant_id: `${slug}:${model.primary_reasoning_tier}`,
      thinking_tier: model.primary_reasoning_tier,
      snapshot_date: checkedAt,
      context_window: model.context_window ?? null,
      max_output_tokens: model.max_output_tokens ?? null,
      composite_score: composite,
      value_score: normalized.dimensions.value,
      est_cost_per_task_usd: pricing?.cost_per_task_usd ?? null,
      ttft_ms: speed?.ttft_ms ?? null,
      tps: speed?.tps ?? null,
    }],
    dimensions,
    verdict: {
      replacement_for: '—',
      avoid_when: [],
      routing_combo: `默认使用 ${model.primary_reasoning_tier} 档；按任务再切换至更低或更高思考档。`,
    },
    channels: buildChannels({ model, pricing, normalized, sources }),
    external_notes: {
      ai_decathlon_score: aiarb?.value ?? null,
      ai_decathlon_caveat: sources.get('ai_decathlon')?.caveat || null,
      swebench_verified_historical: null,
    },
    relations: {
      alternatives: [],
      recommended_tools: [],
      changelog_ids: [],
    },
    last_verified_at: checkedAt,
    sources: sourceEntries,
  };
  return card;
}

export async function buildModelCards() {
  const [catalogDoc, normalizedDoc, pricingDoc, measurementDoc, radarWeights, sourcesDoc] = await Promise.all([
    readJson(path.join(DATA_DIR, 'catalog.json')),
    readJson(path.join(DATA_DIR, 'normalized.json')),
    readJson(path.join(DATA_DIR, 'pricing.json')),
    readJson(path.join(DATA_DIR, 'measurements.json')),
    readJson(path.join(DATA_DIR, 'radar-weights.json')),
    loadSources(),
  ]);
  const sources = sourceMap(sourcesDoc);
  const normalizedIndex = new Map(normalizedDoc.rows.map((row) => [row.canonical_model_id, row]));
  const pricingIndex = new Map(pricingDoc.rows.map((row) => [row.canonical_model_id, row]));
  const measurementIndex = new Map();
  for (const row of measurementDoc.rows) {
    if (!measurementIndex.has(row.model_key)) measurementIndex.set(row.model_key, new Map());
    const metrics = measurementIndex.get(row.model_key);
    if (!metrics.has(row.metric) || metrics.get(row.metric).value === null) metrics.set(row.metric, row);
  }
  const checkedAt = catalogDoc.checked_at || '2026-12-29';

  await fs.rm(CARDS_DIR, { recursive: true, force: true });
  await fs.mkdir(CARDS_DIR, { recursive: true });
  const cards = [];
  for (const model of catalogDoc.models) {
    const normalized = normalizedIndex.get(model.canonical_model_id);
    const pricing = pricingIndex.get(model.canonical_model_id);
    if (!normalized) throw new Error(`missing normalized row for ${model.canonical_model_id}`);
    const card = buildCard({ model, normalized, pricing, radarWeights, sources, checkedAt, measurementIndex });
    const file = path.join(CARDS_DIR, `${card.slug}.json`);
    await writeJson(file, card);
    cards.push(card);
  }
  console.info(`data:cards OK cards=${cards.length} presets=${PRESET_IDS.length} dims=${NORMALIZATION_DIMENSIONS.length}`);
  return cards;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await buildModelCards();
}
