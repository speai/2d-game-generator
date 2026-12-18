import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import { TRIVIA_BANKS, questionById } from './bank';
import type {
  CommandTrivia,
  ConfigTrivia,
  EventTrivia,
  QuizItem,
  StateTrivia,
  TriviaBank,
  TriviaMode,
} from './types';

export const KERNEL_ID = 'trivia';
export const KERNEL_VERSION = '1.0.0';
export const TRIVIA_COUNTS = [10, 15, 20] as const;
export const TRIVIA_MODES: readonly TriviaMode[] = ['classic', 'streak'];
export const TRIVIA_BANK_IDS: readonly TriviaBank[] = ['starter', 'classic', 'master'];
export const STREAK_STEP_BONUS = 2;
export const STREAK_MAX_BONUS_LEVEL = 5;

export interface NormalizedTriviaConfig {
  readonly bank: TriviaBank;
  readonly count: number;
  readonly mode: TriviaMode;
}

export function normalizeConfigTrivia(config: ConfigTrivia = {}): NormalizedTriviaConfig {
  const bank: TriviaBank = config.bank && (TRIVIA_BANK_IDS as readonly string[]).includes(config.bank) ? config.bank : 'starter';
  const maxCount = TRIVIA_BANKS[bank].length;
  let count = 10;
  if (typeof config.count === 'number' && Number.isFinite(config.count)) {
    const rounded = Math.round(config.count);
    count = rounded >= 15 ? (rounded >= 20 ? 20 : 15) : 10;
  }
  count = Math.min(count, maxCount);
  const mode: TriviaMode = config.mode === 'streak' ? 'streak' : 'classic';
  return { bank, count, mode };
}

export function scoreForAnswer(mode: TriviaMode, currentStreak: number, correct: boolean): number {
  if (!correct) return 0;
  if (mode !== 'streak') return 10;
  return 10 + Math.min(Math.max(currentStreak, 0), STREAK_MAX_BONUS_LEVEL) * STREAK_STEP_BONUS;
}

function dealDeck(bank: TriviaBank, count: number, rng: Rng): QuizItem[] {
  const pool = TRIVIA_BANKS[bank];
  const order = rng.shuffle(pool.map((_, i) => i)).slice(0, count);
  return order.map((qi) => {
    const q = pool[qi] as (typeof pool)[number];
    const perm = rng.shuffle([0, 1, 2, 3]);
    return { qid: q.id, options: perm, answer: perm.indexOf(q.answer) } satisfies QuizItem;
  });
}

function invalid(state: StateTrivia, reason: Extract<EventTrivia, { type: 'invalid' }>['reason']): StepResult<StateTrivia, EventTrivia> {
  return { state, events: [{ type: 'invalid', reason }] };
}

export const kernelTrivia: GameKernel<StateTrivia, CommandTrivia, EventTrivia, ConfigTrivia> = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'turn-based',

  createInitialState(seed: number, config?: ConfigTrivia): StateTrivia {
    const cfg = normalizeConfigTrivia(config);
    const rng = new Rng(seed >>> 0);
    const deck = dealDeck(cfg.bank, cfg.count, rng);
    return {
      bank: cfg.bank,
      mode: cfg.mode,
      count: deck.length,
      deck,
      index: 0,
      picked: -1,
      answers: [],
      score: 0,
      streak: 0,
      bestStreak: 0,
      correctCount: 0,
      status: 'playing',
      rngState: rng.state,
    };
  },

  dispatch(state: StateTrivia, cmd: CommandTrivia): StepResult<StateTrivia, EventTrivia> {
    if (state.status !== 'playing') return invalid(state, 'finished');
    if (cmd.type === 'answer') {
      if (state.picked !== -1) return invalid(state, 'answered');
      if (!Number.isInteger(cmd.choice) || cmd.choice < 0 || cmd.choice > 3) return invalid(state, 'range');
      const item = state.deck[state.index] as QuizItem;
      const correct = cmd.choice === item.answer;
      const gained = scoreForAnswer(state.mode, state.streak, correct);
      const streak = correct ? state.streak + 1 : 0;
      const next: StateTrivia = {
        ...state,
        picked: cmd.choice,
        answers: [...state.answers, { qid: item.qid, picked: cmd.choice, correct, gained }],
        score: state.score + gained,
        streak,
        bestStreak: Math.max(state.bestStreak, streak),
        correctCount: state.correctCount + (correct ? 1 : 0),
      };
      return {
        state: next,
        events: [
          {
            type: 'answer',
            qid: item.qid,
            choice: cmd.choice,
            correct,
            answerPos: item.answer,
            gained,
            streak,
            explain: questionById(item.qid).explain,
          },
        ],
      };
    }
    if (cmd.type === 'next') {
      if (state.picked === -1) return invalid(state, 'not-answered');
      if (state.index + 1 >= state.deck.length) {
        const done: StateTrivia = { ...state, status: 'finished' };
        return {
          state: done,
          events: [{ type: 'finish', score: done.score, correct: done.correctCount, total: done.count }],
        };
      }
      const advanced: StateTrivia = { ...state, index: state.index + 1, picked: -1 };
      return { state: advanced, events: [{ type: 'next', index: advanced.index }] };
    }
    return invalid(state, 'range');
  },

  isTerminal(state: StateTrivia): boolean {
    return state.status === 'finished';
  },

  score(state: StateTrivia): number {
    return state.score;
  },

  checksum(state: StateTrivia): string {
    const sig = [
      state.bank,
      state.mode,
      state.count,
      state.index,
      state.picked,
      state.score,
      state.streak,
      state.bestStreak,
      state.correctCount,
      state.status,
      state.deck.map((d) => `${d.qid}:${d.options.join('.')}:${d.answer}`).join(','),
      state.answers.map((a) => `${a.qid}:${a.picked}:${a.correct ? 1 : 0}`).join(','),
    ].join('|');
    return fnv1a(sig);
  },
};