import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import type {
  CommandMatch3,
  ConfigMatch3,
  EventMatch3,
  Match3Group,
  Match3Size,
  NormalizedMatch3Config,
  StateMatch3,
} from './types';

export const KERNEL_ID = 'match3';
export const KERNEL_VERSION = '1.0.0';
export const MIN_MATCH = 3;
export const BASE_TILE_POINTS = 10;
export const EXTRA_TILE_POINTS = 10;

export const MATCH3_SIZES: readonly Match3Size[] = [6, 7, 8];
export const MATCH3_TARGET_BY_SIZE: Readonly<Record<Match3Size, number>> = { 6: 1000, 7: 1500, 8: 2100 };
export const MATCH3_MOVES_BY_SIZE: Readonly<Record<Match3Size, number>> = { 6: 22, 7: 24, 8: 26 };

export interface Match3PaletteEntry {
  readonly name: string;
  readonly hex: string;
}

/** Index 0 unused; gem colours are 1-based. */
export const MATCH3_PALETTE: readonly Match3PaletteEntry[] = [
  { name: 'empty', hex: 'transparent' },
  { name: 'coral', hex: '#ef6f6c' },
  { name: 'amber', hex: '#f6b23c' },
  { name: 'mint', hex: '#4bbf8f' },
  { name: 'sky', hex: '#4aa8e0' },
  { name: 'violet', hex: '#9a7be0' },
  { name: 'rose', hex: '#ec6fb0' },
];

export function normalizeConfigMatch3(config: ConfigMatch3 = {}): NormalizedMatch3Config {
  const size: Match3Size = config.size === 6 || config.size === 7 || config.size === 8 ? config.size : 7;
  const colors = config.colors === 5 || config.colors === 6 ? config.colors : 6;
  const movesRaw = typeof config.moves === 'number' && Number.isFinite(config.moves) ? Math.round(config.moves) : MATCH3_MOVES_BY_SIZE[size];
  const moves = Math.max(5, Math.min(60, movesRaw));
  const targetRaw = typeof config.target === 'number' && Number.isFinite(config.target) ? Math.round(config.target) : MATCH3_TARGET_BY_SIZE[size];
  const target = Math.max(100, Math.min(99999, targetRaw));
  return { size, colors, moves, target };
}

/** All horizontal and vertical runs of length ≥ 3. */
export function findGroups(board: readonly number[], size: number): Match3Group[] {
  const out: Match3Group[] = [];
  for (let r = 0; r < size; r++) {
    let c = 0;
    while (c < size) {
      const v = board[r * size + c] as number;
      let end = c + 1;
      while (end < size && board[r * size + end] === v && v !== 0) end++;
      if (v !== 0 && end - c >= MIN_MATCH) {
        const cells: number[] = [];
        for (let k = c; k < end; k++) cells.push(r * size + k);
        out.push({ kind: 'row', cells });
      }
      c = end;
    }
  }
  for (let c = 0; c < size; c++) {
    let r = 0;
    while (r < size) {
      const v = board[r * size + c] as number;
      let end = r + 1;
      while (end < size && board[end * size + c] === v && v !== 0) end++;
      if (v !== 0 && end - r >= MIN_MATCH) {
        const cells: number[] = [];
        for (let k = r; k < end; k++) cells.push(k * size + c);
        out.push({ kind: 'col', cells });
      }
      r = end;
    }
  }
  return out;
}

function swapped(board: readonly number[], a: number, b: number): number[] {
  const next = board.slice();
  const tmp = next[a] as number;
  next[a] = next[b] as number;
  next[b] = tmp;
  return next;
}

function runLengthAt(board: readonly number[], size: number, index: number): number {
  const v = board[index] as number;
  if (v === 0) return 0;
  const r = Math.floor(index / size);
  const c = index % size;
  let count = 1;
  let k = c - 1;
  while (k >= 0 && board[r * size + k] === v) {
    count++;
    k--;
  }
  k = c + 1;
  while (k < size && board[r * size + k] === v) {
    count++;
    k++;
  }
  if (count >= MIN_MATCH) return count;
  count = 1;
  k = r - 1;
  while (k >= 0 && board[k * size + c] === v) {
    count++;
    k--;
  }
  k = r + 1;
  while (k < size && board[k * size + c] === v) {
    count++;
    k++;
  }
  return count >= MIN_MATCH ? count : 0;
}

/** True when swapping a and b produces at least one match. */
export function swapCreatesMatch(board: readonly number[], size: number, a: number, b: number): boolean {
  if ((board[a] as number) === (board[b] as number)) return false;
  const next = swapped(board, a, b);
  return runLengthAt(next, size, a) >= MIN_MATCH || runLengthAt(next, size, b) >= MIN_MATCH;
}

/** First legal swap as [a, b], or null when the board is dead. */
export function findFirstMove(board: readonly number[], size: number): [number, number] | null {
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const i = r * size + c;
      if (c + 1 < size && swapCreatesMatch(board, size, i, i + 1)) return [i, i + 1];
      if (r + 1 < size && swapCreatesMatch(board, size, i, i + size)) return [i, i + size];
    }
  }
  return null;
}

export function hasLegalMove(board: readonly number[], size: number): boolean {
  return findFirstMove(board, size) !== null;
}

function isAdjacent(size: number, a: number, b: number): boolean {
  const ar = Math.floor(a / size);
  const ac = a % size;
  const br = Math.floor(b / size);
  const bc = b % size;
  return Math.abs(ar - br) + Math.abs(ac - bc) === 1;
}

function genBoard(rng: Rng, size: number, colors: number): number[] {
  const board: number[] = new Array(size * size).fill(0);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      let v = 1;
      for (let tries = 0; tries < 30; tries++) {
        v = rng.int(1, colors + 1);
        const left2 = c >= 2 && board[r * size + c - 1] === v && board[r * size + c - 2] === v;
        const up2 = r >= 2 && board[(r - 1) * size + c] === v && board[(r - 2) * size + c] === v;
        if (!left2 && !up2) break;
      }
      board[r * size + c] = v;
    }
  }
  return board;
}

/** Shuffle columns straight down, then refill the top with fresh gems. Mutates `board`. */
function collapseAndRefill(board: number[], rng: Rng, size: number, colors: number): void {
  for (let c = 0; c < size; c++) {
    let write = size - 1;
    for (let r = size - 1; r >= 0; r--) {
      const v = board[r * size + c] as number;
      if (v !== 0) {
        board[write * size + c] = v;
        if (write !== r) board[r * size + c] = 0;
        write--;
      }
    }
    for (let r = write; r >= 0; r--) {
      board[r * size + c] = rng.int(1, colors + 1);
    }
  }
}

interface ClearInfo {
  readonly cells: readonly number[];
  readonly groups: number;
  readonly gained: number;
  readonly cascade: number;
  readonly score: number;
}

interface ResolveResult {
  readonly board: number[];
  readonly clears: ClearInfo[];
  readonly gained: number;
  readonly cleared: number;
  readonly bestCascade: number;
  readonly score: number;
  readonly rngState: number;
}

function resolveBoard(start: number[], rng: Rng, size: number, colors: number, baseScore: number): ResolveResult {
  const board = start.slice();
  const clears: ClearInfo[] = [];
  let score = baseScore;
  let totalGained = 0;
  let totalCleared = 0;
  let bestCascade = 0;
  let cascade = 1;
  while (cascade <= 60) {
    const groups = findGroups(board, size);
    if (groups.length === 0) break;
    const toClear = new Set<number>();
    let groupScore = 0;
    for (const g of groups) {
      const n = g.cells.length;
      groupScore += BASE_TILE_POINTS * n + EXTRA_TILE_POINTS * Math.max(0, n - 3);
      for (const cell of g.cells) toClear.add(cell);
    }
    const gained = groupScore * cascade;
    const cells = Array.from(toClear).sort((a, b) => a - b);
    for (const cell of cells) board[cell] = 0;
    score += gained;
    totalGained += gained;
    totalCleared += cells.length;
    bestCascade = cascade;
    clears.push({ cells, groups: groups.length, gained, cascade, score });
    collapseAndRefill(board, rng, size, colors);
    cascade++;
  }
  return { board, clears, gained: totalGained, cleared: totalCleared, bestCascade, score, rngState: rng.state };
}

function makeBoard(rng: Rng, size: number, colors: number): number[] {
  for (let attempt = 0; attempt < 20; attempt++) {
    const board = genBoard(rng, size, colors);
    if (hasLegalMove(board, size)) return board;
  }
  return genBoard(rng, size, colors);
}

function checksumOf(s: StateMatch3): string {
  return fnv1a(
    JSON.stringify({
      b: s.board,
      sel: s.selected,
      m: s.movesLeft,
      sc: s.score,
      st: s.status,
      rng: s.rngState,
      rs: s.reshuffles,
      cl: s.cleared,
    }),
  );
}

export const kernelMatch3: GameKernel<StateMatch3, CommandMatch3, EventMatch3> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'turn-based',

  createInitialState(seed: number, config?: ConfigMatch3): StateMatch3 {
    const cfg = normalizeConfigMatch3(config);
    const rng = new Rng(seed);
    const board = makeBoard(rng, cfg.size, cfg.colors);
    return {
      size: cfg.size,
      colors: cfg.colors,
      target: cfg.target,
      movesLeft: cfg.moves,
      score: 0,
      status: 'playing',
      board,
      selected: null,
      cleared: 0,
      bestCascade: 0,
      reshuffles: 0,
      rngState: rng.state,
    };
  },

  dispatch(state: StateMatch3, command: CommandMatch3): StepResult<StateMatch3, EventMatch3> {
    const events: EventMatch3[] = [];
    if (state.status !== 'playing') {
      return { state, events: [{ type: 'invalid', reason: 'finished' }] };
    }
    if (command.type !== 'tap') {
      return { state, events: [{ type: 'invalid', reason: 'range' }] };
    }
    const index = command.index;
    const total = state.size * state.size;
    if (!Number.isInteger(index) || index < 0 || index >= total) {
      return { state, events: [{ type: 'invalid', reason: 'range' }] };
    }

    const sel = state.selected;
    if (sel === index) {
      events.push({ type: 'deselect' });
      return { state: { ...state, selected: null }, events };
    }
    if (sel === null || !isAdjacent(state.size, sel, index)) {
      events.push({ type: 'select', index });
      return { state: { ...state, selected: index }, events };
    }
    if (!swapCreatesMatch(state.board, state.size, sel, index)) {
      events.push({ type: 'mismatch', a: sel, b: index });
      return { state: { ...state, selected: null }, events };
    }

    // Valid swap.
    const afterSwap = swapped(state.board, sel, index);
    events.push({ type: 'swap', a: sel, b: index });
    const rng = new Rng(state.rngState);
    const res = resolveBoard(afterSwap, rng, state.size, state.colors, state.score);
    for (const c of res.clears) {
      events.push({ type: 'clear', cells: c.cells, groups: c.groups, gained: c.gained, cascade: c.cascade, score: c.score });
    }
    let board = res.board;
    let reshuffles = state.reshuffles;
    if (!hasLegalMove(board, state.size)) {
      board = makeBoard(rng, state.size, state.colors);
      reshuffles++;
      events.push({ type: 'shuffle' });
    }
    const movesLeft = state.movesLeft - 1;
    const score = res.score;
    let status: StateMatch3['status'] = 'playing';
    if (score >= state.target) status = 'won';
    else if (movesLeft <= 0) status = 'lost';

    const next: StateMatch3 = {
      ...state,
      board,
      selected: null,
      movesLeft,
      score,
      status,
      cleared: state.cleared + res.cleared,
      bestCascade: Math.max(state.bestCascade, res.bestCascade),
      reshuffles,
      rngState: rng.state,
    };
    if (status === 'won') events.push({ type: 'win', score });
    else if (status === 'lost') events.push({ type: 'lose', score });
    return { state: next, events };
  },

  isTerminal(state: StateMatch3): boolean {
    return state.status !== 'playing';
  },

  score(state: StateMatch3): number {
    return state.score;
  },

  checksum(state: StateMatch3): string {
    return checksumOf(state);
  },
};