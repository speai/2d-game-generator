import { describe, expect, it } from 'vitest';
import {
  BIKE_MAX_FUEL,
  BIKE_MAX_HEARTS,
  BIKE_PICKUP_SPACING,
  BIKE_SPECS,
  BIKE_TRACKS,
  arcadeBikeSignature,
  arcadeBikeSummary,
  bikePickupAt,
  bikePickupsAround,
  bikeTerrainAngle,
  bikeTerrainSlope,
  bikeTerrainY,
  createStateArcadeBike,
  dispatchArcadeBike,
  distanceMeters,
  normalizeConfigArcadeBike,
  type BikeKind,
  type BikeTrack,
  type StateArcadeBike,
} from '../src/index';

function ride(state: StateArcadeBike, maxMs: number, inputAt: (s: StateArcadeBike) => number): { state: StateArcadeBike; types: string[]; maxAir: number } {
  let s = state;
  const types: string[] = [];
  let maxAir = 0;
  for (let t = 0; t < maxMs && s.phase === 'playing'; t += 25) {
    const r = dispatchArcadeBike(s, { type: 'tick', ms: 25, input: inputAt(s) });
    s = r.state;
    for (const e of r.events) types.push(e.type);
    if (!s.onGround) maxAir = Math.max(maxAir, s.airTimeMs);
  }
  return { state: s, types, maxAir };
}

describe('@games/kernel-arcade-bike', () => {
  it('normalizes config, exposes three tracks and two bikes, and builds smooth periodic pickups', () => {
    expect(normalizeConfigArcadeBike({ track: 'glacier', bike: 'heavy' })).toEqual({ track: 'glacier', bike: 'heavy' });
    expect(normalizeConfigArcadeBike({ track: 'bad', bike: 'bad' })).toEqual({ track: 'meadow', bike: 'light' });
    expect(Object.keys(BIKE_TRACKS)).toEqual(['meadow', 'dunes', 'glacier']);
    expect(Object.keys(BIKE_SPECS)).toEqual(['light', 'heavy']);
    expect(BIKE_SPECS.light.maxSpeed).toBeGreaterThan(BIKE_SPECS.heavy.maxSpeed);
    expect(BIKE_SPECS.heavy.stability).toBeGreaterThan(BIKE_SPECS.light.stability);
    expect(BIKE_MAX_FUEL).toBe(100);
    expect(BIKE_PICKUP_SPACING).toBe(560);
    for (const track of ['meadow', 'dunes', 'glacier'] as BikeTrack[]) {
      for (const seed of [1, 42, 99]) {
        // Flat, gradual opening so the bike never starts on a slope or a jump.
        expect(bikeTerrainY(0, track, seed)).toBeCloseTo(bikeTerrainY(100, track, seed), 6);
        expect(Math.abs(bikeTerrainSlope(0, track, seed))).toBeLessThan(0.02);
        for (let x = 0; x <= 6000; x += 37) {
          const y = bikeTerrainY(x, track, seed);
          expect(Number.isFinite(y)).toBe(true);
          expect(y).toBeGreaterThan(150);
          expect(y).toBeLessThan(480);
          expect(Math.abs(bikeTerrainSlope(x, track, seed))).toBeLessThan(2.4);
          expect(bikeTerrainAngle(x, track, seed)).toBeCloseTo(Math.atan(bikeTerrainSlope(x, track, seed)), 6);
        }
      }
      const kinds = [0, 1, 2, 3, 4, 5].map((i) => bikePickupAt(track, 42, i).kind);
      expect(kinds.filter((k) => k === 'fuel').length).toBe(2);
      expect(bikePickupAt(track, 42, 0).x).toBe(340);
      expect(bikePickupAt(track, 42, 2).kind).toBe('fuel');
    }
    const s = createStateArcadeBike(42, { track: 'dunes', bike: 'heavy' });
    expect(arcadeBikeSignature(s)).toBe('dunes:heavy');
    expect(s.fuel).toBe(BIKE_MAX_FUEL);
    expect(s.hearts).toBe(BIKE_MAX_HEARTS);
    expect(bikePickupsAround(s).length).toBeGreaterThan(0);
  });

  it('auto-level riding stays crash-free and jumps across all tracks, bikes and seeds', () => {
    for (const track of ['meadow', 'dunes', 'glacier'] as BikeTrack[]) {
      for (const bike of ['light', 'heavy'] as BikeKind[]) {
        for (const seed of [7, 42, 99]) {
          const out = ride(createStateArcadeBike(seed, { track, bike }), 18000, (s) => (s.onGround ? 1 : 0));
          const sum = arcadeBikeSummary(out.state);
          expect(out.state.crashes, `${track}/${bike}/${seed} crashes`).toBe(0);
          expect(sum.crashes).toBe(0);
          expect(sum.distanceM).toBeGreaterThan(200);
          expect(out.maxAir).toBeGreaterThan(600);
          expect(out.types).toContain('land');
          expect(out.types).toContain('coin');
          expect(out.state.phase).toBe('playing');
          expect(out.state.score).toBeGreaterThan(0);
        }
      }
    }
  });

  it('awards flips and extra air bonus on a big kicker jump, then lands safely with auto-level', () => {
    // Ride to the first kicker, hold forward rotation for one full turn, then release to auto-level.
    let s = createStateArcadeBike(42, { track: 'meadow', bike: 'light' });
    let flips = 0;
    let flipIndex = -1;
    let crashBeforeFlip = 0;
    for (let i = 0; i < 2000 && s.phase === 'playing'; i += 1) {
      let input = 0;
      if (s.onGround) input = 1;
      else if (flips === 0 && s.airRot < 5.9) input = 1;
      const before = s;
      const r = dispatchArcadeBike(s, { type: 'tick', ms: 25, input });
      s = r.state;
      for (const e of r.events) {
        if (e.type === 'flip') {
          flips = e.flips;
          if (flipIndex < 0) {
            flipIndex = i;
            crashBeforeFlip = before.crashes;
          }
        }
      }
      if (flipIndex >= 0 && i > flipIndex + 20 && s.onGround) break;
    }
    expect(flips).toBeGreaterThanOrEqual(1);
    expect(s.flips).toBe(flips);
    expect(s.crashes).toBe(crashBeforeFlip);
    expect(s.score).toBeGreaterThan(200);
  });

  it('deliberately landing at a bad angle costs a heart and respawns', () => {
    // Hold forward a little while on a short hop, or simply hold backward hard on the first big jump.
    let s = createStateArcadeBike(42, { track: 'meadow', bike: 'light' });
    let crash = false;
    for (let i = 0; i < 1200 && s.phase === 'playing' && !crash; i += 1) {
      const input = s.onGround ? 1 : -1;
      const before = s;
      const r = dispatchArcadeBike(s, { type: 'tick', ms: 25, input });
      s = r.state;
      for (const e of r.events) if (e.type === 'crash') crash = true;
      if (crash) {
        expect(s.crashes).toBe(before.crashes + 1);
        expect(s.hearts).toBe(before.hearts - 1);
      }
    }
    expect(crash).toBe(true);
    expect(s.crashes).toBeGreaterThanOrEqual(1);
    expect(s.hearts).toBeLessThan(BIKE_MAX_HEARTS);
  });

  it('runs out of fuel once the tank is empty and the bike is stopped', () => {
    const s0 = { ...createStateArcadeBike(42, { track: 'meadow', bike: 'heavy' }), fuel: 0 };
    const out = ride(s0, 3000, () => 0);
    expect(out.state.phase).toBe('done');
    expect(out.state.endedReason).toBe('out-of-fuel');
    const sum = arcadeBikeSummary(out.state);
    expect(sum.finished).toBe(true);
    expect(sum.endedReason).toBe('out-of-fuel');
    expect(out.types).toContain('done');
    expect(distanceMeters(out.state)).toBe(0);
    expect(dispatchArcadeBike(out.state, { type: 'tick', ms: 100 }).events).toEqual([]);
    expect(dispatchArcadeBike(s0, { type: 'tick', ms: 0 }).events.some((e) => e.type === 'invalid')).toBe(true);
  });
});