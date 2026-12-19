import { describe, expect, it } from 'vitest';
import {
  FISH_CASTS,
  FISH_SPECIES,
  FISH_WATER_TUNING,
  createStateFishing,
  dispatchFishing,
  fishAccuracy,
  fishPoints,
  fishingSuggestedHold,
  normalizeConfigFishing,
  pickFishWithRandom,
  tickFishing,
  type FishingEvent,
  type StateFishing,
} from '../src/index';

function castAndReachBite(state: StateFishing, timing = 0.5): { state: StateFishing; events: FishingEvent[] } {
  const cast = dispatchFishing(state, { type: 'cast', timing });
  expect(cast.state.phase).toBe('waiting');
  const bite = tickFishing(cast.state, cast.state.waitTotalMs + 1);
  expect(bite.state.phase).toBe('bite');
  expect(bite.events.some((e) => e.type === 'bite')).toBe(true);
  return bite;
}

function hookAndCatch(state: StateFishing, holdCap = 0.72): { state: StateFishing; events: FishingEvent[] } {
  let cur = dispatchFishing(state, { type: 'hook' }).state;
  const events: FishingEvent[] = [];
  for (let i = 0; i < 600 && cur.phase === 'reeling'; i++) {
    cur = dispatchFishing(cur, { type: 'reel', hold: cur.tension < holdCap }).state;
    const step = tickFishing(cur, 16);
    cur = step.state;
    events.push(...step.events);
  }
  return { state: cur, events };
}

function snapOnce(state: StateFishing): StateFishing {
  const bite = castAndReachBite(state, 0.5);
  let cur = dispatchFishing(bite.state, { type: 'hook' }).state;
  cur = dispatchFishing(cur, { type: 'reel', hold: true }).state;
  for (let i = 0; i < 400 && cur.phase === 'reeling'; i++) {
    cur = tickFishing(cur, 16).state;
  }
  expect(cur.phase).toBe('result');
  expect(cur.lastOutcome?.type).toBe('escaped');
  expect(cur.lastOutcome?.reason).toBe('snap');
  return cur;
}

describe('kernel-fishing helpers', () => {
  it('normalizes config and exposes four species per water', () => {
    expect(normalizeConfigFishing(null)).toEqual({ water: 'lake', rod: 'carbon' });
    expect(normalizeConfigFishing({ water: 'pond', rod: 'bamboo' })).toEqual({ water: 'pond', rod: 'bamboo' });
    expect(normalizeConfigFishing({ water: 'x', rod: 'y' })).toEqual({ water: 'lake', rod: 'carbon' });
    for (const water of ['pond', 'lake', 'river'] as const) {
      expect(FISH_SPECIES[water]).toHaveLength(4);
      expect(FISH_SPECIES[water].filter((f) => f.rarity === 3).length).toBeGreaterThanOrEqual(1);
      expect(FISH_WATER_TUNING[water].waitMult).toBeGreaterThan(0);
    }
    expect(fishAccuracy(0.5)).toBe(1);
    expect(fishAccuracy(0.75)).toBeCloseTo(0.5, 6);
    expect(fishAccuracy(2)).toBe(0);
  });

  it('picks deterministic species by weighted roll and computes points', () => {
    const a = pickFishWithRandom('pond', 'bamboo', 1, 0.01, 0.5);
    const b = pickFishWithRandom('pond', 'bamboo', 1, 0.01, 0.5);
    expect(a).toEqual(b);
    expect(a.rarity).toBe(1);
    const rare = pickFishWithRandom('pond', 'carbon', 1, 0.999, 0.5);
    expect(rare.rarity).toBe(3);
    expect(fishPoints(a, 500)).toBe(a.basePoints + 10);
  });

  it('creates a fresh eight-cast session', () => {
    const state = createStateFishing(7, { water: 'pond', rod: 'bamboo' });
    expect(state.phase).toBe('ready');
    expect(state.castsLeft).toBe(FISH_CASTS);
    expect(state.status).toBe('playing');
    expect(fishingSuggestedHold(0)).toBe(true);
    expect(fishingSuggestedHold(1500)).toBe(false);
  });
});

describe('kernel-fishing cast, bite and escape', () => {
  it('casts into waiting with bounded wait and bite windows, then bites', () => {
    const cast = dispatchFishing(createStateFishing(21, { water: 'pond', rod: 'bamboo' }), { type: 'cast', timing: 0.5 });
    expect(cast.events[0]?.type).toBe('cast');
    const state = cast.state;
    expect(state.phase).toBe('waiting');
    expect(state.fish).not.toBeNull();
    expect(state.waitMs).toBeGreaterThan(500);
    expect(state.waitMs).toBeLessThan(1800);
    expect(state.biteTotalMs).toBeGreaterThanOrEqual(900);
    expect(state.fishWeightG).toBeGreaterThanOrEqual(state.fish?.minG ?? 0);
    expect(state.fishWeightG).toBeLessThanOrEqual(state.fish?.maxG ?? 0);
    const bite = tickFishing(state, state.waitTotalMs);
    expect(bite.state.phase).toBe('bite');
    expect(bite.events[0]?.type).toBe('bite');
  });

  it('escapes late when the player never hooks and can move to the next cast', () => {
    const bite = castAndReachBite(createStateFishing(22, { water: 'river', rod: 'bamboo' }));
    const late = tickFishing(bite.state, bite.state.biteTotalMs + 1);
    expect(late.state.phase).toBe('result');
    expect(late.state.castsLeft).toBe(FISH_CASTS - 1);
    expect(late.state.lastOutcome?.type).toBe('escaped');
    expect(late.state.lastOutcome?.reason).toBe('late');
    expect(late.events[0]).toMatchObject({ type: 'escaped', reason: 'late', castsLeft: FISH_CASTS - 1 });
    const next = dispatchFishing(late.state, { type: 'next' });
    expect(next.state.phase).toBe('ready');
    expect(next.state.fish).toBeNull();
    expect(next.state.status).toBe('playing');
  });

  it('ignores invalid commands outside their phase', () => {
    const ready = createStateFishing(2);
    expect(dispatchFishing(ready, { type: 'hook' }).events).toEqual([]);
    expect(dispatchFishing(ready, { type: 'reel', hold: true }).events).toEqual([]);
    expect(dispatchFishing(ready, { type: 'next' }).events).toEqual([]);
    const cast = dispatchFishing(ready, { type: 'cast', timing: 0.5 }).state;
    expect(dispatchFishing(cast, { type: 'cast', timing: 0.5 }).events).toEqual([]);
    expect(dispatchFishing(cast, { type: 'hook' }).events).toEqual([]);
  });
});

describe('kernel-fishing reeling minigame', () => {
  it('hooks and lands a fish with a hold/release rhythm', () => {
    const bite = castAndReachBite(createStateFishing(33, { water: 'pond', rod: 'carbon' }));
    const hooked = dispatchFishing(bite.state, { type: 'hook' });
    expect(hooked.state.phase).toBe('reeling');
    expect(hooked.events[0]?.type).toBe('hooked');
    const result = hookAndCatch(bite.state);
    expect(result.state.phase).toBe('result');
    expect(result.state.lastOutcome?.type).toBe('caught');
    expect(result.state.caughtCount).toBe(1);
    expect(result.state.score).toBeGreaterThan(0);
    expect(result.state.bestWeightG).toBe(result.state.fishWeightG);
    expect(result.state.castsLeft).toBe(FISH_CASTS - 1);
    expect(result.events.some((e) => e.type === 'caught')).toBe(true);
    expect(result.state.tension).toBeLessThanOrEqual(1);
  });

  it('snaps the line when holding through the whole fight', () => {
    const bite = castAndReachBite(createStateFishing(44, { water: 'lake', rod: 'bamboo' }));
    const hooked = dispatchFishing(bite.state, { type: 'hook' }).state;
    const snapped = snapOnce(createStateFishing(45, { water: 'lake', rod: 'bamboo' }));
    expect(snapped.castsLeft).toBe(FISH_CASTS - 1);
    expect(snapped.score).toBe(0);
    expect(snapped.tension).toBe(1);
    expect(hooked.phase).toBe('reeling');
    const after = dispatchFishing(hooked, { type: 'reel', hold: true }).state;
    expect(after.hold).toBe(true);
  });

  it('finishes the session after eight casts and emits over on next', () => {
    let state = createStateFishing(55, { water: 'lake', rod: 'carbon' });
    for (let i = 0; i < FISH_CASTS; i++) {
      expect(state.phase).toBe('ready');
      state = snapOnce(state);
      const step = dispatchFishing(state, { type: 'next' });
      if (i < FISH_CASTS - 1) {
        expect(step.state.phase).toBe('ready');
        expect(step.state.status).toBe('playing');
        state = step.state;
      } else {
        expect(step.state.status).toBe('over');
        expect(step.events[0]).toMatchObject({ type: 'over', score: 0, caughtCount: 0 });
        state = step.state;
      }
    }
    expect(tickFishing(state, 100).events).toEqual([]);
    expect(dispatchFishing(state, { type: 'cast', timing: 0.5 }).events).toEqual([]);
  });
});