import { MAX_UNFOLDS, tileFor, type Tile } from '../../shared/rules';

const FILL: Record<Tile, string> = {
  match: 'bg-[var(--mat)]',
  close: 'bg-[var(--close)]',
  near: 'bg-[var(--accent)]',
  far: 'bg-[var(--ink-dim)] opacity-40',
};
const NAME: Record<Tile, string> = { match: 'match', close: 'so close', near: 'getting there', far: 'not yet' };

/** One square per unfold (how close it came), then empty ones for the unfolds left. */
export const Tiles = ({ unfolds, big = false }: { unfolds: number[]; big?: boolean }) => (
  <span
    className={`inline-flex ${big ? 'gap-1.5' : 'gap-1'}`}
    role="img"
    aria-label={`Unfolds: ${unfolds.map((s) => NAME[tileFor(s)]).join(', ') || 'none yet'}; ${MAX_UNFOLDS - unfolds.length} left`}
  >
    {Array.from({ length: MAX_UNFOLDS }, (_, i) => {
      const s = unfolds[i];
      return (
        <span
          key={i}
          className={`${big ? 'h-5 w-5 rounded-md' : 'h-3 w-3 rounded-[3px]'} transition-colors duration-150 ${
            s === undefined ? 'ring-1 ring-inset ring-[var(--line)]' : `${FILL[tileFor(s)]} pop-in`
          }`}
        />
      );
    })}
  </span>
);
