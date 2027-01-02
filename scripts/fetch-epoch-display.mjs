// Epoch AI「Capabilities & benchmarking」数据包（CC BY 4.0）：
// 事实可靠性用 simpleqa_verified.csv，数学饱和证据用 otis_mock_aime_2024_2025.csv。
// 只做展示与判定，不进能力分。原始 zip 落在 data/raw/（不入库），派生快照入库。
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { DATA_DIR, ROOT, writeJson } from './data-foundation-lib.mjs';
import { buildGroupIndex, loadZip, parseCsv, pickGroupRow, resolveGroup, readZipEntry } from './epoch-match.mjs';

const ZIP_URL = 'https://epoch.ai/data/benchmark_data.zip';
const ZIP_CACHE = path.join(ROOT, 'data', 'raw', 'epoch', 'benchmark_data.zip');
const OUT_PATH = path.join(DATA_DIR, 'epoch-display.json');
const RETRIEVED_AT = new Date().toISOString().slice(0, 10);
const CITATION = "Epoch AI, 'Capabilities & benchmarking'. Published online at epoch.ai. Retrieved from 'https://epoch.ai/benchmarks' [online resource].";

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

const round = (value, digits = 4) => Number(Number(value).toFixed(digits));

// 上游同日重发包：指纹变了但数值没变时，只记指纹，不重写历史快照（规则 v2.2 第 7 条）。
async function republishLog(outPath, zipSha, zipBytes) {
  const log = [];
  try {
    const previous = JSON.parse(await fs.readFile(outPath, 'utf8'));
    log.push(...(previous.source?.zip_republish_log ?? []));
    const prevSha = previous.source?.zip_sha256;
    if (prevSha && prevSha !== zipSha) {
      log.unshift({ date: new Date().toISOString().slice(0, 10), previous_sha256: prevSha, previous_bytes: previous.source?.zip_bytes ?? null });
    }
  } catch {
    return log.slice(0, 5);
  }
  return log.slice(0, 5);
}

async function main() {
  const zipBuf = await loadZip(ZIP_CACHE, ZIP_URL);

  const factualityCsv = readZipEntry(zipBuf, 'simpleqa_verified.csv');
  const mathCsv = readZipEntry(zipBuf, 'otis_mock_aime_2024_2025.csv');
  const readme = readZipEntry(zipBuf, 'README.md');
  const metadata = parseCsv(readZipEntry(zipBuf, 'model_metadata.csv').toString('utf8'));
  const groups = buildGroupIndex(metadata);

  const factualityRows = parseCsv(factualityCsv.toString('utf8'));
  const mathRows = parseCsv(mathCsv.toString('utf8'));

  const facts = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'model-facts.json'), 'utf8'));
  const catalog = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'catalog.json'), 'utf8'));
  const epochAlias = new Map(catalog.models.map((model) => [model.canonical_model_id, model.aliases?.epoch ?? null]));
  const targets = facts.rows
    .filter((row) => row.values.livebench_reasoning !== null)
    .map((row) => ({
      model_key: row.model_key,
      display_name: row.display_name,
      epoch_alias: epochAlias.get(row.model_key) ?? null,
      tier: row.tier?.label ?? null,
    }));

  // 站内模型 ↔ 上游行的对齐只在这里做一次（规则 v2.2：按 model_group 匹配）。
  const boardRows = (rows) => {
    const present = new Set(rows.map((row) => row['Model version']));
    const byVersion = new Map(rows.map((row) => [row['Model version'], row]));
    const out = [];
    for (const target of targets) {
      const group = resolveGroup(groups, { epochAlias: target.epoch_alias, displayName: target.display_name });
      const pick = pickGroupRow(group, present, target.tier);
      const row = pick.rows.map((item) => byVersion.get(item.model_version)).find(Boolean);
      if (!row) continue;
      const meta = pick.rows.find((item) => item.model_version === row['Model version']);
      out.push({
        model_key: target.model_key,
        display_name: target.display_name,
        model_version: row['Model version'],
        group: group.group,
        effort: meta.effort,
        tested_at: meta.date,
        score: round(row['Best score (across scorers)']),
        mean_score: round(row.mean_score),
        stderr: round(row.stderr),
        release_date: row['Release date'],
        organization: row.Organization,
        log_url: row['Log viewer'],
        started_at: row['Started at'],
        match_note: pick.note,
      });
    }
    return out;
  };
  const factualityBoard = boardRows(factualityRows);
  const mathBoard = boardRows(mathRows);

  const doc = {
    schema_version: 1,
    source: {
      id: 'epoch_ai',
      name: 'Epoch AI · Capabilities & benchmarking',
      download_url: ZIP_URL,
      page_url: 'https://epoch.ai/benchmarks',
      zip_sha256: sha256(zipBuf),
      zip_bytes: zipBuf.length,
      zip_republish_log: await republishLog(OUT_PATH, sha256(zipBuf), zipBuf.length),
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
      coverage_note: `Epoch 数据包 ${factualityRows.length} 行模型版本，按上游 model_group 对齐「有 LiveBench 实测的 ${targets.length} 款」，命中 ${factualityBoard.length} 款；近名版本与托管商变体不顶替。`,
      caveats: [
        '来源每款只跑一次，误差取数据集 stderr 字段，本页不补算。',
        'autorater 判分，不是纯规则客观判分；同一题集在 Kaggle 官方榜与 Epoch 的数值不可互换。',
        '档位取 Model version 后缀（max / xhigh / high），与 LiveBench 实测档位需逐条核对。',
      ],
      board_rows: factualityBoard,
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
      board_rows: mathBoard,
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
