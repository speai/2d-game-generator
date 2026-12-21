import { describe, expect, it } from 'vitest';
import {
  accuracy,
  awardScore,
  canMake24,
  comboMultiplier,
  compareTyping,
  createRng,
  evaluateExpression,
  extractNumbers,
  generate24,
  generateArithmetic,
  hashSeed,
  randInt,
  reviewCard,
  reviewIntervalDays,
  shuffle,
  solve24,
  typingChars,
} from '../src/index';

describe('@games/drill seeded RNG', () => {
  it('hashes strings/numbers deterministically and never returns zero', () => {
    expect(hashSeed('abc')).toBe(hashSeed('abc'));
    expect(hashSeed('abc')).not.toBe(hashSeed('abd'));
    expect(hashSeed(0)).toBe(1);
    expect(hashSeed(-42)).toBe(hashSeed(42));
    expect(hashSeed(42)).toBeGreaterThan(0);
  });

  it('creates repeatable sequences, inclusive ints and shuffled copies', () => {
    const a = createRng(123);
    const b = createRng(123);
    const seqA = [a(), a(), a(), a()];
    const seqB = [b(), b(), b(), b()];
    expect(seqA).toEqual(seqB);
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    const rng = createRng(9);
    for (let i = 0; i < 30; i++) {
      const n = randInt(rng, 3, 7);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(7);
    }
    const src = [1, 2, 3, 4, 5];
    const sh = shuffle(src, createRng(7));
    expect(src).toEqual([1, 2, 3, 4, 5]);
    expect([...sh].sort()).toEqual(src);
    expect(shuffle(src, createRng(7))).toEqual(sh);
  });
});

describe('@games/drill combo scoring', () => {
  it('grows the multiplier per consecutive answer and respects the cap', () => {
    expect(comboMultiplier(0)).toBe(1);
    expect(comboMultiplier(1)).toBe(1);
    expect(comboMultiplier(2)).toBe(1.1);
    expect(comboMultiplier(4)).toBe(1.3);
    expect(comboMultiplier(11)).toBe(2);
    expect(comboMultiplier(30)).toBe(2);
    expect(comboMultiplier(3, { step: 0.5, cap: 3 })).toBe(2);
    expect(awardScore(100, 2)).toBe(110);
    expect(awardScore(100, 20)).toBe(200);
    expect(awardScore(100, 1)).toBe(100);
  });

  it('computes safe accuracy ratios', () => {
    expect(accuracy(0, 0)).toBe(0);
    expect(accuracy(3, 4)).toBe(0.75);
    expect(accuracy(5, 4)).toBe(1);
    expect(accuracy(-1, 4)).toBe(0);
  });
});

describe('@games/drill arithmetic generator', () => {
  it('generates deterministic valid questions per difficulty and op', () => {
    for (const difficulty of ['easy', 'normal', 'hard'] as const) {
      for (const mode of ['add', 'sub', 'mul', 'div', 'mix'] as const) {
        const q1 = generateArithmetic(42, difficulty, mode, 3);
        const q2 = generateArithmetic(42, difficulty, mode, 3);
        expect(q1).toEqual(q2);
        expect(q1.text).toContain('?');
        if (q1.op === '+') expect(q1.answer).toBe(q1.a + q1.b);
        if (q1.op === '-') {
          expect(q1.answer).toBe(q1.a - q1.b);
          expect(q1.answer).toBeGreaterThanOrEqual(0);
        }
        if (q1.op === '×') expect(q1.answer).toBe(q1.a * q1.b);
        if (q1.op === '÷') {
          expect(q1.b).toBeGreaterThan(0);
          expect(q1.a % q1.b).toBe(0);
          expect(q1.answer).toBe(q1.a / q1.b);
        }
      }
    }
  });

  it('respects the requested operation mode and difficulty ceiling', () => {
    expect(generateArithmetic(1, 'easy', 'add', 0).op).toBe('+');
    expect(generateArithmetic(1, 'easy', 'sub', 0).op).toBe('-');
    expect(generateArithmetic(1, 'easy', 'mul', 0).op).toBe('×');
    expect(generateArithmetic(1, 'easy', 'div', 0).op).toBe('÷');
    for (let i = 0; i < 20; i++) {
      const q = generateArithmetic(7, 'easy', 'mul', i);
      expect(q.a).toBeLessThanOrEqual(5);
      expect(q.b).toBeLessThanOrEqual(5);
      const hard = generateArithmetic(7, 'hard', 'add', i);
      expect(hard.a).toBeGreaterThanOrEqual(10);
      expect(hard.b).toBeGreaterThanOrEqual(10);
    }
  });
});

describe('@games/drill 24-point solver', () => {
  it('solves known hands and rejects impossible ones', () => {
    expect(solve24([1, 3, 4, 6])).toBeTruthy();
    expect(canMake24([1, 3, 4, 6])).toBe(true);
    expect(canMake24([5, 5, 5, 1])).toBe(true); // 5 × (5 − 1 ÷ 5)
    expect(canMake24([1, 1, 1, 1])).toBe(false);
    expect(canMake24([99, 99, 99, 99])).toBe(false);
    const s = solve24([8, 8, 3, 3]);
    expect(s).toBeTruthy();
    const res = evaluateExpression((s ?? '').replace(/×/g, '*').replace(/÷/g, '/'));
    expect(res.ok).toBe(true);
    expect(Math.abs(res.value - 24)).toBeLessThan(1e-9);
  });

  it('generates deterministic solvable puzzles per difficulty', () => {
    for (const difficulty of ['easy', 'normal', 'hard'] as const) {
      for (let i = 0; i < 5; i++) {
        const p = generate24(123, difficulty, i);
        expect(p).toEqual(generate24(123, difficulty, i));
        expect(p.nums).toHaveLength(4);
        expect(solve24(p.nums)).toBeTruthy();
        const res = evaluateExpression(p.solution);
        expect(res.ok).toBe(true);
        expect(Math.abs(res.value - 24)).toBeLessThan(1e-9);
        expect(extractNumbers(p.solution).sort((a, b) => a - b)).toEqual([...p.nums].sort((a, b) => a - b));
        const cap = difficulty === 'easy' ? 6 : difficulty === 'normal' ? 10 : 13;
        expect(Math.max(...p.nums)).toBeLessThanOrEqual(cap);
      }
    }
  });
});

describe('@games/drill expression evaluator', () => {
  it('handles precedence, parentheses, unary minus and unicode operators', () => {
    expect(evaluateExpression('2+3*4')).toMatchObject({ ok: true, value: 14 });
    expect(evaluateExpression('(2+3)*4')).toMatchObject({ ok: true, value: 20 });
    expect(evaluateExpression('6÷(1-3÷4)')).toMatchObject({ ok: true, value: 24 });
    expect(evaluateExpression('8 / (3 - 8 / 3)')).toMatchObject({ ok: true, value: 24 });
    expect(evaluateExpression('-3 + 27')).toMatchObject({ ok: true, value: 24 });
    expect(evaluateExpression('1 + 2 * (3 + 4)')).toMatchObject({ ok: true, value: 15 });
  });

  it('reports syntax, bad characters and division by zero', () => {
    expect(evaluateExpression('')).toMatchObject({ ok: false, error: 'empty' });
    expect(evaluateExpression('1 +')).toMatchObject({ ok: false, error: 'syntax' });
    expect(evaluateExpression('(1 + 2')).toMatchObject({ ok: false, error: 'syntax' });
    expect(evaluateExpression('1a + 2')).toMatchObject({ ok: false, error: 'bad_char' });
    expect(evaluateExpression('8 / (4 - 4)')).toMatchObject({ ok: false, error: 'div_zero' });
    expect(evaluateExpression('1 + * 2')).toMatchObject({ ok: false, error: 'syntax' });
  });

  it('extracts literal numbers in order', () => {
    expect(extractNumbers('(6×(3+1))÷2')).toEqual([6, 3, 1, 2]);
    expect(extractNumbers('no digits')).toEqual([]);
  });
});

describe('@games/drill spaced repetition', () => {
  it('promotes good answers through boxes and delays the due round', () => {
    const g1 = reviewCard(undefined, 'c1', 'good', 0);
    expect(g1).toMatchObject({ id: 'c1', box: 1, dueRound: 2, seen: 1, lapses: 0 });
    const g2 = reviewCard(g1, 'c1', 'good', 2);
    expect(g2).toMatchObject({ box: 2, dueRound: 6, seen: 2 });
    const g3 = reviewCard(g2, 'c1', 'good', 6);
    expect(g3).toMatchObject({ box: 3, dueRound: 13, seen: 3 });
    expect(reviewCard(g3, 'c1', 'good', 13).box).toBe(3);
    expect(reviewIntervalDays(0)).toBe(1);
    expect(reviewIntervalDays(3)).toBe(7);
    expect(reviewIntervalDays(99)).toBe(7);
  });

  it('keeps hard in place and resets again with a lapse', () => {
    const p = { id: 'c2', box: 2, dueRound: 5, seen: 3, lapses: 0 };
    const hard = reviewCard(p, 'c2', 'hard', 5);
    expect(hard).toMatchObject({ box: 2, dueRound: 6, seen: 4, lapses: 0 });
    const again = reviewCard(hard, 'c2', 'again', 6);
    expect(again).toMatchObject({ box: 0, dueRound: 6, seen: 5, lapses: 1 });
  });
});

describe('@games/drill typing comparison', () => {
  it('compares code points including CJK and punctuation', () => {
    const t = '早安，世界!';
    expect(typingChars(t)).toHaveLength(6);
    const c = compareTyping(t, '早安，世');
    expect(c).toMatchObject({ targetChars: 6, typedChars: 4, correctChars: 4, wrongChars: 0, progress: 4 / 6, done: false });
    expect(c.states).toEqual(['correct', 'correct', 'correct', 'correct', 'pending', 'pending']);
  });

  it('marks wrong characters, extra input and completion', () => {
    const bad = compareTyping('abc', 'axc!');
    expect(bad).toMatchObject({ correctChars: 2, wrongChars: 2, done: false });
    expect(bad.states).toEqual(['correct', 'wrong', 'correct']);
    const done = compareTyping('abc', 'abc');
    expect(done).toMatchObject({ typedChars: 3, correctChars: 3, wrongChars: 0, progress: 1, done: true });
    expect(compareTyping('', '')).toMatchObject({ progress: 1, done: true });
  });
});