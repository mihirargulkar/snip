import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pointInPolygon, polygonArea, removedMask, type Pt } from './geometry.ts';
import { GRID, countSnips, finished, movePoint, onGridTarget, pathSnips, pieces, playable, snip } from './scissors.ts';
import { outlineToCut } from './cut.ts';
import { scoreMatch } from './score.ts';
import { CURATED } from './curated.ts';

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

// an earlier cut's edge is an edge too: cut the top-right corner off (a diagonal from (0.5,1) to (1,0.5))
const corner = (() => {
  const pair = pieces([[0.5, 1], [1, 0.5]], 1)!;
  return pair.find((p) => !pointInPolygon([0.2, 0], p))!; // the corner falls away; the rest is kept
})();

test('after a cut, the scissors can start on the edge it left', () => {
  assert.deepEqual(snip([], [0.76, 0.74], 1, [corner]).path, [[0.75, 0.75]]);
  // tapping the stretch of the top edge that's already gone starts on the cut edge instead
  assert.deepEqual(snip([], [0.9, 1], 1, [corner]).path, [[0.75, 0.75]]);
});

test('a cut from a cut edge removes just the new piece, and its snips count once', () => {
  let s = { path: [[0.75, 0.75]] as Pt[], done: false };
  s = snip(s.path, [0.5, 0.5], 1, [corner]);
  s = snip(s.path, [1, 0.5], 1, [corner]);
  assert.equal(s.done, true);
  const pair = pieces(s.path, 1, [corner]);
  assert.ok(pair);
  const gone = pair.find((p) => !pointInPolygon([0.2, 0], p))!;
  const flake = { k: 1 as const, cuts: [corner, gone] };
  const removed = removedMask(flake, 160).reduce((n, v) => n + v, 0);
  const expected = ((0.125 + 0.0625) * 2 * 160 * 160) / 4; // corner + notch, mirrored, of the 2×2 sheet
  assert.ok(Math.abs(removed - expected) / expected < 0.05, `removed ${removed} px, expected ~${expected}`);
  assert.equal(countSnips(flake), 3);
});

test('a snip into a cut-away piece is refused', () => {
  assert.deepEqual(snip([[0.75, 0.75]], [1, 1], 1, [corner]).path, [[0.75, 0.75]]);
});

test('a notch cut out of an earlier cut edge keeps the rest of the paper', () => {
  const pair = pieces([[0.75, 0.75], [0.5, 0.5], [1, 0.5]], 1, [corner])!;
  assert.ok(pair, 'two pieces');
  assert.equal(pair.filter((p) => pointInPolygon([0.2, 0], p)).length, 1, 'the big piece is one of them');
  assert.equal(pair.filter((p) => pointInPolygon([0.7, 0.6], p)).length, 1, 'the notch is the other');
});

test('snips are counted once, even when cuts overlap and share edges', () => {
  // from playtest: a tree refined over three overlapping cuts showed 3 snips for a 7-snip outline
  const cuts: Pt[][] = [
    [[0.125, -1], [0.125, -0.625], [0.875, -0.625], [0.5, -0.25], [0.75, -0.25], [0.375, 0.375], [0.625, 0.375], [0, 1], [1, 1], [1, -1]],
    [[0, 1], [0.5, 0.375], [0.625, 0.375]],
    [[0, 1], [0.625, 0.375], [0.375, 0.375], [0.375, 0.375], [0.25, 0.375], [0.625, -0.25], [0.5, -0.25], [0.875, -0.625], [0.125, -0.625], [0.125, -1], [1, -1], [1, 1]],
  ];
  assert.equal(countSnips({ k: 1, cuts }), 7);
});

test('a point of a cut can be moved to another grid point', () => {
  const path: Pt[] = [[0, 0.5], [0.5, 0.25], [0.5, -0.25]];
  assert.deepEqual(movePoint(path, 1, [0.62, 0.27], 1), [[0, 0.5], [0.625, 0.25], [0.5, -0.25]]);
  // the first point slides along the edge it's on
  assert.deepEqual(movePoint(path, 0, [0.04, 0.76], 1), [[0, 0.75], [0.5, 0.25], [0.5, -0.25]]);
  // a middle point can't go off the paper or onto an edge
  assert.equal(movePoint(path, 1, [1.3, 0.25], 1), null);
  assert.equal(movePoint(path, 1, [0, 0.25], 1), null);
  // nor into a cut-away piece
  assert.equal(movePoint([[0.75, 0.75], [0.5, 0.5]], 1, [0.875, 0.875], 1, [corner]), null);
});

test('the scissors cannot cross or run back along their own cut', () => {
  // from review: (0,.5) (.75,.5) (.5,.75) (.5,.25) crossed the first snip
  let s = { path: [] as Pt[], done: false };
  for (const t of [[0, 0.5], [0.75, 0.5], [0.5, 0.75]] as Pt[]) s = snip(s.path, t, 1);
  assert.deepEqual(snip(s.path, [0.5, 0.25], 1).path, s.path, 'crossing refused');
  const straight = cut([[0, 0.5], [0.5, 0.5]]).path;
  assert.deepEqual(snip(straight, [0.25, 0.5], 1).path, straight, 'running back along the last snip refused');
  // a drag that would make the path cross itself is refused too
  assert.equal(movePoint([[0, 0.5], [0.75, 0.5], [0.5, 0.75], [0.25, 0.75]], 3, [0.5, 0.25], 1), null);
});

test('finished: the cut reached an edge; pathSnips counts straight runs once', () => {
  assert.equal(finished([[0, 0.5], [0.5, 0.5]], 1), false);
  assert.equal(finished([[0, 0.5], [1, 0.5]], 1), true);
  assert.equal(finished([[0.75, 0.75], [0.5, 0.5], [1, 0.5]], 1, [corner]), true);
  assert.equal(pathSnips([[0, 0.5], [0.25, 0.5], [0.5, 0.5], [0.5, 0.25]]), 2, 'two snips in a line are one');
});

test('a cut can come back to its own starting point on an edge', () => {
  // from review: (0,0) → (.5,.25) → (.5,-.25) → (0,0) is a teardrop pinned to the fold
  const s = cut([[0, 0], [0.5, 0.25], [0.5, -0.25], [0, 0]]);
  assert.equal(s.done, true);
  assert.ok(pieces(s.path, 1), 'it splits the paper');
});

test('an old off-grid target is lined up with the grid, so the exact cut matches it', () => {
  // from playtest: a day saved before targets sat on the grid (keyhole cut, corners half a square off)
  const legacy = { k: 1 as const, cuts: [outlineToCut({ pts: [[0, -0.8], [0.2, -0.8], [0.25, -0.1], [0.75, -0.1], [0.65, 0.35], [0.35, 0.65], [0, 0.75]], keep: 'in' }, 1)] };
  const target = onGridTarget(legacy);
  const exact = cut([[0, -0.75], [0.25, -0.75], [0.25, -0.125], [0.75, -0.125], [0.625, 0.375], [0.375, 0.625], [0, 0.75]]).path;
  const pr = pieces(exact, 1)!;
  const mine = { k: 1 as const, cuts: [pr[0].some(([x]) => x === 1) ? pr[0] : pr[1]] };
  assert.equal(scoreMatch(target, mine), 100);
  assert.deepEqual(onGridTarget(CURATED[3]!), CURATED[3], 'grid targets are unchanged');
});

test('only shapes the scissors could make are playable', () => {
  for (const f of CURATED) if (f.k === 1) assert.ok(playable(f), JSON.stringify(f));
  const hole = { k: 1 as const, cuts: [[[0.25, 0.25], [0.5, 0.25], [0.5, 0.5], [0.25, 0.5]] as Pt[]] };
  assert.ok(!playable(hole), 'an interior hole never reaches the edge');
  const offGrid = { k: 1 as const, cuts: [[[0, 0.3], [0.5, 0.3], [0, 0.6]] as Pt[]] };
  assert.ok(!playable(offGrid), 'corners off the grid');
});

test('a snip along an edge is refused: it would cut nothing', () => {
  const s = cut([[0, -0.5], [1, -0.5]]);
  const [a, b] = pieces(s.path, 1)!;
  const kept = [a.some(([, y]) => y === 1) ? b : a]; // keep the top
  let t = snip([], [0.25, -0.5], 1, kept);
  t = snip(t.path, [0.75, -0.5], 1, kept);
  assert.equal(t.path.length, 1, 'running along the earlier cut does nothing');
  let f = snip([], [0, 0.25], 1);
  f = snip(f.path, [0, 0.75], 1);
  assert.equal(f.path.length, 1, 'running along the fold does nothing');
});

test('one square off is close, never a match', () => {
  const heart = CURATED[4]!;
  const moved = { k: 1 as const, cuts: heart.cuts.map((c) => c.map(([x, y]): Pt => (x === 0.75 && y === 0.375 ? [0.75, 0.5] : [x, y]))) };
  assert.notDeepEqual(moved, heart);
  const s = scoreMatch(heart, moved);
  assert.ok(s < 100 && s >= 90, `scored ${s}`);
});
