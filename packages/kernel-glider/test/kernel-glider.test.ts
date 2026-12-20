import { describe, expect, it } from 'vitest';
import {
  GLIDER_PLAY_BOTTOM,
  GLIDER_PLAY_TOP,
  GLIDER_R,
  GLIDER_RING_R,
  GLIDER_START_Y,
  GLIDER_WINDS,
  createStateGlider,
  dispatchGlider,
  gliderKernel,
  gliderScore,
  gliderWind,
  normalizeConfigGlider,
  tickGlider,
  type GliderEvent,
  type StateGlider,
} from '../src/index';

const STEP = 1000 / 60;

function advance(state: StateGlider, ms: number, step = STEP): { state: StateGlider; events: GliderEvent[] } {
  let cur = state;
  const events: GliderEvent[] = [];
  let remaining = ms;
  while (remaining > 1e-6) {
    const dt = Math.min(step, remaining);
    const r = tickGlider(cur, dt);
    cur = r.state;
    events.push(...r.events);
    remaining -= dt;
  }
  return { state: cur, events };
}

describe('kernel-glider', () => {
  it('normalizes config, planes and wind definitions', () => {
    expect(normalizeConfigGlider(null)).toEqual({ plane: 'paper', wind: 'calm' });
    expect(normalizeConfigGlider({ plane: 'kite', wind: 'breeze' })).toEqual({ plane: 'kite', wind: 'breeze' });
    expect(normalizeConfigGlider({ plane: 'ufo', wind: 'storm' })).toEqual({ plane: 'paper', wind: 'calm' });
    const s = createStateGlider(123, { plane: 'dart', wind: 'breeze' });
    expect(s.status).toBe('playing');
    expect(s.y).toBe(GLIDER_START_Y);
    expect(s.plane).toBe('dart');
    expect(s.wind).toBe('breeze');
    expect(s.rngState).toBe(123);
    expect(s.phase).toBeGreaterThanOrEqual(0);
    expect(s.phase).toBeLessThan(Math.PI * 2);
    expect(createStateGlider(0).rngState).toBe(1);
  });

  it('glides to the ground and lands with a single done event when untouched', () => {
    let s = createStateGlider(5, { plane: 'paper', wind: 'calm' });
    const doneEvents: GliderEvent[] = [];
    let frames = 0;
    while (s.status === 'playing' && frames++ < 600) {
      const r = tickGlider(s, STEP);
      s = r.state;
      doneEvents.push(...r.events.filter((e) => e.type === 'done'));
    }
    expect(s.status).toBe('done');
    expect(s.endedReason).toBe('landed');
    expect(s.y).toBe(GLIDER_PLAY_BOTTOM - GLIDER_R);
    expect(s.vy).toBe(0);
    expect(s.distance).toBeGreaterThan(100);
    expect(doneEvents).toHaveLength(1);
    expect(doneEvents[0]).toMatchObject({ type: 'done', reason: 'landed', score: gliderScore(s) });
    expect(tickGlider(s, STEP).events).toEqual([]);
    expect(dispatchGlider(s, { type: 'lift', active: true }).state.lifting).toBe(false);
  });

  it('climbs while lifting and sinks again after release', () => {
    const base = createStateGlider(6, { plane: 'paper', wind: 'calm' });
    const lift = dispatchGlider(base, { type: 'lift', active: true });
    expect(lift.events).toEqual([{ type: 'lift', active: true }]);
    const up = advance(lift.state, 350);
    expect(up.state.y).toBeLessThan(GLIDER_START_Y - 25);
    expect(up.state.vy).toBeLessThan(0);
    expect(up.state.lifting).toBe(true);
    const release = dispatchGlider(up.state, { type: 'lift', active: false });
    expect(release.events).toEqual([{ type: 'lift', active: false }]);
    const down = advance(release.state, 1300);
    expect(down.state.vy).toBeGreaterThan(0);
    expect(down.state.y).toBeGreaterThan(up.state.y + 15);
    expect(down.state.status).toBe('playing');
  });

  it('clamps at the ceiling without ending the flight', () => {
    let s = dispatchGlider(createStateGlider(7, { plane: 'paper', wind: 'calm' }), { type: 'lift', active: true }).state;
    const high = advance(s, 2500);
    expect(high.state.y).toBe(GLIDER_PLAY_TOP + GLIDER_R);
    expect(high.state.vy).toBe(0);
    expect(high.state.status).toBe('playing');
    // Duplicate lift commands are ignored.
    expect(dispatchGlider(high.state, { type: 'lift', active: true }).events).toEqual([]);
  });

  it('spawns rings ahead within the safe sky band', () => {
    let s = createStateGlider(8, { plane: 'kite', wind: 'calm' });
    const held = dispatchGlider(s, { type: 'lift', active: true }).state;
    const r = advance(held, 2500);
    s = r.state;
    expect(s.rings.length).toBeGreaterThan(0);
    for (const ring of s.rings) {
      expect(ring.y).toBeGreaterThanOrEqual(GLIDER_PLAY_TOP + 82 - 1e-6);
      expect(ring.y).toBeLessThanOrEqual(GLIDER_PLAY_BOTTOM - 96 + 1e-6);
      expect(ring.x).toBeGreaterThan(s.distance);
    }
    expect(s.nextRingAt).toBeGreaterThan(430);
  });

  it('collects a ring inside the radius and misses one outside it', () => {
    let s = createStateGlider(9, { plane: 'paper', wind: 'calm' });
    s.rings = [{ id: 50, x: s.distance + GLIDER_R, y: s.y, resolved: false }];
    const hit = tickGlider(s, STEP);
    expect(hit.state.ringCount).toBe(1);
    expect(hit.state.rings[0]!.resolved).toBe(true);
    const ringEv = hit.events.find((e) => e.type === 'ring');
    expect(ringEv).toMatchObject({ type: 'ring', ringId: 50, ringCount: 1 });
    expect(hit.state.status).toBe('playing');

    const missStart = createStateGlider(9, { plane: 'paper', wind: 'calm' });
    const tooFar = missStart.y + GLIDER_RING_R + 20;
    expect(tooFar).toBeLessThan(GLIDER_PLAY_BOTTOM - GLIDER_R);
    missStart.rings = [{ id: 51, x: missStart.distance + GLIDER_R, y: tooFar, resolved: false }];
    const miss = tickGlider(missStart, STEP);
    expect(miss.state.ringCount).toBe(0);
    expect(miss.events.some((e) => e.type === 'ring')).toBe(false);
    expect(gliderScore({ distance: 1234, ringCount: 3 })).toBe(123 + 90);
  });

  it('computes deterministic bounded wind for both wind settings', () => {
    const calm = { distance: 300, phase: 1.1, wind: 'calm' as const };
    const breeze = { distance: 300, phase: 1.1, wind: 'breeze' as const };
    const a = gliderWind(calm);
    expect(gliderWind(calm)).toEqual(a);
    expect(Math.abs(a.norm)).toBeLessThanOrEqual(1);
    const b = gliderWind(breeze);
    expect(Math.abs(b.accelY)).toBeGreaterThan(Math.abs(a.accelY));
    expect(Math.abs(b.accelY)).toBeLessThanOrEqual(GLIDER_WINDS.breeze.strength);
    let pos = false;
    let neg = false;
    for (let d = 0; d < 3000; d += 25) {
      const w = gliderWind({ distance: d, phase: 0.4, wind: 'breeze' });
      if (w.norm > 0.1) pos = true;
      if (w.norm < -0.1) neg = true;
    }
    expect(pos && neg).toBe(true);
  });

  it('gives the three aircraft distinct speed and lift profiles', () => {
    const fly = (plane: 'paper' | 'kite' | 'dart') => {
      let s = dispatchGlider(createStateGlider(12, { plane, wind: 'calm' }), { type: 'lift', active: true }).state;
      s = advance(s, 600).state;
      return s;
    };
    const paper = fly('paper');
    const kite = fly('kite');
    const dart = fly('dart');
    expect(dart.distance).toBeGreaterThan(paper.distance);
    expect(paper.distance).toBeGreaterThan(kite.distance);
    expect(paper.y).not.toBeCloseTo(kite.y, 1);
  });

  it('is deterministic, checksum-stable and implements the GameKernel contract', () => {
    const play = (seed: number) => {
      let s = createStateGlider(seed, { plane: 'kite', wind: 'breeze' });
      for (let i = 0; i < 180 && s.status === 'playing'; i++) {
        s = dispatchGlider(s, { type: 'lift', active: i % 50 < 30 }).state;
        s = tickGlider(s, STEP).state;
      }
      return s;
    };
    const a = play(88);
    const b = play(88);
    expect(a).toEqual(b);
    expect(gliderKernel.checksum(a)).toBe(gliderKernel.checksum(b));
    expect(gliderKernel.id).toBe('arcade-glider');
    expect(gliderKernel.mode).toBe('real-time');
    expect(gliderKernel.score(a)).toBe(gliderScore(a));
    expect(gliderKernel.isTerminal(a)).toBe(a.status === 'done');
    const snap = JSON.stringify(a);
    tickGlider(a, STEP);
    dispatchGlider(a, { type: 'lift', active: true });
    expect(JSON.stringify(a)).toBe(snap);
    expect(tickGlider(a, 5000).state.elapsedMs - a.elapsedMs).toBeLessThanOrEqual(50);
  });
});