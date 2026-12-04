import {
  pointInPolygon,
  polygonArea,
  wedgePolygon,
  type Flake,
  type FoldK,
  type Pt,
} from './geometry.ts';

// The scissors tool. A cut is a path of straight snips: it starts on an edge of the paper (an outer
// edge, the fold, or the edge an earlier cut left), each later point is a grid point, and the cut ends
// where the scissors reach an edge again. The finished path splits the paper into two pieces; you keep one.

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

/** Whether a snip a–b runs along the paper's edge or an earlier cut's (its middle sits on one). */
const alongEdge = (a: Pt, b: Pt, w: Pt[], cuts: Pt[][]) => {
  const m = lerp(a, b, 0.5);
  return onBoundary(m, w) || !!cutEdgeAt(m, cuts);
};

/** Whether the scissors could make `f`: every corner on the grid, and every cut reaching the sheet's edge. */
export function playable(f: Flake): boolean {
  const w = wedgePolygon(f.k);
  return (
    JSON.stringify(onGridTarget(f)) === JSON.stringify(f) &&
    f.cuts.every((c) => c.some((p) => onBoundary(p, w)))
  );
}

/**
 * Whether segments a–b and c–d meet anywhere, other than at a shared end point when `adjacent` (two
 * snips of the path that meet at a corner). Overlapping along a line counts as meeting.
 */
function segmentsMeet(a: Pt, b: Pt, c: Pt, d: Pt, adjacent: boolean): boolean {
  const r = sub(b, a),
    q = sub(d, c),
    ca = sub(c, a);
  const den = r[0] * q[1] - r[1] * q[0];
  const rr = r[0] * r[0] + r[1] * r[1];
  if (Math.abs(den) < EPS) {
    if (Math.abs(ca[0] * r[1] - ca[1] * r[0]) > 1e-9) return false; // parallel, apart
    // on one line: do they overlap by more than a shared end point?
    const t0 = (ca[0] * r[0] + ca[1] * r[1]) / rr,
      t1 = ((d[0] - a[0]) * r[0] + (d[1] - a[1]) * r[1]) / rr;
    const lo = Math.max(0, Math.min(t0, t1)),
      hi = Math.min(1, Math.max(t0, t1));
    return adjacent ? hi - lo > 1e-7 : hi - lo >= -1e-9;
  }
  const t = (ca[0] * q[1] - ca[1] * q[0]) / den,
    u = (ca[0] * r[1] - ca[1] * r[0]) / den;
  if (t < -1e-9 || t > 1 + 1e-9 || u < -1e-9 || u > 1 + 1e-9) return false;
  return !adjacent; // adjacent snips only ever meet at their shared corner
}

/**
 * The path crosses or touches itself somewhere other than where consecutive snips join (or where a cut
 * that loops back ends on its own starting point).
 */
function selfCrossing(path: Pt[]): boolean {
  const last = path.length - 1;
  const loops = last >= 3 && same(path[0]!, path[last]!);
  for (let i = 0; i + 1 < path.length; i++)
    for (let j = i + 1; j + 1 < path.length; j++) {
      const joined = j === i + 1 || (loops && i === 0 && j === last - 1);
      if (segmentsMeet(path[i]!, path[i + 1]!, path[j]!, path[j + 1]!, joined))
        return true;
    }
  return false;
}

/** Still paper: inside the folded piece and not cut away. */
const onPaper = (p: Pt, w: Pt[], cuts: Pt[][]) =>
  pointInPolygon(p, w) && !cuts.some((c) => pointInPolygon(p, c));

/** The earlier cut whose edge this point lies on, and which edge. */
function cutEdgeAt(p: Pt, cuts: Pt[][]): { c: Pt[]; i: number } | null {
  for (const c of cuts) {
    const e = nearestOnBoundary(p, c);
    if (e.d < 1e-6) return { c, i: e.i };
  }
  return null;
}

/** Grid points on segment a–b (its ends included). */
function gridPointsOn(a: Pt, b: Pt): Pt[] {
  const out: Pt[] = [a, b];
  const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])];
  const [y0, y1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
  for (let x = Math.ceil(x0 / GRID - 1e-9) * GRID; x <= x1 + 1e-9; x += GRID)
    for (let y = Math.ceil(y0 / GRID - 1e-9) * GRID; y <= y1 + 1e-9; y += GRID)
      if (nearestOnBoundary([x, y], [a, b]).d < 1e-7) out.push([x, y]);
  return out;
}

/** Paper on one side of this edge point or the other (so it's an edge you can start cutting from). */
function bordersPaper(p: Pt, a: Pt, b: Pt, w: Pt[], cuts: Pt[][]): boolean {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const n: Pt = [(-(b[1] - a[1]) / len) * 1e-3, ((b[0] - a[0]) / len) * 1e-3];
  return (
    onPaper([p[0] + n[0], p[1] + n[1]], w, cuts) ||
    onPaper([p[0] - n[0], p[1] - n[1]], w, cuts)
  );
}

/** From a point on an earlier cut's edge, along that cut's outline to the nearest corner on the paper's edge. */
function routeToEdge(p: Pt, cuts: Pt[][], w: Pt[]): Pt[] {
  if (onBoundary(p, w)) return [];
  const at = cutEdgeAt(p, cuts);
  if (!at) return [];
  const { c, i } = at,
    m = c.length;
  const walk = (step: 1 | -1): { pts: Pt[]; len: number } | null => {
    const pts: Pt[] = [];
    let len = 0,
      prev = p;
    for (
      let j = 0, v = step === 1 ? (i + 1) % m : i;
      j < m;
      j++, v = (v + step + m) % m
    ) {
      const q = c[v]!;
      len += Math.hypot(q[0] - prev[0], q[1] - prev[1]);
      pts.push(q);
      prev = q;
      if (onBoundary(q, w)) return { pts, len };
    }
    return null;
  };
  const f = walk(1),
    b = walk(-1);
  return (f && (!b || f.len <= b.len) ? f : b)?.pts ?? [];
}
/** Where the snip from a to b first meets an edge of any of these polygons after leaving a (fraction along a→b). */
function firstExit(a: Pt, b: Pt, polys: Pt[][]): number | null {
  let best: number | null = null;
  const r = sub(b, a);
  for (const w of polys)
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
function startPoint(p: Pt, w: Pt[], cuts: Pt[][] = []): Pt {
  // an earlier cut's edge counts too, when it borders paper: the scissors start on its nearest grid point
  let best: { q: Pt; d: number } | null = null;
  for (const c of cuts)
    for (let i = 0; i < c.length; i++) {
      const a = c[i]!,
        b = c[(i + 1) % c.length]!;
      if (onBoundary(lerp(a, b, 0.5), w)) continue; // a stretch of the paper's own edge, handled below
      for (const q of gridPointsOn(a, b)) {
        if (!bordersPaper(q, a, b, w, cuts)) continue;
        const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (!best || d < best.d) best = { q, d };
      }
    }
  const outer = outerStart(p, w);
  // the paper's own edge only where it's still paper (not a stretch an earlier cut took away)
  const cx = w.reduce((t, q) => t + q[0], 0) / w.length,
    cy = w.reduce((t, q) => t + q[1], 0) / w.length;
  const inward: Pt = [
    outer[0] + (cx - outer[0]) * 1e-3,
    outer[1] + (cy - outer[1]) * 1e-3,
  ];
  const outerOk = onPaper(inward, w, cuts);
  if (
    best &&
    (!outerOk || best.d < Math.hypot(outer[0] - p[0], outer[1] - p[1]))
  )
    return best.q;
  return outer;
}

function outerStart(p: Pt, w: Pt[]): Pt {
  const e = nearestOnBoundary(p, w);
  const a = w[e.i]!,
    b = w[(e.i + 1) % w.length]!;
  const ax = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? 0 : 1;
  const t = Math.max(
    0,
    Math.min(1, (round(e.p[ax]) - a[ax]) / (b[ax] - a[ax]))
  );
  return lerp(a, b, t);
}

/**
 * Add one snip. The first tap starts the scissors on the nearest edge; each later tap snips straight
 * to the nearest grid point. A snip that reaches an edge (or would leave the paper) ends the cut there.
 */
export function snip(
  path: Pt[],
  tap: Pt,
  k: FoldK,
  cuts: Pt[][] = []
): { path: Pt[]; done: boolean } {
  const w = wedgePolygon(k);
  if (path.length === 0)
    return { path: [startPoint(tap, w, cuts)], done: false };
  const tip = path[path.length - 1]!;
  const q: Pt = [round(tap[0]), round(tap[1])];
  if (same(q, tip)) return { path, done: false };
  // the snip has to run into paper, not into a piece already cut away
  const len = Math.hypot(q[0] - tip[0], q[1] - tip[1]);
  const probe = lerp(tip, q, 1e-3 / len);
  if (!onPaper(probe, w, cuts)) return { path, done: false };
  const exit = firstExit(tip, q, [w, ...cuts]);
  const end = exit !== null && exit < 1 - 1e-7 ? lerp(tip, q, exit) : q;
  // the scissors can't cross (or run back along) the cut they're making, or run along an edge (cuts nothing)
  if (selfCrossing([...path, end]) || alongEdge(tip, end, w, cuts))
    return { path, done: false };
  if (exit !== null && exit < 1 - 1e-7)
    return { path: [...path, lerp(tip, q, exit)], done: true };
  if (onBoundary(q, w) || !pointInPolygon(q, w) || cutEdgeAt(q, cuts))
    return { path: [...path, q], done: true };
  return { path: [...path, q], done: false };
}

/**
 * Move point i of a cut in progress to the grid point nearest `to` (a first point, or the last point of
 * a finished cut, slides along an edge instead). Null if the moved cut wouldn't work: a snip leaving the
 * paper or running into a cut-away piece, or reaching an edge before the end.
 */
export function movePoint(
  path: Pt[],
  i: number,
  to: Pt,
  k: FoldK,
  cuts: Pt[][] = []
): Pt[] | null {
  const w = wedgePolygon(k);
  const last = path.length - 1;
  const onEdge = (p: Pt) => onBoundary(p, w) || !!cutEdgeAt(p, cuts);
  const finished = last >= 1 && onEdge(path[last]!);
  const q =
    i === 0 || (i === last && finished)
      ? startPoint(to, w, cuts)
      : ([round(to[0]), round(to[1])] satisfies Pt);
  const next = path.map((p, j) => (j === i ? q : p));
  for (let j = 0; j < last; j++) {
    const a = next[j]!,
      b = next[j + 1]!;
    if (same(a, b)) return null;
    for (let s = 1; s < 8; s++)
      if (!onPaper(lerp(a, b, s / 8), w, cuts)) return null;
    if (alongEdge(a, b, w, cuts)) return null;
    const exit = firstExit(a, b, [w, ...cuts]);
    if (exit !== null && exit < 1 - 1e-7) return null;
    if (j + 1 < last && onEdge(b)) return null; // only the last point may sit on an edge
  }
  if (selfCrossing(next)) return null;
  return next;
}

/** The path has reached an edge (the paper's, or one an earlier cut left): the cut is complete. */
export function finished(path: Pt[], k: FoldK, cuts: Pt[][] = []): boolean {
  const tip = path[path.length - 1];
  return (
    path.length >= 2 &&
    !!tip &&
    (onBoundary(tip, wedgePolygon(k)) || !!cutEdgeAt(tip, cuts))
  );
}

/** Snips in a cut still being made, counted like the finished outline: one per straight run. */
export function pathSnips(path: Pt[]): number {
  let n = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i - 1],
      b = path[i]!,
      c = path[i + 1]!;
    const straightOn =
      a &&
      Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) <
        1e-9 &&
      (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) > 0;
    if (!straightOn) n++;
  }
  return n;
}

/**
 * A puzzle's target with its corners on the grid the scissors snap to. Days saved before puzzles were
 * grid-aligned (and old keyhole-style cuts) can have corners half a square off, which no cut can reach.
 * Points on the paper's edge stay put: a snip can leave the paper anywhere along an edge. So do points
 * on another cut's edge (a snip that met an earlier slanted cut), or a community puzzle would change shape.
 */
export function onGridTarget(f: Flake): Flake {
  const w = wedgePolygon(f.k);
  const onEdge = (p: Pt, i: number) =>
    onBoundary(p, w) ||
    // within rounding: Make-your-own sends corners to 6 decimals
    f.cuts.some((o, j) => j !== i && nearestOnBoundary(p, o).d < 1e-5);
  return {
    k: f.k,
    cuts: f.cuts.map((c, i) =>
      c.map((p): Pt => (onEdge(p, i) ? p : [round(p[0]), round(p[1])]))
    ),
  };
}

/** Where a piece of a cut sits: the middle of the part of it that's still paper (sampled). */
export function pieceCenter(k: FoldK, cuts: Pt[][], piece: Pt[]): Pt {
  const s = paperSamples(k, cuts, piece);
  return s.n ? [s.x / s.n, s.y / s.n] : s.mid;
}

/** Whether any paper (sampled) is left inside a piece of a cut. */
export const hasPaper = (k: FoldK, cuts: Pt[][], piece: Pt[]) => paperSamples(k, cuts, piece).n > 0;

function paperSamples(k: FoldK, cuts: Pt[][], piece: Pt[]): { n: number; x: number; y: number; mid: Pt } {
  const w = wedgePolygon(k);
  const xs = w.map((p) => p[0]),
    ys = w.map((p) => p[1]);
  const [x0, x1, y0, y1] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  let n = 0,
    sx = 0,
    sy = 0;
  for (let i = 0; i < 24; i++)
    for (let j = 0; j < 48; j++) {
      const p: Pt = [
        x0 + ((x1 - x0) * (i + 0.5)) / 24,
        y0 + ((y1 - y0) * (j + 0.5)) / 48,
      ];
      if (!onPaper(p, w, cuts) || !pointInPolygon(p, piece)) continue;
      n++;
      sx += p[0];
      sy += p[1];
    }
  return { n, x: sx, y: sy, mid: [(x0 + x1) / 2, (y0 + y1) / 2] };
}

/** Undo the last snip (the scissors back up one point). */
export const unsnip = (path: Pt[]): Pt[] => path.slice(0, -1);

/**
 * The two pieces a finished cut makes: the path, closed by walking the paper's edge one way or the
 * other from where the scissors left back to where they started. Null if either piece is empty.
 */
export function pieces(
  path: Pt[],
  k: FoldK,
  cuts: Pt[][] = []
): [Pt[], Pt[]] | null {
  if (path.length < 2) return null;
  const w = wedgePolygon(k),
    m = w.length;
  // a cut that starts or ends on an earlier cut's edge carries on along that cut's outline (paper
  // already gone) to the paper's edge, so the pieces can close along the paper's edge as usual
  path = [
    ...routeToEdge(path[0]!, cuts, w).reverse(),
    ...path,
    ...routeToEdge(path[path.length - 1]!, cuts, w),
  ];
  const e = nearestOnBoundary(path[0]!, w),
    x = nearestOnBoundary(path[path.length - 1]!, w);
  if (same(e.p, x.p)) {
    // the cut leaves the paper's edge where it came in (a notch out of an earlier cut's edge): one piece
    // is the notch, the other the notch plus the whole outline (the notch a hole in it, even-odd)
    const loop = Array.from({ length: m }, (_, j) => w[(x.i + 1 + j) % m]!);
    const notch = path.slice(0, -1);
    if (Math.abs(polygonArea(notch)) < 1e-4) return null;
    return [notch, [...path, ...loop]];
  }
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

/** A polygon without repeated corners or corners in the middle of a straight line (one straight cut is one snip). */
export function straighten(c: Pt[]): Pt[] {
  let pts = c.filter((p, i) => !same(p, c[(i + c.length - 1) % c.length]!));
  for (let changed = true; changed && pts.length > 3;) {
    changed = false;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[(i + pts.length - 1) % pts.length]!,
        b = pts[i]!,
        d = pts[(i + 1) % pts.length]!;
      const cross =
        (b[0] - a[0]) * (d[1] - b[1]) - (b[1] - a[1]) * (d[0] - b[0]);
      const dot = (b[0] - a[0]) * (d[0] - b[0]) + (b[1] - a[1]) * (d[1] - b[1]);
      if (Math.abs(cross) < 1e-9 && dot > 0) {
        pts = pts.filter((_, j) => j !== i);
        changed = true;
        break;
      }
    }
  }
  return pts;
}

/**
 * Straight snips in a cut-out: the straight lines of its outline that run through the paper (paper on
 * one side, cut away on the other; not along the paper's own edge). Stretches of cut edges that lie on
 * one straight line count once, however many cuts or corners they were made with.
 */
export function countSnips(flake: Flake): number {
  const w = wedgePolygon(flake.k);
  const S = 24; // samples per edge
  // 1. every stretch of a cut edge that borders paper
  const stretches: { a: Pt; d: Pt; t0: number; t1: number }[] = [];
  for (const c of flake.cuts.map(straighten))
    for (let i = 0; i < c.length; i++) {
      const a = c[i]!,
        b = c[(i + 1) % c.length]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 1e-9) continue;
      const d: Pt = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      const nx = -d[1] * 1e-3,
        ny = d[0] * 1e-3;
      let from: number | null = null;
      for (let s = 0; s <= S; s++) {
        let edge = false;
        if (s < S) {
          const p = lerp(a, b, (s + 0.5) / S);
          edge =
            nearestOnBoundary(p, w).d > 1e-4 &&
            onPaper([p[0] + nx, p[1] + ny], w, flake.cuts) !==
              onPaper([p[0] - nx, p[1] - ny], w, flake.cuts);
        }
        if (edge && from === null) from = (s / S) * len;
        if (!edge && from !== null) {
          stretches.push({ a, d, t0: from, t1: (s / S) * len });
          from = null;
        }
      }
    }
  // 2. stretches on one straight line, overlapping or touching, are one snip
  const lines: { a: Pt; d: Pt; spans: [number, number][] }[] = [];
  for (const st of stretches) {
    const along = (l: { a: Pt; d: Pt }, p: Pt) =>
      (p[0] - l.a[0]) * l.d[0] + (p[1] - l.a[1]) * l.d[1];
    const line = lines.find(
      (l) =>
        Math.abs(l.d[0] * st.d[1] - l.d[1] * st.d[0]) < 1e-6 &&
        Math.abs((st.a[0] - l.a[0]) * l.d[1] - (st.a[1] - l.a[1]) * l.d[0]) <
          1e-6
    );
    const p0 = lerp(st.a, [st.a[0] + st.d[0], st.a[1] + st.d[1]], st.t0),
      p1 = lerp(st.a, [st.a[0] + st.d[0], st.a[1] + st.d[1]], st.t1);
    if (line) {
      const [u, v] = [along(line, p0), along(line, p1)];
      line.spans.push([Math.min(u, v), Math.max(u, v)]);
    } else
      lines.push({
        a: st.a,
        d: st.d,
        spans: [[st.t0, st.t1]],
      });
  }
  let n = 0;
  for (const l of lines) {
    const spans = l.spans.sort((x, y) => x[0] - y[0]);
    let end = -Infinity;
    for (const [s0, s1] of spans) {
      if (s0 > end + GRID / 2) n++; // a gap of paper between them: a separate snip
      end = Math.max(end, s1);
    }
  }
  return n;
}

/** Snips allowed beyond the fewest a puzzle takes (its own cut-out's) before the scissors stop. */
export const SNIP_SLACK = 3;
/** Par is one more than the fewest snips, so a perfectly efficient cut finishes under par. */
export const parOf = (target: Flake): number => countSnips(target) + 1;
export const budgetOf = (target: Flake): number =>
  countSnips(target) + SNIP_SLACK;
