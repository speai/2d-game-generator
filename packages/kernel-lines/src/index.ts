/**
 * @games/kernel-lines — 连线方块内核
 *
 * 8×8 / 9×9 棋盘：每回合在空格落下一颗当前颜色的方块，
 * 若经过该格在横 / 竖 / 两条斜线任一方向形成 5+ 同色连线，则整条（及同时成形的多条）消除计分。
 * 连续回合都能消除会累积连击倍率。关卡模式达到目标线数过关；棋盘填满即结束。
 * 纯函数状态机，不依赖 DOM。
 */
import { lineRun, shuffledBag, uniqueCells, type Pos } from '@games/match';

export const LINE_COLORS = 4;
export const LINE_MIN_RUN = 5;
export const LINE_LEVEL_TARGET = 3;

export const LINE_BASE_POINTS = 10;

export type LineSize = 8 | 9;
export type LineMode = 'level' | 'endless';
export type LineStatus = 'playing' | 'done';

export interface ConfigLines {
  size: LineSize;
  mode: LineMode;
}

export const LINE_SIZES: Record<LineSize, { name: string }> = {
  8: { name: '8×8 紧凑棋盘' },
  9: { name: '9×9 经典棋盘' },
};

export const LINE_MODES: Record<LineMode, { name: string }> = {
  level: { name: '闯关' },
  endless: { name: '无尽' },
};

export interface StateLines {
  seed: number;
  rng: number;
  size: LineSize;
  mode: LineMode;
  /** 0 = 空位，1..4 = 颜色编号 */
  board: number[][];
  bag: number[];
  current: number;
  next: number;
  score: number;
  lines: number;
  cleared: number;
  chain: number;
  bestChain: number;
  moves: number;
  targetLines: number;
  status: LineStatus;
  clearedLevel: boolean;
}

export type LinesEvent =
  | { type: 'place'; r: number; c: number; color: number }
  | { type: 'clear'; cells: Pos[]; lines: number; points: number; chain: number; score: number }
  | { type: 'won'; score: number; lines: number }
  | { type: 'over'; score: number; lines: number };

export interface LinesResult {
  state: StateLines;
  events: LinesEvent[];
}

export const LINE_DIRS: readonly { dr: number; dc: number }[] = [
  { dr: 0, dc: 1 },
  { dr: 1, dc: 0 },
  { dr: 1, dc: 1 },
  { dr: 1, dc: -1 },
];

export function normalizeConfigLines(raw?: { size?: unknown; mode?: unknown } | null): ConfigLines {
  const s = typeof raw?.size === 'number' ? raw.size : Number(raw?.size);
  const size: LineSize = s === 8 ? 8 : 9;
  const mode: LineMode = raw?.mode === 'endless' ? 'endless' : 'level';
  return { size, mode };
}

function nextRandom(rng: number): { value: number; next: number } {
  const next = (Math.imul(rng >>> 0 || 1, 1664525) + 1013904223) >>> 0;
  return { value: next / 0x100000000, next };
}

function colorsPool(): number[] {
  return Array.from({ length: LINE_COLORS }, (_, i) => i + 1);
}

function takeColor(rng: number, bag: number[]): { color: number; rng: number; bag: number[] } {
  let curRng = rng;
  let curBag = bag;
  if (curBag.length === 0) {
    const r = nextRandom(curRng);
    curRng = r.next;
    curBag = shuffledBag(colorsPool(), curRng);
  }
  const nextBag = curBag.slice();
  const color = nextBag.pop() as number;
  return { color, rng: curRng, bag: nextBag };
}

export function createStateLines(seed: number, config?: Partial<ConfigLines>): StateLines {
  const cfg = normalizeConfigLines(config);
  const normalizedSeed = (seed >>> 0) || 1;
  const first = nextRandom(normalizedSeed);
  const a = takeColor(first.next, []);
  const b = takeColor(a.rng, a.bag);
  return {
    seed: normalizedSeed,
    rng: b.rng,
    size: cfg.size,
    mode: cfg.mode,
    board: Array.from({ length: cfg.size }, () => Array.from({ length: cfg.size }, () => 0)),
    bag: b.bag,
    current: a.color,
    next: b.color,
    score: 0,
    lines: 0,
    cleared: 0,
    chain: 0,
    bestChain: 0,
    moves: 0,
    targetLines: cfg.mode === 'level' ? LINE_LEVEL_TARGET : 0,
    status: 'playing',
    clearedLevel: false,
  };
}

/** 在给定棋盘上，若 (r,c) 落下 color，四条线中 >= minRun 的连线与合并后的格子。 */
export function lineRunsAt(
  board: number[][],
  size: number,
  r: number,
  c: number,
  color: number,
  minRun = LINE_MIN_RUN,
): { cells: Pos[]; lines: number; maxLen: number } {
  if (r < 0 || r >= size || c < 0 || c >= size) return { cells: [], lines: 0, maxLen: 0 };
  if (board[r][c] !== 0 && board[r][c] !== color) return { cells: [], lines: 0, maxLen: 0 };
  const probe = board.map((row) => row.slice());
  probe[r][c] = color;
  const same = (a: number, b: number): boolean => a > 0 && a === b;
  const all: Pos[] = [];
  let lines = 0;
  let maxLen = 0;
  for (const d of LINE_DIRS) {
    const run = lineRun(probe, size, size, r, c, same, d.dr, d.dc);
    if (run.length >= minRun) {
      lines++;
      maxLen = Math.max(maxLen, run.length);
      all.push(...run);
    }
  }
  return { cells: uniqueCells(all), lines, maxLen };
}

export function lineBoardFull(board: number[][]): boolean {
  return board.every((row) => row.every((v) => v > 0));
}

export function dispatchLines(
  state: StateLines,
  action: { type: 'place'; r: number; c: number },
): LinesResult {
  if (state.status !== 'playing') return { state, events: [] };
  if (action.type !== 'place') return { state, events: [] };
  const { r, c } = action;
  if (!Number.isInteger(r) || !Number.isInteger(c)) return { state, events: [] };
  const { size, board, current } = state;
  if (r < 0 || r >= size || c < 0 || c >= size) return { state, events: [] };
  if (board[r][c] !== 0) return { state, events: [] };

  const nextBoard = board.map((row) => row.slice());
  nextBoard[r][c] = current;
  const events: LinesEvent[] = [{ type: 'place', r, c, color: current }];

  const hit = lineRunsAt(board, size, r, c, current);
  let lines = state.lines;
  let cleared = state.cleared;
  let chain = 0;
  let bestChain = state.bestChain;
  let score = state.score;
  let moves = state.moves + 1;

  if (hit.lines > 0) {
    chain = state.chain + 1;
    bestChain = Math.max(bestChain, chain);
    const points = hit.cells.length * LINE_BASE_POINTS * chain;
    score += points;
    lines += hit.lines;
    cleared += hit.cells.length;
    for (const p of hit.cells) nextBoard[p.r][p.c] = 0;
    events.push({
      type: 'clear',
      cells: hit.cells,
      lines: hit.lines,
      points,
      chain,
      score,
    });
  }

  const baseState: StateLines = {
    ...state,
    board: nextBoard,
    score,
    lines,
    cleared,
    chain,
    bestChain,
    moves,
  };

  if (state.mode === 'level' && lines >= state.targetLines) {
    events.push({ type: 'won', score, lines });
    return { state: { ...baseState, status: 'done', clearedLevel: true }, events };
  }

  if (lineBoardFull(nextBoard)) {
    events.push({ type: 'over', score, lines });
    return { state: { ...baseState, status: 'done', clearedLevel: false }, events };
  }

  // 轮换颜色预览
  const cur = state.next;
  const drawn = takeColor(state.rng, state.bag);
  const finalState: StateLines = {
    ...baseState,
    rng: drawn.rng,
    bag: drawn.bag,
    current: cur,
    next: drawn.color,
  };
  return { state: finalState, events };
}