import { describe, expect, it } from 'vitest';
import {
  RACER_CARS,
  RACER_PLAYER_Y,
  RACER_TRACKS,
  createStateRacer,
  dispatchRacer,
  normalizeConfigRacer,
  racerSummary,
  racerTopSpeed,
  type RacerEvent,
  type StateRacer,
} from '../src/index';

function tick(state: StateRacer, ms: number, steer = 0, nitro = false): { state: StateRacer; events: RacerEvent[] } {
  return dispatchRacer(state, { type: 'tick', ms, steer, nitro });
}

function clean(state: StateRacer): StateRacer {
  return { ...state, traffic: [], pickups: [], nextSpawnPx: 1e9 };
}

describe('@games/kernel-arcade-racer', () => {
  it('normalizes config and exposes 3 tracks / 2 cars / 2 difficulties', () => {
    expect(normalizeConfigRacer({ track: 'night', car: 'muscle', difficulty: 'hard' })).toEqual({
      track: 'night',
      car: 'muscle',
      difficulty: 'hard',
    });
    expect(normalizeConfigRacer({ track: 'moon', car: 'bus', difficulty: 'easy' })).toEqual({
      track: 'city',
      car: 'hatch',
      difficulty: 'normal',
    });
    expect(Object.keys(RACER_TRACKS)).toEqual(['city', 'coast', 'night']);
    expect(Object.keys(RACER_CARS)).toEqual(['hatch', 'muscle']);
    expect(racerTopSpeed({ car: 'muscle', difficulty: 'hard' })).toBeGreaterThan(
      racerTopSpeed({ car: 'hatch', difficulty: 'normal' }),
    );
  });

  it('spawns deterministic traffic across identical seeds', () => {
    const run = (seed: number) => {
      let s = createStateRacer(seed, { track: 'city', car: 'hatch', difficulty: 'normal' });
      const events: RacerEvent[] = [];
      for (let i = 0; i < 600; i++) {
        const r = tick(s, 1000 / 60);
        s = r.state;
        events.push(...r.events);
      }
      return { s, events };
    };
    const a = run(123);
    const b = run(123);
    expect(a.s.score).toBe(b.s.score);
    expect(a.s.odometer).toBeCloseTo(b.s.odometer, 6);
    expect(a.s.traffic.map((t) => `${t.lane}:${t.y.toFixed(2)}`)).toEqual(b.s.traffic.map((t) => `${t.lane}:${t.y.toFixed(2)}`));
    expect(a.events.length).toBe(b.events.length);
  });

  it('accelerates, increases distance and steering clamps within the road', () => {
    let s = createStateRacer(9, { track: 'city', car: 'hatch', difficulty: 'normal' });
    const startX = s.playerX;
    for (let i = 0; i < 120; i++) s = tick(s, 1000 / 60, 1).state;
    expect(s.distanceM).toBeGreaterThan(10);
    expect(s.score).toBeGreaterThan(0);
    expect(s.playerX).toBeGreaterThan(startX);
    for (let i = 0; i < 180; i++) s = tick(s, 1000 / 60, 1).state;
    expect(s.playerX).toBeLessThanOrEqual(326 - RACER_CARS.hatch.width / 2 - 4 + 1e-6);
    for (let i = 0; i < 300; i++) s = tick(s, 1000 / 60, -1).state;
    expect(s.playerX).toBeGreaterThanOrEqual(34 + RACER_CARS.hatch.width / 2 + 4 - 1e-6);
  });

  it('drains nitro while active, boosts speed and reports nitro events', () => {
    let s = clean(createStateRacer(21, { track: 'coast', car: 'hatch', difficulty: 'normal' }));
    for (let i = 0; i < 180; i++) s = tick(s, 1000 / 60).state;
    s = { ...s, speed: racerTopSpeed(s) };
    const beforeSpeed = s.speed;
    const r = tick(s, 1000, 0, true);
    expect(r.events.some((e) => e.type === 'nitro' && e.active)).toBe(true);
    expect(r.state.nitro).toBeLessThan(s.nitro);
    expect(r.state.speed).toBeGreaterThan(beforeSpeed);
    expect(r.state.nitroActive).toBe(true);
    const r2 = tick({ ...r.state, nitro: 0.01 }, 100, 0, true);
    expect(r2.events.some((e) => e.type === 'nitro' && !e.active)).toBe(true);
    expect(r2.state.nitroActive).toBe(false);
  });

  it('loses a heart on crash with invulnerability and ends after the last heart', () => {
    let s = clean(createStateRacer(5, { track: 'city', car: 'hatch', difficulty: 'normal' }));
    const crashAt = (state: StateRacer) =>
      tick(
        {
          ...clean(state),
          invulnMs: 0,
          traffic: [
            {
              id: 999,
              lane: 1,
              x: state.playerX,
              y: RACER_PLAYER_Y - 6,
              w: 30,
              h: 48,
              kind: 'car',
              tint: 0,
              nearMissed: false,
            },
          ],
        },
        1000 / 60,
      );
    let r = crashAt(s);
    expect(r.events.some((e) => e.type === 'crash')).toBe(true);
    expect(r.state.health).toBe(2);
    expect(r.state.invulnMs).toBeGreaterThan(1000);
    // Overlapping immediately again while invulnerable does not cost a heart.
    s = clean(r.state);
    s = {
      ...s,
      traffic: [
        { id: 998, lane: 1, x: s.playerX, y: RACER_PLAYER_Y, w: 30, h: 48, kind: 'car', tint: 1, nearMissed: false },
      ],
    };
    const again = tick(s, 1000 / 60);
    expect(again.state.health).toBe(2);
    r = crashAt(clean({ ...again.state, invulnMs: 0 }));
    expect(r.state.health).toBe(1);
    r = crashAt(clean({ ...r.state, invulnMs: 0 }));
    expect(r.state.health).toBe(0);
    expect(r.state.status).toBe('done');
    expect(r.events.some((e) => e.type === 'done')).toBe(true);
    expect(tick(r.state, 1000).events).toEqual([]);
  });

  it('awards near miss combo and collects coins without crashing', () => {
    let s = clean(createStateRacer(33, { track: 'city', car: 'hatch', difficulty: 'normal' }));
    s = {
      ...s,
      playerX: 88,
      playerVx: 0,
      traffic: [
        {
          id: 77,
          lane: 1,
          x: 88 + 14 + 15 + 8,
          y: RACER_PLAYER_Y - 1,
          w: 30,
          h: 48,
          kind: 'car',
          tint: 2,
          nearMissed: false,
        },
      ],
      pickups: [{ id: 78, kind: 'coin', x: 88, y: RACER_PLAYER_Y - 8, taken: false }],
    };
    const r = tick(s, 1000 / 60);
    expect(r.events.some((e) => e.type === 'crash')).toBe(false);
    const near = r.events.find((e) => e.type === 'near-miss');
    expect(near).toBeTruthy();
    expect(r.state.nearMisses).toBe(1);
    expect(r.state.combo).toBe(1);
    expect(r.state.nitro).toBeGreaterThan(s.nitro);
    expect(r.state.coins).toBe(1);
    expect(r.state.score).toBeGreaterThan(0);
    const coin = r.events.find((e) => e.type === 'coin');
    expect(coin).toBeTruthy();
    const summary = racerSummary(r.state);
    expect(summary.distanceM).toBeGreaterThanOrEqual(0);
    expect(summary.bestCombo).toBe(1);
  });

  it('rejects invalid ticks', () => {
    const s = createStateRacer(1, null);
    expect(tick(s, 0).events[0]?.type).toBe('invalid');
    expect(dispatchRacer(s, { type: 'tick', ms: Number.NaN }).events[0]?.type).toBe('invalid');
  });
});