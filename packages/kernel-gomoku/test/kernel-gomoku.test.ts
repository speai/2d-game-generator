import { describe, expect, it } from 'vitest';
import {
  candidatesOf,
  checkWinAt,
  kernelGomoku,
  normalizeConfigGomoku,
  pickAiMove,
  pointScore,
  type GomokuSize,
  type GomokuStone,
  type StateGomoku,
} from '../src';

function board(size: GomokuSize, stones: Array<[number, number, 1 | 2]> = []): GomokuStone[] {
  const cells = new Array<GomokuStone>(size * size).fill(0);
  for (const [r, c, p] of stones) cells[r * size + c] = p;
  return cells;
}

function stateWith(cells: GomokuStone[], size: GomokuSize, extra: Partial<StateGomoku> = {}): StateGomoku {
  return {
    size,
    ai: 'normal',
    human: 1,
    aiStone: 2,
    cells,
    turn: 1,
    status: 'playing',
    winner: 0,
    winLine: [],
    lastMove: -1,
    moves: cells.filter((v) => v !== 0).length,
    history: [],
    rngState: 7,
    ...extra,
  };
}

describe('kernel-gomoku: config & opening', () => {
  it('normalizes config with safe defaults', () => {
    expect(normalizeConfigGomoku(undefined)).toEqual({ size: 13, ai: 'normal', first: 'human' });
    expect(normalizeConfigGomoku({ size: 15, ai: 'hard', first: 'ai' })).toEqual({ size: 15, ai: 'hard', first: 'ai' });
    expect(normalizeConfigGomoku({ size: 99 as never, ai: 'x' as never, first: 'y' as never })).toEqual({ size: 13, ai: 'normal', first: 'human' });
  });

  it('starts with an empty board and the human to move', () => {
    const s = kernelGomoku.createInitialState(1);
    expect(s.cells.length).toBe(169);
    expect(s.cells.every((v) => v === 0)).toBe(true);
    expect(s.turn).toBe(1);
    expect(s.human).toBe(1);
    expect(s.aiStone).toBe(2);
    expect(s.status).toBe('playing');
  });

  it('opening AI move lands on the centre when the AI goes first', () => {
    const s = kernelGomoku.createInitialState(1, { size: 15, first: 'ai' });
    expect(s.human).toBe(2);
    expect(s.aiStone).toBe(1);
    expect(s.lastMove).toBe(7 * 15 + 7);
    expect(s.cells[7 * 15 + 7]).toBe(1);
    expect(s.moves).toBe(1);
    expect(s.turn).toBe(2);
  });
});

describe('kernel-gomoku: win detection', () => {
  it('detects horizontal, vertical and both diagonal fives', () => {
    const h = board(13, [[5, 3, 1], [5, 4, 1], [5, 5, 1], [5, 6, 1], [5, 7, 1]]);
    expect(checkWinAt(h, 13, 5 * 13 + 5, 1)?.length).toBe(5);
    const v = board(13, [[2, 4, 2], [3, 4, 2], [4, 4, 2], [5, 4, 2], [6, 4, 2]]);
    expect(checkWinAt(v, 13, 5 * 13 + 4, 2)?.length).toBe(5);
    const d = board(13, [[1, 1, 1], [2, 2, 1], [3, 3, 1], [4, 4, 1], [5, 5, 1]]);
    expect(checkWinAt(d, 13, 3 * 13 + 3, 1)?.length).toBe(5);
    const anti = board(13, [[2, 9, 2], [3, 8, 2], [4, 7, 2], [5, 6, 2], [6, 5, 2]]);
    expect(checkWinAt(anti, 13, 4 * 13 + 7, 2)?.length).toBe(5);
  });

  it('does not report a win for four in a row or a gap', () => {
    const four = board(13, [[5, 3, 1], [5, 4, 1], [5, 5, 1], [5, 6, 1]]);
    expect(checkWinAt(four, 13, 5 * 13 + 5, 1)).toBeNull();
    const gap = board(13, [[5, 3, 1], [5, 4, 1], [5, 6, 1], [5, 7, 1], [5, 8, 1]]);
    expect(checkWinAt(gap, 13, 5 * 13 + 6, 1)).toBeNull();
  });

  it('returns a line longer than five when overlined', () => {
    const six = board(13, [[5, 2, 1], [5, 3, 1], [5, 4, 1], [5, 5, 1], [5, 6, 1], [5, 7, 1]]);
    expect(checkWinAt(six, 13, 5 * 13 + 4, 1)?.length).toBe(6);
  });
});

describe('kernel-gomoku: candidates & heuristics', () => {
  it('returns the centre on an empty board and neighbourhood cells otherwise', () => {
    const empty = board(13);
    expect(candidatesOf(empty, 13)).toEqual([6 * 13 + 6]);
    const one = board(13, [[0, 0, 1]]);
    const cands = candidatesOf(one, 13);
    expect(cands).toContain(0 * 13 + 1);
    expect(cands).toContain(1 * 13 + 0);
    expect(cands).not.toContain(5 * 13 + 5);
    expect(cands).not.toContain(0);
  });

  it('scores a winning point far above a single stone', () => {
    const cells = board(13, [[5, 3, 1], [5, 4, 1], [5, 5, 1], [5, 6, 1]]);
    const winPoint = pointScore(cells, 13, 5 * 13 + 7, 1);
    const lone = pointScore(board(13), 13, 6 * 13 + 6, 1);
    expect(winPoint).toBeGreaterThanOrEqual(10_000_000);
    expect(lone).toBeLessThan(1000);
  });

  it('AI takes an immediate winning move', () => {
    const cells = board(13, [
      [7, 4, 2], [7, 5, 2], [7, 6, 2], [7, 7, 2],
      [8, 4, 1], [8, 5, 1], [8, 6, 1],
    ]);
    const state = stateWith(cells, 13, { turn: 2 });
    const pick = pickAiMove(state);
    expect([7 * 13 + 3, 7 * 13 + 8]).toContain(pick.index);
  });

  it('AI blocks an immediate human win', () => {
    const cells = board(13, [
      [7, 4, 1], [7, 5, 1], [7, 6, 1], [7, 7, 1],
      [8, 4, 2], [8, 5, 2],
    ]);
    for (const ai of ['easy', 'normal', 'hard'] as const) {
      const pick = pickAiMove(stateWith(cells, 13, { ai, turn: 2 }));
      expect([7 * 13 + 3, 7 * 13 + 8], `ai=${ai}`).toContain(pick.index);
    }
  });

  it('AI decisions are deterministic for the same rngState', () => {
    const s = kernelGomoku.createInitialState(5, { ai: 'easy' });
    const after = kernelGomoku.dispatch({ ...s, cells: board(13, [[6, 6, 1]]) }, { type: 'place', index: 7 * 13 + 7 }).state;
    expect(after).toEqual(kernelGomoku.dispatch({ ...s, cells: board(13, [[6, 6, 1]]) }, { type: 'place', index: 7 * 13 + 7 }).state);
  });
});

describe('kernel-gomoku: dispatch flow', () => {
  it('human place is answered by an AI stone and the turn returns', () => {
    const s = kernelGomoku.createInitialState(2, { size: 13 });
    const res = kernelGomoku.dispatch(s, { type: 'place', index: 6 * 13 + 6 });
    const places = res.events.filter((e) => e.type === 'place');
    expect(places.length).toBe(2);
    expect(res.state.cells[6 * 13 + 6]).toBe(1);
    expect(res.state.cells.filter((v) => v === 2).length).toBe(1);
    expect(res.state.moves).toBe(2);
    expect(res.state.turn).toBe(1);
    expect(res.state.status).toBe('playing');
  });

  it('rejects out-of-range, occupied and out-of-turn moves', () => {
    const s = kernelGomoku.createInitialState(2);
    expect(kernelGomoku.dispatch(s, { type: 'place', index: -1 }).events).toEqual([{ type: 'invalid' }]);
    expect(kernelGomoku.dispatch(s, { type: 'place', index: 999 }).events).toEqual([{ type: 'invalid' }]);
    const after = kernelGomoku.dispatch(s, { type: 'place', index: 6 * 13 + 6 }).state;
    expect(kernelGomoku.dispatch(after, { type: 'place', index: 6 * 13 + 6 }).events).toEqual([{ type: 'invalid' }]);
  });

  it('human wins on the fifth stone and emits a win event', () => {
    const cells = board(13, [[5, 3, 1], [5, 4, 1], [5, 5, 1], [5, 6, 1], [10, 10, 2]]);
    const s = stateWith(cells, 13);
    const res = kernelGomoku.dispatch(s, { type: 'place', index: 5 * 13 + 7 });
    expect(res.state.status).toBe('won');
    expect(res.state.winner).toBe(1);
    expect(res.state.winLine.length).toBe(5);
    expect(res.events.some((e) => e.type === 'win')).toBe(true);
    expect(kernelGomoku.dispatch(res.state, { type: 'place', index: 9 * 13 + 3 }).events).toEqual([{ type: 'invalid' }]);
  });

  it('fills the board without a five and ends in a draw', () => {
    const size: GomokuSize = 13;
    const cells = board(size);
    // (r + 2c) mod 4 stripes: runs of at most 2 in every direction, diagonals included.
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        cells[r * size + c] = (r + 2 * c) % 4 < 2 ? 1 : 2;
      }
    }
    cells[0] = 0;
    const history: number[] = [];
    for (let i = 1; i < cells.length; i++) history.push(i);
    const s = stateWith(cells, size, { moves: size * size - 1, history });
    const res = kernelGomoku.dispatch(s, { type: 'place', index: 0 });
    expect(res.state.status).toBe('draw');
    expect(res.state.moves).toBe(size * size);
    expect(res.events.some((e) => e.type === 'draw')).toBe(true);
  });

  it('undo removes the human stone and the AI reply', () => {
    const s = kernelGomoku.createInitialState(3);
    const after = kernelGomoku.dispatch(s, { type: 'place', index: 6 * 13 + 6 }).state;
    const undone = kernelGomoku.dispatch(after, { type: 'undo' });
    expect(undone.events).toEqual([{ type: 'undo' }]);
    expect(undone.state.cells.every((v) => v === 0)).toBe(true);
    expect(undone.state.moves).toBe(0);
    expect(undone.state.turn).toBe(undone.state.human);
    expect(kernelGomoku.dispatch(undone.state, { type: 'undo' }).events).toEqual([{ type: 'invalid' }]);
  });

  it('undo after winning reopens the round', () => {
    const cells = board(13, [[5, 3, 1], [5, 4, 1], [5, 5, 1], [5, 6, 1], [10, 10, 2]]);
    const s = stateWith(cells, 13, { history: [5 * 13 + 6, 10 * 13 + 10] });
    const won = kernelGomoku.dispatch(s, { type: 'place', index: 5 * 13 + 7 }).state;
    expect(won.status).toBe('won');
    const undo = kernelGomoku.dispatch(won, { type: 'undo' }).state;
    expect(undo.status).toBe('playing');
    expect(undo.winner).toBe(0);
    expect(undo.cells[5 * 13 + 7]).toBe(0);
    expect(undo.turn).toBe(1);
  });

  it('state round-trips through JSON', () => {
    const after = kernelGomoku.dispatch(kernelGomoku.createInitialState(4), { type: 'place', index: 6 * 13 + 6 }).state;
    expect(JSON.parse(JSON.stringify(after))).toEqual(after);
  });
});