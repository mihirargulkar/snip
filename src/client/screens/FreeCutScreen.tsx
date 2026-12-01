import { useState } from 'react';
import { ArrowCounterClockwise, ArrowLeft, Scissors } from '@phosphor-icons/react';
import { showToast } from '@devvit/web/client';
import { MAX_CUTS, foldName, type Flake, type FoldK, type Pt } from '../../shared/geometry';
import type { StateResponse } from '../../shared/types';
import { postGallerySubmit } from '../api';
import { FlakeView } from '../components/FlakeView';
import { Paper } from '../components/Paper';

type Props = { state: StateResponse; onGallery: () => void; onBack: () => void; onSubmitted: (id: string) => void };

const FOLDS: FoldK[] = [1, 'chain', 2, 4, 6];
const CHIP: Record<string, string> = { 1: 'Half', chain: 'Chain', 2: 'Quarter', 4: 'Eighth', 6: 'Snow' };
const round = (cuts: Pt[][]): Pt[][] => cuts.map((c) => c.map(([x, y]): Pt => [+x.toFixed(3), +y.toFixed(3)]));

export const FreeCutScreen = ({ state, onGallery, onBack, onSubmitted }: Props) => {
  const { me, day } = state;
  const [k, setK] = useState<FoldK>(1);
  const [cuts, setCuts] = useState<Pt[][]>([]);
  const [preview, setPreview] = useState(0); // >0 = showing the unfolded preview (key for re-animation)
  const [busy, setBusy] = useState(false);
  const submitted = !!me?.submittedFlakeId;

  const pickFold = (f: FoldK) => {
    setK(f);
    setCuts([]);
    setPreview(0);
  };

  const submit = async () => {
    if (!me) return showToast('Log in to share a cut-out');
    setBusy(true);
    try {
      const { entry } = await postGallerySubmit({ k, cuts: round(cuts) });
      showToast('Shared to the gallery');
      onSubmitted(entry.id);
      onGallery();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not share');
    } finally {
      setBusy(false);
    }
  };

  const copyJson = async () => {
    await navigator.clipboard.writeText(JSON.stringify({ k, cuts: round(cuts) }));
    showToast('Cut-out JSON copied');
  };

  const flake: Flake = { k, cuts };

  return (
    <div className="mx-auto flex h-full max-w-md flex-col px-4 pb-4 pt-3">
      <header className="flex items-center justify-between">
        <button className="btn btn-ghost !px-3 text-sm" onClick={onBack} aria-label="Back to results">
          <ArrowLeft size={16} weight="bold" aria-hidden />
        </button>
        <h1 className="text-lg font-extrabold">Make a cut-out</h1>
        <button className="btn btn-ghost !px-3 text-sm" onClick={onGallery}>
          Gallery
        </button>
      </header>
      <p className="mt-2 text-center text-xs text-[var(--ink-dim)]">
        The top cut-out a mod approves becomes tomorrow’s puzzle, credited to you.
      </p>

      <div className="mt-3 flex flex-wrap justify-center gap-1.5" role="radiogroup" aria-label="Fold">
        {FOLDS.map((f) => (
          <button
            key={f}
            role="radio"
            aria-checked={k === f}
            aria-label={foldName(f)}
            className={`btn !px-2.5 text-xs ${k === f ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => pickFold(f)}
          >
            {CHIP[String(f)]}
          </button>
        ))}
      </div>

      <main className="relative my-3 flex min-h-0 flex-1 items-center justify-center">
        {preview ? (
          <FlakeView key={preview} flake={flake} animateUnfold className="aspect-square h-full max-h-[320px]" label="Your cut-out, unfolded" />
        ) : (
          <Paper k={k} cuts={cuts} onCut={(c) => (cuts.length < MAX_CUTS ? setCuts([...cuts, c]) : showToast(`${MAX_CUTS} cuts max`))} disabled={false} hint={false} />
        )}
      </main>

      <p className="mb-2 flex items-center justify-center gap-1 text-sm font-semibold tabular-nums">
        <Scissors size={16} weight="fill" aria-hidden /> {cuts.length}/{MAX_CUTS} cuts
      </p>
      <nav className="flex gap-2">
        {preview ? (
          <button className="btn btn-ghost flex-1" onClick={() => setPreview(0)}>
            Refold
          </button>
        ) : (
          <>
            <button className="btn btn-ghost" disabled={!cuts.length} onClick={() => setCuts(cuts.slice(0, -1))} aria-label="Undo last cut">
              <ArrowCounterClockwise size={16} weight="bold" aria-hidden />
            </button>
            <button className="btn btn-ghost flex-1" disabled={!cuts.length} onClick={() => setPreview(Date.now())}>
              Unfold
            </button>
          </>
        )}
        <button className="btn btn-primary flex-1" disabled={busy || !cuts.length || submitted || !day.open} onClick={submit}>
          {submitted ? 'Shared ✓' : day.open ? 'Share' : 'Closed'}
        </button>
      </nav>
      {me?.isMod && (
        <button className="mt-2 text-xs text-[var(--ink-dim)] underline" disabled={!cuts.length} onClick={copyJson}>
          Copy cut-out JSON (mods)
        </button>
      )}
    </div>
  );
};
