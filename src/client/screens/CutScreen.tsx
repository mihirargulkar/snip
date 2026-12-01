import { useState } from 'react';
import { ArrowCounterClockwise, Eye, Images, Scissors } from '@phosphor-icons/react';
import { showLoginPrompt, showToast } from '@devvit/web/client';
import { MAX_CUTS, foldName, type Flake } from '../../shared/geometry';
import { MAX_UNFOLDS } from '../../shared/rules';
import type { Play, StateResponse } from '../../shared/types';
import { postLock, postUnfold } from '../api';
import { DiffCanvas } from '../components/DiffCanvas';
import { FlakeView } from '../components/FlakeView';
import { OldPostBanner } from '../components/OldPostBanner';
import { Paper } from '../components/Paper';
import { useCutTool } from '../hooks';

type Props = { state: StateResponse; onFinished: (play: Play) => void; onGallery: () => void };

export const CutScreen = ({ state, onFinished, onGallery }: Props) => {
  const { day, me } = state;
  const k = day.target.k;
  const tool = useCutTool(me?.play?.flakes.at(-1)?.cuts ?? [], MAX_CUTS);
  const [play, setPlay] = useState<Play | null>(me?.play ?? null);
  const [unfolded, setUnfolded] = useState<{ flake: Flake; score: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const used = play?.unfolds.length ?? 0;
  const left = MAX_UNFOLDS - used;
  const drafting = tool.draft.length > 0;
  // live preview: committed cuts plus the shape being outlined right now
  const live: Flake = { k, cuts: tool.draft.length >= 3 ? [...tool.cuts, tool.draft] : tool.cuts };

  const unfold = async () => {
    if (!me) return showLoginPrompt();
    const flake: Flake = { k, cuts: tool.cuts };
    setBusy(true);
    try {
      const res = await postUnfold(flake);
      if (res.score === null) {
        showToast('You already finished today');
        return onFinished(res.play);
      }
      setPlay(res.play);
      setUnfolded({ flake, score: res.score });
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const lock = async () => {
    setBusy(true);
    try {
      onFinished((await postLock()).play);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const helper = drafting
    ? tool.draft.length < 3
      ? 'Keep tapping corners around the piece to cut out'
      : 'Tap the first dot (or Snip) to cut it out'
    : used > 0
      ? 'Cut along the dashed blue guide'
      : tool.cuts.length === 0
        ? 'Tap corners to outline a piece to cut out'
        : 'Check “Yours” above, then Unfold to score it';

  return (
    <div className="mx-auto flex h-full max-w-md flex-col px-4 pb-4 pt-3">
      <OldPostBanner day={day} />
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-extrabold leading-tight">Snip #{day.n}</h1>
          <p className="text-xs text-[var(--ink-dim)]">
            {foldName(k)}
            {day.makerName ? ` · by u/${day.makerName}` : ''}
          </p>
        </div>
        <button className="btn btn-ghost !px-3 text-xs" onClick={onGallery} aria-label="Community gallery">
          <span className="inline-flex items-center gap-1">
            <Images size={16} weight="fill" aria-hidden /> Gallery
          </span>
        </button>
      </header>

      {!unfolded && (
        <div className="mt-2 grid grid-cols-2 gap-3">
          <figure className="flex flex-col items-center rounded-2xl bg-[var(--bg-2)] py-2">
            <FlakeView flake={day.target} className="h-[88px] w-[88px]" label="Today's target cut-out" />
            <figcaption className="mt-1 text-xs font-semibold text-[var(--ink-dim)]">Target</figcaption>
          </figure>
          <figure className="flex flex-col items-center rounded-2xl bg-[var(--bg-2)] py-2" aria-live="polite">
            <FlakeView flake={live} className="h-[88px] w-[88px]" label="Your cut-out so far, unfolded" />
            <figcaption className="mt-1 text-xs font-semibold text-[var(--ink-dim)]">Yours, unfolded</figcaption>
          </figure>
        </div>
      )}

      <main className="relative my-2 flex min-h-0 flex-1 items-center justify-center">
        {unfolded ? (
          <div className="relative aspect-square h-full max-h-[340px] max-w-full">
            <FlakeView key={used} flake={unfolded.flake} animateUnfold className="h-full w-full" label="Your unfolded cut-out" />
            <DiffCanvas target={day.target} player={unfolded.flake} />
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 animate-[fadein_300ms_ease_900ms_both] rounded-full bg-[var(--bg-2)] px-4 py-1.5 text-sm font-bold shadow-lg">
              {unfolded.score === 100 ? 'Perfect snip' : `${unfolded.score}% match`}
            </div>
          </div>
        ) : (
          <Paper
            k={k}
            cuts={tool.cuts}
            draft={tool.draft}
            onCorner={tool.onCorner}
            disabled={busy || !!play?.finished}
            guide={used > 0 ? day.target.cuts : undefined}
            snipKey={tool.snipKey}
          />
        )}
      </main>

      {unfolded ? (
        <p className="mb-2 flex justify-center gap-4 text-xs text-[var(--ink-dim)]">
          <span>
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--accent)] align-middle" /> cut, should stay
          </span>
          <span>
            <span className="inline-block h-2.5 w-2.5 rounded-sm border-2 border-[var(--miss)] align-middle" /> should be cut
          </span>
        </p>
      ) : (
        <p className="mb-2 text-center text-sm text-[var(--ink-dim)]">{helper}</p>
      )}

      <p className="mb-2 flex items-center justify-center gap-3 text-sm font-semibold tabular-nums">
        <span className="inline-flex items-center gap-1">
          <Scissors size={16} weight="fill" aria-hidden /> {tool.cuts.length}/{MAX_CUTS} cuts
        </span>
        <span className="inline-flex items-center gap-1">
          <Eye size={16} weight="fill" aria-hidden /> {left} unfold{left === 1 ? '' : 's'} left
        </span>
        {play && play.unfolds.length > 0 && <span>best {play.best}%</span>}
      </p>

      <nav className="flex justify-center gap-2">
        {unfolded ? (
          play?.finished ? (
            <button className="btn btn-primary flex-1" onClick={() => play && onFinished(play)}>
              See results
            </button>
          ) : (
            <>
              <button className="btn btn-ghost flex-1" onClick={() => setUnfolded(null)}>
                Refold
              </button>
              <button className="btn btn-primary flex-1" disabled={busy} onClick={lock}>
                Lock it in
              </button>
            </>
          )
        ) : drafting ? (
          <>
            <button className="btn btn-ghost" onClick={tool.undo} aria-label="Undo last corner">
              <ArrowCounterClockwise size={16} weight="bold" aria-hidden />
            </button>
            <button className="btn btn-ghost" onClick={tool.cancel}>
              Cancel
            </button>
            <button className="btn btn-primary flex-1" disabled={tool.draft.length < 3} onClick={tool.snip}>
              <span className="inline-flex items-center gap-1">
                <Scissors size={16} weight="fill" aria-hidden /> Snip
              </span>
            </button>
          </>
        ) : (
          <>
            <button className="btn btn-ghost" disabled={tool.cuts.length === 0 || busy} onClick={tool.undo} aria-label="Undo last cut">
              <span className="inline-flex items-center gap-1">
                <ArrowCounterClockwise size={16} weight="bold" aria-hidden /> Undo
              </span>
            </button>
            <button className="btn btn-primary flex-1" disabled={busy || tool.cuts.length === 0} onClick={unfold}>
              {busy ? 'Unfolding…' : 'Unfold'}
            </button>
            {used > 0 && (
              <button className="btn btn-ghost" disabled={busy} onClick={lock}>
                Lock in
              </button>
            )}
          </>
        )}
      </nav>
    </div>
  );
};
