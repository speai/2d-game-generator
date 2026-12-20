import { describe, expect, it } from 'vitest';
import {
  FLOWER_DIFFICULTIES,
  FLOWER_ORDER_SIZE,
  FLOWER_SCENES,
  FLOWER_WRONG_PENALTY_MS,
  FLOWER_WRONG_POINTS,
  createStateFlower,
  dispatchFlower,
  flowerCurrentOrder,
  flowerNextRequired,
  flowerOrderRemaining,
  normalizeConfigFlower,
  tickFlower,
  type FlowerEvent,
  type StateFlower,
} from '../src/index';

function finishCurrentOrder(state: StateFlower): { state: StateFlower; events: FlowerEvent[] } {
  let cur = state;
  const events: FlowerEvent[] = [];
  const remaining = flowerOrderRemaining(cur);
  for (let i = 0; i < remaining; i++) {
    const expected = flowerNextRequired(cur);
    const res = dispatchFlower(cur, { type: 'pick', flower: expected });
    expect(res.events.some((e) => e.type === 'wrong')).toBe(false);
    events.push(...res.events);
    cur = res.state;
  }
  return { state: cur, events };
}

describe('kernel-flower scenes and config', () => {
  it('normalizes unknown config to spring / normal', () => {
    expect(normalizeConfigFlower(null)).toEqual({ scene: 'spring', difficulty: 'normal' });
    expect(normalizeConfigFlower({ scene: 'autumn', difficulty: 'hard' })).toEqual({ scene: 'autumn', difficulty: 'hard' });
    expect(normalizeConfigFlower({ scene: 'winter', difficulty: 'zen' })).toEqual({ scene: 'spring', difficulty: 'normal' });
  });

  it('defines six flowers and four three-stem orders per scene with valid references', () => {
    for (const scene of Object.values(FLOWER_SCENES)) {
      expect(scene.flowers).toHaveLength(6);
      expect(scene.orders).toHaveLength(4);
      const ids = new Set(scene.flowers.map((f) => f.id));
      expect(ids.size).toBe(6);
      for (const flower of scene.flowers) {
        expect(flower.name.length).toBeGreaterThan(0);
        expect(flower.color).toMatch(/^#[0-9a-f]{6}$/i);
        expect(flower.accent).toMatch(/^#[0-9a-f]{6}$/i);
      }
      for (const order of scene.orders) {
        expect(order).toHaveLength(FLOWER_ORDER_SIZE);
        expect(new Set(order).size).toBe(FLOWER_ORDER_SIZE);
        for (const id of order) expect(ids.has(id), `${scene.id} order references ${id}`).toBe(true);
      }
    }
  });

  it('expands orders per difficulty and repeats the first order on the fifth round', () => {
    const easy = createStateFlower(1, { scene: 'spring', difficulty: 'easy' });
    expect(easy.totalOrders).toBe(3);
    expect(easy.orders).toHaveLength(3);
    expect(easy.remainingMs).toBe(FLOWER_DIFFICULTIES.easy.seconds * 1000);

    const normal = createStateFlower(1, { scene: 'summer', difficulty: 'normal' });
    expect(normal.orders).toHaveLength(4);
    expect(normal.orders[0]).toEqual(['sunflower', 'jasmine', 'mint']);
    expect(normal.orders[1]).toEqual(['hydrangea', 'iris', 'eucalyptus']);

    const hard = createStateFlower(1, { scene: 'autumn', difficulty: 'hard' });
    expect(hard.orders).toHaveLength(5);
    expect(hard.orders[4]).toEqual(hard.orders[0]);
    expect(flowerCurrentOrder(hard)).toEqual(hard.orders[0]);
    expect(flowerNextRequired(hard)).toBe(hard.orders[0]?.[0]);
    expect(flowerOrderRemaining(hard)).toBe(3);
  });
});

describe('kernel-flower picking and order completion', () => {
  it('places stems in order and emits a complete event when the bouquet fills', () => {
    const s0 = createStateFlower(1, { scene: 'spring', difficulty: 'normal' });
    const order = flowerCurrentOrder(s0);
    const a = dispatchFlower(s0, { type: 'pick', flower: order[0] as string });
    expect(a.events).toEqual([{ type: 'place', flower: order[0], slot: 0, filled: 1 }]);
    expect(a.state.placed).toEqual([order[0]]);
    expect(flowerNextRequired(a.state)).toBe(order[1]);
    const b = dispatchFlower(a.state, { type: 'pick', flower: order[1] as string });
    expect(b.events).toEqual([{ type: 'place', flower: order[1], slot: 1, filled: 2 }]);
    const c = dispatchFlower(b.state, { type: 'pick', flower: order[2] as string });
    expect(c.events[0]).toEqual({ type: 'place', flower: order[2], slot: 2, filled: 3 });
    expect(c.events[1]).toMatchObject({
      type: 'complete',
      order,
      orderIndex: 0,
      perfect: true,
      points: 100,
      combo: 1,
      score: 100,
      completed: 1,
      remainingOrders: 3,
    });
    expect(c.state.orderIndex).toBe(1);
    expect(c.state.placed).toEqual([]);
    expect(c.state.last).toEqual({ order, orderIndex: 0, perfect: true, points: 100 });
    expect(c.state.completed).toBe(1);
    expect(c.state.score).toBe(100);
    expect(c.state.combo).toBe(1);
  });

  it('penalizes wrong picks with score, time, mistakes and a broken streak', () => {
    const s0 = createStateFlower(1, { scene: 'spring', difficulty: 'normal' });
    s0.score = 40;
    const expected = flowerCurrentOrder(s0)[0];
    const wrongFlower = s0.flowers.find((f) => f.id !== expected)?.id as string;
    const res = dispatchFlower(s0, { type: 'pick', flower: wrongFlower });
    expect(res.events).toEqual([
      {
        type: 'wrong',
        flower: wrongFlower,
        expected,
        mistakes: 1,
        penaltyMs: FLOWER_WRONG_PENALTY_MS,
        score: 40 - FLOWER_WRONG_POINTS,
      },
    ]);
    expect(res.state.score).toBe(30);
    expect(res.state.remainingMs).toBe(s0.remainingMs - FLOWER_WRONG_PENALTY_MS);
    expect(res.state.mistakes).toBe(1);
    expect(res.state.orderMistakes).toBe(1);
    expect(res.state.combo).toBe(0);
    expect(res.state.placed).toEqual([]);
  });

  it('ignores flowers that are not part of the scene', () => {
    const s0 = createStateFlower(1, { scene: 'spring', difficulty: 'normal' });
    const res = dispatchFlower(s0, { type: 'pick', flower: 'sunflower' });
    expect(res.events).toHaveLength(0);
    expect(res.state.mistakes).toBe(0);
    expect(res.state.remainingMs).toBe(s0.remainingMs);
  });

  it('treats re-picking an already placed stem as a wrong pick', () => {
    const s0 = createStateFlower(1, { scene: 'spring', difficulty: 'normal' });
    const order = flowerCurrentOrder(s0);
    const first = dispatchFlower(s0, { type: 'pick', flower: order[0] as string }).state;
    const again = dispatchFlower(first, { type: 'pick', flower: order[0] as string });
    expect(again.events[0]).toMatchObject({ type: 'wrong', flower: order[0], expected: order[1] });
    expect(again.state.placed).toEqual([order[0]]);
    expect(again.state.mistakes).toBe(1);
  });

  it('an imperfect order still earns base points but no streak and resets combo', () => {
    let s = createStateFlower(1, { scene: 'spring', difficulty: 'normal' });
    // Order 1 perfect: combo 1, 100.
    s = finishCurrentOrder(s).state;
    expect(s.score).toBe(100);
    expect(s.combo).toBe(1);
    // Order 2: one wrong pick, then finish.
    const expected = flowerNextRequired(s);
    const wrongFlower = s.flowers.find((f) => f.id !== expected)?.id as string;
    const bad = dispatchFlower(s, { type: 'pick', flower: wrongFlower });
    expect(bad.state.score).toBe(90);
    expect(bad.state.combo).toBe(0);
    const second = finishCurrentOrder(bad.state);
    const complete = second.events.find((e) => e.type === 'complete');
    expect(complete).toMatchObject({ orderIndex: 1, perfect: false, points: 100, combo: 0, score: 190 });
    // Order 3 perfect: combo 1, 100.
    const third = finishCurrentOrder(second.state);
    expect(third.events.find((e) => e.type === 'complete')).toMatchObject({ perfect: true, points: 100, combo: 1, score: 290 });
  });
});

describe('kernel-flower full runs, timeout and guards', () => {
  it('clears an easy run with growing streak bonuses', () => {
    let s = createStateFlower(3, { scene: 'spring', difficulty: 'easy' });
    const all: FlowerEvent[] = [];
    for (let i = 0; i < 3; i++) {
      const res = finishCurrentOrder(s);
      all.push(...res.events);
      s = res.state;
    }
    expect(s.status).toBe('done');
    expect(s.cleared).toBe(true);
    expect(s.completed).toBe(3);
    expect(s.score).toBe(360);
    expect(s.bestCombo).toBe(3);
    expect(all.filter((e) => e.type === 'complete').map((e) => e.points)).toEqual([100, 120, 140]);
    expect(all.filter((e) => e.type === 'done')).toHaveLength(1);
    expect(all.find((e) => e.type === 'done')).toMatchObject({
      type: 'done',
      cleared: true,
      score: 360,
      completed: 3,
      totalOrders: 3,
      mistakes: 0,
      bestCombo: 3,
    });
    expect(flowerNextRequired(s)).toBe('');
    expect(dispatchFlower(s, { type: 'pick', flower: 'tulip' }).events).toHaveLength(0);
    expect(tickFlower(s, 100).events).toHaveLength(0);
  });

  it('clears a hard run of five orders including the repeated first order', () => {
    let s = createStateFlower(3, { scene: 'autumn', difficulty: 'hard' });
    for (let i = 0; i < 5; i++) s = finishCurrentOrder(s).state;
    expect(s.status).toBe('done');
    expect(s.cleared).toBe(true);
    expect(s.completed).toBe(5);
    expect(s.score).toBe(700);
    expect(s.bestCombo).toBe(5);
  });

  it('times out as not cleared', () => {
    const s0 = createStateFlower(3, { scene: 'summer', difficulty: 'hard' });
    const res = tickFlower(s0, 999_999);
    expect(res.state.status).toBe('done');
    expect(res.state.cleared).toBe(false);
    expect(res.state.remainingMs).toBe(0);
    expect(res.events).toEqual([
      {
        type: 'done',
        cleared: false,
        score: 0,
        completed: 0,
        totalOrders: 5,
        mistakes: 0,
        bestCombo: 0,
        elapsedMs: 999_999,
        remainingMs: 0,
      },
    ]);
  });

  it('a wrong pick that empties the clock ends the run immediately', () => {
    const s0 = createStateFlower(3, { scene: 'spring', difficulty: 'normal' });
    s0.remainingMs = 1500;
    const expected = flowerCurrentOrder(s0)[0];
    const wrongFlower = s0.flowers.find((f) => f.id !== expected)?.id as string;
    const res = dispatchFlower(s0, { type: 'pick', flower: wrongFlower });
    expect(res.events.map((e) => e.type)).toEqual(['wrong', 'done']);
    expect(res.state.status).toBe('done');
    expect(res.state.cleared).toBe(false);
    expect(res.state.remainingMs).toBe(0);
  });

  it('ignores zero and negative deltas', () => {
    const s0 = createStateFlower(3, { scene: 'spring', difficulty: 'normal' });
    expect(tickFlower(s0, 0)).toEqual({ state: s0, events: [] });
    expect(tickFlower(s0, -120)).toEqual({ state: s0, events: [] });
  });
});