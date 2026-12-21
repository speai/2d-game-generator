import { describe, expect, it } from 'vitest';
import {
  createStateQuizMath,
  dispatchQuizMath,
  normalizeConfigQuizMath,
  QUIZ_MATH_BASE,
  QUIZ_MATH_TOTAL,
  type StateQuizMath,
} from '../src/index';

function typeAnswer(state: StateQuizMath, answer: number): StateQuizMath {
  let s = state;
  for (const ch of String(answer)) s = dispatchQuizMath(s, { type: 'digit', digit: ch }).state;
  return s;
}

describe('kernel-quiz-math', () => {
  it('normalizes config with safe defaults', () => {
    expect(normalizeConfigQuizMath(undefined)).toEqual({ difficulty: 'normal', time: 60 });
    expect(normalizeConfigQuizMath({ difficulty: 'easy', time: 90 })).toEqual({ difficulty: 'easy', time: 90 });
    expect(normalizeConfigQuizMath({ difficulty: 'insane', time: '42' })).toEqual({ difficulty: 'normal', time: 60 });
  });

  it('boots with ten-question run status and seeded first question', () => {
    const a = createStateQuizMath(1234, { difficulty: 'easy', time: 90 });
    const b = createStateQuizMath(1234, { difficulty: 'easy', time: 90 });
    expect(a.question).toEqual(b.question);
    expect(a).toMatchObject({
      difficulty: 'easy',
      time: 90,
      total: 10,
      index: 0,
      typed: '',
      score: 0,
      streak: 0,
      bestStreak: 0,
      correct: 0,
      wrong: 0,
      totalMs: 90000,
      elapsedMs: 0,
      remainingMs: 90000,
      status: 'playing',
      endedReason: '',
      lastEvent: '',
      lastCorrect: null,
      lastAnswer: null,
    });
  });

  it('accepts digits with leading-zero guard and deletes with back', () => {
    let s = createStateQuizMath(5, { difficulty: 'normal', time: 60 });
    s = dispatchQuizMath(s, { type: 'digit', digit: 'x' }).state;
    expect(s.typed).toBe('');
    s = dispatchQuizMath(s, { type: 'digit', digit: '0' }).state;
    s = dispatchQuizMath(s, { type: 'digit', digit: '0' }).state;
    expect(s.typed).toBe('0');
    s = dispatchQuizMath(s, { type: 'digit', digit: '7' }).state;
    expect(s.typed).toBe('7');
    s = dispatchQuizMath(s, { type: 'digit', digit: '2' }).state;
    expect(s.typed).toBe('72');
    s = dispatchQuizMath(s, { type: 'digit', digit: '3' }).state;
    s = dispatchQuizMath(s, { type: 'digit', digit: '4' }).state;
    s = dispatchQuizMath(s, { type: 'digit', digit: '5' }).state;
    expect(s.typed).toBe('7234');
    s = dispatchQuizMath(s, { type: 'back' }).state;
    expect(s.typed).toBe('723');
    expect(s.lastEvent).toBe('input');
    const empty = dispatchQuizMath(createStateQuizMath(5, {}), { type: 'back' });
    expect(empty.state.typed).toBe('');
    expect(empty.events).toEqual([]);
  });

  it('scores correct answers with a capped streak multiplier and advances questions', () => {
    let s = createStateQuizMath(77, { difficulty: 'hard', time: 60 });
    const first = s.question;
    s = typeAnswer(s, first.answer);
    const res = dispatchQuizMath(s, { type: 'submit' });
    s = res.state;
    expect(res.events).toEqual(['correct']);
    expect(s).toMatchObject({
      index: 1,
      typed: '',
      score: QUIZ_MATH_BASE.hard,
      streak: 1,
      bestStreak: 1,
      correct: 1,
      wrong: 0,
      lastEvent: 'correct',
      lastInput: String(first.answer),
      lastCorrect: true,
      lastAnswer: first.answer,
      lastPoints: 20,
      status: 'playing',
    });
    expect(s.question).not.toEqual(first);
  });

  it('resets the streak on a wrong answer without scoring', () => {
    let s = createStateQuizMath(11, { difficulty: 'normal', time: 60 });
    s = typeAnswer(s, s.question.answer);
    s = dispatchQuizMath(s, { type: 'submit' }).state;
    const wrongAnswer = s.question.answer + 1;
    s = typeAnswer(s, wrongAnswer);
    const res = dispatchQuizMath(s, { type: 'submit' });
    s = res.state;
    expect(res.events).toEqual(['wrong']);
    expect(s).toMatchObject({
      index: 2,
      streak: 0,
      bestStreak: 1,
      correct: 1,
      wrong: 1,
      lastEvent: 'wrong',
      lastCorrect: false,
      lastPoints: 0,
      score: QUIZ_MATH_BASE.normal,
    });
  });

  it('finishes after ten questions with exact streak-summed score', () => {
    let s = createStateQuizMath(2026, { difficulty: 'easy', time: 60 });
    let expected = 0;
    for (let i = 0; i < QUIZ_MATH_TOTAL; i++) {
      s = typeAnswer(s, s.question.answer);
      const res = dispatchQuizMath(s, { type: 'submit' });
      s = res.state;
      expected += Math.round(QUIZ_MATH_BASE.easy * Math.min(3, 1 + i * 0.1));
      if (i < QUIZ_MATH_TOTAL - 1) expect(res.events).toEqual(['correct']);
      else expect(res.events).toEqual(['correct', 'done']);
    }
    expect(s).toMatchObject({
      status: 'done',
      endedReason: 'complete',
      index: 10,
      correct: 10,
      wrong: 0,
      streak: 10,
      bestStreak: 10,
      score: expected,
      typed: '',
      lastEvent: 'correct',
    });
    // 10 + 11 + 12 + 13 + 14 + 15 + 16 + 17 + 18 + 19 = 145
    expect(expected).toBe(145);
    const after = dispatchQuizMath(s, { type: 'digit', digit: '1' });
    expect(after.state.typed).toBe('');
    expect(after.events).toEqual([]);
    const sub = dispatchQuizMath(s, { type: 'submit' });
    expect(sub.state.index).toBe(10);
  });

  it('ends at the time limit with timeout event and ignores further ticks', () => {
    let s = createStateQuizMath(9, { difficulty: 'normal', time: 60 });
    s = dispatchQuizMath(s, { type: 'tick', ms: 1500 }).state;
    expect(s.elapsedMs).toBe(1500);
    expect(s.remainingMs).toBe(58500);
    const near = dispatchQuizMath(s, { type: 'tick', ms: 58000 }).state;
    expect(near.remainingMs).toBe(500);
    const over = dispatchQuizMath(near, { type: 'tick', ms: 900 });
    expect(over.events).toEqual(['timeout', 'done']);
    expect(over.state).toMatchObject({
      status: 'done',
      endedReason: 'time',
      remainingMs: 0,
      elapsedMs: 60000,
      lastEvent: 'timeout',
      typed: '',
    });
    const again = dispatchQuizMath(over.state, { type: 'tick', ms: 100 });
    expect(again.state.elapsedMs).toBe(60000);
    expect(again.events).toEqual([]);
  });

  it('reset restores the same seeded run and clears scores', () => {
    let s = createStateQuizMath(31, { difficulty: 'hard', time: 90 });
    const q0 = s.question;
    s = typeAnswer(s, q0.answer);
    s = dispatchQuizMath(s, { type: 'submit' }).state;
    const r = dispatchQuizMath(s, { type: 'reset' });
    expect(r.events).toEqual(['reset']);
    expect(r.state.question).toEqual(q0);
    expect(r.state).toMatchObject({ index: 0, score: 0, streak: 0, correct: 0, wrong: 0, elapsedMs: 0, status: 'playing', lastEvent: 'reset' });
  });
});