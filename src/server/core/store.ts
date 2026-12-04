import { reddit, redis } from '@devvit/web/server';
import { validateFlake, type Flake } from '../../shared/geometry';
import { ATTEMPT_BUCKETS, TIME_BUCKETS, nextStreak, rankFor, timeBucket } from '../../shared/rules';
import { onGridTarget } from '../../shared/scissors';
import type { Play } from '../../shared/types';

const key = {
  day: (n: number) => `day:${n}`,
  post: (postId: string) => `post:${postId}`,
  current: 'day:current',
  play: (n: number, userId: string) => `play:${n}:${userId}`,
  hist: (n: number) => `tries:${n}`, // finishers per attempts bucket (solved on 1–6, or not)
  times: (n: number) => `times:${n}`,
  players: (n: number) => `players:${n}`,
  user: (userId: string) => `user:${userId}`,
  submitted: (n: number, userId: string) => `submitted:${n}:${userId}`,
  once: (n: number, userId: string) => `once:${n}:${userId}`,
};

/** Atomically claims a once-per-day action (finish, share, submit). True only the first time. */
export async function claimOnce(n: number, userId: string, what: string): Promise<boolean> {
  return (await redis.hSetNX(key.once(n, userId), what, '1')) === 1;
}

export async function releaseOnce(n: number, userId: string, what: string): Promise<void> {
  await redis.hDel(key.once(n, userId), [what]);
}

export type DayRecord = { target: Flake; postId: string; makerName: string | null };

export async function getCurrentDay(): Promise<number> {
  return Number((await redis.get(key.current)) ?? 0);
}

export async function getDayOfPost(postId: string): Promise<number | null> {
  const n = await redis.get(key.post(postId));
  return n ? Number(n) : null;
}

export async function getDay(n: number): Promise<DayRecord | null> {
  const h = await redis.hGetAll(key.day(n));
  const stored = h.target ? validateFlake(JSON.parse(h.target)) : null;
  if (!stored || !h.postId) return null;
  // older days were saved before targets sat on the grid: line them up so every target can be cut exactly
  return { target: onGridTarget(stored), postId: h.postId, makerName: h.makerName || null };
}

export async function saveDay(n: number, day: DayRecord): Promise<void> {
  await redis.hSet(key.day(n), {
    target: JSON.stringify(day.target),
    postId: day.postId,
    makerName: day.makerName ?? '',
  });
  await redis.set(key.post(day.postId), String(n));
  await redis.set(key.current, String(n));
}

export async function getPlay(n: number, userId: string): Promise<Play | null> {
  const raw = await redis.get(key.play(n, userId));
  return raw ? JSON.parse(raw) : null;
}

/** Saves a first play only if the player has none yet. True if it was saved. */
export async function createPlay(n: number, userId: string, play: Play): Promise<boolean> {
  const raw = JSON.stringify(play);
  await redis.set(key.play(n, userId), raw, { nx: true });
  return (await redis.get(key.play(n, userId))) === raw; // read back: set's reply to NX isn't documented
}

export async function savePlay(n: number, userId: string, play: Play): Promise<void> {
  await redis.set(key.play(n, userId), JSON.stringify(play));
}

export async function getHist(n: number): Promise<number[]> {
  const h = await redis.hGetAll(key.hist(n));
  return Array.from({ length: ATTEMPT_BUCKETS }, (_, i) => Number(h[String(i)] ?? 0));
}

export async function getTimes(n: number): Promise<number[]> {
  const h = await redis.hGetAll(key.times(n));
  return Array.from({ length: TIME_BUCKETS.length + 1 }, (_, i) => Number(h[String(i)] ?? 0));
}

export async function getPlayers(n: number): Promise<number> {
  return Number((await redis.get(key.players(n))) ?? 0);
}

export type UserRecord = { lastDay: number | null; streak: number; seen: boolean };

export async function getUser(userId: string): Promise<UserRecord> {
  const h = await redis.hGetAll(key.user(userId));
  return { lastDay: h.lastDay ? Number(h.lastDay) : null, streak: Number(h.streak ?? 0), seen: h.seen === '1' };
}

export async function markSeen(userId: string): Promise<void> {
  await redis.hSet(key.user(userId), { seen: '1' });
}

export async function getSubmittedId(n: number, userId: string): Promise<string | null> {
  return (await redis.get(key.submitted(n, userId))) ?? null;
}

export async function setSubmittedId(n: number, userId: string, id: string): Promise<void> {
  await redis.set(key.submitted(n, userId), id);
}

/** Record a finished play: histogram, player count, streak and rank flair. */
export async function finishPlay(
  n: number,
  userId: string,
  username: string,
  bucket: number,
  seconds: number | null,
  subredditName: string
): Promise<void> {
  if (!(await claimOnce(n, userId, 'finish'))) return; // concurrent finishes count once
  await redis.hIncrBy(key.hist(n), String(bucket), 1);
  if (seconds !== null) await redis.hIncrBy(key.times(n), String(timeBucket(seconds)), 1);
  await redis.incrBy(key.players(n), 1);
  const u = await getUser(userId);
  const next = nextStreak(u.lastDay, u.streak, n, await getCurrentDay());
  if (next.streak === u.streak && next.lastDay === u.lastDay) return;
  await redis.hSet(key.user(userId), { lastDay: String(next.lastDay), streak: String(next.streak) });
  const rank = rankFor(next.streak);
  if (u.streak > 0 && rank === rankFor(u.streak)) return;
  try {
    await reddit.setUserFlair({ subredditName, username, text: rank });
  } catch (e) {
    console.warn(`flair skipped: ${e}`);
  }
}
