// @games/kernel-checkers — diagonal draughts on an 8×8 board (0.16.0).
// Simplified casual draughts: men step diagonally forward, kings move in all
// four diagonal directions, captures are single jumps over an adjacent enemy
// into the empty square beyond and are mandatory when available. Reaching the
// far rank crowns a king. No multi-jump chains, which keeps touch input simple
// and readable on mobile. AI is powered by @games/board's searchBestMove.
import { createGrid, opponent, searchBestMove, type Cell, type Side } from '@games/board';
import { Rng } from '@games/core';

export const CHECKERS_SIZE = 8;
export const CHECKERS_DRAW_PLIES = 80;

export const EMPTY = 0;
export const BLACK_MAN = 1;
export const BLACK_KING = 2;
export const WHITE_MAN = 3;
export const WHITE_KING = 4;

export type CheckersLevel = 'easy' | 'normal' | 'hard';
export type CheckersStatus = 'playing' | 'won' | 'draw';

export interface ConfigCheckers {
  level?: CheckersLevel;
}

export interface NormalizedConfigCheckers {
  level: CheckersLevel;
}

export interface StateCheckers {
  readonly level: CheckersLevel;
  readonly board: readonly (readonly number[])[];
  readonly turn: Side;
  readonly status: CheckersStatus;
  readonly winner: Side | 'draw' | null;
  readonly plies: number;
  readonly quietPlies: number;
  readonly lastMove: CheckersMove | null;
}

export interface CheckersMove {
  readonly from: Cell;
  readonly to: Cell;
  readonly capture: Cell | null;
  readonly promoted: boolean;
}

export type CheckersCommand = { type: 'move'; from: Cell; to: Cell };

export type CheckersEvent =
  | { type: 'moved'; move: CheckersMove; turn: Side }
  | { type: 'won'; winner: Side; reason: 'pieces' | 'blocked' }
  | { type: 'draw'; plies: number };

export interface CheckersStep {
  state: StateCheckers;
  events: CheckersEvent[];
}

export function normalizeConfigCheckers(raw?: { level?: unknown } | null): NormalizedConfigCheckers {
  const level: CheckersLevel = raw?.level === 'easy' || raw?.level === 'hard' ? raw.level : 'normal';
  return { level };
}

export function pieceSide(piece: number): Side | null {
  if (piece === BLACK_MAN || piece === BLACK_KING) return 0;
  if (piece === WHITE_MAN || piece === WHITE_KING) return 1;
  return null;
}

export function isKing(piece: number): boolean {
  return piece === BLACK_KING || piece === WHITE_KING;
}

/** Playable squares are the dark diagonals: (r + c) is odd. */
export function isPlayableSquare(r: number, c: number): boolean {
  return r >= 0 && c >= 0 && r < CHECKERS_SIZE && c < CHECKERS_SIZE && (r + c) % 2 === 1;
}

function inBoard(r: number, c: number): boolean {
  return r >= 0 && c >= 0 && r < CHECKERS_SIZE && c < CHECKERS_SIZE;
}

export function createStateCheckers(raw?: { level?: unknown } | null): StateCheckers {
  const cfg = normalizeConfigCheckers(raw);
  const board = createGrid<number>(CHECKERS_SIZE, CHECKERS_SIZE, (r, c) => {
    if (!isPlayableSquare(r, c)) return EMPTY;
    if (r <= 2) return WHITE_MAN;
    if (r >= 5) return BLACK_MAN;
    return EMPTY;
  });
  return {
    level: cfg.level,
    board,
    turn: 0,
    status: 'playing',
    winner: null,
    plies: 0,
    quietPlies: 0,
    lastMove: null,
  };
}

function directionsFor(piece: number): readonly Cell[] {
  const side = pieceSide(piece);
  if (side === null) return [];
  const forward = side === 0 ? -1 : 1;
  if (isKing(piece)) {
    return [
      { r: -1, c: -1 },
      { r: -1, c: 1 },
      { r: 1, c: -1 },
      { r: 1, c: 1 },
    ];
  }
  return [
    { r: forward, c: -1 },
    { r: forward, c: 1 },
  ];
}

function wouldPromote(piece: number, toR: number): boolean {
  const side = pieceSide(piece);
  if (side === null || isKing(piece)) return false;
  return (side === 0 && toR === 0) || (side === 1 && toR === CHECKERS_SIZE - 1);
}

function movesForSide(state: Pick<StateCheckers, 'board'>, side: Side): CheckersMove[] {
  const steps: CheckersMove[] = [];
  const captures: CheckersMove[] = [];
  for (let r = 0; r < CHECKERS_SIZE; r++) {
    for (let c = 0; c < CHECKERS_SIZE; c++) {
      const piece = state.board[r]![c]!;
      if (pieceSide(piece) !== side) continue;
      for (const d of directionsFor(piece)) {
        // Simple step
        const sr = r + d.r;
        const sc = c + d.c;
        if (inBoard(sr, sc) && state.board[sr]![sc] === EMPTY) {
          steps.push({
            from: { r, c },
            to: { r: sr, c: sc },
            capture: null,
            promoted: wouldPromote(piece, sr),
          });
        }
        // Capture jump
        const mr = r + d.r;
        const mc = c + d.c;
        const lr = r + d.r * 2;
        const lc = c + d.c * 2;
        if (!inBoard(lr, lc)) continue;
        const mid = state.board[mr]![mc]!;
        if (pieceSide(mid) === null || pieceSide(mid) === side) continue;
        if (state.board[lr]![lc] !== EMPTY) continue;
        captures.push({
          from: { r, c },
          to: { r: lr, c: lc },
          capture: { r: mr, c: mc },
          promoted: wouldPromote(piece, lr),
        });
      }
    }
  }
  return captures.length > 0 ? captures : steps;
}

/** Legal moves for the side to move; captures are mandatory. */
export function checkersLegalMoves(state: StateCheckers): CheckersMove[] {
  if (state.status !== 'playing') return [];
  return movesForSide(state, state.turn);
}

function sameCell(a: Cell, b: Cell): boolean {
  return a.r === b.r && a.c === b.c;
}

export function checkersApplyMove(state: StateCheckers, move: CheckersMove): StateCheckers {
  const legal = checkersLegalMoves(state);
  const chosen = legal.find((m) => sameCell(m.from, move.from) && sameCell(m.to, move.to));
  if (!chosen) return state;
  const board = state.board.map((row) => row.slice());
  const piece = board[chosen.from.r]![chosen.from.c]!;
  board[chosen.from.r]![chosen.from.c] = EMPTY;
  if (chosen.capture) board[chosen.capture.r]![chosen.capture.c] = EMPTY;
  let placed = piece;
  if (wouldPromote(piece, chosen.to.r)) {
    placed = pieceSide(piece) === 0 ? BLACK_KING : WHITE_KING;
  }
  board[chosen.to.r]![chosen.to.c] = placed;
  const quietPlies = chosen.capture ? 0 : state.quietPlies + 1;
  const nextTurn = opponent(state.turn);
  const nextBase: StateCheckers = {
    ...state,
    board,
    turn: nextTurn,
    plies: state.plies + 1,
    quietPlies,
    lastMove: { ...chosen, promoted: placed !== piece },
  };
  if (movesForSide(nextBase, nextTurn).length === 0) {
    return { ...nextBase, status: 'won', winner: state.turn };
  }
  if (quietPlies >= CHECKERS_DRAW_PLIES) {
    return { ...nextBase, status: 'draw', winner: 'draw' };
  }
  return nextBase;
}

export function dispatchCheckers(state: StateCheckers, cmd: CheckersCommand): CheckersStep {
  if (cmd.type !== 'move' || state.status !== 'playing') return { state, events: [] };
  const legal = checkersLegalMoves(state);
  const chosen = legal.find((m) => sameCell(m.from, cmd.from) && sameCell(m.to, cmd.to));
  if (!chosen) return { state, events: [] };
  const mover = state.turn;
  const next = checkersApplyMove(state, chosen);
  const events: CheckersEvent[] = [{ type: 'moved', move: next.lastMove ?? chosen, turn: next.turn }];
  if (next.status === 'won' && next.winner === mover) {
    const foe = opponent(mover);
    const hasPieces = next.board.some((row) => row.some((p) => pieceSide(p) === foe));
    events.push({ type: 'won', winner: mover, reason: hasPieces ? 'blocked' : 'pieces' });
  } else if (next.status === 'draw') {
    events.push({ type: 'draw', plies: next.plies });
  }
  return { state: next, events };
}

export function checkersCounts(state: Pick<StateCheckers, 'board'>): { black: number; white: number } {
  let black = 0;
  let white = 0;
  for (const row of state.board) {
    for (const p of row) {
      const side = pieceSide(p);
      if (side === 0) black += 1;
      else if (side === 1) white += 1;
    }
  }
  return { black, white };
}

/** Static evaluation from `side`'s perspective (material, advancement, centre control). */
export function evaluateCheckers(state: Pick<StateCheckers, 'board'>, side: Side): number {
  let score = 0;
  for (let r = 0; r < CHECKERS_SIZE; r++) {
    for (let c = 0; c < CHECKERS_SIZE; c++) {
      const piece = state.board[r]![c]!;
      const owner = pieceSide(piece);
      if (owner === null) continue;
      const king = isKing(piece);
      let value = king ? 175 : 100;
      if (!king) value += (owner === 0 ? CHECKERS_SIZE - 1 - r : r) * 4;
      if (r >= 2 && r <= 5 && c >= 2 && c <= 5) value += 7;
      // Keeping pieces on the two home ranks avoids easy jumps.
      if (!king && (owner === 0 ? r >= 6 : r <= 1)) value += 5;
      score += owner === side ? value : -value;
    }
  }
  return score === 0 ? 0 : score;
}

export interface CheckersAiResult {
  move: CheckersMove | null;
  nodes: number;
  depth: number;
}

const AI_SETTINGS: Record<Exclude<CheckersLevel, 'easy'>, { depth: number; budget: number }> = {
  normal: { depth: 2, budget: 4000 },
  hard: { depth: 4, budget: 20000 },
};

/**
 * Pick a move for the side to move. Easy plays a deterministic pseudo-random
 * legal move; normal/hard use iterative-deepening alpha-beta search.
 */
export function bestCheckersMove(state: StateCheckers): CheckersAiResult {
  const legal = checkersLegalMoves(state);
  if (legal.length === 0) return { move: null, nodes: 0, depth: 0 };
  if (state.level === 'easy') {
    const rng = new Rng(((state.plies + 1) * 2654435761) >>> 0);
    return { move: rng.pick(legal), nodes: legal.length, depth: 1 };
  }
  const cfg = AI_SETTINGS[state.level];
  const result = searchBestMove<StateCheckers, CheckersMove>({
    state,
    moves: (s) => checkersLegalMoves(s),
    apply: (s, m) => checkersApplyMove(s, m),
    evaluate: (s) => evaluateCheckers(s, s.turn),
    depth: cfg.depth,
    nodeBudget: cfg.budget,
    order: (_s, list) =>
      list.slice().sort((a, b) => Number(b.promoted) - Number(a.promoted) || Number(Boolean(b.capture)) - Number(Boolean(a.capture))),
  });
  return { move: result.move, nodes: result.nodes, depth: result.depth };
}