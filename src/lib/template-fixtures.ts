/**
 * #246 模板 B（平替指南）与模板 A（横向对比）样例数据，已按 v2 红队加固（2026-12-29）升级。
 *
 * 模板 B 新增：
 * - 每条更换理由都带官方来源链接
 * - 每页至少 3 个已实测候选，每个都带实测字段（当前数字为样例数据，标记为 isSample）
 * - 每个候选都带“适合什么场景”的来源说明，以及至少两个购买渠道（绝非只有推广链接）
 * - 注册与付费流程字段（是否绑卡、免费额度、国内支付、开票）与脱敏截图位
 *
 * 模板 A 新增：
 * - testedBoth 门槛：只有两侧在同一时间窗口跑过同一套题目，对比页才可能解除不收录
 * - 测试规范、每侧指标（TTFT、每秒 token、错误率、p50/p95）、任务成本与脱敏账单截图位，以及场景结论
 *   （禁止“各有千秋”式骑墙措辞）
 * - 每页正文保持互不相同，确保模板相似度检查低于 MAX_TEMPLATE_SHARED_SHINGLE_RATIO
 *
 * 所有面向读者的文案均为简体中文，数字位置在未核验时一律标注“待实测/待核验”。
 */
import {
  type AlternativeItemSlot,
  type AlternativesPageViewModel,
  type ComparePageViewModel,
  type ComparePriceRow,
  type DataProvenance,
  type FaqSlotItem,
  type InternalLinkItem,
  type PurchaseChannel,
  type ReplacementReason,
  type ScenarioVerdict,
  type SignupBillingFlow,
  type TestStatus,
} from './contracts';
import { assertCleanRecord, assertScenarioVerdict } from './content-guard';
import { canonicalCompareSlug } from './compare';
import { isoDateDaysAgo } from './freshness';
import { assertCleanPageCollection, assertPageContract } from './page-contract';
import { DEFAULT_AUTHOR, SITE_AI_DISCLOSURE } from './site-meta';

const NOW = new Date();
export const TEMPLATE_CHECKED_AT = isoDateDaysAgo(1, NOW);
export const TEMPLATE_UPDATED_AT = isoDateDaysAgo(1, NOW);

export function sortAlternativesByTestStatus(items: AlternativeItemSlot[]): AlternativeItemSlot[] {
  const rank = (status: TestStatus): number => (status === 'verified' ? 0 : 1);
  return items
    .map((item, index) => ({ item, index }))
    .sort((x, y) => {
      const diff = rank(x.item.testStatus) - rank(y.item.testStatus);
      return diff !== 0 ? diff : x.index - y.index;
    })
    .map((entry) => entry.item);
}

function provenance(sourceUrl: string): DataProvenance {
  return { source_url: sourceUrl, checked_at: TEMPLATE_CHECKED_AT };
}

function official(label: string, url: string): PurchaseChannel {
  return { label, url, kind: 'official' };
}
function marketplace(label: string, url: string): PurchaseChannel {
  return { label, url, kind: 'marketplace' };
}

function assertAlternativesShape(page: AlternativesPageViewModel): void {
  if (page.alternatives.length < 5 || page.alternatives.length > 10) {
    throw new Error(
      `#246 Template B violation (${page.slug}): alternatives count ${page.alternatives.length} outside 5-10`
    );
  }
  let seenPending = false;
  let verifiedMeasured = 0;
  for (const item of page.alternatives) {
    if (!item.missing || item.missing.trim().length < 20) {
      throw new Error(
        `#246 Template B violation (${page.slug}): alternative "${item.name}" is missing the mandatory missing field`
      );
    }
    if (item.testStatus === 'pending') {
      seenPending = true;
      if (item.measured !== null) {
        throw new Error(
          `#246 Template B violation (${page.slug}): pending item "${item.name}" must not carry measurements`
        );
      }
    } else {
      if (seenPending) {
        throw new Error(
          `#246 Template B violation (${page.slug}): verified item "${item.name}" sorted after a pending item`
        );
      }
      if (!item.measured) {
        throw new Error(
          `v2 Template B violation (${page.slug}): verified item "${item.name}" needs measurement fields`
        );
      }
      verifiedMeasured += 1;
    }
    if (!item.replacementReason || item.replacementReason.trim().length < 20) {
      throw new Error(
        `v2 Template B violation (${page.slug}): alternative "${item.name}" needs an explicit replacement reason`
      );
    }
    if (
      !item.fitForPurpose ||
      !item.fitForPurpose.useCase ||
      !item.fitForPurpose.reason ||
      !/^https:\/\//.test(item.fitForPurpose.sourceUrl)
    ) {
      throw new Error(
        `v2 Template B violation (${page.slug}): alternative "${item.name}" needs a sourced fit-for-purpose note`
      );
    }
    if (!Array.isArray(item.purchaseChannels) || item.purchaseChannels.length < 2) {
      throw new Error(
        `v2 Template B violation (${page.slug}): alternative "${item.name}" needs at least two purchase channels`
      );
    }
    if (!item.purchaseChannels.some((channel) => channel.kind === 'official')) {
      throw new Error(
        `v2 Template B violation (${page.slug}): alternative "${item.name}" needs an official purchase channel`
      );
    }
  }
  if (verifiedMeasured < 3) {
    throw new Error(
      `v2 Template B violation (${page.slug}): needs at least 3 verified candidates with measurements, got ${verifiedMeasured}`
    );
  }
  if (!Array.isArray(page.replacementReasons) || page.replacementReasons.length < 2) {
    throw new Error(`v2 Template B violation (${page.slug}): needs at least two replacement reasons`);
  }
  const signup = page.signupBilling;
  if (
    !signup ||
    !signup.cardRequired ||
    !signup.freeQuota ||
    !signup.cnPayment ||
    !signup.invoice ||
    signup.screenshotStatus !== 'pending'
  ) {
    throw new Error(`v2 Template B violation (${page.slug}): signup and billing flow is incomplete`);
  }
}

/* ------------------------------------------------------------------ */
/* 模板 B —— 平替指南（alternatives）                                   */
/* ------------------------------------------------------------------ */
interface AlternativeSeed {
  name: string;
  tagline: string;
  missing: string;
  testStatus: TestStatus;
  priceNoteSlot: string;
  sourceUrl: string;
  affiliate_ref: string | null;
  replacementReason: string;
  fitForPurpose: { useCase: string; reason: string; sourceUrl: string };
  measured: AlternativeItemSlot['measured'];
  purchaseChannels: PurchaseChannel[];
}

function sampleMetrics(
  ttftMs: number,
  tokensPerSec: number,
  errorRatePct: number,
  latencyP50Ms: number,
  latencyP95Ms: number
): AlternativeItemSlot['measured'] {
  return {
    promptSetId: 'sample-prompt-set-v1',
    windowStart: '2026-12-28',
    windowEnd: '2026-12-28',
    ttftMs,
    tokensPerSec,
    errorRatePct,
    latencyP50Ms,
    latencyP95Ms,
    isSample: true,
  };
}

const OPENAI_ALTERNATIVES_SEED: AlternativeSeed[] = [
  {
    name: 'DeepSeek API',
    tagline: '开放权重推理模型，费率表相对精简',
    missing:
      '仍缺什么：官方没有原生 OpenAI 兼容对话端点，现有 OpenAI SDK 调用需要加一层适配。',
    testStatus: 'verified',
    priceNoteSlot: '费率：见官方来源链接（样例数据）',
    sourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
    affiliate_ref: 'slot_secondary_partner',
    replacementReason:
      '当账单主要来自短推理调用，并且你愿意在客户端前加一层适配时，可以考虑从 OpenAI 换到 DeepSeek。',
    fitForPurpose: {
      useCase: '放在内部适配层后面的批量分类与短推理提示',
      reason:
        '官方为对话模型和推理模型都公开了按 token 计价的费率表，高频分类任务的开销比较容易预估。',
      sourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
    },
    measured: sampleMetrics(410, 62.4, 0.4, 690, 1420),
    purchaseChannels: [
      official('DeepSeek 开放平台注册', 'https://platform.deepseek.com/'),
      official('DeepSeek API 价格与文档', 'https://api-docs.deepseek.com/quick_start/pricing'),
    ],
  },
  {
    name: 'Anthropic Claude API',
    tagline: '以文本为主的长文档助手 API',
    missing:
      '仍缺什么：官方没有原生 OpenAI 兼容对话端点，现有 OpenAI SDK 调用需要加一层适配。',
    testStatus: 'verified',
    priceNoteSlot: '费率：见官方来源链接（样例数据）',
    sourceUrl: 'https://www.anthropic.com/pricing',
    affiliate_ref: 'slot_primary_partner',
    replacementReason:
      '当工作负载是长文档审阅，并且你想要一个模型列表更短、以文本为主的 API 时，可以从 OpenAI 换到 Claude。',
    fitForPurpose: {
      useCase: '合同与研究论文审阅，整份文档放在一次请求里',
      reason:
        '官方定价页为每个模型分别列出输入与输出费率，并配有较大的上下文窗口，文档审阅可以按文件估算成本。',
      sourceUrl: 'https://www.anthropic.com/pricing',
    },
    measured: sampleMetrics(520, 54.1, 0.2, 880, 1760),
    purchaseChannels: [
      official('Anthropic API 定价', 'https://www.anthropic.com/pricing'),
      marketplace('Amazon Bedrock 模型目录', 'https://aws.amazon.com/marketplace'),
    ],
  },
  {
    name: 'Google Gemini API',
    tagline: '多模态模型 API，上下文窗口较宽裕',
    missing:
      '仍缺什么：模型命名与配额单位都和 OpenAI 不同，做成本预估需要另建一张费率表。',
    testStatus: 'verified',
    priceNoteSlot: '费率：见官方来源链接（样例数据）',
    sourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    affiliate_ref: 'slot_secondary_partner',
    replacementReason:
      '当提示里同时混有图片或音频和文字时，Gemini 的输入费率在一个端点上覆盖三种模态，适合从 OpenAI 换过去。',
    fitForPurpose: {
      useCase: '客服分流流程里图片、音频与文字混合的提示',
      reason:
        '官方定价页在文本费率旁边列出了各模态的输入费率，多模态分流这一步更容易做预算。',
      sourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    },
    measured: sampleMetrics(360, 78.9, 0.6, 610, 1310),
    purchaseChannels: [
      official('Google AI Studio 与 Gemini API 定价', 'https://ai.google.dev/gemini-api/docs/pricing'),
      marketplace('Google Cloud Marketplace', 'https://cloud.google.com/marketplace'),
    ],
  },
  {
    name: 'Mistral AI API',
    tagline: '欧洲开放权重模型 API，分小号和大号两档',
    missing:
      '仍缺什么（待实测）：函数调用能力是否与 OpenAI 对齐、微调是否可用因档位而异，还需要实际测试确认。',
    testStatus: 'pending',
    priceNoteSlot: '费率：见官方来源链接（待核验）',
    sourceUrl: 'https://mistral.ai/pricing',
    affiliate_ref: 'slot_primary_partner',
    replacementReason:
      '当数据必须留在欧盟境内，而且托管模型目录的大小不是重点时，可以考虑更换。',
    fitForPurpose: {
      useCase: '托管在欧盟、只需要小号和大号两档模型的对话负载',
      reason:
        '官方定价页把小号和大号两档分别按 token 标价，适合只需要两种尺寸的团队。',
      sourceUrl: 'https://mistral.ai/pricing',
    },
    measured: null,
    purchaseChannels: [
      official('Mistral 定价', 'https://mistral.ai/pricing'),
      official('Mistral 控制台', 'https://console.mistral.ai/'),
    ],
  },
  {
    name: 'Groq API',
    tagline: '面向托管开放模型的低延迟推理端点',
    missing:
      '仍缺什么（待实测）：托管的模型目录相对较窄，微调选项有限，需要实际测试确认。',
    testStatus: 'pending',
    priceNoteSlot: '费率：见官方来源链接（待核验）',
    sourceUrl: 'https://groq.com/pricing',
    affiliate_ref: 'slot_secondary_partner',
    replacementReason:
      '当开放权重模型的首 token 延迟是瓶颈、而模型目录的宽度不重要时，可以考虑更换。',
    fitForPurpose: {
      useCase: '对首 token 到达速度要求高的交互式对话',
      reason:
        '官方主打托管开放模型的低延迟推理，并公开了一份带单价的短模型列表。',
      sourceUrl: 'https://groq.com/pricing',
    },
    measured: null,
    purchaseChannels: [
      official('Groq 定价', 'https://groq.com/pricing'),
      official('Groq 控制台', 'https://console.groq.com/'),
    ],
  },
  {
    name: 'Cohere API',
    tagline: '面向企业搜索与生成的端点',
    missing:
      '仍缺什么（待实测）：已查看的模型列表里没有图像或音频模态，只覆盖文本。',
    testStatus: 'pending',
    priceNoteSlot: '费率：见官方来源链接（待核验）',
    sourceUrl: 'https://cohere.com/pricing',
    affiliate_ref: null,
    replacementReason:
      '当检索与重排和生成签在同一份厂商合同里时，可以考虑更换。',
    fitForPurpose: {
      useCase: '在生成之前先做一步重排的企业搜索',
      reason:
        '定价页把重排模型和 command 模型列在一起，搜索和生成可以共用一份厂商协议。',
      sourceUrl: 'https://cohere.com/pricing',
    },
    measured: null,
    purchaseChannels: [
      official('Cohere 定价', 'https://cohere.com/pricing'),
      official('Cohere 控制台', 'https://dashboard.cohere.com/'),
    ],
  },
  {
    name: 'Together AI',
    tagline: '开放权重模型的托管与无服务器端点',
    missing:
      '仍缺什么（待实测）：开放权重托管意味着输出质量因检查点而异，目前还没有统一的评测表。',
    testStatus: 'pending',
    priceNoteSlot: '费率：见官方来源链接（待核验）',
    sourceUrl: 'https://www.together.ai/pricing',
    affiliate_ref: 'slot_primary_partner',
    replacementReason:
      '当你想自己挑选开放权重的检查点，而不是使用闭源旗舰模型时，可以考虑更换。',
    fitForPurpose: {
      useCase: '在无服务器端点后面自选开放权重检查点',
      reason:
        '官方定价页把无服务器和独享费率并排列出，适合以后可能把模型迁回自建的团队。',
      sourceUrl: 'https://www.together.ai/pricing',
    },
    measured: null,
    purchaseChannels: [
      official('Together AI 定价', 'https://www.together.ai/pricing'),
      official('Together AI API 控制台', 'https://api.together.xyz/'),
    ],
  },
];

const JASPER_ALTERNATIVES_SEED: AlternativeSeed[] = [
  {
    name: 'ChatGPT',
    tagline: '通用助手，带轻量品牌语气预设',
    missing:
      '仍缺什么：品牌语气控制较弱，审阅流程需要搭配外部工具。',
    testStatus: 'verified',
    priceNoteSlot: '费率：见官方来源链接（样例数据）',
    sourceUrl: 'https://openai.com/chatgpt/pricing/',
    affiliate_ref: 'slot_primary_partner',
    replacementReason:
      '当团队本来就在通用助手里起草，也不需要专门的营销活动日历，可以考虑从 Jasper 换到 ChatGPT。',
    fitForPurpose: {
      useCase: '小型内容团队的临时博客初稿与改写',
      reason:
        '官方定价页列出了面向个人和团队的套餐并带对话界面，适合偶尔起草而不是每天产出的团队。',
      sourceUrl: 'https://openai.com/chatgpt/pricing/',
    },
    measured: sampleMetrics(640, 71.2, 0.3, 980, 1890),
    purchaseChannels: [
      official('ChatGPT 套餐', 'https://openai.com/chatgpt/pricing/'),
      official('ChatGPT 应用', 'https://chatgpt.com/'),
    ],
  },
  {
    name: 'Copy.ai',
    tagline: '面向营销团队、以工作流为核心的文案生成',
    missing:
      '仍缺什么：营销活动的工作流深度与 Jasper 不同，长篇 SEO 简报需要手工套模板。',
    testStatus: 'verified',
    priceNoteSlot: '费率：见官方来源链接（样例数据）',
    sourceUrl: 'https://www.copy.ai/pricing',
    affiliate_ref: 'slot_primary_partner',
    replacementReason:
      '当工作是可重复流程里的短营销文案，而不是带品牌语气的长文时，可以考虑从 Jasper 换到 Copy.ai。',
    fitForPurpose: {
      useCase: '按固定简报批量产出短广告与落地页文案',
      reason:
        '官方定价页按工作流划分套餐，适合每周都跑同一套短文案流程的团队。',
      sourceUrl: 'https://www.copy.ai/pricing',
    },
    measured: sampleMetrics(590, 66.8, 0.5, 910, 1710),
    purchaseChannels: [
      official('Copy.ai 定价', 'https://www.copy.ai/pricing'),
      official('Copy.ai 应用', 'https://app.copy.ai/'),
    ],
  },
  {
    name: 'Claude',
    tagline: '长文档写作助手，编辑界面安静',
    missing:
      '仍缺什么：没有内置的营销活动模板，团队使用前需要自行准备提示框架。',
    testStatus: 'verified',
    priceNoteSlot: '费率：见官方来源链接（样例数据）',
    sourceUrl: 'https://www.anthropic.com/pricing',
    affiliate_ref: 'slot_secondary_partner',
    replacementReason:
      '当长篇初稿与多轮修改比营销模板更重要时，可以考虑从 Jasper 换到 Claude。',
    fitForPurpose: {
      useCase: '需要较大阅读窗口的长文写作与编辑',
      reason:
        '官方定价页列出了个人套餐和单独的 API 费率表，适合在一个对话里写完并审阅长文档的团队。',
      sourceUrl: 'https://www.anthropic.com/pricing',
    },
    measured: sampleMetrics(560, 58.3, 0.2, 870, 1620),
    purchaseChannels: [
      official('Claude 套餐', 'https://claude.ai/upgrade'),
      official('Anthropic 定价', 'https://www.anthropic.com/pricing'),
    ],
  },
  {
    name: 'Grammarly',
    tagline: '以编辑校对为先的助手，检查语气与清晰度',
    missing:
      '仍缺什么（待实测）：以编辑校对为主，营销活动生成覆盖有限。',
    testStatus: 'pending',
    priceNoteSlot: '费率：见官方来源链接（待核验）',
    sourceUrl: 'https://www.grammarly.com/plans',
    affiliate_ref: 'slot_secondary_partner',
    replacementReason:
      '当瓶颈是校对和语气一致，而不是生成初稿时，可以考虑更换。',
    fitForPurpose: {
      useCase: '对别处写好的草稿做编辑与语气检查',
      reason:
        '套餐页的重点是编辑、清晰度和语气而不是生成，适合只做审阅的流程。',
      sourceUrl: 'https://www.grammarly.com/plans',
    },
    measured: null,
    purchaseChannels: [
      official('Grammarly 套餐', 'https://www.grammarly.com/plans'),
      official('Grammarly 账号', 'https://account.grammarly.com/'),
    ],
  },
  {
    name: 'Notion AI',
    tagline: '嵌在工作区 wiki 里的文档助手',
    missing:
      '仍缺什么（待实测）：文案产出与文档绑定，没有独立的营销活动日历。',
    testStatus: 'pending',
    priceNoteSlot: '费率：见官方来源链接（待核验）',
    sourceUrl: 'https://www.notion.com/pricing',
    affiliate_ref: null,
    replacementReason:
      '当内容日历本来就在工作区 wiki 里，而且希望文案和简报放在一起时，可以考虑更换。',
    fitForPurpose: {
      useCase: '在内容日历所在的工作区里直接起草',
      reason:
        '官方定价页把助手打包进工作区套餐，草稿和简报留在同一个文档库里。',
      sourceUrl: 'https://www.notion.com/pricing',
    },
    measured: null,
    purchaseChannels: [
      official('Notion 定价', 'https://www.notion.com/pricing'),
      official('Notion AI 产品页', 'https://www.notion.com/product/ai'),
    ],
  },
  {
    name: 'Writesonic',
    tagline: '按渠道模板驱动的文案生成',
    missing:
      '仍缺什么（待实测）：模板质量因语言而异，本地化效果仍需复核。',
    testStatus: 'pending',
    priceNoteSlot: '费率：见官方来源链接（待核验）',
    sourceUrl: 'https://writesonic.com/pricing',
    affiliate_ref: 'slot_primary_partner',
    replacementReason:
      '当按渠道划分的模板库比贯穿长文的统一品牌语气更重要时，可以考虑更换。',
    fitForPurpose: {
      useCase: '社交、邮件与产品文案的渠道专用模板',
      reason:
        '定价页围绕模板化生成来划分套餐，适合大量产出短渠道稿件的团队。',
      sourceUrl: 'https://writesonic.com/pricing',
    },
    measured: null,
    purchaseChannels: [
      official('Writesonic 定价', 'https://writesonic.com/pricing'),
      official('Writesonic 应用', 'https://app.writesonic.com/'),
    ],
  },
];

function buildAlternativesPage(config: {
  slug: string;
  toolName: string;
  toolCategory: string;
  title: string;
  summary: string;
  metaDescription: string;
  seed: AlternativeSeed[];
  otherSlug: string;
  otherTool: string;
  pageSourceUrl: string;
  replacementReasons: ReplacementReason[];
  signupBilling: SignupBillingFlow;
}): AlternativesPageViewModel {
  const items: AlternativeItemSlot[] = sortAlternativesByTestStatus(
    config.seed.map((entry) => ({
      name: entry.name,
      tagline: entry.tagline,
      missing: entry.missing,
      testStatus: entry.testStatus,
      priceNoteSlot: entry.priceNoteSlot,
      provenance: provenance(entry.sourceUrl),
      affiliate_ref: entry.affiliate_ref,
      replacementReason: entry.replacementReason,
      fitForPurpose: entry.fitForPurpose,
      measured: entry.measured,
      purchaseChannels: entry.purchaseChannels,
    }))
  );
  const faqSlot: FaqSlotItem[] = [
    {
      question: `为什么每个 ${config.toolName} 平替候选都要写“仍缺什么”？`,
      answer:
        '“仍缺什么”记录的是让这个候选还不能一比一替换的差距或缺失能力。没有写清差距的条目不会出现在这个页型里。',
    },
    {
      question: '平替候选的顺序是怎么排的？',
      answer:
        '已实测的候选排在前面，未实测的排在后面并标注“待实测”。是否合作从不影响顺序，没有合作链接的条目照样原位展示。',
    },
    {
      question: `有多少个 ${config.toolName} 平替候选带亲手实测数据？`,
      answer:
        '本页至少三个候选带有首 token 延迟、每秒 token、错误率与 p50/p95 延迟字段。当前显示的是样例数字，在绑定真实测试结果之前会一直标注为“样例数据，待实测”。',
    },
    {
      question: '可以不通过合作链接购买清单里的平替吗？',
      answer:
        '可以。每个候选至少列出两个购买渠道，其中至少一个是厂商官方注册或定价页，不带任何推广跟踪参数。',
    },
  ];
  const relatedLinks: InternalLinkItem[] = [
    { label: '全部平替指南', href: '/alternatives/', kicker: '栏目', archetype: 'hub' },
    {
      label: `${config.otherTool} 平替指南`,
      href: `/alternatives/${config.otherSlug}/`,
      kicker: '同系列',
      archetype: 'alternatives',
    },
    {
      label: 'LLM API 价格总表',
      href: '/pricing/llm-api/',
      kicker: '总表',
      archetype: 'pricing-table',
    },
    {
      label: 'ChatGPT 与 Claude 对比',
      href: '/compare/chatgpt-vs-claude/',
      kicker: '横向对比',
      archetype: 'compare',
    },
    { label: '全部定价目录', href: '/pricing/', kicker: '定价目录', archetype: 'hub' },
  ];

  return {
    archetype: 'alternatives',
    slug: config.slug,
    isSkeletonPreview: true,
    kickerSlot: '平替指南 · 待核验',
    titleSlot: config.title,
    summarySlot: config.summary,
    metaDescriptionSlot: config.metaDescription,
    updatedAt: TEMPLATE_UPDATED_AT,
    author: DEFAULT_AUTHOR,
    lastVerifiedAt: TEMPLATE_UPDATED_AT,
    indexable: false,
    aiDisclosure: SITE_AI_DISCLOSURE,
    breadcrumbs: [
      { label: '首页', href: '/' },
      { label: '平替指南', href: '/alternatives/' },
      { label: config.toolName, href: `/alternatives/${config.slug}/` },
    ],
    provenance: provenance(config.pageSourceUrl),
    faqSlot,
    relatedLinks,
    toolName: config.toolName,
    toolCategory: config.toolCategory,
    methodologyNoteSlot:
      '每个候选都必须写清“仍缺什么”。已实测的候选排在前面，未实测的标注“待实测”。每页推广位最多三个，且从不影响排序。',
    comparisonColumns: ['平替候选', '实测状态', '仍缺什么', '价格备注'],
    alternatives: items,
    heroAffiliateRef: 'slot_primary_partner',
    replacementReasons: config.replacementReasons,
    signupBilling: config.signupBilling,
  };
}

export const SKELETON_ALTERNATIVES_PAGES: AlternativesPageViewModel[] = [
  buildAlternativesPage({
    slug: 'openai',
    toolName: 'OpenAI',
    toolCategory: 'AI API 与模型调用',
    title: 'OpenAI 平替指南：7 个带“仍缺什么”说明的候选',
    summary:
      'OpenAI 平替指南：列出 7 个候选 API，每个都写明“仍缺什么”的差距、官方来源链接与实测状态。已实测的排在前面，未实测的标注“待实测”；页面同时说明更换理由、注册与付费流程，以及每页最多三个推广位的中性展示规则；所有价格与功能均标注官方来源，未实测项目一律写“待实测”，不按推广位顺序排位。',
    metaDescription:
      'OpenAI 平替指南：7 个候选，每个都附“仍缺什么”说明、官方来源链接与实测状态，已实测优先排序，推广位最多三个且不影响顺序。',
    seed: OPENAI_ALTERNATIVES_SEED,
    otherSlug: 'jasper',
    otherTool: 'Jasper',
    pageSourceUrl: 'https://openai.com/api/pricing/',
    replacementReasons: [
      {
        reason: '费率表复杂度',
        detail:
          'OpenAI 在一个账号下为多个模型系列计费，只调用一个小推理模型的团队也要对比比自己实际用量更多的行。',
        sourceUrl: 'https://openai.com/api/pricing/',
      },
      {
        reason: '按档位的速率限制',
        detail:
          '吞吐上限随账号档位变化，撞到上限的团队只能升档，而不能在同一档位里单独加购容量。',
        sourceUrl: 'https://platform.openai.com/docs/guides/rate-limits',
      },
      {
        reason: '地区可用性与支付',
        detail:
          '直接访问、可用的支付方式和开票选项因地区而异，这是迁移负载前要先确认的事项。',
        sourceUrl: 'https://openai.com/api/pricing/',
      },
    ],
    signupBilling: {
      cardRequired:
        '待实测：官方页面没有说明首次调用 API 之前是否必须绑卡。',
      freeQuota:
        '待实测：免费试用额度会变化，定价页上并未印出。',
      cnPayment:
        '待实测：官方定价页没有列出中国大陆的支付方式。',
      invoice:
        '待实测：公开定价页没有说明是否支持开票与增值税发票。',
      screenshotSlot: 'signup-billing-screenshot-pending',
      screenshotStatus: 'pending',
    },
  }),
  buildAlternativesPage({
    slug: 'jasper',
    toolName: 'Jasper',
    toolCategory: 'AI 写作与营销文案',
    title: 'Jasper 平替指南：6 个带“仍缺什么”说明的候选',
    summary:
      'Jasper 平替指南：列出 6 个写作类候选工具，每个都写明“仍缺什么”的差距、官方来源链接与实测状态。已实测的排在前面，未实测的标注“待实测”；页面同时说明更换理由、注册与付费流程，以及每页最多三个推广位的中性展示规则；所有价格与功能均标注官方来源，未实测项目一律写“待实测”，不按推广位顺序排位。',
    metaDescription:
      'Jasper 平替指南：6 个候选写作工具，每个都附“仍缺什么”说明、官方来源链接与实测状态，已实测优先排序，推广位最多三个且不影响顺序。',
    seed: JASPER_ALTERNATIVES_SEED,
    otherSlug: 'openai',
    otherTool: 'OpenAI',
    pageSourceUrl: 'https://www.jasper.ai/pricing',
    replacementReasons: [
      {
        reason: '按席位计费',
        detail:
          'Jasper 的团队套餐按席位收费，只需要偶尔起草的小团队要为大部分时间闲置的席位付费。',
        sourceUrl: 'https://www.jasper.ai/pricing',
      },
      {
        reason: '工作流绑定',
        detail:
          '营销模板和品牌语气都放在产品内部，把草稿迁出去意味着要在别处重建简报结构。',
        sourceUrl: 'https://www.jasper.ai/pricing',
      },
      {
        reason: '地区支付与开票',
        detail:
          '本地支付方式和开票选项因地区而异，公开定价页上并未列出。',
        sourceUrl: 'https://www.jasper.ai/pricing',
      },
    ],
    signupBilling: {
      cardRequired:
        '待实测：试用页没有说明是否必须先绑卡。',
      freeQuota:
        '待实测：试用字数上限会变化，定价页上并未印出。',
      cnPayment:
        '待实测：官方定价页没有列出中国大陆的支付方式。',
      invoice:
        '待实测：公开定价页没有说明是否支持开票与增值税发票。',
      screenshotSlot: 'signup-billing-screenshot-pending',
      screenshotStatus: 'pending',
    },
  }),
];

/* ------------------------------------------------------------------ */
/* 模板 A —— 横向对比（compare）                                        */
/* ------------------------------------------------------------------ */
interface CompareSeed {
  toolA: string;
  toolB: string;
  aSourceUrl: string;
  bSourceUrl: string;
  titleLead: string;
  summary: string;
  verdict: string;
  scenarioVerdict: ScenarioVerdict;
  chinaA: string;
  chinaB: string;
  chinaNote: string;
  whoA: string[];
  whoB: string[];
  priceRows: Array<{ label: string; a: string; b: string }>;
  featureRows: Array<{ feature: string; a: string; b: string }>;
  faq: FaqSlotItem[];
  benchmarkNote: string;
  protocolNote: string;
  taskLabel: string;
  taskNote: string;
  sibling: { label: string; href: string };
}

const COMPARE_SEEDS: CompareSeed[] = [
  {
    toolA: 'ChatGPT',
    toolB: 'Claude',
    aSourceUrl: 'https://openai.com/chatgpt/pricing/',
    bSourceUrl: 'https://www.anthropic.com/pricing',
    titleLead: '场景结论、价格与国内可用性',
    summary:
      'ChatGPT 与 Claude 的横向对比：给出分场景结论、价格对照表、功能对照、国内可用性说明与适用人群清单。两侧尚未在同一时间窗口跑过同一套题目，因此本页不给总体名次，只按买家类型分场景给结论，并逐格标注核验日期与官方来源，未实测的指标一律写“待实测”。',
    verdict:
      'ChatGPT 与 Claude 目前还没有同题双侧实测，所以本页不评总体名次。下面的内容按买家类型拆开决策：一类是把对话和 API 放在同一家厂商的人，另一类是围绕长文档搭建文本优先工作区的人。',
    scenarioVerdict: {
      chooseAWhen: [
        '你想让对话套餐和开发者 API 由同一家厂商提供，一个账号覆盖两份账单。',
        '团队依赖对话产品内置的应用目录，而不是另外拼一套工具。',
        '你已经在用 ChatGPT 套餐，迁移意味着重建已保存的提示和共享工作区。',
      ],
      chooseBWhen: [
        '你的工作是长文档审阅：合同、论文和代码文件，需要较大的阅读窗口。',
        '你想要以文本为主的助手，不需要应用市场，IT 需要管的范围也更小。',
        '团队经常写长稿，希望编辑界面不干扰文档本身。',
      ],
      summary:
        '需要一家厂商同时覆盖对话、API 和应用目录时选 ChatGPT；做长文档审阅、偏好文本优先工作区时选 Claude。',
    },
    chinaA:
      'ChatGPT：从中国大陆直接访问的可用性、可用的支付方式与延迟都待地区核查，本页不做任何可用性断言。',
    chinaB:
      'Claude：从中国大陆直接访问的可用性、可用的支付方式与延迟都待地区核查，本页不做任何可用性断言。',
    chinaNote:
      '两行都保持待核验，直到有带日期的地区核查记录。本页不声称这两款产品中的任何一款可以在中国大陆直接使用。',
    whoA: [
      '希望一个账号打通对话、文件与 API 的团队',
      '看重应用与集成目录宽度的买家',
    ],
    whoB: [
      '在同一个对话里审阅长文档和代码的团队',
      '偏好更小、以文本为主的工具集的买家',
    ],
    priceRows: [
      {
        label: '个人套餐（每月）',
        a: 'ChatGPT Plus 月费：待对照 OpenAI 定价页重新核验',
        b: 'Claude Pro 月费：待对照 Anthropic 定价页重新核验',
      },
      {
        label: '团队套餐（每席位 / 月）',
        a: 'ChatGPT Team 席位价：待重新核验',
        b: 'Claude Team 席位价：待重新核验',
      },
      {
        label: 'API 输入价（每百万 token）',
        a: 'OpenAI 旗舰文本模型输入价：待重新核验',
        b: 'Anthropic 旗舰文本模型输入价：待重新核验',
      },
    ],
    featureRows: [
      {
        feature: '免费额度',
        a: 'OpenAI 定价页列出免费方案；消息上限本页未实测',
        b: 'Anthropic 定价页列出免费方案；消息上限本页未实测',
      },
      {
        feature: '上下文窗口',
        a: '旗舰文本模型的窗口未在本次构建中重新核对',
        b: '旗舰文本模型的窗口未在本次构建中重新核对',
      },
      {
        feature: '文件与图片输入',
        a: 'ChatGPT 产品列出文件上传与图片输入',
        b: 'Claude 产品列出文件上传与图片输入',
      },
      {
        feature: '团队管理控制',
        a: 'ChatGPT 列出团队管理后台；席位控制待核验',
        b: 'Claude 列出团队管理后台；席位控制待核验',
      },
      {
        feature: 'API 调用',
        a: '独立的 OpenAI API 账号，按 token 计费',
        b: '独立的 Anthropic API 账号，按 token 计费',
      },
    ],
    faq: [
      {
        question: 'ChatGPT 和 Claude 应该选哪个？',
        answer:
          '上面的场景结论按买家类型分边：需要一家厂商覆盖对话、API 和应用目录选 ChatGPT；在文本优先的工作区里做长文档审阅选 Claude。目前还没有实测数据支撑总体排名。',
      },
      {
        question: '这个 ChatGPT 与 Claude 价格表核验过了吗？',
        answer:
          '还没有。本页每一行价格都标注了官方来源链接与核验日期，尚未完成同题实测的部分保持待核验。核验日期超过 30 天的行会标记为“待复核（超 30 天）”。',
      },
      {
        question: '在中国大陆可以使用 ChatGPT 或 Claude 吗？',
        answer:
          'ChatGPT 与 Claude 的国内可用性两行都待地区核查。本页不给出直接访问、镜像或支付的任何断言。',
      },
      {
        question: '为什么网址是 /compare/chatgpt-vs-claude/？',
        answer:
          '对比页网址按工具名字母序排列，所以 /compare/chatgpt-vs-claude/ 是规范网址，反序的 /compare/claude-vs-chatgpt/ 会 301 跳转到本页。',
      },
      {
        question: '推广位会影响这个 ChatGPT 与 Claude 的结论吗？',
        answer:
          '不会。场景结论和功能对照与推广位无关。每页推广按钮最多三个，都会标注“推广链接”并设置为不传递权重，页首也有明确的推广披露。',
      },
    ],
    benchmarkNote:
      'ChatGPT 与 Claude 还没有做过同题双侧实测，所以每个指标格显示“待实测”，而不是数字。',
    protocolNote:
      '题目集、测试脚本和原始 CSV 链接会一直留空，直到有一次运行在同一时间窗口覆盖 ChatGPT 与 Claude 两侧。',
    taskLabel: '一周对话负载：每侧 400 条简短客服回复',
    taskNote:
      '任务成本待补：这个 ChatGPT 与 Claude 负载还没有账单，脱敏账单截图位保持为空。',
    sibling: { label: 'Claude 与 Gemini 对比', href: '/compare/claude-vs-gemini/' },
  },
  {
    toolA: 'Claude',
    toolB: 'Gemini',
    aSourceUrl: 'https://www.anthropic.com/pricing',
    bSourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    titleLead: '场景结论、价格与多模态适配',
    summary:
      'Claude 与 Gemini 的横向对比：给出分场景结论、价格对照表、功能对照、国内可用性说明与适用人群清单。两侧尚未在同一时间窗口跑过同一套题目，因此本页不给总体名次，只按文本优先与多模态两类需求分场景给结论，价格与功能逐格标注核验日期与官方来源。',
    verdict:
      'Claude 与 Gemini 目前还没有在同一时间窗口跑过同一套题目，所以本页不评总体名次。官方页面能确定的是两款产品的形态：Claude 以文本优先的助手为主，Gemini 则把图像和音频输入与文本并列。',
    scenarioVerdict: {
      chooseAWhen: [
        '你要审阅长文档，希望阅读窗口是主打功能而不是侧边标签。',
        '你想要一份不用打销售电话就能对比的短套餐列表。',
        '你已经在调用 Anthropic API，希望对话产品和 API 密钥放在一个账号下。',
      ],
      chooseBWhen: [
        '你在同一个提示里混用图像、音频和文字，希望模型三种都能接收。',
        '你在 Google Workspace 里工作，希望助手就在 Docs、Sheets 和 Gmail 旁边。',
        '你想先用免费的消费者入口试提示，再决定是否付费升级。',
      ],
      summary:
        '做长文档审阅、偏好文本优先界面时选 Claude；提示混用图像、音频和文字，或团队已在 Google Workspace 里工作时选 Gemini。',
    },
    chinaA:
      'Claude：中国大陆可用性在此未核实；支付方式与延迟两行保持为空，直到有带日期的地区核查记录。',
    chinaB:
      'Gemini：中国大陆可用性在此未核实；支付方式与延迟两行保持为空，直到有带日期的地区核查记录。',
    chinaNote:
      '两行都不是地区推荐。在写明 Claude 或 Gemini 的可用性之前，必须先有带日期的地区核查。',
    whoA: [
      '需要长文档推理与审阅的团队',
      '偏好文本优先助手界面的买家',
    ],
    whoB: [
      '在同一个提示里混用图像、音频与文字输入的团队',
      '已经在为 Google Workspace 席位付费的买家',
    ],
    priceRows: [
      {
        label: '个人套餐（每月）',
        a: 'Claude Pro 月费：待对照 Anthropic 页面重新核验',
        b: 'Google AI Pro 月费：待对照 Gemini 页面重新核验',
      },
      {
        label: '团队套餐（每席位 / 月）',
        a: 'Claude Team 席位价：待重新核验',
        b: 'Gemini for Workspace 席位价：待重新核验',
      },
      {
        label: 'API 输入价（每百万 token）',
        a: 'Anthropic 旗舰模型输入价：待重新核验',
        b: 'Gemini pro 档输入价：待重新核验',
      },
    ],
    featureRows: [
      {
        feature: '免费额度',
        a: 'Claude 列出免费方案；每日消息上限本页未实测',
        b: 'Gemini 为 API 列出免费额度；配额单位与 Claude 不同',
      },
      {
        feature: '上下文窗口',
        a: 'Claude 旗舰模型有较长阅读窗口；具体数字未重新核对',
        b: 'Gemini pro 档上下文较大；具体数字未重新核对',
      },
      {
        feature: '图像与音频输入',
        a: 'Claude 列出图片上传；定价页未列出音频',
        b: 'Gemini 模型列出图像、音频与视频输入',
      },
      {
        feature: '办公套件集成',
        a: 'Anthropic 定价页未列出办公套件捆绑',
        b: 'Gemini 套餐旁边列出 Workspace 附加项',
      },
      {
        feature: 'API 调用',
        a: 'Anthropic API 密钥与 Claude 对话套餐分开',
        b: 'Gemini API 密钥通过 Google AI Studio 发放',
      },
    ],
    faq: [
      {
        question: 'Claude 和 Gemini 应该选哪个？',
        answer:
          'Claude 适合在文本优先的工作区里做长文档审阅；Gemini 适合混用图像、音频和文字的提示，或已经在 Google Workspace 里的团队。这个划分来自已公开的产品页面，而不是实测数据。',
      },
      {
        question: '这个页面上的 Claude 与 Gemini 价格是实时的吗？',
        answer:
          '不是。Claude 与 Gemini 的价格行都带官方来源链接与核验日期，属于待核验内容。核验日期超过 30 天的行会标记为“待复核（超 30 天）”。',
      },
      {
        question: '在中国大陆可以访问 Claude 或 Gemini 吗？',
        answer:
          '两行国内可用性都未核实。在有带日期的地区核查之前，本页不记录 Claude 或 Gemini 的任何访问、镜像或支付断言。',
      },
      {
        question: '为什么网址是 /compare/claude-vs-gemini/？',
        answer:
          '按字母序，/compare/claude-vs-gemini/ 是规范网址；/compare/gemini-vs-claude/ 会 301 跳转到本页。',
      },
      {
        question: '合作链接会决定这里的 Claude 与 Gemini 结论吗？',
        answer:
          '不会。推广位从不改变行内容，也不会改写场景结论；每页最多三个按钮，每个都标注“推广链接”并设置为不传递权重。',
      },
    ],
    benchmarkNote:
      'Claude 与 Gemini 还没有在同一套题目上跑过，所以首 token 延迟、吞吐与延迟格保持“待实测”。',
    protocolNote:
      'Claude 与 Gemini 这一对的测试材料尚未公开：题目集编号、脚本链接与原始 CSV 都为空。',
    taskLabel: '多模态分流：250 条各带一张截图的工单',
    taskNote:
      'Claude 与 Gemini 分流任务的成本待补；在拿到账单之前，脱敏账单截图位保持为空。',
    sibling: { label: 'ChatGPT 与 Claude 对比', href: '/compare/chatgpt-vs-claude/' },
  },
  {
    toolA: 'Alibaba Cloud',
    toolB: 'Tencent Cloud',
    aSourceUrl: 'https://www.alibabacloud.com/help/en/model-studio/model-pricing',
    bSourceUrl: 'https://www.tencentcloud.com/document/product/1300/78937',
    titleLead: 'DeepSeek V4 Pro 价格：高峰与低谷时段',
    summary:
      '两家云都把 DeepSeek-V4-Pro-0813 标为高峰每百万 token 输入 1.32 美元、输出 3.96 美元，低谷为 0.66 / 1.98 美元。不带日期的旧版 deepseek-v4-pro 在阿里云为 2.40 / 4.80 美元，在腾讯云为 1.74 / 3.48 美元。本页对照官方费率卡，未做同题实测。',
    verdict:
      '在带日期的 DeepSeek-V4-Pro-0813 型号上，两家云列出的目录价相同，选择就落在模型名称和控制台上。不带日期的 deepseek-v4-pro 编号上腾讯云更便宜，而阿里云在国际站以美元公布费率卡。',
    scenarioVerdict: {
      chooseAWhen: [
        '你在中国大陆以外以美元结算，想用国际版 Model Studio 控制台和发票。',
        '你调用带日期的 deepseek-v4-pro-0813 编号，两家的高峰与低谷目录价相同。',
        '你已有其他负载跑在阿里云上，想把模型账单放在同一个账号。',
      ],
      chooseBWhen: [
        '你的集成仍在调用不带日期的 deepseek-v4-pro 编号，腾讯云标价为每百万 token 输入 1.74 美元、输出 3.48 美元。',
        '你想在同一账号上用腾讯混元 Hy4，半价窗口到 2026-12-31 为止，目录价每百万 token 输入 0.834 美元、输出 2.501 美元。',
        '你能把批处理任务排进低谷时段，想用 0813 型号 0.66 / 1.98 美元的费率。',
      ],
      summary:
        '要在国际版控制台用美元结算、并调用带日期的 0813 编号时选阿里云；代码锁定在不带日期的 deepseek-v4-pro 编号（每百万 token 输入 1.74 美元、输出 3.48 美元）时选腾讯云。',
    },
    chinaA:
      '阿里云百炼：国际版控制台以美元公布 deepseek-v4-pro-0813 的费率。本次构建没有核对国内版控制台的价格与支付信息。',
    chinaB:
      '腾讯云：国际版文档列出美元费率，并注明北京时间低谷时段。本次构建没有核对国内版控制台的价格与开票信息。',
    chinaNote:
      '两家云都从中国大陆销售；本页只比较在 2026-12-29 打开的英文国际版费率卡。',
    whoA: [
      '已经在阿里云上跑计算或存储的团队',
      '需要带日期模型编号、做长期集成的买家',
    ],
    whoB: [
      '代码锁定在不带日期 deepseek-v4-pro 编号的团队',
      '希望同一账号也能用腾讯混元 Hy4 的买家',
    ],
    priceRows: [
      {
        label: 'DeepSeek-V4-Pro-0813 输入价（每百万 token，高峰）',
        a: '阿里云百炼 1.32 美元',
        b: '腾讯云 1.32 美元',
      },
      {
        label: 'DeepSeek-V4-Pro-0813 输出价（每百万 token，高峰）',
        a: '阿里云百炼 3.96 美元',
        b: '腾讯云 3.96 美元',
      },
      {
        label: '不带日期的 deepseek-v4-pro 输入价（每百万 token）',
        a: '阿里云 2.40 美元',
        b: '腾讯云 1.74 美元',
      },
    ],
    featureRows: [
      {
        feature: '高峰 / 低谷计价',
        a: '阿里云帮助页摘要里对带日期型号只列出一个费率',
        b: '腾讯云区分高峰 1.32 / 3.96 美元与低谷 0.66 / 1.98 美元',
      },
      {
        feature: '不带日期的模型编号',
        a: 'deepseek-v4-pro 仍标为 2.40 / 4.80 美元',
        b: 'deepseek-v4-pro 仍标为 1.74 / 3.48 美元',
      },
      {
        feature: '限时优惠窗口',
        a: '本次打开的帮助页里没有 DeepSeek V4 Pro 的带日期优惠',
        b: '混元 Hy4 半价窗口到北京时间 2026-12-31 23:59:59 结束',
      },
      {
        feature: '文档日期',
        a: 'Model Studio 定价帮助页，摘要级信息，2026-12-29 打开',
        b: '腾讯云定价文档更新于 2026-12-24，2026-12-29 打开',
      },
      {
        feature: '计费货币',
        a: '国际版 Model Studio 页面为美元',
        b: '国际版腾讯云文档为美元',
      },
    ],
    faq: [
      {
        question: 'DeepSeek V4 Pro 用哪家云更便宜？',
        answer:
          '带日期的 deepseek-v4-pro-0813 编号两家云都标为高峰每百万 token 输入 1.32 美元、输出 3.96 美元，低谷 0.66 / 1.98 美元。不带日期的 deepseek-v4-pro 编号腾讯云标 1.74 / 3.48 美元，阿里云为 2.40 / 4.80 美元。',
      },
      {
        question: '为什么某个腾讯活动页显示 0.435 / 0.87 美元？',
        answer:
          '这个数字出现在腾讯的营销活动页上，与定价文档列出的高峰 1.32 / 3.96 美元不一致。请以定价文档为准，并在确定预算前到控制台确认优惠。',
      },
      {
        question: '不带日期的模型名称价格一样吗？',
        answer:
          '不一样。不带日期的 deepseek-v4-pro 编号与 0813 快照分开定价：阿里云每百万 token 2.40 / 4.80 美元，腾讯云 1.74 / 3.48 美元。',
      },
      {
        question: '阿里云和腾讯云做过同题双侧实测吗？',
        answer:
          '还没有。本页只比较公开费率卡；延迟与吞吐格保持“待实测”，直到同一脚本在同一时间窗口跑过两家云。',
      },
      {
        question: '为什么网址是 /compare/alibaba-cloud-vs-tencent-cloud/？',
        answer:
          '工具名按字母序排列，所以 /compare/alibaba-cloud-vs-tencent-cloud/ 是规范网址，反序网址会 301 跳转到本页。',
      },
    ],
    benchmarkNote:
      '这里比较的是费率卡而不是运行数据：阿里云对腾讯云的首 token 延迟与吞吐保持“待实测”。',
    protocolNote:
      '尚未附上题目集、脚本或原始 CSV；等 DeepSeek V4 Pro 在两家云上跑完后，测试材料区才会填入。',
    taskLabel: '低谷批量摘要：2,000 份文档，用 DeepSeek V4 Pro 0813',
    taskNote:
      '这批任务的成本待补：两张费率卡已知，但阿里云与腾讯云的运行还没有出账单。',
    sibling: { label: 'RunPod 与 Vultr 对比', href: '/compare/runpod-vs-vultr/' },
  },
  {
    toolA: 'Runpod',
    toolB: 'Vultr',
    aSourceUrl: 'https://www.runpod.io/pricing',
    bSourceUrl: 'https://www.vultr.com/pricing/gpu',
    titleLead: 'H100 每 GPU·小时：自助下单与联系销售',
    summary:
      'RunPod 列出 H100 SXM 每小时 4.39 美元、H100 PCIe 2.89 美元、B200 8.99 美元、A100 PCIe 2.09 美元；Vultr 只列出一种 8 卡 HGX H100 整机形态，每 GPU·小时 4.450 美元且需联系销售。本页先对齐形态再比较，未做同题实测。',
    verdict:
      'RunPod 公开了不用打销售电话就能下单的单卡时价，Vultr 则通过联系销售只公布一种 8 卡 HGX H100 整机形态，每 GPU·小时 4.450 美元。两个数字不是同一种形态，只有先对齐形态，按 GPU 比较才有意义。',
    scenarioVerdict: {
      chooseAWhen: [
        '你想不用打销售电话，按每 GPU·小时 2.89 美元自助开一台 H100 PCIe。',
        '你需要同一份按需价目表里的 B200（8.99 美元）或 A100 PCIe（2.09 美元）。',
        '你按小时租单卡，不需要合同就能缩容。',
      ],
      chooseBWhen: [
        '你需要的是 8 卡 HGX H100 整机而不是单卡，并接受通过联系销售下单。',
        '你希望 GPU 与 Vultr 的云主机和块存储放在同一个账号。',
        '你能接受等报价，按 8 卡整机每 GPU·小时 4.450 美元的标价走。',
      ],
      summary:
        '自助租单卡 H100 PCIe（每 GPU·小时 2.89 美元）或 B200（8.99 美元）时选 RunPod；需要整台 8 卡 HGX H100 节点、接受通过销售按每 GPU·小时 4.450 美元下单时选 Vultr。',
    },
    chinaA:
      'RunPod：定价页没有写明支付方式以及能否从中国大陆使用，本次构建也未核对。',
    chinaB:
      'Vultr：GPU 页面没有写明支付方式以及能否从中国大陆使用，本次构建也未核对。',
    chinaNote:
      'GPU 页面很少印出地区支付条款，所以两行都保持未核实，直到有带日期的地区核查记录。',
    whoA: [
      '按小时租一张 GPU 的个人开发者',
      '需要从同一份按需价目表拿 B200 或 A100 PCIe 的团队',
    ],
    whoB: [
      '需要整台 8 卡 HGX H100 节点的团队',
      '已经在 Vultr 上保有云主机和块存储的买家',
    ],
    priceRows: [
      {
        label: 'H100 PCIe（每 GPU·小时）',
        a: 'RunPod 按需价 2.89 美元',
        b: '未列出：Vultr 只公布 8 卡 HGX H100 形态',
      },
      {
        label: 'H100 SXM（每 GPU·小时）',
        a: 'RunPod 按需价 4.39 美元',
        b: 'Vultr GPU 页面未列出单卡费率',
      },
      {
        label: 'HGX H100 8 卡整机（每 GPU·小时）',
        a: 'RunPod 定价页未列出 8 卡整机',
        b: '联系销售，每 GPU·小时 4.450 美元',
      },
    ],
    featureRows: [
      {
        feature: '自助下单',
        a: 'RunPod 列出按需时价，注册后即可下单',
        b: 'Vultr 把 HGX H100 节点标为联系销售',
      },
      {
        feature: 'B200 费率',
        a: 'RunPod 定价页为每 GPU·小时 8.99 美元',
        b: '2026-12-29 打开的 Vultr GPU 页面未列出',
      },
      {
        feature: 'A100 费率',
        a: 'RunPod 的 A100 PCIe 为每 GPU·小时 2.09 美元',
        b: '2026-12-29 打开的 Vultr GPU 页面未列出',
      },
      {
        feature: '页面最近更新',
        a: 'RunPod 定价页更新于 2026-12-15',
        b: 'Vultr GPU 页更新于 2026-12-10',
      },
      {
        feature: '计费单位',
        a: '每 GPU·小时，美元，按需',
        b: '每 GPU·小时，美元，8 卡整机经销售',
      },
    ],
    faq: [
      {
        question: 'H100 用 RunPod 还是 Vultr 更便宜？',
        answer:
          '两者形态不同。RunPod 列出单卡 H100 PCIe 每 GPU·小时 2.89 美元、H100 SXM 4.39 美元；Vultr 通过联系销售列出 8 卡 HGX H100 整机每 GPU·小时 4.450 美元。比较数字前请先对齐形态。',
      },
      {
        question: '这两个 H100 价格是同一种形态吗？',
        answer:
          '不是。Vultr 报的是含 8 张 GPU 的整台 HGX H100 节点，而 RunPod 的数字是单卡时价。所以本页把两行分开列，而不是合成一个数字。',
      },
      {
        question: 'RunPod 的 B200 和 A100 怎么收费？',
        answer:
          'RunPod 在 2026-12-15 更新的定价页上把 B200 标为每 GPU·小时 8.99 美元、A100 PCIe 2.09 美元。Vultr 在 2026-12-29 打开的 GPU 页面上没有列出这两款卡。',
      },
      {
        question: 'Vultr 的 H100 可以自助下单吗？',
        answer:
          'Vultr 的 GPU 页面把 HGX H100 节点标为联系销售，所以需要走报价流程，而不是自助结账。',
      },
      {
        question: '为什么网址是 /compare/runpod-vs-vultr/？',
        answer:
          '按字母序，/compare/runpod-vs-vultr/ 是规范网址，/compare/vultr-vs-runpod/ 会 301 跳转到本页。',
      },
    ],
    benchmarkNote:
      'RunPod 与 Vultr 还没有在同一任务上实测，所以首 token 延迟与每秒 token 格显示“待实测”。',
    protocolNote:
      'GPU 测试脚本与原始 CSV 尚未公开；在同一个任务跑过两家之前，题目集编号与时间窗口保持为空。',
    taskLabel: '图像生成批处理：每侧在一张 H100 上渲染 5,000 张',
    taskNote:
      '任务成本待补：时价已经列出，但 RunPod 与 Vultr 的运行都还没有账单，所以脱敏账单截图位保持为空。',
    sibling: { label: '阿里云与腾讯云对比', href: '/compare/alibaba-cloud-vs-tencent-cloud/' },
  },
];

function buildComparePage(seed: CompareSeed): ComparePageViewModel {
  const slug = canonicalCompareSlug(seed.toolA, seed.toolB);
  const aProv = provenance(seed.aSourceUrl);
  const bProv = provenance(seed.bSourceUrl);
  const pageProv = provenance(seed.aSourceUrl);
  const faqSlot: FaqSlotItem[] = seed.faq;
  const relatedLinks: InternalLinkItem[] = [
    { label: '全部横向对比', href: '/compare/', kicker: '栏目', archetype: 'hub' },
    {
      label: seed.sibling.label,
      href: seed.sibling.href,
      kicker: '同系列对比',
      archetype: 'compare',
    },
    {
      label: 'LLM API 价格总表',
      href: '/pricing/llm-api/',
      kicker: '总表',
      archetype: 'pricing-table',
    },
    {
      label: 'OpenAI 平替指南',
      href: '/alternatives/openai/',
      kicker: '平替',
      archetype: 'alternatives',
    },
    { label: '全部定价目录', href: '/pricing/', kicker: '定价目录', archetype: 'hub' },
  ];

  const priceRows: ComparePriceRow[] = seed.priceRows.map((row) => ({
    label: row.label,
    a: row.a,
    b: row.b,
    aProvenance: { ...aProv },
    bProvenance: { ...bProv },
  }));

  const featureRows = seed.featureRows.map((row) => ({
    feature: row.feature,
    a: row.a,
    b: row.b,
  }));

  return {
    archetype: 'compare',
    slug,
    isSkeletonPreview: true,
    kickerSlot: '横向对比 · 待实测',
    titleSlot: `${seed.toolA} 与 ${seed.toolB} 对比：${seed.titleLead}`,
    summarySlot: seed.summary,
    metaDescriptionSlot: `${seed.toolA} 与 ${seed.toolB} 横向对比：分场景结论、价格对照表、功能对照、国内可用性与常见问题，逐格标注核验日期，未实测的指标标为待实测。`,
    updatedAt: TEMPLATE_UPDATED_AT,
    author: DEFAULT_AUTHOR,
    lastVerifiedAt: TEMPLATE_UPDATED_AT,
    indexable: false,
    aiDisclosure: SITE_AI_DISCLOSURE,
    breadcrumbs: [
      { label: '首页', href: '/' },
      { label: '横向对比', href: '/compare/' },
      { label: `${seed.toolA} 与 ${seed.toolB}`, href: `/compare/${slug}/` },
    ],
    provenance: pageProv,
    faqSlot,
    relatedLinks,
    toolA: seed.toolA,
    toolB: seed.toolB,
    verdictSlot: seed.verdict,
    priceTable: {
      headers: ['费用项', seed.toolA, seed.toolB],
      rows: priceRows,
    },
    featureMatrix: {
      headers: ['功能', seed.toolA, seed.toolB],
      rows: featureRows,
    },
    chinaAvailability: {
      a: seed.chinaA,
      b: seed.chinaB,
      note: seed.chinaNote,
      aProvenance: { ...aProv },
      bProvenance: { ...bProv },
    },
    whoItsFor: {
      a: seed.whoA,
      b: seed.whoB,
    },
    heroAffiliateRef: 'slot_primary_partner',
    aAffiliateRef: 'slot_secondary_partner',
    bAffiliateRef: 'slot_primary_partner',
    testedBoth: false,
    protocol: {
      promptSetId: null,
      promptSetUrl: null,
      scriptUrl: null,
      rawCsvUrl: null,
      windowStart: null,
      windowEnd: null,
      runsPerSide: null,
      measuredAt: null,
    },
    benchmarkA: {
      ttftMs: null,
      tokensPerSec: null,
      errorRatePct: null,
      latencyP50Ms: null,
      latencyP95Ms: null,
    },
    benchmarkB: {
      ttftMs: null,
      tokensPerSec: null,
      errorRatePct: null,
      latencyP50Ms: null,
      latencyP95Ms: null,
    },
    taskCost: {
      taskLabel: seed.taskLabel,
      taskCount: 0,
      costAUsd: null,
      costBUsd: null,
      measuredAt: null,
      billScreenshotSlot: 'bill-screenshot-pending',
      billScreenshotStatus: 'pending',
      note: seed.taskNote,
    },
    scenarioVerdict: seed.scenarioVerdict,
    benchmarkNoteSlot: seed.benchmarkNote,
    protocolNoteSlot: seed.protocolNote,
  };
}

export const SKELETON_COMPARE_PAGES: ComparePageViewModel[] = COMPARE_SEEDS.map(buildComparePage);

/* ------------------------------------------------------------------ */
/* 构建期双重保险                                                       */
/* ------------------------------------------------------------------ */
for (const page of SKELETON_ALTERNATIVES_PAGES) {
  assertPageContract(page, `alternatives:${page.slug}`);
  assertAlternativesShape(page);
}
for (const page of SKELETON_COMPARE_PAGES) {
  assertPageContract(page, `compare:${page.slug}`);
  if (canonicalCompareSlug(page.toolA, page.toolB) !== page.slug) {
    throw new Error(`#246 Template A violation: ${page.slug} is not alphabetical canonical`);
  }
  assertScenarioVerdict(page.scenarioVerdict, `compare:${page.slug}`);
  if (page.indexable && !page.testedBoth) {
    throw new Error(
      `v2 Template A violation (${page.slug}): a compare page cannot be indexable until both sides were tested`
    );
  }
  assertCleanRecord(page, `compare:${page.slug}`);
}
assertCleanPageCollection(SKELETON_ALTERNATIVES_PAGES, 'alternatives');
assertCleanPageCollection(SKELETON_COMPARE_PAGES, 'compare');
