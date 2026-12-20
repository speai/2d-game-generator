/**
 * @games/kernel-dots — 划线消除（一笔连接同色点并铺满棋盘）
 *
 * 纯函数状态机：同色一对圆点，从一端起笔经过空白格连到另一端即闭合该色路径；
 * 所有路径填满整个棋盘即过关。每起笔一次消耗一步，步数耗尽即结束。
 */
import { orthoAdjacent, orthoNeighbors, type OrthoPos } from '@games/space';

export type DotsSize = 5 | 6;
export type DotsMoves = 3 | 4 | 5;

export interface DotsConfig {
  size: DotsSize;
  moves: DotsMoves;
}

export interface DotsPair {
  color: number;
  a: OrthoPos;
  b: OrthoPos;
  /** 设计解路径（从 a 到 b），用于提示与单测校验 */
  path: OrthoPos[];
}

export interface StateDots {
  seed: number;
  gridSize: DotsSize;
  moves: DotsMoves;
  pairs: DotsPair[];
  pairsTotal: number;
  /** 已闭合路径，按颜色字符串索引 */
  paths: Record<string, OrthoPos[]>;
  donePairs: number;
  activeColor: number;
  active: OrthoPos[];
  movesLeft: number;
  maxMoves: number;
  movesUsed: number;
  filled: number;
  hints: number;
  hintColor: number;
  hintPath: OrthoPos[];
  score: number;
  status: 'playing' | 'done' | 'over';
  lastEvent: string;
  lastColor: number;
  lastFilled: number;
  lastScore: number;
}

export type DotsAction =
  | { type: 'start'; r: number; c: number }
  | { type: 'extend'; r: number; c: number }
  | { type: 'end' }
  | { type: 'hint' }
  | { type: 'clear'; color: number }
  | { type: 'reset' };

export interface DotsResult {
  state: StateDots;
  events: string[];
}

export function normalizeConfigDots(input?: Partial<Record<string, unknown>>): DotsConfig {
  const rawSize = Number(input?.size);
  const rawMoves = Number(input?.moves);
  const size: DotsSize = rawSize === 6 ? 6 : 5;
  const moves: DotsMoves = rawMoves === 3 || rawMoves === 5 ? rawMoves : 4;
  return { size, moves };
}

function nextRng(seed: number): () => number {
  let s = (Math.floor(Math.abs(seed)) % 0xffffffff) >>> 0;
  if (s === 0) s = 0x9e3779b9;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function samePos(a: OrthoPos, b: OrthoPos): boolean {
  return a.r === b.r && a.c === b.c;
}

/** 生成一条铺满 size×size 棋盘的哈密顿蛇形路径，并用种子做旋转/翻转变化。 */
function snakePath(size: number, rng: () => number): OrthoPos[] {
  const transpose = rng() < 0.5;
  const flipR = rng() < 0.5;
  const flipC = rng() < 0.5;
  const base: OrthoPos[] = [];
  for (let r = 0; r < size; r++) {
    for (let k = 0; k < size; k++) {
      const c = r % 2 === 0 ? k : size - 1 - k;
      base.push({ r, c });
    }
  }
  return base.map((p) => {
    let r = transpose ? p.c : p.r;
    let c = transpose ? p.r : p.c;
    if (flipR) r = size - 1 - r;
    if (flipC) c = size - 1 - c;
    return { r, c };
  });
}

function buildState(seed: number, config: DotsConfig): StateDots {
  const { size, moves } = config;
  const rng = nextRng(seed);
  const pairsTotal = size === 5 ? 3 : 4;
  const total = size * size;
  const order = snakePath(size, rng);
  const pairs: DotsPair[] = [];
  let cursor = 0;
  for (let k = 0; k < pairsTotal; k++) {
    const remainingPairs = pairsTotal - k;
    const remainingCells = total - cursor;
    const len = Math.floor(remainingCells / remainingPairs);
    const path = order.slice(cursor, cursor + len);
    cursor += len;
    pairs.push({
      color: k + 1,
      a: path[0],
      b: path[path.length - 1],
      path,
    });
  }
  const maxMoves = pairsTotal + (moves - 3);
  return {
    seed,
    gridSize: size,
    moves,
    pairs,
    pairsTotal,
    paths: {},
    donePairs: 0,
    activeColor: 0,
    active: [],
    movesLeft: maxMoves,
    maxMoves,
    movesUsed: 0,
    filled: 0,
    hints: 0,
    hintColor: 0,
    hintPath: [],
    score: 0,
    status: 'playing',
    lastEvent: 'start',
    lastColor: 0,
    lastFilled: 0,
    lastScore: 0,
  };
}

export function createStateDots(seed: number, config?: Partial<DotsConfig>): StateDots {
  return buildState(Math.floor(seed) || 1, normalizeConfigDots(config));
}

export function dotsConfig(state: StateDots): DotsConfig {
  return { size: state.gridSize, moves: state.moves };
}

function pairAt(state: StateDots, r: number, c: number): DotsPair | null {
  for (const pair of state.pairs) {
    if (samePos(pair.a, { r, c }) || samePos(pair.b, { r, c })) return pair;
  }
  return null;
}

function occupiedByOther(state: StateDots, r: number, c: number, exceptColor = 0): boolean {
  for (const [key, path] of Object.entries(state.paths)) {
    if (Number(key) === exceptColor) continue;
    if (path.some((p) => p.r === r && p.c === c)) return true;
  }
  return false;
}

export function dotsCellOwner(state: StateDots, r: number, c: number): number {
  for (const [key, path] of Object.entries(state.paths)) {
    if (path.some((p) => p.r === r && p.c === c)) return Number(key);
  }
  return 0;
}

function withPatch(state: StateDots, patch: Partial<StateDots>, event: string, events: string[] = [event]): DotsResult {
  return { state: { ...state, ...patch, lastEvent: event }, events };
}

function blocked(state: StateDots): DotsResult {
  return withPatch(state, {}, 'blocked');
}

function finishOrCheck(state: StateDots, patch: Partial<StateDots>, events: string[]): DotsResult {
  const next: StateDots = { ...state, ...patch };
  if (next.donePairs === next.pairsTotal && next.filled === next.gridSize * next.gridSize) {
    const bonus = next.movesLeft * 50;
    const finalScore = next.score + bonus;
    return withPatch(next, { status: 'done', activeColor: 0, active: [], lastScore: finalScore, score: finalScore }, 'win', [...events, 'win']);
  }
  if (next.movesLeft <= 0) {
    return withPatch(next, { status: 'over', activeColor: 0, active: [] }, 'over', [...events, 'over']);
  }
  return withPatch(next, {}, events[events.length - 1] ?? 'complete', events);
}

function startAt(state: StateDots, r: number, c: number): DotsResult {
  if (state.status !== 'playing') return blocked(state);
  if (state.activeColor > 0) return blocked(state);
  if (state.movesLeft <= 0) return blocked(state);
  const pair = pairAt(state, r, c);
  if (!pair) return blocked(state);
  if (state.paths[String(pair.color)]) return blocked(state);
  // 必须从该色的端点起笔
  if (!samePos(pair.a, { r, c }) && !samePos(pair.b, { r, c })) return blocked(state);
  return withPatch(
    state,
    {
      activeColor: pair.color,
      active: [{ r, c }],
      movesLeft: state.movesLeft - 1,
      movesUsed: state.movesUsed + 1,
      lastColor: pair.color,
    },
    'start',
  );
}

function extendTo(state: StateDots, r: number, c: number): DotsResult {
  if (state.status !== 'playing' || state.activeColor <= 0) return blocked(state);
  const active = state.active;
  const last = active[active.length - 1];
  const next = { r, c };
  if (r < 0 || r >= state.gridSize || c < 0 || c >= state.gridSize) return blocked(state);
  if (!orthoAdjacent(last, next)) return blocked(state);
  if (active.some((p) => samePos(p, next))) return blocked(state);
  if (occupiedByOther(state, r, c, state.activeColor)) return blocked(state);
  const pair = state.pairs.find((p) => p.color === state.activeColor);
  if (!pair) return blocked(state);
  const otherEnd = samePos(pair.a, active[0]) ? pair.b : pair.a;
  if (samePos(otherEnd, next)) {
    const path = [...active, next];
    const reward = 100 + path.length * 10;
    const nextScore = state.score + reward;
    const paths = { ...state.paths, [String(state.activeColor)]: path };
    const filled = state.filled + path.length;
    const donePairs = state.donePairs + 1;
    return finishOrCheck(
      state,
      {
        paths,
        filled,
        donePairs,
        activeColor: 0,
        active: [],
        hintColor: 0,
        hintPath: [],
        score: nextScore,
        lastColor: pair.color,
        lastFilled: path.length,
        lastScore: reward,
      },
      ['complete'],
    );
  }
  // 其他颜色的圆点既是可通行的空格之外的“墙”，也不能穿过
  const dot = pairAt(state, r, c);
  if (dot) return blocked(state);
  return withPatch(state, { active: [...active, next] }, 'extend');
}

function endStroke(state: StateDots): DotsResult {
  if (state.activeColor <= 0) return { state: { ...state, lastEvent: 'end' }, events: ['end'] };
  const patch = { activeColor: 0, active: [] };
  if (state.movesLeft <= 0) {
    return withPatch(state, { ...patch, status: 'over' }, 'over', ['end', 'over']);
  }
  return withPatch(state, patch, 'end', ['end']);
}

export function dotsHintOf(state: StateDots): DotsPair | null {
  for (const pair of state.pairs) {
    if (!state.paths[String(pair.color)]) return pair;
  }
  return null;
}

export function dispatchDots(state: StateDots, action: DotsAction): DotsResult {
  switch (action.type) {
    case 'start':
      return startAt(state, action.r, action.c);
    case 'extend':
      return extendTo(state, action.r, action.c);
    case 'end':
      return endStroke(state);
    case 'hint': {
      if (state.status !== 'playing') return blocked(state);
      const pair = dotsHintOf(state);
      if (!pair) return blocked(state);
      return withPatch(
        state,
        { hints: state.hints + 1, hintColor: pair.color, hintPath: pair.path.map((p) => ({ r: p.r, c: p.c })) },
        'hint',
      );
    }
    case 'clear': {
      if (state.status !== 'playing') return blocked(state);
      const key = String(action.color);
      const path = state.paths[key];
      if (!path) return blocked(state);
      const paths = { ...state.paths };
      delete paths[key];
      return withPatch(
        state,
        {
          paths,
          filled: state.filled - path.length,
          donePairs: state.donePairs - 1,
          activeColor: state.activeColor === action.color ? 0 : state.activeColor,
          active: state.activeColor === action.color ? [] : state.active,
          lastColor: action.color,
          lastFilled: path.length,
        },
        'clear',
      );
    }
    case 'reset':
      return { state: buildState(state.seed, dotsConfig(state)), events: ['reset'] };
    default:
      return blocked(state);
  }
}

/** 当前激活路径的最后一个格子可扩展到的合法邻格（不含目标终点）。 */
export function dotsMovesFromActive(state: StateDots): OrthoPos[] {
  if (state.activeColor <= 0 || !state.active.length) return [];
  const last = state.active[state.active.length - 1];
  const pair = state.pairs.find((p) => p.color === state.activeColor);
  const out: OrthoPos[] = [];
  for (const n of orthoNeighbors(last, state.gridSize, state.gridSize)) {
    if (state.active.some((p) => samePos(p, n))) continue;
    if (occupiedByOther(state, n.r, n.c, state.activeColor)) continue;
    const dot = pairAt(state, n.r, n.c);
    if (dot && (!pair || dot.color !== pair.color)) continue;
    out.push(n);
  }
  return out;
}