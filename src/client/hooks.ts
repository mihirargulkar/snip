import { useState } from 'react';
import { showToast } from '@devvit/web/client';
import { countSnips, GRID, movePoint, pieces, snip, unsnip } from '../shared/scissors';
import { pointInPolygon, type FoldK, type Pt } from '../shared/geometry';

/**
 * Scissors state shared by the daily and free-cut screens. The scissors' path grows one straight
 * snip per tap; reaching an edge splits the paper (split), and tapping a piece keeps it, so the
 * other piece becomes a cut. `budget` caps the straight snips across all cuts.
 */
// ponytail: cuts live only in memory; a reload starts the paper fresh (unfolds already used still count)
export function useScissors(k: FoldK, maxCuts: number, budget: number) {
  const [cuts, setCuts] = useState<Pt[][]>([]);
  // the snips each kept cut was made with, so undoing a cut brings its lines back
  const [cutPaths, setCutPaths] = useState<Pt[][]>([]);
  const [path, setPath] = useState<Pt[]>([]);
  const [split, setSplit] = useState<[Pt[], Pt[]] | null>(null);
  const [snipKey, setSnipKey] = useState(0);
  // bumped when a snip is refused for lack of snips, so the counter can shake
  const [refused, setRefused] = useState(0);

  // snips in the cut-out so far (a cut that follows an earlier one's edge doesn't count that stretch twice)
  const done = countSnips({ k, cuts });
  const used = done + Math.max(0, path.length - 1);
  // no snips left: nothing more can be snipped until you undo, move a point, or cancel
  const out = !split && used >= budget;

  const onTap = (p: Pt) => {
    if (split) {
      const keep = pointInPolygon(p, split[0])
        ? 0
        : pointInPolygon(p, split[1])
          ? 1
          : null;
      if (keep === null) return;
      setCuts([...cuts, split[keep === 0 ? 1 : 0]]); // the piece you don't keep falls away
      setCutPaths([...cutPaths, path]);
      setPath([]);
      setSplit(null);
      setSnipKey(Date.now());
      return;
    }
    if (path.length === 0 && cuts.length >= maxCuts) {
      showToast(`${maxCuts} cuts max: undo one first`);
      return;
    }
    // back up: tapping the point before the tip un-snips the last stroke (like retracing in Zip)
    const before = path[path.length - 2];
    if (before && Math.hypot(p[0] - before[0], p[1] - before[1]) < GRID / 2) {
      setPath(unsnip(path));
      return;
    }
    if (used >= budget) {
      setRefused(Date.now());
      return;
    }
    const r = snip(path, p, k, cuts);
    if (r.path === path) return;
    if (!r.done) return setPath(r.path);
    const pair = pieces(r.path, k, cuts);
    if (!pair) {
      showToast('That cut doesn’t separate any paper. Snip into the paper');
      return;
    }
    setPath(r.path);
    setSplit(pair);
  };

  /**
   * Step back: re-open a finished cut, else un-snip the last stroke, else take back the last kept
   * piece (its snips come back, waiting for you to pick the piece to keep again).
   */
  const undo = () => {
    if (split) {
      setSplit(null);
      setPath(unsnip(path));
    } else if (path.length) setPath(unsnip(path));
    else if (cuts.length) {
      const earlier = cuts.slice(0, -1);
      const back = cutPaths[cutPaths.length - 1] ?? [];
      const pair = back.length >= 2 ? pieces(back, k, earlier) : null;
      setCuts(earlier);
      setCutPaths(cutPaths.slice(0, -1));
      setPath(pair ? back : []);
      setSplit(pair);
    }
  };

  /** Drag point i of the cut in progress to another grid point (refused if the cut wouldn't work). */
  const move = (i: number, p: Pt) => {
    const next = movePoint(path, i, p, k, cuts);
    if (!next) {
      showToast('The cut can’t go there. It has to stay on the paper');
      return;
    }
    if (!split) return setPath(next);
    const pair = pieces(next, k, cuts);
    if (!pair) {
      showToast('That cut doesn’t separate any paper');
      return;
    }
    setPath(next);
    setSplit(pair);
  };

  const reset = () => {
    setCuts([]);
    setCutPaths([]);
    setPath([]);
    setSplit(null);
  };

  return {
    cuts,
    path,
    split,
    used,
    budget,
    out,
    refused,
    snipKey,
    onTap,
    move,
    undo,
    cancel: () => {
      setPath([]);
      setSplit(null);
    },
    reset,
  };
}
