import assert from 'node:assert/strict';
import { test } from 'node:test';
import { axisIndexes, mixesModalities, radarShape, valuePoint } from '../src/lib/radar.ts';
import { SAMPLE_RADAR_MODELS } from '../src/lib/radar-samples.ts';

const [deepseek, claude, gpt, , qwen] = SAMPLE_RADAR_MODELS;

test('a missing dimension has no vertex and is bridged by a skipped edge', () => {
  const { vertices, edges, missing } = radarShape(deepseek.dims, axisIndexes(true));
  assert.equal(vertices.length, 7);
  assert.deepEqual(missing, [{ axis: 3, position: 3 }]);
  assert.deepEqual(
    edges.filter((e) => e.skipped),
    [{ from: vertices[2].point, to: vertices[3].point, skipped: true }]
  );
  assert.ok(!vertices.some((v) => String(v.point) === String(valuePoint(3, 8, 0))));
});

test('a real 0 is plotted, only null is skipped', () => {
  const { vertices, missing } = radarShape([50, 50, 50, 0, 50, 50, 50, 50], axisIndexes(true));
  assert.equal(vertices.length, 8);
  assert.equal(missing.length, 0);
});

test('the 7D view drops the multimodal axis and closes without gaps', () => {
  const axes = axisIndexes(false);
  assert.deepEqual(axes, [0, 1, 2, 4, 5, 6, 7]);
  const { edges, missing } = radarShape(deepseek.dims, axes);
  assert.equal(missing.length, 0);
  assert.ok(edges.every((e) => !e.skipped));
});

test('the 7D prompt only applies to text-only vs multimodal', () => {
  assert.equal(mixesModalities([deepseek, claude]), true);
  assert.equal(mixesModalities([claude, gpt]), false);
  assert.equal(mixesModalities([deepseek, qwen]), false);
  assert.equal(mixesModalities([deepseek]), false);
});
