import { describe, expect, it } from 'vitest';
import {
  POP_CLEAR_BONUS,
  POP_EMPTY,
  createStatePop,
  dispatchPop,
  normalizeConfigPop,
  popCollapse,
  popGroupAt,
  popGroupScore,
  popHasMoves,
  popLargestGroup,
  type PopSize,
  type StatePop,
} from '../src';

function makeState(board: number[][], over: Partial<StatePop> = {}): StatePop {
  const size = board.length as unknown as PopSize;
  const initial = board.map((row) => row.slice());
  return {
    size,
    goal: 99999,
    mode: 'endless',
    initial,
    board: board.map((row) => row.slice()),
    score: 0,
    moves: 0,
    cleared: 0,
    largest: 0,
    hintsUsed: 0,
    hintCell: null,
    status: 'playing',
    seed: 1,
    rngState: 1,
    ...over,
  };
}

describe('kernel-pop', () => {
  it('normalizes board size, goal and mode', () => {
    expect(normalizeConfigPop(null)).toEqual({ size: 9, goal: 1000, mode: 'goal' });
    expect(normalizeConfigPop({ size: 10, goal: 1600, mode: 'endless' })).toEqual({
      size: 10,
      goal: 1600,
      mode: 'endless',
    });
    expect(normalizeConfigPop({ size: 7, goal: 1500, mode: 'x' })).toEqual({
      size: 9,
      goal: 1000,
      mode: 'goal',
    });
  });

  it('creates deterministic boards that always contain a move', () => {
    const a = createStatePop(321);
    const b = createStatePop(321);
    expect(a).toEqual(b);
    expect(a.board).toHaveLength(9);
    expect(a.board[0]).toHaveLength(9);
    expect(popHasMoves(a.board)).toBe(true);
    for (let seed = 1; seed <= 20; seed++) {
      const s = createStatePop(seed, { size: 8, goal: 600, mode: 'goal' });
      expect(popHasMoves(s.board)).toBe(true);
      expect(s.board.every((row) => row.every((v) => v >= 0 && v < 4))).toBe(true);
    }
  });

  it('finds connected groups, scores them and picks the largest group as hint', () => {
    const board = [
      [0, 0, 1, 2],
      [0, 3, 1, 2],
      [2, 3, 3, 2],
    ];
    expect(popGroupAt(board, 0, 0).length).toBe(3);
    expect(popGroupAt(board, 0, 2).length).toBe(2);
    expect(popGroupAt(board, 0, 3).length).toBe(3);
    expect(popGroupAt(board, 0, -1)).toEqual([]);
    expect(popGroupScore(1)).toBe(0);
    expect(popGroupScore(2)).toBe(20);
    expect(popGroupScore(4)).toBe(120);
    const best = popLargestGroup(board)!;
    expect(best.cells.length).toBe(3);
    expect(best.cells[0]).toEqual({ r: 0, c: 0 });
  });

  it('drops tiles inside columns and slides emptied columns to the right', () => {
    const board = [
      [0, 0, 1, 2],
      [POP_EMPTY, POP_EMPTY, 1, 2],
      [POP_EMPTY, POP_EMPTY, 3, 2],
    ];
    const collapsed = popCollapse(board, [{ r: 0, c: 0 }, { r: 0, c: 1 }]);
    expect(collapsed).toEqual([
      [1, 2, POP_EMPTY, POP_EMPTY],
      [1, 2, POP_EMPTY, POP_EMPTY],
      [3, 2, POP_EMPTY, POP_EMPTY],
    ]);
  });

  it('applies gravity and emits a popped event on tap', () => {
    const state = makeState([
      [0, 1, 2],
      [0, 3, 2],
      [1, 3, 2],
    ]);
    const res = dispatchPop(state, { type: 'tap', r: 0, c: 0 });
    expect(res.events[0]).toEqual({
      type: 'popped',
      r: 0,
      c: 0,
      count: 2,
      color: 0,
      scoreDelta: 20,
      bonus: 0,
      score: 20,
      moves: 1,
    });
    expect(res.state.board).toEqual([
      [POP_EMPTY, 1, 2],
      [POP_EMPTY, 3, 2],
      [1, 3, 2],
    ]);
    expect(res.state.score).toBe(20);
    expect(res.state.largest).toBe(2);
    expect(res.state.moves).toBe(1);
  });

  it('wins goal mode on reaching the target and ends endless play when no groups remain', () => {
    const goalState = makeState(
      [
        [0, 0, -1],
        [1, 2, -1],
        [2, 1, -1],
      ],
      { mode: 'goal', goal: 20 },
    );
    const won = dispatchPop(goalState, { type: 'tap', r: 0, c: 0 });
    expect(won.state.status).toBe('won');
    expect(won.events.some((e) => e.type === 'won')).toBe(true);
    expect(dispatchPop(won.state, { type: 'tap', r: 0, c: 0 }).events).toEqual([]);

    const endless = makeState([
      [0, 0, -1],
      [1, 2, -1],
      [2, 1, -1],
    ]);
    const over = dispatchPop(endless, { type: 'tap', r: 0, c: 0 });
    expect(over.state.status).toBe('over');
    expect(over.events.some((e) => e.type === 'over')).toBe(true);
    expect(popHasMoves(over.state.board)).toBe(false);
  });

  it('grants the clear bonus when the board is emptied', () => {
    const state = makeState([
      [1, 1],
      [1, 1],
    ]);
    const res = dispatchPop(state, { type: 'tap', r: 0, c: 0 });
    const ev = res.events[0];
    expect(ev && ev.type === 'popped' ? ev.bonus : 0).toBe(POP_CLEAR_BONUS);
    expect(res.state.score).toBe(120 + POP_CLEAR_BONUS);
    expect(res.state.score).toBe(620);
    expect(res.state.board.flat().every((v) => v === POP_EMPTY)).toBe(true);
  });

  it('hints the largest group once, resets the original board, and ignores single tiles', () => {
    const state = makeState([
      [0, 1, 2],
      [0, 1, 3],
      [3, 2, 2],
    ]);
    expect(dispatchPop(state, { type: 'tap', r: 0, c: 2 }).state).toBe(state);
    const hinted = dispatchPop(state, { type: 'hint' });
    expect(hinted.state.hintCell).not.toBeNull();
    expect(hinted.state.hintsUsed).toBe(1);
    expect(dispatchPop(hinted.state, { type: 'hint' }).state).toBe(hinted.state);
    const tapped = dispatchPop(hinted.state, { type: 'tap', r: 0, c: 0 });
    expect(tapped.state.hintCell).toBeNull();
    const reset = dispatchPop(tapped.state, { type: 'reset' });
    expect(reset.state.board).toEqual(state.board);
    expect(reset.state.score).toBe(0);
    expect(reset.state.moves).toBe(0);
    expect(reset.state.status).toBe('playing');
  });
});