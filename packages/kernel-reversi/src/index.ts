// @games/kernel-reversi — flip-and-capture board game (0.15.0).
// Pure rules: 6×6 / 8×8 board, legal-move detection, flipping, automatic pass
// and an alpha-beta AI powered by @games/board.
import { DIRS8, cloneGrid, opponent, searchBestMove, type Cell, type Side } from '@games/board';

export type ReversiSize = 6 | 8;
export type ReversiLevel = 'easy' | 'normal' | 'hard';
/** 0 = empty, 1 = black (side 0), 2 = white (side 1). */
export type Disc = 0 | 1 | 2;
export type ReversiStatus = 'playing' | 'ended';
export type ReversiWinner = Side | 'draw' | null;

export interface ConfigReversi {
  size?: number;
  level?: ReversiLevel;
}

export interface NormalizedConfigReversi {
  size: ReversiSize;
  level: ReversiLevel;
}

export interface ReversiMove {
  r: number;
  c: number;
  flips: Cell[];
}

export interface StateReversi {
  readonly size: ReversiSize;
  readonly level: ReversiLevel;
  readonly board: Disc[][];
  readonly turn: Side;
  readonly status: ReversiStatus;
  readonly winner: ReversiWinner;
  readonly lastMove: Cell | null;
  readonly lastFlips: readonly Cell[];
  readonly moves: number;
  readonly passes: number;
}

export type ReversiCommand = { type: 'place'; r: number; c: number };

export type ReversiEvent =
  | { type: 'placed'; r: number; c: number; player: Side; flips: Cell[] }
  | { type: 'passed'; player: Side }
  | { type: 'ended'; winner: ReversiWinner };

export interface ReversiStep {
  state: StateReversi;
  events: ReversiEvent[];
}

export interface ReversiCounts {
  black: number;
  white: number;
  empty: number;
}

const LEVELS: readonly ReversiLevel[] = ['easy', 'normal', 'hard'];

export function normalizeConfigReversi(raw?: { size?: unknown; level?: unknown } | null): NormalizedConfigReversi {
  const size: ReversiSize = Number(raw?.size) === 6 ? 6 : 8;
  const levelRaw = raw?.level;
  const level: ReversiLevel = (LEVELS as readonly unknown[]).includes(levelRaw) ? (levelRaw as ReversiLevel) : 'normal';
  return { size, level };
}

export function discOf(side: Side): Disc {
  return side === 0 ? 1 : 2;
}

export function reversiCounts(board: readonly (readonly Disc[])[]): ReversiCounts {
  let black = 0;
  let white = 0;
  let empty = 0;
  for (const row of board) {
    for (const v of row) {
      if (v === 1) black += 1;
      else if (v === 2) white += 1;
      else empty += 1;
    }
  }
  return { black, white, empty };
}

function flipsAt(board: readonly (readonly Disc[])[], r: number, c: number, player: Side): Cell[] | null {
  const size = board.length;
  if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || c < 0 || r >= size || c >= size) return null;
  if (board[r]![c] !== 0) return null;
  const mine = discOf(player);
  const theirs = mine === 1 ? 2 : 1;
  const flips: Cell[] = [];
  for (const d of DIRS8) {
    const line: Cell[] = [];
    let nr = r + d.r;
    let nc = c + d.c;
    while (nr >= 0 && nc >= 0 && nr < size && nc < size && board[nr]![nc] === theirs) {
      line.push({ r: nr, c: nc });
      nr += d.r;
      nc += d.c;
    }
    if (line.length > 0 && nr >= 0 && nc >= 0 && nr < size && nc < size && board[nr]![nc] === mine) {
      flips.push(...line);
    }
  }
  return flips.length > 0 ? flips : null;
}

/** Legal moves in deterministic row-major order. */
export function reversiLegalMoves(board: readonly (readonly Disc[])[], player: Side): ReversiMove[] {
  const size = board.length;
  const out: ReversiMove[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const flips = flipsAt(board, r, c, player);
      if (flips) out.push({ r, c, flips });
    }
  }
  return out;
}

function winnerOf(board: readonly (readonly Disc[])[]): ReversiWinner {
  const { black, white } = reversiCounts(board);
  if (black === white) return 'draw';
  return black > white ? 0 : 1;
}

/** Advance turn, auto-passing a side with no legal move and ending when neither can move. */
function settleTurn(state: StateReversi, events: ReversiEvent[]): StateReversi {
  const turn = state.turn;
  if (reversiLegalMoves(state.board, turn).length > 0) return state;
  const other = opponent(turn);
  if (reversiLegalMoves(state.board, other).length > 0) {
    events.push({ type: 'passed', player: turn });
    return { ...state, turn: other, passes: state.passes + 1 };
  }
  const winner = winnerOf(state.board);
  events.push({ type: 'ended', winner });
  return { ...state, status: 'ended', winner, passes: state.passes + 1 };
}

export function createStateReversi(raw?: { size?: unknown; level?: unknown } | null): StateReversi {
  const config = normalizeConfigReversi(raw);
  const board: Disc[][] = Array.from({ length: config.size }, () => Array.from({ length: config.size }, () => 0 as Disc));
  const mid = config.size / 2;
  // Symmetric diagonal opening: black on the anti-diagonal, white on the main diagonal.
  board[mid - 1]![mid - 1] = 2;
  board[mid - 1]![mid] = 1;
  board[mid]![mid - 1] = 1;
  board[mid]![mid] = 2;
  const initial: StateReversi = {
    size: config.size,
    level: config.level,
    board,
    turn: 0,
    status: 'playing',
    winner: null,
    lastMove: null,
    lastFlips: [],
    moves: 0,
    passes: 0,
  };
  return settleTurn(initial, []);
}

export function dispatchReversi(state: StateReversi, command: ReversiCommand): ReversiStep {
  if (state.status !== 'playing' || command.type !== 'place') return { state, events: [] };
  const moves = reversiLegalMoves(state.board, state.turn);
  const move = moves.find((m) => m.r === command.r && m.c === command.c);
  if (!move) return { state, events: [] };

  const player = state.turn;
  const board = cloneGrid(state.board);
  board[move.r]![move.c] = discOf(player);
  for (const f of move.flips) board[f.r]![f.c] = discOf(player);

  const events: ReversiEvent[] = [{ type: 'placed', r: move.r, c: move.c, player, flips: move.flips.map((f) => ({ ...f })) }];
  const placed: StateReversi = {
    ...state,
    board,
    turn: opponent(player),
    lastMove: { r: move.r, c: move.c },
    lastFlips: move.flips,
    moves: state.moves + 1,
    passes: 0,
  };
  const next = settleTurn(placed, events);
  return { state: next, events };
}

interface SearchState {
  board: Disc[][];
  turn: Side;
  passes: number;
}

type SearchMove = { kind: 'place'; r: number; c: number } | { kind: 'pass' };

const PASS: SearchMove = { kind: 'pass' };

function searchMoves(s: SearchState): SearchMove[] {
  const legal = reversiLegalMoves(s.board, s.turn);
  if (legal.length > 0) return legal.map((m) => ({ kind: 'place', r: m.r, c: m.c }));
  if (reversiLegalMoves(s.board, opponent(s.turn)).length > 0) return [PASS];
  return [];
}

function applySearch(s: SearchState, m: SearchMove): SearchState {
  if (m.kind === 'pass') {
    return { board: s.board, turn: opponent(s.turn), passes: s.passes + 1 };
  }
  const flips = flipsAt(s.board, m.r, m.c, s.turn);
  const board = cloneGrid(s.board);
  const mine = discOf(s.turn);
  board[m.r]![m.c] = mine;
  if (flips) for (const f of flips) board[f.r]![f.c] = mine;
  return { board, turn: opponent(s.turn), passes: 0 };
}

function positionWeight(r: number, c: number, size: number): number {
  const edgeR = r === 0 || r === size - 1;
  const edgeC = c === 0 || c === size - 1;
  if (edgeR && edgeC) return 120;
  if ((edgeR && (c === 1 || c === size - 2)) || (edgeC && (r === 1 || r === size - 2))) return -28;
  if (edgeR || edgeC) return 12;
  return 0;
}

function evaluateSearch(s: SearchState): number {
  const mine = discOf(s.turn);
  const theirs = mine === 1 ? 2 : 1;
  const myMoves = reversiLegalMoves(s.board, s.turn);
  const oppMoves = reversiLegalMoves(s.board, opponent(s.turn));
  const counts = reversiCounts(s.board);
  const myCount = s.turn === 0 ? counts.black : counts.white;
  const oppCount = s.turn === 0 ? counts.white : counts.black;
  if (myMoves.length === 0 && oppMoves.length === 0) {
    const diff = myCount - oppCount;
    return diff > 0 ? 100000 + diff : diff < 0 ? -100000 + diff : 0;
  }
  const size = s.board.length;
  let positional = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const v = s.board[r]![c];
      if (v === mine) positional += positionWeight(r, c, size);
      else if (v === theirs) positional -= positionWeight(r, c, size);
    }
  }
  const mobility = myMoves.length - oppMoves.length;
  const discDiff = myCount - oppCount;
  return positional * 2 + mobility * 8 + discDiff * 2;
}

const LEVEL_SETTINGS: Record<ReversiLevel, { depth: number; budget: number }> = {
  easy: { depth: 1, budget: 2500 },
  normal: { depth: 2, budget: 15000 },
  hard: { depth: 4, budget: 60000 },
};

/** Deterministic best move for the side to move; null when the side cannot move. */
export function bestReversiMove(state: StateReversi, level: ReversiLevel = state.level): Cell | null {
  if (state.status !== 'playing') return null;
  const root = reversiLegalMoves(state.board, state.turn);
  if (root.length === 0) return null;
  const setting = LEVEL_SETTINGS[level] ?? LEVEL_SETTINGS.normal;
  const size = state.size;
  const res = searchBestMove<SearchState, SearchMove>({
    state: { board: cloneGrid(state.board), turn: state.turn, passes: state.passes },
    moves: searchMoves,
    apply: applySearch,
    evaluate: evaluateSearch,
    depth: setting.depth,
    nodeBudget: setting.budget,
    order: (_s, list) =>
      [...list].sort((a, b) => {
        const wa = a.kind === 'place' ? positionWeight(a.r, a.c, size) : -1;
        const wb = b.kind === 'place' ? positionWeight(b.r, b.c, size) : -1;
        if (wb !== wa) return wb - wa;
        if (a.kind === 'place' && b.kind === 'place') return a.r - b.r || a.c - b.c;
        return 0;
      }),
  });
  if (!res.move || res.move.kind !== 'place') return null;
  return { r: res.move.r, c: res.move.c };
}