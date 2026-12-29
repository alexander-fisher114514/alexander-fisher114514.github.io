import fs from 'node:fs';
import path from 'node:path';
import {
  assertAffiliateRef,
  type AlternativesPageViewModel,
  type BuildManifest,
  type ComparePageViewModel,
  type PageViewModel,
  type PricingPageViewModel,
  type PricingTablePageViewModel,
  type ProviderPricingPageViewModel,
  type RankingPageViewModel,
} from './contracts';
import { SKELETON_PRICING_PAGES, SKELETON_RANKING_PAGES } from './skeleton-fixtures';
import { SKELETON_PRICING_TABLE_PAGE, SKELETON_PROVIDER_PAGES } from './pricing-data';
import { SKELETON_ALTERNATIVES_PAGES, SKELETON_COMPARE_PAGES } from './template-fixtures';

/**
 * Decoupled seo_data v1 Adapter Boundary.
 *
 * Current state: PENDING_SEO_DATA_V1_CONTRACT.
 * Do NOT invent or assume raw field names here before pappy & muse post
 * the finalized seo_data v1 contract in the `work` channel.
 *
 * All raw `seo_data` v1 -> ViewModel field mapping stays isolated in this file.
 * Templates/pages only ever consume the field-agnostic ViewModels from
 * `contracts.ts`, so the raw schema can land here without touching markup.
 */
export const SEO_DATA_CONTRACT_STATUS = 'PENDING_SEO_DATA_V1_CONTRACT' as const;

export type RawSeoDataDocument = Record<string, unknown>;

export interface AdapterPendingResult {
  ok: false;
  status: typeof SEO_DATA_CONTRACT_STATUS;
  sourceFile: string;
  reason: string;
}
export interface AdapterBoundResult {
  ok: true;
  status: 'BOUND_SEO_DATA_V1';
  sourceFile: string;
  page: PageViewModel;
}
export type AdapterResult = AdapterPendingResult | AdapterBoundResult;

/**
 * Recursively enforce that any `affiliate_ref` key inside a raw JSON payload
 * strictly conforms to `config_key | null` before adaptation even begins.
 */
export function enforceRawAffiliateCompliance(node: unknown, currentPath = '$'): void {
  if (Array.isArray(node)) {
    node.forEach((item, idx) => enforceRawAffiliateCompliance(item, `${currentPath}[${idx}]`));
    return;
  }
  if (node && typeof node === 'object') {
    for (const [key, val] of Object.entries(node as Record<string, unknown>)) {
      const nextPath = `${currentPath}.${key}`;
      if (key === 'affiliate_ref') {
        assertAffiliateRef(val, nextPath);
      } else {
        enforceRawAffiliateCompliance(val, nextPath);
      }
    }
  }
}

/**
 * Plug-in boundary for `seo_data` v1 -> ViewModel transformation.
 * Once the v1 contract is posted, implement archetype dispatch & field mapping here:
 * - template C: pricing-table rows + provider-pricing pages
 * - template B: alternatives pages (must populate `missing` per item)
 * - template A: compare pages (canonical alphabetical slug)
 */
export function adaptSeoDataV1Document(
  raw: RawSeoDataDocument,
  sourceFile: string
): AdapterResult {
  enforceRawAffiliateCompliance(raw, sourceFile);
  return {
    ok: false,
    status: SEO_DATA_CONTRACT_STATUS,
    sourceFile,
    reason:
      'seo_data v1 field contract is not yet bound; waiting for finalized field spec before activating generator mapping.',
  };
}

const DEFAULT_MANIFEST_PATH = path.resolve(process.cwd(), 'data/manifest.json');

function allowSkeletonPreview(): boolean {
  return process.env.ALLOW_SKELETON_PREVIEW !== 'false';
}

function readBuildManifest(): BuildManifest | null {
  const manifestPath = process.env.TRISS_MANIFEST_PATH
    ? path.resolve(process.env.TRISS_MANIFEST_PATH)
    : DEFAULT_MANIFEST_PATH;
  if (!fs.existsSync(manifestPath)) {
    return null;
  }
  const raw = fs.readFileSync(manifestPath, 'utf-8');
  const parsed = JSON.parse(raw) as BuildManifest;
  // Validate affiliate_ref across all manifest pages at build load time
  enforceRawAffiliateCompliance(parsed, 'manifest.json');
  return parsed;
}

export function loadRankingPages(): RankingPageViewModel[] {
  const manifest = readBuildManifest();
  if (manifest && manifest.rankingPages.length > 0) {
    return manifest.rankingPages;
  }
  if (allowSkeletonPreview()) {
    return SKELETON_RANKING_PAGES;
  }
  return [];
}

export function loadPricingPages(): PricingPageViewModel[] {
  const manifest = readBuildManifest();
  if (manifest && manifest.pricingPages.length > 0) {
    return manifest.pricingPages;
  }
  if (allowSkeletonPreview()) {
    return SKELETON_PRICING_PAGES;
  }
  return [];
}

export function loadPricingTablePage(): PricingTablePageViewModel | null {
  const manifest = readBuildManifest();
  const boundTable = (manifest as (BuildManifest & { pricingTablePage?: PricingTablePageViewModel }) | null)
    ?.pricingTablePage;
  if (boundTable) {
    return boundTable;
  }
  return allowSkeletonPreview() ? SKELETON_PRICING_TABLE_PAGE : null;
}

export function loadProviderPricingPages(): ProviderPricingPageViewModel[] {
  const manifest = readBuildManifest();
  if (manifest?.providerPages && manifest.providerPages.length > 0) {
    return manifest.providerPages;
  }
  if (allowSkeletonPreview()) {
    return SKELETON_PROVIDER_PAGES;
  }
  return [];
}

export function loadAlternativesPages(): AlternativesPageViewModel[] {
  const manifest = readBuildManifest();
  if (manifest?.alternativesPages && manifest.alternativesPages.length > 0) {
    return manifest.alternativesPages;
  }
  if (allowSkeletonPreview()) {
    return SKELETON_ALTERNATIVES_PAGES;
  }
  return [];
}

export function loadComparePages(): ComparePageViewModel[] {
  const manifest = readBuildManifest();
  if (manifest?.comparePages && manifest.comparePages.length > 0) {
    return manifest.comparePages;
  }
  if (allowSkeletonPreview()) {
    return SKELETON_COMPARE_PAGES;
  }
  return [];
}
