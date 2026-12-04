import { useEffect, useRef, useState } from 'react';
import { Flame, Scissors, Timer } from '@phosphor-icons/react';
import { showToast } from '@devvit/web/client';
import { foldName } from '../../shared/geometry';
import {
  MAX_UNFOLDS,
  attemptBucket,
  formatTime,
  parLabel,
  percentBeaten,
  percentFaster,
  rankFor,
  solveSeconds,
  solvedOn,
  verdictFor,
} from '../../shared/rules';
import { countSnips, parOf } from '../../shared/scissors';
import type { Play, StateResponse } from '../../shared/types';
import { postJoin, postShare } from '../api';
import { Compare, CompareLegend, MatchOutline } from '../components/Compare';
import { Count } from '../components/Count';
import { FlakeView } from '../components/FlakeView';
import { Mascot } from '../components/Mascot';
import { Tiles } from '../components/Tiles';
import { OldPostBanner } from '../components/OldPostBanner';

type Props = {
  state: StateResponse;
  play: Play;
  onMakeOwn: () => void;
  onGallery: () => void;
};

export const ResultScreen = ({ state, play, onMakeOwn, onGallery }: Props) => {
  const { day, me, hist, times, players } = state;
  const best = play.flakes[play.unfolds.indexOf(play.best)];
  const [shared, setShared] = useState(false);
  const [joined, setJoined] = useState(false);
  const streak = me?.streak ?? 0;
  const seconds = solveSeconds(play);
  const solved = solvedOn(play);
  const firstTry = solved === 1;
  const beaten = percentBeaten(hist, attemptBucket(play));

  // the attempts number rolls up once the card is on screen
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const r = requestAnimationFrame(() => setShown(solved ?? 0));
    return () => cancelAnimationFrame(r);
  }, [solved]);

  const sharing = useRef(false); // a double tap would post twice (the second gets "already shared")
  const share = async () => {
    if (sharing.current) return;
    sharing.current = true;
    try {
      const res = await postShare();
      if (res.ok) {
        setShared(true);
        showToast('Shared to the comments');
      } else {
        await navigator.clipboard.writeText(res.text);
        showToast('Copied! Paste it in the comments');
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not share');
    } finally {
      sharing.current = false;
    }
  };

  const join = async () => {
    try {
      await postJoin();
      setJoined(true);
      showToast('Joined. See you tomorrow');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not join');
    }
  };

  return (
    <div className="mx-auto flex h-full max-w-md flex-col overflow-y-auto px-5 pb-4 pt-4">
      <OldPostBanner day={day} />

      <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-dim)]">
        <Mascot
          className={`h-7 w-7 ${firstTry ? 'flutter' : ''}`}
          mood={firstTry ? 'wow' : 'happy'}
        />
        Snip #{day.n} · {foldName(day.target.k)}
      </div>

      {/* the one big number: the unfold that matched (X if none), out of the six you get */}
      <div className="mt-3 text-center">
        <p
          className="rise relative inline-block text-7xl font-black leading-none tracking-tight tabular-nums [@media(max-height:720px)]:text-5xl"
          aria-label={`${solved ?? 'X'} out of ${MAX_UNFOLDS}`}
        >
          {solved === null ? 'X' : <Count value={shown} duration={700} />}
          <span className="absolute left-full top-1 pl-1 text-3xl font-extrabold text-[var(--ink-dim)]">
            /{MAX_UNFOLDS}
          </span>
        </p>
        <div className="rise mt-3" style={{ animationDelay: '120ms' }}>
          <Tiles unfolds={play.unfolds} big />
        </div>
        <p
          className="rise mt-3 text-xl font-extrabold tracking-tight"
          style={{ animationDelay: '220ms' }}
        >
          {verdictFor(solved)}
        </p>
        {/* only when someone actually did worse (the first finisher of the day beats nobody yet) */}
        {solved !== null && beaten > 0 && (
          <p
            className="rise text-sm text-[var(--ink-dim)]"
            style={{ animationDelay: '260ms' }}
          >
            better than {beaten}% of players
          </p>
        )}
        {best && (
          <p
            className="rise mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-2)] px-3 py-1 text-sm font-semibold tabular-nums"
            style={{ animationDelay: '320ms' }}
          >
            <Scissors size={14} weight="fill" aria-hidden /> {countSnips(best)}{' '}
            {countSnips(best) === 1 ? 'snip' : 'snips'}
            <span className="font-normal text-[var(--ink-dim)]">
              · {parLabel(countSnips(best), parOf(day.target), solved !== null)}
            </span>
          </p>
        )}
      </div>

      {solved !== null && best ? (
        // solved: your cut-out is the trophy. It rises onto the mat under a soft light, the target's
        // outline traces around it (they match) and the paper lifts
        <section
          style={{ animationDelay: '300ms' }}
          className="result-moment rise relative mt-6 flex min-h-[280px] [@media(max-height:720px)]:mt-3 flex-1 shrink-0 items-center justify-center overflow-hidden rounded-3xl px-5 py-6 mat"
        >
          <div
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgb(255_255_255/0.16),transparent_62%)]"
            aria-hidden
          />
          <div className="result-rise relative aspect-square h-full max-h-[290px] min-h-0">
            <div className="match-lift relative h-full w-full">
              <FlakeView
                flake={best}
                className="h-full w-full"
                label="Your cut-out"
              />
              <MatchOutline target={day.target} player={best} />
            </div>
          </div>
        </section>
      ) : (
        // not solved: the comparison shows what to cut and what to keep; the target rides its corner
        <section
          style={{ animationDelay: '380ms' }}
          className="result-rise relative mt-6 mr-3 flex min-h-[260px] [@media(max-height:720px)]:mt-4 flex-1 shrink-0 items-center justify-center rounded-3xl px-5 pb-10 pt-6 mat"
        >
          {best && (
            <Compare
              target={day.target}
              player={best}
              className="aspect-square h-full max-h-[290px] min-h-0"
            />
          )}
          <p className="absolute bottom-3 left-4 text-xs font-semibold text-[var(--ink-dim)]">
            You
          </p>
          <CompareLegend className="absolute bottom-3 right-4" />
          <figure className="absolute -right-3 -top-5 flex w-[84px] flex-col items-center rounded-2xl px-2 pb-1.5 pt-2 mat ring-4 ring-[var(--bg)] shadow-[0_8px_24px_rgb(0_0_0/0.22)]">
            <FlakeView
              flake={day.target}
              className="h-14 w-14"
              label="Today's target"
            />
            <figcaption className="mt-0.5 text-[11px] font-semibold text-[var(--ink-dim)]">
              Target
            </figcaption>
          </figure>
        </section>
      )}

      {/* one quiet line instead of a row of boxes */}
      <dl
        className="rise mt-4 flex items-center justify-center gap-4 text-sm"
        style={{ animationDelay: '520ms' }}
      >
        <div className="flex items-center gap-1.5">
          <dt className="sr-only">Time</dt>
          <Timer
            size={16}
            weight="fill"
            className="text-[var(--ink-dim)]"
            aria-hidden
          />
          <dd className="font-bold tabular-nums">
            {seconds === null ? '—' : formatTime(seconds)}
          </dd>
          {seconds !== null && percentFaster(times, seconds) > 0 && (
            <dd className="text-[var(--ink-dim)]">
              faster than {percentFaster(times, seconds)}%
            </dd>
          )}
        </div>
        <span className="h-4 w-px bg-[var(--ink-dim)] opacity-40" aria-hidden />
        <div className="flex items-center gap-1.5">
          <dt className="sr-only">Streak</dt>
          <Flame
            size={16}
            weight="fill"
            className="text-[var(--accent)]"
            aria-hidden
          />
          <dd className="font-bold tabular-nums">{streak}</dd>
          <dd className="text-[var(--ink-dim)]">{rankFor(streak)}</dd>
        </div>
      </dl>

      <div
        className="rise mt-4 flex flex-col gap-2"
        style={{ animationDelay: '600ms' }}
      >
        <button className="btn btn-primary" onClick={share} disabled={shared}>
          {shared ? 'Shared ✓' : 'Share result'}
        </button>
        <div className="flex gap-2">
          <button className="btn btn-ghost flex-1" onClick={onGallery}>
            Gallery
          </button>
          <button className="btn btn-ghost flex-1" onClick={onMakeOwn}>
            Make your own
          </button>
        </div>
      </div>
      <p
        className="rise mt-3 text-center text-xs text-[var(--ink-dim)]"
        style={{ animationDelay: '660ms' }}
      >
        {players} snipped today ·{' '}
        {joined ? (
          'joined ✓'
        ) : (
          <button className="underline underline-offset-2" onClick={join}>
            Join r/{state.subredditName} for tomorrow’s
          </button>
        )}
      </p>
    </div>
  );
};
