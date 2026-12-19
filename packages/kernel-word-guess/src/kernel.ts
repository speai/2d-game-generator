import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import type {
  CommandWordGuess,
  ConfigWordGuess,
  EventWordGuess,
  GuessRow,
  StateWordGuess,
  WordGuessLang,
  WordGuessLength,
  WordGuessMark,
} from './types';
import { wordsFor } from './words';

export const KERNEL_ID = 'quiz-word-guess';
export const KERNEL_VERSION = '1.0.0';

export interface NormalizedConfigWordGuess {
  lang: WordGuessLang;
  length: WordGuessLength;
  triesMax: number;
}

export function normalizeConfigWordGuess(config: ConfigWordGuess | undefined): NormalizedConfigWordGuess {
  const lang: WordGuessLang = config?.lang === 'zh' ? 'zh' : 'en';
  const length: WordGuessLength = config?.length === 4 ? 4 : 5;
  const raw = Number(config?.tries);
  const triesMax = raw === 8 ? 8 : 6;
  return { lang, length, triesMax };
}

/** Two-pass WordGuess scoring with duplicate-letter accounting. */
export function scoreGuess(answer: string, guess: string): WordGuessMark[] {
  const n = answer.length;
  const marks: WordGuessMark[] = new Array<WordGuessMark>(n).fill('miss');
  const remaining = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const a = answer[i] as string;
    const g = guess[i] as string;
    if (a === g) marks[i] = 'hit';
    else remaining.set(a, (remaining.get(a) ?? 0) + 1);
  }
  for (let i = 0; i < n; i++) {
    if (marks[i] === 'hit') continue;
    const g = guess[i] as string;
    const left = remaining.get(g) ?? 0;
    if (left > 0) {
      marks[i] = 'present';
      remaining.set(g, left - 1);
    }
  }
  return marks;
}

/** Deterministic candidate-character pool for zh mode (always contains every answer character). */
export function buildCharPool(answer: string, lang: WordGuessLang, length: WordGuessLength, rng: Rng): string[] {
  if (lang !== 'zh') return [];
  const answerChars = Array.from(new Set(answer.split('')));
  const extra: string[] = [];
  const seen = new Set(answerChars);
  for (const word of wordsFor('zh', length)) {
    for (const ch of word.split('')) {
      if (seen.has(ch)) continue;
      seen.add(ch);
      extra.push(ch);
    }
  }
  const shuffledExtra = rng.shuffle(extra);
  const target = length === 4 ? 16 : 18;
  const picked = shuffledExtra.slice(0, Math.max(0, target - answerChars.length));
  return rng.shuffle([...answerChars, ...picked]);
}

function dictSet(lang: WordGuessLang, length: WordGuessLength): Set<string> {
  return new Set(wordsFor(lang, length));
}

function createInitialState(seed: number, config: ConfigWordGuess = {}): StateWordGuess {
  const cfg = normalizeConfigWordGuess(config);
  const rng = new Rng(seed);
  const words = wordsFor(cfg.lang, cfg.length);
  const answer = rng.pick(words);
  const pool = buildCharPool(answer, cfg.lang, cfg.length, rng);
  return {
    lang: cfg.lang,
    length: cfg.length,
    triesMax: cfg.triesMax,
    answer,
    guesses: [],
    status: 'playing',
    pool,
    rngState: rng.state,
  };
}

function dispatch(state: StateWordGuess, command: CommandWordGuess): StepResult<StateWordGuess, EventWordGuess> {
  if (command.type !== 'guess') return { state, events: [{ type: 'invalid', reason: 'finished' }] };
  if (state.status !== 'playing') return { state, events: [{ type: 'invalid', reason: 'finished' }] };
  const raw = typeof command.guess === 'string' ? command.guess.trim() : '';
  const guess = state.lang === 'en' ? raw.toUpperCase() : raw;
  if (Array.from(guess).length !== state.length) return { state, events: [{ type: 'invalid', reason: 'length' }] };
  if (state.lang === 'en' && !/^[A-Z]+$/.test(guess)) return { state, events: [{ type: 'invalid', reason: 'chars' }] };
  if (!dictSet(state.lang, state.length).has(guess)) return { state, events: [{ type: 'invalid', reason: 'dict' }] };

  const row: GuessRow = { guess, marks: scoreGuess(state.answer, guess) };
  const guesses = [...state.guesses, row];
  const index = guesses.length - 1;
  const events: EventWordGuess[] = [{ type: 'guess', index, row }];
  if (guess === state.answer) {
    events.push({ type: 'win' });
    return { state: { ...state, guesses, status: 'won' }, events };
  }
  if (guesses.length >= state.triesMax) {
    events.push({ type: 'lose', answer: state.answer });
    return { state: { ...state, guesses, status: 'lost' }, events };
  }
  return { state: { ...state, guesses }, events };
}

function checksum(state: StateWordGuess): string {
  return fnv1a(
    JSON.stringify({
      lang: state.lang,
      length: state.length,
      triesMax: state.triesMax,
      answer: state.answer,
      guesses: state.guesses.map((g) => `${g.guess}:${g.marks.join('')}`),
      status: state.status,
      pool: state.pool.join(''),
      rngState: state.rngState,
    }),
  );
}

export const kernelWordGuess: GameKernel<StateWordGuess, CommandWordGuess, EventWordGuess, ConfigWordGuess> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'turn-based',
  createInitialState,
  dispatch,
  isTerminal: (state) => state.status !== 'playing',
  score: (state) => (state.status === 'won' ? Math.max(1, state.triesMax - state.guesses.length + 1) * 100 : 0),
  checksum,
};