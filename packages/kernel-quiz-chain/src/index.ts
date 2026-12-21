import { awardScore, createRng, hashSeed, shuffle, type Rng } from '@games/drill';
import { pickDistractors } from '@games/lexicon';

export type ChainDeck = 'success' | 'seasons' | 'harmony';
export type ChainTime = 60 | 90;

export interface ConfigQuizChain {
  deck: ChainDeck;
  time: ChainTime;
}

export const CHAIN_ROUNDS = 8;

export interface ChainDeckDef {
  label: string;
  /** 10 条首尾相接的原创串词；每局取前 8 步（展示第 0..7 条，回答第 1..8 条）。 */
  idioms: string[];
}

export const CHAIN_DECKS: Record<ChainDeck, ChainDeckDef> = {
  success: {
    label: '顺遂',
    idioms: [
      '一帆风顺',
      '顺风顺水',
      '水落石出',
      '出人头地',
      '地大物博',
      '博古通今',
      '今非昔比',
      '比翼双飞',
      '飞黄腾达',
      '达官贵人',
    ],
  },
  seasons: {
    label: '四时',
    idioms: [
      '春暖花开',
      '开天辟地',
      '地久天长',
      '长年累月',
      '月明星稀',
      '稀世珍宝',
      '宝刀不老',
      '老当益壮',
      '壮志凌云',
      '云开日出',
    ],
  },
  harmony: {
    label: '和乐',
    idioms: [
      '十全十美',
      '美不胜收',
      '收放自如',
      '如鱼得水',
      '水到渠成',
      '成竹在胸',
      '胸有成竹',
      '竹报平安',
      '安居乐业',
      '业精于勤',
    ],
  },
};

export const CHAIN_DECK_LABEL: Record<ChainDeck, string> = {
  success: '顺遂',
  seasons: '四时',
  harmony: '和乐',
};

const ALL_IDIOMS = [...new Set(Object.values(CHAIN_DECKS).flatMap((deck) => deck.idioms))];

export type ChainEndedReason = '' | 'complete' | 'time';

export interface StateQuizChain {
  seed: number;
  deck: ChainDeck;
  time: ChainTime;
  total: number;
  /** 当前步（0..7；完成或超时后为 total）。 */
  round: number;
  choices: string[];
  wrongChoices: number[];
  score: number;
  streak: number;
  bestStreak: number;
  correct: number;
  wrong: number;
  totalMs: number;
  elapsedMs: number;
  remainingMs: number;
  status: 'playing' | 'done';
  endedReason: ChainEndedReason;
  lastEvent: '' | 'correct' | 'wrong' | 'timeout' | 'reset';
  lastPicked: string;
  lastCorrect: boolean | null;
  lastAnswer: string;
  lastPoints: number;
}

export type ActionQuizChain =
  | { type: 'pick'; index: number }
  | { type: 'tick'; ms: number }
  | { type: 'reset' };

export interface ResultQuizChain {
  state: StateQuizChain;
  events: string[];
}

export function normalizeConfigQuizChain(raw: unknown): ConfigQuizChain {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const deck: ChainDeck =
    g.deck === 'success' || g.deck === 'seasons' || g.deck === 'harmony' ? g.deck : 'success';
  const time: ChainTime = Number(g.time) === 90 ? 90 : 60;
  return { deck, time };
}

function lastCharOf(word: string): string {
  const chars = Array.from(word);
  return chars[chars.length - 1] ?? '';
}

function firstCharOf(word: string): string {
  return Array.from(word)[0] ?? '';
}

/** 某一回合的四个候选：恰好一个以当前成语末字开头，其余 3 个均不以该字开头。 */
export function quizChainChoices(seed: number, deck: ChainDeck, round: number): string[] {
  const idioms = CHAIN_DECKS[deck].idioms;
  const current = idioms[round] ?? '';
  const correct = idioms[round + 1] ?? '';
  if (!current || !correct) return [];
  const rng: Rng = createRng(hashSeed(`${seed}:chain:${deck}:${round}`));
  const target = lastCharOf(current);
  const excluded = [current, ...ALL_IDIOMS.filter((idiom) => firstCharOf(idiom) === target)];
  const decoys = pickDistractors(ALL_IDIOMS, correct, excluded, 3, rng);
  return shuffle([correct, ...decoys], rng);
}

export function currentChainIdiom(state: Pick<StateQuizChain, 'deck' | 'round' | 'status'>): string {
  if (state.status === 'done') return '';
  return CHAIN_DECKS[state.deck].idioms[state.round] ?? '';
}

export function answerChainIdiom(state: Pick<StateQuizChain, 'deck' | 'round' | 'status'>): string {
  if (state.status === 'done') return '';
  return CHAIN_DECKS[state.deck].idioms[state.round + 1] ?? '';
}

export function createStateQuizChain(seed: number, raw?: unknown): StateQuizChain {
  const config = normalizeConfigQuizChain(raw);
  const totalMs = config.time * 1000;
  return {
    seed,
    deck: config.deck,
    time: config.time,
    total: CHAIN_ROUNDS,
    round: 0,
    choices: quizChainChoices(seed, config.deck, 0),
    wrongChoices: [],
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
    lastPicked: '',
    lastCorrect: null,
    lastAnswer: '',
    lastPoints: 0,
  };
}

export function dispatchQuizChain(state: StateQuizChain, action: ActionQuizChain): ResultQuizChain {
  if (action.type === 'reset') {
    return { state: { ...createStateQuizChain(state.seed, state), lastEvent: 'reset' }, events: ['reset'] };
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
          choices: [],
        },
        events: ['timeout', 'done'],
      };
    }
    return { state: { ...state, elapsedMs, remainingMs }, events: [] };
  }

  if (state.status !== 'playing') return { state, events: [] };
  if (action.type !== 'pick') return { state, events: [] };
  const index = Math.floor(Number(action.index));
  if (!Number.isInteger(index) || index < 0 || index >= state.choices.length) return { state, events: [] };
  if (state.wrongChoices.includes(index)) return { state, events: [] };

  const picked = state.choices[index] as string;
  const idioms = CHAIN_DECKS[state.deck].idioms;
  const correctAnswer = idioms[state.round + 1] ?? '';
  const current = idioms[state.round] ?? '';
  const isCorrect = !!current && picked === correctAnswer;

  if (!isCorrect) {
    const wrong = state.wrong + 1;
    return {
      state: {
        ...state,
        wrong,
        streak: 0,
        wrongChoices: [...state.wrongChoices, index],
        lastEvent: 'wrong',
        lastPicked: picked,
        lastCorrect: false,
        lastAnswer: correctAnswer,
        lastPoints: 0,
      },
      events: ['wrong'],
    };
  }

  const streak = state.streak + 1;
  const points = awardScore(50, streak, { step: 0.1, cap: 2 });
  const nextRound = state.round + 1;
  const base: StateQuizChain = {
    ...state,
    score: state.score + points,
    streak,
    bestStreak: Math.max(state.bestStreak, streak),
    correct: state.correct + 1,
    wrongChoices: [],
    round: nextRound,
    lastEvent: 'correct',
    lastPicked: picked,
    lastCorrect: true,
    lastAnswer: correctAnswer,
    lastPoints: points,
  };
  if (nextRound >= state.total) {
    return {
      state: { ...base, status: 'done', endedReason: 'complete', choices: [] },
      events: ['correct', 'done'],
    };
  }
  return {
    state: { ...base, choices: quizChainChoices(state.seed, state.deck, nextRound) },
    events: ['correct'],
  };
}

export function quizChainSignature(state: Pick<StateQuizChain, 'deck' | 'time'>): string {
  return `${state.deck}:${state.time}`;
}