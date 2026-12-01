// Paper-folding geometry. Math coords: x right, y up, paper centered on the origin within [-1, 1].

export type Pt = [number, number];
export type FoldK = 1 | 2 | 4 | 6;
export type Flake = { k: FoldK; cuts: Pt[][] };

export const MAX_CUTS = 3;
export const MAX_POINTS = 60;
export const COORD_LIMIT = 1.5;
const FOLDS: readonly number[] = [1, 2, 4, 6];

const SQUARE: Pt[] = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
const HEXAGON: Pt[] = Array.from({ length: 6 }, (_, i): Pt => [
  Math.cos((i * Math.PI) / 3),
  Math.sin((i * Math.PI) / 3),
]);

const FOLD_NAMES: Record<FoldK, string> = { 1: 'Half fold', 2: 'Quarter fold', 4: 'Eighth fold', 6: 'Snowflake fold' };

export function foldName(k: FoldK): string {
  return FOLD_NAMES[k];
}

export function paperOutline(k: FoldK): Pt[] {
  return k === 6 ? HEXAGON : SQUARE;
}

const angleOf = ([x, y]: Pt) => {
  const a = Math.atan2(y, x);
  return a < 0 ? a + 2 * Math.PI : a;
};

// Where a ray from the origin at angle `a` leaves a convex, origin-centered polygon.
function rayExit(a: number, poly: Pt[]): Pt {
  const dx = Math.cos(a), dy = Math.sin(a);
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i]!;
    const [x2, y2] = poly[(i + 1) % poly.length]!;
    const ex = x2 - x1, ey = y2 - y1;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-12) continue;
    const t = (x1 * ey - y1 * ex) / den; // distance along the ray
    const u = (x1 * dy - y1 * dx) / den; // position along the edge
    if (t > 0 && u >= -1e-9 && u <= 1 + 1e-9) best = Math.min(best, t);
  }
  return [dx * best, dy * best];
}

export function wedgePolygon(k: FoldK): Pt[] {
  const outline = paperOutline(k);
  const end = Math.PI / k;
  const corners = outline
    .filter((p) => angleOf(p) > 1e-9 && angleOf(p) < end - 1e-9)
    .sort((a, b) => angleOf(a) - angleOf(b));
  return [[0, 0], rayExit(0, outline), ...corners, rayExit(end, outline)];
}

export function foldPoint([x, y]: Pt, k: FoldK): Pt {
  const sector = (2 * Math.PI) / k;
  let a = angleOf([x, y]) % sector;
  if (a > sector / 2) a = sector - a;
  const r = Math.hypot(x, y);
  return [r * Math.cos(a), r * Math.sin(a)];
}

export function pointInPolygon([x, y]: Pt, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function insidePaper(p: Pt, k: FoldK): boolean {
  return pointInPolygon(p, paperOutline(k));
}

type FlatCut = { xs: Float64Array; ys: Float64Array; minX: number; maxX: number; minY: number; maxY: number };

function flatten(c: Pt[]): FlatCut {
  const xs = Float64Array.from(c, (p) => p[0]);
  const ys = Float64Array.from(c, (p) => p[1]);
  return { xs, ys, minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

// Same even-odd test as pointInPolygon, allocation-free with a bbox reject (hot loop).
function inFlat(x: number, y: number, c: FlatCut): boolean {
  if (x < c.minX || x > c.maxX || y < c.minY || y > c.maxY) return false;
  const { xs, ys } = c;
  let inside = false;
  for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
    const yi = ys[i]!, yj = ys[j]!;
    if (yi > y !== yj > y && x < ((xs[j]! - xs[i]!) * (y - yi)) / (yj - yi) + xs[i]!) inside = !inside;
  }
  return inside;
}

const HALF_SQRT3 = Math.sqrt(3) / 2;

/** 1 = pixel center lies on the paper and was cut away. Row 0 is the top. */
export function removedMask(f: Flake, size: number): Uint8Array {
  const out = new Uint8Array(size * size);
  if (f.cuts.length === 0) return out;
  const cuts = f.cuts.map(flatten);
  const sector = (2 * Math.PI) / f.k;
  for (let j = 0; j < size; j++) {
    const y = 1 - (2 * j + 1) / size;
    for (let i = 0; i < size; i++) {
      const x = -1 + (2 * i + 1) / size;
      // pixel centers always lie inside the square; the hexagon needs a check
      if (f.k === 6 && (Math.abs(y) > HALF_SQRT3 || 2 * HALF_SQRT3 * Math.abs(x) + Math.abs(y) > 2 * HALF_SQRT3)) continue;
      let a = Math.atan2(y, x);
      if (a < 0) a += 2 * Math.PI;
      a %= sector;
      if (a > sector / 2) a = sector - a;
      const r = Math.hypot(x, y);
      const qx = r * Math.cos(a), qy = r * Math.sin(a);
      for (const c of cuts) {
        if (inFlat(qx, qy, c)) {
          out[j * size + i] = 1;
          break;
        }
      }
    }
  }
  return out;
}

function segDist([px, py]: Pt, [ax, ay]: Pt, [bx, by]: Pt): number {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function rdp(pts: Pt[], tol: number): Pt[] {
  if (pts.length < 3) return pts;
  const a = pts[0]!, b = pts[pts.length - 1]!;
  let idx = 0, max = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = segDist(pts[i]!, a, b);
    if (d > max) {
      max = d;
      idx = i;
    }
  }
  if (max <= tol) return [a, b];
  return [...rdp(pts.slice(0, idx + 1), tol).slice(0, -1), ...rdp(pts.slice(idx), tol)];
}

export function simplify(points: Pt[], tolerance: number): Pt[] {
  const s = rdp(points, tolerance);
  if (s.length <= MAX_POINTS) return s;
  return Array.from({ length: MAX_POINTS }, (_, i) => s[Math.round((i * (s.length - 1)) / (MAX_POINTS - 1))]!);
}

const isCoord = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= COORD_LIMIT;

function readPoint(v: unknown): Pt | null {
  if (!Array.isArray(v) || v.length !== 2) return null;
  const [x, y]: unknown[] = v;
  return isCoord(x) && isCoord(y) ? [x, y] : null;
}

function readFold(v: unknown): FoldK | null {
  if (v === 1 || v === 2 || v === 4 || v === 6) return v;
  return null;
}

/** Trust boundary: returns a clean copy of a well-formed flake, or null. */
export function validateFlake(x: unknown): Flake | null {
  if (typeof x !== 'object' || x === null) return null;
  const k = readFold('k' in x ? x.k : undefined);
  const cuts = 'cuts' in x ? x.cuts : undefined;
  if (k === null || !FOLDS.includes(k) || !Array.isArray(cuts) || cuts.length > MAX_CUTS) return null;
  const clean: Pt[][] = [];
  for (const c of cuts) {
    if (!Array.isArray(c) || c.length < 3 || c.length > MAX_POINTS) return null;
    const pts = c.map(readPoint);
    if (pts.some((p) => p === null)) return null;
    clean.push(pts.filter((p): p is Pt => p !== null));
  }
  return { k, cuts: clean };
}
