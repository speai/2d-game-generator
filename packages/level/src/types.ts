/** A single authored level inside a pack. `data` is template-specific and JSON-serialisable. */
export interface LevelEntry<T = unknown> {
  id: string;
  name: string;
  data: T;
}

/** An ordered collection of levels a template ships with. */
export interface LevelPack<T = unknown> {
  id: string;
  name: string;
  description?: string;
  levels: readonly LevelEntry<T>[];
}

export interface LevelPackIssue {
  index: number;
  message: string;
}

/** Per-level best result. Absent key = never completed. */
export interface LevelRecord {
  stars: 1 | 2 | 3;
  /** Lower is better. Omitted when the template does not count moves. */
  bestMoves?: number;
  /** Lower is better (milliseconds). Omitted for untimed templates. */
  bestMs?: number;
  /** Epoch milliseconds of the first clear. */
  completedAt: number;
  /** How many times the level has been cleared. */
  clears: number;
}

export interface LevelProgress {
  version: 1;
  records: Record<string, LevelRecord>;
  lastPlayed?: string;
}

export interface ClearResult {
  stars: 1 | 2 | 3;
  moves?: number;
  ms?: number;
}

export interface ClearOutcome {
  progress: LevelProgress;
  /** True when this clear set a new personal best (moves or time). */
  improved: boolean;
  /** True when the level had never been cleared before. */
  firstClear: boolean;
}

export type UnlockMode = 'sequential' | 'all';

export interface PackSummary {
  total: number;
  completed: number;
  stars: number;
  maxStars: number;
  /** First level that is unlocked and not yet cleared; undefined when all done. */
  nextLevelId?: string;
}