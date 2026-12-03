import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_CUTS,
  applyCopy,
  copiesOf,
  foldPoint,
  insidePaper,
  keepsPaper,
  pointInPolygon,
  polygonArea,
  removedMask,
  simplify,
  validateFlake,
  wedgePolygon,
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
    { k: 6, cuts: Array.from({ length: MAX_CUTS + 1 }, () => tri) },
    { k: 6, cuts: [[[0, 0], [0.5, 0]]] },
    { k: 6, cuts: [Array.from({ length: 61 }, (_, i) => [i / 100, (i % 2) / 10])] },
    { k: 6, cuts: [[[0, 0], [1.6, 0], [0.5, 0.2]]] },
    { k: 6, cuts: [[[0, 0], ['x', 0], [0.5, 0.2]]] },
    undefined,
  ];
  for (const b of bad) assert.equal(validateFlake(b), null, JSON.stringify(b));
  assert.deepEqual(validateFlake({ k: 6, cuts: [tri] }), { k: 6, cuts: [tri] });
});

test('half fold mirrors left and right', () => {
  assert.deepEqual(foldPoint([-0.4, 0.3], 1), [0.4, 0.3]);
  assert.deepEqual(foldPoint([0.4, -0.3], 1), [0.4, -0.3]);
});

test('accordion fold maps every panel onto the first', () => {
  const near = (a: Pt, b: Pt) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;
  assert.ok(near(foldPoint([0.5, 0.2], 'chain'), [1 / 6, 0.2]));
  assert.ok(near(foldPoint([0.8, 0], 'chain'), [0.8 - 2 / 3, 0]));
  assert.ok(near(foldPoint([-0.9, 0], 'chain'), [0.9 - 2 / 3, 0]));
});

test('accordion paper is a strip', () => {
  assert.equal(insidePaper([0.9, 0.5], 'chain'), true);
  assert.equal(insidePaper([0, 0.7], 'chain'), false);
});

test('every unfolded copy folds back onto the wedge', () => {
  const counts = { 1: 2, 2: 4, 4: 8, 6: 12, chain: 6 } as const;
  for (const k of [1, 2, 4, 6, 'chain'] as const) {
    const copies = copiesOf(k);
    assert.equal(copies.length, counts[k], `copies for ${k}`);
    const w = wedgePolygon(k);
    const cx = w.reduce((s, p) => s + p[0], 0) / w.length;
    const cy = w.reduce((s, p) => s + p[1], 0) / w.length;
    const p: Pt = [cx * 0.9 + 0.01, cy * 0.9 + 0.01];
    for (const c of copies) {
      const q = foldPoint(applyCopy(c, p), k);
      assert.ok(Math.abs(q[0] - p[0]) < 1e-9 && Math.abs(q[1] - p[1]) < 1e-9, `k=${k} copy ${JSON.stringify(c)}`);
    }
  }
});

test('half-fold cut on the right shows on the left too', () => {
  const m = removedMask({ k: 1, cuts: [[[0.3, 0.3], [0.6, 0.3], [0.6, 0.6], [0.3, 0.6]]] }, 160);
  const px = (x: number, y: number) => m[Math.floor((1 - y) * 80) * 160 + Math.floor((x + 1) * 80)];
  assert.equal(px(0.45, 0.45), 1);
  assert.equal(px(-0.45, 0.45), 1);
  assert.equal(px(0.45, -0.45), 0);
});

test('validateFlake accepts the accordion fold', () => {
  const tri: Pt[] = [[0, 0], [0.2, 0], [0.2, 0.2]];
  assert.deepEqual(validateFlake({ k: 'chain', cuts: [tri] }), { k: 'chain', cuts: [tri] });
  assert.equal(validateFlake({ k: 'zigzag', cuts: [tri] }), null);
});

test('polygonArea is zero for a back-and-forth scribble', () => {
  assert.equal(Math.abs(polygonArea([[0, 0], [1, 0], [1, 1], [0, 1]])), 1);
  assert.ok(Math.abs(polygonArea([[0, 0], [0.5, 0.01], [0, 0.02], [0.5, 0.03]])) < 0.01);
});

test('keepsPaper: a cut-out must leave some paper', () => {
  assert.equal(keepsPaper({ k: 1, cuts: [[[0.2, 0.2], [0.5, 0.2], [0.5, 0.5]]] }), true);
  assert.equal(keepsPaper({ k: 1, cuts: [[[-1.4, -1.4], [1.4, -1.4], [1.4, 1.4], [-1.4, 1.4]]] }), false);
});
