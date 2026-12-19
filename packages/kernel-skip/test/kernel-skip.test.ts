import { describe, expect, it } from 'vitest';
import {
  SKIP_RIPPLE_LIMIT_MS,
  SKIP_STONES,
  SKIP_TIMED_MS,
  SKIP_WATER_Y,
  createStateSkip,
  dispatchSkip,
  normalizeConfigSkip,
  skipAccuracy,
  skipGradeFor,
  skipRippleProgress,
  tickSkip,
  type StateSkip,
} from '../src/index';

function launch(state: StateSkip, timing = 0.5): StateSkip {
  const step = dispatchSkip(state, { type: 'launch', timing });
  expect(step.events[0]?.type).toBe('launch');
  return step.state;
}

function tickUntil(state: StateSkip, predicate: (s: StateSkip) => boolean, max = 300): StateSkip {
  let cur = state;
  for (let i = 0; i < max && !predicate(cur); i++) {
    cur = tickSkip(cur, 16).state;
  }
  return cur;
}

describe('kernel-skip helpers', () => {
  it('normalizes config and computes accuracy / grade', () => {
    expect(normalizeConfigSkip(null)).toEqual({ power: 'normal', mode: 'stones' });
    expect(normalizeConfigSkip({ power: 'heavy', mode: 'timed' })).toEqual({ power: 'heavy', mode: 'timed' });
    expect(normalizeConfigSkip({ power: 'x', mode: 'y' })).toEqual({ power: 'normal', mode: 'stones' });
    expect(skipAccuracy(0.5)).toBe(1);
    expect(skipAccuracy(0.75)).toBeCloseTo(0.5, 6);
    expect(skipAccuracy(-3)).toBe(0);
    expect(skipAccuracy(Number.NaN)).toBe(0);
    expect(skipGradeFor(0.95)).toBe('perfect');
    expect(skipGradeFor(0.7)).toBe('good');
    expect(skipGradeFor(0.45)).toBe('ok');
    expect(skipGradeFor(0.2)).toBe('miss');
  });

  it('starts ready with three stones or a 45-second timer', () => {
    const stones = createStateSkip(5);
    expect(stones.phase).toBe('ready');
    expect(stones.stones).toBe(SKIP_STONES);
    expect(stones.timeLeftMs).toBe(0);
    const timed = createStateSkip(5, { mode: 'timed' });
    expect(timed.stones).toBe(0);
    expect(timed.timeLeftMs).toBe(SKIP_TIMED_MS);
  });
});

describe('kernel-skip launch, skip and ripple', () => {
  it('launches into a closed-form arc and reaches the water', () => {
    const launched = launch(createStateSkip(2));
    expect(launched.phase).toBe('flying');
    expect(launched.vx).toBeGreaterThan(0);
    expect(tickSkip(launched, 100).state.x).toBeGreaterThan(70);
    const ripple = tickUntil(launched, (s) => s.phase === 'ripple');
    expect(ripple.phase).toBe('ripple');
    expect(ripple.y).toBeCloseTo(SKIP_WATER_Y, 5);
    expect(ripple.rippleMs).toBe(0);
    expect(skipRippleProgress(ripple)).toBe(0);
    expect(ripple.bounces).toBe(0);
  });

  it('keeps the landed x consistent across frame pacing', () => {
    const a = tickUntil(launch(createStateSkip(2)), (s) => s.phase === 'ripple');
    let b = launch(createStateSkip(2));
    for (let i = 0; i < 200 && b.phase === 'flying'; i++) b = tickSkip(b, 50).state;
    expect(b.phase).toBe('ripple');
    expect(b.x).toBeCloseTo(a.x, 5);
    expect(b.x).toBeGreaterThan(150);
  });

  it('a perfect ripple skip adds bounce, combo, points and distance', () => {
    let state = tickUntil(launch(createStateSkip(8)), (s) => s.phase === 'ripple');
    const beforeScore = state.score;
    const beforeDist = state.distanceM;
    const step = dispatchSkip(state, { type: 'skip', timing: 0.5 });
    state = step.state;
    expect(step.events[0]?.type).toBe('skip');
    expect(state.phase).toBe('flying');
    expect(state.bounces).toBe(1);
    expect(state.totalBounces).toBe(1);
    expect(state.bestBounce).toBe(1);
    expect(state.combo).toBe(1);
    expect(state.score).toBeGreaterThan(beforeScore);
    expect(state.distanceM).toBeGreaterThan(beforeDist);
    expect(state.last?.kind).toBe('skip');
    expect(state.last?.points).toBeGreaterThan(0);
  });

  it('a badly timed skip sinks the stone immediately', () => {
    let state = tickUntil(launch(createStateSkip(8)), (s) => s.phase === 'ripple');
    const step = dispatchSkip(state, { type: 'skip', timing: 0 });
    state = step.state;
    expect(state.phase).toBe('result');
    expect(state.stones).toBe(SKIP_STONES - 1);
    expect(state.combo).toBe(0);
    expect(step.events[0]).toMatchObject({ type: 'sunk', reason: 'miss', stones: SKIP_STONES - 1, respawn: false });
  });

  it('auto-sinks when the ripple window times out', () => {
    let state = tickUntil(launch(createStateSkip(8)), (s) => s.phase === 'ripple');
    const step = tickSkip(state, SKIP_RIPPLE_LIMIT_MS + 10);
    state = step.state;
    expect(state.phase).toBe('result');
    expect(state.stones).toBe(SKIP_STONES - 1);
    expect(step.events[0]).toMatchObject({ type: 'sunk', reason: 'timeout', respawn: false });
    expect(skipRippleProgress({ ...state, rippleMs: SKIP_RIPPLE_LIMIT_MS / 2 })).toBeCloseTo(0.5, 5);
  });

  it('ignores commands in the wrong phase', () => {
    const ready = createStateSkip(1);
    expect(dispatchSkip(ready, { type: 'skip', timing: 0.5 }).events).toEqual([]);
    expect(dispatchSkip(ready, { type: 'next' }).events).toEqual([]);
    const launched = launch(ready);
    expect(dispatchSkip(launched, { type: 'launch', timing: 0.5 }).events).toEqual([]);
  });
});

describe('kernel-skip run completion', () => {
  it('ends stones run after three sunk stones and next', () => {
    let state = createStateSkip(4, { mode: 'stones' });
    for (let i = 0; i < SKIP_STONES; i++) {
      state = tickUntil(launch(state), (s) => s.phase === 'ripple');
      state = dispatchSkip(state, { type: 'skip', timing: 0 }).state;
      expect(state.phase).toBe('result');
      const nxt = dispatchSkip(state, { type: 'next' });
      if (i < SKIP_STONES - 1) {
        expect(nxt.state.phase).toBe('ready');
        expect(nxt.state.status).toBe('playing');
        state = nxt.state;
      } else {
        expect(nxt.state.status).toBe('over');
        expect(nxt.events[0]?.type).toBe('over');
      }
    }
  });

  it('timed mode respawns after a sink and ends when the clock runs out', () => {
    let state = createStateSkip(6, { mode: 'timed' });
    state = tickUntil(launch(state), (s) => s.phase === 'ripple');
    const sunk = tickSkip(state, SKIP_RIPPLE_LIMIT_MS + 20);
    state = sunk.state;
    expect(state.status).toBe('playing');
    expect(state.phase).toBe('ready');
    expect(sunk.events[0]).toMatchObject({ type: 'sunk', respawn: true });
    expect(state.timeLeftMs).toBeLessThan(SKIP_TIMED_MS);
    const over = tickSkip(state, state.timeLeftMs + 1);
    expect(over.state.status).toBe('over');
    expect(over.events[0]?.type).toBe('over');
    expect(tickSkip(over.state, 100).events).toEqual([]);
  });
});