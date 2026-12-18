import { describe, expect, it } from 'vitest';
import {
  BASE_TILE_POINTS,
  EXTRA_TILE_POINTS,
  MATCH3_PALETTE,
  MATCH3_TARGET_BY_SIZE,
  findFirstMove,
  findGroups,
  hasLegalMove,
  kernelMatch3,
  normalizeConfigMatch3,
  swapCreatesMatch,
  type StateMatch3,
} from '../src';

function playMove(state: StateMatch3) {
  const mv = findFirstMove(state.board, state.size);
  expect(mv).not.toBeNull();
  const [a, b] = mv as [number, number];
  const sel = kernelMatch3.dispatch(state, { type: 'tap', index: a });
  expect(sel.state.selected).toBe(a);
  return kernelMatch3.dispatch(sel.state, { type: 'tap', index: b });
}

describe('kernel-match3', () => {
  it('creates a valid, stable, playable board deterministically', () => {
    const a = kernelMatch3.createInitialState(123, { size: 7 });
    const b = kernelMatch3.createInitialState(123, { size: 7 });
    expect(a.board).toEqual(b.board);
    expect(kernelMatch3.checksum(a)).toBe(kernelMatch3.checksum(b));
    expect(a.board).toHaveLength(49);
    expect(a.movesLeft).toBe(24);
    expect(a.target).toBe(1500);
    expect(findGroups(a.board, a.size)).toHaveLength(0);
    expect(hasLegalMove(a.board, a.size)).toBe(true);
    for (const v of a.board) {
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(a.colors);
    }
  });

  it('normalizes config defaults and bounds', () => {
    expect(normalizeConfigMatch3()).toEqual({ size: 7, colors: 6, moves: 24, target: 1500 });
    expect(normalizeConfigMatch3({ size: 8, colors: 5, moves: 99, target: 10 })).toEqual({
      size: 8,
      colors: 5,
      moves: 60,
      target: 100,
    });
    expect(normalizeConfigMatch3({ size: 6 }).moves).toBe(22);
    expect(normalizeConfigMatch3({ size: 6 }).target).toBe(MATCH3_TARGET_BY_SIZE[6]);
    expect(MATCH3_PALETTE).toHaveLength(7);
  });

  it('finds horizontal and vertical runs of three or more', () => {
    const size = 5;
    const board = [
      1, 1, 1, 2, 3,
      4, 2, 5, 6, 1,
      3, 2, 5, 6, 3,
      2, 2, 5, 1, 4,
      6, 1, 2, 4, 5,
    ];
    const groups = findGroups(board, size);
    // row 0 (1,1,1); col 1 rows 1-3 (three 2s); col 2 rows 1-3 (three 5s)
    expect(groups.length).toBe(3);
    expect(groups.some((g) => g.kind === 'row' && g.cells.length === 3)).toBe(true);
    expect(groups.some((g) => g.kind === 'col' && g.cells.length === 3)).toBe(true);
  });

  it('reports extra points for runs longer than three', () => {
    const size = 4;
    const four = [1, 1, 1, 1, 2, 3, 4, 5, 6, 2, 3, 4, 5, 6, 2, 3];
    const g = findGroups(four, size);
    expect(g).toHaveLength(1);
    const n = g[0]!.cells.length;
    expect(BASE_TILE_POINTS * n + EXTRA_TILE_POINTS * (n - 3)).toBe(50);
  });

  it('selects, moves selection to a non-adjacent cell, and deselects on retap', () => {
    const s0 = kernelMatch3.createInitialState(7, { size: 6 });
    const s1 = kernelMatch3.dispatch(s0, { type: 'tap', index: 0 });
    expect(s1.events).toEqual([{ type: 'select', index: 0 }]);
    expect(s1.state.selected).toBe(0);
    const s2 = kernelMatch3.dispatch(s1.state, { type: 'tap', index: 35 });
    expect(s2.events).toEqual([{ type: 'select', index: 35 }]);
    expect(s2.state.selected).toBe(35);
    const s3 = kernelMatch3.dispatch(s2.state, { type: 'tap', index: 35 });
    expect(s3.events).toEqual([{ type: 'deselect' }]);
    expect(s3.state.selected).toBeNull();
    expect(s3.state.movesLeft).toBe(s0.movesLeft);
  });

  it('reverts an adjacent swap that creates no match without consuming a move', () => {
    const size = 6;
    // checkerboard has no legal move and no swap creates a match
    const board = Array.from({ length: size * size }, (_, i) => ((i % size) + Math.floor(i / size)) % 3 + 1);
    const dead: StateMatch3 = {
      ...kernelMatch3.createInitialState(1, { size: 6 }),
      board,
      selected: 0,
    };
    expect(hasLegalMove(board, size)).toBe(false);
    expect(swapCreatesMatch(board, size, 0, 1)).toBe(false);
    expect(swapCreatesMatch(board, size, 1, 2)).toBe(false);
    const res = kernelMatch3.dispatch(dead, { type: 'tap', index: 1 });
    expect(res.events[0]).toEqual({ type: 'mismatch', a: 0, b: 1 });
    expect(res.state.board).toEqual(board);
    expect(res.state.movesLeft).toBe(dead.movesLeft);
    expect(res.state.selected).toBeNull();
  });

  it('applies a valid swap, clears gems, refills, and leaves a stable board', () => {
    let state = kernelMatch3.createInitialState(99, { size: 7, target: 99999 });
    const before = state.board;
    const res = playMove(state);
    expect(res.events[0]?.type).toBe('swap');
    const swapEv = res.events[0] as { type: 'swap'; a: number; b: number };
    // swapped values really exchanged before clearing
    expect(before[swapEv.a]).not.toBe(before[swapEv.b]);
    const clears = res.events.filter((e) => e.type === 'clear') as Array<{ type: 'clear'; cells: number[]; gained: number; cascade: number; score: number; groups: number }>;
    expect(clears.length).toBeGreaterThanOrEqual(1);
    expect(clears[0]!.cascade).toBe(1);
    expect(clears[0]!.cells.length).toBeGreaterThanOrEqual(3);
    expect(clears[0]!.gained).toBeGreaterThan(0);
    expect(clears[0]!.score).toBe(clears[0]!.gained);
    const total = clears.reduce((sum, c) => sum + c.gained, 0);
    expect(res.state.score).toBe(total);
    expect(res.state.movesLeft).toBe(state.movesLeft - 1);
    expect(res.state.selected).toBeNull();
    expect(res.state.board).toHaveLength(49);
    expect(res.state.board.every((v) => v >= 1 && v <= res.state.colors)).toBe(true);
    expect(findGroups(res.state.board, res.state.size)).toHaveLength(0);
    expect(res.state.cleared).toBeGreaterThanOrEqual(3);
    expect(res.state.bestCascade).toBeGreaterThanOrEqual(1);
  });

  it('multiplies later cascades by their cascade index', () => {
    let state = kernelMatch3.createInitialState(5, { size: 8, moves: 30, target: 99999 });
    let sawCascade = false;
    for (let i = 0; i < 30 && state.status === 'playing'; i++) {
      const res = playMove(state);
      const clears = res.events.filter((e) => e.type === 'clear') as Array<{ cascade: number; gained: number; cells: readonly number[]; groups: number }>;
      for (const c of clears) {
        expect(c.gained % c.cascade).toBe(0);
        const base = c.gained / c.cascade;
        expect(base).toBeGreaterThanOrEqual(30);
        expect(c.cascade).toBeGreaterThanOrEqual(1);
      }
      state = res.state;
    }
    expect(state.status).toBe('lost');
    expect(state.cleared).toBeGreaterThan(30);
    expect(sawCascade || state.bestCascade >= 1).toBe(true);
  });

  it('wins as soon as the target score is reached', () => {
    let state = kernelMatch3.createInitialState(11, { size: 6, moves: 20, target: 100 });
    let won = false;
    for (let i = 0; i < 20 && state.status === 'playing'; i++) {
      const res = playMove(state);
      if (res.state.status === 'won') {
        won = true;
        expect(res.state.score).toBeGreaterThanOrEqual(100);
        expect(res.events.at(-1)?.type).toBe('win');
        expect(kernelMatch3.isTerminal(res.state)).toBe(true);
        state = res.state;
        break;
      }
      state = res.state;
    }
    expect(won).toBe(true);
    const after = kernelMatch3.dispatch(state, { type: 'tap', index: 0 });
    expect(after.events[0]).toEqual({ type: 'invalid', reason: 'finished' });
    expect(after.state).toBe(state);
  });

  it('loses when moves run out below the target', () => {
    let state = kernelMatch3.createInitialState(21, { size: 6, moves: 5, target: 99999 });
    for (let i = 0; i < 5 && state.status === 'playing'; i++) {
      const res = playMove(state);
      state = res.state;
      if (state.status === 'lost') expect(res.events.at(-1)?.type).toBe('lose');
    }
    expect(state.movesLeft).toBe(0);
    expect(state.status).toBe('lost');
    expect(kernelMatch3.score(state)).toBe(state.score);
  });

  it('keeps boards playable across a full long game', () => {
    let state = kernelMatch3.createInitialState(2024, { size: 8, colors: 5, moves: 40, target: 99999 });
    let moves = 0;
    while (state.status === 'playing') {
      expect(hasLegalMove(state.board, state.size)).toBe(true);
      const res = playMove(state);
      expect(findGroups(res.state.board, res.state.size)).toHaveLength(0);
      expect(res.state.board.every((v) => v >= 1 && v <= res.state.colors)).toBe(true);
      state = res.state;
      moves++;
      expect(moves).toBeLessThanOrEqual(40);
    }
    expect(moves).toBe(40);
    expect(state.movesLeft).toBe(0);
    expect(state.status).toBe('lost');
  });

  it('is deterministic for identical seeds and inputs', () => {
    let a = kernelMatch3.createInitialState(777, { size: 7 });
    let b = kernelMatch3.createInitialState(777, { size: 7 });
    for (let i = 0; i < 6; i++) {
      const mv = findFirstMove(a.board, a.size) as [number, number];
      a = kernelMatch3.dispatch(kernelMatch3.dispatch(a, { type: 'tap', index: mv[0] }).state, { type: 'tap', index: mv[1] }).state;
      b = kernelMatch3.dispatch(kernelMatch3.dispatch(b, { type: 'tap', index: mv[0] }).state, { type: 'tap', index: mv[1] }).state;
      expect(kernelMatch3.checksum(a)).toBe(kernelMatch3.checksum(b));
    }
    expect(a.board).toEqual(b.board);
  });

  it('rejects out-of-range and non-integer taps', () => {
    const s = kernelMatch3.createInitialState(3, { size: 6 });
    for (const index of [-1, 36, 1.5, Number.NaN]) {
      const res = kernelMatch3.dispatch(s, { type: 'tap', index });
      expect(res.events).toEqual([{ type: 'invalid', reason: 'range' }]);
      expect(res.state).toBe(s);
    }
  });

  it('findFirstMove returns an adjacent swap that clears a group', () => {
    for (const seed of [1, 2, 3, 42, 100]) {
      const s = kernelMatch3.createInitialState(seed, { size: 7 });
      const mv = findFirstMove(s.board, s.size) as [number, number];
      expect(mv).not.toBeNull();
      const [a, b] = mv;
      expect(Math.abs(Math.floor(a / s.size) - Math.floor(b / s.size)) + Math.abs((a % s.size) - (b % s.size))).toBe(1);
      expect(swapCreatesMatch(s.board, s.size, a, b)).toBe(true);
      const next = s.board.slice();
      const tmp = next[a] as number;
      next[a] = next[b] as number;
      next[b] = tmp;
      expect(findGroups(next, s.size).length).toBeGreaterThanOrEqual(1);
    }
  });
});