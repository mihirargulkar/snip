import { test } from 'node:test';
import assert from 'node:assert/strict';
import { removedMask, type Flake, type Pt } from './geometry.ts';
import { RASTER, bestShift, scoreMatch } from './score.ts';
import { CURATED } from './curated.ts';
import { outlineToCut } from './cut.ts';
import { pieces } from './scissors.ts';

const deg = (d: number, r: number): Pt => [r * Math.cos((d * Math.PI) / 180), r * Math.sin((d * Math.PI) / 180)];
const sum = (a: Uint8Array) => a.reduce((s, v) => s + v, 0);
const center: Pt[] = [[-0.2, -0.2], [0.2, -0.2], [0.2, 0.2], [-0.2, 0.2]];
const vertexNotch: Pt[] = [[0.6, -0.1], [1.2, -0.1], [1.2, 0.3]];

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

// Scoring lines the cut-outs up first, then measures how much the shapes overlap (overlap ÷ combined
// area of the figure that matters): 95% overlap is 100, 25% is 0. A 1.0 × 0.4 rectangle on a half fold.
const band = (y0: number, y1: number): Pt[] => [[-0.5, y0], [0.5, y0], [0.5, y1], [-0.5, y1]];
const RECT: Flake = { k: 1, cuts: [band(0.3, 0.7)] };
const taller = (px: number) => scoreMatch(RECT, { k: 1, cuts: [band(0.3, 0.7 + px / 80)] });

test('a cut a hair off is very close but not a match (cuts land on the grid, so exact is possible)', () => {
  assert.equal(taller(1), 99);
});

test('a slightly-off cut loses a few points', () => {
  const s = taller(3);
  assert.ok(s >= 90 && s < 100, `score ${s}`);
});

test('a rough cut scores well below 100', () => {
  const s = taller(20);
  assert.ok(s >= 40 && s <= 70, `score ${s}`);
});

test('the right shape in the wrong place is lined up before scoring', () => {
  const moved = (dy: number): Flake => ({ k: 1, cuts: [band(0.3 + dy, 0.7 + dy)] });
  assert.equal(scoreMatch(RECT, moved(-0.25)), 100, 'drawn two squares lower');
  const { dy } = bestShift(RECT, moved(-0.25));
  assert.equal(dy, -20, `shift ${dy} rows`); // 0.25 units = 20 raster rows; player moved back up
  assert.equal(scoreMatch(RECT, moved(-0.875)), 100, 'seven squares lower is still the same shape');
});

test('a tree with its lower tiers one square low stays put', () => {
  // from playtest: the top tier was exact, but sliding the tree made it look too wide
  const low: Flake = { k: 1, cuts: [[[0, 1], [0.5, 0.375], [0.25, 0.375], [0.625, -0.375], [0.375, -0.375], [0.75, -0.75], [0.125, -0.75], [0.125, -1], [1, -1], [1, 1]]] };
  const { dx, dy } = bestShift(CURATED[3]!, low);
  assert.deepEqual([dx, dy], [0, 0], 'the miss stays on the lower tiers');
});

test('a silhouette is judged against the object, not the whole background', () => {
  // the tree-like target removes most of the paper; missing a chunk of the object must still cost
  const outside: Pt[] = [[-0.05, 1.2], [1.2, 1.2], [1.2, -1.2], [0.2, -1.2], [0.2, 0.9], [-0.05, 0.9]];
  const sloppy: Pt[] = [[-0.05, 1.2], [1.2, 1.2], [1.2, -1.2], [0.4, -1.2], [0.4, 0.9], [-0.05, 0.9]];
  const s = scoreMatch({ k: 1, cuts: [outside] }, { k: 1, cuts: [sloppy] });
  assert.ok(s < 65, `score ${s}`);
});

test('a recognizable but oversized crown scores well, not zero', () => {
  // from playtest: the right crown, drawn taller, scored 0. Scissors land on the grid: base two squares low.
  const crown: Flake = { k: 1, cuts: [outlineToCut({ pts: [[0, -0.75], [0.75, -0.75], [0.75, 0.5], [0.5, 0.125], [0.25, 0.625], [0, 0.25]], keep: 'in' }, 1)] };
  const s = scoreMatch(CURATED[7]!, crown);
  assert.ok(s >= 70 && s <= 90, `score ${s}`);
});

test('a near-miss shape is good but not perfect', () => {
  const box: Flake = { k: 1, cuts: [outlineToCut({ pts: [[0, -0.8], [0.6, -0.8], [0.6, 0.6], [0, 0.6]], keep: 'in' }, 1)] };
  const s = scoreMatch(CURATED[5]!, box); // a plain box for the house: no roof
  assert.ok(s >= 80 && s < 100, `score ${s}`);
});

test('the right shape at another size scores close', () => {
  // the house, every corner scaled ×0.75 (still on the grid): same shape, smaller
  const small: Flake = { k: 1, cuts: [outlineToCut({ pts: [[0, -0.625], [0.5, -0.625], [0.5, 0.125], [0.625, 0.125], [0, 0.625]], keep: 'in' }, 1)] };
  const s = scoreMatch(CURATED[5]!, small);
  assert.ok(s >= 88 && s < 100, `score ${s}`);
});

test('the wrong shape still scores low', () => {
  const tiny: Flake = { k: 1, cuts: [outlineToCut({ pts: [[0, -0.2], [0.2, 0], [0, 0.2]], keep: 'in' }, 1)] };
  assert.ok(scoreMatch(CURATED[3]!, tiny) < 15);
});

test('a correct shape cut any number of squares higher or lower is a match', () => {
  // on a half fold the shape is mirrored across the fold, so it can only be displaced up or down
  const crown: Pt[] = [[0, -0.5], [0.75, -0.5], [0.75, 0.5], [0.5, 0.125], [0.25, 0.625], [0, 0.25]];
  const at = (dy: number): Flake => {
    const pr = pieces(crown.map(([x, y]): Pt => [x, y + dy]), 1)!;
    return { k: 1, cuts: [pr[0].some(([x]) => x === 1) ? pr[0] : pr[1]] };
  };
  assert.equal(scoreMatch(CURATED[7]!, at(-0.25)), 100, 'two squares off is lined up');
  assert.equal(scoreMatch(CURATED[7]!, at(-0.375)), 100, 'three squares off is lined up too');
});

test('a bell cut three squares low, sitting on the bottom edge, matches', () => {
  // from playtest: the right bell three squares low scored "Not yet"; past the sheet's edge is background
  const low: Pt[] = [[0.75, -1], [0.5, -0.75], [0.5, -0.125], [0.25, 0.25], [0.125, 0.25], [0.125, 0.375], [0, 0.375]];
  const pr = pieces(low, 1)!;
  const mine: Flake = { k: 1, cuts: [pr[0].some(([x]) => x === 1) ? pr[0] : pr[1]] };
  assert.equal(scoreMatch(CURATED[14]!, mine), 100);
  assert.equal(bestShift(CURATED[14]!, mine).dy, -30, 'lined up three squares higher');
});

test('a match is the exact shape: a stem one square short is close, not a match', () => {
  // from playtest: the mushroom with its stem cut one square short scored as a match
  const mushroom: Pt[] = [[0, -0.75], [0.25, -0.75], [0.25, -0.125], [0.75, -0.125], [0.625, 0.375], [0.375, 0.625], [0, 0.75]];
  const short: Pt[] = [[0, -0.625], [0.25, -0.625], [0.25, -0.125], [0.75, -0.125], [0.625, 0.375], [0.375, 0.625], [0, 0.75]];
  const cutOf = (pts: Pt[]): Flake => {
    const pr = pieces(pts, 1)!;
    return { k: 1, cuts: [pr[0].some(([x]) => x === 1) ? pr[0] : pr[1]] };
  };
  assert.equal(scoreMatch(CURATED[8]!, cutOf(mushroom)), 100, 'the exact cut matches');
  const s = scoreMatch(CURATED[8]!, cutOf(short));
  assert.ok(s >= 90 && s < 100, `one square short is close, not a match: ${s}`);
});
