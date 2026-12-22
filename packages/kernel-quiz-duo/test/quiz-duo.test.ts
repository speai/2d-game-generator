import { describe, expect, it } from 'vitest';
import { awardScore } from '@games/drill';
import {
  DUO_DECKS,
  DUO_DECK_LABEL,
  createStateQuizDuo,
  currentDuoQuestion,
  dispatchQuizDuo,
  duoQuestionOrder,
  duoTurn,
  normalizeConfigQuizDuo,
  quizDuoSignature,
  type StateQuizDuo,
} from '../src/index';

const SEED = 20261222;

function answerCurrent(s: StateQuizDuo, correct: boolean): StateQuizDuo {
  const q = currentDuoQuestion(s)!;
  const pick = correct ? q.answer : (q.answer + 1) % 4;
  return dispatchQuizDuo(s, { type: 'pick', index: pick }).state;
}

describe('kernel-quiz-duo', () => {
  it('normalizes deck and rounds config with defaults', () => {
    expect(normalizeConfigQuizDuo(undefined)).toEqual({ deck: 'nature', rounds: 6 });
    expect(normalizeConfigQuizDuo({ deck: 'science', rounds: 10 })).toEqual({ deck: 'science', rounds: 10 });
    expect(normalizeConfigQuizDuo({ deck: 'life', rounds: '10' })).toEqual({ deck: 'life', rounds: 10 });
    expect(normalizeConfigQuizDuo({ deck: 'life', rounds: 7 })).toEqual({ deck: 'life', rounds: 6 });
    expect(normalizeConfigQuizDuo({ deck: 'space' })).toEqual({ deck: 'nature', rounds: 6 });
  });

  it('ships three decks with at least 10 well-formed questions each', () => {
    expect(Object.keys(DUO_DECKS).sort()).toEqual(['life', 'nature', 'science']);
    expect(DUO_DECK_LABEL.nature).toBe('自然常识');
    const ids = new Set<string>();
    for (const deck of Object.values(DUO_DECKS)) {
      expect(deck.questions.length).toBeGreaterThanOrEqual(10);
      for (const q of deck.questions) {
        expect(ids.has(q.id)).toBe(false);
        ids.add(q.id);
        expect(q.q.length).toBeGreaterThan(4);
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        expect(Number.isInteger(q.answer)).toBe(true);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThanOrEqual(3);
        expect(q.explain.length).toBeGreaterThan(6);
      }
    }
  });

  it('builds a deterministic question order of the requested length', () => {
    const a = duoQuestionOrder(SEED, 'nature', 6);
    expect(a).toEqual(duoQuestionOrder(SEED, 'nature', 6));
    expect(a).toHaveLength(6);
    expect(new Set(a).size).toBe(6);
    const b = duoQuestionOrder(SEED, 'nature', 10);
    expect(b).toHaveLength(10);
    expect(new Set(b).size).toBe(10);
    expect(b.slice(0, 6)).not.toEqual(a);
    expect(duoQuestionOrder(SEED + 1, 'nature', 6)).not.toEqual(a);
    expect(duoQuestionOrder(SEED, 'science', 6)).not.toEqual(a);
    const ids = new Set(duoQuestionOrder(SEED, 'life', 10));
    expect([...ids].every((i) => i >= 0 && i < 10)).toBe(true);
  });

  it('starts with player one on the first question and zeroed scoreboards', () => {
    const s = createStateQuizDuo(SEED, { deck: 'science', rounds: 10 });
    expect(s.deck).toBe('science');
    expect(s.rounds).toBe(10);
    expect(s.order).toHaveLength(10);
    expect(s.index).toBe(0);
    expect(s.answered).toBe(false);
    expect(s.picked).toBe(-1);
    expect(s.scores).toEqual([0, 0]);
    expect(s.correct).toEqual([0, 0]);
    expect(s.status).toBe('playing');
    expect(s.winner).toBe('');
    expect(duoTurn(s)).toBe(0);
    expect(currentDuoQuestion(s)).toBe(DUO_DECKS.science.questions[s.order[0]!]);
    expect(quizDuoSignature(s)).toBe('science:10');
  });

  it('awards 100 points for the first correct answer and records the pick', () => {
    const s = createStateQuizDuo(SEED, { deck: 'life', rounds: 6 });
    const q = currentDuoQuestion(s)!;
    const res = dispatchQuizDuo(s, { type: 'pick', index: q.answer });
    expect(res.events).toEqual(['correct']);
    expect(res.state.answered).toBe(true);
    expect(res.state.picked).toBe(q.answer);
    expect(res.state.scores).toEqual([100, 0]);
    expect(res.state.streaks).toEqual([1, 0]);
    expect(res.state.bestStreak).toEqual([1, 0]);
    expect(res.state.correct).toEqual([1, 0]);
    expect(res.state.lastEvent).toBe('pick-correct');
    expect(res.state.lastPoints).toBe(100);
    expect(res.state.lastCorrect).toBe(true);
    expect(res.state.lastPicked).toBe(q.options[q.answer]);
    expect(res.state.lastAnswer).toBe(q.options[q.answer]);
    expect(res.state.lastTurn).toBe(0);
  });

  it('a wrong answer scores nothing, resets the streak and reveals the answer', () => {
    let s = createStateQuizDuo(SEED, { deck: 'nature', rounds: 6 });
    s = answerCurrent(s, true);
    const res = dispatchQuizDuo(s, { type: 'pick', index: -1 });
    expect(res.events).toEqual([]);
    const q = currentDuoQuestion(s)!;
    const wrongPick = (q.answer + 1) % 4;
    const wrong = dispatchQuizDuo(s, { type: 'pick', index: wrongPick });
    expect(wrong.state).toBe(s);

    const s2 = createStateQuizDuo(SEED, { deck: 'nature', rounds: 6 });
    const q2 = currentDuoQuestion(s2)!;
    const wrong2 = dispatchQuizDuo(s2, { type: 'pick', index: (q2.answer + 1) % 4 });
    expect(wrong2.events).toEqual(['wrong']);
    expect(wrong2.state.answered).toBe(true);
    expect(wrong2.state.scores).toEqual([0, 0]);
    expect(wrong2.state.streaks).toEqual([0, 0]);
    expect(wrong2.state.correct).toEqual([0, 0]);
    expect(wrong2.state.lastEvent).toBe('pick-wrong');
    expect(wrong2.state.lastPoints).toBe(0);
    expect(wrong2.state.lastCorrect).toBe(false);
    expect(wrong2.state.lastPicked).toBe(q2.options[(q2.answer + 1) % 4]);
    expect(wrong2.state.lastAnswer).toBe(q2.options[q2.answer]);
  });

  it('ignores picks after answering and out-of-range option indexes', () => {
    const s = createStateQuizDuo(SEED);
    expect(dispatchQuizDuo(s, { type: 'pick', index: 4 }).events).toEqual([]);
    expect(dispatchQuizDuo(s, { type: 'pick', index: -1 }).events).toEqual([]);
    expect(dispatchQuizDuo(s, { type: 'pick', index: 1.5 }).events).toEqual([]);
    const answered = answerCurrent(s, true);
    const again = dispatchQuizDuo(answered, { type: 'pick', index: 0 });
    expect(again.events).toEqual([]);
    expect(again.state).toBe(answered);
  });

  it('next is only allowed after answering and passes the turn to player two', () => {
    const s = createStateQuizDuo(SEED);
    expect(dispatchQuizDuo(s, { type: 'next' }).events).toEqual([]);
    const answered = answerCurrent(s, true);
    const res = dispatchQuizDuo(answered, { type: 'next' });
    expect(res.events).toEqual(['next']);
    expect(res.state.index).toBe(1);
    expect(res.state.answered).toBe(false);
    expect(res.state.picked).toBe(-1);
    expect(res.state.lastEvent).toBe('next');
    expect(res.state.lastCorrect).toBe(null);
    expect(duoTurn(res.state)).toBe(1);
    expect(duoTurn({ ...res.state, index: 2 })).toBe(0);
    expect(currentDuoQuestion(res.state)).toBe(DUO_DECKS.nature.questions[res.state.order[1]!]);
  });

  it('applies a per-player streak multiplier on consecutive correct answers', () => {
    let s = createStateQuizDuo(SEED, { deck: 'science', rounds: 6 });
    s = dispatchQuizDuo(answerCurrent(s, false), { type: 'next' }).state; // P1 wrong
    s = answerCurrent(s, true); // P2 correct #1
    expect(s.scores).toEqual([0, 100]);
    s = dispatchQuizDuo(s, { type: 'next' }).state;
    s = dispatchQuizDuo(answerCurrent(s, false), { type: 'next' }).state; // P1 wrong again
    s = answerCurrent(s, true); // P2 correct #2
    expect(s.scores).toEqual([0, 100 + awardScore(100, 2, { step: 0.1, cap: 2 })]);
    expect(s.scores).toEqual([0, 210]);
    expect(s.streaks).toEqual([0, 2]);
    expect(s.bestStreak).toEqual([0, 2]);
    expect(s.correct).toEqual([0, 2]);
    expect(s.lastPoints).toBe(110);
  });

  it('finishes after the configured rounds and crowns player one on a clean sweep', () => {
    let s = createStateQuizDuo(SEED, { deck: 'life', rounds: 6 });
    for (let i = 0; i < 6; i++) {
      expect(s.index).toBe(i);
      const turn = duoTurn(s);
      s = answerCurrent(s, turn === 0);
      const res = dispatchQuizDuo(s, { type: 'next' });
      s = res.state;
      if (i < 5) {
        expect(res.events).toEqual(['next']);
        expect(s.status).toBe('playing');
      } else {
        expect(res.events).toEqual(['done']);
      }
    }
    expect(s.status).toBe('done');
    expect(s.endedReason).toBe('complete');
    expect(s.winner).toBe('p1');
    expect(s.scores).toEqual([330, 0]);
    expect(s.correct).toEqual([3, 0]);
    expect(s.bestStreak).toEqual([3, 0]);
    expect(s.lastEvent).toBe('done');
    expect(currentDuoQuestion(s)).toBe(null);
    expect(dispatchQuizDuo(s, { type: 'pick', index: 0 }).events).toEqual([]);
    expect(dispatchQuizDuo(s, { type: 'next' }).events).toEqual([]);
  });

  it('crowns player two when they outscore player one and calls an empty game a draw', () => {
    let s = createStateQuizDuo(SEED, { deck: 'nature', rounds: 6 });
    for (let i = 0; i < 6; i++) {
      s = answerCurrent(s, duoTurn(s) === 1);
      s = dispatchQuizDuo(s, { type: 'next' }).state;
    }
    expect(s.winner).toBe('p2');
    expect(s.scores).toEqual([0, 330]);

    let d = createStateQuizDuo(SEED, { deck: 'nature', rounds: 6 });
    for (let i = 0; i < 6; i++) {
      d = answerCurrent(d, false);
      d = dispatchQuizDuo(d, { type: 'next' }).state;
    }
    expect(d.status).toBe('done');
    expect(d.winner).toBe('draw');
    expect(d.scores).toEqual([0, 0]);
  });

  it('breaks an equal-score tie by the number of correct answers', () => {
    const base = createStateQuizDuo(SEED, { deck: 'nature', rounds: 6 });
    const rigged: StateQuizDuo = {
      ...base,
      index: 5,
      answered: true,
      picked: 0,
      scores: [200, 200],
      correct: [1, 2],
    };
    const res = dispatchQuizDuo(rigged, { type: 'next' });
    expect(res.events).toEqual(['done']);
    expect(res.state.winner).toBe('p2');
    expect(res.state.status).toBe('done');
    expect(res.state.index).toBe(6);
  });

  it('reset clears the scoreboard while keeping deck and rounds', () => {
    let s = createStateQuizDuo(SEED, { deck: 'science', rounds: 10 });
    const order = s.order;
    s = answerCurrent(s, true);
    s = dispatchQuizDuo(s, { type: 'next' }).state;
    s = answerCurrent(s, true);
    const reset = dispatchQuizDuo(s, { type: 'reset' });
    expect(reset.events).toEqual(['reset']);
    expect(reset.state.lastEvent).toBe('reset');
    expect(reset.state.deck).toBe('science');
    expect(reset.state.rounds).toBe(10);
    expect(reset.state.order).toEqual(order);
    expect(reset.state.index).toBe(0);
    expect(reset.state.answered).toBe(false);
    expect(reset.state.scores).toEqual([0, 0]);
    expect(reset.state.correct).toEqual([0, 0]);
    expect(reset.state.status).toBe('playing');
    expect(reset.state.winner).toBe('');
  });
});