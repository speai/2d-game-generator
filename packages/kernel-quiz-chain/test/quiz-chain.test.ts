import { describe, expect, it } from 'vitest';
import {
  CHAIN_DECKS,
  CHAIN_ROUNDS,
  answerChainIdiom,
  createStateQuizChain,
  currentChainIdiom,
  dispatchQuizChain,
  normalizeConfigQuizChain,
  quizChainChoices,
  quizChainSignature,
} from '@games/kernel-quiz-chain';

const lastChar = (w: string) => Array.from(w).slice(-1)[0];
const firstChar = (w: string) => Array.from(w)[0];

describe('kernel-quiz-chain', () => {
  it('normalizes config and labels all three decks', () => {
    expect(normalizeConfigQuizChain(undefined)).toEqual({ deck: 'success', time: 60 });
    expect(normalizeConfigQuizChain({ deck: 'seasons', time: 90 })).toEqual({ deck: 'seasons', time: 90 });
    expect(normalizeConfigQuizChain({ deck: 'nope', time: 12 })).toEqual({ deck: 'success', time: 60 });
    expect(Object.keys(CHAIN_DECKS)).toEqual(['success', 'seasons', 'harmony']);
  });

  it('every deck chain links last char to next first char for all 10 idioms', () => {
    for (const deck of Object.values(CHAIN_DECKS)) {
      expect(deck.idioms).toHaveLength(10);
      for (let i = 0; i < deck.idioms.length - 1; i++) {
        expect(lastChar(deck.idioms[i] as string)).toBe(firstChar(deck.idioms[i + 1] as string));
      }
      expect(new Set(deck.idioms).size).toBe(10);
    }
  });

  it('choices always contain exactly one idiom starting with the current last char', () => {
    for (const deck of ['success', 'seasons', 'harmony'] as const) {
      for (let round = 0; round < CHAIN_ROUNDS; round++) {
        const choices = quizChainChoices(42, deck, round);
        const current = CHAIN_DECKS[deck].idioms[round] as string;
        const target = lastChar(current);
        expect(choices).toHaveLength(4);
        expect(new Set(choices).size).toBe(4);
        expect(choices.filter((c) => firstChar(c) === target)).toHaveLength(1);
        expect(choices).toContain(CHAIN_DECKS[deck].idioms[round + 1]);
      }
    }
  });

  it('choices are deterministic for the same seed and differ across seeds', () => {
    const a = quizChainChoices(7, 'seasons', 0);
    const b = quizChainChoices(7, 'seasons', 0);
    expect(a).toEqual(b);
    const signatures = new Set([1, 2, 3, 4, 5, 6].map((seed) => quizChainChoices(seed, 'seasons', 0).join('|')));
    expect(signatures.size).toBeGreaterThan(1);
  });

  it('boots at round 0 with 60/90 second timer and signature', () => {
    const s = createStateQuizChain(123, { deck: 'harmony', time: 90 });
    expect(s.status).toBe('playing');
    expect(s.deck).toBe('harmony');
    expect(s.total).toBe(CHAIN_ROUNDS);
    expect(s.round).toBe(0);
    expect(s.remainingMs).toBe(90000);
    expect(s.choices).toEqual(quizChainChoices(123, 'harmony', 0));
    expect(currentChainIdiom(s)).toBe(CHAIN_DECKS.harmony.idioms[0]);
    expect(answerChainIdiom(s)).toBe(CHAIN_DECKS.harmony.idioms[1]);
    expect(quizChainSignature(s)).toBe('harmony:90');
  });

  it('wrong pick marks the option, resets streak and keeps the round', () => {
    let s = createStateQuizChain(5, { deck: 'success', time: 60 });
    const correct = answerChainIdiom(s);
    const wrongIdx = s.choices.findIndex((c) => c !== correct);
    const res = dispatchQuizChain(s, { type: 'pick', index: wrongIdx });
    s = res.state;
    expect(res.events).toEqual(['wrong']);
    expect(s.lastEvent).toBe('wrong');
    expect(s.lastCorrect).toBe(false);
    expect(s.round).toBe(0);
    expect(s.wrong).toBe(1);
    expect(s.streak).toBe(0);
    expect(s.wrongChoices).toEqual([wrongIdx]);
    expect(s.lastAnswer).toBe(correct);
    // repeating the same wrong choice is ignored
    expect(dispatchQuizChain(s, { type: 'pick', index: wrongIdx }).events).toEqual([]);
  });

  it('eight correct picks finish the run with escalating streak scores', () => {
    let s = createStateQuizChain(9, { deck: 'success', time: 60 });
    const points: number[] = [];
    for (let round = 0; round < CHAIN_ROUNDS; round++) {
      const correct = answerChainIdiom(s);
      const idx = s.choices.indexOf(correct);
      expect(idx).toBeGreaterThanOrEqual(0);
      const res = dispatchQuizChain(s, { type: 'pick', index: idx });
      s = res.state;
      points.push(s.lastPoints);
      expect(res.events.includes('correct')).toBe(true);
      if (round < CHAIN_ROUNDS - 1) {
        expect(res.events.includes('done')).toBe(false);
        expect(s.round).toBe(round + 1);
        expect(s.choices).toEqual(quizChainChoices(9, 'success', round + 1));
      } else {
        expect(res.events).toEqual(['correct', 'done']);
        expect(s.status).toBe('done');
        expect(s.endedReason).toBe('complete');
        expect(s.round).toBe(CHAIN_ROUNDS);
        expect(s.choices).toEqual([]);
        expect(currentChainIdiom(s)).toBe('');
      }
    }
    expect(points[0]).toBe(50);
    expect(points[1]).toBe(55);
    expect(points[2]).toBe(60);
    expect(s.streak).toBe(8);
    expect(s.bestStreak).toBe(8);
    expect(s.correct).toBe(8);
    expect(s.score).toBe(points.reduce((a, b) => a + b, 0));
    expect(dispatchQuizChain(s, { type: 'pick', index: 0 }).events).toEqual([]);
  });

  it('tick drains time, ignores late input, and times out at zero', () => {
    let s = createStateQuizChain(3, { time: 60 });
    s = dispatchQuizChain(s, { type: 'tick', ms: 30000 }).state;
    expect(s.remainingMs).toBe(30000);
    expect(s.elapsedMs).toBe(30000);
    const res = dispatchQuizChain(s, { type: 'tick', ms: 30001 });
    expect(res.events).toEqual(['timeout', 'done']);
    expect(res.state.status).toBe('done');
    expect(res.state.endedReason).toBe('time');
    expect(res.state.lastEvent).toBe('timeout');
    expect(res.state.remainingMs).toBe(0);
    expect(dispatchQuizChain(res.state, { type: 'pick', index: 0 }).events).toEqual([]);
    expect(dispatchQuizChain(res.state, { type: 'tick', ms: 100 }).events).toEqual([]);
  });

  it('reset keeps the same deck, time and seed and regenerates the same choices', () => {
    let s = createStateQuizChain(77, { deck: 'seasons', time: 90 });
    const firstChoices = s.choices;
    const correct = answerChainIdiom(s);
    s = dispatchQuizChain(s, { type: 'pick', index: s.choices.indexOf(correct) }).state;
    s = dispatchQuizChain(s, { type: 'tick', ms: 1000 }).state;
    const reset = dispatchQuizChain(s, { type: 'reset' });
    expect(reset.events).toEqual(['reset']);
    expect(reset.state.round).toBe(0);
    expect(reset.state.score).toBe(0);
    expect(reset.state.elapsedMs).toBe(0);
    expect(reset.state.choices).toEqual(firstChoices);
    expect(reset.state.lastEvent).toBe('reset');
    expect(reset.state.seed).toBe(77);
  });
});