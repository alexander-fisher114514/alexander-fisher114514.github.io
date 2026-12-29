/**
 * Build-time readers for the "live desk" hub /models/ (which since 2026-12-30
 * absorbs the former /ranking/, /benchmarks/ and /price-watch/ pages), the
 * cross-year deadline list and the /go/ affiliate
 * placeholder slots. Everything here is derived from files already committed
 * under data/ — no network calls, no invented numbers.
 */
import fs from 'node:fs';
import path from 'node:path';
import overviewRaw from '../../data/benchmarks/overview-20261229.json';
import priceWatchRaw from '../../data/price-watch-pages.json';
import priceHashStateRaw from '../../data/price-hashes/state.json';
import deadlinesRaw from '../../data/deadlines-2027.json';
import goSlotsRaw from '../../data/affiliate-go-slots.json';
import { getKeywordSeeds } from './keyword-seeds';

/* ------------------------------------------------------------------ */
/* benchmarks                                                          */
/* ------------------------------------------------------------------ */
export interface BenchmarkSide {
  model: string;
  ok: number;
  error: number;
  ttft_ms_p50: number;
  ttft_ms_p95: number;
  tokens_per_sec_mean: number | null;
  /** True when the streaming response was not incremental (tps is distorted). */
  tpsSuppressed: boolean;
  total_ms_p50: number | null;
}

export interface BenchmarkPair {
  slug: string;
  title: string;
  generatedAt: string;
  generatedAtBeijing: string;
  complete: boolean;
  a: BenchmarkSide;
  b: BenchmarkSide;
  promptsOkBothSides: number;
}

export interface BenchmarkBatch {
  checkedAt: string;
  keyLabel: string;
  spendUsd: number;
  maxBudgetUsd: number;
  promptSetId: string;
  promptCount: number;
  categories: { name: string; count: number }[];
  pairs: BenchmarkPair[];
}

const TPS_SUPPRESSED_SLUGS = new Set(['kimi-k3.1-pro-vs-claude-sonnet-5-6']);
const CATEGORY_LABEL: Record<string, string> = {
  summary: '摘要',
  code: '代码',
  'long-form': '长文',
  structured: '结构化输出',
};

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function readBenchmarkCsv(slug: string): Record<string, string>[] {
  const file = path.join(process.cwd(), 'data', 'benchmarks', `${slug}.csv`);
  if (!fs.existsSync(file)) return [];
  const lines = fs.readFileSync(file, 'utf-8').trim().split(/\r?\n/);
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const cells = parseCsvLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = cells[i] ?? '';
    });
    return row;
  });
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((x, y) => x - y);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function beijingTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const bj = new Date(d.getTime() + 8 * 3600 * 1000);
  return `${bj.toISOString().slice(0, 10)} ${bj.toISOString().slice(11, 16)}（北京时间）`;
}

const PAIR_TITLE: Record<string, string> = {
  'chatgpt-vs-claude': 'ChatGPT（GPT-6.2 Sol）对 Claude Sonnet 5.6',
  'claude-vs-openai-luna': 'Claude Sonnet 5.6 对 GPT-6 Luna',
  'glm-5.4-vs-openai-luna': 'GLM-5.4 对 GPT-6 Luna',
  'kimi-k3.1-pro-vs-claude-sonnet-5-6': 'Kimi K3.1 Pro 对 Claude Sonnet 5.6',
};

export function getBenchmarkBatch(): BenchmarkBatch {
  const overview = overviewRaw as unknown as {
    checked_at: string;
    key: string;
    key_spend_usd: number;
    key_max_budget_usd: number;
    pairs: Record<
      string,
      {
        models: { A: string; B: string };
        A: { ok: number; error: number; ttft_ms_p50: number; ttft_ms_p95: number; tokens_per_sec_mean: number };
        B: { ok: number; error: number; ttft_ms_p50: number; ttft_ms_p95: number; tokens_per_sec_mean: number };
        complete: boolean;
        generated_at: string;
      }
    >;
  };

  const promptSetFile = path.join(process.cwd(), 'data', 'benchmarks', 'prompt-set-v1.json');
  const categories: { name: string; count: number }[] = [];
  let promptSetId = 'prompt-set-v1';
  let promptCount = 0;
  if (fs.existsSync(promptSetFile)) {
    const ps = JSON.parse(fs.readFileSync(promptSetFile, 'utf-8')) as {
      id?: string;
      prompt_set_id?: string;
      prompts?: { category?: string }[];
      items?: { category?: string }[];
    };
    promptSetId = ps.id ?? ps.prompt_set_id ?? promptSetId;
    const list = ps.prompts ?? ps.items ?? [];
    promptCount = list.length;
    const counts = new Map<string, number>();
    for (const p of list) {
      const key = p.category ?? 'other';
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    for (const [key, count] of counts) {
      categories.push({ name: CATEGORY_LABEL[key] ?? key, count });
    }
  }

  const pairs: BenchmarkPair[] = [];
  for (const [slug, raw] of Object.entries(overview.pairs)) {
    const rows = readBenchmarkCsv(slug);
    const sideFor = (side: 'A' | 'B'): BenchmarkSide => {
      const s = raw[side];
      const sideRows = rows.filter((r) => r.side === side);
      const totals = sideRows.map((r) => Number(r.total_ms)).filter((n) => Number.isFinite(n) && n > 0);
      const suppressed = TPS_SUPPRESSED_SLUGS.has(slug) && side === 'A';
      return {
        model: raw.models[side],
        ok: s.ok,
        error: s.error,
        ttft_ms_p50: s.ttft_ms_p50,
        ttft_ms_p95: s.ttft_ms_p95,
        tokens_per_sec_mean: suppressed ? null : s.tokens_per_sec_mean,
        tpsSuppressed: suppressed,
        total_ms_p50: median(totals),
      };
    };
    const both = rows.length
      ? new Set(rows.filter((r) => r.status === 'ok').map((r) => r.prompt_id)).size
      : 0;
    pairs.push({
      slug,
      title: PAIR_TITLE[slug] ?? `${raw.models.A} 对 ${raw.models.B}`,
      generatedAt: raw.generated_at,
      generatedAtBeijing: beijingTime(raw.generated_at),
      complete: raw.complete,
      a: sideFor('A'),
      b: sideFor('B'),
      promptsOkBothSides: rows.length ? Math.min(both, promptCount || both) : 0,
    });
  }

  return {
    checkedAt: overview.checked_at,
    keyLabel: '测试用密钥（triss-cue）',
    spendUsd: overview.key_spend_usd,
    maxBudgetUsd: overview.key_max_budget_usd,
    promptSetId,
    promptCount,
    categories,
    pairs,
  };
}

/** Flatten every measured model row, ordered by TTFT p50 ascending. */
export function getBenchmarkRows(): (BenchmarkSide & { slug: string; side: 'A' | 'B'; pairTitle: string; generatedAtBeijing: string })[] {
  const batch = getBenchmarkBatch();
  const rows = batch.pairs.flatMap((p) => [
    { ...p.a, slug: p.slug, side: 'A' as const, pairTitle: p.title, generatedAtBeijing: p.generatedAtBeijing },
    { ...p.b, slug: p.slug, side: 'B' as const, pairTitle: p.title, generatedAtBeijing: p.generatedAtBeijing },
  ]);
  return rows.sort((x, y) => x.ttft_ms_p50 - y.ttft_ms_p50);
}

/* ------------------------------------------------------------------ */
/* verified official prices (from keyword seeds)                       */
/* ------------------------------------------------------------------ */
export interface VerifiedPriceRow {
  group: 'domestic' | 'overseas' | 'cloud-gpu';
  groupLabel: string;
  vendor: string;
  item: string;
  price: string;
  unit: string;
  statusNote: string;
  checkedAt: string;
  sourceUrl: string;
  pageHref: string;
  pageLabel: string;
}

const GROUP_BY_SEED: Record<string, VerifiedPriceRow['group']> = {
  'tencent-hunyuan-hy4': 'domestic',
  'alibaba-cloud-vs-tencent-cloud': 'domestic',
  'groq-llama-3-3-70b': 'overseas',
  'llama-3-1-8b-instant': 'overseas',
  'cerebras-llama-3-3-70b': 'overseas',
  'together-ai-llama-3-3-70b': 'overseas',
  'groq-gpt-oss-120b': 'overseas',
  'amd-token-lab': 'overseas',
  'vultr-h100': 'cloud-gpu',
  'runpod-vs-vultr': 'cloud-gpu',
};
const GROUP_LABEL: Record<VerifiedPriceRow['group'], string> = {
  domestic: '国内模型',
  overseas: '海外模型与免费额度',
  'cloud-gpu': '云 GPU 托管',
};

/**
 * One row per verified model entry in data/keyword-seeds.json. Nothing is
 * summarised or ranked — the reader sees the exact strings checked on
 * 2026-12-29 together with their official source link.
 */
export function getVerifiedPriceRows(): VerifiedPriceRow[] {
  const rows: VerifiedPriceRow[] = [];
  for (const seed of getKeywordSeeds()) {
    if (seed.template !== 'C' && seed.template !== 'free-tier' && seed.template !== 'A') continue;
    const group = GROUP_BY_SEED[seed.id] ?? 'overseas';
    const pageLabel = seed.template === 'free-tier' ? `${seed.subject} · 免费额度` : `${seed.subject} · 价格页`;
    for (const m of seed.models) {
      const input = m.inputPrice?.trim();
      const output = m.outputPrice?.trim();
      const isGpu = m.unit.includes('GPU') || m.unit.includes('节点');
      let price: string;
      if (isGpu) {
        price = input;
      } else if (!output || output.startsWith('—')) {
        price = input;
      } else if (output === input) {
        price = input;
      } else {
        price = `输入 ${input} / 输出 ${output}`;
      }
      rows.push({
        group,
        groupLabel: GROUP_LABEL[group],
        vendor: seed.providerName,
        item: m.model,
        price,
        unit: m.unit,
        statusNote: m.statusLabel,
        checkedAt: m.checkedAt,
        sourceUrl: m.sourceUrl,
        pageHref: seed.route,
        pageLabel,
      });
    }
  }
  return rows;
}

/* ------------------------------------------------------------------ */
/* price watch                                                         */
/* ------------------------------------------------------------------ */
export interface PriceWatchRow {
  id: string;
  vendor: string;
  label: string;
  url: string;
  category: 'domestic' | 'overseas' | 'cloud-gpu';
  categoryLabel: string;
  note: string;
  verifiedAt: string;
  hashShort: string;
  lastStatus: number | null;
  lastError: string | null;
  lastChanged: string | null;
  firstSeen: string | null;
}

export interface PriceWatchChange {
  vendor: string;
  label: string;
  previousShort: string;
  currentShort: string;
  detectedAt: string;
  detectedAtBeijing: string;
}

export interface PriceWatchData {
  updatedAt: string;
  stateUpdatedAt: string;
  rows: PriceWatchRow[];
  groups: { key: PriceWatchRow['category']; label: string; rows: PriceWatchRow[] }[];
  totals: { watched: number; fetched: number; failed: number; changed: number };
  firstChange: PriceWatchChange | null;
}

/** Reader-facing notes: the raw data file carries internal fetch notes that are not for publication. */
const PW_NOTE_OVERRIDE: Record<string, string> = {
  'tencent-tokenhub': '腾讯云官方文档，TokenHub 模型价格表。',
  'aliyun-bailian': '阿里云百炼官方产品页，含计费与价格说明入口。',
  'deepseek-pricing': 'DeepSeek 官方 API 定价文档。',
  'moonshot-kimi-pricing': '原 platform.moonshot.cn 定价地址已 301 跳转至 platform.kimi.com 同路径。',
  'zhipu-bigmodel-pricing': '智谱 BigModel 官方定价文档。',
  'minimax-pricing': 'MiniMax 开放平台官方定价概览。',
  'siliconflow-pricing': '硅基流动官方价格方案页。',
  'openai-api-pricing': 'OpenAI 官方 API 定价页（跳转至 developers.openai.com 定价文档）。',
  'anthropic-api-pricing': 'Anthropic Claude API 官方定价文档页。',
  'google-vertex-pricing': 'Google Cloud Vertex AI 官方定价页（跳转至 Model Garden 定价页）。',
  'together-pricing': 'Together AI 官方定价页。',
  'cerebras-pricing': 'Cerebras Inference 官方定价页。',
  'runpod-pricing': 'RunPod 官方定价页。',
  'vast-gpu-pricing': 'Vast.ai 官方定价页。',
  'lambda-gpu-pricing': 'Lambda 官方 GPU 云定价页（跳转至 lambda.com/pricing）。',
};

const PW_CATEGORY_LABEL: Record<PriceWatchRow['category'], string> = {
  domestic: '国内厂商',
  overseas: '海外厂商',
  'cloud-gpu': '云 GPU 托管',
};

export function getPriceWatchData(): PriceWatchData {
  const pages = priceWatchRaw as unknown as {
    updatedAt: string;
    pages: { id: string; vendor: string; label: string; url: string; category: string; verifiedAt: string; note: string }[];
  };
  const state = priceHashStateRaw as unknown as {
    updatedAt: string;
    pages: Record<string, { hash: string; firstSeen?: string; lastChanged?: string | null; lastStatus?: number | null; lastError?: string | null }>;
  };
  const rows: PriceWatchRow[] = pages.pages.map((p) => {
    const s = state.pages[p.id];
    return {
      id: p.id,
      vendor: p.vendor,
      label: p.label,
      url: p.url,
      category: (p.category === 'global' ? 'overseas' : p.category) as PriceWatchRow['category'],
      categoryLabel: PW_CATEGORY_LABEL[(p.category === 'global' ? 'overseas' : p.category) as PriceWatchRow['category']] ?? p.category,
      note: PW_NOTE_OVERRIDE[p.id] ?? '官方定价页。',
      verifiedAt: p.verifiedAt,
      hashShort: s?.hash ? s.hash.slice(0, 12) : '—',
      lastStatus: s?.lastStatus ?? null,
      lastError: s?.lastError ?? null,
      lastChanged: s?.lastChanged ?? null,
      firstSeen: s?.firstSeen ?? null,
    };
  });
  const groups = (['domestic', 'overseas', 'cloud-gpu'] as const).map((key) => ({
    key,
    label: PW_CATEGORY_LABEL[key],
    rows: rows.filter((r) => r.category === key),
  }));
  const fetched = rows.filter((r) => r.lastStatus !== null && r.lastStatus >= 200 && r.lastStatus < 300).length;
  const failed = rows.length - fetched;
  const changedRows = rows.filter((r) => r.lastChanged);

  let firstChange: PriceWatchChange | null = null;
  const digest = path.join(process.cwd(), 'data', 'price-hashes', 'CHANGES.md');
  if (fs.existsSync(digest)) {
    const md = fs.readFileSync(digest, 'utf-8');
    const m = md.match(/\|\s*([^|]+?)\s*\|\s*\[([^\]]+)\]\([^)]+\)\s*\|\s*`([^`]+)`\s*\|\s*`([^`]+)`\s*\|\s*([^|]+?)\s*\|/);
    if (m) {
      firstChange = {
        vendor: m[1].trim(),
        label: m[2].trim(),
        previousShort: m[3].trim(),
        currentShort: m[4].trim(),
        detectedAt: m[5].trim(),
        detectedAtBeijing: beijingTime(m[5].trim()),
      };
    }
  }
  if (!firstChange && changedRows.length > 0) {
    const r = changedRows[0];
    firstChange = {
      vendor: r.vendor,
      label: r.label,
      previousShort: '—',
      currentShort: r.hashShort,
      detectedAt: r.lastChanged as string,
      detectedAtBeijing: beijingTime(r.lastChanged as string),
    };
  }

  return {
    updatedAt: pages.updatedAt,
    stateUpdatedAt: state.updatedAt,
    rows,
    groups,
    totals: { watched: rows.length, fetched, failed, changed: changedRows.length },
    firstChange,
  };
}

/* ------------------------------------------------------------------ */
/* cross-year deadlines                                                */
/* ------------------------------------------------------------------ */
export interface DeadlineItem {
  id: string;
  vendor: string;
  title: string;
  iso: string;
  dateLabel: string;
  summary: string;
  after: string;
  appliesTo: string;
  status: 'verified' | 'pending-verification';
  statusLabel: string;
  sourceUrl: string;
  sourceLabel: string;
  checkedAt: string;
  note: string;
}

export function getDeadlines(): { updatedAt: string; note: string; items: DeadlineItem[] } {
  const d = deadlinesRaw as unknown as { updatedAt: string; note: string; items: DeadlineItem[] };
  const sorted = [...d.items].sort((x, y) => new Date(x.iso).getTime() - new Date(y.iso).getTime());
  return { updatedAt: d.updatedAt, note: d.note, items: sorted };
}

/* ------------------------------------------------------------------ */
/* /go/ affiliate placeholder slots                                    */
/* ------------------------------------------------------------------ */
export interface GoSlot {
  slot: string;
  path: string;
  vendor: string;
  status: string;
  statusLabel: string;
  target: string | null;
  label: string;
}

export function getGoSlots(): { updatedAt: string; note: string; disclosure: string; slots: GoSlot[] } {
  return goSlotsRaw as unknown as { updatedAt: string; note: string; disclosure: string; slots: GoSlot[] };
}
