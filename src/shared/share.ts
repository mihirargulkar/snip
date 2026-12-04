import { MAX_UNFOLDS, parLabel, tileFor, type Tile } from './rules.ts';

const EMOJI: Record<Tile, string> = { match: '🟩', close: '🟨', near: '🟧', far: '⬜' };

/**
 * Spoiler-free result line for comments: how many unfolds it took, one tile per unfold (how close
 * each came), and snips against par. Never what the cut-out looks like.
 */
export function shareText(n: number, unfolds: number[], snips: number, par: number): string {
  const solved = unfolds.findIndex((s) => tileFor(s) === 'match') + 1;
  const tiles = unfolds.map((s) => EMOJI[tileFor(s)]).join('');
  return `✂️ Snip #${n} · ${solved || 'X'}/${MAX_UNFOLDS} ${tiles} · ✂ ${snips} snip${snips === 1 ? '' : 's'} · ${parLabel(snips, par, solved > 0)}`;
}
