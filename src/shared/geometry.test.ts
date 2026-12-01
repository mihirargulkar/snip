import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  foldPoint,
  insidePaper,
  pointInPolygon,
  removedMask,
  simplify,
  validateFlake,
  type Pt,
} from './geometry.ts';

const deg = (d: number): Pt => [Math.cos((d * Math.PI) / 180), Math.sin((d * Math.PI) / 180)];
const sum = (a: Uint8Array) => a.reduce((s, v) => s + v, 0);

test('foldPoint maps mirrored points to the same wedge point', () => {
  const a = foldPoint(deg(50), 6);
  const b = foldPoint(deg(10), 6);
  assert.ok(Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9);
});

test('foldPoint is identity inside the wedge', () => {
  const [x, y] = foldPoint([0.5, 0.1], 4);
  assert.ok(Math.abs(x - 0.5) < 1e-9 && Math.abs(y - 0.1) < 1e-9);
});

test('pointInPolygon uses even-odd', () => {
  const eight: Pt[] = [[-1, -1], [1, 1], [1, -1], [-1, 1]];
  assert.equal(pointInPolygon([0.9, 0], eight), true);
  assert.equal(pointInPolygon([0, 0.9], eight), false);
});

test('insidePaper hexagon', () => {
  assert.equal(insidePaper([0.85, 0], 6), true);
  assert.equal(insidePaper([0, 0.95], 6), false);
});

test('removedMask with no cuts is all zeros', () => {
  assert.equal(sum(removedMask({ k: 2, cuts: [] }, 160)), 0);
});

test('simplify caps at 60 points', () => {
  const circle: Pt[] = Array.from({ length: 500 }, (_, i) => deg((i * 360) / 500));
  const out = simplify(circle, 0.0001);
  assert.ok(out.length <= 60 && out.length >= 3, `got ${out.length}`);
});

test('validateFlake rejects bad input', () => {
  const tri: Pt[] = [[0, 0], [0.5, 0], [0.5, 0.2]];
  const bad: unknown[] = [
    { k: 3, cuts: [tri] },
    { k: 6, cuts: [tri, tri, tri, tri] },
    { k: 6, cuts: [[[0, 0], [0.5, 0]]] },
    { k: 6, cuts: [Array.from({ length: 61 }, (_, i) => [i / 100, (i % 2) / 10])] },
    { k: 6, cuts: [[[0, 0], [1.6, 0], [0.5, 0.2]]] },
    { k: 6, cuts: [[[0, 0], ['x', 0], [0.5, 0.2]]] },
    undefined,
  ];
  for (const b of bad) assert.equal(validateFlake(b), null, JSON.stringify(b));
  assert.deepEqual(validateFlake({ k: 6, cuts: [tri] }), { k: 6, cuts: [tri] });
});
