/**
 * #246 rule 1 — data freshness & provenance.
 *
 * Every numeric / price / metric datum carries `source_url` + `checked_at`.
 * When `checked_at` is older than 30 days the datum is flagged
 * "Needs Review / 待复核" and the compliance suite warns (or blocks when the
 * flag is missing from rendered output).
 *
 * This module is intentionally dependency-free so it can be imported directly
 * by Node's native TypeScript loader in `scripts/verify-compliance.mjs`.
 */
export const FRESHNESS_WINDOW_DAYS = 30;

const DAY_MS = 86_400_000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface ProvenanceLike {
  source_url: string;
  checked_at: string;
}

export type FreshnessStatus = 'fresh' | 'needs-review';

export interface FreshnessEvaluation {
  checkedAt: string;
  ageDays: number;
  status: FreshnessStatus;
  needsReview: boolean;
  label: string;
  shortLabel: string;
}

export function parseIsoDate(value: string): Date | null {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) {
    return null;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed;
}

export function daysBetween(checkedAt: string, now: Date = new Date()): number {
  const checked = parseIsoDate(checkedAt);
  if (!checked) {
    throw new Error(`Invalid checked_at date: ${JSON.stringify(checkedAt)}`);
  }
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.floor((todayUtc - checked.getTime()) / DAY_MS);
}

/**
 * Exactly 30 days old is still fresh; day 31 flips to "Needs Review / 待复核".
 */
export function evaluateFreshness(
  checkedAt: string,
  now: Date = new Date()
): FreshnessEvaluation {
  const ageDays = daysBetween(checkedAt, now);
  const needsReview = ageDays > FRESHNESS_WINDOW_DAYS;
  return {
    checkedAt,
    ageDays,
    status: needsReview ? 'needs-review' : 'fresh',
    needsReview,
    label: needsReview
      ? `Needs Review / 待复核 · checked ${checkedAt} (${ageDays} days old)`
      : `Fresh · checked ${checkedAt} (${ageDays} days old)`,
    shortLabel: needsReview ? 'Needs Review / 待复核' : 'Fresh',
  };
}

export function isoDateDaysAgo(days: number, now: Date = new Date()): string {
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return new Date(todayUtc - days * DAY_MS).toISOString().slice(0, 10);
}

export function isValidProvenance(provenance: unknown): provenance is ProvenanceLike {
  if (!provenance || typeof provenance !== 'object') {
    return false;
  }
  const candidate = provenance as Partial<ProvenanceLike>;
  if (typeof candidate.source_url !== 'string') {
    return false;
  }
  if (!/^https:\/\/[^\s]+$/.test(candidate.source_url)) {
    return false;
  }
  if (typeof candidate.checked_at !== 'string' || !parseIsoDate(candidate.checked_at)) {
    return false;
  }
  return true;
}

export function assertProvenance<T extends ProvenanceLike>(provenance: T, context: string): T {
  if (!isValidProvenance(provenance)) {
    throw new Error(
      `Provenance violation at ${context}: source_url must be https and checked_at must be YYYY-MM-DD`
    );
  }
  return provenance;
}
