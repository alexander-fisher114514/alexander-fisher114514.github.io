/**
 * #246 Template B (alternatives) and Template A (compare) skeleton fixtures,
 * upgraded for v2 red-team hardening (2026-12-29).
 *
 * Template B additions:
 * - explicit replacement reasons with a source link per reason
 * - at least 3 verified candidates per page, each with first-hand measurement
 *   fields (sample numbers inside this noindex preview, flagged `isSample`)
 * - every candidate carries a sourced "fit for purpose" note and at least two
 *   purchase channels (never affiliate-only)
 * - signup and billing flow fields (card required, free quota, CN payment,
 *   invoice) with a redacted screenshot slot
 *
 * Template A additions:
 * - `testedBoth` gate: a compare page may only leave noindex when both sides
 *   ran the same prompt set in the same window
 * - benchmark protocol, per-side metrics (TTFT, tokens/s, error rate, p50/p95),
 *   task cost with a redacted bill screenshot slot, and a scenario verdict
 *   (no fence-sitting phrases)
 * - every page keeps a distinct article body so the template-similarity gate
 *   stays under MAX_TEMPLATE_SHARED_SHINGLE_RATIO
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
/* Template B — Alternatives                                           */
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
    tagline: 'Open-weight reasoning models with a compact rate card',
    missing:
      'Missing: no native OpenAI-compatible chat endpoint, so existing OpenAI SDK calls need an adapter layer.',
    testStatus: 'verified',
    priceNoteSlot: 'Rate slot: see source link (sample)',
    sourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
    affiliate_ref: 'slot_secondary_partner',
    replacementReason:
      'Swap away from OpenAI when the bill is dominated by short reasoning calls and you can tolerate an adapter in front of the client.',
    fitForPurpose: {
      useCase: 'Batch classification and short reasoning prompts behind an internal adapter',
      reason:
        'The vendor documents a per-token rate card for both a chat and a reasoner model, which keeps a high-volume classification job easy to forecast.',
      sourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
    },
    measured: sampleMetrics(410, 62.4, 0.4, 690, 1420),
    purchaseChannels: [
      official('DeepSeek platform signup', 'https://platform.deepseek.com/'),
      official('DeepSeek API pricing and docs', 'https://api-docs.deepseek.com/quick_start/pricing'),
    ],
  },
  {
    name: 'Anthropic Claude API',
    tagline: 'Long-document assistant API with a text-first surface',
    missing:
      'Missing: no native OpenAI-compatible chat endpoint, so existing OpenAI SDK calls need an adapter layer.',
    testStatus: 'verified',
    priceNoteSlot: 'Rate slot: see source link (sample)',
    sourceUrl: 'https://www.anthropic.com/pricing',
    affiliate_ref: 'slot_primary_partner',
    replacementReason:
      'Swap away from OpenAI when the workload is long-document review and you want a text-first API with a smaller model list to govern.',
    fitForPurpose: {
      useCase: 'Contract and research-paper review where the whole document stays in one request',
      reason:
        'The vendor pricing page lists a separate input and output rate per model with a large context window, so document review can be costed per file.',
      sourceUrl: 'https://www.anthropic.com/pricing',
    },
    measured: sampleMetrics(520, 54.1, 0.2, 880, 1760),
    purchaseChannels: [
      official('Anthropic API pricing', 'https://www.anthropic.com/pricing'),
      marketplace('Amazon Bedrock model catalogue', 'https://aws.amazon.com/marketplace'),
    ],
  },
  {
    name: 'Google Gemini API',
    tagline: 'Multimodal model API with a generous context slot',
    missing:
      'Missing: model naming and quota units differ from OpenAI, so cost forecasts need a separate rate table.',
    testStatus: 'verified',
    priceNoteSlot: 'Rate slot: see source link (sample)',
    sourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    affiliate_ref: 'slot_secondary_partner',
    replacementReason:
      'Swap away from OpenAI when prompts mix images or audio with text, because the input rate covers all three modalities on one endpoint.',
    fitForPurpose: {
      useCase: 'Mixed image, audio and text prompts in a support triage flow',
      reason:
        'The official pricing page lists per-modality input rates next to the text rate, which makes a multimodal triage step easier to budget.',
      sourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    },
    measured: sampleMetrics(360, 78.9, 0.6, 610, 1310),
    purchaseChannels: [
      official('Google AI Studio and Gemini API pricing', 'https://ai.google.dev/gemini-api/docs/pricing'),
      marketplace('Google Cloud Marketplace', 'https://cloud.google.com/marketplace'),
    ],
  },
  {
    name: 'Mistral AI API',
    tagline: 'European open-weight model API with small and large tiers',
    missing:
      'Missing (pending test): function-calling parity and fine-tuning availability vary by tier and still need a hands-on check.',
    testStatus: 'pending',
    priceNoteSlot: 'Rate slot: see source link (placeholder)',
    sourceUrl: 'https://mistral.ai/pricing',
    affiliate_ref: 'slot_primary_partner',
    replacementReason:
      'Consider a swap when data residency inside the EU matters more than the size of the hosted model catalogue.',
    fitForPurpose: {
      useCase: 'EU-hosted chat workloads with a small and a large model tier',
      reason:
        'The vendor pricing page splits small and large tiers with a per-token rate, which suits teams that only need two sizes.',
      sourceUrl: 'https://mistral.ai/pricing',
    },
    measured: null,
    purchaseChannels: [
      official('Mistral pricing', 'https://mistral.ai/pricing'),
      official('Mistral console', 'https://console.mistral.ai/'),
    ],
  },
  {
    name: 'Groq API',
    tagline: 'Low-latency inference endpoints for hosted open models',
    missing:
      'Missing (pending test): the hosted model catalogue is narrower and fine-tuning options are limited in this preview.',
    testStatus: 'pending',
    priceNoteSlot: 'Rate slot: see source link (placeholder)',
    sourceUrl: 'https://groq.com/pricing',
    affiliate_ref: 'slot_secondary_partner',
    replacementReason:
      'Consider a swap when first-token latency on open-weight models is the bottleneck and the catalogue breadth does not matter.',
    fitForPurpose: {
      useCase: 'Interactive chat where the first token must arrive quickly',
      reason:
        'The vendor markets low-latency inference on hosted open models and publishes a short model list with per-token rates.',
      sourceUrl: 'https://groq.com/pricing',
    },
    measured: null,
    purchaseChannels: [
      official('Groq pricing', 'https://groq.com/pricing'),
      official('Groq console', 'https://console.groq.com/'),
    ],
  },
  {
    name: 'Cohere API',
    tagline: 'Enterprise search and generation endpoints',
    missing:
      'Missing (pending test): no image or audio modality rows in the previewed model list; text-first coverage only.',
    testStatus: 'pending',
    priceNoteSlot: 'Rate slot: see source link (placeholder)',
    sourceUrl: 'https://cohere.com/pricing',
    affiliate_ref: null,
    replacementReason:
      'Consider a swap when retrieval and reranking sit inside the same vendor contract as generation.',
    fitForPurpose: {
      useCase: 'Enterprise search with a rerank step before generation',
      reason:
        'The pricing page lists a rerank model next to the command model, so search and generation can share one vendor agreement.',
      sourceUrl: 'https://cohere.com/pricing',
    },
    measured: null,
    purchaseChannels: [
      official('Cohere pricing', 'https://cohere.com/pricing'),
      official('Cohere dashboard', 'https://dashboard.cohere.com/'),
    ],
  },
  {
    name: 'Together AI',
    tagline: 'Open-weight model hosting with serverless endpoints',
    missing:
      'Missing (pending test): open-weight hosting means output quality varies by checkpoint and no unified eval sheet is bound yet.',
    testStatus: 'pending',
    priceNoteSlot: 'Rate slot: see source link (placeholder)',
    sourceUrl: 'https://www.together.ai/pricing',
    affiliate_ref: 'slot_primary_partner',
    replacementReason:
      'Consider a swap when you want to pick the open-weight checkpoint yourself instead of using a closed flagship model.',
    fitForPurpose: {
      useCase: 'Self-selected open-weight checkpoints behind a serverless endpoint',
      reason:
        'The vendor pricing page lists serverless and dedicated rates side by side, which fits teams that may move a model in-house later.',
      sourceUrl: 'https://www.together.ai/pricing',
    },
    measured: null,
    purchaseChannels: [
      official('Together AI pricing', 'https://www.together.ai/pricing'),
      official('Together AI API console', 'https://api.together.xyz/'),
    ],
  },
];

const JASPER_ALTERNATIVES_SEED: AlternativeSeed[] = [
  {
    name: 'ChatGPT',
    tagline: 'General assistant with light brand-voice presets',
    missing:
      'Missing: brand voice controls are lighter and the review workflow needs external tooling.',
    testStatus: 'verified',
    priceNoteSlot: 'Rate slot: see source link (sample)',
    sourceUrl: 'https://openai.com/chatgpt/pricing/',
    affiliate_ref: 'slot_primary_partner',
    replacementReason:
      'Swap away from Jasper when the team already drafts in a general assistant and does not need a dedicated campaign calendar.',
    fitForPurpose: {
      useCase: 'Ad-hoc blog drafts and rewrite passes by a small content team',
      reason:
        'The vendor pricing page lists consumer and team plans with a chat surface, which suits teams that draft occasionally instead of daily.',
      sourceUrl: 'https://openai.com/chatgpt/pricing/',
    },
    measured: sampleMetrics(640, 71.2, 0.3, 980, 1890),
    purchaseChannels: [
      official('ChatGPT plans', 'https://openai.com/chatgpt/pricing/'),
      official('ChatGPT app', 'https://chatgpt.com/'),
    ],
  },
  {
    name: 'Copy.ai',
    tagline: 'Workflow-first copy generation for marketing teams',
    missing:
      'Missing: campaign workflow depth differs from Jasper; long-form SEO briefs need manual templates.',
    testStatus: 'verified',
    priceNoteSlot: 'Rate slot: see source link (sample)',
    sourceUrl: 'https://www.copy.ai/pricing',
    affiliate_ref: 'slot_primary_partner',
    replacementReason:
      'Swap away from Jasper when the job is short marketing copy inside a repeatable workflow rather than long brand-voiced articles.',
    fitForPurpose: {
      useCase: 'Short ad and landing-page copy produced from a fixed brief',
      reason:
        'The vendor pricing page presents workflow-based plans, which matches teams that run the same short-copy workflow each week.',
      sourceUrl: 'https://www.copy.ai/pricing',
    },
    measured: sampleMetrics(590, 66.8, 0.5, 910, 1710),
    purchaseChannels: [
      official('Copy.ai pricing', 'https://www.copy.ai/pricing'),
      official('Copy.ai app', 'https://app.copy.ai/'),
    ],
  },
  {
    name: 'Claude',
    tagline: 'Long-document writing assistant with a calm editor surface',
    missing:
      'Missing: no built-in marketing campaign templates; prompt scaffolding is required before team use.',
    testStatus: 'verified',
    priceNoteSlot: 'Rate slot: see source link (sample)',
    sourceUrl: 'https://www.anthropic.com/pricing',
    affiliate_ref: 'slot_secondary_partner',
    replacementReason:
      'Swap away from Jasper when long-form drafts and editing passes matter more than campaign templates.',
    fitForPurpose: {
      useCase: 'Long-form articles and editing passes with a large reading window',
      reason:
        'The vendor pricing page lists consumer plans and a separate API rate card, which fits teams that draft long documents and review them in one thread.',
      sourceUrl: 'https://www.anthropic.com/pricing',
    },
    measured: sampleMetrics(560, 58.3, 0.2, 870, 1620),
    purchaseChannels: [
      official('Claude plans', 'https://claude.ai/upgrade'),
      official('Anthropic pricing', 'https://www.anthropic.com/pricing'),
    ],
  },
  {
    name: 'Grammarly',
    tagline: 'Editing-first assistant with tone and clarity checks',
    missing:
      'Missing (pending test): editing-first workflow with limited campaign generation coverage in this preview.',
    testStatus: 'pending',
    priceNoteSlot: 'Rate slot: see source link (placeholder)',
    sourceUrl: 'https://www.grammarly.com/plans',
    affiliate_ref: 'slot_secondary_partner',
    replacementReason:
      'Consider a swap when the bottleneck is proofreading and tone consistency, not first-draft generation.',
    fitForPurpose: {
      useCase: 'Editing and tone checks on drafts written elsewhere',
      reason:
        'The plans page centres on editing, clarity and tone rather than generation, which fits a review-only workflow.',
      sourceUrl: 'https://www.grammarly.com/plans',
    },
    measured: null,
    purchaseChannels: [
      official('Grammarly plans', 'https://www.grammarly.com/plans'),
      official('Grammarly account', 'https://account.grammarly.com/'),
    ],
  },
  {
    name: 'Notion AI',
    tagline: 'Document-native assistant inside a workspace wiki',
    missing:
      'Missing (pending test): copy output stays tied to documents, with no standalone campaign calendar.',
    testStatus: 'pending',
    priceNoteSlot: 'Rate slot: see source link (placeholder)',
    sourceUrl: 'https://www.notion.com/pricing',
    affiliate_ref: null,
    replacementReason:
      'Consider a swap when the content calendar already lives in a workspace wiki and copy should stay next to the brief.',
    fitForPurpose: {
      useCase: 'Drafting inside the same workspace where the content calendar lives',
      reason:
        'The vendor pricing page bundles the assistant with workspace plans, so drafts and briefs stay in one document store.',
      sourceUrl: 'https://www.notion.com/pricing',
    },
    measured: null,
    purchaseChannels: [
      official('Notion pricing', 'https://www.notion.com/pricing'),
      official('Notion AI product page', 'https://www.notion.com/product/ai'),
    ],
  },
  {
    name: 'Writesonic',
    tagline: 'Template-led copy generation across channels',
    missing:
      'Missing (pending test): template quality varies by language and localization review is still pending.',
    testStatus: 'pending',
    priceNoteSlot: 'Rate slot: see source link (placeholder)',
    sourceUrl: 'https://writesonic.com/pricing',
    affiliate_ref: 'slot_primary_partner',
    replacementReason:
      'Consider a swap when a template library per channel matters more than a single brand voice across long documents.',
    fitForPurpose: {
      useCase: 'Channel-specific templates for social, email and product copy',
      reason:
        'The pricing page groups plans around template-led generation, which suits teams that produce many short channel-specific pieces.',
      sourceUrl: 'https://writesonic.com/pricing',
    },
    measured: null,
    purchaseChannels: [
      official('Writesonic pricing', 'https://writesonic.com/pricing'),
      official('Writesonic app', 'https://app.writesonic.com/'),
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
      question: `Why does every ${config.toolName} alternative include a missing field?`,
      answer:
        'The missing field records the gap or absent capability that stops an alternative from being a like-for-like swap. An entry without a gap note is not allowed on this template.',
    },
    {
      question: 'How is the alternatives list ordered?',
      answer:
        'Verified entries sort first and untested entries follow with an Unverified / Pending Test label. Partner status never changes the order, and entries without a partner key stay listed in place.',
    },
    {
      question: `How many ${config.toolName} alternatives carry first-hand measurements?`,
      answer:
        'At least three candidates on this page carry TTFT, tokens per second, error rate and p50/p95 latency fields. The numbers shown here are sample values inside a noindex preview and are labelled as samples until a real test run is bound.',
    },
    {
      question: 'Can I buy a listed alternative somewhere other than a partner link?',
      answer:
        'Yes. Every candidate lists at least two purchase channels, at least one of which is the vendor official signup or pricing page with no affiliate tracking.',
    },
  ];
  const relatedLinks: InternalLinkItem[] = [
    { label: 'All Alternatives Guides', href: '/alternatives/', kicker: 'Hub', archetype: 'hub' },
    {
      label: `${config.otherTool} Alternatives`,
      href: `/alternatives/${config.otherSlug}/`,
      kicker: 'Sibling Guide',
      archetype: 'alternatives',
    },
    {
      label: 'LLM API Pricing Master Table',
      href: '/pricing/llm-api/',
      kicker: 'Master Table',
      archetype: 'pricing-table',
    },
    {
      label: 'ChatGPT vs Claude Comparison',
      href: '/compare/chatgpt-vs-claude/',
      kicker: 'Head-to-Head',
      archetype: 'compare',
    },
    { label: 'All Pricing Guides', href: '/pricing/', kicker: 'Pricing Hub', archetype: 'hub' },
  ];

  return {
    archetype: 'alternatives',
    slug: config.slug,
    isSkeletonPreview: true,
    kickerSlot: 'TEMPLATE B · ALTERNATIVES · SKELETON PREVIEW',
    titleSlot: config.title,
    summarySlot: config.summary,
    metaDescriptionSlot: config.metaDescription,
    updatedAt: TEMPLATE_UPDATED_AT,
    author: DEFAULT_AUTHOR,
    lastVerifiedAt: TEMPLATE_UPDATED_AT,
    indexable: false,
    aiDisclosure: SITE_AI_DISCLOSURE,
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: 'Alternatives', href: '/alternatives/' },
      { label: config.toolName, href: `/alternatives/${config.slug}/` },
    ],
    provenance: provenance(config.pageSourceUrl),
    faqSlot,
    relatedLinks,
    toolName: config.toolName,
    toolCategory: config.toolCategory,
    methodologyNoteSlot:
      'Every entry must carry a missing gap note. Verified entries sort first; untested entries are labelled Unverified / Pending Test. Partner slots are capped at three per page and never change the order.',
    comparisonColumns: ['Alternative', 'Test status', 'Missing gap', 'Price note'],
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
    toolCategory: 'AI API & model access',
    title: 'OpenAI Alternatives (Skeleton Preview): 7 Options With Documented Gaps',
    summary:
      'Skeleton alternatives page for OpenAI: seven candidate APIs ranked with a mandatory missing-gap note, verified-first status order, source links and capped partner slots.',
    metaDescription:
      'Skeleton alternatives page for OpenAI with seven entries, a mandatory missing gap field per item, verified-first ordering and capped partner slots.',
    seed: OPENAI_ALTERNATIVES_SEED,
    otherSlug: 'jasper',
    otherTool: 'Jasper',
    pageSourceUrl: 'https://openai.com/api/pricing/',
    replacementReasons: [
      {
        reason: 'Rate card complexity',
        detail:
          'OpenAI bills several model families on one account, and teams that only call one small reasoning model end up comparing more rows than they use.',
        sourceUrl: 'https://openai.com/api/pricing/',
      },
      {
        reason: 'Rate limits per tier',
        detail:
          'Throughput limits move with the account tier, so a team that hits a cap has to step up a tier rather than buy extra capacity on the same plan.',
        sourceUrl: 'https://platform.openai.com/docs/guides/rate-limits',
      },
      {
        reason: 'Regional availability and payment',
        detail:
          'Direct access, accepted payment methods and invoicing differ by region, which is the first thing to check before migrating a workload.',
        sourceUrl: 'https://openai.com/api/pricing/',
      },
    ],
    signupBilling: {
      cardRequired:
        'Pending a hands-on signup check: the official page does not state whether a card is required before the first API call.',
      freeQuota:
        'Pending a hands-on signup check: free trial credits change over time and are not printed on the pricing page.',
      cnPayment:
        'Pending a hands-on signup check: mainland China payment methods are not listed on the official pricing page.',
      invoice:
        'Pending a hands-on signup check: invoice and VAT options are not described on the public pricing page.',
      screenshotSlot: 'signup-billing-screenshot-pending',
      screenshotStatus: 'pending',
    },
  }),
  buildAlternativesPage({
    slug: 'jasper',
    toolName: 'Jasper',
    toolCategory: 'AI writing & marketing copy',
    title: 'Jasper Alternatives (Skeleton Preview): 6 Options With Documented Gaps',
    summary:
      'Skeleton alternatives page for Jasper: six candidate writing tools ranked with a mandatory missing-gap note, verified-first status order, source links and capped partner slots.',
    metaDescription:
      'Skeleton alternatives page for Jasper with six entries, a mandatory missing gap field per item, verified-first ordering and capped partner slots.',
    seed: JASPER_ALTERNATIVES_SEED,
    otherSlug: 'openai',
    otherTool: 'OpenAI',
    pageSourceUrl: 'https://www.jasper.ai/pricing',
    replacementReasons: [
      {
        reason: 'Seat-based pricing',
        detail:
          'Jasper charges per seat on its team plans, so a small team that only needs occasional drafts pays for seats that sit idle most of the week.',
        sourceUrl: 'https://www.jasper.ai/pricing',
      },
      {
        reason: 'Workflow lock-in',
        detail:
          'Campaign templates and brand voice live inside the product, so moving drafts out means rebuilding the brief structure elsewhere.',
        sourceUrl: 'https://www.jasper.ai/pricing',
      },
      {
        reason: 'Regional payment and invoicing',
        detail:
          'Local payment methods and invoice options differ by region and are not listed on the public pricing page.',
        sourceUrl: 'https://www.jasper.ai/pricing',
      },
    ],
    signupBilling: {
      cardRequired:
        'Pending a hands-on signup check: the trial page does not state whether a card is required up front.',
      freeQuota:
        'Pending a hands-on signup check: trial word limits change and are not printed on the pricing page.',
      cnPayment:
        'Pending a hands-on signup check: mainland China payment methods are not listed on the official pricing page.',
      invoice:
        'Pending a hands-on signup check: invoice and VAT options are not described on the public pricing page.',
      screenshotSlot: 'signup-billing-screenshot-pending',
      screenshotStatus: 'pending',
    },
  }),
];

/* ------------------------------------------------------------------ */
/* Template A — Compare                                                */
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
    titleLead: 'Verdict, Pricing & China Availability',
    summary:
      'Skeleton comparison of ChatGPT and Claude: scenario verdict, price table, feature matrix, China availability notes, who-it-is-for lists and a short FAQ with source stamps.',
    verdict:
      'No side-by-side run exists for ChatGPT against Claude yet, so this page does not name an overall winner. The rows below split the decision by buyer profile instead: one vendor for chat plus API, or a text-first workspace built around long documents.',
    scenarioVerdict: {
      chooseAWhen: [
        'You want the consumer chat plan and the developer API from one vendor so a single account covers both bills.',
        'Your team relies on the app directory inside the chat product rather than on a separate stack of tools.',
        'You are already on a ChatGPT plan and moving would mean rebuilding saved prompts and shared workspaces.',
      ],
      chooseBWhen: [
        'Your work is long-document review: contracts, papers and code files that need a large reading window.',
        'You want a text-first assistant without an app marketplace, and a smaller surface for IT to govern.',
        'Your team writes long drafts and wants an editor surface that stays out of the way of the document.',
      ],
      summary:
        'Pick ChatGPT when one vendor must cover chat and API plus an app directory; pick Claude when the job is long-document review in a text-first workspace.',
    },
    chinaA:
      'ChatGPT: direct availability, accepted payment methods and latency from mainland China are pending a regional check; no access claim is made here.',
    chinaB:
      'Claude: direct availability, accepted payment methods and latency from mainland China are pending a regional check; no access claim is made here.',
    chinaNote:
      'Both rows stay pending until a regional check is logged with a date. This preview makes no claim that either product can be used from mainland China.',
    whoA: [
      'Teams that want one account across chat, files and API access',
      'Buyers who value a broad app and integration directory',
    ],
    whoB: [
      'Teams that review long documents and code in one thread',
      'Buyers who prefer a smaller, text-first tool set',
    ],
    priceRows: [
      {
        label: 'Consumer plan, monthly',
        a: 'ChatGPT Plus price: pending a fresh check on the OpenAI pricing page',
        b: 'Claude Pro price: pending a fresh check on the Anthropic pricing page',
      },
      {
        label: 'Team plan, per seat / month',
        a: 'ChatGPT Team seat price: pending a fresh check',
        b: 'Claude Team seat price: pending a fresh check',
      },
      {
        label: 'API input, per 1M tokens',
        a: 'OpenAI flagship text model input rate: pending a fresh check',
        b: 'Anthropic flagship text model input rate: pending a fresh check',
      },
    ],
    featureRows: [
      {
        feature: 'Free tier',
        a: 'Free plan listed on the OpenAI pricing page; message cap not tested here',
        b: 'Free plan listed on the Anthropic pricing page; message cap not tested here',
      },
      {
        feature: 'Context window',
        a: 'Flagship text model window not re-checked for this build',
        b: 'Flagship text model window not re-checked for this build',
      },
      {
        feature: 'File and image input',
        a: 'File upload and image input listed in the ChatGPT product',
        b: 'File upload and image input listed in the Claude product',
      },
      {
        feature: 'Team admin controls',
        a: 'ChatGPT team admin console listed; seat controls pending a check',
        b: 'Claude team admin console listed; seat controls pending a check',
      },
      {
        feature: 'API access',
        a: 'Separate OpenAI API account billed per token',
        b: 'Separate Anthropic API account billed per token',
      },
    ],
    faq: [
      {
        question: 'Which should I pick, ChatGPT or Claude?',
        answer:
          'The scenario verdict above picks sides by buyer profile: ChatGPT for one vendor covering chat and API with an app directory, Claude for long-document review in a text-first workspace. No benchmark run backs an overall ranking yet.',
      },
      {
        question: 'Is the ChatGPT vs Claude price table verified?',
        answer:
          'No. Every price row on this preview is a pending slot with source_url and checked_at provenance. Rows older than thirty days flip to Needs Review / 待复核.',
      },
      {
        question: 'Can I use ChatGPT or Claude from mainland China?',
        answer:
          'The China availability rows for both ChatGPT and Claude are pending a regional check. No direct access, mirror or payment claim is made on this page.',
      },
      {
        question: 'Why is the URL /compare/chatgpt-vs-claude/?',
        answer:
          'Compare URLs sort tool names alphabetically, so /compare/chatgpt-vs-claude/ is canonical and the reverse order /compare/claude-vs-chatgpt/ returns a 301 redirect here.',
      },
      {
        question: 'Do affiliate slots change this ChatGPT vs Claude verdict?',
        answer:
          'No. The scenario verdict and feature rows stay independent of partner slots. Buttons are capped at three per page with rel="sponsored nofollow noopener noreferrer" and a 推广 / Sponsored Disclosure at the top.',
      },
    ],
    benchmarkNote:
      'A side-by-side run for ChatGPT and Claude has not been executed, so every metric cell reads Pending test rather than a number.',
    protocolNote:
      'The prompt set, test script and raw CSV links stay empty until one run covers both ChatGPT and Claude in the same window.',
    taskLabel: 'One-week chat workload: 400 short support replies per side',
    taskNote:
      'Task cost is pending: no invoice has been collected for this ChatGPT and Claude workload, so the bill screenshot slot stays empty.',
    sibling: { label: 'Claude vs Gemini Comparison', href: '/compare/claude-vs-gemini/' },
  },
  {
    toolA: 'Claude',
    toolB: 'Gemini',
    aSourceUrl: 'https://www.anthropic.com/pricing',
    bSourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    titleLead: 'Verdict, Pricing & Multimodal Fit',
    summary:
      'Skeleton comparison of Claude and Gemini: scenario verdict, price table, feature matrix, China availability notes, who-it-is-for lists and a short FAQ with source stamps.',
    verdict:
      'Claude against Gemini has no shared test run in this preview, so no overall ranking is issued. What the official pages do settle is the shape of each product: Claude is sold as a text-first assistant, while Gemini is sold with image and audio input next to text.',
    scenarioVerdict: {
      chooseAWhen: [
        'You review long documents and want the reading window to be the main feature rather than a side tab.',
        'You want a short plan list that can be compared without a sales call.',
        'You already call the Anthropic API and want the chat product and the API key under one account.',
      ],
      chooseBWhen: [
        'You mix images, audio and text in one prompt and want the model to accept all three.',
        'You work inside Google Workspace and want the assistant next to Docs, Sheets and Gmail.',
        'You want a free consumer entry point to test prompts before paying for a higher tier.',
      ],
      summary:
        'Pick Claude for long-document review in a text-first surface; pick Gemini when prompts mix image, audio and text or the team already works inside Google Workspace.',
    },
    chinaA:
      'Claude: mainland China availability is unverified here; payment methods and latency rows stay empty until a regional check is logged.',
    chinaB:
      'Gemini: mainland China availability is unverified here; payment methods and latency rows stay empty until a regional check is logged.',
    chinaNote:
      'Neither row is a regional recommendation. A dated regional check is required before either Claude or Gemini availability can be stated.',
    whoA: [
      'Teams that need long-document reasoning and review',
      'Buyers who prefer a text-first assistant surface',
    ],
    whoB: [
      'Teams that mix image, audio and text inputs in one prompt',
      'Buyers who already pay for Google Workspace seats',
    ],
    priceRows: [
      {
        label: 'Consumer plan, monthly',
        a: 'Claude Pro monthly price: pending a fresh check on the Anthropic page',
        b: 'Google AI Pro monthly price: pending a fresh check on the Gemini page',
      },
      {
        label: 'Team plan, per seat / month',
        a: 'Claude Team seat price: pending a fresh check',
        b: 'Gemini for Workspace seat price: pending a fresh check',
      },
      {
        label: 'API input, per 1M tokens',
        a: 'Anthropic flagship input rate: pending a fresh check',
        b: 'Gemini pro tier input rate: pending a fresh check',
      },
    ],
    featureRows: [
      {
        feature: 'Free tier',
        a: 'Claude free plan listed; daily message cap not tested here',
        b: 'Gemini free tier listed for the API; quota units differ from Claude',
      },
      {
        feature: 'Context window',
        a: 'Long reading window on the Claude flagship; figure not re-checked',
        b: 'Large context on the Gemini pro tier; figure not re-checked',
      },
      {
        feature: 'Image and audio input',
        a: 'Image upload listed in Claude; audio not listed on the pricing page',
        b: 'Image, audio and video input listed for Gemini models',
      },
      {
        feature: 'Workspace integration',
        a: 'No office suite bundle listed on the Anthropic pricing page',
        b: 'Workspace add-on listed next to Gemini plans',
      },
      {
        feature: 'API access',
        a: 'Anthropic API key separate from the Claude chat plan',
        b: 'Gemini API key issued through Google AI Studio',
      },
    ],
    faq: [
      {
        question: 'Which should I pick, Claude or Gemini?',
        answer:
          'Claude fits long-document review in a text-first workspace; Gemini fits prompts that mix image, audio and text, or a team already inside Google Workspace. That split comes from the published product pages, not from a benchmark.',
      },
      {
        question: 'Are the Claude and Gemini prices on this page live?',
        answer:
          'No. The Claude vs Gemini price rows are pending slots stamped with source_url and checked_at. A row older than thirty days flips to Needs Review / 待复核.',
      },
      {
        question: 'Can I reach Claude or Gemini from mainland China?',
        answer:
          'Both China availability rows are unverified. This page records no access, mirror or payment claim for Claude or Gemini until a dated regional check exists.',
      },
      {
        question: 'Why is the URL /compare/claude-vs-gemini/?',
        answer:
          'Alphabetical order makes /compare/claude-vs-gemini/ the canonical URL; /compare/gemini-vs-claude/ is a 301 redirect to this page.',
      },
      {
        question: 'Does a partner link decide Claude vs Gemini here?',
        answer:
          'No. Partner slots never move a row or rewrite the scenario verdict; at most three buttons render, each with rel="sponsored nofollow noopener noreferrer".',
      },
    ],
    benchmarkNote:
      'Claude and Gemini have not been run on one prompt set, so TTFT, throughput and latency cells stay Pending test.',
    protocolNote:
      'Protocol artifacts for the Claude vs Gemini pair are not published yet: prompt set id, script link and raw CSV are all empty.',
    taskLabel: 'Mixed-modality triage: 250 tickets with one screenshot each',
    taskNote:
      'Cost for the Claude vs Gemini triage task is pending; the redacted bill screenshot slot stays empty until an invoice exists.',
    sibling: { label: 'ChatGPT vs Claude Comparison', href: '/compare/chatgpt-vs-claude/' },
  },
  {
    toolA: 'Alibaba Cloud',
    toolB: 'Tencent Cloud',
    aSourceUrl: 'https://www.alibabacloud.com/help/en/model-studio/model-pricing',
    bSourceUrl: 'https://www.tencentcloud.com/document/product/1300/78937',
    titleLead: 'DeepSeek V4 Pro Price, Peak vs Off-Peak',
    summary:
      'Both clouds list DeepSeek-V4-Pro-0813 at $1.32 / $3.96 per 1M tokens at peak and $0.66 / $1.98 off-peak. The older undated deepseek-v4-pro costs $2.40 / $4.80 on Alibaba Cloud and $1.74 / $3.48 on Tencent Cloud.',
    verdict:
      'On the dated DeepSeek-V4-Pro-0813 model the two clouds print the same list price, so the choice turns on the model name and the console. Tencent Cloud is cheaper on the undated deepseek-v4-pro id, and Alibaba Cloud publishes its rate card in USD on the international site.',
    scenarioVerdict: {
      chooseAWhen: [
        'You bill in USD from outside mainland China and want the international Model Studio console and invoice.',
        'You call the dated deepseek-v4-pro-0813 id and want the same peak and off-peak list as the other cloud.',
        'You already run other workloads on Alibaba Cloud and want model billing on one account.',
      ],
      chooseBWhen: [
        'Your integration still calls the undated deepseek-v4-pro id, listed at $1.74 / $3.48 per 1M tokens on Tencent Cloud.',
        'You want Tencent Hunyuan Hy4 at $0.834 / $2.501 per 1M tokens while the half-price window runs to 2026-12-31.',
        'You can schedule batch jobs inside the off-peak window and want the $0.66 / $1.98 rate on the 0813 model.',
      ],
      summary:
        'Pick Alibaba Cloud for USD billing on the international console and the dated 0813 id; pick Tencent Cloud when the code is pinned to the undated deepseek-v4-pro id at $1.74 / $3.48 per 1M tokens.',
    },
    chinaA:
      'Alibaba Cloud Model Studio: the international console publishes USD rates for deepseek-v4-pro-0813. Mainland console pricing and payment rows were not checked for this build.',
    chinaB:
      'Tencent Cloud: the international documentation lists USD rates and a Beijing-time off-peak window. Mainland console pricing and invoicing were not checked for this build.',
    chinaNote:
      'Both clouds sell from mainland China; this page only compares the English-language international rate cards that were opened on 2026-12-29.',
    whoA: [
      'Teams already running compute or storage on Alibaba Cloud',
      'Buyers who need a dated model id for a long-lived integration',
    ],
    whoB: [
      'Teams with code pinned to the undated deepseek-v4-pro id',
      'Buyers who also want Tencent Hunyuan Hy4 on the same account',
    ],
    priceRows: [
      {
        label: 'DeepSeek-V4-Pro-0813 input, per 1M tokens (peak)',
        a: '$1.32 on Alibaba Cloud Model Studio',
        b: '$1.32 on Tencent Cloud',
      },
      {
        label: 'DeepSeek-V4-Pro-0813 output, per 1M tokens (peak)',
        a: '$3.96 on Alibaba Cloud Model Studio',
        b: '$3.96 on Tencent Cloud',
      },
      {
        label: 'Undated deepseek-v4-pro input, per 1M tokens',
        a: '$2.40 on Alibaba Cloud',
        b: '$1.74 on Tencent Cloud',
      },
    ],
    featureRows: [
      {
        feature: 'Peak / off-peak pricing',
        a: 'Alibaba Cloud lists one rate for the dated model in the help page summary',
        b: 'Tencent Cloud splits peak $1.32 / $3.96 and off-peak $0.66 / $1.98',
      },
      {
        feature: 'Undated model id',
        a: 'deepseek-v4-pro still listed at $2.40 / $4.80',
        b: 'deepseek-v4-pro still listed at $1.74 / $3.48',
      },
      {
        feature: 'Promo window',
        a: 'No dated promo for DeepSeek V4 Pro on the help page opened here',
        b: 'Hunyuan Hy4 half-price window ends 2026-12-31 23:59:59 Beijing time',
      },
      {
        feature: 'Documentation date',
        a: 'Model Studio pricing help page, summary level, opened 2026-12-29',
        b: 'Tencent Cloud pricing document updated 2026-12-24, opened 2026-12-29',
      },
      {
        feature: 'Billing currency',
        a: 'USD on the international Model Studio page',
        b: 'USD on the international Tencent Cloud document',
      },
    ],
    faq: [
      {
        question: 'Which cloud is cheaper for DeepSeek V4 Pro?',
        answer:
          'For the dated deepseek-v4-pro-0813 id both clouds list $1.32 / $3.96 per 1M tokens at peak and $0.66 / $1.98 off-peak. For the undated deepseek-v4-pro id Tencent Cloud lists $1.74 / $3.48 against $2.40 / $4.80 on Alibaba Cloud.',
      },
      {
        question: 'Why does a Tencent promo page show $0.435 / $0.87?',
        answer:
          'That figure appears on a Tencent campaign page and conflicts with the pricing document, which lists $1.32 / $3.96 peak. Treat the document as the rate card and confirm the promo in the console before committing a budget.',
      },
      {
        question: 'Does the model name without a date cost the same?',
        answer:
          'No. The undated deepseek-v4-pro id is priced separately from the 0813 snapshot: $2.40 / $4.80 on Alibaba Cloud and $1.74 / $3.48 on Tencent Cloud per 1M tokens.',
      },
      {
        question: 'Have Alibaba Cloud and Tencent Cloud been benchmarked side by side?',
        answer:
          'Not yet. This page compares published rate cards only; latency and throughput cells stay Pending test until one script runs on both clouds in the same window.',
      },
      {
        question: 'Why is the URL /compare/alibaba-cloud-vs-tencent-cloud/?',
        answer:
          'Tool names sort alphabetically, so /compare/alibaba-cloud-vs-tencent-cloud/ is canonical and the reversed slug 301 redirects here.',
      },
    ],
    benchmarkNote:
      'Rate cards are compared here, not runtime numbers: TTFT and throughput for Alibaba Cloud against Tencent Cloud remain Pending test.',
    protocolNote:
      'No prompt set, script or raw CSV is attached yet; the protocol block fills once the DeepSeek V4 Pro run executes on both clouds.',
    taskLabel: 'Off-peak batch summarisation: 2,000 documents on DeepSeek V4 Pro 0813',
    taskNote:
      'Task cost for this batch job is pending: both rate cards are known, but no invoice has been issued for the Alibaba Cloud and Tencent Cloud runs.',
    sibling: { label: 'Runpod vs Vultr Comparison', href: '/compare/runpod-vs-vultr/' },
  },
  {
    toolA: 'Runpod',
    toolB: 'Vultr',
    aSourceUrl: 'https://www.runpod.io/pricing',
    bSourceUrl: 'https://www.vultr.com/pricing/gpu',
    titleLead: 'H100 Per GPU-Hour: Self-Serve vs Contact Sales',
    summary:
      'Runpod lists H100 SXM at $4.39, H100 PCIe at $2.89, B200 at $8.99 and A100 PCIe at $2.09 per GPU-hour. Vultr lists one HGX H100 8-GPU shape at $4.450 per GPU-hour via Contact Sales. Most comparison pages mix shapes.',
    verdict:
      'Runpod publishes single-GPU hourly rates you can order without a sales call, while Vultr publishes one eight-GPU HGX H100 shape at $4.450 per GPU-hour through Contact Sales. The two figures are not the same shape, so a per-GPU comparison only works after the shape is matched.',
    scenarioVerdict: {
      chooseAWhen: [
        'You want self-serve H100 PCIe at $2.89 per GPU-hour without a sales call.',
        'You need a B200 at $8.99 or an A100 PCIe at $2.09 per GPU-hour from the same on-demand list.',
        'You rent single GPUs by the hour and scale down without a contract.',
      ],
      chooseBWhen: [
        'You need an eight-GPU HGX H100 node rather than single cards, ordered through Contact Sales.',
        'You want the GPU on the same account as your Vultr cloud instances and block storage.',
        'You can wait for a quote at the listed $4.450 per GPU-hour on the 8-GPU node.',
      ],
      summary:
        'Pick Runpod for self-serve single H100 PCIe at $2.89 or B200 at $8.99 per GPU-hour; pick Vultr when you need a whole 8-GPU HGX H100 node at $4.450 per GPU-hour through sales.',
    },
    chinaA:
      'Runpod: payment methods and availability from mainland China are not stated on the pricing page and were not checked for this build.',
    chinaB:
      'Vultr: payment methods and availability from mainland China are not stated on the GPU page and were not checked for this build.',
    chinaNote:
      'GPU pages rarely print regional payment terms, so both rows stay unverified until a dated regional check is logged.',
    whoA: [
      'Solo developers renting one GPU by the hour',
      'Teams that need a B200 or A100 PCIe from the same on-demand list',
    ],
    whoB: [
      'Teams that need a full 8-GPU HGX H100 node',
      'Buyers who already keep cloud instances and block storage at Vultr',
    ],
    priceRows: [
      {
        label: 'H100 PCIe, per GPU-hour',
        a: '$2.89 on-demand on Runpod',
        b: 'Not listed: Vultr publishes only an 8-GPU HGX H100 shape',
      },
      {
        label: 'H100 SXM, per GPU-hour',
        a: '$4.39 on-demand on Runpod',
        b: 'Not listed as a single-GPU rate on the Vultr GPU page',
      },
      {
        label: 'HGX H100 8-GPU node, per GPU-hour',
        a: 'Not listed as an 8-GPU node on the Runpod pricing page',
        b: '$4.450 per GPU-hour via Contact Sales',
      },
    ],
    featureRows: [
      {
        feature: 'Self-serve checkout',
        a: 'Runpod lists on-demand hourly rates with a signup flow',
        b: 'Vultr lists the HGX H100 node as Contact Sales',
      },
      {
        feature: 'B200 rate',
        a: '$8.99 per GPU-hour on the Runpod pricing page',
        b: 'Not listed on the Vultr GPU page opened 2026-12-29',
      },
      {
        feature: 'A100 rate',
        a: '$2.09 per GPU-hour for A100 PCIe on Runpod',
        b: 'Not listed on the Vultr GPU page opened 2026-12-29',
      },
      {
        feature: 'Page last updated',
        a: 'Runpod pricing page updated 2026-12-15',
        b: 'Vultr GPU page updated 2026-12-10',
      },
      {
        feature: 'Billing unit',
        a: 'Per GPU-hour, USD, on-demand',
        b: 'Per GPU-hour, USD, 8-GPU node through sales',
      },
    ],
    faq: [
      {
        question: 'Which is cheaper for an H100, Runpod or Vultr?',
        answer:
          'The shapes differ. Runpod lists single H100 PCIe at $2.89 and H100 SXM at $4.39 per GPU-hour; Vultr lists an 8-GPU HGX H100 node at $4.450 per GPU-hour through Contact Sales. Match the shape before comparing the numbers.',
      },
      {
        question: 'Are the two H100 prices for the same shape?',
        answer:
          'No. Vultr quotes a whole HGX H100 node with eight GPUs, while the Runpod figures are single-card hourly rates. That is why this page shows both rows instead of one blended number.',
      },
      {
        question: 'What does Runpod charge for B200 and A100?',
        answer:
          'Runpod lists B200 at $8.99 and A100 PCIe at $2.09 per GPU-hour on the pricing page updated 2026-12-15. Vultr does not list either card on the GPU page opened 2026-12-29.',
      },
      {
        question: 'Can I order a Vultr H100 self-serve?',
        answer:
          'The Vultr GPU page marks the HGX H100 node as Contact Sales, so the order goes through a quote rather than a self-serve checkout.',
      },
      {
        question: 'Why is the URL /compare/runpod-vs-vultr/?',
        answer:
          'Alphabetical ordering makes /compare/runpod-vs-vultr/ canonical, and /compare/vultr-vs-runpod/ redirects here with a 301.',
      },
    ],
    benchmarkNote:
      'Runpod against Vultr has not been benchmarked on one job, so TTFT and tokens per second cells read Pending test.',
    protocolNote:
      'The GPU test script and raw CSV are not published yet; the prompt set id and window stay empty until the same job runs on both providers.',
    taskLabel: 'Image generation batch: 5,000 renders on one H100 per side',
    taskNote:
      'Task cost is pending: the hourly rates are listed, but no invoice exists for the Runpod and Vultr runs, so the bill screenshot slot stays empty.',
    sibling: { label: 'Alibaba Cloud vs Tencent Cloud Comparison', href: '/compare/alibaba-cloud-vs-tencent-cloud/' },
  },
];

function buildComparePage(seed: CompareSeed): ComparePageViewModel {
  const slug = canonicalCompareSlug(seed.toolA, seed.toolB);
  const aProv = provenance(seed.aSourceUrl);
  const bProv = provenance(seed.bSourceUrl);
  const pageProv = provenance(seed.aSourceUrl);
  const faqSlot: FaqSlotItem[] = seed.faq;
  const relatedLinks: InternalLinkItem[] = [
    { label: 'All Comparisons', href: '/compare/', kicker: 'Hub', archetype: 'hub' },
    {
      label: seed.sibling.label,
      href: seed.sibling.href,
      kicker: 'Sibling Comparison',
      archetype: 'compare',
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
    { label: 'All Pricing Guides', href: '/pricing/', kicker: 'Pricing Hub', archetype: 'hub' },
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
    kickerSlot: 'TEMPLATE A · HEAD-TO-HEAD · SKELETON PREVIEW',
    titleSlot: `${seed.toolA} vs ${seed.toolB} (Skeleton Preview): ${seed.titleLead}`,
    summarySlot: seed.summary,
    metaDescriptionSlot: `Skeleton comparison of ${seed.toolA} vs ${seed.toolB} with scenario verdict, price table, feature matrix, China availability, who-it-is-for lists and FAQ schema.`,
    updatedAt: TEMPLATE_UPDATED_AT,
    author: DEFAULT_AUTHOR,
    lastVerifiedAt: TEMPLATE_UPDATED_AT,
    indexable: false,
    aiDisclosure: SITE_AI_DISCLOSURE,
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: 'Compare', href: '/compare/' },
      { label: `${seed.toolA} vs ${seed.toolB}`, href: `/compare/${slug}/` },
    ],
    provenance: pageProv,
    faqSlot,
    relatedLinks,
    toolA: seed.toolA,
    toolB: seed.toolB,
    verdictSlot: seed.verdict,
    priceTable: {
      headers: ['Cost item', seed.toolA, seed.toolB],
      rows: priceRows,
    },
    featureMatrix: {
      headers: ['Feature', seed.toolA, seed.toolB],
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
/* Build-time double insurance                                         */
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
