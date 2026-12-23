import { describe, expect, it } from 'vitest';
import {
  QUIZ_LANGUAGE_LANGS,
  QUIZ_LANGUAGE_QUESTION_COUNT,
  createStateQuizLanguage,
  currentQuestion,
  dispatchQuizLanguage,
  normalizeConfigQuizLanguage,
  quizLanguageSummary,
  spellBuiltText,
  type StateQuizLanguage,
} from '../src/index';

function answerCurrent(state: StateQuizLanguage, correct = true): StateQuizLanguage {
  const q = currentQuestion(state);
  if (q.kind === 'spell') {
    if (correct) {
      for (let ti = 0; ti < q.tiles.length; ti++) {
        const ch = q.answer[state.built.length];
        if (ch !== undefined) {
          const pick = q.tiles.find((t) => t.ch === ch && !state.built.includes(t.id));
          if (pick) state = dispatchQuizLanguage(state, { type: 'take-tile', tileId: pick.id }).state;
        }
      }
    } else {
      const first = q.tiles[0]!;
      state = dispatchQuizLanguage(state, { type: 'take-tile', tileId: first.id }).state;
    }
    return dispatchQuizLanguage(state, { type: 'submit-spell' }).state;
  }
  const options = q.options;
  const want = correct ? q.answer : (options.find((o) => o !== q.answer) as string);
  return dispatchQuizLanguage(state, { type: 'choose', index: options.indexOf(want) }).state;
}

describe('@games/kernel-quiz-language', () => {
  it('normalizes config and exposes all three languages', () => {
    expect(normalizeConfigQuizLanguage({ lang: 'fr', difficulty: 'hard' })).toEqual({ lang: 'fr', difficulty: 'hard' });
    expect(normalizeConfigQuizLanguage({ lang: 'de', difficulty: 'insane' })).toEqual({ lang: 'en', difficulty: 'normal' });
    expect(normalizeConfigQuizLanguage(null)).toEqual({ lang: 'en', difficulty: 'normal' });
    expect(Object.keys(QUIZ_LANGUAGE_LANGS)).toEqual(['en', 'ja', 'fr']);
    for (const spec of Object.values(QUIZ_LANGUAGE_LANGS)) {
      expect(spec.words.length).toBeGreaterThanOrEqual(QUIZ_LANGUAGE_QUESTION_COUNT);
      const meanings = new Set(spec.words.map((w) => w.meaning));
      const terms = new Set(spec.words.map((w) => w.term));
      expect(meanings.size).toBe(spec.words.length);
      expect(terms.size).toBe(spec.words.length);
    }
  });

  it('builds deterministic 8-question rounds with valid options and tiles', () => {
    const a = createStateQuizLanguage(42, { lang: 'en', difficulty: 'normal' });
    const b = createStateQuizLanguage(42, { lang: 'en', difficulty: 'normal' });
    expect(a.total).toBe(QUIZ_LANGUAGE_QUESTION_COUNT);
    expect(a.questions.map((q) => `${q.kind}:${q.term}:${q.options.join(',')}`)).toEqual(
      b.questions.map((q) => `${q.kind}:${q.term}:${q.options.join(',')}`),
    );
    expect(a.hearts).toBe(3);
    const kinds = new Set(a.questions.map((q) => q.kind));
    expect(kinds.has('spell')).toBe(true);
    expect(kinds.has('listen')).toBe(true);
    for (const q of a.questions) {
      if (q.kind === 'spell') {
        expect(q.tiles.length).toBe(q.term.length + 2);
        const sorted = q.tiles.map((t) => t.ch).sort().join('');
        for (const ch of q.term) expect(sorted).toContain(ch);
      } else {
        expect(q.options.length).toBe(4);
        expect(q.options).toContain(q.answer);
        expect(new Set(q.options).size).toBe(4);
      }
    }
  });

  it('grades choices, tracks streak multiplier and advances', () => {
    let s = createStateQuizLanguage(7, { lang: 'en', difficulty: 'easy' });
    const first = currentQuestion(s);
    expect(first.kind).toBe('meaning');
    const wrongIdx = first.options.findIndex((o) => o !== first.answer);
    let res = dispatchQuizLanguage(s, { type: 'choose', index: wrongIdx });
    s = res.state;
    expect(s.wrong).toBe(1);
    expect(s.hearts).toBe(2);
    expect(s.streak).toBe(0);
    expect(res.events).toEqual(['wrong']);
    expect(dispatchQuizLanguage(s, { type: 'choose', index: 0 }).events).toEqual(['invalid']);
    res = dispatchQuizLanguage(s, { type: 'advance' });
    s = res.state;
    expect(s.index).toBe(1);
    expect(s.phase).toBe('asking');
    s = answerCurrent(s, true);
    expect(s.correct).toBe(1);
    expect(s.score).toBeGreaterThan(0);
    expect(s.streak).toBe(1);
    s = dispatchQuizLanguage(s, { type: 'advance' }).state;
    s = answerCurrent(s, true);
    expect(s.streak).toBe(2);
    expect(s.lastPoints).toBeGreaterThan(100);
  });

  it('handles spelling tiles, erase, submit and rejection of duplicate tiles', () => {
    let s = createStateQuizLanguage(11, { lang: 'ja', difficulty: 'normal' });
    while (currentQuestion(s).kind !== 'spell') {
      s = answerCurrent(s, true);
      s = dispatchQuizLanguage(s, { type: 'advance' }).state;
    }
    const q = currentQuestion(s);
    expect(q.kind).toBe('spell');
    // Wrong first tile then erase.
    const wrongTile = q.tiles.find((t) => t.ch !== q.answer[0])!;
    s = dispatchQuizLanguage(s, { type: 'take-tile', tileId: wrongTile.id }).state;
    expect(spellBuiltText(s)).toBe(wrongTile.ch);
    expect(dispatchQuizLanguage(s, { type: 'take-tile', tileId: wrongTile.id }).events).toEqual(['invalid']);
    s = dispatchQuizLanguage(s, { type: 'erase' }).state;
    expect(spellBuiltText(s)).toBe('');
    expect(dispatchQuizLanguage(s, { type: 'submit-spell' }).events).toEqual(['invalid']);
    // Spell correctly.
    for (let i = 0; i < q.answer.length; i++) {
      const tile = q.tiles.find((t) => t.ch === q.answer[i] && !s.built.includes(t.id))!;
      s = dispatchQuizLanguage(s, { type: 'take-tile', tileId: tile.id }).state;
    }
    expect(spellBuiltText(s)).toBe(q.answer);
    const res = dispatchQuizLanguage(s, { type: 'submit-spell' });
    expect(res.events).toEqual(['correct']);
    expect(res.state.correct).toBe(3);
    expect(res.state.score).toBeGreaterThan(0);
  });

  it('ends early after three mistakes and reports a non-cleared summary', () => {
    let s = createStateQuizLanguage(3, { lang: 'fr', difficulty: 'easy' });
    for (let i = 0; i < 3; i++) {
      s = answerCurrent(s, false);
      expect(s.hearts).toBe(2 - i);
      s = dispatchQuizLanguage(s, { type: 'advance' }).state;
    }
    expect(s.status).toBe('done');
    expect(s.phase).toBe('done');
    const sum = quizLanguageSummary(s);
    expect(sum.cleared).toBe(false);
    expect(sum.stars).toBe(0);
    expect(sum.accuracy).toBe(0);
    expect(dispatchQuizLanguage(s, { type: 'advance' }).events).toEqual(['invalid']);
  });

  it('completes a perfect round with 3 stars and S-rank accuracy', () => {
    let s = createStateQuizLanguage(19, { lang: 'en', difficulty: 'hard' });
    for (let i = 0; i < s.total; i++) {
      s = answerCurrent(s, true);
      expect(s.phase).toBe('feedback');
      const r = dispatchQuizLanguage(s, { type: 'advance' });
      s = r.state;
      if (i < s.total - 1) expect(r.events).toEqual(['advance']);
      else expect(r.events).toEqual(['done']);
    }
    expect(s.status).toBe('done');
    const sum = quizLanguageSummary(s);
    expect(sum.cleared).toBe(true);
    expect(sum.correct).toBe(8);
    expect(sum.accuracy).toBe(100);
    expect(sum.stars).toBe(3);
    expect(sum.bestStreak).toBe(8);
    expect(sum.score).toBeGreaterThan(1000);
  });
});