export type GomokuSize = 13 | 15;
export type GomokuAi = 'easy' | 'normal' | 'hard';
export type GomokuFirst = 'human' | 'ai';
export type GomokuStone = 0 | 1 | 2;
export type GomokuStatus = 'playing' | 'won' | 'draw';

export interface ConfigGomoku {
  size?: number;
  ai?: GomokuAi;
  first?: GomokuFirst;
}

export interface StateGomoku {
  readonly size: GomokuSize;
  readonly ai: GomokuAi;
  /** Stone colour the human plays: 1 = black, 2 = white. */
  readonly human: 1 | 2;
  readonly aiStone: 1 | 2;
  /** size*size cells: 0 empty, 1 black, 2 white. */
  readonly cells: readonly GomokuStone[];
  /** Whose turn it is (always human when status === 'playing' and the dispatch call settled). */
  readonly turn: 1 | 2;
  readonly status: GomokuStatus;
  readonly winner: GomokuStone;
  /** Winning five (or longer) as board indexes; empty unless status === 'won'. */
  readonly winLine: readonly number[];
  readonly lastMove: number;
  readonly moves: number;
  readonly history: readonly number[];
  readonly rngState: number;
}

export type CommandGomoku =
  | { readonly type: 'place'; readonly index: number }
  | { readonly type: 'undo' };

export type EventGomoku =
  | { readonly type: 'place'; readonly index: number; readonly player: 1 | 2 }
  | { readonly type: 'win'; readonly winner: 1 | 2; readonly line: readonly number[] }
  | { readonly type: 'draw' }
  | { readonly type: 'undo' }
  | { readonly type: 'invalid' };