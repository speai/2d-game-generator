export type Match3Size = 6 | 7 | 8;
export type Match3Status = 'playing' | 'won' | 'lost';

export interface ConfigMatch3 {
  /** Board is size × size: 6 / 7 / 8. Default 7. */
  size?: Match3Size;
  /** Distinct gem colours: 5 or 6. Default 6. */
  colors?: number;
  /** Move budget before the run ends in a loss. Default per size (22 / 24 / 26). */
  moves?: number;
  /** Score required to win. Default per size (1000 / 1500 / 2100). */
  target?: number;
}

export interface NormalizedMatch3Config {
  readonly size: Match3Size;
  readonly colors: number;
  readonly moves: number;
  readonly target: number;
}

export interface Match3Group {
  readonly kind: 'row' | 'col';
  /** Cell indices (row * size + col) belonging to the run. */
  readonly cells: number[];
}

export interface StateMatch3 {
  readonly size: Match3Size;
  readonly colors: number;
  readonly target: number;
  readonly movesLeft: number;
  readonly score: number;
  readonly status: Match3Status;
  /** size × size values, 1..colors. */
  readonly board: readonly number[];
  readonly selected: number | null;
  readonly cleared: number;
  readonly bestCascade: number;
  readonly reshuffles: number;
  readonly rngState: number;
}

export type CommandMatch3 = { readonly type: 'tap'; readonly index: number };

export type EventMatch3 =
  | { readonly type: 'select'; readonly index: number }
  | { readonly type: 'deselect' }
  | { readonly type: 'swap'; readonly a: number; readonly b: number }
  | { readonly type: 'mismatch'; readonly a: number; readonly b: number }
  | {
      readonly type: 'clear';
      readonly cells: readonly number[];
      readonly groups: number;
      readonly gained: number;
      readonly cascade: number;
      readonly score: number;
    }
  | { readonly type: 'shuffle' }
  | { readonly type: 'win'; readonly score: number }
  | { readonly type: 'lose'; readonly score: number }
  | { readonly type: 'invalid'; readonly reason: 'finished' | 'range' };