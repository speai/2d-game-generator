export type WordGuessLang = 'en' | 'zh';
export type WordGuessLength = 4 | 5;
export type WordGuessMark = 'hit' | 'present' | 'miss';
export type WordGuessStatus = 'playing' | 'won' | 'lost';

export interface ConfigWordGuess {
  /** Word bank language. Default 'en'. */
  lang?: WordGuessLang;
  /** Word length: 4 or 5. Default 5. */
  length?: WordGuessLength;
  /** Allowed guesses: 6 or 8. Default 6. */
  tries?: number;
}

export interface GuessRow {
  readonly guess: string;
  readonly marks: readonly WordGuessMark[];
}

export interface StateWordGuess {
  readonly lang: WordGuessLang;
  readonly length: WordGuessLength;
  readonly triesMax: number;
  readonly answer: string;
  readonly guesses: readonly GuessRow[];
  readonly status: WordGuessStatus;
  /** Candidate characters for zh mode (always includes every character of the answer); empty for en. */
  readonly pool: readonly string[];
  readonly rngState: number;
}

export type CommandWordGuess = { readonly type: 'guess'; readonly guess: string };

export type EventWordGuess =
  | { readonly type: 'guess'; readonly index: number; readonly row: GuessRow }
  | { readonly type: 'win' }
  | { readonly type: 'lose'; readonly answer: string }
  | { readonly type: 'invalid'; readonly reason: 'finished' | 'length' | 'chars' | 'dict' };