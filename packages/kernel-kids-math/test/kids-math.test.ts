import { describe, expect, it } from 'vitest';
import {
  KIDS_MATH_TOTAL,
  buildKidsMathRound,
  createStateKidsMath,
  currentKidsMathQuestion,
  dispatchKidsMath,
  kidsMathPoints,
  kidsMathSignature,
  normalizeConfigKidsMath,
  type KidsMathAge,
  type KidsMathQuestion,
} from '../src/index';

function numeric(q: KidsMathQuestion): number[] {
  return q.options.map((o) => Number(o));
}

describe('kernel-kids-math', () => {
  it('normalizes the age band with a 3-4 default', () => {
    expect(normalizeConfigKidsMath(undefined)).toEqual({ age: '3' });
    expect(normalizeConfigKidsMath({ age: '5' })).toEqual({ age: '5' });
    expect(normalizeConfigKidsMath({ age: '7' })).toEqual({ age: '7' });
    expect(normalizeConfigKidsMath({ age: '9' })).toEqual({ age: '3' });
  });

  it('builds ten well-formed questions for every age band', () => {
    for (const age of ['3', '5', '7'] as KidsMathAge[]) {
      const round = buildKidsMathRound(age, 20261222);
      expect(round).toHaveLength(KIDS_MATH_TOTAL);
      expect(round.map((q) => q.id)).toEqual(['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8', 'q9', 'q10']);
      for (const q of round) {
        expect(q.prompt.length).toBeGreaterThan(0);
        expect(q.stem.length).toBeGreaterThan(0);
        expect(q.explain.length).toBeGreaterThan(0);
        expect([2, 4]).toContain(q.options.length);
        expect(new Set(q.options).size).toBe(q.options.length);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThan(q.options.length);
        if (q.kind === 'compare') {
          expect(q.options).toEqual(['左边', '右边']);
          expect(q.visual?.right).toBeGreaterThan(0);
        } else {
          expect(q.options).toHaveLength(4);
          for (const v of numeric(q)) {
            expect(Number.isInteger(v)).toBe(true);
            expect(v).toBeGreaterThanOrEqual(0);
          }
        }
      }
    }
  });

  it('keeps the 3-4 band to counting and comparing within 5', () => {
    const round = buildKidsMathRound('3', 7);
    expect(round.every((q) => q.kind === 'count' || q.kind === 'compare')).toBe(true);
    expect(round.filter((q) => q.kind === 'count')).toHaveLength(6);
    expect(round.filter((q) => q.kind === 'compare')).toHaveLength(4);
    for (const q of round) {
      if (q.kind === 'count') {
        const n = q.visual?.left ?? 0;
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(5);
        expect(q.visual?.right).toBe(0);
        expect(Number(q.options[q.answer])).toBe(n);
        for (const v of numeric(q)) {
          expect(v).toBeGreaterThanOrEqual(1);
          expect(v).toBeLessThanOrEqual(8);
        }
        expect(q.stem).toBe('一共有几个？');
        expect(q.prompt).toMatch(/^数一数，有几个(星星|苹果|爱心|圆点)？$/);
      } else {
        const left = q.visual?.left ?? 0;
        const right = q.visual?.right ?? 0;
        expect(left).toBeGreaterThanOrEqual(1);
        expect(right).toBeGreaterThanOrEqual(1);
        expect(left).toBeLessThanOrEqual(5);
        expect(right).toBeLessThanOrEqual(5);
        expect(left).not.toBe(right);
        expect(q.answer).toBe(left > right ? 0 : 1);
        expect(q.stem).toBe(`左边 ${left} 个 · 右边 ${right} 个`);
      }
    }
  });

  it('keeps the 5-6 band to sums up to 10, subtraction within 10 and comparing up to 10', () => {
    const round = buildKidsMathRound('5', 88);
    const kinds = round.map((q) => q.kind);
    expect(kinds.filter((k) => k === 'add')).toHaveLength(4);
    expect(kinds.filter((k) => k === 'sub')).toHaveLength(3);
    expect(kinds.filter((k) => k === 'compare')).toHaveLength(2);
    expect(kinds.filter((k) => k === 'count')).toHaveLength(1);
    for (const q of round) {
      if (q.kind === 'add') {
        const m = /^(\d+) \+ (\d+) = \?$/.exec(q.stem);
        expect(m).not.toBeNull();
        const a = Number(m?.[1]);
        const b = Number(m?.[2]);
        expect(a).toBeGreaterThanOrEqual(1);
        expect(b).toBeGreaterThanOrEqual(1);
        expect(a + b).toBeLessThanOrEqual(10);
        expect(Number(q.options[q.answer])).toBe(a + b);
        expect(q.explain).toBe(`${a} + ${b} = ${a + b}。`);
      } else if (q.kind === 'sub') {
        const m = /^(\d+) − (\d+) = \?$/.exec(q.stem);
        expect(m).not.toBeNull();
        const a = Number(m?.[1]);
        const b = Number(m?.[2]);
        expect(a).toBeLessThanOrEqual(10);
        expect(b).toBeGreaterThanOrEqual(1);
        expect(b).toBeLessThan(a);
        expect(Number(q.options[q.answer])).toBe(a - b);
      } else if (q.kind === 'compare') {
        const left = q.visual?.left ?? 0;
        const right = q.visual?.right ?? 0;
        expect(Math.max(left, right)).toBeLessThanOrEqual(10);
        expect(Math.max(left, right)).toBeGreaterThanOrEqual(5);
        expect(q.answer).toBe(left > right ? 0 : 1);
      } else {
        const n = q.visual?.left ?? 0;
        expect(n).toBeGreaterThanOrEqual(5);
        expect(n).toBeLessThanOrEqual(10);
        expect(Number(q.options[q.answer])).toBe(n);
      }
    }
  });

  it('keeps the 7-8 band to carrying addition, borrowing subtraction, times tables and missing numbers', () => {
    for (const seed of [1, 2026, 99991]) {
      const round = buildKidsMathRound('7', seed);
      const kinds = round.map((q) => q.kind);
      expect(kinds.filter((k) => k === 'add')).toHaveLength(3);
      expect(kinds.filter((k) => k === 'sub')).toHaveLength(2);
      expect(kinds.filter((k) => k === 'mul')).toHaveLength(3);
      expect(kinds.filter((k) => k === 'missing')).toHaveLength(2);
      for (const q of round) {
        if (q.kind === 'add') {
          const m = /^(\d+) \+ (\d+) = \?$/.exec(q.stem);
          const a = Number(m?.[1]);
          const b = Number(m?.[2]);
          expect(a + b).toBeGreaterThanOrEqual(11);
          expect(a + b).toBeLessThanOrEqual(20);
          expect(Number(q.options[q.answer])).toBe(a + b);
        } else if (q.kind === 'sub') {
          const m = /^(\d+) − (\d+) = \?$/.exec(q.stem);
          const a = Number(m?.[1]);
          const b = Number(m?.[2]);
          expect(a).toBeGreaterThanOrEqual(11);
          expect(a).toBeLessThanOrEqual(20);
          expect(b).toBeGreaterThanOrEqual(1);
          expect(b).toBeLessThanOrEqual(9);
          expect(a % 10).toBeLessThan(b);
          expect(Number(q.options[q.answer])).toBe(a - b);
        } else if (q.kind === 'mul') {
          const m = /^(\d+) × (\d+) = \?$/.exec(q.stem);
          const a = Number(m?.[1]);
          const b = Number(m?.[2]);
          expect(a).toBeGreaterThanOrEqual(2);
          expect(a).toBeLessThanOrEqual(9);
          expect(b).toBeGreaterThanOrEqual(2);
          expect(b).toBeLessThanOrEqual(9);
          expect(Number(q.options[q.answer])).toBe(a * b);
        } else {
          expect(q.kind).toBe('missing');
          expect(q.stem).toContain('□');
          expect(q.stem).toContain('=');
          const m = /^□ ([+×]) (\d+) = (\d+)$/.exec(q.stem) ?? /^(\d+) ([+×]) □ = (\d+)$/.exec(q.stem);
          expect(m).not.toBeNull();
          const parts = m as RegExpExecArray;
          const isFirst = parts[1] === '□' || parts[0].startsWith('□');
          const op = isFirst ? parts[1] : parts[2];
          const shown = Number(isFirst ? parts[2] : parts[1]);
          const total = Number(isFirst ? parts[3] : parts[3]);
          const expected = op === '+' ? total - shown : total / shown;
          expect(Number.isInteger(expected)).toBe(true);
          expect(Number(q.options[q.answer])).toBe(expected);
          expect(q.explain).toContain(`□ = ${expected}`);
        }
        if (q.kind === 'add' || q.kind === 'sub' || q.kind === 'mul' || q.kind === 'missing') {
          for (const v of numeric(q)) {
            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThanOrEqual(90);
          }
        }
      }
    }
  });

  it('is deterministic per age and seed and varies with the seed', () => {
    expect(JSON.stringify(buildKidsMathRound('7', 4242))).toBe(JSON.stringify(buildKidsMathRound('7', 4242)));
    expect(JSON.stringify(buildKidsMathRound('7', 4242))).not.toBe(JSON.stringify(buildKidsMathRound('7', 4243)));
    expect(JSON.stringify(buildKidsMathRound('5', 4242))).not.toBe(JSON.stringify(buildKidsMathRound('7', 4242)));
  });

  it('starts an empty round with defaults and exposes the current question', () => {
    const s = createStateKidsMath();
    expect(s.age).toBe('3');
    expect(s.total).toBe(KIDS_MATH_TOTAL);
    expect(s.questions).toHaveLength(KIDS_MATH_TOTAL);
    expect(s.index).toBe(0);
    expect(s.answered).toBe(false);
    expect(s.picked).toBe(-1);
    expect(s.score).toBe(0);
    expect(s.status).toBe('playing');
    expect(s.lastEvent).toBe('');
    expect(s.endedReason).toBe('');
    expect(currentKidsMathQuestion(s)?.id).toBe('q1');
    expect(kidsMathSignature(s)).toBe(`3:${s.seed}`);
    expect(kidsMathSignature(createStateKidsMath({ age: '7' }, 99))).toBe('7:99');
  });

  it('scores a correct first answer 10 and the second straight answer 11', () => {
    let s = createStateKidsMath({ age: '5' }, 555);
    const q1 = currentKidsMathQuestion(s) as KidsMathQuestion;
    const r1 = dispatchKidsMath(s, { type: 'pick', index: q1.answer });
    expect(r1.events).toEqual(['pick-correct']);
    s = r1.state;
    expect(s.answered).toBe(true);
    expect(s.picked).toBe(q1.answer);
    expect(s.correct).toBe(1);
    expect(s.streak).toBe(1);
    expect(s.bestStreak).toBe(1);
    expect(s.score).toBe(10);
    expect(s.lastEvent).toBe('pick-correct');
    expect(s.lastPoints).toBe(10);
    expect(s.lastCorrect).toBe(true);
    expect(s.lastPicked).toBe(q1.answer);
    expect(s.lastAnswer).toBe(q1.answer);
    // Second pick in the same question is ignored.
    const again = dispatchKidsMath(s, { type: 'pick', index: (q1.answer + 1) % q1.options.length });
    expect(again.state).toBe(s);
    expect(again.events).toEqual([]);
    // Advance and answer correctly again -> 11 points with the streak bonus.
    const n1 = dispatchKidsMath(s, { type: 'next' });
    expect(n1.events).toEqual(['next']);
    expect(n1.state.index).toBe(1);
    expect(n1.state.answered).toBe(false);
    expect(n1.state.picked).toBe(-1);
    expect(n1.state.lastEvent).toBe('next');
    s = n1.state;
    const q2 = currentKidsMathQuestion(s) as KidsMathQuestion;
    const r2 = dispatchKidsMath(s, { type: 'pick', index: q2.answer });
    expect(r2.state.score).toBe(21);
    expect(r2.state.lastPoints).toBe(11);
    expect(r2.state.streak).toBe(2);
    expect(r2.state.bestStreak).toBe(2);
    expect(r2.events).toEqual(['pick-correct']);
  });

  it('marks a wrong answer, resets the streak, keeps the best streak and reveals the answer', () => {
    let s = createStateKidsMath({ age: '7' }, 20261222);
    const q1 = currentKidsMathQuestion(s) as KidsMathQuestion;
    s = dispatchKidsMath(s, { type: 'pick', index: q1.answer }).state;
    s = dispatchKidsMath(s, { type: 'next' }).state;
    const q2 = currentKidsMathQuestion(s) as KidsMathQuestion;
    const wrong = (q2.answer + 1) % q2.options.length;
    const res = dispatchKidsMath(s, { type: 'pick', index: wrong });
    expect(res.events).toEqual(['pick-wrong']);
    s = res.state;
    expect(s.answered).toBe(true);
    expect(s.wrong).toBe(1);
    expect(s.correct).toBe(1);
    expect(s.streak).toBe(0);
    expect(s.bestStreak).toBe(1);
    expect(s.score).toBe(10);
    expect(s.lastEvent).toBe('pick-wrong');
    expect(s.lastPoints).toBe(0);
    expect(s.lastCorrect).toBe(false);
    expect(s.lastPicked).toBe(wrong);
    expect(s.lastAnswer).toBe(q2.answer);
  });

  it('ignores invalid picks, early next presses and malformed actions', () => {
    const s = createStateKidsMath({ age: '3' }, 5);
    const q = currentKidsMathQuestion(s) as KidsMathQuestion;
    for (const idx of [-1, 99, 1.5]) {
      const res = dispatchKidsMath(s, { type: 'pick', index: idx });
      expect(res.state).toBe(s);
    }
    const early = dispatchKidsMath(s, { type: 'next' });
    expect(early.state).toBe(s);
    const noop = dispatchKidsMath(s, { type: 'tick', ms: 0 });
    expect(noop.state).toBe(s);
    const unknown = dispatchKidsMath(s, { type: 'jump' } as unknown as { type: 'next' });
    expect(unknown.state).toBe(s);
    expect(q.options.length).toBeGreaterThan(1);
  });

  it('completes the round after ten answers and freezes the final score', () => {
    let s = createStateKidsMath({ age: '7' }, 31415);
    for (let i = 0; i < KIDS_MATH_TOTAL; i += 1) {
      const q = currentKidsMathQuestion(s) as KidsMathQuestion;
      expect(q).not.toBeNull();
      s = dispatchKidsMath(s, { type: 'pick', index: q.answer }).state;
      const n = dispatchKidsMath(s, { type: 'next' });
      s = n.state;
      if (i < KIDS_MATH_TOTAL - 1) {
        expect(n.events).toEqual(['next']);
        expect(s.status).toBe('playing');
      } else {
        expect(n.events).toEqual(['done']);
      }
    }
    expect(s.status).toBe('done');
    expect(s.endedReason).toBe('complete');
    expect(s.index).toBe(KIDS_MATH_TOTAL);
    expect(s.answered).toBe(false);
    expect(s.picked).toBe(-1);
    expect(s.correct).toBe(10);
    expect(s.wrong).toBe(0);
    expect(s.bestStreak).toBe(10);
    expect(s.score).toBe(145); // 10 + 11 + ... + 19
    expect(s.lastEvent).toBe('done');
    expect(s.lastPoints).toBe(0);
    expect(s.lastCorrect).toBe(false);
    expect(currentKidsMathQuestion(s)).toBeNull();
    const afterPick = dispatchKidsMath(s, { type: 'pick', index: 0 });
    expect(afterPick.state).toBe(s);
    const afterNext = dispatchKidsMath(s, { type: 'next' });
    expect(afterNext.state).toBe(s);
    const afterTick = dispatchKidsMath(s, { type: 'tick', ms: 100 });
    expect(afterTick.state).toBe(s);
  });

  it('accumulates elapsed time, resets to the same questions and caps the combo at x2', () => {
    let s = createStateKidsMath({ age: '5' }, 6060);
    const first = currentKidsMathQuestion(s) as KidsMathQuestion;
    const questionsBefore = JSON.stringify(s.questions);
    s = dispatchKidsMath(s, { type: 'tick', ms: 250 }).state;
    s = dispatchKidsMath(s, { type: 'tick', ms: 750 }).state;
    expect(s.elapsedMs).toBe(1000);
    s = dispatchKidsMath(s, { type: 'pick', index: first.answer }).state;
    s = dispatchKidsMath(s, { type: 'next' }).state;
    expect(s.score).toBe(10);
    const res = dispatchKidsMath(s, { type: 'reset' });
    expect(res.events).toEqual(['reset']);
    expect(res.state.lastEvent).toBe('reset');
    expect(res.state.index).toBe(0);
    expect(res.state.correct).toBe(0);
    expect(res.state.score).toBe(0);
    expect(res.state.streak).toBe(0);
    expect(res.state.elapsedMs).toBe(0);
    expect(res.state.seed).toBe(6060);
    expect(JSON.stringify(res.state.questions)).toBe(questionsBefore);
    expect(kidsMathPoints(1)).toBe(10);
    expect(kidsMathPoints(2)).toBe(11);
    expect(kidsMathPoints(10)).toBe(19);
    expect(kidsMathPoints(11)).toBe(20);
    expect(kidsMathPoints(40)).toBe(20);
  });
});