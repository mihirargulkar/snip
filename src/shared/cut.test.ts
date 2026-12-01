import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Pt } from './geometry.ts';
import { addCorner, closeDraft, CLOSE_RADIUS } from './cut.ts';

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
