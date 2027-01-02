import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, 'data/models', name), 'utf8'));

const doc = read('experimental-boards.json');
const capability = read('capability.json');
const measurements = read('measurements.json');

const boardScore = new Map(capability.rows.map((row) => [row.model_key, row.score]));
const decathlon = new Map(
  measurements.rows
    .filter((row) => row.metric === 'aiarb_total' && row.source_record)
    .map((row) => [row.canonical_model_id, row.source_record]),
);

const displayName = (modelKey) =>
  capability.rows.find((row) => row.model_key === modelKey)?.display_name ?? modelKey;

const recompute = (category) => {
  const rows = [];
  for (const [modelKey, score] of boardScore) {
    const value = decathlon.get(modelKey)?.categories?.[category];
    if (typeof value === 'number') rows.push({ model_key: modelKey, value, score, name: displayName(modelKey) });
  }
  return rows.sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
};

test('experimental boards never enter the capability score', () => {
  assert.equal(doc.multimodal_counted, false);
  for (const board of doc.boards) {
    assert.equal(board.counted_in_capability, false, board.board_id);
    assert.ok(board.caveats.length >= 3, `${board.board_id} 需要写明为什么不计分`);
  }
  const dimensionKeys = capability.dimensions.map((dim) => dim.key);
  assert.deepEqual(dimensionKeys, ['reasoning', 'coding', 'agentic']);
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
    assert.equal(board.coverage.total, capability.rows.length);
    assert.equal(board.coverage_pct, Math.round((values.length / capability.rows.length) * 1000) / 10);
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
    assert.equal(board.missing.length + ranked.size, capability.rows.length);
    for (const name of board.missing) {
      const hit = capability.rows.find((row) => row.display_name === name);
      assert.ok(hit, `${name} 应在能力主榜里`);
      assert.ok(!ranked.has(hit.model_key), `${name} 已缺测，不应有名次`);
    }
  }
});

test('capability score shown beside each row is the board score, not a new one', () => {
  for (const board of doc.boards) {
    for (const row of board.rows) {
      assert.equal(row.capability_score, boardScore.get(row.model_key));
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
