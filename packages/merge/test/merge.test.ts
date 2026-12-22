import { describe, expect, it } from 'vitest';
import { Rng } from '@games/core';
import {
  MERGE_CHAINS,
  MERGE_CHAIN_IDS,
  canMerge,
  chainValue,
  consumeOrder,
  countTiers,
  getMergeChain,
  isOrderComplete,
  isTier,
  maxTierIndex,
  mergePoints,
  mergedTier,
  orderProgress,
  orderTotal,
  rollOrder,
  tierAt,
  withTierDelta,
} from '../src/index';

describe('@games/merge', () => {
  it('ships three chains with seven strictly ascending tiers', () => {
    expect(MERGE_CHAIN_IDS).toHaveLength(3);
    for (const id of MERGE_CHAIN_IDS) {
      const chain = MERGE_CHAINS[id];
      expect(chain.tiers).toHaveLength(7);
      expect(chain.tiers[0]?.points).toBe(0);
      for (let i = 1; i < chain.tiers.length; i++) {
        expect(chain.tiers[i]!.points).toBeGreaterThan(chain.tiers[i - 1]!.points);
        expect(chain.tiers[i]!.glyph.length).toBe(1);
        expect(chain.tiers[i]!.color).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
    expect(getMergeChain('unknown')).toBe(MERGE_CHAINS.orchard);
    expect(getMergeChain('bakery')).toBe(MERGE_CHAINS.bakery);
  });

  it('validates tiers and merges only equal non-max tiles', () => {
    const chain = getMergeChain('orchard');
    expect(maxTierIndex(chain)).toBe(6);
    expect(isTier(chain, 0)).toBe(true);
    expect(isTier(chain, -1)).toBe(false);
    expect(isTier(chain, 7)).toBe(false);
    expect(isTier(chain, 1.5)).toBe(false);
    expect(tierAt(chain, 3)?.name).toBe('小花');
    expect(tierAt(chain, 9)).toBeNull();
    expect(canMerge(chain, 1, 1)).toBe(true);
    expect(canMerge(chain, 1, 2)).toBe(false);
    expect(canMerge(chain, 6, 6)).toBe(false);
    expect(canMerge(chain, -1, -1)).toBe(false);
    expect(mergedTier(chain, 2)).toBe(3);
    expect(mergedTier(chain, 6)).toBe(-1);
    expect(mergePoints(chain, 0)).toBe(20);
    expect(mergePoints(chain, 5)).toBe(520);
    expect(mergePoints(chain, 6)).toBe(0);
  });

  it('counts tiers and applies deltas immutably', () => {
    const chain = getMergeChain('florist');
    const counts = countTiers(chain, [0, 1, null, 1, 3, null, 99]);
    expect(counts).toEqual([1, 2, 0, 1, 0, 0, 0]);
    const changed = withTierDelta(counts, 1, -2);
    expect(changed[1]).toBe(0);
    expect(counts[1]).toBe(2);
    expect(withTierDelta(counts, 1, -9)[1]).toBe(0);
    expect(withTierDelta(counts, 99, 1)).toEqual(counts);
    expect(chainValue(chain, [1, 1, 0, 0, 0, 0, 1])).toBe(20 + 520);
  });

  it('rolls reproducible orders within the requested bounds', () => {
    const chain = getMergeChain('bakery');
    const rngA = new Rng(1234);
    const rngB = new Rng(1234);
    const a = rollOrder(chain, rngA, { id: 7, maxTier: 3, maxKinds: 2, maxCount: 2 });
    const b = rollOrder(chain, rngB, { id: 7, maxTier: 3, maxKinds: 2, maxCount: 2 });
    expect(a).toEqual(b);
    expect(rngA.state).toBe(rngB.state);
    expect(a.id).toBe(7);
    expect(a.items.length).toBeGreaterThanOrEqual(1);
    expect(a.items.length).toBeLessThanOrEqual(2);
    for (const item of a.items) {
      expect(item.tier).toBeGreaterThanOrEqual(0);
      expect(item.tier).toBeLessThanOrEqual(3);
      expect(item.count).toBeGreaterThanOrEqual(1);
      expect(item.count).toBeLessThanOrEqual(2);
    }
    expect(a.reward).toBeGreaterThan(0);
    expect(a.reward % 5).toBe(0);
    expect(a.bonusMs).toBeGreaterThan(0);
    expect(orderTotal(a)).toBe(a.items.reduce((s, item) => s + item.count, 0));
    expect(new Set(a.items.map((i) => i.tier)).size).toBe(a.items.length);
  });

  it('clamps out-of-range roll options', () => {
    const chain = getMergeChain('orchard');
    const rng = new Rng(9);
    const o = rollOrder(chain, rng, { id: 1, minTier: 5, maxTier: 2, maxKinds: 99, maxCount: 0 });
    expect(o.items).toHaveLength(1);
    expect(o.items[0]).toEqual({ tier: 5, count: 1 });
    const hi = rollOrder(chain, rng, { id: 2, minTier: -4, maxTier: 40, maxKinds: 50, maxCount: 3 });
    expect(hi.items.length).toBeLessThanOrEqual(7);
    expect(hi.items.every((i) => i.tier >= 0 && i.tier <= 6 && i.count >= 1 && i.count <= 3)).toBe(true);
  });

  it('reports progress and consumes orders immutably', () => {
    const order = { id: 3, items: [{ tier: 1, count: 2 }, { tier: 2, count: 1 }], reward: 60, bonusMs: 900 };
    const counts = [0, 2, 1, 0, 0, 0, 0];
    expect(orderProgress(order, counts)).toEqual([
      { tier: 1, need: 2, have: 2, met: true },
      { tier: 2, need: 1, have: 1, met: true },
    ]);
    expect(isOrderComplete(order, counts)).toBe(true);
    const next = consumeOrder(order, counts);
    expect(next).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(counts).toEqual([0, 2, 1, 0, 0, 0, 0]);
    expect(consumeOrder(order, [0, 1, 1])).toBeNull();
    expect(consumeOrder(order, [])).toBeNull();
    expect(orderProgress(order, [0, 1, 2]).map((p) => p.met)).toEqual([false, true]);
    expect(isOrderComplete(order, [])).toBe(false);
  });
});