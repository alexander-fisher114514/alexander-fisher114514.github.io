// 逐个基准扫 Epoch 数据包（CC BY 4.0），按冻结规则 v1.2 的转正条件给判定。
// 判定只看四条：覆盖 ≥70%、能拉开差距、判分够硬、许可已注明。
// `_external` 文件是 Epoch 转录的外部数据，许可随原始来源，一律不进候选。
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { DATA_DIR, ROOT, writeJson } from './data-foundation-lib.mjs';

const ZIP_URL = 'https://epoch.ai/data/benchmark_data.zip';
const ZIP_CACHE = path.join(ROOT, 'data', 'raw', 'epoch', 'benchmark_data.zip');
const OUT_PATH = path.join(DATA_DIR, 'epoch-coverage.json');
const COVERAGE_MIN = 0.7;
const SPREAD_MIN = 0.2;
const SATURATION_MAX = 0.2;
const CEILING = 0.999;

// 承接 AGENTS.md 判定表的人工结论：脚本算得出覆盖，算不出判分方式与权利链。
const OVERRIDES = {
  'furniture_assembly.csv': { verdict: 'disqualified', reason: 'LLM grader 判分，IKEA 题面权利链未清（AGENTS.md 已弃用）' },
  'critpt.csv': { verdict: 'external_only', reason: 'Epoch 转录，原始来源 Artificial Analysis 条款限非商业使用' },
  'critpt_v2_external.csv': { verdict: 'external_only', reason: 'Epoch 转录，原始来源条款限非商业使用' },
  'aa_omniscience_external.csv': { verdict: 'external_only', reason: 'Epoch 转录，原始来源 Artificial Analysis 条款限非商业使用' },
  'gdp_pdf_external.csv': { verdict: 'disqualified', reason: 'LLM judge 判分' },
  'gdpval_external.csv': { verdict: 'disqualified', reason: '成对比较胜率，不是答对率' },
  'lmca_external.csv': { verdict: 'disqualified', reason: '长上下文记忆混合判分，含模型评审' },
  'webdev_arena_external.csv': { verdict: 'disqualified', reason: '竞技场偏好分，非客观答对率' },
  'live_bench_external.csv': { verdict: 'conflict', reason: '与主榜 LiveBench 同源转录，数值不得替代主榜' },
  'swe_bench_verified.csv': { verdict: 'display_only', reason: 'Epoch 自跑仅 35 行、命名带供应商前缀，主榜 0 命中' },
  'math_level_5.csv': { verdict: 'display_only', reason: 'Hendrycks MATH level 5，主榜 0 命中，属旧题库' },
  'chess_puzzles.csv': { verdict: 'no_dimension', reason: '棋题准确率，无对应维度' },
  'precision_chess.csv': { verdict: 'no_dimension', reason: '棋题精确率，无对应维度' },
  'mystery_game_puzzles.csv': { verdict: 'no_dimension', reason: '解谜游戏，无对应维度' },
  'spireclimb.csv': { verdict: 'no_dimension', reason: '游戏任务，无对应维度' },
  'spireclimb_sts1_a20_heart.csv': { verdict: 'no_dimension', reason: '游戏任务，无对应维度' },
  'spireclimb_sts2_a10.csv': { verdict: 'no_dimension', reason: '游戏任务，无对应维度' },
  'mirrorcode.csv': { verdict: 'no_dimension', reason: '镜像代码改写，与代码维度重叠且覆盖仅 10 款' },
  'ebr_bench.csv': { verdict: 'no_dimension', reason: '具身推理，无对应维度' },
  'simpleqa_verified.csv': { verdict: 'rejected_scoring', reason: 'autorater 判分 + Epoch 改了提示词 + 每款只跑一次，2027-01-02 决定不转正（PR #29）' },
};

// 只有落到计划维度上的基准才可能转正；其余即使覆盖高也进不了能力分。
const DIMENSIONS = {
  'simpleqa_verified.csv': 'factuality',
  'otis_mock_aime_2024_2025.csv': 'math',
  'math_level_5.csv': 'math',
  'frontiermath.csv': 'math',
  'frontiermath_tier_4.csv': 'math',
  'frontiermath_tier_4_v2.csv': 'math',
  'frontiermath_tiers_1_3_v2.csv': 'math',
  'frontiermath_erdos.csv': 'math',
};

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

function zipEntries(zipBuf) {
  const eocd = zipBuf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error('zip: 未找到 EOCD');
  const count = zipBuf.readUInt16LE(eocd + 10);
  let ptr = zipBuf.readUInt32LE(eocd + 16);
  const out = new Map();
  for (let i = 0; i < count; i += 1) {
    if (zipBuf.readUInt32LE(ptr) !== 0x02014b50) throw new Error('zip: 中央目录损坏');
    const method = zipBuf.readUInt16LE(ptr + 10);
    const compressedSize = zipBuf.readUInt32LE(ptr + 20);
    const nameLen = zipBuf.readUInt16LE(ptr + 28);
    const extraLen = zipBuf.readUInt16LE(ptr + 30);
    const commentLen = zipBuf.readUInt16LE(ptr + 32);
    const localOffset = zipBuf.readUInt32LE(ptr + 42);
    const name = zipBuf.toString('utf8', ptr + 46, ptr + 46 + nameLen);
    const localNameLen = zipBuf.readUInt16LE(localOffset + 26);
    const localExtraLen = zipBuf.readUInt16LE(localOffset + 28);
    const start = localOffset + 30 + localNameLen + localExtraLen;
    const raw = zipBuf.subarray(start, start + compressedSize);
    out.set(name, method === 0 ? raw : zlib.inflateRawSync(raw));
    ptr += 46 + nameLen + extraLen + commentLen;
  }
  return out;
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
  const [header, ...body] = rows.filter((entry) => entry.length > 1);
  return body.map((cells) => Object.fromEntries(header.map((key, i) => [key.trim(), cells[i] ?? ''])));
}

const normalize = (name) =>
  String(name ?? '')
    .toLowerCase()
    .replace(/[.\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
const baseName = (modelVersion) => String(modelVersion ?? '').replace(/_[a-z0-9]+$/, '');

// 分数列：原生基准有 mean_score / Best score；外部转录列名各异，取第一个数值列兜底。
function scoreColumn(rows) {
  const preferred = ['Best score (across scorers)', 'mean_score'];
  for (const key of preferred) if (rows[0] && key in rows[0]) return key;
  const skip = new Set(['Model version', 'Release date', 'Organization', 'Country', 'Training compute (FLOP)', 'Training compute notes', 'stderr', 'Log viewer', 'Logs', 'Started at', 'id', 'Agent', 'Harness', 'Scaffold', 'Provider', 'Tools', 'Reasoning level']);
  for (const [key, value] of Object.entries(rows[0] ?? {})) {
    if (skip.has(key)) continue;
    if (Number.isFinite(Number(value))) return key;
  }
  return null;
}

async function main() {
  const facts = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'model-facts.json'), 'utf8'));
  const boardNames = facts.rows
    .filter((row) => row.values.livebench_reasoning !== null)
    .map((row) => row.display_name);

  let zipBuf;
  try {
    zipBuf = await fs.readFile(ZIP_CACHE);
  } catch {
    const res = await fetch(ZIP_URL, { signal: AbortSignal.timeout(120_000) });
    if (!res.ok) throw new Error(`${ZIP_URL} -> HTTP ${res.status}`);
    zipBuf = Buffer.from(await res.arrayBuffer());
    await fs.mkdir(path.dirname(ZIP_CACHE), { recursive: true });
    await fs.writeFile(ZIP_CACHE, zipBuf);
  }

  const entries = zipEntries(zipBuf);
  const meta = parseCsv(entries.get('benchmark_metadata.csv').toString('utf8'));
  const benchmarkNames = new Map(meta.map((row) => [row.source_file, row.benchmark]));

  const benchmarks = [];
  for (const [file, buf] of [...entries.entries()].filter(([name]) => name.endsWith('.csv'))) {
    if (file === 'benchmark_metadata.csv' || file === 'model_metadata.csv') continue;
    const rows = parseCsv(buf.toString('utf8'));
    if (rows.length === 0) continue;
    const column = scoreColumn(rows);
    if (!column) continue;

    const rawValues = rows.map((row) => Number(row[column])).filter((value) => Number.isFinite(value));
    const scale = rawValues.length && Math.max(...rawValues) > 1.5 ? 100 : 1;

    const best = new Map();
    for (const row of rows) {
      const key = normalize(baseName(row['Model version']));
      const raw = Number(row[column]);
      if (!Number.isFinite(raw)) continue;
      const value = raw / scale;
      const current = best.get(key);
      if (!current || value > current.value) best.set(key, { value, modelVersion: row['Model version'] });
    }
    const matched = [];
    const missing = [];
    for (const name of boardNames) {
      const hit = best.get(normalize(name));
      if (hit) matched.push({ name, score: hit.value, model_version: hit.modelVersion });
      else missing.push(name);
    }
    const scores = matched.map((item) => item.score);
    const rawSpread = scores.length ? Math.max(...scores) - Math.min(...scores) : 0;
    // 归一后跨度仍 >1 说明这一列不是 0–1 也不是百分制（例如混合单位），按不可比处理。
    const spreadDoubtful = rawSpread > 1.01;
    const spread = spreadDoubtful ? null : rawSpread;
    const ceilingShare = matched.length ? matched.filter((item) => item.score >= CEILING).length / matched.length : 0;
    const isExternal = file.endsWith('_external.csv');
    const coverage = matched.length / boardNames.length;

    let verdict;
    let reason;
    const override = OVERRIDES[file];
    const dimension = DIMENSIONS[file] ?? null;
    if (override) {
      ({ verdict, reason } = override);
    } else if (isExternal) {
      verdict = 'external_only';
      reason = 'Epoch 转录的外部数据，许可随原始来源，不得按 CC BY 复用；只能外链';
    } else if (coverage < COVERAGE_MIN) {
      verdict = 'display_only';
      reason = `覆盖 ${matched.length}/${boardNames.length} = ${(coverage * 100).toFixed(1)}%，低于 70%`;
    } else if (ceilingShare > SATURATION_MAX) {
      verdict = 'saturated';
      reason = `命中 ${matched.length} 款里 ${Math.round(ceilingShare * 100)}% 已满分，分不出高下`;
    } else if (spread === null || spread < SPREAD_MIN) {
      verdict = 'no_spread';
      reason = spread === null ? '分数单位不可比（归一后跨度仍 >1），不采用' : `跨度仅 ${(spread * 100).toFixed(1)} 点，低于 20 点`;
    } else if (!dimension) {
      verdict = 'no_dimension';
      reason = '未对应到计划维度，覆盖再高也不进能力分';
    } else {
      verdict = 'candidate';
      reason = `覆盖 ${matched.length}/${boardNames.length}、跨度 ${(spread * 100).toFixed(1)} 点、满分占比 ${Math.round(ceilingShare * 100)}%，四项条件齐（维度 ${dimension}）`;
    }

    benchmarks.push({
      file,
      benchmark: benchmarkNames.get(file) ?? file.replace(/\.csv$/, ''),
      rows: rows.length,
      score_column: column,
      score_scale: scale,
      external: isExternal,
      dimension,
      coverage: Number(coverage.toFixed(4)),
      matched: matched.length,
      spread: spread === null ? null : Number(spread.toFixed(4)),
      spread_doubtful: spreadDoubtful,
      ceiling_share: Number(ceilingShare.toFixed(4)),
      verdict,
      reason,
      missing,
    });
  }

  benchmarks.sort((a, b) => b.coverage - a.coverage || b.spread - a.spread);
  const tally = benchmarks.reduce((acc, item) => {
    acc[item.verdict] = (acc[item.verdict] ?? 0) + 1;
    return acc;
  }, {});

  await writeJson(OUT_PATH, {
    schema_version: 1,
    source: {
      id: 'epoch_ai',
      zip_url: ZIP_URL,
      zip_sha256: sha256(zipBuf),
      license: 'CC-BY-4.0',
      license_url: 'https://creativecommons.org/licenses/by/4.0/',
      citation: "Epoch AI, 'Capabilities & benchmarking'. Published online at epoch.ai. Retrieved from 'https://epoch.ai/benchmarks' [online resource].",
      retrieved_at: new Date().toISOString().slice(0, 10),
      counted_in_capability: false,
      note_zh: '本表只做来源判定：候选计分不等于已计分，任何来源都要另立任务单并升版才能进能力分。',
    },
    thresholds: { coverage_min: COVERAGE_MIN, spread_min: SPREAD_MIN, saturation_max: SATURATION_MAX, ceiling: CEILING },
    board_models: boardNames.length,
    tally,
    benchmarks,
  });

  console.log(`epoch-coverage: ${benchmarks.length} 个基准 · 候选 ${tally.candidate ?? 0} · 饱和 ${tally.saturated ?? 0} · 覆盖不足 ${tally.display_only ?? 0} · 外部 ${tally.external_only ?? 0} · 无跨度 ${tally.no_spread ?? 0}`);
}

main().catch((error) => {
  console.error('epoch-coverage failed:', error.message);
  process.exitCode = 1;
});
