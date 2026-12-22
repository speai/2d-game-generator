import { describe, expect, it } from 'vitest';
import { dailySeed } from '@games/level';
import {
  QUIZ_BASE_POINTS,
  QUIZ_MAX_POINTS,
  QUIZ_MAX_SCORE,
  QUIZ_OPTION_LABELS,
  QUIZ_PACKS,
  QUIZ_ROUND_SIZE,
  createStateQuizDaily,
  dispatchQuizDaily,
  normalizeConfigQuizDaily,
  quizAnswerIndex,
  quizCurrentQuestion,
  quizDailyQuestions,
  quizDailyScope,
  quizDailySignature,
  quizDailySummary,
  quizPointsFor,
  quizQuestionById,
  type QuizDailyEvent,
  type StateQuizDaily,
} from '../src/index';

function playRound(state: StateQuizDaily, decide: (q: NonNullable<ReturnType<typeof quizCurrentQuestion>>, index: number) => number) {
  let s = state;
  const events: QuizDailyEvent[] = [];
  for (let i = 0; i < QUIZ_ROUND_SIZE; i++) {
    const q = quizCurrentQuestion(s)!;
    const r = dispatchQuizDaily(s, { type: 'answer', choice: decide(q, i) });
    s = r.state;
    events.push(...r.events);
    if (!s.done) {
      const n = dispatchQuizDaily(s, { type: 'next' });
      s = n.state;
      events.push(...n.events);
    }
  }
  return { state: s, events };
}

describe('kernel-quiz-daily packs and daily draw', () => {
  it('normalizes packs with nature default and accepts life/world', () => {
    expect(normalizeConfigQuizDaily(undefined)).toEqual({ pack: 'nature' });
    expect(normalizeConfigQuizDaily({ pack: 'life' })).toEqual({ pack: 'life' });
    expect(normalizeConfigQuizDaily({ pack: 'world' })).toEqual({ pack: 'world' });
    expect(normalizeConfigQuizDaily({ pack: 'space' })).toEqual({ pack: 'nature' });
  });

  it('ships three original packs of twenty valid four-choice questions (60 total)', () => {
    const allIds = new Set<string>();
    const allTexts = new Set<string>();
    const answerPositions = [0, 0, 0, 0];
    let total = 0;
    for (const pack of ['nature', 'life', 'world'] as const) {
      const spec = QUIZ_PACKS[pack];
      expect(spec.id).toBe(pack);
      expect(spec.name.length).toBeGreaterThan(0);
      expect(spec.subtitle.length).toBeGreaterThan(0);
      expect(spec.questions).toHaveLength(20);
      for (const q of spec.questions) {
        total += 1;
        expect(q.id.startsWith(`${pack}-`)).toBe(true);
        expect(allIds.has(q.id)).toBe(false);
        allIds.add(q.id);
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.options.every((o) => typeof o === 'string' && o.length > 0)).toBe(true);
        expect(Number.isInteger(q.answer)).toBe(true);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThanOrEqual(3);
        expect(q.options[q.answer]).toBeTruthy();
        expect(q.explain.length).toBeGreaterThan(6);
        expect(q.fact.length).toBeGreaterThan(4);
        expect(q.q.length).toBeGreaterThan(4);
        expect(allTexts.has(q.q)).toBe(false);
        allTexts.add(q.q);
        answerPositions[q.answer]! += 1;
      }
    }
    expect(total).toBe(60);
    expect(allIds.size).toBe(60);
    expect(QUIZ_OPTION_LABELS).toEqual(['A', 'B', 'C', 'D']);
    // Correct answers spread across every position rather than clustering on A.
    for (const count of answerPositions) expect(count).toBeGreaterThanOrEqual(8);
    expect(quizQuestionById('nature', 'nature-01')?.id).toBe('nature-01');
    expect(quizQuestionById('life', 'nature-01')).toBeNull();
    expect(quizQuestionById('world', 'world-20')?.answer).toBeTypeOf('number');
  });

  it('draws the same five unique questions for the same date and pack, and validates dates', () => {
    const a = quizDailyQuestions('2026-12-22', 'nature');
    const b = quizDailyQuestions('2026-12-22', 'nature');
    expect(a).toHaveLength(QUIZ_ROUND_SIZE);
    expect(a.map((q) => q.id)).toEqual(b.map((q) => q.id));
    expect(new Set(a.map((q) => q.id)).size).toBe(5);
    expect(a.every((q) => q.id.startsWith('nature-'))).toBe(true);
    const life = quizDailyQuestions('2026-12-22', 'life');
    const world = quizDailyQuestions('2026-12-22', 'world');
    expect(life.every((q) => q.id.startsWith('life-'))).toBe(true);
    expect(world.every((q) => q.id.startsWith('world-'))).toBe(true);
    expect(life.map((q) => q.id)).not.toEqual(a.map((q) => q.id));
    expect(world.map((q) => q.id)).not.toEqual(life.map((q) => q.id));
    const nextDay = quizDailyQuestions('2026-12-23', 'nature');
    expect(nextDay.map((q) => q.id)).not.toEqual(a.map((q) => q.id));
    expect(() => quizDailyQuestions('2026-13-40', 'nature')).toThrow();
    expect(() => quizDailyQuestions('not-a-date', 'nature')).toThrow();
  });

  it('boots a deterministic daily state with seed from dailySeed', () => {
    const s = createStateQuizDaily({ pack: 'world' }, '2026-12-22');
    expect(s.pack).toBe('world');
    expect(s.day).toBe('2026-12-22');
    expect(s.seed).toBe(dailySeed('2026-12-22', 'quiz-daily:world'));
    expect(s.rngState).toBe(0);
    expect(s.total).toBe(5);
    expect(s.index).toBe(0);
    expect(s.picked).toHaveLength(5);
    expect(new Set(s.picked).size).toBe(5);
    expect(s.answered).toBe(false);
    expect(s.selected).toBe(-1);
    expect(s.results).toEqual([]);
    expect(s.score).toBe(0);
    expect(s.correct).toBe(0);
    expect(s.wrong).toBe(0);
    expect(s.roundStreak).toBe(0);
    expect(s.maxStreak).toBe(0);
    expect(s.done).toBe(false);
    expect(s.lastEvent).toBe('');
    expect(s.lastAnswer).toBe(-1);
    expect(s.lastExplain).toBe('');
    expect(quizDailySignature(s)).toBe('2026-12-22:world');
    expect(quizDailyScope('2026-12-22', 'world')).toBe('daily:2026-12-22:world');
    const t = createStateQuizDaily({ pack: 'world' }, '2026-12-22');
    expect(s).toEqual(t);
    expect(createStateQuizDaily(null, '2026-12-22').pack).toBe('nature');
    expect(() => createStateQuizDaily({ pack: 'nature' }, '2026-02-30')).toThrow();
  });
});

describe('kernel-quiz-daily answering and scoring', () => {
  it('awards 10/12/14/16/18 for a five-answer perfect run (70 max)', () => {
    const s0 = createStateQuizDaily({ pack: 'nature' }, '2026-12-22');
    const { state, events } = playRound(s0, (q) => quizAnswerIndex(q));
    expect(state.done).toBe(true);
    expect(state.score).toBe(QUIZ_MAX_SCORE);
    expect(state.correct).toBe(5);
    expect(state.wrong).toBe(0);
    expect(state.roundStreak).toBe(5);
    expect(state.maxStreak).toBe(5);
    expect(state.results.map((r) => r.points)).toEqual([10, 12, 14, 16, 18]);
    expect(state.results.every((r) => r.correct)).toBe(true);
    expect(state.results.map((r) => r.index)).toEqual([0, 1, 2, 3, 4]);
    expect(state.results.map((r) => r.questionId)).toEqual(state.picked);
    expect(events.filter((e) => e.type === 'answer')).toHaveLength(5);
    expect(events.filter((e) => e.type === 'next')).toHaveLength(4);
    expect(events.filter((e) => e.type === 'done')).toHaveLength(1);
    expect(events.filter((e) => e.type === 'invalid')).toHaveLength(0);
    const doneEv = events.find((e) => e.type === 'done');
    expect(doneEv).toEqual({ type: 'done', score: 70, correct: 5, wrong: 0, total: 5, accuracy: 100, maxStreak: 5 });
    expect(state.lastEvent).toBe('done');
    expect(state.lastCorrect).toBe(true);
    expect(state.lastPoints).toBe(18);
    expect(state.lastStreak).toBe(5);
    expect(state.lastAnswer).toBe(state.lastChoice);
    expect(state.lastExplain.length).toBeGreaterThan(6);
    expect(state.lastFact.length).toBeGreaterThan(4);
    expect(quizCurrentQuestion(state)).toBeNull();
    const sum = quizDailySummary(state);
    expect(sum).toMatchObject({ score: 70, maxScore: 70, correct: 5, wrong: 0, total: 5, answeredCount: 5, accuracy: 100, maxStreak: 5, done: true, perfect: true, verdict: '满分' });
  });

  it('resets the streak on wrong answers and builds the score only from consecutive correct answers', () => {
    const s0 = createStateQuizDaily({ pack: 'life' }, '2026-12-22');
    const pattern = [false, true, true, false, true];
    const { state, events } = playRound(s0, (q, i) => (pattern[i] ? quizAnswerIndex(q) : (quizAnswerIndex(q) + 1) % 4));
    expect(state.correct).toBe(3);
    expect(state.wrong).toBe(2);
    expect(state.results.map((r) => r.points)).toEqual([0, 10, 12, 0, 10]);
    expect(state.results.map((r) => r.streak)).toEqual([0, 1, 2, 0, 1]);
    expect(state.score).toBe(32);
    expect(state.maxStreak).toBe(2);
    expect(state.roundStreak).toBe(1);
    expect(state.done).toBe(true);
    const doneEv = events.find((e) => e.type === 'done');
    expect(doneEv).toMatchObject({ score: 32, correct: 3, wrong: 2, accuracy: 60, maxStreak: 2 });
    expect(state.lastEvent).toBe('done');
    const sum = quizDailySummary(state);
    expect(sum).toMatchObject({ score: 32, correct: 3, wrong: 2, accuracy: 60, maxStreak: 2, perfect: false, verdict: '不错' });
  });

  it('a run of four or five correct shows 优秀, all-wrong shows 再接再厉 with zero score', () => {
    const good4 = playRound(createStateQuizDaily({ pack: 'world' }, '2026-12-22'), (q, i) =>
      i === 4 ? (quizAnswerIndex(q) + 2) % 4 : quizAnswerIndex(q),
    ).state;
    expect(good4.score).toBe(10 + 12 + 14 + 16);
    expect(quizDailySummary(good4).verdict).toBe('优秀');
    expect(quizDailySummary(good4).perfect).toBe(false);

    const zero = playRound(createStateQuizDaily({ pack: 'world' }, '2026-12-22'), (q) => (quizAnswerIndex(q) + 1) % 4).state;
    expect(zero.score).toBe(0);
    expect(zero.correct).toBe(0);
    expect(zero.wrong).toBe(5);
    expect(zero.roundStreak).toBe(0);
    expect(zero.maxStreak).toBe(0);
    expect(quizDailySummary(zero)).toMatchObject({ accuracy: 0, verdict: '再接再厉', perfect: false, done: true });
  });

  it('exposes the answer review after answering, then clears it on next', () => {
    const s0 = createStateQuizDaily({ pack: 'nature' }, '2026-12-22');
    const q0 = quizCurrentQuestion(s0)!;
    const wrongChoice = (quizAnswerIndex(q0) + 2) % 4;
    const r1 = dispatchQuizDaily(s0, { type: 'answer', choice: wrongChoice });
    expect(r1.state.answered).toBe(true);
    expect(r1.state.selected).toBe(wrongChoice);
    expect(r1.state.lastCorrect).toBe(false);
    expect(r1.state.lastChoice).toBe(wrongChoice);
    expect(r1.state.lastAnswer).toBe(quizAnswerIndex(q0));
    expect(r1.state.lastQuestionId).toBe(q0.id);
    expect(r1.state.lastExplain).toBe(q0.explain);
    expect(r1.state.lastFact).toBe(q0.fact);
    expect(r1.state.lastEvent).toBe('wrong');
    expect(r1.state.lastPoints).toBe(0);
    expect(r1.state.lastStreak).toBe(0);
    expect(r1.events).toEqual([
      { type: 'answer', index: 0, questionId: q0.id, choice: wrongChoice, answer: quizAnswerIndex(q0), correct: false, points: 0, score: 0, streak: 0, maxStreak: 0 },
    ]);
    const r2 = dispatchQuizDaily(r1.state, { type: 'next' });
    expect(r2.state.index).toBe(1);
    expect(r2.state.answered).toBe(false);
    expect(r2.state.selected).toBe(-1);
    expect(r2.state.lastEvent).toBe('next');
    expect(r2.state.lastCorrect).toBe(false);
    expect(r2.state.lastChoice).toBe(-1);
    expect(r2.state.lastAnswer).toBe(-1);
    expect(r2.state.lastExplain).toBe('');
    expect(r2.state.lastFact).toBe('');
    expect(r2.state.lastPoints).toBe(0);
    expect(r2.events).toEqual([{ type: 'next', index: 1 }]);
    expect(quizCurrentQuestion(r2.state)?.id).toBe(r2.state.picked[1]);
    const sum = quizDailySummary(r2.state);
    expect(sum).toMatchObject({ answeredCount: 1, correct: 0, wrong: 1, done: false, verdict: '再接再厉' });
  });

  it('caps points at 18, floors at 10 and handles odd inputs safely', () => {
    expect(QUIZ_BASE_POINTS).toBe(10);
    expect(QUIZ_MAX_POINTS).toBe(18);
    expect([0, 1, 2, 3, 4, 5, 10].map((n) => quizPointsFor(n))).toEqual([10, 12, 14, 16, 18, 18, 18]);
    expect(quizPointsFor(-3)).toBe(10);
    expect(quizPointsFor(Number.NaN)).toBe(10);
    expect(quizPointsFor(2.9)).toBe(14);
  });
});

describe('kernel-quiz-daily guards and immutability', () => {
  it('rejects invalid choices, double answers, early next and actions after done', () => {
    const s0 = createStateQuizDaily({ pack: 'nature' }, '2026-12-22');
    for (const bad of [-1, 4, 1.5, Number.NaN, '0' as unknown as number]) {
      const r = dispatchQuizDaily(s0, { type: 'answer', choice: bad });
      expect(r.state).toBe(s0);
      expect(r.events).toEqual([{ type: 'invalid', reason: 'choice' }]);
    }
    const earlyNext = dispatchQuizDaily(s0, { type: 'next' });
    expect(earlyNext.state).toBe(s0);
    expect(earlyNext.events).toEqual([{ type: 'invalid', reason: 'unanswered' }]);

    const q = quizCurrentQuestion(s0)!;
    const answered = dispatchQuizDaily(s0, { type: 'answer', choice: quizAnswerIndex(q) }).state;
    const twice = dispatchQuizDaily(answered, { type: 'answer', choice: quizAnswerIndex(q) });
    expect(twice.state).toBe(answered);
    expect(twice.events).toEqual([{ type: 'invalid', reason: 'answered' }]);

    const finished = playRound(s0, (qq) => quizAnswerIndex(qq)).state;
    const afterAnswer = dispatchQuizDaily(finished, { type: 'answer', choice: 0 });
    expect(afterAnswer.state).toBe(finished);
    expect(afterAnswer.events).toEqual([{ type: 'invalid', reason: 'done' }]);
    const afterNext = dispatchQuizDaily(finished, { type: 'next' });
    expect(afterNext.state).toBe(finished);
    expect(afterNext.events).toEqual([{ type: 'invalid', reason: 'done' }]);

    const badCmd = dispatchQuizDaily(s0, { type: 'skip' } as never);
    expect(badCmd.state).toBe(s0);
    expect(badCmd.events).toEqual([{ type: 'invalid', reason: 'type' }]);
    const nullCmd = dispatchQuizDaily(s0, null as never);
    expect(nullCmd.state).toBe(s0);
    expect(nullCmd.events).toEqual([{ type: 'invalid', reason: 'command' }]);
  });

  it('never mutates the input state (immutable updates)', () => {
    const s0 = createStateQuizDaily({ pack: 'life' }, '2026-12-22');
    const snapshot = JSON.stringify(s0);
    const q = quizCurrentQuestion(s0)!;
    const r1 = dispatchQuizDaily(s0, { type: 'answer', choice: quizAnswerIndex(q) });
    expect(JSON.stringify(s0)).toBe(snapshot);
    expect(r1.state).not.toBe(s0);
    expect(r1.state.results).not.toBe(s0.results);
    const snap1 = JSON.stringify(r1.state);
    const r2 = dispatchQuizDaily(r1.state, { type: 'next' });
    expect(JSON.stringify(r1.state)).toBe(snap1);
    expect(r2.state.picked).toBe(r1.state.picked);
    expect(r2.state.results).toBe(r1.state.results);
  });

  it('replays identically from the same date and pack', () => {
    const run = () => playRound(createStateQuizDaily({ pack: 'world' }, '2026-12-22'), (q, i) => (quizAnswerIndex(q) + i) % 4);
    const a = run();
    const b = run();
    expect(a.state).toEqual(b.state);
    expect(a.events).toEqual(b.events);
  });
});