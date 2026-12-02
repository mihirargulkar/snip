import { useId, useRef, useState, type PointerEvent } from 'react';
import { GraphPaper } from './FlakeView';
import { CLOSE_RADIUS, hitCorner, type CornerRef } from '../../shared/cut';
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
  cuts: Pt[][];
  /** Corners of the outlines behind each cut (dots you can drag). */
  corners: Pt[][];
  /** A closed outline waiting for the player to pick the side to keep. */
  closing: Pt[] | null;
  /** Corners tapped so far for the cut in progress. */
  draft: Pt[];
  onCorner: (p: Pt) => void;
  /** Drag an existing corner (of the outline in progress or a snipped cut) to adjust it. */
  onMoveCorner: (ref: CornerRef, p: Pt) => void;
  disabled: boolean;
  /** Bump to play the snip sparkle at the last cut's first corner. */
  snipKey?: number;
};

const PAD = 0.16;
const pointsOf = (pts: Pt[]) => pts.map((p) => p.join(',')).join(' ');
const clamp = (v: number) => Math.max(-COORD_LIMIT, Math.min(COORD_LIMIT, v));

/** The folded paper. Tap corners to outline a piece; the tinted area falls away when you snip. */
export const Paper = ({
  k,
  cuts,
  corners,
  closing,
  draft,
  onCorner,
  onMoveCorner,
  disabled,
  snipKey = 0,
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
  const dot = unit * 0.018;

  const toMath = (e: PointerEvent): Pt | null => {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    return [clamp(p.x), clamp(-p.y)];
  };

  // Press on an existing corner to drag it; a press that doesn't move is a tap.
  const drag = useRef<{ ref: CornerRef; start: Pt; moved: boolean } | null>(
    null
  );

  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    const p = toMath(e);
    const ref = p && !closing && hitCorner(corners, draft, p, unit * 0.045);
    if (!p || !ref) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { ref, start: p, moved: false };
  };

  const move = (e: PointerEvent<SVGSVGElement>) => {
    const p = toMath(e);
    setHover(p);
    const d = drag.current;
    if (!d || !p) return;
    if (
      !d.moved &&
      Math.hypot(p[0] - d.start[0], p[1] - d.start[1]) < unit * 0.012
    )
      return;
    d.moved = true;
    onMoveCorner(d.ref, p);
  };

  const up = (e: PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    const p = toMath(e);
    const d = drag.current;
    drag.current = null;
    if (!p) return;
    if (d) {
      // a tap on the outline's first dot closes it (at the dot: the ring is wider than the close
      // radius, so passing the raw tap could add a stray corner instead); other corner taps do nothing
      const first = draft[0];
      if (!d.moved && d.ref.cut === null && d.ref.index === 0 && first)
        onCorner(first);
      return;
    }
    onCorner(p);
  };

  const first = draft[0];
  const last = draft[draft.length - 1];
  const canClose = draft.length >= 3;
  const nearFirst = !!(
    first &&
    hover &&
    canClose &&
    Math.hypot(hover[0] - first[0], hover[1] - first[1]) <= CLOSE_RADIUS
  );
  const edges = foldEdges(k);
  const cx = wedge.reduce((t, p) => t + p[0], 0) / wedge.length;
  const cy = wedge.reduce((t, p) => t + p[1], 0) / wedge.length;
  const lastCut = corners[corners.length - 1];

  return (
    <svg
      ref={svgRef}
      viewBox={viewBox}
      className="h-full w-full touch-none select-none"
      style={{ cursor: disabled ? 'not-allowed' : 'crosshair' }}
      onPointerDown={down}
      onPointerUp={up}
      onPointerMove={move}
      onPointerLeave={() => setHover(null)}
      onPointerCancel={() => (drag.current = null)}
      role="application"
      aria-label="Folded paper. Tap corners to outline a piece to cut out, then tap the first corner to snip. Drag any corner to adjust it."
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
        <clipPath id={`fc${id}`} clipPathUnits="userSpaceOnUse">
          <polygon points={pointsOf(wedge)} />
        </clipPath>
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
        {/* the fold side: a soft band inside the paper, then the fold line itself.
            Everything you cut mirrors across these; this is the side the paper opens along. */}
        <g clipPath={`url(#fc${id})`} pointerEvents="none">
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
        {/* the cut in progress: the tinted part is what falls away */}
        {draft.length >= 2 && (
          <polygon
            points={pointsOf(hover && !nearFirst ? [...draft, hover] : draft)}
            fill="var(--accent)"
            fillOpacity="0.22"
            stroke="none"
            pointerEvents="none"
          />
        )}
        {draft.length >= 1 && (
          <polyline
            points={pointsOf(draft)}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
            strokeLinecap="round"
            pointerEvents="none"
          />
        )}
        {last && hover && (
          <line
            x1={last[0]}
            y1={last[1]}
            x2={nearFirst && first ? first[0] : hover[0]}
            y2={nearFirst && first ? first[1] : hover[1]}
            stroke="var(--accent)"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
            strokeDasharray="5 4"
            strokeLinecap="round"
            pointerEvents="none"
          />
        )}
        {/* a closed outline: preview which side falls away (dimmed) from where the pointer is */}
        {closing && (
          <g pointerEvents="none">
            <g clipPath={`url(#w${id})`}>
              {hover && pointInPolygon(hover, closing) ? (
                <path
                  d={`M ${minX} ${minY} H ${maxX} V ${maxY} H ${minX} Z M ${pointsOf(closing).replaceAll(' ', ' L ')} Z`}
                  fill="#000"
                  fillOpacity="0.38"
                  fillRule="evenodd"
                />
              ) : (
                <polygon
                  points={pointsOf(closing)}
                  fill="#000"
                  fillOpacity={hover ? 0.38 : 0}
                />
              )}
            </g>
            {/* the closed outline stays solid so it's clear what you're choosing a side of */}
            <polygon
              points={pointsOf(closing)}
              fill="var(--accent)"
              fillOpacity="0.14"
              stroke="var(--accent)"
              strokeWidth="2.5"
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
            />
          </g>
        )}
        {/* snipped cuts keep their corners: drag one to adjust the cut */}
        {corners.map((c, ci) =>
          c.map((p, i) => (
            <circle
              key={`${ci}-${i}`}
              cx={p[0]}
              cy={p[1]}
              r={dot * 0.85}
              fill="var(--paper)"
              stroke="var(--accent)"
              strokeWidth={dot * 0.45}
              pointerEvents="none"
            />
          ))
        )}
        {draft.map((p, i) => (
          <circle
            key={i}
            cx={p[0]}
            cy={p[1]}
            r={i === 0 ? dot * 1.4 : dot}
            fill="var(--accent)"
            stroke="#0e1a2b"
            strokeWidth={dot * 0.35}
            pointerEvents="none"
          />
        ))}
        {first && canClose && (
          <circle
            cx={first[0]}
            cy={first[1]}
            r={dot * 2.6}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={dot * 0.4}
            className="pulse-ring"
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
