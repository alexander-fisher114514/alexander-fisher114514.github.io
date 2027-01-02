// Epoch AI「Capabilities & benchmarking」数据包（CC BY 4.0）：
// 事实可靠性用 simpleqa_verified.csv，数学饱和证据用 otis_mock_aime_2024_2025.csv。
// 只做展示与判定，不进能力分。原始 zip 落在 data/raw/（不入库），派生快照入库。
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { DATA_DIR, ROOT, writeJson } from './data-foundation-lib.mjs';

const ZIP_URL = 'https://epoch.ai/data/benchmark_data.zip';
const ZIP_CACHE = path.join(ROOT, 'data', 'raw', 'epoch', 'benchmark_data.zip');
const OUT_PATH = path.join(DATA_DIR, 'epoch-display.json');
const RETRIEVED_AT = new Date().toISOString().slice(0, 10);
const CITATION = "Epoch AI, 'Capabilities & benchmarking'. Published online at epoch.ai. Retrieved from 'https://epoch.ai/benchmarks' [online resource].";

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

async function readZipEntry(zipBuf, entryName) {
  const eocd = zipBuf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error('zip: 未找到 EOCD');
  const count = zipBuf.readUInt16LE(eocd + 10);
  let ptr = zipBuf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i += 1) {
    if (zipBuf.readUInt32LE(ptr) !== 0x02014b50) throw new Error('zip: 中央目录损坏');
    const method = zipBuf.readUInt16LE(ptr + 10);
    const compressedSize = zipBuf.readUInt32LE(ptr + 20);
    const nameLen = zipBuf.readUInt16LE(ptr + 28);
    const extraLen = zipBuf.readUInt16LE(ptr + 30);
    const commentLen = zipBuf.readUInt16LE(ptr + 32);
    const localOffset = zipBuf.readUInt32LE(ptr + 42);
    const name = zipBuf.toString('utf8', ptr + 46, ptr + 46 + nameLen);
    if (name === entryName) {
      const localNameLen = zipBuf.readUInt16LE(localOffset + 26);
      const localExtraLen = zipBuf.readUInt16LE(localOffset + 28);
      const start = localOffset + 30 + localNameLen + localExtraLen;
      const raw = zipBuf.subarray(start, start + compressedSize);
      return method === 0 ? raw : zlib.inflateRawSync(raw);
    }
    ptr += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error(`zip: 未找到条目 ${entryName}`);
}

function parseCsv(text) {
  const rows = [];
  let field = '';
  let row = [];
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch !== '\r') field += ch;
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows.filter((r) => r.length > 1);
  return body.map((cells) => Object.fromEntries(header.map((key, i) => [key.trim(), cells[i] ?? ''])));
}

const round = (value, digits = 4) => Number(Number(value).toFixed(digits));

async function main() {
  let zipBuf;
  try {
    zipBuf = await fs.readFile(ZIP_CACHE);
  } catch {
    const res = await fetch(ZIP_URL, {
      headers: { 'user-agent': 'Triss-Tools-data-bot/1.0 (+https://alexander-fisher114514.github.io/about/)' },
      signal: AbortSignal.timeout(120_000),
    });
    if (!res.ok) throw new Error(`${ZIP_URL} -> HTTP ${res.status}`);
    zipBuf = Buffer.from(await res.arrayBuffer());
    await fs.mkdir(path.dirname(ZIP_CACHE), { recursive: true });
    await fs.writeFile(ZIP_CACHE, zipBuf);
  }

  const factualityCsv = await readZipEntry(zipBuf, 'simpleqa_verified.csv');
  const mathCsv = await readZipEntry(zipBuf, 'otis_mock_aime_2024_2025.csv');
  const readme = await readZipEntry(zipBuf, 'README.md');

  const factualityRows = parseCsv(factualityCsv.toString('utf8'));
  const mathRows = parseCsv(mathCsv.toString('utf8'));

  const doc = {
    schema_version: 1,
    source: {
      id: 'epoch_ai',
      name: 'Epoch AI · Capabilities & benchmarking',
      download_url: ZIP_URL,
      page_url: 'https://epoch.ai/benchmarks',
      zip_sha256: sha256(zipBuf),
      zip_bytes: zipBuf.length,
      retrieved_at: RETRIEVED_AT,
      license: 'CC-BY-4.0',
      license_url: 'https://creativecommons.org/licenses/by/4.0/',
      license_quote: 'Epoch AI\'s data is free to use, distribute, and reproduce provided the source and authors are credited under the Creative Commons Attribution license.',
      citation: CITATION,
      counted_in_capability: false,
      note_zh: '只做展示与判定：不进能力分、不进雷达、不参与梯队与名次区间。',
    },
    factuality: {
      board_id: 'simpleqa_verified_epoch',
      label_zh: 'SimpleQA Verified（Epoch 自测）',
      dataset_sha256: sha256(factualityCsv),
      dataset_rows: factualityRows.length,
      metric: 'Best score (across scorers)',
      grader_note:
        '判分由官方 GPT-4.1 autorater 按官方提示给出，属模型判分而非纯规则判分；Epoch 在官方提示上加了「不要弃答」的指令，因此数值与 Kaggle 官方榜不可直接比较。',
      coverage_note: 'Epoch 数据包 128 行模型版本，本页只列与「有 LiveBench 实测的 23 款」严格同名的 18 款。',
      caveats: [
        '来源每款只跑一次，误差取数据集 stderr 字段，本页不补算。',
        'autorater 判分，不是纯规则客观判分；同一题集在 Kaggle 官方榜与 Epoch 的数值不可互换。',
        '档位取 Model version 后缀（max / xhigh / high），与 LiveBench 实测档位需逐条核对。',
      ],
      rows: factualityRows.map((row) => ({
        model_version: row['Model version'],
        score: round(row['Best score (across scorers)']),
        mean_score: round(row.mean_score),
        stderr: round(row.stderr),
        release_date: row['Release date'],
        organization: row.Organization,
        log_url: row['Log viewer'],
        started_at: row['Started at'],
      })),
    },
    math: {
      board_id: 'otis_mock_aime_2024_2025',
      label_zh: 'OTIS Mock AIME 2024–2025（Epoch 自测）',
      dataset_sha256: sha256(mathCsv),
      dataset_rows: mathRows.length,
      metric: 'Best score (across scorers)',
      rows: mathRows.map((row) => ({
        model_version: row['Model version'],
        score: round(row['Best score (across scorers)']),
        stderr: round(row.stderr),
        release_date: row['Release date'],
        organization: row.Organization,
      })),
    },
  };

  await writeJson(OUT_PATH, doc);
  console.log(
    `epoch-display: factuality ${doc.factuality.dataset_rows} 行 · math ${doc.math.dataset_rows} 行 · zip ${sha256(zipBuf).slice(0, 12)} · README ${readme.length} B`,
  );
}

main().catch((error) => {
  console.error('epoch-display failed:', error.message);
  process.exitCode = 1;
});
