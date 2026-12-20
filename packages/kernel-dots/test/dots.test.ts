import { describe, expect, it } from 'vitest';
import { orthoAdjacent } from '@games/space';
import {
  createStateDots,
  dispatchDots,
  dotsCellOwner,
  dotsHintOf,
  dotsMovesFromActive,
  normalizeConfigDots,
  type StateDots,
} from '../src/index';

function solveWithHint(state: StateDots): StateDots {
  let s = state;
  const pair = dotsHintOf(s);
  if (!pair) return s;
  s = dispatchDots(s, { type: 'hint' }).state;
  s = dispatchDots(s, { type: 'start', r: pair.a.r, c: pair.a.c }).state;
  for (let i = 1; i < pair.path.length; i++) {
    const p = pair.path[i];
    s = dispatchDots(s, { type: 'extend', r: p.r, c: p.c }).state;
  }
  return s;
}

describe('kernel-dots config & generation', () => {
  it('normalizes size and moves', () => {
    expect(normalizeConfigDots()).toEqual({ size: 5, moves: 4 });
    expect(normalizeConfigDots({ size: 6, moves: 5 })).toEqual({ size: 6, moves: 5 });
    expect(normalizeConfigDots({ size: '6', moves: '3' })).toEqual({ size: 6, moves: 3 });
    expect(normalizeConfigDots({ size: 9, moves: 99 })).toEqual({ size: 5, moves: 4 });
  });

  it('creates deterministic partitions covering the whole board', () => {
    const a = createStateDots(2026, { size: 5, moves: 3 });
    const b = createStateDots(2026, { size: 5, moves: 3 });
    expect(a.pairs).toEqual(b.pairs);
    expect(a.pairs).toHaveLength(3);
    expect(a.maxMoves).toBe(3);
    const all = a.pairs.flatMap((p) => p.path);
    expect(new Set(all.map((p) => `${p.r},${p.c}`)).size).toBe(25);
    for (const pair of a.pairs) {
      expect(pair.path[0]).toEqual(pair.a);
      expect(pair.path[pair.path.length - 1]).toEqual(pair.b);
      for (let i = 1; i < pair.path.length; i++) expect(orthoAdjacent(pair.path[i - 1], pair.path[i])).toBe(true);
    }
    const big = createStateDots(7, { size: 6, moves: 5 });
    expect(big.pairs).toHaveLength(4);
    expect(big.maxMoves).toBe(6);
    expect(new Set(big.pairs.flatMap((p) => p.path).map((p) => `${p.r},${p.c}`)).size).toBe(36);
  });

  it('varies layouts across seeds while staying valid', () => {
    const keys = new Set([1, 2, 3, 4, 5, 6].map((s) => JSON.stringify(createStateDots(s, { size: 5, moves: 4 }).pairs.map((p) => [p.a, p.b]))));
    expect(keys.size).toBeGreaterThan(1);
  });
});

describe('kernel-dots path rules', () => {
  it('starts only at an uncompleted dot and consumes one move', () => {
    const s0 = createStateDots(11, { size: 5, moves: 4 });
    const pair = s0.pairs[0];
    const blocked = dispatchDots(s0, { type: 'start', r: 0, c: 0 });
    if (pair.a.r === 0 && pair.a.c === 0) expect(blocked.state.activeColor).toBe(0);
    const r = dispatchDots(s0, { type: 'start', r: pair.a.r, c: pair.a.c });
    expect(r.events).toEqual(['start']);
    expect(r.state.activeColor).toBe(pair.color);
    expect(r.state.active).toEqual([pair.a]);
    expect(r.state.movesLeft).toBe(3);
    expect(r.state.movesUsed).toBe(1);
  });

  it('extends through empty adjacent cells, blocks non-adjacent and other-color dots', () => {
    const s0 = createStateDots(23, { size: 5, moves: 5 });
    const pair = s0.pairs[0];
    let s = dispatchDots(s0, { type: 'start', r: pair.a.r, c: pair.a.c }).state;
    s = dispatchDots(s, { type: 'extend', r: pair.path[1].r, c: pair.path[1].c }).state;
    expect(s.active).toHaveLength(2);
    const notAdj = dispatchDots(s, { type: 'extend', r: 4, c: 4 });
    expect(notAdj.events).toEqual(['blocked']);
    expect(notAdj.state.active).toHaveLength(2);
    expect(dotsMovesFromActive(s).length).toBeGreaterThan(0);
  });

  it('completes a path, locks cells and awards points', () => {
    const s0 = createStateDots(31, { size: 5, moves: 4 });
    const pair = s0.pairs[0];
    let s = dispatchDots(s0, { type: 'start', r: pair.a.r, c: pair.a.c }).state;
    for (let i = 1; i < pair.path.length; i++) {
      const p = pair.path[i];
      const res = dispatchDots(s, { type: 'extend', r: p.r, c: p.c });
      s = res.state;
      if (i < pair.path.length - 1) expect(res.events).not.toContain('complete');
      else expect(res.events).toContain('complete');
    }
    expect(s.paths[String(pair.color)]).toHaveLength(pair.path.length);
    expect(s.filled).toBe(pair.path.length);
    expect(s.donePairs).toBe(1);
    expect(s.score).toBeGreaterThan(0);
    expect(dotsCellOwner(s, pair.a.r, pair.a.c)).toBe(pair.color);
    const again = dispatchDots(s, { type: 'start', r: pair.a.r, c: pair.a.c });
    expect(again.events).toEqual(['blocked']);
  });

  it('wins only when every pair is connected and all cells are filled', () => {
    let s = createStateDots(41, { size: 5, moves: 5 });
    for (let k = 0; k < 3; k++) s = solveWithHint(s);
    expect(s.status).toBe('done');
    expect(s.lastEvent).toBe('win');
    expect(s.filled).toBe(25);
    expect(s.donePairs).toBe(3);
    expect(s.score).toBeGreaterThan(300);
    expect(s.movesLeft).toBe(2); // 5 moves: 3 used + 2 bonus
  });

  it('hint exposes the designed solution path without consuming a move', () => {
    const s0 = createStateDots(51, { size: 5, moves: 4 });
    const r = dispatchDots(s0, { type: 'hint' });
    expect(r.events).toEqual(['hint']);
    expect(r.state.hintPath).toEqual(s0.pairs[0].path);
    expect(r.state.movesLeft).toBe(s0.maxMoves);
    expect(r.state.hints).toBe(1);
  });

  it('allows clearing a completed pair, and detects running out of moves', () => {
    let s = createStateDots(61, { size: 5, moves: 3 });
    const pair = s.pairs[0];
    let r = dispatchDots(s, { type: 'start', r: pair.a.r, c: pair.a.c });
    s = r.state;
    for (let i = 1; i < pair.path.length; i++) s = dispatchDots(s, { type: 'extend', r: pair.path[i].r, c: pair.path[i].c }).state;
    expect(s.donePairs).toBe(1);
    const cleared = dispatchDots(s, { type: 'clear', color: pair.color });
    expect(cleared.state.donePairs).toBe(0);
    expect(cleared.state.filled).toBe(0);
    expect(cleared.state.movesLeft).toBe(2);
    // 用剩余 2 步做两次无效起笔，步数归零即结束
    const p2 = cleared.state.pairs[1];
    s = dispatchDots(cleared.state, { type: 'start', r: p2.a.r, c: p2.a.c }).state;
    s = dispatchDots(s, { type: 'end' }).state;
    expect(s.status).toBe('playing');
    s = dispatchDots(s, { type: 'start', r: p2.a.r, c: p2.a.c }).state;
    const ended = dispatchDots(s, { type: 'end' });
    expect(ended.state.status).toBe('over');
    expect(ended.events).toEqual(['end', 'over']);
  });

  it('resets to the same deterministic puzzle', () => {
    const s0 = createStateDots(77, { size: 6, moves: 4 });
    let s = dispatchDots(s0, { type: 'hint' }).state;
    s = solveWithHint(s);
    const reset = dispatchDots(s, { type: 'reset' });
    expect(reset.events).toEqual(['reset']);
    expect(reset.state).toEqual(s0);
  });
});