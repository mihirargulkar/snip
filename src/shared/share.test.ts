import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareText } from './share.ts';

test('shareText is spoiler-free and exact', () => {
  assert.equal(shareText(12, [60, 92, 100], 7, 8), '✂️ Snip #12 · 3/6 ⬜🟨🟩 · ✂ 7 snips · −1 ⛳');
  assert.equal(shareText(12, [100], 9, 8), '✂️ Snip #12 · 1/6 🟩 · ✂ 9 snips · +1');
  // unsolved: no flag even under par
  assert.equal(shareText(12, [40, 75, 80, 91, 95, 96], 5, 8), '✂️ Snip #12 · X/6 ⬜🟧🟧🟨🟨🟨 · ✂ 5 snips · par 8');
});

test('one snip is a snip', () => {
  assert.equal(shareText(3, [40], 1, 8), '✂️ Snip #3 · X/6 ⬜ · ✂ 1 snip · par 8');
});
