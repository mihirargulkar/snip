import { useState } from 'react';
import { showToast } from '@devvit/web/client';
import { addCorner, closeDraft, moveCorner, outlineToCut, type CornerRef, type Outline } from '../shared/cut';
import { pointInPolygon, type FoldK, type Pt } from '../shared/geometry';

/**
 * Cut-editing state shared by the daily and free-cut screens. You draw an outline (draft), close it
 * (closing), then pick the side to keep; each kept outline becomes one cut.
 */
// ponytail: outlines live only in memory; a reload starts the paper fresh (unfolds already used still count)
export function useCutTool(k: FoldK, maxCuts: number) {
  const [outlines, setOutlines] = useState<Outline[]>([]);
  const [draft, setDraft] = useState<Pt[]>([]);
  const [closing, setClosing] = useState<Pt[] | null>(null);
  const [snipKey, setSnipKey] = useState(0);

  const keep = (side: Outline['keep']) => {
    if (!closing) return;
    setOutlines((os) => [...os, { pts: closing, keep: side }]);
    setClosing(null);
    setSnipKey(Date.now());
  };

  const close = (c: Pt[]) => {
    setClosing(c);
    setDraft([]);
  };

  const onCorner = (p: Pt) => {
    if (closing) return keep(pointInPolygon(p, closing) ? 'in' : 'out');
    if (outlines.length >= maxCuts) {
      showToast(`${maxCuts} cuts max: undo one first`);
      return;
    }
    const r = addCorner(draft, p);
    if (r.closed) close(r.closed);
    else setDraft(r.draft);
  };

  const snip = () => {
    const c = closeDraft(draft);
    if (c) close(c);
    else showToast('Tap at least 3 corners to draw an outline');
  };

  const move = (ref: CornerRef, p: Pt) => {
    const next = moveCorner(
      outlines.map((o) => o.pts),
      draft,
      ref,
      p
    );
    setOutlines(outlines.map((o, i) => ({ ...o, pts: next.cuts[i] ?? o.pts })));
    setDraft(next.draft);
  };

  /** Step back: reopen a closed outline, else drop the last corner, else the last cut. */
  const undo = () => {
    if (closing) {
      setDraft(closing);
      setClosing(null);
    } else if (draft.length) setDraft(draft.slice(0, -1));
    else setOutlines(outlines.slice(0, -1));
  };

  const reset = () => {
    setOutlines([]);
    setDraft([]);
    setClosing(null);
  };

  return {
    cuts: outlines.map((o) => outlineToCut(o, k)),
    corners: outlines.map((o) => o.pts),
    draft,
    closing,
    snipKey,
    onCorner,
    keep,
    move,
    snip,
    undo,
    cancel: () => {
      setDraft([]);
      setClosing(null);
    },
    reset,
  };
}
