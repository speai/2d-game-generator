export type WordleLang = 'en' | 'zh';
export type WordleLength = 4 | 5;
export type WordleMark = 'hit' | 'present' | 'miss';
export type WordleStatus = 'playing' | 'won' | 'lost';

export interface ConfigWordle {
  /** Word bank language. Default 'en'. */
  lang?: WordleLang;
  /** Word length: 4 or 5. Default 5. */
  length?: WordleLength;
  /** Allowed guesses: 6 or 8. Default 6. */
  tries?: number;
}

export interface GuessRow {
  readonly guess: string;
  readonly marks: readonly WordleMark[];
}

export interface StateWordle {
  readonly lang: WordleLang;
  readonly length: WordleLength;
  readonly triesMax: number;
  readonly answer: string;
  readonly guesses: readonly GuessRow[];
  readonly status: WordleStatus;
  /** Candidate characters for zh mode (always includes every character of the answer); empty for en. */
  readonly pool: readonly string[];
  readonly rngState: number;
}

export type CommandWordle = { readonly type: 'guess'; readonly guess: string };

export type EventWordle =
  | { readonly type: 'guess'; readonly index: number; readonly row: GuessRow }
  | { readonly type: 'win' }
  | { readonly type: 'lose'; readonly answer: string }
  | { readonly type: 'invalid'; readonly reason: 'finished' | 'length' | 'chars' | 'dict' };