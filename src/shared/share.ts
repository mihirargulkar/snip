import { formatTime } from './rules.ts';

/** Spoiler-free result line for comments: shows how you did, never what the cut-out looks like. */
export function shareText(n: number, best: number, cutsUsed: number, unfoldsUsed: number, seconds: number | null): string {
  const time = seconds === null ? '' : ` · ⏱ ${formatTime(seconds)}`;
  return `✂️ Snip #${n} · ${best}%${time} · ${'✂️'.repeat(cutsUsed)} · ${'👁'.repeat(unfoldsUsed)}`;
}
