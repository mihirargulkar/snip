import { COORD_LIMIT, MAX_POINTS, polygonArea, wedgePolygon, type FoldK, type Pt } from './geometry.ts';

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
  if (draft.length >= MAX_POINTS - KEYHOLE_EXTRA) return { draft, closed: null };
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
  const x0 = c(Math.min(...w.map((p) => p[0])) - 0.05), x1 = c(Math.max(...w.map((p) => p[0])) + 0.05);
  const y0 = c(Math.min(...w.map((p) => p[1])) - 0.05), y1 = c(Math.max(...w.map((p) => p[1])) + 0.05);
  // The renderer grows each wedge copy ~1.2% about its center so copies overlap without seams; grow
  // the kept shape a bit more so an edge drawn along a fold doesn't leave a hairline cut down it.
  const cx = w.reduce((t, p) => t + p[0], 0) / w.length, cy = w.reduce((t, p) => t + p[1], 0) / w.length;
  const pts = o.pts.map(([x, y]): Pt => [c(cx + (x - cx) * 1.02), c(cy + (y - cy) * 1.02)]);
  const f0: Pt = [x0, y0];
  return [f0, [x1, y0], [x1, y1], [x0, y1], f0, ...pts, pts[0]!];
}
