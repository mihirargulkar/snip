import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareText } from './share.ts';

test('shareText is spoiler-free and exact', () => {
  assert.equal(shareText(12, 94, 7, 7, 2, 83), '✂️ Snip #12 · 94% · ⏱ 1:23 · ✂ 7 snips · par ⛳ · 👁👁');
  assert.equal(shareText(12, 94, 9, 7, 2, null), '✂️ Snip #12 · 94% · ✂ 9 snips · +2 · 👁👁');
});
