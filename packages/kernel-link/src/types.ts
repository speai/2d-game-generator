export type LinkSize = 'easy' | 'normal' | 'hard';
export type LinkStatus = 'playing' | 'won' | 'lost';

export interface ConfigLink {
  /** Board preset: easy 6×8, normal 8×10, hard 8×12 (cols × rows). Default normal. */
  size?: LinkSize;
  /** 0 = no limit; otherwise seconds before the round is lost. */
  limitSec?: number;
}

/** A point on the connection path in board coordinates (may be outside the grid: -1 or rows/cols). */
export interface LinkPoint {
  readonly r: number;
  readonly c: number;
}

export interface StateLink {
  readonly size: LinkSize;
  /** Columns. */
  readonly cols: number;
  /** Rows. */
  readonly rows: number;
  readonly limitSec: number;
  /** Row-major; 0 = empty, otherwise 1-based symbol id. */
  readonly board: readonly number[];
  /** Index of the first selected tile, or -1. */
  readonly selected: number;
  readonly pairsLeft: number;
  readonly matched: number;
  readonly shuffles: number;
  readonly status: LinkStatus;
  readonly rngState: number;
}

export type CommandLink =
  | { readonly type: 'select'; readonly index: number }
  | { readonly type: 'shuffle' }
  | { readonly type: 'hint' }
  | { readonly type: 'timeout' };

export type EventLink =
  | { readonly type: 'select'; readonly index: number; readonly symbol: number }
  | { readonly type: 'deselect' }
  | { readonly type: 'match'; readonly a: number; readonly b: number; readonly symbol: number; readonly path: readonly LinkPoint[] }
  | { readonly type: 'mismatch'; readonly a: number; readonly b: number; readonly reason: 'symbol' | 'blocked' }
  | { readonly type: 'shuffle'; readonly auto: boolean }
  | { readonly type: 'hint'; readonly a: number; readonly b: number; readonly path: readonly LinkPoint[] }
  | { readonly type: 'win' }
  | { readonly type: 'timeout' }
  | { readonly type: 'invalid' };