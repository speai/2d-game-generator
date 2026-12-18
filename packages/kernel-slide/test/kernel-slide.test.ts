import { describe, expect, it } from 'vitest';
import {
  applySolution,
  canMove,
  createInitialState,
  dispatch,
  isSolvedBlocks,
  layoutFor,
  legalMoves,
  maxMovesFor,
  normalizeConfigSlide,
  SLIDE_SIZES,
  type SlideLayout,
} from '../src/index';

describe('@games/kernel-slide', () => {
  it('normalizes config defaults and valid options', () => {
    expect(normalizeConfigSlide()).toEqual({ size: 3, limit: 'relaxed' });
    expect(normalizeConfigSlide({ size: 5, limit: 'strict' })).toEqual({ size: 5, limit: 'strict' });
    expect(normalizeConfigSlide({ size: 9 as never, limit: 'x' as never })).toEqual({ size: 3, limit: 'relaxed' });
  });

  it('initial layout has no overlapping blocks and stays inside the board', () => {
    for (const size of SLIDE_SIZES) {
      const s = createInitialState(1, { size });
      expect(s.blocks.length).toBeGreaterThanOrEqual(5);
      for (const b of s.blocks) {
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.y).toBeGreaterThanOrEqual(0);
        expect(b.x + b.w).toBeLessThanOrEqual(s.w);
        expect(b.y + b.h).toBeLessThanOrEqual(s.h);
      }
      for (let i = 0; i < s.blocks.length; i++) {
        for (let j = i + 1; j < s.blocks.length; j++) {
          const a = s.blocks[i]!;
          const c = s.blocks[j]!;
          const overlap = a.x < c.x + c.w && a.x + a.w > c.x && a.y < c.y + c.h && a.y + a.h > c.y;
          expect(overlap).toBe(false);
        }
      }
      expect(s.blocks.filter((b) => b.id === 'M')).toHaveLength(1);
      expect(s.blocks.find((b) => b.id === 'M')).toMatchObject({ w: 2, h: 2 });
    }
  });

  it('main block starts away from the exit and the layout is not pre-solved', () => {
    for (const size of SLIDE_SIZES) {
      const s = createInitialState(0, { size });
      expect(isSolvedBlocks(s.w, s.h, s.exitCol, s.blocks)).toBe(false);
      expect(s.status).toBe('playing');
    }
  });

  it('rejects out-of-board and colliding moves', () => {
    const s = createInitialState(0, { size: 3 });
    // Moving main right at x=1 overflows the 3-wide board.
    expect(canMove(s, 'M', 1, 0)).toBe(false);
    expect(dispatch(s, { type: 'move', id: 'M', dx: 1, dy: 0 }).events).toEqual([{ type: 'invalid' }]);
    // Moving main left overlaps the single block at (0,1).
    expect(canMove(s, 'M', -1, 0)).toBe(false);
    expect(s.blocks.find((b) => b.id === 'M')).toMatchObject({ x: 1, y: 1 });
  });

  it('rejects diagonal, zero, and unknown-block moves', () => {
    const s = createInitialState(0, { size: 3 });
    expect(canMove(s, 'M', 1, 1)).toBe(false);
    expect(canMove(s, 'M', 0, 0)).toBe(false);
    expect(canMove(s, 'ZZ', 1, 0)).toBe(false);
    expect(dispatch(s, { type: 'move', id: 'M', dx: 0.5, dy: 0 }).events).toEqual([{ type: 'invalid' }]);
  });

  it('a legal move updates position, moves count and history', () => {
    const s = createInitialState(0, { size: 3 });
    expect(dispatch(s, { type: 'move', id: 'M', dx: 0, dy: 0 /* invalid */ }).events).toEqual([{ type: 'invalid' }]);
    const legal = dispatch(s, { type: 'move', id: 'M', dx: 0, dy: 1 });
    expect(legal.events[0]).toEqual({ type: 'move', id: 'M', dx: 0, dy: 1 });
    expect(legal.state.moves).toBe(1);
    expect(legal.state.history).toHaveLength(1);
    expect(legal.state.blocks.find((b) => b.id === 'M')).toMatchObject({ x: 1, y: 2 });
  });

  it('undo restores the previous blocks and move count', () => {
    const s0 = createInitialState(0, { size: 3 });
    const m = legalMoves(s0)[0]!;
    const s1 = dispatch(s0, { type: 'move', id: m.id, dx: m.dx, dy: m.dy }).state;
    const s2 = dispatch(s1, { type: 'undo' }).state;
    expect(s2.blocks).toEqual(s0.blocks);
    expect(s2.moves).toBe(0);
    expect(s2.history).toHaveLength(0);
    expect(dispatch(s2, { type: 'undo' }).events).toEqual([{ type: 'invalid' }]);
  });

  it('reset restores initial layout', () => {
    const base = createInitialState(0, { size: 4 });
    const m = legalMoves(base)[0]!;
    const s1 = dispatch(base, { type: 'move', id: m.id, dx: m.dx, dy: m.dy }).state;
    const s2 = dispatch(s1, { type: 'reset' }).state;
    expect(s2.moves).toBe(0);
    expect(s2.blocks).toEqual(s1.initial);
    expect(s2.status).toBe('playing');
  });

  it('every size has a stored solution that reaches the exit', () => {
    for (const size of SLIDE_SIZES) {
      const layout = layoutFor(size);
      expect(layout.solution.length).toBeGreaterThan(10);
      const s0 = createInitialState(0, { size, limit: 'relaxed' });
      const solved = applySolution(s0, layout.solution);
      expect(solved.status).toBe('won');
      expect(isSolvedBlocks(solved.w, solved.h, solved.exitCol, solved.blocks)).toBe(true);
    }
  });

  it('solution can be replayed on every seed deterministically', () => {
    const layout: SlideLayout = layoutFor(3);
    const a = applySolution(createInitialState(42, { size: 3 }), layout.solution);
    const b = applySolution(createInitialState(999, { size: 3 }), layout.solution);
    expect(a.blocks).toEqual(b.blocks);
    expect(a.moves).toBe(b.moves);
    expect(a.status).toBe('won');
  });

  it('strict mode step limit is tighter than relaxed and can run out', () => {
    const layout = layoutFor(3);
    expect(maxMovesFor('strict', layout.solution.length)).toBe(layout.solution.length);
    expect(maxMovesFor('relaxed', layout.solution.length)).toBe(layout.solution.length * 2);
    let s = createInitialState(0, { size: 3, limit: 'strict' });
    const first = legalMoves(s).find((m) => m.id === 'M' && m.dy === 1) ?? legalMoves(s)[0]!;
    let guard = 0;
    while (s.status === 'playing' && guard < 200) {
      let res = dispatch(s, { type: 'move', id: first.id, dx: first.dx, dy: first.dy });
      if (res.events[0]?.type === 'move') s = res.state;
      else res = dispatch(s, { type: 'move', id: first.id, dx: -first.dx, dy: -first.dy });
      if (res.events[0]?.type === 'move') s = res.state;
      else break;
      guard++;
    }
    expect(s.status).toBe('lost');
    expect(s.moves).toBe(s.maxMoves);
    expect(dispatch(s, { type: 'move', id: 'M', dx: 0, dy: 1 }).events).toEqual([{ type: 'invalid' }]);
  });

  it('win event fires exactly when main enters the exit cells', () => {
    const layout = layoutFor(3);
    let s = createInitialState(0, { size: 3, limit: 'relaxed' });
    let wonAt = -1;
    layout.solution.forEach((m, i) => {
      const res = dispatch(s, { type: 'move', id: m.id, dx: m.dx, dy: m.dy });
      s = res.state;
      if (res.events.some((e) => e.type === 'win')) wonAt = i;
    });
    expect(wonAt).toBeGreaterThanOrEqual(0);
    expect(s.status).toBe('won');
  });

  it('legalMoves lists at least one move in the opening position', () => {
    for (const size of SLIDE_SIZES) {
      const s = createInitialState(0, { size });
      const moves = legalMoves(s);
      expect(moves.length).toBeGreaterThan(0);
      for (const m of moves) expect(canMove(s, m.id, m.dx, m.dy)).toBe(true);
    }
  });

  it('seeds do not alter a fixed layout (deterministic initial state)', () => {
    const a = createInitialState(1, { size: 4 });
    const b = createInitialState(777, { size: 4 });
    expect(a.blocks).toEqual(b.blocks);
  });
});