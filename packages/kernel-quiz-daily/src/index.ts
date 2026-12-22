/**
 * @games/kernel-quiz-daily — 每日一题内核
 *
 * 每天从题库中按日期确定性抽取 5 道题（同一天、同一题库在任何设备上题目相同）。
 * 答对得基础分，连对每题额外 +2，单题最高 18 分，单轮满分为 70 分。
 * 答完当题给出解析与冷知识，5 题结束进入成绩单；连续打卡日历与本地榜由
 * app 使用 @games/level 的 createStreak / markDailyDone / recentDays 持久化。
 */
import { dailySeed, parseDateKey } from '@games/level';
import { QUIZ_PACKS, type QuizAnswerIndex, type QuizPack, type QuizPackSpec, type QuizQuestion } from './questions';

export { QUIZ_PACKS };
export type { QuizAnswerIndex, QuizPack, QuizPackSpec, QuizQuestion };

export const QUIZ_ROUND_SIZE = 5;
export const QUIZ_BASE_POINTS = 10;
export const QUIZ_STREAK_STEP = 2;
export const QUIZ_MAX_POINTS = 18;
export const QUIZ_MAX_SCORE = 70;
export const QUIZ_OPTION_LABELS = ['A', 'B', 'C', 'D'] as const;

export interface ConfigQuizDaily {
  pack: QuizPack;
}

export interface QuizResult {
  index: number;
  questionId: string;
  choice: number;
  answer: number;
  correct: boolean;
  points: number;
  streak: number;
}

export interface StateQuizDaily {
  seed: number;
  rngState: number;
  pack: QuizPack;
  day: string;
  total: number;
  index: number;
  picked: string[];
  answered: boolean;
  selected: number;
  results: QuizResult[];
  score: number;
  correct: number;
  wrong: number;
  roundStreak: number;
  maxStreak: number;
  done: boolean;
  lastEvent: string;
  lastCorrect: boolean;
  lastChoice: number;
  lastAnswer: number;
  lastPoints: number;
  lastStreak: number;
  lastExplain: string;
  lastFact: string;
  lastQuestionId: string;
}

export type QuizDailyCommand = { type: 'answer'; choice: number } | { type: 'next' };

export type QuizDailyEvent =
  | { type: 'answer'; index: number; questionId: string; choice: number; answer: number; correct: boolean; points: number; score: number; streak: number; maxStreak: number }
  | { type: 'next'; index: number }
  | { type: 'done'; score: number; correct: number; wrong: number; total: number; accuracy: number; maxStreak: number }
  | { type: 'invalid'; reason: string };

export interface QuizDailyResult {
  state: StateQuizDaily;
  events: QuizDailyEvent[];
}

function normalizePack(raw: unknown): QuizPack {
  return raw === 'life' || raw === 'world' ? raw : 'nature';
}

export function normalizeConfigQuizDaily(raw?: { pack?: unknown } | null): ConfigQuizDaily {
  return { pack: normalizePack(raw?.pack) };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic 5-question draw for a date + pack. Throws on invalid date key. */
export function quizDailyQuestions(day: string, pack: QuizPack): QuizQuestion[] {
  if (!parseDateKey(day)) throw new Error(`Invalid date key: ${day}`);
  const safePack = normalizePack(pack);
  const spec = QUIZ_PACKS[safePack];
  const seed = dailySeed(day, `quiz-daily:${safePack}`);
  const rnd = mulberry32(seed);
  const ids = spec.questions.map((_, i) => i);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const tmp = ids[i]!;
    ids[i] = ids[j]!;
    ids[j] = tmp;
  }
  return ids.slice(0, QUIZ_ROUND_SIZE).map((i) => spec.questions[i]!);
}

export function quizQuestionById(pack: QuizPack, id: string): QuizQuestion | null {
  return QUIZ_PACKS[normalizePack(pack)].questions.find((q) => q.id === id) ?? null;
}

export function quizDailySignature(state: Pick<StateQuizDaily, 'day' | 'pack'>): string {
  return `${state.day}:${state.pack}`;
}

export function quizDailyScope(day: string, pack: QuizPack): string {
  return `daily:${day}:${pack}`;
}

/** Points earned by answering correctly when the current run streak (before this answer) is `streakBefore`. */
export function quizPointsFor(streakBefore: number): number {
  const s = Number.isFinite(streakBefore) ? Math.max(0, Math.floor(streakBefore)) : 0;
  return Math.min(QUIZ_MAX_POINTS, QUIZ_BASE_POINTS + QUIZ_STREAK_STEP * s);
}

export function createStateQuizDaily(raw: { pack?: unknown } | null | undefined, day: string): StateQuizDaily {
  if (!parseDateKey(day)) throw new Error(`Invalid date key: ${day}`);
  const { pack } = normalizeConfigQuizDaily(raw);
  const picked = quizDailyQuestions(day, pack).map((q) => q.id);
  return {
    seed: dailySeed(day, `quiz-daily:${pack}`),
    rngState: 0,
    pack,
    day,
    total: picked.length,
    index: 0,
    picked,
    answered: false,
    selected: -1,
    results: [],
    score: 0,
    correct: 0,
    wrong: 0,
    roundStreak: 0,
    maxStreak: 0,
    done: false,
    lastEvent: '',
    lastCorrect: false,
    lastChoice: -1,
    lastAnswer: -1,
    lastPoints: 0,
    lastStreak: 0,
    lastExplain: '',
    lastFact: '',
    lastQuestionId: '',
  };
}

/** Current question object for the state, or null when the round is finished. */
export function quizCurrentQuestion(state: StateQuizDaily): QuizQuestion | null {
  if (state.done || state.index < 0 || state.index >= state.picked.length) return null;
  const id = state.picked[state.index]!;
  return quizQuestionById(state.pack, id);
}

function handleAnswer(state: StateQuizDaily, choice: unknown): QuizDailyResult {
  if (state.done) return { state, events: [{ type: 'invalid', reason: 'done' }] };
  if (state.answered) return { state, events: [{ type: 'invalid', reason: 'answered' }] };
  if (typeof choice !== 'number' || !Number.isInteger(choice) || choice < 0 || choice >= 4) {
    return { state, events: [{ type: 'invalid', reason: 'choice' }] };
  }
  const q = quizCurrentQuestion(state);
  if (!q) return { state, events: [{ type: 'invalid', reason: 'question' }] };
  const correct = choice === q.answer;
  const points = correct ? quizPointsFor(state.roundStreak) : 0;
  const roundStreak = correct ? state.roundStreak + 1 : 0;
  const maxStreak = Math.max(state.maxStreak, roundStreak);
  const score = state.score + points;
  const index = state.index;
  const done = index >= state.total - 1;
  const result: QuizResult = {
    index,
    questionId: q.id,
    choice,
    answer: q.answer,
    correct,
    points,
    streak: roundStreak,
  };
  const next: StateQuizDaily = {
    ...state,
    answered: true,
    selected: choice,
    results: [...state.results, result],
    score,
    correct: state.correct + (correct ? 1 : 0),
    wrong: state.wrong + (correct ? 0 : 1),
    roundStreak,
    maxStreak,
    done,
    lastEvent: done ? 'done' : correct ? 'correct' : 'wrong',
    lastCorrect: correct,
    lastChoice: choice,
    lastAnswer: q.answer,
    lastPoints: points,
    lastStreak: roundStreak,
    lastExplain: q.explain,
    lastFact: q.fact,
    lastQuestionId: q.id,
  };
  const events: QuizDailyEvent[] = [
    {
      type: 'answer',
      index,
      questionId: q.id,
      choice,
      answer: q.answer,
      correct,
      points,
      score,
      streak: roundStreak,
      maxStreak,
    },
  ];
  if (done) {
    events.push({
      type: 'done',
      score,
      correct: next.correct,
      wrong: next.wrong,
      total: next.total,
      accuracy: next.total > 0 ? Math.round((next.correct / next.total) * 100) : 0,
      maxStreak,
    });
  }
  return { state: next, events };
}

function handleNext(state: StateQuizDaily): QuizDailyResult {
  if (state.done) return { state, events: [{ type: 'invalid', reason: 'done' }] };
  if (!state.answered) return { state, events: [{ type: 'invalid', reason: 'unanswered' }] };
  const index = state.index + 1;
  const next: StateQuizDaily = {
    ...state,
    index,
    answered: false,
    selected: -1,
    lastEvent: 'next',
    lastCorrect: false,
    lastChoice: -1,
    lastAnswer: -1,
    lastPoints: 0,
    lastStreak: 0,
    lastExplain: '',
    lastFact: '',
    lastQuestionId: '',
  };
  return { state: next, events: [{ type: 'next', index }] };
}

export function dispatchQuizDaily(state: StateQuizDaily, cmd: QuizDailyCommand): QuizDailyResult {
  if (!cmd || typeof cmd !== 'object') return { state, events: [{ type: 'invalid', reason: 'command' }] };
  switch (cmd.type) {
    case 'answer':
      return handleAnswer(state, cmd.choice);
    case 'next':
      return handleNext(state);
    default:
      return { state, events: [{ type: 'invalid', reason: 'type' }] };
  }
}

export interface QuizDailySummary {
  day: string;
  pack: QuizPack;
  score: number;
  maxScore: number;
  correct: number;
  wrong: number;
  total: number;
  answeredCount: number;
  accuracy: number;
  roundStreak: number;
  maxStreak: number;
  done: boolean;
  perfect: boolean;
  verdict: '满分' | '优秀' | '不错' | '再接再厉';
}

export function quizDailySummary(state: StateQuizDaily): QuizDailySummary {
  const answeredCount = state.results.length;
  const accuracy = state.total > 0 ? Math.round((state.correct / state.total) * 100) : 0;
  const perfect = state.done && state.correct === state.total && state.total > 0;
  const verdict: QuizDailySummary['verdict'] =
    perfect ? '满分' : state.correct >= 4 ? '优秀' : state.correct >= 3 ? '不错' : '再接再厉';
  return {
    day: state.day,
    pack: state.pack,
    score: state.score,
    maxScore: QUIZ_MAX_SCORE,
    correct: state.correct,
    wrong: state.wrong,
    total: state.total,
    answeredCount,
    accuracy,
    roundStreak: state.roundStreak,
    maxStreak: state.maxStreak,
    done: state.done,
    perfect,
    verdict,
  };
}

/** Typed helper for the UI: reveals the correct option index as a number. */
export function quizAnswerIndex(q: QuizQuestion): QuizAnswerIndex {
  return q.answer;
}