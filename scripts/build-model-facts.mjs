// 事实层：把每个上游数字按来源摊平，不计算任何分数、名次或合计。
// 规则见 AGENTS.md「冻结规则 v2.0」：站上出现的每个数字都必须能指回某个来源的某个字段。
import fs from 'node:fs/promises';
import path from 'node:path';
import { DATA_DIR, writeJson } from './data-foundation-lib.mjs';

const readJson = async (name) => JSON.parse(await fs.readFile(path.join(DATA_DIR, name), 'utf8'));

// 上游字段清单。key 即 measurements.json 的 metric；unit 与判分口径照来源原样记录。
const FIELDS = [
  { key: 'livebench_reasoning', label_zh: '推理', source_id: 'livebench', unit: 'score_0_100', note_zh: 'LiveBench reasoning 子项，202 题' },
  { key: 'livebench_coding', label_zh: '代码', source_id: 'livebench', unit: 'score_0_100', note_zh: 'LiveBench coding 子项，22 题' },
  { key: 'livebench_long_agentic', label_zh: 'Agent 长任务', source_id: 'livebench', unit: 'score_0_100', note_zh: 'LiveBench long_agentic 子项，18 题' },
  { key: 'livebench_browser', label_zh: '浏览器操作', source_id: 'livebench', unit: 'score_0_100', note_zh: '确定性判分（终态比对）' },
  { key: 'livebench_data_analysis', label_zh: '数据分析', source_id: 'livebench', unit: 'score_0_100', note_zh: '确定性判分' },
  { key: 'livebench_research', label_zh: '研究写作', source_id: 'livebench', unit: 'score_0_100', note_zh: '确定性判分' },
  { key: 'livebench_design', label_zh: '设计交付', source_id: 'livebench', unit: 'score_0_100', note_zh: '判分含视觉模型投票，非纯确定性' },
  { key: 'aa_intelligence_index', label_zh: 'AA 智能指数', source_id: 'artificial_analysis', unit: 'index', note_zh: 'Artificial Analysis 自有合成分，原值照搬' },
  { key: 'aa_coding_index', label_zh: 'AA 编码指数', source_id: 'artificial_analysis', unit: 'index', note_zh: 'Artificial Analysis 自有合成分，原值照搬' },
  { key: 'arena_elo', label_zh: 'Arena Elo', source_id: 'arena_ai', unit: 'elo', note_zh: 'Arena text/latest 总榜（overall，未做风格控制），上游原值四舍五入到整数' },
  { key: 'aiarb_total', label_zh: 'AI 十项全能总分', source_id: 'ai_decathlon', unit: 'score_0_100', note_zh: '13 个实操任务，单次运行' },
  { key: 'uptime_pct', label_zh: '服务在线率', source_id: 'openrouter', unit: 'percent', note_zh: '近 1 天，OpenRouter 端点' },
  { key: 'tps', label_zh: '吞吐', source_id: 'ai_decathlon', unit: 'tokens_per_second', note_zh: 'AI 十项全能实测吞吐（tokens/s），日期取上游记录自身测试日' },
  { key: 'ttft_ms', label_zh: '首字延迟', source_id: 'openrouter', unit: 'milliseconds', note_zh: 'OpenRouter 端点近 30 分钟延迟；当前全站无可用实测，一律留空' },
  { key: 'cost_per_task_usd', label_zh: '单任务成本', source_id: 'ai_decathlon', unit: 'usd_per_task', note_zh: '本站折算：上游记录 api_usd ÷ tasks，非上游直接字段' },
];

// LiveBench 表里只有子项列、没有独立 metric 的字段，从 livebench_reasoning 行的 source_record 取。
const RECORD_FIELDS = { livebench_browser: 'browser', livebench_data_analysis: 'data_analysis' };
const RECORD_HOST_METRIC = 'livebench_reasoning';

async function main() {
  const [catalog, measurements, pricing, tiers] = await Promise.all([
    readJson('catalog.json'),
    readJson('measurements.json'),
    readJson('pricing.json'),
    readJson('livebench-tiers.json'),
  ]);

  const priceByModel = new Map(pricing.rows.map((row) => [row.canonical_model_id, row]));

  const valueByModel = new Map();
  const metaByModel = new Map();
  const missingReasons = new Map();
  for (const row of measurements.rows) {
    if (row.value === null) {
      const bucket = missingReasons.get(row.metric) ?? new Map();
      const reason = row.missing_reason ?? 'unknown';
      bucket.set(reason, (bucket.get(reason) ?? 0) + 1);
      missingReasons.set(row.metric, bucket);
      continue;
    }
    const key = row.canonical_model_id;
    const bucket = valueByModel.get(key) ?? {};
    bucket[row.metric] = row.value;
    valueByModel.set(key, bucket);
    if (!metaByModel.has(key)) metaByModel.set(key, {});
    const meta = metaByModel.get(key);
    meta[row.metric] = {
      measured_at: row.measured_at ?? null,
      source_url: row.source_url ?? null,
      source_record: row.source_record ?? null,
    };
    if (row.metric === RECORD_HOST_METRIC && row.source_record) {
      for (const [metricKey, recordField] of Object.entries(RECORD_FIELDS)) {
        const raw = row.source_record[recordField];
        const value = raw === undefined || raw === '' ? null : Number(raw);
        if (Number.isFinite(value)) bucket[metricKey] = value;
        // 同一行 CSV 派生的字段，日期与来源必须跟着宿主行走，不能留空。
        meta[metricKey] = {
          measured_at: row.measured_at ?? null,
          source_url: row.source_url ?? null,
          source_record: row.source_record ?? null,
        };
      }
    }
  }

  // 页面 URL 由主键派生，保持与旧卡片文件名一致（openai/gpt-6.3-astra → openai-gpt-6-3-astra）。
  const slugOf = (key) => key.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  const rows = catalog.models.map((model) => {
    const key = model.canonical_model_id;
    const values = valueByModel.get(key) ?? {};
    const price = priceByModel.get(key) ?? null;
    const tierLabel = tiers.by_model[key] ?? null;
    return {
      model_key: key,
      slug: slugOf(key),
      display_name: model.display_name,
      provider: model.vendor,
      license_type: model.open_weights ? 'open_weights' : 'proprietary',
      release_date: model.release_date ?? null,
      knowledge_cutoff: model.knowledge_cutoff ?? null,
      tier: tierLabel ? { label: tierLabel, release: tiers.release, source_id: 'livebench' } : null,
      modalities: model.modalities ?? null,
      values: Object.fromEntries(FIELDS.map((field) => [field.key, values[field.key] ?? null])),
      measured_at: Object.fromEntries(FIELDS.map((field) => [field.key, metaByModel.get(key)?.[field.key]?.measured_at ?? null])),
      specs: {
        context_window: model.context_window ?? price?.context_window ?? null,
        max_output_tokens: model.max_output_tokens ?? null,
        input_per_mtok: price?.input_per_mtok ?? null,
        output_per_mtok: price?.output_per_mtok ?? null,
        price_source_id: price?.source_id ?? null,
        price_checked_at: price?.checked_at ?? null,
      },
    };
  });

  const coverage = Object.fromEntries(
    FIELDS.map((field) => [field.key, rows.filter((row) => row.values[field.key] !== null).length]),
  );
  const fieldMissing = Object.fromEntries(
    FIELDS.map((field) => {
      const counts = missingReasons.get(field.key);
      const top = counts ? [...counts.entries()].sort((a, b) => b[1] - a[1])[0] : null;
      return [field.key, top ? top[0] : null];
    }),
  );

  await writeJson(path.join(DATA_DIR, 'model-facts.json'), {
    schema_version: 2,
    generated_at: new Date().toISOString(),
    note_zh:
      '本文件只放上游原始值：每个数字都能指回某个来源的某个字段。不含本站计算的分数、名次、误差或加权合计。缺测为 null，不补零、不估算。',
    sources: [
      { id: 'livebench', name: 'LiveBench', release: tiers.release, url: tiers.table_url, license: tiers.license, tier_note: tiers.note },
      { id: 'artificial_analysis', name: 'Artificial Analysis', url: 'https://artificialanalysis.ai/', license: '站点条款限非商业使用，仅记录并标注' },
      { id: 'arena_ai', name: 'Arena (LMArena)', url: 'https://arena.ai/', license: '偏好投票，仅引用榜单数值' },
      { id: 'ai_decathlon', name: 'AI 十项全能', url: 'https://octathlon.wendystars.com/', license: '见来源页面' },
      { id: 'openrouter', name: 'OpenRouter', url: 'https://openrouter.ai/api/v1/models', license: '公开 API' },
      { id: 'models_dev', name: 'models.dev', url: 'https://models.dev/api.json', license: '公开 API' },
    ],
    fields: FIELDS.map((field) => ({ ...field, coverage: coverage[field.key], missing_reason: fieldMissing[field.key] })),
    coverage,
    rows,
  });

  const ranked = rows.filter((row) => row.values.livebench_reasoning !== null).length;
  console.log(
    `model-facts: ${rows.length} 款 · LiveBench 推理 ${ranked} 款 · 覆盖 ${Object.entries(coverage)
      .map(([key, count]) => `${key}=${count}`)
      .join(' ')}`,
  );
}

main().catch((error) => {
  console.error('model-facts failed:', error.message);
  process.exitCode = 1;
});
