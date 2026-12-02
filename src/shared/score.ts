import { insidePaper, removedMask, type Flake, type FoldK } from './geometry.ts';

export const RASTER = 160;
/** Mistakes up to this share of the figure's area are forgiven ("slightly lenient"). Tune in playtest. */
export const LENIENCY = 0.08;
/** How far (raster px) a cut-out may be slid to line up with the target: 20px = a quarter of the paper. */
export const MAX_SHIFT = 20;

const paperMasks = new Map<FoldK, { mask: Uint8Array; area: number }>();

/** Which raster pixels the paper itself covers (square, hexagon or strip), and how many. */
function paperOf(k: FoldK): { mask: Uint8Array; area: number } {
  const cached = paperMasks.get(k);
  if (cached) return cached;
  const mask = new Uint8Array(RASTER * RASTER);
  let area = 0;
  for (let j = 0; j < RASTER; j++)
    for (let i = 0; i < RASTER; i++)
      if (insidePaper([-1 + (2 * i + 1) / RASTER, 1 - (2 * j + 1) / RASTER], k)) {
        mask[j * RASTER + i] = 1;
        area++;
      }
  const out = { mask, area };
  paperMasks.set(k, out);
  return out;
}

/** Pixels where target `a` and player `b` (slid by dx columns, dy rows; edges repeat) disagree. */
function mismatch(a: Uint8Array, b: Uint8Array, paper: Uint8Array, dx: number, dy: number): number {
  let wrong = 0;
  for (let j = 0; j < RASTER; j++) {
    const sj = Math.min(RASTER - 1, Math.max(0, j - dy)) * RASTER;
    const row = j * RASTER;
    for (let i = 0; i < RASTER; i++) {
      if (!paper[row + i]) continue;
      wrong += a[row + i]! ^ b[sj + Math.min(RASTER - 1, Math.max(0, i - dx))]!;
    }
  }
  return wrong;
}

/**
 * Slides the player's cut-out (up to MAX_SHIFT px each way) to where it best matches the target,
 * then scores the area still gotten wrong: paper you should have cut plus paper you cut that should
 * stay, relative to the figure that matters (the smaller of what the target cuts away and what it
 * keeps: the object for a silhouette, the holes for a snowflake). Errors within LENIENCY of the
 * figure score 100; an error as big as the figure scores 0. dx/dy are how far the player was slid.
 */
export function bestShift(target: Flake, player: Flake): { dx: number; dy: number; score: number } {
  const a = removedMask(target, RASTER);
  const b = removedMask(player, RASTER);
  const { mask: paper, area } = paperOf(target.k);
  let cut = 0;
  for (let i = 0; i < a.length; i++) cut += a[i]!;
  const figure = Math.min(cut, area - cut);

  // ponytail: coarse 4px grid then a ±2px refine; exhaustive search only if it ever misses a fit
  let best = { dx: 0, dy: 0, wrong: mismatch(a, b, paper, 0, 0) };
  const tryShift = (dx: number, dy: number) => {
    const wrong = mismatch(a, b, paper, dx, dy);
    // prefer the smaller slide on ties, so an exact match stays put
    if (wrong < best.wrong || (wrong === best.wrong && Math.abs(dx) + Math.abs(dy) < Math.abs(best.dx) + Math.abs(best.dy)))
      best = { dx, dy, wrong };
  };
  for (let dy = -MAX_SHIFT; dy <= MAX_SHIFT; dy += 4) for (let dx = -MAX_SHIFT; dx <= MAX_SHIFT; dx += 4) tryShift(dx, dy);
  const c = best;
  for (let dy = c.dy - 2; dy <= c.dy + 2; dy++)
    for (let dx = c.dx - 2; dx <= c.dx + 2; dx++) if (Math.abs(dx) <= MAX_SHIFT && Math.abs(dy) <= MAX_SHIFT) tryShift(dx, dy);

  let score: number;
  if (figure === 0) score = best.wrong === 0 ? 100 : 0;
  else score = Math.round(100 * Math.max(0, Math.min(1, 1 - (best.wrong / figure - LENIENCY) / (1 - LENIENCY))));
  return { dx: best.dx, dy: best.dy, score };
}

export function scoreMatch(target: Flake, player: Flake): number {
  return bestShift(target, player).score;
}

/** A bestShift slide in paper units (math axes: y up), for drawing the lined-up comparison. */
export function shiftToUnits({ dx, dy }: { dx: number; dy: number }): [number, number] {
  return [(dx * 2) / RASTER, (-dy * 2) / RASTER];
}
