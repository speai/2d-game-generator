import { awardScore, createRng, hashSeed, randInt, shuffle, type Rng } from '@games/drill';

export type SortRule = 'color' | 'shape' | 'dots';
export type SortSpeed = 'calm' | 'rush';

export interface ConfigGridSort {
  rule: SortRule;
  speed: SortSpeed;
}

export const SORT_RULE_LABEL: Record<SortRule, string> = {
  color: '按颜色',
  shape: '按形状',
  dots: '按点数',
};

export const SORT_SPEED_SPEC: Record<SortSpeed, { label: string; timeMs: number }> = {
  calm: { label: '悠闲', timeMs: 60_000 },
  rush: { label: '疾速', timeMs: 45_000 },
};

export const SORT_SPEED_LABEL: Record<SortSpeed, string> = {
  calm: '悠闲 60 秒',
  rush: '疾速 45 秒',
};

export const SORT_COLOR_LABEL = ['红色', '黄色', '蓝色'] as const;
export const SORT_SHAPE_LABEL = ['圆形', '方形', '三角'] as const;
export const SORT_DOTS_LABEL = ['1 点', '2 点', '3 点'] as const;

export const SORT_QUEUE_LENGTH = 180;

export interface SortItem {
  /** 0 circle / 1 square / 2 triangle */
  shape: number;
  /** 0 red / 1 yellow / 2 blue */
  color: number;
  /** 1..3 pips */
  dots: number;
}

export type ActionGridSort = { type: 'sort'; bin: number } | { type: 'tick'; ms: number } | { type: 'reset' };

export interface StateGridSort {
  seed: number;
  rule: SortRule;
  speed: SortSpeed;
  totalMs: number;
  elapsedMs: number;
  remainingMs: number;
  queue: SortItem[];
  itemIndex: number;
  score: number;
  streak: number;
  bestStreak: number;
  correct: number;
  wrong: number;
  status: 'playing' | 'done';
  endedReason: '' | 'time';
  lastEvent: '' | 'sort-correct' | 'sort-wrong' | 'timeout' | 'reset';
  lastPoints: number;
  lastBin: number;
  lastCorrect: boolean | null;
  lastAnswer: number;
  lastItem: SortItem | null;
}

export interface ResultGridSort {
  state: StateGridSort;
  events: string[];
}

export function normalizeConfigGridSort(raw: unknown): ConfigGridSort {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rule: SortRule = g.rule === 'shape' || g.rule === 'dots' || g.rule === 'color' ? g.rule : 'color';
  const speed: SortSpeed = g.speed === 'rush' ? 'rush' : 'calm';
  return { rule, speed };
}

/** The bin index (0..2) the current item belongs to under the active rule. */
export function sortAnswer(rule: SortRule, item: SortItem): number {
  if (rule === 'shape') return item.shape;
  if (rule === 'dots') return item.dots - 1;
  return item.color;
}

/** Deterministic, balanced queue: the correct answers cycle through a shuffled 0/1/2 permutation. */
export function buildSortQueue(seed: number, rule: SortRule): SortItem[] {
  const rng: Rng = createRng(hashSeed(`${seed}:sort:${rule}`));
  const order = shuffle([0, 1, 2], rng);
  const queue: SortItem[] = [];
  for (let i = 0; i < SORT_QUEUE_LENGTH; i++) {
    const answer = order[i % 3] as number;
    const shape = randInt(rng, 0, 2);
    const color = randInt(rng, 0, 2);
    const dots = randInt(rng, 1, 3);
    if (rule === 'color') queue.push({ shape, color: answer, dots });
    else if (rule === 'shape') queue.push({ shape: answer, color, dots });
    else queue.push({ shape, color, dots: answer + 1 });
  }
  return queue;
}

export function createStateGridSort(seed: number, raw?: unknown): StateGridSort {
  const config = normalizeConfigGridSort(raw);
  const totalMs = SORT_SPEED_SPEC[config.speed].timeMs;
  return {
    seed,
    rule: config.rule,
    speed: config.speed,
    totalMs,
    elapsedMs: 0,
    remainingMs: totalMs,
    queue: buildSortQueue(seed, config.rule),
    itemIndex: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    correct: 0,
    wrong: 0,
    status: 'playing',
    endedReason: '',
    lastEvent: '',
    lastPoints: 0,
    lastBin: -1,
    lastCorrect: null,
    lastAnswer: -1,
    lastItem: null,
  };
}

export function currentSortItem(state: Pick<StateGridSort, 'queue' | 'itemIndex'>): SortItem | null {
  return state.queue[state.itemIndex] ?? null;
}

export function currentSortAnswer(state: Pick<StateGridSort, 'rule' | 'queue' | 'itemIndex'>): number {
  const item = currentSortItem(state);
  return item ? sortAnswer(state.rule, item) : -1;
}

export function dispatchGridSort(state: StateGridSort, action: ActionGridSort): ResultGridSort {
  if (action.type === 'reset') {
    return {
      state: { ...createStateGridSort(state.seed, { rule: state.rule, speed: state.speed }), lastEvent: 'reset' },
      events: ['reset'],
    };
  }
  if (state.status !== 'playing') return { state, events: [] };

  if (action.type === 'tick') {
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
          lastPoints: 0,
          lastCorrect: null,
          lastBin: -1,
        },
        events: ['timeout', 'done'],
      };
    }
    return { state: { ...state, elapsedMs, remainingMs }, events: [] };
  }

  if (action.type !== 'sort') return { state, events: [] };
  const bin = Number(action.bin);
  if (!Number.isInteger(bin) || bin < 0 || bin > 2) return { state, events: [] };
  const item = currentSortItem(state);
  if (!item) return { state, events: [] };
  const answer = sortAnswer(state.rule, item);

  if (bin !== answer) {
    return {
      state: {
        ...state,
        wrong: state.wrong + 1,
        streak: 0,
        lastEvent: 'sort-wrong',
        lastPoints: 0,
        lastBin: bin,
        lastCorrect: false,
        lastAnswer: answer,
        lastItem: item,
      },
      events: ['wrong'],
    };
  }

  const streak = state.streak + 1;
  const points = awardScore(10, streak, { step: 0.1, cap: 2 });
  const itemIndex = state.itemIndex + 1;
  return {
    state: {
      ...state,
      itemIndex,
      score: state.score + points,
      streak,
      bestStreak: Math.max(state.bestStreak, streak),
      correct: state.correct + 1,
      lastEvent: 'sort-correct',
      lastPoints: points,
      lastBin: bin,
      lastCorrect: true,
      lastAnswer: answer,
      lastItem: item,
    },
    events: ['correct'],
  };
}

export function gridSortSignature(state: Pick<StateGridSort, 'rule' | 'speed'>): string {
  return `${state.rule}:${state.speed}`;
}