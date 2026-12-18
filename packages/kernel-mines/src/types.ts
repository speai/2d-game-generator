export type MinesDifficulty = 'easy' | 'normal' | 'hard';
export type MinesStatus = 'playing' | 'won' | 'lost';

export interface ConfigMines {
  difficulty?: MinesDifficulty;
}

/**
 * Per-cell bit flags.
 * bit 0 = mine, bit 1 = revealed, bit 2 = flagged.
 */
export const CELL_MINE = 1;
export const CELL_REVEALED = 2;
export const CELL_FLAG = 4;

export interface StateMines {
  readonly difficulty: MinesDifficulty;
  readonly rows: number;
  readonly cols: number;
  readonly mines: number;
  /** rows*cols cells with CELL_* bit flags. Mines stay zero until the first reveal. */
  readonly cells: readonly number[];
  /** rows*cols adjacent-mine counts (valid once minesPlaced). */
  readonly counts: readonly number[];
  readonly minesPlaced: boolean;
  readonly rngState: number;
  /** Index of the detonated mine, or -1. */
  readonly exploded: number;
  readonly revealedCount: number;
  readonly flags: number;
  readonly status: MinesStatus;
}

export type CommandMines =
  | { readonly type: 'reveal'; readonly index: number }
  | { readonly type: 'flag'; readonly index: number };

export type EventMines =
  | { readonly type: 'reveal'; readonly indices: readonly number[] }
  | { readonly type: 'flag'; readonly index: number; readonly flagged: boolean }
  | { readonly type: 'explode'; readonly index: number }
  | { readonly type: 'win' }
  | { readonly type: 'invalid' };