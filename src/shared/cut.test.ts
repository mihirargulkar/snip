import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COORD_LIMIT, MAX_POINTS, pointInPolygon, type Pt } from './geometry.ts';
import { addCorner, closeDraft, CLOSE_RADIUS, hitCorner, moveCorner, outlineToCut } from './cut.ts';

test('tapping adds straight-edged corners', () => {
  let r = addCorner([], [0.1, 0.1]);
  r = addCorner(r.draft, [0.5, 0.1]);
  r = addCorner(r.draft, [0.5, 0.5]);
  assert.deepEqual(r.draft, [[0.1, 0.1], [0.5, 0.1], [0.5, 0.5]]);
  assert.equal(r.closed, null);
});

test('tapping near the first dot snips the shape', () => {
  const draft: Pt[] = [[0.1, 0.1], [0.5, 0.1], [0.5, 0.5]];
  const r = addCorner(draft, [0.1 + CLOSE_RADIUS / 2, 0.1]);
  assert.deepEqual(r.closed, draft);
  assert.deepEqual(r.draft, []);
});

test('a double tap on the same spot does not add a duplicate corner', () => {
  const r = addCorner([[0.3, 0.3]], [0.3005, 0.3]);
  assert.deepEqual(r.draft, [[0.3, 0.3]]);
});

test('closeDraft refuses shapes with no area', () => {
  assert.equal(closeDraft([[0, 0], [0.5, 0]]), null);
  assert.equal(closeDraft([[0, 0], [0.5, 0], [1, 0]]), null);
  assert.deepEqual(closeDraft([[0, 0], [0.5, 0], [0.5, 0.5]]), [[0, 0], [0.5, 0], [0.5, 0.5]]);
});

test('tapping near the first dot with fewer than 3 corners just adds a point', () => {
  const r = addCorner([[0.1, 0.1], [0.5, 0.1]], [0.11, 0.1]);
  assert.equal(r.closed, null);
  assert.equal(r.draft.length, 3);
});

test('hitCorner finds the nearest corner, preferring the shape being outlined', () => {
  const cuts: Pt[][] = [[[0, 0], [0.5, 0], [0.5, 0.5]]];
  const draft: Pt[] = [[0.52, 0.02], [0.9, 0.9]];
  assert.deepEqual(hitCorner(cuts, draft, [0.51, 0.01], 0.05), { cut: null, index: 0 });
  assert.deepEqual(hitCorner(cuts, [], [0.49, 0.49], 0.05), { cut: 0, index: 2 });
  assert.equal(hitCorner(cuts, draft, [0.2, 0.7], 0.05), null);
});

test('moveCorner moves exactly one corner of a draft or a snipped cut', () => {
  const cuts: Pt[][] = [[[0, 0], [0.5, 0], [0.5, 0.5]]];
  const draft: Pt[] = [[0.1, 0.1], [0.2, 0.2]];
  const a = moveCorner(cuts, draft, { cut: null, index: 1 }, [0.3, 0.3]);
  assert.deepEqual(a.draft, [[0.1, 0.1], [0.3, 0.3]]);
  assert.equal(a.cuts, cuts);
  const b = moveCorner(cuts, draft, { cut: 0, index: 1 }, [0.6, 0.1]);
  assert.deepEqual(b.cuts, [[[0, 0], [0.6, 0.1], [0.5, 0.5]]]);
  assert.deepEqual(cuts[0]![1], [0.5, 0], 'original untouched');
});

test('outlineToCut: keep outside cuts the shape itself', () => {
  const o: Pt[] = [[0.2, 0.2], [0.6, 0.2], [0.6, 0.6]];
  assert.deepEqual(outlineToCut({ pts: o, keep: 'out' }, 1), o);
});

test('outlineToCut: keep inside cuts everything on the paper except the shape', () => {
  const o: Pt[] = [[0.1, -0.5], [0.6, -0.5], [0.6, 0.5], [0.1, 0.5]];
  const cut = outlineToCut({ pts: o, keep: 'in' }, 1);
  assert.equal(pointInPolygon([0.3, 0], cut), false, 'inside the outline stays');
  assert.equal(pointInPolygon([0.8, 0.8], cut), true, 'paper outside the outline is cut');
  assert.equal(pointInPolygon([0.05, -0.9], cut), true);
  assert.ok(cut.length <= MAX_POINTS);
  assert.ok(cut.every(([x, y]) => Math.abs(x) <= COORD_LIMIT && Math.abs(y) <= COORD_LIMIT));
});

test('keep inside: an outline drawn on or near the fold reaches past it (no seam strip)', () => {
  // corners at x = 0 (on the fold) and x = 0.02 (a near-miss tap)
  const o: Pt[] = [[0, -0.5], [0.6, -0.5], [0.6, 0.5], [0.02, 0.5]];
  const cut = outlineToCut({ pts: o, keep: 'in' }, 1);
  for (const x of [-0.03, -0.01, 0.005, 0.03]) assert.equal(pointInPolygon([x, 0], cut), false, `x=${x} should be kept`);
  assert.equal(pointInPolygon([0.3, 0.8], cut), true, 'paper outside the shape is still cut');
});

test('keep inside from the center of a multi-fold paper leaves no slit along either fold', () => {
  // review repro: a shape starting at the fold vertex was only pushed past one fold
  const k4 = outlineToCut({ pts: [[0, 0], [0.5, 0], [0.5, 0.5]], keep: 'in' }, 4);
  assert.equal(pointInPolygon([0.1, 0.09], k4), false, 'eighth fold: inside the shape is kept');
  const k6 = outlineToCut({ pts: [[0, 0], [0.6, 0], [0.52, 0.3]], keep: 'in' }, 6);
  assert.equal(pointInPolygon([0.15, 0.085], k6), false, 'snowflake fold: inside the shape is kept');
});
