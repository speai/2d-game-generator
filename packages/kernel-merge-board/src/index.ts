/**
 * @games/kernel-merge-board — 合成棋盘内核
 *
 * 棋盘上点选同级物品合成升级；工坊消耗能量生成一阶物品；完成订单获得金币，
 * 金币用于解锁被锁住的格子。纯函数状态机，不依赖 DOM，随机只走 Rng。
 */
import { Rng } from '@games/core';
import {
  MERGE_CHAINS,
  MERGE_CHAIN_IDS,
  canMerge,
  consumeOrder,
  countTiers,
  getMergeChain,
  isOrderComplete,
  maxTierIndex,
  mergePoints,
  rollOrder,
  type MergeChain,
  type MergeChainId,
  type MergeOrder,
} from '@games/merge';

export type MergeBoardSize = 'cozy' | 'grand';
export type MergeBoardProducer = MergeChainId;
export type MergeBoardPace = 'casual' | 'busy';

export interface ConfigMergeBoard {
  /** 棋盘：cozy = 4×4 小摊，grand = 4×5 大铺 */
  board: MergeBoardSize;
  /** 工坊主题：果园 / 烘焙 / 花坊，对应三套合成链 */
  producer: MergeBoardProducer;
  /** 订单难度：casual 悠闲 / busy 忙碌 */
  orders: MergeBoardPace;
}

export const MERGE_BOARD_SIZES: Record<MergeBoardSize, { rows: number; cols: number; name: string; locked: number }> = {
  cozy: { rows: 4, cols: 4, name: '4×4 小摊', locked: 4 },
  grand: { rows: 4, cols: 5, name: '4×5 大铺', locked: 6 },
};

export const MERGE_BOARD_PRODUCERS: Record<MergeBoardProducer, { name: string }> = {
  orchard: { name: '果园工坊' },
  bakery: { name: '烘焙工坊' },
  florist: { name: '花坊工坊' },
};

export const MERGE_BOARD_PACES: Record<MergeBoardPace, { name: string; regenMs: number; startEnergy: number }> = {
  casual: { name: '悠闲订单', regenMs: 6500, startEnergy: 24 },
  busy: { name: '忙碌订单', regenMs: 5200, startEnergy: 24 },
};

/** 前六次开格的金币价格；金币不足时保持原价。 */
export const MERGE_BOARD_UNLOCK_COSTS: readonly number[] = [20, 35, 55, 80, 110, 150];
export const MERGE_BOARD_MAX_ENERGY = 30;
export const MERGE_BOARD_SPAWN_COST = 1;

const INITIAL_TILES: readonly number[] = [0, 0, 1, 1, 0, 1, 0, 1];

export function normalizeConfigMergeBoard(raw?: { board?: unknown; producer?: unknown; orders?: unknown } | null): ConfigMergeBoard {
  const board: MergeBoardSize = raw?.board === 'grand' ? 'grand' : 'cozy';
  const producer: MergeBoardProducer =
    raw?.producer === 'bakery' || raw?.producer === 'florist' || raw?.producer === 'orchard' ? raw.producer : 'orchard';
  const orders: MergeBoardPace = raw?.orders === 'busy' ? 'busy' : 'casual';
  return { board, producer, orders };
}

export interface StateMergeBoard {
  seed: number;
  config: ConfigMergeBoard;
  chainId: MergeChainId;
  rows: number;
  cols: number;
  /** 每格物品阶级，null 为空；被锁格恒为空。 */
  cells: (number | null)[];
  locked: boolean[];
  /** 已额外解锁的格数（决定下一次开格价格）。 */
  unlockedExtra: number;
  energy: number;
  maxEnergy: number;
  energyRegenMs: number;
  energyProgressMs: number;
  coins: number;
  score: number;
  ordersDone: number;
  merges: number;
  maxTier: number;
  order: MergeOrder;
  orderSeq: number;
  selected: number;
  rngState: number;
  elapsedMs: number;
  status: 'playing';
}

export type MergeBoardEvent =
  | { type: 'select'; index: number }
  | { type: 'deselect' }
  | { type: 'move'; from: number; to: number; tier: number }
  | { type: 'merge'; from: number; to: number; tier: number; newTier: number; points: number; score: number }
  | { type: 'spawn'; index: number; tier: number; energy: number }
  | { type: 'energy'; energy: number }
  | { type: 'unlock'; index: number; cost: number; coins: number }
  | { type: 'deliver'; orderId: number; reward: number; scoreGain: number; ordersDone: number; nextOrder: MergeOrder };

export interface MergeBoardResult {
  state: StateMergeBoard;
  events: MergeBoardEvent[];
}

export type MergeBoardCommand =
  | { type: 'tap'; index: number }
  | { type: 'spawn' }
  | { type: 'unlock'; index: number }
  | { type: 'deliver' }
  | { type: 'deselect' };

export function mergeBoardChain(state: Pick<StateMergeBoard, 'config' | 'chainId'>): MergeChain {
  return MERGE_CHAINS[state.chainId] ?? getMergeChain(state.config.producer);
}

export function mergeBoardUnlockCost(state: Pick<StateMergeBoard, 'unlockedExtra'>): number {
  const idx = Math.min(Math.max(0, state.unlockedExtra), MERGE_BOARD_UNLOCK_COSTS.length - 1);
  return MERGE_BOARD_UNLOCK_COSTS[idx] as number;
}

export function mergeBoardCounts(state: Pick<StateMergeBoard, 'chainId' | 'cells'>): number[] {
  return countTiers(getMergeChain(state.chainId), state.cells);
}

function nextOrderFor(chain: MergeChain, rng: Rng, seq: number, pace: MergeBoardPace, ordersDone: number): MergeOrder {
  if (pace === 'busy') {
    return rollOrder(chain, rng, {
      id: seq,
      maxTier: Math.min(5, 3 + Math.floor(ordersDone / 4)),
      maxKinds: 2,
      maxCount: 2,
      rewardBase: 26,
    });
  }
  return rollOrder(chain, rng, {
    id: seq,
    maxTier: Math.min(4, 2 + Math.floor(ordersDone / 5)),
    maxKinds: 2,
    maxCount: 1,
    rewardBase: 20,
  });
}

function emptyUnlockedIndex(cells: readonly (number | null)[], locked: readonly boolean[], from = 0): number {
  for (let i = from; i < cells.length; i++) {
    if (!locked[i] && cells[i] === null) return i;
  }
  return -1;
}

export function createStateMergeBoard(seed: number, rawConfig?: Partial<ConfigMergeBoard> | null): StateMergeBoard {
  const config = normalizeConfigMergeBoard(rawConfig);
  const chain = getMergeChain(config.producer);
  const dims = MERGE_BOARD_SIZES[config.board];
  const total = dims.rows * dims.cols;
  const lockedCount = Math.min(dims.locked, total - 4);
  const unlocked = total - lockedCount;
  const cells: (number | null)[] = new Array<number | null>(total).fill(null);
  const locked: boolean[] = new Array<boolean>(total).fill(false);
  for (let i = 0; i < total; i++) locked[i] = i >= unlocked;
  const initial = Math.min(INITIAL_TILES.length, Math.max(4, unlocked - 4));
  for (let i = 0; i < initial; i++) cells[i] = INITIAL_TILES[i] as number;
  const safeSeed = Number.isFinite(seed) ? Math.floor(seed) >>> 0 : 1;
  const rng = new Rng(safeSeed || 1);
  const seq = 1;
  const initialCounts = countTiers(chain, cells);
  let order = nextOrderFor(chain, rng, seq, config.orders, 0);
  // 开局订单必须给玩家留出操作空间：若随机到的订单恰好被初始棋盘满足，就用同一 Rng 重摇。
  for (let attempt = 0; attempt < 64 && isOrderComplete(order, initialCounts); attempt++) {
    order = nextOrderFor(chain, rng, seq, config.orders, 0);
  }
  const pace = MERGE_BOARD_PACES[config.orders];
  let maxTier = 0;
  for (const tier of cells) if (tier !== null && tier > maxTier) maxTier = tier;
  return {
    seed: safeSeed,
    config,
    chainId: chain.id,
    rows: dims.rows,
    cols: dims.cols,
    cells,
    locked,
    unlockedExtra: 0,
    energy: pace.startEnergy,
    maxEnergy: MERGE_BOARD_MAX_ENERGY,
    energyRegenMs: pace.regenMs,
    energyProgressMs: 0,
    coins: 0,
    score: 0,
    ordersDone: 0,
    merges: 0,
    maxTier,
    order,
    orderSeq: seq,
    selected: -1,
    rngState: rng.state,
    elapsedMs: 0,
    status: 'playing',
  };
}

function applyDeliver(state: StateMergeBoard): MergeBoardResult {
  const chain = mergeBoardChain(state);
  const counts = countTiers(chain, state.cells);
  const remaining = consumeOrder(state.order, counts);
  if (!remaining) return { state, events: [] };
  const need = counts.map((c, i) => c - (remaining[i] ?? 0));
  const cells = state.cells.slice();
  for (let i = cells.length - 1; i >= 0; i--) {
    const tier = cells[i];
    if (tier === null || tier === undefined) continue;
    if ((need[tier] ?? 0) > 0) {
      cells[i] = null;
      need[tier] = (need[tier] ?? 0) - 1;
    }
  }
  const ordersDone = state.ordersDone + 1;
  const scoreGain = state.order.reward * 3;
  const rng = new Rng(state.rngState);
  const seq = state.orderSeq + 1;
  const nextOrder = nextOrderFor(chain, rng, seq, state.config.orders, ordersDone);
  const next: StateMergeBoard = {
    ...state,
    cells,
    coins: state.coins + state.order.reward,
    score: state.score + scoreGain,
    ordersDone,
    order: nextOrder,
    orderSeq: seq,
    selected: -1,
    rngState: rng.state,
  };
  return {
    state: next,
    events: [
      {
        type: 'deliver',
        orderId: state.order.id,
        reward: state.order.reward,
        scoreGain,
        ordersDone,
        nextOrder,
      },
    ],
  };
}

export function dispatchMergeBoard(state: StateMergeBoard, command: MergeBoardCommand): MergeBoardResult {
  if (state.status !== 'playing' || !command || typeof command !== 'object') return { state, events: [] };
  switch (command.type) {
    case 'deselect': {
      if (state.selected < 0) return { state, events: [] };
      return { state: { ...state, selected: -1 }, events: [{ type: 'deselect' }] };
    }
    case 'tap': {
      const index = command.index;
      if (!Number.isInteger(index) || index < 0 || index >= state.cells.length) return { state, events: [] };
      if (state.locked[index]) return { state, events: [] };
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
      if (fromTile === null || fromTile === undefined || state.locked[from]) {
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
      const chain = mergeBoardChain(state);
      if (canMerge(chain, fromTile, tile)) {
        const cells = state.cells.slice();
        const newTier = fromTile + 1;
        cells[from] = null;
        cells[index] = newTier;
        const points = mergePoints(chain, fromTile);
        const score = state.score + points;
        return {
          state: {
            ...state,
            cells,
            selected: -1,
            score,
            merges: state.merges + 1,
            maxTier: Math.max(state.maxTier, newTier),
          },
          events: [{ type: 'merge', from, to: index, tier: fromTile, newTier, points, score }],
        };
      }
      return { state: { ...state, selected: index }, events: [{ type: 'select', index }] };
    }
    case 'spawn': {
      if (state.energy < MERGE_BOARD_SPAWN_COST) return { state, events: [] };
      const index = emptyUnlockedIndex(state.cells, state.locked);
      if (index < 0) return { state, events: [] };
      const cells = state.cells.slice();
      cells[index] = 0;
      const wasFull = state.energy >= state.maxEnergy;
      return {
        state: {
          ...state,
          cells,
          energy: state.energy - MERGE_BOARD_SPAWN_COST,
          energyProgressMs: wasFull ? 0 : state.energyProgressMs,
          selected: -1,
        },
        events: [{ type: 'spawn', index, tier: 0, energy: state.energy - MERGE_BOARD_SPAWN_COST }],
      };
    }
    case 'unlock': {
      const index = command.index;
      if (!Number.isInteger(index) || index < 0 || index >= state.cells.length) return { state, events: [] };
      if (!state.locked[index]) return { state, events: [] };
      const cost = mergeBoardUnlockCost(state);
      if (state.coins < cost) return { state, events: [] };
      const locked = state.locked.slice();
      locked[index] = false;
      const coins = state.coins - cost;
      return {
        state: { ...state, locked, coins, unlockedExtra: state.unlockedExtra + 1 },
        events: [{ type: 'unlock', index, cost, coins }],
      };
    }
    case 'deliver':
      return applyDeliver(state);
    default:
      return { state, events: [] };
  }
}

export function tickMergeBoard(state: StateMergeBoard, dtMs: number): MergeBoardResult {
  if (!(dtMs > 0) || !Number.isFinite(dtMs) || state.status !== 'playing') return { state, events: [] };
  const events: MergeBoardEvent[] = [];
  let energy = state.energy;
  let progress = state.energyProgressMs;
  if (energy < state.maxEnergy) {
    progress += dtMs;
    while (energy < state.maxEnergy && progress >= state.energyRegenMs) {
      progress -= state.energyRegenMs;
      energy += 1;
      events.push({ type: 'energy', energy });
    }
    if (energy >= state.maxEnergy) progress = 0;
  } else {
    progress = 0;
  }
  return {
    state: {
      ...state,
      energy,
      energyProgressMs: progress,
      elapsedMs: state.elapsedMs + dtMs,
    },
    events,
  };
}

/** Max tier reachable on a chain (used by UI to label goals). */
export function mergeBoardMaxChainTier(state: Pick<StateMergeBoard, 'chainId'>): number {
  return maxTierIndex(getMergeChain(state.chainId));
}

export const MERGE_BOARD_CHAIN_IDS: readonly MergeChainId[] = MERGE_CHAIN_IDS;