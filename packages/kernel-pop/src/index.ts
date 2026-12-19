// @games/kernel-pop — same-colour group pop puzzle (0.17.0).
// Tap a group of two or more orthogonally connected tiles to remove it; tiles
// fall down inside their column and emptied columns slide to the right.
// Supports a goal-score level mode and an endless high-score mode. Boards
// are filled deterministically from the seed and always start with a move.
import { Rng } from '@games/core';

export type PopSize = 8 | 9 | 10;
export type PopMode = 'goal' | 'endless';
export type PopStatus = 'playing' | 'won' | 'over';

export const POP_SIZES: readonly PopSize[] = [8, 9, 10];
export const POP_COLORS = 4;
export const POP_GOALS = [600, 1000, 1600] as const;
export const POP_CLEAR_BONUS = 500;
export const POP_EMPTY = -1;

export interface ConfigPop {
  size?: unknown;
  goal?: unknown;
  mode?: unknown;
}

export interface NormalizedConfigPop {
  size: PopSize;
  goal: number;
  mode: PopMode;
}

export interface PopCell {
  readonly r: number;
  readonly c: number;
}

export interface StatePop {
  readonly size: PopSize;
  readonly goal: number;
  readonly mode: PopMode;
  /** Starting board kept for "重来" (rows × cols, -1 empty, 0..3 colour). */
  readonly initial: readonly (readonly number[])[];
  readonly board: readonly (readonly number[])[];
  readonly score: number;
  readonly moves: number;
  readonly cleared: number;
  readonly largest: number;
  readonly hintsUsed: number;
  readonly hintCell: PopCell | null;
  readonly status: PopStatus;
  readonly seed: number;
  readonly rngState: number;
}

export type PopCommand =
  | { type: 'tap'; r: number; c: number }
  | { type: 'hint' }
  | { type: 'reset' };

export type PopEvent =
  | {
      type: 'popped';
      r: number;
      c: number;
      count: number;
      color: number;
      scoreDelta: number;
      bonus: number;
      score: number;
      moves: number;
    }
  | { type: 'hinted'; cell: PopCell | null }
  | { type: 'reset' }
  | { type: 'won'; score: number; moves: number }
  | { type: 'over'; score: number; moves: number };

export interface PopStep {
  state: StatePop;
  events: PopEvent[];
}

export function normalizeConfigPop(raw?: ConfigPop | null): NormalizedConfigPop {
  const n = Number(raw?.size);
  const size = (POP_SIZES as readonly number[]).includes(n) ? (n as PopSize) : 9;
  const g = Number(raw?.goal);
  const goal = (POP_GOALS as readonly number[]).includes(g) ? g : 1000;
  const mode: PopMode = raw?.mode === 'endless' ? 'endless' : 'goal';
  return { size, goal, mode };
}

/** Points for removing a connected group of `n` tiles (2 or more). */
export function popGroupScore(n: number): number {
  return n >= 2 ? n * (n - 1) * 10 : 0;
}

function cloneGrid(grid: readonly (readonly number[])[]): number[][] {
  return grid.map((row) => row.slice());
}

export function popGroupAt(board: readonly (readonly number[])[], r: number, c: number): PopCell[] {
  const rows = board.length;
  const cols = rows > 0 ? board[0]!.length : 0;
  if (r < 0 || c < 0 || r >= rows || c >= cols) return [];
  const color = board[r]![c]!;
  if (color < 0) return [];
  const seen = Array.from({ length: rows }, () => Array.from({ length: cols }, () => false));
  const stack: PopCell[] = [{ r, c }];
  seen[r]![c] = true;
  const out: PopCell[] = [];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    out.push(cur);
    const around: PopCell[] = [
      { r: cur.r - 1, c: cur.c },
      { r: cur.r + 1, c: cur.c },
      { r: cur.r, c: cur.c - 1 },
      { r: cur.r, c: cur.c + 1 },
    ];
    for (const nxt of around) {
      if (nxt.r < 0 || nxt.c < 0 || nxt.r >= rows || nxt.c >= cols) continue;
      if (seen[nxt.r]![nxt.c]) continue;
      if (board[nxt.r]![nxt.c] !== color) continue;
      seen[nxt.r]![nxt.c] = true;
      stack.push(nxt);
    }
  }
  // Stable row-major ordering keeps hints and tests deterministic.
  out.sort((a, b) => a.r - b.r || a.c - b.c);
  return out;
}

export interface PopLargest {
  color: number;
  cells: PopCell[];
}

/** Largest removable group; ties resolve to the top-most, left-most group. */
export function popLargestGroup(board: readonly (readonly number[])[]): PopLargest | null {
  const rows = board.length;
  const cols = rows > 0 ? board[0]!.length : 0;
  const seen = Array.from({ length: rows }, () => Array.from({ length: cols }, () => false));
  let best: PopLargest | null = null;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const color = board[r]![c]!;
      if (color < 0 || seen[r]![c]) continue;
      const cells = popGroupAt(board, r, c);
      for (const cell of cells) seen[cell.r]![cell.c] = true;
      if (cells.length >= 2 && (!best || cells.length > best.cells.length)) {
        best = { color, cells };
      }
    }
  }
  return best;
}

export function popHasMoves(board: readonly (readonly number[])[]): boolean {
  return popLargestGroup(board) !== null;
}

/** Remove `group`, drop tiles inside each column, then slide empty columns left. */
export function popCollapse(board: readonly (readonly number[])[], group: readonly PopCell[]): number[][] {
  const rows = board.length;
  const cols = rows > 0 ? board[0]!.length : 0;
  const work = cloneGrid(board);
  for (const cell of group) {
    if (cell.r >= 0 && cell.r < rows && cell.c >= 0 && cell.c < cols) work[cell.r]![cell.c] = POP_EMPTY;
  }
  const dropped: number[][] = Array.from({ length: rows }, () => Array.from({ length: cols }, () => POP_EMPTY));
  for (let c = 0; c < cols; c++) {
    let write = rows - 1;
    for (let r = rows - 1; r >= 0; r--) {
      const v = work[r]![c]!;
      if (v >= 0) {
        dropped[write]![c] = v;
        write -= 1;
      }
    }
  }
  const keepCols: number[] = [];
  for (let c = 0; c < cols; c++) {
    let hasTile = false;
    for (let r = 0; r < rows; r++) {
      if (dropped[r]![c]! >= 0) {
        hasTile = true;
        break;
      }
    }
    if (hasTile) keepCols.push(c);
  }
  const out: number[][] = Array.from({ length: rows }, () => Array.from({ length: cols }, () => POP_EMPTY));
  for (let nc = 0; nc < keepCols.length; nc++) {
    const oc = keepCols[nc]!;
    for (let r = 0; r < rows; r++) out[r]![nc] = dropped[r]![oc]!;
  }
  return out;
}

function popGenerateBoard(size: number, seed: number): { board: number[][]; rngState: number } {
  const rng = new Rng(seed);
  for (let attempt = 0; attempt < 48; attempt++) {
    const board: number[][] = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => rng.int(0, POP_COLORS)),
    );
    if (popHasMoves(board)) return { board, rngState: rng.state };
  }
  // Deterministic fallback: paint a 2×2 block so a move is always available.
  const board: number[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => rng.int(0, POP_COLORS)),
  );
  const color = board[0]![0]!;
  board[0]![1] = color;
  return { board, rngState: rng.state };
}

export function createStatePop(seed: number, raw?: ConfigPop | null): StatePop {
  const cfg = normalizeConfigPop(raw);
  const { board, rngState } = popGenerateBoard(cfg.size, seed);
  const copy = cloneGrid(board);
  return {
    size: cfg.size,
    goal: cfg.goal,
    mode: cfg.mode,
    initial: copy,
    board: cloneGrid(copy),
    score: 0,
    moves: 0,
    cleared: 0,
    largest: 0,
    hintsUsed: 0,
    hintCell: null,
    status: 'playing',
    seed: seed >>> 0,
    rngState,
  };
}

export function dispatchPop(state: StatePop, cmd: PopCommand): PopStep {
  switch (cmd.type) {
    case 'tap': {
      if (state.status !== 'playing') return { state, events: [] };
      const r = Math.floor(cmd.r);
      const c = Math.floor(cmd.c);
      const group = popGroupAt(state.board, r, c);
      if (group.length < 2) return { state, events: [] };
      const color = state.board[r]![c]!;
      const count = group.length;
      const nextBoard = popCollapse(state.board, group);
      let scoreDelta = popGroupScore(count);
      let bonus = 0;
      let tilesLeft = 0;
      for (const row of nextBoard) for (const v of row) if (v >= 0) tilesLeft += 1;
      if (tilesLeft === 0) {
        bonus = POP_CLEAR_BONUS;
        scoreDelta += bonus;
      }
      const score = state.score + scoreDelta;
      const moves = state.moves + 1;
      const cleared = state.cleared + count;
      const largest = Math.max(state.largest, count);
      let status: PopStatus = 'playing';
      if (state.mode === 'goal' && score >= state.goal) status = 'won';
      else if (!popHasMoves(nextBoard)) status = 'over';
      const next: StatePop = {
        ...state,
        board: nextBoard,
        score,
        moves,
        cleared,
        largest,
        hintCell: null,
        status,
      };
      const events: PopEvent[] = [
        { type: 'popped', r, c, count, color, scoreDelta, bonus, score, moves },
      ];
      if (status === 'won') events.push({ type: 'won', score, moves });
      else if (status === 'over') events.push({ type: 'over', score, moves });
      return { state: next, events };
    }
    case 'hint': {
      if (state.status !== 'playing' || state.hintCell) return { state, events: [] };
      const best = popLargestGroup(state.board);
      if (!best) return { state, events: [] };
      const cell = best.cells[0]!;
      const next: StatePop = {
        ...state,
        hintsUsed: state.hintsUsed + 1,
        hintCell: { r: cell.r, c: cell.c },
      };
      return { state: next, events: [{ type: 'hinted', cell: { r: cell.r, c: cell.c } }] };
    }
    case 'reset': {
      const next: StatePop = {
        ...state,
        board: cloneGrid(state.initial),
        score: 0,
        moves: 0,
        cleared: 0,
        largest: 0,
        hintsUsed: 0,
        hintCell: null,
        status: 'playing',
      };
      return { state: next, events: [{ type: 'reset' }] };
    }
    default:
      return { state, events: [] };
  }
}