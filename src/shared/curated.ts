import { GRID, pieces } from './scissors.ts';
import type { Flake, Pt } from './geometry.ts';

// Hand-made daily fallbacks. Index 0 = tutorial; 1..14 = two per weekday, Sun..Sat (see
// curatedIndexFor). Most days are one simple silhouette: draw the right half against the fold
// and keep the inside. Every puzzle is a half fold; the harder ones (butterfly, castle) land on weekends.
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

export const CURATED: Flake[] = [
  // 0 · tutorial: a diamond
  half([[0, -0.8], [0.6, 0], [0, 0.8]]),

  // 1–2 · Sunday: rocket (easy), butterfly (hard)
  half([[0, -0.8], [0.45, -0.8], [0.25, -0.5], [0.25, 0.35], [0, 0.85]]),
  half([[0, -0.625], [0.25, -0.75], [0.5, -0.625], [0.625, -0.25], [0.125, 0], [0.75, 0.125], [0.875, 0.5], [0.75, 0.75], [0.375, 0.625], [0.125, 0.25], [0, 0.375]]),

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

  // 11–12 · Friday: person, cat face
  half([[0, -0.3], [0.2, -0.85], [0.38, -0.85], [0.3, 0.15], [0.7, 0.15], [0.7, 0.3], [0.2, 0.38], [0.25, 0.6], [0.1, 0.8], [0, 0.8]]),
  half([[0, -0.625], [0.375, -0.625], [0.625, -0.25], [0.625, 0.25], [0.75, 0.75], [0.375, 0.375], [0, 0.375]]),

  // 13–14 · Saturday: castle (hard), bell
  half([[0, -0.375], [0.125, -0.375], [0.125, -0.75], [0.75, -0.75], [0.75, 0.625], [0.5, 0.625], [0.5, 0.375], [0.25, 0.375], [0.25, 0.625], [0, 0.625]]),
  half([[0, -0.65], [0.75, -0.65], [0.55, -0.4], [0.5, 0.3], [0.3, 0.6], [0.1, 0.65], [0.08, 0.8], [0, 0.8]]),
];

/** What each curated puzzle is, by index (shown on the target card). */
export const CURATED_NAMES = [
  'Diamond',
  'Rocket',
  'Butterfly',
  'Pine tree',
  'Heart',
  'House',
  'Arrow',
  'Crown',
  'Mushroom',
  'Star',
  'Trophy',
  'Person',
  'Cat',
  'Castle',
  'Bell',
];

/** The name of a curated puzzle, or null for anything else (a community cut-out, an older day). */
export function curatedName(target: Flake): string | null {
  const s = JSON.stringify(target);
  const i = CURATED.findIndex((c) => JSON.stringify(c) === s);
  return i < 0 ? null : (CURATED_NAMES[i] ?? null);
}
