import { useId, useMemo } from 'react';
import { copiesOf, wedgePolygon, type Copy, type Flake } from '../../shared/geometry';
import { bestShift, shiftToUnits } from '../../shared/score';
import { CutCopies, GraphPaper, PaperMask } from './FlakeView';

const attrOf = (c: Copy) => `translate(${c.tx} 0) rotate(${c.rot}) scale(${c.sx} ${c.sy})`;

/** The folded paper shrunk 3% about its center: clips away cut edges (and their whole stroke) that run along the paper's own edge. */
const insideClip = (f: Flake) => {
  const w = wedgePolygon(f.k);
  const cx = w.reduce((t, p) => t + p[0], 0) / w.length,
    cy = w.reduce((t, p) => t + p[1], 0) / w.length;
  return w.map(([x, y]) => `${cx + (x - cx) * 0.97},${cy + (y - cy) * 0.97}`).join(' ');
};

/** The target's outline: its cut edges through the paper, as a dashed line, copied around the fold. */
const TargetOutline = ({ flake, uid }: { flake: Flake; uid: string }) => (
  <>
    <clipPath id={`to${uid}`} clipPathUnits="userSpaceOnUse">
      <polygon points={insideClip(flake)} />
    </clipPath>
    {copiesOf(flake.k).map((cp, i) => (
      <g key={i} transform={attrOf(cp)} clipPath={`url(#to${uid})`}>
        {flake.cuts.map((c, j) => (
          <polygon
            key={j}
            points={c.map((p) => p.join(',')).join(' ')}
            fill="none"
            stroke="#121213"
            strokeOpacity="0.85"
            strokeWidth="1.6"
            strokeDasharray="5 4"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
    ))}
  </>
);

/**
 * Your unfolded cut-out with the differences from the target drawn as crisp vector shapes:
 * solid orange = you cut paper that should stay; blue hatch = paper you should have cut; and the
 * target's own outline dashed on top, so you can see which edge was off.
 */
export const Compare = ({ target, player, className }: { target: Flake; player: Flake; className?: string }) => {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  // drawn lined up exactly as it was scored, so the marks show shape differences, not position
  const shift = useMemo(() => shiftToUnits(bestShift(target, player)), [target, player]);
  return (
    <svg viewBox="-1 -1 2 2" className={className} role="img" aria-label="Your cut-out compared with the target">
      <defs>
        <PaperMask flake={player} id={`py${id}`} shift={shift} />
        <PaperMask flake={target} id={`tg${id}`} />
        <GraphPaper id={`gp${id}`} />
        <pattern id={`h${id}`} patternUnits="userSpaceOnUse" width="0.045" height="0.045" patternTransform="rotate(45)">
          <rect width="0.045" height="0.045" fill="var(--miss)" fillOpacity="0.22" />
          <line x1="0" y1="0" x2="0" y2="0.045" stroke="var(--miss)" strokeWidth="0.016" />
        </pattern>
      </defs>
      <g transform="scale(1,-1)">
        <rect x="-2" y="-2" width="4" height="4" fill={`url(#gp${id})`} mask={`url(#py${id})`} className="paper-shadow" />
        {/* should be cut: the target's holes, where your paper is still there */}
        <g mask={`url(#py${id})`}>
          <CutCopies flake={target} uid={`m${id}`} fill={`url(#h${id})`} />
        </g>
        {/* cut, should stay: your holes, where the target keeps paper */}
        <g mask={`url(#tg${id})`}>
          <g transform={`translate(${shift[0]} ${shift[1]})`}>
            <CutCopies flake={player} uid={`x${id}`} fill="var(--accent)" />
          </g>
        </g>
        {/* where the target's edges are */}
        <TargetOutline flake={target} uid={id} />
      </g>
    </svg>
  );
};
