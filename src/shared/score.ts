import { insidePaper, removedMask, type Flake, type FoldK } from './geometry.ts';

export const RASTER = 160;
/** Mistakes up to this share of the figure's area are forgiven ("slightly lenient"). Tune in playtest. */
export const LENIENCY = 0.08;

const paperPixels = new Map<FoldK, number>();

/** How many raster pixels the paper itself covers (square, hexagon or strip). */
function paperArea(k: FoldK): number {
  const cached = paperPixels.get(k);
  if (cached !== undefined) return cached;
  let n = 0;
  for (let j = 0; j < RASTER; j++)
    for (let i = 0; i < RASTER; i++) if (insidePaper([-1 + (2 * i + 1) / RASTER, 1 - (2 * j + 1) / RASTER], k)) n++;
  paperPixels.set(k, n);
  return n;
}

/**
 * Score by area gotten wrong: paper you should have cut plus paper you cut that should stay,
 * relative to the figure that matters, whichever is smaller of what the target cuts away and
 * what it keeps (the object for a silhouette like a tree, the holes for a snowflake).
 * Errors within LENIENCY of that figure score 100; an error as big as the figure scores 0.
 */
export function scoreMatch(target: Flake, player: Flake): number {
  const a = removedMask(target, RASTER);
  const b = removedMask(player, RASTER);
  let wrong = 0, cut = 0;
  for (let i = 0; i < a.length; i++) {
    wrong += a[i]! ^ b[i]!;
    cut += a[i]!;
  }
  const figure = Math.min(cut, paperArea(target.k) - cut);
  if (figure === 0) return wrong === 0 ? 100 : 0;
  const ratio = wrong / figure;
  return Math.round(100 * Math.max(0, Math.min(1, 1 - (ratio - LENIENCY) / (1 - LENIENCY))));
}
