import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import {
  CELL_FLAG,
  CELL_MINE,
  CELL_REVEALED,
  type CommandMines,
  type ConfigMines,
  type EventMines,
  type MinesDifficulty,
  type MinesStatus,
  type StateMines,
} from './types';

export const KERNEL_ID = 'grid-mines';
export const KERNEL_VERSION = '1.0.0';

export interface MinesPreset {
  readonly rows: number;
  readonly cols: number;
  readonly mines: number;
}

export const MINES_PRESETS: Record<MinesDifficulty, MinesPreset> = {
  easy: { rows: 9, cols: 9, mines: 10 },
  normal: { rows: 12, cols: 12, mines: 24 },
  hard: { rows: 16, cols: 16, mines: 40 },
};

export function normalizeConfigMines(config: ConfigMines | undefined): MinesDifficulty {
  const d = config?.difficulty;
  return d === 'easy' || d === 'hard' ? d : 'normal';
}

function createInitialState(seed: number, config: ConfigMines = {}): StateMines {
  const difficulty = normalizeConfigMines(config);
  const preset = MINES_PRESETS[difficulty];
  const total = preset.rows * preset.cols;
  const rng = new Rng(seed);
  return {
    difficulty,
    rows: preset.rows,
    cols: preset.cols,
    mines: preset.mines,
    cells: new Array<number>(total).fill(0),
    counts: new Array<number>(total).fill(0),
    minesPlaced: false,
    rngState: rng.state,
    exploded: -1,
    revealedCount: 0,
    flags: 0,
    status: 'playing',
  };
}

function neighborsOf(index: number, rows: number, cols: number): number[] {
  const r = Math.floor(index / cols);
  const c = index % cols;
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      out.push(nr * cols + nc);
    }
  }
  return out;
}

/** Places mines after the first reveal: the opened cell and its neighbours stay safe. */
function placeMines(state: StateMines, safeIndex: number): StateMines {
  const rng = new Rng(state.rngState);
  const rows = state.rows;
  const cols = state.cols;
  const total = rows * cols;
  const zone = new Set<number>([safeIndex, ...neighborsOf(safeIndex, rows, cols)]);
  const cells = state.cells.slice();

  const pickFrom = (exclude: (i: number) => boolean): number[] => {
    const candidates: number[] = [];
    for (let i = 0; i < total; i++) if (!exclude(i)) candidates.push(i);
    return rng.shuffle(candidates).slice(0, state.mines);
  };

  // Prefer: keep the opening zone and any flagged cells mine-free.
  let chosen = pickFrom((i) => zone.has(i) || (cells[i] & CELL_FLAG) !== 0);
  if (chosen.length < state.mines) chosen = pickFrom((i) => zone.has(i));
  if (chosen.length < state.mines) chosen = pickFrom(() => false);

  for (const i of chosen) cells[i] = cells[i] | CELL_MINE;

  const counts = new Array<number>(total).fill(0);
  for (let i = 0; i < total; i++) {
    if ((cells[i] & CELL_MINE) === 0) continue;
    for (const n of neighborsOf(i, rows, cols)) counts[n] = counts[n] + 1;
  }
  return { ...state, cells, counts, minesPlaced: true, rngState: rng.state };
}

function dispatch(state: StateMines, command: CommandMines): StepResult<StateMines, EventMines> {
  if (state.status !== 'playing') return { state, events: [{ type: 'invalid' }] };
  const total = state.rows * state.cols;
  if (!Number.isInteger(command.index) || command.index < 0 || command.index >= total) {
    return { state, events: [{ type: 'invalid' }] };
  }
  const index = command.index;
  const cell = state.cells[index] as number;

  if (command.type === 'flag') {
    if ((cell & CELL_REVEALED) !== 0) return { state, events: [{ type: 'invalid' }] };
    const flagged = (cell & CELL_FLAG) === 0;
    const cells = state.cells.slice();
    cells[index] = flagged ? cell | CELL_FLAG : cell & ~CELL_FLAG;
    return {
      state: { ...state, cells, flags: state.flags + (flagged ? 1 : -1) },
      events: [{ type: 'flag', index, flagged }],
    };
  }

  // reveal
  if ((cell & CELL_REVEALED) !== 0 || (cell & CELL_FLAG) !== 0) return { state, events: [{ type: 'invalid' }] };

  let next = state.minesPlaced ? state : placeMines(state, index);
  const opened = next.cells[index] as number;
  if ((opened & CELL_MINE) !== 0) {
    return {
      state: { ...next, exploded: index, status: 'lost' },
      events: [{ type: 'explode', index }],
    };
  }

  // Flood reveal: zero-count cells open their neighbours; non-zero cells stop the flood.
  const cells = next.cells.slice();
  const revealed: number[] = [];
  const queue: number[] = [index];
  const seen = new Set<number>([index]);
  while (queue.length > 0) {
    const cur = queue.shift() as number;
    const cellVal = cells[cur] as number;
    if ((cellVal & (CELL_REVEALED | CELL_FLAG | CELL_MINE)) !== 0) continue;
    cells[cur] = cellVal | CELL_REVEALED;
    revealed.push(cur);
    if (next.counts[cur] === 0) {
      for (const n of neighborsOf(cur, next.rows, next.cols)) {
        if (seen.has(n)) continue;
        seen.add(n);
        const nc = cells[n] as number;
        if ((nc & (CELL_REVEALED | CELL_FLAG | CELL_MINE)) !== 0) continue;
        queue.push(n);
      }
    }
  }

  const revealedCount = next.revealedCount + revealed.length;
  const won = revealedCount === total - next.mines;
  const events: EventMines[] = [{ type: 'reveal', indices: revealed }];
  if (won) events.push({ type: 'win' });
  const status: MinesStatus = won ? 'won' : 'playing';
  next = { ...next, cells, revealedCount, status };
  return { state: next, events };
}

function checksum(state: StateMines): string {
  return fnv1a(
    JSON.stringify({
      difficulty: state.difficulty,
      rows: state.rows,
      cols: state.cols,
      mines: state.mines,
      cells: state.cells.join(','),
      minesPlaced: state.minesPlaced,
      rngState: state.rngState,
      exploded: state.exploded,
      revealedCount: state.revealedCount,
      flags: state.flags,
      status: state.status,
    }),
  );
}

export const kernelMines: GameKernel<StateMines, CommandMines, EventMines, ConfigMines> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'turn-based',
  createInitialState,
  dispatch,
  isTerminal: (state) => state.status !== 'playing',
  score: (state) => state.revealedCount,
  checksum,
};