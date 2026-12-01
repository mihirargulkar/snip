import { removedMask, type Flake } from './geometry.ts';

export const RASTER = 160;
// ponytail: forgiving threshold so hand wobble still reads as "Perfect snip"; tune in playtest
export const PERFECT_IOU = 0.75;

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
