import { GRID, pieces } from './scissors.ts';
import type { Flake, Pt } from './geometry.ts';

// Hand-made daily fallbacks. Index 0 = tutorial; 1..14 = two per weekday, Sun..Sat (see
// curatedIndexFor). Most days are one simple silhouette: draw the right half against the fold
// and keep the inside. Occasional hard ones (multi-cut snowflake, paper-doll chain) land on weekends.
//
// A silhouette is written as the half-outline a player would draw: x ≥ 0, starting and ending on the
// fold (x = 0), y from bottom to top.
// corners sit on graph-paper grid points, so the scissors can reach every one exactly
const onGrid = (pts: Pt[]): Pt[] => pts.map(([x, y]): Pt => [Math.round(x / GRID) * GRID, Math.round(y / GRID) * GRID]);
// the same cut the scissors make along this path: the piece out by the paper's right edge falls away
const half = (pts: Pt[]): Flake => {
  const pair = pieces(onGrid(pts), 1);
  if (!pair) throw new Error('curated outline does not split the paper');
  return { k: 1, cuts: [pair[0].some(([x]) => x === 1) ? pair[0] : pair[1]] };
};
const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const diamond = (cx: number, cy: number, rx: number, ry: number): Pt[] => [[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]];

export const CURATED: Flake[] = [
  // 0 · tutorial: a diamond
  half([[0, -0.8], [0.6, 0], [0, 0.8]]),

  // 1–2 · Sunday: rocket (easy), snowflake (hard)
  half([[0, -0.8], [0.45, -0.8], [0.25, -0.5], [0.25, 0.35], [0, 0.85]]),
  { k: 6, cuts: [rect(0.72, -0.12, 1.2, 0.12), diamond(0.45, 0.26, 0.14, 0.14)] },

  // 3–4 · Monday: pine tree, heart
  half([[0, -0.95], [0.12, -0.95], [0.12, -0.65], [0.8, -0.65], [0.35, -0.25], [0.65, -0.25], [0.2, 0.35], [0.45, 0.35], [0, 0.95]]),
  half([[0, -0.8], [0.75, 0.05], [0.8, 0.4], [0.65, 0.65], [0.4, 0.7], [0.15, 0.55], [0, 0.4]]),

  // 5–6 · Tuesday: house, arrow
  half([[0, -0.8], [0.6, -0.8], [0.6, 0.1], [0.75, 0.1], [0, 0.8]]),
  half([[0, -0.8], [0.2, -0.8], [0.2, 0.1], [0.6, 0.1], [0, 0.8]]),

  // 7–8 · Wednesday: crown, mushroom
  half([[0, -0.5], [0.7, -0.5], [0.75, 0.55], [0.45, 0.15], [0.22, 0.6], [0, 0.2]]),
  half([[0, -0.8], [0.2, -0.8], [0.25, -0.1], [0.75, -0.1], [0.65, 0.35], [0.35, 0.65], [0, 0.75]]),

  // 9–10 · Thursday: star, trophy cup
  half([[0, -0.35], [0.5, -0.7], [0.32, -0.08], [0.8, 0.3], [0.2, 0.3], [0, 0.85]]),
  half([[0, -0.8], [0.4, -0.8], [0.4, -0.65], [0.12, -0.6], [0.12, -0.2], [0.6, 0.2], [0.65, 0.75], [0, 0.75]]),

  // 11–12 · Friday: person, six-point star (snowflake fold, one cut)
  half([[0, -0.3], [0.2, -0.85], [0.38, -0.85], [0.3, 0.15], [0.7, 0.15], [0.7, 0.3], [0.2, 0.38], [0.25, 0.6], [0.1, 0.8], [0, 0.8]]),
  { k: 6, cuts: [[[1.0, 0], [1.3, 0], [1.3, 0.9], [0.2, 0.9], [0.433, 0.25]]] },

  // 13–14 · Saturday: paper dolls (hard), bell
  {
    k: 'chain',
    cuts: [
      [[-0.1, 0.7], [0.45, 0.7], [0.45, 0.18], [0.06, 0.18], [0.06, 0.27], [0.11, 0.3], [0.11, 0.47], [0.05, 0.52], [-0.1, 0.52]],
      [[0.45, 0.1], [0.07, 0.1], [0.2, -0.3], [0.07, -0.3], [0.07, -0.7], [0.45, -0.7]],
    ],
  },
  half([[0, -0.65], [0.75, -0.65], [0.55, -0.4], [0.5, 0.3], [0.3, 0.6], [0.1, 0.65], [0.08, 0.8], [0, 0.8]]),
];
