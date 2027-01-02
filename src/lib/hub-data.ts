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
  const doc = readJsonSync<{ snapshot_date?: string }>('data/models/rankings.json');
  const date = doc.snapshot_date;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('data/models/rankings.json 缺少合法 snapshot_date；禁止用写死日期兜底');
  }
  return date;
}

export type DimensionKey =
  | 'reasoning'
  | 'coding_tools'
  | 'language_instruction'
  | 'multimodal'
  | 'agentic'
  | 'speed'
  | 'value';

export const DIMENSION_KEYS: DimensionKey[] = [
  'reasoning',
  'coding_tools',
  'language_instruction',
  'multimodal',
  'agentic',
  'speed',
  'value',
];

export interface ModelVariant {
  variant_id: string;
  thinking_tier: 'none' | 'low' | 'medium' | 'high' | 'xhigh' | 'max' | 'default';
  snapshot_date: string;
  context_window: number | null;
  max_output_tokens: number | null;
  composite_score: number | null;
  value_score: number | null;
  est_cost_per_task_usd: number | null;
  ttft_ms: number | null;
  tps: number | null;
}

export interface ModelDimensionDetail {
  score: number | null;
  highlights: string[];
  pitfalls: string[];
  best_for: string;
  source_refs: string[];
}

export interface ModelChannel {
  channel_name: string;
  channel_type: 'official' | 'aggregator' | 'cloud_host' | 'local_selfhost';
  input_price_per_m: number | null;
  output_price_per_m: number | null;
  cached_input_price_per_m: number | null;
  currency: string;
  cn_accessible: 'direct' | 'proxy_needed' | 'limited';
  zdr_supported: boolean | null;
  quantization: string | null;
  ttft_ms: number | null;
  tps: number | null;
  official_url: string | null;
}

export interface ModelCard {
  is_fixture_example?: boolean;
  canonical_model_id: string;
  slug: string;
  display_name: string;
  provider: string;
  license_type: 'proprietary' | 'open_weights' | 'open_source';
  release_date: string | null;
  modalities: {
    input: string[];
    output: string[];
    is_text_only: boolean;
  };
  capabilities: {
    reasoning?: boolean | null;
    tool_calling?: boolean | null;
    structured_output?: boolean | null;
    prompt_caching?: boolean | null;
    batch_api?: boolean | null;
  };
  avatar: {
    image_url: string | null;
    placeholder_code: string;
    placeholder_palette?: [string, string];
    creator_credit: string | null;
    license_note: string | null;
  };
  positioning: {
    summary_one_liner: string;
    tags: string[];
    best_tier: string;
  };
  variants: ModelVariant[];
  dimensions: Record<DimensionKey, ModelDimensionDetail>;
  verdict: {
    replacement_for: string;
    avoid_when: string[];
    routing_combo: string;
  };
  channels: ModelChannel[];
  external_notes?: {
    ai_decathlon_score?: number | null;
    ai_decathlon_caveat?: string | null;
    swebench_verified_historical?: number | null;
  };
  relations?: {
    alternatives?: string[];
    recommended_tools?: string[];
    changelog_ids?: string[];
  };
  ranking?: {
    capability_score: number | null;
    capability_se: number | null;
    capability_tier: number | null;
    capability_rank_interval: [number, number] | null;
    dual_value_score: number | null;
    api_value_score: number | null;
    subscription_value_score: number | null;
    subscription_status: string;
    subscription_min_monthly_usd: number | null;
  };
  last_verified_at: string;
  sources: {
    source_id: string;
    source_url: string;
    snapshot_date: string;
    license: string;
  }[];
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

let cachedModels: ModelCard[] | null = null;
export function getAllModels(): ModelCard[] {
  if (cachedModels) return cachedModels;
  const dir = path.join(ROOT_DIR, 'data', 'models', 'cards');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  const cards = files
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf-8')) as ModelCard)
    .filter((c) => !c.is_fixture_example);

  cards.sort((a, b) => {
    const sa = a.variants[0]?.composite_score ?? -1;
    const sb = b.variants[0]?.composite_score ?? -1;
    if (sb !== sa) return sb - sa;
    return (b.variants[0]?.value_score ?? -1) - (a.variants[0]?.value_score ?? -1);
  });
  cachedModels = cards;
  return cards;
}

export function getModelBySlug(slug: string): ModelCard | undefined {
  return getAllModels().find((m) => m.slug === slug);
}

export interface RankingValueInfo {
  api_score: number | null;
  api_cost_per_task_usd: number | null;
  subscription_score: number | null;
  dual_score: number | null;
  min_monthly_usd: number | null;
  subscription_status: 'paid' | 'no_consumer_subscription' | 'not_mapped';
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

export interface RankingRow {
  slug: string;
  canonical_model_id: string;
  model_key: string;
  display_name: string;
  provider: string | null;
  tier: string;
  dims: Record<string, number | null>;
  raw: Record<string, number | null>;
  sources: Record<string, string | null>;
  value: RankingValueInfo;
  subscription: RankingSubscriptionProfile;
}

export interface RankingEntry {
  rank: number;
  slug: string;
  canonical_model_id: string;
  display_name: string;
  provider: string | null;
  score: number;
  present: number;
  dims: Record<string, number | null>;
  value: RankingValueInfo;
}

export interface RankingPendingEntry {
  slug: string;
  canonical_model_id: string;
  display_name: string;
  provider: string | null;
  present: number;
  gate: number;
  missing: string[];
}

export interface RankingDimensionItem {
  rank: number;
  slug: string;
  canonical_model_id: string;
  display_name: string;
  provider: string | null;
  score: number;
  raw: number | null;
  source: string | null;
  value: {
    api_score: number | null;
    subscription_score: number | null;
    cost_per_task_usd: number | null;
    min_monthly_usd: number | null;
    subscription_status: string;
  } | null;
}

export interface RankingDimensionView {
  key: string;
  label_zh: string;
  source_name: string;
  source_note: string;
  raw_label: string;
  raw_unit: string;
  ranked: RankingDimensionItem[];
  pending: { slug: string; canonical_model_id: string; display_name: string; provider: string | null }[];
}

export interface RankingsDoc {
  schema_version: number;
  generated_at: string;
  snapshot_date: string;
  config_version: string;
  formulas: {
    dual_value: {
      api_weight: number;
      subscription_weight: number;
      sub_price_min_usd: number;
      sub_price_max_usd: number;
      sub_score_min: number;
      sub_score_max: number;
      fx_cny_per_usd: number;
      description: string;
    };
  };
  rows: RankingRow[];
  by_dimension: Record<string, RankingDimensionView>;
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

let cachedRankings: RankingsDoc | null = null;
export function getRankings(): RankingsDoc {
  if (cachedRankings) return cachedRankings;
  cachedRankings = readJsonSync<RankingsDoc>('data/models/rankings.json');
  return cachedRankings;
}

export function getRankingRow(canonicalModelId: string): RankingRow | undefined {
  return getRankings().rows.find((row) => row.canonical_model_id === canonicalModelId);
}

export interface CapabilityDimension {
  key: string;
  label_zh: string;
  metric: string;
  raw: number;
  score: number;
  standard_error: number;
}

export interface CapabilityRow {
  model_key: string;
  display_name: string;
  status: 'ranked';
  rank: number;
  rank_low: number;
  rank_high: number;
  tier: number;
  source_tier: string;
  tier_source: string;
  tier_release: string;
  measured_at: string | null;
  source_url: string | null;
  score: number;
  variance: number;
  standard_error: number;
  dimensions: CapabilityDimension[];
}

export interface CapabilityBoardDoc {
  version: string;
  rule_version: string;
  generated_at: string;
  source: { id: string; name: string; release: string; table_url: string; license: string; commercial_ok: boolean };
  tiers_config: { release: string; label_zh: string; note: string; by_model: Record<string, string> };
  tier_threshold: number;
  simulation: { seed: number; iterations: number; low_quantile: number; high_quantile: number };
  dimensions: { key: string; label_zh: string; metric: string; lower: number; upper: number; weight: number; n: number }[];
  notes: string[];
  rows: CapabilityRow[];
  pending: { model_key: string; display_name: string; status: 'pending'; reasons: string[] }[];
  tiers: { tier: number; label_zh: string; members: string[] }[];
  summary: { ranked: number; pending: number; tier_sizes: number[] };
}

export function getCapabilityBoard(): CapabilityBoardDoc {
  return readJsonSync<CapabilityBoardDoc>('data/models/capability.json');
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
    considered: { source: string; coverage: string; rejected_because: string }[];
  };
}

export function getReferenceBoards(): ReferenceBoardsDoc {
  return readJsonSync<ReferenceBoardsDoc>('data/models/reference-boards.json');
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
    rows: EpochDisplayRow[];
  };
  math: {
    board_id: string;
    label_zh: string;
    dataset_sha256: string;
    dataset_rows: number;
    metric: string;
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
  missing: string[];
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

export interface CapabilitySubitem {
  key: string;
  label_zh: string;
  metric: string;
  raw_field: string;
  counted: boolean;
  weight: number;
  lower: number | null;
  upper: number | null;
  sample_n: number | null;
  grading: string;
  grading_zh: string;
}

export interface CapabilityVisualRow {
  model_key: string;
  display_name: string;
  status: string;
  tier: string | null;
  tier_release: string | null;
  measured_at: string | null;
  source_url: string | null;
  capability_score: number | null;
  variance: number | null;
  standard_error: number | null;
  rank: number | null;
  rank_low: number | null;
  rank_high: number | null;
  provisional_reasons: string[];
  subitems: Record<string, { raw: number | null; score: number | null; standard_error: number | null }>;
  specs: {
    ttft_ms: number | null;
    tps: number | null;
    context_window: number | null;
    input_per_mtok: number | null;
    output_per_mtok: number | null;
    cost_per_task_usd: number | null;
  };
}

export interface CapabilityVisualsDoc {
  schema_version: number;
  generated_at: string;
  rule_version: string;
  source: { id: string; name: string; release: string; table_url: string; license: string };
  scoring: {
    method: string;
    note_zh: string;
    dimensions: { key: string; label_zh: string; lower: number; upper: number; weight: number; n: number }[];
    tier_threshold: number;
    simulation: { seed: number; iterations: number; low_quantile: number; high_quantile: number };
  };
  subitems: CapabilitySubitem[];
  median: Record<string, number | null>;
  excluded_text: string;
  multimodal_covered: number;
  rows: CapabilityVisualRow[];
  pending: CapabilityVisualRow[];
}

export function getCapabilityVisuals(): CapabilityVisualsDoc {
  return readJsonSync<CapabilityVisualsDoc>('data/models/capability-visuals.json');
}

export interface ExperimentalBoardRow {
  model_key: string;
  display_name: string;
  capability_score: number;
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

export function computePeerAverageDims(target: ModelCard): (number | null)[] {
  const models = getAllModels();
  const targetScore = target.variants[0]?.composite_score ?? 60;
  // Compare against peer tier within +/- 18 composite points (or full catalog if small)
  const peers = models.filter((m) => {
    const s = m.variants[0]?.composite_score;
    return s !== null && Math.abs(s - targetScore) <= 18;
  });
  const pool = peers.length >= 4 ? peers : models;
  return DIMENSION_KEYS.map((key) => {
    const vals = pool
      .map((m) => m.dimensions[key]?.score)
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    if (vals.length === 0) return null;
    const avg = vals.reduce((sum, n) => sum + n, 0) / vals.length;
    return Math.round(avg * 10) / 10;
  });
}

export function countValidDimensions(card: ModelCard): number {
  return DIMENSION_KEYS.filter((k) => typeof card.dimensions[k]?.score === 'number').length;
}

export function isCnDirectModel(card: ModelCard): boolean {
  return card.channels.some((ch) => ch.cn_accessible === 'direct' && ch.channel_type !== 'local_selfhost');
}

export function hasPromptCachePrice(card: ModelCard): boolean {
  return (
    card.capabilities?.prompt_caching === true ||
    card.channels.some((ch) => typeof ch.cached_input_price_per_m === 'number' && ch.cached_input_price_per_m > 0)
  );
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
    latestHeadline: changes[0]?.title || '主流模型多渠道定价与能力分基线已同步',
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
      subtitle: `${m.provider} · ${m.positioning.summary_one_liner}`,
      category: '模型' as const,
      href: `/models/${m.slug}/`,
      keywords: `${m.display_name} ${m.provider} ${m.slug} ${m.positioning.tags.join(' ')}`,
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
      keywords: '模型对比 排行榜 雷达图 性价比 价格',
    },
    {
      title: '模型榜单：能力主榜 · 分项同源榜',
      subtitle: '能力主榜（LiveBench 三项 · 固定标尺 · 含误差与梯队）与六个单维分项同源榜',
      category: '栏目',
      href: '/rankings/',
      keywords: '榜单 排名 能力分 分项 性价比 订阅 双轨',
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
      title: '评测口径与归一化公式',
      subtitle: '能力主榜固定标尺、LiveBench 七项实测与分项同源榜来源',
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
