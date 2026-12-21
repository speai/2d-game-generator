import { describe, expect, it } from 'vitest';
import {
  createStateQuizTyping,
  dispatchQuizTyping,
  normalizeConfigQuizTyping,
  TYPING_ROUNDS,
  TYPING_SENTENCES,
  TYPING_WORDS,
  typingOverallAccuracy,
  typingQueue,
} from '../src/index';

describe('kernel-quiz-typing config & queues', () => {
  it('normalizes config and builds deterministic five-prompt queues for all six combos', () => {
    expect(normalizeConfigQuizTyping(undefined)).toEqual({ lang: 'en', mode: 'words' });
    expect(normalizeConfigQuizTyping({ lang: 'zh', mode: 'mixed' })).toEqual({ lang: 'zh', mode: 'mixed' });
    expect(normalizeConfigQuizTyping({ lang: 'fr', mode: 'x' })).toEqual({ lang: 'en', mode: 'words' });
    for (const lang of ['en', 'zh'] as const) {
      for (const mode of ['words', 'sentences', 'mixed'] as const) {
        const q1 = typingQueue(321, { lang, mode });
        const q2 = typingQueue(321, { lang, mode });
        expect(q1).toEqual(q2);
        expect(q1).toHaveLength(TYPING_ROUNDS);
        expect(new Set(q1).size).toBe(TYPING_ROUNDS);
        q1.forEach((prompt, i) => {
          if (mode === 'words') expect(TYPING_WORDS[lang]).toContain(prompt);
          else if (mode === 'sentences') expect(TYPING_SENTENCES[lang]).toContain(prompt);
          else if (i % 2 === 0) expect(TYPING_WORDS[lang]).toContain(prompt);
          else expect(TYPING_SENTENCES[lang]).toContain(prompt);
        });
      }
    }
    expect(typingQueue(1, { lang: 'en', mode: 'words' })).not.toEqual(typingQueue(1, { lang: 'zh', mode: 'words' }));
  });
});

describe('kernel-quiz-typing live input', () => {
  it('boots with a pending prompt and tracks partial input', () => {
    const s = createStateQuizTyping(99, { lang: 'en', mode: 'sentences' });
    expect(s).toMatchObject({
      total: 5,
      round: 0,
      prompt: typingQueue(99, { lang: 'en', mode: 'sentences' })[0],
      input: '',
      typedChars: 0,
      correctChars: 0,
      progress: 0,
      score: 0,
      skipped: 0,
      status: 'playing',
      lastEvent: '',
    });
    expect(s.states).toHaveLength(Array.from(s.prompt).length);
    expect(s.states.every((x) => x === 'pending')).toBe(true);
    const chars = Array.from(s.prompt);
    const part = chars.slice(0, 3).join('');
    const r = dispatchQuizTyping(s, { type: 'input', value: part });
    expect(r.events).toEqual(['input']);
    expect(r.state).toMatchObject({ input: part, typedChars: 3, correctChars: 3, progress: 3 / chars.length, lastEvent: 'input', lineKeys: 3, lineMistakes: 0 });
    expect(r.state.states.slice(0, 3)).toEqual(['correct', 'correct', 'correct']);
    expect(r.state.states[3]).toBe('pending');
  });

  it('counts a mistyped character and its correction in keystrokes and mistakes', () => {
    let s = createStateQuizTyping(12, { lang: 'en', mode: 'words' });
    const chars = Array.from(s.prompt);
    const wrongFirst = chars[0] === 'Z' ? 'Y' : 'Z';
    s = dispatchQuizTyping(s, { type: 'input', value: wrongFirst }).state;
    expect(s).toMatchObject({ typedChars: 1, correctChars: 0, lineKeys: 1, lineMistakes: 1, mistakes: 1 });
    expect(s.states[0]).toBe('wrong');
    // replace first char with the right one, then append the rest one by one
    let current = chars[0] as string;
    s = dispatchQuizTyping(s, { type: 'input', value: current }).state;
    expect(s).toMatchObject({ lineKeys: 2, lineMistakes: 1, correctChars: 1 });
    for (let i = 1; i < chars.length; i++) {
      current += chars[i];
      s = dispatchQuizTyping(s, { type: 'input', value: current }).state;
    }
    expect(s.round).toBe(1);
    expect(s.lastEvent).toBe('line');
    expect(s.lastPoints).toBe(Math.max(10, chars.length * 10 - 15));
    expect(s.lastAccuracy).toBeCloseTo(chars.length / (chars.length + 1), 10);
    expect(s.score).toBe(Math.max(10, chars.length * 10 - 15));
    expect(s.keystrokes).toBe(chars.length + 1);
    expect(s.mistakes).toBe(1);
    expect(s.lineKeys).toBe(0);
    expect(s.lineMistakes).toBe(0);
    expect(s.input).toBe('');
    expect(s.prompt).toBe(s.queue[1]);
  });
});

describe('kernel-quiz-typing completion, skip, reset', () => {
  it('completes five exact lines with exact score and totals', () => {
    let s = createStateQuizTyping(2026, { lang: 'zh', mode: 'mixed' });
    const expectedChars = s.queue.reduce((sum, line) => sum + Array.from(line).length, 0);
    let lastEvents: string[] = [];
    for (let i = 0; i < 5; i++) {
      const before = s.prompt;
      const r = dispatchQuizTyping(s, { type: 'input', value: before + 'extra' }); // extra is clamped
      s = r.state;
      lastEvents = r.events;
      if (i < 4) {
        expect(r.events).toEqual(['line']);
        expect(s.lastLine).toBe(before);
        expect(s.lastEvent).toBe('line');
        expect(s.lastAccuracy).toBe(1);
        expect(s.lastPoints).toBe(Array.from(before).length * 10);
      }
    }
    expect(lastEvents).toEqual(['line', 'done']);
    expect(s).toMatchObject({
      status: 'done',
      round: 5,
      score: expectedChars * 10,
      totalCorrectChars: expectedChars,
      totalTargetChars: expectedChars,
      skipped: 0,
      lastEvent: 'done',
      lastSkipped: false,
    });
    expect(typingOverallAccuracy(s)).toBe(1);
    expect(dispatchQuizTyping(s, { type: 'input', value: 'a' }).events).toEqual([]);
    expect(dispatchQuizTyping(s, { type: 'skip' }).events).toEqual([]);
  });

  it('skip advances without points and reduces overall accuracy', () => {
    let s = createStateQuizTyping(8, { lang: 'en', mode: 'words' });
    const skippedPrompt = s.prompt;
    const skippedLen = Array.from(skippedPrompt).length;
    const r = dispatchQuizTyping(s, { type: 'skip' });
    expect(r.events).toEqual(['skip']);
    s = r.state;
    expect(s).toMatchObject({
      round: 1,
      prompt: s.queue[1],
      skipped: 1,
      totalTargetChars: skippedLen,
      totalCorrectChars: 0,
      lastEvent: 'skip',
      lastLine: skippedPrompt,
      lastSkipped: true,
      lastPoints: 0,
      lastAccuracy: 0,
      score: 0,
    });
    for (let i = 1; i < 5; i++) {
      const res = dispatchQuizTyping(s, { type: 'input', value: s.prompt });
      s = res.state;
    }
    expect(s.status).toBe('done');
    expect(s.skipped).toBe(1);
    expect(s.score).toBeGreaterThan(0);
    expect(typingOverallAccuracy(s)).toBeLessThan(1);
    expect(typingOverallAccuracy(s)).toBeCloseTo(s.totalCorrectChars / s.totalTargetChars, 10);
  });

  it('skip on the last prompt finishes the run', () => {
    let s = createStateQuizTyping(44, { lang: 'en', mode: 'words' });
    for (let i = 0; i < 4; i++) s = dispatchQuizTyping(s, { type: 'skip' }).state;
    const r = dispatchQuizTyping(s, { type: 'skip' });
    expect(r.events).toEqual(['skip', 'done']);
    expect(r.state).toMatchObject({ status: 'done', round: 5, skipped: 5, score: 0, lastEvent: 'done' });
  });

  it('reset restores the same prompts and clears progress', () => {
    let s = createStateQuizTyping(17, { lang: 'en', mode: 'mixed' });
    const q = [...s.queue];
    s = dispatchQuizTyping(s, { type: 'input', value: s.prompt }).state;
    s = dispatchQuizTyping(s, { type: 'skip' }).state;
    const r = dispatchQuizTyping(s, { type: 'reset' });
    expect(r.events).toEqual(['reset']);
    expect(r.state.queue).toEqual(q);
    expect(r.state).toMatchObject({
      round: 0,
      prompt: q[0],
      input: '',
      score: 0,
      skipped: 0,
      totalCorrectChars: 0,
      totalTargetChars: 0,
      status: 'playing',
      lastEvent: 'reset',
    });
  });

  it('ignores unchanged and empty inputs safely', () => {
    const s = createStateQuizTyping(5, { lang: 'en', mode: 'words' });
    const r = dispatchQuizTyping(s, { type: 'input', value: '' });
    expect(r.events).toEqual([]);
    expect(r.state).toBe(s);
  });
});