// 实验性专项榜的数据底座：只放「能展示但不能计分」的来源。
// 判定标准见 AGENTS.md：名副其实、覆盖 ≥70%、能拉开差距、许可允许；另加一条判分可复现。
// 这里不产生任何新分，只把来源原始值、覆盖与不能计分的理由摊开。
import fs from 'node:fs/promises';
import path from 'node:path';
import { DATA_DIR, writeJson } from './data-foundation-lib.mjs';

const readJson = async (name) => JSON.parse(await fs.readFile(path.join(DATA_DIR, name), 'utf8'));

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
};

const round1 = (value) => Math.round(value * 10) / 10;

async function main() {
  const [facts, measurements] = await Promise.all([
    readJson('model-facts.json'),
    readJson('measurements.json'),
  ]);

  const boardModels = facts.rows
    .filter((row) => row.values.livebench_reasoning !== null)
    .map((row) => ({
      model_key: row.model_key,
      display_name: row.display_name,
    }));
  const boardKeys = new Set(boardModels.map((row) => row.model_key));

  const decathlon = measurements.rows
    .filter((row) => row.metric === 'aiarb_total')
    .map((row) => ({ model_key: row.canonical_model_id, record: row.source_record ?? {}, meta: row }))
    .filter((row) => boardKeys.has(row.model_key));

  const byKey = new Map(decathlon.map((row) => [row.model_key, row]));

  // 有上游值、但不在「有 LiveBench 实测的 23 款」评测集内的模型，页面必须点名，不能静默略去。
  const nameByKey = new Map(facts.rows.map((row) => [row.model_key, row.display_name]));
  const outOfScope = (category) =>
    measurements.rows
      .filter((row) => row.metric === 'aiarb_total' && !boardKeys.has(row.canonical_model_id))
      .filter((row) => typeof row.source_record?.categories?.[category] === 'number')
      .map((row) => nameByKey.get(row.canonical_model_id) ?? row.canonical_model_id);

  const collect = (category) =>
    boardModels.map((model) => {
      const record = byKey.get(model.model_key)?.record;
      const value = record?.categories?.[category];
      return {
        model_key: model.model_key,
        display_name: model.display_name,
        value: typeof value === 'number' ? value : null,
      };
    });

  const buildBoard = ({ id, label_zh, category, tasks, grading_zh, caveatNotes }) => {
    // 同分必须同名次：单次实操没有误差，不能靠名字先后把并列拆开。
    const sorted = collect(category)
      .filter((row) => row.value !== null)
      .sort((a, b) => b.value - a.value || a.display_name.localeCompare(b.display_name));
    let lastValue = null;
    let lastRank = 0;
    const rows = sorted.map((row, index) => {
      const rank = row.value === lastValue ? lastRank : index + 1;
      lastValue = row.value;
      lastRank = rank;
      return { ...row, rank, tied: index > 0 && row.value === sorted[index - 1].value };
    });
    const missing = collect(category)
      .filter((row) => row.value === null)
      .map((row) => row.display_name);
    const values = rows.map((row) => row.value);
    const sample = decathlon[0]?.meta;
    return {
      board_id: id,
      label_zh,
      counted: false,
      source_id: 'ai_decathlon',
      source_name: 'AI 十项全能（AI-All-Round-Bench）',
      source_url: 'https://github.com/Wendystar0628/AI-All-Round-Bench',
      leaderboard_url: 'https://octathlon.wendystars.com/decathlon/leaderboard/',
      release: sample?.measured_at ?? null,
      license: 'MIT',
      category,
      tasks,
      grading_zh,
      caveats: [
        `入榜范围＝有 LiveBench 实测的 ${boardModels.length} 款，按上游同名匹配；分子与分母是同一集合`,
        `覆盖 ${rows.length}/${boardModels.length}，缺 ${missing.length} 款：${missing.join('、')}`,
        outOfScope(category).length > 0
          ? `另有 ${outOfScope(category).length} 款有上游值但不在评测集内，未入表：${outOfScope(category).join('、')}`
          : null,
        ...caveatNotes,
        '不进能力分、不参与梯队与名次区间、不画进任何能力图形',
      ].filter(Boolean),
      coverage: { covered: rows.length, total: boardModels.length },
      coverage_pct: round1((rows.length / boardModels.length) * 100),
      span: values.length > 0 ? round1(Math.max(...values) - Math.min(...values)) : null,
      median: values.length > 0 ? round1(median(values)) : null,
      missing,
      rows,
    };
  };

  const boards = [
    buildBoard({
      id: 'spatial_reasoning',
      label_zh: '空间推理（实验性）',
      category: 'spatial',
      tasks: ['luban'],
      grading_zh: '单个实操任务（三维空间拼装），确定性终态比对；每款只跑一次，无误差估计',
      caveatNotes: [
        '只有一个任务，单次运行、限时实操，不可复现同一条件，给不出标准误',
        '按规则「空间推理：实验性专项榜」单列，仅作展示',
      ],
    }),
    buildBoard({
      id: 'visual_practice',
      label_zh: '视觉实操（实验性）',
      category: 'visual',
      tasks: ['harbor', 'starship'],
      grading_zh: '两个实操任务的均值（视觉理解 + 界面操作），判分含人工/模型评审，非纯确定性',
      caveatNotes: [
        '只有两个任务，判分混合，不能代表通用多模态能力',
        '每款只跑一次，无误差估计；多模态因此仍不计分',
      ],
    }),
  ];

  // 多模态候选来源盘点：覆盖与结论都来自既有复核，不新查、不估算。
  const candidates = [
    {
      source: 'AI 十项全能 · visual 类别',
      coverage_zh: '19/23（82.6%，分母＝有 LiveBench 实测的 23 款）',
      grading_zh: '两个实操任务均值，判分含评审',
      verdict: '仅展示',
      reason_zh: '覆盖够，但只有两个任务、判分混合、单次运行，不满足「可复现 + 有误差」',
    },
    {
      source: 'AI 十项全能 · spatial 类别',
      coverage_zh: '19/23（82.6%）',
      grading_zh: '单个实操任务，确定性终态比对',
      verdict: '实验性专项榜',
      reason_zh: '按规则「空间推理：实验性专项榜」单列，不计分',
    },
    {
      source: 'Roboflow Vision Evals',
      coverage_zh: '17/23（73.9%）',
      grading_zh: '确定性规则判分，无 LLM',
      verdict: '仅展示',
      reason_zh: 'OCR 与目标检测专项，不是通用多模态理解，名副其实这一条不过',
    },
    {
      source: 'MMMU-Pro',
      coverage_zh: '9/23（39.1%）',
      grading_zh: '确定性判分',
      verdict: '弃用',
      reason_zh: '覆盖远低于 70%，且缺多数头部型号',
    },
    {
      source: 'Arena 视觉偏好榜',
      coverage_zh: '未采集',
      grading_zh: '人类偏好投票',
      verdict: '弃用',
      reason_zh: '偏好不是答对率，且本站未采集，不估算覆盖',
    },
    {
      source: 'LiveBench 视觉子项',
      coverage_zh: '0/23',
      grading_zh: '—',
      verdict: '弃用',
      reason_zh: 'LiveBench 20261216 版无视觉类别',
    },
  ];

  await writeJson(path.join(DATA_DIR, 'experimental-boards.json'), {
    schema_version: 1,
    rule_version: 'v2.0',
    note_zh:
      '实验性专项榜：来源覆盖或判分不满足门槛，只展示原始值。本站不合成综合分，也不与其他来源合并排序。',
    board_size: boardModels.length,
    multimodal_counted: false,
    multimodal_status_zh:
      '多模态暂不计分：现有来源要么覆盖不足（MMMU-Pro 9/23），要么只是 OCR/检测专项（Roboflow 17/23），要么是单次实操且判分混合（AI 十项全能 19/23）。没有任何来源同时满足名副其实、覆盖 ≥70%、判分可复现、能给出误差。',
    candidates,
    boards,
  });

  const summary = boards.map((board) => `${board.board_id}=${board.coverage.covered}/${board.coverage.total}`).join(' ');
  console.info(`data:experimental OK ${summary}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
