import { describe, expect, it } from 'vitest';
import {
  DARTS_BOARD_X,
  DARTS_BOARD_Y,
  DARTS_MIN_DRAG,
  DARTS_THROW_X,
  DARTS_THROW_Y,
  createStateDarts,
  dartScoreAt,
  dartsLeft,
  dartsSwayRadius,
  dispatchDarts,
  normalizeConfigDarts,
} from '../src/index';

describe('kernel-darts', () => {
  it('normalizes config and exposes darts-left helper', () => {
    expect(normalizeConfigDarts()).toEqual({ difficulty: 'normal', darts: 3 });
    expect(normalizeConfigDarts({ difficulty: 'hard', darts: '5' })).toEqual({ difficulty: 'hard', darts: 5 });
    const s = createStateDarts(1, { difficulty: 'easy', darts: 5 });
    expect(s.status).toBe('playing');
    expect(dartsLeft(s)).toBe(5);
    expect(s.score).toBe(0);
  });

  it('scores inner/outer bull, single, triple, double and miss rings', () => {
    expect(dartScoreAt(DARTS_BOARD_X, DARTS_BOARD_Y)).toEqual({
      score: 50,
      ring: 'inner-bull',
      sector: null,
      multiplier: 1,
      label: '内红心 50',
    });
    expect(dartScoreAt(DARTS_BOARD_X + 18, DARTS_BOARD_Y)).toEqual({
      score: 25,
      ring: 'outer-bull',
      sector: null,
      multiplier: 1,
      label: '外红心 25',
    });
    // Straight up from centre is the 20 wedge.
    const triple = dartScoreAt(DARTS_BOARD_X, DARTS_BOARD_Y - 67);
    expect(triple.score).toBe(60);
    expect(triple.ring).toBe('triple');
    expect(triple.sector).toBe(20);
    expect(triple.label).toBe('三倍 20');
    const dbl = dartScoreAt(DARTS_BOARD_X, DARTS_BOARD_Y - 115);
    expect(dbl.score).toBe(40);
    expect(dbl.ring).toBe('double');
    expect(dbl.sector).toBe(20);
    expect(dbl.label).toBe('双倍 20');
    const single = dartScoreAt(DARTS_BOARD_X, DARTS_BOARD_Y - 90);
    expect(single.score).toBe(20);
    expect(single.ring).toBe('single');
    // Right side is the 6 wedge.
    const right = dartScoreAt(DARTS_BOARD_X + 90, DARTS_BOARD_Y);
    expect(right.sector).toBe(6);
    expect(right.score).toBe(6);
    // Bottom is the 3 wedge.
    const bottom = dartScoreAt(DARTS_BOARD_X, DARTS_BOARD_Y + 90);
    expect(bottom.sector).toBe(3);
    const left = dartScoreAt(DARTS_BOARD_X - 90, DARTS_BOARD_Y);
    expect(left.sector).toBe(11);
    expect(dartScoreAt(DARTS_BOARD_X + 130, DARTS_BOARD_Y)).toEqual({
      score: 0,
      ring: 'miss',
      sector: null,
      multiplier: 0,
      label: '脱靶',
    });
  });

  it('rejects tiny drags and throws only while playing', () => {
    const s = createStateDarts(2);
    const tiny = dispatchDarts(s, { type: 'throw', aimX: DARTS_THROW_X + 20, aimY: DARTS_THROW_Y - 20, power: 0.1 });
    expect(tiny.events).toHaveLength(0);
    expect(tiny.state.dartsThrown).toBe(0);
    expect(Math.hypot(20, -20)).toBeLessThan(DARTS_MIN_DRAG);
    const ok = dispatchDarts(s, { type: 'throw', aimX: DARTS_BOARD_X, aimY: DARTS_BOARD_Y, power: 0.9 });
    expect(ok.events[0]?.type).toBe('hit');
    expect(ok.state.dartsThrown).toBe(1);
    expect(dartsLeft(ok.state)).toBe(2);
  });

  it('sway shrinks with power and stays within the difficulty radius', () => {
    expect(dartsSwayRadius('normal', 1)).toBeLessThan(dartsSwayRadius('normal', 0));
    const s = createStateDarts(3, { difficulty: 'hard', darts: 5 });
    const shot = dispatchDarts(s, { type: 'throw', aimX: 180, aimY: 176, power: 0 });
    const hit = shot.state.lastHit;
    expect(hit).not.toBeNull();
    if (hit) {
      const offset = Math.hypot(hit.x - 180, hit.y - 176);
      expect(offset).toBeLessThanOrEqual(21 * 1.25 + 1e-6);
      expect(hit.aimX).toBe(180);
      expect(hit.aimY).toBe(176);
    }
  });

  it('scores accumulate and the final dart ends the run with an over event', () => {
    let s = createStateDarts(4, { difficulty: 'easy', darts: 3 });
    const types: string[] = [];
    let overPayload: { score: number; darts: number; bestHit: number } | null = null;
    for (let i = 0; i < 3; i++) {
      const res = dispatchDarts(s, { type: 'throw', aimX: 180, aimY: 176, power: 1 });
      s = res.state;
      for (const e of res.events) {
        types.push(e.type);
        if (e.type === 'over') overPayload = { score: e.score, darts: e.darts, bestHit: e.bestHit };
      }
      expect(s.lastHit?.ring).toBe('inner-bull');
      expect(s.score).toBe(50 * (i + 1));
      expect(dartsLeft(s)).toBe(3 - (i + 1));
    }
    expect(types.filter((t) => t === 'hit')).toHaveLength(3);
    expect(types[types.length - 1]).toBe('over');
    expect(s.status).toBe('over');
    expect(overPayload).toEqual({ score: 150, darts: 3, bestHit: 50 });
    const after = dispatchDarts(s, { type: 'throw', aimX: 180, aimY: 176, power: 1 });
    expect(after.events).toHaveLength(0);
    expect(after.state.score).toBe(150);
  });

  it('is deterministic for a fixed seed', () => {
    const run = () => {
      let s = createStateDarts(42, { difficulty: 'normal', darts: 5 });
      for (let i = 0; i < 5; i++) s = dispatchDarts(s, { type: 'throw', aimX: 220 - i * 15, aimY: 150 + i * 10, power: 0.8 }).state;
      return { score: s.score, hits: s.hits.map((h) => [h.x.toFixed(4), h.y.toFixed(4), h.score]) };
    };
    expect(run()).toEqual(run());
  });
});