import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Flake } from './geometry.ts';
import type { GalleryEntry } from './types.ts';
import {
  applyUnfold,
  bucketIndex,
  curatedIndexFor,
  isDayOpen,
  lockIn,
  nextStreak,
  percentBeaten,
  pickPromoted,
  rankFor,
} from './rules.ts';

const f: Flake = { k: 6, cuts: [[[0, 0], [0.5, 0], [0.5, 0.2]]] };

test('applyUnfold caps at 3 and finishes on the 3rd', () => {
  let p = applyUnfold(null, f, 40);
  p = applyUnfold(p, f, 90);
  assert.equal(p.finished, false);
  p = applyUnfold(p, f, 70);
  assert.equal(p.finished, true);
  assert.deepEqual(p.unfolds, [40, 90, 70]);
  assert.equal(p.best, 90);
  assert.equal(p.flakes.length, 3);
  assert.deepEqual(applyUnfold(p, f, 100), p);
});

test('lockIn on 0 unfolds stays unfinished', () => {
  const empty = { unfolds: [], best: 0, finished: false, flakes: [] };
  assert.equal(lockIn(empty).finished, false);
  assert.equal(lockIn(applyUnfold(null, f, 10)).finished, true);
});

test('nextStreak counts only on-day finishes', () => {
  assert.deepEqual(nextStreak(null, 0, 5, 5), { lastDay: 5, streak: 1 });
  assert.deepEqual(nextStreak(4, 3, 5, 5), { lastDay: 5, streak: 4 });
  assert.deepEqual(nextStreak(2, 3, 5, 5), { lastDay: 5, streak: 1 });
  assert.deepEqual(nextStreak(4, 3, 3, 5), { lastDay: 4, streak: 3 });
  assert.deepEqual(nextStreak(5, 4, 5, 5), { lastDay: 5, streak: 4 });
});

test('rankFor thresholds', () => {
  assert.equal(rankFor(1), 'Scrap');
  assert.equal(rankFor(3), 'Snipper');
  assert.equal(rankFor(6), 'Snipper');
  assert.equal(rankFor(7), 'Folder');
  assert.equal(rankFor(14), 'Paper Master');
});

test('bucketIndex', () => {
  assert.equal(bucketIndex(100), 9);
  assert.equal(bucketIndex(0), 0);
  assert.equal(bucketIndex(55), 5);
});

test('percentBeaten', () => {
  assert.equal(percentBeaten([0, 0, 0, 0, 0, 2, 0, 0, 0, 2], 95), 50);
  assert.equal(percentBeaten(Array(10).fill(0), 95), 0);
});

const entry = (id: string, votes: number, status: GalleryEntry['status'], createdAt: number): GalleryEntry => ({
  id, flake: f, userName: id, votes, createdAt, status, votedByMe: false,
});

test('pickPromoted only promotes approved flakes with votes', () => {
  assert.equal(pickPromoted([entry('a', 9, 'pending', 1), entry('b', 9, 'removed', 1)]), null);
  assert.equal(pickPromoted([entry('a', 0, 'approved', 1)]), null);
  assert.equal(pickPromoted([entry('a', 2, 'approved', 5), entry('b', 2, 'approved', 3), entry('c', 1, 'approved', 1)])?.id, 'b');
});

test('curatedIndexFor', () => {
  assert.equal(curatedIndexFor(1, 7), 3);
  assert.equal(curatedIndexFor(6, 8), 12);
});

test('isDayOpen', () => {
  assert.equal(isDayOpen(4, 5), false);
  assert.equal(isDayOpen(5, 5), true);
});

test('every curated puzzle validates and has 1–2 cuts that remove paper', async () => {
  const { CURATED } = await import('./curated.ts');
  const { validateFlake, removedMask } = await import('./geometry.ts');
  assert.equal(CURATED.length, 15);
  CURATED.forEach((f, i) => {
    assert.deepEqual(validateFlake(f), f, `curated #${i} fails validation`);
    assert.ok(f.cuts.length >= 1 && f.cuts.length <= 2, `curated #${i} has ${f.cuts.length} cuts (daily puzzles stay simple: ≤2)`);
    f.cuts.forEach((c, j) => {
      const removed = removedMask({ k: f.k, cuts: [c] }, 160).reduce((s, v) => s + v, 0);
      assert.ok(removed > 40, `curated #${i} cut ${j} removes almost nothing (${removed}px)`);
    });
  });
});
