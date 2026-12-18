export type SnakeDir = 'up' | 'down' | 'left' | 'right';
export type SnakeSpeed = 'slow' | 'normal' | 'fast';
export type SnakeStatus = 'playing' | 'over';
export type SnakeDeathReason = 'wall' | 'self';

export interface ConfigSnake {
  /** Board is size × size cells, 12–24. Default 16. */
  size?: number;
  /** Tick speed preset. Default 'normal'. */
  speed?: SnakeSpeed;
  /** true = pass through walls, false = walls kill. Default false. */
  wrap?: boolean;
}

export interface StateSnake {
  readonly size: number;
  /** Milliseconds per step. */
  readonly stepMs: number;
  readonly wrap: boolean;
  /** Cell indices, head first. */
  readonly body: readonly number[];
  readonly dir: SnakeDir;
  /** Buffered turns (max 2), applied one per step. */
  readonly queue: readonly SnakeDir[];
  /** Food cell index, or -1 when the board is full. */
  readonly food: number;
  readonly score: number;
  readonly eaten: number;
  /** Accumulated time toward the next step. */
  readonly accMs: number;
  readonly status: SnakeStatus;
  readonly rngState: number;
}

export type CommandSnake = { readonly type: 'turn'; readonly dir: SnakeDir };

export type EventSnake =
  | { readonly type: 'turn'; readonly dir: SnakeDir }
  | { readonly type: 'step'; readonly head: number; readonly tail: number | null; readonly dir: SnakeDir }
  | { readonly type: 'eat'; readonly head: number; readonly food: number; readonly score: number }
  | { readonly type: 'die'; readonly reason: SnakeDeathReason; readonly head: number }
  | { readonly type: 'invalid' };