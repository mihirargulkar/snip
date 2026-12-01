import { useId, useRef, useState, type PointerEvent } from 'react';
import { COORD_LIMIT, foldEdges, pointInPolygon, polygonArea, simplify, wedgePolygon, type FoldK, type Pt } from '../../shared/geometry';

type Props = {
  k: FoldK;
  cuts: Pt[][];
  onCut: (cut: Pt[]) => void;
  disabled: boolean;
  hint: boolean;
  /** Target cuts to show as a dashed guide on the folded paper (after the first unfold). */
  guide?: Pt[][] | undefined;
};

const PAD = 0.16;
const MIN_EXTENT = 0.03; // a tap or tiny scribble is not a cut
const pointsOf = (pts: Pt[]) => pts.map((p) => p.join(',')).join(' ');
const clamp = (v: number) => Math.max(-COORD_LIMIT, Math.min(COORD_LIMIT, v));

/** The folded wedge. Drag a closed shape over it: whatever paper is inside gets snipped. */
export const Paper = ({ k, cuts, onCut, disabled, hint, guide }: Props) => {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const svgRef = useRef<SVGSVGElement>(null);
  const [trail, setTrail] = useState<Pt[] | null>(null);
  const [showHint, setShowHint] = useState(hint);
  const [burst, setBurst] = useState<{ at: Pt; key: number } | null>(null);

  const wedge = wedgePolygon(k);
  const xs = wedge.map((p) => p[0]), ys = wedge.map((p) => p[1]);
  const minX = Math.min(...xs) - PAD, maxX = Math.max(...xs) + PAD;
  const minY = Math.min(...ys) - PAD, maxY = Math.max(...ys) + PAD;
  // SVG y runs down; the inner group flips to math coords (y up)
  const viewBox = `${minX} ${-maxY} ${maxX - minX} ${maxY - minY}`;

  const toMath = (e: PointerEvent): Pt | null => {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    return [clamp(p.x), clamp(-p.y)];
  };

  // The live trail lives in a ref: pointer events can outrun React renders.
  const trailRef = useRef<Pt[] | null>(null);

  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    setShowHint(false);
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toMath(e);
    trailRef.current = p ? [p] : null;
    setTrail(trailRef.current);
  };

  const move = (e: PointerEvent<SVGSVGElement>) => {
    const t = trailRef.current;
    const p = toMath(e);
    if (!t || !p) return;
    const last = t[t.length - 1]!;
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) <= 0.006) return;
    trailRef.current = [...t, p];
    setTrail(trailRef.current);
  };

  const up = () => {
    const t = trailRef.current;
    trailRef.current = null;
    setTrail(null);
    if (!t) return;
    const cut = simplify(t, 0.008);
    const w = Math.max(...cut.map((p) => p[0])) - Math.min(...cut.map((p) => p[0]));
    const h = Math.max(...cut.map((p) => p[1])) - Math.min(...cut.map((p) => p[1]));
    if (cut.length >= 3 && Math.max(w, h) >= MIN_EXTENT && Math.abs(polygonArea(cut)) >= 0.002) {
      onCut(cut);
      setBurst({ at: t[t.length - 1]!, key: Date.now() });
    }
  };

  const edges = foldEdges(k);
  // First-time hint: a V notch crossing the middle of the first fold edge, pointing into the paper.
  const [e0, e1] = edges[0]!;
  const mid: Pt = [(e0[0] + e1[0]) / 2, (e0[1] + e1[1]) / 2];
  const len = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]);
  const t: Pt = [(e1[0] - e0[0]) / len, (e1[1] - e0[1]) / len];
  const inward = pointInPolygon([mid[0] - t[1] * 0.05, mid[1] + t[0] * 0.05], wedge) ? 1 : -1;
  const n: Pt = [-t[1] * inward, t[0] * inward];
  const hp = (s: number, d: number): string => `${mid[0] + t[0] * s + n[0] * d} ${mid[1] + t[1] * s + n[1] * d}`;
  const hintPath = `M ${hp(0.16, -0.1)} L ${hp(0, 0.22)} L ${hp(-0.16, -0.1)}`;

  return (
    <svg
      ref={svgRef}
      viewBox={viewBox}
      className="h-full w-full touch-none select-none"
      style={{ cursor: disabled ? 'not-allowed' : 'crosshair' }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => { trailRef.current = null; setTrail(null); }}
      role="application"
      aria-label="Folded paper. Drag a shape over it to cut."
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
        {/* fold edges: everything on the paper mirrors across these */}
        <g stroke="var(--miss)" strokeWidth="0.008" strokeDasharray="0.03 0.025" opacity="0.8">
          {edges.map(([p, q], i) => (
            <line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} />
          ))}
        </g>
        {cuts.map((c, i) => (
          <polygon
            key={i}
            points={pointsOf(c)}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="0.008"
            strokeDasharray="0.02 0.015"
            opacity="0.7"
          />
        ))}
        {trail && trail.length > 1 && (
          <polygon points={pointsOf(trail)} fill="var(--accent)" fillOpacity="0.18" stroke="var(--accent)" strokeWidth="0.012" strokeLinejoin="round" />
        )}
        {guide && (
          <g clipPath={`url(#g${id})`} pointerEvents="none">
            {guide.map((c, i) => (
              <polygon
                key={i}
                points={pointsOf(c)}
                fill="var(--miss)"
                fillOpacity="0.16"
                stroke="var(--miss)"
                strokeWidth="0.012"
                strokeDasharray="0.03 0.02"
              />
            ))}
          </g>
        )}
        {burst && (
          <g key={burst.key} className="snip-burst" pointerEvents="none" stroke="var(--accent)" strokeWidth="0.012" strokeLinecap="round">
            {Array.from({ length: 8 }, (_, i) => {
              const a = (i * Math.PI) / 4;
              const [x, y] = burst.at;
              return <line key={i} x1={x + Math.cos(a) * 0.03} y1={y + Math.sin(a) * 0.03} x2={x + Math.cos(a) * 0.07} y2={y + Math.sin(a) * 0.07} />;
            })}
          </g>
        )}
        {showHint && (
          <g pointerEvents="none">
            <path
              id={`h${id}`}
              d={hintPath}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="0.01"
              strokeDasharray="0.03 0.02"
            />
            <circle r="0.035" fill="var(--accent)">
              <animateMotion dur="1.8s" repeatCount="indefinite" rotate="auto">
                <mpath href={`#h${id}`} />
              </animateMotion>
            </circle>
          </g>
        )}
      </g>
    </svg>
  );
};
