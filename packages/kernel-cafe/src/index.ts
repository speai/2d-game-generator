// @games/kernel-cafe — café shift + idle take-away window (0.13.0).
// Uses @games/idle for the wallet / machine upgrades and passive income.
import { Rng } from '@games/core';
import {
  addIdleCurrency,
  buyUpgrade,
  createIdleState,
  idleRate,
  upgradeCost,
  type IdleDef,
  type IdleState,
} from '@games/idle';

export type CafePace = 'relaxed' | 'rush';
export type CafeMode = 'timed' | 'endless';
export type CafeIngredient = 'espresso' | 'water' | 'milk' | 'foam' | 'cocoa' | 'marshmallow';
export type CafeRecipeId = 'americano' | 'latte' | 'cocoa';

export const CAFE_INGREDIENTS: readonly CafeIngredient[] = ['espresso', 'water', 'milk', 'foam', 'cocoa', 'marshmallow'];

export const CAFE_INGREDIENT_LABEL: Record<CafeIngredient, string> = {
  espresso: '浓缩',
  water: '热水',
  milk: '牛奶',
  foam: '奶泡',
  cocoa: '可可粉',
  marshmallow: '棉花糖',
};

export interface CafeRecipe {
  id: CafeRecipeId;
  name: string;
  steps: readonly CafeIngredient[];
  tip: number;
}

export const CAFE_RECIPES: readonly CafeRecipe[] = [
  { id: 'americano', name: '美式', steps: ['espresso', 'water'], tip: 12 },
  { id: 'latte', name: '拿铁', steps: ['espresso', 'milk', 'foam'], tip: 18 },
  { id: 'cocoa', name: '热可可', steps: ['cocoa', 'milk', 'marshmallow'], tip: 22 },
];

export interface ConfigCafe {
  pace: CafePace;
  mode: CafeMode;
}

/** Timed shift length. */
export const CAFE_SHIFT_MS = 60_000;
export const CAFE_MAX_QUEUE = 3;
export const CAFE_ENDLESS_MISS_LIMIT = 3;

/** Take-away window: 1 coin/s at level 0, +0.8/s per machine level. */
export const CAFE_IDLE: IdleDef = {
  baseRate: 1,
  baseCost: 30,
  costGrowth: 1.6,
  ratePerLevel: 0.8,
  offlineCapMs: 2 * 60 * 60 * 1000,
};

export interface CafePaceSpec {
  patienceMs: number;
  spawnMs: number;
  wrongPenaltyMs: number;
}

const PACES: Record<CafePace, CafePaceSpec> = {
  relaxed: { patienceMs: 22_000, spawnMs: 5_200, wrongPenaltyMs: 1_500 },
  rush: { patienceMs: 15_000, spawnMs: 3_600, wrongPenaltyMs: 2_500 },
};

export interface CafeOrder {
  id: number;
  recipe: CafeRecipeId;
  patienceMs: number;
  maxPatienceMs: number;
}

export interface CafeActive {
  order: CafeOrder;
  /** Index of the next required ingredient. */
  step: number;
}

export interface StateCafe {
  config: ConfigCafe;
  rngState: number;
  nextOrderId: number;
  idle: IdleState;
  served: number;
  combo: number;
  bestCombo: number;
  missed: number;
  wrongs: number;
  elapsedMs: number;
  /** Only meaningful in timed mode (0 in endless). */
  timeLeftMs: number;
  spawnInMs: number;
  queue: CafeOrder[];
  active: CafeActive | null;
  status: 'playing' | 'over';
}

export type CafeEvent =
  | { type: 'spawn'; order: CafeOrder }
  | { type: 'step'; ingredient: CafeIngredient; step: number; steps: number }
  | { type: 'served'; recipe: CafeRecipeId; tip: number; combo: number; coins: number }
  | { type: 'wrong'; ingredient: CafeIngredient; expected: CafeIngredient; patienceMs: number }
  | { type: 'missed'; recipe: CafeRecipeId; missed: number }
  | { type: 'upgraded'; level: number; cost: number }
  | { type: 'over'; reason: 'time' | 'missed'; served: number; coins: number; bestCombo: number };

export type CafeCommand =
  | { type: 'add'; ingredient: CafeIngredient }
  | { type: 'upgrade' }
  | { type: 'tick'; dtMs: number };

export interface CafeStep {
  state: StateCafe;
  events: CafeEvent[];
}

const PACE_IDS: readonly CafePace[] = ['relaxed', 'rush'];
const MODE_IDS: readonly CafeMode[] = ['timed', 'endless'];

export function normalizeConfigCafe(raw?: { pace?: unknown; mode?: unknown } | null): ConfigCafe {
  const pace: CafePace = PACE_IDS.includes(raw?.pace as CafePace) ? (raw?.pace as CafePace) : 'relaxed';
  const mode: CafeMode = MODE_IDS.includes(raw?.mode as CafeMode) ? (raw?.mode as CafeMode) : 'timed';
  return { pace, mode };
}

export function cafePaceMs(config: ConfigCafe): CafePaceSpec {
  return PACES[config.pace];
}

export function cafeRecipe(id: CafeRecipeId): CafeRecipe {
  const found = CAFE_RECIPES.find((r) => r.id === id);
  if (!found) throw new Error(`Unknown recipe: ${id}`);
  return found;
}

export function cafeActiveRecipe(state: Pick<StateCafe, 'active'>): CafeRecipe | null {
  return state.active ? cafeRecipe(state.active.order.recipe) : null;
}

export function cafeUpgradeCost(state: Pick<StateCafe, 'idle'>): number {
  return upgradeCost(CAFE_IDLE, state.idle.level);
}

export function cafePassiveRate(state: Pick<StateCafe, 'idle'>): number {
  return idleRate(CAFE_IDLE, state.idle.level);
}

function drawOrder(rng: Rng, config: ConfigCafe, id: number): CafeOrder {
  const recipe = CAFE_RECIPES[rng.int(0, CAFE_RECIPES.length)]!;
  const patienceMs = cafePaceMs(config).patienceMs;
  return { id, recipe: recipe.id, patienceMs, maxPatienceMs: patienceMs };
}

export function createStateCafe(
  seed: number,
  rawConfig?: { pace?: unknown; mode?: unknown } | null,
  savedIdle?: IdleState | null,
  now = 0,
): StateCafe {
  const config = normalizeConfigCafe(rawConfig);
  const rng = new Rng(seed);
  const idle: IdleState = savedIdle
    ? {
        level: Math.max(0, Math.floor(savedIdle.level)),
        balance: Math.max(0, savedIdle.balance),
        totalEarned: Math.max(0, savedIdle.totalEarned),
        clicks: Math.max(0, savedIdle.clicks),
        lastAt: savedIdle.lastAt,
      }
    : createIdleState(now);
  const first = drawOrder(rng, config, 1);
  return {
    config,
    rngState: rng.state,
    nextOrderId: 2,
    idle,
    served: 0,
    combo: 0,
    bestCombo: 0,
    missed: 0,
    wrongs: 0,
    elapsedMs: 0,
    timeLeftMs: config.mode === 'timed' ? CAFE_SHIFT_MS : 0,
    spawnInMs: cafePaceMs(config).spawnMs,
    queue: [],
    active: { order: first, step: 0 },
    status: 'playing',
  };
}

/** Pull the next waiting order into the counter slot when it is free. */
function promoteQueue(queue: CafeOrder[], active: CafeActive | null): { queue: CafeOrder[]; active: CafeActive | null } {
  if (active || queue.length === 0) return { queue, active };
  return { queue: queue.slice(1), active: { order: queue[0]!, step: 0 } };
}

export function tickCafe(state: StateCafe, dtMs: number): CafeStep {
  if (state.status !== 'playing' || !Number.isFinite(dtMs) || dtMs <= 0) return { state, events: [] };
  const dt = dtMs;
  const events: CafeEvent[] = [];

  const passive = (cafePassiveRate(state) * dt) / 1000;
  const idle = addIdleCurrency(state.idle, passive);
  let s: StateCafe = { ...state, idle, elapsedMs: state.elapsedMs + dt };
  if (s.config.mode === 'timed') s = { ...s, timeLeftMs: Math.max(0, s.timeLeftMs - dt) };

  const rng = new Rng(s.rngState);
  let nextOrderId = s.nextOrderId;
  let queue = [...s.queue];
  let spawnInMs = s.spawnInMs - dt;
  const pace = cafePaceMs(s.config);
  while (spawnInMs <= 0) {
    spawnInMs += pace.spawnMs;
    if (queue.length < CAFE_MAX_QUEUE) {
      const order = drawOrder(rng, s.config, nextOrderId++);
      queue.push(order);
      events.push({ type: 'spawn', order });
    }
  }

  let active: CafeActive | null = s.active
    ? { ...s.active, order: { ...s.active.order } }
    : null;
  let missed = s.missed;
  let combo = s.combo;

  if (!active) {
    const promoted = promoteQueue(queue, active);
    queue = promoted.queue;
    active = promoted.active;
  } else {
    const left = active.order.patienceMs - dt;
    if (left <= 0) {
      events.push({ type: 'missed', recipe: active.order.recipe, missed: missed + 1 });
      missed += 1;
      combo = 0;
      active = null;
      const promoted = promoteQueue(queue, active);
      queue = promoted.queue;
      active = promoted.active;
    } else {
      active = { ...active, order: { ...active.order, patienceMs: left } };
    }
  }

  s = {
    ...s,
    idle,
    rngState: rng.state,
    nextOrderId,
    spawnInMs,
    queue,
    active,
    missed,
    combo,
  };

  let reason: 'time' | 'missed' | null = null;
  if (s.config.mode === 'timed' && s.timeLeftMs <= 0) reason = 'time';
  else if (s.config.mode === 'endless' && s.missed >= CAFE_ENDLESS_MISS_LIMIT) reason = 'missed';
  if (reason) {
    s = { ...s, status: 'over' };
    events.push({
      type: 'over',
      reason,
      served: s.served,
      coins: s.idle.balance,
      bestCombo: s.bestCombo,
    });
  }
  return { state: s, events };
}

function checkEndlessOver(state: StateCafe, events: CafeEvent[]): StateCafe {
  if (state.config.mode === 'endless' && state.missed >= CAFE_ENDLESS_MISS_LIMIT && state.status === 'playing') {
    const next: StateCafe = { ...state, status: 'over' };
    events.push({
      type: 'over',
      reason: 'missed',
      served: next.served,
      coins: next.idle.balance,
      bestCombo: next.bestCombo,
    });
    return next;
  }
  return state;
}

export function dispatchCafe(state: StateCafe, command: CafeCommand): CafeStep {
  if (command.type === 'tick') return tickCafe(state, command.dtMs);
  if (state.status !== 'playing') return { state, events: [] };

  if (command.type === 'upgrade') {
    const res = buyUpgrade(state.idle, CAFE_IDLE);
    if (!res.ok) return { state, events: [] };
    return {
      state: { ...state, idle: res.state },
      events: [{ type: 'upgraded', level: res.state.level, cost: res.cost }],
    };
  }

  if (command.type !== 'add') return { state, events: [] };
  if (!CAFE_INGREDIENTS.includes(command.ingredient)) return { state, events: [] };
  const active = state.active;
  if (!active) return { state, events: [] };
  const recipe = cafeRecipe(active.order.recipe);
  const expected = recipe.steps[active.step];
  if (expected === undefined) return { state, events: [] };

  if (command.ingredient !== expected) {
    const penalty = cafePaceMs(state.config).wrongPenaltyMs;
    const left = Math.max(0, active.order.patienceMs - penalty);
    const events: CafeEvent[] = [
      { type: 'wrong', ingredient: command.ingredient, expected, patienceMs: left },
    ];
    let next: StateCafe = {
      ...state,
      combo: 0,
      wrongs: state.wrongs + 1,
      active: { ...active, order: { ...active.order, patienceMs: left } },
    };
    if (left <= 0) {
      events.push({ type: 'missed', recipe: active.order.recipe, missed: next.missed + 1 });
      const promoted = promoteQueue([...next.queue], null);
      next = { ...next, missed: next.missed + 1, queue: promoted.queue, active: promoted.active };
      next = checkEndlessOver(next, events);
    }
    return { state: next, events };
  }

  const nextStep = active.step + 1;
  if (nextStep < recipe.steps.length) {
    return {
      state: { ...state, active: { ...active, step: nextStep } },
      events: [{ type: 'step', ingredient: command.ingredient, step: nextStep, steps: recipe.steps.length }],
    };
  }

  // Order complete.
  const combo = state.combo + 1;
  const bestCombo = Math.max(state.bestCombo, combo);
  const tip = recipe.tip + Math.min(combo, 5) * 2;
  const idle = addIdleCurrency(state.idle, tip);
  const promoted = promoteQueue([...state.queue], null);
  const next: StateCafe = {
    ...state,
    idle,
    served: state.served + 1,
    combo,
    bestCombo,
    queue: promoted.queue,
    active: promoted.active,
  };
  const coins = Math.round(idle.balance * 100) / 100;
  return {
    state: next,
    events: [{ type: 'served', recipe: recipe.id, tip, combo, coins }],
  };
}