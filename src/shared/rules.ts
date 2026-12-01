import type { Flake } from './geometry.ts';
import type { GalleryEntry, Play, Rank } from './types.ts';

export const MAX_UNFOLDS = 3;

export function applyUnfold(play: Play | null, flake: Flake, score: number): Play {
  const p = play ?? { unfolds: [], best: 0, finished: false, flakes: [] };
  if (p.finished || p.unfolds.length >= MAX_UNFOLDS) return p;
  const unfolds = [...p.unfolds, score];
  return {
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
    if (!best || e.votes > best.votes || (e.votes === best.votes && e.createdAt < best.createdAt)) best = e;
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
