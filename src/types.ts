export interface Term {
  en: string;
  jp: string;
}

export type Side = 'left' | 'right' | 'both' | 'none';

export interface Move {
  count: number;
  /** Direction faced after the move, relative to the starting front, e.g. "front", "left", "back-right". */
  facing: string;
  stance: Term;
  technique: Term;
  side: Side;
  kiai: boolean;
  note: string;
  sourceIds: string[];
}

export interface Source {
  id: string;
  title: string;
  url: string;
  organization: string;
  note?: string;
}

export interface VideoTimestamp {
  count: number;
  seconds: number;
}

export interface Video {
  title: string;
  url: string;
  organization: string;
  note: string;
  timestamps?: VideoTimestamp[];
}

export interface Variant {
  counts: number[];
  description: string;
  organization: string;
  sourceIds: string[];
}

export interface Kata {
  id: string;
  name: string;
  series: string;
  order: number;
  englishMeaning?: string;
  organizationVariant: string;
  organizationSpecific?: boolean;
  status: 'unverified' | 'verified';
  needsSource?: boolean;
  readyPosition?: string;
  closing?: string;
  sources: Source[];
  variants: Variant[];
  videos: Video[];
  moves: Move[];
}

/** User edits layered on top of the seed data. Keyed by count so seed updates to other moves still apply. */
export interface KataOverride {
  kataId: string;
  patches: Record<number, Partial<Move>>;
  added: Move[];
  removed: number[];
  updatedAt: number;
}

export type PracticeMode = 'manual' | 'auto';

export interface PracticeSession {
  id: string;
  kataId: string;
  startedAt: number;
  endedAt: number;
  mode: PracticeMode;
  reps: number;
  durationSec: number;
}
