import { describe, expect, it } from 'vitest';
import { buyUpgrade, clickIdle, collectIdle, createIdleState, formatIdle, idleRate, upgradeCost, type IdleDef } from '../src/index';

const def: IdleDef = { baseRate: 2, baseCost: 10, costGrowth: 1.5, ratePerLevel: 1, clickFactor: 2 };

describe('@games/idle', () => {
  it('computes rate and cost progression', () => {
    expect(idleRate(def, 0)).toBe(2);
    expect(idleRate(def, 3)).toBe(5);
    expect(upgradeCost(def, 0)).toBe(10);
    expect(upgradeCost(def, 2)).toBe(23);
  });

  it('accrues idle income over elapsed time', () => {
    const s = createIdleState(1000);
    const out = collectIdle(s, def, 6000);
    expect(out.earned).toBe(10);
    expect(out.state.balance).toBe(10);
    expect(out.state.lastAt).toBe(6000);
    expect(out.capped).toBe(false);
  });

  it('caps offline earnings at offlineCapMs', () => {
    const cappedDef = { ...def, offlineCapMs: 10_000 };
    const s = createIdleState(0);
    const out = collectIdle(s, cappedDef, 100_000);
    expect(out.capped).toBe(true);
    expect(out.earned).toBe(20);
    expect(out.state.lastAt).toBe(100_000);
  });

  it('click earns clickFactor seconds and counts clicks', () => {
    const out = clickIdle(createIdleState(0), def);
    expect(out.gained).toBe(4);
    expect(out.state.balance).toBe(4);
    expect(out.state.clicks).toBe(1);
  });

  it('buys upgrade only when balance suffices', () => {
    const poor = buyUpgrade(createIdleState(0), def);
    expect(poor.ok).toBe(false);
    const rich = { ...createIdleState(0), balance: 25 };
    const bought = buyUpgrade(rich, def);
    expect(bought.ok).toBe(true);
    expect(bought.state.level).toBe(1);
    expect(bought.state.balance).toBe(15);
    expect(idleRate(def, bought.state.level)).toBe(3);
  });

  it('formats large numbers compactly', () => {
    expect(formatIdle(0)).toBe('0');
    expect(formatIdle(12.7)).toBe('12');
    expect(formatIdle(1500)).toBe('1.50K');
    expect(formatIdle(2_500_000)).toBe('2.50M');
  });
});