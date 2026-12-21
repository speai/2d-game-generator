import { describe, expect, it } from 'vitest';
import {
  createStateMake24,
  dispatchMake24,
  make24Expr,
  MAKE24_BASE,
  MAKE24_HINT_POINTS,
  MAKE24_TOTAL,
  normalizeConfigMake24,
  type ActionMake24,
  type StateMake24,
} from '../src/index';

/** Convert the kernel-provided solution string into UI actions (pressing cards by their unused index). */
function actionsForSolution(state: StateMake24): ActionMake24[] {
  const out: ActionMake24[] = [];
  const s = state.solution;
  const used = [false, false, false, false];
  let i = 0;
  while (i < s.length) {
    const ch = s[i] as string;
    if (ch >= '0' && ch <= '9') {
      let value = Number(ch);
      let width = 1;
      if (i + 1 < s.length && s[i + 1]! >= '0' && s[i + 1]! <= '9') {
        const two = Number(s.slice(i, i + 2));
        if (state.nums.some((n, idx) => n === two && !used[idx])) {
          value = two;
          width = 2;
        }
      }
      const index = state.nums.findIndex((n, idx) => n === value && !used[idx]);
      if (index < 0) throw new Error(`no unused card for ${value} in ${state.solution}`);
      used[index] = true;
      out.push({ type: 'num', index });
      i += width;
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '×' || ch === '÷') out.push({ type: 'op', op: ch });
    else if (ch === '(' || ch === ')') out.push({ type: 'paren', p: ch });
    i++;
  }
  return out;
}

function apply(state: StateMake24, actions: ActionMake24[]): StateMake24 {
  let s = state;
  for (const a of actions) s = dispatchMake24(s, a).state;
  return s;
}

describe('kernel-cards-24', () => {
  it('normalizes config and boots a solvable five-puzzle run', () => {
    expect(normalizeConfigMake24(undefined)).toEqual({ difficulty: 'normal', time: 120 });
    expect(normalizeConfigMake24({ difficulty: 'hard', time: 180 })).toEqual({ difficulty: 'hard', time: 180 });
    expect(normalizeConfigMake24({ difficulty: 'x', time: 5 })).toEqual({ difficulty: 'normal', time: 120 });
    const a = createStateMake24(555, { difficulty: 'hard', time: 180 });
    const b = createStateMake24(555, { difficulty: 'hard', time: 180 });
    expect(a.nums).toEqual(b.nums);
    expect(a.nums).toHaveLength(4);
    expect(a.solution).toBeTruthy();
    expect(a).toMatchObject({
      total: 5,
      index: 0,
      tokens: [],
      used: [false, false, false, false],
      expr: '',
      score: 0,
      solved: 0,
      hints: 0,
      misses: 0,
      status: 'playing',
      totalMs: 180000,
      remainingMs: 180000,
    });
  });

  it('enforces token guards, card reuse rules, backspace and clear', () => {
    let s = createStateMake24(8, { difficulty: 'easy', time: 120 });
    s = dispatchMake24(s, { type: 'op', op: '+' }).state;
    expect(s.tokens).toHaveLength(0);
    s = dispatchMake24(s, { type: 'paren', p: ')' }).state;
    expect(s.tokens).toHaveLength(0);
    s = dispatchMake24(s, { type: 'num', index: 0 }).state;
    s = dispatchMake24(s, { type: 'num', index: 0 }).state; // card reused
    expect(s.tokens).toHaveLength(1);
    s = dispatchMake24(s, { type: 'num', index: 1 }).state; // implicit concat allowed by kernel
    expect(s.expr).toBe(`${s.nums[0]}${s.nums[1]}`);
    s = dispatchMake24(s, { type: 'op', op: '×' }).state;
    s = dispatchMake24(s, { type: 'op', op: '+' }).state; // double op ignored
    expect(s.tokens.filter((t) => t.kind === 'op')).toHaveLength(1);
    s = dispatchMake24(s, { type: 'back' }).state; // removes op
    s = dispatchMake24(s, { type: 'back' }).state; // removes card 1 and frees it
    expect(s.used).toEqual([true, false, false, false]);
    expect(s.expr).toBe(String(s.nums[0]));
    s = dispatchMake24(s, { type: 'clear' }).state;
    expect(s.tokens).toEqual([]);
    expect(s.used).toEqual([false, false, false, false]);
    expect(make24Expr([])).toBe('');
  });

  it('validates parentheses balance and builds an expression string', () => {
    let s = createStateMake24(18, { difficulty: 'normal', time: 120 });
    for (const a of [
      { type: 'paren', p: '(' },
      { type: 'num', index: 0 },
      { type: 'op', op: '+' },
      { type: 'num', index: 1 },
      { type: 'paren', p: ')' },
      { type: 'paren', p: ')' },
      { type: 'op', op: '×' },
      { type: 'num', index: 2 },
    ] as ActionMake24[]) s = dispatchMake24(s, a).state;
    expect(s.expr).toBe(`(${s.nums[0]}+${s.nums[1]})×${s.nums[2]}`);
    expect(s.used).toEqual([true, true, true, false]);
  });

  it('rejects incomplete and non-24 expressions without advancing', () => {
    let s = createStateMake24(23, { difficulty: 'normal', time: 120 });
    s = apply(s, [{ type: 'num', index: 0 }]);
    let r = dispatchMake24(s, { type: 'submit' });
    expect(r.events).toEqual(['wrong']);
    expect(r.state).toMatchObject({ misses: 1, roundMisses: 1, lastEvent: 'wrong', lastReason: 'incomplete', score: 0, index: 0 });
    s = apply(r.state, [{ type: 'clear' }, { type: 'num', index: 0 }, { type: 'op', op: '+' }, { type: 'num', index: 1 }, { type: 'op', op: '+' }, { type: 'num', index: 2 }, { type: 'op', op: '+' }, { type: 'num', index: 3 }]);
    r = dispatchMake24(s, { type: 'submit' });
    expect(r.events).toEqual(['wrong']);
    expect(r.state.lastReason).toBe('not24');
    expect(r.state.misses).toBe(2);
    expect(r.state.index).toBe(0);
    expect(r.state.status).toBe('playing');
    expect(r.state.tokens.length).toBeGreaterThan(0);
  });

  it('solves manually, advances to the next puzzle and awards streak points', () => {
    let s = createStateMake24(404, { difficulty: 'normal', time: 120 });
    const firstNums = s.nums;
    s = apply(s, actionsForSolution(s));
    const r = dispatchMake24(s, { type: 'submit' });
    expect(r.events).toEqual(['solved']);
    s = r.state;
    expect(s).toMatchObject({
      index: 1,
      solved: 1,
      lastEvent: 'solved',
      lastVia: 'manual',
      lastPoints: MAKE24_BASE.normal,
      score: MAKE24_BASE.normal,
      streak: 1,
      bestStreak: 1,
      tokens: [],
      expr: '',
      roundMisses: 0,
      status: 'playing',
    });
    expect(s.nums).not.toEqual(firstNums);
    expect(s.tokens).toEqual([]);
  });

  it('deducts miss penalties on the round, applies combo and finishes after five puzzles', () => {
    let s = createStateMake24(91, { difficulty: 'easy', time: 120 });
    // one wrong attempt on round 0
    s = apply(s, [{ type: 'num', index: 0 }]);
    s = dispatchMake24(s, { type: 'submit' }).state;
    s = dispatchMake24(s, { type: 'clear' }).state;
    let expected = 0;
    let expectedStreak = 0;
    for (let round = 0; round < MAKE24_TOTAL; round++) {
      s = apply(s, actionsForSolution(s));
      const r = dispatchMake24(s, { type: 'submit' });
      s = r.state;
      expectedStreak++;
      const raw = Math.max(20, MAKE24_BASE.easy - (round === 0 ? 15 : 0));
      expected += Math.round(raw * Math.min(2, 1 + (expectedStreak - 1) * 0.1));
      if (round < MAKE24_TOTAL - 1) expect(r.events).toEqual(['solved']);
      else expect(r.events).toEqual(['solved', 'done']);
    }
    expect(s).toMatchObject({
      status: 'done',
      endedReason: 'complete',
      index: 5,
      solved: 5,
      score: expected,
      streak: 5,
      bestStreak: 5,
      lastEvent: 'solved',
      lastVia: 'manual',
    });
    expect(expected).toBe(100 - 15 + 110 + 120 + 130 + 140);
    const after = dispatchMake24(s, { type: 'num', index: 0 });
    expect(after.events).toEqual([]);
    expect(after.state.tokens).toEqual([]);
  });

  it('hint solves the current puzzle for 20 points and resets the streak', () => {
    let s = createStateMake24(66, { difficulty: 'hard', time: 180 });
    s = apply(s, actionsForSolution(s));
    s = dispatchMake24(s, { type: 'submit' }).state;
    const before = s.solution;
    const r = dispatchMake24(s, { type: 'hint' });
    expect(r.events).toEqual(['hint']);
    s = r.state;
    expect(s).toMatchObject({
      index: 2,
      solved: 2,
      hints: 1,
      streak: 0,
      lastEvent: 'hint',
      lastVia: 'hint',
      lastReason: 'hint',
      lastPoints: MAKE24_HINT_POINTS,
      lastExpr: before,
      lastAnswer: before,
      lastSolved: true,
      score: MAKE24_BASE.hard + MAKE24_HINT_POINTS,
    });
    while (s.status === 'playing') s = dispatchMake24(s, { type: 'hint' }).state;
    expect(s).toMatchObject({ status: 'done', endedReason: 'complete', index: 5, solved: 5, hints: 4, score: MAKE24_BASE.hard + 4 * MAKE24_HINT_POINTS });
  });

  it('times out, ignores actions after finish, and resets to the same seeded run', () => {
    let s = createStateMake24(12, { difficulty: 'easy', time: 120 });
    const nums0 = s.nums;
    s = dispatchMake24(s, { type: 'tick', ms: 119500 }).state;
    const over = dispatchMake24(s, { type: 'tick', ms: 600 });
    expect(over.events).toEqual(['timeout', 'done']);
    expect(over.state).toMatchObject({ status: 'done', endedReason: 'time', remainingMs: 0, lastEvent: 'timeout', lastReason: 'timeout', lastSolved: false });
    expect(dispatchMake24(over.state, { type: 'hint' }).events).toEqual([]);
    expect(dispatchMake24(over.state, { type: 'tick', ms: 50 }).events).toEqual([]);
    const reset = dispatchMake24(over.state, { type: 'reset' });
    expect(reset.events).toEqual(['reset']);
    expect(reset.state.nums).toEqual(nums0);
    expect(reset.state).toMatchObject({ score: 0, solved: 0, status: 'playing', remainingMs: 120000, lastEvent: 'reset' });
  });
});