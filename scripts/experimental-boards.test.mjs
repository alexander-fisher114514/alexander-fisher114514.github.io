import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, 'data/models', name), 'utf8'));

const doc = read('experimental-boards.json');
const facts = read('model-facts.json');
const measurements = read('measurements.json');

const boardKeys = facts.rows
  .filter((row) => row.values.livebench_reasoning !== null)
  .map((row) => row.model_key);
const decathlon = new Map(
  measurements.rows
    .filter((row) => row.metric === 'aiarb_total' && row.source_record)
    .map((row) => [row.canonical_model_id, row.source_record]),
);

const displayName = (modelKey) => facts.rows.find((row) => row.model_key === modelKey)?.display_name ?? modelKey;

const recompute = (category) => {
  const rows = [];
  for (const modelKey of boardKeys) {
    const value = decathlon.get(modelKey)?.categories?.[category];
    if (typeof value === 'number') rows.push({ model_key: modelKey, value, name: displayName(modelKey) });
  }
  return rows.sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
};

test('experimental boards stay display-only and carry no composite', () => {
  assert.equal(doc.multimodal_counted, false);
  for (const board of doc.boards) {
    assert.equal(board.counted, false, board.board_id);
    assert.ok(board.caveats.length >= 3, `${board.board_id} 需要写明为什么不计分`);
    for (const row of board.rows) {
      assert.ok(!('capability_score' in row), `${board.board_id} 行里不得带综合分`);
    }
  }
  const fieldKeys = facts.fields.map((field) => field.key);
  assert.ok(!fieldKeys.some((key) => /spatial|visual/i.test(key)), '实验性专项不得成为模型字段');
});

test('board rows match an independent recompute from measurements', () => {
  for (const board of doc.boards) {
    const expected = recompute(board.category);
    assert.equal(board.rows.length, expected.length, `${board.board_id} 行数`);
    board.rows.forEach((row, index) => {
      assert.equal(row.model_key, expected[index].model_key, `${board.board_id} 第 ${index + 1} 行`);
      assert.equal(row.value, expected[index].value);
      // 同分同名次：并列用同一名次，名次只随分数变化
      const firstOfValue = expected.findIndex((entry) => entry.value === expected[index].value);
      assert.equal(row.rank, firstOfValue + 1, `${row.model_key} 并列名次`);
      assert.equal(row.tied, index > 0 && expected[index - 1].value === expected[index].value);
    });
  }
});

test('coverage, span and median are derived, not hand written', () => {
  for (const board of doc.boards) {
    const values = board.rows.map((row) => row.value);
    assert.equal(board.coverage.covered, values.length);
    assert.equal(board.coverage.total, boardKeys.length);
    assert.equal(board.coverage_pct, Math.round((values.length / boardKeys.length) * 1000) / 10);
    assert.equal(board.span, Math.round((Math.max(...values) - Math.min(...values)) * 10) / 10);
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
    assert.equal(board.median, Math.round(median * 10) / 10);
  }
});

test('missing models are named and absent from the ranking', () => {
  for (const board of doc.boards) {
    const ranked = new Set(board.rows.map((row) => row.model_key));
    assert.equal(board.missing.length + ranked.size, boardKeys.length);
    for (const name of board.missing) {
      const hit = facts.rows.find((row) => row.display_name === name);
      assert.ok(hit, `${name} 应在模型库里`);
      assert.ok(!ranked.has(hit.model_key), `${name} 已缺测，不应有名次`);
    }
  }
});

test('入榜范围写明，且有上游值但不在评测集内的模型被点名', () => {
  const inScope = new Set(boardKeys);
  for (const board of doc.boards) {
    const range = board.caveats.find((line) => line.startsWith('入榜范围'));
    assert.ok(range, `${board.board_id} 缺「入榜范围」说明`);
    assert.ok(range.includes(`${boardKeys.length} 款`), '入榜范围必须写明评测集大小');

    const expected = measurements.rows
      .filter((row) => row.metric === 'aiarb_total' && !inScope.has(row.canonical_model_id))
      .filter((row) => typeof row.source_record?.categories?.[board.category] === 'number')
      .map((row) => displayName(row.canonical_model_id));
    const line = board.caveats.find((item) => item.startsWith('另有'));
    if (expected.length === 0) {
      assert.equal(line, undefined, `${board.board_id} 没有集外模型，不应写「另有」`);
    } else {
      assert.ok(line, `${board.board_id} 有 ${expected.length} 款集外模型，必须点名`);
      for (const name of expected) assert.ok(line.includes(name), `${board.board_id} 漏写 ${name}`);
    }
  }
});

test('rows carry only upstream value and board-local rank', () => {
  for (const board of doc.boards) {
    for (const row of board.rows) {
      assert.deepEqual(Object.keys(row).sort(), ['display_name', 'model_key', 'rank', 'tied', 'value']);
    }
  }
});

test('candidate list covers every source we have looked at, each with a verdict', () => {
  const verdicts = new Set(['实验性专项榜', '仅展示', '弃用']);
  assert.ok(doc.candidates.length >= 5);
  for (const item of doc.candidates) {
    assert.ok(verdicts.has(item.verdict), `${item.source} 结论不在允许集合内：${item.verdict}`);
    assert.ok(item.reason_zh.length > 8, `${item.source} 需要写明理由`);
  }
  assert.ok(doc.multimodal_status_zh.includes('覆盖'));
});

test('experimental page and compare workbench are wired without radar assets', () => {
  const page = fs.readFileSync(path.join(root, 'src/pages/rankings/experimental.astro'), 'utf8');
  assert.match(page, /getExperimentalBoards/);
  assert.match(page, /不计分|仅展示/);

  const workbench = fs.readFileSync(path.join(root, 'src/components/ModelCompareWorkbench.astro'), 'utf8');
  assert.match(workbench, /MAX_PICKS = 4/);
  assert.match(workbench, /compare/);
  assert.doesNotMatch(workbench, /radar/i);
  assert.doesNotMatch(workbench, /weightedScore/);
});
