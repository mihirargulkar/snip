import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareText } from './share.ts';

test('shareText is spoiler-free and exact', () => {
  assert.equal(shareText(12, 94, 3, 2, 83), '✂️ Snip #12 · 94% · ⏱ 1:23 · ✂️✂️✂️ · 👁👁');
  assert.equal(shareText(12, 94, 3, 2, null), '✂️ Snip #12 · 94% · ✂️✂️✂️ · 👁👁');
});
