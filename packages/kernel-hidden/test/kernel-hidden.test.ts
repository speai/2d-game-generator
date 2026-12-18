import { describe, expect, it } from 'vitest';
import { createStateHidden, dispatchHidden, hiddenScore, normalizeConfigHidden } from '../src/index';

describe('@games/kernel-hidden', () => {
  it('normalizes config and generates deterministic non-overlapping-ish items', () => {
    expect(normalizeConfigHidden({ scene: 'garage', items: 8 })).toEqual({ scene: 'garage', items: 8 });
    const a = createStateHidden({ scene: 'desk', items: 5 }, 9);
    const b = createStateHidden({ scene: 'desk', items: 5 }, 9);
    expect(a.items).toEqual(b.items);
    expect(a.items.length).toBe(5);
    expect(new Set(a.items.map((i) => i.key)).size).toBe(5);
    for (const i of a.items) {
      expect(i.x).toBeGreaterThanOrEqual(6);
      expect(i.x).toBeLessThanOrEqual(94);
      expect(i.y).toBeGreaterThanOrEqual(8);
      expect(i.y).toBeLessThanOrEqual(92);
    }
  });

  it('finds items and wins when all are found', () => {
    let s = createStateHidden({ items: 3 }, 2);
    for (const item of s.items) {
      const res = dispatchHidden(s, { type: 'find', id: item.id });
      s = res.state;
    }
    expect(s.status).toBe('won');
    expect(s.found).toBe(3);
    expect(hiddenScore(s)).toBe(300);
  });

  it('misses reduce final score and ignore duplicate finds', () => {
    let s = createStateHidden({ items: 3 }, 3);
    s = dispatchHidden(s, { type: 'miss' }).state;
    expect(s.mistakes).toBe(1);
    const first = dispatchHidden(s, { type: 'find', id: s.items[0]!.id });
    expect(first.events[0]?.type).toBe('found');
    expect(dispatchHidden(first.state, { type: 'find', id: s.items[0]!.id }).events[0]?.type).toBe('invalid');
    let done = first.state;
    for (const item of done.items) if (!item.found) done = dispatchHidden(done, { type: 'find', id: item.id }).state;
    expect(hiddenScore(done)).toBe(285);
  });
});