import { navigateToPost } from '@devvit/web/client';
import type { DayInfo } from '../../shared/types';

const isPostId = (s: string | null): s is `t3_${string}` => !!s?.startsWith('t3_');

/** Shown on past days' posts: they stay playable, but point people at today's. */
export const OldPostBanner = ({ day }: { day: DayInfo }) => {
  const postId = day.currentPostId;
  if (day.open || !isPostId(postId)) return null;
  return (
    <button
      className="mb-2 w-full rounded-xl bg-[var(--bg-2)] px-3 py-2 text-center text-xs font-semibold"
      onClick={() => navigateToPost(postId)}
    >
      Today’s Snip is #{day.currentDay} →
    </button>
  );
};
