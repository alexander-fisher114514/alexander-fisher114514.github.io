import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  RADAR_AXES,
  RADAR_AXIS_DIM_INDEX,
  axisIndexes,
  mixesModalities,
  radarShape,
  valuePoint,
} from '../src/lib/radar.ts';
import { SAMPLE_RADAR_MODELS } from '../src/lib/radar-samples.ts';

const [deepseek, claude, gpt, , qwen] = SAMPLE_RADAR_MODELS;

test('the radar draws 7 axes and never draws the reliability/uptime dimension', () => {
  assert.equal(RADAR_AXES.length, 7);
  assert.equal(RADAR_AXIS_DIM_INDEX.length, 7);
  // DIMENSION_KEYS index 5 (reliability → 服务在线率) is not a radar axis
  assert.equal(RADAR_AXIS_DIM_INDEX.includes(5), false);
  assert.deepEqual(axisIndexes(true), [0, 1, 2, 3, 4, 5, 6]);
});

test('a missing dimension gets no vertex at all — the outline breaks, never plots the center', () => {
  const { vertices, runs, closed, missing } = radarShape(deepseek.dims, axisIndexes(true));
  assert.equal(vertices.length, 7);
  assert.deepEqual(missing, [{ axis: 3, position: 3 }]);
  const pendingVertex = vertices[3];
  assert.equal(pendingVertex.pending, true);
  assert.equal(pendingVertex.value, null);
  assert.equal(pendingVertex.point, null, 'pending axis must not carry a center point');
  assert.equal(closed, false);
  // one open polyline that stops at the gap and never closes through the center
  assert.equal(runs.length, 1);
  assert.equal(runs[0].length, 6);
  for (const point of runs.flat()) assert.notDeepEqual(point, [210, 170]);
});

test('a fully measured model closes into a single fillable run', () => {
  const { runs, closed, missing } = radarShape([50, 60, 70, 80, 90, 40, 30, 20], axisIndexes(true));
  assert.equal(missing.length, 0);
  assert.equal(closed, true);
  assert.equal(runs.length, 1);
  assert.equal(runs[0].length, 7);
});

test('a real 0 is plotted as a measured vertex on the axis, only null is pending', () => {
  const { vertices, runs } = radarShape([50, 50, 50, 0, 50, 50, 50, 50], axisIndexes(true));
  assert.equal(vertices[3].pending, false);
  assert.equal(vertices[3].value, 0);
  assert.deepEqual(vertices[3].point, valuePoint(3, 7, 0));
  assert.equal(runs.length, 1);
});

test('measured axes keep their own radius while missing axes break the outline', () => {
  const dims = [null, null, 92.58, null, 96.52, 50, null, null];
  const { vertices, runs, closed, missing } = radarShape(dims, axisIndexes(true));
  assert.equal(vertices.length, 7);
  assert.equal(missing.length, 5);
  assert.equal(closed, false);
  // the two measured axes are not adjacent, so each becomes its own single-point run
  assert.equal(runs.length, 2);
  assert.equal(runs[0].length, 1);
  assert.equal(runs[1].length, 1);
  for (const v of vertices) {
    if (v.pending) {
      assert.equal(v.value, null);
      assert.equal(v.point, null);
    } else {
      assert.equal(v.value, dims[RADAR_AXIS_DIM_INDEX[v.axis]]);
      assert.deepEqual(v.point, valuePoint(v.position, 7, v.value));
    }
  }
});

test('the 6D view drops the multimodal axis and still closes without gaps', () => {
  const axes = axisIndexes(false);
  assert.deepEqual(axes, [0, 1, 2, 4, 5, 6]);
  const { runs, closed, missing } = radarShape(claude.dims, axes);
  assert.equal(missing.length, 0);
  assert.equal(closed, true);
  assert.equal(runs[0].length, 6);
});

test('the 6D prompt only applies to text-only vs multimodal', () => {
  assert.equal(mixesModalities([deepseek, claude]), true);
  assert.equal(mixesModalities([claude, gpt]), false);
  assert.equal(mixesModalities([deepseek, qwen]), false);
  assert.equal(mixesModalities([deepseek]), false);
});
