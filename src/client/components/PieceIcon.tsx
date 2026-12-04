import { useId } from 'react';
import { wedgePolygon, type FoldK, type Pt } from '../../shared/geometry';

const pointsOf = (pts: Pt[]) => pts.map((p) => p.join(',')).join(' ');

/** A thumbnail of the folded paper with one piece of a finished cut lit (the rest faint): "keep this". */
export const PieceIcon = ({ k, cuts, piece }: { k: FoldK; cuts: Pt[][]; piece: Pt[] }) => {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const w = wedgePolygon(k);
  const xs = w.map((p) => p[0]),
    ys = w.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const pad = 0.08;
  return (
    <svg
      viewBox={`${x0 - pad} ${-y1 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}`}
      className="h-7 w-auto flex-none"
      aria-hidden
    >
      <defs>
        <clipPath id={`pc${id}`} clipPathUnits="userSpaceOnUse">
          <polygon points={pointsOf(w)} />
        </clipPath>
        <mask id={`pm${id}`} maskUnits="userSpaceOnUse" x="-2" y="-2" width="4" height="4">
          <rect x="-2" y="-2" width="4" height="4" fill="white" />
          {cuts.map((c, i) => (
            <polygon key={i} points={pointsOf(c)} fill="black" fillRule="evenodd" />
          ))}
        </mask>
      </defs>
      <g transform="scale(1,-1)" clipPath={`url(#pc${id})`} mask={`url(#pm${id})`}>
        <polygon points={pointsOf(w)} fill="currentColor" opacity="0.2" />
        <polygon points={pointsOf(piece)} fill="currentColor" fillRule="evenodd" />
      </g>
    </svg>
  );
};
