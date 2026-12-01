import { useEffect, useId, useState } from 'react';
import { paperOutline, wedgePolygon, type Flake } from '../../shared/geometry';

type Props = {
  flake: Flake;
  animateUnfold?: boolean;
  className?: string;
  label?: string;
};

const pointsOf = (pts: readonly (readonly number[])[]) => pts.map((p) => p.join(',')).join(' ');

/** The full unfolded flake: the cut wedge drawn 2k times (k rotations, each with its mirror). */
export const FlakeView = ({ flake, animateUnfold = false, className, label }: Props) => {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  // folded → opening (2k fanned copies, seams invisible in motion) → done (one seamless sheet)
  const [phase, setPhase] = useState<'folded' | 'opening' | 'done'>(animateUnfold ? 'folded' : 'done');

  useEffect(() => {
    if (!animateUnfold) return;
    // two frames so the folded start state paints before the transition begins
    let r2 = 0;
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => setPhase('opening'));
    });
    const t = setTimeout(() => setPhase('done'), 700 + 60 * flake.k);
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
      clearTimeout(t);
    };
  }, [animateUnfold, flake.k]);

  const copies = Array.from({ length: flake.k }, (_, i) => [
    { rot: (i * 360) / flake.k, flip: 1 },
    { rot: (i * 360) / flake.k, flip: -1 },
  ]).flat();

  const transformOf = (rot: number, flip: number) => `rotate(${rot}) scale(1, ${flip})`;

  if (phase === 'done') {
    return (
      <svg viewBox="-1 -1 2 2" className={className} role="img" aria-label={label ?? 'Paper snowflake'}>
        <defs>
          <mask id={`s${id}`} maskUnits="userSpaceOnUse" x="-2" y="-2" width="4" height="4">
            <rect x="-2" y="-2" width="4" height="4" fill="white" />
            {copies.map(({ rot, flip }, i) =>
              flake.cuts.map((c, j) => (
                <polygon key={`${i}-${j}`} points={pointsOf(c)} transform={transformOf(rot, flip)} fill="black" fillRule="evenodd" />
              ))
            )}
          </mask>
        </defs>
        <g transform="scale(1,-1)" className="paper-shadow">
          <polygon points={pointsOf(paperOutline(flake.k))} fill="var(--paper)" mask={`url(#s${id})`} />
        </g>
      </svg>
    );
  }

  return (
    <svg viewBox="-1 -1 2 2" className={className} role="img" aria-label={label ?? 'Paper snowflake'}>
      <defs>
        <mask id={`m${id}`} maskUnits="userSpaceOnUse" x="-2" y="-2" width="4" height="4">
          <rect x="-2" y="-2" width="4" height="4" fill="white" />
          {flake.cuts.map((c, i) => (
            <polygon key={i} points={pointsOf(c)} fill="black" fillRule="evenodd" />
          ))}
        </mask>
        <polygon
          id={`w${id}`}
          points={pointsOf(wedgePolygon(flake.k))}
          mask={`url(#m${id})`}
          stroke="var(--paper)"
          strokeWidth="0.006"
          strokeLinejoin="round"
        />
      </defs>
      <g transform="scale(1,-1)" fill="var(--paper)" className="paper-shadow">
        {copies.map(({ rot, flip }, i) => (
          <use
            key={i}
            href={`#w${id}`}
            className="fold-copy"
            style={{
              transform: phase === 'opening' ? `rotate(${rot}deg) scale(1, ${flip})` : 'rotate(0deg) scale(1, 1)',
              transitionDelay: `${i * 30}ms`,
            }}
          />
        ))}
      </g>
    </svg>
  );
};
