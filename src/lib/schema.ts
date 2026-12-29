import {
  BRAND_NAME,
  type AlternativesPageViewModel,
  type BreadcrumbItem,
  type ComparePageViewModel,
  type FaqSlotItem,
  type PricingPageViewModel,
  type PricingTablePageViewModel,
  type ProviderPricingPageViewModel,
  type RankingPageViewModel,
} from './contracts';
import type { KeywordPricingPageViewModel } from './keyword-seeds';
import type { TrustPageDef } from './site-meta';
import { AUTHOR_SLUG, DEFAULT_AUTHOR } from './site-meta';

export type JsonLdNode = Record<string, unknown>;

function absoluteUrl(siteUrl: string, path: string): string {
  const base = siteUrl.replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${cleanPath}`;
}

export function buildOrganizationSchema(siteUrl: string): JsonLdNode {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: BRAND_NAME,
    url: absoluteUrl(siteUrl, '/'),
  };
}

export function buildWebSiteSchema(siteUrl: string): JsonLdNode {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: BRAND_NAME,
    url: absoluteUrl(siteUrl, '/'),
  };
}

export function buildBreadcrumbSchema(
  siteUrl: string,
  breadcrumbs: BreadcrumbItem[]
): JsonLdNode {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbs.map((crumb, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: crumb.label,
      item: absoluteUrl(siteUrl, crumb.href),
    })),
  };
}

export function buildFaqSchema(faqSlot: FaqSlotItem[]): JsonLdNode | null {
  if (!faqSlot.length) {
    return null;
  }
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqSlot.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

function withFaq(schemas: JsonLdNode[], faqSlot: FaqSlotItem[]): JsonLdNode[] {
  const faq = buildFaqSchema(faqSlot);
  if (faq) {
    schemas.push(faq);
  }
  return schemas;
}

/**
 * Schema set for Ranking / Leaderboard archetype:
 * CollectionPage + BreadcrumbList + ItemList (+ FAQPage).
 */
export function buildRankingPageSchemas(
  siteUrl: string,
  page: RankingPageViewModel
): JsonLdNode[] {
  const pageUrl = absoluteUrl(siteUrl, `/rankings/${page.slug}/`);
  const schemas: JsonLdNode[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: page.titleSlot,
      description: page.metaDescriptionSlot,
      url: pageUrl,
      dateModified: page.updatedAt,
      publisher: {
        '@type': 'Organization',
        name: BRAND_NAME,
      },
    },
    buildBreadcrumbSchema(siteUrl, page.breadcrumbs),
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: page.titleSlot,
      itemListOrder: 'https://schema.org/ItemListOrderAscending',
      numberOfItems: page.entries.length,
      itemListElement: page.entries.map((entry) => ({
        '@type': 'ListItem',
        position: entry.rank,
        name: entry.nameSlot,
        description: entry.summarySlot,
        ...(entry.detailLinkSlot
          ? { url: absoluteUrl(siteUrl, entry.detailLinkSlot.href) }
          : {}),
      })),
    },
  ];
  return withFaq(schemas, page.faqSlot);
}

/**
 * Schema set for Pricing / Plan Comparison archetype:
 * WebPage + BreadcrumbList + OfferCatalog (+ FAQPage).
 */
export function buildPricingPageSchemas(
  siteUrl: string,
  page: PricingPageViewModel
): JsonLdNode[] {
  const pageUrl = absoluteUrl(siteUrl, `/pricing/${page.slug}/`);
  const schemas: JsonLdNode[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: page.titleSlot,
      description: page.metaDescriptionSlot,
      url: pageUrl,
      dateModified: page.updatedAt,
      publisher: {
        '@type': 'Organization',
        name: BRAND_NAME,
      },
      mainEntity: {
        '@type': 'OfferCatalog',
        name: `${page.subjectNameSlot} — Pricing Tiers`,
        numberOfItems: page.tiers.length,
        itemListElement: page.tiers.map((tier, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: {
            '@type': 'Offer',
            name: tier.tierLabelSlot,
            description: tier.summarySlot,
          },
        })),
      },
    },
    buildBreadcrumbSchema(siteUrl, page.breadcrumbs),
  ];
  return withFaq(schemas, page.faqSlot);
}

/**
 * Template C — LLM API pricing master table:
 * WebPage + BreadcrumbList + ItemList (+ FAQPage).
 */
export function buildPricingTablePageSchemas(
  siteUrl: string,
  page: PricingTablePageViewModel
): JsonLdNode[] {
  const pageUrl = absoluteUrl(siteUrl, `/pricing/${page.slug}/`);
  const schemas: JsonLdNode[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: page.titleSlot,
      description: page.metaDescriptionSlot,
      url: pageUrl,
      dateModified: page.updatedAt,
      publisher: { '@type': 'Organization', name: BRAND_NAME },
      mainEntity: {
        '@type': 'ItemList',
        name: 'LLM API pricing rows',
        numberOfItems: page.rows.length,
        itemListElement: page.rows.map((row, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: `${row.providerName} — ${row.modelSlot}`,
          url: absoluteUrl(siteUrl, `/pricing/${row.providerSlug}/`),
        })),
      },
    },
    buildBreadcrumbSchema(siteUrl, page.breadcrumbs),
  ];
  return withFaq(schemas, page.faqSlot);
}

/**
 * Template C — provider pricing detail:
 * WebPage + BreadcrumbList + OfferCatalog (+ FAQPage).
 */
export function buildProviderPricingPageSchemas(
  siteUrl: string,
  page: ProviderPricingPageViewModel
): JsonLdNode[] {
  const pageUrl = absoluteUrl(siteUrl, `/pricing/${page.providerSlug}/`);
  const schemas: JsonLdNode[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: page.titleSlot,
      description: page.metaDescriptionSlot,
      url: pageUrl,
      dateModified: page.updatedAt,
      publisher: { '@type': 'Organization', name: BRAND_NAME },
      mainEntity: {
        '@type': 'OfferCatalog',
        name: `${page.providerName} API rate slots`,
        numberOfItems: page.models.length,
        itemListElement: page.models.map((model, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: {
            '@type': 'Offer',
            name: model.modelSlot,
            description: `${model.contextSlot} · ${model.noteSlot}`,
          },
        })),
      },
    },
    buildBreadcrumbSchema(siteUrl, page.breadcrumbs),
  ];
  return withFaq(schemas, page.faqSlot);
}

/**
 * Template B — alternatives page:
 * WebPage + BreadcrumbList + ItemList (+ FAQPage). Each item exposes its
 * mandatory missing gap note in the description.
 */
export function buildAlternativesPageSchemas(
  siteUrl: string,
  page: AlternativesPageViewModel
): JsonLdNode[] {
  const pageUrl = absoluteUrl(siteUrl, `/alternatives/${page.slug}/`);
  const schemas: JsonLdNode[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: page.titleSlot,
      description: page.metaDescriptionSlot,
      url: pageUrl,
      dateModified: page.updatedAt,
      publisher: { '@type': 'Organization', name: BRAND_NAME },
      mainEntity: {
        '@type': 'ItemList',
        name: `${page.toolName} alternatives`,
        numberOfItems: page.alternatives.length,
        itemListElement: page.alternatives.map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: item.name,
          description: `${item.tagline} ${item.missing}`,
        })),
      },
    },
    buildBreadcrumbSchema(siteUrl, page.breadcrumbs),
  ];
  return withFaq(schemas, page.faqSlot);
}

/**
 * Template A — compare page:
 * WebPage + BreadcrumbList + ItemList (+ FAQPage).
 */
export function buildComparePageSchemas(
  siteUrl: string,
  page: ComparePageViewModel
): JsonLdNode[] {
  const pageUrl = absoluteUrl(siteUrl, `/compare/${page.slug}/`);
  const schemas: JsonLdNode[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: page.titleSlot,
      description: page.metaDescriptionSlot,
      url: pageUrl,
      dateModified: page.updatedAt,
      publisher: { '@type': 'Organization', name: BRAND_NAME },
      mainEntity: {
        '@type': 'ItemList',
        name: `${page.toolA} vs ${page.toolB}`,
        numberOfItems: 2,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: page.toolA },
          { '@type': 'ListItem', position: 2, name: page.toolB },
        ],
      },
    },
    buildBreadcrumbSchema(siteUrl, page.breadcrumbs),
  ];
  return withFaq(schemas, page.faqSlot);
}

/* ------------------------------------------------------------------ */
/* v2 trust pages: about / methodology / disclosure / author           */
/* ------------------------------------------------------------------ */
export function buildTrustPageSchemas(
  siteUrl: string,
  def: TrustPageDef,
  kind: 'about' | 'methodology' | 'disclosure' | 'author'
): JsonLdNode[] {
  const pageUrl = absoluteUrl(siteUrl, def.path);
  const authorUrl = absoluteUrl(siteUrl, DEFAULT_AUTHOR.url);
  const authorNode: JsonLdNode = {
    '@type': 'Person',
    name: DEFAULT_AUTHOR.name,
    url: authorUrl,
    jobTitle: DEFAULT_AUTHOR.role,
  };
  const schemaType =
    kind === 'about'
      ? 'AboutPage'
      : kind === 'author'
        ? 'ProfilePage'
        : 'WebPage';
  const mainNode: JsonLdNode = {
    '@context': 'https://schema.org',
    '@type': schemaType,
    name: def.title,
    description: def.description,
    url: pageUrl,
    dateModified: def.updatedAt,
    inLanguage: 'en',
    author: authorNode,
    publisher: { '@type': 'Organization', name: BRAND_NAME, url: absoluteUrl(siteUrl, '/') },
    ...(kind === 'author' ? { mainEntity: { ...authorNode, description: def.summary } } : {}),
  };
  return [mainNode, buildBreadcrumbSchema(siteUrl, def.breadcrumbs)];
}

/* ------------------------------------------------------------------ */
/* v2 keyword seed pricing pages (model-pricing / free-tier)           */
/* ------------------------------------------------------------------ */
export function buildKeywordPricingSchemas(
  siteUrl: string,
  page: KeywordPricingPageViewModel
): JsonLdNode[] {
  const pageUrl = absoluteUrl(siteUrl, page.route);
  const authorUrl = absoluteUrl(siteUrl, `/author/${AUTHOR_SLUG}/`);
  const schemas: JsonLdNode[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: page.title,
      description: page.metaDescription,
      url: pageUrl,
      dateModified: page.checkedAt,
      inLanguage: 'zh-Hans',
      author: {
        '@type': 'Person',
        name: DEFAULT_AUTHOR.name,
        url: authorUrl,
      },
      publisher: { '@type': 'Organization', name: BRAND_NAME, url: absoluteUrl(siteUrl, '/') },
      mainEntity: {
        '@type': 'OfferCatalog',
        name: `${page.providerName} — ${page.subject}`,
        numberOfItems: page.models.length,
        itemListElement: page.models.map((row, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: {
            '@type': 'Offer',
            name: row.model,
            description: `${row.inputPrice} / ${row.outputPrice} · ${row.priceNote}`,
          },
        })),
      },
    },
    buildBreadcrumbSchema(siteUrl, page.breadcrumbs),
  ];
  return withFaq(schemas, page.faq);
}
