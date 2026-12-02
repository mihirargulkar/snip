import { useEffect, useState } from 'react';
import {
  ArrowCounterClockwise,
  Eye,
  Images,
  Question,
  Scissors,
} from '@phosphor-icons/react';
import { showLoginPrompt, showToast } from '@devvit/web/client';
import { MAX_CUTS, foldName, type Flake } from '../../shared/geometry';
import { MAX_UNFOLDS } from '../../shared/rules';
import type { Play, StateResponse } from '../../shared/types';
import { postLock, postStart, postUnfold } from '../api';
import { FlakeView } from '../components/FlakeView';
import { OldPostBanner } from '../components/OldPostBanner';
import { Paper } from '../components/Paper';
import { SolveTimer } from '../components/SolveTimer';
import { FoldHint, Tutorial } from '../components/Tutorial';
import { foldSeen, markFoldSeen } from '../foldsSeen';
import { useCutTool } from '../hooks';

type Props = {
  state: StateResponse;
  onFinished: (play: Play) => void;
  onGallery: () => void;
};

export const CutScreen = ({ state, onFinished, onGallery }: Props) => {
  const { day, me } = state;
  const k = day.target.k;
  const tool = useCutTool(k, MAX_CUTS);
  const [play, setPlay] = useState<Play | null>(me?.play ?? null);
  const [unfolded, setUnfolded] = useState<{ flake: Flake } | null>(null); // score stays hidden until results
  const [busy, setBusy] = useState(false);
  const [offset, setOffset] = useState(0); // server clock − device clock
  // first-time players see the walkthrough before their first unfold
  const [tutorial, setTutorial] = useState(
    !!me?.firstTime && !me.play?.unfolds.length
  );
  // a fold you haven't met yet gets its one-card explainer (after the tutorial, if both apply)
  const [foldHint, setFoldHint] = useState(
    k !== 1 && !me?.play?.finished && !foldSeen(k)
  );

  // Start the solve clock (server-side, once) when the puzzle is opened, after any tutorial.
  useEffect(() => {
    if (!me || me.play?.finished || tutorial || foldHint) return;
    postStart()
      .then((res) => {
        setOffset(res.now - Date.now());
        if (res.play) setPlay(res.play);
      })
      .catch(() => undefined);
  }, [me, tutorial, foldHint]);

  const used = play?.unfolds.length ?? 0;
  const left = MAX_UNFOLDS - used;
  const drafting = tool.draft.length > 0;

  const unfold = async () => {
    if (!me) return showLoginPrompt();
    const flake: Flake = { k, cuts: tool.cuts };
    setBusy(true);
    try {
      // if opening the puzzle didn't start the clock (network blip), start it before the first unfold
      if (!play?.startedAt) {
        const s = await postStart().catch(() => null);
        if (s) setOffset(s.now - Date.now());
      }
      const res = await postUnfold(flake);
      if (res.score === null) {
        showToast('You already finished today');
        return onFinished(res.play);
      }
      setPlay(res.play);
      setUnfolded({ flake });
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

  const helper = tool.closing
    ? 'Tap the side to keep. The other side gets cut away'
    : drafting
      ? tool.draft.length < 3
        ? 'Keep tapping corners to draw the outline'
        : 'Tap the first dot (or Done) to close it'
      : used > 0 && tool.cuts.length > 0
        ? 'Adjust your cuts: drag corners, add or undo cuts'
        : tool.cuts.length === 0
          ? 'Tap corners to draw an outline on the paper'
          : 'Drag any corner to adjust, then Unfold to see how close you got';

  return (
    <div className="mx-auto flex h-full max-w-md flex-col px-4 pb-4 pt-3">
      {tutorial ? (
        <Tutorial
          onDone={() => {
            setTutorial(false);
            if (k !== 1) setFoldHint(true);
          }}
        />
      ) : (
        foldHint && (
          <FoldHint
            k={k}
            onDone={() => {
              markFoldSeen(k);
              setFoldHint(false);
            }}
          />
        )
      )}
      <OldPostBanner day={day} />
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-extrabold leading-tight">
            Snip #{day.n}
          </h1>
          <p className="text-xs text-[var(--ink-dim)]">
            {foldName(k)}
            {day.makerName ? ` · by u/${day.makerName}` : ''}
          </p>
        </div>
        <SolveTimer
          startedAt={play?.startedAt}
          offset={offset}
          finishedAt={play?.finishedAt}
        />
        <div className="flex gap-2">
          <button
            className="btn btn-ghost grid h-11 w-11 place-items-center !p-0"
            onClick={() => setTutorial(true)}
            aria-label="How to play"
          >
            <Question size={18} weight="bold" aria-hidden />
          </button>
          <button
            className="btn btn-ghost !px-3 text-xs"
            onClick={onGallery}
            aria-label="Community gallery"
          >
            <span className="inline-flex items-center gap-1">
              <Images size={16} weight="fill" aria-hidden /> Gallery
            </span>
          </button>
        </div>
      </header>

      {!unfolded && (
        <figure className="mt-2 flex items-center gap-4 rounded-2xl bg-[var(--bg-3)] p-2 pr-4 shadow-[inset_0_0_0_1px_var(--line)]">
          <FlakeView
            flake={day.target}
            className="mat h-[88px] w-[88px] flex-none rounded-xl p-1.5"
            label="Today's target cut-out"
          />
          <figcaption className="text-sm leading-snug text-[var(--ink-dim)]">
            <span className="block font-bold text-[var(--ink)]">Make this</span>
            Cut the folded paper so it unfolds into this shape.
          </figcaption>
        </figure>
      )}

      <main className="mat relative my-3 flex min-h-0 flex-1 items-center justify-center rounded-3xl p-3">
        {unfolded ? (
          <div className="relative aspect-square h-full max-h-[340px] max-w-full">
            <FlakeView
              key={used}
              flake={unfolded.flake}
              animateUnfold
              className="h-full w-full"
              label="Your unfolded cut-out"
            />
          </div>
        ) : (
          <Paper
            k={k}
            cuts={tool.cuts}
            corners={tool.corners}
            closing={tool.closing}
            draft={tool.draft}
            onCorner={tool.onCorner}
            onMoveCorner={tool.move}
            disabled={busy || !!play?.finished}
            snipKey={tool.snipKey}
          />
        )}
      </main>

      <p className="mb-2 text-center text-sm text-[var(--ink-dim)]">
        {unfolded
          ? play?.finished
            ? 'See how it compares in your results'
            : 'Refold to adjust, or lock it in'
          : helper}
      </p>

      <p className="mb-2 flex items-center justify-center gap-3 text-sm font-semibold tabular-nums">
        <span className="inline-flex items-center gap-1">
          <Scissors size={16} weight="fill" aria-hidden /> {tool.cuts.length}/
          {MAX_CUTS} cuts
        </span>
        <span className="inline-flex items-center gap-1">
          <Eye size={16} weight="fill" aria-hidden /> {left} unfold
          {left === 1 ? '' : 's'} left
        </span>
      </p>

      <nav className="flex justify-center gap-2">
        {unfolded ? (
          play?.finished ? (
            <button
              className="btn btn-primary flex-1"
              onClick={() => play && onFinished(play)}
            >
              See results
            </button>
          ) : (
            <>
              <button
                className="btn btn-ghost flex-1"
                onClick={() => setUnfolded(null)}
              >
                Refold
              </button>
              <button
                className="btn btn-primary flex-1"
                disabled={busy}
                onClick={lock}
              >
                Lock it in
              </button>
            </>
          )
        ) : tool.closing ? (
          <>
            <button
              className="btn btn-ghost"
              onClick={tool.undo}
              aria-label="Reopen the outline"
            >
              <ArrowCounterClockwise size={16} weight="bold" aria-hidden />
            </button>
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
          <>
            <button
              className="btn btn-ghost"
              onClick={tool.undo}
              aria-label="Undo last corner"
            >
              <ArrowCounterClockwise size={16} weight="bold" aria-hidden />
            </button>
            <button className="btn btn-ghost" onClick={tool.cancel}>
              Cancel
            </button>
            <button
              className="btn btn-primary flex-1"
              disabled={tool.draft.length < 3}
              onClick={tool.snip}
            >
              <span className="inline-flex items-center gap-1">
                <Scissors size={16} weight="fill" aria-hidden /> Done
              </span>
            </button>
          </>
        ) : (
          <>
            <button
              className="btn btn-ghost"
              disabled={tool.cuts.length === 0 || busy}
              onClick={tool.undo}
              aria-label="Undo last cut"
            >
              <span className="inline-flex items-center gap-1">
                <ArrowCounterClockwise size={16} weight="bold" aria-hidden />{' '}
                Undo
              </span>
            </button>
            <button
              className="btn btn-primary flex-1"
              disabled={busy || tool.cuts.length === 0}
              onClick={unfold}
            >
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
