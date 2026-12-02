import { useId, useRef, useState, type PointerEvent } from 'react';
import { GraphPaper } from './FlakeView';
import { snip } from '../../shared/scissors';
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
  disabled: boolean;
  /** Bump to play the snip sparkle where the last piece fell away. */
  snipKey?: number;
  /** Show this piece of a split as kept even without a pointer over it (the tutorial). */
  keepHint?: 0 | 1;
};

const PAD = 0.16;
const pointsOf = (pts: Pt[]) => pts.map((p) => p.join(',')).join(' ');
const clamp = (v: number) => Math.max(-COORD_LIMIT, Math.min(COORD_LIMIT, v));

/** A small pair of scissors pointing along `deg`, drawn at the scissor tip. */
const Scissors = ({ at, deg, size }: { at: Pt; deg: number; size: number }) => (
  <g
    transform={`translate(${at[0]} ${at[1]}) rotate(${deg}) scale(${size})`}
    pointerEvents="none"
  >
    <g stroke="#121213" strokeWidth="0.09" strokeLinecap="round" fill="none">
      <path d="M0 0 L-0.9 -0.32" />
      <path d="M0 0 L-0.9 0.32" />
    </g>
    <circle
      cx="-1.12"
      cy="-0.4"
      r="0.24"
      fill="none"
      stroke="var(--accent)"
      strokeWidth="0.11"
    />
    <circle
      cx="-1.12"
      cy="0.4"
      r="0.24"
      fill="none"
      stroke="var(--accent)"
      strokeWidth="0.11"
    />
    <circle cx="-0.55" cy="0" r="0.07" fill="var(--accent)" />
  </g>
);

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
  disabled,
  snipKey = 0,
  keepHint,
}: Props) => {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<Pt | null>(null);

  const wedge = wedgePolygon(k);
  const xs = wedge.map((p) => p[0]),
    ys = wedge.map((p) => p[1]);
  const minX = Math.min(...xs) - PAD,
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

  // a press and its release make one snip, so you can tap a point or drag the scissors to it
  const up = (e: PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    const p = toMath(e);
    if (p) onTap(p);
  };

  // where the next tap would put the scissors (snapped), for the preview
  const next = !split && hover && !disabled ? snip(path, hover, k) : null;
  const target =
    next && next.path !== path ? next.path[next.path.length - 1] : null;
  const tip = path[path.length - 1];
  const prev = path[path.length - 2];
  const dirFrom =
    target && tip ? [tip, target] : prev && tip ? [prev, tip] : null;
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
      style={{ cursor: disabled ? 'not-allowed' : 'crosshair' }}
      onPointerUp={up}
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
              points={pointsOf(c)}
              fill="black"
              fillRule="evenodd"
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
        {split && (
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
            points={pointsOf(path)}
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
        {path.map((p, i) => (
          <circle
            key={i}
            cx={p[0]}
            cy={p[1]}
            r={i === 0 ? dot * 1.1 : dot * 0.8}
            fill="var(--accent)"
            stroke="#121213"
            strokeWidth={dot * 0.3}
            pointerEvents="none"
          />
        ))}
        {tip && !split && (
          <Scissors at={tip} deg={tipDeg} size={unit * 0.075} />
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
