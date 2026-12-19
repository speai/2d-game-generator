// @games/kernel-peg — 33-hole cross peg solitaire (0.15.0).
// Pure jump rules, undo history and a memoised BigInt solver that powers
// genuine "winning move" hints on the classic 7×7 cross board.
import { DIRS4, createGrid, type Cell } from '@games/board';

export type PegCell = -1 | 0 | 1;
export type PegOpening = 'center' | 'top';
export type PegAssist = 'on' | 'off';
export type PegStatus = 'playing' | 'won' | 'stuck';

export const PEG_GRID = 7;
export const PEG_HOLES = 33;

export interface ConfigPeg {
  opening?: PegOpening;
  assist?: PegAssist;
}

export interface NormalizedConfigPeg {
  opening: PegOpening;
  assist: PegAssist;
}

export interface PegMove {
  from: Cell;
  over: Cell;
  to: Cell;
}

export interface StatePeg {
  readonly opening: PegOpening;
  readonly assist: PegAssist;
  readonly cells: PegCell[][];
  readonly moves: number;
  readonly hintsUsed: number;
  readonly hint: PegMove | null;
  readonly status: PegStatus;
  readonly history: readonly PegCell[][][];
}

export type PegCommand =
  | { type: 'move'; from: Cell; to: Cell }
  | { type: 'undo' }
  | { type: 'hint' };

export type PegEvent =
  | { type: 'moved'; from: Cell; over: Cell; to: Cell; pegs: number }
  | { type: 'won'; pegs: number }
  | { type: 'stuck'; pegs: number }
  | { type: 'undo' }
  | { type: 'hint'; move: PegMove };

export interface PegStep {
  state: StatePeg;
  events: PegEvent[];
}

const SIZE = PEG_GRID;
const OPENINGS: Record<PegOpening, Cell> = {
  center: { r: 3, c: 3 },
  top: { r: 0, c: 3 },
};

function isValidHole(r: number, c: number): boolean {
  return r >= 0 && r < SIZE && c >= 0 && c < SIZE && ((r >= 2 && r <= 4) || (c >= 2 && c <= 4));
}

/** 33 valid holes in row-major order; index is the BigInt bit position. */
export const PEG_HOLE_CELLS: readonly Cell[] = (() => {
  const list: Cell[] = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) if (isValidHole(r, c)) list.push({ r, c });
  }
  return list;
})();

const HOLE_INDEX = new Map<string, number>();
PEG_HOLE_CELLS.forEach((p, i) => HOLE_INDEX.set(`${p.r},${p.c}`, i));

interface MaskJump {
  from: number;
  over: number;
  to: number;
  fromBit: bigint;
  overBit: bigint;
  toBit: bigint;
  move: PegMove;
}

const MASK_JUMPS: readonly MaskJump[] = (() => {
  const jumps: MaskJump[] = [];
  for (const cell of PEG_HOLE_CELLS) {
    for (const d of DIRS4) {
      const over = { r: cell.r + d.r, c: cell.c + d.c };
      const to = { r: cell.r + 2 * d.r, c: cell.c + 2 * d.c };
      if (!isValidHole(over.r, over.c) || !isValidHole(to.r, to.c)) continue;
      const from = HOLE_INDEX.get(`${cell.r},${cell.c}`)!;
      const overIdx = HOLE_INDEX.get(`${over.r},${over.c}`)!;
      const toIdx = HOLE_INDEX.get(`${to.r},${to.c}`)!;
      jumps.push({
        from,
        over: overIdx,
        to: toIdx,
        fromBit: 1n << BigInt(from),
        overBit: 1n << BigInt(overIdx),
        toBit: 1n << BigInt(toIdx),
        move: { from: { ...cell }, over, to },
      });
    }
  }
  return jumps;
})();

export function normalizeConfigPeg(raw?: { opening?: unknown; assist?: unknown } | null): NormalizedConfigPeg {
  const opening: PegOpening = raw?.opening === 'top' ? 'top' : 'center';
  const assist: PegAssist = raw?.assist === 'off' || raw?.assist === false ? 'off' : 'on';
  return { opening, assist };
}

function emptyHoleGrid(): PegCell[][] {
  return createGrid<PegCell>(SIZE, SIZE, (r, c) => (isValidHole(r, c) ? 1 : -1));
}

function cloneCells(cells: readonly (readonly PegCell[])[]): PegCell[][] {
  return cells.map((row) => row.slice() as PegCell[]);
}

export function createStatePeg(raw?: { opening?: unknown; assist?: unknown } | null): StatePeg {
  const config = normalizeConfigPeg(raw);
  const cells = emptyHoleGrid();
  const vacancy = OPENINGS[config.opening];
  cells[vacancy.r]![vacancy.c] = 0;
  return {
    opening: config.opening,
    assist: config.assist,
    cells,
    moves: 0,
    hintsUsed: 0,
    hint: null,
    status: 'playing',
    history: [],
  };
}

export function pegCount(cells: readonly (readonly PegCell[])[]): number {
  let n = 0;
  for (const row of cells) for (const v of row) if (v === 1) n += 1;
  return n;
}

/** All legal jumps in deterministic row-major / direction order. */
export function pegMoves(cells: readonly (readonly PegCell[])[]): PegMove[] {
  const out: PegMove[] = [];
  for (const cell of PEG_HOLE_CELLS) {
    if (cells[cell.r]![cell.c] !== 1) continue;
    for (const d of DIRS4) {
      const over = { r: cell.r + d.r, c: cell.c + d.c };
      const to = { r: cell.r + 2 * d.r, c: cell.c + 2 * d.c };
      if (!isValidHole(over.r, over.c) || !isValidHole(to.r, to.c)) continue;
      if (cells[over.r]![over.c] === 1 && cells[to.r]![to.c] === 0) {
        out.push({ from: { ...cell }, over, to });
      }
    }
  }
  return out;
}

function cellsToMask(cells: readonly (readonly PegCell[])[]): bigint {
  let mask = 0n;
  for (let i = 0; i < PEG_HOLE_CELLS.length; i++) {
    const p = PEG_HOLE_CELLS[i]!;
    if (cells[p.r]![p.c] === 1) mask |= 1n << BigInt(i);
  }
  return mask;
}

function maskToCells(mask: bigint): PegCell[][] {
  const cells = emptyHoleGrid();
  for (let i = 0; i < PEG_HOLE_CELLS.length; i++) {
    const p = PEG_HOLE_CELLS[i]!;
    cells[p.r]![p.c] = (mask & (1n << BigInt(i))) !== 0n ? 1 : 0;
  }
  return cells;
}

function applyMoveCells(cells: readonly (readonly PegCell[])[], move: PegMove): PegCell[][] {
  const next = cloneCells(cells);
  next[move.from.r]![move.from.c] = 0;
  next[move.over.r]![move.over.c] = 0;
  next[move.to.r]![move.to.c] = 1;
  return next;
}

interface SolveCtx {
  memo: Map<bigint, boolean>;
  budget: { left: number };
  aborted: boolean;
}

function canFinish(mask: bigint, pegs: number, ctx: SolveCtx): boolean {
  if (pegs === 1) return true;
  if (pegs <= 0) return false;
  const cached = ctx.memo.get(mask);
  if (cached !== undefined) return cached;
  if (ctx.budget.left <= 0) {
    ctx.aborted = true;
    return false;
  }
  ctx.budget.left -= 1;
  for (const j of MASK_JUMPS) {
    if ((mask & j.fromBit) !== 0n && (mask & j.overBit) !== 0n && (mask & j.toBit) === 0n) {
      const next = (mask & ~j.fromBit & ~j.overBit) | j.toBit;
      if (canFinish(next, pegs - 1, ctx)) {
        if (!ctx.aborted) ctx.memo.set(mask, true);
        return true;
      }
      if (ctx.aborted) return false;
    }
  }
  if (!ctx.aborted) ctx.memo.set(mask, false);
  return false;
}

function heuristicHint(cells: readonly (readonly PegCell[])[], legal: readonly PegMove[]): PegMove | null {
  let best: PegMove | null = null;
  let bestScore = -Infinity;
  for (const move of legal) {
    const next = applyMoveCells(cells, move);
    const mobility = pegMoves(next).length;
    const dist = Math.abs(move.to.r - 3) + Math.abs(move.to.c - 3);
    const score = mobility * 10 - dist;
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }
  return best;
}

/**
 * Pick a move that still allows finishing with exactly one peg, using a
 * memoised depth-first search over the 33-bit board. Falls back to a
 * mobility heuristic if the budget is exhausted or no winning move exists.
 */
export function pegHintMove(cells: readonly (readonly PegCell[])[], budget = 80_000): PegMove | null {
  const legal = pegMoves(cells);
  if (legal.length === 0) return null;
  const pegs = pegCount(cells);
  const mask = cellsToMask(cells);
  const ctx: SolveCtx = { memo: new Map(), budget: { left: budget }, aborted: false };
  const jumpsByMove = new Map<string, MaskJump>();
  for (const j of MASK_JUMPS) {
    jumpsByMove.set(`${j.move.from.r},${j.move.from.c},${j.move.to.r},${j.move.to.c}`, j);
  }
  for (const move of legal) {
    const j = jumpsByMove.get(`${move.from.r},${move.from.c},${move.to.r},${move.to.c}`);
    if (!j) continue;
    const next = (mask & ~j.fromBit & ~j.overBit) | j.toBit;
    if (canFinish(next, pegs - 1, ctx)) return move;
    if (ctx.aborted) break;
  }
  return heuristicHint(cells, legal);
}

const sameCell = (a: Cell, b: Cell): boolean => a.r === b.r && a.c === b.c;

export function dispatchPeg(state: StatePeg, command: PegCommand): PegStep {
  if (command.type === 'undo') {
    if (state.history.length === 0) return { state, events: [] };
    const history = state.history.slice(0, -1);
    const cells = state.history[state.history.length - 1]!;
    return {
      state: {
        ...state,
        cells: cloneCells(cells),
        moves: Math.max(0, state.moves - 1),
        hint: null,
        status: 'playing',
        history,
      },
      events: [{ type: 'undo' }],
    };
  }

  if (state.status !== 'playing') return { state, events: [] };

  if (command.type === 'hint') {
    const move = pegHintMove(state.cells);
    if (!move) return { state, events: [] };
    return {
      state: { ...state, hint: move, hintsUsed: state.hintsUsed + 1 },
      events: [{ type: 'hint', move }],
    };
  }

  if (command.type !== 'move') return { state, events: [] };
  const legal = pegMoves(state.cells);
  const move = legal.find(
    (m) => sameCell(m.from, command.from) && sameCell(m.to, command.to),
  );
  if (!move) return { state, events: [] };

  const cells = applyMoveCells(state.cells, move);
  const pegs = pegCount(cells);
  const remaining = pegMoves(cells);
  const status: PegStatus = pegs === 1 ? 'won' : remaining.length === 0 ? 'stuck' : 'playing';
  const events: PegEvent[] = [{ type: 'moved', from: move.from, over: move.over, to: move.to, pegs }];
  if (status === 'won') events.push({ type: 'won', pegs });
  else if (status === 'stuck') events.push({ type: 'stuck', pegs });

  return {
    state: {
      ...state,
      cells,
      moves: state.moves + 1,
      hint: null,
      status,
      history: [...state.history, cloneCells(state.cells)],
    },
    events,
  };
}

// Re-exported for templates/tests that want to render a mask state.
export { maskToCells };