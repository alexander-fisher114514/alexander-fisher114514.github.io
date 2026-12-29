/**
 * #246 Template C — LLM API pricing master table + provider detail fixtures.
 *
 * 页面为版式占位数据（尚未逐条绑定已核验的厂商报价），保持 noindex：
 * - `isSkeletonPreview: true` on every page (rendered noindex, nofollow)
 * - every numeric row carries `source_url` + `checked_at` provenance
 * - 8 of 9 providers are stamped fresh; Cohere is a deliberate stale sample
 *   (> 30 days) that must render the stale-review pill.
 * 真实价格通过 `seo-data-adapter.ts` 在核验后绑定。
 */
import {
  FRESHNESS_WINDOW_DAYS,
  type DataProvenance,
  type HiddenCostFields,
  type MonthlyCostExample,
  type PricingTablePageViewModel,
  type PricingTableRow,
  type ProviderModelRow,
  type ProviderPricingPageViewModel,
} from './contracts';
import { assertCleanRecord } from './content-guard';
import { isoDateDaysAgo } from './freshness';
import { assertCleanPageCollection, assertPageContract } from './page-contract';
import { DEFAULT_AUTHOR, SITE_AI_DISCLOSURE } from './site-meta';

const NOW = new Date();
/** Fresh sample stamp: 1 day old at build time (well inside the 30-day window). */
export const FRESH_CHECKED_AT = isoDateDaysAgo(1, NOW);
/** Deliberate stale sample stamp: 45 days old (> 30-day window). */
export const STALE_CHECKED_AT = isoDateDaysAgo(FRESHNESS_WINDOW_DAYS + 15, NOW);
export const SAMPLE_UPDATED_AT = isoDateDaysAgo(1, NOW);

/**
 * v2: cost details the vendor pricing page usually omits. None of them are
 * bound for the skeleton preview, so every field states what is missing.
 */
export const PENDING_HIDDEN_COSTS: HiddenCostFields = {
  cacheBilling: '待核验：定价页未写明缓存命中的输入 token 是否按更低费率计费，需用实测账号账单确认。',
  batchDiscount: '待核验：定价页未列出批处理（异步批量）折扣，需用实测账号确认。',
  minimumSpend: '待核验：定价页未写明最低月消费或预充值门槛，需用实测账号确认。',
  fxTaxNote: '待核验：页面报价为税前美元价，人民币结算汇率、税费与开票方式尚未核实。',
  rpmTpmLimits: '待核验：定价页未列出每个密钥的每分钟请求数（RPM）与每分钟 token 数（TPM）上限。',
};

export const PENDING_MONTHLY_COST_EXAMPLE: MonthlyCostExample = {
  workload: '尚未绑定：真实月度账单示例需要用一个实测账号完整跑满一个月后再公开。',
  monthlyUsd: null,
  billScreenshotSlot: 'bill-screenshot-pending',
  billScreenshotStatus: 'pending',
  note: '在拿到可公开的脱敏账单截图之前，不展示任何发票金额或账单截图。',
};

interface ProviderModelSeed {
  modelSlot: string;
  input: number;
  output: number;
  contextSlot: string;
  noteSlot: string;
}

interface ProviderSeed {
  slug: string;
  name: string;
  categorySlot: string;
  sourceUrl: string;
  models: ProviderModelSeed[];
  needsReviewExample?: boolean;
}

const PROVIDER_SEEDS: ProviderSeed[] = [
  {
    slug: 'openai',
    name: 'OpenAI',
    categorySlot: '通用文本与推理 API',
    sourceUrl: 'https://openai.com/api/pricing/',
    models: [
      {
        modelSlot: '模型位 A（文本）',
        input: 1.0,
        output: 2.0,
        contextSlot: '128K 上下文',
        noteSlot: '占位费率，待对照官方页核验',
      },
      {
        modelSlot: '模型位 B（推理）',
        input: 2.5,
        output: 8.0,
        contextSlot: '200K 上下文',
        noteSlot: '占位费率，待对照官方页核验',
      },
    ],
  },
  {
    slug: 'anthropic',
    name: 'Anthropic',
    categorySlot: '长上下文助手 API',
    sourceUrl: 'https://www.anthropic.com/pricing',
    models: [
      {
        modelSlot: '模型位 A（文本）',
        input: 1.5,
        output: 5.0,
        contextSlot: '200K 上下文',
        noteSlot: '占位费率，待对照官方页核验',
      },
      {
        modelSlot: '模型位 B（深度思考）',
        input: 3.0,
        output: 12.0,
        contextSlot: '200K 上下文',
        noteSlot: '占位费率，待对照官方页核验',
      },
    ],
  },
  {
    slug: 'google-gemini',
    name: 'Google Gemini',
    categorySlot: '多模态模型 API',
    sourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    models: [
      {
        modelSlot: '模型位 A（轻量档）',
        input: 0.5,
        output: 1.5,
        contextSlot: '1M 上下文',
        noteSlot: '占位费率，待对照官方页核验',
      },
      {
        modelSlot: '模型位 B（专业档）',
        input: 1.25,
        output: 4.0,
        contextSlot: '1M 上下文',
        noteSlot: '占位费率，待对照官方页核验',
      },
    ],
  },
  {
    slug: 'deepseek',
    name: 'DeepSeek',
    categorySlot: '开源权重推理 API',
    sourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
    models: [
      {
        modelSlot: '模型位 A（对话）',
        input: 0.2,
        output: 0.6,
        contextSlot: '64K 上下文',
        noteSlot: '占位费率，待对照官方页核验',
      },
      {
        modelSlot: '模型位 B（推理）',
        input: 0.4,
        output: 1.2,
        contextSlot: '64K 上下文',
        noteSlot: '占位费率，待对照官方页核验',
      },
    ],
  },
  {
    slug: 'mistral',
    name: 'Mistral AI',
    categorySlot: '欧洲开源权重模型 API',
    sourceUrl: 'https://mistral.ai/pricing',
    models: [
      {
        modelSlot: '模型位 A（小杯）',
        input: 0.3,
        output: 0.9,
        contextSlot: '128K 上下文',
        noteSlot: '占位费率，待对照官方页核验',
      },
      {
        modelSlot: '模型位 B（大杯）',
        input: 0.8,
        output: 2.4,
        contextSlot: '128K 上下文',
        noteSlot: '占位费率，待对照官方页核验',
      },
    ],
  },
  {
    slug: 'xai',
    name: 'xAI',
    categorySlot: '实时与推理 API',
    sourceUrl: 'https://docs.x.ai/docs/models',
    models: [
      {
        modelSlot: '模型位 A（标准）',
        input: 1.0,
        output: 3.0,
        contextSlot: '128K 上下文',
        noteSlot: '占位费率，待对照官方页核验',
      },
      {
        modelSlot: '模型位 B（旗舰）',
        input: 2.0,
        output: 6.0,
        contextSlot: '128K 上下文',
        noteSlot: '占位费率，待对照官方页核验',
      },
    ],
  },
  {
    slug: 'groq',
    name: 'Groq',
    categorySlot: '低延迟推理 API',
    sourceUrl: 'https://groq.com/pricing',
    models: [
      {
        modelSlot: '模型位 A（高速档）',
        input: 0.15,
        output: 0.45,
        contextSlot: '32K 上下文',
        noteSlot: '占位费率，待对照官方页核验',
      },
      {
        modelSlot: '模型位 B（宽档）',
        input: 0.35,
        output: 0.9,
        contextSlot: '128K 上下文',
        noteSlot: '占位费率，待对照官方页核验',
      },
    ],
  },
  {
    slug: 'cohere',
    name: 'Cohere',
    categorySlot: '企业搜索与生成 API',
    sourceUrl: 'https://cohere.com/pricing',
    needsReviewExample: true,
    models: [
      {
        modelSlot: '模型位 A（对话）',
        input: 0.6,
        output: 1.8,
        contextSlot: '128K 上下文',
        noteSlot: '核验日期已超 30 天，待复核',
      },
      {
        modelSlot: '模型位 B（重排）',
        input: 1.2,
        output: 3.6,
        contextSlot: '128K 上下文',
        noteSlot: '核验日期已超 30 天，待复核',
      },
    ],
  },
  {
    slug: 'together-ai',
    name: 'Together AI',
    categorySlot: '开源权重模型托管 API',
    sourceUrl: 'https://www.together.ai/pricing',
    models: [
      {
        modelSlot: '模型位 A（托管）',
        input: 0.25,
        output: 0.75,
        contextSlot: '64K 上下文',
        noteSlot: '占位费率，待对照官方页核验',
      },
      {
        modelSlot: '模型位 B（无服务器）',
        input: 0.7,
        output: 2.1,
        contextSlot: '128K 上下文',
        noteSlot: '占位费率，待对照官方页核验',
      },
    ],
  },
];

function providerProvenance(seed: ProviderSeed): DataProvenance {
  return {
    source_url: seed.sourceUrl,
    checked_at: seed.needsReviewExample ? STALE_CHECKED_AT : FRESH_CHECKED_AT,
  };
}

function providerSummary(name: string): string {
  return `${name} API 定价结构页：整理每百万 token 的输入与输出费率位、模型参数行、官方来源链接与核验日期，并列出隐藏成本项、月度账单示例与常见问题。当前页面尚未逐条绑定已核验的官方报价，数字仅供版式参考，请以官方定价页为准；核验日期超过 30 天的行会自动标为“待复核（超 30 天）”。`;
}

function providerFaq(name: string) {
  return [
    {
      question: `这页的 ${name} 价格是已经核验的实时报价吗？`,
      answer:
        '不是。当前页面仍是版式占位数据，数字为示意值；页面保持不收录状态，直到每条费率都对照官方定价页完成核验。',
    },
    {
      question: `这些 ${name} 数字从哪里来？`,
      answer: `每个数字行都附带来源链接与核验日期。来源链接指向 ${name} 官方定价页，核验日期记录最近一次对照官方页面的日期。`,
    },
    {
      question: '核验日期超过 30 天会怎样？',
      answer:
        '该行会被自动标记为“待复核（超 30 天）”，合规检查也会给出警告；没有这个可见标记的陈旧数据不允许发布。',
    },
    {
      question: '这页的推广链接怎么处理？',
      answer:
        '每页推广按钮不超过三个，所有推广链接都设置为 sponsored、nofollow、noopener、noreferrer，并在页首给出推广披露；没有绑定合作链接的条目保持中性展示。',
    },
  ];
}

function nextProvider(index: number): ProviderSeed {
  return PROVIDER_SEEDS[(index + 1) % PROVIDER_SEEDS.length];
}

function buildProviderPage(seed: ProviderSeed, index: number): ProviderPricingPageViewModel {
  const provenance = providerProvenance(seed);
  const next = nextProvider(index);
  const compareHref =
    index % 2 === 0 ? '/compare/chatgpt-vs-claude/' : '/compare/claude-vs-gemini/';
  const compareLabel =
    index % 2 === 0 ? 'ChatGPT 与 Claude 对比' : 'Claude 与 Gemini 对比';
  const alternativesHref = index % 2 === 0 ? '/alternatives/openai/' : '/alternatives/jasper/';
  const alternativesLabel =
    index % 2 === 0 ? 'OpenAI 平替指南' : 'Jasper 平替指南';

  const models: ProviderModelRow[] = seed.models.map((model) => ({
    modelSlot: model.modelSlot,
    inputPerMillion: model.input,
    outputPerMillion: model.output,
    contextSlot: model.contextSlot,
    noteSlot: model.noteSlot,
    provenance: { ...provenance },
    verifiedOn: provenance.checked_at,
  }));

  return {
    archetype: 'provider-pricing',
    slug: seed.slug,
    providerSlug: seed.slug,
    providerName: seed.name,
    providerCategorySlot: seed.categorySlot,
    isSkeletonPreview: true,
    isNeedsReviewExample: seed.needsReviewExample === true,
    kickerSlot: '厂商定价 · 价格页',
    titleSlot: `${seed.name} API 价格页：输入输出费率与核验日期`,
    summarySlot: providerSummary(seed.name),
    metaDescriptionSlot: `${seed.name} API 定价页：每百万 token 输入输出费率、官方来源与核验日期、常见问题，以及每页最多三个的推广位说明。`,
    updatedAt: SAMPLE_UPDATED_AT,
    author: DEFAULT_AUTHOR,
    lastVerifiedAt: SAMPLE_UPDATED_AT,
    indexable: false,
    aiDisclosure: SITE_AI_DISCLOSURE,
    currencyNoteSlot: '单位：美元 / 百万 token · 当前为版式占位数据，待核验',
    breadcrumbs: [
      { label: '首页', href: '/' },
      { label: '定价目录', href: '/pricing/' },
      { label: 'LLM API 价格总表', href: '/pricing/llm-api/' },
      { label: seed.name, href: `/pricing/${seed.slug}/` },
    ],
    provenance,
    faqSlot: providerFaq(seed.name),
    relatedLinks: [
      {
        label: 'LLM API 价格总表',
        href: '/pricing/llm-api/',
        kicker: '价格总表',
        archetype: 'pricing-table',
      },
      { label: '全部定价目录', href: '/pricing/', kicker: '定价目录', archetype: 'hub' },
      {
        label: `${next.name} API 价格页`,
        href: `/pricing/${next.slug}/`,
        kicker: '下一个厂商',
        archetype: 'provider-pricing',
      },
      { label: compareLabel, href: compareHref, kicker: '横向对比', archetype: 'compare' },
      {
        label: alternativesLabel,
        href: alternativesHref,
        kicker: '平替指南',
        archetype: 'alternatives',
      },
    ],
    models,
    highlightsSlot: [
      '按每百万 token 列出输入与输出费率（当前为版式占位数值，待核验）',
      '模型参数行覆盖上下文窗口、档位说明与计费节奏',
      '每行附带官方来源链接与核验日期，超过 30 天自动标记为待复核',
    ],
    cautionSlot:
      '当前页面为版式占位数据，表内数字为示意值，尚未逐条对照官方定价页核验，请以厂商官方页面为准；完成核验前页面保持不收录状态。',
    heroAffiliateRef: 'slot_primary_partner',
    secondaryAffiliateRef: 'slot_secondary_partner',
    priceChangeLog: [],
    priceChangeLogStatus: 'pending',
    hiddenCosts: PENDING_HIDDEN_COSTS,
    monthlyCostExample: PENDING_MONTHLY_COST_EXAMPLE,
  };
}

export const SKELETON_PROVIDER_PAGES: ProviderPricingPageViewModel[] = PROVIDER_SEEDS.map(
  (seed, index) => buildProviderPage(seed, index)
);

function buildPricingTableRows(): PricingTableRow[] {
  const rows: PricingTableRow[] = [];
  for (const seed of PROVIDER_SEEDS) {
    const provenance = providerProvenance(seed);
    for (const model of seed.models) {
      rows.push({
        providerSlug: seed.slug,
        providerName: seed.name,
        modelSlot: model.modelSlot,
        inputPerMillion: model.input,
        outputPerMillion: model.output,
        contextSlot: model.contextSlot,
        noteSlot: model.noteSlot,
        provenance: { ...provenance },
        isNeedsReviewExample: seed.needsReviewExample === true,
      });
    }
  }
  return rows;
}

export const SKELETON_PRICING_TABLE_PAGE: PricingTablePageViewModel = {
  archetype: 'pricing-table',
  slug: 'llm-api',
  isSkeletonPreview: true,
  kickerSlot: '价格总表 · 大模型 API',
  titleSlot: 'LLM API 价格总表：九家厂商费率与费用计算器',
  summarySlot:
    'LLM API 价格总表：汇总九家厂商每百万 token 的输入与输出费率，支持按列排序、内置费用计算器，每行标注官方来源链接与核验日期，并说明隐藏成本项与每页最多三个推广位的规则；当前数字为待核验的样例数据，待逐条对照官方定价页核实后更新。',
  metaDescriptionSlot:
    '可排序的 LLM API 价格总表，内置费用计算器，每行附带官方来源链接与核验日期，并附常见问题说明。',
  updatedAt: SAMPLE_UPDATED_AT,
  author: DEFAULT_AUTHOR,
  lastVerifiedAt: SAMPLE_UPDATED_AT,
  indexable: false,
  aiDisclosure: SITE_AI_DISCLOSURE,
  currencyNoteSlot: '单位：美元 / 百万 token · 当前为版式占位数据，待核验',
  calculatorNoteSlot:
    '计算器使用与上表相同的费率行（当前为占位数值）。月费用估算 = 每月调用次数 ×（输入 token 数 ÷ 100 万 × 输入单价 + 输出 token 数 ÷ 100 万 × 输出单价）。',
  calculatorDefaults: {
    inputTokens: 1200,
    outputTokens: 400,
    callsPerMonth: 10000,
  },
  breadcrumbs: [
    { label: '首页', href: '/' },
    { label: '定价目录', href: '/pricing/' },
    { label: 'LLM API 价格总表', href: '/pricing/llm-api/' },
  ],
  provenance: {
    source_url: 'https://openai.com/api/pricing/',
    checked_at: FRESH_CHECKED_AT,
  },
  faqSlot: [
    {
      question: '如何对 LLM API 价格表排序？',
      answer:
        '点击任意列标题按钮即可升序或降序排序。排序由页面内置脚本完成，不依赖外部库，不发起网络请求，也不弹窗。',
    },
    {
      question: '费用计算器怎么估算月支出？',
      answer:
        '选择一家厂商的费率行，填入输入 token 数、输出 token 数与每月调用次数，计算器会按每百万 token 单价算出单次费用，再乘以月调用量。',
    },
    {
      question: '表里的 LLM API 价格已经核验了吗？',
      answer:
        '还没有。当前为版式占位数据，数字仅作示意。每行都附带来源链接与核验日期，超过 30 天会标记为待复核，页面保持不收录状态。',
    },
    {
      question: '推广位会改变表格排序吗？',
      answer:
        '不会。各行保持编辑排序；每页推广按钮不超过三个，所有推广链接都设置为 sponsored、nofollow、noopener、noreferrer，未绑定合作链接的条目保持中性展示。',
    },
  ],
  relatedLinks: [
    { label: '全部定价目录', href: '/pricing/', kicker: '定价目录', archetype: 'hub' },
    {
      label: 'OpenAI API 价格页',
      href: '/pricing/openai/',
      kicker: 'Provider Detail',
      archetype: 'provider-pricing',
    },
    {
      label: 'Anthropic API 价格页',
      href: '/pricing/anthropic/',
      kicker: 'Provider Detail',
      archetype: 'provider-pricing',
    },
    {
      label: 'OpenAI Alternatives',
      href: '/alternatives/openai/',
      kicker: 'Alternatives',
      archetype: 'alternatives',
    },
    {
      label: 'ChatGPT vs Claude Comparison',
      href: '/compare/chatgpt-vs-claude/',
      kicker: 'Head-to-Head',
      archetype: 'compare',
    },
  ],
  heroAffiliateRef: 'slot_primary_partner',
  rows: buildPricingTableRows(),
};

// Build-time double insurance: contract + forbidden copy guard.
assertCleanRecord(SKELETON_PRICING_TABLE_PAGE, 'pricing-table:llm-api');
assertPageContract(SKELETON_PRICING_TABLE_PAGE, 'pricing-table:llm-api');
assertCleanPageCollection(SKELETON_PROVIDER_PAGES, 'provider-pricing');
