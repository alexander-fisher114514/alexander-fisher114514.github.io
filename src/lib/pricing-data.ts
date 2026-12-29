/**
 * #246 Template C — LLM API pricing master table + provider detail fixtures.
 *
 * All values are SKELETON PLACEHOLDERS for layout verification only:
 * - `isSkeletonPreview: true` on every page (rendered noindex, nofollow)
 * - every numeric row carries `source_url` + `checked_at` provenance
 * - 8 of 9 providers are stamped fresh (yesterday); Cohere is a deliberate
 *   stale sample (45 days old) that must render "Needs Review / 待复核".
 *
 * Real pricing data binds through `seo-data-adapter.ts` once `seo_data` v1 lands.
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
  cacheBilling:
    'Pending observation from a live account: the preview does not state whether cached input tokens are billed at a lower rate.',
  batchDiscount:
    'Pending observation from a live account: no batch processing discount is printed on the previewed vendor page.',
  minimumSpend:
    'Pending observation from a live account: no minimum monthly spend or prepaid top-up floor is printed on the previewed page.',
  fxTaxNote:
    'Pending observation from a live account: listed rates are USD before tax; local currency, VAT and invoicing terms are not stated.',
  rpmTpmLimits:
    'Pending observation from a live account: requests-per-minute and tokens-per-minute limits per key are not printed on the pricing page.',
};

export const PENDING_MONTHLY_COST_EXAMPLE: MonthlyCostExample = {
  workload:
    'Not bound yet: a real monthly bill example is published only after a live account has run one workload for a full month.',
  monthlyUsd: null,
  billScreenshotSlot: 'bill-screenshot-pending',
  billScreenshotStatus: 'pending',
  note: 'No invoice figure or bill screenshot is shown until a redacted billing screenshot exists.',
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
    categorySlot: 'General-purpose text and reasoning API',
    sourceUrl: 'https://openai.com/api/pricing/',
    models: [
      {
        modelSlot: 'Model Slot A (text)',
        input: 1.0,
        output: 2.0,
        contextSlot: '128K context slot',
        noteSlot: 'Placeholder rate — verify against source',
      },
      {
        modelSlot: 'Model Slot B (reasoning)',
        input: 2.5,
        output: 8.0,
        contextSlot: '200K context slot',
        noteSlot: 'Placeholder rate — verify against source',
      },
    ],
  },
  {
    slug: 'anthropic',
    name: 'Anthropic',
    categorySlot: 'Long-context assistant API',
    sourceUrl: 'https://www.anthropic.com/pricing',
    models: [
      {
        modelSlot: 'Model Slot A (text)',
        input: 1.5,
        output: 5.0,
        contextSlot: '200K context slot',
        noteSlot: 'Placeholder rate — verify against source',
      },
      {
        modelSlot: 'Model Slot B (extended thinking)',
        input: 3.0,
        output: 12.0,
        contextSlot: '200K context slot',
        noteSlot: 'Placeholder rate — verify against source',
      },
    ],
  },
  {
    slug: 'google-gemini',
    name: 'Google Gemini',
    categorySlot: 'Multimodal model API',
    sourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    models: [
      {
        modelSlot: 'Model Slot A (flash tier)',
        input: 0.5,
        output: 1.5,
        contextSlot: '1M context slot',
        noteSlot: 'Placeholder rate — verify against source',
      },
      {
        modelSlot: 'Model Slot B (pro tier)',
        input: 1.25,
        output: 4.0,
        contextSlot: '1M context slot',
        noteSlot: 'Placeholder rate — verify against source',
      },
    ],
  },
  {
    slug: 'deepseek',
    name: 'DeepSeek',
    categorySlot: 'Open-weight reasoning API',
    sourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
    models: [
      {
        modelSlot: 'Model Slot A (chat)',
        input: 0.2,
        output: 0.6,
        contextSlot: '64K context slot',
        noteSlot: 'Placeholder rate — verify against source',
      },
      {
        modelSlot: 'Model Slot B (reasoner)',
        input: 0.4,
        output: 1.2,
        contextSlot: '64K context slot',
        noteSlot: 'Placeholder rate — verify against source',
      },
    ],
  },
  {
    slug: 'mistral',
    name: 'Mistral AI',
    categorySlot: 'European open-weight model API',
    sourceUrl: 'https://mistral.ai/pricing',
    models: [
      {
        modelSlot: 'Model Slot A (small)',
        input: 0.3,
        output: 0.9,
        contextSlot: '128K context slot',
        noteSlot: 'Placeholder rate — verify against source',
      },
      {
        modelSlot: 'Model Slot B (large)',
        input: 0.8,
        output: 2.4,
        contextSlot: '128K context slot',
        noteSlot: 'Placeholder rate — verify against source',
      },
    ],
  },
  {
    slug: 'xai',
    name: 'xAI',
    categorySlot: 'Realtime and reasoning API',
    sourceUrl: 'https://docs.x.ai/docs/models',
    models: [
      {
        modelSlot: 'Model Slot A (standard)',
        input: 1.0,
        output: 3.0,
        contextSlot: '128K context slot',
        noteSlot: 'Placeholder rate — verify against source',
      },
      {
        modelSlot: 'Model Slot B (heavy)',
        input: 2.0,
        output: 6.0,
        contextSlot: '128K context slot',
        noteSlot: 'Placeholder rate — verify against source',
      },
    ],
  },
  {
    slug: 'groq',
    name: 'Groq',
    categorySlot: 'Low-latency inference API',
    sourceUrl: 'https://groq.com/pricing',
    models: [
      {
        modelSlot: 'Model Slot A (fast tier)',
        input: 0.15,
        output: 0.45,
        contextSlot: '32K context slot',
        noteSlot: 'Placeholder rate — verify against source',
      },
      {
        modelSlot: 'Model Slot B (wide tier)',
        input: 0.35,
        output: 0.9,
        contextSlot: '128K context slot',
        noteSlot: 'Placeholder rate — verify against source',
      },
    ],
  },
  {
    slug: 'cohere',
    name: 'Cohere',
    categorySlot: 'Enterprise search and generation API',
    sourceUrl: 'https://cohere.com/pricing',
    needsReviewExample: true,
    models: [
      {
        modelSlot: 'Model Slot A (command)',
        input: 0.6,
        output: 1.8,
        contextSlot: '128K context slot',
        noteSlot: 'Stale checked_at sample — needs review',
      },
      {
        modelSlot: 'Model Slot B (rerank)',
        input: 1.2,
        output: 3.6,
        contextSlot: '128K context slot',
        noteSlot: 'Stale checked_at sample — needs review',
      },
    ],
  },
  {
    slug: 'together-ai',
    name: 'Together AI',
    categorySlot: 'Open-weight model hosting API',
    sourceUrl: 'https://www.together.ai/pricing',
    models: [
      {
        modelSlot: 'Model Slot A (hosted)',
        input: 0.25,
        output: 0.75,
        contextSlot: '64K context slot',
        noteSlot: 'Placeholder rate — verify against source',
      },
      {
        modelSlot: 'Model Slot B (serverless)',
        input: 0.7,
        output: 2.1,
        contextSlot: '128K context slot',
        noteSlot: 'Placeholder rate — verify against source',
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
  return `Skeleton preview of the ${name} API pricing structure: per-million-token input and output slots, model parameter rows, source link and checked date for review.`;
}

function providerFaq(name: string) {
  return [
    {
      question: `Is this ${name} pricing page showing verified live rates?`,
      answer:
        'No. This is a skeleton preview with placeholder numbers for layout verification. Every rate row is marked as skeleton preview and the page ships noindex, nofollow until verified pricing is bound.',
    },
    {
      question: `Where do the ${name} numbers come from?`,
      answer: `Each numeric row carries source_url and checked_at provenance. The source link points to the official ${name} pricing page and checked_at records the last verification date.`,
    },
    {
      question: 'What happens when checked_at is older than 30 days?',
      answer:
        'The row is flagged Needs Review / 待复核 and the compliance suite raises a warning. A stale row cannot ship without that visible flag.',
    },
    {
      question: 'How are partner links handled on this page?',
      answer:
        'Affiliate buttons are capped at three per page, every link uses rel="sponsored nofollow noopener noreferrer", and a 推广 / Sponsored Disclosure sits at the top of the page. Listings stay neutral when no partner key is bound.',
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
    index % 2 === 0 ? 'ChatGPT vs Claude Comparison' : 'Claude vs Gemini Comparison';
  const alternativesHref = index % 2 === 0 ? '/alternatives/openai/' : '/alternatives/jasper/';
  const alternativesLabel =
    index % 2 === 0 ? 'OpenAI Alternatives' : 'Jasper Alternatives';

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
    kickerSlot: 'TEMPLATE C · PROVIDER PRICING · SKELETON PREVIEW',
    titleSlot: `${seed.name} API Pricing (Skeleton Preview): Rate Slots & Source Stamps`,
    summarySlot: providerSummary(seed.name),
    metaDescriptionSlot: `${seed.name} API pricing skeleton page with per-million-token rate slots, provenance stamps, FAQ, JSON-LD schema and capped partner slots.`,
    updatedAt: SAMPLE_UPDATED_AT,
    author: DEFAULT_AUTHOR,
    lastVerifiedAt: SAMPLE_UPDATED_AT,
    indexable: false,
    aiDisclosure: SITE_AI_DISCLOSURE,
    currencyNoteSlot: 'USD per 1M tokens · placeholder values for layout verification',
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: 'Pricing', href: '/pricing/' },
      { label: 'LLM API Pricing', href: '/pricing/llm-api/' },
      { label: seed.name, href: `/pricing/${seed.slug}/` },
    ],
    provenance,
    faqSlot: providerFaq(seed.name),
    relatedLinks: [
      {
        label: 'LLM API Pricing Master Table',
        href: '/pricing/llm-api/',
        kicker: 'Master Table',
        archetype: 'pricing-table',
      },
      { label: 'All Pricing Guides', href: '/pricing/', kicker: 'Pricing Hub', archetype: 'hub' },
      {
        label: `${next.name} API Pricing (Skeleton)`,
        href: `/pricing/${next.slug}/`,
        kicker: 'Next Provider',
        archetype: 'provider-pricing',
      },
      { label: compareLabel, href: compareHref, kicker: 'Head-to-Head', archetype: 'compare' },
      {
        label: alternativesLabel,
        href: alternativesHref,
        kicker: 'Alternatives',
        archetype: 'alternatives',
      },
    ],
    models,
    highlightsSlot: [
      'Per-million-token input and output rate slots with placeholder USD values',
      'Model parameter rows for context window, tier notes and rate cadence',
      'source_url and checked_at provenance with a 30-day Needs Review / 待复核 window',
    ],
    cautionSlot:
      'Skeleton preview: every numeric cell is a placeholder sample for layout verification, not a verified vendor quote. Bind verified pricing through seo_data v1 before removing noindex.',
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
  kickerSlot: 'TEMPLATE C · LLM API PRICING · SKELETON PREVIEW',
  titleSlot: 'LLM API Pricing Master Table (Skeleton Preview)',
  summarySlot:
    'LLM API price master table skeleton: sortable per-million-token rate rows from nine providers, a token-cost calculator, source links and 30-day freshness stamps.',
  metaDescriptionSlot:
    'Sortable LLM API pricing master table skeleton with a native token-cost calculator, source links, checked dates, FAQ and JSON-LD schema.',
  updatedAt: SAMPLE_UPDATED_AT,
  author: DEFAULT_AUTHOR,
  lastVerifiedAt: SAMPLE_UPDATED_AT,
  indexable: false,
  aiDisclosure: SITE_AI_DISCLOSURE,
  currencyNoteSlot: 'USD per 1M tokens · placeholder values for layout verification',
  calculatorNoteSlot:
    'Calculator uses the same placeholder rate rows shown in the table. Monthly estimate = calls × (input tokens ÷ 1M × input rate + output tokens ÷ 1M × output rate).',
  calculatorDefaults: {
    inputTokens: 1200,
    outputTokens: 400,
    callsPerMonth: 10000,
  },
  breadcrumbs: [
    { label: 'Home', href: '/' },
    { label: 'Pricing', href: '/pricing/' },
    { label: 'LLM API Pricing', href: '/pricing/llm-api/' },
  ],
  provenance: {
    source_url: 'https://openai.com/api/pricing/',
    checked_at: FRESH_CHECKED_AT,
  },
  faqSlot: [
    {
      question: 'How do I sort the LLM API price table?',
      answer:
        'Click any column header button to sort ascending or descending. The sort runs in native JavaScript with no external libraries, no network calls and no popups.',
    },
    {
      question: 'How does the token cost calculator estimate monthly spend?',
      answer:
        'Pick a provider row, enter input tokens, output tokens and calls per month. The calculator multiplies each call by the selected input and output rates per million tokens, then scales by monthly call volume.',
    },
    {
      question: 'Are these LLM API prices verified?',
      answer:
        'No. This is a skeleton preview with placeholder rates for layout verification. Every row carries source_url and checked_at; rows older than 30 days flip to Needs Review / 待复核 and the page stays noindex, nofollow.',
    },
    {
      question: 'Do affiliate slots change the table order?',
      answer:
        'No. Rows keep their editorial order. Affiliate buttons are capped at three per page, every link uses rel="sponsored nofollow noopener noreferrer", and listings without a partner key stay neutral.',
    },
  ],
  relatedLinks: [
    { label: 'All Pricing Guides', href: '/pricing/', kicker: 'Pricing Hub', archetype: 'hub' },
    {
      label: 'OpenAI API Pricing (Skeleton)',
      href: '/pricing/openai/',
      kicker: 'Provider Detail',
      archetype: 'provider-pricing',
    },
    {
      label: 'Anthropic API Pricing (Skeleton)',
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
