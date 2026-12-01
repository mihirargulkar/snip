import type { Flake } from './geometry.ts';

// ponytail: placeholder targets so daily posting works end to end; Task 9 replaces these with hand-made flakes.
// Index 0 = tutorial; 1..14 = two per weekday, Sun..Sat (see curatedIndexFor).
const notch = (k: Flake['k'], r: number): Flake => ({
  k,
  cuts: [[[r, -0.2], [1.3, -0.2], [1.3, 0.35]]],
});
const KS: Flake['k'][] = [1, 2, 1, 2, 2, 4, 4, 4, 4, 6, 6, 6, 6, 6];

export const CURATED: Flake[] = [notch(1, 0.5), ...KS.map((k, i) => notch(k, 0.45 + (i % 3) * 0.1))];
