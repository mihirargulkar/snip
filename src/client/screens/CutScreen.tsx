import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowCounterClockwise,
  Images,
  Question,
  Scissors,
} from '@phosphor-icons/react';
import { showLoginPrompt, showToast } from '@devvit/web/client';
import { MAX_CUTS, foldName, type Flake } from '../../shared/geometry';
import { hintFor, solvedOn } from '../../shared/rules';
import type { Play, StateResponse } from '../../shared/types';
import { postLock, postStart, postUnfold } from '../api';
import {
  Compare,
  CompareLegend,
  MatchOutline,
  MatchStamp,
} from '../components/Compare';
import { FlakeView } from '../components/FlakeView';
import { OldPostBanner } from '../components/OldPostBanner';
import { Paper } from '../components/Paper';
import { PieceIcon } from '../components/PieceIcon';
import { Tiles } from '../components/Tiles';
import { SolveTimer } from '../components/SolveTimer';
import { Tutorial } from '../components/Tutorial';
import { useScissors } from '../hooks';
import { budgetOf, parOf, pieceCenter } from '../../shared/scissors';

type Props = {
  state: StateResponse;
  onFinished: (play: Play) => void;
  onGallery: () => void;
};

export const CutScreen = ({ state, onFinished, onGallery }: Props) => {
  const { day, me } = state;
  const k = day.target.k;
  const par = parOf(day.target);
  const tool = useScissors(k, MAX_CUTS, budgetOf(day.target));
  const [play, setPlay] = useState<Play | null>(me?.play ?? null);
  const [unfolded, setUnfolded] = useState<{ flake: Flake } | null>(null); // score stays hidden until results
  const [busy, setBusy] = useState(false);
  const [offset, setOffset] = useState(0); // server clock − device clock
  // first-time players see the walkthrough before their first unfold
  const [tutorial, setTutorial] = useState(
    !!me?.firstTime && !me.play?.unfolds.length
  );

  // Start the solve clock (server-side, once) when the puzzle is opened, after any tutorial.
  const startedRef = useRef(false); // once per visit: reopening "How to play" mustn't call it again
  useEffect(() => {
    if (!me || me.play?.finished || tutorial || startedRef.current) return;
    startedRef.current = true;
    postStart()
      .then((res) => {
        setOffset(res.now - Date.now());
        if (res.play) setPlay(res.play);
      })
      .catch(() => undefined);
  }, [me, tutorial]);

  const used = play?.unfolds.length ?? 0;
  const drafting = tool.path.length > 0;

  // a finished cut's two pieces as choices, named by where they sit relative to each other
  const [hint, setHint] = useState<0 | 1 | null>(null);
  const choices = useMemo(() => {
    if (!tool.split) return null;
    const [a, b] = [
      pieceCenter(k, tool.cuts, tool.split[0]),
      pieceCenter(k, tool.cuts, tool.split[1]),
    ];
    const across = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]);
    const first: 0 | 1 = across ? (a[0] <= b[0] ? 0 : 1) : a[1] >= b[1] ? 0 : 1; // left / top first
    const second: 0 | 1 = first === 0 ? 1 : 0;
    return [
      { i: first, label: across ? 'Keep left' : 'Keep top' },
      { i: second, label: across ? 'Keep right' : 'Keep bottom' },
    ];
  }, [k, tool.split, tool.cuts]);
  // this unfold was the one that matched (not an earlier one, viewed again)
  const justMatched = !!play && solvedOn(play) === used;

  // the play just ended on this unfold: let the match moment (or the last comparison) play, then the results
  const ended = !!unfolded && !!play?.finished;
  // the parent hands a new callback each render, and a refetched play is a new object: neither restarts the timer
  const finish = useRef(onFinished);
  const latest = useRef(play);
  useEffect(() => {
    finish.current = onFinished;
    latest.current = play;
  });
  // the puzzle fades out just before the results fade up, so the hand-off is one motion, not a cut
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (!ended) return;
    const at = justMatched ? 2700 : 3000;
    const fade = setTimeout(() => setLeaving(true), at - 220);
    const t = setTimeout(() => latest.current && finish.current(latest.current), at);
    return () => {
      clearTimeout(fade);
      clearTimeout(t);
    };
  }, [ended, justMatched]);

  // a ref, not `busy`: a double tap lands before React re-renders the disabled button
  const inFlight = useRef(false);
  const unfold = async () => {
    if (!me) return showLoginPrompt();
    if (inFlight.current) return;
    inFlight.current = true;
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
      inFlight.current = false;
      setBusy(false);
    }
  };

  const lock = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      onFinished((await postLock()).play);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const helper = tool.out ? (
    <>
      <span className="font-bold text-[var(--accent)]">Out of snips.</span>{' '}
      {drafting ? 'Undo, move a point, or cancel' : 'Unfold, or undo a cut'}
    </>
  ) : tool.split ? (
    'Tap the piece to keep, or pick it below'
  ) : tool.path.length === 1 ? (
    'Tap a grid point to snip a straight line'
  ) : drafting ? (
    'Keep snipping. Reach an edge to finish the cut'
  ) : tool.cuts.length === 0 ? (
    'Tap an edge or the fold to start cutting'
  ) : (
    'Unfold to see it, or start another cut from an edge'
  );

  return (
    <div className={`cut-layout mx-auto flex h-full max-w-md flex-col px-4 pb-4 pt-3 ${leaving ? 'fade-away' : ''}`}>
      {tutorial && <Tutorial onDone={() => setTutorial(false)} />}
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

      {/* the target stays in view after an unfold too: that's what you compare against */}
      <figure className="mt-2 flex items-center gap-4 rounded-2xl bg-[var(--bg-3)] p-2 pr-4 shadow-[inset_0_0_0_1px_var(--line)]">
        <FlakeView
          flake={day.target}
          className="mat h-[88px] w-[88px] flex-none rounded-xl p-1.5"
          label="Today's target cut-out"
        />
        <figcaption className="text-sm leading-snug text-[var(--ink-dim)]">
          <span className="block font-bold text-[var(--ink)]">
            {day.name ??
              (day.makerName
                ? `u/${day.makerName}'s cut-out`
                : unfolded
                  ? 'The target'
                  : 'Make this')}
          </span>
          {unfolded
            ? 'Compare it with yours below.'
            : 'Cut the folded paper so it unfolds into this shape.'}
        </figcaption>
      </figure>

      <main className="mat relative my-3 flex min-h-0 flex-1 items-center justify-center rounded-3xl p-3">
        {unfolded ? (
          // a miss keeps a strip free at the bottom for the legend, so it never sits on the shape
          <div className={`relative h-full w-full ${!justMatched && play ? 'pb-6' : ''}`}>
            {/* the paper and the traced outline lift together */}
            <div
              key={used}
              className={`relative h-full w-full ${justMatched ? 'match-lift' : play ? 'compare-under' : ''}`}
            >
              <FlakeView
                flake={unfolded.flake}
                animateUnfold
                className="h-full w-full"
                label="Your unfolded cut-out"
              />
              {justMatched && (
                <MatchOutline target={day.target} player={unfolded.flake} />
              )}
            </div>
            {/* a miss: once the paper has opened, the comparison with the target fades in over it */}
            {!justMatched && play && (
              <div key={`c${used}`} className="compare-in absolute inset-0">
                <Compare
                  target={day.target}
                  player={unfolded.flake}
                  className="h-full w-full"
                />
              </div>
            )}
          </div>
        ) : (
          // back from an unfold (Try again), the folded paper fades back in rather than snapping
          <div className="screen-in h-full w-full">
            <Paper
              k={k}
              cuts={tool.cuts}
              path={tool.path}
              split={tool.split}
              onTap={tool.onTap}
              onMove={tool.move}
              {...(hint !== null ? { keepHint: hint } : {})}
              out={tool.out}
              disabled={busy || !!play?.finished}
              snipKey={tool.snipKey}
              intro={!play?.finished}
              introWait={tutorial}
            />
          </div>
        )}
        {/* the stamp lands on the mat above the shape, not on it */}
        {unfolded && justMatched && <MatchStamp key={`m${used}`} />}
        {unfolded && !justMatched && play && (
          <CompareLegend
            key={`l${used}`}
            className="compare-in absolute bottom-3 right-4"
          />
        )}
      </main>

      <p className="mb-2 text-center text-sm text-[var(--ink-dim)]">
        {unfolded ? (
          play && solvedOn(play) ? (
            <span className="font-bold text-[var(--ink)]">
              Match! Solved on unfold {used}
            </span>
          ) : play?.finished ? (
            'Out of unfolds. See how close you got'
          ) : (
            <>
              <span className="font-bold text-[var(--ink)]">
                {hintFor(play?.unfolds.at(-1) ?? 0)}.
              </span>{' '}
              Adjust your cut and try again
            </>
          )
        ) : (
          helper
        )}
      </p>

      <p className="mb-2 flex items-center justify-center gap-3 text-sm font-semibold tabular-nums">
        <span
          key={tool.refused}
          className={`inline-flex items-center gap-1 transition-colors duration-150 ${tool.out ? 'text-[var(--accent)]' : ''} ${tool.refused ? 'nudge' : ''}`}
          aria-label={`${tool.used} of ${tool.budget} snips used, par ${par}`}
        >
          <Scissors size={16} weight="fill" aria-hidden /> {tool.used}/
          {tool.budget} snips
          <span className="font-normal text-[var(--ink-dim)]">· par {par}</span>
        </span>
        <Tiles unfolds={play?.unfolds ?? []} />
      </p>

      <nav className="flex justify-center gap-2">
        {unfolded ? (
          play?.finished ? (
            // the results open on their own once the moment has played; the row keeps its height
            <div className="h-11" aria-hidden />
          ) : (
            <>
              <button className="btn btn-ghost" disabled={busy} onClick={lock}>
                Give up
              </button>
              <button
                className="btn btn-primary flex-1"
                onClick={() => setUnfolded(null)}
              >
                Try again
              </button>
            </>
          )
        ) : tool.split && choices ? (
          // the cut is done: the choice is which piece to keep, so that's what the buttons are
          <>
            <button
              className="btn btn-ghost"
              onClick={tool.undo}
              aria-label="Undo the last snip"
            >
              <ArrowCounterClockwise size={16} weight="bold" aria-hidden />
            </button>
            {choices.map(({ i, label }) => (
              <button
                key={i}
                className="btn btn-primary flex-1 gap-1.5 whitespace-nowrap !px-3"
                onClick={() => {
                  setHint(null);
                  tool.keep(i);
                }}
                onPointerEnter={() => setHint(i)}
                onPointerLeave={() => setHint(null)}
                onFocus={() => setHint(i)}
                onBlur={() => setHint(null)}
              >
                <PieceIcon k={k} cuts={tool.cuts} piece={tool.split![i]!} />
                {label}
              </button>
            ))}
          </>
        ) : drafting ? (
          <>
            <button
              className="btn btn-ghost"
              onClick={tool.undo}
              aria-label="Undo the last snip"
            >
              <ArrowCounterClockwise size={16} weight="bold" aria-hidden />
            </button>
            <button className="btn btn-ghost flex-1" onClick={tool.cancel}>
              Cancel this cut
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
              disabled={
                busy || tool.cuts.length === 0 || tool.used > tool.budget
              }
              onClick={unfold}
            >
              {busy ? 'Unfolding…' : 'Unfold'}
            </button>
          </>
        )}
      </nav>
    </div>
  );
};
