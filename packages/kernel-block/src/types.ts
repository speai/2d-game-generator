export type BlockSize = 8 | 9;
export type BlockShapePack = 'classic' | 'big';
export type BlockMode = 'classic' | 'combo';
export type BlockStatus = 'playing' | 'over';

export interface ConfigBlock {
  size?: number;
  shapes?: BlockShapePack;
  mode?: BlockMode;
}

export interface BlockPiece {
  /** Index into the active shape set (stable identifier for rendering colour). */
  readonly shape: number;
  readonly cells: readonly (readonly [number, number])[];
}

export interface StateBlock {
  readonly size: BlockSize;
  readonly shapes: BlockShapePack;
  readonly mode: BlockMode;
  /** size*size cells: 0 empty, otherwise 1..n shape id of the block that filled it. */
  readonly grid: readonly number[];
  /** Three tray slots; null once the piece has been placed. */
  readonly tray: readonly (BlockPiece | null)[];
  readonly score: number;
  readonly lines: number;
  readonly combo: number;
  readonly bestCombo: number;
  readonly placed: number;
  readonly rngState: number;
  readonly status: BlockStatus;
}

export type CommandBlock =
  | { readonly type: 'place'; readonly slot: number; readonly row: number; readonly col: number }
  | { readonly type: 'restart' };

export type EventBlock =
  | { readonly type: 'place'; readonly slot: number; readonly cells: readonly number[] }
  | { readonly type: 'clear'; readonly rows: readonly number[]; readonly cols: readonly number[]; readonly lines: number; readonly combo: number; readonly points: number }
  | { readonly type: 'refill' }
  | { readonly type: 'over'; readonly score: number }
  | { readonly type: 'invalid' };