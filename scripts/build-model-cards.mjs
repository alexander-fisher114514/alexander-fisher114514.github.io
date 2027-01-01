import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CARDS_DIR,
  DATA_DIR,
  NORMALIZATION_DIMENSIONS,
  PRESET_IDS,
  ROOT,
  loadSources,
  readJson,
  round,
  sourceEndpoint,
  sourceMap,
  writeJson,
} from './data-foundation-lib.mjs';
import { buildRankings } from './ranking-lib.mjs';

const DIMENSION_COPY = {
  reasoning: '复杂推理、数学推导与多步任务拆解',
  coding_tools: '工程代码编写、修 Bug 与多步工具调用 Agent',
  language_instruction: '中文表达质感、长文结构约束与复杂指令遵循',
  multimodal: '图表识读、界面截图分析与跨模态问答',
  effective_context: '长文档跨章节检索、历史会话保持与防遗忘',
  reliability: '服务在线率（OpenRouter 近 1 天 uptime），归入「规格与成本」，不计入能力分',
  speed: '交互式首字响应与流式高吞吐生成',
  value: '同等任务完成质量下的单次真实调用账单',
};

const DIMENSION_PITFALLS = {
  reasoning: '高思考档位会生成额外思维链 Token，简单分类任务直接启用会推高耗时与账单。',
  coding_tools: '长链路超过 15 轮自动改文件时上下文易膨胀，建议按子模块拆分任务并配合单元测试。',
  language_instruction: '严格字数或 JSON Schema 约束场景建议同时开启结构化输出参数，避免散文式冗余。',
  multimodal: '当前商用公开多模态统一基准尚未纳入自动镜像，图文任务上线前建议用自有样本盲测。',
  effective_context: '标称窗口上限不等于满载不掉点，超过 60% 窗口容量时建议将关键指令置于首尾两端。',
  reliability: '在线率只反映服务可用性，不等于事实准确性；专业法规、财报数字与医疗结论仍需挂载原文 RAG 溯源。',
  speed: '高峰时段聚合节点与官方直连的首字延迟存在波动，实时语音或补全场景需配置超时降级。',
  value: '长输入未命中前缀缓存（Prompt Caching）时实际账单可能翻倍，务必固定系统提示词前缀。',
};

const VENDOR_OFFICIAL_WEB = {
  OpenAI: 'https://platform.openai.com/docs/models',
  Anthropic: 'https://docs.anthropic.com/en/docs/about-claude/models',
  Google: 'https://ai.google.dev/gemini-api/docs/models',
  DeepSeek: 'https://platform.deepseek.com/',
  Alibaba: 'https://bailian.console.aliyun.com/',
  'Moonshot AI': 'https://platform.moonshot.cn/',
  'Z.ai': 'https://open.bigmodel.cn/',
  MiniMax: 'https://platform.minimaxi.com/',
  Tencent: 'https://cloud.tencent.com/product/hunyuan',
  Baidu: 'https://cloud.baidu.com/product/wenxinworkshop',
  Xiaomi: 'https://open.xiaoai.mi.com/',
  Mistral: 'https://docs.mistral.ai/',
  Meta: 'https://www.llama.com/',
  StepFun: 'https://platform.stepfun.com/',
  xAI: 'https://docs.x.ai/',
};

const CHANNEL_LABELS = {
  openai: 'OpenAI 官方 API',
  anthropic: 'Anthropic 官方 API',
  google: 'Google AI / Vertex 官方',
  deepseek: 'DeepSeek 开放平台',
  openrouter: 'OpenRouter 统一网关',
  alibaba: '阿里云百炼',
  'alibaba-cn': '阿里云百炼（国内站）',
  qwen: '通义百炼官方',
  huawei_maas: '华为云 MaaS',
  github_copilot: 'GitHub Models / Copilot',
  moonshotai: 'Kimi 开放平台',
  'moonshotai-cn': 'Kimi 开放平台（国内）',
  minimax: 'MiniMax 开放平台',
  'minimax-cn': 'MiniMax 国内开放平台',
  tencent: '腾讯云混元 API',
  baidu: '百度智能云千帆',
  mistral: 'Mistral La Plateforme',
  'x-ai': 'xAI 官方 API',
  zhipuai: '智谱 BigModel 开放平台',
  'z-ai': 'Z.ai / 智谱开放平台',
  stepfun: '阶跃星辰开放平台',
  xiaomi: '小米 MiMo 开放平台',
  togetherai: 'Together AI 托管',
  fireworks_ai: 'Fireworks AI 托管',
};

const PALETTES = [
  ['#2563EB', '#DBEAFE'],
  ['#0891B2', '#CFFAFE'],
  ['#059669', '#D1FAE5'],
  ['#DC2626', '#FEE2E2'],
  ['#D97706', '#FEF3C7'],
  ['#4F46E5', '#E0E7FF'],
  ['#DB2777', '#FCE7F3'],
  ['#0D9488', '#CCFBF1'],
];

const CN_DIRECT_VENDORS = new Set([
  'Alibaba',
  'DeepSeek',
  'Moonshot AI',
  'Z.ai',
  'MiniMax',
  'Tencent',
  'Baidu',
  'Xiaomi',
  'StepFun',
]);

function slugify(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function paletteFor(vendor) {
  const code = [...String(vendor)].reduce((sum, char) => sum + char.codePointAt(0), 0);
  return PALETTES[code % PALETTES.length];
}

function initials(vendor, displayName) {
  const vendorMap = {
    OpenAI: 'OA',
    Anthropic: 'CL',
    Google: 'GM',
    DeepSeek: 'DS',
    Alibaba: 'QW',
    'Moonshot AI': 'KM',
    'Z.ai': 'GL',
    MiniMax: 'MM',
    Tencent: 'HY',
    Baidu: 'ER',
    Xiaomi: 'MI',
    Mistral: 'MS',
    Meta: 'MT',
    StepFun: 'ST',
    xAI: 'GK',
  };
  if (vendorMap[vendor]) return vendorMap[vendor];
  const cleaned = String(displayName || vendor || 'AI').replace(/[^A-Za-z0-9]/g, '');
  return (cleaned.slice(0, 2) || 'AI').toUpperCase();
}

function sourceDisplayName(id) {
  const map = {
    models_dev: 'models.dev',
    openrouter: 'OpenRouter API',
    litellm_prices: 'LiteLLM 定价库',
    livebench: 'LiveBench 2026-12',
    arena_ai: 'Arena.ai 同日榜单',
    ai_decathlon: 'AI 十项全能',
    modeldial_radar: 'ModelDial 公开快照',
    epoch_ai: 'Epoch AI',
  };
  return map[id] || id;
}

function dimensionCard(row, dimension, checkedAt) {
  const score = row.dimensions[dimension];
  const meta = row.source_metrics[dimension];
  const refs = [];
  if (meta?.source) refs.push(meta.source);
  if (meta?.ttft_source) refs.push(meta.ttft_source);
  if (meta?.tps_source) refs.push(meta.tps_source);
  if (dimension === 'effective_context') refs.push('models_dev');
  const uniqueRefs = [...new Set(refs)];
  if (score === null) {
    return {
      score: null,
      highlights: [],
      pitfalls: [
        dimension === 'multimodal'
          ? '暂无公开商用多模态统一实测，按规范固定置 null（绝不补 0 拉歪雷达图）。'
          : '当前快照周期内暂无符合商用许可的公开实测数据，保持 null（不补 0）。',
      ],
      best_for: DIMENSION_COPY[dimension],
      source_refs: uniqueRefs,
    };
  }
  const srcLabel = uniqueRefs.map(sourceDisplayName).join(' / ') || '公开快照';
  const tierHint = score >= 85 ? '处于同批领先梯队' : score >= 60 ? '处于主流稳健区间' : '属于基础够用或偏科区间';
  const provenance = meta?.alternate_source
    ? `信源：OpenRouter 快照镜像 · alternate_source · ${meta.measured_at}`
    : `信源：${srcLabel} · ${checkedAt}`;
  if (dimension === 'effective_context') {
    const tokens = meta?.context_window;
    const tokenText = tokens >= 1000000 ? `${round(tokens / 1000000, 2)}M` : `${Math.round(tokens / 1000)}K`;
    return {
      score,
      highlights: [
        `上下文窗口 ${tokenText}，按 log10 绝对标度（32K→10 分，2M→99 分）计 ${score} 分；${provenance}。`,
      ],
      pitfalls: [DIMENSION_PITFALLS[dimension]],
      best_for: DIMENSION_COPY[dimension],
      source_refs: uniqueRefs,
    };
  }
  return {
    score,
    highlights: [
      `P5–P95 分位归一化得分 ${score}，${tierHint}（${provenance}）。`,
    ],
    pitfalls: [DIMENSION_PITFALLS[dimension]],
    best_for: DIMENSION_COPY[dimension],
    source_refs: uniqueRefs,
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
    arena_ai: 'web',
    livebench: 'site',
    epoch_ai: 'download_page',
    ai_decathlon: 'leaderboard',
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

function channelWebUrl(providerKey, model) {
  const raw = String(providerKey || '').toLowerCase();
  if (raw.includes('openrouter')) {
    return `https://openrouter.ai/${model.canonical_model_id}`;
  }
  if (raw.includes('alibaba') || raw.includes('qwen') || raw.includes('bailian')) {
    return 'https://bailian.console.aliyun.com/';
  }
  if (raw.includes('tencent') || raw.includes('hunyuan')) {
    return 'https://cloud.tencent.com/product/hunyuan';
  }
  if (raw.includes('github')) {
    return 'https://github.com/marketplace/models';
  }
  if (raw.includes('huawei')) {
    return 'https://www.huaweicloud.com/product/modelarts.html';
  }
  return VENDOR_OFFICIAL_WEB[model.vendor] || 'https://models.dev/';
}

function affiliateSlugForChannel(providerKey) {
  const raw = String(providerKey || '').toLowerCase();
  if (raw.includes('openrouter')) return 'openrouter';
  if (raw.includes('alibaba') || raw.includes('bailian')) return 'aliyun';
  if (raw.includes('tencent')) return 'tencent-cloud';
  return null;
}

function buildChannels({ model, pricing, normalized }) {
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
    }];

  const seen = new Set();
  const list = [];

  for (const offer of offers) {
    const rawKey = String(offer.provider || offer.source_id || model.vendor);
    const dedupeKey = `${rawKey}:${offer.input_per_mtok}:${offer.output_per_mtok}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const canonicalProvider = model.canonical_model_id.split('/')[0];
    const isOfficial = offer.source_id === 'models_dev' && rawKey === canonicalProvider;
    const goSlug = !isOfficial ? affiliateSlugForChannel(rawKey) : null;
    const cnDirect =
      CN_DIRECT_VENDORS.has(model.vendor) ||
      /alibaba|huawei|tencent|baidu|xiaomi|moonshot|minimax|zhipu/i.test(rawKey);

    list.push({
      channel_name: CHANNEL_LABELS[rawKey] || `${rawKey} 接口`,
      channel_type: isOfficial ? 'official' : 'aggregator',
      input_price_per_m: offer.input_per_mtok ?? null,
      output_price_per_m: offer.output_per_mtok ?? null,
      cached_input_price_per_m: offer.cache_read_per_mtok ?? null,
      currency: 'USD',
      cn_accessible: cnDirect ? 'direct' : 'proxy_needed',
      zdr_supported: /openrouter/i.test(rawKey) ? true : null,
      quantization: model.open_weights ? 'FP16 / FP8' : null,
      ttft_ms: speed?.ttft_ms ?? null,
      tps: speed?.tps ?? null,
      is_affiliate: Boolean(goSlug),
      go_slug: goSlug,
      official_url: channelWebUrl(rawKey, model),
      promo_note: offer.cache_read_per_mtok
        ? `前缀缓存命中输入仅 $${offer.cache_read_per_mtok}/M`
        : isOfficial
          ? '厂商官方直连计费基准'
          : '支持统一兼容协议与多节点路由',
    });
  }

  if (model.open_weights) {
    list.push({
      channel_name: '本地 / 云 GPU 自托管 (vLLM · Ollama)',
      channel_type: 'local_selfhost',
      input_price_per_m: null,
      output_price_per_m: null,
      cached_input_price_per_m: null,
      currency: 'USD',
      cn_accessible: 'direct',
      zdr_supported: true,
      quantization: 'BF16 / FP8 / AWQ',
      ttft_ms: null,
      tps: null,
      is_affiliate: true,
      go_slug: 'runpod',
      official_url: 'https://github.com/vllm-project/vllm',
      promo_note: '开放权重可私有部署，成本取决于 GPU 时长与并发利用率',
    });
  }

  return list;
}

function buildOneLiner(model, normalized, contextText) {
  const d = normalized.dimensions;
  const openTag = model.open_weights ? '开放权重' : `${model.vendor} 商用`;
  const topStrengths = [];
  if ((d.coding_tools ?? 0) >= 80) topStrengths.push('工程编码');
  if ((d.reasoning ?? 0) >= 80) topStrengths.push('深度推理');
  if ((d.language_instruction ?? 0) >= 80) topStrengths.push('复杂指令');
  if ((d.speed ?? 0) >= 80) topStrengths.push('高速响应');
  if ((d.value ?? 0) >= 80) topStrengths.push('高性价比');
  const strengthText = topStrengths.slice(0, 2).join('与') || '综合通用处理';
  return `${openTag}模型，主打${strengthText}，支持 ${contextText} 上下文（${model.primary_reasoning_tier} 档）。`.slice(0, 45);
}

function buildVerdict(model, normalized, cost) {
  const d = normalized.dimensions;
  const highValue = (d.value ?? 0) >= 75;
  const highCoding = (d.coding_tools ?? 0) >= 80 || (d.reasoning ?? 0) >= 85;
  const fast = (d.speed ?? 0) >= 75;

  const replacementFor = highValue
    ? '可作为高单价闭源模型在批量摘要、RAG 改写与常规 Agent 步骤中的降本平替。'
    : highCoding
      ? '适合替代常规中等模型攻克跨文件重构、复杂算法验证与高精度结构化指令。'
      : '适合作为同厂商生态或指定上下文规格下的标准化主力接口。';

  const avoidWhen = [];
  if (model.modalities?.is_text_only) {
    avoidWhen.push('原生纯文本架构：需要直接输入截图、扫描表或音视频的跨模态任务请改选多模态模型。');
  } else if (d.multimodal === null) {
    avoidWhen.push('缺少公开商用视觉横向分值：上线高敏识图/OCR 业务前需先用 Promptfoo 跑自有图片样本。');
  }
  if (cost !== null && cost >= 12) {
    avoidWhen.push(`单任务等效成本偏高（约 $${cost.toFixed(2)}）：切勿用于海量简单分类、无缓存长循环或行内实时补全。`);
  } else if (!fast && d.speed !== null && d.speed <= 35) {
    avoidWhen.push('生成吞吐偏慢思考取向：对首字延迟极度敏感的实时语音交互建议改用 Flash 级快档。');
  } else {
    avoidWhen.push('超长输入未做前缀缓存编排或一次性塞入未经清洗的乱序 PDF 时，准确率与性价比会同步下滑。');
  }

  const routingCombo = highValue
    ? `将其设为 LiteLLM 默认走量层处理 80% 常规请求，仅在置信度不足或重度架构重构时上送旗舰高思考模型。`
    : `仅在核心难点攻坚或终审把关时调用 ${model.display_name}（${model.primary_reasoning_tier} 档），前置清洗与摘要交由低成本快档完成。`;

  return {
    replacement_for: replacementFor,
    avoid_when: avoidWhen.slice(0, 2),
    routing_combo: routingCombo,
  };
}

export async function buildModelCards() {
  const [catalogDoc, normalizedDoc, pricingDoc, measurementDoc, sourcesDoc, subscriptionsDoc, rankingConfig] = await Promise.all([
    readJson(path.join(DATA_DIR, 'catalog.json')),
    readJson(path.join(DATA_DIR, 'normalized.json')),
    readJson(path.join(DATA_DIR, 'pricing.json')),
    readJson(path.join(DATA_DIR, 'measurements.json')),
    loadSources(),
    readJson(path.join(DATA_DIR, 'subscriptions.json')),
    readJson(path.join(DATA_DIR, 'ranking-weights.json')),
  ]);
  // New three-view rankings (LLM ability / overall / by-dimension) + dual-track value.
  // Computed before cards so composite_score / value_score on every card match the new rankings.
  const rankingsPreview = buildRankings({
    normalizedDoc,
    cards: [],
    subscriptionsDoc,
    config: rankingConfig,
    generatedAt: normalizedDoc.generated_at,
    snapshotDate: catalogDoc.checked_at || '2026-12-29',
  });
  const rankingByModel = new Map(rankingsPreview.rows.map((row) => [row.canonical_model_id, row]));

  let toolsList = [];
  let newsList = [];
  try {
    toolsList = await readJson(path.join(ROOT, 'data', 'tools', 'tools.json'));
  } catch {
    toolsList = [];
  }
  try {
    newsList = await readJson(path.join(ROOT, 'data', 'news', 'news.json'));
  } catch {
    newsList = [];
  }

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

  const draftCards = catalogDoc.models.map((model) => {
    const normalized = normalizedIndex.get(model.canonical_model_id);
    const pricing = pricingIndex.get(model.canonical_model_id);
    if (!normalized) throw new Error(`missing normalized row for ${model.canonical_model_id}`);

    const slug = slugify(model.canonical_model_id);
    const licenseType = model.open_weights === true ? 'open_weights' : 'proprietary';
    const modalities = model.modalities || {
      input: ['text'],
      output: ['text'],
      is_text_only: true,
    };
    const dimensions = Object.fromEntries(
      NORMALIZATION_DIMENSIONS.map((dimension) => [dimension, dimensionCard(normalized, dimension, checkedAt)]),
    );
    const rankingRow = rankingByModel.get(model.canonical_model_id);
    // composite_score = new 综合榜 score (null when below the ≥5/8 eligibility gate)
    // value_score    = new API + official subscription dual-track value score
    const composite = rankingRow?.overall?.score ?? null;
    const speed = normalized.source_metrics.speed;
    const aiarb = measurementIndex.get(`${model.canonical_model_id}@${model.primary_reasoning_tier}`)?.get('aiarb_total');
    const contextText = model.context_window
      ? model.context_window >= 1000000
        ? `${round(model.context_window / 1000000, 1)}M`
        : `${Math.round(model.context_window / 1000)}K`
      : '未公开';
    const cost = pricing?.cost_per_task_usd ?? null;

    const sourceEntries = (model.sources || []).map((sourceId) => {
      const source = sources.get(sourceId);
      return {
        source_id: sourceId,
        source_url: sourceUrlFor(sourceId, sources) || 'https://models.dev/',
        snapshot_date: checkedAt,
        license: source?.license || 'unknown',
      };
    });

    return {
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
        placeholder_code: initials(model.vendor, model.display_name),
        placeholder_palette: paletteFor(model.vendor),
        creator_credit: null,
        license_note: null,
      },
      positioning: {
        summary_one_liner: buildOneLiner(model, normalized, contextText),
        tags: [
          model.vendor,
          `${model.primary_reasoning_tier} 思考档`,
          licenseType === 'open_weights' ? '开放权重' : '商业闭源',
          modalities.is_text_only ? '纯文本' : '多模态输入',
          CN_DIRECT_VENDORS.has(model.vendor) ? '国内直连' : '海外接口',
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
        value_score: rankingRow?.value?.dual_score ?? null,
        est_cost_per_task_usd: cost,
        ttft_ms: speed?.ttft_ms ?? null,
        tps: speed?.tps ?? null,
      }],
      dimensions,
      verdict: buildVerdict(model, normalized, cost),
      channels: buildChannels({ model, pricing, normalized }),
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
      ranking: {
        llm_score: rankingRow?.llm?.score ?? null,
        llm_rank: rankingRow?.llm?.rank ?? null,
        llm_eligible: rankingRow?.llm?.eligible ?? false,
        overall_score: rankingRow?.overall?.score ?? null,
        overall_rank: rankingRow?.overall?.rank ?? null,
        overall_eligible: rankingRow?.overall?.eligible ?? false,
        context_score: rankingRow?.dims?.effective_context ?? null,
        dual_value_score: rankingRow?.value?.dual_score ?? null,
        api_value_score: rankingRow?.value?.api_score ?? null,
        subscription_value_score: rankingRow?.value?.subscription_score ?? null,
        subscription_status: rankingRow?.subscription?.status ?? null,
        subscription_min_monthly_usd: rankingRow?.value?.min_monthly_usd ?? null,
      },
      last_verified_at: checkedAt,
      sources: sourceEntries,
    };
  });

  // Wire cross-linked relations (2-3 alternatives, 2-4 tools, <=5 changelogs)
  for (const card of draftCards) {
    const score = card.variants[0]?.composite_score ?? 50;
    const peers = draftCards
      .filter((other) => other.slug !== card.slug)
      .sort((a, b) => {
        const da = Math.abs((a.variants[0]?.composite_score ?? 50) - score);
        const db = Math.abs((b.variants[0]?.composite_score ?? 50) - score);
        const providerBonusA = a.provider !== card.provider ? -4 : 0;
        const providerBonusB = b.provider !== card.provider ? -4 : 0;
        return da + providerBonusA - (db + providerBonusB);
      });

    const highValOpen = draftCards
      .filter((other) => other.slug !== card.slug && other.license_type === 'open_weights')
      .sort((a, b) => (b.variants[0]?.value_score ?? 0) - (a.variants[0]?.value_score ?? 0))[0];

    const altSet = new Set();
    for (const p of peers) {
      if (altSet.size >= 2) break;
      altSet.add(p.slug);
    }
    if (highValOpen && !altSet.has(highValOpen.slug)) altSet.add(highValOpen.slug);
    else if (peers[2]) altSet.add(peers[2].slug);

    const directTools = toolsList
      .filter((t) => Array.isArray(t.recommended_models) && t.recommended_models.includes(card.slug))
      .map((t) => t.slug);
    const fallbackTools = card.license_type === 'open_weights'
      ? ['ollama', 'vllm', 'cherry-studio', 'litellm']
      : (card.dimensions.coding_tools?.score ?? 0) >= 75
        ? ['cline', 'continue', 'cherry-studio', 'litellm']
        : ['cherry-studio', 'dify', 'lobechat', 'promptfoo'];
    const toolSet = [...new Set([...directTools, ...fallbackTools])]
      .filter((slug) => toolsList.length === 0 || toolsList.some((t) => t.slug === slug))
      .slice(0, 4);

    const changelogs = newsList
      .filter((n) => Array.isArray(n.related_models) && n.related_models.includes(card.slug))
      .map((n) => n.id)
      .slice(0, 5);

    card.relations = {
      alternatives: [...altSet].slice(0, 3),
      recommended_tools: toolSet,
      changelog_ids: changelogs,
    };
  }

  await fs.rm(CARDS_DIR, { recursive: true, force: true });
  await fs.mkdir(CARDS_DIR, { recursive: true });
  for (const card of draftCards) {
    await writeJson(path.join(CARDS_DIR, `${card.slug}.json`), card);
  }
  console.info(`data:cards OK cards=${draftCards.length} presets=${PRESET_IDS.length} dims=${NORMALIZATION_DIMENSIONS.length}`);
  return draftCards;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await buildModelCards();
}
