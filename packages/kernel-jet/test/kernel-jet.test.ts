import { describe, expect, it } from 'vitest';
import {
  JET_PLAY_BOTTOM,
  JET_PLAY_TOP,
  JET_PLAYER_R,
  JET_PLAYER_X,
  JET_SPEEDS,
  JET_SPRINT_MS,
  createStateJet,
  dispatchJet,
  jetKernel,
  jetScore,
  normalizeConfigJet,
  tickJet,
  type JetEvent,
  type StateJet,
} from '../src/index';

const STEP = 1000 / 60;

function advance(state: StateJet, ms: number, step = STEP): { state: StateJet; events: JetEvent[] } {
  let cur = state;
  const events: JetEvent[] = [];
  let remaining = ms;
  while (remaining > 1e-6) {
    const dt = Math.min(step, remaining);
    const r = tickJet(cur, dt);
    cur = r.state;
    events.push(...r.events);
    remaining -= dt;
  }
  return { state: cur, events };
}

function spawnOne(state: StateJet): StateJet {
  let cur = state;
  for (let i = 0; i < 60 && cur.gates.length === 0; i++) cur = tickJet(cur, STEP).state;
  return cur;
}

describe('kernel-jet', () => {
  it('normalizes config and builds a clean initial state', () => {
    expect(normalizeConfigJet(null)).toEqual({ speed: 'normal', mode: 'endless' });
    expect(normalizeConfigJet({ speed: 'fast', mode: 'sprint' })).toEqual({ speed: 'fast', mode: 'sprint' });
    expect(normalizeConfigJet({ speed: 'x', mode: 'y' })).toEqual({ speed: 'normal', mode: 'endless' });
    const s = createStateJet(42, { speed: 'slow', mode: 'sprint' });
    expect(s.status).toBe('playing');
    expect(s.y).toBe((JET_PLAY_TOP + JET_PLAY_BOTTOM) / 2);
    expect(s.gates).toEqual([]);
    expect(s.gateCount).toBe(0);
    expect(s.coins).toBe(0);
    expect(s.rngState).toBe(42);
    expect(createStateJet(0).rngState).toBe(1);
  });

  it('lifts while thrusting and sinks after release', () => {
    const base = createStateJet(11, { speed: 'normal', mode: 'endless' });
    const held = dispatchJet(base, { type: 'thrust', active: true });
    expect(held.events).toEqual([{ type: 'thrust', active: true }]);
    const up = advance(held.state, 300);
    expect(up.state.y).toBeLessThan(base.y - 25);
    expect(up.state.vy).toBeLessThan(0);
    expect(up.state.thrusting).toBe(true);
    const released = dispatchJet(up.state, { type: 'thrust', active: false });
    expect(released.events).toEqual([{ type: 'thrust', active: false }]);
    const down = advance(released.state, 1200);
    expect(down.state.vy).toBeGreaterThan(0);
    expect(down.state.y).toBeGreaterThan(up.state.y + 30);
  });

  it('ignores duplicate thrust commands and clamps to playfield bounds', () => {
    let s = createStateJet(3, { speed: 'normal', mode: 'endless' });
    s.gates = [];
    s.spawnInMs = 1e9;
    s = dispatchJet(s, { type: 'thrust', active: true }).state;
    expect(dispatchJet(s, { type: 'thrust', active: true }).events).toEqual([]);
    const ceiling = advance(s, 2000);
    expect(ceiling.state.y).toBe(JET_PLAY_TOP + JET_PLAYER_R);
    expect(ceiling.state.vy).toBe(0);
    expect(ceiling.state.status).toBe('playing');
    const floor = advance(dispatchJet(ceiling.state, { type: 'thrust', active: false }).state, 3500);
    expect(floor.state.y).toBe(JET_PLAY_BOTTOM - JET_PLAYER_R);
    expect(floor.state.vy).toBe(0);
  });

  it('spawns the first gate deterministically and respects speed spacing', () => {
    const a = spawnOne(createStateJet(77, { speed: 'normal', mode: 'endless' }));
    const b = spawnOne(createStateJet(77, { speed: 'normal', mode: 'endless' }));
    expect(a.gates).toHaveLength(1);
    expect(a.gates[0]).toEqual(b.gates[0]);
    const g = a.gates[0]!;
    expect(g.x).toBeGreaterThan(350);
    expect(g.gapMax - g.gapMin).toBeCloseTo(JET_SPEEDS.normal.gap, 6);
    expect(g.gapMin).toBeGreaterThanOrEqual(JET_PLAY_TOP + 9.9);
    expect(g.gapMax).toBeLessThanOrEqual(JET_PLAY_BOTTOM - 9.9);
    expect(g.passed).toBe(false);
    expect(g.coinTaken).toBe(false);
    const c = spawnOne(createStateJet(78, { speed: 'normal', mode: 'endless' }));
    expect(c.gates[0]!.gapCenter).not.toBe(g.gapCenter);
  });

  it('passes a gate when the jet threads the gap', () => {
    let s = spawnOne(createStateJet(5, { speed: 'normal', mode: 'endless' }));
    const g = s.gates[0]!;
    s.y = g.gapCenter;
    g.x = JET_PLAYER_X - JET_PLAYER_R - 1;
    const r = tickJet(s, STEP);
    expect(r.state.gateCount).toBe(1);
    expect(r.state.gates[0]!.passed).toBe(true);
    const pass = r.events.find((e) => e.type === 'pass');
    expect(pass).toMatchObject({ type: 'pass', gateId: g.id, gateCount: 1 });
    expect(r.state.status).toBe('playing');
  });

  it('collects the gap coin and adds it to the score', () => {
    let s = spawnOne(createStateJet(9, { speed: 'normal', mode: 'endless' }));
    const g = s.gates[0]!;
    s.y = g.gapCenter;
    g.x = JET_PLAYER_X;
    const r = tickJet(s, STEP);
    expect(r.state.coins).toBe(1);
    expect(r.state.gates[0]!.coinTaken).toBe(true);
    const coin = r.events.find((e) => e.type === 'coin');
    expect(coin).toMatchObject({ type: 'coin', coins: 1 });
    expect(r.state.status).toBe('playing');
    const before = r.state.coins;
    const again = tickJet({ ...r.state, y: g.gapCenter }, STEP);
    expect(again.state.coins).toBe(before);
    expect(jetScore({ distance: 1234, gateCount: 3, coins: 4 })).toBe(123 + 45 + 100);
  });

  it('crashes into a gate wall and reports a single terminal done', () => {
    let s = spawnOne(createStateJet(15, { speed: 'normal', mode: 'endless' }));
    const g = s.gates[0]!;
    s.y = JET_PLAY_BOTTOM - JET_PLAYER_R;
    g.gapCenter = JET_PLAY_TOP + 100;
    g.gapMin = g.gapCenter - 76;
    g.gapMax = g.gapCenter + 76;
    g.x = JET_PLAYER_X;
    const r = tickJet(s, STEP);
    expect(r.state.status).toBe('done');
    expect(r.state.endedReason).toBe('crash');
    expect(r.events.map((e) => e.type)).toContain('crash');
    expect(r.events[r.events.length - 1]!.type).toBe('done');
    const crash = r.events.find((e) => e.type === 'crash');
    expect(crash).toMatchObject({ type: 'crash', gateId: g.id });
    const after = tickJet(r.state, STEP);
    expect(after.events).toEqual([]);
    expect(after.state.status).toBe('done');
    expect(dispatchJet(r.state, { type: 'thrust', active: true }).events).toEqual([]);
  });

  it('sends a done event when the 45-second sprint timer runs out', () => {
    let s = createStateJet(21, { speed: 'fast', mode: 'sprint' });
    s.gates = [];
    s.spawnInMs = 1e9; // disable gates to isolate the timer
    let doneEvents: JetEvent[] = [];
    for (let i = 0; i < 1000 && s.status === 'playing'; i++) {
      s = dispatchJet(s, { type: 'thrust', active: i % 2 === 0 }).state;
      const r = tickJet(s, 50);
      s = r.state;
      doneEvents = doneEvents.concat(r.events.filter((e) => e.type === 'done'));
    }
    expect(s.status).toBe('done');
    expect(s.endedReason).toBe('time');
    expect(s.elapsedMs).toBe(JET_SPRINT_MS);
    expect(doneEvents).toHaveLength(1);
    expect(doneEvents[0]).toMatchObject({ type: 'done', reason: 'time', elapsedMs: JET_SPRINT_MS });
  });

  it('never lets a huge frame tunnel through a gate', () => {
    let s = spawnOne(createStateJet(31, { speed: 'fast', mode: 'endless' }));
    const g = s.gates[0]!;
    s.y = JET_PLAY_BOTTOM - JET_PLAYER_R;
    g.x = JET_PLAYER_X + 40;
    g.gapCenter = JET_PLAY_TOP + 90;
    g.gapMin = g.gapCenter - 68;
    g.gapMax = g.gapCenter + 68;
    // A 5-second frame is clamped to 50 ms inside the kernel; it must not skip the gate.
    const r = tickJet(s, 5000);
    expect(r.state.elapsedMs - s.elapsedMs).toBeLessThanOrEqual(50);
    expect(r.state.status).toBe('playing');
  });

  it('is deterministic, checksum-stable and implements the GameKernel contract', () => {
    const play = (seed: number) => {
      let s = createStateJet(seed, { speed: 'normal', mode: 'endless' });
      for (let i = 0; i < 180; i++) {
        s = dispatchJet(s, { type: 'thrust', active: i % 70 < 35 }).state;
        s = tickJet(s, STEP).state;
      }
      return s;
    };
    const a = play(99);
    const b = play(99);
    expect(a).toEqual(b);
    expect(jetKernel.checksum(a)).toBe(jetKernel.checksum(b));
    expect(jetKernel.id).toBe('arcade-jet');
    expect(jetKernel.mode).toBe('real-time');
    expect(jetKernel.score(a)).toBe(jetScore(a));
    expect(jetKernel.isTerminal(a)).toBe(a.status === 'done');
    expect(jetKernel.createInitialState(1, { speed: 'fast', mode: 'sprint' }).speed).toBe('fast');
    expect(tickJet(a, 0).events).toEqual([]);
    // Pure: inputs were not mutated by tick/dispatch.
    const snap = JSON.stringify(a);
    tickJet(a, STEP);
    dispatchJet(a, { type: 'thrust', active: true });
    expect(JSON.stringify(a)).toBe(snap);
  });
});