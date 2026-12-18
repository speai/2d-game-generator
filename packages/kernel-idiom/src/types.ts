export type IdiomBank = 'starter' | 'classic' | 'master';
export type IdiomStatus = 'playing' | 'finished';

export interface IdiomEntry {
  readonly idiom: string;
  readonly meaning: string;
  readonly bank: IdiomBank;
}

export interface IdiomQuestion {
  readonly idiom: string;
  readonly meaning: string;
  readonly options: readonly string[];
  readonly answer: number;
  /** First character followed by circles, shown only when the hint option is on. */
  readonly hint: string;
}

export interface ConfigIdiom {
  bank?: IdiomBank;
  count?: number;
  hint?: boolean;
}

export interface StateIdiom {
  readonly bank: IdiomBank;
  readonly count: number;
  readonly hintEnabled: boolean;
  readonly questions: readonly IdiomQuestion[];
  readonly index: number;
  /** Option picked for the current question, or -1 before answering. */
  readonly picked: number;
  readonly correct: number;
  readonly streak: number;
  readonly bestStreak: number;
  /** Per-question outcome for questions already answered. */
  readonly results: readonly boolean[];
  readonly status: IdiomStatus;
  readonly rngState: number;
}

export type CommandIdiom =
  | { readonly type: 'answer'; readonly option: number }
  | { readonly type: 'next' };

export type EventIdiom =
  | { readonly type: 'answer'; readonly index: number; readonly option: number; readonly correct: boolean; readonly correctIndex: number }
  | { readonly type: 'next'; readonly index: number }
  | { readonly type: 'finish'; readonly correct: number; readonly total: number; readonly bestStreak: number }
  | { readonly type: 'invalid' };