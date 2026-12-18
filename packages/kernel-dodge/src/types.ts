export type DodgeDifficulty = 'easy' | 'normal' | 'hard';
export type DodgeStatus = 'waiting' | 'playing' | 'over';
export type DodgeDeathCause = 'pipe' | 'ground';

export interface ConfigDodge {
  difficulty?: DodgeDifficulty;
}

export interface DodgePipe {
  readonly id: number;
  /** Left edge in world units (world is 360 × 600). */
  readonly x: number;
  /** Top edge of the gap. */
  readonly gapY: number;
  /** Gap height in world units. */
  readonly gapH: number;
  readonly scored: boolean;
}

export interface StateDodge {
  readonly difficulty: DodgeDifficulty;
  /** Bird centre y in world units. */
  readonly y: number;
  /** Vertical velocity in world units per second (positive = down). */
  readonly vy: number;
  readonly pipes: readonly DodgePipe[];
  readonly nextPipeId: number;
  /** Horizontal distance (px) until the next pipe spawns. */
  readonly distanceToSpawn: number;
  readonly score: number;
  readonly elapsedMs: number;
  readonly status: DodgeStatus;
  readonly rngState: number;
}

export type CommandDodge = { readonly type: 'flap' };

export type EventDodge =
  | { readonly type: 'flap'; readonly y: number; readonly vy: number }
  | { readonly type: 'score'; readonly pipeId: number; readonly score: number }
  | { readonly type: 'die'; readonly cause: DodgeDeathCause; readonly y: number }
  | { readonly type: 'invalid' };