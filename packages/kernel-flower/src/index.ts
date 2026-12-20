/**
 * kernel-flower — deterministic "arrange a bouquet in order" kernel.
 *
 * Three original scenes (spring / summer / autumn) each define six stylised flowers and four
 * three-stem bouquet orders. Each order shows its stems in sequence; tap the flower for the next
 * stem in order to place it. A wrong tap costs points, two seconds and the order's perfect streak.
 * Completing all orders before the timer runs out clears the run. Pure state, no DOM / timers.
 */

import { streakBonus } from '@games/interact';

export type FlowerScene = 'spring' | 'summer' | 'autumn';
export type FlowerDifficulty = 'easy' | 'normal' | 'hard';
export type FlowerKind = 'tulip' | 'daisy' | 'bell' | 'sun' | 'puff' | 'leaf';

export const FLOWER_WRONG_POINTS = 10;
export const FLOWER_WRONG_PENALTY_MS = 2000;
export const FLOWER_ORDER_SIZE = 3;

export interface FlowerDef {
  id: string;
  name: string;
  /** Main petal / leaf color (hex) used by the procedural SVG renderer. */
  color: string;
  /** Secondary accent color (center / highlight). */
  accent: string;
  kind: FlowerKind;
}

export interface FlowerSceneDef {
  id: FlowerScene;
  name: string;
  flowers: readonly FlowerDef[];
  orders: readonly (readonly string[])[];
}

export const FLOWER_SCENES: Record<FlowerScene, FlowerSceneDef> = {
  spring: {
    id: 'spring',
    name: '春日花语',
    flowers: [
      { id: 'tulip', name: '郁金香', color: '#f472b6', accent: '#fbcfe8', kind: 'tulip' },
      { id: 'daisy', name: '雏菊', color: '#ffffff', accent: '#f59e0b', kind: 'daisy' },
      { id: 'bell', name: '铃兰', color: '#f8fafc', accent: '#86efac', kind: 'bell' },
      { id: 'pansy', name: '三色堇', color: '#a78bfa', accent: '#fde68a', kind: 'puff' },
      { id: 'eustoma', name: '洋桔梗', color: '#93c5fd', accent: '#fbcfe8', kind: 'bell' },
      { id: 'eucalyptus', name: '尤加利', color: '#86efac', accent: '#dcfce7', kind: 'leaf' },
    ],
    orders: [
      ['tulip', 'bell', 'eucalyptus'],
      ['daisy', 'pansy', 'eucalyptus'],
      ['pansy', 'tulip', 'eustoma'],
      ['eustoma', 'daisy', 'bell'],
    ],
  },
  summer: {
    id: 'summer',
    name: '盛夏花园',
    flowers: [
      { id: 'sunflower', name: '向日葵', color: '#facc15', accent: '#92400e', kind: 'sun' },
      { id: 'hydrangea', name: '绣球花', color: '#60a5fa', accent: '#bfdbfe', kind: 'puff' },
      { id: 'jasmine', name: '茉莉', color: '#ffffff', accent: '#fde68a', kind: 'daisy' },
      { id: 'iris', name: '鸢尾', color: '#818cf8', accent: '#fde68a', kind: 'bell' },
      { id: 'mint', name: '薄荷', color: '#34d399', accent: '#d1fae5', kind: 'leaf' },
      { id: 'eucalyptus', name: '尤加利', color: '#2dd4bf', accent: '#ccfbf1', kind: 'leaf' },
    ],
    orders: [
      ['sunflower', 'jasmine', 'mint'],
      ['hydrangea', 'iris', 'eucalyptus'],
      ['iris', 'jasmine', 'mint'],
      ['sunflower', 'hydrangea', 'eucalyptus'],
    ],
  },
  autumn: {
    id: 'autumn',
    name: '秋日私语',
    flowers: [
      { id: 'osmanthus', name: '桂花', color: '#f59e0b', accent: '#fde68a', kind: 'puff' },
      { id: 'dahlia', name: '大丽花', color: '#fb7185', accent: '#fecdd3', kind: 'sun' },
      { id: 'chrys', name: '秋菊', color: '#fbbf24', accent: '#fef3c7', kind: 'daisy' },
      { id: 'hibiscus', name: '木槿', color: '#f472b6', accent: '#fce7f3', kind: 'tulip' },
      { id: 'reed', name: '芒草', color: '#d6b98c', accent: '#f5efe0', kind: 'leaf' },
      { id: 'maple', name: '红枫', color: '#ef4444', accent: '#fecaca', kind: 'leaf' },
    ],
    orders: [
      ['osmanthus', 'dahlia', 'reed'],
      ['dahlia', 'chrys', 'maple'],
      ['chrys', 'hibiscus', 'reed'],
      ['hibiscus', 'osmanthus', 'maple'],
    ],
  },
};

export const FLOWER_SCENE_ORDER: readonly FlowerScene[] = ['spring', 'summer', 'autumn'];
export const FLOWER_DIFFICULTY_ORDER: readonly FlowerDifficulty[] = ['easy', 'normal', 'hard'];

export interface FlowerDifficultyDef {
  id: FlowerDifficulty;
  name: string;
  seconds: number;
  orders: number;
}

export const FLOWER_DIFFICULTIES: Record<FlowerDifficulty, FlowerDifficultyDef> = {
  easy: { id: 'easy', name: '轻松 75 秒', seconds: 75, orders: 3 },
  normal: { id: 'normal', name: '标准 60 秒', seconds: 60, orders: 4 },
  hard: { id: 'hard', name: '困难 50 秒', seconds: 50, orders: 5 },
};

export interface ConfigFlower {
  scene: FlowerScene;
  difficulty: FlowerDifficulty;
}

export interface FlowerDone {
  order: string[];
  orderIndex: number;
  perfect: boolean;
  points: number;
}

export interface StateFlower {
  config: ConfigFlower;
  scene: FlowerScene;
  difficulty: FlowerDifficulty;
  flowers: FlowerDef[];
  /** Expanded list of orders for this run (each order is FLOWER_ORDER_SIZE flower ids). */
  orders: string[][];
  orderIndex: number;
  totalOrders: number;
  /** Flower ids already placed in the current order, from stem 1 onwards. */
  placed: string[];
  orderMistakes: number;
  mistakes: number;
  status: 'playing' | 'done';
  cleared: boolean;
  totalMs: number;
  remainingMs: number;
  elapsedMs: number;
  completed: number;
  combo: number;
  bestCombo: number;
  score: number;
  last: FlowerDone | null;
}

export type FlowerCommand = { type: 'pick'; flower: string };

export type FlowerEvent =
  | { type: 'place'; flower: string; slot: number; filled: number }
  | { type: 'wrong'; flower: string; expected: string; mistakes: number; penaltyMs: number; score: number }
  | {
      type: 'complete';
      order: string[];
      orderIndex: number;
      perfect: boolean;
      points: number;
      combo: number;
      score: number;
      completed: number;
      remainingOrders: number;
    }
  | {
      type: 'done';
      cleared: boolean;
      score: number;
      completed: number;
      totalOrders: number;
      mistakes: number;
      bestCombo: number;
      elapsedMs: number;
      remainingMs: number;
    };

export interface FlowerStep {
  state: StateFlower;
  events: FlowerEvent[];
}

export function normalizeConfigFlower(raw?: { scene?: unknown; difficulty?: unknown } | null): ConfigFlower {
  const s = raw?.scene;
  const scene: FlowerScene = s === 'summer' || s === 'autumn' ? s : 'spring';
  const difficulty: FlowerDifficulty =
    raw?.difficulty === 'easy' || raw?.difficulty === 'hard' ? raw.difficulty : 'normal';
  return { scene, difficulty };
}

export function createStateFlower(_seed: number, rawConfig?: { scene?: unknown; difficulty?: unknown } | null): StateFlower {
  const config = normalizeConfigFlower(rawConfig);
  const sceneDef = FLOWER_SCENES[config.scene];
  const diff = FLOWER_DIFFICULTIES[config.difficulty];
  const orders: string[][] = [];
  for (let i = 0; i < diff.orders; i++) {
    const order = sceneDef.orders[i % sceneDef.orders.length] as readonly string[];
    orders.push(order.slice());
  }
  const totalMs = diff.seconds * 1000;
  return {
    config,
    scene: config.scene,
    difficulty: config.difficulty,
    flowers: sceneDef.flowers.map((f) => ({ ...f })),
    orders,
    orderIndex: 0,
    totalOrders: orders.length,
    placed: [],
    orderMistakes: 0,
    mistakes: 0,
    status: 'playing',
    cleared: false,
    totalMs,
    remainingMs: totalMs,
    elapsedMs: 0,
    completed: 0,
    combo: 0,
    bestCombo: 0,
    score: 0,
    last: null,
  };
}

function cloneState(s: StateFlower): StateFlower {
  return {
    ...s,
    config: { ...s.config },
    flowers: s.flowers.map((f) => ({ ...f })),
    orders: s.orders.map((o) => o.slice()),
    placed: s.placed.slice(),
    last: s.last ? { ...s.last, order: s.last.order.slice() } : null,
  };
}

export function flowerCurrentOrder(state: StateFlower): string[] {
  const order = state.orders[Math.min(state.orderIndex, state.orders.length - 1)];
  return order ? order.slice() : [];
}

/** The flower id the next tap should pick, or '' when the run is finished. */
export function flowerNextRequired(state: StateFlower): string {
  if (state.status !== 'playing') return '';
  const order = state.orders[state.orderIndex];
  if (!order) return '';
  return order[state.placed.length] ?? '';
}

/** Stems still missing in the current order. */
export function flowerOrderRemaining(state: StateFlower): number {
  return Math.max(0, FLOWER_ORDER_SIZE - state.placed.length);
}

function doneEvent(state: StateFlower, cleared: boolean): Extract<FlowerEvent, { type: 'done' }> {
  return {
    type: 'done',
    cleared,
    score: state.score,
    completed: state.completed,
    totalOrders: state.totalOrders,
    mistakes: state.mistakes,
    bestCombo: state.bestCombo,
    elapsedMs: state.elapsedMs,
    remainingMs: state.remainingMs,
  };
}

export function dispatchFlower(state: StateFlower, command: FlowerCommand): FlowerStep {
  const events: FlowerEvent[] = [];
  const next = cloneState(state);
  if (next.status !== 'playing') return { state: next, events };
  if (command.type !== 'pick') return { state: next, events };
  if (!next.flowers.some((f) => f.id === command.flower)) return { state: next, events };

  const order = next.orders[next.orderIndex];
  if (!order) return { state: next, events };
  const expected = order[next.placed.length] ?? '';

  if (command.flower === expected) {
    next.placed.push(command.flower);
    const slot = next.placed.length - 1;
    events.push({ type: 'place', flower: command.flower, slot, filled: next.placed.length });
    if (next.placed.length >= order.length) {
      const perfect = next.orderMistakes === 0;
      if (perfect) {
        next.combo += 1;
        next.bestCombo = Math.max(next.bestCombo, next.combo);
      } else {
        next.combo = 0;
      }
      const points = 100 + (perfect ? streakBonus(next.combo) : 0);
      next.score += points;
      next.completed += 1;
      next.last = { order: order.slice(), orderIndex: next.orderIndex, perfect, points };
      events.push({
        type: 'complete',
        order: order.slice(),
        orderIndex: next.orderIndex,
        perfect,
        points,
        combo: next.combo,
        score: next.score,
        completed: next.completed,
        remainingOrders: Math.max(0, next.totalOrders - next.completed),
      });
      if (next.completed >= next.totalOrders) {
        next.status = 'done';
        next.cleared = true;
        events.push(doneEvent(next, true));
      } else {
        next.orderIndex += 1;
        next.placed = [];
        next.orderMistakes = 0;
      }
    }
    return { state: next, events };
  }

  next.mistakes += 1;
  next.orderMistakes += 1;
  next.combo = 0;
  next.score = Math.max(0, next.score - FLOWER_WRONG_POINTS);
  const penaltyMs = Math.min(FLOWER_WRONG_PENALTY_MS, next.remainingMs);
  next.remainingMs -= penaltyMs;
  events.push({
    type: 'wrong',
    flower: command.flower,
    expected,
    mistakes: next.mistakes,
    penaltyMs,
    score: next.score,
  });
  if (next.remainingMs <= 0) {
    next.status = 'done';
    next.cleared = false;
    events.push(doneEvent(next, false));
  }
  return { state: next, events };
}

export function tickFlower(state: StateFlower, dtMs: number): FlowerStep {
  const events: FlowerEvent[] = [];
  if (state.status !== 'playing') return { state, events };
  const dt = Math.max(0, Number.isFinite(dtMs) ? dtMs : 0);
  if (dt <= 0) return { state, events };
  const remainingMs = Math.max(0, state.remainingMs - dt);
  const next: StateFlower = { ...state, remainingMs, elapsedMs: state.elapsedMs + dt };
  if (remainingMs <= 0) {
    next.status = 'done';
    next.cleared = false;
    events.push(doneEvent(next, false));
  }
  return { state: next, events };
}