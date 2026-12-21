import { awardScore, createRng, hashSeed, shuffle, type Rng } from '@games/drill';
import { pickDistractors } from '@games/lexicon';

export type HanziDeck = 'similar' | 'radical' | 'mixed';
export type HanziDifficulty = 'easy' | 'hard';

export interface ConfigQuizHanzi {
  deck: HanziDeck;
  difficulty: HanziDifficulty;
}

export const HANZI_ROUNDS = 8;

export const HANZI_DECK_LABEL: Record<HanziDeck, string> = {
  similar: '形近字',
  radical: '偏旁组字',
  mixed: '综合练习',
};

export const HANZI_DIFFICULTY_LABEL: Record<HanziDifficulty, string> = {
  easy: '入门',
  hard: '挑战',
};

/** 形近字对：每对只差一笔或一个部件，全部为通用规范汉字。 */
export const SIMILAR_PAIRS: readonly [string, string][] = [
  ['日', '曰'],
  ['己', '已'],
  ['大', '太'],
  ['人', '入'],
  ['木', '本'],
  ['土', '士'],
  ['未', '末'],
  ['天', '夫'],
  ['白', '自'],
  ['刀', '力'],
  ['千', '干'],
  ['牛', '午'],
  ['乌', '鸟'],
  ['万', '方'],
  ['贝', '见'],
  ['王', '主'],
];

export interface RadicalEntry {
  radical: string;
  component: string;
  char: string;
  meaning: string;
}

/** 偏旁组字：左侧偏旁 + 部件合成新字，线索为自拟释义。 */
export const RADICAL_ENTRIES: readonly RadicalEntry[] = [
  { radical: '氵', component: '工', char: '江', meaning: '大河' },
  { radical: '氵', component: '可', char: '河', meaning: '水流' },
  { radical: '木', component: '木', char: '林', meaning: '成片的树' },
  { radical: '日', component: '月', char: '明', meaning: '光亮' },
  { radical: '女', component: '子', char: '好', meaning: '优点多' },
  { radical: '亻', component: '木', char: '休', meaning: '歇息' },
  { radical: '扌', component: '丁', char: '打', meaning: '用手击' },
  { radical: '口', component: '鸟', char: '鸣', meaning: '鸟叫' },
  { radical: '火', component: '丁', char: '灯', meaning: '照明用具' },
  { radical: '讠', component: '青', char: '请', meaning: '邀请' },
  { radical: '心', component: '相', char: '想', meaning: '思考' },
  { radical: '门', component: '口', char: '问', meaning: '询问' },
  { radical: '石', component: '马', char: '码', meaning: '数字符号' },
  { radical: '米', component: '分', char: '粉', meaning: '细末' },
  { radical: '虫', component: '工', char: '虹', meaning: '雨后彩桥' },
  { radical: '雨', component: '田', char: '雷', meaning: '云中响声' },
  { radical: '宀', component: '子', char: '字', meaning: '文字' },
  { radical: '禾', component: '口', char: '和', meaning: '和睦' },
  { radical: '土', component: '也', char: '地', meaning: '大地' },
  { radical: '目', component: '青', char: '睛', meaning: '眼球' },
];

const ALL_COMPONENTS = [...new Set(RADICAL_ENTRIES.map((entry) => entry.component))];

export type HanziRound =
  | {
      kind: 'spot';
      rows: number;
      cols: number;
      base: string;
      odd: string;
      oddIndex: number;
    }
  | {
      kind: 'build';
      radical: string;
      meaning: string;
      char: string;
      answer: string;
      options: string[];
      answerIndex: number;
    };

export type HanziEndedReason = '' | 'complete';

export interface StateQuizHanzi {
  seed: number;
  deck: HanziDeck;
  difficulty: HanziDifficulty;
  total: number;
  rounds: HanziRound[];
  roundIndex: number;
  score: number;
  streak: number;
  bestStreak: number;
  correct: number;
  misses: number;
  hints: number;
  excluded: number[];
  status: 'playing' | 'done';
  endedReason: HanziEndedReason;
  lastEvent: '' | 'correct' | 'wrong' | 'hint' | 'reset';
  lastPicked: string;
  lastCorrect: boolean | null;
  lastAnswer: string;
  lastPoints: number;
}

export type ActionQuizHanzi =
  | { type: 'pick'; index: number }
  | { type: 'hint' }
  | { type: 'reset' };

export interface ResultQuizHanzi {
  state: StateQuizHanzi;
  events: string[];
}

export function normalizeConfigQuizHanzi(raw: unknown): ConfigQuizHanzi {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const deck: HanziDeck = g.deck === 'similar' || g.deck === 'radical' || g.deck === 'mixed' ? g.deck : 'similar';
  const difficulty: HanziDifficulty = g.difficulty === 'hard' ? 'hard' : 'easy';
  return { deck, difficulty };
}

function makeSpotRound(seed: number, roundSerial: number, pairs: readonly [string, string][], hard: boolean): HanziRound {
  const pair = pairs[roundSerial % pairs.length] as [string, string];
  const swap = hashSeed(`${seed}:hanzi-swap:${roundSerial}`) % 2 === 0;
  const base = swap ? pair[1] : pair[0];
  const odd = swap ? pair[0] : pair[1];
  const rows = hard ? 5 : 4;
  const cols = hard ? 5 : 4;
  const cells = rows * cols;
  const oddIndex = 1 + (hashSeed(`${seed}:hanzi-odd:${roundSerial}`) % (cells - 1));
  return { kind: 'spot', rows, cols, base, odd, oddIndex };
}

function makeBuildRound(seed: number, roundSerial: number, entries: readonly RadicalEntry[], hard: boolean): HanziRound {
  const entry = entries[roundSerial % entries.length] as RadicalEntry;
  const rng: Rng = createRng(hashSeed(`${seed}:hanzi-build:${roundSerial}:${hard ? 'h' : 'e'}`));
  const decoys = pickDistractors(ALL_COMPONENTS, entry.component, [], 3, rng);
  const options = shuffle([entry.component, ...decoys], rng);
  const answerIndex = options.indexOf(entry.component);
  return {
    kind: 'build',
    radical: entry.radical,
    meaning: entry.meaning,
    char: entry.char,
    answer: entry.component,
    options,
    answerIndex,
  };
}

export function buildHanziRounds(seed: number, deck: HanziDeck, difficulty: HanziDifficulty): HanziRound[] {
  const rng = createRng(hashSeed(`${seed}:hanzi-rounds:${deck}:${difficulty}`));
  const pairs = shuffle(SIMILAR_PAIRS, rng);
  const entries = shuffle(RADICAL_ENTRIES, rng);
  const hard = difficulty === 'hard';
  const rounds: HanziRound[] = [];
  let spotSerial = 0;
  let buildSerial = 0;
  for (let i = 0; i < HANZI_ROUNDS; i++) {
    const wantSpot = deck === 'similar' || (deck === 'mixed' && i % 2 === 0);
    if (wantSpot) {
      rounds.push(makeSpotRound(seed, i, pairs, hard));
      // spotSerial reserved for future variants; index by shuffle order directly
      void spotSerial;
    } else {
      rounds.push(makeBuildRound(seed, buildSerial, entries, hard));
      buildSerial++;
    }
  }
  return rounds;
}

export function createStateQuizHanzi(seed: number, raw?: unknown): StateQuizHanzi {
  const config = normalizeConfigQuizHanzi(raw);
  return {
    seed,
    deck: config.deck,
    difficulty: config.difficulty,
    total: HANZI_ROUNDS,
    rounds: buildHanziRounds(seed, config.deck, config.difficulty),
    roundIndex: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    correct: 0,
    misses: 0,
    hints: 0,
    excluded: [],
    status: 'playing',
    endedReason: '',
    lastEvent: '',
    lastPicked: '',
    lastCorrect: null,
    lastAnswer: '',
    lastPoints: 0,
  };
}

export function currentHanziRound(state: Pick<StateQuizHanzi, 'rounds' | 'roundIndex' | 'status'>): HanziRound | null {
  if (state.status !== 'playing') return null;
  return state.rounds[state.roundIndex] ?? null;
}

export function hanziAnswerText(round: HanziRound): string {
  return round.kind === 'spot' ? round.odd : round.answer;
}

export function hanziChoiceCount(round: HanziRound): number {
  return round.kind === 'spot' ? round.rows * round.cols : round.options.length;
}

export function hanziChoiceText(round: HanziRound, index: number): string {
  if (round.kind === 'spot') {
    return index === round.oddIndex ? round.odd : round.base;
  }
  return round.options[index] ?? '';
}

export function dispatchQuizHanzi(state: StateQuizHanzi, action: ActionQuizHanzi): ResultQuizHanzi {
  if (action.type === 'reset') {
    return { state: { ...createStateQuizHanzi(state.seed, state), lastEvent: 'reset' }, events: ['reset'] };
  }
  if (state.status !== 'playing') return { state, events: [] };
  const round = currentHanziRound(state);
  if (!round) return { state, events: [] };

  if (action.type === 'hint') {
    const total = hanziChoiceCount(round);
    const answerIndex = round.kind === 'spot' ? round.oddIndex : round.answerIndex;
    const candidates: number[] = [];
    for (let i = 0; i < total; i++) {
      if (i !== answerIndex && !state.excluded.includes(i)) candidates.push(i);
    }
    if (!candidates.length) return { state, events: [] };
    const rng = createRng(hashSeed(`${state.seed}:hanzi-hint:${state.roundIndex}:${state.hints}`));
    const picked = shuffle(candidates, rng).slice(0, 2);
    return {
      state: {
        ...state,
        excluded: [...state.excluded, ...picked],
        hints: state.hints + 1,
        lastEvent: 'hint',
        lastCorrect: null,
        lastPoints: 0,
      },
      events: ['hint'],
    };
  }

  if (action.type !== 'pick') return { state, events: [] };
  const index = Math.floor(Number(action.index));
  const total = hanziChoiceCount(round);
  if (!Number.isInteger(index) || index < 0 || index >= total) return { state, events: [] };
  if (state.excluded.includes(index)) return { state, events: [] };

  const answerIndex = round.kind === 'spot' ? round.oddIndex : round.answerIndex;
  const answer = hanziAnswerText(round);

  if (index !== answerIndex) {
    const picked = hanziChoiceText(round, index);
    return {
      state: {
        ...state,
        excluded: [...state.excluded, index],
        misses: state.misses + 1,
        streak: 0,
        lastEvent: 'wrong',
        lastPicked: picked,
        lastCorrect: false,
        lastAnswer: answer,
        lastPoints: 0,
      },
      events: ['wrong'],
    };
  }

  const streak = state.streak + 1;
  const points = awardScore(50, streak, { step: 0.1, cap: 2 });
  const nextIndex = state.roundIndex + 1;
  const done = nextIndex >= state.total;
  return {
    state: {
      ...state,
      roundIndex: nextIndex,
      score: state.score + points,
      streak,
      bestStreak: Math.max(state.bestStreak, streak),
      correct: state.correct + 1,
      excluded: [],
      status: done ? 'done' : 'playing',
      endedReason: done ? 'complete' : '',
      lastEvent: 'correct',
      lastPicked: answer,
      lastCorrect: true,
      lastAnswer: answer,
      lastPoints: points,
    },
    events: done ? ['correct', 'done'] : ['correct'],
  };
}

export function quizHanziSignature(state: Pick<StateQuizHanzi, 'deck' | 'difficulty'>): string {
  return `${state.deck}:${state.difficulty}`;
}