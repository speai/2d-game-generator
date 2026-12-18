import { describe, expect, it } from 'vitest';
import { countSolutions, DIFFICULTY_CLUES, generateSudoku, kernelSudoku, normalizeConfigSudoku } from '../src/kernel';
import type { EventSudoku, StateSudoku } from '../src/types';

function solveByHint(state: StateSudoku): { state: StateSudoku; events: EventSudoku[] } {
  // Fill the whole board correctly via set commands to test the win path.
  let cur = state;
  const events: EventSudoku[] = [];
  for (let i = 0; i < 81; i++) {
    if (cur.puzzle[i] !== 0) continue;
    const res = kernelSudoku.dispatch(cur, { type: 'set', index: i, value: cur.solution[i] as number });
    cur = res.state;
    events.push(...res.events);
  }
  return { state: cur, events };
}

describe('kernel-sudoku: config & generation', () => {
  it('normalizes config', () => {
    expect(normalizeConfigSudoku(undefined)).toEqual({ difficulty: 'normal', hints: 3 });
    expect(normalizeConfigSudoku({ difficulty: 'hard', hints: 99 })).toEqual({ difficulty: 'hard', hints: 9 });
    expect(normalizeConfigSudoku({ difficulty: 'nope' as never, hints: -2 })).toEqual({ difficulty: 'normal', hints: 0 });
  });

  it('generates a deterministic, valid puzzle with a unique solution', () => {
    for (const difficulty of ['easy', 'normal', 'hard'] as const) {
      const a = generateSudoku(11, difficulty);
      const b = generateSudoku(11, difficulty);
      expect(a).toEqual(b);
      expect(a.puzzle).toHaveLength(81);
      expect(a.solution).toHaveLength(81);
      // Every given matches the solution.
      for (let i = 0; i < 81; i++) if (a.puzzle[i] !== 0) expect(a.puzzle[i]).toBe(a.solution[i]);
      // Clue count is close to target (hard may end slightly above the target).
      const clues = a.puzzle.filter((v) => v !== 0).length;
      expect(clues).toBeLessThanOrEqual(DIFFICULTY_CLUES[difficulty] + 2);
      expect(clues).toBeGreaterThanOrEqual(DIFFICULTY_CLUES[difficulty]);
      // The solution is a valid completed sudoku (rows/cols/boxes are permutations 1–9).
      for (let u = 0; u < 9; u++) {
        const row = new Set<number>();
        const col = new Set<number>();
        const box = new Set<number>();
        for (let k = 0; k < 9; k++) {
          row.add(a.solution[u * 9 + k] as number);
          col.add(a.solution[k * 9 + u] as number);
          const br = Math.floor(u / 3) * 3 + Math.floor(k / 3);
          const bc = (u % 3) * 3 + (k % 3);
          box.add(a.solution[br * 9 + bc] as number);
        }
        expect(row.size).toBe(9);
        expect(col.size).toBe(9);
        expect(box.size).toBe(9);
      }
      // Exactly one solution.
      expect(countSolutions(a.puzzle, 2)).toBe(1);
      expect(countSolutions(a.puzzle, 1)).toBe(1);
    }
  });

  it('different difficulties produce different clue counts', () => {
    const easy = kernelSudoku.createInitialState(3, { difficulty: 'easy' });
    const hard = kernelSudoku.createInitialState(3, { difficulty: 'hard' });
    const easyClues = easy.puzzle.filter((v) => v !== 0).length;
    const hardClues = hard.puzzle.filter((v) => v !== 0).length;
    expect(easyClues).toBeGreaterThan(hardClues);
    expect(easy.values).toEqual(easy.puzzle);
    expect(easy.hintsLeft).toBe(3);
    expect(easy.filled).toBe(0);
    expect(easy.status).toBe('playing');
  });
});

describe('kernel-sudoku: moves', () => {
  const initial = kernelSudoku.createInitialState(5, { difficulty: 'easy', hints: 2 });
  const emptyIdx = initial.puzzle.findIndex((v) => v === 0);
  const givenIdx = initial.puzzle.findIndex((v) => v !== 0);
  const solutionVal = initial.solution[emptyIdx] as number;
  const wrongVal = (solutionVal % 9) + 1;

  it('accepts a correct digit and counts filled', () => {
    const res = kernelSudoku.dispatch(initial, { type: 'set', index: emptyIdx, value: solutionVal });
    expect(res.state.values[emptyIdx]).toBe(solutionVal);
    expect(res.state.filled).toBe(1);
    expect(res.state.mistakes).toBe(0);
    expect(res.events[0]).toEqual({ type: 'place', index: emptyIdx, value: solutionVal, correct: true });
  });

  it('records wrong digits as mistakes without ending the game', () => {
    const res = kernelSudoku.dispatch(initial, { type: 'set', index: emptyIdx, value: wrongVal });
    expect(res.state.values[emptyIdx]).toBe(wrongVal);
    expect(res.state.mistakes).toBe(1);
    expect(res.state.filled).toBe(0);
    expect(res.state.status).toBe('playing');
    expect(res.events.map((e) => e.type)).toEqual(['place', 'mistake']);
    // Replacing the wrong digit with the right one fixes filled but keeps the mistake count.
    const fixed = kernelSudoku.dispatch(res.state, { type: 'set', index: emptyIdx, value: solutionVal });
    expect(fixed.state.filled).toBe(1);
    expect(fixed.state.mistakes).toBe(1);
  });

  it('erase clears user digits only', () => {
    const placed = kernelSudoku.dispatch(initial, { type: 'set', index: emptyIdx, value: solutionVal }).state;
    const erased = kernelSudoku.dispatch(placed, { type: 'erase', index: emptyIdx });
    expect(erased.state.values[emptyIdx]).toBe(0);
    expect(erased.state.filled).toBe(0);
    expect(erased.events).toEqual([{ type: 'erase', index: emptyIdx }]);
    expect(kernelSudoku.dispatch(initial, { type: 'erase', index: emptyIdx }).events).toEqual([{ type: 'invalid' }]);
    expect(kernelSudoku.dispatch(placed, { type: 'erase', index: givenIdx }).events).toEqual([{ type: 'invalid' }]);
  });

  it('rejects edits on givens, out-of-range cells, bad values and repeats', () => {
    expect(kernelSudoku.dispatch(initial, { type: 'set', index: givenIdx, value: 1 }).events).toEqual([{ type: 'invalid' }]);
    expect(kernelSudoku.dispatch(initial, { type: 'set', index: 81, value: 1 }).events).toEqual([{ type: 'invalid' }]);
    expect(kernelSudoku.dispatch(initial, { type: 'set', index: emptyIdx, value: 0 }).events).toEqual([{ type: 'invalid' }]);
    const placed = kernelSudoku.dispatch(initial, { type: 'set', index: emptyIdx, value: solutionVal }).state;
    expect(kernelSudoku.dispatch(placed, { type: 'set', index: emptyIdx, value: solutionVal }).events).toEqual([{ type: 'invalid' }]);
  });

  it('hint fills a cell, spends a hint and refuses when exhausted', () => {
    const res = kernelSudoku.dispatch(initial, { type: 'hint' });
    const ev = res.events[0] as Extract<EventSudoku, { type: 'hint' }>;
    expect(ev.type).toBe('hint');
    expect(res.state.values[ev.index]).toBe(res.state.solution[ev.index]);
    expect(res.state.filled).toBe(1);
    expect(res.state.hintsLeft).toBe(1);
    const res2 = kernelSudoku.dispatch(res.state, { type: 'hint' });
    expect(res2.state.hintsLeft).toBe(0);
    const res3 = kernelSudoku.dispatch(res2.state, { type: 'hint' });
    expect(res3.events).toEqual([{ type: 'invalid' }]);
    expect(res3.state).toBe(res2.state);
  });

  it('wins after every cell is filled correctly and then locks', () => {
    const { state, events } = solveByHint(initial);
    expect(state.status).toBe('won');
    expect(state.filled).toBe(state.puzzle.filter((v) => v === 0).length);
    expect(events.filter((e) => e.type === 'win')).toHaveLength(1);
    expect(kernelSudoku.isTerminal(state)).toBe(true);
    expect(kernelSudoku.dispatch(state, { type: 'hint' }).events).toEqual([{ type: 'invalid' }]);
  });

  it('checksum is stable and changes after a move', () => {
    expect(kernelSudoku.checksum(initial)).toBe(kernelSudoku.checksum(kernelSudoku.createInitialState(5, { difficulty: 'easy', hints: 2 })));
    const next = kernelSudoku.dispatch(initial, { type: 'hint' }).state;
    expect(kernelSudoku.checksum(next)).not.toBe(kernelSudoku.checksum(initial));
  });
});