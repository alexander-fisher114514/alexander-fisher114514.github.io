/**
 * Build-time assertion for the #246 universal page contract.
 * Runs against every fixture page at module load so a missing H1, short
 * summary, wrong FAQ count, forbidden word or missing provenance fails the
 * build before HTML is emitted. The compliance suite re-checks built HTML.
 */
import {
  MAX_FAQ_ITEMS,
  MAX_INTERNAL_LINKS,
  MIN_FAQ_ITEMS,
  MIN_INTERNAL_LINKS,
  SUMMARY_MAX_CHARS,
  SUMMARY_MIN_CHARS,
  type PageContractBase,
} from './contracts';
import { assertCleanRecord } from './content-guard';
import { assertProvenance, parseIsoDate } from './freshness';

export function assertPageContract(page: PageContractBase, context: string): void {
  const fail = (message: string): never => {
    throw new Error(`#246 page contract violation (${context}): ${message}`);
  };
  if (!page.titleSlot || page.titleSlot.trim().length < 10) {
    fail('titleSlot (H1) is missing or too short');
  }
  const summaryLength = page.summarySlot.trim().length;
  if (summaryLength < SUMMARY_MIN_CHARS || summaryLength > SUMMARY_MAX_CHARS) {
    fail(
      `summary length ${summaryLength} outside ${SUMMARY_MIN_CHARS}-${SUMMARY_MAX_CHARS} chars (target ~160)`
    );
  }
  if (!parseIsoDate(page.updatedAt)) {
    fail(`updatedAt must be YYYY-MM-DD, got ${JSON.stringify(page.updatedAt)}`);
  }
  assertProvenance(page.provenance, `${context}.provenance`);
  if (page.faqSlot.length < MIN_FAQ_ITEMS || page.faqSlot.length > MAX_FAQ_ITEMS) {
    fail(`FAQ count ${page.faqSlot.length} outside ${MIN_FAQ_ITEMS}-${MAX_FAQ_ITEMS}`);
  }
  if (
    page.relatedLinks.length < MIN_INTERNAL_LINKS ||
    page.relatedLinks.length > MAX_INTERNAL_LINKS
  ) {
    fail(
      `relatedLinks count ${page.relatedLinks.length} outside ${MIN_INTERNAL_LINKS}-${MAX_INTERNAL_LINKS}`
    );
  }
  if (page.breadcrumbs.length < 2) {
    fail('breadcrumbs need at least two items');
  }

  /* ----- v2 contract: byline, last-verified date, index gate, AI disclosure ----- */
  const author = page.author;
  if (!author || !author.name || !author.slug || !author.url || !author.role) {
    fail('v2 author byline is missing (name, slug, url and role are required)');
  } else if (author.url !== `/author/${author.slug}/`) {
    fail(`v2 author url ${author.url} must be /author/${author.slug}/`);
  }
  if (!parseIsoDate(page.lastVerifiedAt)) {
    fail(`v2 lastVerifiedAt must be YYYY-MM-DD, got ${JSON.stringify(page.lastVerifiedAt)}`);
  }
  if (typeof page.indexable !== 'boolean') {
    fail('v2 indexable flag must be an explicit boolean');
  }
  const disclosure = page.aiDisclosure;
  if (
    !disclosure ||
    !Array.isArray(disclosure.automated) ||
    disclosure.automated.length === 0 ||
    !disclosure.reviewedBy ||
    !parseIsoDate(disclosure.reviewedAt)
  ) {
    fail('v2 aiDisclosure needs automated steps, a named reviewer and a YYYY-MM-DD review date');
  }
  assertCleanRecord(page, context);
}

export function assertCleanPageCollection(pages: PageContractBase[], context: string): void {
  for (const page of pages) {
    assertPageContract(page, `${context}:${page.slug}`);
  }
}
