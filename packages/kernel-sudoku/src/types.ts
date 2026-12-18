export type SudokuDifficulty = 'easy' | 'normal' | 'hard';
export type SudokuStatus = 'playing' | 'won';

export interface ConfigSudoku {
  difficulty?: SudokuDifficulty;
  /** Hints allowed for this puzzle, 0–9. Default 3. */
  hints?: number;
}

export interface StateSudoku {
  readonly difficulty: SudokuDifficulty;
  /** 81 cells, 0 = empty; fixed givens of this puzzle. */
  readonly puzzle: readonly number[];
  /** 81 cells; the unique solution (used for win checks and hints). */
  readonly solution: readonly number[];
  /** 81 cells; current board values (givens + user entries). */
  readonly values: readonly number[];
  readonly status: SudokuStatus;
  /** Number of wrong entries made so far. */
  readonly mistakes: number;
  readonly hintsLeft: number;
  /** Correctly filled user cells (givens not counted). */
  readonly filled: number;
}

export type CommandSudoku =
  | { readonly type: 'set'; readonly index: number; readonly value: number }
  | { readonly type: 'erase'; readonly index: number }
  | { readonly type: 'hint' };

export type EventSudoku =
  | { readonly type: 'place'; readonly index: number; readonly value: number; readonly correct: boolean }
  | { readonly type: 'erase'; readonly index: number }
  | { readonly type: 'hint'; readonly index: number; readonly value: number }
  | { readonly type: 'mistake'; readonly index: number; readonly value: number; readonly mistakes: number }
  | { readonly type: 'win' }
  | { readonly type: 'invalid' };