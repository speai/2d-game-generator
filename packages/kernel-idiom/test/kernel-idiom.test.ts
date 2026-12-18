import { describe, expect, it } from 'vitest';
import {
  ALL_IDIOMS,
  IDIOM_BANKS,
  IDIOM_BANK_IDS,
  kernelIdiom,
  normalizeConfigIdiom,
} from '../src';

describe('kernel-idiom: banks & config', () => {
  it('ships three banks of 20 unique idioms with meanings', () => {
    expect(IDIOM_BANK_IDS).toEqual(['starter', 'classic', 'master']);
    const all = new Set<string>();
    for (const id of IDIOM_BANK_IDS) {
      expect(IDIOM_BANKS[id].length).toBe(20);
      for (const entry of IDIOM_BANKS[id]) {
        expect(entry.idiom.length).toBeGreaterThanOrEqual(4);
        expect(entry.meaning.length).toBeGreaterThan(5);
        expect(all.has(entry.idiom)).toBe(false);
        all.add(entry.idiom);
      }
    }
    expect(ALL_IDIOMS.length).toBe(60);
  });

  it('normalizes config: bank, count and hint flag', () => {
    expect(normalizeConfigIdiom(undefined)).toEqual({ bank: 'starter', count: 10, hint: false });
    expect(normalizeConfigIdiom({ bank: 'master', count: 15, hint: true })).toEqual({ bank: 'master', count: 15, hint: true });
    expect(normalizeConfigIdiom({ bank: 'x' as never, count: 999, hint: 'yes' as never })).toEqual({ bank: 'starter', count: 10, hint: false });
    expect(normalizeConfigIdiom({ count: 20 })).toEqual({ bank: 'starter', count: 20, hint: false });
  });

  it('creates a quiz with the requested number of questions', () => {
    const s = kernelIdiom.createInitialState(1, { bank: 'classic', count: 15 });
    expect(s.questions.length).toBe(15);
    expect(s.count).toBe(15);
    expect(s.index).toBe(0);
    expect(s.picked).toBe(-1);
    expect(s.status).toBe('playing');
    expect(s.hintEnabled).toBe(false);
  });

  it('every question has 4 unique options containing the answer', () => {
    const s = kernelIdiom.createInitialState(9, { count: 20 });
    for (const q of s.questions) {
      expect(q.options.length).toBe(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options[q.answer]).toBe(q.idiom);
      expect(q.meaning.length).toBeGreaterThan(0);
    }
  });

  it('is deterministic per seed and varies across seeds', () => {
    const a = kernelIdiom.createInitialState(5, { count: 10 });
    const b = kernelIdiom.createInitialState(5, { count: 10 });
    const c = kernelIdiom.createInitialState(6, { count: 10 });
    expect(a).toEqual(b);
    expect(a.questions).not.toEqual(c.questions);
  });

  it('builds a first-character hint of the same length', () => {
    const s = kernelIdiom.createInitialState(3, { count: 5 });
    for (const q of s.questions) {
      expect(Array.from(q.hint).length).toBe(Array.from(q.idiom).length);
      expect(q.hint.startsWith(Array.from(q.idiom)[0] as string)).toBe(true);
    }
  });
});

describe('kernel-idiom: answering flow', () => {
  it('a correct answer updates picked, correct count, streak and results', () => {
    const s = kernelIdiom.createInitialState(2, { count: 10 });
    const q = s.questions[0];
    const res = kernelIdiom.dispatch(s, { type: 'answer', option: q.answer });
    expect(res.events).toEqual([{ type: 'answer', index: 0, option: q.answer, correct: true, correctIndex: q.answer }]);
    expect(res.state.picked).toBe(q.answer);
    expect(res.state.correct).toBe(1);
    expect(res.state.streak).toBe(1);
    expect(res.state.bestStreak).toBe(1);
    expect(res.state.results).toEqual([true]);
  });

  it('a wrong answer breaks the streak but records the result', () => {
    const s = kernelIdiom.createInitialState(2, { count: 10 });
    const q = s.questions[0];
    const wrong = (q.answer + 1) % 4;
    const res = kernelIdiom.dispatch(s, { type: 'answer', option: wrong });
    expect(res.events[0]).toMatchObject({ type: 'answer', correct: false });
    expect(res.state.correct).toBe(0);
    expect(res.state.streak).toBe(0);
    expect(res.state.results).toEqual([false]);
  });

  it('tracks bestStreak across a run and resets current streak on a miss', () => {
    let s = kernelIdiom.createInitialState(8, { count: 5 });
    const answers = [true, true, false, true];
    for (let i = 0; i < answers.length; i++) {
      const q = s.questions[i];
      const option = answers[i] ? q.answer : (q.answer + 1) % 4;
      s = kernelIdiom.dispatch(s, { type: 'answer', option }).state;
      if (i < answers.length - 1) s = kernelIdiom.dispatch(s, { type: 'next' }).state;
    }
    expect(s.correct).toBe(3);
    expect(s.streak).toBe(1);
    expect(s.bestStreak).toBe(2);
    expect(s.results).toEqual([true, true, false, true]);
  });

  it('rejects double answers, out-of-range options and next before answering', () => {
    const s = kernelIdiom.createInitialState(2, { count: 5 });
    const q = s.questions[0];
    expect(kernelIdiom.dispatch(s, { type: 'next' }).events).toEqual([{ type: 'invalid' }]);
    expect(kernelIdiom.dispatch(s, { type: 'answer', option: 9 }).events).toEqual([{ type: 'invalid' }]);
    expect(kernelIdiom.dispatch(s, { type: 'answer', option: -1 }).events).toEqual([{ type: 'invalid' }]);
    const answered = kernelIdiom.dispatch(s, { type: 'answer', option: q.answer }).state;
    expect(kernelIdiom.dispatch(answered, { type: 'answer', option: q.answer }).events).toEqual([{ type: 'invalid' }]);
  });

  it('next advances the index, clears picked, and the last next finishes the round', () => {
    let s = kernelIdiom.createInitialState(4, { count: 5 });
    const firstQ = s.questions[0];
    s = kernelIdiom.dispatch(s, { type: 'answer', option: firstQ.answer }).state;
    const moved = kernelIdiom.dispatch(s, { type: 'next' });
    expect(moved.events).toEqual([{ type: 'next', index: 1 }]);
    expect(moved.state.index).toBe(1);
    expect(moved.state.picked).toBe(-1);

    let cur = moved.state;
    for (let i = 1; i < 5; i++) {
      const q = cur.questions[i];
      cur = kernelIdiom.dispatch(cur, { type: 'answer', option: i === 2 ? (q.answer + 1) % 4 : q.answer }).state;
      const res = kernelIdiom.dispatch(cur, { type: 'next' });
      if (i === 4) {
        expect(res.state.status).toBe('finished');
        expect(res.events).toEqual([{ type: 'finish', correct: 4, total: 5, bestStreak: 2 }]);
      } else {
        cur = res.state;
      }
    }
  });

  it('ignores commands after the round finished', () => {
    let s = kernelIdiom.createInitialState(6, { count: 5 });
    for (let i = 0; i < 5; i++) {
      const q = s.questions[i];
      s = kernelIdiom.dispatch(s, { type: 'answer', option: q.answer }).state;
      s = kernelIdiom.dispatch(s, { type: 'next' }).state;
    }
    expect(s.status).toBe('finished');
    expect(kernelIdiom.dispatch(s, { type: 'answer', option: 0 }).events).toEqual([{ type: 'invalid' }]);
    expect(kernelIdiom.dispatch(s, { type: 'next' }).events).toEqual([{ type: 'invalid' }]);
  });

  it('state round-trips through JSON', () => {
    const s = kernelIdiom.createInitialState(7, { bank: 'master', count: 10, hint: true });
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});