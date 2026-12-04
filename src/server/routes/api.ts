import { Hono, type Context } from 'hono';
import { context, reddit } from '@devvit/web/server';
import { keepsPaper, removedMask, validateFlake } from '../../shared/geometry';
import { scoreMatch } from '../../shared/score';
import { budgetOf, countSnips, parOf, playable } from '../../shared/scissors';
import { curatedName } from '../../shared/curated';
import {
  applyUnfold,
  attemptBucket,
  isDayOpen,
  lockIn,
  rankFor,
  solveSeconds,
} from '../../shared/rules';
import { shareText } from '../../shared/share';
import {
  addFlake,
  listGallery,
  setStatus,
  vote,
  type GallerySort,
} from '../core/gallery';
import type {
  ErrorResponse,
  Me,
  Play,
  StateResponse,
} from '../../shared/types';
import {
  finishPlay,
  getCurrentDay,
  getDay,
  getDayOfPost,
  getHist,
  getPlay,
  getPlayers,
  getSubmittedId,
  getTimes,
  getUser,
  markSeen,
  claimOnce,
  createPlay,
  releaseOnce,
  savePlay,
  setSubmittedId,
  type DayRecord,
} from '../core/store';

export const api = new Hono();

/** A cut's corners, all cuts together, beyond which it can't be a real scissors cut. */
const MAX_CORNERS = 200;

const fail = (c: Context, status: 400 | 401 | 403 | 404 | 409, error: string) =>
  c.json<ErrorResponse>({ error }, status);

/** The day this post is bound to (never "today": old posts stay playable). */
async function postDay(): Promise<{ n: number; day: DayRecord } | null> {
  if (!context.postId) return null;
  const n = await getDayOfPost(context.postId);
  if (n === null) return null;
  const day = await getDay(n);
  return day ? { n, day } : null;
}

export async function isMod(username: string): Promise<boolean> {
  try {
    const mods = await reddit
      .getModerators({ subredditName: context.subredditName, username })
      .all();
    return mods.length > 0;
  } catch {
    return false;
  }
}

api.get('/state', async (c) => {
  const pd = await postDay();
  if (!pd) return fail(c, 404, 'This post is not a Snip day.');
  const { n, day } = pd;
  const currentDay = await getCurrentDay();
  const current = await getDay(currentDay);
  const [players, hist, times] = await Promise.all([
    getPlayers(n),
    getHist(n),
    getTimes(n),
  ]);

  let me: Me | null = null;
  const username = context.userId
    ? await reddit.getCurrentUsername()
    : undefined;
  if (context.userId && username) {
    const [user, play, submittedFlakeId, mod] = await Promise.all([
      getUser(context.userId),
      getPlay(n, context.userId),
      getSubmittedId(n, context.userId),
      isMod(username),
    ]);
    me = {
      username,
      isMod: mod,
      streak: user.streak,
      rank: rankFor(user.streak),
      firstTime: !user.seen,
      play,
      submittedFlakeId,
    };
  }

  return c.json<StateResponse>({
    day: {
      n,
      target: day.target,
      name: curatedName(day.target),
      makerName: day.makerName,
      currentDay,
      currentPostId: current?.postId ?? null,
      open: isDayOpen(n, currentDay),
    },
    me,
    players,
    hist,
    times,
    subredditName: context.subredditName,
  });
});

/** Stamps the server finish time on a play that just finished (so solve time can't be faked). */
const stampFinish = (before: Play | null, after: Play): Play =>
  after.finished && !before?.finished
    ? { ...after, finishedAt: Date.now() }
    : after;

async function finishIfDone(
  n: number,
  before: Play | null,
  after: Play,
  userId: string
): Promise<void> {
  if (before?.finished || !after.finished) return;
  const username = (await reddit.getCurrentUsername()) ?? '';
  await finishPlay(
    n,
    userId,
    username,
    attemptBucket(after),
    solveSeconds(after),
    context.subredditName
  );
}

/** Starts the solve clock the first time a player opens today's puzzle. Idempotent. */
api.post('/start', async (c) => {
  const userId = context.userId;
  if (!userId) return fail(c, 401, 'Log in to play.');
  const pd = await postDay();
  if (!pd) return fail(c, 404, 'This post is not a Snip day.');
  const before = await getPlay(pd.n, userId);
  if (before?.startedAt !== undefined || before?.finished)
    return c.json({ play: before, now: Date.now() });
  const play: Play = {
    ...(before ?? { unfolds: [], best: 0, finished: false, flakes: [] }),
    startedAt: Date.now(),
  };
  // a first play is created only if none exists yet, so a racing unfold is never written over
  if (before) await savePlay(pd.n, userId, play);
  else if (!(await createPlay(pd.n, userId, play)))
    return c.json({ play: await getPlay(pd.n, userId), now: Date.now() });
  return c.json({ play, now: Date.now() });
});

api.post('/unfold', async (c) => {
  const userId = context.userId;
  if (!userId) return fail(c, 401, 'Log in to play.');
  const pd = await postDay();
  if (!pd) return fail(c, 404, 'This post is not a Snip day.');
  const body: unknown = await c.req.json().catch(() => null);
  const flake = validateFlake(
    typeof body === 'object' && body !== null && 'flake' in body
      ? body.flake
      : null
  );
  if (!flake || flake.k !== pd.day.target.k)
    return fail(c, 400, 'That cut could not be read.');

  const before = await getPlay(pd.n, userId);
  if (applyUnfold(before, flake, 0) === before)
    return c.json({ play: before, score: null }); // capped or finished: nothing counted
  // the scissors stop at the budget; recount from the shape itself so the client can't claim fewer
  // (a real cut is a few dozen corners; the cap keeps a crafted one from costing seconds of CPU)
  if (
    flake.cuts.flat().length > MAX_CORNERS ||
    countSnips(flake) > budgetOf(pd.day.target)
  )
    return fail(
      c,
      400,
      `That cut uses more than ${budgetOf(pd.day.target)} snips.`
    );
  const score = scoreMatch(pd.day.target, flake);
  // each unfold slot counts once: two tabs (or a retried request) can't both write over the play
  if (!(await claimOnce(pd.n, userId, `u${before?.unfolds.length ?? 0}`)))
    return fail(c, 409, 'That unfold was already counted. Reload to catch up.');
  const play = stampFinish(before, applyUnfold(before, flake, score));
  try {
    await savePlay(pd.n, userId, play);
  } catch (e) {
    await releaseOnce(pd.n, userId, `u${before?.unfolds.length ?? 0}`);
    throw e;
  }
  await markSeen(userId);
  await finishIfDone(pd.n, before, play, userId);
  return c.json({ play, score });
});

api.post('/lock', async (c) => {
  const userId = context.userId;
  if (!userId) return fail(c, 401, 'Log in to play.');
  const pd = await postDay();
  if (!pd) return fail(c, 404, 'This post is not a Snip day.');
  const before = await getPlay(pd.n, userId);
  if (!before) return fail(c, 400, 'Unfold at least once first.');
  const locked = lockIn(before);
  const play = locked === before ? before : stampFinish(before, locked);
  // giving up takes the next unfold's slot, so an unfold racing it can't land after the finish
  if (
    play !== before &&
    !(await claimOnce(pd.n, userId, `u${before.unfolds.length}`))
  )
    return c.json({ play: (await getPlay(pd.n, userId)) ?? before });
  if (play !== before) {
    await savePlay(pd.n, userId, play);
    await finishIfDone(pd.n, before, play, userId);
  }
  return c.json({ play });
});

/** Posts the player's spoiler-free result as a comment from their account. Text is built server-side. */
api.post('/share', async (c) => {
  const userId = context.userId;
  if (!userId || !context.postId) return fail(c, 401, 'Log in to share.');
  const pd = await postDay();
  if (!pd) return fail(c, 404, 'This post is not a Snip day.');
  const play = await getPlay(pd.n, userId);
  if (!play?.finished) return fail(c, 400, 'Finish today first.');
  const bestFlake = play.flakes[play.unfolds.indexOf(play.best)];
  const text = shareText(
    pd.n,
    play.unfolds,
    bestFlake ? countSnips(bestFlake) : 0,
    parOf(pd.day.target)
  );
  if (!(await claimOnce(pd.n, userId, 'share')))
    return fail(c, 400, 'You already shared today.');
  try {
    await reddit.submitComment({ id: context.postId, text, runAs: 'USER' });
    return c.json({ ok: true, text });
  } catch (e) {
    console.warn(`share as user failed: ${e}`);
    await releaseOnce(pd.n, userId, 'share');
    return c.json({ ok: false, text }, 403);
  }
});

api.post('/join', async (c) => {
  if (!context.userId) return fail(c, 401, 'Log in to join.');
  try {
    await reddit.subscribeToCurrentSubreddit();
    return c.json({ ok: true });
  } catch (e) {
    console.warn(`subscribe failed: ${e}`);
    return fail(c, 403, 'Could not join right now.');
  }
});

const field = (body: unknown, name: string): unknown =>
  typeof body === 'object' && body !== null
    ? Reflect.get(body, name)
    : undefined;

api.get('/gallery', async (c) => {
  const pd = await postDay();
  if (!pd) return fail(c, 404, 'This post is not a Snip day.');
  const username = context.userId
    ? await reddit.getCurrentUsername()
    : undefined;
  const mod = username ? await isMod(username) : false;
  const q = c.req.query('sort');
  const sort: GallerySort = q === 'new' || (q === 'pending' && mod) ? q : 'top';
  return c.json({
    entries: await listGallery(pd.n, context.userId ?? null, sort, mod),
  });
});

api.post('/gallery/submit', async (c) => {
  const userId = context.userId;
  const username = userId ? await reddit.getCurrentUsername() : undefined;
  if (!userId || !username) return fail(c, 401, 'Log in to share a cut-out.');
  const pd = await postDay();
  if (!pd) return fail(c, 404, 'This post is not a Snip day.');
  if (!isDayOpen(pd.n, await getCurrentDay()))
    return fail(c, 400, 'This gallery has closed.');
  if (await getSubmittedId(pd.n, userId))
    return fail(c, 400, 'You already shared a cut-out today.');
  const flake = validateFlake(
    field(await c.req.json().catch(() => null), 'flake')
  );
  if (!flake || flake.cuts.length === 0)
    return fail(c, 400, 'Make at least one cut first.');
  if (flake.k !== 1) return fail(c, 400, 'Snips are cut from a half fold.');
  if (!playable(flake))
    return fail(c, 400, 'That shape could not be made with the scissors.');
  if (!removedMask(flake, 64).some((v) => v === 1))
    return fail(c, 400, 'Those cuts miss the paper. Cut into it!');
  if (!keepsPaper(flake))
    return fail(c, 400, 'That cuts away the whole paper. Keep some of it!');
  if (!(await claimOnce(pd.n, userId, 'submit')))
    return fail(c, 400, 'You already shared a cut-out today.');
  try {
    const entry = await addFlake(pd.n, userId, username, flake);
    await setSubmittedId(pd.n, userId, entry.id);
    return c.json({ entry });
  } catch (e) {
    await releaseOnce(pd.n, userId, 'submit'); // let them try again
    throw e;
  }
});

api.post('/gallery/vote', async (c) => {
  const userId = context.userId;
  if (!userId) return fail(c, 401, 'Log in to vote.');
  const pd = await postDay();
  if (!pd) return fail(c, 404, 'This post is not a Snip day.');
  if (!isDayOpen(pd.n, await getCurrentDay()))
    return fail(c, 400, 'This gallery has closed.');
  const id = field(await c.req.json().catch(() => null), 'id');
  if (typeof id !== 'string') return fail(c, 400, 'Missing cut-out id.');
  const res = await vote(pd.n, id, userId);
  return typeof res === 'string' ? fail(c, 400, res) : c.json({ votes: res });
});

api.post('/gallery/moderate', async (c) => {
  const username = context.userId
    ? await reddit.getCurrentUsername()
    : undefined;
  if (!username || !(await isMod(username)))
    return fail(c, 403, 'Moderators only.');
  const body: unknown = await c.req.json().catch(() => null);
  const id = field(body, 'id');
  const status = field(body, 'status');
  if (typeof id !== 'string' || (status !== 'approved' && status !== 'removed'))
    return fail(c, 400, 'Bad request.');
  const entry = await setStatus(id, status);
  return entry ? c.json({ entry }) : fail(c, 404, 'Cut-out not found.');
});
