/** Spoiler-free result line for comments: shows how you did, never what the flake looks like. */
export function shareText(n: number, best: number, cutsUsed: number, unfoldsUsed: number): string {
  return `❄️ Snip #${n} · ${best}% · ${'✂️'.repeat(cutsUsed)} · ${'👁'.repeat(unfoldsUsed)}`;
}
