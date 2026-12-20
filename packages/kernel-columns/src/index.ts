/**
 * @games/kernel-columns — 宝石方阵内核
 *
 * 6 列 × 12 行棋盘：三色竖条下落，左右移动、循环转色、快速落下；
 * 落入棋盘后横竖 3+ 同色消除，剩余方块重力下落并触发连锁。
 * 纯函数状态机，不依赖 DOM / Canvas。
 */
import { applyGravity, findRuns, uniqueCells, type Pos } from '@games/match';

export const COLUMN_ROWS = 12;
export const COLUMN_COLS = 6;
export const COLUMN_PIECE_H = 3;
export const COLUMN_CLEAR_POINTS = 20;
export const COLUMN_MAX_COLORS = 5;
export const COLUMN_MIN_COLORS = 3;

export type ColumnsDifficulty = 'easy' | 'normal' | 'hard';
export type ColumnsColors = 3 | 4 | 5;
export type ColumnsStatus = 'playing' | 'over';

export interface ConfigColumns {
  difficulty: ColumnsDifficulty;
  colors: ColumnsColors;
}

export const COLUMN_DIFFICULTIES: Record<ColumnsDifficulty, { name: string; baseDropMs: number }> = {
  easy: { name: '悠闲', baseDropMs: 760 },
  normal: { name: '标准', baseDropMs: 620 },
  hard: { name: '疾速', baseDropMs: 500 },
};

export interface PieceColumns {
  col: number;
  /** 竖条最上方一格所在行；三格分别为 row / row+1 / row+2 */
  row: number;
  cells: [number, number, number];
}

export interface StateColumns {
  seed: number;
  rng: number;
  board: number[][];
  piece: PieceColumns;
  score: number;
  lines: number;
  cleared: number;
  level: number;
  bestChain: number;
  dropTimer: number;
  status: ColumnsStatus;
  difficulty: ColumnsDifficulty;
  colors: ColumnsColors;
}

export type ColumnsEvent =
  | { type: 'move'; col: number }
  | { type: 'cycle'; cells: [number, number, number] }
  | { type: 'drop'; rows: number }
  | { type: 'land'; col: number; row: number }
  | { type: 'clear'; cells: Pos[]; lines: number; points: number; chain: number; score: number }
  | { type: 'levelUp'; level: number }
  | { type: 'gameOver'; score: number };

export type ColumnsCommand =
  | { type: 'left' }
  | { type: 'right' }
  | { type: 'cycle' }
  | { type: 'drop' };

export interface ColumnsResult {
  state: StateColumns;
  events: ColumnsEvent[];
}

export function normalizeConfigColumns(raw?: { difficulty?: unknown; colors?: unknown } | null): ConfigColumns {
  const difficulty: ColumnsDifficulty =
    raw?.difficulty === 'easy' || raw?.difficulty === 'normal' || raw?.difficulty === 'hard'
      ? raw.difficulty
      : 'normal';
  const n = typeof raw?.colors === 'number' ? raw.colors : Number(raw?.colors);
  const colors: ColumnsColors = n === 3 || n === 5 ? n : 4;
  return { difficulty, colors };
}

function nextRandom(rng: number): { value: number; next: number } {
  const next = (Math.imul(rng >>> 0 || 1, 1664525) + 1013904223) >>> 0;
  return { value: next / 0x100000000, next };
}

function emptyBoard(): number[][] {
  return Array.from({ length: COLUMN_ROWS }, () => Array.from({ length: COLUMN_COLS }, () => -1));
}

function isEmptyCell(v: number): boolean {
  return v < 0;
}

function sameColor(a: number, b: number): boolean {
  return a >= 0 && a === b;
}

export function columnsDropInterval(state: Pick<StateColumns, 'difficulty' | 'level'>): number {
  const base = COLUMN_DIFFICULTIES[state.difficulty].baseDropMs;
  return Math.max(140, Math.round(base * Math.pow(0.92, state.level - 1)));
}

function spawnCol(board: number[][], preferred: number): number {
  const order = [preferred, COLUMN_COLS - 1 - preferred];
  for (let d = 1; d < COLUMN_COLS; d++) {
    const a = preferred - d;
    const b = preferred + d;
    if (a >= 0 && !order.includes(a)) order.push(a);
    if (b < COLUMN_COLS && !order.includes(b)) order.push(b);
  }
  for (const c of order) {
    if (c < 0 || c >= COLUMN_COLS) continue;
    let ok = true;
    for (let r = 0; r < COLUMN_PIECE_H; r++) {
      if (board[r][c] !== -1) {
        ok = false;
        break;
      }
    }
    if (ok) return c;
  }
  return -1;
}

function makePiece(rng: number, colors: number, col: number): { piece: PieceColumns; rng: number } {
  const cells: [number, number, number] = [0, 0, 0];
  let cur = rng;
  for (let i = 0; i < 3; i++) {
    const r = nextRandom(cur);
    cur = r.next;
    cells[i] = Math.floor(r.value * colors) % colors;
  }
  return { piece: { col, row: 0, cells }, rng: cur };
}

function canMoveDown(board: number[][], piece: PieceColumns): boolean {
  const below = piece.row + COLUMN_PIECE_H;
  if (below >= COLUMN_ROWS) return false;
  return board[below][piece.col] === -1;
}

/** 当前竖条直落到底会停在哪一行（最上方一格的行号）。 */
export function columnsHardDropRow(state: StateColumns): number {
  let row = state.piece.row;
  while (row + COLUMN_PIECE_H < COLUMN_ROWS && state.board[row + COLUMN_PIECE_H][state.piece.col] === -1) row++;
  return row;
}

export function createStateColumns(seed: number, config?: Partial<ConfigColumns>): StateColumns {
  const cfg = normalizeConfigColumns(config);
  const normalizedSeed = (seed >>> 0) || 1;
  const first = nextRandom(normalizedSeed);
  const col = spawnCol(emptyBoard(), Math.floor(COLUMN_COLS / 2) - 1);
  const made = makePiece(first.next, cfg.colors, Math.max(0, col));
  return {
    seed: normalizedSeed,
    rng: made.rng,
    board: emptyBoard(),
    piece: made.piece,
    score: 0,
    lines: 0,
    cleared: 0,
    level: 1,
    bestChain: 0,
    dropTimer: 0,
    status: 'playing',
    difficulty: cfg.difficulty,
    colors: cfg.colors,
  };
}

function lockPiece(state: StateColumns): ColumnsResult {
  const board = state.board.map((row) => row.slice());
  const { col, row, cells } = state.piece;
  const events: ColumnsEvent[] = [];
  for (let i = 0; i < COLUMN_PIECE_H; i++) {
    const rr = row + i;
    if (rr >= 0 && rr < COLUMN_ROWS) board[rr][col] = cells[i];
  }
  events.push({ type: 'land', col, row: row + COLUMN_PIECE_H - 1 });

  let score = state.score;
  let lines = state.lines;
  let cleared = state.cleared;
  let bestChain = state.bestChain;
  const prevLevel = state.level;
  let chain = 0;
  let guard = 0;

  for (;;) {
    const runs = findRuns(board, COLUMN_ROWS, COLUMN_COLS, sameColor, 3);
    if (runs.length === 0 || guard++ > 40) break;
    chain++;
    const cellsToClear = uniqueCells(runs.flatMap((run) => run.cells));
    const points = cellsToClear.length * COLUMN_CLEAR_POINTS * chain;
    for (const p of cellsToClear) board[p.r][p.c] = -1;
    score += points;
    lines += runs.length;
    cleared += cellsToClear.length;
    bestChain = Math.max(bestChain, chain);
    events.push({ type: 'clear', cells: cellsToClear, lines: runs.length, points, chain, score });
    const gravity = applyGravity(board, COLUMN_ROWS, COLUMN_COLS, isEmptyCell);
    for (let r = 0; r < COLUMN_ROWS; r++) board[r] = gravity.grid[r];
  }

  const level = 1 + Math.floor(lines / 8);
  if (level > prevLevel) events.push({ type: 'levelUp', level });

  const preferred = Math.floor(COLUMN_COLS / 2) - 1;
  const nextCol = spawnCol(board, Math.min(COLUMN_COLS - 1, Math.max(0, preferred)));
  if (nextCol < 0) {
    const overState: StateColumns = {
      ...state,
      board,
      score,
      lines,
      cleared,
      bestChain,
      level,
      dropTimer: 0,
      status: 'over',
    };
    events.push({ type: 'gameOver', score });
    return { state: overState, events };
  }

  const made = makePiece(state.rng, state.colors, nextCol);
  const nextState: StateColumns = {
    ...state,
    rng: made.rng,
    board,
    piece: made.piece,
    score,
    lines,
    cleared,
    bestChain,
    level,
    dropTimer: 0,
  };
  return { state: nextState, events };
}

export function dispatchColumns(state: StateColumns, cmd: ColumnsCommand): ColumnsResult {
  if (state.status !== 'playing') return { state, events: [] };
  const { piece, board } = state;

  if (cmd.type === 'left' || cmd.type === 'right') {
    const dir = cmd.type === 'left' ? -1 : 1;
    const nextCol = piece.col + dir;
    if (nextCol < 0 || nextCol >= COLUMN_COLS) return { state, events: [] };
    for (let i = 0; i < COLUMN_PIECE_H; i++) {
      const rr = piece.row + i;
      if (rr >= 0 && rr < COLUMN_ROWS && board[rr][nextCol] !== -1) return { state, events: [] };
    }
    return {
      state: { ...state, piece: { ...piece, col: nextCol } },
      events: [{ type: 'move', col: nextCol }],
    };
  }

  if (cmd.type === 'cycle') {
    const cells: [number, number, number] = [piece.cells[2], piece.cells[0], piece.cells[1]];
    return {
      state: { ...state, piece: { ...piece, cells } },
      events: [{ type: 'cycle', cells }],
    };
  }

  // hard drop
  const target = columnsHardDropRow(state);
  const rows = target - piece.row;
  const dropped: StateColumns = { ...state, piece: { ...piece, row: target } };
  const locked = lockPiece(dropped);
  const events: ColumnsEvent[] = rows > 0 ? [{ type: 'drop', rows }, ...locked.events] : locked.events;
  return { state: locked.state, events };
}

export function tickColumns(state: StateColumns, dtMs: number): ColumnsResult {
  if (state.status !== 'playing') return { state, events: [] };
  if (!Number.isFinite(dtMs) || dtMs <= 0) return { state, events: [] };
  const dt = Math.min(dtMs, 1000);
  let cur = state;
  let timer = cur.dropTimer + dt;
  const events: ColumnsEvent[] = [];
  let guard = 0;

  while (cur.status === 'playing' && guard++ < 80) {
    const interval = columnsDropInterval(cur);
    if (timer < interval) break;
    timer -= interval;
    if (canMoveDown(cur.board, cur.piece)) {
      cur = { ...cur, piece: { ...cur.piece, row: cur.piece.row + 1 } };
    } else {
      const locked = lockPiece(cur);
      cur = locked.state;
      events.push(...locked.events);
      timer = 0;
      break;
    }
  }

  if (cur.status === 'playing') {
    cur = { ...cur, dropTimer: Math.min(timer, columnsDropInterval(cur)) };
  } else if (cur.dropTimer !== 0) {
    cur = { ...cur, dropTimer: 0 };
  }
  return { state: cur, events };
}