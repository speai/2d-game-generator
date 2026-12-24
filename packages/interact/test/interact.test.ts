import { describe, expect, it } from 'vitest';
import {
  addItem,
  bagCount,
  bagItems,
  consumeItem,
  countFilled,
  createBag,
  createLcg,
  firstEmptySlot,
  hasFlag,
  hasItem,
  hitTestTargets,
  holdProgress,
  lcgNext,
  matchTags,
  removeItem,
  seededShuffle,
  selectItem,
  setFlag,
  streakBonus,
} from '../src/index';

describe('@games/interact holdProgress', () => {
  it('accumulates while active and reports ratio / done', () => {
    const a = holdProgress(0, 300, 900);
    expect(a).toEqual({ elapsedMs: 300, ratio: 1 / 3, done: false });
    const b = holdProgress(a.elapsedMs, 600, 900);
    expect(b.elapsedMs).toBe(900);
    expect(b.ratio).toBe(1);
    expect(b.done).toBe(true);
  });

  it('pauses while inactive and clamps at the target', () => {
    expect(holdProgress(250, 400, 900, false)).toEqual({ elapsedMs: 250, ratio: 250 / 900, done: false });
    expect(holdProgress(800, 500, 900, true).elapsedMs).toBe(900);
  });

  it('tolerates negative, NaN and zero targets', () => {
    expect(holdProgress(-50, -30, 800)).toEqual({ elapsedMs: 0, ratio: 0, done: false });
    expect(holdProgress(Number.NaN, 100, 800).elapsedMs).toBe(100);
    expect(holdProgress(0, 10, 0).done).toBe(true);
  });
});

describe('@games/interact hitTestTargets', () => {
  const rects = [
    { id: 'a', x: 0, y: 0, w: 50, h: 50 },
    { id: 'b', x: 25, y: 25, w: 50, h: 50 },
  ];

  it('returns the topmost (last) matching rectangle', () => {
    expect(hitTestTargets(rects, 10, 10)?.id).toBe('a');
    expect(hitTestTargets(rects, 30, 30)?.id).toBe('b');
    expect(hitTestTargets(rects, 75, 75)?.id).toBe('b');
  });

  it('returns null outside every rectangle or for invalid coordinates', () => {
    expect(hitTestTargets(rects, 80, 10)).toBeNull();
    expect(hitTestTargets(rects, Number.NaN, 10)).toBeNull();
    expect(hitTestTargets([], 0, 0)).toBeNull();
  });
});

describe('@games/interact matchTags', () => {
  it('reports exact and partial matches', () => {
    expect(matchTags(['warm', 'formal'], ['formal', 'warm', 'city'])).toEqual({
      matched: 2,
      total: 2,
      ratio: 1,
      exact: true,
    });
    const partial = matchTags(['warm', 'formal'], ['warm']);
    expect(partial.matched).toBe(1);
    expect(partial.ratio).toBe(0.5);
    expect(partial.exact).toBe(false);
  });

  it('treats an empty requirement as exact', () => {
    expect(matchTags([], ['x']).exact).toBe(true);
    expect(matchTags([], []).ratio).toBe(1);
  });
});

describe('@games/interact streakBonus', () => {
  it('starts at zero for the first success and grows with the combo', () => {
    expect(streakBonus(0)).toBe(0);
    expect(streakBonus(1)).toBe(0);
    expect(streakBonus(2)).toBe(20);
    expect(streakBonus(4)).toBe(60);
    expect(streakBonus(10)).toBe(80);
    expect(streakBonus(3, 15, 40)).toBe(30);
  });

  it('guards non-finite inputs', () => {
    expect(streakBonus(Number.NaN)).toBe(0);
    expect(streakBonus(5, Number.NaN)).toBe(0);
    expect(streakBonus(5, 20, Number.POSITIVE_INFINITY)).toBe(80);
  });
});

describe('@games/interact deterministic LCG + shuffle', () => {
  it('produces the same sequence for the same seed', () => {
    const a = createLcg(12345);
    const b = createLcg(12345);
    const seqA = [lcgNext(a), lcgNext(a), lcgNext(a)];
    const seqB = [lcgNext(b), lcgNext(b), lcgNext(b)];
    expect(seqA).toEqual(seqB);
    for (const n of seqA) {
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
    }
  });

  it('shuffles as a deterministic permutation without mutating the source', () => {
    const src = ['a', 'b', 'c', 'd', 'e', 'f'];
    const first = seededShuffle(src, createLcg(42));
    const second = seededShuffle(src, createLcg(42));
    expect(first).toEqual(second);
    expect(first.slice().sort()).toEqual(src);
    expect(src).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(createLcg(0).state).toBe(0x9e3779b9);
  });
});

describe('@games/interact slot helpers', () => {
  it('counts and locates filled slots', () => {
    const slots = [null, 'x', '', undefined, 'y'];
    expect(countFilled(slots)).toBe(2);
    expect(firstEmptySlot(slots)).toBe(0);
    expect(firstEmptySlot(['x', 'y'])).toBe(-1);
    expect(countFilled([0, false, null])).toBe(2);
  });
});

describe('@games/interact bag & flag helpers (0.33.0)', () => {
  it('creates a bag with stacked items and flags, selection empty', () => {
    const bag = createBag(['key', 'key', 'note'], ['door-seen']);
    expect(bagCount(bag, 'key')).toBe(2);
    expect(hasItem(bag, 'key', 2)).toBe(true);
    expect(hasItem(bag, 'key', 3)).toBe(false);
    expect(bagItems(bag)).toEqual(['key', 'note']);
    expect(hasFlag(bag, 'door-seen')).toBe(true);
    expect(hasFlag(bag, 'missing')).toBe(false);
    expect(bag.selected).toBeNull();
  });

  it('add / remove / consume are pure and never go below zero', () => {
    const base = createBag(['coin']);
    const added = addItem(base, 'coin', 2);
    expect(bagCount(base, 'coin')).toBe(1);
    expect(bagCount(added, 'coin')).toBe(3);
    const removed = removeItem(added, 'coin', 2);
    expect(bagCount(removed, 'coin')).toBe(1);
    const gone = removeItem(removed, 'coin', 5);
    expect(hasItem(gone, 'coin')).toBe(false);
    expect(consumeItem(base, 'coin', 2)).toEqual({ state: base, ok: false });
    const ok = consumeItem(base, 'coin', 1);
    expect(ok.ok).toBe(true);
    expect(hasItem(ok.state, 'coin')).toBe(false);
  });

  it('selection tracks ownership and clears when the last copy is consumed', () => {
    let bag = addItem(createBag(), 'feather');
    bag = selectItem(bag, 'feather');
    expect(bag.selected).toBe('feather');
    bag = selectItem(bag, 'ghost');
    expect(bag.selected).toBe('feather');
    bag = removeItem(bag, 'feather');
    expect(bag.selected).toBeNull();
    const two = addItem(createBag(), 'feather', 2);
    const one = removeItem({ ...two, selected: 'feather' }, 'feather');
    expect(one.selected).toBe('feather');
    expect(selectItem(one, 'feather').selected).toBeNull();
    expect(selectItem(one, null).selected).toBeNull();
  });

  it('setFlag toggles without mutating the source bag', () => {
    const base = createBag();
    const on = setFlag(base, 'lamp-on');
    expect(hasFlag(on, 'lamp-on')).toBe(true);
    expect(hasFlag(base, 'lamp-on')).toBe(false);
    const off = setFlag(on, 'lamp-on', false);
    expect(hasFlag(off, 'lamp-on')).toBe(false);
  });
});