import { describe, expect, it } from 'vitest';
import {
  POOL_H,
  POOL_MAX_SPEED,
  POOL_MIN_SPEED,
  POOL_R,
  POOL_START_X,
  POOL_START_Y,
  POOL_W,
  aimPool,
  createStatePool,
  cueBall,
  dispatchPool,
  normalizeConfigPool,
  objectBallsLeft,
  type StatePool,
} from '../src/index';

function runTicks(state: StatePool, ms = 16.67, max = 600): { state: StatePool; types: string[] } {
  let s = state;
  const types: string[] = [];
  for (let i = 0; i < max; i++) {
    const res = dispatchPool(s, { type: 'tick', ms });
    s = res.state;
    for (const e of res.events) types.push(e.type);
    if (s.status !== 'moving') break;
  }
  return { state: s, types };
}

describe('kernel-pool', () => {
  it('normalizes config and racks 6 or 10 object balls', () => {
    expect(normalizeConfigPool()).toEqual({ balls: 6, assist: 'on' });
    expect(normalizeConfigPool({ balls: 10, assist: 'off' })).toEqual({ balls: 10, assist: 'off' });
    const six = createStatePool(1, { balls: 6, assist: 'on' });
    expect(six.balls).toHaveLength(7);
    expect(cueBall(six).x).toBe(POOL_START_X);
    expect(cueBall(six).y).toBe(POOL_START_Y);
    expect(objectBallsLeft(six)).toBe(6);
    const ten = createStatePool(2, { balls: 10 });
    expect(ten.balls).toHaveLength(11);
    expect(ten.balls[10]?.id).toBe(10);
    expect(new Set(ten.balls.map((b) => b.id)).size).toBe(11);
    for (const b of six.balls) {
      expect(b.x).toBeGreaterThan(POOL_R);
      expect(b.x).toBeLessThan(POOL_W - POOL_R);
      expect(b.y).toBeGreaterThan(POOL_R);
      expect(b.y).toBeLessThan(POOL_H - POOL_R);
    }
  });

  it('shoots only while aiming, clamps speed and counts the shot', () => {
    const s = createStatePool(3);
    const weak = dispatchPool(s, { type: 'shoot', dirX: 1, dirY: 0, power: 0 });
    expect(weak.events).toHaveLength(0);
    expect(weak.state.shots).toBe(0);
    expect(weak.state.status).toBe('aiming');
    const res = dispatchPool(s, { type: 'shoot', dirX: 0, dirY: 400, power: 5 });
    expect(res.events[0]).toEqual({ type: 'shoot', power: 1, speed: POOL_MAX_SPEED });
    expect(res.state.shots).toBe(1);
    expect(res.state.status).toBe('moving');
    expect(Math.hypot(cueBall(res.state).vx, cueBall(res.state).vy)).toBeCloseTo(POOL_MAX_SPEED, 5);
    const again = dispatchPool(res.state, { type: 'shoot', dirX: 1, dirY: 0, power: 0.5 });
    expect(again.events).toHaveLength(0);
    expect(again.state.shots).toBe(1);
    const slow = dispatchPool(s, { type: 'shoot', dirX: 1, dirY: 0, power: 0.05 });
    expect(Math.hypot(cueBall(slow.state).vx, cueBall(slow.state).vy)).toBeCloseTo(
      POOL_MIN_SPEED + 0.05 * (POOL_MAX_SPEED - POOL_MIN_SPEED),
      5,
    );
  });

  it('settles a rolling shot without pockets and returns to aiming', () => {
    const s = createStatePool(4);
    let r = dispatchPool(s, { type: 'shoot', dirX: 1, dirY: 0.35, power: 0.45 });
    expect(r.state.status).toBe('moving');
    const done = runTicks(r.state);
    expect(done.state.status).toBe('aiming');
    expect(done.types).toContain('settled');
    expect(done.state.shots).toBe(1);
    expect(done.state.streak).toBe(0);
    const settled = done.state.balls.every((b) => b.vx === 0 && b.vy === 0);
    expect(settled).toBe(true);
  });

  it('transfers momentum between colliding balls', () => {
    const s = createStatePool(5);
    s.balls = [
      { ...cueBall(s), x: 100, y: 120, vx: 0, vy: 0 },
      { id: 1, x: 150, y: 120, vx: 0, vy: 0, pocketed: false, color: '#f59e0b' },
    ];
    s.status = 'aiming';
    let r = dispatchPool(s, { type: 'shoot', dirX: 1, dirY: 0, power: 0.6 });
    let seenMoved = false;
    for (let i = 0; i < 240; i++) {
      r = dispatchPool(r.state, { type: 'tick', ms: 16.67 });
      if ((r.state.balls[1] as { vx: number }).vx > 50) seenMoved = true;
      if (r.state.status !== 'moving') break;
    }
    expect(seenMoved).toBe(true);
    expect((r.state.balls[0] as { x: number }).x).toBeLessThan(150);
  });

  it('pockets an object ball, scores and settles with a streak', () => {
    let s = createStatePool(6);
    s.balls = [
      { ...cueBall(s), x: 120, y: 120, vx: 0, vy: 0 },
      { id: 1, x: 140, y: 120, vx: 0, vy: 0, pocketed: false, color: '#f59e0b' },
    ];
    // Aim the object ball straight toward the middle-right pocket (180?) — use the right-mid? Use corner pocket (356, 4) is far; directly pocket object near (180, 237).
    s.balls = [
      { ...cueBall(s), x: 180, y: 160, vx: 0, vy: 0 },
      { id: 1, x: 180, y: 200, vx: 0, vy: 0, pocketed: false, color: '#f59e0b' },
    ];
    const res = dispatchPool(s, { type: 'shoot', dirX: 0, dirY: 1, power: 0.35 });
    expect(res.state.status).toBe('moving');
    const done = runTicks(res.state, 16.67, 300);
    expect(done.types).toContain('pocketed');
    expect(done.state.potted).toBe(1);
    expect(done.state.score).toBeGreaterThanOrEqual(10);
    expect(done.state.status).toBe('won');
    expect(done.state.bestStreak).toBe(1);
    const won = done.state;
    expect(won.shots).toBe(1);
  });

  it('scratching respots the cue ball, adds a foul and clears the streak', () => {
    let s = createStatePool(7);
    s.balls = [
      { ...cueBall(s), x: 180, y: 160, vx: 0, vy: 0 },
      { id: 1, x: 60, y: 100, vx: 0, vy: 0, pocketed: false, color: '#3b82f6' },
    ];
    s.streak = 2;
    s.score = 30;
    const res = dispatchPool(s, { type: 'shoot', dirX: 0, dirY: 1, power: 0.4 });
    const done = runTicks(res.state);
    expect(done.types).toContain('pocketed');
    expect(done.state.fouls).toBe(1);
    expect(done.state.score).toBe(25);
    expect(done.state.streak).toBe(0);
    const cue = cueBall(done.state);
    expect(cue.pocketed).toBe(false);
    expect(cue.x).toBe(POOL_START_X);
    expect(cue.y).toBe(POOL_START_Y);
    expect(done.state.status).toBe('aiming');
  });

  it('double-pot awards a cleanup bonus and clearing all balls adds the clear bonus', () => {
    let s = createStatePool(8);
    s.balls = [
      { ...cueBall(s), x: 180, y: 120, vx: 0, vy: 0 },
      { id: 1, x: 120, y: 120, vx: 0, vy: 0, pocketed: false, color: '#f59e0b' },
      { id: 2, x: 240, y: 120, vx: 0, vy: 0, pocketed: false, color: '#3b82f6' },
    ];
    // Directly pocket both by placing them over a pocket with tiny inward velocity via direct state step:
    s.status = 'moving';
    s.balls[1]!.x = 180;
    s.balls[1]!.y = 10;
    s.balls[1]!.vy = 300;
    s.balls[2]!.x = 350;
    s.balls[2]!.y = 10;
    s.balls[2]!.vx = 300;
    let r = { state: s, events: [] as const };
    let lastState = s;
    const types: string[] = [];
    for (let i = 0; i < 120; i++) {
      const step = dispatchPool(lastState, { type: 'tick', ms: 16.67 });
      lastState = step.state;
      for (const e of step.events) types.push(e.type);
      if (lastState.status !== 'moving') break;
    }
    expect(types).toContain('pocketed');
    expect(lastState.potted).toBe(2);
    expect(lastState.status).toBe('won');
    expect(lastState.score).toBeGreaterThan(20 + 10);
    expect(lastState.bestStreak).toBe(1);
    void r;
  });

  it('aimPool predicts a ghost-ball collision before the cushion', () => {
    const s = createStatePool(9);
    s.balls = [
      { ...cueBall(s), x: 100, y: 120, vx: 0, vy: 0 },
      { id: 1, x: 180, y: 120, vx: 0, vy: 0, pocketed: false, color: '#f59e0b' },
    ];
    const preview = aimPool(s, 1, 0, 1);
    expect(preview).not.toBeNull();
    expect(preview?.hitId).toBe(1);
    expect(preview?.bounce).toBe(false);
    expect(preview?.ghost.x).toBeCloseTo(180 - POOL_R * 2, 4);
    expect(preview?.ghost.y).toBeCloseTo(120, 4);
    expect(preview?.points).toHaveLength(2);
  });

  it('aimPool bounces off a cushion and extends the reflected guide', () => {
    const s = createStatePool(10);
    s.balls = [{ ...cueBall(s), x: 180, y: 120, vx: 0, vy: 0 }];
    const preview = aimPool(s, 0, -1, 1);
    expect(preview?.hitId).toBeNull();
    expect(preview?.bounce).toBe(true);
    expect(preview?.points).toHaveLength(3);
    expect(preview?.points[1]?.y).toBeCloseTo(POOL_R, 4);
    expect(preview?.points[2]?.y).toBeCloseTo(POOL_H - POOL_R, 4);
    expect(aimPool(s, 0, 0)).toBeNull();
  });
});