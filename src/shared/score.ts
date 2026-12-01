import { insidePaper, removedMask, type Flake } from './geometry.ts';

export const RASTER = 160;
// ponytail: forgiving threshold so hand wobble still reads as "Perfect snip"; tune in playtest
export const PERFECT_IOU = 0.85;

export const DIFF_OUTSIDE = 0;
export const DIFF_PAPER = 1;
export const DIFF_HIT = 2;
export const DIFF_EXTRA = 3;
export const DIFF_MISSED = 4;

/** Intersection over union of the cut-away regions. */
export function iou(target: Flake, player: Flake): number {
  const a = removedMask(target, RASTER);
  const b = removedMask(player, RASTER);
  let both = 0, either = 0;
  for (let i = 0; i < a.length; i++) {
    both += a[i]! & b[i]!;
    either += a[i]! | b[i]!;
  }
  return either === 0 ? 0 : both / either;
}

export function scoreMatch(target: Flake, player: Flake): number {
  return Math.round(100 * Math.min(1, iou(target, player) / PERFECT_IOU));
}

export function diffMask(target: Flake, player: Flake, size: number): Uint8Array {
  const a = removedMask(target, size);
  const b = removedMask(player, size);
  const out = new Uint8Array(size * size);
  for (let j = 0; j < size; j++) {
    const y = 1 - (2 * j + 1) / size;
    for (let i = 0; i < size; i++) {
      const n = j * size + i;
      if (a[n] && b[n]) out[n] = DIFF_HIT;
      else if (b[n]) out[n] = DIFF_EXTRA;
      else if (a[n]) out[n] = DIFF_MISSED;
      else out[n] = insidePaper([-1 + (2 * i + 1) / size, y], target.k) ? DIFF_PAPER : DIFF_OUTSIDE;
    }
  }
  return out;
}
