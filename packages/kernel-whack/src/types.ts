export type WhackDifficulty = 'easy' | 'normal' | 'hard';
export type WhackKind = 'mole' | 'gold' | 'bomb';
export type WhackStatus = 'playing' | 'over';

/** Grid is always 3 columns; rows = holes / 3. */
export const WHACK_COLS = 3;
export const HOLE_OPTIONS = [6, 9, 12] as const;

export interface ConfigWhack {
  /** Number of holes: 6 | 9 | 12 (closest valid value). Default 9. */
  holes?: number;
  /** Round length in ms, clamped to 10 000–120 000. Default 30 000. */
  durationMs?: number;
  /** Spawn pace, critter lifetime, max concurrent and bomb rate. Default 'normal'. */
  difficulty?: WhackDifficulty;
}

export interface ActiveCritter {
  readonly id: number;
  readonly hole: number;
  readonly kind: WhackKind;
  readonly remainingMs: number;
  readonly ttlMs: number;
}

/**
 * Complete, serializable state of one whack-a-mole round.
 * Pure data: JSON-serializable and deterministic for a given seed + command log.
 */
export interface StateWhack {
  readonly holes: number;
  readonly durationMs: number;
  readonly elapsedMs: number;
  readonly difficulty: WhackDifficulty;
  readonly score: number;
  readonly combo: number;
  readonly bestCombo: number;
  /** Successful hits on moles and gold moles. */
  readonly hits: number;
  /** Moles / gold moles that timed out (plus not counted: bomb defusals). */
  readonly escaped: number;
  readonly bombsHit: number;
  readonly active: readonly ActiveCritter[];
  readonly nextId: number;
  readonly spawnInMs: number;
  readonly rngState: number;
  readonly status: WhackStatus;
}

export type CommandWhack = { readonly type: 'hit'; readonly hole: number };

export type EventWhack =
  | { readonly type: 'spawn'; readonly id: number; readonly hole: number; readonly kind: WhackKind }
  | {
      readonly type: 'hit';
      readonly id: number;
      readonly hole: number;
      readonly kind: 'mole' | 'gold';
      readonly gained: number;
      readonly score: number;
      readonly combo: number;
    }
  | { readonly type: 'bomb'; readonly id: number; readonly hole: number; readonly penalty: number; readonly score: number }
  | { readonly type: 'escape'; readonly id: number; readonly hole: number; readonly kind: 'mole' | 'gold' }
  | { readonly type: 'miss'; readonly hole: number }
  | { readonly type: 'gameover'; readonly score: number }
  | { readonly type: 'invalid' };