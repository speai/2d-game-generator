export type FruitMergePace = 'relaxed' | 'normal' | 'brisk';
export type FruitMergeStatus = 'playing' | 'lost';

export interface ConfigFruitMerge {
  /** Drop cooldown / overflow grace: relaxed (520ms / 3000ms), normal (380 / 2000), brisk (260 / 1500). */
  pace?: FruitMergePace;
  /** Show the dashed drop guide in the renderer. Default true. */
  guide?: boolean;
}

export interface NormalizedFruitMergeConfig {
  readonly pace: FruitMergePace;
  readonly guide: boolean;
  readonly cooldownMs: number;
  readonly dangerMs: number;
}

export interface FruitMergeFruit {
  id: number;
  /** 1..MAX_LEVEL (11 = watermelon). */
  level: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

/** The fruit waiting at the top of the jar. */
export interface FruitMergeCurrent {
  readonly level: number;
  readonly x: number;
}

export interface StateFruitMerge {
  readonly pace: FruitMergePace;
  readonly guide: boolean;
  readonly cooldownMs: number;
  readonly dangerMs: number;
  readonly status: FruitMergeStatus;
  readonly fruits: readonly FruitMergeFruit[];
  readonly current: FruitMergeCurrent;
  readonly nextLevel: number;
  /** Milliseconds until the next drop is allowed. */
  readonly spawnMs: number;
  readonly score: number;
  readonly merges: number;
  readonly bestLevel: number;
  /** Milliseconds any settled fruit has been poking above DEATH_Y. */
  readonly overMs: number;
  readonly elapsedMs: number;
  readonly nextId: number;
  readonly rngState: number;
}

export type CommandFruitMerge =
  | { readonly type: 'move'; readonly x: number }
  | { readonly type: 'drop' };

export type EventFruitMerge =
  | { readonly type: 'move'; readonly x: number }
  | { readonly type: 'drop'; readonly level: number; readonly x: number }
  | { readonly type: 'spawn'; readonly level: number; readonly nextLevel: number }
  | {
      readonly type: 'merge';
      readonly x: number;
      readonly y: number;
      readonly level: number;
      /** 0 means two max-level fruits popped. */
      readonly newLevel: number;
      readonly gained: number;
      readonly score: number;
    }
  | { readonly type: 'lose'; readonly score: number }
  | { readonly type: 'invalid'; readonly reason: 'finished' | 'cooldown' | 'range' };