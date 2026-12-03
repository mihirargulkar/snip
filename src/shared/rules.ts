import type { Flake } from './geometry.ts';
import type { GalleryEntry, Play, Rank } from './types.ts';

export const MAX_UNFOLDS = 3;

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
    finished: unfolds.length >= MAX_UNFOLDS,
    flakes: [...p.flakes, flake],
  };
}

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

export function bucketIndex(score: number): number {
  return Math.min(9, Math.max(0, Math.floor(score / 10)));
}

export function percentBeaten(hist: number[], score: number): number {
  const total = hist.reduce((s, v) => s + v, 0);
  if (total === 0) return 0;
  const lower = hist.slice(0, bucketIndex(score)).reduce((s, v) => s + v, 0);
  return Math.round((100 * lower) / total);
}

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

/** One word for how it went, under the big score. */
export function verdictFor(score: number): string {
  if (score >= 100) return 'Perfect snip';
  if (score >= 90) return 'Clean cut';
  if (score >= 75) return 'So close';
  if (score >= 50) return 'Getting there';
  return 'Back to the fold';
}

/** Snips against par, golf-style: "−1 ⛳", "par ⛳", "+2". The flag needs a clean cut (90+), not just few snips. */
export function parLabel(snips: number, par: number, score: number): string {
  const d = snips - par;
  const flag = d <= 0 && score >= 90 ? ' ⛳' : '';
  if (d < 0) return `−${-d}${flag}`;
  if (d === 0) return `par${flag}`;
  return `+${d}`;
}
