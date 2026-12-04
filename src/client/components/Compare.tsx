import { useId, useMemo } from 'react';
import { Check } from '@phosphor-icons/react';
import { copiesOf, paperOutline, wedgePolygon, type Copy, type Flake, type Pt } from '../../shared/geometry';
import { bestShift, shiftToUnits } from '../../shared/score';
import { CutCopies, GraphPaper, PaperMask } from './FlakeView';

const attrOf = (c: Copy) => `translate(${c.tx} 0) rotate(${c.rot}) scale(${c.sx} ${c.sy})`;

/** On an edge of the folded paper (an outer edge or the fold). */
function onPaperEdge(p: Pt, w: Pt[]): boolean {
  for (let i = 0; i < w.length; i++) {
    const a = w[i]!,
      b = w[(i + 1) % w.length]!;
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      len2 = dx * dx + dy * dy;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
    if (Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) < 1e-6) return true;
  }
  return false;
}

/**
 * A cut's outline as the lines you'd actually snip: its edges that run through the paper, joined into
 * continuous runs (the stretches along the paper's own edge left out, so nothing has to be clipped).
 */
function snipRuns(c: Pt[], w: Pt[]): Pt[][] {
  const n = c.length;
  const same = (p: Pt, q: Pt) => Math.abs(p[0] - q[0]) < 1e-9 && Math.abs(p[1] - q[1]) < 1e-9;
  const cut = (i: number) => {
    const a = c[i]!,
      b = c[(i + 1) % n]!;
    // an old keyhole cut joins its frame to its hole with a zero-width seam (the same edge both ways): no line
    const seam = c.some((p, j) => same(p, b) && same(c[(j + 1) % n]!, a));
    return !seam && !onPaperEdge([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], w);
  };
  const start = Array.from({ length: n }, (_, i) => i).find((i) => !cut(i));
  if (start === undefined) return [[...c, c[0]!]]; // a hole: the whole outline is cut
  const runs: Pt[][] = [];
  let run: Pt[] = [];
  for (let k = 1; k <= n; k++) {
    const i = (start + k) % n;
    if (cut(i)) {
      if (!run.length) run.push(c[i]!);
      run.push(c[(i + 1) % n]!);
    } else if (run.length) {
      runs.push(run);
      run = [];
    }
  }
  if (run.length) runs.push(run);
  return runs;
}

/**
 * The target's outline: the lines its cut-out was snipped along, copied around the fold. Dashed on the
 * comparison; `draw` traces it on in orange instead (the match moment).
 */
const TargetOutline = ({ flake, draw = false }: { flake: Flake; draw?: boolean }) => {
  const w = wedgePolygon(flake.k);
  const runs = flake.cuts.flatMap((c) => snipRuns(c, w));
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <>
      {draw && (
        // the traced outline goes all the way round the shape: where the shape meets the sheet's own
        // edge (a trunk's base), that edge is stroked too, masked to the kept paper (so only the inner
        // half of a double-width stroke shows, matching the snipped lines)
        <>
          <defs>
            <PaperMask flake={flake} id={`om${id}`} />
          </defs>
          <polygon
            points={paperOutline(flake.k).map((p) => p.join(',')).join(' ')}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={0.048}
            strokeLinejoin="round"
            mask={`url(#om${id})`}
            className="outline-draw"
            pathLength={1}
          />
        </>
      )}
      {copiesOf(flake.k).map((cp, i) => (
        <g key={i} transform={attrOf(cp)}>
          {runs.map((r, j) => (
            <polyline
              key={j}
              points={r.map((p) => p.join(',')).join(' ')}
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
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
};

/**
 * Your unfolded cut-out with the differences from the target drawn as crisp vector shapes: red hatch
 * = paper still there that should be cut away ("Cut this"); ghost paper = paper you cut that should
 * have stayed ("Keep this"); and the target's own outline dashed on top.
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
          <rect width="0.045" height="0.045" fill="var(--cut)" fillOpacity="0.2" />
          <line x1="0" y1="0" x2="0" y2="0.045" stroke="var(--cut)" strokeWidth="0.016" />
        </pattern>
      </defs>
      <g transform="scale(1,-1)">
        <rect x="-2" y="-2" width="4" height="4" fill={`url(#gp${id})`} mask={`url(#py${id})`} className="paper-shadow" />
        {/* cut this: the target's holes, where your paper is still there (red, like a cut line) */}
        <g mask={`url(#py${id})`}>
          <CutCopies flake={target} uid={`m${id}`} fill={`url(#h${id})`} />
        </g>
        {/* keep this: your holes, where the target keeps paper, shown as the missing paper (a ghost of it) */}
        <g mask={`url(#tg${id})`} opacity="0.5">
          <g transform={`translate(${shift[0]} ${shift[1]})`}>
            <CutCopies flake={player} uid={`x${id}`} fill={`url(#gp${id})`} />
          </g>
        </g>
        {/* where the target's edges are */}
        <TargetOutline flake={target} />
      </g>
    </svg>
  );
};

/**
 * The moment an unfold matches, once the paper has opened: the target's outline traces itself around
 * your shape (they line up). Sits over the unfolded FlakeView, inside whatever lifts it.
 */
export const MatchOutline = ({ target, player }: { target: Flake; player: Flake }) => {
  // drawn where your shape is: a match may have been lined up by a slide of a square or two
  const [ux, uy] = useMemo(() => shiftToUnits(bestShift(target, player)), [target, player]);
  return (
    <svg viewBox="-1 -1 2 2" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
      <g transform={`scale(1,-1) translate(${-ux} ${-uy})`}>
        <TargetOutline flake={target} draw />
      </g>
    </svg>
  );
};

/** …then the Match stamp lands on the mat. */
export const MatchStamp = ({ label = 'Match!', at = 'top-3' }: { label?: string; at?: string }) => (
  <p
    className={`match-stamp absolute left-1/2 ${at} z-10 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--paper)] px-4 py-1.5 text-base font-extrabold text-[#121213] shadow-[0_6px_18px_rgb(0_0_0/0.25)]`}
  >
    <Check size={18} weight="bold" className="text-[var(--mat)]" aria-hidden /> {label}
  </p>
);

/** The key for Compare's marks. */
/** The key for Compare's marks: two plain instructions and the target's outline. */
export const CompareLegend = ({ className = '' }: { className?: string }) => (
  <p className={`flex gap-3 text-xs font-semibold text-white/90 ${className}`}>
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-block h-3 w-3 rounded-[3px] border border-[var(--cut)] bg-[repeating-linear-gradient(45deg,var(--cut)_0_1.5px,transparent_1.5px_4px)]" />{' '}
      Cut this
    </span>
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-block h-3 w-3 rounded-[3px] bg-[var(--paper)] opacity-50" /> Keep this
    </span>
    <span className="inline-flex items-center gap-1.5 font-normal text-white/70">
      <span className="inline-block w-3 border-t-[1.5px] border-dashed border-white/80" /> Target
    </span>
  </p>
);
