import { describe, expect, it } from 'vitest';
import {
  CARDS_DECKS,
  cardsChoices,
  createStateQuizCards,
  deckCards,
  dispatchQuizCards,
  normalizeConfigQuizCards,
  QUIZ_CARDS_TOTAL,
  type CardsDeckId,
} from '../src/index';

describe('kernel-quiz-cards data & config', () => {
  it('normalizes config and exposes three complete eight-card decks', () => {
    expect(normalizeConfigQuizCards(undefined)).toEqual({ deck: 'science', mode: 'study' });
    expect(normalizeConfigQuizCards({ deck: 'life', mode: 'quiz' })).toEqual({ deck: 'life', mode: 'quiz' });
    expect(normalizeConfigQuizCards({ deck: 'nope', mode: 'x' })).toEqual({ deck: 'science', mode: 'study' });
    for (const id of ['science', 'words', 'life'] as CardsDeckId[]) {
      const cards = deckCards(id);
      expect(cards).toHaveLength(QUIZ_CARDS_TOTAL);
      expect(new Set(cards.map((c) => c.id)).size).toBe(8);
      for (const c of cards) {
        expect(c.question.length).toBeGreaterThan(4);
        expect(c.answer.length).toBeGreaterThan(0);
        expect(c.distractors).toHaveLength(3);
        expect(c.distractors).not.toContain(c.answer);
        expect(new Set(c.distractors).size).toBe(3);
        expect(c.note.length).toBeGreaterThan(4);
      }
    }
  });

  it('builds deterministic four-option lists with the answer included', () => {
    const card = CARDS_DECKS.science.cards[0]!;
    const a = cardsChoices(card, 77);
    const b = cardsChoices(card, 77);
    expect(a).toEqual(b);
    expect(a).toHaveLength(4);
    expect(new Set(a).size).toBe(4);
    expect(a).toContain(card.answer);
    for (const d of card.distractors) expect(a).toContain(d);
  });
});

describe('kernel-quiz-cards study mode', () => {
  it('boots a shuffled deterministic queue with saved boxes clamped', () => {
    const a = createStateQuizCards(101, { deck: 'words', mode: 'study' }, { w01: 7, w02: -3 });
    const b = createStateQuizCards(101, { deck: 'words', mode: 'study' });
    expect(a.queue).toEqual(b.queue);
    expect(a.queue).toHaveLength(8);
    expect([...a.queue].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(a.boxes.w01).toBe(3);
    expect(a.boxes.w02).toBe(0);
    expect(a.card).toEqual(deckCards('words')[a.queue[0]!]);
    expect(a).toMatchObject({
      mode: 'study',
      revealed: false,
      choices: [],
      picked: null,
      score: 0,
      streak: 0,
      correctCount: 0,
      wrongCount: 0,
      goodCount: 0,
      hardCount: 0,
      againCount: 0,
      firstPassDone: 0,
      status: 'playing',
      passed: false,
      lastEvent: '',
    });
  });

  it('requires flip before rating and promotes a good answer into box 1', () => {
    let s = createStateQuizCards(7, { deck: 'science', mode: 'study' });
    const firstIndex = s.cardIndex;
    const firstCard = s.card!;
    const ignored = dispatchQuizCards(s, { type: 'rate', grade: 'good' });
    expect(ignored.events).toEqual([]);
    s = dispatchQuizCards(s, { type: 'flip' }).state;
    expect(s.revealed).toBe(true);
    expect(s.lastEvent).toBe('flip');
    expect(dispatchQuizCards(s, { type: 'flip' }).events).toEqual([]);
    const r = dispatchQuizCards(s, { type: 'rate', grade: 'good' });
    expect(r.events).toEqual(['rate-good']);
    s = r.state;
    expect(s.lastEvent).toBe('rate-good');
    expect(s.lastGrade).toBe('good');
    expect(s.lastPoints).toBe(100);
    expect(s.score).toBe(100);
    expect(s.goodCount).toBe(1);
    expect(s.firstPassDone).toBe(1);
    expect(s.boxes[firstCard.id]).toBe(1);
    expect(s.lastAnswer).toBe(firstCard.answer);
    expect(s.lastCorrect).toBe(true);
    expect(s.revealed).toBe(false);
    expect(s.cardIndex).not.toBe(firstIndex);
    expect(s.queue).toHaveLength(7);
  });

  it('requeues an "again" card once, then finishes after a good retry', () => {
    let s = createStateQuizCards(9, { deck: 'life', mode: 'study' });
    const firstIndex = s.cardIndex;
    const firstCard = s.card!;
    s = dispatchQuizCards(s, { type: 'flip' }).state;
    let r = dispatchQuizCards(s, { type: 'rate', grade: 'again' });
    s = r.state;
    expect(r.events).toEqual(['rate-again']);
    expect(s.requeue).toEqual([firstIndex]);
    expect(s.againCount).toBe(1);
    expect(s.goodCount).toBe(0);
    expect(s.firstPassDone).toBe(1);
    expect(s.score).toBe(0);
    expect(s.boxes[firstCard.id]).toBe(0);
    expect(s.lastCorrect).toBe(false);

    // grade remaining seven cards as hard -> 50 each, then auto-enter pass 1
    for (let i = 0; i < 6; i++) {
      s = dispatchQuizCards(s, { type: 'flip' }).state;
      s = dispatchQuizCards(s, { type: 'rate', grade: 'hard' }).state;
    }
    s = dispatchQuizCards(s, { type: 'flip' }).state;
    r = dispatchQuizCards(s, { type: 'rate', grade: 'hard' });
    s = r.state;
    expect(r.events).toEqual(['rate-hard']);
    expect(s.pass).toBe(1);
    expect(s.firstPassDone).toBe(8);
    expect(s.hardCount).toBe(7);
    expect(s.score).toBe(7 * 50);
    expect(s.queue).toEqual([firstIndex]);
    expect(s.cardIndex).toBe(firstIndex);
    expect(s.revealed).toBe(false);

    // retry pass: good gives 50 and finishes the run
    s = dispatchQuizCards(s, { type: 'flip' }).state;
    r = dispatchQuizCards(s, { type: 'rate', grade: 'good' });
    expect(r.events).toEqual(['rate-good', 'done']);
    s = r.state;
    expect(s).toMatchObject({
      status: 'done',
      pass: 2,
      cardIndex: -1,
      card: null,
      firstPassDone: 8,
      goodCount: 1,
      hardCount: 7,
      againCount: 1,
      score: 400,
      passed: true,
      lastEvent: 'done',
    });
    expect(s.boxes[firstCard.id]).toBe(1);
    expect(s.queue).toEqual([]);
    expect(dispatchQuizCards(s, { type: 'flip' }).events).toEqual([]);
  });

  it('finishes a perfect first pass with 800 points and does not promote on hard', () => {
    let s = createStateQuizCards(3, { deck: 'science', mode: 'study' });
    let lastEvents: string[] = [];
    for (let i = 0; i < 8; i++) {
      s = dispatchQuizCards(s, { type: 'flip' }).state;
      const r = dispatchQuizCards(s, { type: 'rate', grade: 'good' });
      s = r.state;
      lastEvents = r.events;
    }
    expect(lastEvents).toEqual(['rate-good', 'done']);
    expect(s).toMatchObject({ status: 'done', score: 800, goodCount: 8, firstPassDone: 8, passed: true });
    // hard on a fresh card stays at box 0 for review (via create fresh + saved box)
    let h = createStateQuizCards(4, { deck: 'science', mode: 'study' }, { s01: 0 });
    for (let i = 0; i < 8; i++) {
      if (h.card!.id === 's01') break;
      h = dispatchQuizCards(dispatchQuizCards(h, { type: 'flip' }).state, { type: 'rate', grade: 'hard' }).state;
    }
    const target = h.card!.id;
    const savedBefore = h.boxes[target];
    h = dispatchQuizCards(h, { type: 'flip' }).state;
    h = dispatchQuizCards(h, { type: 'rate', grade: 'hard' }).state;
    expect(h.boxes[target]).toBe(savedBefore);
    expect(savedBefore).toBeLessThanOrEqual(3);
  });
});

describe('kernel-quiz-cards quiz mode', () => {
  it('boots with four choices, judges picks once, then advances', () => {
    let s = createStateQuizCards(55, { deck: 'words', mode: 'quiz' });
    expect(s.choices).toHaveLength(4);
    expect(s.choices).toContain(s.card!.answer);
    expect(s.picked).toBeNull();
    expect(dispatchQuizCards(s, { type: 'flip' }).events).toEqual([]);
    expect(dispatchQuizCards(s, { type: 'next' }).events).toEqual([]);
    const answerIndex = s.choices.indexOf(s.card!.answer);
    const wrongIndex = answerIndex === 0 ? 1 : 0;
    const firstCard = s.card!;
    let r = dispatchQuizCards(s, { type: 'pick', index: wrongIndex });
    expect(r.events).toEqual(['pick-wrong']);
    s = r.state;
    expect(s).toMatchObject({
      picked: wrongIndex,
      score: 0,
      streak: 0,
      bestStreak: 0,
      correctCount: 0,
      wrongCount: 1,
      lastEvent: 'pick-wrong',
      lastPoints: 0,
      lastCorrect: false,
      lastPicked: s.choices[wrongIndex],
      lastAnswer: firstCard.answer,
    });
    expect(dispatchQuizCards(s, { type: 'pick', index: answerIndex }).events).toEqual([]);
    r = dispatchQuizCards(s, { type: 'next' });
    expect(r.events).toEqual(['next']);
    s = r.state;
    expect(s.picked).toBeNull();
    expect(s.cardIndex).not.toBe(deckCards('words').indexOf(firstCard));
    expect(s.choices).toHaveLength(4);
  });

  it('scores seven correct answers with combo, finishes with pass flag and saves seed order on reset', () => {
    let s = createStateQuizCards(88, { deck: 'life', mode: 'quiz' });
    const queueBefore = [...s.queue];
    // question 1 wrong
    const wrongIndex = s.choices.findIndex((c) => c !== s.card!.answer);
    s = dispatchQuizCards(s, { type: 'pick', index: wrongIndex }).state;
    s = dispatchQuizCards(s, { type: 'next' }).state;
    for (let i = 1; i < 8; i++) {
      const correctIndex = s.choices.indexOf(s.card!.answer);
      const r = dispatchQuizCards(s, { type: 'pick', index: correctIndex });
      s = r.state;
      expect(r.events).toEqual(['pick-correct']);
      expect(s.streak).toBe(i);
      expect(s.bestStreak).toBe(i);
      expect(s.lastPoints).toBe(Math.round(100 * Math.min(2, 1 + (i - 1) * 0.1)));
      s = dispatchQuizCards(s, { type: 'next' }).state;
    }
    // 100 + 110 + ... + 160 = 910
    expect(s).toMatchObject({
      status: 'done',
      firstPassDone: 8,
      cardIndex: -1,
      card: null,
      correctCount: 7,
      wrongCount: 1,
      streak: 7,
      bestStreak: 7,
      score: 910,
      passed: true,
      lastEvent: 'done',
      picked: null,
      choices: [],
    });
    expect(s.queue).toEqual([]);
    expect(dispatchQuizCards(s, { type: 'pick', index: 0 }).events).toEqual([]);
    const reset = dispatchQuizCards(s, { type: 'reset' });
    expect(reset.events).toEqual(['reset']);
    expect(reset.state.queue).toEqual(queueBefore);
    expect(reset.state).toMatchObject({ score: 0, correctCount: 0, wrongCount: 0, status: 'playing', lastEvent: 'reset' });
  });
});