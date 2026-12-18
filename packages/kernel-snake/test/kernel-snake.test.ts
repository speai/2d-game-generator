import { describe, expect, it } from 'vitest';
import { FOOD_SCORE, kernelSnake, normalizeConfigSnake, SPEED_MS } from '../src/kernel';
import type { EventSnake, StateSnake } from '../src/types';

/** Replays a scripted sequence of ticks, collecting events. */
function run(state: StateSnake, ticks: number, dt: number): { state: StateSnake; events: EventSnake[] } {
  let cur = state;
  const events: EventSnake[] = [];
  for (let i = 0; i < ticks; i++) {
    const res = kernelSnake.tick!(cur, dt);
    cur = res.state;
    events.push(...res.events);
  }
  return { state: cur, events };
}

describe('kernel-snake: config & initial state', () => {
  it('normalizes config', () => {
    expect(normalizeConfigSnake(undefined)).toEqual({ size: 16, speed: 'normal', wrap: false });
    expect(normalizeConfigSnake({ size: 20, speed: 'fast', wrap: true })).toEqual({ size: 20, speed: 'fast', wrap: true });
    expect(normalizeConfigSnake({ size: 1, speed: 'warp' as never, wrap: 'yes' as never })).toEqual({
      size: 12,
      speed: 'normal',
      wrap: false,
    });
    expect(normalizeConfigSnake({ size: 999 })).toEqual({ size: 24, speed: 'normal', wrap: false });
    expect(SPEED_MS).toEqual({ slow: 220, normal: 160, fast: 110 });
  });

  it('creates a deterministic initial state with a 3-segment snake and off-body food', () => {
    const a = kernelSnake.createInitialState(42, { size: 16, speed: 'normal', wrap: false });
    const b = kernelSnake.createInitialState(42, { size: 16, speed: 'normal', wrap: false });
    expect(a).toEqual(b);
    expect(a.stepMs).toBe(160);
    expect(a.body).toHaveLength(3);
    expect(a.dir).toBe('right');
    expect(a.body[0]).toBe(a.body[1]! + 1);
    expect(a.body[1]).toBe(a.body[2]! + 1);
    expect(a.body).not.toContain(a.food);
    expect(a.food).toBeGreaterThanOrEqual(0);
    expect(a.food).toBeLessThan(256);
    expect(a.status).toBe('playing');
    expect(a.score).toBe(0);
  });
});

describe('kernel-snake: turns & queueing', () => {
  it('applies a queued turn at the next step and rejects reversals/same direction', () => {
    const s = kernelSnake.createInitialState(1, {});
    expect(kernelSnake.dispatch(s, { type: 'turn', dir: 'left' }).events).toEqual([{ type: 'invalid' }]);
    expect(kernelSnake.dispatch(s, { type: 'turn', dir: 'right' }).events).toEqual([{ type: 'invalid' }]);
    const turned = kernelSnake.dispatch(s, { type: 'turn', dir: 'up' });
    expect(turned.events).toEqual([{ type: 'turn', dir: 'up' }]);
    expect(turned.state.queue).toEqual(['up']);
    expect(turned.state.body).toEqual(s.body); // nothing moves until tick
    // While 'up' is queued, 'down' is a reversal.
    expect(kernelSnake.dispatch(turned.state, { type: 'turn', dir: 'down' }).events).toEqual([{ type: 'invalid' }]);
    const queued = kernelSnake.dispatch(turned.state, { type: 'turn', dir: 'left' });
    expect(queued.state.queue).toEqual(['up', 'left']);
    // Queue is capped at 2.
    expect(kernelSnake.dispatch(queued.state, { type: 'turn', dir: 'down' }).events).toEqual([{ type: 'invalid' }]);
    // First tick moves up, second moves left, queue drains.
    const t1 = kernelSnake.tick!(queued.state, s.stepMs);
    expect(t1.state.body[0]).toBe(s.body[0]! - s.size);
    expect(t1.state.dir).toBe('up');
    expect(t1.state.queue).toEqual(['left']);
    const t2 = kernelSnake.tick!(t1.state, s.stepMs);
    expect(t2.state.body[0]).toBe(s.body[0]! - s.size - 1);
    expect(t2.state.dir).toBe('left');
    expect(t2.state.queue).toEqual([]);
  });
});

describe('kernel-snake: movement, eating & timing', () => {
  it('moves one cell per stepMs and keeps length 3 without food', () => {
    const s = kernelSnake.createInitialState(1, {});
    const head = s.body[0]!;
    // Half a step: nothing moves yet.
    const half = kernelSnake.tick!(s, s.stepMs / 2);
    expect(half.state.body).toEqual(s.body);
    expect(half.state.accMs).toBe(s.stepMs / 2);
    const full = kernelSnake.tick!(half.state, s.stepMs / 2);
    expect(full.state.body).toEqual([head + 1, head, head - 1]);
    expect(full.state.accMs).toBe(0);
    expect(full.events[0]).toMatchObject({ type: 'step', head: head + 1, tail: head - 2, dir: 'right' });
  });

  it('grows, scores and respawns food when eating', () => {
    const s0 = kernelSnake.createInitialState(1, {});
    const s: StateSnake = { ...s0, food: s0.body[0]! + 1 };
    const res = kernelSnake.tick!(s, s.stepMs);
    const st = res.state;
    expect(st.body[0]).toBe(s.food);
    expect(st.body).toHaveLength(4);
    expect(st.score).toBe(FOOD_SCORE);
    expect(st.eaten).toBe(1);
    expect(st.food).not.toBe(s.food);
    expect(st.body).not.toContain(st.food);
    expect(res.events.map((e) => e.type)).toEqual(['step', 'eat']);
    expect(res.events[1]).toEqual({ type: 'eat', head: s.food, food: s.food, score: FOOD_SCORE });
  });

  it('is invariant to tick chunking', () => {
    const s = kernelSnake.createInitialState(3, { size: 16, speed: 'normal' });
    const withFood: StateSnake = { ...s, food: s.body[0]! + 1 };
    const big = kernelSnake.tick!(withFood, 1000).state;
    const small = run(withFood, 100, 10).state;
    expect(small).toEqual(big);
    expect(kernelSnake.checksum(small)).toBe(kernelSnake.checksum(big));
    expect(big.eaten).toBeGreaterThanOrEqual(1);
  });
});

describe('kernel-snake: death & wrap', () => {
  it('dies when hitting a wall without wrap', () => {
    const s = kernelSnake.createInitialState(1, { size: 12, wrap: false });
    // Snake heads right from col 6: 5 safe steps to col 11, the 6th hits the wall.
    const before = run(s, 5, s.stepMs);
    expect(before.state.status).toBe('playing');
    expect(before.state.body[0]! % 12).toBe(11);
    const after = run(before.state, 1, s.stepMs);
    expect(after.state.status).toBe('over');
    expect(after.events).toEqual([{ type: 'die', reason: 'wall', head: before.state.body[0] }]);
    expect(after.state.body).toEqual(before.state.body);
    expect(kernelSnake.isTerminal(after.state)).toBe(true);
    // Dead state ignores further input and ticks.
    expect(kernelSnake.tick!(after.state, 1000).state).toBe(after.state);
    expect(kernelSnake.dispatch(after.state, { type: 'turn', dir: 'up' }).events).toEqual([{ type: 'invalid' }]);
  });

  it('wraps around edges when wrap is enabled', () => {
    const s = kernelSnake.createInitialState(1, { size: 12, wrap: true });
    const moved = run(s, 6, s.stepMs).state;
    // From col 6, 6 steps → col 12 → wraps to col 0 on the same row.
    expect(moved.body[0]).toBe(Math.floor((s.body[0] as number) / 12) * 12);
    expect(moved.status).toBe('playing');
  });

  it('dies when biting a non-tail body segment', () => {
    const s0 = kernelSnake.createInitialState(1, { size: 12 });
    const s: StateSnake = {
      ...s0,
      // Head at (5,5)=65, neck to the left; moving left hits the neck (64).
      body: [65, 64, 63, 75, 76],
      dir: 'left',
      queue: [],
      food: 10,
    };
    const res = kernelSnake.tick!(s, s.stepMs);
    expect(res.state.status).toBe('over');
    expect(res.events).toEqual([{ type: 'die', reason: 'self', head: 64 }]);
  });

  it('allows moving into the cell the tail is vacating', () => {
    const s0 = kernelSnake.createInitialState(1, { size: 12 });
    const s: StateSnake = {
      ...s0,
      // Loop: head (5,5)=65 → 66 → 78 → 77 → 76 → tail (5,4)=64; moving left enters the tail cell.
      body: [65, 66, 78, 77, 76, 64],
      dir: 'left',
      queue: [],
      food: 0,
    };
    const res = kernelSnake.tick!(s, s.stepMs);
    expect(res.state.status).toBe('playing');
    expect(res.state.body).toEqual([64, 65, 66, 78, 77, 76]);
    expect(res.state.body).toHaveLength(6);
    expect(res.events[0]).toMatchObject({ type: 'step', head: 64, tail: 64, dir: 'left' });
  });

  it('checksum is stable and changes after a step', () => {
    const a = kernelSnake.createInitialState(8, {});
    const b = kernelSnake.createInitialState(8, {});
    expect(kernelSnake.checksum(a)).toBe(kernelSnake.checksum(b));
    expect(kernelSnake.checksum(kernelSnake.tick!(a, a.stepMs).state)).not.toBe(kernelSnake.checksum(a));
  });
});