/**
 * @games/kernel-triple — 三合一消除内核
 *
 * 6×6 / 7×7 满盘开局：点按 3 个及以上四邻接同阶物品，合成高一阶物品；
 * 每次合并只补入 1 个新物品，棋盘空间会逐步腾出。限定步数内达到目标分即过关。
 * 纯函数状态机，不依赖 DOM。
 */
import { connectedGroup, findGroups, type Pos } from '@games/match';

export const TRIPLE_MAX_TIER = 5;
export const TRIPLE_MIN_GROUP = 3;
export const TRIPLE_SPAWN_TIER = 1;
export const TRIPLE_MAX_SHUFFLE_TRIES = 60;

export type TripleSize = 6 | 7;
export type TripleGoal = 600 | 1000;
export type TripleStatus = 'playing' | 'done';

export interface ConfigTriple {
  size: TripleSize;
  goal: TripleGoal;
}

export const TRIPLE_SIZES: Record<TripleSize, { name: string; moves: number }> = {
  6: { name: '小巧棋盘', moves: 12 },
  7: { name: '宽敞棋盘', moves: 16 },
};

export const TRIPLE_GOALS: Record<TripleGoal, { name: string }> = {
  600: { name: '轻松目标' },
  1000: { name: '挑战目标' },
};

export interface StateTriple {
  seed: number;
  rng: number;
  size: TripleSize;
  goal: TripleGoal;
  /** 0 = 空位，1..5 = 物品阶数 */
  board: number[][];
  score: number;
  moves: number;
  maxMoves: number;
  bestTier: number;
  status: TripleStatus;
  cleared: boolean;
}

export type TripleEvent =
  | {
      type: 'merged';
      cells: Pos[];
      at: Pos;
      tier: number;
      mergedTier: number;
      count: number;
      points: number;
      score: number;
    }
  | { type: 'shuffled'; moves: number }
  | { type: 'won'; score: number; moves: number }
  | { type: 'over'; score: number; moves: number };

export interface TripleResult {
  state: StateTriple;
  events: TripleEvent[];
}

export function normalizeConfigTriple(raw?: { size?: unknown; goal?: unknown } | null): ConfigTriple {
  const s = typeof raw?.size === 'number' ? raw.size : Number(raw?.size);
  const size: TripleSize = s === 7 ? 7 : 6;
  const g = typeof raw?.goal === 'number' ? raw.goal : Number(raw?.goal);
  const goal: TripleGoal = g === 1000 ? 1000 : 600;
  return { size, goal };
}

function nextRandom(rng: number): { value: number; next: number } {
  const next = (Math.imul(rng >>> 0 || 1, 1664525) + 1013904223) >>> 0;
  return { value: next / 0x100000000, next };
}

function sameTier(a: number, b: number): boolean {
  return a > 0 && a === b;
}

/** 一次合并的得分公式（导出便于界面/测试共用）。 */
export function tripleMergePoints(count: number, tier: number): number {
  if (tier >= TRIPLE_MAX_TIER) return count * 80 + 120;
  const nextTier = tier + 1;
  const overflow = (count - 3) * 20;
  const tierBonus = nextTier >= 4 ? 30 : 0;
  const topBonus = nextTier === TRIPLE_MAX_TIER ? 20 : 0;
  return count * tier * 10 + overflow + tierBonus + topBonus;
}

/** 棋盘上所有可合并组（大小 >= 3）。 */
export function tripleGroups(board: number[][], size: number): Pos[][] {
  return findGroups(board, size, size, sameTier, TRIPLE_MIN_GROUP);
}

/** 取 (r,c) 所在的可合并组；不足 3 个返回空数组。 */
export function tripleGroupAt(state: Pick<StateTriple, 'board' | 'size'>, r: number, c: number): Pos[] {
  const { board, size } = state;
  if (r < 0 || r >= size || c < 0 || c >= size) return [];
  if (board[r][c] <= 0) return [];
  const group = connectedGroup(board, size, size, { r, c }, sameTier);
  return group.length >= TRIPLE_MIN_GROUP ? group : [];
}

/** 棋盘上最大的可合并组（同大小时取先扫描到的），没有则返回 null。 */
export function tripleBestGroup(state: Pick<StateTriple, 'board' | 'size'>): Pos[] | null {
  const groups = tripleGroups(state.board, state.size);
  if (groups.length === 0) return null;
  let best = groups[0];
  for (const g of groups) {
    if (g.length > best.length) best = g;
  }
  return best;
}

function generateBoard(size: number, rng: number): { board: number[][]; rng: number } {
  let cur = rng;
  for (let attempt = 0; attempt < 200; attempt++) {
    const board: number[][] = [];
    for (let r = 0; r < size; r++) {
      const row: number[] = [];
      for (let c = 0; c < size; c++) {
        const roll = nextRandom(cur);
        cur = roll.next;
        row.push(roll.value < 0.66 ? 1 : roll.value < 0.94 ? 2 : 3);
      }
      board.push(row);
    }
    if (tripleGroups(board, size).length > 0) return { board, rng: cur };
  }
  // 极端情况下保底放一组三连
  const board = Array.from({ length: size }, () => Array.from({ length: size }, () => 1));
  return { board, rng: cur };
}

export function createStateTriple(seed: number, config?: Partial<ConfigTriple>): StateTriple {
  const cfg = normalizeConfigTriple(config);
  const normalizedSeed = (seed >>> 0) || 1;
  const first = nextRandom(normalizedSeed);
  const gen = generateBoard(cfg.size, first.next);
  return {
    seed: normalizedSeed,
    rng: gen.rng,
    size: cfg.size,
    goal: cfg.goal,
    board: gen.board,
    score: 0,
    moves: 0,
    maxMoves: TRIPLE_SIZES[cfg.size].moves,
    bestTier: 1,
    status: 'playing',
    cleared: false,
  };
}

function spawnOne(board: number[][], size: number, rng: number, tier: number): number {
  const empties: Pos[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (board[r][c] <= 0) empties.push({ r, c });
    }
  }
  if (empties.length === 0) return rng;
  const roll = nextRandom(rng);
  const pick = empties[Math.floor(roll.value * empties.length) % empties.length];
  board[pick.r][pick.c] = tier;
  return roll.next;
}

function tryShuffle(board: number[][], size: number, rng: number): { board: number[][]; rng: number; ok: boolean } {
  const values: number[] = [];
  const slots: Pos[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (board[r][c] > 0) {
        values.push(board[r][c]);
        slots.push({ r, c });
      }
    }
  }
  let cur = rng;
  for (let attempt = 0; attempt < TRIPLE_MAX_SHUFFLE_TRIES; attempt++) {
    const pool = values.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const roll = nextRandom(cur);
      cur = roll.next;
      const j = Math.floor(roll.value * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    const cand = Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
    slots.forEach((p, i) => {
      cand[p.r][p.c] = pool[i];
    });
    if (tripleGroups(cand, size).length > 0) return { board: cand, rng: cur, ok: true };
  }
  // 确定性兜底：只要某一阶数量 >= 3，就把它摆成顶行三连，其余物品顺序填满剩余格子
  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let targetTier = -1;
  for (const [tier, n] of counts) {
    if (n >= TRIPLE_MIN_GROUP) {
      targetTier = tier;
      break;
    }
  }
  if (targetTier < 0 || size < TRIPLE_MIN_GROUP) return { board, rng: cur, ok: false };
  const cand = Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
  for (let c = 0; c < TRIPLE_MIN_GROUP; c++) cand[0][c] = targetTier;
  const rest = values.slice();
  let dropped = 0;
  for (let i = rest.length - 1; i >= 0 && dropped < TRIPLE_MIN_GROUP; i--) {
    if (rest[i] === targetTier) {
      rest.splice(i, 1);
      dropped++;
    }
  }
  let vi = 0;
  for (let r = 0; r < size && vi < rest.length; r++) {
    for (let c = 0; c < size && vi < rest.length; c++) {
      if (cand[r][c] !== 0) continue;
      cand[r][c] = rest[vi++];
    }
  }
  return { board: cand, rng: cur, ok: true };
}

export function dispatchTriple(state: StateTriple, action: { type: 'tap'; r: number; c: number } | { type: 'shuffle' }): TripleResult {
  if (state.status !== 'playing') return { state, events: [] };
  if (action.type !== 'tap') return { state, events: [] };

  const { r, c } = action;
  if (!Number.isInteger(r) || !Number.isInteger(c)) return { state, events: [] };
  const cells = tripleGroupAt(state, r, c);
  if (cells.length === 0) return { state, events: [] };

  const tier = state.board[r][c];
  const count = cells.length;
  const points = tripleMergePoints(count, tier);
  const board = state.board.map((row) => row.slice());
  for (const p of cells) board[p.r][p.c] = 0;
  const mergedTier = tier >= TRIPLE_MAX_TIER ? 0 : tier + 1;
  if (mergedTier > 0) board[r][c] = mergedTier;

  const score = state.score + points;
  const moves = state.moves + 1;
  const bestTier = Math.max(state.bestTier, mergedTier > 0 ? mergedTier : tier);
  const events: TripleEvent[] = [
    {
      type: 'merged',
      cells: cells.map((p) => ({ r: p.r, c: p.c })),
      at: { r, c },
      tier,
      mergedTier,
      count,
      points,
      score,
    },
  ];

  // 达到目标分：立即过关（棋盘保留合并后的结果）
  if (score >= state.goal) {
    events.push({ type: 'won', score, moves });
    return {
      state: { ...state, board, score, moves, bestTier, status: 'done', cleared: true },
      events,
    };
  }

  // 每次合并补入 1 个 1 阶新物品，让棋盘随步数腾出空间
  let rng = state.rng;
  rng = spawnOne(board, state.size, rng, TRIPLE_SPAWN_TIER);

  if (moves >= state.maxMoves) {
    events.push({ type: 'over', score, moves });
    return {
      state: { ...state, rng, board, score, moves, bestTier, status: 'done', cleared: false },
      events,
    };
  }

  // 无可用合并组时尝试重排；重排也找不到则本局结束
  if (tripleGroups(board, state.size).length === 0) {
    const sh = tryShuffle(board, state.size, rng);
    rng = sh.rng;
    if (!sh.ok) {
      events.push({ type: 'over', score, moves });
      return {
        state: { ...state, rng, board, score, moves, bestTier, status: 'done', cleared: false },
        events,
      };
    }
    for (let rr = 0; rr < state.size; rr++) {
      for (let cc = 0; cc < state.size; cc++) board[rr][cc] = sh.board[rr][cc];
    }
    events.push({ type: 'shuffled', moves });
  }

  return {
    state: { ...state, rng, board, score, moves, bestTier },
    events,
  };
}