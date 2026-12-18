import { Rng, fnv1a, type GameKernel, type StepResult } from '@games/core';
import { ALL_IDIOMS, IDIOM_BANKS } from './idioms';
import type {
  CommandIdiom,
  ConfigIdiom,
  EventIdiom,
  IdiomBank,
  IdiomQuestion,
  StateIdiom,
} from './types';

export const KERNEL_ID = 'quiz-idiom';
export const KERNEL_VERSION = '1.0.0';

export const IDIOM_COUNTS: readonly number[] = [5, 10, 15, 20];

export interface NormalizedConfigIdiom {
  bank: IdiomBank;
  count: number;
  hint: boolean;
}

export function normalizeConfigIdiom(config: ConfigIdiom | undefined): NormalizedConfigIdiom {
  const b = config?.bank;
  const bank: IdiomBank = b === 'classic' || b === 'master' ? b : 'starter';
  const max = IDIOM_BANKS[bank].length;
  const rawCount = Number(config?.count);
  const count = IDIOM_COUNTS.includes(rawCount) ? Math.min(rawCount, max) : Math.min(10, max);
  return { bank, count, hint: config?.hint === true };
}

function hintFor(idiom: string): string {
  const chars = Array.from(idiom);
  return chars.length <= 1 ? idiom : `${chars[0]}${'○'.repeat(chars.length - 1)}`;
}

/** Builds a deterministic quiz round: shuffled bank + three distractors per question. */
export function buildQuestions(seed: number, bank: IdiomBank, count: number): { questions: IdiomQuestion[]; rngState: number } {
  const rng = new Rng(seed);
  const pool = rng.shuffle(IDIOM_BANKS[bank]).slice(0, Math.max(1, Math.min(count, IDIOM_BANKS[bank].length)));
  const questions: IdiomQuestion[] = pool.map((entry) => {
    const others = rng
      .shuffle(ALL_IDIOMS.filter((e) => e.idiom !== entry.idiom))
      .slice(0, 3)
      .map((e) => e.idiom);
    const options = rng.shuffle([entry.idiom, ...others]);
    const answer = options.indexOf(entry.idiom);
    return {
      idiom: entry.idiom,
      meaning: entry.meaning,
      options,
      answer,
      hint: hintFor(entry.idiom),
    };
  });
  return { questions, rngState: rng.state };
}

function createInitialState(seed: number, config: ConfigIdiom = {}): StateIdiom {
  const { bank, count, hint } = normalizeConfigIdiom(config);
  const rng = new Rng(seed);
  const { questions, rngState } = buildQuestions(rng.state, bank, count);
  return {
    bank,
    count: questions.length,
    hintEnabled: hint,
    questions,
    index: 0,
    picked: -1,
    correct: 0,
    streak: 0,
    bestStreak: 0,
    results: [],
    status: 'playing',
    rngState,
  };
}

function dispatch(state: StateIdiom, cmd: CommandIdiom): StepResult<StateIdiom, EventIdiom> {
  if (state.status !== 'playing') return { state, events: [{ type: 'invalid' }] };
  const current = state.questions[state.index];

  if (cmd.type === 'answer') {
    if (!current || state.picked !== -1) return { state, events: [{ type: 'invalid' }] };
    const { option } = cmd;
    if (!Number.isInteger(option) || option < 0 || option >= current.options.length) {
      return { state, events: [{ type: 'invalid' }] };
    }
    const isCorrect = option === current.answer;
    const streak = isCorrect ? state.streak + 1 : 0;
    return {
      state: {
        ...state,
        picked: option,
        correct: state.correct + (isCorrect ? 1 : 0),
        streak,
        bestStreak: Math.max(state.bestStreak, streak),
        results: [...state.results, isCorrect],
      },
      events: [{ type: 'answer', index: state.index, option, correct: isCorrect, correctIndex: current.answer }],
    };
  }

  if (cmd.type === 'next') {
    if (!current || state.picked === -1) return { state, events: [{ type: 'invalid' }] };
    if (state.index + 1 >= state.questions.length) {
      const finished: StateIdiom = { ...state, status: 'finished' };
      return {
        state: finished,
        events: [{ type: 'finish', correct: state.correct, total: state.questions.length, bestStreak: state.bestStreak }],
      };
    }
    const nextIndex = state.index + 1;
    return {
      state: { ...state, index: nextIndex, picked: -1 },
      events: [{ type: 'next', index: nextIndex }],
    };
  }

  return { state, events: [{ type: 'invalid' }] };
}

export const kernelIdiom: Omit<GameKernel<StateIdiom, CommandIdiom, EventIdiom, ConfigIdiom>, 'createInitialState'> & {
  createInitialState: (seed: number, config?: ConfigIdiom) => StateIdiom;
  normalizeConfig: typeof normalizeConfigIdiom;
  buildQuestions: typeof buildQuestions;
} = {
  id: KERNEL_ID,
  version: KERNEL_VERSION,
  mode: 'turn-based',
  createInitialState,
  dispatch,
  isTerminal: (state: StateIdiom) => state.status === 'finished',
  score: (state: StateIdiom) => state.correct,
  checksum: (state: StateIdiom) => fnv1a(JSON.stringify(state)),
  normalizeConfig: normalizeConfigIdiom,
  buildQuestions,
};