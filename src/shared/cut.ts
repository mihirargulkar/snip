import {
  COORD_LIMIT,
  foldEdges,
  wedgePolygon,
  type FoldK,
  type Pt,
} from './geometry.ts';

// Daily puzzles are written as the half-outline you'd cut and keep: outlineToCut turns that into the
// cut the target removes. (Players cut with the scissors tool in scissors.ts.)

/** An outline the player drew, and which side of it they keep. */
export type Outline = { pts: Pt[]; keep: 'in' | 'out' };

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
 * A corner within `snap` of a fold moves to `past` beyond it.
 */
export function snapPastFold(p: Pt, k: FoldK, snap = SNAP, past = PAST): Pt {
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
    if (t > -0.1 && t < 1.1 && d < snap && d > -past) {
      ox -= nx * (d + past);
      oy -= ny * (d + past);
    }
  }
  return [p[0] + ox, p[1] + oy];
}

/**
 * For drawing only: every corner of a cut that lies on an edge of the folded paper (the fold or an
 * outer edge) is pushed `by` past that edge. A hole then never meets the paper edge to edge, which
 * anti-aliases into a hairline of paper (around the sheet, or down the fold where copies meet).
 */
export function pastPaperEdges(c: Pt[], k: FoldK, by = 0.012): Pt[] {
  const w = wedgePolygon(k);
  const cx = w.reduce((t, q) => t + q[0], 0) / w.length,
    cy = w.reduce((t, q) => t + q[1], 0) / w.length;
  return c.map((p): Pt => {
    let ox = 0,
      oy = 0;
    for (let i = 0; i < w.length; i++) {
      const a = w[i]!,
        b = w[(i + 1) % w.length]!;
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        len = Math.hypot(dx, dy);
      if (len < 1e-9) continue;
      let nx = dy / len,
        ny = -dx / len;
      if ((cx - a[0]) * nx + (cy - a[1]) * ny > 0) {
        nx = -nx; // point the normal out of the paper
        ny = -ny;
      }
      const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (len * len);
      const d = (p[0] - a[0]) * nx + (p[1] - a[1]) * ny;
      if (t > -1e-6 && t < 1 + 1e-6 && Math.abs(d) < 1e-6) {
        ox += nx * by;
        oy += ny * by;
      }
    }
    return [p[0] + ox, p[1] + oy];
  });
}
