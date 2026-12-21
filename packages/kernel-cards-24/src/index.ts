import {
  awardScore,
  evaluateExpression,
  extractNumbers,
  generate24,
  type DrillDifficulty,
} from '@games/drill';

export type Make24Difficulty = DrillDifficulty;
export type Make24Time = 120 | 180;
export type Make24Op = '+' | '-' | '×' | '÷';

export interface ConfigMake24 {
  difficulty: Make24Difficulty;
  time: Make24Time;
}

export const MAKE24_TOTAL = 5;
export const MAKE24_BASE: Record<Make24Difficulty, number> = { easy: 100, normal: 150, hard: 200 };
export const MAKE24_HINT_POINTS = 20;
export const MAKE24_MISS_PENALTY = 15;
export const MAKE24_DIFFICULTY_LABEL: Record<Make24Difficulty, string> = {
  easy: '入门',
  normal: '标准',
  hard: '挑战',
};

export type Make24Token =
  | { kind: 'num'; value: number; index: number }
  | { kind: 'op'; value: Make24Op }
  | { kind: 'paren'; value: '(' | ')' };

export function make24Expr(tokens: readonly Make24Token[]): string {
  return tokens.map((t) => (t.kind === 'num' ? String(t.value) : t.value)).join('');
}

export type Make24Reason = '' | 'incomplete' | 'not24' | 'syntax' | 'div_zero' | 'bad_char' | 'empty' | 'hint' | 'timeout';

export interface StateMake24 {
  seed: number;
  difficulty: Make24Difficulty;
  time: Make24Time;
  total: number;
  /** Zero-based index of the current puzzle (equals total once done). */
  index: number;
  nums: number[];
  /** Kept for hint / summary; never rendered before solving. */
  solution: string;
  tokens: Make24Token[];
  used: boolean[];
  expr: string;
  score: number;
  solved: number;
  hints: number;
  misses: number;
  roundMisses: number;
  streak: number;
  bestStreak: number;
  totalMs: number;
  elapsedMs: number;
  remainingMs: number;
  status: 'playing' | 'done';
  endedReason: 'complete' | 'time' | '';
  lastEvent: '' | 'num' | 'op' | 'paren' | 'back' | 'clear' | 'wrong' | 'solved' | 'hint' | 'timeout' | 'reset';
  lastExpr: string;
  lastPoints: number;
  lastVia: 'manual' | 'hint' | '';
  lastReason: Make24Reason;
  lastAnswer: string;
  lastSolved: boolean | null;
}

export type ActionMake24 =
  | { type: 'num'; index: number }
  | { type: 'op'; op: Make24Op }
  | { type: 'paren'; p: '(' | ')' }
  | { type: 'back' }
  | { type: 'clear' }
  | { type: 'submit' }
  | { type: 'hint' }
  | { type: 'tick'; ms: number }
  | { type: 'reset' };

export interface ResultMake24 {
  state: StateMake24;
  events: string[];
}

export function normalizeConfigMake24(raw: unknown): ConfigMake24 {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const difficulty: Make24Difficulty =
    g.difficulty === 'easy' || g.difficulty === 'normal' || g.difficulty === 'hard' ? g.difficulty : 'normal';
  const time: Make24Time = Number(g.time) === 180 ? 180 : 120;
  return { difficulty, time };
}

export function createStateMake24(seed: number, raw?: unknown): StateMake24 {
  const config = normalizeConfigMake24(raw);
  const puzzle = generate24(seed, config.difficulty, 0);
  const totalMs = config.time * 1000;
  return {
    seed,
    difficulty: config.difficulty,
    time: config.time,
    total: MAKE24_TOTAL,
    index: 0,
    nums: puzzle.nums,
    solution: puzzle.solution,
    tokens: [],
    used: [false, false, false, false],
    expr: '',
    score: 0,
    solved: 0,
    hints: 0,
    misses: 0,
    roundMisses: 0,
    streak: 0,
    bestStreak: 0,
    totalMs,
    elapsedMs: 0,
    remainingMs: totalMs,
    status: 'playing',
    endedReason: '',
    lastEvent: '',
    lastExpr: '',
    lastPoints: 0,
    lastVia: '',
    lastReason: '',
    lastAnswer: '',
    lastSolved: null,
  };
}

function withTokens(state: StateMake24, tokens: Make24Token[], used: boolean[], lastEvent: StateMake24['lastEvent']): StateMake24 {
  return { ...state, tokens, used, expr: make24Expr(tokens), lastEvent };
}

function advance(state: StateMake24, events: string[]): ResultMake24 {
  if (state.solved >= state.total) {
    return {
      state: { ...state, index: state.total, status: 'done', endedReason: 'complete', tokens: [], used: [false, false, false, false], expr: '' },
      events: [...events, 'done'],
    };
  }
  const nextIndex = state.index + 1;
  const puzzle = generate24(state.seed, state.difficulty, nextIndex);
  return {
    state: {
      ...state,
      index: nextIndex,
      nums: puzzle.nums,
      solution: puzzle.solution,
      tokens: [],
      used: [false, false, false, false],
      expr: '',
      roundMisses: 0,
    },
    events,
  };
}

export function dispatchMake24(state: StateMake24, action: ActionMake24): ResultMake24 {
  if (action.type === 'reset') {
    return { state: { ...createStateMake24(state.seed, state), lastEvent: 'reset' }, events: ['reset'] };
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
          lastReason: 'timeout',
          lastSolved: false,
          tokens: [],
          used: [false, false, false, false],
          expr: '',
        },
        events: ['timeout', 'done'],
      };
    }
    return { state: { ...state, elapsedMs, remainingMs }, events: [] };
  }
  if (state.status !== 'playing') return { state, events: [] };

  if (action.type === 'num') {
    const index = action.index;
    if (!Number.isInteger(index) || index < 0 || index >= state.nums.length) return { state, events: [] };
    if (state.used[index] || state.tokens.length >= 15) return { state, events: [] };
    const used = state.used.map((v, i) => (i === index ? true : v));
    const tokens = [...state.tokens, { kind: 'num', value: state.nums[index] as number, index } as const];
    return { state: withTokens(state, tokens, used, 'num'), events: ['num'] };
  }

  if (action.type === 'op') {
    const last = state.tokens[state.tokens.length - 1];
    if (!last) return { state, events: [] };
    if (last.kind === 'op' || (last.kind === 'paren' && last.value === '(')) return { state, events: [] };
    if (state.tokens.length >= 15) return { state, events: [] };
    const op: Make24Op = action.op === '-' || action.op === '+' || action.op === '×' || action.op === '÷' ? action.op : '+';
    const tokens = [...state.tokens, { kind: 'op', value: op } as const];
    return { state: withTokens(state, tokens, state.used, 'op'), events: ['op'] };
  }

  if (action.type === 'paren') {
    const p = action.p;
    if (p !== '(' && p !== ')') return { state, events: [] };
    if (state.tokens.length >= 15) return { state, events: [] };
    const last = state.tokens[state.tokens.length - 1];
    if (p === '(') {
      if (last && (last.kind === 'num' || (last.kind === 'paren' && last.value === ')'))) return { state, events: [] };
    } else {
      let open = 0;
      for (const t of state.tokens) if (t.kind === 'paren') open += t.value === '(' ? 1 : -1;
      if (open <= 0) return { state, events: [] };
      if (!last || last.kind === 'op' || (last.kind === 'paren' && last.value === '(')) return { state, events: [] };
    }
    const tokens = [...state.tokens, { kind: 'paren', value: p } as const];
    return { state: withTokens(state, tokens, state.used, 'paren'), events: ['paren'] };
  }

  if (action.type === 'back') {
    if (!state.tokens.length) return { state, events: [] };
    const removed = state.tokens[state.tokens.length - 1] as Make24Token;
    const tokens = state.tokens.slice(0, -1);
    const used = removed.kind === 'num' ? state.used.map((v, i) => (i === removed.index ? false : v)) : state.used;
    return { state: withTokens(state, tokens, used, 'back'), events: ['back'] };
  }

  if (action.type === 'clear') {
    if (!state.tokens.length) return { state, events: [] };
    return { state: withTokens(state, [], [false, false, false, false], 'clear'), events: ['clear'] };
  }

  if (action.type === 'hint') {
    if (state.solved >= state.total) return { state, events: [] };
    const solved = state.solved + 1;
    const hints = state.hints + 1;
    const base: StateMake24 = {
      ...state,
      score: state.score + MAKE24_HINT_POINTS,
      solved,
      hints,
      streak: 0,
      lastEvent: 'hint',
      lastExpr: state.solution,
      lastPoints: MAKE24_HINT_POINTS,
      lastVia: 'hint',
      lastReason: 'hint',
      lastAnswer: state.solution,
      lastSolved: true,
    };
    return advance(base, ['hint']);
  }

  if (action.type === 'submit') {
    const expr = state.expr;
    if (!state.tokens.length) return { state, events: [] };
    const usedAll = state.used.every(Boolean);
    const numsNow = extractNumbers(expr).sort((a, b) => a - b);
    const numsWant = [...state.nums].sort((a, b) => a - b);
    const sameNumbers = numsNow.length === numsWant.length && numsNow.every((n, i) => n === numsWant[i]);
    let reason: Make24Reason = 'not24';
    let ok = false;
    let value = 0;
    if (!usedAll || !sameNumbers) {
      reason = 'incomplete';
    } else {
      const parsed = evaluateExpression(expr);
      if (!parsed.ok) {
        reason = parsed.error === 'div_zero' ? 'div_zero' : parsed.error === 'bad_char' ? 'bad_char' : parsed.error === 'empty' ? 'empty' : 'syntax';
      } else {
        value = parsed.value;
        ok = Math.abs(value - 24) <= 1e-9;
        reason = ok ? '' : 'not24';
      }
    }
    if (!ok) {
      const misses = state.misses + 1;
      return {
        state: {
          ...state,
          misses,
          roundMisses: state.roundMisses + 1,
          streak: 0,
          lastEvent: 'wrong',
          lastExpr: expr,
          lastPoints: 0,
          lastVia: 'manual',
          lastReason: reason,
          lastAnswer: '',
          lastSolved: false,
        },
        events: ['wrong'],
      };
    }
    const raw = Math.max(20, MAKE24_BASE[state.difficulty] - state.roundMisses * MAKE24_MISS_PENALTY);
    const streak = state.streak + 1;
    const points = awardScore(raw, streak, { step: 0.1, cap: 2 });
    const solved = state.solved + 1;
    const base: StateMake24 = {
      ...state,
      score: state.score + points,
      solved,
      streak,
      bestStreak: Math.max(state.bestStreak, streak),
      lastEvent: 'solved',
      lastExpr: expr,
      lastPoints: points,
      lastVia: 'manual',
      lastReason: '',
      lastAnswer: state.solution,
      lastSolved: true,
    };
    return advance(base, ['solved']);
  }

  return { state, events: [] };
}