import { describe, expect, it } from 'vitest';
import {
  cluesFromCells,
  computeClues,
  createInitialState,
  dispatch,
  isSolved,
  lineClues,
  nextPatternSeed,
  normalizeConfigNonogram,
  solutionCells,
  upscalePattern,
  type StateNonogram,
} from '../src/index';

function solveAll(state: StateNonogram): StateNonogram {
  let s = state;
  for (let i = 0; i < state.size * state.size; i++) {
    if (state.solution.join('')[i] === '1') s = dispatch(s, { type: 'fill', index: i }).state;
  }
  return s;
}

describe('@games/kernel-nonogram', () => {
  it('normalizes config defaults and accepts valid options', () => {
    expect(normalizeConfigNonogram()).toEqual({ size: 5, pack: 'framed' });
    expect(normalizeConfigNonogram({ size: 15, pack: 'space' })).toEqual({ size: 15, pack: 'space' });
    expect(normalizeConfigNonogram({ size: 7 as never, pack: 'nope' as never })).toEqual({ size: 5, pack: 'framed' });
  });

  it('computes line clues for empty, mixed and full lines', () => {
    expect(lineClues([0, 0, 0])).toEqual([0]);
    expect(lineClues([1, 1, 0, 1, 0, 1, 1, 1])).toEqual([2, 1, 3]);
    expect(lineClues([1, 1, 1])).toEqual([3]);
  });

  it('upscales a 5x5 pattern to 10 and 15', () => {
    const p = { name: 'p', rows: ['01110', '11111', '11111', '01110', '00100'] };
    const ten = upscalePattern(p, 10);
    expect(ten).toHaveLength(10);
    expect(ten[0]).toBe('0011111100');
    const fifteen = upscalePattern(p, 15);
    expect(fifteen).toHaveLength(15);
    expect(fifteen[0]).toBe('000111111111000');
  });

  it('creates a deterministic board for the same seed', () => {
    const a = createInitialState(3, { size: 5, pack: 'space' });
    const b = createInitialState(3, { size: 5, pack: 'space' });
    expect(a).toEqual(b);
    expect(a.cells).toHaveLength(25);
    expect(a.cells.every((c) => c === 0)).toBe(true);
    expect(a.status).toBe('playing');
  });

  it('different packs produce different patterns', () => {
    const a = createInitialState(0, { pack: 'framed' });
    const b = createInitialState(0, { pack: 'space' });
    expect(a.solution).not.toEqual(b.solution);
    expect(a.patternName).not.toBe(b.patternName);
  });

  it('clues match between solution and computed clues', () => {
    for (const size of [5, 10, 15] as const) {
      const s = createInitialState(1, { size, pack: 'space' });
      expect(computeClues(s.solution)).toEqual({ rows: s.rowClues, cols: s.colClues });
      expect(s.rowClues).toHaveLength(size);
      expect(s.colClues).toHaveLength(size);
    }
  });

  it('fill cycles empty → filled → empty', () => {
    const s0 = createInitialState(0);
    const r1 = dispatch(s0, { type: 'fill', index: 0 });
    expect(r1.state.cells[0]).toBe(1);
    expect(r1.state.moves).toBe(1);
    const r2 = dispatch(r1.state, { type: 'fill', index: 0 });
    expect(r2.state.cells[0]).toBe(0);
    expect(r2.state.moves).toBe(2);
  });

  it('mark cycles empty → crossed → empty and does not affect fill', () => {
    const s0 = createInitialState(0);
    const r1 = dispatch(s0, { type: 'mark', index: 4 });
    expect(r1.state.cells[4]).toBe(2);
    const r2 = dispatch(r1.state, { type: 'fill', index: 4 });
    expect(r2.state.cells[4]).toBe(1);
  });

  it('ignores out-of-range and non-integer indices', () => {
    const s0 = createInitialState(0);
    expect(dispatch(s0, { type: 'fill', index: -1 }).events).toEqual([{ type: 'invalid' }]);
    expect(dispatch(s0, { type: 'fill', index: 25 }).events).toEqual([{ type: 'invalid' }]);
    expect(dispatch(s0, { type: 'fill', index: 1.5 }).state).toBe(s0);
  });

  it('filling the solution wins even when other cells are crossed out', () => {
    let s = createInitialState(2, { size: 5, pack: 'framed' });
    // Mark an empty cell first: crosses are allowed in the final grid.
    const emptyIdx = s.solution.join('').indexOf('0');
    s = dispatch(s, { type: 'mark', index: emptyIdx }).state;
    s = solveAll(s);
    expect(s.status).toBe('won');
    expect(isSolved(s)).toBe(true);
  });

  it('almost-complete solution is not a win', () => {
    let s = createInitialState(0);
    const sol = solutionCells(s);
    const lastFilled = sol.lastIndexOf(1);
    for (let i = 0; i < sol.length; i++) {
      if (i !== lastFilled && sol[i] === 1) s = dispatch(s, { type: 'fill', index: i }).state;
    }
    expect(s.status).toBe('playing');
    expect(isSolved(s)).toBe(false);
    const won = dispatch(s, { type: 'fill', index: lastFilled });
    expect(won.state.status).toBe('won');
    expect(won.events.some((e) => e.type === 'win')).toBe(true);
  });

  it('no actions accepted after win', () => {
    const won = solveAll(createInitialState(1));
    const res = dispatch(won, { type: 'fill', index: 0 });
    expect(res.state).toBe(won);
    expect(res.events).toEqual([{ type: 'invalid' }]);
  });

  it('cluesFromCells reflects the currently filled cells', () => {
    const s = dispatch(createInitialState(0), { type: 'fill', index: 0 }).state;
    const clues = cluesFromCells(5, s.cells);
    expect(clues.rows[0]).toEqual([1]);
    expect(clues.cols[0]).toEqual([1]);
  });

  it('nextPatternSeed advances through the pool', () => {
    const s = createInitialState(4);
    expect(s.patternIndex).toBe(4);
    const next = createInitialState(nextPatternSeed(s));
    expect(next.patternIndex).toBe(0);
  });
});