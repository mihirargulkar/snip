import { test } from 'node:test';
import assert from 'node:assert/strict';
import { removedMask, type Flake, type Pt } from './geometry.ts';
import {
  DIFF_EXTRA,
  DIFF_HIT,
  DIFF_MISSED,
  DIFF_OUTSIDE,
  RASTER,
  diffMask,
  iou,
  scoreMatch,
} from './score.ts';

const deg = (d: number, r: number): Pt => [r * Math.cos((d * Math.PI) / 180), r * Math.sin((d * Math.PI) / 180)];
const sum = (a: Uint8Array) => a.reduce((s, v) => s + v, 0);
const center: Pt[] = [[-0.2, -0.2], [0.2, -0.2], [0.2, 0.2], [-0.2, 0.2]];
const vertexNotch: Pt[] = [[0.6, -0.1], [1.2, -0.1], [1.2, 0.3]];
const edgeNotch: Pt[] = [[0.6, 0.25], [0.8, 0.25], [0.8, 0.4], [0.6, 0.4]];

test('identical flakes score 100', () => {
  const f: Flake = { k: 6, cuts: [vertexNotch] };
  assert.equal(scoreMatch(f, f), 100);
});

test('no cuts scores 0', () => {
  assert.equal(scoreMatch({ k: 6, cuts: [vertexNotch] }, { k: 6, cuts: [] }), 0);
});

test('cut outside the wedge removes nothing', () => {
  const tri: Pt[] = [deg(40, 0.5), deg(55, 0.5), deg(47, 0.9)];
  assert.equal(sum(removedMask({ k: 6, cuts: [tri] }, RASTER)), 0);
});

test('center cut appears once', () => {
  const m = removedMask({ k: 6, cuts: [center] }, RASTER);
  assert.equal(m[80 * RASTER + 80], 1);
  const disc = Math.PI * 0.2 * 0.2 * (RASTER / 2) ** 2;
  const n = sum(m);
  assert.ok(n >= disc && n <= 1.4 * disc, `removed ${n}, disc ${disc.toFixed(0)}`);
});

test('0.85 IoU displays 100', () => {
  const rect = (dy: number): Pt[] => [[-0.5, 0.3 + dy], [0.5, 0.3 + dy], [0.5, 0.7 + dy], [-0.5, 0.7 + dy]];
  const a: Flake = { k: 1, cuts: [rect(0)] };
  const b: Flake = { k: 1, cuts: [rect(2 / 80)] };
  const v = iou(a, b);
  assert.ok(v > 0.85 && v < 0.95, `iou ${v}`);
  assert.equal(scoreMatch(a, b), 100);
});

test('diffMask codes', () => {
  const target: Flake = { k: 6, cuts: [center, edgeNotch] };
  const player: Flake = { k: 6, cuts: [center, vertexNotch] };
  const d = diffMask(target, player, RASTER);
  const at = (i: number, j: number) => d[j * RASTER + i];
  assert.equal(at(80, 80), DIFF_HIT);
  assert.equal(at(148, 79), DIFF_EXTRA);
  assert.equal(at(136, 54), DIFF_MISSED);
  assert.equal(at(0, 0), DIFF_OUTSIDE);
});

test('scoreMatch is fast enough for a request', () => {
  const blob = (dx: number): Pt[] => Array.from({ length: 60 }, (_, i) => deg((i * 360) / 60, 0.15)).map(([x, y]): Pt => [x + dx, y + 0.1]);
  const f: Flake = { k: 6, cuts: [blob(0.3), blob(0.55), blob(0.8)] };
  const g: Flake = { k: 6, cuts: [blob(0.32), blob(0.5), blob(0.75)] };
  scoreMatch(f, g); // warm up the JIT
  const t0 = performance.now();
  scoreMatch(f, g);
  const ms = performance.now() - t0;
  console.log(`scoreMatch: ${ms.toFixed(1)} ms`);
  assert.ok(ms < 50, `${ms} ms`);
});

test('a roughly-right cut (~78% overlap) still counts as perfect', () => {
  const rect = (dy: number): Pt[] => [[-0.5, 0.3 + dy], [0.5, 0.3 + dy], [0.5, 0.7 + dy], [-0.5, 0.7 + dy]];
  const a: Flake = { k: 1, cuts: [rect(0)] };
  const b: Flake = { k: 1, cuts: [rect(4 / 80)] };
  const v = iou(a, b);
  assert.ok(v > 0.75 && v < 0.8, `iou ${v}`);
  assert.equal(scoreMatch(a, b), 100);
});
