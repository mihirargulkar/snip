import { useState } from 'react';
import { showToast } from '@devvit/web/client';
import {
  countSnips,
  finished,
  GRID,
  hasPaper,
  movePoint,
  pathSnips,
  pieces,
  snip,
  straighten,
  unsnip,
} from '../shared/scissors';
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
  const used = done + pathSnips(path); // the cut in progress counted like the server will: one per straight run
  /** Snips the cut-out would have with this piece cut away (exactly what the server will count). */
  const withCut = (piece: Pt[]) => countSnips({ k, cuts: [...cuts, piece] });
  // no snips left: nothing more can be snipped until you undo, move a point, or cancel
  const out = !split && used >= budget;

  /** Keep piece i of a finished cut; the other piece falls away (unless that goes over the budget). */
  const keep = (i: 0 | 1) => {
    if (!split) return;
    const gone = split[i === 0 ? 1 : 0]!;
    if (withCut(gone) > budget) {
      setRefused((n) => n + 1);
      showToast(
        `Keeping that piece takes ${withCut(gone)} snips, over your ${budget}. Keep the other, or undo`
      );
      return;
    }
    setCuts([...cuts, straighten(gone)]); // the piece you don't keep falls away (minus mid-line corners: a cut has at most 60)
    setCutPaths([...cutPaths, path]);
    setPath([]);
    setSplit(null);
    setSnipKey((n) => n + 1);
  };

  const onTap = (p: Pt) => {
    if (split) {
      const i = pointInPolygon(p, split[0])
        ? 0
        : pointInPolygon(p, split[1])
          ? 1
          : null;
      if (i !== null) keep(i);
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
    const r = snip(path, p, k, cuts);
    if (r.path === path) return;
    // an unfinished snip is checked against the running count; a finishing one by the exact count of the
    // finished cut-out (which can be lower: a cut that cuts away or lines up with earlier edges)
    if (!r.done) {
      if (done + pathSnips(r.path) > budget) return setRefused((n) => n + 1);
      return setPath(r.path);
    }
    finish(r.path);
  };

  /** A cut that reached an edge: split the paper, unless neither piece can be kept within the budget. */
  const finish = (next: Pt[]): boolean => {
    const pair = pieces(next, k, cuts);
    if (!pair || !pair.every((p) => hasPaper(k, cuts, p))) {
      showToast('That cut doesn’t separate any paper. Snip into the paper');
      return false;
    }
    if (Math.min(withCut(pair[0]), withCut(pair[1])) > budget) {
      setRefused((n) => n + 1);
      return false;
    }
    setPath(next);
    setSplit(pair);
    return true;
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
      showToast(
        'The cut can’t go there: it has to stay on the paper and can’t cross itself'
      );
      return;
    }
    // moving the last point onto an edge finishes the cut; a finished cut re-splits around the move
    if (!split && !finished(next, k, cuts)) {
      if (done + pathSnips(next) > budget) return setRefused((n) => n + 1);
      return setPath(next);
    }
    finish(next); // refused, it leaves the old path and split as they were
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
    keep,
    move,
    undo,
    cancel: () => {
      setPath([]);
      setSplit(null);
    },
    reset,
  };
}
