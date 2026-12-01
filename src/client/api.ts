import type { Flake } from '../shared/geometry';
import type { GalleryEntry, Play, StateResponse } from '../shared/types';

async function call<T>(path: string, body?: unknown, allowFail = false): Promise<T> {
  const res = await fetch(path, body === undefined
    ? undefined
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const text = await res.text();
  if (allowFail && !res.ok && text) return JSON.parse(text);
  const data = text ? JSON.parse(text) : null; // trusted server response, typed by shared/types
  if (!res.ok) throw new Error(data?.error ?? `HTTP ${res.status}`);
  return data;
}

export const getState = () => call<StateResponse>('/api/state');
export const postUnfold = (flake: Flake) => call<{ play: Play; score: number | null }>('/api/unfold', { flake });
export const postLock = () => call<{ play: Play }>('/api/lock', {});
export const postStart = () => call<{ play: Play | null; now: number }>('/api/start', {});
export const postShare = () => call<{ ok: boolean; text: string }>('/api/share', {}, true);
export const postJoin = () => call<{ ok: true }>('/api/join', {});
export const getGallery = (sort: 'top' | 'new' | 'pending') =>
  call<{ entries: GalleryEntry[] }>(`/api/gallery?sort=${sort}`);
export const postGallerySubmit = (flake: Flake) => call<{ entry: GalleryEntry }>('/api/gallery/submit', { flake });
export const postVote = (id: string) => call<{ votes: number }>('/api/gallery/vote', { id });
export const postModerate = (id: string, status: 'approved' | 'removed') =>
  call<{ entry: GalleryEntry }>('/api/gallery/moderate', { id, status });
