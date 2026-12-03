import { useId, useMemo } from 'react';
import { Check } from '@phosphor-icons/react';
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

/**
 * The target's outline: its cut edges through the paper, copied around the fold. Dashed on the result
 * card; `draw` traces it on in orange instead (the match moment).
 */
const TargetOutline = ({ flake, uid, draw = false }: { flake: Flake; uid: string; draw?: boolean }) => (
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
            strokeLinejoin="round"
            {...(draw
              ? { className: 'outline-draw', pathLength: 1, stroke: 'var(--accent)', strokeWidth: 0.024 }
              : {
                  stroke: '#121213',
                  strokeOpacity: 0.85,
                  strokeWidth: 1.6,
                  strokeDasharray: '5 4',
                  vectorEffect: 'non-scaling-stroke',
                })}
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

/**
 * The moment an unfold matches, once the paper has opened: the target's outline traces itself around
 * your shape (they line up). Sits over the unfolded FlakeView, inside whatever lifts it.
 */
export const MatchOutline = ({ target }: { target: Flake }) => {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg viewBox="-1 -1 2 2" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
      <g transform="scale(1,-1)">
        <TargetOutline flake={target} uid={`mm${id}`} draw />
      </g>
    </svg>
  );
};

/** …then the Match stamp lands on the mat. */
export const MatchStamp = () => (
  <p className="match-stamp absolute left-1/2 top-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--paper)] px-4 py-1.5 text-base font-extrabold text-[#121213] shadow-[0_6px_18px_rgb(0_0_0/0.25)]">
    <Check size={18} weight="bold" className="text-[var(--mat)]" aria-hidden /> Match!
  </p>
);

/** The key for Compare's marks. */
export const CompareLegend = ({ className = '' }: { className?: string }) => (
  <p className={`flex gap-3 text-[11px] text-[var(--ink-dim)] ${className}`}>
    <span className="inline-flex items-center gap-1">
      <span className="inline-block w-3 border-t-[1.5px] border-dashed border-[#121213]" /> target
    </span>
    <span className="inline-flex items-center gap-1">
      <span className="inline-block h-2.5 w-2.5 rounded-[3px] bg-[var(--accent)]" /> cut too much
    </span>
    <span className="inline-flex items-center gap-1">
      <span className="inline-block h-2.5 w-2.5 rounded-[3px] border border-[var(--miss)] bg-[repeating-linear-gradient(45deg,var(--miss)_0_1.5px,transparent_1.5px_4px)]" />{' '}
      should be cut
    </span>
  </p>
);
