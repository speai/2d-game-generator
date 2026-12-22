/**
 * @games/merge — shared merge-chain and order rules.
 *
 * Zero DOM, pure functions and immutable data only. Shared by `merge-board`
 * (long-running shop board) and `merge-rush` (timed order rush), so chains,
 * merge values and order generation stay consistent across both templates.
 */
import type { Rng } from '@games/core';

export type MergeChainId = 'orchard' | 'bakery' | 'florist';

export interface MergeTier {
  /** Display name, e.g. 种子 / 嫩芽. */
  name: string;
  /** One-character glyph drawn inside the tile (pure text, no bitmap fonts). */
  glyph: string;
  /** Base tile colour (hex) used by DOM and Canvas renderers. */
  color: string;
  /** Soft companion colour for tile backgrounds. */
  soft: string;
  /** Points awarded when two tiles merge INTO this tier. */
  points: number;
}

export interface MergeChain {
  id: MergeChainId;
  name: string;
  /** Verb shown on the spawn button, e.g. 培育 / 烘焙 / 插花. */
  producer: string;
  producerGlyph: string;
  tiers: readonly MergeTier[];
}

export const MERGE_CHAIN_IDS: readonly MergeChainId[] = ['orchard', 'bakery', 'florist'];

export const MERGE_CHAINS: Record<MergeChainId, MergeChain> = {
  orchard: {
    id: 'orchard',
    name: '果园',
    producer: '采摘',
    producerGlyph: '果',
    tiers: [
      { name: '种子', glyph: '种', color: '#8a6a3f', soft: '#f3e7d3', points: 0 },
      { name: '嫩芽', glyph: '芽', color: '#4f8a4b', soft: '#e3f1de', points: 20 },
      { name: '花苞', glyph: '苞', color: '#c95f7c', soft: '#fbe3ea', points: 45 },
      { name: '小花', glyph: '花', color: '#d98b3a', soft: '#fdf0db', points: 90 },
      { name: '鲜果', glyph: '果', color: '#d9534f', soft: '#fbe1df', points: 170 },
      { name: '果篮', glyph: '篮', color: '#9a6b3d', soft: '#f4e8d8', points: 300 },
      { name: '丰收篮', glyph: '丰', color: '#b8881f', soft: '#fbf1cf', points: 520 },
    ],
  },
  bakery: {
    id: 'bakery',
    name: '烘焙',
    producer: '烘焙',
    producerGlyph: '烤',
    tiers: [
      { name: '面团', glyph: '团', color: '#a98a62', soft: '#f5ead9', points: 0 },
      { name: '小面包', glyph: '包', color: '#c98a45', soft: '#f9ecd9', points: 20 },
      { name: '牛角包', glyph: '角', color: '#d39b4f', soft: '#fbf0dc', points: 45 },
      { name: '奶油塔', glyph: '塔', color: '#cfa640', soft: '#fbf4d8', points: 90 },
      { name: '水果蛋糕', glyph: '糕', color: '#d67a8e', soft: '#fbe4ea', points: 170 },
      { name: '双层蛋糕', glyph: '层', color: '#b4756c', soft: '#f5e4e0', points: 300 },
      { name: '庆典蛋糕', glyph: '庆', color: '#c9536a', soft: '#f9dce3', points: 520 },
    ],
  },
  florist: {
    id: 'florist',
    name: '花坊',
    producer: '播种',
    producerGlyph: '花',
    tiers: [
      { name: '花种', glyph: '种', color: '#8a7a55', soft: '#f1ecd9', points: 0 },
      { name: '幼苗', glyph: '苗', color: '#5c9a6a', soft: '#e1f1e6', points: 20 },
      { name: '花苞', glyph: '苞', color: '#d57a95', soft: '#fbe4ec', points: 45 },
      { name: '雏菊', glyph: '菊', color: '#c99832', soft: '#fbf1d9', points: 90 },
      { name: '郁金香', glyph: '郁', color: '#d8637f', soft: '#f9dfe6', points: 170 },
      { name: '玫瑰花束', glyph: '玫', color: '#b84a63', soft: '#f5dbe2', points: 300 },
      { name: '花艺礼盒', glyph: '礼', color: '#8f6a98', soft: '#efe2f2', points: 520 },
    ],
  },
};

export function getMergeChain(id: string): MergeChain {
  return (MERGE_CHAINS as Record<string, MergeChain>)[id] ?? MERGE_CHAINS.orchard;
}

export function maxTierIndex(chain: MergeChain): number {
  return chain.tiers.length - 1;
}

export function isTier(chain: MergeChain, tier: number): boolean {
  return Number.isInteger(tier) && tier >= 0 && tier < chain.tiers.length;
}

/** Two tiles merge only when they are the same valid, non-max tier. */
export function canMerge(chain: MergeChain, a: number, b: number): boolean {
  return a === b && isTier(chain, a) && a < chain.tiers.length - 1;
}

/** Tier produced by merging `fromTier` with itself, or -1 when illegal. */
export function mergedTier(chain: MergeChain, fromTier: number): number {
  return canMerge(chain, fromTier, fromTier) ? fromTier + 1 : -1;
}

/** Points awarded for a legal merge of two `fromTier` tiles (0 when illegal). */
export function mergePoints(chain: MergeChain, fromTier: number): number {
  const next = mergedTier(chain, fromTier);
  return next < 0 ? 0 : (chain.tiers[next] as MergeTier).points;
}

export function tierAt(chain: MergeChain, tier: number): MergeTier | null {
  return isTier(chain, tier) ? (chain.tiers[tier] as MergeTier) : null;
}

/** Immutable tier-count histogram for a board of tile tiers (null = empty). */
export function countTiers(chain: MergeChain, cells: readonly (number | null)[]): number[] {
  const counts = new Array<number>(chain.tiers.length).fill(0);
  for (const cell of cells) {
    if (cell !== null && isTier(chain, cell)) counts[cell] = (counts[cell] as number) + 1;
  }
  return counts;
}

/** Returns a copy of `counts` with one tier adjusted, clamped at zero. */
export function withTierDelta(counts: readonly number[], tier: number, delta: number): number[] {
  const next = counts.slice();
  if (tier < 0 || tier >= next.length) return next;
  next[tier] = Math.max(0, (next[tier] ?? 0) + delta);
  return next;
}

export interface MergeOrderItem {
  tier: number;
  count: number;
}

export interface MergeOrder {
  id: number;
  items: MergeOrderItem[];
  /** Coin reward used by merge-board. */
  reward: number;
  /** Extra seconds (ms) granted when delivered in merge-rush. */
  bonusMs: number;
}

export interface OrderPrompt {
  tier: number;
  need: number;
  have: number;
  met: boolean;
}

export interface RollOrderOptions {
  /** Monotonic order id stored on the generated order. */
  id: number;
  /** Highest tier allowed in the order (inclusive). */
  maxTier: number;
  /** Lowest tier allowed (default 0). */
  minTier?: number;
  /** Maximum distinct tiers in one order (>= 1). */
  maxKinds: number;
  /** Maximum count per requested tier (>= 1). */
  maxCount: number;
  /** Flat base reward added before rounding (default 20). */
  rewardBase?: number;
}

function clampInt(value: number, lo: number, hi: number): number {
  if (!Number.isFinite(value)) return lo;
  return Math.max(lo, Math.min(hi, Math.floor(value)));
}

/**
 * Rolls a deterministic order from the supplied Rng. The Rng state is advanced
 * only through the passed instance; callers persist `rng.state` afterwards.
 */
export function rollOrder(chain: MergeChain, rng: Rng, options: RollOrderOptions): MergeOrder {
  const last = chain.tiers.length - 1;
  const lo = clampInt(options.minTier ?? 0, 0, last);
  const hi = clampInt(options.maxTier, lo, last);
  const maxKinds = clampInt(options.maxKinds, 1, last - lo + 1);
  const maxCount = Math.max(1, Math.floor(options.maxCount));
  const candidates: number[] = [];
  for (let tier = lo; tier <= hi; tier++) candidates.push(tier);
  const picked = rng
    .shuffle(candidates)
    .slice(0, Math.min(maxKinds, candidates.length))
    .sort((a, b) => a - b);
  const items: MergeOrderItem[] = picked.map((tier) => ({
    tier,
    count: rng.int(1, maxCount + 1),
  }));
  const baseReward = options.rewardBase ?? 20;
  let value = 0;
  let bonusMs = 600;
  for (const item of items) {
    const tier = chain.tiers[item.tier] as MergeTier;
    value += item.count * (tier.points > 0 ? tier.points : 16);
    bonusMs += item.count * (240 + item.tier * 60);
  }
  const reward = Math.max(10, Math.round((baseReward + value * 0.35) / 5) * 5);
  return { id: Math.floor(options.id), items, reward, bonusMs };
}

export function orderTotal(order: MergeOrder): number {
  return order.items.reduce((sum, item) => sum + item.count, 0);
}

export function orderProgress(order: MergeOrder, counts: readonly number[]): OrderPrompt[] {
  return order.items.map((item) => {
    const have = counts[item.tier] ?? 0;
    return { tier: item.tier, need: item.count, have: Math.min(have, item.count), met: have >= item.count };
  });
}

export function isOrderComplete(order: MergeOrder, counts: readonly number[]): boolean {
  return order.items.every((item) => (counts[item.tier] ?? 0) >= item.count);
}

/**
 * Consumes the ordered tiles from a copy of `counts`. Returns the new counts,
 * or null when the order is incomplete (input is never mutated).
 */
export function consumeOrder(order: MergeOrder, counts: readonly number[]): number[] | null {
  if (!isOrderComplete(order, counts)) return null;
  let next = counts.slice();
  for (const item of order.items) next = withTierDelta(next, item.tier, -item.count);
  return next;
}

/** Points earned from merging every tile of `counts` up to `targetTier`. */
export function chainValue(chain: MergeChain, counts: readonly number[]): number {
  let total = 0;
  for (let tier = 0; tier < chain.tiers.length; tier++) {
    total += (counts[tier] ?? 0) * (chain.tiers[tier] as MergeTier).points;
  }
  return total;
}