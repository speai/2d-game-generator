import { describe, expect, it } from 'vitest';
import {
  HANZI_ROUNDS,
  RADICAL_ENTRIES,
  SIMILAR_PAIRS,
  buildHanziRounds,
  createStateQuizHanzi,
  currentHanziRound,
  dispatchQuizHanzi,
  hanziAnswerText,
  hanziChoiceCount,
  hanziChoiceText,
  normalizeConfigQuizHanzi,
  quizHanziSignature,
} from '@games/kernel-quiz-hanzi';

describe('kernel-quiz-hanzi data and config', () => {
  it('normalizes config and exposes well-formed curated data', () => {
    expect(normalizeConfigQuizHanzi(undefined)).toEqual({ deck: 'similar', difficulty: 'easy' });
    expect(normalizeConfigQuizHanzi({ deck: 'radical', difficulty: 'hard' })).toEqual({
      deck: 'radical',
      difficulty: 'hard',
    });
    expect(normalizeConfigQuizHanzi({ deck: 'x', difficulty: 'y' })).toEqual({
      deck: 'similar',
      difficulty: 'easy',
    });
    expect(SIMILAR_PAIRS.length).toBeGreaterThanOrEqual(HANZI_ROUNDS);
    for (const [a, b] of SIMILAR_PAIRS) {
      expect(Array.from(a)).toHaveLength(1);
      expect(Array.from(b)).toHaveLength(1);
      expect(a).not.toBe(b);
    }
    expect(RADICAL_ENTRIES.length).toBeGreaterThanOrEqual(20);
    for (const entry of RADICAL_ENTRIES) {
      expect(Array.from(entry.char)).toHaveLength(1);
      expect(entry.component.length).toBeGreaterThan(0);
      expect(entry.radical.length).toBeGreaterThan(0);
      expect(entry.meaning.length).toBeGreaterThan(0);
    }
  });

  it('builds deterministic rounds for all deck and difficulty combinations', () => {
    for (const deck of ['similar', 'radical', 'mixed'] as const) {
      for (const difficulty of ['easy', 'hard'] as const) {
        const rounds = buildHanziRounds(31, deck, difficulty);
        expect(rounds).toHaveLength(HANZI_ROUNDS);
        expect(rounds).toEqual(buildHanziRounds(31, deck, difficulty));
        const spotCount = rounds.filter((r) => r.kind === 'spot').length;
        const buildCount = rounds.filter((r) => r.kind === 'build').length;
        if (deck === 'similar') expect([spotCount, buildCount]).toEqual([8, 0]);
        if (deck === 'radical') expect([spotCount, buildCount]).toEqual([0, 8]);
        if (deck === 'mixed') expect([spotCount, buildCount]).toEqual([4, 4]);
        const expectedCells = difficulty === 'hard' ? 25 : 16;
        for (const round of rounds) {
          if (round.kind === 'spot') {
            expect(round.rows * round.cols).toBe(expectedCells);
            expect(round.oddIndex).toBeGreaterThan(0);
            expect(round.oddIndex).toBeLessThan(expectedCells);
            expect(round.base).not.toBe(round.odd);
            expect(hanziChoiceText(round, round.oddIndex)).toBe(round.odd);
            expect(hanziChoiceText(round, 0)).toBe(round.oddIndex === 0 ? round.odd : round.base);
          } else {
            expect(round.options).toHaveLength(4);
            expect(new Set(round.options).size).toBe(4);
            expect(round.options[round.answerIndex]).toBe(round.answer);
            expect(hanziChoiceCount(round)).toBe(4);
          }
        }
      }
    }
  });

  it('different seeds change the round ordering while staying valid', () => {
    const a = buildHanziRounds(1, 'mixed', 'easy');
    const b = buildHanziRounds(2, 'mixed', 'easy');
    expect(a).not.toEqual(b);
  });

  it('boots at round 0 with a signature and empty progress', () => {
    const s = createStateQuizHanzi(9, { deck: 'mixed', difficulty: 'hard' });
    expect(s.status).toBe('playing');
    expect(s.total).toBe(HANZI_ROUNDS);
    expect(s.roundIndex).toBe(0);
    expect(s.rounds).toHaveLength(HANZI_ROUNDS);
    expect(currentHanziRound(s)).toEqual(s.rounds[0]);
    expect(quizHanziSignature(s)).toBe('mixed:hard');
  });
});

describe('kernel-quiz-hanzi gameplay', () => {
  it('wrong pick excludes that option, resets streak and keeps the round (build round)', () => {
    const rounds = buildHanziRounds(5, 'radical', 'easy');
    const build = rounds[0]!;
    expect(build.kind).toBe('build');
    if (build.kind !== 'build') return;
    let s = createStateQuizHanzi(5, { deck: 'radical', difficulty: 'easy' });
    const wrongIdx = build.options.findIndex((_, i) => i !== build.answerIndex);
    const res = dispatchQuizHanzi(s, { type: 'pick', index: wrongIdx });
    s = res.state;
    expect(res.events).toEqual(['wrong']);
    expect(s.excluded).toEqual([wrongIdx]);
    expect(s.misses).toBe(1);
    expect(s.streak).toBe(0);
    expect(s.roundIndex).toBe(0);
    expect(s.lastCorrect).toBe(false);
    expect(s.lastAnswer).toBe(build.answer);
    // repeating an excluded option is ignored
    expect(dispatchQuizHanzi(s, { type: 'pick', index: wrongIdx }).events).toEqual([]);
    // correct pick advances
    const good = dispatchQuizHanzi(s, { type: 'pick', index: build.answerIndex });
    s = good.state;
    expect(good.events).toEqual(['correct']);
    expect(s.roundIndex).toBe(1);
    expect(s.excluded).toEqual([]);
    expect(s.score).toBe(50);
    expect(s.correct).toBe(1);
    expect(s.lastEvent).toBe('correct');
    expect(s.lastAnswer).toBe(build.answer);
  });

  it('spot round hint excludes up to two wrong cells and cannot exclude the answer', () => {
    let s = createStateQuizHanzi(13, { deck: 'similar', difficulty: 'easy' });
    const round = currentHanziRound(s)!;
    expect(round.kind).toBe('spot');
    if (round.kind !== 'spot') return;
    const h1 = dispatchQuizHanzi(s, { type: 'hint' });
    s = h1.state;
    expect(h1.events).toEqual(['hint']);
    expect(s.hints).toBe(1);
    expect(s.excluded).toHaveLength(2);
    expect(s.excluded).not.toContain(round.oddIndex);
    const h2 = dispatchQuizHanzi(s, { type: 'hint' }).state;
    expect(h2.excluded).toHaveLength(4);
    expect(new Set(h2.excluded).size).toBe(4);
    // excluded cells are ignored by pick
    expect(dispatchQuizHanzi(h2, { type: 'pick', index: h2.excluded[0]! }).events).toEqual([]);
    // hint until every wrong cell is excluded, then hint is a no-op
    let cur = h2;
    while (cur.excluded.length < 15) {
      const nxt = dispatchQuizHanzi(cur, { type: 'hint' });
      expect(nxt.events).toEqual(['hint']);
      cur = nxt.state;
    }
    expect(cur.excluded).toHaveLength(15);
    expect(dispatchQuizHanzi(cur, { type: 'hint' }).events).toEqual([]);
  });

  it('eight correct answers complete the run and end late input', () => {
    let s = createStateQuizHanzi(21, { deck: 'mixed', difficulty: 'hard' });
    for (let i = 0; i < HANZI_ROUNDS; i++) {
      const round = currentHanziRound(s)!;
      const ansIdx = round.kind === 'spot' ? round.oddIndex : round.answerIndex;
      const res = dispatchQuizHanzi(s, { type: 'pick', index: ansIdx });
      s = res.state;
      expect(s.correct).toBe(i + 1);
      if (i < HANZI_ROUNDS - 1) {
        expect(res.events).toEqual(['correct']);
        expect(s.roundIndex).toBe(i + 1);
        expect(s.status).toBe('playing');
      } else {
        expect(res.events).toEqual(['correct', 'done']);
        expect(s.status).toBe('done');
        expect(s.endedReason).toBe('complete');
        expect(s.roundIndex).toBe(HANZI_ROUNDS);
        expect(currentHanziRound(s)).toBeNull();
      }
    }
    expect(s.score).toBeGreaterThan(500);
    expect(s.streak).toBe(8);
    expect(s.bestStreak).toBe(8);
    expect(dispatchQuizHanzi(s, { type: 'pick', index: 0 }).events).toEqual([]);
    expect(dispatchQuizHanzi(s, { type: 'hint' }).events).toEqual([]);
  });

  it('out-of-range picks are ignored and every round exposes text helpers', () => {
    const s = createStateQuizHanzi(3, { deck: 'radical', difficulty: 'easy' });
    expect(dispatchQuizHanzi(s, { type: 'pick', index: -1 }).events).toEqual([]);
    expect(dispatchQuizHanzi(s, { type: 'pick', index: 99 }).events).toEqual([]);
    for (const round of s.rounds) {
      expect(hanziAnswerText(round).length).toBeGreaterThan(0);
      const count = hanziChoiceCount(round);
      for (let i = 0; i < count; i++) expect(typeof hanziChoiceText(round, i)).toBe('string');
    }
  });

  it('reset restores the same rounds and clears score, exclusions and progress', () => {
    let s = createStateQuizHanzi(27, { deck: 'similar', difficulty: 'hard' });
    const rounds = s.rounds;
    const round = currentHanziRound(s)!;
    if (round.kind === 'spot') {
      s = dispatchQuizHanzi(s, { type: 'hint' }).state;
      s = dispatchQuizHanzi(s, { type: 'pick', index: round.oddIndex }).state;
    }
    const reset = dispatchQuizHanzi(s, { type: 'reset' });
    expect(reset.events).toEqual(['reset']);
    expect(reset.state.rounds).toEqual(rounds);
    expect(reset.state.roundIndex).toBe(0);
    expect(reset.state.score).toBe(0);
    expect(reset.state.correct).toBe(0);
    expect(reset.state.excluded).toEqual([]);
    expect(reset.state.hints).toBe(0);
    expect(reset.state.lastEvent).toBe('reset');
  });
});