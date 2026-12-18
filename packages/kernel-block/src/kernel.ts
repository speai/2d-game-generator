import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import { BLOCK_SHAPES, shapeCells } from './shapes';
import type {
  BlockMode,
  BlockPiece,
  BlockShapePack,
  BlockSize,
  BlockStatus,
  CommandBlock,
  ConfigBlock,
  EventBlock,
  StateBlock,
} from './types';

export const KERNEL_ID = 'grid-block';
export const KERNEL_VERSION = '1.0.0';

export interface NormalizedConfigBlock {
  size: BlockSize;
  shapes: BlockShapePack;
  mode: BlockMode;
}

export function normalizeConfigBlock(config: ConfigBlock | undefined): NormalizedConfigBlock {
  const size = config?.size === 9 ? 9 : 8;
  const shapes: BlockShapePack = config?.shapes === 'big' ? 'big' : 'classic';
  const mode: BlockMode = config?.mode === 'combo' ? 'combo' : 'classic';
  return { size, shapes, mode };
}

export function pieceCells(piece: BlockPiece, row: number, col: number): Array<[number, number]> {
  return piece.cells.map(([dr, dc]) => [row + dr, col + dc] as [number, number]);
}

/** True when the piece can be placed with its top-left corner at (row, col). */
export function canPlace(grid: readonly number[], size: number, piece: BlockPiece, row: number, col: number): boolean {
  for (const [dr, dc] of piece.cells) {
    const r = row + dr;
    const c = col + dc;
    if (r < 0 || r >= size || c < 0 || c >= size) return false;
    if (grid[r * size + c] !== 0) return false;
  }
  return true;
}

export function anyPlacement(grid: readonly number[], size: number, piece: BlockPiece): boolean {
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (canPlace(grid, size, piece, r, c)) return true;
    }
  }
  return false;
}

function pickPiece(rng: Rng, pack: BlockShapePack): BlockPiece {
  const count = BLOCK_SHAPES[pack].length;
  const shapeIndex = rng.int(0, count);
  return { shape: shapeIndex, cells: shapeCells(pack, shapeIndex) };
}

/** Picks a tray of up to 3 pieces, rerolling any piece that has no legal spot left. */
function rollTray(rng: Rng, pack: BlockShapePack, grid: readonly number[], size: number): Array<BlockPiece | null> {
  const tray: Array<BlockPiece | null> = [];
  for (let slot = 0; slot < 3; slot++) {
    let chosen: BlockPiece | null = null;
    for (let attempt = 0; attempt < 24; attempt++) {
      const candidate = pickPiece(rng, pack);
      if (anyPlacement(grid, size, candidate)) {
        chosen = candidate;
        break;
      }
    }
    tray.push(chosen);
  }
  // A slot can be null when nothing fits — the game ends only if the whole tray is unusable.
  return tray;
}

function gridHasAnyMove(grid: readonly number[], size: number, tray: readonly (BlockPiece | null)[]): boolean {
  return tray.some((piece) => piece !== null && anyPlacement(grid, size, piece));
}

function createInitialState(seed: number, config: ConfigBlock = {}): StateBlock {
  const { size, shapes, mode } = normalizeConfigBlock(config);
  const rng = new Rng(seed);
  const grid = new Array<number>(size * size).fill(0);
  const tray = rollTray(rng, shapes, grid, size);
  const playable = gridHasAnyMove(grid, size, tray);
  return {
    size,
    shapes,
    mode,
    grid,
    tray,
    score: 0,
    lines: 0,
    combo: 0,
    bestCombo: 0,
    placed: 0,
    rngState: rng.state,
    status: playable ? 'playing' : 'over',
  };
}

function dispatch(state: StateBlock, cmd: CommandBlock): StepResult<StateBlock, EventBlock> {
  if (cmd.type === 'restart') {
    const fresh = createInitialState(state.rngState ^ 0x9e3779b9, { size: state.size, shapes: state.shapes, mode: state.mode });
    return { state: fresh, events: [{ type: 'refill' }] };
  }
  if (cmd.type !== 'place') return { state, events: [{ type: 'invalid' }] };
  if (state.status !== 'playing') return { state, events: [{ type: 'invalid' }] };

  const { slot, row, col } = cmd;
  if (!Number.isInteger(slot) || slot < 0 || slot > 2) return { state, events: [{ type: 'invalid' }] };
  const piece = state.tray[slot];
  if (!piece) return { state, events: [{ type: 'invalid' }] };
  if (!Number.isInteger(row) || !Number.isInteger(col) || !canPlace(state.grid, state.size, piece, row, col)) {
    return { state, events: [{ type: 'invalid' }] };
  }

  const size = state.size;
  const grid = state.grid.slice();
  const placedCells: number[] = [];
  for (const [dr, dc] of piece.cells) {
    const idx = (row + dr) * size + (col + dc);
    grid[idx] = piece.shape + 1;
    placedCells.push(idx);
  }

  const rows: number[] = [];
  for (let r = 0; r < size; r++) {
    let full = true;
    for (let c = 0; c < size; c++) {
      if (grid[r * size + c] === 0) {
        full = false;
        break;
      }
    }
    if (full) rows.push(r);
  }
  const cols: number[] = [];
  for (let c = 0; c < size; c++) {
    let full = true;
    for (let r = 0; r < size; r++) {
      if (grid[r * size + c] === 0) {
        full = false;
        break;
      }
    }
    if (full) cols.push(c);
  }
  for (const r of rows) for (let c = 0; c < size; c++) grid[r * size + c] = 0;
  for (const c of cols) for (let r = 0; r < size; r++) grid[r * size + c] = 0;

  const cleared = rows.length + cols.length;
  const combo = cleared > 0 ? state.combo + 1 : 0;
  const multiplier = state.mode === 'combo' && cleared > 0 ? 1 + Math.min(state.combo, 5) : 1;
  const points = (piece.cells.length + cleared * 10) * multiplier;

  const events: EventBlock[] = [{ type: 'place', slot, cells: placedCells }];
  if (cleared > 0) {
    events.push({ type: 'clear', rows, cols, lines: cleared, combo, points });
  }

  const tray = state.tray.slice();
  tray[slot] = null;

  const rng = new Rng(state.rngState);
  let nextTray = tray;
  if (tray.every((p) => p === null)) {
    nextTray = rollTray(rng, state.shapes, grid, size);
    events.push({ type: 'refill' });
  }

  const playable = gridHasAnyMove(grid, size, nextTray);
  const status: BlockStatus = playable ? 'playing' : 'over';
  if (status === 'over') events.push({ type: 'over', score: state.score + points });

  const next: StateBlock = {
    ...state,
    grid,
    tray: nextTray,
    score: state.score + points,
    lines: state.lines + cleared,
    combo,
    bestCombo: Math.max(state.bestCombo, combo),
    placed: state.placed + 1,
    rngState: rng.state,
    status,
  };
  return { state: next, events };
}

export const kernelBlock: Omit<GameKernel<StateBlock, CommandBlock, EventBlock, ConfigBlock>, 'createInitialState'> & {
  createInitialState: (seed: number, config?: ConfigBlock) => StateBlock;
  normalizeConfig: typeof normalizeConfigBlock;
  canPlace: typeof canPlace;
  anyPlacement: typeof anyPlacement;
} = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'turn-based',
  createInitialState,
  dispatch,
  isTerminal: (state: StateBlock) => state.status === 'over',
  score: (state: StateBlock) => state.score,
  checksum: (state: StateBlock) => fnv1a(JSON.stringify(state)),
  normalizeConfig: normalizeConfigBlock,
  canPlace,
  anyPlacement,
};