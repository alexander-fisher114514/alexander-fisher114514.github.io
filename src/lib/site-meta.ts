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
    '价格数字、计费单位与模型名称由定时同步脚本从厂商官方定价页抓取并录入，每条记录都附带来源链接与核验日期。',
    '页面版式、对比表格与结构化数据由静态站点生成器根据数据文件自动生成。',
  ],
  reviewedBy: 'Triss',
  reviewedAt: V2_CHECKED_AT,
  note: '每条来源链接、核验日期、场景结论与披露信息都会经过人工编辑复核后才对外展示；自动生成的内容不会未经复核直接发布。',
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
    title: '关于 Triss\'s Toolbox：谁在维护这份价格手册',
    description:
      'Triss\'s Toolbox 由谁编辑、发布哪些内容、如何获得收入、哪些环节自动化、哪些数据仍待核验。',
    summary:
      'Triss\'s Toolbox 是一个小型静态编辑站点，专注整理大模型 API 价格、云 GPU 按小时报价与开发者工具平替方案。本页说明谁在编辑、站点如何获得收入、哪些环节由脚本自动完成、哪些数据仍待实测核验。',
    kicker: '关于 · 编辑台',
    updatedAt: V2_CHECKED_AT,
    breadcrumbs: [
      { label: '首页', href: '/' },
      { label: '关于', href: '/about/' },
    ],
  },
  {
    slug: 'methodology',
    path: '/methodology/',
    title: '核验方法：价格与实测数据如何校验',
    description:
      'Triss\'s Toolbox 如何核验价格、如何做同题双模型实测、如何记录价格变更日志，以及页面在什么条件下才对外展示。',
    summary:
      '本页说明站内每张表格背后的规则：价格从哪里取、多久复核一次；同题双模型实测怎么跑；场景结论必须包含哪些内容；一条数据需要哪些证据才允许对外展示。',
    kicker: '方法 · 测试协议',
    updatedAt: V2_CHECKED_AT,
    breadcrumbs: [
      { label: '首页', href: '/' },
      { label: '核验方法', href: '/methodology/' },
    ],
  },
  {
    slug: 'disclosure',
    path: '/disclosure/',
    title: '推广披露：合作链接如何处理',
    description:
      'Triss\'s Toolbox 如何标注推广链接、每个推广链接带什么属性，以及为什么合作关系从不影响结论。',
    summary:
      '读者通过合作推广链接购买时，Triss\'s Toolbox 可能获得佣金。本页说明推荐位旁使用的完整披露措辞、每个推广链接的标注方式，以及每页推广位数量上限。',
    kicker: '披露 · 收入方式',
    updatedAt: V2_CHECKED_AT,
    breadcrumbs: [
      { label: '首页', href: '/' },
      { label: '推广披露', href: '/disclosure/' },
    ],
  },
  {
    slug: 'author/triss',
    path: '/author/triss/',
    title: 'Triss — Triss\'s Toolbox 编辑',
    description:
      '作者页：Triss 是本站每位页面署名的固定笔名，说明其分工、复核流程与仍待补充的联系方式。',
    summary:
      'Triss 是 Triss\'s Toolbox 固定使用的笔名。本页列出编辑实际负责的工作、页面中哪些部分由脚本自动生成，以及直接联系方式等仍待补充的信息。',
    kicker: '作者 · 编辑档案',
    updatedAt: V2_CHECKED_AT,
    breadcrumbs: [
      { label: '首页', href: '/' },
      { label: '作者', href: '/author/triss/' },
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
