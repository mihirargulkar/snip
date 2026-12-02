import { useId, useMemo } from 'react';
import type { Flake } from '../../shared/geometry';
import { bestShift, shiftToUnits } from '../../shared/score';
import { CutCopies, GraphPaper, PaperMask } from './FlakeView';


/**
 * Your unfolded cut-out with the differences from the target drawn as crisp vector shapes:
 * solid orange = you cut paper that should stay; blue hatch = paper you should have cut.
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
      </g>
    </svg>
  );
};
