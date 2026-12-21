import {
  awardScore,
  generateArithmetic,
  type ArithmeticQuestion,
  type DrillDifficulty,
} from '@games/drill';

export type QuizMathDifficulty = DrillDifficulty;
export type QuizMathTime = 60 | 90;
export type QuizMathEnd = '' | 'complete' | 'time' | '';

export interface ConfigQuizMath {
  difficulty: QuizMathDifficulty;
  time: QuizMathTime;
}

export const QUIZ_MATH_TOTAL = 10;
export const QUIZ_MATH_BASE: Record<QuizMathDifficulty, number> = { easy: 10, normal: 15, hard: 20 };
export const QUIZ_MATH_DIFFICULTY_LABEL: Record<QuizMathDifficulty, string> = {
  easy: '入门',
  normal: '标准',
  hard: '挑战',
};

export interface StateQuizMath {
  seed: number;
  difficulty: QuizMathDifficulty;
  time: QuizMathTime;
  total: number;
  /** Zero-based index of the current question (equals total once done). */
  index: number;
  question: ArithmeticQuestion;
  typed: string;
  score: number;
  streak: number;
  bestStreak: number;
  correct: number;
  wrong: number;
  totalMs: number;
  elapsedMs: number;
  remainingMs: number;
  status: 'playing' | 'done';
  endedReason: 'complete' | 'time' | '';
  lastEvent: '' | 'input' | 'correct' | 'wrong' | 'timeout' | 'reset';
  lastInput: string;
  lastCorrect: boolean | null;
  lastAnswer: number | null;
  lastPoints: number;
}

export type ActionQuizMath =
  | { type: 'digit'; digit: string }
  | { type: 'back' }
  | { type: 'submit' }
  | { type: 'tick'; ms: number }
  | { type: 'reset' };

export interface ResultQuizMath {
  state: StateQuizMath;
  events: string[];
}

export function normalizeConfigQuizMath(raw: unknown): ConfigQuizMath {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const difficulty: QuizMathDifficulty =
    g.difficulty === 'easy' || g.difficulty === 'normal' || g.difficulty === 'hard' ? g.difficulty : 'normal';
  const time: QuizMathTime = Number(g.time) === 90 ? 90 : 60;
  return { difficulty, time };
}

export function createStateQuizMath(seed: number, raw?: unknown): StateQuizMath {
  const config = normalizeConfigQuizMath(raw);
  const totalMs = config.time * 1000;
  return {
    seed,
    difficulty: config.difficulty,
    time: config.time,
    total: QUIZ_MATH_TOTAL,
    index: 0,
    question: generateArithmetic(seed, config.difficulty, 'mix', 0),
    typed: '',
    score: 0,
    streak: 0,
    bestStreak: 0,
    correct: 0,
    wrong: 0,
    totalMs,
    elapsedMs: 0,
    remainingMs: totalMs,
    status: 'playing',
    endedReason: '',
    lastEvent: '',
    lastInput: '',
    lastCorrect: null,
    lastAnswer: null,
    lastPoints: 0,
  };
}

function finishComplete(state: StateQuizMath): StateQuizMath {
  return {
    ...state,
    index: state.total,
    status: 'done',
    endedReason: 'complete',
    typed: '',
  };
}

export function dispatchQuizMath(state: StateQuizMath, action: ActionQuizMath): ResultQuizMath {
  if (action.type === 'reset') {
    return { state: { ...createStateQuizMath(state.seed, state), lastEvent: 'reset' }, events: ['reset'] };
  }
  if (action.type === 'tick') {
    if (state.status !== 'playing') return { state, events: [] };
    const ms = Math.max(0, Math.floor(Number(action.ms) || 0));
    if (!ms) return { state, events: [] };
    const elapsedMs = Math.min(state.totalMs, state.elapsedMs + ms);
    const remainingMs = state.totalMs - elapsedMs;
    if (remainingMs <= 0) {
      return {
        state: {
          ...state,
          elapsedMs: state.totalMs,
          remainingMs: 0,
          status: 'done',
          endedReason: 'time',
          lastEvent: 'timeout',
          typed: '',
        },
        events: ['timeout', 'done'],
      };
    }
    return { state: { ...state, elapsedMs, remainingMs }, events: [] };
  }
  if (state.status !== 'playing') return { state, events: [] };

  if (action.type === 'digit') {
    const digit = String(action.digit ?? '');
    if (!/^[0-9]$/.test(digit)) return { state, events: [] };
    if (state.typed.length >= 4) return { state, events: [] };
    let typed: string;
    if (state.typed === '0') typed = digit === '0' ? '0' : digit;
    else typed = state.typed + digit;
    if (typed === state.typed) return { state, events: [] };
    return { state: { ...state, typed, lastEvent: 'input' }, events: ['input'] };
  }

  if (action.type === 'back') {
    if (!state.typed) return { state, events: [] };
    return { state: { ...state, typed: state.typed.slice(0, -1), lastEvent: 'input' }, events: ['input'] };
  }

  if (action.type === 'submit') {
    if (!state.typed) return { state, events: [] };
    const userAnswer = Number(state.typed);
    const isCorrect = userAnswer === state.question.answer;
    const newStreak = isCorrect ? state.streak + 1 : 0;
    const points = isCorrect ? awardScore(QUIZ_MATH_BASE[state.difficulty], newStreak, { step: 0.1, cap: 3 }) : 0;
    const correct = state.correct + (isCorrect ? 1 : 0);
    const wrong = state.wrong + (isCorrect ? 0 : 1);
    const nextIndex = state.index + 1;
    const base: StateQuizMath = {
      ...state,
      typed: '',
      score: state.score + points,
      streak: newStreak,
      bestStreak: Math.max(state.bestStreak, newStreak),
      correct,
      wrong,
      lastEvent: isCorrect ? 'correct' : 'wrong',
      lastInput: state.typed,
      lastCorrect: isCorrect,
      lastAnswer: state.question.answer,
      lastPoints: points,
    };
    if (nextIndex >= state.total) {
      return { state: finishComplete(base), events: [isCorrect ? 'correct' : 'wrong', 'done'] };
    }
    const nextQuestion = generateArithmetic(state.seed, state.difficulty, 'mix', nextIndex);
    return {
      state: { ...base, index: nextIndex, question: nextQuestion },
      events: [isCorrect ? 'correct' : 'wrong'],
    };
  }

  return { state, events: [] };
}

/** Display hint for the current question (e.g. force + / - for beginners). */
export function quizMathSignature(state: StateQuizMath): string {
  return `${state.difficulty}:${state.time}`;
}