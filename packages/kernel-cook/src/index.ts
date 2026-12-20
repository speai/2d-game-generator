/**
 * kernel-cook — deterministic "gather ingredients, then hold to stir" cooking kernel.
 *
 * Three original scenes (home / veg / sweet) each provide six everyday ingredients and three
 * original dishes. Tap the ingredients a dish needs (any order, exact counts), then press and
 * hold the stir button until the wok fills. A wrong ingredient costs points, 2 seconds and the
 * dish's perfect streak. Pure state, no DOM / timers.
 */

import { holdProgress, streakBonus } from '@games/interact';

export type CookScene = 'home' | 'veg' | 'sweet';
export type CookDifficulty = 'easy' | 'normal' | 'hard';

export const COOK_WRONG_POINTS = 15;
export const COOK_WRONG_PENALTY_MS = 2000;

export interface CookIngredientDef {
  id: string;
  name: string;
}

export interface CookNeed {
  ing: string;
  count: number;
}

export interface CookDishDef {
  id: string;
  name: string;
  need: readonly CookNeed[];
}

export interface CookSceneDef {
  id: CookScene;
  name: string;
  ingredients: readonly CookIngredientDef[];
  dishes: readonly CookDishDef[];
}

export const COOK_SCENES: Record<CookScene, CookSceneDef> = {
  home: {
    id: 'home',
    name: '家常小炒',
    ingredients: [
      { id: 'tomato', name: '番茄' },
      { id: 'egg', name: '鸡蛋' },
      { id: 'scallion', name: '葱花' },
      { id: 'potato', name: '土豆' },
      { id: 'pepper', name: '青椒' },
      { id: 'garlic', name: '蒜末' },
    ],
    dishes: [
      {
        id: 'tomato-egg',
        name: '番茄炒蛋',
        need: [
          { ing: 'tomato', count: 2 },
          { ing: 'egg', count: 1 },
          { ing: 'scallion', count: 1 },
        ],
      },
      {
        id: 'pepper-potato',
        name: '青椒土豆丝',
        need: [
          { ing: 'potato', count: 1 },
          { ing: 'pepper', count: 1 },
          { ing: 'garlic', count: 1 },
        ],
      },
      {
        id: 'pepper-egg',
        name: '青椒炒蛋',
        need: [
          { ing: 'egg', count: 1 },
          { ing: 'pepper', count: 1 },
          { ing: 'scallion', count: 1 },
        ],
      },
    ],
  },
  veg: {
    id: 'veg',
    name: '清淡素菜',
    ingredients: [
      { id: 'greens', name: '青菜' },
      { id: 'mushroom', name: '香菇' },
      { id: 'tofu', name: '豆腐' },
      { id: 'cucumber', name: '黄瓜' },
      { id: 'garlic', name: '蒜末' },
      { id: 'chili', name: '小米椒' },
    ],
    dishes: [
      {
        id: 'garlic-greens',
        name: '蒜蓉青菜',
        need: [
          { ing: 'greens', count: 2 },
          { ing: 'garlic', count: 1 },
        ],
      },
      {
        id: 'mushroom-tofu',
        name: '香菇豆腐',
        need: [
          { ing: 'mushroom', count: 1 },
          { ing: 'tofu', count: 2 },
        ],
      },
      {
        id: 'chili-cucumber',
        name: '酸辣黄瓜',
        need: [
          { ing: 'cucumber', count: 2 },
          { ing: 'chili', count: 1 },
          { ing: 'garlic', count: 1 },
        ],
      },
    ],
  },
  sweet: {
    id: 'sweet',
    name: '暖心甜点',
    ingredients: [
      { id: 'lotus', name: '藕粉' },
      { id: 'osmanthus', name: '桂花' },
      { id: 'redbean', name: '红豆' },
      { id: 'riceball', name: '小圆子' },
      { id: 'purple', name: '紫米' },
      { id: 'coconut', name: '椰浆' },
    ],
    dishes: [
      {
        id: 'osmanthus-lotus',
        name: '桂花藕粉',
        need: [
          { ing: 'lotus', count: 1 },
          { ing: 'osmanthus', count: 1 },
        ],
      },
      {
        id: 'redbean-riceball',
        name: '红豆圆子',
        need: [
          { ing: 'redbean', count: 1 },
          { ing: 'riceball', count: 2 },
        ],
      },
      {
        id: 'coconut-purple',
        name: '椰香紫米露',
        need: [
          { ing: 'purple', count: 1 },
          { ing: 'coconut', count: 1 },
          { ing: 'redbean', count: 1 },
        ],
      },
    ],
  },
};

export const COOK_SCENE_ORDER: readonly CookScene[] = ['home', 'veg', 'sweet'];
export const COOK_DIFFICULTY_ORDER: readonly CookDifficulty[] = ['easy', 'normal', 'hard'];

export interface CookDifficultyDef {
  id: CookDifficulty;
  name: string;
  seconds: number;
  dishes: number;
  stirMs: number;
}

export const COOK_DIFFICULTIES: Record<CookDifficulty, CookDifficultyDef> = {
  easy: { id: 'easy', name: '轻松 75 秒', seconds: 75, dishes: 3, stirMs: 700 },
  normal: { id: 'normal', name: '标准 60 秒', seconds: 60, dishes: 4, stirMs: 900 },
  hard: { id: 'hard', name: '困难 50 秒', seconds: 50, dishes: 5, stirMs: 1100 },
};

export interface ConfigCook {
  scene: CookScene;
  difficulty: CookDifficulty;
}

export interface CookServed {
  dish: string;
  dishName: string;
  perfect: boolean;
  points: number;
}

export interface StateCook {
  config: ConfigCook;
  scene: CookScene;
  difficulty: CookDifficulty;
  ingredients: CookIngredientDef[];
  dishes: CookDishDef[];
  dishIndex: number;
  totalDishes: number;
  /** How many of each scene ingredient have been added to the current dish. */
  added: number[];
  dishMistakes: number;
  mistakes: number;
  holding: boolean;
  stirMs: number;
  stirTargetMs: number;
  status: 'playing' | 'done';
  cleared: boolean;
  totalMs: number;
  remainingMs: number;
  elapsedMs: number;
  served: number;
  combo: number;
  bestCombo: number;
  score: number;
  last: CookServed | null;
}

export type CookCommand =
  | { type: 'add'; ingredient: string }
  | { type: 'stirStart' }
  | { type: 'stirEnd' };

export type CookEvent =
  | { type: 'add'; ingredient: string; added: number; need: number }
  | { type: 'wrong'; ingredient: string; expected: string; mistakes: number; penaltyMs: number; score: number }
  | { type: 'stirStart' }
  | { type: 'stirEnd' }
  | { type: 'notReady' }
  | {
      type: 'served';
      dish: string;
      dishName: string;
      perfect: boolean;
      points: number;
      combo: number;
      score: number;
      served: number;
      remainingDishes: number;
    }
  | {
      type: 'done';
      cleared: boolean;
      score: number;
      served: number;
      totalDishes: number;
      mistakes: number;
      bestCombo: number;
      elapsedMs: number;
      remainingMs: number;
    };

export interface CookStep {
  state: StateCook;
  events: CookEvent[];
}

export function normalizeConfigCook(raw?: { scene?: unknown; difficulty?: unknown } | null): ConfigCook {
  const s = raw?.scene;
  const scene: CookScene = s === 'veg' || s === 'sweet' ? s : 'home';
  const difficulty: CookDifficulty =
    raw?.difficulty === 'easy' || raw?.difficulty === 'hard' ? raw.difficulty : 'normal';
  return { scene, difficulty };
}

export function createStateCook(_seed: number, rawConfig?: { scene?: unknown; difficulty?: unknown } | null): StateCook {
  const config = normalizeConfigCook(rawConfig);
  const sceneDef = COOK_SCENES[config.scene];
  const diff = COOK_DIFFICULTIES[config.difficulty];
  const dishes: CookDishDef[] = [];
  for (let i = 0; i < diff.dishes; i++) {
    const dish = sceneDef.dishes[i % sceneDef.dishes.length] as CookDishDef;
    dishes.push({ ...dish, need: dish.need.map((n) => ({ ...n })) });
  }
  const totalMs = diff.seconds * 1000;
  return {
    config,
    scene: config.scene,
    difficulty: config.difficulty,
    ingredients: sceneDef.ingredients.map((it) => ({ ...it })),
    dishes,
    dishIndex: 0,
    totalDishes: dishes.length,
    added: sceneDef.ingredients.map(() => 0),
    dishMistakes: 0,
    mistakes: 0,
    holding: false,
    stirMs: 0,
    stirTargetMs: diff.stirMs,
    status: 'playing',
    cleared: false,
    totalMs,
    remainingMs: totalMs,
    elapsedMs: 0,
    served: 0,
    combo: 0,
    bestCombo: 0,
    score: 0,
    last: null,
  };
}

function cloneState(s: StateCook): StateCook {
  return {
    ...s,
    config: { ...s.config },
    ingredients: s.ingredients.map((it) => ({ ...it })),
    dishes: s.dishes.map((d) => ({ ...d, need: d.need.map((n) => ({ ...n })) })),
    added: s.added.slice(),
    last: s.last ? { ...s.last } : null,
  };
}

export function cookCurrentDish(state: StateCook): CookDishDef {
  return state.dishes[Math.min(state.dishIndex, state.dishes.length - 1)] as CookDishDef;
}

/** Total ingredient taps still missing for the current dish. */
export function cookNeedRemaining(state: StateCook): number {
  const dish = cookCurrentDish(state);
  let missing = 0;
  for (const need of dish.need) {
    const idx = state.ingredients.findIndex((it) => it.id === need.ing);
    const have = idx >= 0 ? (state.added[idx] ?? 0) : 0;
    missing += Math.max(0, need.count - have);
  }
  return missing;
}

function canStir(state: StateCook): boolean {
  return cookNeedRemaining(state) === 0;
}

function doneEvent(state: StateCook, cleared: boolean): Extract<CookEvent, { type: 'done' }> {
  return {
    type: 'done',
    cleared,
    score: state.score,
    served: state.served,
    totalDishes: state.totalDishes,
    mistakes: state.mistakes,
    bestCombo: state.bestCombo,
    elapsedMs: state.elapsedMs,
    remainingMs: state.remainingMs,
  };
}

/** Finish the current dish (called when the stir meter fills). Mutates `next`. */
function serveDish(next: StateCook, events: CookEvent[]): void {
  const dish = cookCurrentDish(next);
  const perfect = next.dishMistakes === 0;
  if (perfect) {
    next.combo += 1;
    next.bestCombo = Math.max(next.bestCombo, next.combo);
  } else {
    next.combo = 0;
  }
  const points = 100 + (perfect ? streakBonus(next.combo) : 0);
  next.score += points;
  next.served += 1;
  next.last = { dish: dish.id, dishName: dish.name, perfect, points };
  next.holding = false;
  events.push({
    type: 'served',
    dish: dish.id,
    dishName: dish.name,
    perfect,
    points,
    combo: next.combo,
    score: next.score,
    served: next.served,
    remainingDishes: Math.max(0, next.totalDishes - next.served),
  });
  if (next.served >= next.totalDishes) {
    next.status = 'done';
    next.cleared = true;
    events.push(doneEvent(next, true));
    return;
  }
  next.dishIndex += 1;
  next.added = next.ingredients.map(() => 0);
  next.dishMistakes = 0;
  next.stirMs = 0;
}

export function dispatchCook(state: StateCook, command: CookCommand): CookStep {
  const events: CookEvent[] = [];
  const next = cloneState(state);
  if (next.status !== 'playing') return { state: next, events };

  if (command.type === 'add') {
    const idx = next.ingredients.findIndex((it) => it.id === command.ingredient);
    if (idx < 0) return { state: next, events };
    const dish = cookCurrentDish(next);
    const need = dish.need.find((n) => n.ing === command.ingredient);
    const have = next.added[idx] ?? 0;
    if (need && have < need.count) {
      const added = have + 1;
      next.added[idx] = added;
      events.push({ type: 'add', ingredient: command.ingredient, added, need: need.count });
      return { state: next, events };
    }
    // Not part of this dish, or already added enough: penalty.
    const expected = dish.need.find((n) => {
      const i = next.ingredients.findIndex((it) => it.id === n.ing);
      return i >= 0 && (next.added[i] ?? 0) < n.count;
    });
    next.mistakes += 1;
    next.dishMistakes += 1;
    next.combo = 0;
    next.score = Math.max(0, next.score - COOK_WRONG_POINTS);
    const penaltyMs = Math.min(COOK_WRONG_PENALTY_MS, next.remainingMs);
    next.remainingMs -= penaltyMs;
    events.push({
      type: 'wrong',
      ingredient: command.ingredient,
      expected: expected?.ing ?? '',
      mistakes: next.mistakes,
      penaltyMs,
      score: next.score,
    });
    if (next.remainingMs <= 0) {
      next.holding = false;
      next.status = 'done';
      next.cleared = false;
      events.push(doneEvent(next, false));
    }
    return { state: next, events };
  }

  if (command.type === 'stirStart') {
    if (!canStir(next)) {
      events.push({ type: 'notReady' });
      return { state: next, events };
    }
    if (!next.holding) {
      next.holding = true;
      events.push({ type: 'stirStart' });
    }
    return { state: next, events };
  }

  if (command.type === 'stirEnd') {
    if (next.holding) {
      next.holding = false;
      events.push({ type: 'stirEnd' });
    }
    return { state: next, events };
  }

  return { state: next, events };
}

export function tickCook(state: StateCook, dtMs: number): CookStep {
  const events: CookEvent[] = [];
  if (state.status !== 'playing') return { state, events };
  const dt = Math.max(0, Number.isFinite(dtMs) ? dtMs : 0);
  if (dt <= 0) return { state, events };

  const next: StateCook = { ...state, remainingMs: Math.max(0, state.remainingMs - dt), elapsedMs: state.elapsedMs + dt };
  if (next.remainingMs <= 0) {
    next.status = 'done';
    next.cleared = false;
    next.holding = false;
    events.push(doneEvent(next, false));
    return { state: next, events };
  }

  if (next.holding && canStir(next)) {
    const hold = holdProgress(next.stirMs, dt, next.stirTargetMs, true);
    next.stirMs = hold.elapsedMs;
    if (hold.done) serveDish(next, events);
  }
  return { state: next, events };
}