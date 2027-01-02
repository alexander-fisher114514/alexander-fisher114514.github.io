import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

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

test('参考页的数学不上榜数字与判定表一致', () => {
  const reference = readJson('data/models/reference-boards.json');
  const considered = reference.math_status.considered;
  const pair = (file) => {
    const item = byFile.get(file);
    return `${item.matched}/${coverage.board_models}`;
  };
  const otis = considered.find((item) => item.source.includes('OTIS'));
  assert.equal(otis.coverage, pair('otis_mock_aime_2024_2025.csv'), 'OTIS 覆盖数必须与判定表一致');
  const otisItem = byFile.get('otis_mock_aime_2024_2025.csv');
  const saturated = Math.round(otisItem.ceiling_share * otisItem.matched);
  assert.ok(otis.rejected_because.includes(`${saturated} 款满分`), 'OTIS 满分款数必须由判定表算出');
  const frontier = considered.find((item) => item.source.includes('FrontierMath'));
  assert.equal(frontier.coverage, pair('frontiermath_tier_4_v2.csv'), 'FrontierMath 覆盖数必须与判定表一致');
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
