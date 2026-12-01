import type { Flake, Pt } from './geometry.ts';

// Hand-made daily fallbacks. Index 0 = first-play tutorial; 1..14 = two per weekday, Sun..Sat
// (see curatedIndexFor). Easy early week (half/quarter folds, 1–2 bold cuts), medium mid-week
// (eighth folds, 2 cuts), hard weekend (snowflake folds, 3 cuts). Shapes stay simple on purpose:
// players redraw them freehand, so the puzzle is *where* to cut, not hand precision.

const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const diamond = (cx: number, cy: number, rx: number, ry: number): Pt[] => [[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]];

export const CURATED: Flake[] = [
  // 0 · tutorial: one diamond across the fold
  { k: 1, cuts: [diamond(0, 0, 0.3, 0.35)] },

  // 1–2 · Sunday (hard)
  { k: 6, cuts: [rect(0.78, -0.1, 1.2, 0.1), diamond(0.5, 0.29, 0.12, 0.12), [[-0.1, -0.1], [0.32, -0.1], [-0.1, 0.24]]] },
  { k: 6, cuts: [[[0.55, -0.2], [1.2, -0.2], [1.2, 0.25]], rect(0.35, -0.06, 0.6, 0.06), [[0.55, 0.45], [0.85, 0.3], [0.9, 0.7]]] },

  // 3–4 · Monday (easy)
  { k: 1, cuts: [[[-1.2, -0.35], [-0.45, 0], [-1.2, 0.35]]] },
  { k: 2, cuts: [[[0.55, 1.2], [1.2, 1.2], [1.2, 0.55]]] },

  // 5–6 · Tuesday (easy)
  { k: 1, cuts: [[[-0.2, 1.2], [0.2, 1.2], [0, 0.6]], [[1.2, -0.3], [0.7, 0], [1.2, 0.3]]] },
  { k: 2, cuts: [rect(0.3, -0.08, 0.75, 0.08), [[-0.2, 1.2], [0.2, 1.2], [0, 0.75]]] },

  // 7–8 · Wednesday (medium)
  { k: 4, cuts: [[[0.72, 1.2], [1.2, 1.2], [1.2, 0.72]], [[1.2, -0.18], [0.78, 0], [1.2, 0.18]]] },
  { k: 4, cuts: [diamond(0.5, 0.5, 0.13, 0.13), rect(-0.16, -0.16, 0.16, 0.16)] },

  // 9–10 · Thursday (medium)
  { k: 4, cuts: [rect(0.55, -0.05, 1.2, 0.05), [[0.62, 0.45], [0.9, 0.62], [0.62, 0.8]]] },
  { k: 4, cuts: [[[0.6, 1.2], [1.2, 1.2], [1.2, 0.6], [0.88, 0.6], [0.88, 0.88], [0.6, 0.88]], diamond(0.42, 0, 0.12, 0.2)] },

  // 11–12 · Friday (hard)
  { k: 6, cuts: [rect(0.76, -0.12, 1.2, 0.12), [[0.55, 0.42], [0.9, 0.38], [0.8, 0.62]], diamond(0.3, 0, 0.1, 0.1)] },
  { k: 6, cuts: [rect(0.5, -0.035, 1.2, 0.035), [[0.48, 0.42], [0.72, 0.22], [0.8, 0.62]], [[-0.1, -0.1], [0.22, -0.1], [-0.1, 0.18]]] },

  // 13–14 · Saturday (hard)
  { k: 6, cuts: [[[0.7, -0.05], [1.2, -0.25], [1.2, 0.25], [0.7, 0.05]], diamond(0.47, 0.13, 0.1, 0.07), [[0.55, 0.5], [0.75, 0.3], [0.95, 0.75]]] },
  { k: 6, cuts: [rect(0.2, -0.05, 0.45, 0.05), rect(0.62, -0.18, 0.82, 0.18), [[0.6, 0.3], [0.95, 0.42], [0.62, 0.6]]] },
];
