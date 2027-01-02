import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';

export const SITE_NAME = '小特效率库';
export const SITE_SUBTITLE = 'AI 全量数据库';
export const WECHAT_OA_NAME = '小特效率库';
/**
 * Snapshot date is read from the committed data snapshot. It is never a hardcoded
 * literal and never the build clock, so builds stay reproducible and the page
 * cannot show a stale date that no data backs.
 */
export function getSnapshotDate(): string {
  const doc = readJsonSync<{ checked_at?: string }>('data/models/measurements.json');
  const date = (doc.checked_at ?? '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('data/models/measurements.json 缺少合法 checked_at；禁止用写死日期兜底');
  }
  return date;
}

export interface ModelFactsField {
  key: string;
  label_zh: string;
  source_id: string;
  unit: string;
  note_zh: string;
  coverage: number;
  missing_reason: string | null;
}

export interface ModelFactsRow {
  model_key: string;
  slug: string;
  display_name: string;
  provider: string;
  license_type: 'proprietary' | 'open_weights' | 'open_source';
  release_date: string | null;
  knowledge_cutoff: string | null;
  tier: { label: string; release: string; source_id: string } | null;
  modalities: { input: string[]; output: string[]; is_text_only: boolean } | null;
  values: Record<string, number | null>;
  measured_at: Record<string, string | null>;
  specs: {
    context_window: number | null;
    max_output_tokens: number | null;
    input_per_mtok: number | null;
    output_per_mtok: number | null;
    price_source_id: string | null;
    price_checked_at: string | null;
  };
}

export interface ModelFactsDoc {
  schema_version: number;
  generated_at: string;
  note_zh: string;
  sources: { id: string; name: string; release?: string; url: string; license: string; tier_note?: string }[];
  fields: ModelFactsField[];
  coverage: Record<string, number>;
  rows: ModelFactsRow[];
}

export interface NewsItem {
  is_fixture_example?: boolean;
  id: string;
  title: string;
  category:
    | 'model_release'
    | 'price_change'
    | 'quota_freebie'
    | 'open_weights'
    | 'api_retirement'
    | 'benchmark_update'
    | 'tool_breakthrough';
  impact_level: 'S' | 'A' | 'B';
  publish_date: string;
  from_radar_48h?: boolean;
  add_to_model_changelog?: boolean;
  lifecycle_state: 'active_10d' | 'archived';
  summary: string;
  so_what: string;
  related_models?: string[];
  related_tools?: string[];
  related_perks?: string[];
  source_name: string;
  source_url: string;
}

export interface ToolCategory {
  id: string;
  label_zh: string;
  description: string;
}

export interface ToolItem {
  is_fixture_example?: boolean;
  slug: string;
  name: string;
  category_id:
    | 'chat-rag'
    | 'coding-agent'
    | 'local-inference'
    | 'eval-monitoring'
    | 'multimodal-create'
    | 'productivity-scripts';
  subtags?: string[];
  one_liner: string;
  highlights?: string[];
  github_url: string;
  stars: number | null;
  last_commit_at: string | null;
  maintenance_status?: 'active' | 'stable_low_freq' | 'stale_warning' | 'archived';
  license: string;
  deploy_difficulty: 'web_ready' | 'desktop_app' | 'docker_selfhost' | 'gpu_required';
  prerequisites?: string[];
  recommended_models?: string[];
  caveat: string | null;
  last_verified_at: string;
}

export interface PerkItem {
  is_fixture_example?: boolean;
  slug: string;
  title: string;
  track: 'evergreen' | 'limited';
  category: 'api-credit' | 'ai-subscriptions' | 'vps-domain-infra' | 'dev-edu-packs';
  benefit_headline: string;
  description?: string;
  status: 'active' | 'draft_unverified' | 'expired_archived';
  stock_verified: boolean;
  is_crypto_excluded_checked: boolean;
  expires_at: string | null;
  requirements: {
    credit_card: 'none' | 'domestic_ok' | 'foreign_card_required';
    new_user_only: boolean;
    region_note: string;
  };
  caveat?: string;
  official_url: string | null;
  last_verified_at: string;
}

export interface BundleSpec {
  id: string;
  index: string;
  kicker: string;
  tag: string;
  featured: boolean;
  title: string;
  target_audience: string;
  headline_metric: string;
  headline_unit: string;
  cost_note: string;
  items: {
    role: string;
    name: string;
    desc: string;
    href: string;
  }[];
  steps: string[];
}

export interface ResolvedOutboundAction {
  href: string | null;
  isSponsored: boolean;
  rel: string;
  disclosureLabel: string | null;
  hidden: boolean;
}

export interface SourceEntry {
  id: string;
  tier: string;
  role: string[];
  license: string;
  commercial_ok: boolean;
  attribution_required?: boolean;
  notes?: string;
  commercial_note?: string;
  caveat?: string;
  endpoints?: Record<string, string>;
  url?: string;
}

const ROOT_DIR = process.cwd();

function readJsonSync<T>(relPath: string): T {
  const full = path.join(ROOT_DIR, relPath);
  return JSON.parse(fs.readFileSync(full, 'utf-8')) as T;
}

let cachedFacts: ModelFactsDoc | null = null;
export function getModelFacts(): ModelFactsDoc {
  if (cachedFacts) return cachedFacts;
  cachedFacts = readJsonSync<ModelFactsDoc>('data/models/model-facts.json');
  return cachedFacts;
}

// 排序只按上游字段（LiveBench 推理原始分），缺测排最后；这是榜单内排序，不是合成分。
export function getAllModels(): ModelFactsRow[] {
  const rows = [...getModelFacts().rows];
  rows.sort((a, b) => {
    const va = a.values.livebench_reasoning;
    const vb = b.values.livebench_reasoning;
    if (va === null && vb === null) return a.display_name.localeCompare(b.display_name);
    if (va === null) return 1;
    if (vb === null) return -1;
    if (vb !== va) return vb - va;
    return a.display_name.localeCompare(b.display_name);
  });
  return rows;
}

export function getModelBySlug(slug: string): ModelFactsRow | undefined {
  return getModelFacts().rows.find((row) => row.slug === slug);
}

export function getFieldMeta(key: string): ModelFactsField | undefined {
  return getModelFacts().fields.find((field) => field.key === key);
}

export interface RankingSubscriptionPlan {
  id: string;
  provider: string;
  plan_name: string;
  plan_type: string;
  region: string;
  currency: string;
  price_usd_monthly: number | null;
  price_cny_monthly: number | null;
  monthly_usd_equiv: number | null;
  annual_price_usd: number | null;
  annual_price_cny: number | null;
  billing_cycle: string | null;
  bundled_credit_usd_monthly: number | null;
  bundled_credit_kind: string | null;
  quota_disclosure: string | null;
  limits_details: string | null;
  api_vs_sub_note: string | null;
  official_url: string | null;
  verified_at: string | null;
}

export interface RankingSubscriptionProfile {
  status: 'paid' | 'no_consumer_subscription' | 'not_mapped';
  status_label: string;
  note: string | null;
  provider_note: string | null;
  min_monthly_usd: number | null;
  min_plan_id: string | null;
  min_plan_name: string | null;
  min_plan_provider: string | null;
  min_plan_price_native: number | null;
  min_plan_currency: string | null;
  paid_plans: RankingSubscriptionPlan[];
  free_plans: RankingSubscriptionPlan[];
  unpriced_plans: RankingSubscriptionPlan[];
  earliest_paid_annual_usd: number | null;
  verified_at: string | null;
}

export interface SubscriptionsDoc {
  schema_version: number;
  title: string;
  verified_at: string;
  currency_basis: string;
  fx_cny_per_usd: number;
  policy: string;
  provider_status_notes: Record<string, string>;
  model_notes: Record<string, string>;
  uncovered_providers: string[];
  plans: (RankingSubscriptionPlan & { model_ids: string[]; included_models: string[]; mapping_note?: string | null })[];
}

export interface ArenaChineseRow {
  model_name: string;
  base_name: string;
  tier: string | null;
  organization: string | null;
  model_license: string | null;
  rank: number;
  rating: number;
  rating_lower: number;
  rating_upper: number;
  variance: number;
  vote_count: number | null;
}

export interface ArenaChineseDoc {
  schema_version: number;
  board_id: string;
  label_zh: string;
  counted_in_capability: boolean;
  category: string;
  config: string;
  split: string;
  dataset: string;
  dataset_url: string;
  parquet_url: string;
  parquet_sha256: string;
  parquet_bytes: number;
  revision: string | null;
  dataset_last_modified: string | null;
  publish_date: string;
  license: string;
  license_url: string;
  attribution: string;
  note_zh: string;
  row_count: number;
  rows: ArenaChineseRow[];
}

export function getArenaChinese(): ArenaChineseDoc {
  return readJsonSync<ArenaChineseDoc>('data/models/arena-chinese.json');
}

export interface ReferenceBoardRow {
  display_name: string;
  canonical_model_id?: string | null;
  raw_name?: string;
  metric?: string;
  raw_score?: number | null;
  total_score?: number | null;
  total_rank?: number | null;
  board_rank?: number | null;
  board_total?: number | null;
  tier?: string;
  sample?: string;
  measured_at?: string;
  source_url?: string;
  subjects?: Record<string, [number, number]>;
}

export interface ReferenceBoard {
  board_id: string;
  label_zh: string;
  counted_in_capability: boolean;
  source_name: string;
  source_url: string;
  repo_url?: string;
  release: string;
  measured_at: string;
  license: string;
  license_note: string;
  scoring: string;
  coverage_note: string;
  caveats: string[];
  rows: ReferenceBoardRow[];
  missing: string[];
}

export interface ReferenceBoardsDoc {
  schema_version: number;
  note_zh: string;
  boards: ReferenceBoard[];
  math_status: {
    dimension: string;
    verdict: string;
    reason: string;
    considered: {
      source: string;
      benchmark_files?: string[];
      coverage_static?: string;
      reject_reason_zh: string;
    }[];
    note_zh?: string;
  };
}

export function getReferenceBoards(): ReferenceBoardsDoc {
  return readJsonSync<ReferenceBoardsDoc>('data/models/reference-boards.json');
}

export interface EpochDisplayBoardRow {
  model_key: string;
  display_name: string;
  model_version: string;
  group: string;
  effort: string | null;
  tested_at: string | null;
  score: number;
  mean_score: number;
  stderr: number;
  release_date: string;
  organization: string;
  log_url?: string;
  started_at?: string;
  match_note: string;
}

export interface EpochDisplayRow {
  model_version: string;
  score: number;
  mean_score: number;
  stderr: number;
  release_date: string;
  organization: string;
  log_url?: string;
  started_at?: string;
}

export interface EpochDisplayDoc {
  schema_version: number;
  source: {
    id: string;
    name: string;
    download_url: string;
    page_url: string;
    zip_sha256: string;
    zip_bytes: number;
    retrieved_at: string;
    license: string;
    license_url: string;
    license_quote: string;
    citation: string;
    counted_in_capability: boolean;
    note_zh: string;
  };
  factuality: {
    board_id: string;
    label_zh: string;
    dataset_sha256: string;
    dataset_rows: number;
    metric: string;
    grader_note: string;
    coverage_note: string;
    caveats: string[];
    board_rows: EpochDisplayBoardRow[];
    rows: EpochDisplayRow[];
  };
  math: {
    board_id: string;
    label_zh: string;
    dataset_sha256: string;
    dataset_rows: number;
    metric: string;
    board_rows: EpochDisplayBoardRow[];
    rows: EpochDisplayRow[];
  };
}

export interface EpochCoverageBenchmark {
  file: string;
  benchmark: string;
  rows: number;
  score_column: string;
  score_scale: number;
  external: boolean;
  dimension: string | null;
  coverage: number;
  matched: number;
  spread: number | null;
  spread_doubtful: boolean;
  ceiling_share: number;
  verdict: string;
  reason: string;
  matched_rows: {
    name: string;
    model_key: string;
    score: number;
    model_version: string;
    group: string;
    effort: string | null;
    tested_at: string | null;
    match_note: string;
  }[];
  missing: string[];
  missing_detail: { name: string; model_key: string; reason: string }[];
}

export interface EpochCoverageDoc {
  schema_version: number;
  source: {
    id: string;
    zip_url: string;
    zip_sha256: string;
    license: string;
    license_url: string;
    citation: string;
    retrieved_at: string;
    counted_in_capability: boolean;
    note_zh: string;
  };
  thresholds: { coverage_min: number; spread_min: number; saturation_max: number; ceiling: number };
  board_models: number;
  tally: Record<string, number>;
  benchmarks: EpochCoverageBenchmark[];
}

export interface ExperimentalBoardRow {
  model_key: string;
  display_name: string;
  value: number;
  rank: number;
  tied: boolean;
}

export interface ExperimentalBoard {
  board_id: string;
  label_zh: string;
  counted_in_capability: boolean;
  source_id: string;
  source_name: string;
  source_url: string;
  leaderboard_url: string;
  release: string | null;
  license: string;
  category: string;
  tasks: string[];
  grading_zh: string;
  caveats: string[];
  coverage: { covered: number; total: number };
  coverage_pct: number;
  span: number | null;
  median: number | null;
  missing: string[];
  rows: ExperimentalBoardRow[];
}

export interface ExperimentalBoardsDoc {
  schema_version: number;
  rule_version: string;
  note_zh: string;
  board_size: number;
  multimodal_counted: boolean;
  multimodal_status_zh: string;
  candidates: {
    source: string;
    coverage_zh: string;
    grading_zh: string;
    verdict: string;
    reason_zh: string;
  }[];
  boards: ExperimentalBoard[];
}

export function getExperimentalBoards(): ExperimentalBoardsDoc {
  return readJsonSync<ExperimentalBoardsDoc>('data/models/experimental-boards.json');
}

export function getEpochCoverage(): EpochCoverageDoc {
  return readJsonSync<EpochCoverageDoc>('data/models/epoch-coverage.json');
}

export function getEpochDisplay(): EpochDisplayDoc {
  return readJsonSync<EpochDisplayDoc>('data/models/epoch-display.json');
}

export { matchArenaChineseRows, normalizeBoardName, matchEpochRows, normalizeEpochName } from './board-match.js';

export function getSubscriptions(): SubscriptionsDoc {
  return readJsonSync<SubscriptionsDoc>('data/models/subscriptions.json');
}

export function formatContextWindow(tokens: number | null): string {
  if (tokens === null || !Number.isFinite(tokens)) return '暂无公开实测';
  if (tokens >= 1000000) {
    const m = Math.round((tokens / 1000000) * 10) / 10;
    return `${m}M`;
  }
  return `${Math.round(tokens / 1000)}K`;
}

export function formatMetricOrNull(
  value: number | null | undefined,
  opts: { digits?: number; prefix?: string; suffix?: string } = {}
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '暂无公开实测';
  }
  const { digits = 1, prefix = '', suffix = '' } = opts;
  return `${prefix}${value.toFixed(digits)}${suffix}`;
}

export const NEWS_CATEGORY_LABELS: Record<NewsItem['category'], string> = {
  model_release: '新模型',
  price_change: '降价提额',
  quota_freebie: '限免机会',
  open_weights: '开源突破',
  api_retirement: '接口退场',
  benchmark_update: '基准更新',
  tool_breakthrough: '开源突破',
};

export function getAllNews(): NewsItem[] {
  const list = readJsonSync<NewsItem[]>('data/news/news.json').filter((n) => !n.is_fixture_example);
  return list.sort((a, b) => b.publish_date.localeCompare(a.publish_date));
}

export function daysBetween(fromIsoDate: string, toIsoDate: string = getSnapshotDate()): number {
  const a = new Date(`${fromIsoDate}T00:00:00Z`).getTime();
  const b = new Date(`${toIsoDate}T00:00:00Z`).getTime();
  return Math.round((b - a) / (24 * 3600 * 1000));
}

export function getActive10dNews(): NewsItem[] {
  return getAllNews().filter(
    (item) => item.lifecycle_state === 'active_10d' && daysBetween(item.publish_date) <= 10
  );
}

export function getChangelogNews(): NewsItem[] {
  return getAllNews().filter(
    (item) =>
      item.add_to_model_changelog === true ||
      ['model_release', 'price_change', 'quota_freebie', 'open_weights', 'api_retirement'].includes(item.category)
  );
}

export function getArchivedNews(): NewsItem[] {
  return getAllNews().filter(
    (item) => item.lifecycle_state === 'archived' || daysBetween(item.publish_date) > 10
  );
}

export function getToolCategories(): ToolCategory[] {
  return readJsonSync<ToolCategory[]>('data/tools/tool-categories.json');
}

export function getAllTools(): ToolItem[] {
  return readJsonSync<ToolItem[]>('data/tools/tools.json').filter((t) => !t.is_fixture_example);
}

export function getOssToolCount(): number {
  return readJsonSync<unknown[]>('public/data/tools-oss.json').length;
}

export const DEPLOY_DIFFICULTY_LABELS: Record<ToolItem['deploy_difficulty'], string> = {
  web_ready: '在线免部署',
  desktop_app: '桌面客户端',
  docker_selfhost: 'Docker 自托管',
  gpu_required: '需 GPU',
};

export const MAINTENANCE_LABELS: Record<NonNullable<ToolItem['maintenance_status']>, string> = {
  active: '活跃维护',
  stable_low_freq: '已稳定 / 低频',
  stale_warning: '长期未更新',
  archived: '已归档',
};

export const PERK_CATEGORY_LABELS: Record<PerkItem['category'], string> = {
  'api-credit': 'API 与云算力',
  'ai-subscriptions': 'AI 编程与效率订阅',
  'vps-domain-infra': 'VPS / 域名 / 建站',
  'dev-edu-packs': '开发者与教育包',
};

export const CREDIT_CARD_LABELS: Record<PerkItem['requirements']['credit_card'], string> = {
  none: '免绑卡',
  domestic_ok: '国内支付可用',
  foreign_card_required: '需外币卡',
};

export function getClassifiedPerks(today: string = getSnapshotDate()) {
  const raw = readJsonSync<PerkItem[]>('data/perks/perks.json').filter((p) => !p.is_fixture_example);
  // Strict rule: filter out draft_unverified / unverified stock; never render them on frontend
  const verified = raw.filter((p) => p.status !== 'draft_unverified' && p.stock_verified === true);

  const evergreen: PerkItem[] = [];
  const limited: (PerkItem & { days_remaining: number | null })[] = [];
  const expired: PerkItem[] = [];

  for (const item of verified) {
    const isExpiredByDate = Boolean(item.expires_at && item.expires_at < today);
    if (item.status === 'expired_archived' || isExpiredByDate) {
      expired.push({ ...item, status: 'expired_archived' });
      continue;
    }
    if (item.track === 'limited') {
      const rem = item.expires_at ? Math.max(0, -daysBetween(item.expires_at, today)) : null;
      limited.push({ ...item, days_remaining: rem });
    } else {
      evergreen.push(item);
    }
  }

  return { evergreen, limited, expired };
}

export function getBundles(): BundleSpec[] {
  return readJsonSync<BundleSpec[]>('data/perks/bundles.json');
}

// 站点为非商用项目：不接返佣、不做推广跳转，外链一律直达官方地址。
export function resolveOutboundAction(opts: {
  officialUrl?: string | null;
  srcPage?: string;
  slot?: string;
}): ResolvedOutboundAction {
  const href =
    typeof opts.officialUrl === 'string' && opts.officialUrl.startsWith('https://')
      ? opts.officialUrl
      : null;
  return {
    href,
    isSponsored: false,
    rel: 'noopener noreferrer',
    disclosureLabel: null,
    hidden: !href,
  };
}

export function getSourcesRegistry(): { allowed: SourceEntry[]; blocked: SourceEntry[] } {
  const raw = fs.readFileSync(path.join(ROOT_DIR, 'sources.yaml'), 'utf-8');
  const parsed = parseYaml(raw) as { sources: SourceEntry[] };
  return { allowed: parsed.sources, blocked: [] };
}

export function getTickerSummary() {
  const models = getAllModels();
  const snapshotDate = getSnapshotDate();
  const changes = getChangelogNews().filter((n) => daysBetween(n.publish_date) <= 10);
  const { evergreen, limited } = getClassifiedPerks();
  return {
    snapshotDate,
    changeCount: changes.length,
    verifiedPerkCount: evergreen.length + limited.length,
    latestHeadline: changes[0]?.title || '主流模型多渠道定价与上游实测基线已同步',
  };
}

export interface SearchEntry {
  title: string;
  subtitle: string;
  category: '模型' | '工具' | '福利' | '动态' | '栏目';
  href: string;
  keywords: string;
}

export function getGlobalSearchIndex(): SearchEntry[] {
  const models = getAllModels();
  const tools = getAllTools();
  const { evergreen, limited } = getClassifiedPerks();
  const news = getActive10dNews();

  return [
    ...models.map((m) => ({
      title: m.display_name,
      subtitle: `${m.provider} · ${m.tier ? `档位 ${m.tier.label}` : '档位未注明'}`,
      category: '模型' as const,
      href: `/models/${m.slug}/`,
      keywords: `${m.display_name} ${m.provider} ${m.slug} ${m.license_type}`,
    })),
    ...tools.map((t) => ({
      title: t.name,
      subtitle: t.one_liner,
      category: '工具' as const,
      href: `/tools/${t.slug}/`,
      keywords: `${t.name} ${t.slug} ${(t.subtags || []).join(' ')} ${t.license}`,
    })),
    ...[...evergreen, ...limited].map((p) => ({
      title: p.title,
      subtitle: p.benefit_headline,
      category: '福利' as const,
      href: `/perks/#${p.slug}`,
      keywords: `${p.title} ${p.benefit_headline} ${PERK_CATEGORY_LABELS[p.category]}`,
    })),
    ...news.map((n) => ({
      title: n.title,
      subtitle: `${n.publish_date} · ${NEWS_CATEGORY_LABELS[n.category]}`,
      category: '动态' as const,
      href: `/news/#${n.id}`,
      keywords: `${n.title} ${n.summary}`,
    })),
    {
      title: '模型库与七维对比工作台',
      subtitle: '多模型雷达叠加、场景权重切换与月成本测算',
      category: '栏目',
      href: '/models/',
      keywords: '模型对比 原始值 规格 价格 上下文',
    },
    {
      title: '模型榜单：来源总览与各来源分榜',
      subtitle: '每个来源单独一栏：LiveBench 七子项、Arena 中文偏好、实验性专项与外链清单',
      category: '栏目',
      href: '/rankings/',
      keywords: '榜单 来源 原始值 LiveBench Arena 中文偏好 实验性',
    },
    {
      title: '模型异动日志',
      subtitle: '降价、新权重释出与旧接口退场时间轴',
      category: '栏目',
      href: '/news/changes/',
      keywords: '降价 异动 变更日志 退场',
    },
    {
      title: '场景省钱套装',
      subtitle: '零显卡起步、独立开发 API 控本与长文档文献组合',
      category: '栏目',
      href: '/perks/bundles/',
      keywords: '省钱套装 组合 推荐 起步',
    },
    {
      title: '评测口径与来源清单',
      subtitle: '上游聚合口径、七项 LiveBench 实测的判分方式与缺测标注原则',
      category: '栏目',
      href: '/about/',
      keywords: '关于 口径 公式 方法论',
    },
    {
      title: '非商用声明与数据署名',
      subtitle: '上游商用协议清单与榜单绝对中立承诺',
      category: '栏目',
      href: '/disclosure/',
      keywords: '披露 非商用 许可证 MIT CC-BY',
    },
  ];
}
