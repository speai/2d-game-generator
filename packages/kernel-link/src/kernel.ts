import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import type { CommandLink, ConfigLink, EventLink, LinkPoint, LinkSize, LinkStatus, StateLink } from './types';

export const KERNEL_ID = 'grid-link';
export const KERNEL_VERSION = '1.0.0';

export const LINK_SIZES: Readonly<Record<LinkSize, { cols: number; rows: number; symbols: number }>> = {
  easy: { cols: 6, rows: 8, symbols: 8 },
  normal: { cols: 8, rows: 10, symbols: 10 },
  hard: { cols: 8, rows: 12, symbols: 12 },
};

export const MAX_TURNS = 2;
export const MAX_LIMIT_SEC = 600;

export interface NormalizedConfigLink {
  size: LinkSize;
  cols: number;
  rows: number;
  symbols: number;
  limitSec: number;
}

export function normalizeConfigLink(config: ConfigLink | undefined): NormalizedConfigLink {
  const size: LinkSize = config?.size === 'easy' || config?.size === 'hard' ? config.size : 'normal';
  const dims = LINK_SIZES[size];
  const rawLimit = Number(config?.limitSec);
  const limitSec = Number.isFinite(rawLimit) ? Math.min(MAX_LIMIT_SEC, Math.max(0, Math.round(rawLimit))) : 0;
  return { size, cols: dims.cols, rows: dims.rows, symbols: dims.symbols, limitSec };
}

/** Whether a padded coordinate is empty floor (outside the board is always free). */
function isFloor(board: readonly number[], rows: number, cols: number, pr: number, pc: number): boolean {
  if (pr < 0 || pc < 0 || pr >= rows + 2 || pc >= cols + 2) return false;
  if (pr === 0 || pc === 0 || pr === rows + 1 || pc === cols + 1) return true;
  return board[(pr - 1) * cols + (pc - 1)] === 0;
}

const DIRS: readonly LinkPoint[] = [
  { r: -1, c: 0 },
  { r: 1, c: 0 },
  { r: 0, c: -1 },
  { r: 0, c: 1 },
];

/**
 * Finds a path between two occupied cells with at most `maxTurns` turns (≤3 segments).
 * The path may travel through the 1-cell empty border around the board, like classic 连连看.
 * Returns padded-grid coordinates converted back to board coords (-1 .. rows/cols), or null.
 */
export function findLinkPath(
  board: readonly number[],
  rows: number,
  cols: number,
  a: number,
  b: number,
  maxTurns: number = MAX_TURNS,
): LinkPoint[] | null {
  if (!Number.isInteger(a) || !Number.isInteger(b) || a === b) return null;
  if (a < 0 || b < 0 || a >= rows * cols || b >= rows * cols) return null;
  const va = board[a];
  const vb = board[b];
  if (!va || !vb || va !== vb) return null;

  const W = cols + 2;
  const H = rows + 2;
  const sr = Math.floor(a / cols) + 1;
  const sc = (a % cols) + 1;
  const er = Math.floor(b / cols) + 1;
  const ec = (b % cols) + 1;
  const isEnd = (r: number, c: number): boolean => r === er && c === ec;

  interface Node {
    r: number;
    c: number;
    dir: number;
    turns: number;
    prev: Node | null;
  }
  const best = new Map<number, number>();
  const keyOf = (r: number, c: number, dir: number): number => ((r * W + c) * 4 + dir) | 0;
  // 0-1 BFS: turning costs 1, going straight costs 0.
  const queue: Node[] = [];
  for (let d = 0; d < 4; d++) {
    const nr = sr + (DIRS[d] as LinkPoint).r;
    const nc = sc + (DIRS[d] as LinkPoint).c;
    if (nr < 0 || nc < 0 || nr >= H || nc >= W) continue;
    if (!isEnd(nr, nc) && !isFloor(board, rows, cols, nr, nc)) continue;
    const node: Node = { r: nr, c: nc, dir: d, turns: 0, prev: null };
    const key = keyOf(nr, nc, d);
    if (!best.has(key) || (best.get(key) as number) > 0) {
      best.set(key, 0);
      queue.push(node);
    }
  }
  let found: Node | null = null;
  let qi = 0;
  while (qi < queue.length) {
    // Always expand the lowest-turn node first (small state space, linear scan is fine).
    let pick = qi;
    for (let i = qi + 1; i < queue.length; i++) {
      if ((queue[i] as Node).turns < (queue[pick] as Node).turns) pick = i;
    }
    const cur = queue[pick] as Node;
    queue[pick] = queue[qi] as Node;
    qi++;
    const curKey = keyOf(cur.r, cur.c, cur.dir);
    if ((best.get(curKey) ?? Infinity) < cur.turns) continue;
    if (isEnd(cur.r, cur.c)) {
      found = cur;
      break;
    }
    for (let d = 0; d < 4; d++) {
      // Never immediately reverse direction.
      if ((d === 0 && cur.dir === 1) || (d === 1 && cur.dir === 0) || (d === 2 && cur.dir === 3) || (d === 3 && cur.dir === 2)) continue;
      const turns = cur.turns + (d === cur.dir ? 0 : 1);
      if (turns > maxTurns) continue;
      const nr = cur.r + (DIRS[d] as LinkPoint).r;
      const nc = cur.c + (DIRS[d] as LinkPoint).c;
      if (nr < 0 || nc < 0 || nr >= H || nc >= W) continue;
      if (!isEnd(nr, nc) && !isFloor(board, rows, cols, nr, nc)) continue;
      const key = keyOf(nr, nc, d);
      const known = best.get(key);
      if (known !== undefined && known <= turns) continue;
      best.set(key, turns);
      queue.push({ r: nr, c: nc, dir: d, turns, prev: cur });
    }
  }
  if (!found) return null;
  const points: LinkPoint[] = [];
  let node: Node | null = found;
  while (node) {
    points.push({ r: node.r - 1, c: node.c - 1 });
    node = node.prev;
  }
  points.push({ r: sr - 1, c: sc - 1 });
  points.reverse();
  // Compress collinear runs so the result lists only start, corner and end points.
  const out: LinkPoint[] = [points[0] as LinkPoint];
  let lastDir = '';
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1] as LinkPoint;
    const cur = points[i] as LinkPoint;
    const dir = `${Math.sign(cur.r - prev.r)},${Math.sign(cur.c - prev.c)}`;
    if (i > 1 && dir === lastDir) out[out.length - 1] = cur;
    else {
      out.push(cur);
      lastDir = dir;
    }
  }
  return out;
}

/** First connectable pair in row-major order, or null when no move exists. */
export function findAvailablePair(board: readonly number[], rows: number, cols: number): { a: number; b: number; path: LinkPoint[] } | null {
  const bySymbol = new Map<number, number[]>();
  for (let i = 0; i < board.length; i++) {
    const v = board[i] as number;
    if (!v) continue;
    const list = bySymbol.get(v);
    if (list) list.push(i);
    else bySymbol.set(v, [i]);
  }
  for (const cells of bySymbol.values()) {
    for (let i = 0; i < cells.length; i++) {
      for (let j = i + 1; j < cells.length; j++) {
        const path = findLinkPath(board, rows, cols, cells[i] as number, cells[j] as number);
        if (path) return { a: cells[i] as number, b: cells[j] as number, path };
      }
    }
  }
  return null;
}

function shuffleValues(values: number[], rng: Rng): number[] {
  return rng.shuffle(values);
}

/** Rearranges the remaining tiles in place until at least one legal move exists. */
function reshuffle(board: readonly number[], rows: number, cols: number, rng: Rng): number[] {
  const slots: number[] = [];
  const values: number[] = [];
  for (let i = 0; i < board.length; i++) {
    if (board[i]) {
      slots.push(i);
      values.push(board[i] as number);
    }
  }
  if (slots.length < 2) return board.slice();
  let next = board.slice();
  for (let attempt = 0; attempt < 40; attempt++) {
    const mixed = shuffleValues(values, rng);
    next = board.slice();
    for (let k = 0; k < slots.length; k++) next[slots[k] as number] = mixed[k] as number;
    if (findAvailablePair(next, rows, cols)) return next;
  }
  // Deterministic repair: put two identical tiles into adjacent slots.
  const posByVal = new Map<number, number[]>();
  for (const slot of slots) {
    const v = next[slot] as number;
    const list = posByVal.get(v);
    if (list) list.push(slot);
    else posByVal.set(v, [slot]);
  }
  for (const positions of posByVal.values()) {
    if (positions.length < 2) continue;
    const p0 = positions[0] as number;
    const p1 = positions[1] as number;
    const neighbors = [p0 - 1, p0 + 1, p0 - cols, p0 + cols];
    for (const nb of neighbors) {
      if (nb < 0 || nb >= next.length) continue;
      if ((p0 % cols === 0 && nb === p0 - 1) || (p0 % cols === cols - 1 && nb === p0 + 1)) continue;
      if (!next[nb]) continue;
      const tmp = next[nb] as number;
      next[nb] = next[p1] as number;
      next[p1] = tmp;
      return next;
    }
  }
  return next;
}

function buildBoard(rows: number, cols: number, symbols: number, rng: Rng): number[] {
  const cells = rows * cols;
  const pairs = cells / 2;
  const values: number[] = [];
  for (let p = 0; p < pairs; p++) {
    const id = (p % symbols) + 1;
    values.push(id, id);
  }
  let board = shuffleValues(values, rng);
  for (let attempt = 0; attempt < 40; attempt++) {
    if (findAvailablePair(board, rows, cols)) return board;
    board = shuffleValues(values, rng);
  }
  // Force an adjacent matching pair at indices 0 and 1.
  const first = board[0] as number;
  const j = board.findIndex((v, i) => i > 1 && v === first);
  if (j > 1) {
    const tmp = board[1] as number;
    board[1] = board[j] as number;
    board[j] = tmp;
  }
  return board;
}

function createInitialState(seed: number, config: ConfigLink = {}): StateLink {
  const cfg = normalizeConfigLink(config);
  const rng = new Rng(seed);
  const board = buildBoard(cfg.rows, cfg.cols, cfg.symbols, rng);
  return {
    size: cfg.size,
    cols: cfg.cols,
    rows: cfg.rows,
    limitSec: cfg.limitSec,
    board,
    selected: -1,
    pairsLeft: board.length / 2,
    matched: 0,
    shuffles: 0,
    status: 'playing',
    rngState: rng.state,
  };
}

function dispatch(state: StateLink, command: CommandLink): StepResult<StateLink, EventLink> {
  if (command.type === 'timeout') {
    if (state.status !== 'playing' || state.limitSec <= 0) return { state, events: [{ type: 'invalid' }] };
    return { state: { ...state, status: 'lost', selected: -1 }, events: [{ type: 'timeout' }] };
  }

  if (command.type === 'hint') {
    if (state.status !== 'playing') return { state, events: [{ type: 'invalid' }] };
    const pair = findAvailablePair(state.board, state.rows, state.cols);
    if (!pair) return { state, events: [{ type: 'invalid' }] };
    return { state, events: [{ type: 'hint', a: pair.a, b: pair.b, path: pair.path }] };
  }

  if (command.type === 'shuffle') {
    if (state.status !== 'playing') return { state, events: [{ type: 'invalid' }] };
    const rng = new Rng(state.rngState);
    const board = reshuffle(state.board, state.rows, state.cols, rng);
    return {
      state: { ...state, board, selected: -1, shuffles: state.shuffles + 1, rngState: rng.state },
      events: [{ type: 'shuffle', auto: false }],
    };
  }

  // select
  if (state.status !== 'playing') return { state, events: [{ type: 'invalid' }] };
  const index = command.index;
  if (!Number.isInteger(index) || index < 0 || index >= state.board.length) return { state, events: [{ type: 'invalid' }] };
  const symbol = state.board[index] as number;
  if (!symbol) return { state, events: [{ type: 'invalid' }] };

  if (state.selected === index) {
    return { state: { ...state, selected: -1 }, events: [{ type: 'deselect' }] };
  }
  if (state.selected < 0) {
    return { state: { ...state, selected: index }, events: [{ type: 'select', index, symbol }] };
  }

  const first = state.selected;
  const firstSymbol = state.board[first] as number;
  if (firstSymbol !== symbol) {
    return { state: { ...state, selected: index }, events: [{ type: 'mismatch', a: first, b: index, reason: 'symbol' }] };
  }
  const path = findLinkPath(state.board, state.rows, state.cols, first, index);
  if (!path) {
    return { state: { ...state, selected: index }, events: [{ type: 'mismatch', a: first, b: index, reason: 'blocked' }] };
  }

  const board = state.board.slice();
  board[first] = 0;
  board[index] = 0;
  const matched = state.matched + 1;
  const pairsLeft = state.pairsLeft - 1;
  const events: EventLink[] = [{ type: 'match', a: first, b: index, symbol, path }];
  let next: StateLink;
  if (pairsLeft <= 0) {
    events.push({ type: 'win' });
    const status: LinkStatus = 'won';
    next = { ...state, board, selected: -1, matched, pairsLeft: 0, status };
    return { state: next, events };
  }
  let finalBoard = board;
  let rngState = state.rngState;
  let shuffles = state.shuffles;
  if (!findAvailablePair(finalBoard, state.rows, state.cols)) {
    const rng = new Rng(rngState);
    finalBoard = reshuffle(finalBoard, state.rows, state.cols, rng);
    rngState = rng.state;
    shuffles += 1;
    events.push({ type: 'shuffle', auto: true });
  }
  next = { ...state, board: finalBoard, selected: -1, matched, pairsLeft, shuffles, rngState };
  return { state: next, events };
}

function checksum(state: StateLink): string {
  return fnv1a(
    JSON.stringify({
      size: state.size,
      cols: state.cols,
      rows: state.rows,
      limitSec: state.limitSec,
      board: state.board.join(','),
      selected: state.selected,
      pairsLeft: state.pairsLeft,
      matched: state.matched,
      shuffles: state.shuffles,
      status: state.status,
      rngState: state.rngState,
    }),
  );
}

export const kernelLink: GameKernel<StateLink, CommandLink, EventLink, ConfigLink> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'turn-based',
  createInitialState,
  dispatch,
  isTerminal: (state) => state.status !== 'playing',
  score: (state) => state.matched * 100,
  checksum,
};