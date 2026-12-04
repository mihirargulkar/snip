import { useEffect, useId, useRef, useState, type PointerEvent } from 'react';
import { GraphPaper } from './FlakeView';
import { movePoint, snip } from '../../shared/scissors';
import { pastPaperEdges } from '../../shared/cut';
import {
  COORD_LIMIT,
  foldEdges,
  pointInPolygon,
  wedgePolygon,
  type FoldK,
  type Pt,
} from '../../shared/geometry';

type Props = {
  k: FoldK;
  /** Pieces already snipped away. */
  cuts: Pt[][];
  /** The scissors' path for the cut in progress (first point on an edge). */
  path: Pt[];
  /** A finished cut's two pieces, waiting for the player to tap the one to keep. */
  split: [Pt[], Pt[]] | null;
  onTap: (p: Pt) => void;
  /** Drag point i of the cut in progress to a new spot. */
  onMove?: (i: number, p: Pt) => void;
  /** No snips left: no next-snip preview, and the scissors rest dimmed. */
  out?: boolean;
  disabled: boolean;
  /** Bump to play the snip sparkle where the last piece fell away. */
  snipKey?: number;
  /** Show this piece of a split as kept even without a pointer over it (the tutorial). */
  keepHint?: 0 | 1;
  /** When this first turns true on fresh paper, a whole sheet folds in half to show where the fold is. */
  intro?: boolean;
  /** Hold the opening fold at its start (the whole sheet, flat) until this turns false, e.g. under the walkthrough. */
  introWait?: boolean;
};

const PAD = 0.16;
/** Holes are drawn a hair bigger, so two cuts that share an edge leave no sliver of paper between them. */
const SEAM = 0.01;
const pointsOf = (pts: Pt[]) => pts.map((p) => p.join(',')).join(' ');
const clamp = (v: number) => Math.max(-COORD_LIMIT, Math.min(COORD_LIMIT, v));

/** One blade and its finger ring, pivoting at the origin; the tip points along +x. */
const Blade = ({ open, flip }: { open: number; flip?: boolean }) => (
  <g transform={`${flip ? 'scale(1,-1) ' : ''}rotate(${open / 2})`}>
    <path d="M -0.1 -0.015 L 1 0 L 0.97 0.065 L -0.06 0.115 Z" fill="#2a2b2e" />
    <path
      d="M -0.02 -0.02 L -0.4 -0.26"
      stroke="#2a2b2e"
      strokeWidth="0.1"
      strokeLinecap="round"
    />
    <circle
      cx="-0.6"
      cy="-0.36"
      r="0.21"
      fill="var(--paper)"
      fillOpacity="0.5"
      stroke="var(--accent)"
      strokeWidth="0.1"
    />
  </g>
);

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Scissors whose blades meet at `at`, facing `deg`, opened `open` degrees. Turning is eased and always
 * takes the short way round.
 */
const Scissors = ({
  at,
  deg,
  open,
  size,
}: {
  at: Pt;
  deg: number;
  open: number;
  size: number;
}) => {
  const [shown, setShown] = useState(deg);
  let d = deg;
  while (d - shown > 180) d -= 360;
  while (d - shown < -180) d += 360;
  if (d !== shown) setShown(d);
  return (
    <g transform={`translate(${at[0]} ${at[1]})`} pointerEvents="none">
      <g
        style={{
          transform: `rotate(${shown}deg) scale(${size})`,
          transition: reducedMotion() ? undefined : 'transform 160ms ease-out',
        }}
      >
        <g transform="translate(-0.92 0)">
          <Blade open={open} />
          <Blade open={open} flip />
          <circle r="0.07" fill="#f3f2ef" stroke="#2a2b2e" strokeWidth="0.03" />
        </g>
      </g>
    </g>
  );
};

/** How long the scissors take to travel one snip. */
const GLIDE_MS = 300;
/** The opening fold: a beat flat, the left half folds over, then the view settles on the folded half. */
const INTRO_MS = 1700;
const smooth = (v: number) => {
  const c = Math.max(0, Math.min(1, v));
  return c * c * (3 - 2 * c);
};

/**
 * The folded paper, cut with scissors: start on an edge, tap or drag to the next grid point for each
 * straight snip, and the cut ends when the scissors reach an edge. Then tap the piece to keep.
 */
export const Paper = ({
  k,
  cuts,
  path,
  split,
  onTap,
  onMove,
  out = false,
  disabled,
  snipKey = 0,
  keepHint,
  intro = false,
  introWait = false,
}: Props) => {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<Pt | null>(null);
  // a point of the cut being dragged to a new spot (its index in the path)
  const [drag, setDrag] = useState<number | null>(null);

  // each new snip: the scissors travel from the old tip to the new point, chomping, line drawing in
  const [seen, setSeen] = useState(path.length);
  const [glide, setGlide] = useState<{ from: Pt; to: Pt } | null>(null);
  const [t, setT] = useState(1);
  if (path.length !== seen) {
    const grew =
      path.length === seen + 1 && path.length >= 2 && !reducedMotion();
    setSeen(path.length);
    setGlide(
      grew ? { from: path[path.length - 2]!, to: path[path.length - 1]! } : null
    );
    setT(grew ? 0 : 1);
  }
  useEffect(() => {
    if (!glide) return;
    let raf = 0,
      t0 = 0;
    const tick = (now: number) => {
      t0 ||= now;
      const k = Math.min(1, (now - t0) / GLIDE_MS);
      setT(k);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [glide]);
  const gliding = !!glide && t < 1;
  const e = 1 - (1 - t) ** 3;
  const tipNow: Pt | undefined =
    gliding && glide
      ? [
          glide.from[0] + (glide.to[0] - glide.from[0]) * e,
          glide.from[1] + (glide.to[1] - glide.from[1]) * e,
        ]
      : path[path.length - 1];
  const drawn = gliding && tipNow ? [...path.slice(0, -1), tipNow] : path;

  // the opening fold (half fold only): plays once, the first time `intro` is on and nothing is cut yet
  const [introAsked, setIntroAsked] = useState(false);
  const [introRun, setIntroRun] = useState(false);
  const [ip, setIp] = useState(1);
  if (intro && !introAsked) {
    setIntroAsked(true);
    if (k === 1 && !cuts.length && !path.length && !reducedMotion()) {
      setIntroRun(true);
      setIp(0);
    }
  }
  // armed at mount, so whatever covers the paper (the walkthrough) fades onto the flat sheet, not a jump to it
  useEffect(() => {
    if (!introRun || introWait) return;
    let raf = 0,
      t0 = 0;
    const tick = (now: number) => {
      t0 ||= now;
      const v = Math.min(1, (now - t0) / INTRO_MS);
      setIp(v);
      if (v < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    // frames pause in a hidden tab; the fold must never keep the paper locked
    const done = setTimeout(() => setIp(1), INTRO_MS + 150);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(done);
    };
  }, [introRun, introWait]);
  const opening = ip < 1;
  const foldP = smooth((ip - 0.12) / 0.5); // 0 flat → 1 folded over
  const zoomP = smooth((ip - 0.55) / 0.45); // 0 whole sheet in view → 1 the folded half
  const flapS = Math.cos(Math.PI * foldP); // the left half's width: 1 → 0 (edge-on) → −1 (lying on top)

  const wedge = wedgePolygon(k);
  const xs = wedge.map((p) => p[0]),
    ys = wedge.map((p) => p[1]);
  // while opening, the view starts on the whole sheet (the mirrored half too) and closes in
  const fromX = opening ? -Math.max(...xs) : Math.min(...xs);
  const minX = fromX + (Math.min(...xs) - fromX) * zoomP - PAD,
    maxX = Math.max(...xs) + PAD;
  const minY = Math.min(...ys) - PAD,
    maxY = Math.max(...ys) + PAD;
  // SVG y runs down; the inner group flips to math coords (y up)
  const viewBox = `${minX} ${-maxY} ${maxX - minX} ${maxY - minY}`;
  const unit = Math.max(maxX - minX, maxY - minY); // scale marks to the view
  const dot = unit * 0.016;

  const toMath = (e: PointerEvent): Pt | null => {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    return [clamp(p.x), clamp(-p.y)];
  };

  /** The point of the cut under the pointer, if any (generous, so a finger can grab it). */
  const pointAt = (p: Pt) => {
    let best: number | null = null,
      bestD = unit * 0.04;
    path.forEach((q, i) => {
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d < bestD) [best, bestD] = [i, d];
    });
    return best;
  };

  // pressing on a point of the cut picks it up to drag
  // only the press that started on the paper (main button, first finger) makes its release a snip
  const press = useRef<number | null>(null);
  const down = (e: PointerEvent<SVGSVGElement>) => {
    setDrag(null); // a new press never carries a pick-up over from a touch that was cancelled
    press.current = e.button === 0 && e.isPrimary ? e.pointerId : null;
    if (press.current === null) return;
    if (disabled || opening || !onMove || gliding) return;
    const p = toMath(e);
    const i = p ? pointAt(p) : null;
    if (i === null) return;
    setDrag(i);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  // a press and its release make one snip, so you can tap a point or drag the scissors to it;
  // a picked-up point released somewhere new moves there (released in place, it's just a tap)
  const up = (e: PointerEvent<SVGSVGElement>) => {
    const i = drag;
    setDrag(null);
    if (press.current !== e.pointerId) return;
    press.current = null;
    if (disabled || opening) return;
    const p = toMath(e);
    if (!p) return;
    if (i !== null && onMove) {
      const from = path[i]!;
      const moved = movePoint(path, i, p, k, cuts);
      const left = Math.hypot(p[0] - from[0], p[1] - from[1]) > unit * 0.04;
      if ((moved && moved.some((q, j) => q[0] !== path[j]![0] || q[1] !== path[j]![1])) || left)
        return onMove(i, p);
    }
    onTap(p);
  };
  // while dragging, the cut as it would be with the point moved
  const dragged =
    drag !== null && hover ? movePoint(path, drag, hover, k, cuts) : null;

  // where the next tap would put the scissors (snapped), for the preview
  const next =
    !split && hover && !disabled && !opening && drag === null && !out
      ? snip(path, hover, k, cuts)
      : null;
  const target =
    next && next.path !== path ? next.path[next.path.length - 1] : null;
  const tip = path[path.length - 1];
  const prev = path[path.length - 2];
  const dirFrom =
    gliding && glide
      ? [glide.from, glide.to]
      : target && tip
        ? [tip, target]
        : prev && tip
          ? [prev, tip]
          : null;
  const tipDeg = dirFrom
    ? (Math.atan2(
        dirFrom[1]![1] - dirFrom[0]![1],
        dirFrom[1]![0] - dirFrom[0]![0]
      ) *
        180) /
      Math.PI
    : 0;
  const keeping =
    (split && hover
      ? pointInPolygon(hover, split[0])
        ? 0
        : pointInPolygon(hover, split[1])
          ? 1
          : null
      : null) ?? (split ? (keepHint ?? null) : null);

  const edges = foldEdges(k);
  const cx = wedge.reduce((t, p) => t + p[0], 0) / wedge.length;
  const cy = wedge.reduce((t, p) => t + p[1], 0) / wedge.length;
  const lastCut = cuts[cuts.length - 1];

  return (
    <svg
      ref={svgRef}
      viewBox={viewBox}
      className="h-full w-full touch-none select-none"
      style={{
        // crosshair to cut; a hand to pick the piece to keep once a cut is done; grab a point to move it
        cursor: disabled
          ? 'not-allowed'
          : drag !== null
            ? 'grabbing'
            : hover && onMove && pointAt(hover) !== null
              ? 'grab'
              : split
                ? hover && (pointInPolygon(hover, split[0]) || pointInPolygon(hover, split[1]))
                  ? 'pointer'
                  : 'default'
                : out
                  ? 'not-allowed'
                  : 'crosshair',
      }}
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={() => setDrag(null)}
      onLostPointerCapture={() => setDrag(null)}
      onPointerMove={(e) => setHover(toMath(e))}
      onPointerLeave={() => setHover(null)}
      role="application"
      aria-label="Folded paper. Tap an edge to start the scissors, tap grid points to snip straight lines, and reach an edge to finish the cut. Then tap the piece to keep."
    >
      <defs>
        <GraphPaper id={`gp${id}`} />
        <clipPath id={`w${id}`} clipPathUnits="userSpaceOnUse">
          <polygon points={pointsOf(wedge)} />
        </clipPath>
        <mask
          id={`m${id}`}
          maskUnits="userSpaceOnUse"
          x="-2"
          y="-2"
          width="4"
          height="4"
        >
          <rect x="-2" y="-2" width="4" height="4" fill="white" />
          {cuts.map((c, i) => (
            <polygon
              key={i}
              points={pointsOf(pastPaperEdges(c, k))}
              fill="black"
              fillRule="evenodd"
              stroke="black"
              strokeWidth={SEAM}
              strokeLinejoin="round"
            />
          ))}
        </mask>
        <mask
          id={`mf${id}`}
          maskUnits="userSpaceOnUse"
          x="-2"
          y="-2"
          width="4"
          height="4"
        >
          <rect x="-2" y="-2" width="4" height="4" fill="white" />
          {cuts.slice(0, -1).map((c, i) => (
            <polygon
              key={i}
              points={pointsOf(pastPaperEdges(c, k))}
              fill="black"
              fillRule="evenodd"
              stroke="black"
              strokeWidth={SEAM}
              strokeLinejoin="round"
            />
          ))}
        </mask>
      </defs>
      {/* FOLD labels sit on the mat just outside each fold edge (unflipped, so the text reads) */}
      {edges.map(([p, q], i) => {
        const [mx, my] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
        const len = Math.hypot(dx, dy);
        let [nx, ny] = [-dy / len, dx / len];
        if ((cx - mx) * nx + (cy - my) * ny > 0) [nx, ny] = [-nx, -ny]; // point away from the paper
        let deg = (Math.atan2(-dy, dx) * 180) / Math.PI;
        if (deg >= 90) deg -= 180;
        if (deg < -90) deg += 180;
        const x = mx + nx * PAD * 0.5,
          y = -(my + ny * PAD * 0.5);
        return (
          <text
            key={i}
            x={x}
            y={y}
            transform={`rotate(${deg} ${x} ${y})`}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={unit * 0.034}
            fontWeight="800"
            letterSpacing={unit * 0.006}
            fill="rgb(255 255 255 / 0.8)"
            opacity={opening ? zoomP : 1}
            pointerEvents="none"
          >
            FOLD
          </text>
        );
      })}
      <g transform="scale(1,-1)">
        <polygon
          points={pointsOf(wedge)}
          fill={`url(#gp${id})`}
          mask={`url(#m${id})`}
          className="paper-shadow"
        />
        {opening && (
          // the left half of the sheet, hinged on the fold, swinging over onto the right half;
          // it darkens as it turns away from the light and lands as the folded paper's top layer
          <g transform={`scale(${flapS} 1)`} pointerEvents="none">
            <polygon
              points={pointsOf(wedge.map(([x, y]): Pt => [-x, y]))}
              fill={`url(#gp${id})`}
              className="paper-shadow"
            />
            <polygon
              points={pointsOf(wedge.map(([x, y]): Pt => [-x, y]))}
              fill="#000"
              opacity={0.22 * Math.sin(Math.PI * foldP)}
            />
          </g>
        )}
        {/* the fold side: a soft band inside the paper, then the fold line itself */}
        <g clipPath={`url(#w${id})`} pointerEvents="none">
          {edges.map(([p, q], i) => (
            <line
              key={i}
              x1={p[0]}
              y1={p[1]}
              x2={q[0]}
              y2={q[1]}
              stroke="var(--miss)"
              strokeWidth="22"
              strokeOpacity="0.16"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </g>
        <g
          stroke="var(--miss)"
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
          strokeDasharray="8 5"
          strokeLinecap="round"
        >
          {edges.map(([p, q], i) => (
            <line
              key={i}
              x1={p[0]}
              y1={p[1]}
              x2={q[0]}
              y2={q[1]}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </g>

        {/* a finished cut: the piece under your finger is the one you'd keep; the other dims */}
        {split && !gliding && drag === null && (
          <g clipPath={`url(#w${id})`} pointerEvents="none">
            {split.map((piece, i) => (
              <polygon
                key={i}
                points={pointsOf(piece)}
                fill={keeping === null ? 'var(--accent)' : '#000'}
                fillOpacity={
                  keeping === null
                    ? i === 0
                      ? 0.1
                      : 0.04
                    : keeping === i
                      ? 0
                      : 0.42
                }
              />
            ))}
          </g>
        )}

        {/* the scissors' path so far */}
        {path.length >= 2 && (
          <polyline
            points={pointsOf(dragged ?? drawn)}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
            strokeLinecap="round"
            pointerEvents="none"
          />
        )}
        {/* the next snip, previewed from the tip to the snapped grid point */}
        {tip && target && (
          <line
            x1={tip[0]}
            y1={tip[1]}
            x2={target[0]}
            y2={target[1]}
            stroke="var(--accent)"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
            strokeDasharray="5 4"
            strokeLinecap="round"
            pointerEvents="none"
          />
        )}
        {target && (
          // row and column guides through the snapped point, so you can see which intersection you'll hit
          // even when a finger or the scissors cover it
          <g
            clipPath={`url(#w${id})`}
            stroke="var(--accent)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
            opacity="0.45"
            pointerEvents="none"
          >
            <line x1={target[0]} y1={minY} x2={target[0]} y2={maxY} vectorEffect="non-scaling-stroke" />
            <line x1={minX} y1={target[1]} x2={maxX} y2={target[1]} vectorEffect="non-scaling-stroke" />
          </g>
        )}
        {target && (
          <circle
            cx={target[0]}
            cy={target[1]}
            r={dot * 1.15}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={dot * 0.35}
            pointerEvents="none"
          />
        )}
        {(dragged ?? (gliding ? path.slice(0, -1) : path)).map((p, i) => (
          <circle
            key={i}
            cx={p[0]}
            cy={p[1]}
            r={i === drag ? dot * 1.4 : i === 0 ? dot * 1.1 : dot * 0.8}
            fill="var(--accent)"
            stroke="#121213"
            strokeWidth={dot * 0.3}
            pointerEvents="none"
          />
        ))}
        {tipNow && (!split || gliding) && (
          // two quick chomps along a snip, resting slightly open between snips
          <g opacity={out && !gliding ? 0.4 : 1} className="transition-opacity duration-150">
            <Scissors
              at={tipNow}
              deg={tipDeg}
              open={gliding ? 26 * Math.abs(Math.sin(e * Math.PI * 2)) : out ? 0 : 12}
              size={unit * 0.075}
            />
          </g>
        )}

        {/* the piece you didn't keep falls away (masked by earlier cuts so it's only real paper) */}
        {snipKey > 0 && lastCut && !reducedMotion() && (
          <polygon
            key={`fall${snipKey}`}
            points={pointsOf(lastCut)}
            fill={`url(#gp${id})`}
            mask={`url(#mf${id})`}
            className="piece-fall"
            pointerEvents="none"
          />
        )}

        {snipKey > 0 && lastCut?.[0] && (
          <g
            key={snipKey}
            className="snip-burst"
            pointerEvents="none"
            stroke="var(--accent)"
            strokeWidth={unit * 0.007}
            strokeLinecap="round"
          >
            {Array.from({ length: 8 }, (_, i) => {
              const a = (i * Math.PI) / 4;
              const [x, y] = lastCut[0]!;
              return (
                <line
                  key={i}
                  x1={x + Math.cos(a) * unit * 0.02}
                  y1={y + Math.sin(a) * unit * 0.02}
                  x2={x + Math.cos(a) * unit * 0.045}
                  y2={y + Math.sin(a) * unit * 0.045}
                />
              );
            })}
          </g>
        )}
      </g>
    </svg>
  );
};
