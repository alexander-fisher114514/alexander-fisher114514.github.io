import assert from 'node:assert/strict';
import { test } from 'node:test';
import { axisIndexes, mixesModalities, radarShape, valuePoint } from '../src/lib/radar.ts';
import { SAMPLE_RADAR_MODELS } from '../src/lib/radar-samples.ts';

const [deepseek, claude, gpt, , qwen] = SAMPLE_RADAR_MODELS;

test('a missing dimension is plotted at the geometric center and flagged pending', () => {
  const { vertices, edges, missing } = radarShape(deepseek.dims, axisIndexes(true));
  assert.equal(vertices.length, 8);
  assert.deepEqual(missing, [{ axis: 3, position: 3 }]);
  // null stays null in the data; only its drawing point is the center (radius 0)
  const pendingVertex = vertices[3];
  assert.equal(pendingVertex.pending, true);
  assert.equal(pendingVertex.value, null);
  assert.deepEqual(pendingVertex.point, valuePoint(3, 8, 0));
  assert.deepEqual(pendingVertex.point, [210, 170]);
  // the polygon is closed with 8 consecutive vertices, no skipped gap
  assert.equal(edges.length, 8);
  assert.deepEqual(edges[2].to, pendingVertex.point);
  assert.deepEqual(edges[3].from, pendingVertex.point);
  assert.deepEqual(edges[3].to, vertices[4].point);
});

test('a real 0 is plotted as measured, only null is pending', () => {
  const { vertices, missing } = radarShape([50, 50, 50, 0, 50, 50, 50, 50], axisIndexes(true));
  assert.equal(vertices.length, 8);
  assert.equal(missing.length, 0);
  assert.equal(vertices[3].pending, false);
  assert.equal(vertices[3].value, 0);
  assert.deepEqual(vertices[3].point, valuePoint(3, 8, 0));
});

test('pending axes sit at the center while measured axes keep their radius', () => {
  const dims = [null, null, 92.58, null, 96.52, 50, null, null];
  const { vertices, missing } = radarShape(dims, axisIndexes(true));
  assert.equal(vertices.length, 8);
  assert.equal(missing.length, 5);
  for (const v of vertices) {
    if (v.pending) {
      assert.equal(v.value, null);
      assert.deepEqual(v.point, [210, 170]);
    } else {
      assert.equal(v.value, dims[v.axis]);
      assert.deepEqual(v.point, valuePoint(v.position, 8, dims[v.axis]));
    }
  }
});

test('the 7D view drops the multimodal axis and closes without gaps', () => {
  const axes = axisIndexes(false);
  assert.deepEqual(axes, [0, 1, 2, 4, 5, 6, 7]);
  const { edges, missing } = radarShape(deepseek.dims, axes);
  assert.equal(missing.length, 0);
  assert.equal(edges.length, 7);
});

test('the 7D prompt only applies to text-only vs multimodal', () => {
  assert.equal(mixesModalities([deepseek, claude]), true);
  assert.equal(mixesModalities([claude, gpt]), false);
  assert.equal(mixesModalities([deepseek, qwen]), false);
  assert.equal(mixesModalities([deepseek]), false);
});
