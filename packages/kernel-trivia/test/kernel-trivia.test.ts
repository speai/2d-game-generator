import { describe, expect, it } from 'vitest';
import {
  KERNEL_ID,
  TRIVIA_BANKS,
  bankQuestions,
  kernelTrivia,
  normalizeConfigTrivia,
  questionById,
  scoreForAnswer,
  type CommandTrivia,
  type StateTrivia,
  type TriviaBank,
} from '../src/index';

const BANKS: TriviaBank[] = ['starter', 'classic', 'master'];

function play(state: StateTrivia, cmds: CommandTrivia[]): StateTrivia {
  let s = state;
  for (const cmd of cmds) s = kernelTrivia.dispatch(s, cmd).state;
  return s;
}

describe('trivia question bank', () => {
  it('ships three banks of 20 well-formed questions each', () => {
    for (const bank of BANKS) {
      const list = bankQuestions(bank);
      expect(list.length).toBe(20);
      const ids = new Set<string>();
      for (const q of list) {
        expect(ids.has(q.id)).toBe(false);
        ids.add(q.id);
        expect(q.q.length).toBeGreaterThan(4);
        expect(q.options.length).toBe(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThanOrEqual(3);
        expect(q.explain.length).toBeGreaterThan(4);
      }
    }
    expect(new Set(Object.values(TRIVIA_BANKS).flat().map((q) => q.id)).size).toBe(60);
  });

  it('resolves every question id', () => {
    for (const bank of BANKS) {
      for (const q of bankQuestions(bank)) expect(questionById(q.id)).toBe(q);
    }
    expect(() => questionById('nope')).toThrow();
  });

  it('answer key distribution is not trivially skewed', () => {
    for (const bank of BANKS) {
      const counts = [0, 0, 0, 0];
      for (const q of bankQuestions(bank)) counts[q.answer]++;
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(6);
    }
  });
});

describe('normalizeConfigTrivia', () => {
  it('defaults to starter / 10 / classic', () => {
    expect(normalizeConfigTrivia()).toEqual({ bank: 'starter', count: 10, mode: 'classic' });
    expect(normalizeConfigTrivia({ bank: 'nope' as unknown as TriviaBank })).toEqual({ bank: 'starter', count: 10, mode: 'classic' });
  });

  it('snaps counts to 10 / 15 / 20 and clamps to the bank size', () => {
    expect(normalizeConfigTrivia({ count: 14 }).count).toBe(10);
    expect(normalizeConfigTrivia({ count: 15 }).count).toBe(15);
    expect(normalizeConfigTrivia({ count: 18 }).count).toBe(15);
    expect(normalizeConfigTrivia({ count: 20 }).count).toBe(20);
    expect(normalizeConfigTrivia({ count: 999 }).count).toBe(20);
    expect(normalizeConfigTrivia({ count: 16, bank: 'master' }).count).toBe(15);
  });
});

describe('scoreForAnswer', () => {
  it('classic mode is a flat 10 points, streak mode ramps by +2 up to +10', () => {
    expect(scoreForAnswer('classic', 0, true)).toBe(10);
    expect(scoreForAnswer('classic', 9, true)).toBe(10);
    expect(scoreForAnswer('classic', 3, false)).toBe(0);
    expect(scoreForAnswer('streak', 0, true)).toBe(10);
    expect(scoreForAnswer('streak', 1, true)).toBe(12);
    expect(scoreForAnswer('streak', 5, true)).toBe(20);
    expect(scoreForAnswer('streak', 12, true)).toBe(20);
    expect(scoreForAnswer('streak', 4, false)).toBe(0);
  });
});

describe('kernelTrivia dealing', () => {
  it('deals deterministic decks with shuffled options and valid answer positions', () => {
    const a = kernelTrivia.createInitialState(101, { bank: 'classic', count: 15, mode: 'classic' });
    const b = kernelTrivia.createInitialState(101, { bank: 'classic', count: 15, mode: 'classic' });
    expect(a.deck).toEqual(b.deck);
    expect(a.deck.length).toBe(15);
    expect(new Set(a.deck.map((d) => d.qid)).size).toBe(15);
    for (const item of a.deck) {
      const q = questionById(item.qid);
      expect([...item.options].sort()).toEqual([0, 1, 2, 3]);
      expect(q.options[item.options[item.answer] as number]).toBe(q.options[q.answer]);
    }
    const c = kernelTrivia.createInitialState(202, { bank: 'classic', count: 15 });
    expect(c.deck.map((d) => d.qid)).not.toEqual(a.deck.map((d) => d.qid));
  });

  it('different banks never share question ids', () => {
    const ids = new Set<string>();
    for (const bank of BANKS) {
      const s = kernelTrivia.createInitialState(303, { bank, count: 20 });
      for (const d of s.deck) {
        expect(ids.has(d.qid)).toBe(false);
        ids.add(d.qid);
        expect(d.qid.startsWith(bank[0] as string)).toBe(true);
      }
    }
  });
});

describe('kernelTrivia flow', () => {
  it('answers, advances and finishes a 10-question classic round', () => {
    let s = kernelTrivia.createInitialState(404, { bank: 'starter', count: 10, mode: 'classic' });
    expect(kernelTrivia.isTerminal(s)).toBe(false);
    expect(kernelTrivia.id).toBe(KERNEL_ID);
    for (let i = 0; i < 10; i++) {
      const item = s.deck[s.index] as StateTrivia['deck'][number];
      const res = kernelTrivia.dispatch(s, { type: 'answer', choice: item.answer });
      const ev = res.events[0];
      expect(ev?.type).toBe('answer');
      if (ev?.type === 'answer') {
        expect(ev.correct).toBe(true);
        expect(ev.gained).toBe(10);
        expect(ev.streak).toBe(i + 1);
        expect(ev.answerPos).toBe(item.answer);
        expect(ev.explain).toBe(questionById(item.qid).explain);
      }
      s = res.state;
      expect(s.picked).toBe(item.answer);
      expect(s.status).toBe('playing');
      const next = kernelTrivia.dispatch(s, { type: 'next' });
      s = next.state;
      if (i < 9) {
        expect(next.events[0]?.type).toBe('next');
        expect(s.index).toBe(i + 1);
        expect(s.picked).toBe(-1);
      } else {
        const fin = next.events[0];
        expect(fin?.type).toBe('finish');
        if (fin?.type === 'finish') expect(fin).toEqual({ type: 'finish', score: 100, correct: 10, total: 10 });
        expect(kernelTrivia.isTerminal(s)).toBe(true);
      }
    }
    expect(kernelTrivia.score(s)).toBe(100);
    expect(s.correctCount).toBe(10);
    expect(s.bestStreak).toBe(10);
  });

  it('streak mode rewards consecutive correct answers and resets on a miss', () => {
    let s = kernelTrivia.createInitialState(505, { bank: 'classic', count: 10, mode: 'streak' });
    const expected = [10, 12, 14, 16, 18, 20, 20];
    for (let i = 0; i < 7; i++) {
      const item = s.deck[s.index] as StateTrivia['deck'][number];
      const res = kernelTrivia.dispatch(s, { type: 'answer', choice: item.answer });
      const ev = res.events[0];
      if (ev?.type === 'answer') expect(ev.gained).toBe(expected[i]);
      s = kernelTrivia.dispatch(res.state, { type: 'next' }).state;
    }
    const wrongChoice = ((s.deck[s.index] as StateTrivia['deck'][number]).answer + 1) % 4;
    const miss = kernelTrivia.dispatch(s, { type: 'answer', choice: wrongChoice });
    const missEv = miss.events[0];
    expect(missEv?.type).toBe('answer');
    if (missEv?.type === 'answer') {
      expect(missEv.correct).toBe(false);
      expect(missEv.gained).toBe(0);
      expect(missEv.streak).toBe(0);
    }
    s = miss.state;
    expect(s.score).toBe(expected.reduce((a, b) => a + b, 0));
    expect(s.streak).toBe(0);
    expect(s.bestStreak).toBe(7);
    expect(s.correctCount).toBe(7);
    s = kernelTrivia.dispatch(s, { type: 'next' }).state;
    const item = s.deck[s.index] as StateTrivia['deck'][number];
    const again = kernelTrivia.dispatch(s, { type: 'answer', choice: item.answer });
    const againEv = again.events[0];
    if (againEv?.type === 'answer') expect(againEv.gained).toBe(10);
  });

  it('rejects invalid commands without changing state', () => {
    const s = kernelTrivia.createInitialState(606, { bank: 'master', count: 10 });
    const notAnswered = kernelTrivia.dispatch(s, { type: 'next' });
    expect(notAnswered.events[0]).toEqual({ type: 'invalid', reason: 'not-answered' });
    expect(notAnswered.state).toBe(s);

    const outOfRange = kernelTrivia.dispatch(s, { type: 'answer', choice: 4 });
    expect(outOfRange.events[0]).toEqual({ type: 'invalid', reason: 'range' });
    const negative = kernelTrivia.dispatch(s, { type: 'answer', choice: -1 });
    expect(negative.events[0]).toEqual({ type: 'invalid', reason: 'range' });
    const fraction = kernelTrivia.dispatch(s, { type: 'answer', choice: 1.5 });
    expect(fraction.events[0]).toEqual({ type: 'invalid', reason: 'range' });

    const answered = kernelTrivia.dispatch(s, { type: 'answer', choice: 0 }).state;
    const twice = kernelTrivia.dispatch(answered, { type: 'answer', choice: 1 });
    expect(twice.events[0]).toEqual({ type: 'invalid', reason: 'answered' });
    expect(twice.state).toBe(answered);
  });

  it('rejects commands after the round has finished', () => {
    let s = kernelTrivia.createInitialState(707, { bank: 'starter', count: 10 });
    for (let i = 0; i < 10; i++) {
      s = kernelTrivia.dispatch(s, { type: 'answer', choice: 0 }).state;
      s = kernelTrivia.dispatch(s, { type: 'next' }).state;
    }
    expect(s.status).toBe('finished');
    const late = kernelTrivia.dispatch(s, { type: 'next' });
    expect(late.events[0]).toEqual({ type: 'invalid', reason: 'finished' });
    expect(late.state).toBe(s);
    const lateAnswer = kernelTrivia.dispatch(s, { type: 'answer', choice: 0 });
    expect(lateAnswer.events[0]).toEqual({ type: 'invalid', reason: 'finished' });
  });

  it('checksum is stable for identical seeds and changes after answering', () => {
    const a = kernelTrivia.createInitialState(808, { bank: 'classic', count: 10 });
    const b = kernelTrivia.createInitialState(808, { bank: 'classic', count: 10 });
    expect(kernelTrivia.checksum(a)).toBe(kernelTrivia.checksum(b));
    const c = play(a, [{ type: 'answer', choice: 0 }]);
    expect(kernelTrivia.checksum(c)).not.toBe(kernelTrivia.checksum(a));
    const d = kernelTrivia.createInitialState(909, { bank: 'classic', count: 10 });
    expect(kernelTrivia.checksum(d)).not.toBe(kernelTrivia.checksum(a));
  });
});