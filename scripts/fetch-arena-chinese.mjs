// Arena 中文偏好榜：只读 HF 数据集 lmarena-ai/leaderboard-dataset 的
// text_style_control / latest / category=chinese。不抓 arena.ai 网页（其 ToU 禁抓取）。
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { parquetReadObjects } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';
import { DATA_DIR, ROOT, writeJson } from './data-foundation-lib.mjs';

const DATASET = 'lmarena-ai/leaderboard-dataset';
const CONFIG = 'text_style_control';
const SPLIT = 'latest';
const CATEGORY = 'chinese';
const PARQUET_URL = `https://huggingface.co/datasets/${DATASET}/resolve/main/${CONFIG}/${SPLIT}-00000-of-00001.parquet`;
const API_URL = `https://huggingface.co/api/datasets/${DATASET}`;
const OUT_PATH = path.join(DATA_DIR, 'arena-chinese.json');
const CACHE_PATH = path.join(ROOT, 'data', 'raw', 'arena-chinese-parquet-cache.bin');

const UA = 'Triss-Tools-data-bot/1.0 (+https://alexander-fisher114514.github.io/about/)';

async function fetchBuffer(url, { cachePath } = {}) {
  if (cachePath) {
    try {
      const cached = await fs.readFile(cachePath);
      if (cached.length > 0) return cached;
    } catch {
      /* 无缓存则联网 */
    }
  }
  const res = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(90_000) });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (cachePath) {
    await fs.mkdir(path.dirname(cachePath), { recursive: true });
    await fs.writeFile(cachePath, buf);
  }
  return buf;
}

const round = (v, digits = 2) => {
  const n = num(v);
  return n === null ? null : Number(n.toFixed(digits));
};
const num = (v) => {
  if (typeof v === 'bigint') return Number(v);
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
};

function parseTier(modelName) {
  const match = /\(([^()]+)\)\s*$/.exec(modelName ?? '');
  return match ? match[1].trim() : null;
}

function baseName(modelName) {
  return (modelName ?? '').replace(/\s*\([^()]+\)\s*$/, '').trim();
}

async function main() {
  const [parquetBuf, metaRaw] = await Promise.all([
    fetchBuffer(PARQUET_URL, { cachePath: CACHE_PATH }),
    fetchBuffer(API_URL),
  ]);
  const meta = JSON.parse(metaRaw.toString('utf8'));

  const rows = await parquetReadObjects({
    file: parquetBuf.buffer.slice(parquetBuf.byteOffset, parquetBuf.byteOffset + parquetBuf.byteLength),
    compressors,
  });
  const chinese = rows.filter((row) => row.category === CATEGORY);
  if (chinese.length === 0) throw new Error('category=chinese 为空，数据源可能改版');

  const publishDates = [...new Set(chinese.map((row) => row.leaderboard_publish_date))].sort();
  if (publishDates.length !== 1) {
    throw new Error(`chinese 分类出现多个发布日：${publishDates.join(', ')}；口径要求同一发布日`);
  }

  const normalized = chinese
    .map((row) => ({
      model_name: row.model_name,
      base_name: baseName(row.model_name),
      tier: parseTier(row.model_name),
      organization: row.organization ?? null,
      model_license: row.license ?? null,
      rank: num(row.rank),
      rating: round(row.rating),
      rating_lower: round(row.rating_lower),
      rating_upper: round(row.rating_upper),
      variance: round(row.variance, 4),
      vote_count: num(row.vote_count),
    }))
    .sort((a, b) => a.rank - b.rank);

  const doc = {
    schema_version: 1,
    board_id: 'arena_chinese_style_control',
    label_zh: 'Arena 中文偏好榜',
    counted_in_capability: false,
    category: CATEGORY,
    config: CONFIG,
    split: SPLIT,
    dataset: DATASET,
    dataset_url: `https://huggingface.co/datasets/${DATASET}`,
    parquet_url: PARQUET_URL,
    parquet_sha256: crypto.createHash('sha256').update(parquetBuf).digest('hex'),
    parquet_bytes: parquetBuf.length,
    revision: meta?.sha ?? null,
    dataset_last_modified: meta?.lastModified ?? null,
    publish_date: publishDates[0],
    license: 'CC-BY-4.0',
    license_url: 'https://creativecommons.org/licenses/by/4.0/',
    attribution: `Source: LMArena Leaderboard Dataset (${DATASET}), CC BY 4.0. 数值未改动，仅按 category=chinese 筛选并四舍五入到 2 位小数。`,
    note_zh:
      'Arena 分数是人类偏好投票的 Bradley–Terry/Elo 式评分，经风格控制校正，不是客观答对率；本榜单独展示，不计入能力分、不进雷达、不参与梯队与名次区间。',
    row_count: normalized.length,
    rows: normalized,
  };

  await writeJson(OUT_PATH, doc);
  const bytes = await fs.stat(OUT_PATH);
  console.log(
    `arena-chinese: ${doc.row_count} 行 · publish ${doc.publish_date} · revision ${String(doc.revision).slice(0, 8)} · ${bytes.size} B -> ${path.relative(ROOT, OUT_PATH)}`,
  );
}

main().catch((error) => {
  console.error('arena-chinese failed:', error.message);
  process.exitCode = 1;
});
