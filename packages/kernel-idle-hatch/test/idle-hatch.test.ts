import { describe, expect, it } from 'vitest';
import {
  HATCH_CREATURES,
  HATCH_OFFLINE_CAP_MS,
  HATCH_ODDS,
  HATCH_RARITY_POWER,
  HATCH_UPGRADE_BASE,
  HATCH_UPGRADE_MAX,
  HATCH_WARMTH_MAX,
  createStateIdleHatch,
  dispatchIdleHatch,
  hatchRollRarity,
  hatchTapPower,
  hatchUpgradeCost,
  hatchRate,
  idleHatchSignature,
  normalizeConfigIdleHatch,
  restoreIdleHatch,
  serializeIdleHatch,
  type ResultIdleHatch,
  type StateIdleHatch,
} from '../src/index';

function warmUntilHatch(state: StateIdleHatch, limit = 20): { state: StateIdleHatch; taps: number; result: ResultIdleHatch } {
  let cur = state;
  let taps = 0;
  let result: ResultIdleHatch = { state: cur, events: [] };
  while (taps < limit) {
    taps += 1;
    result = dispatchIdleHatch(cur, { type: 'warm' });
    cur = result.state;
    if (cur.lastEvent === 'hatch') return { state: cur, taps, result };
  }
  return { state: cur, taps, result };
}

describe('kernel-idle-hatch', () => {
  it('normalizes pool and rarity with defaults', () => {
    expect(normalizeConfigIdleHatch(undefined)).toEqual({ pool: 'meadow', rarity: 'common' });
    expect(normalizeConfigIdleHatch({ pool: 'ocean', rarity: 'rare' })).toEqual({ pool: 'ocean', rarity: 'rare' });
    expect(normalizeConfigIdleHatch({ pool: 'star', rarity: 'legendary' })).toEqual({ pool: 'star', rarity: 'common' });
    expect(normalizeConfigIdleHatch({ pool: 'moon' })).toEqual({ pool: 'meadow', rarity: 'common' });
  });

  it('starts with a cold egg, zero coins and the base income rate', () => {
    const s = createStateIdleHatch();
    expect(s.pool).toBe('meadow');
    expect(s.rarity).toBe('common');
    expect(s.warmth).toBe(0);
    expect(s.incubator).toBe(0);
    expect(s.coins).toBe(0);
    expect(s.totalCoins).toBe(0);
    expect(s.collectionPower).toBe(0);
    expect(s.hatched).toEqual({});
    expect(s.hatches).toBe(0);
    expect(s.taps).toBe(0);
    expect(s.lastEvent).toBe('');
    expect(hatchRate(s)).toBe(2);
    expect(hatchTapPower(0)).toBe(12);
    expect(idleHatchSignature(s)).toBe('meadow:common');
    expect(HATCH_ODDS.common.reduce((a, b) => a + b, 0)).toBe(100);
    expect(HATCH_ODDS.rare.reduce((a, b) => a + b, 0)).toBe(100);
    expect(HATCH_CREATURES.meadow).toHaveLength(4);
    expect(HATCH_CREATURES.ocean).toHaveLength(4);
    expect(HATCH_CREATURES.star).toHaveLength(4);
    expect(new Set(Object.values(HATCH_CREATURES).flat().map((c) => c.id)).size).toBe(12);
  });

  it('warms the egg on each tap without hatching early', () => {
    const s = createStateIdleHatch();
    const r1 = dispatchIdleHatch(s, { type: 'warm' });
    expect(r1.events).toEqual(['warm']);
    expect(r1.state.warmth).toBe(12);
    expect(r1.state.taps).toBe(1);
    expect(r1.state.hatches).toBe(0);
    expect(r1.state.lastEvent).toBe('warm');
    expect(r1.state.lastGain).toBe(0);
    const r2 = dispatchIdleHatch(r1.state, { type: 'warm' });
    expect(r2.state.warmth).toBe(24);
    expect(r2.state.taps).toBe(2);
  });

  it('hatches on the tap that fills the warmth meter and grants the rarity bonus', () => {
    const s = createStateIdleHatch({ pool: 'meadow', rarity: 'common' }, 20261222);
    // 12 warmth per tap: 8 taps = 96, 9th tap overflows to 108 -> hatch.
    const h = warmUntilHatch(s);
    expect(h.taps).toBe(9);
    expect(h.result.events).toContain('hatch');
    expect(h.result.events).toContain('new');
    expect(h.state.warmth).toBe(0);
    expect(h.state.hatches).toBe(1);
    expect(h.state.taps).toBe(9);
    expect(['common', 'rare', 'epic']).toContain(h.state.lastRarity);
    const power = HATCH_RARITY_POWER[h.state.lastRarity as 'common' | 'rare' | 'epic'];
    expect(h.state.collectionPower).toBe(power);
    expect(h.state.lastGain).toBe(5 * power);
    expect(h.state.coins).toBe(5 * power);
    expect(h.state.totalCoins).toBe(5 * power);
    expect(h.state.lastIsNew).toBe(true);
    const def = HATCH_CREATURES.meadow.find((c) => c.id === h.state.lastCreature);
    expect(def).toBeDefined();
    expect(h.state.lastCreatureName).toBe(def?.name);
    expect(h.state.hatched[h.state.lastCreature]).toBe(1);
    expect(h.state.lastEvent).toBe('hatch');
    expect(hatchRate(h.state)).toBe(2 + 0.6 * power);
  });

  it('adds extra creatures to the book and clears the new flag on repeats', () => {
    let s = createStateIdleHatch({ pool: 'ocean', rarity: 'rare' }, 77);
    let sawRepeat = false;
    let sawNew = false;
    for (let i = 0; i < 40; i += 1) {
      const before = { ...s.hatched };
      const h = warmUntilHatch(s);
      s = h.state;
      const count = before[s.lastCreature] ?? 0;
      expect(s.lastIsNew).toBe(count === 0);
      expect(s.hatched[s.lastCreature]).toBe(count + 1);
      if (s.lastIsNew) sawNew = true;
      else sawRepeat = true;
      expect(HATCH_CREATURES.ocean.some((c) => c.id === s.lastCreature)).toBe(true);
    }
    expect(s.hatches).toBe(40);
    expect(s.lastIsNew === false).toBe(sawRepeat);
    expect(sawNew).toBe(true);
    expect(sawRepeat).toBe(true);
    const totalHatched = Object.values(s.hatched).reduce((a, b) => a + b, 0);
    expect(totalHatched).toBe(40);
  });

  it('maps roll thresholds to the configured odds', () => {
    expect(hatchRollRarity('common', 0)).toBe('common');
    expect(hatchRollRarity('common', 69.99)).toBe('common');
    expect(hatchRollRarity('common', 70)).toBe('rare');
    expect(hatchRollRarity('common', 93.99)).toBe('rare');
    expect(hatchRollRarity('common', 94)).toBe('epic');
    expect(hatchRollRarity('rare', 39.99)).toBe('common');
    expect(hatchRollRarity('rare', 40)).toBe('rare');
    expect(hatchRollRarity('rare', 79.99)).toBe('rare');
    expect(hatchRollRarity('rare', 80)).toBe('epic');
    expect(hatchRollRarity('rare', 100)).toBe('epic');
  });

  it('is deterministic per seed and differs between seeds', () => {
    const a = createStateIdleHatch({ pool: 'star', rarity: 'common' }, 31415);
    const b = createStateIdleHatch({ pool: 'star', rarity: 'common' }, 31415);
    const c = createStateIdleHatch({ pool: 'star', rarity: 'common' }, 27182);
    const ha = warmUntilHatch(a).state;
    const hb = warmUntilHatch(b).state;
    const hc = warmUntilHatch(c).state;
    expect(JSON.stringify(ha)).toBe(JSON.stringify(hb));
    expect(ha.lastCreature).toBe(hb.lastCreature);
    expect(ha.lastRarity).toBe(hb.lastRarity);
    expect(JSON.stringify([ha.lastCreature, ha.lastRarity, ha.rngState])).not.toBe(
      JSON.stringify([hc.lastCreature, hc.lastRarity, hc.rngState]),
    );
  });

  it('accrues idle coins on tick at the current rate', () => {
    const s = createStateIdleHatch();
    const r1 = dispatchIdleHatch(s, { type: 'tick', ms: 1000 });
    expect(r1.events).toEqual([]);
    expect(r1.state.coins).toBe(2);
    expect(r1.state.totalCoins).toBe(2);
    expect(r1.state.elapsedMs).toBe(1000);
    expect(r1.state.lastEvent).toBe('');
    const r2 = dispatchIdleHatch(r1.state, { type: 'tick', ms: 500 });
    expect(r2.state.coins).toBe(3);
    expect(r2.state.elapsedMs).toBe(1500);
    const zero = dispatchIdleHatch(r2.state, { type: 'tick', ms: 0 });
    expect(zero.state).toBe(r2.state);
  });

  it('collects offline income up to the 8 hour cap', () => {
    const s = createStateIdleHatch();
    const oneHour = dispatchIdleHatch(s, { type: 'collect', ms: 3600_000 });
    expect(oneHour.events).toEqual(['collect']);
    expect(oneHour.state.coins).toBe(7200);
    expect(oneHour.state.totalCoins).toBe(7200);
    expect(oneHour.state.lastEvent).toBe('collect');
    expect(oneHour.state.lastGain).toBe(7200);
    expect(oneHour.state.lastCapped).toBe(false);
    expect(oneHour.state.lastCollectMs).toBe(3600_000);
    expect(oneHour.state.elapsedMs).toBe(3600_000);
    const cappedMs = HATCH_OFFLINE_CAP_MS + 3600_000;
    const capped = dispatchIdleHatch(oneHour.state, { type: 'collect', ms: cappedMs });
    expect(capped.events).toEqual(['collect', 'capped']);
    expect(capped.state.lastCapped).toBe(true);
    expect(capped.state.lastCollectMs).toBe(HATCH_OFFLINE_CAP_MS);
    expect(capped.state.lastGain).toBe(2 * (HATCH_OFFLINE_CAP_MS / 1000));
    expect(capped.state.coins).toBe(7200 + 2 * (HATCH_OFFLINE_CAP_MS / 1000));
    const none = dispatchIdleHatch(capped.state, { type: 'collect', ms: 0 });
    expect(none.state).toBe(capped.state);
  });

  it('refuses upgrades without enough coins and buys them when affordable', () => {
    const s = createStateIdleHatch();
    const poor = dispatchIdleHatch(s, { type: 'upgrade' });
    expect(poor.events).toEqual(['refuse']);
    expect(poor.state.lastEvent).toBe('refuse');
    expect(poor.state.lastRefused).toBe('coins');
    expect(poor.state.incubator).toBe(0);
    const rich: StateIdleHatch = { ...s, coins: hatchUpgradeCost(0), totalCoins: 25 };
    const bought = dispatchIdleHatch(rich, { type: 'upgrade' });
    expect(bought.events).toEqual(['upgrade']);
    expect(bought.state.incubator).toBe(1);
    expect(bought.state.coins).toBe(0);
    expect(bought.state.upgrades).toBe(1);
    expect(bought.state.lastEvent).toBe('upgrade');
    expect(hatchUpgradeCost(1)).toBe(Math.ceil(HATCH_UPGRADE_BASE * 1.6));
    expect(hatchTapPower(1)).toBe(16);
    expect(hatchRate(bought.state)).toBe(2.5);
    const maxed = dispatchIdleHatch({ ...bought.state, incubator: HATCH_UPGRADE_MAX, coins: 1e9 }, { type: 'upgrade' });
    expect(maxed.events).toEqual(['refuse']);
    expect(maxed.state.lastRefused).toBe('max');
    expect(maxed.state.incubator).toBe(HATCH_UPGRADE_MAX);
  });

  it('lets an upgraded incubator warm eggs faster', () => {
    const s = createStateIdleHatch({ pool: 'meadow', rarity: 'common' }, 20261222);
    const boosted: StateIdleHatch = { ...s, incubator: 3 };
    expect(hatchTapPower(3)).toBe(24);
    const h = warmUntilHatch(boosted);
    expect(h.taps).toBe(5); // 24, 48, 72, 96, 120 -> hatch on the 5th tap
    expect(h.state.hatches).toBe(1);
  });

  it('resets to a fresh game with the same config and seed', () => {
    const s = warmUntilHatch(createStateIdleHatch({ pool: 'star', rarity: 'rare' }, 9090)).state;
    const res = dispatchIdleHatch(s, { type: 'reset' });
    expect(res.events).toEqual(['reset']);
    expect(res.state.lastEvent).toBe('reset');
    expect(res.state.seed).toBe(9090);
    expect(res.state.pool).toBe('star');
    expect(res.state.rarity).toBe('rare');
    expect(res.state.warmth).toBe(0);
    expect(res.state.hatches).toBe(0);
    expect(res.state.coins).toBe(0);
    expect(res.state.hatched).toEqual({});
    expect(res.state.rngState).toBe(createStateIdleHatch({ pool: 'star', rarity: 'rare' }, 9090).rngState);
  });

  it('serializes and restores progress, rejecting mismatched or corrupt saves', () => {
    const s = warmUntilHatch(createStateIdleHatch({ pool: 'ocean', rarity: 'rare' }, 5150)).state;
    const progressed = dispatchIdleHatch(s, { type: 'tick', ms: 5000 }).state;
    const snap = JSON.parse(JSON.stringify(serializeIdleHatch(progressed))) as unknown;
    const restored = restoreIdleHatch({ pool: 'ocean', rarity: 'rare' }, snap);
    expect(restored.warmth).toBe(progressed.warmth);
    expect(restored.coins).toBe(progressed.coins);
    expect(restored.hatches).toBe(progressed.hatches);
    expect(restored.hatched).toEqual(progressed.hatched);
    expect(restored.collectionPower).toBe(progressed.collectionPower);
    expect(restored.rngState).toBe(progressed.rngState);
    expect(restored.seed).toBe(progressed.seed);
    // Same config but invalid snapshot -> fresh state.
    const fresh = restoreIdleHatch({ pool: 'ocean', rarity: 'rare' }, { v: 2 });
    expect(fresh.hatches).toBe(0);
    expect(fresh.coins).toBe(0);
    // Mismatched pool -> fresh state.
    const mismatch = restoreIdleHatch({ pool: 'meadow', rarity: 'rare' }, snap);
    expect(mismatch.pool).toBe('meadow');
    expect(mismatch.hatches).toBe(0);
    // Out-of-range numbers are clamped instead of trusted.
    const corrupted = restoreIdleHatch(
      { pool: 'ocean', rarity: 'rare' },
      { ...(snap as Record<string, unknown>), warmth: 9999, incubator: 77, coins: -50, hatched: { octopus: 3, bogus: 9 } },
    );
    expect(corrupted.warmth).toBe(HATCH_WARMTH_MAX - 1);
    expect(corrupted.incubator).toBe(HATCH_UPGRADE_MAX);
    expect(corrupted.coins).toBe(0);
    expect(corrupted.hatched).toEqual({ octopus: 3 });
    expect(restoreIdleHatch({ pool: 'ocean', rarity: 'rare' }, null).hatches).toBe(0);
  });
});