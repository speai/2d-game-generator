/** Pipe tile masks: bit 0 = north, bit 1 = east, bit 2 = south, bit 3 = west. */
export const PIPE_N = 1;
export const PIPE_E = 2;
export const PIPE_S = 4;
export const PIPE_W = 8;

export type PipeSize = 4 | 5 | 6;
export type PipeStatus = 'playing' | 'won';

export interface ConfigPipe {
  size?: number;
}

export interface StatePipe {
  readonly size: PipeSize;
  /** size*size tile masks (current, scrambled). */
  readonly tiles: readonly number[];
  /** Number of quarter-turns made so far. */
  readonly moves: number;
  readonly start: number;
  readonly goal: number;
  readonly status: PipeStatus;
}

export type CommandPipe =
  | { readonly type: 'rotate'; readonly index: number; readonly dir?: 1 | -1 }
  | { readonly type: 'reset'; readonly tiles: readonly number[] };

export type EventPipe =
  | { readonly type: 'rotate'; readonly index: number; readonly mask: number }
  | { readonly type: 'win'; readonly moves: number }
  | { readonly type: 'invalid' };