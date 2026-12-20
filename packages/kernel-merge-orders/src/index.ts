/**
 * @games/kernel-merge-orders — 数字合成订单内核
 *
 * 4×4 / 5×5 棋盘上点选一个数字块，再点相邻的相同数字块合并翻倍；
 * 每次合并产生的数字若达到当前订单目标（>= target），立即交付并消耗该方块。
 * 每个订单有独立倒计时，超时即失败；在倒计时内交付全部订单即过关。
 * 纯函数状态机，不依赖 DOM。
 */
import { areAdjacent, shuffledBag, type Pos } from '@games/match';

export const MERGE_ORDER_SEQUENCE: readonly number[] = [8, 16, 32, 64, 128];
export const MERGE_ORDER_BASE_TIME_MS = 30000;
export const MERGE_ORDER_TIME_STEP_MS = 12000;
export const MERGE_ORDER_SHUFFLE_TRIES = 60;

export type MergeOrdersCount = 3 | 4 | 5;
export type MergeOrdersSize = 4 | 5;
export type MergeOrdersStatus = 'playing' | 'done';
export type MergeOrdersOverReason = 'time' | 'deadlock';

export interface ConfigMergeOrders {
  orders: MergeOrdersCount;
  board: MergeOrdersSize;
}

export const MERGE_ORDERS_COUNTS: Record<MergeOrdersCount, { name: string }> = {
  3: { name: '3 份订单' },
  4: { name: '4 份订单' },
  5: { name: '5 份订单' },
};

export const MERGE_ORDERS_SIZES: Record<MergeOrdersSize, { name: string }> = {
  4: { name: '4×4 棋盘' },
  5: { name: '5×5 棋盘' },
};

export interface StateMergeOrders {
  seed: number;
  rng: number;
  size: MergeOrdersSize;
  ordersTotal: MergeOrdersCount;
  targets: number[];
  orderIndex: number;
  orderTimeMs: number;
  orderRemainingMs: number;
  /** 0 = 空位，正数为 2 的幂次方块 */
  board: number[][];
  selected: Pos | null;
  score: number;
  merges: number;
  delivered: number;
  maxTile: number;
  status: MergeOrdersStatus;
  cleared: boolean;
}

export type MergeOrdersEvent =
  | { type: 'select'; r: number; c: number }
  | { type: 'deselect' }
  | { type: 'merge'; from: Pos; to: Pos; value: number; points: number }
  | { type: 'deliver'; target: number; points: number; delivered: number; nextTarget: number | null }
  | { type: 'spawn'; r: number; c: number; value: number }
  | { type: 'shuffled' }
  | { type: 'won'; score: number; delivered: number; merges: number }
  | { type: 'over'; reason: MergeOrdersOverReason; score: number; delivered: number; merges: number };

export interface MergeOrdersResult {
  state: StateMergeOrders;
  events: MergeOrdersEvent[];
}

export function normalizeConfigMergeOrders(raw?: { orders?: unknown; board?: unknown } | null): ConfigMergeOrders {
  const o = typeof raw?.orders === 'number' ? raw.orders : Number(raw?.orders);
  const orders: MergeOrdersCount = o === 4 || o === 5 ? o : 3;
  const b = typeof raw?.board === 'number' ? raw.board : Number(raw?.board);
  const board: MergeOrdersSize = b === 5 ? 5 : 4;
  return { orders, board };
}

/** 订单目标序列（按订单数量截取）。 */
export function mergeOrderTargets(count: MergeOrdersCount): number[] {
  return MERGE_ORDER_SEQUENCE.slice(0, count).map((v) => v);
}

/** 单个订单的限时：基础 30 秒，目标每翻倍 +12 秒。 */
export function mergeOrderTimeMs(target: number): number {
  const exp = Math.max(0, Math.round(Math.log2(Math.max(2, target))) - 3);
  return MERGE_ORDER_BASE_TIME_MS + exp * MERGE_ORDER_TIME_STEP_MS;
}

function nextRandom(rng: number): { value: number; next: number } {
  const next = (Math.imul(rng >>> 0 || 1, 1664525) + 1013904223) >>> 0;
  return { value: next / 0x100000000, next };
}

function cloneBoard(board: number[][]): number[][] {
  return board.map((row) => row.slice());
}

/** 棋盘上是否还存在可合并的相邻同数对。 */
export function hasMergeMove(board: number[][], size: number): boolean {
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const v = board[r][c];
      if (v <= 0) continue;
      if (c + 1 < size && board[r][c + 1] === v) return true;
      if (r + 1 < size && board[r + 1][c] === v) return true;
    }
  }
  return false;
}

export function maxTileValue(board: number[][]): number {
  let m = 0;
  for (const row of board) for (const v of row) if (v > m) m = v;
  return m;
}

function makeSpawnValue(rng: number): { value: number; rng: number } {
  const roll = nextRandom(rng);
  return { value: roll.value < 0.82 ? 2 : 4, rng: roll.next };
}

function generateBoard(size: number, rng: number): { board: number[][]; rng: number } {
  const holes = size === 4 ? 4 : 6;
  const count = size * size - holes;
  let cur = rng;
  for (let attempt = 0; attempt < 100; attempt++) {
    const seedRoll = nextRandom(cur);
    cur = seedRoll.next;
    const indices = shuffledBag(
      Array.from({ length: size * size }, (_, i) => i),
      cur,
    );
    const board = Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
    for (let i = 0; i < count; i++) {
      const idx = indices[i];
      const roll = nextRandom(cur);
      cur = roll.next;
      board[Math.floor(idx / size)][idx % size] = roll.value < 0.78 ? 2 : 4;
    }
    if (hasMergeMove(board, size)) return { board, rng: cur };
  }
  // 兜底：前两格放一对 2，其余交替填充
  const board = Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
  for (let i = 0; i < count; i++) {
    board[Math.floor(i / size)][i % size] = i % 2 === 0 ? 2 : 4;
  }
  board[0][1] = 2;
  return { board, rng: cur };
}

export function createStateMergeOrders(seed: number, config?: Partial<ConfigMergeOrders>): StateMergeOrders {
  const cfg = normalizeConfigMergeOrders(config);
  const normalizedSeed = (seed >>> 0) || 1;
  const first = nextRandom(normalizedSeed);
  const gen = generateBoard(cfg.board, first.next);
  const targets = mergeOrderTargets(cfg.orders);
  const orderTimeMs = mergeOrderTimeMs(targets[0]);
  return {
    seed: normalizedSeed,
    rng: gen.rng,
    size: cfg.board,
    ordersTotal: cfg.orders,
    targets,
    orderIndex: 0,
    orderTimeMs,
    orderRemainingMs: orderTimeMs,
    board: gen.board,
    selected: null,
    score: 0,
    merges: 0,
    delivered: 0,
    maxTile: maxTileValue(gen.board),
    status: 'playing',
    cleared: false,
  };
}

function spawnInto(board: number[][], size: number, rng: number): { rng: number; spawned: { r: number; c: number; value: number } | null } {
  const empties: Pos[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (board[r][c] === 0) empties.push({ r, c });
    }
  }
  if (empties.length === 0) return { rng, spawned: null };
  const pickRoll = nextRandom(rng);
  const pos = empties[Math.floor(pickRoll.value * empties.length) % empties.length];
  const val = makeSpawnValue(pickRoll.next);
  board[pos.r][pos.c] = val.value;
  return { rng: val.rng, spawned: { r: pos.r, c: pos.c, value: val.value } };
}

function tryShuffleMerge(board: number[][], size: number, rng: number): { board: number[][]; rng: number; ok: boolean } {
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
  for (let attempt = 0; attempt < MERGE_ORDER_SHUFFLE_TRIES; attempt++) {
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
    if (hasMergeMove(cand, size)) return { board: cand, rng: cur, ok: true };
  }
  // 确定性兜底：找一对相邻的占用格，把某个出现 >=2 次的数字放到这两个格子上
  let pair: [Pos, Pos] | null = null;
  for (let i = 0; i < slots.length && !pair; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      if (areAdjacent(slots[i], slots[j])) {
        pair = [slots[i], slots[j]];
        break;
      }
    }
  }
  if (!pair) return { board, rng: cur, ok: false };
  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let pickValue = -1;
  for (const [v, n] of counts) {
    if (n >= 2) {
      pickValue = v;
      break;
    }
  }
  if (pickValue < 0) return { board, rng: cur, ok: false };
  const rest = values.slice();
  rest.splice(rest.indexOf(pickValue), 1);
  rest.splice(rest.indexOf(pickValue), 1);
  const cand = Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
  let ri = 0;
  for (const s of slots) {
    if ((s.r === pair[0].r && s.c === pair[0].c) || (s.r === pair[1].r && s.c === pair[1].c)) continue;
    cand[s.r][s.c] = rest[ri++];
  }
  cand[pair[0].r][pair[0].c] = pickValue;
  cand[pair[1].r][pair[1].c] = pickValue;
  return { board: cand, rng: cur, ok: true };
}

function finishDeadlock(
  board: number[][],
  size: number,
  rng: number,
  base: StateMergeOrders,
  events: MergeOrdersEvent[],
): { state: StateMergeOrders; events: MergeOrdersEvent[] } {
  if (hasMergeMove(board, size)) {
    return { state: { ...base, rng, board, maxTile: Math.max(base.maxTile, maxTileValue(board)), selected: null }, events };
  }
  const sh = tryShuffleMerge(board, size, rng);
  if (!sh.ok) {
    events.push({ type: 'over', reason: 'deadlock', score: base.score, delivered: base.delivered, merges: base.merges });
    return {
      state: { ...base, rng: sh.rng, board, maxTile: Math.max(base.maxTile, maxTileValue(board)), selected: null, status: 'done', cleared: false },
      events,
    };
  }
  events.push({ type: 'shuffled' });
  return { state: { ...base, rng: sh.rng, board: sh.board, maxTile: Math.max(base.maxTile, maxTileValue(sh.board)), selected: null }, events };
}

export function dispatchMergeOrders(
  state: StateMergeOrders,
  action: { type: 'tap'; r: number; c: number },
): MergeOrdersResult {
  if (state.status !== 'playing') return { state, events: [] };
  if (action.type !== 'tap') return { state, events: [] };
  const { r, c } = action;
  if (!Number.isInteger(r) || !Number.isInteger(c)) return { state, events: [] };
  const { size, board, selected } = state;
  if (r < 0 || r >= size || c < 0 || c >= size) return { state, events: [] };
  const value = board[r][c];

  if (selected && selected.r === r && selected.c === c) {
    return { state: { ...state, selected: null }, events: [{ type: 'deselect' }] };
  }

  if (value <= 0) {
    if (!selected) return { state, events: [] };
    return { state: { ...state, selected: null }, events: [{ type: 'deselect' }] };
  }

  if (!selected) {
    return { state: { ...state, selected: { r, c } }, events: [{ type: 'select', r, c }] };
  }

  const from = selected;
  const fromValue = board[from.r][from.c];
  if (!areAdjacent(from, { r, c }) || fromValue !== value) {
    return {
      state: { ...state, selected: { r, c } },
      events: [{ type: 'select', r, c }],
    };
  }

  // 合法合并：源格清空，目标格翻倍
  const nextBoard = cloneBoard(board);
  const newValue = value * 2;
  nextBoard[from.r][from.c] = 0;
  nextBoard[r][c] = newValue;
  let score = state.score + newValue;
  let merges = state.merges + 1;
  let delivered = state.delivered;
  let orderIndex = state.orderIndex;
  let orderTimeMs = state.orderTimeMs;
  let orderRemainingMs = state.orderRemainingMs;
  const events: MergeOrdersEvent[] = [
    { type: 'merge', from: { r: from.r, c: from.c }, to: { r, c }, value: newValue, points: newValue },
  ];

  // 达到或超过当前订单目标：交付并消耗该方块
  if (newValue >= state.targets[orderIndex]) {
    const target = state.targets[orderIndex];
    const bonus = target * 3;
    score += bonus;
    delivered += 1;
    nextBoard[r][c] = 0;
    orderIndex += 1;
    const nextTarget = orderIndex < state.targets.length ? state.targets[orderIndex] : null;
    events.push({ type: 'deliver', target, points: bonus, delivered, nextTarget });

    if (nextTarget === null) {
      events.push({ type: 'won', score, delivered, merges });
      return {
        state: {
          ...state,
          board: nextBoard,
          selected: null,
          score,
          merges,
          delivered,
          orderIndex,
          maxTile: Math.max(state.maxTile, newValue),
          status: 'done',
          cleared: true,
        },
        events,
      };
    }
    orderTimeMs = mergeOrderTimeMs(nextTarget);
    orderRemainingMs = orderTimeMs;
  }

  // 补入一个新方块（优先落在空格里）
  const sp = spawnInto(nextBoard, size, state.rng);
  const rng = sp.rng;
  if (sp.spawned) events.push({ type: 'spawn', r: sp.spawned.r, c: sp.spawned.c, value: sp.spawned.value });

  const base: StateMergeOrders = {
    ...state,
    rng,
    board: nextBoard,
    selected: null,
    score,
    merges,
    delivered,
    orderIndex,
    orderTimeMs,
    orderRemainingMs,
    maxTile: Math.max(state.maxTile, newValue),
  };
  return finishDeadlock(nextBoard, size, rng, base, events);
}

export function tickMergeOrders(state: StateMergeOrders, dtMs: number): MergeOrdersResult {
  if (state.status !== 'playing') return { state, events: [] };
  if (!Number.isFinite(dtMs) || dtMs <= 0) return { state, events: [] };
  const dt = Math.min(dtMs, 5000);
  const remaining = state.orderRemainingMs - dt;
  if (remaining <= 0) {
    const events: MergeOrdersEvent[] = [
      { type: 'over', reason: 'time', score: state.score, delivered: state.delivered, merges: state.merges },
    ];
    return {
      state: { ...state, orderRemainingMs: 0, selected: null, status: 'done', cleared: false },
      events,
    };
  }
  return { state: { ...state, orderRemainingMs: remaining }, events: [] };
}