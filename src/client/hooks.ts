import { useEffect, useState } from 'react';
import { showToast } from '@devvit/web/client';
import { addCorner, closeDraft, moveCorner, type CornerRef } from '../shared/cut';
import type { Pt } from '../shared/geometry';

/** Counts from 0 up to `to` over `ms` (ease-out). Jumps straight there under reduced motion. */
export function useCountUp(to: number, ms = 800): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const r = requestAnimationFrame(() => setV(to));
      return () => cancelAnimationFrame(r);
    }
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      setV(Math.round(to * (1 - (1 - t) ** 3)));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return v;
}

/** Cut-editing state shared by the daily and free-cut screens: committed cuts + the corners in progress. */
export function useCutTool(initial: Pt[][], maxCuts: number) {
  const [cuts, setCuts] = useState<Pt[][]>(initial);
  const [draft, setDraft] = useState<Pt[]>([]);
  const [snipKey, setSnipKey] = useState(0);

  const commit = (c: Pt[]) => {
    setCuts((cs) => [...cs, c]);
    setDraft([]);
    setSnipKey(Date.now());
  };

  const onCorner = (p: Pt) => {
    if (cuts.length >= maxCuts) {
      showToast(`${maxCuts} cuts max: undo one first`);
      return;
    }
    const r = addCorner(draft, p);
    if (r.closed) commit(r.closed);
    else setDraft(r.draft);
  };

  const snip = () => {
    const c = closeDraft(draft);
    if (c) commit(c);
    else showToast('Tap at least 3 corners around the piece to cut');
  };

  const move = (ref: CornerRef, p: Pt) => {
    const next = moveCorner(cuts, draft, ref, p);
    setCuts(next.cuts);
    setDraft(next.draft);
  };

  /** Undo the last corner while drawing, otherwise the last cut. */
  const undo = () => (draft.length ? setDraft(draft.slice(0, -1)) : setCuts(cuts.slice(0, -1)));
  const reset = (next: Pt[][] = []) => {
    setCuts(next);
    setDraft([]);
  };

  return { cuts, draft, snipKey, onCorner, move, snip, undo, cancel: () => setDraft([]), reset };
}
