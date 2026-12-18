export type RunnerSpeed = 'easy' | 'normal' | 'hard';
export type RunnerDensity = 'sparse' | 'normal' | 'dense';
export type RunnerStatus = 'playing' | 'lost';
export type RunnerObstacleKind = 'spike' | 'block' | 'bird';

export interface ConfigRunner {
  /** Base scroll speed: easy ×0.82, normal ×1, hard ×1.22. */
  speed?: RunnerSpeed;
  /** Obstacle spacing multiplier: sparse ×1.35, normal ×1, dense ×0.72. */
  density?: RunnerDensity;
  /** Allow one extra jump in mid-air. Default true. */
  doubleJump?: boolean;
}

export interface NormalizedRunnerConfig {
  readonly speed: RunnerSpeed;
  readonly density: RunnerDensity;
  readonly doubleJump: boolean;
  readonly speedMul: number;
  readonly densityMul: number;
}

export interface RunnerObstacle {
  readonly id: number;
  readonly kind: RunnerObstacleKind;
  x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface RunnerCoin {
  readonly id: number;
  x: number;
  readonly y: number;
}

export interface StateRunner {
  readonly speed: RunnerSpeed;
  readonly density: RunnerDensity;
  readonly doubleJump: boolean;
  readonly status: RunnerStatus;
  /** Current (ramped) horizontal scroll speed in px/s. */
  readonly speedPx: number;
  /** Player vertical position (feet): GROUND_Y when standing on the ground. */
  readonly py: number;
  readonly vy: number;
  readonly onGround: boolean;
  /** Jumps used since leaving the ground (0..2). */
  readonly jumps: number;
  /** Remaining slide time in ms; > 0 means the player is ducking. */
  readonly slideMs: number;
  readonly distance: number;
  readonly score: number;
  readonly coins: number;
  readonly coinScore: number;
  readonly obstacles: readonly RunnerObstacle[];
  readonly coinItems: readonly RunnerCoin[];
  readonly nextObstacleInPx: number;
  readonly nextCoinInPx: number;
  readonly nextId: number;
  readonly elapsedMs: number;
  readonly rngState: number;
}

export type CommandRunner = { readonly type: 'jump' } | { readonly type: 'slide' };

export type EventRunner =
  | { readonly type: 'jump'; readonly double: boolean }
  | { readonly type: 'slide' }
  | { readonly type: 'spawn'; readonly kind: RunnerObstacleKind; readonly id: number; readonly x: number }
  | { readonly type: 'coin'; readonly x: number; readonly y: number; readonly gained: number; readonly score: number }
  | { readonly type: 'hit'; readonly kind: RunnerObstacleKind; readonly x: number }
  | { readonly type: 'lose'; readonly score: number }
  | { readonly type: 'invalid'; readonly reason: 'finished' };