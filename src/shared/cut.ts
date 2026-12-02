import {
  COORD_LIMIT,
  MAX_POINTS,
  foldEdges,
  polygonArea,
  wedgePolygon,
  type FoldK,
  type Pt,
} from './geometry.ts';

// The scissors tool: tap corners to outline a straight-edged piece; tap the first dot to snip it.

/** How close (paper units) a tap must land to the first dot to close the shape. */
export const CLOSE_RADIUS = 0.07;
const SAME_SPOT = 0.01;
const MIN_AREA = 0.002;

/** A closed, real cut — or null for anything that encloses no area. */
export function closeDraft(draft: Pt[]): Pt[] | null {
  return draft.length >= 3 && Math.abs(polygonArea(draft)) >= MIN_AREA
    ? draft
    : null;
}

export function addCorner(
  draft: Pt[],
  p: Pt
): { draft: Pt[]; closed: Pt[] | null } {
  const first = draft[0];
  if (
    first &&
    draft.length >= 3 &&
    Math.hypot(p[0] - first[0], p[1] - first[1]) <= CLOSE_RADIUS
  ) {
    const closed = closeDraft(draft);
    return closed ? { draft: [], closed } : { draft, closed: null };
  }
  const last = draft[draft.length - 1];
  if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < SAME_SPOT)
    return { draft, closed: null };
  if (draft.length >= MAX_POINTS - KEYHOLE_EXTRA)
    return { draft, closed: null };
  return { draft: [...draft, p], closed: null };
}

/** A corner of the shape being outlined (cut: null) or of a snipped cut (cut: its index). */
export type CornerRef = { cut: number | null; index: number };

/** The nearest corner within `radius` of p, preferring the shape being outlined. */
export function hitCorner(
  cuts: Pt[][],
  draft: Pt[],
  p: Pt,
  radius: number
): CornerRef | null {
  let best: CornerRef | null = null;
  let bestD = radius;
  const consider = (pts: Pt[], cut: number | null) =>
    pts.forEach((q, index) => {
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d <= bestD) {
        bestD = d;
        best = { cut, index };
      }
    });
  consider(draft, null);
  if (best) return best;
  cuts.forEach((c, i) => consider(c, i));
  return best;
}

export function moveCorner(
  cuts: Pt[][],
  draft: Pt[],
  ref: CornerRef,
  p: Pt
): { cuts: Pt[][]; draft: Pt[] } {
  const replace = (pts: Pt[]) => pts.map((q, i) => (i === ref.index ? p : q));
  if (ref.cut === null) return { cuts, draft: replace(draft) };
  return { cuts: cuts.map((c, i) => (i === ref.cut ? replace(c) : c)), draft };
}

/** An outline the player drew, and which side of it they keep. */
export type Outline = { pts: Pt[]; keep: 'in' | 'out' };
const KEYHOLE_EXTRA = 6;

/**
 * The cut an outline makes. Keep outside: the outline itself is cut away. Keep inside: a frame
 * around the whole folded paper with the outline as a hole, joined by a zero-width bridge (a
 * "keyhole" polygon), so even-odd filling cuts everything except the shape.
 */
export function outlineToCut(o: Outline, k: FoldK): Pt[] {
  if (o.keep === 'out') return o.pts;
  const w = wedgePolygon(k);
  const c = (v: number) => Math.max(-COORD_LIMIT, Math.min(COORD_LIMIT, v));
  const x0 = c(Math.min(...w.map((p) => p[0])) - 0.05),
    x1 = c(Math.max(...w.map((p) => p[0])) + 0.05);
  const y0 = c(Math.min(...w.map((p) => p[1])) - 0.05),
    y1 = c(Math.max(...w.map((p) => p[1])) + 0.05);
  const pts = o.pts.map((p) => snapPastFold(p, k));
  const f0: Pt = [x0, y0];
  return [f0, [x1, y0], [x1, y1], [x0, y1], f0, ...pts, pts[0]!];
}

const SNAP = 0.04; // a corner this close to a fold counts as on it
const PAST = 0.06; // and is pushed this far beyond it

/**
 * A kept shape drawn along a fold must reach past it: otherwise a sliver of "cut" sits just outside
 * the fold, which mirrors into a hairline down the middle (and anti-aliases into one at small sizes).
 */
function snapPastFold(p: Pt, k: FoldK): Pt {
  const w = wedgePolygon(k);
  const cx = w.reduce((t, q) => t + q[0], 0) / w.length,
    cy = w.reduce((t, q) => t + q[1], 0) / w.length;
  // a corner can sit near two folds at once (the center of a quarter, eighth or snowflake fold):
  // push it past every fold it's near, measured from where it was drawn
  let ox = 0,
    oy = 0;
  for (const [a, b] of foldEdges(k)) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      len = Math.hypot(dx, dy);
    let nx = -dy / len,
      ny = dx / len; // unit normal, flipped to point into the paper
    if ((cx - a[0]) * nx + (cy - a[1]) * ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (len * len);
    const d = (p[0] - a[0]) * nx + (p[1] - a[1]) * ny; // > 0 inside the paper
    if (t > -0.1 && t < 1.1 && d < SNAP && d > -PAST) {
      ox -= nx * (d + PAST);
      oy -= ny * (d + PAST);
    }
  }
  return [p[0] + ox, p[1] + oy];
}
