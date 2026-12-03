import { useEffect, useState } from 'react';
import { Flame, Scissors, Timer } from '@phosphor-icons/react';
import { showToast } from '@devvit/web/client';
import { foldName } from '../../shared/geometry';
import {
  formatTime,
  parLabel,
  percentBeaten,
  percentFaster,
  rankFor,
  solveSeconds,
  verdictFor,
} from '../../shared/rules';
import { countSnips, parOf } from '../../shared/scissors';
import type { Play, StateResponse } from '../../shared/types';
import { postJoin, postShare } from '../api';
import { Compare } from '../components/Compare';
import { Count } from '../components/Count';
import { FlakeView } from '../components/FlakeView';
import { Mascot } from '../components/Mascot';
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
  const perfect = play.best === 100;

  // the score rolls up from 0 once the card is on screen
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const r = requestAnimationFrame(() => setShown(play.best));
    return () => cancelAnimationFrame(r);
  }, [play.best]);

  const share = async () => {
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
    <div className="mx-auto flex h-full max-w-md flex-col px-5 pb-4 pt-4">
      <OldPostBanner day={day} />

      <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-dim)]">
        <Mascot
          className={`h-7 w-7 ${perfect ? 'flutter' : ''}`}
          mood={perfect ? 'wow' : 'happy'}
        />
        Snip #{day.n} · {foldName(day.target.k)}
      </div>

      {/* the one big number, centered on its digits with the % hanging */}
      <div className="mt-3 text-center">
        <p className="relative inline-block text-7xl font-black leading-none tracking-tight tabular-nums">
          <Count value={shown} duration={900} stagger={80} />
          <span className="absolute left-full top-1 pl-1 text-3xl font-extrabold">
            %
          </span>
        </p>
        <p className="mt-2 text-sm">
          <span className="font-bold">{verdictFor(play.best)}</span>
          <span className="text-[var(--ink-dim)]">
            {' '}
            · better than {percentBeaten(hist, play.best)}% of players
          </span>
        </p>
        {best && (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-2)] px-3 py-1 text-sm font-semibold tabular-nums">
            <Scissors size={14} weight="fill" aria-hidden /> {countSnips(best)}{' '}
            snips
            <span className="font-normal text-[var(--ink-dim)]">
              · {parLabel(countSnips(best), parOf(day.target), play.best)}
            </span>
          </p>
        )}
      </div>

      {/* hero: your cut-out on the mat; the target rides its corner as a satellite */}
      <section className="relative mt-6 mr-3 flex min-h-0 flex-1 items-center justify-center rounded-3xl px-5 pb-10 pt-6 mat">
        {best && (
          <Compare
            target={day.target}
            player={best}
            className={`aspect-square h-full max-h-[290px] min-h-0 ${perfect ? 'flutter' : ''}`}
          />
        )}
        <p className="absolute bottom-3 left-4 text-xs font-semibold text-[var(--ink-dim)]">
          You
        </p>
        {!perfect && (
          <p className="absolute bottom-3 right-4 flex gap-3 text-[11px] text-[var(--ink-dim)]">
            <span className="inline-flex items-center gap-1">
              <span className="inline-block w-3 border-t-[1.5px] border-dashed border-[#121213]" />{' '}
              target
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-2.5 w-2.5 rounded-[3px] bg-[var(--accent)]" />{' '}
              cut too much
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-2.5 w-2.5 rounded-[3px] border border-[var(--miss)] bg-[repeating-linear-gradient(45deg,var(--miss)_0_1.5px,transparent_1.5px_4px)]" />{' '}
              should be cut
            </span>
          </p>
        )}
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

      {/* one quiet line instead of a row of boxes */}
      <dl className="mt-4 flex items-center justify-center gap-4 text-sm">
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
          {seconds !== null && (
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

      <div className="mt-4 flex flex-col gap-2">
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
      <p className="mt-3 text-center text-xs text-[var(--ink-dim)]">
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
