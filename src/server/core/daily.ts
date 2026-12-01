import { reddit } from '@devvit/web/server';
import { foldName, type Flake } from '../../shared/geometry';
import { CURATED } from '../../shared/curated';
import { curatedIndexFor } from '../../shared/rules';
import { getCurrentDay, saveDay } from './store';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function weekdayPt(now: Date): number {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short' }).format(now);
  return Math.max(0, WEEKDAYS.indexOf(name));
}

type Pick = { target: Flake; makerName: string | null };

// Task 7 replaces this with the approved-gallery promotion, falling back to curated.
async function pickTarget(n: number): Promise<Pick> {
  return { target: CURATED[curatedIndexFor(weekdayPt(new Date()), n) + 1]!, makerName: null };
}

export async function createDailyPost(): Promise<{ n: number; postId: string }> {
  const n = (await getCurrentDay()) + 1;
  const { target, makerName } = await pickTarget(n);
  const post = await reddit.submitCustomPost({ title: `Snip #${n} — ${foldName(target.k)}` });
  await saveDay(n, { target, postId: post.id, makerName });
  return { n, postId: post.id };
}
