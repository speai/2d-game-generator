import { describe, expect, it } from 'vitest';
import {
  FIDGET_COMBO_WINDOW_MS,
  FIDGET_MATERIALS,
  FIDGET_MATERIAL_ORDER,
  FIDGET_SIZES,
  FIDGET_SIZE_ORDER,
  createStateFidget,
  dispatchFidget,
  fidgetMultiplier,
  fidgetRemaining,
  normalizeConfigFidget,
  tickFidget,
} from '../src/index';

describe('@games/kernel-fidget — 配置与初始状态', () => {
  it('normalizes material and size with safe defaults', () => {
    expect(normalizeConfigFidget(null)).toEqual({ material: 'bubble', size: 'small' });
    expect(normalizeConfigFidget({ material: 'cloud', size: 'large' })).toEqual({ material: 'cloud', size: 'large' });
    expect(normalizeConfigFidget({ material: 'foam' })).toEqual({ material: 'foam', size: 'small' });
    expect(normalizeConfigFidget({ material: 'x', size: 'xxl' })).toEqual({ material: 'bubble', size: 'small' });
  });

  it('ships 3 materials and 2 sheet sizes (35 / 63 bubbles)', () => {
    expect(FIDGET_MATERIAL_ORDER).toEqual(['bubble', 'cloud', 'foam']);
    expect(FIDGET_SIZE_ORDER).toEqual(['small', 'large']);
    expect(FIDGET_SIZES.small.cols * FIDGET_SIZES.small.rows).toBe(35);
    expect(FIDGET_SIZES.large.cols * FIDGET_SIZES.large.rows).toBe(63);
    for (const m of FIDGET_MATERIAL_ORDER) expect(FIDGET_MATERIALS[m].basePoints).toBeGreaterThan(0);
    expect(new Set(FIDGET_MATERIAL_ORDER.map((m) => FIDGET_MATERIALS[m].basePoints)).size).toBe(3);
  });

  it('initializes all bubbles intact and tracks remaining count', () => {
    const s = createStateFidget(9, { material: 'bubble', size: 'large' });
    expect(s.status).toBe('playing');
    expect(s.total).toBe(63);
    expect(s.cols).toBe(7);
    expect(s.rows).toBe(9);
    expect(s.popped.every((p) => p === false)).toBe(true);
    expect(s.poppedCount).toBe(0);
    expect(fidgetRemaining(s)).toBe(63);
  });
});

describe('@games/kernel-fidget — 捏泡、连击与结束', () => {
  it('pops a bubble, scores the material base and ignores repeated / invalid taps', () => {
    let state = createStateFidget(1, { material: 'cloud', size: 'small' });
    let step = dispatchFidget(state, { type: 'pop', index: 0 });
    state = step.state;
    expect(state.popped[0]).toBe(true);
    expect(state.poppedCount).toBe(1);
    expect(state.score).toBe(14);
    expect(state.combo).toBe(1);
    expect(state.bestCombo).toBe(1);
    expect(state.lastIndex).toBe(0);
    expect(state.lastPoints).toBe(14);
    expect(step.events[0]).toMatchObject({ type: 'pop', index: 0, combo: 1, points: 14 });
    expect(fidgetRemaining(state)).toBe(34);
    // Same bubble again or out-of-range do nothing.
    expect(dispatchFidget(state, { type: 'pop', index: 0 }).events).toEqual([]);
    expect(dispatchFidget(state, { type: 'pop', index: 99 }).events).toEqual([]);
    expect(dispatchFidget(state, { type: 'pop', index: -3 }).events).toEqual([]);
  });

  it('keeps combo alive inside 900 ms, resets after a gap, and starts at 1 again', () => {
    let state = createStateFidget(1, { material: 'bubble', size: 'small' });
    state = dispatchFidget(state, { type: 'pop', index: 0 }).state;
    state = tickFidget(state, 500);
    state = dispatchFidget(state, { type: 'pop', index: 1 }).state;
    expect(state.combo).toBe(2);
    expect(state.bestCombo).toBe(2);
    // After the window expires the tick clears the live combo…
    state = tickFidget(state, FIDGET_COMBO_WINDOW_MS + 1);
    expect(state.combo).toBe(0);
    expect(state.bestCombo).toBe(2);
    // …and the next pop starts a fresh chain at 1.
    state = dispatchFidget(state, { type: 'pop', index: 2 }).state;
    expect(state.combo).toBe(1);
    expect(state.bestCombo).toBe(2);
    // Exactly at the window boundary still counts as the same chain.
    state = tickFidget(state, FIDGET_COMBO_WINDOW_MS);
    state = dispatchFidget(state, { type: 'pop', index: 3 }).state;
    expect(state.combo).toBe(2);
  });

  it('multiplier steps +0.5× every 5 combo steps and caps at 3×', () => {
    expect(fidgetMultiplier(0)).toBe(1);
    expect(fidgetMultiplier(1)).toBe(1);
    expect(fidgetMultiplier(5)).toBe(1);
    expect(fidgetMultiplier(6)).toBe(1.5);
    expect(fidgetMultiplier(10)).toBe(1.5);
    expect(fidgetMultiplier(11)).toBe(2);
    expect(fidgetMultiplier(16)).toBe(2.5);
    expect(fidgetMultiplier(21)).toBe(3);
    expect(fidgetMultiplier(100)).toBe(3);

    let state = createStateFidget(1, { material: 'foam', size: 'small' });
    for (let i = 0; i < 6; i++) {
      state = dispatchFidget(state, { type: 'pop', index: i }).state;
      state = tickFidget(state, 100);
    }
    expect(state.combo).toBe(6);
    expect(state.lastPoints).toBe(Math.round(8 * 1.5));
    expect(state.score).toBe(5 * 8 + 12);
  });

  it('hands out a single done event when the last bubble pops and becomes inert', () => {
    let state = createStateFidget(2, { material: 'bubble', size: 'small' });
    let doneEvents = 0;
    for (let i = 0; i < state.total; i++) {
      const step = dispatchFidget(state, { type: 'pop', index: i });
      state = step.state;
      doneEvents += step.events.filter((e) => e.type === 'done').length;
      // Keep the chain alive for all pops.
      state = tickFidget(state, 100);
    }
    expect(state.status).toBe('done');
    expect(doneEvents).toBe(1);
    expect(state.poppedCount).toBe(35);
    expect(state.bestCombo).toBe(35);
    expect(state.combo).toBe(35);
    expect(state.score).toBeGreaterThan(350);
    const after = dispatchFidget(state, { type: 'pop', index: 0 });
    expect(after.events).toEqual([]);
    expect(after.state.score).toBe(state.score);
  });
});

describe('@games/kernel-fidget — 计时', () => {
  it('tickFidget accumulates elapsed time while playing, clamps bad dt and freezes after done', () => {
    let state = createStateFidget(4, { material: 'bubble', size: 'small' });
    state = tickFidget(state, 250);
    state = tickFidget(state, 250);
    expect(state.elapsedMs).toBe(500);
    expect(tickFidget(state, -100).elapsedMs).toBe(500);
    expect(tickFidget(state, NaN).elapsedMs).toBe(500);
    let done = createStateFidget(4, { material: 'bubble', size: 'small' });
    for (let i = 0; i < done.total; i++) done = dispatchFidget(done, { type: 'pop', index: i }).state;
    expect(done.status).toBe('done');
    expect(tickFidget(done, 1000).elapsedMs).toBe(0);
  });
});