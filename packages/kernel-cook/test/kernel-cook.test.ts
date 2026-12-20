import { describe, expect, it } from 'vitest';
import {
  COOK_DIFFICULTIES,
  COOK_SCENES,
  COOK_WRONG_PENALTY_MS,
  COOK_WRONG_POINTS,
  cookCurrentDish,
  cookNeedRemaining,
  createStateCook,
  dispatchCook,
  normalizeConfigCook,
  tickCook,
  type CookEvent,
  type StateCook,
} from '../src/index';

function fillDish(state: StateCook): StateCook {
  let cur = state;
  const dish = cookCurrentDish(cur);
  for (const need of dish.need) {
    for (let i = 0; i < need.count; i++) {
      const res = dispatchCook(cur, { type: 'add', ingredient: need.ing });
      const bad = res.events.find((e) => e.type === 'wrong');
      expect(bad, `unexpected wrong for ${need.ing}`).toBeUndefined();
      cur = res.state;
    }
  }
  return cur;
}

function stirAndSettle(state: StateCook, dt = 4000): { state: StateCook; events: CookEvent[] } {
  const start = dispatchCook(state, { type: 'stirStart' });
  expect(start.events.some((e) => e.type === 'stirStart')).toBe(true);
  const step = tickCook(start.state, dt);
  return { state: step.state, events: [...start.events, ...step.events] };
}

describe('kernel-cook config', () => {
  it('normalizes unknown or missing config to home / normal', () => {
    expect(normalizeConfigCook(null)).toEqual({ scene: 'home', difficulty: 'normal' });
    expect(normalizeConfigCook({ scene: 'sweet', difficulty: 'easy' })).toEqual({ scene: 'sweet', difficulty: 'easy' });
    expect(normalizeConfigCook({ scene: 'nope', difficulty: 'insane' })).toEqual({ scene: 'home', difficulty: 'normal' });
  });

  it('builds scene ingredients and cycles dishes for longer runs', () => {
    const easy = createStateCook(1, { scene: 'home', difficulty: 'easy' });
    expect(easy.dishes).toHaveLength(3);
    expect(easy.dishes.map((d) => d.id)).toEqual(['tomato-egg', 'pepper-potato', 'pepper-egg']);
    expect(easy.ingredients).toHaveLength(6);
    expect(easy.stirTargetMs).toBe(COOK_DIFFICULTIES.easy.stirMs);

    const normal = createStateCook(2, { scene: 'veg', difficulty: 'normal' });
    expect(normal.dishes).toHaveLength(4);
    expect(normal.dishes[3]?.id).toBe(normal.dishes[0]?.id);
    expect(normal.dishes.map((d) => d.id)).toEqual(['garlic-greens', 'mushroom-tofu', 'chili-cucumber', 'garlic-greens']);

    const hard = createStateCook(3, { scene: 'sweet', difficulty: 'hard' });
    expect(hard.dishes).toHaveLength(5);
    expect(hard.totalDishes).toBe(5);
    expect(hard.remainingMs).toBe(COOK_DIFFICULTIES.hard.seconds * 1000);
  });

  it('keeps every scene dish solvable with its own ingredient list', () => {
    for (const scene of Object.values(COOK_SCENES)) {
      const ids = new Set(scene.ingredients.map((it) => it.id));
      expect(scene.ingredients).toHaveLength(6);
      expect(scene.dishes).toHaveLength(3);
      for (const dish of scene.dishes) {
        expect(dish.need.length).toBeGreaterThanOrEqual(2);
        for (const need of dish.need) {
          expect(ids.has(need.ing), `${dish.id} needs unknown ${need.ing}`).toBe(true);
          expect(need.count).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe('kernel-cook ingredient phase', () => {
  it('accepts required ingredients in any order and tracks remaining taps', () => {
    const s0 = createStateCook(7, { scene: 'home', difficulty: 'normal' });
    expect(cookNeedRemaining(s0)).toBe(4);
    const a = dispatchCook(s0, { type: 'add', ingredient: 'egg' });
    expect(a.state.added[s0.ingredients.findIndex((it) => it.id === 'egg')]).toBe(1);
    expect(a.events).toEqual([{ type: 'add', ingredient: 'egg', added: 1, need: 1 }]);
    expect(cookNeedRemaining(a.state)).toBe(3);
    const b = dispatchCook(a.state, { type: 'add', ingredient: 'tomato' });
    const c = dispatchCook(b.state, { type: 'add', ingredient: 'tomato' });
    expect(cookNeedRemaining(c.state)).toBe(1);
    expect(c.events[0]).toMatchObject({ type: 'add', ingredient: 'tomato', added: 2, need: 2 });
  });

  it('rejects stir attempts until every ingredient is added', () => {
    const s0 = createStateCook(7, { scene: 'veg', difficulty: 'normal' });
    const res = dispatchCook(s0, { type: 'stirStart' });
    expect(res.state.holding).toBe(false);
    expect(res.events).toEqual([{ type: 'notReady' }]);
  });

  it('penalizes a wrong ingredient with score, time and mistakes', () => {
    const s0 = createStateCook(7, { scene: 'home', difficulty: 'normal' });
    s0.score = 50;
    const res = dispatchCook(s0, { type: 'add', ingredient: 'potato' });
    expect(res.state.mistakes).toBe(1);
    expect(res.state.dishMistakes).toBe(1);
    expect(res.state.score).toBe(50 - COOK_WRONG_POINTS);
    expect(res.state.remainingMs).toBe(s0.remainingMs - COOK_WRONG_PENALTY_MS);
    expect(res.events[0]).toMatchObject({ type: 'wrong', ingredient: 'potato', expected: 'tomato', penaltyMs: 2000 });
  });

  it('treats an extra tap beyond the required count as wrong and ignores unknown ids', () => {
    const s0 = createStateCook(7, { scene: 'sweet', difficulty: 'normal' });
    const first = dispatchCook(s0, { type: 'add', ingredient: 'lotus' });
    expect(first.events[0]?.type).toBe('add');
    const second = dispatchCook(first.state, { type: 'add', ingredient: 'lotus' });
    expect(second.events[0]?.type).toBe('wrong');
    expect(second.state.mistakes).toBe(1);
    const unknown = dispatchCook(second.state, { type: 'add', ingredient: 'ghost' });
    expect(unknown.events).toHaveLength(0);
    expect(unknown.state.mistakes).toBe(1);
  });
});

describe('kernel-cook stirring and serving', () => {
  it('pauses the stir meter while not holding and resumes on the next hold', () => {
    let s = fillDish(createStateCook(7, { scene: 'home', difficulty: 'easy' }));
    const started = dispatchCook(s, { type: 'stirStart' });
    const half = tickCook(started.state, 400);
    expect(half.events).toHaveLength(0);
    expect(half.state.stirMs).toBe(400);
    const released = dispatchCook(half.state, { type: 'stirEnd' });
    expect(released.state.holding).toBe(false);
    const idle = tickCook(released.state, 500);
    expect(idle.state.stirMs).toBe(400);
    const again = dispatchCook(idle.state, { type: 'stirStart' });
    const done = tickCook(again.state, 400);
    expect(done.events[0]).toMatchObject({ type: 'served', dish: 'tomato-egg', perfect: true, points: 100, combo: 1 });
    expect(done.state.served).toBe(1);
    expect(done.state.dishIndex).toBe(1);
    expect(done.state.added.every((n) => n === 0)).toBe(true);
    expect(done.state.stirMs).toBe(0);
  });

  it('awards growing streak bonuses for perfect dishes', () => {
    let s = createStateCook(7, { scene: 'home', difficulty: 'easy' });
    const points: number[] = [];
    for (let i = 0; i < 3; i++) {
      s = fillDish(s);
      const res = stirAndSettle(s);
      const served = res.events.find((e) => e.type === 'served');
      expect(served).toMatchObject({ type: 'served', perfect: true });
      points.push((served as Extract<CookEvent, { type: 'served' }>).points);
      s = res.state;
    }
    expect(points).toEqual([100, 120, 140]);
    expect(s.status).toBe('done');
    expect(s.cleared).toBe(true);
    expect(s.score).toBe(360);
    expect(s.combo).toBe(3);
    expect(s.bestCombo).toBe(3);
  });

  it('clears the full normal run with 4 dishes and emits done once', () => {
    let s = createStateCook(9, { scene: 'veg', difficulty: 'normal' });
    const all: CookEvent[] = [];
    for (let i = 0; i < 4; i++) {
      expect(s.status).toBe('playing');
      s = fillDish(s);
      const res = stirAndSettle(s);
      all.push(...res.events);
      s = res.state;
    }
    expect(s.status).toBe('done');
    expect(s.cleared).toBe(true);
    expect(s.served).toBe(4);
    expect(s.score).toBe(520);
    expect(all.filter((e) => e.type === 'done')).toHaveLength(1);
    const done = all.find((e) => e.type === 'done');
    expect(done).toMatchObject({ type: 'done', cleared: true, score: 520, served: 4, totalDishes: 4, mistakes: 0, bestCombo: 4 });
    // Further commands are ignored once done.
    const after = dispatchCook(s, { type: 'add', ingredient: 'greens' });
    expect(after.events).toHaveLength(0);
    expect(tickCook(s, 100).events).toHaveLength(0);
  });

  it('a mistake on a dish resets the streak and that dish earns no bonus', () => {
    let s = createStateCook(7, { scene: 'home', difficulty: 'normal' });
    s = fillDish(s);
    s = stirAndSettle(s).state; // first dish perfect: combo 1, 100
    // Second dish: add one wrong ingredient, then finish it properly.
    const wrong = dispatchCook(s, { type: 'add', ingredient: 'tomato' });
    s = fillDish(wrong.state);
    const res = stirAndSettle(s);
    const served = res.events.find((e) => e.type === 'served');
    expect(served).toMatchObject({ dish: 'pepper-potato', perfect: false, points: 100, combo: 0 });
    expect(res.state.score).toBe(185); // 100 from dish 1, -15 for the wrong tap, +100 for dish 2
    expect(res.state.combo).toBe(0);
    // Third dish perfect again: combo 1, bonus 0 -> 100.
    s = fillDish(res.state);
    const third = stirAndSettle(s);
    expect(third.events.find((e) => e.type === 'served')).toMatchObject({ perfect: true, points: 100, combo: 1 });
    expect(third.state.score).toBe(285);
  });
});

describe('kernel-cook timeout and guards', () => {
  it('ends the run as not cleared when the timer runs out', () => {
    const s0 = createStateCook(7, { scene: 'home', difficulty: 'hard' });
    const res = tickCook(s0, 999_999);
    expect(res.state.status).toBe('done');
    expect(res.state.cleared).toBe(false);
    expect(res.state.remainingMs).toBe(0);
    expect(res.events).toEqual([
      {
        type: 'done',
        cleared: false,
        score: 0,
        served: 0,
        totalDishes: 5,
        mistakes: 0,
        bestCombo: 0,
        elapsedMs: 999_999,
        remainingMs: 0,
      },
    ]);
  });

  it('a wrong tap that empties the clock ends the run immediately', () => {
    const s0 = createStateCook(7, { scene: 'home', difficulty: 'normal' });
    s0.remainingMs = 1500;
    const res = dispatchCook(s0, { type: 'add', ingredient: 'potato' });
    expect(res.events.map((e) => e.type)).toEqual(['wrong', 'done']);
    expect(res.state.status).toBe('done');
    expect(res.state.cleared).toBe(false);
    expect(res.state.remainingMs).toBe(0);
  });

  it('ignores zero or negative frame deltas and stray stirEnd commands', () => {
    const s0 = createStateCook(7, { scene: 'home', difficulty: 'normal' });
    expect(tickCook(s0, 0)).toEqual({ state: s0, events: [] });
    expect(tickCook(s0, -100)).toEqual({ state: s0, events: [] });
    const end = dispatchCook(s0, { type: 'stirEnd' });
    expect(end.events).toHaveLength(0);
    expect(end.state.holding).toBe(false);
  });
});