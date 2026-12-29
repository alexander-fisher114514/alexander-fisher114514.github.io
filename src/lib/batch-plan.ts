/**
 * Batch generation plan for #246 templates C / B / A — v2 with a 90-day
 * phased rollout (red-team hardening, 2026-12-29).
 *
 * `data/batch-plan.json` is the single batch-data interface shared by:
 * - Astro pages (`loadProviderPricingPages`, `loadAlternativesPages`, `loadComparePages`)
 * - `scripts/batch-scaffold.mjs` (capacity checks + manifest counts)
 * - `scripts/verify-compliance.mjs --check-dist` (capacity + canonical slug assertions)
 * - `astro.config.mjs` (canonical compare redirect manifest)
 *
 * v2 additions:
 * - `rollout`: three phases across 90 days with page targets and a cap on
 *   indexable pages. The batch is never published in one shot.
 * - every entry carries `phase`, `plannedWeek`, `indexable` (always false for
 *   the first 90 days), `tested` and `searchDemand`.
 * - `keywordSeeds`: pointer to `data/keyword-seeds.json` (10 English
 *   long-tail keywords mapped to templates C / A / free-tier).
 */
import rawPlan from '../../data/batch-plan.json';
import { canonicalCompareSlug, parseCompareSlug } from './compare';

export type BatchStatus = 'published' | 'reserved';
export type BatchPhase = 1 | 2 | 3;
export type SearchDemandStatus = 'pending-google' | 'unknown';

export interface BatchEntryMeta {
  status: BatchStatus;
  /** Rollout phase 1-3, or null when the entry is reserved beyond day 90. */
  phase: BatchPhase | null;
  /** Planned week label, e.g. "W3"; null when no phase is planned. */
  plannedWeek: string | null;
  /** Always false in the 90-day plan: a page may only flip to true after its gate passes. */
  indexable: boolean;
  /** True only when a first-hand test is bound for the page. */
  tested: boolean;
  searchDemand: SearchDemandStatus;
}

export interface BatchPlanProvider extends BatchEntryMeta {
  slug: string;
  name: string;
}
export interface BatchPlanAlternative extends BatchEntryMeta {
  slug: string;
  tool: string;
}
export interface BatchPlanCompare extends BatchEntryMeta {
  slug: string;
  toolA?: string;
  toolB?: string;
}

export interface RolloutPhase {
  phase: BatchPhase;
  days: string;
  weeks: string;
  targetPages: { min: number; max: number };
  plannedPages: number;
  weeklyPace: string;
  scope: string;
  completeWhen: string;
}

export interface RolloutPlan {
  totalDays: number;
  checkedAt: string;
  maxIndexablePages: number;
  phases: RolloutPhase[];
  rules: string[];
}

export interface KeywordSeedPlan {
  file: string;
  schemaVersion: string;
  count: number;
  phases: Record<string, number>;
  templates: Record<string, number>;
  evidenceStatus: string;
  evidenceLabel: string;
}

export interface TemplateBatchPlan {
  schemaVersion: string;
  spec: string;
  checkedAt?: string;
  rollout?: RolloutPlan;
  keywordSeeds?: KeywordSeedPlan;
  templates: {
    C: {
      priority: number;
      name: string;
      capacity: { min: number; max: number };
      providers: BatchPlanProvider[];
    };
    B: {
      priority: number;
      name: string;
      capacity: { min: number; max: number };
      alternatives: BatchPlanAlternative[];
    };
    A: {
      priority: number;
      name: string;
      capacity: { min: number; max: number };
      compare: BatchPlanCompare[];
    };
  };
}

export const ROLLOUT_EXPECTED_PHASES: Array<{ phase: BatchPhase; days: string; weeks: string }> = [
  { phase: 1, days: '1-14', weeks: 'W1-W2' },
  { phase: 2, days: '15-45', weeks: 'W3-W6' },
  { phase: 3, days: '46-90', weeks: 'W7-W13' },
];

export const PLANNED_WEEK_RE = /^W([1-9]|1[0-3])$/;

export function getBatchPlan(): TemplateBatchPlan {
  return rawPlan as unknown as TemplateBatchPlan;
}

export function getPublishedProviders(): BatchPlanProvider[] {
  return getBatchPlan().templates.C.providers.filter((p) => p.status === 'published');
}
export function getPublishedAlternatives(): BatchPlanAlternative[] {
  return getBatchPlan().templates.B.alternatives.filter((p) => p.status === 'published');
}
export function getPublishedCompare(): BatchPlanCompare[] {
  return getBatchPlan().templates.A.compare.filter((p) => p.status === 'published');
}

export function getAllBatchEntries(plan: TemplateBatchPlan = getBatchPlan()): BatchEntryMeta[] {
  return [
    ...plan.templates.C.providers,
    ...plan.templates.B.alternatives,
    ...plan.templates.A.compare,
  ];
}

export function getPhaseCounts(plan: TemplateBatchPlan = getBatchPlan()): Record<string, number> {
  const counts: Record<string, number> = { '1': 0, '2': 0, '3': 0, unplanned: 0 };
  for (const entry of getAllBatchEntries(plan)) {
    const key = entry.phase === null || entry.phase === undefined ? 'unplanned' : String(entry.phase);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

export function getBatchPlanSummary(): {
  providers: number;
  alternatives: number;
  compare: number;
  publishedProviders: number;
  publishedAlternatives: number;
  publishedCompare: number;
  keywordSeeds: number;
  phases: Record<string, number>;
} {
  const plan = getBatchPlan();
  return {
    providers: plan.templates.C.providers.length,
    alternatives: plan.templates.B.alternatives.length,
    compare: plan.templates.A.compare.length,
    publishedProviders: getPublishedProviders().length,
    publishedAlternatives: getPublishedAlternatives().length,
    publishedCompare: getPublishedCompare().length,
    keywordSeeds: plan.keywordSeeds?.count ?? 0,
    phases: getPhaseCounts(plan),
  };
}

function validateRollout(rollout: RolloutPlan | undefined, errors: string[]): void {
  if (!rollout || typeof rollout !== 'object') {
    errors.push('Batch plan is missing the v2 rollout block');
    return;
  }
  if (rollout.totalDays !== 90) {
    errors.push(`Rollout totalDays must be 90, got ${rollout.totalDays}`);
  }
  if (!Array.isArray(rollout.phases) || rollout.phases.length !== ROLLOUT_EXPECTED_PHASES.length) {
    errors.push('Rollout must define exactly three phases');
    return;
  }
  ROLLOUT_EXPECTED_PHASES.forEach((expected, idx) => {
    const phase = rollout.phases[idx];
    if (!phase || phase.phase !== expected.phase) {
      errors.push(`Rollout phase ${expected.phase} is missing or out of order`);
      return;
    }
    if (phase.days !== expected.days) {
      errors.push(`Rollout phase ${phase.phase} days must be ${expected.days}, got ${phase.days}`);
    }
    if (phase.weeks !== expected.weeks) {
      errors.push(`Rollout phase ${phase.phase} weeks must be ${expected.weeks}, got ${phase.weeks}`);
    }
    const target = phase.targetPages;
    if (
      !target ||
      typeof target.min !== 'number' ||
      typeof target.max !== 'number' ||
      target.min > target.max ||
      target.min <= 0
    ) {
      errors.push(`Rollout phase ${phase.phase} has an invalid targetPages range`);
    } else if (
      typeof phase.plannedPages === 'number' &&
      (phase.plannedPages < target.min || phase.plannedPages > target.max)
    ) {
      errors.push(
        `Rollout phase ${phase.phase} plannedPages ${phase.plannedPages} outside ${target.min}-${target.max}`
      );
    }
    if (!phase.weeklyPace || !phase.scope || !phase.completeWhen) {
      errors.push(`Rollout phase ${phase.phase} needs weeklyPace, scope and completeWhen`);
    }
  });
  if (typeof rollout.maxIndexablePages !== 'number' || rollout.maxIndexablePages < 1) {
    errors.push('Rollout needs a positive maxIndexablePages cap');
  }
  if (!Array.isArray(rollout.rules) || rollout.rules.length < 3) {
    errors.push('Rollout needs at least three explicit rules');
  }
}

function validateEntryMeta(label: string, entry: BatchEntryMeta, errors: string[]): void {
  const id = `${label}`;
  if (entry.indexable !== false) {
    errors.push(`${id}: indexable must be false during the 90-day rollout`);
  }
  if (entry.tested !== false && typeof entry.tested !== 'boolean') {
    errors.push(`${id}: tested must be a boolean`);
  }
  if (entry.searchDemand !== 'pending-google' && entry.searchDemand !== 'unknown') {
    errors.push(`${id}: searchDemand must be pending-google or unknown`);
  }
  const phase = entry.phase;
  if (phase !== null && phase !== 1 && phase !== 2 && phase !== 3) {
    errors.push(`${id}: phase must be 1, 2, 3 or null`);
  }
  if (phase === null) {
    if (entry.plannedWeek !== null) {
      errors.push(`${id}: unplanned entry must have plannedWeek null`);
    }
    if (entry.status !== 'reserved') {
      errors.push(`${id}: entry without a phase must stay reserved`);
    }
  } else {
    if (typeof entry.plannedWeek !== 'string' || !PLANNED_WEEK_RE.test(entry.plannedWeek)) {
      errors.push(`${id}: phase ${phase} entry needs a plannedWeek like W3 (got ${entry.plannedWeek})`);
    }
  }
}

/**
 * Structural validation for the batch plan. Returns a list of human-readable
 * problems (empty array = valid). Throws nothing so scripts can report all.
 */
export function validateBatchPlan(plan: TemplateBatchPlan = getBatchPlan()): string[] {
  const errors: string[] = [];
  const { C, B, A } = plan.templates;

  if (C.priority !== 1 || B.priority !== 2 || A.priority !== 3) {
    errors.push('Template priority must be C=1, B=2, A=3');
  }

  const checkCapacity = (label: string, count: number, min: number, max: number) => {
    if (count < min || count > max) {
      errors.push(`${label} count ${count} outside capacity ${min}-${max}`);
    }
  };
  checkCapacity('providers', C.providers.length, C.capacity.min, C.capacity.max);
  checkCapacity('alternatives', B.alternatives.length, B.capacity.min, B.capacity.max);
  checkCapacity('compare', A.compare.length, A.capacity.min, A.capacity.max);

  const unique = (label: string, slugs: string[]) => {
    const seen = new Set<string>();
    for (const slug of slugs) {
      if (seen.has(slug)) errors.push(`Duplicate ${label} slug: ${slug}`);
      seen.add(slug);
    }
  };
  unique('provider', C.providers.map((p) => p.slug));
  unique('alternatives', B.alternatives.map((p) => p.slug));
  unique('compare', A.compare.map((p) => p.slug));

  for (const item of C.providers) {
    if (!/^[a-z0-9][a-z0-9-]{1,63}$/.test(item.slug)) {
      errors.push(`Invalid provider slug: ${item.slug}`);
    }
  }
  for (const item of B.alternatives) {
    if (!/^[a-z0-9][a-z0-9-]{1,63}$/.test(item.slug)) {
      errors.push(`Invalid alternatives slug: ${item.slug}`);
    }
  }
  for (const item of A.compare) {
    try {
      const parsed = parseCompareSlug(item.slug);
      if (!parsed.canonical) {
        errors.push(`Compare slug is not alphabetical canonical: ${item.slug}`);
      }
      if (item.toolA && item.toolB) {
        const expected = canonicalCompareSlug(item.toolA, item.toolB);
        if (expected !== item.slug) {
          errors.push(`Compare slug ${item.slug} != canonical ${expected}`);
        }
      }
    } catch (err) {
      errors.push(`Invalid compare slug ${item.slug}: ${err instanceof Error ? err.message : 'error'}`);
    }
  }

  if (C.providers.filter((p) => p.status === 'published').length < 8) {
    errors.push('Template C needs 8-10 published provider pages');
  }
  if (B.alternatives.filter((p) => p.status === 'published').length < 1) {
    errors.push('Template B needs at least one published skeleton page');
  }
  if (A.compare.filter((p) => p.status === 'published').length < 1) {
    errors.push('Template A needs at least one published skeleton page');
  }

  /* ----- v2: 90-day rollout ----- */
  validateRollout(plan.rollout, errors);

  for (const item of C.providers) validateEntryMeta('provider', item, errors);
  for (const item of B.alternatives) validateEntryMeta('alternatives', item, errors);
  for (const item of A.compare) validateEntryMeta('compare', item, errors);

  const countPhase = (list: BatchEntryMeta[], phase: BatchPhase) =>
    list.filter((entry) => entry.phase === phase).length;

  if (countPhase(C.providers, 2) !== C.providers.length) {
    errors.push('Template C provider pages all belong to rollout phase 2');
  }
  const bPhase2 = countPhase(B.alternatives, 2);
  const bPhase3 = countPhase(B.alternatives, 3);
  if (bPhase2 < 3 || bPhase2 > 5) {
    errors.push(`Template B needs 3-5 alternatives pages in phase 2, got ${bPhase2}`);
  }
  if (bPhase2 + bPhase3 < 8 || bPhase2 + bPhase3 > 10) {
    errors.push(`Template B needs 8-10 planned alternatives pages across phases 2-3, got ${bPhase2 + bPhase3}`);
  }
  const aPhase3 = countPhase(A.compare, 3);
  if (aPhase3 < 8 || aPhase3 > 12) {
    errors.push(`Template A needs 8-12 compare pages in phase 3, got ${aPhase3}`);
  }

  /* ----- v2: keyword seeds pointer ----- */
  const seeds = plan.keywordSeeds;
  if (!seeds || typeof seeds !== 'object') {
    errors.push('Batch plan is missing the v2 keywordSeeds block');
  } else {
    if (seeds.file !== 'data/keyword-seeds.json') {
      errors.push(`keywordSeeds.file must be data/keyword-seeds.json, got ${seeds.file}`);
    }
    if (seeds.count !== 10) {
      errors.push(`keywordSeeds.count must be 10, got ${seeds.count}`);
    }
    const phaseTotal = Object.values(seeds.phases ?? {}).reduce((sum, n) => sum + Number(n), 0);
    if (phaseTotal !== seeds.count) {
      errors.push(`keywordSeeds phase counts (${phaseTotal}) must add up to ${seeds.count}`);
    }
    if (seeds.phases?.['1'] !== 5 || seeds.phases?.['2'] !== 3 || seeds.phases?.['3'] !== 2) {
      errors.push('keywordSeeds phases must be 5 / 3 / 2 for phases 1 / 2 / 3');
    }
    if (seeds.evidenceStatus !== 'pending-google-verification') {
      errors.push('keywordSeeds.evidenceStatus must be pending-google-verification');
    }
    if (!seeds.evidenceLabel || !seeds.evidenceLabel.includes('待 Google 排名与搜索量复核')) {
      errors.push('keywordSeeds.evidenceLabel must state 待 Google 排名与搜索量复核');
    }
  }

  return errors;
}
