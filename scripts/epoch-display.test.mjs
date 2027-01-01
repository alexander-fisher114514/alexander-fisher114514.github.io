import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { matchEpochRows, normalizeEpochName } from '../src/lib/board-match.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

const epoch = readJson('data/models/epoch-display.json');
const capability = readJson('data/models/capability.json');
const boardNames = capability.rows.map((row) => row.display_name);
const factuality = matchEpochRows(epoch.factuality.rows, boardNames);
const math = matchEpochRows(epoch.math.rows, boardNames);

test('Epoch 快照：许可、引用、数据包指纹齐全', () => {
  assert.equal(epoch.source.license, 'CC-BY-4.0');
  assert.match(epoch.source.license_url, /creativecommons\.org\/licenses\/by\/4\.0/);
  assert.match(epoch.source.license_quote, /Creative Commons Attribution/);
  assert.match(epoch.source.citation, /Epoch AI/);
  assert.equal(epoch.source.zip_sha256.length, 64);
  assert.equal(epoch.factuality.dataset_sha256.length, 64);
  assert.equal(epoch.math.dataset_sha256.length, 64);
  assert.match(epoch.source.download_url, /^https:\/\/epoch\.ai\//);
});

test('事实可靠性：18/23 覆盖，缺 5 款写未覆盖', () => {
  assert.equal(epoch.factuality.dataset_rows, 128);
  assert.equal(factuality.matched.length, 18);
  assert.deepEqual(factuality.missing.sort(), [
    'DeepSeek V4.1 Flash 1214',
    'Kimi K3.1 Pro',
    'MiMo-V2.6-Pro',
    'MiniMax M4',
    'Mistral Large 4',
  ]);
});

test('事实可靠性：分数与标准误可用，且能拉开差距', () => {
  for (const { row } of factuality.matched) {
    assert.ok(row.score > 0 && row.score <= 1, `${row.model_version} 分数越界`);
    assert.ok(row.stderr > 0 && row.stderr < 0.05, `${row.model_version} 标准误异常`);
  }
  const scores = factuality.matched.map((item) => item.row.score);
  const spread = Math.max(...scores) - Math.min(...scores);
  assert.ok(spread >= 0.5, `区分度不足：跨度 ${spread.toFixed(3)}`);
});

test('严格同名：近名版本不得顶替', () => {
  assert.equal(normalizeEpochName('gpt-6.3-astra_max'), 'gpt-6-3-astra-max');
  assert.notEqual(normalizeEpochName('GPT-6.2 Astra'), normalizeEpochName('GPT-6.3 Astra'));
  assert.notEqual(normalizeEpochName('DeepSeek V4.1 Flash 1214'), normalizeEpochName('deepseek-v4.1-flash-1017'));
  const { matched } = matchEpochRows(epoch.factuality.rows, ['GPT-6.2 Astra', 'DeepSeek V4.1 Flash 1214']);
  assert.equal(matched.length, 1);
  assert.match(matched[0].row.model_version, /^gpt-6\.2-astra_/);
});

test('每款只取一档，档位原样带出', () => {
  for (const item of factuality.matched) {
    assert.ok(item.effort, `${item.name} 缺档位后缀`);
    const variants = epoch.factuality.rows.filter(
      (row) => normalizeEpochName(row.model_version.replace(/_[a-z0-9]+$/, '')) === normalizeEpochName(item.name),
    );
    const best = Math.max(...variants.map((row) => row.score));
    assert.equal(item.row.score, best, `${item.name} 未取最高档`);
  }
});

test('数学：覆盖够但已饱和，故不上榜', () => {
  assert.equal(math.matched.length, 17);
  const saturated = math.matched.filter((item) => item.row.score >= 0.999).length;
  assert.ok(saturated >= 10, `饱和款数 ${saturated}，与「分不出高下」的判定不符`);
  for (const item of math.matched.filter((entry) => entry.row.score >= 0.999)) {
    assert.equal(item.row.stderr, 0, '满分项标准误应为 0');
  }
  const allAtCeiling = epoch.math.rows.filter((row) => row.score >= 0.999).length;
  assert.ok(allAtCeiling / epoch.math.dataset_rows < 0.2, '整份数据的满分比例应仍属少数');
});

test('数学与事实可靠性都不进能力分', () => {
  assert.equal(epoch.source.counted_in_capability, false);
  const dims = capability.dimensions.map((dim) => dim.key);
  assert.ok(!dims.includes('math'), '数学不得成为能力分维度');
  assert.ok(!dims.includes('factuality'), '事实可靠性当前不得成为能力分维度');
  const metricText = capability.dimensions.map((dim) => dim.metric).join(' ');
  assert.ok(!/simpleqa|aime|factuality/i.test(metricText), `能力分指标引用了展示来源：${metricText}`);
});

test('增删展示行不影响能力分与梯队', () => {
  const snapshot = () =>
    JSON.stringify({
      dims: capability.dimensions,
      rows: capability.rows.map((row) => [row.model_key, row.score, row.tier, row.rank_low, row.rank_high]),
    });
  const before = snapshot();
  const mutated = structuredClone(epoch);
  mutated.factuality.rows = mutated.factuality.rows.slice(0, 5);
  mutated.math.rows = [];
  matchEpochRows(mutated.factuality.rows, boardNames);
  matchEpochRows(mutated.math.rows, boardNames);
  assert.equal(before, snapshot());
});
