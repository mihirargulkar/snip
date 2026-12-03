import { test } from 'node:test';
import { CURATED } from './curated.ts';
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
  formatTime,
  percentFaster,
  solveSeconds,
  timeBucket,
  verdictFor,
  parLabel,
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

test('solveSeconds measures from start to finish', () => {
  const base = { unfolds: [80], best: 80, finished: true, flakes: [f] };
  assert.equal(solveSeconds({ ...base, startedAt: 1_000, finishedAt: 84_400 }), 83);
  assert.equal(solveSeconds({ ...base, finishedAt: 84_400 }), null);
  assert.equal(solveSeconds({ ...base, startedAt: 1_000 }), null);
});

test('applyUnfold keeps the start time', () => {
  const p = applyUnfold({ unfolds: [], best: 0, finished: false, flakes: [], startedAt: 5 }, f, 40);
  assert.equal(p.startedAt, 5);
});

test('timeBucket and percentFaster', () => {
  assert.equal(timeBucket(10), 0);
  assert.equal(timeBucket(45), 1);
  assert.equal(timeBucket(4000), 7);
  // 10 finishers: 2 under 30s, 3 at 30–60s, 5 at 1–1.5 min. 45s is faster than the 5 slower ones.
  assert.equal(percentFaster([2, 3, 5, 0, 0, 0, 0, 0], 45), 50);
  assert.equal(percentFaster(Array(8).fill(0), 45), 0);
});

test('formatTime writes m:ss', () => {
  assert.equal(formatTime(83), '1:23');
  assert.equal(formatTime(5), '0:05');
  assert.equal(formatTime(600), '10:00');
});

test('verdictFor names the score', () => {
  assert.equal(verdictFor(100), 'Perfect snip');
  assert.equal(verdictFor(93), 'Clean cut');
  assert.equal(verdictFor(80), 'So close');
  assert.equal(verdictFor(55), 'Getting there');
  assert.equal(verdictFor(20), 'Back to the fold');
});

test('most daily puzzles are simple: half fold, one outline, few corners', () => {
  // a keep-inside outline of n corners becomes a keyhole cut of n + 6 points
  const simple = CURATED.slice(1).filter((f) => f.k === 1 && f.cuts.length === 1 && f.cuts[0]!.length <= 16);
  assert.ok(simple.length >= 11, `only ${simple.length} of 14 are simple`);
});

test('a solve faster than a human could manage records no time', () => {
  const base = { unfolds: [100], best: 100, finished: true, flakes: [f] };
  assert.equal(solveSeconds({ ...base, startedAt: 0, finishedAt: 2_000 }), null);
  assert.equal(solveSeconds({ ...base, startedAt: 0, finishedAt: 5_000 }), 5);
});

test('parLabel reads like golf', () => {
  assert.equal(parLabel(6, 7, 100), '−1 ⛳');
  assert.equal(parLabel(7, 7, 92), 'par ⛳');
  assert.equal(parLabel(9, 7, 100), '+2');
  assert.equal(parLabel(3, 7, 40), '−4', 'few snips but a rough shape earns no flag');
});
