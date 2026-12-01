import { useEffect, useRef } from 'react';
import type { Flake } from '../../shared/geometry';
import { DIFF_EXTRA, DIFF_MISSED, diffMask } from '../../shared/score';

const RES = 240;
const ORANGE = [255, 122, 26];
const BLUE = [61, 165, 255];

/** Overlay for an unfolded flake: orange = cut that should stay, blue = paper that should go. */
export const DiffCanvas = ({ target, player }: { target: Flake; player: Flake }) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const d = diffMask(target, player, RES);
    const img = ctx.createImageData(RES, RES);
    const missedAt = (i: number, j: number) =>
      i >= 0 && j >= 0 && i < RES && j < RES && d[j * RES + i] === DIFF_MISSED;
    for (let j = 0; j < RES; j++) {
      for (let i = 0; i < RES; i++) {
        const code = d[j * RES + i];
        let rgb: number[], a: number;
        if (code === DIFF_EXTRA) {
          rgb = ORANGE;
          a = 215;
        } else if (code === DIFF_MISSED) {
          const edge = !missedAt(i - 1, j) || !missedAt(i + 1, j) || !missedAt(i, j - 1) || !missedAt(i, j + 1);
          rgb = BLUE;
          a = edge ? 255 : 50;
        } else continue;
        const o = (j * RES + i) * 4;
        img.data[o] = rgb[0]!;
        img.data[o + 1] = rgb[1]!;
        img.data[o + 2] = rgb[2]!;
        img.data[o + 3] = a;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [target, player]);

  return (
    <canvas
      ref={ref}
      width={RES}
      height={RES}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full animate-[fadein_400ms_ease_700ms_both]"
    />
  );
};
