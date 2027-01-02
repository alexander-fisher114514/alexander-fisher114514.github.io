import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildMathRows } from '../src/lib/math-status.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

const coverage = readJson('data/models/epoch-coverage.json');
const facts = readJson('data/models/model-facts.json');
const byFile = new Map(coverage.benchmarks.map((item) => [item.file, item]));

test('判定表覆盖整个数据包，分项之和等于总数', () => {
  assert.equal(coverage.benchmarks.length, 92);
  const sum = Object.values(coverage.tally).reduce((acc, value) => acc + value, 0);
  assert.equal(sum, coverage.benchmarks.length);
  for (const verdict of Object.keys(coverage.tally)) {
    const count = coverage.benchmarks.filter((item) => item.verdict === verdict).length;
    assert.equal(coverage.tally[verdict], count, `${verdict} 计数不一致`);
  }
});

test('外部转录一律不进候选', () => {
  const external = coverage.benchmarks.filter((item) => item.external);
  assert.equal(external.length, 70);
  for (const item of external) {
    assert.ok(item.file.endsWith('_external.csv'), `${item.file} 应带 _external 后缀`);
    assert.ok(
      ['external_only', 'disqualified', 'conflict'].includes(item.verdict),
      `${item.file} 判定 ${item.verdict} 越界`,
    );
  }
  const flagged = coverage.benchmarks.filter((item) => item.file.endsWith('_external.csv'));
  assert.equal(flagged.length, external.length, '后缀与标记不一致');
});

test('人工否决优先于脚本算出的覆盖', () => {
  assert.equal(byFile.get('furniture_assembly.csv').verdict, 'disqualified');
  assert.equal(byFile.get('simpleqa_verified.csv').verdict, 'rejected_scoring');
  assert.equal(byFile.get('live_bench_external.csv').verdict, 'conflict');
  // 这三个覆盖都不低，若没有人工否决会被算成候选
  assert.ok(byFile.get('furniture_assembly.csv').coverage > 0.7);
  assert.ok(byFile.get('simpleqa_verified.csv').coverage > 0.7);
});

test('候选必须同时满足四条门槛且落在计划维度上', () => {
  for (const item of coverage.benchmarks.filter((entry) => entry.verdict === 'candidate')) {
    assert.ok(item.coverage >= coverage.thresholds.coverage_min, `${item.file} 覆盖不足`);
    assert.ok(item.spread !== null && item.spread >= coverage.thresholds.spread_min, `${item.file} 跨度不足`);
    assert.ok(item.ceiling_share <= coverage.thresholds.saturation_max, `${item.file} 已饱和`);
    assert.ok(item.dimension, `${item.file} 无对应维度`);
    assert.equal(item.external, false);
  }
});

test('没有维度的基准不会被判为候选', () => {
  const noDimension = coverage.benchmarks.filter((item) => item.dimension === null);
  for (const item of noDimension) {
    assert.notEqual(item.verdict, 'candidate', `${item.file} 无维度却成了候选`);
  }
  const candidates = coverage.benchmarks.filter((item) => item.verdict === 'candidate');
  assert.equal(candidates.length, 0, '当前不应有任何候选，SimpleQA 已否决');
});

test('饱和判定与满分占比一致', () => {
  for (const item of coverage.benchmarks.filter((entry) => entry.verdict === 'saturated')) {
    assert.ok(item.ceiling_share > coverage.thresholds.saturation_max, `${item.file} 未达饱和门槛`);
  }
});

test('跨度不可比时留空并打标', () => {
  for (const item of coverage.benchmarks) {
    if (item.spread === null) assert.equal(item.spread_doubtful, true, `${item.file} 缺跨度未打标`);
    else assert.ok(item.spread <= 1.01, `${item.file} 跨度越界 ${item.spread}`);
  }
  assert.ok(coverage.benchmarks.some((item) => item.spread_doubtful), '应至少有一处不可比');
});

test('覆盖数按主榜 23 款算，且与百分比自洽', () => {
  assert.equal(
    coverage.board_models,
    facts.rows.filter((row) => row.values.livebench_reasoning !== null).length,
  );
  for (const item of coverage.benchmarks) {
    assert.ok(item.matched >= 0 && item.matched <= coverage.board_models);
    assert.ok(Math.abs(item.coverage - item.matched / coverage.board_models) < 0.001, `${item.file} 覆盖率不自洽`);
    assert.equal(item.missing.length, coverage.board_models - item.matched, `${item.file} 缺测清单长度不符`);
  }
});

test('参考页的数学不上榜数字全部现算，且缺测名单列全', () => {
  const reference = readJson('data/models/reference-boards.json');
  const rows = buildMathRows(reference.math_status.considered, coverage);
  const pair = (file) => {
    const item = byFile.get(file);
    return `${item.matched}/${coverage.board_models}`;
  };
  const otis = rows.find((item) => item.source.includes('OTIS'));
  assert.equal(otis.coverage, pair('otis_mock_aime_2024_2025.csv'), 'OTIS 覆盖数必须与判定表一致');
  const otisItem = byFile.get('otis_mock_aime_2024_2025.csv');
  const saturated = Math.round(otisItem.ceiling_share * otisItem.matched);
  assert.ok(otis.reason.includes(`${saturated} 款满分`), 'OTIS 满分款数必须由判定表算出');
  assert.ok(
    otis.reason.includes(`${((saturated / otisItem.matched) * 100).toFixed(1)}% 饱和`),
    'OTIS 饱和率必须一位小数',
  );
  for (const name of otisItem.missing) {
    assert.ok(otis.reason.includes(name), `OTIS 缺测名单漏了 ${name}`);
  }
  const frontier = rows.find((item) => item.source.includes('FrontierMath'));
  const union = new Set(
    ['frontiermath_tiers_1_3_v2.csv', 'frontiermath_tier_4_v2.csv'].flatMap((file) =>
      byFile.get(file).matched_rows.map((row) => row.model_key),
    ),
  );
  assert.equal(frontier.coverage, `${union.size}/${coverage.board_models}`, 'FrontierMath 覆盖数须为两个文件的并集');
});

test('数据文件里不得手写覆盖率与饱和率', () => {
  const reference = readJson('data/models/reference-boards.json');
  for (const item of reference.math_status.considered) {
    assert.ok(!('coverage' in item), `${item.source} 仍手写 coverage`);
    assert.ok(!('rejected_because' in item), `${item.source} 仍手写 rejected_because`);
    if (item.benchmark_files) assert.ok(!item.coverage_static, `${item.source} 同时给了两种覆盖率来源`);
  }
});

test('上游分组匹配：Preview 与托管商变体都不顶替正式型号', () => {
  const otis = byFile.get('otis_mock_aime_2024_2025.csv');
  const mistral = otis.matched_rows.find((row) => row.model_key === 'mistralai/mistral-large-4-0');
  assert.ok(mistral, 'Mistral Large 4 必须按 model_group 命中');
  assert.equal(mistral.model_version, 'mistral-large-4-0-oss_high', '正式型号取 -oss 分组，不是 Preview');
  assert.equal(mistral.group, 'Mistral Large 4');
  assert.ok(mistral.tested_at, '命中行必须带上游测试日');
  for (const item of coverage.benchmarks) {
    for (const row of item.matched_rows) {
      assert.ok(!/preview/i.test(row.model_version), `${item.file} 用 Preview 顶替了 ${row.name}`);
      assert.ok(!row.model_version.includes('-together'), `${item.file} 用了托管商变体 ${row.model_version}`);
      assert.ok(row.tested_at, `${item.file} 的 ${row.name} 缺上游测试日`);
    }
  }
});

test('缺测名单与缺测明细条数一致，且每款都有原因', () => {
  for (const item of coverage.benchmarks) {
    assert.equal(item.missing.length, item.missing_detail.length, `${item.file} 名单与明细条数不一致`);
    assert.equal(item.missing.length + item.matched, coverage.board_models, `${item.file} 覆盖数加缺测数不等于 23`);
    for (const detail of item.missing_detail) {
      assert.ok(detail.reason, `${item.file} 的 ${detail.name} 缺缺测原因`);
    }
  }
});

test('覆盖率百分比不出现「100% 却低于 100%」这类自相矛盾', () => {
  for (const item of coverage.benchmarks) {
    const pct = Number(((item.matched / coverage.board_models) * 100).toFixed(1));
    if (item.reason.includes('低于 70%')) {
      assert.ok(pct < 70, `${item.file} 写着低于 70%，实算 ${pct}%`);
      assert.ok(item.reason.includes(`${pct}%`), `${item.file} 应写一位小数的实算值 ${pct}%`);
    }
  }
});

test('判定表不进任何计分字段', () => {
  assert.equal(coverage.source.counted_in_capability, false);
  const epochFields = facts.fields.filter((field) => field.source_id === 'epoch');
  assert.equal(epochFields.length, 0, 'Epoch 判定表不得成为模型字段');
});

test('排序稳定：覆盖降序、同覆盖按跨度降序', () => {
  for (let i = 1; i < coverage.benchmarks.length; i += 1) {
    const prev = coverage.benchmarks[i - 1];
    const cur = coverage.benchmarks[i];
    assert.ok(prev.coverage >= cur.coverage, `第 ${i} 项覆盖乱序`);
    if (prev.coverage === cur.coverage) {
      assert.ok((prev.spread ?? -1) >= (cur.spread ?? -1), `第 ${i} 项跨度乱序`);
    }
  }
});
