export type TriviaBank = 'starter' | 'classic' | 'master';
export type TriviaMode = 'classic' | 'streak';
export type TriviaStatus = 'playing' | 'finished';

export interface TriviaQuestion {
  readonly id: string;
  readonly q: string;
  readonly options: readonly [string, string, string, string];
  /** Index into `options`. */
  readonly answer: 0 | 1 | 2 | 3;
  readonly explain: string;
}

export interface ConfigTrivia {
  bank?: TriviaBank;
  /** Questions per round: 10, 15 or 20. */
  count?: number;
  mode?: TriviaMode;
}

/** One dealt question: `options` is a permutation (displayed position -> original option index). */
export interface QuizItem {
  readonly qid: string;
  readonly options: readonly number[];
  /** Displayed position of the correct answer. */
  readonly answer: number;
}

export interface AnswerRecord {
  readonly qid: string;
  readonly picked: number;
  readonly correct: boolean;
  readonly gained: number;
}

export interface StateTrivia {
  readonly bank: TriviaBank;
  readonly mode: TriviaMode;
  readonly count: number;
  readonly deck: readonly QuizItem[];
  readonly index: number;
  /** -1 while the current question has not been answered yet. */
  readonly picked: number;
  readonly answers: readonly AnswerRecord[];
  readonly score: number;
  readonly streak: number;
  readonly bestStreak: number;
  readonly correctCount: number;
  readonly status: TriviaStatus;
  readonly rngState: number;
}

export type CommandTrivia =
  | { readonly type: 'answer'; readonly choice: number }
  | { readonly type: 'next' };

export type EventTrivia =
  | {
      readonly type: 'answer';
      readonly qid: string;
      readonly choice: number;
      readonly correct: boolean;
      readonly answerPos: number;
      readonly gained: number;
      readonly streak: number;
      readonly explain: string;
    }
  | { readonly type: 'next'; readonly index: number }
  | { readonly type: 'finish'; readonly score: number; readonly correct: number; readonly total: number }
  | { readonly type: 'invalid'; readonly reason: 'finished' | 'range' | 'answered' | 'not-answered' };