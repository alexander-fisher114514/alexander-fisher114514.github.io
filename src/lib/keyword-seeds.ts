/**
 * v2 keyword seed layer (red-team hardening, 2026-12-29).
 *
 * `data/keyword-seeds.json` holds the first ten English long-tail keywords
 * mapped to a template (C / A / free-tier), a route, a rollout phase and a
 * full page seed. Search-demand evidence comes from a Hark web_search
 * approximation on 2026-12-29 — it is NOT a Google ranking, NOT a search
 * volume and NOT a traffic estimate, so every seed carries the label
 * "待 Google 排名与搜索量复核" and stays noindex until re-checked.
 */
import raw from '../../data/keyword-seeds.json';
import {
  V2_CHECKED_AT,
  type BreadcrumbItem,
  type KeywordEvidence,
  type KeywordSeed,
} from './contracts';
import { assertCleanRecord } from './content-guard';
import { parseIsoDate } from './freshness';
import { SITE_AI_DISCLOSURE } from './site-meta';

export interface KeywordSeedsFile {
  schemaVersion: string;
  spec: string;
  checkedAt: string;
  evidence: {
    method: string;
    status: string;
    label: string;
    caveat: string;
    checkedAt: string;
  };
  seeds: KeywordSeed[];
}

const SEEDS_FILE = raw as unknown as KeywordSeedsFile;
/** Seeds omit aiDisclosure in JSON; the site-wide disclosure is applied here. */
const SEEDS: KeywordSeed[] = SEEDS_FILE.seeds.map((seed) => ({
  ...seed,
  aiDisclosure: seed.aiDisclosure ?? SITE_AI_DISCLOSURE,
}));

export const KEYWORD_SEED_EVIDENCE = SEEDS_FILE.evidence;

/** Page view model rendered by /models/[slug]/ and /perks/ (formerly /pricing/models/[slug]/ and /free-tier/[slug]/). */
export interface KeywordPricingPageViewModel extends KeywordSeed {
  pageKind: 'model-pricing' | 'free-tier';
  breadcrumbs: BreadcrumbItem[];
  evidenceLabel: string;
  evidenceNote: string;
  /** Whole days between the checked date and the deadline (deterministic, never "now"). */
  deadlineDaysLeft: number | null;
}

const DAY_MS = 86_400_000;

export function getKeywordSeeds(): KeywordSeed[] {
  return SEEDS;
}

export function getKeywordSeedById(id: string): KeywordSeed | null {
  return SEEDS.find((seed) => seed.id === id) ?? null;
}

export function getKeywordSeedByRoute(route: string): KeywordSeed | null {
  return SEEDS.find((seed) => seed.route === route) ?? null;
}

/**
 * Deterministic countdown: days between the data checked date (2026-12-29)
 * and the deadline date. It is a data fact, not a live clock, so builds stay
 * reproducible and never promise a result.
 */
export function deadlineDaysRemaining(deadlineIso: string, fromDate: string = V2_CHECKED_AT): number {
  const from = parseIsoDate(fromDate);
  const target = parseIsoDate(deadlineIso.slice(0, 10));
  if (!from || !target) {
    throw new Error(`Invalid deadline date: ${deadlineIso}`);
  }
  return Math.round((target.getTime() - from.getTime()) / DAY_MS);
}

export function buildKeywordBreadcrumbs(seed: KeywordSeed): BreadcrumbItem[] {
  /* 2026-12-30 new-route build: /models/[slug]/ (模型库) and /perks/ (福利专区). */
  if (seed.template === 'free-tier') {
    return [
      { label: '首页', href: '/' },
      { label: '福利专区', href: '/perks/' },
      { label: seed.providerName, href: seed.route },
    ];
  }
  return [
    { label: '首页', href: '/' },
    { label: '模型库', href: '/models/' },
    { label: 'LLM API 价格总表', href: '/pricing/llm-api/' },
    { label: seed.providerName, href: seed.route },
  ];
}
export function getKeywordPricingPages(): KeywordPricingPageViewModel[] {
  return SEEDS
    .filter((seed) => seed.template === 'C' || seed.template === 'free-tier')
    .map((seed) => ({
      ...seed,
      pageKind: seed.template === 'free-tier' ? ('free-tier' as const) : ('model-pricing' as const),
      breadcrumbs: buildKeywordBreadcrumbs(seed),
      evidenceLabel: KEYWORD_SEED_EVIDENCE.label,
      evidenceNote: KEYWORD_SEED_EVIDENCE.caveat,
      deadlineDaysLeft: seed.deadline ? deadlineDaysRemaining(seed.deadline.iso) : null,
    }));
}

export function getKeywordEvidence(seed: KeywordSeed): KeywordEvidence {
  return {
    keyword: seed.keyword,
    template: seed.template,
    route: seed.route,
    phase: seed.phase,
    plannedWeek: seed.plannedWeek,
    searchDemand: seed.searchDemand,
    commercialIntent: seed.commercialIntent,
    evidenceLabel: KEYWORD_SEED_EVIDENCE.label,
    evidenceNote: KEYWORD_SEED_EVIDENCE.caveat,
  };
}

// Build-time double insurance: every seed string must pass the forbidden copy guard.
for (const seed of SEEDS) {
  assertCleanRecord(seed, `keyword-seed:${seed.id}`);
}
