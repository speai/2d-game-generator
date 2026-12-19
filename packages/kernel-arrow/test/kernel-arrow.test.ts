import { describe, expect, it } from 'vitest';
import {
  arrowBoardFrom,
  arrowCanExit,
  arrowLegalMoves,
  arrowScore,
  arrowTargetCount,
  createStateArrow,
  dispatchArrow,
  normalizeConfigArrow,
  type ArrowCell,
  type StateArrow,
} from '../src';

function solveInOrder(seed: number, size = 6, difficulty = 'normal') {
  let state = createStateArrow(seed, { size, difficulty });
  for (const arrow of state.order) {
    expect(arrowCanExit(state.board, arrow)).toBe(true);
    const res = dispatchArrow(state, { type: 'tap', r: arrow.r, c: arrow.c });
    expect(res.events[0]).toEqual({ type: 'cleared', r: arrow.r, c: arrow.c, remaining: state.remaining - 1 });
    state = res.state;
  }
  return state;
}

describe('kernel-arrow', () => {
  it('normalizes config and scales arrow counts with size and difficulty', () => {
    expect(normalizeConfigArrow(null)).toEqual({ size: 6, difficulty: 'normal' });
    expect(normalizeConfigArrow({ size: 7, difficulty: 'hard' })).toEqual({ size: 7, difficulty: 'hard' });
    expect(normalizeConfigArrow({ size: 4, difficulty: 'x' })).toEqual({ size: 6, difficulty: 'normal' });
    for (const size of [5, 6, 7]) {
      expect(arrowTargetCount(size, 'easy')).toBeLessThan(arrowTargetCount(size, 'normal'));
      expect(arrowTargetCount(size, 'normal')).toBeLessThan(arrowTargetCount(size, 'hard'));
      expect(arrowTargetCount(size, 'hard')).toBeLessThanOrEqual(size * size);
    }
  });

  it('generates deterministic puzzles whose reverse placement order solves them', () => {
    const a = createStateArrow(4242, { size: 6, difficulty: 'normal' });
    const b = createStateArrow(4242, { size: 6, difficulty: 'normal' });
    expect(a).toEqual(b);
    expect(a.remaining).toBe(arrowTargetCount(6, 'normal'));
    expect(a.order).toHaveLength(a.remaining);
    const cells = new Set(a.order.map((x) => `${x.r},${x.c}`));
    expect(cells.size).toBe(a.remaining);
    const solved = solveInOrder(4242, 6, 'normal');
    expect(solved.status).toBe('won');
    expect(solved.remaining).toBe(0);
    expect(solved.moves).toBe(arrowTargetCount(6, 'normal'));
  });

  it('mixes directions and keeps every generated size/difficulty solvable', () => {
    const dirs = new Set<ArrowCell['dir']>();
    for (const size of [5, 6, 7] as const) {
      for (const difficulty of ['easy', 'normal', 'hard'] as const) {
        let state = createStateArrow(100 + size * 7 + difficulty.length, { size, difficulty });
        expect(state.remaining).toBe(arrowTargetCount(size, difficulty));
        for (const arrow of state.order) {
          dirs.add(arrow.dir);
          expect(arrowCanExit(state.board, arrow)).toBe(true);
          state = dispatchArrow(state, { type: 'tap', r: arrow.r, c: arrow.c }).state;
        }
        expect(state.status).toBe('won');
      }
    }
    expect(dirs.size).toBe(4);
  });

  it('rejects blocked taps without removing arrows and records misses', () => {
    const start = createStateArrow(77, { size: 7, difficulty: 'hard' });
    const legalKeys = new Set(arrowLegalMoves(start.board).map((a) => `${a.r},${a.c}`));
    let blocked: ArrowCell | null = null;
    for (const row of start.board) {
      for (const cell of row) {
        if (cell && !legalKeys.has(`${cell.r},${cell.c}`)) {
          blocked = cell;
          break;
        }
      }
      if (blocked) break;
    }
    expect(blocked).not.toBeNull();
    const res = dispatchArrow(start, { type: 'tap', r: blocked!.r, c: blocked!.c });
    expect(res.events).toEqual([{ type: 'blocked', r: blocked!.r, c: blocked!.c, remaining: start.remaining }]);
    expect(res.state.remaining).toBe(start.remaining);
    expect(res.state.moves).toBe(0);
    expect(res.state.misses).toBe(1);
    expect(res.state.board[blocked!.r]![blocked!.c]).not.toBeNull();
    expect(dispatchArrow(start, { type: 'tap', r: -1, c: 0 }).state).toBe(start);
  });

  it('hints a legal arrow, clears the hint on tap and resets the same puzzle', () => {
    const start = createStateArrow(2024, { size: 6, difficulty: 'normal' });
    const hinted = dispatchArrow(start, { type: 'hint' });
    const ev = hinted.events[0];
    expect(ev && ev.type === 'hinted' && ev.cell).toBeTruthy();
    const cell = hinted.state.hintCell!;
    expect(arrowCanExit(hinted.state.board, hinted.state.board[cell.r]![cell.c]!)).toBe(true);
    expect(hinted.state.hintsUsed).toBe(1);
    expect(dispatchArrow(hinted.state, { type: 'hint' }).state).toBe(hinted.state);

    const tapped = dispatchArrow(hinted.state, { type: 'tap', r: cell.r, c: cell.c });
    expect(tapped.state.hintCell).toBeNull();
    expect(tapped.state.remaining).toBe(start.remaining - 1);
    expect(tapped.state.moves).toBe(1);

    const reset = dispatchArrow(tapped.state, { type: 'reset' });
    expect(reset.state.board).toEqual(start.board);
    expect(reset.state.remaining).toBe(start.remaining);
    expect(reset.state.moves).toBe(0);
    expect(reset.state.hintsUsed).toBe(0);
    expect(reset.state.hintCell).toBeNull();
    expect(reset.state.status).toBe('playing');
  });

  it('wins on the last arrow with a bounded score and ignores later taps', () => {
    const one: ArrowCell = { r: 2, c: 3, dir: 'right' };
    const base = createStateArrow(1, { size: 5, difficulty: 'easy' });
    const state: StateArrow = {
      ...base,
      board: arrowBoardFrom(5, [one]),
      order: [one],
      remaining: 1,
    };
    const res = dispatchArrow(state, { type: 'tap', r: 2, c: 3 });
    expect(res.state.status).toBe('won');
    expect(res.state.remaining).toBe(0);
    const won = res.events.find((e) => e.type === 'won');
    expect(won && won.type === 'won' ? won.score : -1).toBe(arrowScore(res.state));
    expect(arrowScore(res.state)).toBeGreaterThanOrEqual(60);
    expect(dispatchArrow(res.state, { type: 'tap', r: 2, c: 3 }).events).toEqual([]);
  });

  it('accumulates elapsed time only while playing', () => {
    const start = createStateArrow(5, { size: 5, difficulty: 'easy' });
    let s = dispatchArrow(start, { type: 'tick', ms: 120 }).state;
    expect(s.elapsedMs).toBe(120);
    s = dispatchArrow(s, { type: 'tick', ms: 5000 }).state;
    expect(s.elapsedMs).toBe(1120);
    expect(dispatchArrow(s, { type: 'tick', ms: -5 }).state).toBe(s);
  });
});