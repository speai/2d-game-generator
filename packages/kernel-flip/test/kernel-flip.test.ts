import { describe, expect, it } from 'vitest';
import {
  FLIP_CLASSIC_FLIPS,
  FLIP_ENDLESS_LIVES,
  createStateFlip,
  dispatchFlip,
  flipAccuracy,
  flipGradeFor,
  flipRemaining,
  normalizeConfigFlip,
  tickFlip,
  uprightError,
  type StateFlip,
} from '../src/index';

function tossAndLand(state: StateFlip, timing: number): StateFlip {
  let r = dispatchFlip(state, { type: 'toss', timing });
  let guard = 0;
  while (r.state.phase === 'flying' && guard++ < 200) {
    r = tickFlip(r.state, 16);
  }
  return r.state;
}

describe('kernel-flip helpers', () => {
  it('normalizes config and computes accuracy / grade / upright error', () => {
    expect(normalizeConfigFlip(null)).toEqual({ mode: 'classic', difficulty: 'normal' });
    expect(normalizeConfigFlip({ mode: 'endless', difficulty: 'hard' })).toEqual({ mode: 'endless', difficulty: 'hard' });
    expect(normalizeConfigFlip({ mode: 'x', difficulty: 'y' })).toEqual({ mode: 'classic', difficulty: 'normal' });
    expect(flipAccuracy(0.5)).toBe(1);
    expect(flipAccuracy(0.75)).toBeCloseTo(0.5, 6);
    expect(flipAccuracy(5)).toBe(0);
    expect(flipAccuracy(Number.NaN)).toBe(0);
    expect(flipGradeFor(0.95)).toBe('perfect');
    expect(flipGradeFor(0.7)).toBe('good');
    expect(flipGradeFor(0.4)).toBe('ok');
    expect(flipGradeFor(0.1)).toBe('miss');
    expect(uprightError(359)).toBe(1);
    expect(uprightError(725)).toBe(5);
    expect(uprightError(-10)).toBe(10);
  });

  it('starts ready on the ground with mode-specific attempts', () => {
    const classic = createStateFlip(7, { mode: 'classic' });
    expect(classic.phase).toBe('ready');
    expect(classic.lives).toBe(0);
    expect(flipRemaining(classic)).toBe(FLIP_CLASSIC_FLIPS);
    const endless = createStateFlip(7, { mode: 'endless', difficulty: 'hard' });
    expect(endless.lives).toBe(FLIP_ENDLESS_LIVES);
    expect(flipRemaining(endless)).toBe(FLIP_ENDLESS_LIVES);
  });
});

describe('kernel-flip flight and scoring', () => {
  it('lands upright on a perfect toss and builds score + combo', () => {
    let state = createStateFlip(11, { mode: 'classic', difficulty: 'hard' });
    const toss = dispatchFlip(state, { type: 'toss', timing: 0.5 });
    expect(toss.state.phase).toBe('flying');
    expect(toss.events[0]).toEqual({ type: 'toss', grade: 'perfect', accuracy: 1 });
    expect(toss.state.attempts).toBe(1);
    state = tossAndLand(toss.state, 0.5);
    expect(state.phase).toBe('result');
    expect(state.last?.success).toBe(true);
    expect(state.last?.points).toBe(100);
    expect(state.score).toBe(100);
    expect(state.successes).toBe(1);
    expect(state.combo).toBe(1);
    expect(state.angleDeg).toBe(0);
  });

  it('fails on a mistimed toss and resets the combo', () => {
    let state = createStateFlip(11, { mode: 'endless', difficulty: 'normal' });
    state = tossAndLand(state, 0.5);
    expect(state.combo).toBe(1);
    state = dispatchFlip(state, { type: 'next' }).state;
    state = tossAndLand(state, 0);
    expect(state.phase).toBe('result');
    expect(state.last?.success).toBe(false);
    expect(state.combo).toBe(0);
    expect(state.lives).toBe(FLIP_ENDLESS_LIVES - 1);
    expect(state.score).toBe(100);
  });

  it('scales difficulty tolerance: a merely good toss passes easy but not hard', () => {
    const easy = tossAndLand(createStateFlip(3, { mode: 'classic', difficulty: 'easy' }), 0.62);
    const hard = tossAndLand(createStateFlip(3, { mode: 'classic', difficulty: 'hard' }), 0.62);
    expect(easy.last?.success).toBe(true);
    expect(hard.last?.success).toBe(false);
    expect(hard.last?.errorDeg).toBeGreaterThan(12);
  });

  it('is deterministic for the same seed and timing', () => {
    const a = tossAndLand(createStateFlip(99), 0.5);
    const b = tossAndLand(createStateFlip(99), 0.5);
    expect(b).toEqual(a);
  });

  it('ignores invalid commands and does not tick while ready', () => {
    const state = createStateFlip(1);
    const next = dispatchFlip(state, { type: 'next' });
    expect(next.state).toEqual(state);
    expect(next.events).toEqual([]);
    const ticked = tickFlip(state, 1000);
    expect(ticked.state).toEqual(state);
    expect(ticked.events).toEqual([]);
    const flying = dispatchFlip(state, { type: 'toss', timing: 0.5 }).state;
    expect(dispatchFlip(flying, { type: 'toss', timing: 0.5 }).events).toEqual([]);
  });
});

describe('kernel-flip run completion', () => {
  it('finishes classic after all flips are used and emits over', () => {
    let state = createStateFlip(5, { mode: 'classic', difficulty: 'normal' });
    for (let i = 0; i < FLIP_CLASSIC_FLIPS; i++) {
      expect(state.phase).toBe('ready');
      state = tossAndLand(state, 0.5);
      expect(state.last?.success).toBe(true);
      if (i < FLIP_CLASSIC_FLIPS - 1) {
        const step = dispatchFlip(state, { type: 'next' });
        expect(step.state.status).toBe('playing');
        expect(step.state.phase).toBe('ready');
        state = step.state;
      }
    }
    expect(flipRemaining(state)).toBe(0);
    const end = dispatchFlip(state, { type: 'next' });
    expect(end.state.status).toBe('over');
    expect(end.events[0]).toMatchObject({
      type: 'over',
      score: state.score,
      successes: FLIP_CLASSIC_FLIPS,
      attempts: FLIP_CLASSIC_FLIPS,
    });
    expect(dispatchFlip(end.state, { type: 'next' }).events).toEqual([]);
  });

  it('finishes endless after three misses', () => {
    let state = createStateFlip(5, { mode: 'endless', difficulty: 'normal' });
    for (let i = 0; i < FLIP_ENDLESS_LIVES; i++) {
      state = tossAndLand(state, 0.02);
      const nextStep = dispatchFlip(state, { type: 'next' });
      if (i < FLIP_ENDLESS_LIVES - 1) {
        expect(nextStep.state.status).toBe('playing');
        expect(nextStep.state.phase).toBe('ready');
        state = nextStep.state;
      } else {
        expect(nextStep.state.status).toBe('over');
        expect(nextStep.events[0]?.type).toBe('over');
      }
    }
  });
});