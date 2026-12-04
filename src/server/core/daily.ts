import { reddit, settings } from '@devvit/web/server';
import { foldName, type Flake } from '../../shared/geometry';
import { CURATED } from '../../shared/curated';
import { playable } from '../../shared/scissors';
import { curatedIndexFor, pickPromoted } from '../../shared/rules';
import { allEntries } from './gallery';
import { getCurrentDay, saveDay } from './store';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function weekdayPt(now: Date): number {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short' }).format(now);
  return Math.max(0, WEEKDAYS.indexOf(name));
}

type Pick = { target: Flake; makerName: string | null };

/** Yesterday's top mod-approved gallery flake, else the curated flake for today's weekday. */
async function pickTarget(n: number): Promise<Pick> {
  if ((await settings.get<boolean>('promoteCommunity')) !== false && n > 1) {
    const winner = pickPromoted(await allEntries(n - 1));
    if (winner?.flake.k === 1 && playable(winner.flake)) return { target: winner.flake, makerName: winner.userName };
  }
  return { target: CURATED[curatedIndexFor(weekdayPt(new Date()), n) + 1]!, makerName: null };
}

/** Credit the maker: stickied comment + flair. Each call is best-effort. */
async function creditMaker(postId: `t3_${string}`, makerName: string, subredditName: string): Promise<void> {
  try {
    const comment = await reddit.submitComment({ id: postId, text: `Today's puzzle was made by u/${makerName} ✂️` });
    await comment.distinguish(true);
  } catch (e) {
    console.warn(`credit comment skipped: ${e}`);
  }
  try {
    await reddit.setUserFlair({ subredditName, username: makerName, text: 'Snip of the Day ✂' });
  } catch (e) {
    console.warn(`maker flair skipped: ${e}`);
  }
}

export async function createDailyPost(): Promise<{ n: number; postId: string }> {
  const n = (await getCurrentDay()) + 1;
  const { target, makerName } = await pickTarget(n);
  const post = await reddit.submitCustomPost({ title: `Snip #${n} — ${foldName(target.k)}` });
  await saveDay(n, { target, postId: post.id, makerName });
  if (makerName) await creditMaker(post.id, makerName, post.subredditName);
  return { n, postId: post.id };
}
