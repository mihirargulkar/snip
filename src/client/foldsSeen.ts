import type { FoldK } from '../shared/geometry';

const SEEN_KEY = 'snip:folds-seen';

function readSeen(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
    return Array.isArray(v)
      ? v.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

/** Whether this viewer has had fold `k` explained (per-device; falls back to "not seen"). */
export const foldSeen = (k: FoldK): boolean => readSeen().includes(String(k));

export function markFoldSeen(k: FoldK): void {
  try {
    localStorage.setItem(
      SEEN_KEY,
      JSON.stringify([...new Set([...readSeen(), String(k)])])
    );
  } catch {
    // storage blocked: the hint just shows again next time
  }
}
