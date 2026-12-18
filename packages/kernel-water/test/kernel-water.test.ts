import { describe, expect, it } from 'vitest';
import { canPour, isSolved, kernelWater, normalizeConfigWater, solveWater, topRun } from '../src/kernel';
import type { EventWater, StateWater } from '../src/types';

function st(tubes: number[][], overrides: Partial<StateWater> = {}): StateWater {
  return { tubes, capacity: 4, colors: 3, moves: 0, status: isSolved(tubes) ? 'won' : 'playing', ...overrides };
}

function types(events: readonly EventWater[]): string[] {
  return events.map((e) => e.type);
}

describe('kernel-water: helpers & config', () => {
  it('normalizes config with clamps and defaults', () => {
    expect(normalizeConfigWater(undefined)).toEqual({ colors: 5, empties: 2, capacity: 4 });
    expect(normalizeConfigWater({ colors: 99, empties: 0, capacity: 9 })).toEqual({ colors: 7, empties: 1, capacity: 5 });
    expect(normalizeConfigWater({ colors: 4, empties: 1 })).toEqual({ colors: 4, empties: 1, capacity: 4 });
  });

  it('topRun counts the top same-color stack', () => {
    expect(topRun([])).toBe(0);
    expect(topRun([1, 2, 2, 2])).toBe(3);
    expect(topRun([1, 1, 1, 1])).toBe(4);
  });

  it('isSolved requires each tube to be empty or single-colored', () => {
    expect(isSolved([[1, 1, 1, 1], [2, 2], []])).toBe(true);
    expect(isSolved([[1, 1, 2], []])).toBe(false);
  });

  it('canPour enforces matching colors, space and the no-op rule', () => {
    const tubes = [[1, 1, 2], [2, 2], [], [3, 3, 3, 3]];
    expect(canPour(tubes, 0, 1, 4)).toBe(true); // 2 onto 2
    expect(canPour(tubes, 0, 2, 4)).toBe(true); // 2 into empty
    expect(canPour(tubes, 0, 3, 4)).toBe(false); // full
    expect(canPour(tubes, 3, 2, 4)).toBe(false); // uniform tube → empty is a no-op
    expect(canPour(tubes, 2, 0, 4)).toBe(false); // empty source
    expect(canPour(tubes, 1, 1, 4)).toBe(false); // same tube
  });
});

describe('kernel-water: pours', () => {
  it('pours the whole top run up to available space', () => {
    const s = st([[1, 2, 2, 2], [2], [3, 4]]);
    const res = kernelWater.dispatch(s, { type: 'pour', from: 0, to: 1 });
    // Tube 1 has room for 3 → all three 2s move over and fill it.
    expect(res.state.tubes[0]).toEqual([1]);
    expect(res.state.tubes[1]).toEqual([2, 2, 2, 2]);
    expect(res.state.moves).toBe(1);
    expect(types(res.events)).toEqual(['pour']);
    const ev = res.events[0] as Extract<EventWater, { type: 'pour' }>;
    expect(ev.count).toBe(3);
    expect(ev.color).toBe(2);
    expect(s.tubes[0]).toEqual([1, 2, 2, 2]); // input state not mutated
  });

  it('pours partially when the destination cannot hold the whole run', () => {
    // Destination has only one free slot while the source top run has three.
    const s = st([[2, 1, 1, 1], [1, 1, 1], [3, 4]]);
    const res = kernelWater.dispatch(s, { type: 'pour', from: 0, to: 1 });
    expect(res.state.tubes[0]).toEqual([2, 1, 1]);
    expect(res.state.tubes[1]).toEqual([1, 1, 1, 1]);
    expect((res.events[0] as Extract<EventWater, { type: 'pour' }>).count).toBe(1);
  });

  it('rejects illegal pours and does not change state', () => {
    const s = st([[1, 2], [3, 3], []]);
    const res = kernelWater.dispatch(s, { type: 'pour', from: 0, to: 1 });
    expect(res.state).toBe(s);
    expect(types(res.events)).toEqual(['invalid']);
  });

  it('wins when every tube becomes single-colored and rejects further moves', () => {
    const s = st([[1, 1, 2], [2, 2, 2], []]);
    const res = kernelWater.dispatch(s, { type: 'pour', from: 0, to: 1 });
    expect(res.state.status).toBe('won');
    expect(types(res.events)).toEqual(['pour', 'won']);
    expect(kernelWater.isTerminal(res.state)).toBe(true);
    const again = kernelWater.dispatch(res.state, { type: 'pour', from: 1, to: 2 });
    expect(again.state).toBe(res.state);
    expect(types(again.events)).toEqual(['invalid']);
  });
});

describe('kernel-water: generation & solver', () => {
  it('generates deterministic, solvable, well-formed levels for every option pair', () => {
    const configs = [
      { colors: 4, empties: 2 },
      { colors: 4, empties: 1 },
      { colors: 5, empties: 2 },
      { colors: 5, empties: 1 },
      { colors: 6, empties: 2 },
      { colors: 6, empties: 1 },
    ];
    for (const cfg of configs) {
      for (let seed = 1; seed <= 12; seed++) {
        const s = kernelWater.createInitialState(seed, cfg);
        expect(s.tubes.length).toBe(cfg.colors + cfg.empties);
        const all = s.tubes.flat();
        expect(all.length).toBe(cfg.colors * 4);
        // Every color appears exactly `capacity` times.
        const counts = new Map<number, number>();
        for (const c of all) counts.set(c, (counts.get(c) ?? 0) + 1);
        expect(counts.size).toBe(cfg.colors);
        for (const n of counts.values()) expect(n).toBe(4);
        expect(s.tubes.filter((t) => t.length === 0).length).toBeGreaterThanOrEqual(cfg.empties);
        const sol = solveWater(s.tubes, s.capacity);
        expect(sol, `unsolvable seed=${seed} cfg=${JSON.stringify(cfg)}`).not.toBeNull();
      }
    }
  });

  it('same seed yields the same level (deterministic)', () => {
    const a = kernelWater.createInitialState(42, { colors: 5, empties: 2 });
    const b = kernelWater.createInitialState(42, { colors: 5, empties: 2 });
    expect(a).toEqual(b);
    expect(kernelWater.checksum(a)).toBe(kernelWater.checksum(b));
  });

  it('solver returns a move path that actually solves the level', () => {
    const start = kernelWater.createInitialState(9, { colors: 5, empties: 2 });
    const path = solveWater(start.tubes, start.capacity);
    expect(path).not.toBeNull();
    let cur = start;
    for (const m of path ?? []) {
      const res = kernelWater.dispatch(cur, { type: 'pour', from: m.from, to: m.to });
      expect(res.events.some((e) => e.type === 'pour')).toBe(true);
      cur = res.state;
    }
    expect(cur.status).toBe('won');
    expect(cur.moves).toBe((path ?? []).length);
  });

  it('checksum changes after a pour', () => {
    const s = kernelWater.createInitialState(5, { colors: 4, empties: 2 });
    const next = kernelWater.dispatch(s, { type: 'pour', from: 0, to: 3 });
    // Pouring into an empty tube is always legal for a mixed tube; for a uniform one it is rejected.
    if (next.events[0]?.type === 'pour') {
      expect(kernelWater.checksum(next.state)).not.toBe(kernelWater.checksum(s));
    }
  });
});