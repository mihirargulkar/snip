import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareText } from './share.ts';

test('shareText is spoiler-free and exact', () => {
  assert.equal(shareText(12, 94, 3, 2), '❄️ Snip #12 · 94% · ✂️✂️✂️ · 👁👁');
});
