import { describe, expect, it } from 'vitest';
import {
  BLACK_KING,
  BLACK_MAN,
  CHECKERS_SIZE,
  EMPTY,
  WHITE_KING,
  WHITE_MAN,
  bestCheckersMove,
  checkersCounts,
  checkersLegalMoves,
  createStateCheckers,
  dispatchCheckers,
  evaluateCheckers,
  isPlayableSquare,
  normalizeConfigCheckers,
  pieceSide,
  type StateCheckers,
} from '../src/index';

function emptyState(overrides: Partial<StateCheckers> = {}): StateCheckers {
  const base = createStateCheckers();
  const board = base.board.map((row) => row.map(() => EMPTY));
  return { ...base, board, ...overrides };
}

function boardWith(pieces: [number, number, number][], overrides: Partial<StateCheckers> = {}): StateCheckers {
  const s = emptyState(overrides);
  const board = s.board.map((row) => row.slice());
  for (const [r, c, p] of pieces) board[r]![c] = p;
  return { ...s, board };
}

describe('kernel-checkers', () => {
  it('normalizes config and sets up the classic opening', () => {
    expect(normalizeConfigCheckers(null)).toEqual({ level: 'normal' });
    expect(normalizeConfigCheckers({ level: 'hard' })).toEqual({ level: 'hard' });
    expect(normalizeConfigCheckers({ level: 'x' })).toEqual({ level: 'normal' });
    const s = createStateCheckers();
    expect(s.turn).toBe(0);
    expect(s.status).toBe('playing');
    expect(checkersCounts(s)).toEqual({ black: 12, white: 12 });
    expect(checkersLegalMoves(s).length).toBe(7);
    expect(checkersLegalMoves(s).every((m) => m.capture === null)).toBe(true);
    expect(isPlayableSquare(0, 1)).toBe(true);
    expect(isPlayableSquare(0, 0)).toBe(false);
    expect(pieceSide(BLACK_KING)).toBe(0);
    expect(pieceSide(WHITE_MAN)).toBe(1);
    expect(pieceSide(EMPTY)).toBeNull();
    expect(CHECKERS_SIZE).toBe(8);
  });

  it('makes captures mandatory and removes the jumped piece', () => {
    const s = boardWith(
      [
        [5, 2, BLACK_MAN],
        [4, 3, WHITE_MAN],
        [6, 1, BLACK_MAN],
      ],
      { turn: 0 },
    );
    const legal = checkersLegalMoves(s);
    expect(legal.length).toBe(1);
    expect(legal[0]).toMatchObject({ from: { r: 5, c: 2 }, to: { r: 3, c: 4 }, capture: { r: 4, c: 3 } });
    const res = dispatchCheckers(s, { type: 'move', from: { r: 5, c: 2 }, to: { r: 3, c: 4 } });
    expect(res.state.board[4]![3]).toBe(0);
    expect(res.state.board[5]![2]).toBe(0);
    expect(res.state.board[3]![4]).toBe(BLACK_MAN);
    expect(res.state.turn).toBe(1);
    expect(res.state.quietPlies).toBe(0);
    expect(res.events[0]?.type).toBe('moved');
    // An illegal quiet move is rejected while a capture is available.
    expect(dispatchCheckers(s, { type: 'move', from: { r: 6, c: 1 }, to: { r: 5, c: 0 } }).state).toBe(s);
  });

  it('promotes a man reaching the far rank and lets kings move backwards', () => {
    const s = boardWith(
      [
        [1, 2, BLACK_MAN],
        [7, 0, WHITE_MAN],
      ],
      { turn: 0 },
    );
    const promos = checkersLegalMoves(s).filter((m) => m.from.r === 1 && m.from.c === 2);
    expect(promos.length).toBeGreaterThan(0);
    const opts = promos.map((m) => m.to).sort((a, b) => a.c - b.c);
    expect(opts[0]).toEqual({ r: 0, c: 1 });
    expect(promos.every((m) => m.promoted)).toBe(true);
    const res = dispatchCheckers(s, { type: 'move', from: { r: 1, c: 2 }, to: { r: 0, c: 1 } });
    expect(res.state.board[0]![1]).toBe(BLACK_KING);
    expect(res.state.lastMove?.promoted).toBe(true);

    const kingState = boardWith(
      [
        [4, 3, BLACK_KING],
        [7, 0, WHITE_MAN],
      ],
      { turn: 0 },
    );
    const targets = checkersLegalMoves(kingState)
      .filter((m) => m.from.r === 4 && m.from.c === 3)
      .map((m) => `${m.to.r},${m.to.c}`)
      .sort();
    expect(targets).toEqual(['3,2', '3,4', '5,2', '5,4']);
  });

  it('ends the game on pieces, blocked opponents or the quiet-move limit', () => {
    // Capturing the last white piece wins immediately.
    const lastPiece = boardWith(
      [
        [5, 2, BLACK_MAN],
        [4, 3, WHITE_MAN],
      ],
      { turn: 0 },
    );
    const won = dispatchCheckers(lastPiece, { type: 'move', from: { r: 5, c: 2 }, to: { r: 3, c: 4 } });
    expect(won.state.status).toBe('won');
    expect(won.state.winner).toBe(0);
    expect(won.events.some((e) => e.type === 'won' && e.reason === 'pieces')).toBe(true);

    // White man stuck on the far rank with no legals → black wins by block.
    const blocked = boardWith(
      [
        [5, 2, BLACK_MAN],
        [7, 0, WHITE_MAN],
      ],
      { turn: 0 },
    );
    const blockedRes = dispatchCheckers(blocked, { type: 'move', from: { r: 5, c: 2 }, to: { r: 4, c: 3 } });
    expect(blockedRes.state.status).toBe('won');
    expect(blockedRes.events.some((e) => e.type === 'won' && e.reason === 'blocked')).toBe(true);

    // 80 quiet plies trigger a draw.
    const drawish = boardWith(
      [
        [5, 2, BLACK_KING],
        [2, 5, WHITE_KING],
      ],
      { turn: 0, quietPlies: 79 },
    );
    const draw = dispatchCheckers(drawish, { type: 'move', from: { r: 5, c: 2 }, to: { r: 4, c: 3 } });
    expect(draw.state.status).toBe('draw');
    expect(draw.state.winner).toBe('draw');
    expect(draw.events.some((e) => e.type === 'draw')).toBe(true);
    // Finished games reject further moves.
    expect(dispatchCheckers(draw.state, { type: 'move', from: { r: 4, c: 3 }, to: { r: 3, c: 2 } }).state).toBe(draw.state);
  });

  it('evaluates material symmetrically and AI returns legal moves', () => {
    const s = boardWith(
      [
        [5, 2, BLACK_MAN],
        [2, 5, WHITE_MAN],
      ],
      { turn: 0 },
    );
    expect(evaluateCheckers(s, 0)).toBe(0);
    expect(evaluateCheckers(s, 0) + evaluateCheckers(s, 1)).toBe(0);
    expect(evaluateCheckers(s, 0)).toBe(evaluateCheckers(s, 1));
    expect(evaluateCheckers(boardWith([[4, 3, BLACK_KING], [2, 5, WHITE_MAN]]), 0)).toBeGreaterThan(0);

    const open = createStateCheckers({ level: 'normal' });
    const normal = bestCheckersMove(open);
    expect(normal.move).not.toBeNull();
    expect(normal.nodes).toBeGreaterThan(0);
    expect(normal.depth).toBeGreaterThanOrEqual(1);
    expect(checkersLegalMoves(open)).toContainEqual(normal.move);

    const hardState = createStateCheckers({ level: 'hard' });
    const hard = bestCheckersMove(hardState);
    expect(hard.move).not.toBeNull();
    expect(checkersLegalMoves(hardState)).toContainEqual(hard.move);

    const easyA = createStateCheckers({ level: 'easy' });
    const a = bestCheckersMove(easyA);
    const b = bestCheckersMove(easyA);
    expect(a.move).toEqual(b.move);
    expect(checkersLegalMoves(easyA)).toContainEqual(a.move);
  });
});