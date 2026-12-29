/**
 * v2 site-wide editorial metadata (red-team hardening, 2026-12-29).
 *
 * - One named author (a stable pen name, honestly labelled as such) for every
 *   page byline. No invented credentials, no AI headshots.
 * - One site-level AI disclosure describing what is automated and who checks it.
 * - Trust page copy lives in `TRUST_PAGES` so the pages and the sitemap share
 *   the same source of truth.
 */
import {
  V2_CHECKED_AT,
  type AiDisclosure,
  type AuthorRef,
  type BreadcrumbItem,
} from './contracts';

export const AUTHOR_SLUG = 'triss';

export const DEFAULT_AUTHOR: AuthorRef = {
  name: 'Triss',
  slug: AUTHOR_SLUG,
  url: `/author/${AUTHOR_SLUG}/`,
  role: "Editor, Triss's Toolbox",
};

export const SITE_AI_DISCLOSURE: AiDisclosure = {
  automated: [
    'Price rows, rate units and model names are copied from official vendor pricing pages by a scheduled sync script, then stored with a source URL and a checked date.',
    'Page layout, comparison tables and JSON-LD are generated from data files in this repository by a static site generator.',
  ],
  reviewedBy: 'Triss',
  reviewedAt: V2_CHECKED_AT,
  note: 'A human editor checks every source link, date stamp, scenario verdict and disclosure slot before a page is allowed to leave noindex. Automated output is never published unreviewed.',
};

export interface TrustPageDef {
  slug: string;
  path: string;
  title: string;
  description: string;
  summary: string;
  kicker: string;
  updatedAt: string;
  breadcrumbs: BreadcrumbItem[];
}

export const TRUST_PAGES: TrustPageDef[] = [
  {
    slug: 'about',
    path: '/about/',
    title: 'About Triss\'s Toolbox: Who Runs This Pricing Desk',
    description:
      'Who runs Triss\'s Toolbox, what the desk publishes, how it makes money, what is automated and what is still pending.',
    summary:
      'Triss\'s Toolbox is a small static editorial desk for LLM API pricing, cloud GPU hourly rates and developer tool alternatives. This page explains who edits the site, how money is made, what is automated and what is not bound yet.',
    kicker: 'ABOUT · EDITORIAL DESK',
    updatedAt: V2_CHECKED_AT,
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: 'About', href: '/about/' },
    ],
  },
  {
    slug: 'methodology',
    path: '/methodology/',
    title: 'Testing Methodology: How Prices and Benchmarks Are Checked',
    description:
      'How Triss\'s Toolbox checks prices, runs side-by-side benchmarks, keeps a price change log and decides when a page may be indexed.',
    summary:
      'This page documents the rules behind every table on the site: how prices are sourced and re-checked, how a side-by-side test is run, what a scenario verdict must contain, and the evidence a page needs before it can be indexed.',
    kicker: 'METHODOLOGY · TEST PROTOCOL',
    updatedAt: V2_CHECKED_AT,
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: 'Methodology', href: '/methodology/' },
    ],
  },
  {
    slug: 'disclosure',
    path: '/disclosure/',
    title: 'Affiliate Disclosure: How Partner Links Work Here',
    description:
      'How affiliate links are labelled on Triss\'s Toolbox, which rel attributes they carry, and why partner status never changes a verdict.',
    summary:
      'Triss\'s Toolbox may earn a commission when a reader buys through a partner link. This page states the exact wording used next to recommendations, the link attributes applied to every partner link, and the limits placed on partner slots.',
    kicker: 'DISCLOSURE · HOW WE GET PAID',
    updatedAt: V2_CHECKED_AT,
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: 'Disclosure', href: '/disclosure/' },
    ],
  },
  {
    slug: 'author/triss',
    path: '/author/triss/',
    title: 'Triss — Editor at Triss\'s Toolbox',
    description:
      'Author page for Triss, the stable pen name behind every page on Triss\'s Toolbox, with background, review process and pending contact details.',
    summary:
      'Triss is the stable pen name used by the single editor of Triss\'s Toolbox. This page lists what the editor actually does, which parts of a page are automated, and which details such as a direct contact channel are still pending.',
    kicker: 'AUTHOR · EDITOR PROFILE',
    updatedAt: V2_CHECKED_AT,
    breadcrumbs: [
      { label: 'Home', href: '/' },
      { label: 'Author', href: '/author/triss/' },
    ],
  },
];

export function getTrustPage(slug: string): TrustPageDef {
  const page = TRUST_PAGES.find((entry) => entry.slug === slug);
  if (!page) {
    throw new Error(`Unknown trust page: ${slug}`);
  }
  return page;
}
