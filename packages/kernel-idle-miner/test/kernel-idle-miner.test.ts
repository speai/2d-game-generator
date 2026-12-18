import { describe, expect, it } from 'vitest';
import { createStateIdleMiner, defineMiner, dispatchIdleMiner, minerCost, minerRate, minerScore, normalizeConfigMiner } from '../src/index';

describe('@games/kernel-idle-miner', () => {
  it('normalizes config and defines richness presets', () => {
    expect(normalizeConfigMiner({ richness: 'high', mode: 'active' })).toEqual({ richness: 'high', mode: 'active' });
    expect(defineMiner({ richness: 'high' }).baseRate).toBe(5);
    expect(defineMiner({ mode: 'active' }).clickFactor).toBe(3);
  });

  it('manual mining earns ore and deepens every 8 clicks', () => {
    let s = createStateIdleMiner({ mode: 'active' }, 0);
    for (let i = 0; i < 8; i++) s = dispatchIdleMiner(s, { type: 'mine' }).state;
    expect(s.idle.clicks).toBe(8);
    expect(s.depth).toBe(2);
    expect(s.idle.balance).toBeGreaterThan(0);
    expect(minerScore(s)).toBeGreaterThan(20);
  });

  it('tick collects idle income', () => {
    const s = createStateIdleMiner({}, 1000);
    const res = dispatchIdleMiner(s, { type: 'tick', now: 4000 });
    expect(res.events[0]?.type).toBe('ticked');
    expect(res.state.idle.balance).toBeCloseTo(7.5, 1);
    expect(res.state.offlineEarned).toBeCloseTo(7.5, 1);
  });

  it('upgrade raises rate and costs ore', () => {
    let s = createStateIdleMiner();
    expect(dispatchIdleMiner(s, { type: 'upgrade' }).events[0]?.type).toBe('invalid');
    s = { ...s, idle: { ...s.idle, balance: 100 } };
    const cost = minerCost(s);
    const res = dispatchIdleMiner(s, { type: 'upgrade' });
    expect(res.events[0]?.type).toBe('upgraded');
    expect(res.state.idle.level).toBe(1);
    expect(res.state.idle.balance).toBe(100 - cost);
    expect(minerRate(res.state)).toBeGreaterThan(minerRate(s));
  });
});