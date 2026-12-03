import { test } from 'node:test';
import assert from 'node:assert/strict';
import { polygonArea, type Pt } from './geometry.ts';
import { GRID, countSnips, pieces, snip } from './scissors.ts';

const cut = (taps: Pt[]) => {
  let s = { path: [] as Pt[], done: false };
  for (const t of taps) s = snip(s.path, t, 1);
  return s;
};

test('the first tap starts the scissors on the nearest edge, on a grid step', () => {
  assert.deepEqual(cut([[0.05, 0.31]]).path, [[0, 0.25]]); // nearest edge is the fold
  assert.deepEqual(cut([[0.97, -0.4]]).path, [[1, -0.375]]); // the outer edge
  // the accordion strip's corners sit off the grid (y = ±0.6): the start still lands on a grid line
  const [start] = snip([], [0.02, 0.36], 'chain').path;
  assert.deepEqual(start, [0, 0.375]);
});

test('each later tap is one straight snip to a grid point', () => {
  const s = cut([[0, 0.5], [0.52, 0.27]]);
  assert.deepEqual(s.path, [[0, 0.5], [0.5, 0.25]]);
  assert.equal(s.done, false);
});

test('the cut ends where the scissors leave the paper', () => {
  const s = cut([[0, 0.5], [0.5, 0.25], [1.4, 0.25]]);
  assert.deepEqual(s.path.at(-1), [1, 0.25]);
  assert.equal(s.done, true);
  const back = cut([[0, 0.5], [0.5, 0.5], [0.5, -0.5], [0, -0.5]]); // back to the fold
  assert.equal(back.done, true);
});

test('a finished cut splits the paper into two pieces that fill it', () => {
  const s = cut([[0, 0.5], [0.5, 0.5], [0.5, -0.5], [0, -0.5]]);
  const pair = pieces(s.path, 1);
  assert.ok(pair);
  const areas = pair.map((p) => Math.abs(polygonArea(p))).sort((a, b) => a - b);
  assert.ok(Math.abs(areas[0]! - 0.5) < 1e-9, `small piece ${areas[0]}`);
  assert.ok(Math.abs(areas[0]! + areas[1]! - 2) < 1e-9, 'pieces fill the folded paper');
});

test('countSnips counts the straight strokes inside the paper', () => {
  const s = cut([[0, 0.5], [0.5, 0.5], [0.5, -0.5], [0, -0.5]]);
  const [a, b] = pieces(s.path, 1)!;
  assert.equal(countSnips({ k: 1, cuts: [a] }), 3);
  assert.equal(countSnips({ k: 1, cuts: [b] }), 3);
  assert.equal(GRID, 0.125);
});
