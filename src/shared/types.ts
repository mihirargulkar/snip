import type { Flake } from './geometry.ts';

export type Rank = 'Scrap' | 'Snipper' | 'Folder' | 'Paper Master';
/** flakes = the player's cut state at each unfold */
export type Play = { unfolds: number[]; best: number; finished: boolean; flakes: Flake[] };
export type DayInfo = {
  n: number;
  target: Flake;
  makerName: string | null;
  currentDay: number;
  currentPostId: string | null;
  open: boolean;
};
export type Me = {
  username: string;
  isMod: boolean;
  streak: number;
  rank: Rank;
  firstTime: boolean;
  play: Play | null;
  submittedFlakeId: string | null;
};
export type StateResponse = { day: DayInfo; me: Me | null; players: number; hist: number[]; subredditName: string };
export type FlakeStatus = 'pending' | 'approved' | 'removed';
export type GalleryEntry = {
  id: string;
  flake: Flake;
  userName: string;
  votes: number;
  createdAt: number;
  status: FlakeStatus;
  votedByMe: boolean;
};
export type ErrorResponse = { error: string };
