import { describe, expect, it } from 'vitest';
import {
  HOOP_START_X,
  HOOP_START_Y,
  HOOP_TIME_MS,
  aimHoopVelocity,
  createStateHoop,
  dispatchHoop,
  normalizeConfigHoop,
  tickHoop,
  type StateHoop,
} from '../src/index';

function inFlight(seed = 1, raw: Record<string, unknown> = {}): StateHoop {
  const s = createStateHoop(seed, raw);
  const res = dispatchHoop(s, { type: 'shoot', vx: 200, vy: -500 });
  return res.state;
}

describe('kernel-hoop', () => {
  it('normalizes config with safe defaults and hoop profiles', () => {
    expect(normalizeConfigHoop()).toEqual({ distance: 'mid', mode: 'timed' });
    const far = createStateHoop(1, { distance: 'far', mode: 'streak' });
    expect(far.hoop.points).toBe(3);
    expect(far.timeLeftMs).toBe(0);
    const timed = createStateHoop(1, { distance: 'near', mode: 'timed' });
    expect(timed.hoop.boardX).toBe(timed.hoop.x + timed.hoop.rimHalf);
    expect(timed.timeLeftMs).toBe(HOOP_TIME_MS);
  });

  it('shoots once, counts attempts and clamps launch speed', () => {
    const s = createStateHoop(2, { distance: 'mid', mode: 'timed' });
    const res = dispatchHoop(s, { type: 'shoot', vx: 4000, vy: -4000 });
    expect(res.events[0]).toEqual({ type: 'shoot' });
    expect(res.state.attempts).toBe(1);
    expect(res.state.shotActive).toBe(true);
    expect(Math.hypot(res.state.ball.vx, res.state.ball.vy)).toBeLessThanOrEqual(941);
    expect(res.state.ball.y).toBe(HOOP_START_Y);
    const again = dispatchHoop(res.state, { type: 'shoot', vx: 100, vy: -500 });
    expect(again.events.length).toBe(0);
    expect(again.state.attempts).toBe(1);
  });

  it('aim helper scales drag vector and caps speed', () => {
    const v = aimHoopVelocity(HOOP_START_X, HOOP_START_Y, HOOP_START_X - 200, HOOP_START_Y + 200);
    const speed = Math.hypot(v.vx, v.vy);
    expect(speed).toBeGreaterThan(0);
    expect(speed).toBeLessThanOrEqual(940.001);
    const small = aimHoopVelocity(50, 400, 80, 380);
    expect(small.vx).toBeCloseTo(78, 5);
    expect(small.vy).toBeCloseTo(-52, 5);
  });

  it('scores when the ball drops through the rim', () => {
    let s = inFlight(3);
    s = { ...s, ball: { ...s.ball, x: s.hoop.x, y: s.hoop.y - 8, vx: 0, vy: 240 }, resolved: false };
    const res = tickHoop(s, 80);
    expect(res.state.made).toBe(1);
    expect(res.state.score).toBeGreaterThanOrEqual(2);
    const made = res.events.find((e) => e.type === 'made');
    expect(made).toBeTruthy();
    if (made && made.type === 'made') {
      expect(made.perfect).toBe(true);
      expect(made.streak).toBe(1);
    }
    expect(res.state.resetMs).toBeGreaterThan(0);
  });

  it('ends a streak run on a miss and resets in timed mode', () => {
    let streak = inFlight(4, { mode: 'streak' });
    streak = { ...streak, ball: { ...streak.ball, x: 30, y: 448, vx: 0, vy: 260 } };
    const miss = tickHoop(streak, 60);
    expect(miss.events.some((e) => e.type === 'miss')).toBe(true);
    expect(miss.state.status).toBe('over');
    expect(miss.state.streak).toBe(0);

    let timed = inFlight(5, { mode: 'timed' });
    timed = { ...timed, ball: { ...timed.ball, x: 30, y: 448, vx: 0, vy: 260 } };
    const first = tickHoop(timed, 60);
    expect(first.state.status).toBe('playing');
    expect(first.state.resetMs).toBeGreaterThan(0);
    let later = first.state;
    let resetSeen = false;
    for (let i = 0; i < 4; i++) {
      const step = tickHoop(later, 200);
      later = step.state;
      if (step.events.some((e) => e.type === 'reset')) resetSeen = true;
    }
    expect(resetSeen).toBe(true);
    expect(later.ball.x).toBe(HOOP_START_X);
    expect(later.shotActive).toBe(false);
  });

  it('ends timed mode when the clock runs out', () => {
    let s = inFlight(6, { mode: 'timed' });
    s = { ...s, timeLeftMs: 30 };
    const res = tickHoop(s, 60);
    expect(res.state.status).toBe('over');
    expect(res.state.timeLeftMs).toBe(0);
    const over = res.events.find((e) => e.type === 'over');
    expect(over && over.type === 'over' ? over.reason : '').toBe('time');
  });
});