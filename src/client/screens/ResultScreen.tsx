import { useEffect, useState } from 'react';
import { Flame } from '@phosphor-icons/react';
import { showToast } from '@devvit/web/client';
import { foldName } from '../../shared/geometry';
import { formatTime, percentBeaten, percentFaster, rankFor, solveSeconds } from '../../shared/rules';
import type { Play, StateResponse } from '../../shared/types';
import { postJoin, postShare } from '../api';
import { Compare } from '../components/Compare';
import { FlakeView } from '../components/FlakeView';
import { Mascot } from '../components/Mascot';
import { OldPostBanner } from '../components/OldPostBanner';
import { Count } from '../components/Count';

type Props = { state: StateResponse; play: Play; onMakeOwn: () => void; onGallery: () => void };

export const ResultScreen = ({ state, play, onMakeOwn, onGallery }: Props) => {
  const { day, me, hist, times, players } = state;
  const best = play.flakes[play.unfolds.indexOf(play.best)];
  const [shared, setShared] = useState(false);
  const [joined, setJoined] = useState(false);
  const streak = me?.streak ?? 0;
  // the score rolls up from 0 once the card is on screen
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const r = requestAnimationFrame(() => setShown(play.best));
    return () => cancelAnimationFrame(r);
  }, [play.best]);
  const seconds = solveSeconds(play);
  const perfect = play.best === 100;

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
    <div className="mx-auto flex h-full max-w-md flex-col items-center px-5 pb-4 pt-4 text-center">
      <OldPostBanner day={day} />
      <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-dim)]">
        <Mascot className={`h-8 w-8 ${perfect ? 'flutter' : ''}`} mood={perfect ? 'wow' : 'happy'} />
        Snip #{day.n} · {foldName(day.target.k)}
      </div>
      {/* centered on its digits; the % hangs outside the centering */}
      <p className="relative mt-2 text-6xl font-black tabular-nums leading-none">
        <Count value={shown} duration={900} stagger={80} />
        <span className="absolute left-full top-0 pl-0.5 text-3xl">%</span>
      </p>
      <p className="mt-1 text-sm text-[var(--ink-dim)]">{perfect ? 'Perfect snip' : 'Best match'}</p>

      <div className="my-3 flex w-full min-h-0 flex-1 items-center justify-center gap-3">
        {best && (
          <figure className="flex h-full max-h-64 flex-[3] flex-col items-center">
            <Compare target={day.target} player={best} className={`aspect-square h-full min-h-0 ${perfect ? 'flutter' : ''}`} />
            <figcaption className="mt-1 text-xs font-semibold text-[var(--ink-dim)]">You</figcaption>
          </figure>
        )}
        <figure className="flex h-full max-h-36 flex-[2] flex-col items-center">
          <FlakeView flake={day.target} className="aspect-square h-full min-h-0" label="Today's target" />
          <figcaption className="mt-1 text-xs text-[var(--ink-dim)]">
            Target{day.makerName ? ` · u/${day.makerName}` : ''}
          </figcaption>
        </figure>
      </div>
      <p className="mb-3 flex justify-center gap-4 text-xs text-[var(--ink-dim)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-[3px] bg-[var(--accent)]" /> cut, should stay
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-[3px] border border-[var(--miss)] bg-[repeating-linear-gradient(45deg,var(--miss)_0_2px,transparent_2px_5px)]" /> should be cut
        </span>
      </p>

      <dl className="mb-4 grid w-full grid-cols-3 gap-2 text-sm">
        <div className="rounded-2xl bg-[var(--bg-2)] px-2 py-2">
          <dt className="text-xs text-[var(--ink-dim)]">Time</dt>
          <dd className="font-bold tabular-nums">{seconds === null ? '—' : formatTime(seconds)}</dd>
          {seconds !== null && <dd className="text-[11px] text-[var(--ink-dim)]">faster than {percentFaster(times, seconds)}%</dd>}
        </div>
        <div className="rounded-2xl bg-[var(--bg-2)] px-2 py-2">
          <dt className="text-xs text-[var(--ink-dim)]">Score</dt>
          <dd className="font-bold tabular-nums">{play.best}%</dd>
          <dd className="text-[11px] text-[var(--ink-dim)]">beat {percentBeaten(hist, play.best)}%</dd>
        </div>
        <div className="rounded-2xl bg-[var(--bg-2)] px-2 py-2">
          <dt className="text-xs text-[var(--ink-dim)]">Streak</dt>
          <dd className="inline-flex items-center gap-1 font-bold tabular-nums">
            <Flame size={16} weight="fill" className="text-[var(--accent)]" aria-hidden /> {streak}
          </dd>
          <dd className="text-[11px] text-[var(--ink-dim)]">{rankFor(streak)}</dd>
        </div>
      </dl>

      <div className="flex w-full flex-col gap-2">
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
      <p className="mt-3 text-xs text-[var(--ink-dim)]">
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
