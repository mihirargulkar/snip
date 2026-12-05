import { insidePaper, removedMask, type Flake, type FoldK } from './geometry.ts';
import { GRID } from './scissors.ts';

export const RASTER = 160;
/** Overlap (intersection ÷ union of the figure) that scores 100, and the overlap that scores 0. Tune in playtest. */
export const PERFECT_OVERLAP = 0.95;
/**
 * A match (score 100, the puzzle solved) is the same shape: every snip lands on the grid, so an exact cut
 * is always possible and one square off isn't a match. Anything short of this tops out at 99 ("so close").
 */
export const MATCH_OVERLAP = 0.99;
/**
 * And at most this many raster px may differ. An exact re-cut differs by 0; the smallest real change,
 * half a grid square mirrored across the fold, is ~100px, which on a big shape is still under 1%.
 */
export const MATCH_WRONG = 30;
export const ZERO_OVERLAP = 0.25;
/** One graph-paper square in raster px. Slides are whole squares, since every snip lands on the grid. */
const STEP = Math.round((GRID * RASTER) / 2);
/** How far (raster px) a cut-out may be slid sideways to line up with the target: two grid squares each way. */
export const MAX_SHIFT = 2 * STEP;
/**
 * Up or down it may slide any number of whole squares: on a half fold the shape is mirrored across the fold,
 * so the only way to cut the right shape in the wrong place is higher or lower on the sheet.
 */
const MAX_SHIFT_Y = RASTER - STEP;
/** The right shape at the wrong size: judged resized to the target's, minus SIZE_POINTS per 100% size off. */
const SIZE_POINTS = 15;
/** Beyond this size ratio, or centers further apart than a slide may go (two squares), it's a different cut. */
const MAX_SIZE_RATIO = 1.6;
const MAX_CENTER_GAP = MAX_SHIFT;

const toScore = (overlap: number) =>
  Math.round(100 * Math.max(0, Math.min(1, (overlap - ZERO_OVERLAP) / (PERFECT_OVERLAP - ZERO_OVERLAP))));

/**
 * The player's figure resized (about its center) to the target figure's area and centered on it, then
 * scored like any cut, less a little for the size difference. 0 if the sizes or places are too far apart.
 */
function scaledScore(
  target: Uint8Array,
  mine: Uint8Array,
  paper: Uint8Array
): { score: number; dx: number; dy: number } {
  const none = { score: 0, dx: 0, dy: 0 };
  const stats = (m: Uint8Array) => {
    let n = 0, x = 0, y = 0;
    for (let j = 0; j < RASTER; j++)
      for (let i = 0; i < RASTER; i++)
        if (m[j * RASTER + i]) {
          n++;
          x += i;
          y += j;
        }
    return { n, x: x / n, y: y / n };
  };
  const t = stats(target), p = stats(mine);
  if (!t.n || !p.n) return none;
  const s = Math.sqrt(t.n / p.n); // linear size factor that turns the player's figure into the target's area
  const ratio = Math.max(s, 1 / s);
  if (ratio > MAX_SIZE_RATIO || Math.hypot(t.x - p.x, t.y - p.y) > MAX_CENTER_GAP) return none;
  let both = 0, either = 0;
  for (let j = 0; j < RASTER; j++)
    for (let i = 0; i < RASTER; i++) {
      if (!paper[j * RASTER + i]) continue;
      const si = Math.round(p.x + (i - t.x) / s), sj = Math.round(p.y + (j - t.y) / s);
      const b = si >= 0 && si < RASTER && sj >= 0 && sj < RASTER ? mine[sj * RASTER + si]! : 0;
      const a = target[j * RASTER + i]!;
      both += a & b;
      either += a | b;
    }
  // dx/dy: how far the player's figure was moved to sit on the target's (raster px), like a slide
  return {
    score: Math.max(0, toScore(both / either) - Math.round(SIZE_POINTS * (ratio - 1))),
    dx: Math.round(t.x - p.x),
    dy: Math.round(t.y - p.y),
  };
}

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

/** Player `b` slid by dx columns, dy rows; what slides in from past the sheet's edge is `outside` (background). */
const slid = (b: Uint8Array, i: number, j: number, dx: number, dy: number, outside: number) => {
  const si = i - dx,
    sj = j - dy;
  return si < 0 || sj < 0 || si >= RASTER || sj >= RASTER ? outside : b[sj * RASTER + si]!;
};

/** Pixels where target `a` and the slid player `b` disagree. */
function mismatch(a: Uint8Array, b: Uint8Array, paper: Uint8Array, dx: number, dy: number, outside: number): number {
  let wrong = 0;
  for (let j = 0; j < RASTER; j++)
    for (let i = 0; i < RASTER; i++)
      if (paper[j * RASTER + i]) wrong += a[j * RASTER + i]! ^ slid(b, i, j, dx, dy, outside);
  return wrong;
}

/**
 * Slides the player's cut-out (whole grid squares: any distance up or down, up to MAX_SHIFT sideways) to where it best matches the target,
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
  const figureIsCut = cut <= area - cut;
  // past the sheet's edge is background: cut away around a silhouette, paper around a cut-out's holes
  const outside = figureIsCut ? 0 : 1;

  // whole grid squares only: a half-square slide would split the difference and smear a real miss over the shape
  const still = { dx: 0, dy: 0, wrong: mismatch(a, b, paper, 0, 0, outside) };
  let best = still;
  for (let dy = -MAX_SHIFT_Y; dy <= MAX_SHIFT_Y; dy += STEP)
    for (let dx = -MAX_SHIFT; dx <= MAX_SHIFT; dx += STEP) {
      const wrong = mismatch(a, b, paper, dx, dy, outside);
      // prefer the smaller slide on ties, so an exact match stays put
      if (wrong < best.wrong || (wrong === best.wrong && Math.abs(dx) + Math.abs(dy) < Math.abs(best.dx) + Math.abs(best.dy)))
        best = { dx, dy, wrong };
    }
  // only slide a shape that's displaced (the slide fixes most of it), not one with a part cut in the wrong spot
  if (best.wrong > still.wrong / 2) best = still;

  // the player's figure, same side as the target's (kept or cut), at the chosen slide
  let mine = 0;
  for (let j = 0; j < RASTER; j++)
    for (let i = 0; i < RASTER; i++) {
      if (!paper[j * RASTER + i]) continue;
      const removed = slid(b, i, j, best.dx, best.dy, outside);
      mine += figureIsCut ? removed : 1 - removed;
    }
  const both = (figure + mine - best.wrong) / 2; // |A ∩ B|, since |A ⊕ B| = |A| + |B| − 2|A ∩ B|
  const either = figure + mine - both;
  const overlap = either === 0 ? 1 : both / either;

  // the same shape at another size still scores close: compare the figures resized to match
  const figA = new Uint8Array(a.length), figB = new Uint8Array(b.length);
  for (let i = 0; i < a.length; i++)
    if (paper[i]) {
      figA[i] = figureIsCut ? a[i]! : 1 - a[i]!;
      figB[i] = figureIsCut ? b[i]! : 1 - b[i]!;
    }
  // the better of the two readings. The offset shown stays the whole-square slide (a miss is drawn where
  // you cut it), unless the resized reading is what made it a match: then it's the offset that lined them up.
  // only the same shape (lined up by a whole-square slide at most) is a match; the resized reading can
  // say "close" for the right shape at another size, but never "match"
  const plain =
    overlap >= MATCH_OVERLAP && best.wrong <= MATCH_WRONG ? 100 : Math.min(99, toScore(overlap));
  const resized = Math.min(99, scaledScore(figA, figB, paper).score);
  return { dx: best.dx, dy: best.dy, score: Math.max(plain, resized) };
}

export function scoreMatch(target: Flake, player: Flake): number {
  return bestShift(target, player).score;
}

/** A bestShift slide in paper units (math axes: y up), for drawing the lined-up comparison. */
export function shiftToUnits({ dx, dy }: { dx: number; dy: number }): [number, number] {
  return [(dx * 2) / RASTER, (-dy * 2) / RASTER];
}
