import { describe, expect, it } from 'vitest';
import { DEFAULT_PAIRS, kernelMemory, MAX_PAIRS, MIN_PAIRS, normalizeConfigMemory } from '../src/kernel';
import type { StateMemory } from '../src/types';

/** Plays a full perfect game using full knowledge of the shuffled deck. */
function playPerfect(state: StateMemory): { state: StateMemory; winEvents: number } {
  let cur = state;
  let winEvents = 0;
  for (let id = 0; id < cur.pairs; id++) {
    const a = cur.cards.indexOf(id);
    const b = cur.cards.lastIndexOf(id);
    cur = kernelMemory.dispatch(cur, { type: 'flip', index: a }).state;
    const res = kernelMemory.dispatch(cur, { type: 'flip', index: b });
    cur = res.state;
    if (res.events.some((e) => e.type === 'win')) winEvents++;
  }
  return { state: cur, winEvents };
}

describe('kernel-memory: config & deck', () => {
  it('normalizes pair counts', () => {
    expect(normalizeConfigMemory(undefined)).toEqual({ pairs: DEFAULT_PAIRS });
    expect(normalizeConfigMemory({ pairs: 6 })).toEqual({ pairs: 6 });
    expect(normalizeConfigMemory({ pairs: 1 })).toEqual({ pairs: MIN_PAIRS });
    expect(normalizeConfigMemory({ pairs: 99 })).toEqual({ pairs: MAX_PAIRS });
    expect(normalizeConfigMemory({ pairs: Number.NaN })).toEqual({ pairs: DEFAULT_PAIRS });
  });

  it('builds a shuffled deck with each symbol exactly twice, deterministic by seed', () => {
    for (const pairs of [6, 8, 10]) {
      const a = kernelMemory.createInitialState(123, { pairs });
      const b = kernelMemory.createInitialState(123, { pairs });
      expect(a.cards).toEqual(b.cards);
      expect(a.cards).toHaveLength(pairs * 2);
      const counts = new Map<number, number>();
      for (const c of a.cards) counts.set(c, (counts.get(c) ?? 0) + 1);
      expect(counts.size).toBe(pairs);
      for (const n of counts.values()) expect(n).toBe(2);
      expect(a.matched.every((m) => m === false)).toBe(true);
      expect(a.open).toEqual([]);
      expect(a.moves).toBe(0);
      expect(a.status).toBe('playing');
    }
    // Different seeds shuffle differently (with 16 cards the chance of collision is negligible).
    expect(kernelMemory.createInitialState(1, { pairs: 8 }).cards).not.toEqual(
      kernelMemory.createInitialState(2, { pairs: 8 }).cards,
    );
  });
});

describe('kernel-memory: flips', () => {
  it('opens one card, then matches a pair without counting two moves', () => {
    const s = kernelMemory.createInitialState(5, { pairs: 6 });
    const first = kernelMemory.dispatch(s, { type: 'flip', index: 0 });
    expect(first.state.open).toEqual([0]);
    expect(first.state.moves).toBe(0);
    expect(first.events).toEqual([{ type: 'flip', index: 0, card: s.cards[0] }]);
    const mate = s.cards.indexOf(s.cards[0], 1);
    const second = kernelMemory.dispatch(first.state, { type: 'flip', index: mate });
    expect(second.state.moves).toBe(1);
    expect(second.state.matched[0]).toBe(true);
    expect(second.state.matched[mate]).toBe(true);
    expect(second.state.open).toEqual([]);
    expect(second.state.mismatch).toBe(false);
    expect(second.events.map((e) => e.type)).toEqual(['flip', 'match']);
    expect(second.events[1]).toEqual({ type: 'match', indices: [0, mate] });
  });

  it('keeps a mismatching pair open until hide is dispatched', () => {
    const s = kernelMemory.createInitialState(5, { pairs: 6 });
    const a = 0;
    const b = s.cards.findIndex((c, i) => c !== s.cards[0] && i !== a);
    let cur = kernelMemory.dispatch(s, { type: 'flip', index: a }).state;
    const mis = kernelMemory.dispatch(cur, { type: 'flip', index: b });
    cur = mis.state;
    expect(cur.mismatch).toBe(true);
    expect(cur.open).toEqual([a, b]);
    expect(cur.moves).toBe(1);
    expect(mis.events.map((e) => e.type)).toEqual(['flip', 'mismatch']);
    // Further flips are refused until hide.
    expect(kernelMemory.dispatch(cur, { type: 'flip', index: 2 }).events).toEqual([{ type: 'invalid' }]);
    const hidden = kernelMemory.dispatch(cur, { type: 'hide' });
    expect(hidden.state.open).toEqual([]);
    expect(hidden.state.mismatch).toBe(false);
    expect(hidden.events).toEqual([{ type: 'hide' }]);
    // hide without mismatch is invalid.
    expect(kernelMemory.dispatch(hidden.state, { type: 'hide' }).events).toEqual([{ type: 'invalid' }]);
  });

  it('rejects invalid flips', () => {
    const s = kernelMemory.createInitialState(5, { pairs: 6 });
    expect(kernelMemory.dispatch(s, { type: 'flip', index: -1 }).events).toEqual([{ type: 'invalid' }]);
    expect(kernelMemory.dispatch(s, { type: 'flip', index: 12 }).events).toEqual([{ type: 'invalid' }]);
    const opened = kernelMemory.dispatch(s, { type: 'flip', index: 0 }).state;
    expect(kernelMemory.dispatch(opened, { type: 'flip', index: 0 }).events).toEqual([{ type: 'invalid' }]);
  });

  it('wins after all pairs are matched and locks afterwards', () => {
    const s = kernelMemory.createInitialState(77, { pairs: 4 });
    const { state, winEvents } = playPerfect(s);
    expect(state.status).toBe('won');
    expect(winEvents).toBe(1);
    expect(state.matched.every(Boolean)).toBe(true);
    expect(state.open).toEqual([]);
    expect(state.mismatch).toBe(false);
    expect(state.moves).toBe(4);
    expect(kernelMemory.isTerminal(state)).toBe(true);
    expect(kernelMemory.dispatch(state, { type: 'flip', index: 0 }).events).toEqual([{ type: 'invalid' }]);
  });

  it('checksum is stable and changes after a flip', () => {
    const a = kernelMemory.createInitialState(9, { pairs: 6 });
    const b = kernelMemory.createInitialState(9, { pairs: 6 });
    expect(kernelMemory.checksum(a)).toBe(kernelMemory.checksum(b));
    const c = kernelMemory.dispatch(a, { type: 'flip', index: 0 }).state;
    expect(kernelMemory.checksum(c)).not.toBe(kernelMemory.checksum(a));
  });
});