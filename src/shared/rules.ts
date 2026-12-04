import type { Flake } from './geometry.ts';
import type { GalleryEntry, Play, Rank } from './types.ts';

/** Unfolds a player gets; the score is how many it takes to match the target. */
export const MAX_UNFOLDS = 6;
/** An unfold scoring this matches the target: solved. */
export const MATCH = 100;

export function applyUnfold(
  play: Play | null,
  flake: Flake,
  score: number
): Play {
  const p = play ?? { unfolds: [], best: 0, finished: false, flakes: [] };
  if (p.finished || p.unfolds.length >= MAX_UNFOLDS) return p;
  const unfolds = [...p.unfolds, score];
  return {
    ...p,
    unfolds,
    best: Math.max(...unfolds),
    finished: score >= MATCH || unfolds.length >= MAX_UNFOLDS,
    flakes: [...p.flakes, flake],
  };
}

/** Giving up: ends an unsolved play early (it counts as not solved). */
export function lockIn(play: Play): Play {
  return play.unfolds.length > 0 ? { ...play, finished: true } : play;
}

/** Only finishing the current day moves the streak; late plays leave it alone. */
export function nextStreak(
  lastDay: number | null,
  streak: number,
  day: number,
  currentDay: number
): { lastDay: number | null; streak: number } {
  if (day !== currentDay || lastDay === day) return { lastDay, streak };
  return { lastDay: day, streak: lastDay === day - 1 ? streak + 1 : 1 };
}

export function rankFor(streak: number): Rank {
  if (streak >= 14) return 'Paper Master';
  if (streak >= 7) return 'Folder';
  if (streak >= 3) return 'Snipper';
  return 'Scrap';
}

/** The unfold (1-based) that matched the target, or null if none did. */
export function solvedOn(play: Play): number | null {
  const i = play.unfolds.findIndex((s) => s >= MATCH);
  return i < 0 ? null : i + 1;
}

/** "3/6", or "X/6" when the play ended unsolved. */
export const attemptsLabel = (play: Play): string =>
  `${solvedOn(play) ?? 'X'}/${MAX_UNFOLDS}`;

/** Attempt histogram buckets: 0–5 = solved on unfold 1–6, the last = not solved. */
export const ATTEMPT_BUCKETS = MAX_UNFOLDS + 1;
export const attemptBucket = (play: Play): number =>
  (solvedOn(play) ?? ATTEMPT_BUCKETS) - 1;

/** round(100 × finishers who did worse (more unfolds, or unsolved) / all finishers). */
export function percentBeaten(hist: number[], bucket: number): number {
  const total = hist.reduce((s, v) => s + v, 0);
  if (total === 0) return 0;
  const worse = hist.slice(bucket + 1).reduce((s, v) => s + v, 0);
  return Math.round((100 * worse) / total);
}

/** How close one unfold came, as a tile: the match, then close (90+), near (70+), far. */
export type Tile = 'match' | 'close' | 'near' | 'far';
export const tileFor = (score: number): Tile =>
  score >= MATCH ? 'match' : score >= 90 ? 'close' : score >= 70 ? 'near' : 'far';

/** The word under a missed unfold: a nudge, never a number. */
export const hintFor = (score: number): string =>
  score >= 90 ? 'So close' : score >= 70 ? 'Getting there' : 'Not yet';

export function pickPromoted(entries: GalleryEntry[]): GalleryEntry | null {
  let best: GalleryEntry | null = null;
  for (const e of entries) {
    if (e.status !== 'approved' || e.votes < 1) continue;
    if (
      !best ||
      e.votes > best.votes ||
      (e.votes === best.votes && e.createdAt < best.createdAt)
    )
      best = e;
  }
  return best;
}

/** weekday 0=Sun..6=Sat (Pacific). Index into curated days 1..14, minus one. */
export function curatedIndexFor(weekdayPt: number, n: number): number {
  return 2 * weekdayPt + (n % 2);
}

export function isDayOpen(day: number, currentDay: number): boolean {
  return day === currentDay;
}

/** Solve time in whole seconds, from first opening the puzzle to finishing it. */
export function solveSeconds(play: Play): number | null {
  if (play.startedAt === undefined || play.finishedAt === undefined)
    return null;
  const seconds = Math.round((play.finishedAt - play.startedAt) / 1000);
  // faster than anyone can draw, unfold and lock in: a script, not a solve; record no time
  return seconds < MIN_SOLVE_SECONDS ? null : seconds;
}

/** The quickest solve time that counts. */
export const MIN_SOLVE_SECONDS = 5;

/** Upper edges (seconds) of the solve-time buckets; one more bucket holds everything slower. */
export const TIME_BUCKETS = [30, 60, 90, 120, 180, 300, 600];

export function timeBucket(seconds: number): number {
  const i = TIME_BUCKETS.findIndex((edge) => seconds < edge);
  return i === -1 ? TIME_BUCKETS.length : i;
}

/** round(100 × finishers in slower buckets / all finishers). */
export function percentFaster(times: number[], seconds: number): number {
  const total = times.reduce((s, v) => s + v, 0);
  if (total === 0) return 0;
  const slower = times
    .slice(timeBucket(seconds) + 1)
    .reduce((s, v) => s + v, 0);
  return Math.round((100 * slower) / total);
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** One line for how it went, under the big attempts number. */
export function verdictFor(solved: number | null): string {
  if (solved === null) return 'Back to the fold';
  return ['First fold!', 'Sharp eye', 'Clean cut', 'Nicely snipped', 'Got there', 'Phew'][solved - 1] ?? 'Phew';
}

/**
 * Snips against par, golf-style: "−1 ⛳", "par ⛳", "+2". Only a solve is measured against par; an
 * unsolved play just names it ("par 8"), since few snips without a match isn't under par.
 */
export function parLabel(snips: number, par: number, solved: boolean): string {
  if (!solved) return `par ${par}`;
  const d = snips - par;
  const flag = d <= 0 ? ' ⛳' : '';
  if (d < 0) return `−${-d}${flag}`;
  if (d === 0) return `par${flag}`;
  return `+${d}`;
}
