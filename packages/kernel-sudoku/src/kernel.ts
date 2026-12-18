import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import type { CommandSudoku, ConfigSudoku, EventSudoku, StateSudoku, SudokuDifficulty, SudokuStatus } from './types';

export const KERNEL_ID = 'grid-sudoku';
export const KERNEL_VERSION = '1.0.0';

export const DIFFICULTY_CLUES: Record<SudokuDifficulty, number> = { easy: 42, normal: 34, hard: 27 };

const DEFAULT_HINTS = 3;

export function normalizeConfigSudoku(config: ConfigSudoku | undefined): {
  difficulty: SudokuDifficulty;
  hints: number;
} {
  const d = config?.difficulty;
  const difficulty: SudokuDifficulty = d === 'easy' || d === 'hard' ? d : 'normal';
  const rawHints = Number(config?.hints);
  const hints = Number.isFinite(rawHints) ? Math.min(9, Math.max(0, Math.round(rawHints))) : DEFAULT_HINTS;
  return { difficulty, hints };
}

const rowOf = (i: number): number => Math.floor(i / 9);
const colOf = (i: number): number => i % 9;
const boxOf = (i: number): number => Math.floor(rowOf(i) / 3) * 3 + Math.floor(colOf(i) / 3);

/** Fill a fresh solved grid using randomized backtracking. */
function generateSolution(rng: Rng): number[] {
  const grid = new Array<number>(81).fill(0);
  const rows = new Array<number>(9).fill(0);
  const cols = new Array<number>(9).fill(0);
  const boxes = new Array<number>(9).fill(0);

  const fill = (pos: number): boolean => {
    if (pos === 81) return true;
    const r = rowOf(pos);
    const c = colOf(pos);
    const b = boxOf(pos);
    const used = rows[r] | cols[c] | boxes[b];
    const candidates: number[] = [];
    for (let v = 1; v <= 9; v++) if (!(used & (1 << (v - 1)))) candidates.push(v);
    const order = rng.shuffle(candidates);
    for (const v of order) {
      const bit = 1 << (v - 1);
      grid[pos] = v;
      rows[r] = rows[r] | bit;
      cols[c] = cols[c] | bit;
      boxes[b] = boxes[b] | bit;
      if (fill(pos + 1)) return true;
      grid[pos] = 0;
      rows[r] = rows[r] & ~bit;
      cols[c] = cols[c] & ~bit;
      boxes[b] = boxes[b] & ~bit;
    }
    return false;
  };

  fill(0);
  return grid;
}

/** Count solutions of a sudoku grid, stopping at `limit` (MRV backtracking). */
export function countSolutions(puzzle: readonly number[], limit = 2): number {
  const grid = puzzle.slice();
  const rows = new Array<number>(9).fill(0);
  const cols = new Array<number>(9).fill(0);
  const boxes = new Array<number>(9).fill(0);
  for (let i = 0; i < 81; i++) {
    const v = grid[i] as number;
    if (v < 1 || v > 9) continue;
    const bit = 1 << (v - 1);
    const r = rowOf(i);
    const c = colOf(i);
    const b = boxOf(i);
    if ((rows[r] | cols[c] | boxes[b]) & bit) return 0; // conflicting givens
    rows[r] = rows[r] | bit;
    cols[c] = cols[c] | bit;
    boxes[b] = boxes[b] | bit;
  }

  let found = 0;
  const search = (): void => {
    if (found >= limit) return;
    let best = -1;
    let bestMask = 0;
    let bestCount = 10;
    for (let i = 0; i < 81; i++) {
      if (grid[i] !== 0) continue;
      const r = rowOf(i);
      const c = colOf(i);
      const b = boxOf(i);
      const mask = ~(rows[r] | cols[c] | boxes[b]) & 0x1ff;
      let count = 0;
      let m = mask;
      while (m) {
        m &= m - 1;
        count++;
      }
      if (count === 0) return;
      if (count < bestCount) {
        bestCount = count;
        best = i;
        bestMask = mask;
        if (count === 1) break;
      }
    }
    if (best === -1) {
      found++;
      return;
    }
    const r = rowOf(best);
    const c = colOf(best);
    const b = boxOf(best);
    let m = bestMask;
    while (m) {
      const bit = m & -m;
      m ^= bit;
      grid[best] = 31 - Math.clz32(bit) + 1; // bit position (0-based) + 1
      rows[r] = rows[r] | bit;
      cols[c] = cols[c] | bit;
      boxes[b] = boxes[b] | bit;
      search();
      grid[best] = 0;
      rows[r] = rows[r] & ~bit;
      cols[c] = cols[c] & ~bit;
      boxes[b] = boxes[b] & ~bit;
      if (found >= limit) return;
    }
  };

  search();
  return found;
}

export interface GeneratedSudoku {
  puzzle: number[];
  solution: number[];
}

/** Deterministically generates a puzzle with a unique solution for the given seed & difficulty. */
export function generateSudoku(seed: number, difficulty: SudokuDifficulty): GeneratedSudoku {
  const rng = new Rng(seed);
  const solution = generateSolution(rng);
  const puzzle = solution.slice();
  const targetClues = DIFFICULTY_CLUES[difficulty];
  let clues = 81;
  const indices = rng.shuffle(Array.from({ length: 81 }, (_, i) => i));

  // Multiple passes: a cell whose removal breaks uniqueness now may be removable later.
  for (let pass = 0; pass < 3 && clues > targetClues; pass++) {
    let removedInPass = 0;
    for (const idx of indices) {
      if (clues <= targetClues) break;
      if (puzzle[idx] === 0) continue;
      const saved = puzzle[idx] as number;
      puzzle[idx] = 0;
      if (countSolutions(puzzle, 2) === 1) {
        clues--;
        removedInPass++;
      } else {
        puzzle[idx] = saved;
      }
    }
    if (removedInPass === 0) break;
  }
  return { puzzle, solution };
}

function createInitialState(seed: number, config: ConfigSudoku = {}): StateSudoku {
  const cfg = normalizeConfigSudoku(config);
  const { puzzle, solution } = generateSudoku(seed, cfg.difficulty);
  return {
    difficulty: cfg.difficulty,
    puzzle,
    solution,
    values: puzzle.slice(),
    status: 'playing',
    mistakes: 0,
    hintsLeft: cfg.hints,
    filled: 0,
  };
}

function isComplete(values: readonly number[], solution: readonly number[]): boolean {
  for (let i = 0; i < 81; i++) if (values[i] !== solution[i]) return false;
  return true;
}

function dispatch(state: StateSudoku, command: CommandSudoku): StepResult<StateSudoku, EventSudoku> {
  if (state.status !== 'playing') return { state, events: [{ type: 'invalid' }] };

  if (command.type === 'set') {
    const { index, value } = command;
    if (!Number.isInteger(index) || index < 0 || index > 80) return { state, events: [{ type: 'invalid' }] };
    if (!Number.isInteger(value) || value < 1 || value > 9) return { state, events: [{ type: 'invalid' }] };
    if (state.puzzle[index] !== 0) return { state, events: [{ type: 'invalid' }] };
    const prev = state.values[index] as number;
    if (prev === value) return { state, events: [{ type: 'invalid' }] };

    const correct = state.solution[index] === value;
    const values = state.values.slice();
    values[index] = value;
    const wasCorrect = prev !== 0 && prev === state.solution[index];
    const filled = state.filled + (correct ? 1 : 0) - (wasCorrect ? 1 : 0);
    const mistakes = correct ? state.mistakes : state.mistakes + 1;
    const events: EventSudoku[] = [{ type: 'place', index, value, correct }];
    if (!correct) events.push({ type: 'mistake', index, value, mistakes });
    const won = isComplete(values, state.solution);
    if (won) events.push({ type: 'win' });
    const status: SudokuStatus = won ? 'won' : 'playing';
    return { state: { ...state, values, mistakes, filled, status }, events };
  }

  if (command.type === 'erase') {
    const { index } = command;
    if (!Number.isInteger(index) || index < 0 || index > 80) return { state, events: [{ type: 'invalid' }] };
    if (state.puzzle[index] !== 0) return { state, events: [{ type: 'invalid' }] };
    const prev = state.values[index] as number;
    if (prev === 0) return { state, events: [{ type: 'invalid' }] };
    const values = state.values.slice();
    values[index] = 0;
    const wasCorrect = prev === state.solution[index];
    return {
      state: { ...state, values, filled: state.filled - (wasCorrect ? 1 : 0) },
      events: [{ type: 'erase', index }],
    };
  }

  // hint: fill the first empty cell; if none are empty, fix the first wrong digit.
  if (state.hintsLeft <= 0) return { state, events: [{ type: 'invalid' }] };
  let target = -1;
  for (let i = 0; i < 81; i++) {
    if (state.values[i] === 0) {
      target = i;
      break;
    }
  }
  if (target === -1) {
    for (let i = 0; i < 81; i++) {
      if (state.values[i] !== state.solution[i]) {
        target = i;
        break;
      }
    }
  }
  if (target === -1 || state.puzzle[target] !== 0) return { state, events: [{ type: 'invalid' }] };
  const value = state.solution[target] as number;
  const values = state.values.slice();
  values[target] = value;
  const events: EventSudoku[] = [{ type: 'hint', index: target, value }];
  const won = isComplete(values, state.solution);
  if (won) events.push({ type: 'win' });
  const status: SudokuStatus = won ? 'won' : 'playing';
  return {
    state: { ...state, values, filled: state.filled + 1, hintsLeft: state.hintsLeft - 1, status },
    events,
  };
}

function checksum(state: StateSudoku): string {
  return fnv1a(
    JSON.stringify({
      difficulty: state.difficulty,
      puzzle: state.puzzle.join(''),
      values: state.values.join(''),
      status: state.status,
      mistakes: state.mistakes,
      hintsLeft: state.hintsLeft,
      filled: state.filled,
    }),
  );
}

export const kernelSudoku: GameKernel<StateSudoku, CommandSudoku, EventSudoku, ConfigSudoku> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'turn-based',
  createInitialState,
  dispatch,
  isTerminal: (state) => state.status === 'won',
  score: (state) => Math.max(0, 81 - state.filled - 10 * state.mistakes),
  checksum,
};