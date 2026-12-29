/**
 * Field-agnostic UI ViewModel contracts for Triss's Toolbox pSEO Astro templates.
 *
 * IMPORTANT CONTRACT BOUNDARY:
 * - These interfaces model *page layout slots* only.
 * - They intentionally DO NOT guess or freeze raw `seo_data` v1 field names.
 *   Raw `seo_data` v1 mapping belongs exclusively in `src/lib/seo-data-adapter.ts`
 *   once the v1 contract is published in the `work` channel.
 *
 * #246 universal page rules encoded as shared constants:
 * - every numeric/price/metric datum carries `source_url` + `checked_at`
 * - `checked_at` older than 30 days flips to "Needs Review / 待复核"
 * - affiliate slots are capped at 3 per page
 * - FAQ items 3-5, curated internal links 4-6, summary ~160 chars
 */
export const BRAND_NAME = "Triss's Toolbox";
export const BRAND_SUBTITLE = 'Editorial Field Guide & Pricing Desk';

export type PageArchetype =
  | 'ranking'
  | 'pricing'
  | 'pricing-table'
  | 'provider-pricing'
  | 'model-pricing'
  | 'free-tier'
  | 'alternatives'
  | 'compare'
  | 'trust'
  | 'hub';

export type PageKind = PageArchetype | 'redirect';

/* ------------------------------------------------------------------ */
/* #246 universal compliance constants                                 */
/* ------------------------------------------------------------------ */
export const FRESHNESS_WINDOW_DAYS = 30;
export const MAX_AFFILIATE_SLOTS_PER_PAGE = 3;
export const MIN_FAQ_ITEMS = 3;
export const MAX_FAQ_ITEMS = 5;
export const MIN_INTERNAL_LINKS = 4;
export const MAX_INTERNAL_LINKS = 6;
export const SUMMARY_TARGET_CHARS = 160;
export const SUMMARY_MIN_CHARS = 120;
export const SUMMARY_MAX_CHARS = 220;
export const SPONSORED_DISCLOSURE_REL = 'sponsored nofollow noopener noreferrer';

/* ------------------------------------------------------------------ */
/* v2 (red-team hardening, 2026-12-29)                                 */
/* ------------------------------------------------------------------ */
/** Minimum number of alternatives on a page that carry first-hand measurements. */
export const MIN_VERIFIED_ALTERNATIVES = 3;
/** Every alternative must offer at least two purchase channels (never affiliate-only). */
export const MIN_PURCHASE_CHANNELS_PER_ITEM = 2;
/** Low-template-ratio gate: max share of 8-word shingles shared with sibling compare pages. */
export const MAX_TEMPLATE_SHARED_SHINGLE_RATIO = 0.5;
/** IndexNow accepts at most 10,000 URLs per POST. */
export const MAX_INDEXNOW_URLS_PER_POST = 10000;
/** 90-day cold-start rollout window. */
export const ROLLOUT_TOTAL_DAYS = 90;
/** Date the v2 keyword evidence and prices were checked (data, never build time). */
export const V2_CHECKED_AT = '2026-12-29';
/** FTC-style disclosure sentences required next to recommendations. */
export const FTC_DISCLOSURE_EN =
  'I get commissions for purchases made through links in this post.';
export const FTC_DISCLOSURE_CN =
  '本页含联盟链接，通过链接购买我们可能获得佣金，不影响测评结论';
export const PAID_LINK_LABEL = '推广链接 / paid link';
/** Phrases that are banned inside a scenario verdict (no fence-sitting). */
export const BANNED_VERDICT_PHRASES = [
  '各有千秋',
  'it depends',
  'both have their merits',
  'both are good choices',
  'depends on your needs',
  'both are great',
];

export interface AuthorRef {
  name: string;
  slug: string;
  url: string;
  role: string;
}

export interface AiDisclosure {
  /** Which parts of the page were fetched or generated automatically. */
  automated: string[];
  /** Named human who checked the page before publish. */
  reviewedBy: string;
  /** Date of the human review (YYYY-MM-DD). */
  reviewedAt: string;
  note?: string;
}

export interface ScenarioVerdict {
  /** Concrete situations where tool A is the pick. */
  chooseAWhen: string[];
  /** Concrete situations where tool B is the pick. */
  chooseBWhen: string[];
  /** One-line plain-language verdict (no fence-sitting phrases). */
  summary: string;
}

export interface CompareBenchmarkProtocol {
  promptSetId: string | null;
  promptSetUrl: string | null;
  scriptUrl: string | null;
  rawCsvUrl: string | null;
  windowStart: string | null;
  windowEnd: string | null;
  runsPerSide: number | null;
  measuredAt: string | null;
}

export interface CompareBenchmarkMetrics {
  ttftMs: number | null;
  tokensPerSec: number | null;
  errorRatePct: number | null;
  latencyP50Ms: number | null;
  latencyP95Ms: number | null;
}

export interface CompareTaskCost {
  taskLabel: string;
  taskCount: number;
  costAUsd: number | null;
  costBUsd: number | null;
  measuredAt: string | null;
  /** Placeholder id/path for a redacted billing screenshot. */
  billScreenshotSlot: string;
  billScreenshotStatus: 'pending' | 'bound';
  note: string;
}

export interface AlternativeMeasurement {
  promptSetId: string;
  windowStart: string;
  windowEnd: string;
  ttftMs: number;
  tokensPerSec: number;
  errorRatePct: number;
  latencyP50Ms: number;
  latencyP95Ms: number;
  /** True while the numbers are layout samples inside a noindex skeleton preview. */
  isSample: boolean;
}

export interface PurchaseChannel {
  label: string;
  url: string;
  kind: 'official' | 'marketplace';
}

export interface FitForPurpose {
  useCase: string;
  reason: string;
  sourceUrl: string;
}

export interface ReplacementReason {
  reason: string;
  detail: string;
  sourceUrl: string;
}

export interface SignupBillingFlow {
  cardRequired: string;
  freeQuota: string;
  cnPayment: string;
  invoice: string;
  screenshotSlot: string;
  screenshotStatus: 'pending' | 'bound';
}

export interface PriceChangeEntry {
  date: string;
  oldPrice: string;
  newPrice: string;
  sourceUrl: string;
  note?: string;
}

export interface HiddenCostFields {
  cacheBilling: string;
  batchDiscount: string;
  minimumSpend: string;
  fxTaxNote: string;
  rpmTpmLimits: string;
}

export interface MonthlyCostExample {
  workload: string;
  monthlyUsd: number | null;
  billScreenshotSlot: string;
  billScreenshotStatus: 'pending' | 'bound';
  note: string;
}

export interface KeywordEvidence {
  keyword: string;
  template: 'C' | 'A' | 'free-tier';
  route: string;
  phase: 1 | 2 | 3;
  plannedWeek: string;
  searchDemand: 'pending-google' | 'verified' | 'unknown';
  commercialIntent: 'high' | 'medium' | 'low';
  evidenceLabel: string;
  evidenceNote: string;
}

export interface DeadlineNotice {
  label: string;
  iso: string;
  note: string;
}

export interface KeywordPriceRow {
  model: string;
  statusLabel: string;
  inputPrice: string;
  outputPrice: string;
  unit: string;
  priceNote: string;
  sourceUrl: string;
  checkedAt: string;
}

export interface KeywordSeed {
  id: string;
  keyword: string;
  template: 'C' | 'A' | 'free-tier';
  route: string;
  phase: 1 | 2 | 3;
  plannedWeek: string;
  status: 'preview' | 'reserved';
  indexable: boolean;
  searchDemand: 'pending-google';
  commercialIntent: 'high' | 'medium' | 'low';
  providerName: string;
  subject: string;
  title: string;
  summary: string;
  metaDescription: string;
  statusNote: string;
  models: KeywordPriceRow[];
  priceChangeLog: PriceChangeEntry[];
  priceChangeLogStatus: 'pending' | 'bound';
  hiddenCosts: HiddenCostFields;
  monthlyCostExample: MonthlyCostExample;
  deadline: DeadlineNotice | null;
  faq: FaqSlotItem[];
  relatedLinks: InternalLinkItem[];
  sourceUrl: string;
  checkedAt: string;
  affiliateRef: AffiliateRef;
  aiDisclosure: AiDisclosure;
}

/**
 * Compliance rule:
 * `affiliate_ref` ONLY accepts `config_key | null`.
 * Plaintext URLs, query parameters, domains, secrets, or tokens are strictly rejected.
 */
export type AffiliateRef = string | null;
export const AFFILIATE_CONFIG_KEY_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const FORBIDDEN_AFFILIATE_FRAGMENTS = [
  'http://',
  'https://',
  '//',
  'www.',
  '?',
  '=',
  '&',
  '/',
  'utm_',
  'bearer ',
  'sk-',
  'ghp_',
];
export function isValidAffiliateRef(value: unknown): value is AffiliateRef {
  if (value === null) {
    return true;
  }
  if (typeof value !== 'string') {
    return false;
  }
  const trimmed = value.trim();
  if (trimmed !== value || trimmed.length === 0) {
    return false;
  }
  const lower = trimmed.toLowerCase();
  for (const frag of FORBIDDEN_AFFILIATE_FRAGMENTS) {
    if (lower.includes(frag)) {
      return false;
    }
  }
  // Reject domain-like strings containing common TLDs even if lowercase
  if (/\.(com|net|org|io|co|ai|dev|app|gg|ly|to|me|xyz|cn|global)$/i.test(lower)) {
    return false;
  }
  return AFFILIATE_CONFIG_KEY_RE.test(trimmed);
}
export function assertAffiliateRef(value: unknown, context = 'affiliate_ref'): AffiliateRef {
  if (!isValidAffiliateRef(value)) {
    throw new Error(
      `Compliance violation at ${context}: affiliate_ref must be a config_key matching ${AFFILIATE_CONFIG_KEY_RE.source} or null (plaintext URLs, domains, and tokens are forbidden).`
    );
  }
  return value;
}

export interface PlannedAffiliateSlot {
  ref: AffiliateRef;
  capped: boolean;
}

/**
 * #246 rule: at most `max` (default 3) affiliate buttons may render per page.
 * Null refs are neutral listings and never consume budget. Once the budget is
 * exhausted, later non-null refs degrade to capped neutral listings while the
 * entry itself stays listed in the same editorial position.
 */
export function planAffiliateBudget(
  refs: AffiliateRef[],
  max: number = MAX_AFFILIATE_SLOTS_PER_PAGE
): PlannedAffiliateSlot[] {
  let used = 0;
  return refs.map((ref, idx) => {
    if (ref === null) {
      return { ref: null, capped: false };
    }
    assertAffiliateRef(ref, `planAffiliateBudget[${idx}]`);
    if (used >= max) {
      return { ref: null, capped: true };
    }
    used += 1;
    return { ref, capped: false };
  });
}

/* ------------------------------------------------------------------ */
/* Shared editorial slots                                              */
/* ------------------------------------------------------------------ */
export interface BreadcrumbItem {
  label: string;
  href: string;
}
export interface InternalLinkItem {
  label: string;
  href: string;
  kicker?: string;
  archetype?: PageArchetype | 'hub';
  note?: string;
}
export interface InternalLinkSlots {
  relatedRankings: InternalLinkItem[];
  relatedPricing: InternalLinkItem[];
  categoryHubs: InternalLinkItem[];
  siblingComparisons: InternalLinkItem[];
}
export interface SlotMetric {
  label: string;
  value: string;
}
export interface FaqSlotItem {
  question: string;
  answer: string;
}

/**
 * #246 rule 1: every numeric / price / metric data structure must carry a
 * provenance stamp: `source_url` + `checked_at` (ISO date, YYYY-MM-DD).
 */
export interface DataProvenance {
  source_url: string;
  checked_at: string;
}

/**
 * #246 rule 2: every template page must expose these editorial slots.
 */
export interface PageContractBase {
  slug: string;
  isSkeletonPreview: boolean;
  kickerSlot: string;
  titleSlot: string;
  /** ~160 character editorial summary (English or bilingual slot). */
  summarySlot: string;
  metaDescriptionSlot: string;
  /** ISO date (YYYY-MM-DD) rendered as the page "Updated" stamp. */
  updatedAt: string;
  breadcrumbs: BreadcrumbItem[];
  provenance: DataProvenance;
  /** 3-5 FAQ items. */
  faqSlot: FaqSlotItem[];
  /** 4-6 curated internal links. */
  relatedLinks: InternalLinkItem[];
  /** Optional deliberate "Needs Review / 待复核" sample page. */
  isNeedsReviewExample?: boolean;
  /** v2 byline: named author (real name or stable pen name) linked to /author/<slug>/. */
  author: AuthorRef;
  /** v2: date the page was last human-verified (YYYY-MM-DD). */
  lastVerifiedAt: string;
  /** v2: explicit indexability gate (only true when first-hand evidence is bound). */
  indexable: boolean;
  /** v2: what was automated and who checked it. */
  aiDisclosure: AiDisclosure;
}

/* ------------------------------------------------------------------ */
/* Legacy archetypes (kept for backward compatibility)                 */
/* ------------------------------------------------------------------ */
export interface RankingEntrySlot {
  rank: number;
  nameSlot: string;
  badgeSlot?: string;
  summarySlot: string;
  metricsSlot: SlotMetric[];
  highlightsSlot: string[];
  cautionSlot?: string;
  affiliate_ref: AffiliateRef;
  detailLinkSlot?: InternalLinkItem;
}
export interface RankingPageViewModel extends PageContractBase {
  archetype: 'ranking';
  methodologyNoteSlot: string;
  heroAffiliateRef: AffiliateRef;
  entries: RankingEntrySlot[];
  comparisonColumnsSlot: string[];
  internalLinks: InternalLinkSlots;
}
export interface PricingTierSlot {
  tierLabelSlot: string;
  highlightSlot?: string;
  isFeatured?: boolean;
  priceDisplaySlot: string;
  billingCadenceSlot?: string;
  summarySlot: string;
  featuresSlot: string[];
  limitsSlot: string[];
  cautionSlot?: string;
  affiliate_ref: AffiliateRef;
}
export interface PricingMatrixRow {
  criterion: string;
  values: string[];
}
export interface PricingPageViewModel extends PageContractBase {
  archetype: 'pricing';
  subjectNameSlot: string;
  currencyNoteSlot: string;
  heroAffiliateRef: AffiliateRef;
  tiers: PricingTierSlot[];
  comparisonMatrixSlot: {
    headers: string[];
    rows: PricingMatrixRow[];
  };
  internalLinks: InternalLinkSlots;
}

/* ------------------------------------------------------------------ */
/* Template C — LLM API pricing master table + provider detail pages   */
/* ------------------------------------------------------------------ */
export interface PricingTableRow {
  providerSlug: string;
  providerName: string;
  modelSlot: string;
  /** Placeholder USD per 1M input tokens (skeleton preview only). */
  inputPerMillion: number;
  /** Placeholder USD per 1M output tokens (skeleton preview only). */
  outputPerMillion: number;
  contextSlot: string;
  noteSlot: string;
  provenance: DataProvenance;
  isNeedsReviewExample?: boolean;
}
export interface PricingTablePageViewModel extends PageContractBase {
  archetype: 'pricing-table';
  currencyNoteSlot: string;
  calculatorNoteSlot: string;
  calculatorDefaults: {
    inputTokens: number;
    outputTokens: number;
    callsPerMonth: number;
  };
  heroAffiliateRef: AffiliateRef;
  rows: PricingTableRow[];
}
export interface ProviderModelRow {
  modelSlot: string;
  inputPerMillion: number;
  outputPerMillion: number;
  contextSlot: string;
  noteSlot: string;
  provenance: DataProvenance;
  /** v2: visible "Verified on / 核实于 YYYY-MM-DD" stamp next to the price. */
  verifiedOn: string;
}
export interface ProviderPricingPageViewModel extends PageContractBase {
  archetype: 'provider-pricing';
  providerSlug: string;
  providerName: string;
  providerCategorySlot: string;
  currencyNoteSlot: string;
  models: ProviderModelRow[];
  highlightsSlot: string[];
  cautionSlot: string;
  heroAffiliateRef: AffiliateRef;
  secondaryAffiliateRef: AffiliateRef;
  /** v2: price change log (date, old price, new price, official source link). */
  priceChangeLog: PriceChangeEntry[];
  priceChangeLogStatus: 'pending' | 'bound';
  /** v2: cost details the vendor page usually omits. */
  hiddenCosts: HiddenCostFields;
  /** v2: real monthly bill example + redacted screenshot slot. */
  monthlyCostExample: MonthlyCostExample;
}

/* ------------------------------------------------------------------ */
/* Template B — Alternatives pages                                     */
/* ------------------------------------------------------------------ */
export type TestStatus = 'verified' | 'pending';
export interface AlternativeItemSlot {
  name: string;
  tagline: string;
  /** Mandatory #246 gap/missing-feature explanation for every alternative. */
  missing: string;
  testStatus: TestStatus;
  priceNoteSlot: string;
  provenance: DataProvenance;
  affiliate_ref: AffiliateRef;
  /** v2: why someone would replace the original tool with this candidate. */
  replacementReason: string;
  /** v2: sourced "fit for purpose" note. */
  fitForPurpose: FitForPurpose;
  /** v2: first-hand measurements; null for untested candidates. */
  measured: AlternativeMeasurement | null;
  /** v2: at least two purchase channels, never affiliate-only. */
  purchaseChannels: PurchaseChannel[];
}
export interface AlternativesPageViewModel extends PageContractBase {
  archetype: 'alternatives';
  toolName: string;
  toolCategory: string;
  methodologyNoteSlot: string;
  comparisonColumns: string[];
  alternatives: AlternativeItemSlot[];
  heroAffiliateRef: AffiliateRef;
  /** v2: explicit reasons to switch away from the original tool. */
  replacementReasons: ReplacementReason[];
  /** v2: signup + billing flow notes and screenshot slot. */
  signupBilling: SignupBillingFlow;
}

/* ------------------------------------------------------------------ */
/* Template A — Compare pages (canonical alphabetical slug)            */
/* ------------------------------------------------------------------ */
export interface ComparePriceRow {
  label: string;
  a: string;
  b: string;
  aProvenance: DataProvenance;
  bProvenance: DataProvenance;
}
export interface CompareFeatureRow {
  feature: string;
  a: string;
  b: string;
}
export interface ComparePageViewModel extends PageContractBase {
  archetype: 'compare';
  toolA: string;
  toolB: string;
  verdictSlot: string;
  priceTable: {
    headers: string[];
    rows: ComparePriceRow[];
  };
  featureMatrix: {
    headers: string[];
    rows: CompareFeatureRow[];
  };
  chinaAvailability: {
    a: string;
    b: string;
    note: string;
    aProvenance: DataProvenance;
    bProvenance: DataProvenance;
  };
  whoItsFor: {
    a: string[];
    b: string[];
  };
  heroAffiliateRef: AffiliateRef;
  aAffiliateRef: AffiliateRef;
  bAffiliateRef: AffiliateRef;
  /** v2: true only when both sides ran the same prompt set in the same window. */
  testedBoth: boolean;
  protocol: CompareBenchmarkProtocol;
  benchmarkA: CompareBenchmarkMetrics;
  benchmarkB: CompareBenchmarkMetrics;
  taskCost: CompareTaskCost;
  scenarioVerdict: ScenarioVerdict;
  /** v2: editorial note shown under the benchmark table. */
  benchmarkNoteSlot?: string;
  /** v2: editorial note shown next to the public test artifacts. */
  protocolNoteSlot?: string;
}

export type PageViewModel =
  | RankingPageViewModel
  | PricingPageViewModel
  | PricingTablePageViewModel
  | ProviderPricingPageViewModel
  | AlternativesPageViewModel
  | ComparePageViewModel;

export interface BuildManifest {
  contractStatus: 'pending_v1' | 'bound_v1';
  generatedAt: string;
  sourceBucket: 'seo_data';
  rankingPages: RankingPageViewModel[];
  pricingPages: PricingPageViewModel[];
  providerPages?: ProviderPricingPageViewModel[];
  alternativesPages?: AlternativesPageViewModel[];
  comparePages?: ComparePageViewModel[];
  batchPlan?: {
    providers: number;
    alternatives: number;
    compare: number;
    keywordSeeds?: number;
    phases?: Record<string, number>;
  };
}
