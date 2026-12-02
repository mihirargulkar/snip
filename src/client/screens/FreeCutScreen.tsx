import { useState } from 'react';
import {
  ArrowCounterClockwise,
  ArrowLeft,
  Scissors,
} from '@phosphor-icons/react';
import { showLoginPrompt, showToast } from '@devvit/web/client';
import {
  MAX_CUTS,
  foldName,
  type Flake,
  type FoldK,
  type Pt,
} from '../../shared/geometry';
import type { StateResponse } from '../../shared/types';
import { postGallerySubmit } from '../api';
import { FlakeView } from '../components/FlakeView';
import { Paper } from '../components/Paper';
import { FoldHint } from '../components/Tutorial';
import { foldSeen, markFoldSeen } from '../foldsSeen';
import { useCutTool } from '../hooks';

type Props = {
  state: StateResponse;
  onGallery: () => void;
  onBack: () => void;
  onSubmitted: (id: string) => void;
};

const FOLDS: FoldK[] = [1, 'chain', 2, 4, 6];
const CHIP: Record<string, string> = {
  1: 'Half',
  chain: 'Chain',
  2: 'Quarter',
  4: 'Eighth',
  6: 'Snow',
};
const round = (cuts: Pt[][]): Pt[][] =>
  cuts.map((c) => c.map(([x, y]): Pt => [+x.toFixed(3), +y.toFixed(3)]));

export const FreeCutScreen = ({
  state,
  onGallery,
  onBack,
  onSubmitted,
}: Props) => {
  const { me, day } = state;
  const [k, setK] = useState<FoldK>(1);
  const tool = useCutTool(k, MAX_CUTS);
  const cuts = tool.cuts;
  const [busy, setBusy] = useState(false);
  const submitted = !!me?.submittedFlakeId;

  const [hint, setHint] = useState<FoldK | null>(null);
  const pickFold = (f: FoldK) => {
    setK(f);
    tool.reset();
    if (!foldSeen(f)) setHint(f);
  };

  const submit = async () => {
    if (!me) return showLoginPrompt();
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
    await navigator.clipboard.writeText(
      JSON.stringify({ k, cuts: round(cuts) })
    );
    showToast('Cut-out JSON copied');
  };

  const live: Flake = { k, cuts };
  const drafting = tool.draft.length > 0;

  return (
    <div className="mx-auto flex h-full max-w-md flex-col px-4 pb-4 pt-3">
      {hint !== null && (
        <FoldHint
          k={hint}
          onDone={() => {
            markFoldSeen(hint);
            setHint(null);
          }}
        />
      )}
      <header className="flex items-center justify-between">
        <button
          className="btn btn-ghost !px-3 text-sm"
          onClick={onBack}
          aria-label="Back to results"
        >
          <ArrowLeft size={16} weight="bold" aria-hidden />
        </button>
        <h1 className="text-lg font-extrabold">Make a cut-out</h1>
        <button className="btn btn-ghost !px-3 text-sm" onClick={onGallery}>
          Gallery
        </button>
      </header>
      <p className="mt-2 text-center text-xs text-[var(--ink-dim)]">
        The top cut-out a mod approves becomes tomorrow’s puzzle, credited to
        you.
      </p>

      <div
        className="mt-3 flex flex-wrap justify-center gap-1.5"
        role="radiogroup"
        aria-label="Fold"
      >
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

      <main className="relative my-2 flex min-h-0 flex-1 items-stretch gap-3">
        <div className="mat min-w-0 flex-1 rounded-3xl p-2">
          <Paper
            k={k}
            cuts={cuts}
            corners={tool.corners}
            closing={tool.closing}
            draft={tool.draft}
            onCorner={tool.onCorner}
            onMoveCorner={tool.move}
            disabled={false}
            snipKey={tool.snipKey}
          />
        </div>
        <figure
          className="flex w-[104px] flex-none flex-col items-center justify-center rounded-2xl py-2 mat"
          aria-live="polite"
        >
          <FlakeView
            flake={live}
            className="h-[88px] w-[88px]"
            label="Your cut-out, unfolded"
          />
          <figcaption className="mt-1 text-center text-xs font-semibold text-[var(--ink-dim)]">
            Unfolded
          </figcaption>
        </figure>
      </main>

      <p className="mb-2 flex items-center justify-center gap-1 text-sm font-semibold tabular-nums">
        <Scissors size={16} weight="fill" aria-hidden /> {cuts.length}/
        {MAX_CUTS} cuts
        <span className="font-normal text-[var(--ink-dim)]">
          {' '}
          ·{' '}
          {tool.closing
            ? 'tap the side to keep'
            : drafting
              ? 'tap the first dot to close'
              : 'tap corners to draw an outline'}
        </span>
      </p>
      <nav className="flex gap-2">
        <button
          className="btn btn-ghost"
          disabled={!cuts.length && !drafting && !tool.closing}
          onClick={tool.undo}
          aria-label="Undo"
        >
          <ArrowCounterClockwise size={16} weight="bold" aria-hidden />
        </button>
        {tool.closing ? (
          <>
            <button
              className="btn btn-ghost flex-1 whitespace-nowrap !px-3"
              onClick={() => tool.keep('in')}
            >
              Keep inside
            </button>
            <button
              className="btn btn-ghost flex-1 whitespace-nowrap !px-3"
              onClick={() => tool.keep('out')}
            >
              Keep outside
            </button>
          </>
        ) : drafting ? (
          <button
            className="btn btn-primary flex-1"
            disabled={tool.draft.length < 3}
            onClick={tool.snip}
          >
            <span className="inline-flex items-center gap-1">
              <Scissors size={16} weight="fill" aria-hidden /> Done
            </span>
          </button>
        ) : (
          <button
            className="btn btn-primary flex-1"
            disabled={busy || !cuts.length || submitted || !day.open}
            onClick={submit}
          >
            {submitted
              ? 'Shared ✓'
              : day.open
                ? 'Share to gallery'
                : 'Gallery closed'}
          </button>
        )}
      </nav>
      {me?.isMod && (
        <button
          className="mt-2 text-xs text-[var(--ink-dim)] underline"
          disabled={!cuts.length}
          onClick={copyJson}
        >
          Copy cut-out JSON (mods)
        </button>
      )}
    </div>
  );
};
