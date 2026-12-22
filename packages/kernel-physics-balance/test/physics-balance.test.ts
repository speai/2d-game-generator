import { describe, expect, it } from 'vitest';
import {
  BALANCE_BALL_R,
  BALANCE_BOUNDS,
  BALANCE_CONTROLS,
  BALANCE_HOLE_MARGIN,
  BALANCE_LEVELS,
  BALANCE_LEVEL_IDS,
  BALANCE_MAX_HEARTS,
  clampTilt,
  createStatePhysicsBalance,
  dispatchPhysicsBalance,
  getBalanceLevel,
  normalizeConfigPhysicsBalance,
  tickPhysicsBalance,
  type BalanceLevelId,
  type StatePhysicsBalance,
} from '../src/index';

function steer(state: StatePhysicsBalance, tx: number, ty: number): StatePhysicsBalance {
  const dx = tx - state.ball.x;
  const dy = ty - state.ball.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-6) return dispatchPhysicsBalance(state, { type: 'setTilt', x: 0, y: 0 }).state;
  const mag = Math.min(1, dist / 46);
  return dispatchPhysicsBalance(state, { type: 'setTilt', x: (dx / dist) * mag, y: (dy / dist) * mag }).state;
}

const ROUTES: Record<BalanceLevelId, Array<{ x: number; y: number }>> = {
  garden: [{ x: 296, y: 128 }],
  workshop: [
    { x: 90, y: 300 },
    { x: 60, y: 230 },
    { x: 145, y: 190 },
    { x: 230, y: 150 },
    { x: 300, y: 116 },
  ],
  sky: [
    { x: 280, y: 150 },
    { x: 280, y: 228 },
    { x: 280, y: 250 },
    { x: 250, y: 310 },
    { x: 180, y: 357 },
    { x: 70, y: 420 },
  ],
};

describe('@games/kernel-physics-balance', () => {
  it('normalizes config and exposes three valid levels', () => {
    expect(normalizeConfigPhysicsBalance(null)).toEqual({ level: 'garden', control: 'steady' });
    expect(normalizeConfigPhysicsBalance({ level: 'sky', control: 'swift' })).toEqual({ level: 'sky', control: 'swift' });
    expect(normalizeConfigPhysicsBalance({ level: 'nope', control: 3 })).toEqual({ level: 'garden', control: 'steady' });
    expect(getBalanceLevel('missing' as BalanceLevelId)).toBe(BALANCE_LEVELS.garden);
    expect(BALANCE_LEVEL_IDS).toHaveLength(3);
    expect(BALANCE_CONTROLS.swift.accel).toBeGreaterThan(BALANCE_CONTROLS.steady.accel);
    expect(BALANCE_CONTROLS.swift.damping).toBeLessThan(BALANCE_CONTROLS.steady.damping);
    for (const id of BALANCE_LEVEL_IDS) {
      const level = BALANCE_LEVELS[id];
      const inside = (c: { x: number; y: number; r?: number }) => {
        const r = c.r ?? 0;
        return (
          c.x - r >= BALANCE_BOUNDS.left &&
          c.x + r <= BALANCE_BOUNDS.right &&
          c.y - r >= BALANCE_BOUNDS.top &&
          c.y + r <= BALANCE_BOUNDS.bottom
        );
      };
      expect(inside(level.start)).toBe(true);
      expect(inside(level.goal)).toBe(true);
      for (const peg of level.pegs) expect(inside(peg)).toBe(true);
      for (const hole of level.holes) expect(inside(hole)).toBe(true);
      for (const gem of level.gems) expect(inside(gem)).toBe(true);
      expect(level.gems).toHaveLength(3);
      expect(level.pegs.length).toBeGreaterThanOrEqual(4);
      expect(level.holes.length).toBeGreaterThanOrEqual(3);
      for (const hole of level.holes) {
        expect(Math.hypot(level.start.x - hole.x, level.start.y - hole.y)).toBeGreaterThan(hole.r + BALANCE_HOLE_MARGIN + 12);
        expect(Math.hypot(level.goal.x - hole.x, level.goal.y - hole.y)).toBeGreaterThan(hole.r + level.goal.r);
      }
      for (const peg of level.pegs) {
        expect(Math.hypot(level.start.x - peg.x, level.start.y - peg.y)).toBeGreaterThan(peg.r + BALANCE_BALL_R + 4);
        expect(Math.hypot(level.goal.x - peg.x, level.goal.y - peg.y)).toBeGreaterThan(peg.r + 8);
      }
      for (const gem of level.gems) {
        for (const hole of level.holes) expect(Math.hypot(gem.x - hole.x, gem.y - hole.y)).toBeGreaterThan(gem.r + hole.r + 10);
        for (const peg of level.pegs) expect(Math.hypot(gem.x - peg.x, gem.y - peg.y)).toBeGreaterThan(gem.r + peg.r + 6);
      }
    }
  });

  it('creates deterministic initial state', () => {
    const a = createStatePhysicsBalance(9, { level: 'workshop', control: 'swift' });
    const b = createStatePhysicsBalance(9, { level: 'workshop', control: 'swift' });
    expect(a).toEqual(b);
    expect(a.ball).toEqual({ ...BALANCE_LEVELS.workshop.start, vx: 0, vy: 0 });
    expect(a.tilt).toEqual({ x: 0, y: 0 });
    expect(a.hearts).toBe(BALANCE_MAX_HEARTS);
    expect(a.status).toBe('playing');
    expect(a.gems.every((g) => g.taken === false)).toBe(true);
    expect(a.gems).toHaveLength(3);
  });

  it('clamps and normalizes tilt input', () => {
    expect(clampTilt(0, 0)).toEqual({ x: 0, y: 0 });
    expect(clampTilt(0.5, -0.25)).toEqual({ x: 0.5, y: -0.25 });
    const diag = clampTilt(1, 1);
    expect(Math.hypot(diag.x, diag.y)).toBeCloseTo(1, 6);
    expect(diag.x).toBeCloseTo(Math.SQRT1_2, 6);
    expect(clampTilt(100, 0)).toEqual({ x: 1, y: 0 });
    expect(clampTilt(Number.NaN, 1)).toEqual({ x: 0, y: 0 });
    const state = createStatePhysicsBalance(1);
    const r = dispatchPhysicsBalance(state, { type: 'setTilt', x: 3, y: 0 });
    expect(r.state.tilt).toEqual({ x: 1, y: 0 });
    expect(r.events).toEqual([{ type: 'tilt', x: 1, y: 0 }]);
    expect(dispatchPhysicsBalance(r.state, { type: 'setTilt', x: 1, y: 0 }).events).toEqual([]);
    expect(dispatchPhysicsBalance(state, { type: 'setTilt', x: Number.NaN, y: 0 }).state).toBe(state);
    expect(state.tilt).toEqual({ x: 0, y: 0 });
  });

  it('rolls toward the tilt direction and stops with damping', () => {
    const state = createStatePhysicsBalance(2, { level: 'garden', control: 'steady' });
    const down = dispatchPhysicsBalance(state, { type: 'setTilt', x: 0, y: -0.8 }).state;
    let rolling = down;
    for (let i = 0; i < 30; i++) rolling = tickPhysicsBalance(rolling, 1000 / 60).state;
    expect(rolling.ball.y).toBeLessThan(state.ball.y - 20);
    expect(Math.abs(rolling.ball.x - state.ball.x)).toBeLessThan(1);
    expect(rolling.ball.vy).toBeLessThan(0);
    const stopped = dispatchPhysicsBalance(rolling, { type: 'setTilt', x: 0, y: 0 }).state;
    let coast = stopped;
    for (let i = 0; i < 120; i++) coast = tickPhysicsBalance(coast, 1000 / 60).state;
    expect(Math.abs(coast.ball.vx)).toBeLessThan(4);
    expect(Math.abs(coast.ball.vy)).toBeLessThan(4);
    // swift travels farther than steady in the same time
    const swift = createStatePhysicsBalance(2, { level: 'garden', control: 'swift' });
    const swiftDown = dispatchPhysicsBalance(swift, { type: 'setTilt', x: 0, y: -0.8 }).state;
    let fast = swiftDown;
    for (let i = 0; i < 30; i++) fast = tickPhysicsBalance(fast, 1000 / 60).state;
    expect(swift.ball.y - fast.ball.y).toBeGreaterThan(state.ball.y - rolling.ball.y);
    expect(rolling.timeMs).toBeCloseTo(500, 3);
  });

  it('keeps the ball inside the playfield walls', () => {
    let state = createStatePhysicsBalance(3, { level: 'sky', control: 'swift' });
    // place near right wall and roll right for a while
    state = { ...state, ball: { x: 320, y: 150, vx: 0, vy: 0 } };
    state = dispatchPhysicsBalance(state, { type: 'setTilt', x: 1, y: 0 }).state;
    let maxX = 0;
    for (let i = 0; i < 90; i++) {
      state = tickPhysicsBalance(state, 1000 / 60).state;
      maxX = Math.max(maxX, state.ball.x);
      expect(state.ball.x).toBeGreaterThanOrEqual(BALANCE_BOUNDS.left + BALANCE_BALL_R - 1e-6);
      expect(state.ball.x).toBeLessThanOrEqual(BALANCE_BOUNDS.right - BALANCE_BALL_R + 1e-6);
      expect(state.ball.y).toBeGreaterThanOrEqual(BALANCE_BOUNDS.top + BALANCE_BALL_R - 1e-6);
      expect(state.ball.y).toBeLessThanOrEqual(BALANCE_BOUNDS.bottom - BALANCE_BALL_R + 1e-6);
    }
    expect(maxX).toBeGreaterThan(BALANCE_BOUNDS.right - BALANCE_BALL_R - 1);
  });

  it('collects gems once and keeps them across respawns', () => {
    const spec = BALANCE_LEVELS.garden;
    const gem = spec.gems[0]!;
    let state = createStatePhysicsBalance(4, { level: 'garden', control: 'steady' });
    state = { ...state, ball: { x: gem.x, y: gem.y, vx: 0, vy: 0 } };
    const tick = tickPhysicsBalance(state, 16);
    expect(tick.events.filter((e) => e.type === 'gem')).toHaveLength(1);
    expect(tick.state.gemsTaken).toBe(1);
    expect(tick.state.gems[0]?.taken).toBe(true);
    const again = tickPhysicsBalance(tick.state, 16);
    expect(again.events.some((e) => e.type === 'gem')).toBe(false);
    expect(again.state.gemsTaken).toBe(1);
    // drop into a hole: heart lost, ball respawns, gem stays collected
    const hole = spec.holes[0]!;
    const fallen = tickPhysicsBalance({ ...tick.state, ball: { x: hole.x, y: hole.y, vx: 0, vy: 0 } }, 16);
    expect(fallen.state.hearts).toBe(2);
    expect(fallen.state.gemsTaken).toBe(1);
    expect(fallen.state.ball.x).toBe(spec.start.x);
    expect(fallen.state.ball.y).toBe(spec.start.y);
    expect(fallen.state.ball.vx).toBe(0);
    expect(fallen.state.ball.vy).toBe(0);
    expect(fallen.events[0]).toEqual({ type: 'fall', hole: 0, hearts: 2 });
    expect(tick.state.gemsTaken).toBe(1);
  });

  it('loses after three falls and ignores input afterwards', () => {
    const spec = BALANCE_LEVELS.workshop;
    const hole = spec.holes[1]!;
    let state = createStatePhysicsBalance(5, { level: 'workshop', control: 'steady' });
    for (let i = 0; i < 3; i++) {
      const res = tickPhysicsBalance({ ...state, ball: { x: hole.x, y: hole.y, vx: 0, vy: 0 } }, 16);
      state = res.state;
      if (i < 2) {
        expect(state.status).toBe('playing');
        expect(state.hearts).toBe(2 - i);
        expect(res.events.some((e) => e.type === 'lost')).toBe(false);
      } else {
        expect(state.status).toBe('lost');
        expect(state.hearts).toBe(0);
        expect(state.falls).toBe(3);
        expect(res.events.map((e) => e.type)).toEqual(['fall', 'lost']);
      }
    }
    expect(tickPhysicsBalance(state, 16).state).toBe(state);
    const tilt = dispatchPhysicsBalance(state, { type: 'setTilt', x: 1, y: 0 });
    expect(tilt.state).toBe(state);
    expect(tilt.events).toEqual([]);
  });

  it('wins on reaching the goal and freezes terminal state', () => {
    const spec = BALANCE_LEVELS.sky;
    const state = createStatePhysicsBalance(6, { level: 'sky', control: 'swift' });
    const near = { ...state, ball: { x: spec.goal.x + 4, y: spec.goal.y, vx: 0, vy: 0 }, timeMs: 1234 };
    const res = tickPhysicsBalance(near, 16);
    expect(res.state.status).toBe('won');
    expect(res.events[0]).toMatchObject({ type: 'win', gems: 0, totalGems: 3, falls: 0 });
    expect(res.state.tilt).toEqual({ x: 0, y: 0 });
    const winEv = res.events[0] as Extract<(typeof res.events)[number], { type: 'win' }>;
    expect(winEv.timeMs).toBeGreaterThan(1234);
    expect(tickPhysicsBalance(res.state, 16).state).toBe(res.state);
    expect(dispatchPhysicsBalance(res.state, { type: 'setTilt', x: 1, y: 1 }).state).toBe(res.state);
    expect(tickPhysicsBalance(state, 0).state).toBe(state);
    expect(tickPhysicsBalance(state, Number.NaN).state).toBe(state);
  });

  it('autopilot clears all three levels on both controls', () => {
    for (const level of BALANCE_LEVEL_IDS) {
      for (const control of ['steady', 'swift'] as const) {
        let state = createStatePhysicsBalance(10, { level, control });
        const route = ROUTES[level];
        let wp = 0;
        for (let step = 0; step < 1500 && state.status === 'playing'; step++) {
          while (wp < route.length - 1 && Math.hypot(state.ball.x - route[wp]!.x, state.ball.y - route[wp]!.y) < 15) wp += 1;
          state = steer(state, route[wp]!.x, route[wp]!.y);
          state = tickPhysicsBalance(state, 1000 / 60).state;
        }
        expect(state.status, `${level}/${control} status`).toBe('won');
        expect(state.timeMs, `${level}/${control} time`).toBeLessThan(20000);
        expect(state.gemsTaken, `${level}/${control} gems`).toBe(3);
        expect(state.falls, `${level}/${control} falls`).toBe(0);
      }
    }
  });

  it('is deterministic for identical tick sequences', () => {
    const run = () => {
      let s = createStatePhysicsBalance(21, { level: 'workshop', control: 'swift' });
      s = dispatchPhysicsBalance(s, { type: 'setTilt', x: 0.5, y: -0.5 }).state;
      for (let i = 0; i < 40; i++) s = tickPhysicsBalance(s, 1000 / 60).state;
      return s;
    };
    expect(run()).toEqual(run());
  });
});