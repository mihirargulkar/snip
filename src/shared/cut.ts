import { MAX_POINTS, polygonArea, type Pt } from './geometry.ts';

// The scissors tool: tap corners to outline a straight-edged piece; tap the first dot to snip it.

/** How close (paper units) a tap must land to the first dot to close the shape. */
export const CLOSE_RADIUS = 0.07;
const SAME_SPOT = 0.01;
const MIN_AREA = 0.002;

/** A closed, real cut — or null for anything that encloses no area. */
export function closeDraft(draft: Pt[]): Pt[] | null {
  return draft.length >= 3 && Math.abs(polygonArea(draft)) >= MIN_AREA ? draft : null;
}

export function addCorner(draft: Pt[], p: Pt): { draft: Pt[]; closed: Pt[] | null } {
  const first = draft[0];
  if (first && draft.length >= 3 && Math.hypot(p[0] - first[0], p[1] - first[1]) <= CLOSE_RADIUS) {
    const closed = closeDraft(draft);
    return closed ? { draft: [], closed } : { draft, closed: null };
  }
  const last = draft[draft.length - 1];
  if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < SAME_SPOT) return { draft, closed: null };
  if (draft.length >= MAX_POINTS) return { draft, closed: null };
  return { draft: [...draft, p], closed: null };
}

/** A corner of the shape being outlined (cut: null) or of a snipped cut (cut: its index). */
export type CornerRef = { cut: number | null; index: number };

/** The nearest corner within `radius` of p, preferring the shape being outlined. */
export function hitCorner(cuts: Pt[][], draft: Pt[], p: Pt, radius: number): CornerRef | null {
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

export function moveCorner(cuts: Pt[][], draft: Pt[], ref: CornerRef, p: Pt): { cuts: Pt[][]; draft: Pt[] } {
  const replace = (pts: Pt[]) => pts.map((q, i) => (i === ref.index ? p : q));
  if (ref.cut === null) return { cuts, draft: replace(draft) };
  return { cuts: cuts.map((c, i) => (i === ref.cut ? replace(c) : c)), draft };
}
