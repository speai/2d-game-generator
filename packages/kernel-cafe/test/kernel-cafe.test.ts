import { describe, expect, it } from 'vitest';
import { createIdleState } from '@games/idle';
import {
  CAFE_IDLE,
  CAFE_RECIPES,
  CAFE_SHIFT_MS,
  cafeActiveRecipe,
  cafePassiveRate,
  cafePaceMs,
  cafeRecipe,
  cafeUpgradeCost,
  createStateCafe,
  dispatchCafe,
  normalizeConfigCafe,
  tickCafe,
  type ConfigCafe,
  type StateCafe,
} from '../src/index';

function completedOrder(seed: number, config: ConfigCafe): { state: StateCafe; recipeId: string; steps: string[]; tip: number; combo: number } {
  const state = createStateCafe(seed, config);
  const recipe = cafeActiveRecipe(state)!;
  let s = state;
  let lastTip = 0;
  let lastCombo = 0;
  for (const ingredient of recipe.steps) {
    const res = dispatchCafe(s, { type: 'add', ingredient });
    s = res.state;
    const served = res.events.find((e) => e.type === 'served');
    if (served && served.type === 'served') {
      lastTip = served.tip;
      lastCombo = served.combo;
    }
  }
  expect(s.served).toBe(1);
  return { state: s, recipeId: recipe.id, steps: [...recipe.steps], tip: lastTip, combo: lastCombo };
}

describe('kernel-cafe', () => {
  it('normalizes config, tunes pace and lists three valid recipes', () => {
    expect(normalizeConfigCafe()).toEqual({ pace: 'relaxed', mode: 'timed' });
    expect(normalizeConfigCafe({ pace: 'rush', mode: 'endless' })).toEqual({ pace: 'rush', mode: 'endless' });
    expect(normalizeConfigCafe({ pace: 'x', mode: 'y' })).toEqual({ pace: 'relaxed', mode: 'timed' });
    const relaxed = cafePaceMs({ pace: 'relaxed', mode: 'timed' });
    const rush = cafePaceMs({ pace: 'rush', mode: 'timed' });
    expect(rush.patienceMs).toBeLessThan(relaxed.patienceMs);
    expect(rush.spawnMs).toBeLessThan(relaxed.spawnMs);
    expect(rush.wrongPenaltyMs).toBeGreaterThan(relaxed.wrongPenaltyMs);
    expect(CAFE_RECIPES.map((r) => r.id)).toEqual(['americano', 'latte', 'cocoa']);
    for (const r of CAFE_RECIPES) {
      expect(r.steps.length).toBeGreaterThanOrEqual(2);
      expect(r.tip).toBeGreaterThan(0);
      expect(cafeRecipe(r.id)).toBe(r);
    }
    expect(CAFE_IDLE.baseRate).toBe(1);
  });

  it('creates a deterministic opening order and clock for the chosen mode', () => {
    const a = createStateCafe(42, { pace: 'relaxed', mode: 'timed' });
    const b = createStateCafe(42, { pace: 'relaxed', mode: 'timed' });
    expect(a.active).toEqual(b.active);
    expect(a.active?.step).toBe(0);
    expect(a.active?.order.id).toBe(1);
    expect(a.active?.order.patienceMs).toBe(cafePaceMs(a.config).patienceMs);
    expect(a.timeLeftMs).toBe(CAFE_SHIFT_MS);
    expect(a.queue).toEqual([]);
    expect(a.status).toBe('playing');
    const endless = createStateCafe(42, { pace: 'rush', mode: 'endless' });
    expect(endless.timeLeftMs).toBe(0);
    const saved = { ...createIdleState(100), level: 2, balance: 55, totalEarned: 99 };
    const restored = createStateCafe(1, null, saved, 200);
    expect(restored.idle).toEqual(saved);
    expect(createStateCafe(1, null, null, 777).idle.lastAt).toBe(777);
  });

  it('advances steps and serves an order with combo tip, coins and queue promotion', () => {
    const config: ConfigCafe = { pace: 'relaxed', mode: 'timed' };
    const start = createStateCafe(8, config);
    const recipe = cafeActiveRecipe(start)!;
    const queued = tickCafe(start, cafePaceMs(config).spawnMs); // spawns order #2 behind the counter
    expect(queued.events.some((e) => e.type === 'spawn')).toBe(true);
    expect(queued.state.queue).toHaveLength(1);
    let s = queued.state;
    for (let i = 0; i < recipe.steps.length; i++) {
      const res = dispatchCafe(s, { type: 'add', ingredient: recipe.steps[i]! });
      s = res.state;
      if (i < recipe.steps.length - 1) {
        expect(res.events[0]).toMatchObject({ type: 'step', step: i + 1, steps: recipe.steps.length });
      } else {
        const served = res.events[0];
        expect(served).toMatchObject({ type: 'served', recipe: recipe.id, combo: 1, tip: recipe.tip + 2 });
        if (served.type === 'served') expect(served.coins).toBeGreaterThanOrEqual(recipe.tip + 2);
      }
    }
    expect(s.served).toBe(1);
    expect(s.combo).toBe(1);
    expect(s.bestCombo).toBe(1);
    expect(s.queue).toHaveLength(0);
    expect(s.active?.order.id).toBe(2);
    expect(s.active?.step).toBe(0);
    expect(s.idle.balance).toBeGreaterThanOrEqual(recipe.tip + 2);
  });

  it('serves the same order twice to grow the combo tip up to the cap', () => {
    const config: ConfigCafe = { pace: 'relaxed', mode: 'timed' };
    let s = createStateCafe(5, config);
    const tips: number[] = [];
    for (let n = 1; n <= 2; n++) {
      const recipe = cafeActiveRecipe(s)!;
      for (const ingredient of recipe.steps) {
        const res = dispatchCafe(s, { type: 'add', ingredient });
        s = res.state;
        const served = res.events.find((e) => e.type === 'served');
        if (served && served.type === 'served') {
          expect(served.combo).toBe(n);
          tips.push(served.tip - recipe.tip);
        }
      }
      if (n === 1) {
        // Make sure there is a second order at the counter: spawn one manually through time.
        s = tickCafe(s, cafePaceMs(config).spawnMs).state;
        // If the active slot is empty and the spawn happened in the same tick, it was promoted already.
        expect(s.active).not.toBeNull();
      }
    }
    expect(tips).toEqual([2, 4]);
    expect(s.bestCombo).toBe(2);
  });

  it('penalises wrong ingredients, resets combo and expires the order when patience hits zero', () => {
    const config: ConfigCafe = { pace: 'rush', mode: 'endless' };
    const start = createStateCafe(3, config);
    const expected = cafeActiveRecipe(start)!.steps[0]!;
    const wrongIngredient = expected === 'espresso' ? 'milk' : 'espresso';
    const first = dispatchCafe(start, { type: 'add', ingredient: wrongIngredient });
    const penalty = cafePaceMs(config).wrongPenaltyMs;
    expect(first.events[0]).toEqual({
      type: 'wrong',
      ingredient: wrongIngredient,
      expected,
      patienceMs: start.active!.order.patienceMs - penalty,
    });
    expect(first.state.wrongs).toBe(1);
    expect(first.state.combo).toBe(0);
    expect(first.state.active?.order.patienceMs).toBe(start.active!.order.patienceMs - penalty);
    expect(dispatchCafe(start, { type: 'add', ingredient: 'sand' as never }).events).toEqual([]);

    let s = start;
    const hits = Math.ceil(cafePaceMs(config).patienceMs / penalty);
    let missedEvent = false;
    for (let i = 0; i < hits; i++) {
      const res = dispatchCafe(s, { type: 'add', ingredient: wrongIngredient });
      s = res.state;
      if (res.events.some((e) => e.type === 'missed')) missedEvent = true;
    }
    expect(missedEvent).toBe(true);
    expect(s.missed).toBe(1);
    expect(s.active).toBeNull();
    expect(s.status).toBe('playing');
  });

  it('ends timed shifts on the clock and endless shifts on the third miss', () => {
    const timed = createStateCafe(2, { pace: 'relaxed', mode: 'timed' });
    const half = tickCafe(timed, 30_000);
    expect(half.state.timeLeftMs).toBe(CAFE_SHIFT_MS - 30_000);
    expect(half.state.status).toBe('playing');
    const end = tickCafe(half.state, 30_000);
    expect(end.state.status).toBe('over');
    expect(end.state.timeLeftMs).toBe(0);
    const overEvent = end.events.find((e) => e.type === 'over');
    expect(overEvent).toMatchObject({ type: 'over', reason: 'time' });
    expect(tickCafe(end.state, 1000).events).toEqual([]);
    expect(dispatchCafe(end.state, { type: 'upgrade' }).events).toEqual([]);

    const endless = createStateCafe(2, { pace: 'relaxed', mode: 'endless' });
    const long = cafePaceMs(endless.config).patienceMs + 1;
    const r1 = tickCafe(endless, long);
    expect(r1.state.missed).toBe(1);
    expect(r1.state.status).toBe('playing');
    expect(r1.state.active).not.toBeNull();
    const r2 = tickCafe(r1.state, long);
    expect(r2.state.missed).toBe(2);
    expect(r2.state.status).toBe('playing');
    const r3 = tickCafe(r2.state, long);
    expect(r3.state.missed).toBe(3);
    expect(r3.state.status).toBe('over');
    expect(r3.events.some((e) => e.type === 'over' && e.reason === 'missed')).toBe(true);
  });

  it('accrues passive idle income and upgrades the machine with idle rules', () => {
    const s = createStateCafe(6, { pace: 'relaxed', mode: 'timed' }, null, 0);
    expect(cafePassiveRate(s)).toBe(1);
    expect(cafeUpgradeCost(s)).toBe(30);
    const t1 = tickCafe(s, 10_000);
    expect(t1.state.idle.balance).toBeCloseTo(10, 5);
    const denied = dispatchCafe(t1.state, { type: 'upgrade' });
    expect(denied.state).toBe(t1.state);
    expect(denied.events).toEqual([]);
    const t2 = tickCafe(t1.state, 20_000);
    expect(t2.state.idle.balance).toBeCloseTo(30, 5);
    const up = dispatchCafe(t2.state, { type: 'upgrade' });
    expect(up.events).toEqual([{ type: 'upgraded', level: 1, cost: 30 }]);
    expect(up.state.idle.level).toBe(1);
    expect(up.state.idle.balance).toBeCloseTo(0, 5);
    expect(cafePassiveRate(up.state)).toBeCloseTo(1.8, 5);
    expect(cafeUpgradeCost(up.state)).toBe(48);
    const t3 = tickCafe(up.state, 10_000);
    expect(t3.state.idle.balance).toBeCloseTo(18, 5);
  });

  it('keeps state deterministic across two identical command sequences', () => {
    const run = () => {
      let s = createStateCafe(77, { pace: 'relaxed', mode: 'timed' });
      const r1 = cafeActiveRecipe(s)!;
      for (const ingredient of r1.steps) s = dispatchCafe(s, { type: 'add', ingredient }).state;
      s = tickCafe(s, 4000).state;
      const r2 = cafeActiveRecipe(s);
      if (r2) s = dispatchCafe(s, { type: 'add', ingredient: r2.steps[0]! }).state;
      return s;
    };
    expect(run()).toEqual(run());
    const done = completedOrder(1, { pace: 'relaxed', mode: 'timed' });
    expect(done.combo).toBe(1);
    expect(done.tip).toBeGreaterThan(0);
    expect(done.steps.length).toBeGreaterThanOrEqual(2);
  });
});