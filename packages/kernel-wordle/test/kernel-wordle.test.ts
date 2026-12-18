import { describe, expect, it } from 'vitest';
import { Rng } from '@games/core';
import {
  buildCharPool,
  kernelWordle,
  normalizeConfigWordle,
  scoreGuess,
  wordsFor,
  type ConfigWordle,
  type StateWordle,
} from '../src/index';

function stateWith(answer: string, over: Partial<StateWordle> = {}): StateWordle {
  const lang = /[A-Z]/.test(answer) ? 'en' : 'zh';
  const length = Array.from(answer).length as 4 | 5;
  return {
    lang,
    length,
    triesMax: 6,
    answer,
    guesses: [],
    status: 'playing',
    pool: lang === 'zh' ? Array.from(new Set(answer + '春暖花开心想事成万事如意')) : [],
    rngState: 1,
    ...over,
  };
}

describe('kernel-wordle config & dictionaries', () => {
  it('normalizes defaults and accepts valid options only', () => {
    expect(normalizeConfigWordle(undefined)).toEqual({ lang: 'en', length: 5, triesMax: 6 });
    expect(normalizeConfigWordle({ lang: 'zh', length: 4, tries: 8 })).toEqual({ lang: 'zh', length: 4, triesMax: 8 });
    expect(normalizeConfigWordle({ lang: 'jp' as never, length: 9 as never, tries: 7 })).toEqual({ lang: 'en', length: 5, triesMax: 6 });
  });

  it('every dictionary has unique, correctly sized, clean entries', () => {
    for (const lang of ['en', 'zh'] as const) {
      for (const length of [4, 5] as const) {
        const words = wordsFor(lang, length);
        expect(words.length).toBeGreaterThanOrEqual(20);
        expect(new Set(words).size).toBe(words.length);
        for (const w of words) {
          expect(Array.from(w).length).toBe(length);
          if (lang === 'en') expect(w).toMatch(/^[A-Z]+$/);
          else expect(w).toMatch(/^[\u4e00-\u9fa5]+$/);
        }
      }
    }
  });

  it('picks the same answer for the same seed and covers all four banks', () => {
    for (const cfg of [
      { lang: 'en', length: 5 },
      { lang: 'en', length: 4 },
      { lang: 'zh', length: 4 },
      { lang: 'zh', length: 5 },
    ] as ConfigWordle[]) {
      const a = kernelWordle.createInitialState(123, cfg);
      const b = kernelWordle.createInitialState(123, cfg);
      expect(a.answer).toBe(b.answer);
      expect(kernelWordle.checksum(a)).toBe(kernelWordle.checksum(b));
      expect(a.answer).toHaveLength(cfg.length as number);
      expect(a.guesses).toEqual([]);
      expect(a.status).toBe('playing');
    }
  });

  it('zh pool contains every answer char with no duplicates and a bounded size', () => {
    const rng = new Rng(7);
    const pool = buildCharPool('春暖花开', 'zh', 4, rng);
    expect(pool.length).toBe(16);
    expect(new Set(pool).size).toBe(16);
    for (const ch of '春暖花开') expect(pool).toContain(ch);
    expect(buildCharPool('ABOUT', 'en', 5, new Rng(1))).toEqual([]);
  });
});

describe('scoreGuess', () => {
  it('marks exact hits, present letters and misses', () => {
    // CRANE vs SLATE: A and E hit; L/T/S are absent from CRANE; R is present but guessed as L.
    expect(scoreGuess('CRANE', 'SLATE')).toEqual(['miss', 'miss', 'hit', 'miss', 'hit']);
    expect(scoreGuess('CRANE', 'NACRE')).toEqual(['present', 'present', 'present', 'present', 'hit']);
  });

  it('accounts for duplicate letters (only as many presents as remain)', () => {
    // LEMON has one L and one O: guess HELLO -> E hits, first L and the O are present, second L misses.
    expect(scoreGuess('LEMON', 'HELLO')).toEqual(['miss', 'hit', 'present', 'miss', 'present']);
    // SPEED has two E's: guess EERIE has three -> two present, third misses.
    expect(scoreGuess('SPEED', 'EERIE')).toEqual(['present', 'present', 'miss', 'miss', 'miss']);
  });
});

describe('kernel-wordle dispatch', () => {
  it('wins when the answer is guessed and reports marks', () => {
    const s = stateWith('CRANE');
    const r = kernelWordle.dispatch(s, { type: 'guess', guess: 'crane' });
    expect(r.state.status).toBe('won');
    expect(r.state.guesses).toHaveLength(1);
    expect(r.events.map((e) => e.type)).toEqual(['guess', 'win']);
    expect(kernelWordle.score(r.state)).toBe(600);
    expect(kernelWordle.isTerminal(r.state)).toBe(true);
  });

  it('accepts a valid non-answer word and later loses after triesMax', () => {
    const answer = wordsFor('en', 5)[0] as string;
    const other = wordsFor('en', 5).find((w) => w !== answer) as string;
    let s = stateWith(answer, { triesMax: 2 });
    let r = kernelWordle.dispatch(s, { type: 'guess', guess: other.toLowerCase() });
    expect(r.state.status).toBe('playing');
    expect(r.state.guesses[0]?.guess).toBe(other);
    s = r.state;
    r = kernelWordle.dispatch(s, { type: 'guess', guess: other });
    expect(r.state.status).toBe('lost');
    expect(r.events.some((e) => e.type === 'lose' && e.answer === answer)).toBe(true);
    expect(kernelWordle.dispatch(r.state, { type: 'guess', guess: answer }).events[0]).toEqual({ type: 'invalid', reason: 'finished' });
  });

  it('rejects wrong length, non-letters, unknown words', () => {
    const s = stateWith('CRANE');
    expect(kernelWordle.dispatch(s, { type: 'guess', guess: 'CAT' }).events[0]).toEqual({ type: 'invalid', reason: 'length' });
    expect(kernelWordle.dispatch(s, { type: 'guess', guess: 'CR4NE' }).events[0]).toEqual({ type: 'invalid', reason: 'chars' });
    expect(kernelWordle.dispatch(s, { type: 'guess', guess: 'ZZZZZ' }).events[0]).toEqual({ type: 'invalid', reason: 'dict' });
    expect(kernelWordle.dispatch(s, { type: 'guess', guess: 'ZZZZZ' }).state).toBe(s);
  });

  it('plays zh mode with dictionary validation', () => {
    const answer = wordsFor('zh', 4)[0] as string;
    const other = wordsFor('zh', 4).find((w) => w !== answer) as string;
    let s = stateWith(answer, { triesMax: 6 });
    const bad = kernelWordle.dispatch(s, { type: 'guess', guess: '春夏秋冬'.replace('春夏', '春天') });
    expect(bad.events[0]).toEqual({ type: 'invalid', reason: 'dict' });
    let r = kernelWordle.dispatch(s, { type: 'guess', guess: other });
    expect(r.state.guesses).toHaveLength(1);
    s = r.state;
    r = kernelWordle.dispatch(s, { type: 'guess', guess: answer });
    expect(r.state.status).toBe('won');
  });

  it('is deterministic for identical inputs', () => {
    const s = stateWith('APPLE');
    const w = wordsFor('en', 5).find((x) => x !== 'APPLE') as string;
    const a = kernelWordle.dispatch(s, { type: 'guess', guess: w });
    const b = kernelWordle.dispatch(s, { type: 'guess', guess: w });
    expect(a.state).toEqual(b.state);
    expect(kernelWordle.checksum(a.state)).toBe(kernelWordle.checksum(b.state));
  });
});