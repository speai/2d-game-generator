import { awardScore, createRng, hashSeed, randInt, shuffle } from '@games/drill';

export type KidsMathAge = '3' | '5' | '7';

export const KIDS_MATH_AGE_LABEL: Record<KidsMathAge, string> = {
  '3': '3–4 岁',
  '5': '5–6 岁',
  '7': '7–8 岁',
};

export const KIDS_MATH_AGE_HINT: Record<KidsMathAge, string> = {
  '3': '数一数 · 比多少（5 以内）',
  '5': '10 以内加减 · 比多少',
  '7': '20 以内加减 · 表内乘法 · 填空',
};

export const KIDS_MATH_AGE_LONG: Record<KidsMathAge, string> = {
  '3': '启蒙班 · 3–4 岁',
  '5': '幼小衔接 · 5–6 岁',
  '7': '低年级 · 7–8 岁',
};

export const KIDS_MATH_TOTAL = 10;
export const KIDS_MATH_DEFAULT_SEED = 20261222;

export type KidsMathKind = 'count' | 'compare' | 'add' | 'sub' | 'mul' | 'missing';

export const KIDS_MATH_KIND_LABEL: Record<KidsMathKind, string> = {
  count: '数一数',
  compare: '比多少',
  add: '加法',
  sub: '减法',
  mul: '乘法',
  missing: '填空题',
};

export type KidsMathShape = 'star' | 'apple' | 'heart' | 'dot';

export const KIDS_MATH_SHAPE_NAME: Record<KidsMathShape, string> = {
  star: '星星',
  apple: '苹果',
  heart: '爱心',
  dot: '圆点',
};

export interface KidsMathVisual {
  shape: KidsMathShape;
  /** Number of items in the left group (or the only group for counting). */
  left: number;
  /** Number of items in the right group; 0 when there is only one group. */
  right: number;
}

export interface KidsMathQuestion {
  id: string;
  kind: KidsMathKind;
  prompt: string;
  stem: string;
  options: string[];
  answer: number;
  explain: string;
  visual: KidsMathVisual | null;
}

export interface KidsMathConfig {
  age: KidsMathAge;
}

export function normalizeConfigKidsMath(raw: unknown): KidsMathConfig {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const age: KidsMathAge = g.age === '5' || g.age === '7' ? g.age : '3';
  return { age };
}

const KIND_SEQUENCE: Record<KidsMathAge, readonly KidsMathKind[]> = {
  '3': ['count', 'compare', 'count', 'count', 'compare', 'count', 'compare', 'count', 'count', 'compare'],
  '5': ['add', 'compare', 'sub', 'add', 'count', 'sub', 'add', 'compare', 'sub', 'add'],
  '7': ['add', 'sub', 'mul', 'missing', 'add', 'mul', 'sub', 'missing', 'mul', 'add'],
};

const SHAPES: readonly KidsMathShape[] = ['star', 'apple', 'heart', 'dot'];

/** Build 4 distinct numeric options (answer + 3 distractors near the answer), shuffled. */
function numberOptions(rng: () => number, answer: number, minValue: number, extra: number[] = []): { options: string[]; answer: number } {
  const pool: number[] = [];
  const push = (v: number): void => {
    if (v >= minValue && v !== answer && !pool.includes(v)) pool.push(v);
  };
  for (const e of extra) push(e);
  for (const d of [1, -1, 2, -2, 3, -3]) push(answer + d);
  let k = 4;
  while (pool.length < 3) {
    push(answer + k);
    push(answer - k);
    k += 1;
    if (k > 60) break;
  }
  // Fisher-Yates partial shuffle to pick 3 distractors deterministically.
  let picks: number[] = [];
  const bag = shuffle(pool, rng);
  picks = bag.slice(0, 3);
  if (picks.length < 3) {
    for (let v = answer + 1; picks.length < 3; v += 1) {
      if (v !== answer && !picks.includes(v)) picks.push(v);
    }
  }
  const merged = shuffle([answer, ...picks], rng);
  return { options: merged.map((v) => String(v)), answer: merged.indexOf(answer) };
}

function buildQuestion(age: KidsMathAge, kind: KidsMathKind, index: number, rng: () => number): KidsMathQuestion {
  const id = `q${index + 1}`;
  if (kind === 'count') {
    const shape = SHAPES[Math.floor(rng() * SHAPES.length)] as KidsMathShape;
    const n = age === '3' ? randInt(rng, 1, 5) : randInt(rng, 5, 10);
    const name = KIDS_MATH_SHAPE_NAME[shape];
    const { options, answer } = numberOptions(rng, n, 1);
    return {
      id,
      kind,
      prompt: `数一数，有几个${name}？`,
      stem: '一共有几个？',
      options,
      answer,
      explain: `一个一个数：一共有 ${n} 个${name}。`,
      visual: { shape, left: n, right: 0 },
    };
  }
  if (kind === 'compare') {
    const shape = SHAPES[Math.floor(rng() * SHAPES.length)] as KidsMathShape;
    const max = age === '3' ? 5 : 10;
    const a = randInt(rng, 1, max - 1);
    let b = randInt(rng, 1, max);
    if (b === a) b = a === max ? a - 1 : a + 1;
    const name = KIDS_MATH_SHAPE_NAME[shape];
    const answer = a > b ? 0 : 1;
    return {
      id,
      kind,
      prompt: '比一比，哪边更多？',
      stem: `左边 ${a} 个 · 右边 ${b} 个`,
      options: ['左边', '右边'],
      answer,
      explain: `${a} ${a > b ? '>' : '<'} ${b}，所以${answer === 0 ? '左' : '右'}边的${name}更多。`,
      visual: { shape, left: a, right: b },
    };
  }
  if (kind === 'add') {
    let a: number;
    let b: number;
    if (age === '5') {
      a = randInt(rng, 1, 8);
      b = randInt(rng, 1, 10 - a);
    } else {
      a = randInt(rng, 5, 14);
      const lo = Math.max(3, 11 - a);
      const hi = Math.max(lo, 20 - a);
      b = randInt(rng, lo, hi);
    }
    const sum = a + b;
    const { options, answer } = numberOptions(rng, sum, 0, [sum + 10, sum - 10, a, b]);
    return {
      id,
      kind,
      prompt: '算一算，得多少？',
      stem: `${a} + ${b} = ?`,
      options,
      answer,
      explain: `${a} + ${b} = ${sum}。`,
      visual: null,
    };
  }
  if (kind === 'sub') {
    let a: number;
    let b: number;
    if (age === '5') {
      a = randInt(rng, 3, 10);
      b = randInt(rng, 1, a - 1);
    } else {
      // 退位减法：个位不够减
      const ones = randInt(rng, 1, 8);
      a = 10 + ones;
      b = ones + randInt(rng, 1, 9 - ones);
    }
    const diff = a - b;
    const { options, answer } = numberOptions(rng, diff, 0, [a, b, diff + 10]);
    return {
      id,
      kind,
      prompt: '算一算，得多少？',
      stem: `${a} − ${b} = ?`,
      options,
      answer,
      explain: `${a} − ${b} = ${diff}。`,
      visual: null,
    };
  }
  if (kind === 'mul') {
    const a = randInt(rng, 2, 9);
    const b = randInt(rng, 2, 9);
    const product = a * b;
    const { options, answer } = numberOptions(rng, product, 1, [product + a, product - a, product + b, product - b]);
    return {
      id,
      kind,
      prompt: '背一背口诀，算一算',
      stem: `${a} × ${b} = ?`,
      options,
      answer,
      explain: `${a} × ${b} = ${product}。`,
      visual: null,
    };
  }
  // missing: □ + b = c  /  a + □ = c  /  a × □ = c  /  □ × b = c
  const op: 'add' | 'mul' = rng() < 0.55 ? 'add' : 'mul';
  let a: number;
  let b: number;
  if (op === 'add') {
    a = randInt(rng, 3, 9);
    b = randInt(rng, 3, 9);
  } else {
    a = randInt(rng, 2, 9);
    b = randInt(rng, 2, 9);
  }
  const c = op === 'add' ? a + b : a * b;
  const hideFirst = rng() < 0.5;
  const answerValue = hideFirst ? a : b;
  const shown = hideFirst ? b : a;
  const stem = hideFirst ? `□ ${op === 'add' ? '+' : '×'} ${shown} = ${c}` : `${shown} ${op === 'add' ? '+' : '×'} □ = ${c}`;
  const explain = op === 'add' ? `因为 ${c} − ${shown} = ${answerValue}，所以 □ = ${answerValue}。` : `因为 ${c} ÷ ${shown} = ${answerValue}，所以 □ = ${answerValue}。`;
  const { options, answer } = numberOptions(rng, answerValue, 0, [answerValue + 2, answerValue - 2]);
  return {
    id,
    kind: 'missing',
    prompt: '想一想，□ 里应该填几？',
    stem,
    options,
    answer,
    explain,
    visual: null,
  };
}

/** Ten deterministic questions for the chosen age band and seed. */
export function buildKidsMathRound(age: KidsMathAge, seed: number): KidsMathQuestion[] {
  const rng = createRng(hashSeed(`kids-math:${age}:${seed}`));
  const seq = KIND_SEQUENCE[age];
  const out: KidsMathQuestion[] = [];
  for (let i = 0; i < KIDS_MATH_TOTAL; i += 1) {
    const kind = seq[i % seq.length] as KidsMathKind;
    out.push(buildQuestion(age, kind, i, rng));
  }
  return out;
}

export type KidsMathEvent = '' | 'pick-correct' | 'pick-wrong' | 'next' | 'done' | 'reset';

export interface StateKidsMath {
  age: KidsMathAge;
  seed: number;
  total: number;
  questions: KidsMathQuestion[];
  index: number;
  answered: boolean;
  /** -1 while unanswered. */
  picked: number;
  correct: number;
  wrong: number;
  streak: number;
  bestStreak: number;
  score: number;
  elapsedMs: number;
  status: 'playing' | 'done';
  endedReason: '' | 'complete';
  lastEvent: KidsMathEvent;
  lastPoints: number;
  lastCorrect: boolean;
  lastPicked: number;
  lastAnswer: number;
}

export type ActionKidsMath =
  | { type: 'pick'; index: number }
  | { type: 'next' }
  | { type: 'tick'; ms: number }
  | { type: 'reset' };

export interface ResultKidsMath {
  state: StateKidsMath;
  events: string[];
}

const DEFAULT_SEED = KIDS_MATH_DEFAULT_SEED;

export function createStateKidsMath(raw?: unknown, seed: number = DEFAULT_SEED): StateKidsMath {
  const cfg = normalizeConfigKidsMath(raw);
  const seedOut = Number.isFinite(seed) && seed > 0 ? Math.floor(seed) : DEFAULT_SEED;
  return {
    age: cfg.age,
    seed: seedOut,
    total: KIDS_MATH_TOTAL,
    questions: buildKidsMathRound(cfg.age, seedOut),
    index: 0,
    answered: false,
    picked: -1,
    correct: 0,
    wrong: 0,
    streak: 0,
    bestStreak: 0,
    score: 0,
    elapsedMs: 0,
    status: 'playing',
    endedReason: '',
    lastEvent: '',
    lastPoints: 0,
    lastCorrect: false,
    lastPicked: -1,
    lastAnswer: -1,
  };
}

export function currentKidsMathQuestion(state: Pick<StateKidsMath, 'questions' | 'index' | 'status' | 'total'>): KidsMathQuestion | null {
  if (state.status !== 'playing') return null;
  return state.questions[state.index] ?? null;
}

/** x1 at streak 1, +0.1 per extra correct answer, capped at x2 (10 -> 11 -> 12 ... 20). */
export function kidsMathPoints(streak: number): number {
  return awardScore(10, streak, { step: 0.1, cap: 2 });
}

function pickAction(state: StateKidsMath, picked: number): ResultKidsMath {
  if (state.status !== 'playing' || state.answered) return { state, events: [] };
  const q = state.questions[state.index];
  if (!q) return { state, events: [] };
  if (!Number.isInteger(picked) || picked < 0 || picked >= q.options.length) return { state, events: [] };
  const correct = picked === q.answer;
  if (correct) {
    const streak = state.streak + 1;
    const points = kidsMathPoints(streak);
    return {
      state: {
        ...state,
        answered: true,
        picked,
        correct: state.correct + 1,
        streak,
        bestStreak: Math.max(state.bestStreak, streak),
        score: state.score + points,
        lastEvent: 'pick-correct',
        lastPoints: points,
        lastCorrect: true,
        lastPicked: picked,
        lastAnswer: q.answer,
      },
      events: ['pick-correct'],
    };
  }
  return {
    state: {
      ...state,
      answered: true,
      picked,
      wrong: state.wrong + 1,
      streak: 0,
      lastEvent: 'pick-wrong',
      lastPoints: 0,
      lastCorrect: false,
      lastPicked: picked,
      lastAnswer: q.answer,
    },
    events: ['pick-wrong'],
  };
}

function nextAction(state: StateKidsMath): ResultKidsMath {
  if (state.status !== 'playing' || !state.answered) return { state, events: [] };
  if (state.index + 1 >= state.total) {
    return {
      state: {
        ...state,
        index: state.total,
        answered: false,
        picked: -1,
        status: 'done',
        endedReason: 'complete',
        lastEvent: 'done',
        lastPoints: 0,
        lastCorrect: false,
      },
      events: ['done'],
    };
  }
  return {
    state: {
      ...state,
      index: state.index + 1,
      answered: false,
      picked: -1,
      lastEvent: 'next',
      lastPoints: 0,
      lastCorrect: false,
    },
    events: ['next'],
  };
}

function tickAction(state: StateKidsMath, rawMs: number): ResultKidsMath {
  const ms = Math.max(0, Math.floor(Number(rawMs) || 0));
  if (!ms || state.status !== 'playing') return { state, events: [] };
  return { state: { ...state, elapsedMs: state.elapsedMs + ms }, events: [] };
}

export function dispatchKidsMath(state: StateKidsMath, action: ActionKidsMath): ResultKidsMath {
  if (action.type === 'reset') {
    return {
      state: { ...createStateKidsMath({ age: state.age }, state.seed), lastEvent: 'reset' },
      events: ['reset'],
    };
  }
  if (action.type === 'pick') return pickAction(state, action.index);
  if (action.type === 'next') return nextAction(state);
  if (action.type === 'tick') return tickAction(state, action.ms);
  return { state, events: [] };
}

export function kidsMathSignature(state: Pick<StateKidsMath, 'age' | 'seed'>): string {
  return `${state.age}:${state.seed}`;
}