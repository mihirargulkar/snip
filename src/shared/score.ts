import { insidePaper, removedMask, type Flake, type FoldK } from './geometry.ts';
import { GRID } from './scissors.ts';

export const RASTER = 160;
/** Overlap (intersection ÷ union of the figure) that scores 100, and the overlap that scores 0. Tune in playtest. */
export const PERFECT_OVERLAP = 0.95;
export const ZERO_OVERLAP = 0.25;
/** One graph-paper square in raster px. Slides are whole squares, since every snip lands on the grid. */
const STEP = Math.round((GRID * RASTER) / 2);
/** How far (raster px) a cut-out may be slid to line up with the target: two grid squares each way. */
export const MAX_SHIFT = 2 * STEP;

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
 * Slides the player's cut-out (whole grid squares, up to MAX_SHIFT px each way) to where it best matches the target,
 * then scores how much the shapes overlap. The "figure" is what matters in the target: the smaller
 * of what it cuts away and what it keeps (the object for a silhouette, the holes for a snowflake).
 * Overlap = shared area ÷ combined area of both figures; scored linearly, ZERO_OVERLAP = 0 to PERFECT_OVERLAP = 100.
 * dx/dy are how far the player was slid.
 */
export function bestShift(target: Flake, player: Flake): { dx: number; dy: number; score: number } {
  const a = removedMask(target, RASTER);
  const b = removedMask(player, RASTER);
  const { mask: paper, area } = paperOf(target.k);
  let cut = 0;
  for (let i = 0; i < a.length; i++) cut += a[i]!;
  const figure = Math.min(cut, area - cut);

  // whole grid squares only: a half-square slide would split the difference and smear a real miss over the shape
  const still = { dx: 0, dy: 0, wrong: mismatch(a, b, paper, 0, 0) };
  let best = still;
  for (let dy = -MAX_SHIFT; dy <= MAX_SHIFT; dy += STEP)
    for (let dx = -MAX_SHIFT; dx <= MAX_SHIFT; dx += STEP) {
      const wrong = mismatch(a, b, paper, dx, dy);
      // prefer the smaller slide on ties, so an exact match stays put
      if (wrong < best.wrong || (wrong === best.wrong && Math.abs(dx) + Math.abs(dy) < Math.abs(best.dx) + Math.abs(best.dy)))
        best = { dx, dy, wrong };
    }
  // only slide a shape that's displaced (the slide fixes most of it), not one with a part cut in the wrong spot
  if (best.wrong > still.wrong / 2) best = still;

  // the player's figure, same side as the target's (kept or cut), at the chosen slide
  const figureIsCut = cut <= area - cut;
  let mine = 0;
  for (let j = 0; j < RASTER; j++) {
    const sj = Math.min(RASTER - 1, Math.max(0, j - best.dy)) * RASTER;
    for (let i = 0; i < RASTER; i++) {
      if (!paper[j * RASTER + i]) continue;
      const removed = b[sj + Math.min(RASTER - 1, Math.max(0, i - best.dx))]!;
      mine += figureIsCut ? removed : 1 - removed;
    }
  }
  const both = (figure + mine - best.wrong) / 2; // |A ∩ B|, since |A ⊕ B| = |A| + |B| − 2|A ∩ B|
  const either = figure + mine - both;
  const overlap = either === 0 ? 1 : both / either;
  const score = Math.round(100 * Math.max(0, Math.min(1, (overlap - ZERO_OVERLAP) / (PERFECT_OVERLAP - ZERO_OVERLAP))));
  return { dx: best.dx, dy: best.dy, score };
}

export function scoreMatch(target: Flake, player: Flake): number {
  return bestShift(target, player).score;
}

/** A bestShift slide in paper units (math axes: y up), for drawing the lined-up comparison. */
export function shiftToUnits({ dx, dy }: { dx: number; dy: number }): [number, number] {
  return [(dx * 2) / RASTER, (-dy * 2) / RASTER];
}
