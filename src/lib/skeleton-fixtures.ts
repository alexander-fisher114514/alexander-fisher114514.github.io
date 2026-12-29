import type { PricingPageViewModel, RankingPageViewModel } from './contracts';
import { isoDateDaysAgo } from './freshness';
import { assertCleanPageCollection } from './page-contract';
import { DEFAULT_AUTHOR, SITE_AI_DISCLOSURE } from './site-meta';

/**
 * Structural wireframe fixtures ONLY for the legacy Ranking and Pricing
 * archetypes. Upgraded to the #246 universal page contract: ~160 char summary,
 * 3-5 FAQ items, 4-6 curated internal links, updated date and provenance stamp.
 *
 * Zero guessed domain fields or raw `seo_data` keys live here.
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
    kickerSlot: 'RANKING ARCHETYPE · SKELETON PREVIEW',
    titleSlot: '[Ranking Title Slot] Curated Leaderboard Template',
    summarySlot:
      'Skeleton leaderboard layout for ranking pages: ranked entry cards, metric slots, comparison table, FAQ, JSON-LD schema and key-only partner placeholders.',
    metaDescriptionSlot:
      "Triss's Toolbox ranking page archetype skeleton with structured JSON-LD, internal link slots, and key-only affiliate placeholders.",
    updatedAt: UPDATED_AT,
    author: DEFAULT_AUTHOR,
    lastVerifiedAt: UPDATED_AT,
    indexable: false,
    aiDisclosure: SITE_AI_DISCLOSURE,
    provenance: { source_url: SOURCE_URL, checked_at: CHECKED_AT },
    methodologyNoteSlot:
      'Slot: methodology_summary — displays verification rules, scoring criteria, and date-stamped notes from seo_data v1.',
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: 'Rankings', href: '/rankings/' },
      { label: 'Skeleton Ranking Sample', href: '/rankings/skeleton-ranking-sample/' },
    ],
    heroAffiliateRef: 'slot_primary_partner',
    entries: [
      {
        rank: 1,
        nameSlot: 'Entry #01 [Slot: item_name]',
        badgeSlot: 'Top Pick Slot',
        summarySlot:
          'Slot: item_summary — concise editorial summary mapped from seo_data v1 without hardcoding unconfirmed field names.',
        metricsSlot: [
          { label: 'Metric Slot A', value: '— (v1 pending)' },
          { label: 'Metric Slot B', value: '— (v1 pending)' },
          { label: 'Metric Slot C', value: '— (v1 pending)' },
        ],
        highlightsSlot: [
          'Highlight bullet slot 1 (bound from v1 contract)',
          'Highlight bullet slot 2 (bound from v1 contract)',
        ],
        cautionSlot:
          'Caution slot — surfaces verified limits, billing rules, or deprecation warnings when present in v1 data.',
        affiliate_ref: 'slot_primary_partner',
        detailLinkSlot: {
          label: 'Inspect Pricing Archetype Skeleton',
          href: '/pricing/skeleton-pricing-sample/',
          kicker: 'Cross-Link · Pricing',
          archetype: 'pricing',
        },
      },
      {
        rank: 2,
        nameSlot: 'Entry #02 [Slot: item_name]',
        badgeSlot: 'Runner-Up Slot',
        summarySlot:
          'Slot: item_summary — demonstrates secondary entry card with a separate affiliate config_key placeholder.',
        metricsSlot: [
          { label: 'Metric Slot A', value: '— (v1 pending)' },
          { label: 'Metric Slot B', value: '— (v1 pending)' },
          { label: 'Metric Slot C', value: '— (v1 pending)' },
        ],
        highlightsSlot: [
          'Highlight bullet slot 1 (bound from v1 contract)',
          'Highlight bullet slot 2 (bound from v1 contract)',
        ],
        affiliate_ref: 'slot_secondary_partner',
      },
      {
        rank: 3,
        nameSlot: 'Entry #03 [Slot: item_name]',
        summarySlot:
          'Slot: item_summary — demonstrates clean non-affiliate fallback when affiliate_ref is explicitly null.',
        metricsSlot: [
          { label: 'Metric Slot A', value: '— (v1 pending)' },
          { label: 'Metric Slot B', value: '— (v1 pending)' },
          { label: 'Metric Slot C', value: '— (v1 pending)' },
        ],
        highlightsSlot: [
          'Highlight bullet slot 1 (bound from v1 contract)',
        ],
        affiliate_ref: null,
      },
    ],
    comparisonColumnsSlot: ['Rank', 'Item Slot', 'Metric Slot A', 'Metric Slot B'],
    faqSlot: [
      {
        question: '[FAQ Slot 1] How will seo_data v1 fields bind to this ranking template?',
        answer:
          'Once pappy and muse finalize the seo_data v1 contract in work, src/lib/seo-data-adapter.ts maps raw JSON fields into this view model without altering page markup.',
      },
      {
        question: '[FAQ Slot 2] How are affiliate links handled safely?',
        answer:
          'Only a config_key or null is accepted in affiliate_ref. Plaintext URLs and secrets are blocked at both batch generation and build time, and at most three affiliate buttons render per page.',
      },
      {
        question: '[FAQ Slot 3] How is data freshness tracked on this template?',
        answer:
          'Every numeric or metric slot carries source_url and checked_at. A checked_at older than thirty days flips the block to Needs Review / 待复核 and the compliance suite raises a warning.',
      },
    ],
    relatedLinks: [
      { label: 'All Rankings Directory', href: '/rankings/', kicker: 'Hub', archetype: 'hub' },
      {
        label: 'Skeleton Pricing Breakdown',
        href: '/pricing/skeleton-pricing-sample/',
        kicker: 'Pricing Cross-Link',
        archetype: 'pricing',
      },
      {
        label: 'LLM API Pricing Master Table',
        href: '/pricing/llm-api/',
        kicker: 'Master Table',
        archetype: 'pricing-table',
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
    internalLinks: {
      relatedRankings: [
        {
          label: 'All Rankings Directory',
          href: '/rankings/',
          kicker: 'Hub Slot',
          archetype: 'hub',
        },
        {
          label: 'Skeleton Ranking Sample (Current)',
          href: '/rankings/skeleton-ranking-sample/',
          kicker: 'Ranking Slot',
          archetype: 'ranking',
        },
      ],
      relatedPricing: [
        {
          label: 'Skeleton Pricing Breakdown',
          href: '/pricing/skeleton-pricing-sample/',
          kicker: 'Pricing Cross-Link',
          archetype: 'pricing',
        },
        {
          label: 'All Pricing Guides Directory',
          href: '/pricing/',
          kicker: 'Hub Slot',
          archetype: 'hub',
        },
      ],
      categoryHubs: [
        {
          label: "Triss's Toolbox Editorial Home",
          href: '/',
          kicker: 'Topic Root',
          archetype: 'hub',
        },
      ],
      siblingComparisons: [
        {
          label: 'Pricing Tier Comparison Archetype',
          href: '/pricing/skeleton-pricing-sample/',
          kicker: 'Sibling Archetype',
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
    kickerSlot: 'PRICING ARCHETYPE · SKELETON PREVIEW',
    titleSlot: '[Pricing Title Slot] Plan & Tier Breakdown Template',
    summarySlot:
      'Skeleton pricing breakdown layout: tier cards, side-by-side comparison matrix, OfferCatalog schema, FAQ, internal link rails and key-only partner placeholders.',
    metaDescriptionSlot:
      "Triss's Toolbox pricing page archetype skeleton with OfferCatalog JSON-LD, tier matrix, internal linking, and config_key affiliate placeholders.",
    updatedAt: UPDATED_AT,
    author: DEFAULT_AUTHOR,
    lastVerifiedAt: UPDATED_AT,
    indexable: false,
    aiDisclosure: SITE_AI_DISCLOSURE,
    provenance: { source_url: SOURCE_URL, checked_at: CHECKED_AT },
    subjectNameSlot: '[Subject Slot]',
    currencyNoteSlot: 'Slot: billing_currency_and_unit_note (bound via v1 contract)',
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: 'Pricing', href: '/pricing/' },
      { label: 'Skeleton Pricing Sample', href: '/pricing/skeleton-pricing-sample/' },
    ],
    heroAffiliateRef: 'slot_primary_partner',
    tiers: [
      {
        tierLabelSlot: 'Tier A [Slot: entry_plan]',
        priceDisplaySlot: '[Price Slot]',
        billingCadenceSlot: 'Slot: billing_unit',
        summarySlot: 'Slot: tier_summary — baseline tier card demonstrating null affiliate_ref fallback.',
        featuresSlot: [
          'Included feature slot 1',
          'Included feature slot 2',
        ],
        limitsSlot: [
          'Quota / limit slot 1',
        ],
        affiliate_ref: null,
      },
      {
        tierLabelSlot: 'Tier B [Slot: featured_plan]',
        highlightSlot: 'Recommended Slot',
        isFeatured: true,
        priceDisplaySlot: '[Price Slot]',
        billingCadenceSlot: 'Slot: billing_unit',
        summarySlot: 'Slot: tier_summary — highlighted editorial tier card with config_key affiliate placeholder.',
        featuresSlot: [
          'Included feature slot 1',
          'Included feature slot 2',
          'Included feature slot 3',
        ],
        limitsSlot: [
          'Quota / limit slot 1',
        ],
        cautionSlot: 'Caution slot — notes renewal terms, overage pricing, or contract minimums when present.',
        affiliate_ref: 'slot_primary_partner',
      },
      {
        tierLabelSlot: 'Tier C [Slot: scale_plan]',
        priceDisplaySlot: '[Price Slot]',
        billingCadenceSlot: 'Slot: billing_unit',
        summarySlot: 'Slot: tier_summary — higher-volume tier card with secondary affiliate key slot.',
        featuresSlot: [
          'Included feature slot 1',
          'Included feature slot 2',
        ],
        limitsSlot: [
          'Custom limit / SLA slot',
        ],
        affiliate_ref: 'slot_secondary_partner',
      },
    ],
    comparisonMatrixSlot: {
      headers: ['Criterion Slot', 'Tier A', 'Tier B', 'Tier C'],
      rows: [
        { criterion: 'Dimension Slot 1', values: ['—', '—', '—'] },
        { criterion: 'Dimension Slot 2', values: ['—', '—', '—'] },
        { criterion: 'Dimension Slot 3', values: ['—', '—', '—'] },
      ],
    },
    faqSlot: [
      {
        question: '[FAQ Slot 1] Why are price cells rendered as placeholders right now?',
        answer:
          'Pricing units, billing intervals, and currency fields will be mapped directly from seo_data v1 once the contract is posted, avoiding speculative schema assumptions.',
      },
      {
        question: '[FAQ Slot 2] How do Pricing pages cross-link to Ranking pages?',
        answer:
          'Every Pricing page reserves dedicated internal link rails for parent Ranking leaderboards, sibling Pricing guides, and category hubs.',
      },
      {
        question: '[FAQ Slot 3] How many partner slots can a pricing page show?',
        answer:
          'At most three affiliate buttons render per page. Extra partner keys degrade to neutral listings in the same editorial position, and every link uses rel="sponsored nofollow noopener noreferrer".',
      },
    ],
    relatedLinks: [
      { label: 'All Pricing Guides Directory', href: '/pricing/', kicker: 'Hub', archetype: 'hub' },
      {
        label: 'LLM API Pricing Master Table',
        href: '/pricing/llm-api/',
        kicker: 'Master Table',
        archetype: 'pricing-table',
      },
      {
        label: 'Skeleton Ranking Leaderboard',
        href: '/rankings/skeleton-ranking-sample/',
        kicker: 'Parent Ranking',
        archetype: 'ranking',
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
    internalLinks: {
      relatedRankings: [
        {
          label: 'Skeleton Ranking Leaderboard',
          href: '/rankings/skeleton-ranking-sample/',
          kicker: 'Parent Ranking',
          archetype: 'ranking',
        },
        {
          label: 'All Rankings Directory',
          href: '/rankings/',
          kicker: 'Hub Slot',
          archetype: 'hub',
        },
      ],
      relatedPricing: [
        {
          label: 'All Pricing Guides Directory',
          href: '/pricing/',
          kicker: 'Hub Slot',
          archetype: 'hub',
        },
      ],
      categoryHubs: [
        {
          label: "Triss's Toolbox Editorial Home",
          href: '/',
          kicker: 'Topic Root',
          archetype: 'hub',
        },
      ],
      siblingComparisons: [
        {
          label: 'Curated Ranking Archetype',
          href: '/rankings/skeleton-ranking-sample/',
          kicker: 'Cross-Archetype',
          archetype: 'ranking',
        },
      ],
    },
  },
];

assertCleanPageCollection(SKELETON_RANKING_PAGES, 'ranking');
assertCleanPageCollection(SKELETON_PRICING_PAGES, 'pricing');
