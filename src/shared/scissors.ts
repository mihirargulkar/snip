import {
  pointInPolygon,
  polygonArea,
  wedgePolygon,
  type Flake,
  type FoldK,
  type Pt,
} from './geometry.ts';

// The scissors tool. A cut is a path of straight snips: it starts on an edge of the folded paper
// (an outer edge or a fold), each later point is a grid point, and the cut ends where the scissors
// reach an edge again. The finished path splits the folded paper into two pieces; you keep one.

/** Graph-paper step the scissors snap to (paper units). */
export const GRID = 0.125;
const EPS = 1e-9;

const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
const lerp = (a: Pt, b: Pt, t: number): Pt => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];
const same = (a: Pt, b: Pt) =>
  Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7;
const round = (v: number) => Math.round(v / GRID) * GRID;

/** A point on the wedge's boundary: edge i (from vertex i to i+1) at fraction t. */
type OnEdge = { i: number; t: number; p: Pt; d: number };

function nearestOnBoundary(p: Pt, w: Pt[]): OnEdge {
  let best: OnEdge = { i: 0, t: 0, p: w[0]!, d: Infinity };
  for (let i = 0; i < w.length; i++) {
    const a = w[i]!,
      b = w[(i + 1) % w.length]!;
    const ab = sub(b, a),
      len2 = ab[0] ** 2 + ab[1] ** 2;
    if (len2 < EPS) continue;
    const t = Math.max(
      0,
      Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / len2)
    );
    const q = lerp(a, b, t);
    const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (d < best.d) best = { i, t, p: q, d };
  }
  return best;
}

const onBoundary = (p: Pt, w: Pt[]) => nearestOnBoundary(p, w).d < 1e-6;

/** Where the snip from a to b first meets the boundary after leaving a (fraction along a→b). */
function firstExit(a: Pt, b: Pt, w: Pt[]): number | null {
  let best: number | null = null;
  const r = sub(b, a);
  for (let i = 0; i < w.length; i++) {
    const c = w[i]!,
      s = sub(w[(i + 1) % w.length]!, c);
    const den = r[0] * s[1] - r[1] * s[0];
    if (Math.abs(den) < EPS) continue; // parallel: running along an edge is handled by onBoundary(b)
    const ca = sub(c, a);
    const t = (ca[0] * s[1] - ca[1] * s[0]) / den;
    const u = (ca[0] * r[1] - ca[1] * r[0]) / den;
    if (
      t > 1e-7 &&
      t <= 1 + EPS &&
      u >= -EPS &&
      u <= 1 + EPS &&
      (best === null || t < best)
    )
      best = t;
  }
  return best;
}

/**
 * The scissors' start: the nearest point on an edge, slid along it onto the paper's grid lines (the
 * coordinate the edge runs along is rounded), so it lines up with the graph paper even when the
 * edge's corners don't.
 */
function startPoint(p: Pt, w: Pt[]): Pt {
  const e = nearestOnBoundary(p, w);
  const a = w[e.i]!,
    b = w[(e.i + 1) % w.length]!;
  const ax = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? 0 : 1;
  const t = Math.max(0, Math.min(1, (round(e.p[ax]) - a[ax]) / (b[ax] - a[ax])));
  return lerp(a, b, t);
}

/**
 * Add one snip. The first tap starts the scissors on the nearest edge; each later tap snips straight
 * to the nearest grid point. A snip that reaches an edge (or would leave the paper) ends the cut there.
 */
export function snip(
  path: Pt[],
  tap: Pt,
  k: FoldK
): { path: Pt[]; done: boolean } {
  const w = wedgePolygon(k);
  if (path.length === 0) return { path: [startPoint(tap, w)], done: false };
  const tip = path[path.length - 1]!;
  const q: Pt = [round(tap[0]), round(tap[1])];
  if (same(q, tip)) return { path, done: false };
  const exit = firstExit(tip, q, w);
  if (exit !== null && exit < 1 - 1e-7)
    return { path: [...path, lerp(tip, q, exit)], done: true };
  if (onBoundary(q, w) || !pointInPolygon(q, w))
    return { path: [...path, q], done: true };
  return { path: [...path, q], done: false };
}

/** Undo the last snip (the scissors back up one point). */
export const unsnip = (path: Pt[]): Pt[] => path.slice(0, -1);

/**
 * The two pieces a finished cut makes: the path, closed by walking the paper's edge one way or the
 * other from where the scissors left back to where they started. Null if either piece is empty.
 */
export function pieces(path: Pt[], k: FoldK): [Pt[], Pt[]] | null {
  if (path.length < 2) return null;
  const w = wedgePolygon(k),
    m = w.length;
  const e = nearestOnBoundary(path[0]!, w),
    x = nearestOnBoundary(path[path.length - 1]!, w);
  const forward: Pt[] = [],
    backward: Pt[] = [];
  if (!(x.i === e.i && e.t >= x.t))
    for (let i = (x.i + 1) % m; ; i = (i + 1) % m) {
      forward.push(w[i]!);
      if (i === e.i) break;
    }
  if (!(x.i === e.i && e.t <= x.t))
    for (let i = x.i; ; i = (i - 1 + m) % m) {
      backward.push(w[i]!);
      if (i === (e.i + 1) % m) break;
    }
  const a = [...path, ...forward],
    b = [...path, ...backward];
  if (Math.abs(polygonArea(a)) < 1e-4 || Math.abs(polygonArea(b)) < 1e-4)
    return null;
  return [a, b];
}

/** Straight snips in a cut-out: polygon edges that run through the paper (not along its edge). */
export function countSnips(flake: Flake): number {
  const w = wedgePolygon(flake.k);
  let n = 0;
  for (const c of flake.cuts)
    for (let i = 0; i < c.length; i++) {
      const a = c[i]!,
        b = c[(i + 1) % c.length]!;
      for (let s = 1; s < 10; s++) {
        const p = lerp(a, b, s / 10);
        if (pointInPolygon(p, w) && nearestOnBoundary(p, w).d > 1e-4) {
          n++;
          break;
        }
      }
    }
  return n;
}

/** Snips allowed beyond the fewest a puzzle takes (its own cut-out's) before the scissors stop. */
export const SNIP_SLACK = 3;
/** Par is one more than the fewest snips, so a perfectly efficient cut finishes under par. */
export const parOf = (target: Flake): number => countSnips(target) + 1;
export const budgetOf = (target: Flake): number => countSnips(target) + SNIP_SLACK;
