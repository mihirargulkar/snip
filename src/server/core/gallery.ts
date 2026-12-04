import { redis } from '@devvit/web/server';
import { validateFlake, type Flake } from '../../shared/geometry';
import type { FlakeStatus, GalleryEntry } from '../../shared/types';

const key = {
  gallery: (n: number) => `gallery:${n}`,
  flake: (id: string) => `flake:${id}`,
  voters: (id: string) => `voters:${id}`,
};

export type GallerySort = 'top' | 'new' | 'pending';
const MAX_LISTED = 60;

const isStatus = (s: unknown): s is FlakeStatus => s === 'pending' || s === 'approved' || s === 'removed';

async function readEntry(id: string, votes: number, viewerId: string | null): Promise<(GalleryEntry & { userId: string }) | null> {
  const h = await redis.hGetAll(key.flake(id));
  const flake = h.flake ? validateFlake(JSON.parse(h.flake)) : null;
  if (!flake || !h.userId) return null;
  const votedByMe = viewerId ? (await redis.hGet(key.voters(id), viewerId)) === '1' : false;
  return {
    id,
    flake,
    userName: h.userName ?? '',
    userId: h.userId,
    votes,
    createdAt: Number(h.createdAt ?? 0),
    status: isStatus(h.status) ? h.status : 'pending',
    votedByMe,
  };
}

/** Every entry of a day's gallery, highest votes first (removed included; callers filter). */
// ponytail: reads the top-voted slice only; zero-vote ties come newest-first (ids start with the time),
// so 'new' and 'pending' see the latest few hundred. Add a by-time index if a day ever gets more.
const MAX_READ = 300;

export async function allEntries(n: number, viewerId: string | null = null): Promise<(GalleryEntry & { userId: string })[]> {
  const ranked = await redis.zRange(key.gallery(n), 0, MAX_READ - 1, { by: 'rank', reverse: true });
  const entries = await Promise.all(ranked.map((r) => readEntry(r.member, r.score, viewerId)));
  return entries.filter((e) => e !== null);
}

export async function listGallery(n: number, viewerId: string | null, sort: GallerySort, isMod: boolean): Promise<GalleryEntry[]> {
  let entries = await allEntries(n, viewerId);
  // players see approved cut-outs only (plus their own, while it waits for a mod)
  if (!isMod) entries = entries.filter((e) => e.status === 'approved' || e.userId === viewerId);
  if (sort === 'pending') entries = entries.filter((e) => e.status === 'pending');
  if (sort === 'new') entries.sort((a, b) => b.createdAt - a.createdAt);
  return entries.slice(0, MAX_LISTED).map(({ userId: _hidden, ...e }) => e);
}

export async function addFlake(n: number, userId: string, userName: string, flake: Flake): Promise<GalleryEntry> {
  const createdAt = Date.now();
  const id = `${n}-${createdAt.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  await redis.hSet(key.flake(id), {
    flake: JSON.stringify(flake),
    userId,
    userName,
    createdAt: String(createdAt),
    status: 'pending',
    day: String(n),
  });
  await redis.zAdd(key.gallery(n), { member: id, score: 0 });
  return { id, flake, userName, votes: 0, createdAt, status: 'pending', votedByMe: false };
}

/** Returns the new vote count, or an error message. */
export async function vote(n: number, id: string, userId: string): Promise<number | string> {
  const votes = await redis.zScore(key.gallery(n), id);
  if (votes === undefined) return 'That cut-out is not in this gallery.';
  const e = await readEntry(id, votes, userId);
  if (!e || e.status !== 'approved') return 'That cut-out is not in this gallery.';
  if (e.userId === userId) return 'You can’t vote for your own cut-out.';
  // hSetNX is the atomic check-and-set: a double tap can only count once
  if ((await redis.hSetNX(key.voters(id), userId, '1')) !== 1) return 'You already voted for this one.';
  return await redis.zIncrBy(key.gallery(n), id, 1);
}

export async function setStatus(id: string, status: 'approved' | 'removed'): Promise<GalleryEntry | null> {
  const day = await redis.hGet(key.flake(id), 'day');
  if (!day) return null;
  await redis.hSet(key.flake(id), { status });
  const e = await readEntry(id, (await redis.zScore(key.gallery(Number(day)), id)) ?? 0, null);
  if (!e) return null;
  const { userId: _hidden, ...entry } = e;
  return entry;
}
