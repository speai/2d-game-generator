import { describe, expect, it } from 'vitest';
import { Rng } from '../src/rng';

describe('Rng', () => {
  it('produces the same sequence for the same seed', () => {
    const a = new Rng(12345);
    const b = new Rng(12345);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('stays in [0, 1) and produces different streams for different seeds', () => {
    const a = new Rng(1);
    const b = new Rng(2);
    const seqA = Array.from({ length: 50 }, () => a.next());
    const seqB = Array.from({ length: 50 }, () => b.next());
    for (const v of [...seqA, ...seqB]) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    expect(seqA).not.toEqual(seqB);
  });

  it('can be snapshotted and resumed from the raw state', () => {
    const a = new Rng(999);
    a.next();
    a.next();
    const snapshot = a.state;

    const expected = [a.next(), a.next(), a.next()];

    const b = new Rng(0);
    b.state = snapshot;
    expect([b.next(), b.next(), b.next()]).toEqual(expected);
  });

  it('int() respects range', () => {
    const rng = new Rng(7);
    for (let i = 0; i < 500; i++) {
      const v = rng.int(3, 9);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThan(9);
    }
  });

  it('shuffle returns a permutation without mutating the input', () => {
    const rng = new Rng(42);
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = rng.shuffle(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...out].sort((x, y) => x - y)).toEqual(input);
    expect(out).not.toEqual(input);
  });
});