import { useEffect, useId, useState } from 'react';
import { pastPaperEdges } from '../../shared/cut';
import { copiesOf, paperOutline, wedgePolygon, type Copy, type Flake } from '../../shared/geometry';

type Props = {
  flake: Flake;
  animateUnfold?: boolean;
  className?: string;
  label?: string;
};

const pointsOf = (pts: readonly (readonly number[])[]) => pts.map((p) => p.join(',')).join(' ');
const attrOf = (c: Copy) => `translate(${c.tx} 0) rotate(${c.rot}) scale(${c.sx} ${c.sy})`;
const cssOf = (c: Copy) => `translate(${c.tx}px, 0px) rotate(${c.rot}deg) scale(${c.sx}, ${c.sy})`;
const FOLDED = 'translate(0px, 0px) rotate(0deg) scale(1, 1)';
/** How long the unfold's zoom-out takes (the copies' transition is 650ms plus their stagger). */
const UNFOLD_MS = 760;
/** The cutting screen's margin around the folded piece (Paper's PAD), so an unfold starts in the same frame. */
const FRAME_PAD = 0.16;

/** Grow the wedge ~1% about its center so neighboring copies overlap a hair (no fold hairlines). */
function clipPoints(flake: Flake): string {
  const w = wedgePolygon(flake.k);
  const cx = w.reduce((s, p) => s + p[0], 0) / w.length;
  const cy = w.reduce((s, p) => s + p[1], 0) / w.length;
  return pointsOf(w.map(([x, y]) => [cx + (x - cx) * 1.012, cy + (y - cy) * 1.012]));
}


/**
 * Every cut of `flake`, clipped to the folded wedge (paper only exists there) and copied around the
 * fold's symmetry: exactly the region the unfolded paper loses. Use inside a mask or as a filled shape.
 */
export const CutCopies = ({ flake, uid, fill }: { flake: Flake; uid: string; fill: string }) => (
  <>
    <clipPath id={`cc${uid}`} clipPathUnits="userSpaceOnUse">
      <polygon points={clipPoints(flake)} />
    </clipPath>
    {copiesOf(flake.k).map((cp, i) => (
      <g key={i} transform={attrOf(cp)} clipPath={`url(#cc${uid})`}>
        {flake.cuts.map((c, j) => (
          // a hair of stroke: two cuts that share an edge leave no sliver of paper between them
          <polygon
            key={j}
            points={pointsOf(pastPaperEdges(c, flake.k))}
            fill={fill}
            fillRule="evenodd"
            stroke={fill}
            strokeWidth="0.01"
            strokeLinejoin="round"
          />
        ))}
      </g>
    ))}
  </>
);

/** Graph paper: a fine grid (8 squares per paper half-width, a darker line every 4), in paper units. */
export const GraphPaper = ({ id }: { id: string }) => (
  <pattern id={id} patternUnits="userSpaceOnUse" width="0.5" height="0.5">
    <rect width="0.5" height="0.5" fill="var(--paper)" />
    <path
      d="M0.125 0V0.5M0.25 0V0.5M0.375 0V0.5M0 0.125H0.5M0 0.25H0.5M0 0.375H0.5"
      stroke="var(--grid)"
      strokeWidth="0.005"
      fill="none"
    />
    <path d="M0 0V0.5M0 0H0.5" stroke="var(--grid-major)" strokeWidth="0.008" fill="none" />
  </pattern>
);

/** A mask that is white on the unfolded paper and black where it was cut away. */
export const PaperMask = ({ flake, id, shift }: { flake: Flake; id: string; shift?: [number, number] }) => (
  <mask id={id} maskUnits="userSpaceOnUse" x="-2" y="-2" width="4" height="4">
    {/* `shift` slides the whole sheet: its outline and its cuts move together */}
    <g transform={shift ? `translate(${shift[0]} ${shift[1]})` : undefined}>
      <polygon points={pointsOf(paperOutline(flake.k))} fill="white" />
      <CutCopies flake={flake} uid={id} fill="black" />
    </g>
  </mask>
);

/** The unfolded cut-out: the cut wedge placed once per copy of the fold's symmetry. */
export const FlakeView = ({ flake, animateUnfold = false, className, label }: Props) => {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  // folded → opening (2k fanned copies, seams invisible in motion) → done (one seamless sheet)
  const [phase, setPhase] = useState<'folded' | 'opening' | 'done'>(animateUnfold ? 'folded' : 'done');

  useEffect(() => {
    if (!animateUnfold) return;
    // two frames so the folded start state paints before the transition begins
    let r2 = 0;
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => setPhase((p) => (p === 'folded' ? 'opening' : p))); // never undo a finished unfold (hidden tabs fire the timer first)
    });
    const t = setTimeout(() => setPhase('done'), 700 + 30 * copiesOf(flake.k).length);
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
      clearTimeout(t);
    };
  }, [animateUnfold, flake.k]);

  // the view starts framed on the folded piece exactly as the cutting screen shows it, and eases out to
  // the whole sheet as the copies fan open, so pressing Unfold never snaps the paper to a new size
  const [zoom, setZoom] = useState(() =>
    animateUnfold && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1
  );
  useEffect(() => {
    if (!animateUnfold || zoom === 1) return;
    let raf = 0,
      t0 = 0;
    const tick = (now: number) => {
      t0 ||= now;
      const v = Math.min(1, (now - t0) / UNFOLD_MS);
      setZoom(v);
      if (v < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const end = setTimeout(() => setZoom(1), UNFOLD_MS + 200); // frames pause in hidden tabs
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(end);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per unfold; zoom only gates the start
  }, [animateUnfold]);
  const w0 = wedgePolygon(flake.k);
  const [fx0, fx1] = [Math.min(...w0.map((p) => p[0])) - FRAME_PAD, Math.max(...w0.map((p) => p[0])) + FRAME_PAD];
  const [fy0, fy1] = [Math.min(...w0.map((p) => p[1])) - FRAME_PAD, Math.max(...w0.map((p) => p[1])) + FRAME_PAD];
  const ez = 1 - (1 - zoom) ** 4; // the copies' own curve: fast out, long settle
  const mix = (a: number, b: number) => a + (b - a) * ez;
  const viewBox = `${mix(fx0, -1)} ${mix(-fy1, -1)} ${mix(fx1 - fx0, 2)} ${mix(fy1 - fy0, 2)}`;

  const copies = copiesOf(flake.k);
  const wedge = pointsOf(wedgePolygon(flake.k));

  if (phase === 'done') {
    return (
      <svg viewBox={viewBox} className={className} role="img" aria-label={label ?? 'Paper cut-out'}>
        <defs>
          <PaperMask flake={flake} id={`s${id}`} />
          <GraphPaper id={`gp${id}`} />
        </defs>
        <g transform="scale(1,-1)" className="paper-shadow">
          <polygon points={pointsOf(paperOutline(flake.k))} fill={`url(#gp${id})`} mask={`url(#s${id})`} />
        </g>
      </svg>
    );
  }

  return (
    <svg viewBox={viewBox} className={className} role="img" aria-label={label ?? 'Paper cut-out'}>
      <defs>
        <GraphPaper id={`gp${id}`} />
        <mask id={`m${id}`} maskUnits="userSpaceOnUse" x="-2" y="-2" width="4" height="4">
          <rect x="-2" y="-2" width="4" height="4" fill="white" />
          {/* cuts reach past the paper's edges, so they cover each copy's seam stroke (below) there */}
          {flake.cuts.map((c, i) => (
            <polygon
              key={i}
              points={pointsOf(pastPaperEdges(c, flake.k))}
              fill="black"
              fillRule="evenodd"
              stroke="black"
              strokeWidth="0.01"
              strokeLinejoin="round"
            />
          ))}
        </mask>
        <polygon
          id={`w${id}`}
          points={wedge}
          mask={`url(#m${id})`}
          stroke="var(--paper)"
          strokeWidth="0.006"
          strokeLinejoin="round"
        />
      </defs>
      <g transform="scale(1,-1)" fill={`url(#gp${id})`} className="paper-shadow">
        {copies.map((cp, i) => (
          <use
            key={i}
            href={`#w${id}`}
            className="fold-copy"
            style={{
              transform: phase === 'opening' ? cssOf(cp) : FOLDED,
              transitionDelay: `${i * 30}ms`,
            }}
          />
        ))}
      </g>
    </svg>
  );
};
