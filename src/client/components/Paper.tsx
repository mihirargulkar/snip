import { useId, useRef, useState, type PointerEvent } from 'react';
import { CLOSE_RADIUS } from '../../shared/cut';
import { COORD_LIMIT, foldEdges, wedgePolygon, type FoldK, type Pt } from '../../shared/geometry';

type Props = {
  k: FoldK;
  cuts: Pt[][];
  /** Corners tapped so far for the cut in progress. */
  draft: Pt[];
  onCorner: (p: Pt) => void;
  disabled: boolean;
  /** Target cuts to show as a dashed guide on the folded paper (after the first unfold). */
  guide?: Pt[][] | undefined;
  /** Bump to play the snip sparkle at the last cut's first corner. */
  snipKey?: number;
};

const PAD = 0.16;
const pointsOf = (pts: Pt[]) => pts.map((p) => p.join(',')).join(' ');
const clamp = (v: number) => Math.max(-COORD_LIMIT, Math.min(COORD_LIMIT, v));

/** The folded paper. Tap corners to outline a piece; the tinted area falls away when you snip. */
export const Paper = ({ k, cuts, draft, onCorner, disabled, guide, snipKey = 0 }: Props) => {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<Pt | null>(null);

  const wedge = wedgePolygon(k);
  const xs = wedge.map((p) => p[0]), ys = wedge.map((p) => p[1]);
  const minX = Math.min(...xs) - PAD, maxX = Math.max(...xs) + PAD;
  const minY = Math.min(...ys) - PAD, maxY = Math.max(...ys) + PAD;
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

  const up = (e: PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    const p = toMath(e);
    if (p) onCorner(p);
  };

  const first = draft[0];
  const last = draft[draft.length - 1];
  const canClose = draft.length >= 3;
  const nearFirst = !!(first && hover && canClose && Math.hypot(hover[0] - first[0], hover[1] - first[1]) <= CLOSE_RADIUS);
  const edges = foldEdges(k);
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
      aria-label="Folded paper. Tap corners to outline a piece to cut out, then tap the first corner to snip."
    >
      <defs>
        <clipPath id={`g${id}`} clipPathUnits="userSpaceOnUse">
          <polygon points={pointsOf(wedge)} />
        </clipPath>
        <mask id={`m${id}`} maskUnits="userSpaceOnUse" x="-2" y="-2" width="4" height="4">
          <rect x="-2" y="-2" width="4" height="4" fill="white" />
          {cuts.map((c, i) => (
            <polygon key={i} points={pointsOf(c)} fill="black" fillRule="evenodd" />
          ))}
        </mask>
      </defs>
      <g transform="scale(1,-1)">
        <polygon points={pointsOf(wedge)} fill="var(--paper)" mask={`url(#m${id})`} className="paper-shadow" />
        {/* fold lines: everything you cut mirrors across these */}
        <g stroke="var(--miss)" strokeWidth={unit * 0.006} strokeDasharray={`${unit * 0.02} ${unit * 0.016}`} opacity="0.85">
          {edges.map(([p, q], i) => (
            <line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} />
          ))}
        </g>
        {guide && (
          <g clipPath={`url(#g${id})`} pointerEvents="none">
            {guide.map((c, i) => (
              <polygon
                key={i}
                points={pointsOf(c)}
                fill="var(--miss)"
                fillOpacity="0.16"
                stroke="var(--miss)"
                strokeWidth={unit * 0.007}
                strokeDasharray={`${unit * 0.02} ${unit * 0.014}`}
              />
            ))}
          </g>
        )}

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
          <polyline points={pointsOf(draft)} fill="none" stroke="var(--accent)" strokeWidth={unit * 0.008} strokeLinejoin="round" pointerEvents="none" />
        )}
        {last && hover && (
          <line
            x1={last[0]}
            y1={last[1]}
            x2={nearFirst && first ? first[0] : hover[0]}
            y2={nearFirst && first ? first[1] : hover[1]}
            stroke="var(--accent)"
            strokeWidth={unit * 0.006}
            strokeDasharray={`${unit * 0.016} ${unit * 0.012}`}
            pointerEvents="none"
          />
        )}
        {draft.map((p, i) => (
          <circle key={i} cx={p[0]} cy={p[1]} r={i === 0 ? dot * 1.4 : dot} fill="var(--accent)" stroke="#0e1a2b" strokeWidth={dot * 0.35} pointerEvents="none" />
        ))}
        {first && canClose && (
          <circle cx={first[0]} cy={first[1]} r={dot * 2.6} fill="none" stroke="var(--accent)" strokeWidth={dot * 0.4} className="pulse-ring" pointerEvents="none" />
        )}

        {snipKey > 0 && lastCut?.[0] && (
          <g key={snipKey} className="snip-burst" pointerEvents="none" stroke="var(--accent)" strokeWidth={unit * 0.007} strokeLinecap="round">
            {Array.from({ length: 8 }, (_, i) => {
              const a = (i * Math.PI) / 4;
              const [x, y] = lastCut[0]!;
              return <line key={i} x1={x + Math.cos(a) * unit * 0.02} y1={y + Math.sin(a) * unit * 0.02} x2={x + Math.cos(a) * unit * 0.045} y2={y + Math.sin(a) * unit * 0.045} />;
            })}
          </g>
        )}
      </g>
    </svg>
  );
};
