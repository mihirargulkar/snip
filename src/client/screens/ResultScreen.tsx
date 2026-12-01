import { useState } from 'react';
import { showToast } from '@devvit/web/client';
import { foldName } from '../../shared/geometry';
import { percentBeaten, rankFor } from '../../shared/rules';
import type { Play, StateResponse } from '../../shared/types';
import { postJoin, postShare } from '../api';
import { FlakeView } from '../components/FlakeView';

type Props = { state: StateResponse; play: Play; onMakeOwn: () => void };

export const ResultScreen = ({ state, play, onMakeOwn }: Props) => {
  const { day, me, hist, players } = state;
  const best = play.flakes[play.unfolds.indexOf(play.best)];
  const [shared, setShared] = useState(false);
  const [joined, setJoined] = useState(false);
  const streak = me?.streak ?? 0;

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
      showToast('Joined. See you tomorrow ✂️');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not join');
    }
  };

  return (
    <div className="mx-auto flex h-full max-w-md flex-col items-center px-5 pb-4 pt-4 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--ink-dim)]">
        Snip #{day.n} · {foldName(day.target.k)}
      </p>
      <p className="mt-1 text-6xl font-black tabular-nums leading-none">{play.best}%</p>
      <p className="mt-1 text-sm text-[var(--ink-dim)]">{play.best === 100 ? 'Perfect snip ✨' : 'best match'}</p>

      <div className="my-4 flex w-full min-h-0 flex-1 items-center justify-center gap-4">
        {best && (
          <figure className="flex h-full max-h-40 flex-1 flex-col items-center">
            <FlakeView flake={best} className="aspect-square h-full min-h-0" label="Your best snowflake" />
            <figcaption className="mt-1 text-xs text-[var(--ink-dim)]">yours</figcaption>
          </figure>
        )}
        <figure className="flex h-full max-h-40 flex-1 flex-col items-center">
          <FlakeView flake={day.target} className="aspect-square h-full min-h-0" label="Today's target" />
          <figcaption className="mt-1 text-xs text-[var(--ink-dim)]">
            target{day.makerName ? ` · u/${day.makerName}` : ''}
          </figcaption>
        </figure>
      </div>

      <dl className="mb-4 grid w-full grid-cols-3 gap-2 text-sm">
        <div className="rounded-2xl bg-[var(--bg-2)] px-2 py-2">
          <dt className="text-[11px] text-[var(--ink-dim)]">you beat</dt>
          <dd className="font-bold tabular-nums">{percentBeaten(hist, play.best)}%</dd>
        </div>
        <div className="rounded-2xl bg-[var(--bg-2)] px-2 py-2">
          <dt className="text-[11px] text-[var(--ink-dim)]">streak</dt>
          <dd className="font-bold tabular-nums">🔥 {streak}</dd>
        </div>
        <div className="rounded-2xl bg-[var(--bg-2)] px-2 py-2">
          <dt className="text-[11px] text-[var(--ink-dim)]">rank</dt>
          <dd className="font-bold">{rankFor(streak)}</dd>
        </div>
      </dl>

      <div className="flex w-full flex-col gap-2">
        <button className="btn btn-primary" onClick={share} disabled={shared}>
          {shared ? 'Shared ✓' : 'Share result'}
        </button>
        <button className="btn btn-ghost" onClick={onMakeOwn}>
          Make your own flake →
        </button>
      </div>
      <p className="mt-3 text-xs text-[var(--ink-dim)]">
        {players} snipped today ·{' '}
        {joined ? (
          'joined ✓'
        ) : (
          <button className="underline underline-offset-2" onClick={join}>
            join r/{state.subredditName} for tomorrow’s
          </button>
        )}
      </p>
    </div>
  );
};
