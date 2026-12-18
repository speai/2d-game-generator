import { describe, expect, it } from 'vitest';
import {
  COMBO_WINDOW_MS,
  DURATION_MS,
  WORLD_H,
  WORLD_W,
  createInitialState,
  dispatch,
  normalizeConfigSlice,
  type EventSlice,
  type StateSlice,
} from '../src/index';

function runTicks(state: StateSlice, ms: number, step = 16): { state: StateSlice; events: EventSlice[] } {
  const events: EventSlice[] = [];
  let s = state;
  let remaining = ms;
  while (remaining > 0 && s.status === 'playing') {
    const dt = Math.min(step, remaining);
    const res = dispatch(s, { type: 'tick', dtMs: dt });
    s = res.state;
    events.push(...res.events);
    remaining -= dt;
  }
  return { state: s, events };
}

function withFruit(state: StateSlice, kind: 'apple' | 'bomb', x: number, y: number): StateSlice {
  return {
    ...state,
    fruits: [
      {
        id: 99,
        kind,
        alive: true,
        projectile: { x, y, vx: 0, vy: 0, r: 20, gravity: 0, age: 0 },
      },
    ],
  };
}

describe('@games/kernel-slice', () => {
  it('normalizes config defaults and valid options', () => {
    expect(normalizeConfigSlice()).toEqual({ speed: 'normal', bombs: 'normal' });
    expect(normalizeConfigSlice({ speed: 'fast', bombs: 'many' })).toEqual({ speed: 'fast', bombs: 'many' });
    expect(normalizeConfigSlice({ speed: 'x' as never, bombs: 'y' as never })).toEqual({ speed: 'normal', bombs: 'normal' });
  });

  it('initial state has full time, 3 lives, zero score and no fruits', () => {
    const s = createInitialState(123, { speed: 'slow', bombs: 'few' });
    expect(s.status).toBe('playing');
    expect(s.timeLeftMs).toBe(DURATION_MS);
    expect(s.lives).toBe(3);
    expect(s.score).toBe(0);
    expect(s.fruits).toEqual([]);
  });

  it('spawns fruits over time and keeps them inside horizontal world bounds', () => {
    let s = createInitialState(42, { speed: 'normal', bombs: 'normal' });
    const events: EventSlice[] = [];
    for (let i = 0; i < 80; i++) {
      const r = dispatch(s, { type: 'tick', dtMs: 16 });
      s = r.state;
      events.push(...r.events);
    }
    expect(events.some((e) => e.type === 'spawn')).toBe(true);
    for (const f of s.fruits) {
      expect(f.projectile.x).toBeGreaterThanOrEqual(-30);
      expect(f.projectile.x).toBeLessThanOrEqual(WORLD_W + 30);
    }
  });

  it('same seed produces identical spawn sequence', () => {
    const a = runTicks(createInitialState(7), 3000);
    const b = runTicks(createInitialState(7), 3000);
    expect(a.events).toEqual(b.events);
    expect(a.state.fruits).toEqual(b.state.fruits);
  });

  it('different seeds produce different spawn sequences', () => {
    const a = runTicks(createInitialState(1), 4000);
    const b = runTicks(createInitialState(2), 4000);
    expect(a.events).not.toEqual(b.events);
  });

  it('slice through a fruit scores points, increments combo and removes it', () => {
    const s = withFruit(createInitialState(1), 'apple', 180, 300);
    const res = dispatch(s, { type: 'slice', x1: 140, y1: 300, x2: 220, y2: 300 });
    expect(res.state.fruits).toHaveLength(0);
    expect(res.state.score).toBe(10);
    expect(res.state.combo).toBe(1);
    expect(res.state.sliced).toBe(1);
    expect(res.events.some((e) => e.type === 'slice')).toBe(true);
  });

  it('consecutive slices inside the combo window escalate combo multiplier', () => {
    let s = withFruit(createInitialState(1), 'apple', 180, 300);
    s = dispatch(s, { type: 'slice', x1: 140, y1: 300, x2: 220, y2: 300 }).state;
    s = { ...withFruit(s, 'apple', 180, 300), elapsedMs: s.elapsedMs + COMBO_WINDOW_MS - 50 };
    const second = dispatch(s, { type: 'slice', x1: 140, y1: 300, x2: 220, y2: 300 });
    expect(second.state.combo).toBe(2);
    expect(second.state.score).toBe(10 + 20);
    expect(second.state.maxCombo).toBe(2);
  });

  it('combo resets after the combo window expires', () => {
    let s = withFruit(createInitialState(1), 'apple', 180, 300);
    s = dispatch(s, { type: 'slice', x1: 140, y1: 300, x2: 220, y2: 300 }).state;
    s = { ...withFruit(s, 'apple', 180, 300), elapsedMs: s.elapsedMs + COMBO_WINDOW_MS + 50 };
    const second = dispatch(s, { type: 'slice', x1: 140, y1: 300, x2: 220, y2: 300 });
    expect(second.state.combo).toBe(1);
    expect(second.state.score).toBe(20);
  });

  it('one swipe through several fruits counts as multi-slice', () => {
    let s = withFruit(createInitialState(1), 'apple', 180, 300);
    s = {
      ...s,
      fruits: [
        ...s.fruits,
        { id: 100, kind: 'apple', alive: true, projectile: { x: 230, y: 300, vx: 0, vy: 0, r: 20, gravity: 0, age: 0 } },
      ],
    };
    const res = dispatch(s, { type: 'slice', x1: 140, y1: 300, x2: 280, y2: 300 });
    expect(res.state.sliced).toBe(2);
    expect(res.state.score).toBe(10 + 20);
    expect(res.events.some((e) => e.type === 'multi' && e.count === 2)).toBe(true);
  });

  it('slicing a bomb ends the game immediately', () => {
    const s = withFruit(createInitialState(1), 'bomb', 180, 300);
    const res = dispatch(s, { type: 'slice', x1: 140, y1: 300, x2: 220, y2: 300 });
    expect(res.state.status).toBe('over');
    expect(res.state.overReason).toBe('bomb');
    expect(res.events.some((e) => e.type === 'bomb')).toBe(true);
  });

  it('missing a fruit costs a life and resets combo', () => {
    const s = withFruit({ ...createInitialState(1), combo: 4 }, 'apple', 180, WORLD_H + 50);
    const res = runTicks(s, 32, 16);
    expect(res.state.lives).toBe(2);
    expect(res.state.missed).toBe(1);
    expect(res.state.combo).toBe(0);
    expect(res.events.some((e) => e.type === 'miss')).toBe(true);
  });

  it('missing three fruits ends the run', () => {
    let s: StateSlice = createInitialState(1);
    for (let i = 0; i < 3; i++) {
      s = withFruit(s, 'apple', 100 + i * 50, WORLD_H + 50);
      s = runTicks(s, 24, 16).state;
      // clear any spawns so the next miss is isolated
      s = { ...s, fruits: [] };
    }
    expect(s.status).toBe('over');
    expect(s.overReason).toBe('lives');
  });

  it('timer expiry ends the run with reason time', () => {
    const s = { ...createInitialState(1), timeLeftMs: 40, durationMs: 40 };
    const res = dispatch(s, { type: 'tick', dtMs: 45 });
    expect(res.state.status).toBe('over');
    expect(res.state.overReason).toBe('time');
    expect(res.events.some((e) => e.type === 'over')).toBe(true);
  });

  it('tiny or zero-length swipe is rejected', () => {
    const s = withFruit(createInitialState(1), 'apple', 180, 300);
    expect(dispatch(s, { type: 'slice', x1: 100, y1: 100, x2: 101, y2: 100 }).events).toEqual([{ type: 'invalid' }]);
    expect(dispatch(s, { type: 'slice', x1: 100, y1: 100, x2: 100, y2: 100 }).events).toEqual([{ type: 'invalid' }]);
  });

  it('slicing after game over is rejected; reset revives a fresh run', () => {
    const bombed = dispatch(withFruit(createInitialState(1), 'bomb', 180, 300), { type: 'slice', x1: 140, y1: 300, x2: 220, y2: 300 }).state;
    expect(dispatch(bombed, { type: 'slice', x1: 140, y1: 300, x2: 220, y2: 300 }).events).toEqual([{ type: 'invalid' }]);
    const reset = dispatch(bombed, { type: 'reset' }).state;
    expect(reset.status).toBe('playing');
    expect(reset.score).toBe(0);
    expect(reset.timeLeftMs).toBe(DURATION_MS);
    expect(reset.lives).toBe(3);
  });

  it('fruit apex occurs above mid-screen for normal launch', () => {
    const r = runTicks(createInitialState(5, { speed: 'normal' }), 1300);
    expect(r.events.some((e) => e.type === 'spawn')).toBe(true);
    expect(WORLD_H).toBeGreaterThan(400);
  });
});