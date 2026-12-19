import { describe, expect, it } from 'vitest';
import {
  STACK_BASE_WIDTH,
  STACK_WORLD_W,
  createStateStack,
  dispatchStack,
  normalizeConfigStack,
  stackDropPoints,
  stackPerfectTolerance,
  stackSpeed,
  type StateStack,
} from '../src';

describe('kernel-stack', () => {
  it('normalizes difficulty and block style', () => {
    expect(normalizeConfigStack(null)).toEqual({ difficulty: 'normal', blockStyle: 'solid' });
    expect(normalizeConfigStack({ difficulty: 'hard', blockStyle: 'prism' })).toEqual({
      difficulty: 'hard',
      blockStyle: 'prism',
    });
    expect(normalizeConfigStack({ difficulty: 'x', blockStyle: 5 })).toEqual({
      difficulty: 'normal',
      blockStyle: 'solid',
    });
  });

  it('starts with a centred base block and a moving block above it', () => {
    const state = createStateStack({ difficulty: 'normal', blockStyle: 'solid' });
    expect(state.status).toBe('playing');
    expect(state.blocks).toHaveLength(1);
    expect(state.blocks[0]).toEqual({ x: (STACK_WORLD_W - STACK_BASE_WIDTH) / 2, w: STACK_BASE_WIDTH, perfect: false });
    expect(state.moving.w).toBe(STACK_BASE_WIDTH);
    expect(state.moving.x).toBe(0);
    expect(state.moving.dir).toBe(1);
    expect(state.score).toBe(0);
    expect(state.drops).toBe(0);
  });

  it('moves with tick, bounces at both edges and ignores invalid ticks', () => {
    let state = createStateStack({ difficulty: 'normal' });
    const speed = stackSpeed('normal', 0);
    const moved = dispatchStack(state, { type: 'tick', ms: 250 });
    expect(moved.state.moving.x).toBeCloseTo(speed * 0.25, 6);
    expect(moved.state.moving.dir).toBe(1);
    const maxX = STACK_WORLD_W - STACK_BASE_WIDTH;
    const bounced = dispatchStack(
      { ...state, moving: { ...state.moving, x: maxX - 1, dir: 1 } },
      { type: 'tick', ms: 200 },
    );
    expect(bounced.state.moving.dir).toBe(-1);
    expect(bounced.state.moving.x).toBeLessThan(maxX);
    expect(bounced.state.moving.x).toBeGreaterThanOrEqual(0);
    expect(dispatchStack(state, { type: 'tick', ms: 0 }).state).toBe(state);
    expect(dispatchStack(state, { type: 'tick', ms: -20 }).state).toBe(state);
    expect(dispatchStack(state, { type: 'tick', ms: 9999 }).state.moving.x).toBeLessThanOrEqual(maxX);
  });

  it('snaps perfect drops, grows the combo and caps bonus points', () => {
    let state = createStateStack({ difficulty: 'normal' });
    const baseX = state.blocks[0]!.x;
    state = { ...state, moving: { ...state.moving, x: baseX, w: STACK_BASE_WIDTH } };
    const first = dispatchStack(state, { type: 'drop' });
    const ev = first.events[0];
    expect(ev).toEqual({
      type: 'placed',
      perfect: true,
      overlap: STACK_BASE_WIDTH,
      scoreDelta: 20,
      score: 20,
      combo: 1,
      drops: 1,
      blocks: 2,
    });
    expect(first.state.blocks[1]).toEqual({ x: baseX, w: STACK_BASE_WIDTH, perfect: true });
    expect(first.state.combo).toBe(1);
    expect(first.state.bestCombo).toBe(1);
    expect(first.state.moving.w).toBe(STACK_BASE_WIDTH);

    let s2 = { ...first.state, moving: { ...first.state.moving, x: baseX } };
    s2 = dispatchStack(s2, { type: 'drop' }).state;
    expect(s2.score).toBe(45);
    expect(s2.combo).toBe(2);
    expect(s2.bestCombo).toBe(2);
    expect(stackDropPoints(true, 1)).toBe(20);
    expect(stackDropPoints(true, 2)).toBe(25);
    expect(stackDropPoints(true, 99)).toBe(45);
    expect(stackDropPoints(false, 4)).toBe(10);
    expect(stackPerfectTolerance('easy')).toBeGreaterThan(stackPerfectTolerance('normal'));
    expect(stackPerfectTolerance('normal')).toBeGreaterThan(stackPerfectTolerance('hard'));
  });

  it('clips off-centre drops, recentres the block and resets the combo', () => {
    const base = createStateStack({ difficulty: 'normal' });
    const prev = base.blocks[0]!;
    const state: StateStack = { ...base, combo: 3, bestCombo: 3, moving: { x: prev.x - 7, w: prev.w, dir: 1 } };
    const res = dispatchStack(state, { type: 'drop' });
    const ev = res.events[0];
    expect(ev && ev.type === 'placed' && ev.perfect).toBe(false);
    expect(ev && ev.type === 'placed' ? ev.overlap : 0).toBeCloseTo(prev.w - 7, 6);
    const block = res.state.blocks[1]!;
    expect(block.x).toBeCloseTo(prev.x, 6);
    expect(block.w).toBeCloseTo(prev.w - 7, 6);
    expect(res.state.score).toBe(10);
    expect(res.state.combo).toBe(0);
    expect(res.state.bestCombo).toBe(3);
    expect(res.state.moving.w).toBeCloseTo(prev.w - 7, 6);
    expect(res.state.moving.x).toBeCloseTo(STACK_WORLD_W - (prev.w - 7), 6);
    expect(res.state.moving.dir).toBe(-1);
  });

  it('ends on a miss or a hair-thin overlap and then ignores input', () => {
    const base = createStateStack({ difficulty: 'normal' });
    const prev = base.blocks[0]!;
    const miss = dispatchStack(
      { ...base, moving: { x: prev.x + prev.w + 5, w: prev.w, dir: 1 } },
      { type: 'drop' },
    );
    expect(miss.state.status).toBe('over');
    expect(miss.events[0]).toEqual({ type: 'over', reason: 'miss', score: 0, drops: 0, bestCombo: 0 });
    expect(dispatchStack(miss.state, { type: 'drop' }).events).toEqual([]);
    expect(dispatchStack(miss.state, { type: 'tick', ms: 100 }).state).toBe(miss.state);

    const narrow = dispatchStack(
      { ...base, moving: { x: prev.x + prev.w - 0.3, w: prev.w, dir: 1 } },
      { type: 'drop' },
    );
    expect(narrow.state.status).toBe('over');
    expect(narrow.events[0]).toMatchObject({ type: 'over', reason: 'narrow' });
    expect(narrow.state.blocks).toHaveLength(1);
  });

  it('ramps speed with drops and keeps difficulty tiers ordered', () => {
    expect(stackSpeed('normal', 0)).toBeLessThan(stackSpeed('normal', 10));
    expect(stackSpeed('normal', 10)).toBeLessThanOrEqual(stackSpeed('normal', 1000));
    expect(stackSpeed('easy', 20)).toBeLessThan(stackSpeed('normal', 20));
    expect(stackSpeed('normal', 20)).toBeLessThan(stackSpeed('hard', 20));
    expect(stackSpeed('normal', 1000)).toBeCloseTo(38 * 1.6, 6);
  });
});