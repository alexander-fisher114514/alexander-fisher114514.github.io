import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { matchArenaChineseRows, normalizeBoardName } from '../src/lib/board-match.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

const arena = readJson('data/models/arena-chinese.json');
const facts = readJson('data/models/model-facts.json');
const reference = readJson('data/models/reference-boards.json');
const mainBoardNames = facts.rows
  .filter((row) => row.values.livebench_reasoning !== null)
  .map((row) => row.display_name);

test('Arena 中文快照：408 行、名次连续、无重复模型', () => {
  assert.equal(arena.row_count, 408);
  assert.equal(arena.rows.length, 408);
  const ranks = arena.rows.map((row) => row.rank).sort((a, b) => a - b);
  assert.deepEqual(ranks, Array.from({ length: 408 }, (_, i) => i + 1));
  assert.equal(new Set(arena.rows.map((row) => row.model_name)).size, 408);
});

test('Arena 中文快照：只用 text_style_control/chinese，发布日唯一', () => {
  assert.equal(arena.config, 'text_style_control');
  assert.equal(arena.category, 'chinese');
  assert.equal(arena.split, 'latest');
  assert.equal(arena.publish_date, '2026-12-28');
});

test('Arena 中文快照：置信区间包含分数、票数为正、误差可复算', () => {
  for (const row of arena.rows) {
    assert.ok(row.rating_lower < row.rating && row.rating < row.rating_upper, `${row.model_name} 分数不在 CI 内`);
    assert.ok(row.vote_count > 0, `${row.model_name} 票数非正`);
    assert.ok(Math.abs((row.rating_upper - row.rating_lower) / 2 - 1.96 * Math.sqrt(row.variance)) < 0.6);
  }
});

test('Arena 中文快照：许可与署名齐全', () => {
  assert.equal(arena.license, 'CC-BY-4.0');
  assert.match(arena.license_url, /creativecommons\.org\/licenses\/by\/4\.0/);
  assert.match(arena.attribution, /lmarena-ai\/leaderboard-dataset/);
  assert.match(arena.attribution, /CC BY 4\.0/);
  assert.equal(String(arena.revision).length, 40);
  assert.equal(arena.parquet_sha256.length, 64);
});

test('Arena 中文榜单独成榜，不进入任何字段的来源', () => {
  assert.equal(arena.counted_in_capability, false);
  const arenaFields = facts.fields.filter((field) => field.source_id === 'arena_ai');
  assert.ok(arenaFields.length > 0, 'Arena 应作为独立来源出现');
  for (const field of arenaFields) {
    assert.ok(!/chinese|preference/i.test(field.key), `Arena 偏好分不得混入其他字段：${field.key}`);
  }
});

test('主榜对齐：18 命中 5 缺失，缺失不拿近名版本顶替', () => {
  const { matched, missing } = matchArenaChineseRows(arena, mainBoardNames);
  assert.equal(matched.length, 18);
  assert.deepEqual(missing.sort(), [
    'DeepSeek V4.1 Flash 1214',
    'GLM-5.4',
    'Kimi K3.2 Flash',
    'Muse Ember 1.1',
    'Qwen4 Max',
  ]);
});

test('严格同名：近名版本不得互相匹配', () => {
  assert.equal(normalizeBoardName('GPT-6.3 Astra (Max)'), normalizeBoardName('GPT-6.3 Astra'));
  assert.notEqual(normalizeBoardName('Kimi K3'), normalizeBoardName('Kimi K3.2 Flash'));
  assert.notEqual(normalizeBoardName('Muse Ember 1.0'), normalizeBoardName('Muse Ember 1.1'));
  assert.notEqual(normalizeBoardName('DeepSeek V4 Flash Preview'), normalizeBoardName('DeepSeek V4.1 Flash 1214'));
  assert.notEqual(normalizeBoardName('GLM-5.3'), normalizeBoardName('GLM-5.4'));

  // 榜上确有 Kimi K3 / GLM-5.3 / Muse Ember 1.0 / Qwen3.8 Max 这些近名行，
  // 但查主榜型号时必须返回「未上榜」，不能拿它们顶替。
  const { matched, missing } = matchArenaChineseRows(arena, [
    'Kimi K3.2 Flash',
    'Muse Ember 1.1',
    'GLM-5.4',
    'Qwen4 Max',
    'DeepSeek V4.1 Flash 1214',
  ]);
  assert.equal(matched.length, 0);
  assert.equal(missing.length, 5);
  const nearNames = arena.rows.map((row) => row.base_name);
  assert.ok(nearNames.includes('Kimi K3'), '近名行 Kimi K3 应存在于榜上（用于反证不顶替）');
  assert.ok(nearNames.includes('GLM-5.3'));
});

test('档位括号不算换型号，但档位原样保留', () => {
  const { matched } = matchArenaChineseRows(arena, ['Claude Opus 5.6']);
  assert.equal(matched.length, 1);
  assert.equal(matched[0].row.tier, 'Medium');
  assert.equal(matched[0].row.model_name, 'Claude Opus 5.6 (Medium)');
});

test('仅展示来源：不计分，且必须写清许可与限制', () => {
  assert.ok(reference.boards.length >= 2);
  for (const board of reference.boards) {
    assert.equal(board.counted_in_capability, false, `${board.board_id} 标成了计分`);
    assert.ok(board.license && board.license.length > 0, `${board.board_id} 缺许可字段`);
    assert.ok(board.license_note && board.license_note.length > 0, `${board.board_id} 缺许可说明`);
    assert.ok(board.caveats.length > 0, `${board.board_id} 缺限制说明`);
    assert.ok(board.source_url.startsWith('https://'), `${board.board_id} 缺原始链接`);
  }
});

test('ReLE 高考：三款目标型号齐全，数值在 0–100', () => {
  const rele = reference.boards.find((board) => board.board_id === 'rele_gaokao_objective');
  assert.ok(rele);
  assert.equal(rele.license, '未找到');
  assert.deepEqual(rele.rows.map((row) => row.display_name).sort(), [
    'DeepSeek V4.1 Flash 1214',
    'GLM-5.4',
    'Qwen4 Max',
  ]);
  for (const row of rele.rows) {
    assert.ok(row.total_score >= 0 && row.total_score <= 100);
    for (const [score] of Object.values(row.subjects)) {
      assert.ok(score >= 0 && score <= 100);
    }
  }
});

test('Roboflow 视觉：17 行覆盖、缺测名单与分数范围', () => {
  const robo = reference.boards.find((board) => board.board_id === 'roboflow_vision_evals');
  assert.ok(robo);
  assert.equal(robo.rows.length, 17);
  assert.equal(robo.missing.length, 6);
  for (const row of robo.rows) {
    assert.ok(row.raw_score >= 0 && row.raw_score <= 100);
    assert.equal(row.measured_at, '2026-12-23');
    assert.ok(row.sample.includes('单次运行'), '必须写明单次运行无误差');
  }
});

test('数学：不上榜，且给出被否来源与理由', () => {
  assert.equal(reference.math_status.verdict, '不上榜');
  assert.ok(reference.math_status.considered.length >= 3);
  for (const item of reference.math_status.considered) {
    assert.ok(item.reject_reason_zh.length > 10, `${item.source} 缺不采用理由`);
  }
  const fieldKeys = facts.fields.map((field) => field.key);
  assert.ok(!fieldKeys.some((key) => /math/i.test(key)), '数学不得成为模型字段');
});

test('增删 Arena 行不影响模型字段', () => {
  const snapshot = () =>
    JSON.stringify({
      fields: facts.fields.map((field) => [field.key, field.source_id]),
      rows: facts.rows.map((row) => [row.model_key, row.values.livebench_reasoning]),
    });
  const before = snapshot();
  const mutated = structuredClone(arena);
  mutated.rows = mutated.rows.slice(0, 10);
  matchArenaChineseRows(mutated, mainBoardNames);
  assert.equal(before, snapshot());
});
