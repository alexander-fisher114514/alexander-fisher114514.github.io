import type { PricingPageViewModel, RankingPageViewModel } from './contracts';
import { isoDateDaysAgo } from './freshness';
import { assertCleanPageCollection } from './page-contract';
import { DEFAULT_AUTHOR, SITE_AI_DISCLOSURE } from './site-meta';

/**
 * 旧版榜单（ranking）与定价档位（pricing）两个页型的结构样例数据。
 * 已按 #246 通用页面契约升级：约 160 字摘要、3–5 条常见问题、4–6 条内链、
 * 更新日期与核验来源标注。
 *
 * 这里不放任何猜测的领域字段或原始 seo_data 键名；文案全部为面向读者的中文，
 * 所有数字位置都明确标注“待核验”。
 */
const NOW = new Date();
const CHECKED_AT = isoDateDaysAgo(1, NOW);
const UPDATED_AT = isoDateDaysAgo(1, NOW);
const SOURCE_URL = 'https://triss-hub.go.altare.global/';

export const SKELETON_RANKING_PAGES: RankingPageViewModel[] = [
  {
    archetype: 'ranking',
    slug: 'skeleton-ranking-sample',
    isSkeletonPreview: true,
    kickerSlot: '榜单 · 版式样例',
    titleSlot: '榜单版式样例：编辑整理的模型与工具速览',
    summarySlot:
      '本页是榜单页型的版式样例：用条目卡片、指标位、速览对照表、常见问题和结构化数据展示一份编辑整理的榜单。所有条目均为占位示例，具体排名、价格与指标待逐项核验后才会发布；页面同时标注核验日期、官方来源链接，并说明推广位与排序无关、每页最多三个推广位。',
    metaDescriptionSlot:
      'Triss\'s Toolbox 榜单页型样例：条目卡片、速览对照表、常见问题与结构化数据，所有数字待核验，合作推广位与排序无关。',
    updatedAt: UPDATED_AT,
    author: DEFAULT_AUTHOR,
    lastVerifiedAt: UPDATED_AT,
    indexable: false,
    aiDisclosure: SITE_AI_DISCLOSURE,
    provenance: { source_url: SOURCE_URL, checked_at: CHECKED_AT },
    methodologyNoteSlot:
      '方法说明：本页只展示版式结构。核验规则、排序依据与带日期的备注会在数据绑定后逐条写入，未核验前不给出任何评分或名次结论。',
    breadcrumbs: [
      { label: '首页', href: '/' },
      { label: '榜单目录', href: '/rankings/' },
      { label: '榜单版式样例', href: '/rankings/skeleton-ranking-sample/' },
    ],
    heroAffiliateRef: 'slot_primary_partner',
    entries: [
      {
        rank: 1,
        nameSlot: '条目 01 · 名称待填',
        badgeSlot: '编辑推荐位',
        summarySlot:
          '条目简介：用一两句话说明它适合什么场景、不适合什么场景，以及核验日期。当前为版式占位，不含真实结论。',
        metricsSlot: [
          { label: '指标位 A', value: '—（待核验）' },
          { label: '指标位 B', value: '—（待核验）' },
          { label: '指标位 C', value: '—（待核验）' },
        ],
        highlightsSlot: [
          '要点 1：绑定数据后显示核验过的价格或额度事实',
          '要点 2：绑定数据后显示适用场景与已知限制',
        ],
        cautionSlot:
          '注意事项：这里会显示已核验的限制、计费规则或下线提醒；没有核验依据时不填写。',
        affiliate_ref: 'slot_primary_partner',
        detailLinkSlot: {
          label: '查看定价档位版式样例',
          href: '/pricing/skeleton-pricing-sample/',
          kicker: '跨页链接 · 定价',
          archetype: 'pricing',
        },
      },
      {
        rank: 2,
        nameSlot: '条目 02 · 名称待填',
        badgeSlot: '备选位',
        summarySlot:
          '条目简介：展示第二个条目的卡片结构，以及独立推广位的呈现方式；未绑定合作链接时保持中性展示。',
        metricsSlot: [
          { label: '指标位 A', value: '—（待核验）' },
          { label: '指标位 B', value: '—（待核验）' },
          { label: '指标位 C', value: '—（待核验）' },
        ],
        highlightsSlot: [
          '要点 1：绑定数据后显示核验过的价格或额度事实',
          '要点 2：绑定数据后显示适用场景与已知限制',
        ],
        affiliate_ref: 'slot_secondary_partner',
      },
      {
        rank: 3,
        nameSlot: '条目 03 · 名称待填',
        summarySlot:
          '条目简介：展示没有合作链接时的中性条目样式，排序与是否合作无关。',
        metricsSlot: [
          { label: '指标位 A', value: '—（待核验）' },
          { label: '指标位 B', value: '—（待核验）' },
          { label: '指标位 C', value: '—（待核验）' },
        ],
        highlightsSlot: [
          '要点 1：绑定数据后显示核验过的价格或额度事实',
        ],
        affiliate_ref: null,
      },
    ],
    comparisonColumnsSlot: ['名次', '条目', '指标 A', '指标 B'],
    faqSlot: [
      {
        question: '这个榜单的排序依据是什么？',
        answer:
          '本页为版式样例，尚未给出任何排序结论。正式页面只按已核验的官方价格、额度或实测数据排序，并逐条标注核验日期与来源；合作与否不影响顺序。',
      },
      {
        question: '页面里的推广位是怎么处理的？',
        answer:
          '每页推广按钮最多三个，只有绑定了合作链接的条目才显示“推广链接”并设置为不传递权重；没有绑定合作链接的条目保持中性展示，不加任何暗示性标记。',
      },
      {
        question: '数据多久复核一次？',
        answer:
          '每个数字都带来源链接与核验日期。核验日期超过 30 天的内容会被标记为“待复核（超 30 天）”，并在下一次巡检时优先重查。',
      },
    ],
    relatedLinks: [
      { label: '全部榜单目录', href: '/rankings/', kicker: '栏目', archetype: 'hub' },
      {
        label: '定价档位版式样例',
        href: '/pricing/skeleton-pricing-sample/',
        kicker: '定价跨页',
        archetype: 'pricing',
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
      {
        label: 'ChatGPT 与 Claude 对比',
        href: '/compare/chatgpt-vs-claude/',
        kicker: '横向对比',
        archetype: 'compare',
      },
    ],
    internalLinks: {
      relatedRankings: [
        {
          label: '全部榜单目录',
          href: '/rankings/',
          kicker: '栏目',
          archetype: 'hub',
        },
        {
          label: '榜单版式样例（当前页）',
          href: '/rankings/skeleton-ranking-sample/',
          kicker: '榜单',
          archetype: 'ranking',
        },
      ],
      relatedPricing: [
        {
          label: '定价档位版式样例',
          href: '/pricing/skeleton-pricing-sample/',
          kicker: '定价跨页',
          archetype: 'pricing',
        },
        {
          label: '全部定价目录',
          href: '/pricing/',
          kicker: '栏目',
          archetype: 'hub',
        },
      ],
      categoryHubs: [
        {
          label: "Triss's Toolbox 首页",
          href: '/',
          kicker: '站点首页',
          archetype: 'hub',
        },
      ],
      siblingComparisons: [
        {
          label: '定价档位版式样例',
          href: '/pricing/skeleton-pricing-sample/',
          kicker: '关联页型',
          archetype: 'pricing',
        },
      ],
    },
  },
];

export const SKELETON_PRICING_PAGES: PricingPageViewModel[] = [
  {
    archetype: 'pricing',
    slug: 'skeleton-pricing-sample',
    isSkeletonPreview: true,
    kickerSlot: '定价 · 版式样例',
    titleSlot: '定价档位版式样例：套餐与档位拆解',
    summarySlot:
      '本页是定价页型的版式样例：用档位卡片、并排对照表、常见问题和结构化数据展示一份套餐拆解。所有价格均为占位，待对照厂商官方页面核验后再填入真实数字；每行价格都会标注核验日期与官方来源链接，核验超过 30 天自动标为待复核；推广位与档位排序无关，每页最多三个推广位，并统一使用中文披露说明。',
    metaDescriptionSlot:
      'Triss\'s Toolbox 定价页型样例：档位卡片、并排对照表、常见问题与结构化数据，价格待核验，推广位与排序无关。',
    updatedAt: UPDATED_AT,
    author: DEFAULT_AUTHOR,
    lastVerifiedAt: UPDATED_AT,
    indexable: false,
    aiDisclosure: SITE_AI_DISCLOSURE,
    provenance: { source_url: SOURCE_URL, checked_at: CHECKED_AT },
    subjectNameSlot: '示例产品',
    currencyNoteSlot: '单位与计费周期：待对照官方页面核验后填写',
    breadcrumbs: [
      { label: '首页', href: '/' },
      { label: '定价目录', href: '/pricing/' },
      { label: '定价档位版式样例', href: '/pricing/skeleton-pricing-sample/' },
    ],
    heroAffiliateRef: 'slot_primary_partner',
    tiers: [
      {
        tierLabelSlot: '档位 A · 基础版',
        priceDisplaySlot: '价格待核验',
        billingCadenceSlot: '计费周期待核验',
        summarySlot: '档位说明：基础档位卡片，展示没有合作链接时的中性样式。',
        featuresSlot: [
          '包含内容 1（待核验）',
          '包含内容 2（待核验）',
        ],
        limitsSlot: [
          '额度 / 限制 1（待核验）',
        ],
        affiliate_ref: null,
      },
      {
        tierLabelSlot: '档位 B · 推荐版',
        highlightSlot: '编辑推荐',
        isFeatured: true,
        priceDisplaySlot: '价格待核验',
        billingCadenceSlot: '计费周期待核验',
        summarySlot: '档位说明：突出显示的档位卡片，展示推广位未绑定合作链接时的状态。',
        featuresSlot: [
          '包含内容 1（待核验）',
          '包含内容 2（待核验）',
          '包含内容 3（待核验）',
        ],
        limitsSlot: [
          '额度 / 限制 1（待核验）',
        ],
        cautionSlot: '注意事项：这里会写明续费规则、超额计费或合同最低消费；没有核验依据时不填写。',
        affiliate_ref: 'slot_primary_partner',
      },
      {
        tierLabelSlot: '档位 C · 团队版',
        priceDisplaySlot: '价格待核验',
        billingCadenceSlot: '计费周期待核验',
        summarySlot: '档位说明：更高用量档位卡片，展示第二个推广位的呈现方式。',
        featuresSlot: [
          '包含内容 1（待核验）',
          '包含内容 2（待核验）',
        ],
        limitsSlot: [
          '自定义额度 / SLA 待核验',
        ],
        affiliate_ref: 'slot_secondary_partner',
      },
    ],
    comparisonMatrixSlot: {
      headers: ['对照项', '档位 A', '档位 B', '档位 C'],
      rows: [
        { criterion: '对照维度 1', values: ['—', '—', '—'] },
        { criterion: '对照维度 2', values: ['—', '—', '—'] },
        { criterion: '对照维度 3', values: ['—', '—', '—'] },
      ],
    },
    faqSlot: [
      {
        question: '为什么价格位置现在只显示“待核验”？',
        answer:
          '计价单位、计费周期和货币都要以厂商官方页面为准。在逐项核对官方来源之前，这里不填任何猜测的数字，只保留版式结构。',
      },
      {
        question: '定价页如何与榜单页互相链接？',
        answer:
          '每个定价页都预留了内链区域：指向所属榜单、同系列定价页与分类栏目，方便读者在看价格时回到对应的榜单说明。',
      },
      {
        question: '一个定价页最多能放几个推广位？',
        answer:
          '每页最多三个推广按钮，超出的推广位会退化为同一位置的中性展示；所有已绑定的推广链接都会标注“推广链接”并设置为不传递权重。',
      },
    ],
    relatedLinks: [
      { label: '全部定价目录', href: '/pricing/', kicker: '栏目', archetype: 'hub' },
      {
        label: 'LLM API 价格总表',
        href: '/pricing/llm-api/',
        kicker: '总表',
        archetype: 'pricing-table',
      },
      {
        label: '榜单版式样例',
        href: '/rankings/skeleton-ranking-sample/',
        kicker: '榜单',
        archetype: 'ranking',
      },
      {
        label: 'OpenAI 平替指南',
        href: '/alternatives/openai/',
        kicker: '平替',
        archetype: 'alternatives',
      },
      {
        label: 'ChatGPT 与 Claude 对比',
        href: '/compare/chatgpt-vs-claude/',
        kicker: '横向对比',
        archetype: 'compare',
      },
    ],
    internalLinks: {
      relatedRankings: [
        {
          label: '榜单版式样例',
          href: '/rankings/skeleton-ranking-sample/',
          kicker: '榜单',
          archetype: 'ranking',
        },
        {
          label: '全部榜单目录',
          href: '/rankings/',
          kicker: '栏目',
          archetype: 'hub',
        },
      ],
      relatedPricing: [
        {
          label: '全部定价目录',
          href: '/pricing/',
          kicker: '栏目',
          archetype: 'hub',
        },
      ],
      categoryHubs: [
        {
          label: "Triss's Toolbox 首页",
          href: '/',
          kicker: '站点首页',
          archetype: 'hub',
        },
      ],
      siblingComparisons: [
        {
          label: '榜单版式样例',
          href: '/rankings/skeleton-ranking-sample/',
          kicker: '关联页型',
          archetype: 'ranking',
        },
      ],
    },
  },
];

assertCleanPageCollection(SKELETON_RANKING_PAGES, 'ranking');
assertCleanPageCollection(SKELETON_PRICING_PAGES, 'pricing');
