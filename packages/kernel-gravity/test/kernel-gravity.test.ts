import { describe, expect, it } from 'vitest';
import {
  GRAVITY_SPEEDS,
  GRAV_PLAY_BOTTOM,
  GRAV_PLAY_TOP,
  GRAV_PLAYER_R,
  GRAV_PLAYER_X,
  createStateGravity,
  dispatchGravity,
  gravityGateEdge,
  gravityKernel,
  gravitySafeBand,
  gravityScore,
  normalizeConfigGravity,
  tickGravity,
  type GravityEvent,
  type StateGravity,
} from '../src/index';

const STEP = 1000 / 60;

function advance(state: StateGravity, ms: number, step = STEP): { state: StateGravity; events: GravityEvent[] } {
  let cur = state;
  const events: GravityEvent[] = [];
  let remaining = ms;
  while (remaining > 1e-6) {
    const dt = Math.min(step, remaining);
    const r = tickGravity(cur, dt);
    cur = r.state;
    events.push(...r.events);
    remaining -= dt;
  }
  return { state: cur, events };
}

function withGate(state: StateGravity, overrides: Partial<StateGravity['gates'][number]> = {}): StateGravity {
  const s = { ...state, gates: state.gates.map((g) => ({ ...g })) };
  // Ensure at least one gate exists.
  if (s.gates.length === 0) {
    s.gates.push({ id: 100, x: GRAV_PLAYER_X, side: 'top', edge: gravityGateEdge('top', GRAVITY_SPEEDS[s.speed].gap), resolved: false });
  }
  Object.assign(s.gates[0]!, overrides);
  return s;
}

describe('kernel-gravity', () => {
  it('normalizes config and builds initial state per mode', () => {
    expect(normalizeConfigGravity(null)).toEqual({ speed: 'normal', mode: 'classic' });
    expect(normalizeConfigGravity({ speed: 'fast', mode: 'shield' })).toEqual({ speed: 'fast', mode: 'shield' });
    expect(normalizeConfigGravity({ speed: 'x', mode: 'y' })).toEqual({ speed: 'normal', mode: 'classic' });
    const classic = createStateGravity(7, { mode: 'classic' });
    expect(classic.lives).toBe(1);
    expect(classic.dir).toBe(1);
    expect(classic.status).toBe('playing');
    expect(classic.y).toBe(GRAV_PLAY_TOP + 70);
    const shield = createStateGravity(7, { mode: 'shield' });
    expect(shield.lives).toBe(3);
    expect(createStateGravity(0).rngState).toBe(1);
  });

  it('exposes consistent gate edges and safe bands', () => {
    for (const gap of [204, 186, 168]) {
      expect(gravityGateEdge('top', gap)).toBe(GRAV_PLAY_TOP + gap);
      expect(gravityGateEdge('bottom', gap)).toBe(GRAV_PLAY_BOTTOM - gap);
      const top = gravitySafeBand('top', gap);
      const bottom = gravitySafeBand('bottom', gap);
      expect(top.min).toBe(GRAV_PLAY_TOP + GRAV_PLAYER_R);
      expect(top.max).toBe(GRAV_PLAY_TOP + gap - GRAV_PLAYER_R);
      expect(bottom.min).toBe(GRAV_PLAY_BOTTOM - gap + GRAV_PLAYER_R);
      expect(bottom.max).toBe(GRAV_PLAY_BOTTOM - GRAV_PLAYER_R);
      expect(top.max).toBeLessThan(bottom.min);
    }
  });

  it('falls down by default and lands on the floor', () => {
    let s = createStateGravity(5, { speed: 'normal', mode: 'classic' });
    const start = s.y;
    const r = advance(s, 300);
    expect(r.state.y).toBeGreaterThan(start + 20);
    expect(r.state.vy).toBeGreaterThan(0);
    const floor = advance(createStateGravity(5, { speed: 'normal', mode: 'classic' }), 1200);
    expect(floor.state.y).toBe(GRAV_PLAY_BOTTOM - GRAV_PLAYER_R);
    expect(floor.state.vy).toBe(0);
    expect(floor.state.status).toBe('playing');
  });

  it('flips gravity, reverses velocity and climbs to the ceiling', () => {
    const base = createStateGravity(6, { speed: 'normal', mode: 'classic' });
    const flip = dispatchGravity(base, { type: 'flip' });
    expect(flip.state.dir).toBe(-1);
    expect(flip.state.vy).toBe(-110);
    expect(flip.events).toEqual([{ type: 'flip', dir: -1 }]);
    const climb = advance(flip.state, 100);
    expect(climb.state.y).toBeLessThan(base.y - 10);
    expect(climb.state.vy).toBeLessThan(0);
    const ceiling = advance(flip.state, 1200);
    expect(ceiling.state.y).toBe(GRAV_PLAY_TOP + GRAV_PLAYER_R);
    expect(ceiling.state.vy).toBe(0);
    expect(ceiling.state.status).toBe('playing');
  });

  it('spawns the first gate opening at the top before any random draw', () => {
    let s = createStateGravity(123, { speed: 'normal', mode: 'classic' });
    for (let i = 0; i < 60 && s.gates.length === 0; i++) s = tickGravity(s, STEP).state;
    expect(s.gates).toHaveLength(1);
    expect(s.gates[0]!.side).toBe('top');
    expect(s.gates[0]!.x).toBeGreaterThan(350);
    expect(s.gates[0]!.edge).toBe(gravityGateEdge('top', GRAVITY_SPEEDS.normal.gap));
    // Subsequent gates vary across the seeded sequence but never repeat without bound.
    const sides: string[] = [];
    for (let i = 0; i < 12; i++) {
      s = { ...s, gates: [], spawnInMs: 0 };
      s = tickGravity(s, STEP).state;
      sides.push(s.gates[0]!.side);
    }
    expect(sides).toContain('top');
    expect(sides).toContain('bottom');
  });

  it('counts a gate pass in the safe band without losing a life', () => {
    const base = createStateGravity(8, { speed: 'normal', mode: 'shield' });
    const s = withGate(base, { x: GRAV_PLAYER_X + 2, side: 'top', resolved: false });
    s.y = GRAV_PLAY_TOP + GRAV_PLAYER_R + 12;
    const r = tickGravity(s, STEP);
    expect(r.state.gateCount).toBe(1);
    expect(r.state.lives).toBe(3);
    expect(r.state.gates[0]!.resolved).toBe(true);
    const pass = r.events.find((e) => e.type === 'pass');
    expect(pass).toMatchObject({ type: 'pass', side: 'top', gateCount: 1 });
    expect(gravityScore({ distance: 999, gateCount: 4 })).toBe(99 + 48);
  });

  it('ends classic mode on the first hit with crash then done events', () => {
    const base = createStateGravity(9, { speed: 'normal', mode: 'classic' });
    let s = withGate(base, { x: GRAV_PLAYER_X, side: 'top', resolved: false });
    s.y = GRAV_PLAY_BOTTOM - GRAV_PLAYER_R;
    const r = tickGravity(s, STEP);
    expect(r.state.status).toBe('done');
    expect(r.state.endedReason).toBe('crash');
    expect(r.events.map((e) => e.type)).toEqual(['crash', 'done']);
    expect(r.events[1]).toMatchObject({ type: 'done', reason: 'crash' });
    expect(tickGravity(r.state, STEP).events).toEqual([]);
    expect(dispatchGravity(r.state, { type: 'flip' }).state.dir).toBe(r.state.dir);
  });

  it('shield mode absorbs two hits and crashes on the third', () => {
    let s = createStateGravity(10, { speed: 'normal', mode: 'shield' });
    s.y = GRAV_PLAY_BOTTOM - GRAV_PLAYER_R;
    s.gates = [
      { id: 1, x: GRAV_PLAYER_X, side: 'top', edge: gravityGateEdge('top', GRAVITY_SPEEDS.normal.gap), resolved: false },
    ];
    const first = tickGravity(s, STEP);
    expect(first.state.status).toBe('playing');
    expect(first.state.lives).toBe(2);
    expect(first.events.some((e) => e.type === 'hit' && e.lives === 2)).toBe(true);
    expect(first.state.gates[0]!.resolved).toBe(true);
    // Resolved gate must not hit twice while still overlapping.
    expect(tickGravity(first.state, STEP).state.lives).toBe(2);

    const second = { ...first.state, gates: [{ ...first.state.gates[0]!, id: 2, x: GRAV_PLAYER_X, resolved: false }] };
    const r2 = tickGravity(second, STEP);
    expect(r2.state.lives).toBe(1);
    expect(r2.state.status).toBe('playing');
    const third = { ...r2.state, gates: [{ ...r2.state.gates[0]!, id: 3, x: GRAV_PLAYER_X, resolved: false }] };
    const r3 = tickGravity(third, STEP);
    expect(r3.state.lives).toBe(0);
    expect(r3.state.status).toBe('done');
    expect(r3.events.map((e) => e.type)).toEqual(['crash', 'done']);
  });

  it('a bottom-opening gate is safe near the floor and deadly near the ceiling', () => {
    const edge = gravityGateEdge('bottom', GRAVITY_SPEEDS.normal.gap);
    const make = (y: number) => {
      const s = withGate(createStateGravity(11, { speed: 'normal', mode: 'classic' }), {
        x: GRAV_PLAYER_X,
        side: 'bottom',
        edge,
        resolved: false,
      });
      s.y = y;
      return tickGravity(s, STEP);
    };
    const safe = make(GRAV_PLAY_BOTTOM - GRAV_PLAYER_R);
    expect(safe.state.status).toBe('playing');
    expect(safe.state.gateCount).toBe(1);
    const deadly = make(GRAV_PLAY_TOP + GRAV_PLAYER_R);
    expect(deadly.state.status).toBe('done');
    expect(deadly.state.endedReason).toBe('crash');
  });

  it('is deterministic, checksum-stable and implements the GameKernel contract', () => {
    const play = (seed: number) => {
      let s = createStateGravity(seed, { speed: 'normal', mode: 'shield' });
      for (let i = 0; i < 150; i++) {
        if (i % 37 === 0) s = dispatchGravity(s, { type: 'flip' }).state;
        s = tickGravity(s, STEP).state;
      }
      return s;
    };
    const a = play(55);
    const b = play(55);
    expect(a).toEqual(b);
    expect(gravityKernel.checksum(a)).toBe(gravityKernel.checksum(b));
    expect(gravityKernel.id).toBe('arcade-gravity');
    expect(gravityKernel.mode).toBe('real-time');
    expect(gravityKernel.score(a)).toBe(gravityScore(a));
    expect(gravityKernel.isTerminal(a)).toBe(a.status === 'done');
    const snap = JSON.stringify(a);
    tickGravity(a, STEP);
    dispatchGravity(a, { type: 'flip' });
    expect(JSON.stringify(a)).toBe(snap);
    expect(tickGravity(a, 0).events).toEqual([]);
  });
});