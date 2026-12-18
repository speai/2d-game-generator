import { describe, expect, it } from 'vitest';
import { createStateFarm, dispatchFarm, farmScore, normalizeConfigFarm, seasonGrowMs, cropDef } from '../src/index';

describe('@games/kernel-farm', () => {
  it('normalizes config and builds 3x3 or 4x4 plots', () => {
    expect(normalizeConfigFarm({ size: 4, season: 'autumn' })).toEqual({ size: 4, season: 'autumn' });
    expect(createStateFarm({ size: 4 }).plots.length).toBe(16);
    expect(createStateFarm().plots.length).toBe(9);
  });

  it('plants crops and deducts coins', () => {
    const s = createStateFarm();
    const p = dispatchFarm(s, { type: 'plant', index: 0 });
    expect(p.events[0]?.type).toBe('planted');
    expect(p.state.coins).toBe(10);
    expect(p.state.plots[0]!.crop).toBe('carrot');
    expect(dispatchFarm(p.state, { type: 'plant', index: 0 }).events[0]?.type).toBe('invalid');
  });

  it('grows over time and harvests for reward', () => {
    let s = createStateFarm();
    s = dispatchFarm(s, { type: 'plant', index: 0 }).state;
    const grown = dispatchFarm(s, { type: 'tick', now: 3000 });
    expect(grown.events.some((e) => e.type === 'grown')).toBe(true);
    const h = dispatchFarm(grown.state, { type: 'harvest', index: 0 });
    expect(h.events[0]?.type).toBe('harvested');
    expect(h.state.harvested).toBe(1);
    expect(h.state.coins).toBeGreaterThan(grown.state.coins);
    expect(h.state.plots[0]!.crop).toBeNull();
  });

  it('rejects harvesting unripe crops', () => {
    let s = createStateFarm();
    s = dispatchFarm(s, { type: 'plant', index: 1 }).state;
    expect(dispatchFarm(s, { type: 'harvest', index: 1 }).events[0]?.type).toBe('invalid');
  });

  it('autumn boosts pumpkin reward and speeds growth', () => {
    const spring = normalizeConfigFarm({ season: 'spring' });
    const autumn = normalizeConfigFarm({ season: 'autumn' });
    expect(seasonGrowMs(autumn, cropDef('pumpkin'))).toBeLessThan(seasonGrowMs(spring, cropDef('pumpkin')));
    let s = createStateFarm({ season: 'autumn' });
    s = dispatchFarm(s, { type: 'select', crop: 'pumpkin' }).state;
    s = { ...s, coins: 20 };
    s = dispatchFarm(s, { type: 'plant', index: 0 }).state;
    s = dispatchFarm(s, { type: 'tick', now: 10000 }).state;
    const h = dispatchFarm(s, { type: 'harvest', index: 0 });
    expect(h.events[0]).toMatchObject({ type: 'harvested', reward: 30 });
    expect(farmScore(h.state)).toBeGreaterThan(100);
  });

  it('stand accrues passive coins', () => {
    const s = createStateFarm({}, 0);
    const out = dispatchFarm(s, { type: 'tick', now: 5000 });
    expect(out.events.some((e) => e.type === 'stand' && e.earned > 0)).toBe(true);
  });
});