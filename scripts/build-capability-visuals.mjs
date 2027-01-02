// 能力条形图与能力-成本散点的数据底座。
// 分数只有一套：能力主榜的 score / variance / rank。这里只做两件事——
// 把 LiveBench 已经测过的 7 个子项摊开，把规格与成本按原值并列，不合成任何新分。
import fs from 'node:fs/promises';
import path from 'node:path';
import { DATA_DIR, writeJson } from './data-foundation-lib.mjs';

const readJson = async (name) => JSON.parse(await fs.readFile(path.join(DATA_DIR, name), 'utf8'));

// 非计分子项的判分方式与题量：来自 LiveBench 2.0 官方仓库 livebench/judges/README.md。
const EXTRA_SUBITEMS = [
  {
    key: 'browser',
    label_zh: '浏览器操作',
    raw_field: 'browser',
    grading: 'deterministic',
    grading_zh: '浏览器任务的答案与 app 终态比对，确定性判分，无 LLM',
    sample_n: null,
  },
  {
    key: 'data_analysis',
    label_zh: '数据分析',
    raw_field: 'data_analysis',
    grading: 'deterministic',
    grading_zh: '沿用 v1 打分器，确定性判分，无 LLM',
    sample_n: null,
  },
  {
    key: 'research',
    label_zh: '研究写作',
    raw_field: 'research',
    grading: 'deterministic',
    grading_zh: '任务自带的确定性答案键，无 LLM',
    sample_n: null,
  },
  {
    key: 'design',
    label_zh: '设计交付',
    raw_field: 'design',
    grading: 'llm_vision_votes',
    grading_zh: '内容校验 × 几何电池 × 盲评视觉模型投票 + 双模型严格评审，含模型打分，仅展示不计分',
    sample_n: null,
  },
];

async function main() {
  const [capability, measurements, pricing] = await Promise.all([
    readJson('capability.json'),
    readJson('measurements.json'),
    readJson('pricing.json'),
  ]);

  const countedKeys = new Set(capability.dimensions.map((dim) => dim.key));
  const subitems = [
    ...capability.dimensions.map((dim) => ({
      key: dim.key,
      label_zh: dim.label_zh,
      metric: dim.metric,
      raw_field: dim.metric.replace(/^livebench_/, ''),
      counted: true,
      weight: dim.weight,
      lower: dim.lower,
      upper: dim.upper,
      sample_n: dim.n,
      grading: 'deterministic',
      grading_zh: 'LiveBench 2.0 确定性判分（v1 打分器 / 隐藏测试 / driver）',
    })),
    ...EXTRA_SUBITEMS.map((item) => ({
      ...item,
      metric: `livebench_${item.raw_field}`,
      counted: false,
      weight: 0,
      lower: null,
      upper: null,
    })),
  ].sort((a, b) => Number(b.counted) - Number(a.counted) || b.weight - a.weight);

  const measurementByModel = new Map();
  for (const row of measurements.rows) {
    if (row.metric !== 'livebench_reasoning' || !row.source_record) continue;
    measurementByModel.set(row.canonical_model_id, row);
  }
  const specByModel = new Map();
  for (const row of measurements.rows) {
    const entry = specByModel.get(row.canonical_model_id) ?? {};
    if (row.value !== null) {
      if (row.metric === 'ttft_ms') entry.ttft_ms = row.value;
      if (row.metric === 'tps') entry.tps = row.value;
      if (row.metric === 'cost_per_task_usd') entry.cost_per_task_usd = row.value;
    }
    specByModel.set(row.canonical_model_id, entry);
  }
  const priceByModel = new Map(pricing.rows.map((row) => [row.canonical_model_id, row]));

  const rows = [];
  const pendingRows = [];
  for (const row of capability.rows) {
    const source = measurementByModel.get(row.model_key);
    const record = source?.source_record ?? {};
    const specs = specByModel.get(row.model_key) ?? {};
    const price = priceByModel.get(row.model_key) ?? null;
    const isRanked = row.status === 'ranked';
    const entry = {
      model_key: row.model_key,
      display_name: row.display_name,
      status: row.status,
      tier: row.source_tier ?? null,
      tier_release: row.tier_release ?? null,
      measured_at: row.measured_at ?? null,
      source_url: row.source_url ?? null,
      capability_score: isRanked ? row.score : null,
      variance: isRanked ? row.variance : null,
      standard_error: isRanked ? row.standard_error : null,
      rank: isRanked ? row.rank : null,
      rank_low: isRanked ? row.rank_low : null,
      rank_high: isRanked ? row.rank_high : null,
      provisional_reasons: isRanked ? [] : (row.reasons ?? []),
      subitems: Object.fromEntries(
        subitems.map((item) => {
          const raw = record[item.raw_field];
          const value = raw === undefined || raw === '' ? null : Number(raw);
          const countedDim = row.dimensions?.find((dim) => dim.key === item.key);
          return [
            item.key,
            {
              raw: Number.isFinite(value) ? value : null,
              score: countedDim ? countedDim.score : null,
              standard_error: countedDim ? countedDim.standard_error : null,
            },
          ];
        }),
      ),
      specs: {
        ttft_ms: specs.ttft_ms ?? null,
        tps: specs.tps ?? null,
        context_window: price?.context_window ?? null,
        input_per_mtok: price?.input_per_mtok ?? null,
        output_per_mtok: price?.output_per_mtok ?? null,
        cost_per_task_usd: specs.cost_per_task_usd ?? price?.cost_per_task_usd ?? null,
      },
    };
    if (isRanked) rows.push(entry);
    else pendingRows.push(entry);
  }

  // 各子项的 23 款中位数：条形图上的参照刻度，只做定位，不参与打分。
  const median = {};
  for (const item of subitems) {
    const values = rows
      .map((row) => row.subitems[item.key]?.raw)
      .filter((value) => typeof value === 'number')
      .sort((a, b) => a - b);
    median[item.key] = values.length
      ? Number((values.length % 2 ? values[(values.length - 1) / 2] : (values[values.length / 2 - 1] + values[values.length / 2]) / 2).toFixed(2))
      : null;
  }

  // 缺测核查：多模态没有合格来源，只能明说未覆盖，不摆空轴。
  const multimodalCovered = pricing.rows.filter((row) => row.multimodal_benchmark != null).length;

  await writeJson(path.join(DATA_DIR, 'capability-visuals.json'), {
    schema_version: 1,
    generated_at: new Date().toISOString(),
    rule_version: capability.rule_version,
    source: capability.source,
    scoring: {
      method: 'capability_weighted_sum_absolute_scale',
      note_zh:
        '页面上的分数只有一个来源：能力主榜。单维分 = 100×(原始分−下限)/(上限−下限)，按权重 50/25/25 相加；误差按单维标准误合成。规格与成本只并列展示，不参与任何分数。',
      dimensions: capability.dimensions.map((dim) => ({
        key: dim.key,
        label_zh: dim.label_zh,
        lower: dim.lower,
        upper: dim.upper,
        weight: dim.weight,
        n: dim.n,
      })),
      tier_threshold: capability.tier_threshold,
      simulation: capability.simulation,
    },
    subitems,
    median,
    excluded_text: `多模态：0/${capability.rows.length} 款有合格实测（MMMU-Pro 9/23、Roboflow 视觉 17/23 但仅 OCR 专项、AI 十项全能 19/23 但单次实操无误差），不计分、不画轴；逐源说明见 /rankings/experimental/`,
    multimodal_covered: multimodalCovered,
    rows,
    pending: pendingRows,
  });

  const counted = subitems.filter((item) => item.counted).length;
  const covered = rows.filter((row) => Object.values(row.subitems).every((item) => item.raw !== null)).length;
  console.log(
    `capability-visuals: ${rows.length} 款计分 + ${pendingRows.length} 款暂定 · 子项 ${subitems.length}（计分 ${counted}） · 七项齐全 ${covered} 款 · 多模态覆盖 ${multimodalCovered}`,
  );
}

main().catch((error) => {
  console.error('capability-visuals failed:', error.message);
  process.exitCode = 1;
});
