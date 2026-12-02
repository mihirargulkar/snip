import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COORD_LIMIT,
  MAX_POINTS,
  pointInPolygon,
  type Pt,
} from './geometry.ts';
import { outlineToCut } from './cut.ts';

test('outlineToCut: keep outside cuts the shape itself', () => {
  const o: Pt[] = [
    [0.2, 0.2],
    [0.6, 0.2],
    [0.6, 0.6],
  ];
  assert.deepEqual(outlineToCut({ pts: o, keep: 'out' }, 1), o);
});

test('outlineToCut: keep inside cuts everything on the paper except the shape', () => {
  const o: Pt[] = [
    [0.1, -0.5],
    [0.6, -0.5],
    [0.6, 0.5],
    [0.1, 0.5],
  ];
  const cut = outlineToCut({ pts: o, keep: 'in' }, 1);
  assert.equal(
    pointInPolygon([0.3, 0], cut),
    false,
    'inside the outline stays'
  );
  assert.equal(
    pointInPolygon([0.8, 0.8], cut),
    true,
    'paper outside the outline is cut'
  );
  assert.equal(pointInPolygon([0.05, -0.9], cut), true);
  assert.ok(cut.length <= MAX_POINTS);
  assert.ok(
    cut.every(
      ([x, y]) => Math.abs(x) <= COORD_LIMIT && Math.abs(y) <= COORD_LIMIT
    )
  );
});

test('keep inside: an outline drawn on or near the fold reaches past it (no seam strip)', () => {
  // corners at x = 0 (on the fold) and x = 0.02 (a near-miss tap)
  const o: Pt[] = [
    [0, -0.5],
    [0.6, -0.5],
    [0.6, 0.5],
    [0.02, 0.5],
  ];
  const cut = outlineToCut({ pts: o, keep: 'in' }, 1);
  for (const x of [-0.03, -0.01, 0.005, 0.03])
    assert.equal(pointInPolygon([x, 0], cut), false, `x=${x} should be kept`);
  assert.equal(
    pointInPolygon([0.3, 0.8], cut),
    true,
    'paper outside the shape is still cut'
  );
});

test('keep inside from the center of a multi-fold paper leaves no slit along either fold', () => {
  // review repro: a shape starting at the fold vertex was only pushed past one fold
  const k4 = outlineToCut(
    {
      pts: [
        [0, 0],
        [0.5, 0],
        [0.5, 0.5],
      ],
      keep: 'in',
    },
    4
  );
  assert.equal(
    pointInPolygon([0.1, 0.09], k4),
    false,
    'eighth fold: inside the shape is kept'
  );
  const k6 = outlineToCut(
    {
      pts: [
        [0, 0],
        [0.6, 0],
        [0.52, 0.3],
      ],
      keep: 'in',
    },
    6
  );
  assert.equal(
    pointInPolygon([0.15, 0.085], k6),
    false,
    'snowflake fold: inside the shape is kept'
  );
});
