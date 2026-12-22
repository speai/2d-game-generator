/**
 * @games/kernel-merge-rush — 合成限时挑战内核
 *
 * 4×4 棋盘上点选两个同级甜点合成升级；限时内尽可能多地完成订单，
 * 订单自动交付并奖励少量时间，时间归零结算。纯函数状态机，随机只走 Rng。
 */
import { Rng } from '@games/core';
import {
  MERGE_CHAINS,
  canMerge,
  consumeOrder,
  countTiers,
  isOrderComplete,
  mergePoints,
  rollOrder,
  type MergeOrder,
} from '@games/merge';

export type MergeRushDuration = 30 | 60 | 90;
export type MergeRushDifficulty = 'easy' | 'normal' | 'hard';

export interface ConfigMergeRush {
  duration: MergeRushDuration;
  difficulty: MergeRushDifficulty;
}

export interface RushDifficultySpec {
  name: string;
  spawnMs: number;
  /** 最开始的订单最高阶级（仍受 ordersDone 缩放限制） */
  startOrderTier: number;
  maxOrderTier: number;
  maxKinds: number;
  maxCount: number;
  rewardBase: number;
  bonusScale: number;
  /** 订单阶级增长步长：每完成 N 单提高 1 阶 */
  tierEvery: number;
  startTiles: readonly number[];
  /** 生成新块时出现 1 阶物品的概率 */
  tierOneChance: number;
}

export const MERGE_RUSH_ROWS = 4;
export const MERGE_RUSH_COLS = 4;
export const MERGE_RUSH_CHAIN_ID = 'bakery' as const;

export const MERGE_RUSH_DURATIONS: Record<MergeRushDuration, { name: string; ms: number }> = {
  30: { name: '30 秒冲刺', ms: 30000 },
  60: { name: '60 秒标准', ms: 60000 },
  90: { name: '90 秒长局', ms: 90000 },
};

export const MERGE_RUSH_DIFFICULTIES: Record<MergeRushDifficulty, RushDifficultySpec> = {
  easy: {
    name: '轻松',
    spawnMs: 1500,
    startOrderTier: 1,
    maxOrderTier: 2,
    maxKinds: 1,
    maxCount: 1,
    rewardBase: 18,
    bonusScale: 1.25,
    tierEvery: 3,
    startTiles: [0, 0, 1, 0, 0, 1, 0, 0],
    tierOneChance: 0,
  },
  normal: {
    name: '标准',
    spawnMs: 1150,
    startOrderTier: 1,
    maxOrderTier: 3,
    maxKinds: 2,
    maxCount: 1,
    rewardBase: 22,
    bonusScale: 1,
    tierEvery: 3,
    startTiles: [0, 0, 1, 0, 1, 0, 1, 0, 0, 1],
    tierOneChance: 0.08,
  },
  hard: {
    name: '高手',
    spawnMs: 850,
    startOrderTier: 2,
    maxOrderTier: 4,
    maxKinds: 2,
    maxCount: 2,
    rewardBase: 26,
    bonusScale: 0.75,
    tierEvery: 3,
    startTiles: [0, 1, 0, 1, 0, 2, 1, 0, 1, 0, 1, 0],
    tierOneChance: 0.22,
  },
};

export function normalizeConfigMergeRush(raw?: { duration?: unknown; difficulty?: unknown } | null): ConfigMergeRush {
  const d = typeof raw?.duration === 'number' ? raw.duration : Number(raw?.duration);
  const duration: MergeRushDuration = d === 30 || d === 90 ? d : 60;
  const difficulty: MergeRushDifficulty =
    raw?.difficulty === 'easy' || raw?.difficulty === 'hard' ? raw.difficulty : raw?.difficulty === 'normal' ? 'normal' : 'normal';
  return { duration, difficulty };
}

/** 当前难度下、完成 `ordersDone` 单之后新订单允许的最高阶级。 */
export function mergeRushOrderMaxTier(difficulty: MergeRushDifficulty, ordersDone: number): number {
  const spec = MERGE_RUSH_DIFFICULTIES[difficulty];
  const growth = Math.max(0, Math.floor(Math.max(0, ordersDone) / spec.tierEvery));
  return Math.min(spec.maxOrderTier, spec.startOrderTier + growth);
}

export interface StateMergeRush {
  seed: number;
  config: ConfigMergeRush;
  rows: number;
  cols: number;
  cells: (number | null)[];
  timeLeftMs: number;
  durationMs: number;
  spawnMs: number;
  spawnProgressMs: number;
  score: number;
  merges: number;
  ordersDone: number;
  streak: number;
  maxTier: number;
  order: MergeOrder;
  orderSeq: number;
  selected: number;
  rngState: number;
  elapsedMs: number;
  status: 'playing' | 'over';
}

export type MergeRushEvent =
  | { type: 'select'; index: number }
  | { type: 'deselect' }
  | { type: 'move'; from: number; to: number; tier: number }
  | { type: 'merge'; from: number; to: number; tier: number; newTier: number; points: number; score: number }
  | {
      type: 'deliver';
      orderId: number;
      reward: number;
      points: number;
      streak: number;
      ordersDone: number;
      bonusMs: number;
      timeLeftMs: number;
      nextOrder: MergeOrder;
    }
  | { type: 'spawn'; index: number; tier: number }
  | { type: 'over'; score: number; ordersDone: number; maxTier: number; merges: number };

export interface MergeRushResult {
  state: StateMergeRush;
  events: MergeRushEvent[];
}

export type MergeRushCommand = { type: 'tap'; index: number } | { type: 'deselect' } | { type: 'deliver' };

function emptyIndexes(cells: readonly (number | null)[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < cells.length; i++) if (cells[i] === null) out.push(i);
  return out;
}

function rollRushOrder(
  rng: Rng,
  seq: number,
  difficulty: MergeRushDifficulty,
  ordersDone: number,
  maxTierOverride?: number,
): MergeOrder {
  const spec = MERGE_RUSH_DIFFICULTIES[difficulty];
  return rollOrder(MERGE_CHAINS[MERGE_RUSH_CHAIN_ID], rng, {
    id: seq,
    minTier: 1,
    maxTier: maxTierOverride ?? mergeRushOrderMaxTier(difficulty, ordersDone),
    maxKinds: spec.maxKinds,
    maxCount: spec.maxCount,
    rewardBase: spec.rewardBase,
  });
}

export function mergeRushCounts(state: Pick<StateMergeRush, 'cells'>): number[] {
  return countTiers(MERGE_CHAINS[MERGE_RUSH_CHAIN_ID], state.cells);
}

/**
 * 自动交付所有已满足的订单（去尾格消耗）。最多循环 8 次，防止极端连锁。
 * 纯内部 helper：返回新 state 与事件，不修改入参。
 */
function resolveOrders(state: StateMergeRush, events: MergeRushEvent[]): StateMergeRush {
  let cur = state;
  for (let guard = 0; guard < 8; guard++) {
    const counts = countTiers(MERGE_CHAINS[MERGE_RUSH_CHAIN_ID], cur.cells);
    if (!isOrderComplete(cur.order, counts)) break;
    const remaining = consumeOrder(cur.order, counts);
    if (!remaining) break;
    const need = counts.map((c, i) => c - (remaining[i] ?? 0));
    const cells = cur.cells.slice();
    for (let i = cells.length - 1; i >= 0; i--) {
      const tier = cells[i];
      if (tier === null || tier === undefined) continue;
      if ((need[tier] ?? 0) > 0) {
        cells[i] = null;
        need[tier] = (need[tier] ?? 0) - 1;
      }
    }
    const spec = MERGE_RUSH_DIFFICULTIES[cur.config.difficulty];
    const streak = Math.min(9, cur.streak + 1);
    const bonus = Math.min(50, (streak - 1) * 10);
    const points = cur.order.reward + bonus;
    const bonusMs = Math.round(cur.order.bonusMs * spec.bonusScale);
    const timeLeftMs = Math.min(cur.durationMs, cur.timeLeftMs + bonusMs);
    const ordersDone = cur.ordersDone + 1;
    const rng = new Rng(cur.rngState);
    const seq = cur.orderSeq + 1;
    const nextOrder = rollRushOrder(rng, seq, cur.config.difficulty, ordersDone);
    events.push({
      type: 'deliver',
      orderId: cur.order.id,
      reward: cur.order.reward,
      points,
      streak,
      ordersDone,
      bonusMs,
      timeLeftMs,
      nextOrder,
    });
    cur = {
      ...cur,
      cells,
      score: cur.score + points,
      ordersDone,
      streak,
      order: nextOrder,
      orderSeq: seq,
      rngState: rng.state,
      timeLeftMs,
      selected: -1,
    };
  }
  return cur;
}

export function createStateMergeRush(seed: number, rawConfig?: Partial<ConfigMergeRush> | null): StateMergeRush {
  const config = normalizeConfigMergeRush(rawConfig);
  const spec = MERGE_RUSH_DIFFICULTIES[config.difficulty];
  const total = MERGE_RUSH_ROWS * MERGE_RUSH_COLS;
  const cells: (number | null)[] = new Array<number | null>(total).fill(null);
  for (let i = 0; i < Math.min(spec.startTiles.length, total); i++) cells[i] = spec.startTiles[i] as number;
  let maxTier = 0;
  for (const tier of cells) if (tier !== null && tier > maxTier) maxTier = tier;
  const safeSeed = Number.isFinite(seed) ? Math.floor(seed) >>> 0 : 1;
  const rng = new Rng(safeSeed || 1);
  const seq = 1;
  const initialCounts = countTiers(MERGE_CHAINS[MERGE_RUSH_CHAIN_ID], cells);
  const baseMaxTier = mergeRushOrderMaxTier(config.difficulty, 0);
  const boostedMaxTier = Math.min(spec.maxOrderTier, baseMaxTier + 1);
  let order = rollRushOrder(rng, seq, config.difficulty, 0);
  // 开局订单必须无法被起手牌直接满足：先在当前阶位内重摇，仍无解时把首单上限提高一阶，
  // 保证任何难度从 0 分 0 单开始，不会出现「开局自动交付」。
  for (let attempt = 0; attempt < 64 && isOrderComplete(order, initialCounts); attempt++) {
    order = rollRushOrder(rng, seq, config.difficulty, 0, attempt < 24 ? baseMaxTier : boostedMaxTier);
  }
  if (isOrderComplete(order, initialCounts)) {
    const forced = Math.min(spec.maxOrderTier, 3);
    order = rollOrder(MERGE_CHAINS[MERGE_RUSH_CHAIN_ID], rng, {
      id: seq,
      minTier: forced,
      maxTier: forced,
      maxKinds: 1,
      maxCount: 1,
      rewardBase: spec.rewardBase,
    });
  }
  const durationMs = MERGE_RUSH_DURATIONS[config.duration].ms;
  let state: StateMergeRush = {
    seed: safeSeed,
    config,
    rows: MERGE_RUSH_ROWS,
    cols: MERGE_RUSH_COLS,
    cells,
    timeLeftMs: durationMs,
    durationMs,
    spawnMs: spec.spawnMs,
    spawnProgressMs: 0,
    score: 0,
    merges: 0,
    ordersDone: 0,
    streak: 0,
    maxTier,
    order,
    orderSeq: seq,
    selected: -1,
    rngState: rng.state,
    elapsedMs: 0,
    status: 'playing',
  };
  const events: MergeRushEvent[] = [];
  state = resolveOrders(state, events);
  return state;
}

function applyMerge(state: StateMergeRush, from: number, to: number, fromTile: number, tile: number): MergeRushResult {
  if (!canMerge(MERGE_CHAINS[MERGE_RUSH_CHAIN_ID], fromTile, tile)) {
    return { state: { ...state, selected: to }, events: [{ type: 'select', index: to }] };
  }
  const cells = state.cells.slice();
  const newTier = fromTile + 1;
  cells[from] = null;
  cells[to] = newTier;
  const points = mergePoints(MERGE_CHAINS[MERGE_RUSH_CHAIN_ID], fromTile);
  const score = state.score + points;
  const events: MergeRushEvent[] = [{ type: 'merge', from, to, tier: fromTile, newTier, points, score }];
  let next: StateMergeRush = {
    ...state,
    cells,
    selected: -1,
    score,
    merges: state.merges + 1,
    maxTier: Math.max(state.maxTier, newTier),
  };
  next = resolveOrders(next, events);
  return { state: next, events };
}

export function dispatchMergeRush(state: StateMergeRush, command: MergeRushCommand): MergeRushResult {
  if (state.status !== 'playing' || !command || typeof command !== 'object') return { state, events: [] };
  if (command.type === 'deselect') {
    if (state.selected < 0) return { state, events: [] };
    return { state: { ...state, selected: -1 }, events: [{ type: 'deselect' }] };
  }
  if (command.type === 'deliver') {
    const events: MergeRushEvent[] = [];
    const counts = countTiers(MERGE_CHAINS[MERGE_RUSH_CHAIN_ID], state.cells);
    if (!isOrderComplete(state.order, counts)) return { state, events: [] };
    const next = resolveOrders(state, events);
    if (events.length === 0) return { state, events: [] };
    return { state: next, events };
  }
  if (command.type !== 'tap') return { state, events: [] };
  const index = command.index;
  if (!Number.isInteger(index) || index < 0 || index >= state.cells.length) return { state, events: [] };
  const tile = state.cells[index] ?? null;
  if (state.selected === index) {
    return { state: { ...state, selected: -1 }, events: [{ type: 'deselect' }] };
  }
  if (state.selected < 0) {
    if (tile === null) return { state, events: [] };
    return { state: { ...state, selected: index }, events: [{ type: 'select', index }] };
  }
  const from = state.selected;
  const fromTile = state.cells[from];
  if (fromTile === null || fromTile === undefined) {
    return { state: { ...state, selected: -1 }, events: [{ type: 'deselect' }] };
  }
  if (tile === null) {
    const cells = state.cells.slice();
    cells[from] = null;
    cells[index] = fromTile;
    return {
      state: { ...state, cells, selected: -1 },
      events: [{ type: 'move', from, to: index, tier: fromTile }],
    };
  }
  return applyMerge(state, from, index, fromTile, tile);
}

export function tickMergeRush(state: StateMergeRush, dtMs: number): MergeRushResult {
  if (state.status !== 'playing' || !(dtMs > 0) || !Number.isFinite(dtMs)) return { state, events: [] };
  const events: MergeRushEvent[] = [];
  const activeDt = Math.min(dtMs, state.timeLeftMs);
  let cells = state.cells.slice();
  let rngState = state.rngState;
  let spawnProgressMs = state.spawnProgressMs + activeDt;
  let timeLeftMs = Math.max(0, state.timeLeftMs - dtMs);
  let cur: StateMergeRush = {
    ...state,
    cells,
    rngState,
    spawnProgressMs,
    timeLeftMs,
    elapsedMs: state.elapsedMs + activeDt,
  };
  let guard = 0;
  while (spawnProgressMs >= state.spawnMs && guard < 64) {
    guard += 1;
    const empty = emptyIndexes(cells);
    if (empty.length === 0) {
      spawnProgressMs = state.spawnMs - 220;
      break;
    }
    const rng = new Rng(rngState);
    const spec = MERGE_RUSH_DIFFICULTIES[state.config.difficulty];
    const tier = rng.next() < spec.tierOneChance ? 1 : 0;
    const index = rng.pick(empty);
    rngState = rng.state;
    cells = cells.slice();
    cells[index] = tier;
    spawnProgressMs -= state.spawnMs;
    events.push({ type: 'spawn', index, tier });
    cur = {
      ...cur,
      cells,
      rngState,
      maxTier: Math.max(cur.maxTier, tier),
      spawnProgressMs,
    };
    cur = resolveOrders(cur, events);
    cells = cur.cells;
    rngState = cur.rngState;
  }
  cur = { ...cur, spawnProgressMs };
  if (cur.timeLeftMs <= 0) {
    cur = { ...cur, status: 'over', selected: -1, spawnProgressMs: 0 };
    events.push({
      type: 'over',
      score: cur.score,
      ordersDone: cur.ordersDone,
      maxTier: cur.maxTier,
      merges: cur.merges,
    });
  }
  return { state: cur, events };
}