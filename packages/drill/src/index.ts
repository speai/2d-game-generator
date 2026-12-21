/**
 * @games/drill — 速练 / 问答 / 学习类模板共用底座（零运行时依赖）
 *
 * 统一提供：
 *  - 可复现随机：hashSeed / createRng / randInt / pickOne / shuffle
 *  - 连击计分：comboMultiplier / awardScore / accuracy
 *  - 四则运算题：generateArithmetic / arithmeticQuestionCount
 *  - 24 点求解：分数有理数运算、solve24 / canMake24 / generate24、表达式解析 evaluateExpression / extractNumbers
 *  - 间隔复习：REVIEW_INTERVALS / reviewCard / reviewIntervalDays
 *  - 打字对比：typingChars / compareTyping
 */

// ---------------------------------------------------------------------------
// 1. Seeded RNG
// ---------------------------------------------------------------------------

export type Rng = () => number;

/** FNV-1a 32-bit hash for string or numeric seeds (never returns 0). */
export function hashSeed(input: string | number): number {
  if (typeof input === 'number') {
    const n = Math.abs(Math.floor(input)) >>> 0;
    return n || 1;
  }
  let h = 2166136261 >>> 0;
  for (const ch of input) {
    h ^= ch.codePointAt(0) ?? 0;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

/** Deterministic mulberry32 generator. */
export function createRng(seed: number): Rng {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Inclusive integer in [min, max]; swaps bounds if reversed. */
export function randInt(rng: Rng, min: number, max: number): number {
  const lo = Math.ceil(Math.min(min, max));
  const hi = Math.floor(Math.max(min, max));
  return lo + Math.floor(rng() * (hi - lo + 1));
}

export function pickOne<T>(items: readonly T[], rng: Rng): T {
  if (!items.length) throw new Error('pickOne: empty list');
  return items[Math.floor(rng() * items.length) % items.length] as T;
}

/** Fisher–Yates shuffle returning a new array. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i] as T;
    out[i] = out[j] as T;
    out[j] = tmp;
  }
  return out;
}

// ---------------------------------------------------------------------------
// 2. Combo scoring
// ---------------------------------------------------------------------------

export interface ComboOptions {
  /** Extra multiplier per consecutive answer beyond the first. Default 0.1. */
  step?: number;
  /** Upper bound of the multiplier. Default 2. */
  cap?: number;
}

/** Streak includes the current correct answer: 1 → 1, 2 → 1 + step, capped. */
export function comboMultiplier(streak: number, opts?: ComboOptions): number {
  const step = Math.max(0, opts?.step ?? 0.1);
  const cap = Math.max(1, opts?.cap ?? 2);
  const clean = Math.max(0, Math.floor(streak));
  if (clean <= 1) return 1;
  const raw = Math.min(cap, 1 + (clean - 1) * step);
  return Math.round(raw * 100) / 100;
}

export function awardScore(base: number, streak: number, opts?: ComboOptions): number {
  return Math.max(0, Math.round(base * comboMultiplier(streak, opts)));
}

export function accuracy(correct: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(1, Math.max(0, correct / total));
}

// ---------------------------------------------------------------------------
// 3. Arithmetic questions (quiz-math)
// ---------------------------------------------------------------------------

export type DrillDifficulty = 'easy' | 'normal' | 'hard';
export type ArithmeticOp = '+' | '-' | '×' | '÷';
export type ArithmeticMode = 'add' | 'sub' | 'mul' | 'div' | 'mix';

export interface ArithmeticQuestion {
  a: number;
  b: number;
  op: ArithmeticOp;
  answer: number;
  /** e.g. "37 + 8 = ?" */
  text: string;
}

const ARITH_RANGES: Record<DrillDifficulty, { add: [number, number]; mul: [number, number] }> = {
  easy: { add: [1, 10], mul: [1, 5] },
  normal: { add: [1, 30], mul: [2, 9] },
  hard: { add: [10, 99], mul: [3, 12] },
};

const ARITH_OPS: readonly ArithmeticOp[] = ['+', '-', '×', '÷'];

function makeArithmetic(op: ArithmeticOp, difficulty: DrillDifficulty, rng: Rng): ArithmeticQuestion {
  const range = ARITH_RANGES[difficulty];
  if (op === '+') {
    const a = randInt(rng, range.add[0], range.add[1]);
    const b = randInt(rng, range.add[0], range.add[1]);
    return { a, b, op, answer: a + b, text: `${a} + ${b} = ?` };
  }
  if (op === '-') {
    const a = randInt(rng, range.add[0], range.add[1]);
    const b = randInt(rng, range.add[0], a);
    const hi = Math.max(a, b);
    const lo = Math.min(a, b);
    return { a: hi, b: lo, op, answer: hi - lo, text: `${hi} − ${lo} = ?` };
  }
  if (op === '×') {
    const a = randInt(rng, range.mul[0], range.mul[1]);
    const b = randInt(rng, range.mul[0], range.mul[1]);
    return { a, b, op, answer: a * b, text: `${a} × ${b} = ?` };
  }
  const divisor = randInt(rng, range.mul[0], range.mul[1]);
  const quotient = randInt(rng, range.mul[0], range.mul[1]);
  const dividend = divisor * quotient;
  return { a: dividend, b: divisor, op, answer: quotient, text: `${dividend} ÷ ${divisor} = ?` };
}

/** Deterministic question for (seed, difficulty, mode, index). */
export function generateArithmetic(
  seed: number | string,
  difficulty: DrillDifficulty,
  mode: ArithmeticMode = 'mix',
  index = 0,
): ArithmeticQuestion {
  const rng = createRng(hashSeed(`arith:${seed}:${difficulty}:${mode}:${index}`));
  let op: ArithmeticOp;
  if (mode === 'add') op = '+';
  else if (mode === 'sub') op = '-';
  else if (mode === 'mul') op = '×';
  else if (mode === 'div') op = '÷';
  else op = pickOne(ARITH_OPS, rng);
  return makeArithmetic(op, difficulty, rng);
}

// ---------------------------------------------------------------------------
// 4. 24-point rational solver & expression parser
// ---------------------------------------------------------------------------

export interface Frac {
  n: number;
  d: number;
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export function makeFrac(n: number, d = 1): Frac {
  if (d === 0) throw new Error('division by zero');
  let num = n;
  let den = d;
  if (den < 0) {
    num = -num;
    den = -den;
  }
  const g = gcd(num, den);
  return { n: num / g, d: den / g };
}

export function fracAdd(a: Frac, b: Frac): Frac {
  return makeFrac(a.n * b.d + b.n * a.d, a.d * b.d);
}

export function fracSub(a: Frac, b: Frac): Frac {
  return makeFrac(a.n * b.d - b.n * a.d, a.d * b.d);
}

export function fracMul(a: Frac, b: Frac): Frac {
  return makeFrac(a.n * b.n, a.d * b.d);
}

export function fracDiv(a: Frac, b: Frac): Frac {
  if (b.n === 0) throw new Error('division by zero');
  return makeFrac(a.n * b.d, a.d * b.n);
}

export function fracEquals(a: Frac, b: Frac): boolean {
  return a.n * b.d === b.n * a.d;
}

interface ExprItem {
  f: Frac;
  expr: string;
}

function stripOuterParens(expr: string): string {
  let s = expr;
  while (s.startsWith('(') && s.endsWith(')')) {
    let depth = 0;
    let wrapsAll = true;
    for (let i = 0; i < s.length - 1; i++) {
      const ch = s[i];
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      if (depth === 0) {
        wrapsAll = false;
        break;
      }
    }
    if (!wrapsAll) break;
    s = s.slice(1, -1);
  }
  return s;
}

function solveItems(items: ExprItem[]): string | null {
  if (items.length === 1) {
    return fracEquals(items[0]!.f, makeFrac(24)) ? items[0]!.expr : null;
  }
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i]!;
      const b = items[j]!;
      const rest = items.filter((_, k) => k !== i && k !== j);
      const candidates: Array<[Frac, string]> = [
        [fracAdd(a.f, b.f), `(${a.expr}+${b.expr})`],
        [fracMul(a.f, b.f), `(${a.expr}×${b.expr})`],
        [fracSub(a.f, b.f), `(${a.expr}-${b.expr})`],
        [fracSub(b.f, a.f), `(${b.expr}-${a.expr})`],
      ];
      if (b.f.n !== 0) candidates.push([fracDiv(a.f, b.f), `(${a.expr}÷${b.expr})`]);
      if (a.f.n !== 0) candidates.push([fracDiv(b.f, a.f), `(${b.expr}÷${a.expr})`]);
      for (const [f, expr] of candidates) {
        const found = solveItems([...rest, { f, expr }]);
        if (found) return found;
      }
    }
  }
  return null;
}

/** Solves 24 with the given numbers; returns an expression using every number once or null. */
export function solve24(nums: readonly number[]): string | null {
  if (nums.length === 0) return null;
  const items: ExprItem[] = nums.map((n) => ({ f: makeFrac(n), expr: String(n) }));
  const found = solveItems(items);
  return found ? stripOuterParens(found) : null;
}

export function canMake24(nums: readonly number[]): boolean {
  return solve24(nums) !== null;
}

export interface Puzzle24 {
  nums: number[];
  solution: string;
}

const FALLBACK_24: Puzzle24 = { nums: [1, 3, 4, 6], solution: '6÷(1-3÷4)' };

/** Deterministic 24-point puzzle guaranteed solvable. */
export function generate24(seed: number | string, difficulty: DrillDifficulty, index = 0): Puzzle24 {
  const range: Record<DrillDifficulty, [number, number]> = { easy: [1, 6], normal: [1, 10], hard: [1, 13] };
  const [lo, hi] = range[difficulty];
  const rng = createRng(hashSeed(`m24:${seed}:${difficulty}:${index}`));
  for (let attempt = 0; attempt < 160; attempt++) {
    const nums = [randInt(rng, lo, hi), randInt(rng, lo, hi), randInt(rng, lo, hi), randInt(rng, lo, hi)];
    const solution = solve24(nums);
    if (solution) {
      // Normalize operator glyphs to the compact × ÷ notation used by the UI.
      return { nums, solution: solution.replace(/\*/g, '×').replace(/\//g, '÷') };
    }
  }
  return { nums: [...FALLBACK_24.nums], solution: FALLBACK_24.solution };
}

export interface ExpressionResult {
  ok: boolean;
  value: number;
  error?: string;
}

type Token = { t: 'num'; v: number } | { t: 'op'; v: string } | { t: 'lp' } | { t: 'rp' };

function tokenizeExpression(expr: string): Token[] | string {
  const tokens: Token[] = [];
  let i = 0;
  const s = expr.replace(/\s+/g, '');
  while (i < s.length) {
    const ch = s[i] as string;
    if (ch >= '0' && ch <= '9') {
      let j = i;
      while (j < s.length && s[j]! >= '0' && s[j]! <= '9') j++;
      tokens.push({ t: 'num', v: Number(s.slice(i, j)) });
      i = j;
      continue;
    }
    if (ch === '+' || ch === '-') tokens.push({ t: 'op', v: ch });
    else if (ch === '*' || ch === '×') tokens.push({ t: 'op', v: '*' });
    else if (ch === '/' || ch === '÷') tokens.push({ t: 'op', v: '/' });
    else if (ch === '(') tokens.push({ t: 'lp' });
    else if (ch === ')') tokens.push({ t: 'rp' });
    else return 'bad_char';
    i++;
  }
  return tokens;
}

/** Safe integer/rational expression evaluator: digits, + - * / × ÷, parentheses and unary minus. */
export function evaluateExpression(expr: string): ExpressionResult {
  const tokens = tokenizeExpression(expr);
  if (typeof tokens === 'string') return { ok: false, value: 0, error: tokens };
  if (!tokens.length) return { ok: false, value: 0, error: 'empty' };
  let pos = 0;

  const peek = (): Token | undefined => tokens[pos];
  const parseFactor = (): Frac | string => {
    const tk = tokens[pos];
    if (!tk) return 'syntax';
    if (tk.t === 'num') {
      pos++;
      return makeFrac(tk.v);
    }
    if (tk.t === 'op' && tk.v === '-') {
      pos++;
      const inner = parseFactor();
      if (typeof inner === 'string') return inner;
      return makeFrac(-inner.n, inner.d);
    }
    if (tk.t === 'lp') {
      pos++;
      const inner = parseExpr();
      if (typeof inner === 'string') return inner;
      if (peek()?.t !== 'rp') return 'syntax';
      pos++;
      return inner;
    }
    return 'syntax';
  };
  const parseTerm = (): Frac | string => {
    let left = parseFactor();
    if (typeof left === 'string') return left;
    for (;;) {
      const tk = peek();
      if (!tk || tk.t !== 'op' || (tk.v !== '*' && tk.v !== '/')) return left;
      pos++;
      const right = parseFactor();
      if (typeof right === 'string') return right;
      try {
        left = tk.v === '*' ? fracMul(left, right) : fracDiv(left, right);
      } catch {
        return 'div_zero';
      }
    }
  };
  const parseExpr = (): Frac | string => {
    let left = parseTerm();
    if (typeof left === 'string') return left;
    for (;;) {
      const tk = peek();
      if (!tk || tk.t !== 'op' || (tk.v !== '+' && tk.v !== '-')) return left;
      pos++;
      const right = parseTerm();
      if (typeof right === 'string') return right;
      left = tk.v === '+' ? fracAdd(left, right) : fracSub(left, right);
    }
  };

  const result = parseExpr();
  if (typeof result === 'string') return { ok: false, value: 0, error: result };
  if (pos !== tokens.length) return { ok: false, value: 0, error: 'syntax' };
  return { ok: true, value: result.n / result.d };
}

/** Extracts integer literals in order (used to verify every card is used exactly once). */
export function extractNumbers(expr: string): number[] {
  const out: number[] = [];
  const matches = expr.match(/\d+/g);
  if (!matches) return out;
  for (const m of matches) out.push(Number(m));
  return out;
}

// ---------------------------------------------------------------------------
// 5. Spaced-repetition scheduler (quiz-cards)
// ---------------------------------------------------------------------------

export type ReviewGrade = 'again' | 'hard' | 'good';

export interface CardProgress {
  id: string;
  /** Leitner box 0..3. */
  box: number;
  /** Next review round relative to the session clock. */
  dueRound: number;
  seen: number;
  lapses: number;
}

/** Interval offsets (in rounds/days) by box level. */
export const REVIEW_INTERVALS = [1, 2, 4, 7] as const;

export function reviewIntervalDays(box: number): number {
  const b = Math.max(0, Math.min(REVIEW_INTERVALS.length - 1, Math.floor(box)));
  return REVIEW_INTERVALS[b] as number;
}

export function reviewCard(
  prev: CardProgress | undefined,
  cardId: string,
  grade: ReviewGrade,
  round: number,
): CardProgress {
  const base: CardProgress = prev
    ? { ...prev }
    : { id: cardId, box: 0, dueRound: round, seen: 0, lapses: 0 };
  const seen = base.seen + 1;
  if (grade === 'again') {
    return { id: cardId, box: 0, dueRound: round, seen, lapses: base.lapses + 1 };
  }
  if (grade === 'hard') {
    const box = Math.min(REVIEW_INTERVALS.length - 1, base.box);
    return { id: cardId, box, dueRound: round + 1, seen, lapses: base.lapses };
  }
  const box = Math.min(REVIEW_INTERVALS.length - 1, base.box + 1);
  return { id: cardId, box, dueRound: round + reviewIntervalDays(box), seen, lapses: base.lapses };
}

// ---------------------------------------------------------------------------
// 6. Typing comparison
// ---------------------------------------------------------------------------

export type TypingCharState = 'pending' | 'correct' | 'wrong';

export interface TypingComparison {
  targetChars: number;
  typedChars: number;
  correctChars: number;
  wrongChars: number;
  states: TypingCharState[];
  progress: number;
  done: boolean;
}

export function typingChars(text: string): string[] {
  return Array.from(text);
}

/** Code-point aware comparison of typed input against the target text. */
export function compareTyping(target: string, input: string): TypingComparison {
  const t = typingChars(target);
  const u = typingChars(input);
  const states: TypingCharState[] = [];
  let correct = 0;
  let wrong = 0;
  for (let i = 0; i < t.length; i++) {
    if (i >= u.length) {
      states.push('pending');
    } else if (u[i] === t[i]) {
      states.push('correct');
      correct++;
    } else {
      states.push('wrong');
      wrong++;
    }
  }
  if (u.length > t.length) wrong += u.length - t.length;
  const typed = Math.min(u.length, t.length);
  return {
    targetChars: t.length,
    typedChars: typed,
    correctChars: correct,
    wrongChars: wrong,
    states,
    progress: t.length ? Math.min(1, typed / t.length) : 1,
    done: input === target,
  };
}