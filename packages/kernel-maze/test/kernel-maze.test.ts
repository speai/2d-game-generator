import { describe, expect, it } from 'vitest';
import { bfsPath } from '@games/board';
import {
  createStateMaze,
  dispatchMaze,
  MAZE_BLITZ_MS,
  mazeOpen,
  mazeScore,
  mazeSizeOf,
  mazeTimeLeftMs,
  normalizeConfigMaze,
  type StateMaze,
} from '../src/index';

function nextStepTowardGoal(state: StateMaze): { dr: number; dc: number } {
  const path = bfsPath(mazeSizeOf(state), state.pos, state.goal, (r, c) => state.walls[r]![c] === 0)!;
  const next = path[1]!;
  return { dr: next.r - state.pos.r, dc: next.c - state.pos.c };
}

describe('kernel-maze generation and config', () => {
  it('normalizes config and generates deterministic bordered mazes', () => {
    expect(normalizeConfigMaze()).toEqual({ size: 9, mode: 'classic' });
    expect(normalizeConfigMaze({ size: 7, mode: 'blitz' })).toEqual({ size: 7, mode: 'blitz' });
    expect(normalizeConfigMaze({ size: 10, mode: 'weird' })).toEqual({ size: 9, mode: 'classic' });

    for (const size of [7, 9, 11] as const) {
      const a = createStateMaze(77, { size, mode: 'classic' });
      const b = createStateMaze(77, { size, mode: 'classic' });
      expect(a).toEqual(b);
      expect(a.walls).toHaveLength(size * 2 + 1);
      expect(a.walls[0]).toHaveLength(size * 2 + 1);
      expect(a.pos).toEqual(a.start);
      expect(a.start).toEqual({ r: 1, c: 1 });
      expect(a.goal).toEqual({ r: size * 2 - 1, c: size * 2 - 1 });
      expect(mazeOpen(a.walls, a.start.r, a.start.c)).toBe(true);
      expect(mazeOpen(a.walls, a.goal.r, a.goal.c)).toBe(true);
      expect(a.pathLength).toBeGreaterThan(size * 2 - 1);
      expect(a.status).toBe('playing');
      expect(a.limitMs).toBe(0);
      expect(a.visited[a.start.r]![a.start.c]).toBe(true);
      expect(a.hintsUsed).toBe(0);
      expect(a.moves).toBe(0);
    }
    const blitz = createStateMaze(1, { size: 7, mode: 'blitz' });
    expect(blitz.limitMs).toBe(MAZE_BLITZ_MS);
    expect(mazeTimeLeftMs(blitz)).toBe(MAZE_BLITZ_MS);
    expect(createStateMaze(78, { size: 9 })).not.toEqual(createStateMaze(77, { size: 9 }));
  });
});

describe('kernel-maze movement, hints and timer', () => {
  it('moves only through corridors and wins at the goal along the shortest path', () => {
    let s = createStateMaze(5, { size: 7, mode: 'classic' });
    const before = s;
    // Blocked by border, invalid deltas and diagonal moves are ignored.
    expect(dispatchMaze(s, { type: 'move', dr: -1, dc: 0 }).state).toBe(s);
    expect(dispatchMaze(s, { type: 'move', dr: 0, dc: 0 }).state).toBe(s);
    expect(dispatchMaze(s, { type: 'move', dr: 1, dc: 1 }).state).toBe(s);
    expect(dispatchMaze(s, { type: 'move', dr: 2, dc: 0 }).state).toBe(s);
    expect(dispatchMaze(before, { type: 'move', dr: 0, dc: 0 }).events).toEqual([]);

    let guard = 0;
    let wonEvents = 0;
    while (s.status === 'playing' && guard++ < 500) {
      const step = dispatchMaze(s, { type: 'move', ...nextStepTowardGoal(s) });
      s = step.state;
      if (step.events.some((e) => e.type === 'won')) wonEvents += 1;
    }
    expect(s.status).toBe('won');
    expect(s.pos).toEqual(s.goal);
    expect(s.moves).toBe(s.pathLength - 1);
    expect(wonEvents).toBe(1);
    expect(dispatchMaze(s, { type: 'move', dr: 0, dc: 1 }).state).toBe(s);
    expect(dispatchMaze(s, { type: 'hint' }).state).toBe(s);
    expect(s.visited[s.goal.r]![s.goal.c]).toBe(true);
  });

  it('hint returns the BFS shortest path from the current position and clears on a move', () => {
    let s = createStateMaze(11, { size: 7, mode: 'classic' });
    const hinted = dispatchMaze(s, { type: 'hint' });
    expect(hinted.events).toEqual([{ type: 'hint', pathLength: s.pathLength }]);
    expect(hinted.state.hintsUsed).toBe(1);
    expect(hinted.state.hintPath[0]).toEqual(s.pos);
    expect(hinted.state.hintPath[hinted.state.hintPath.length - 1]).toEqual(s.goal);
    expect(hinted.state.hintPath).toHaveLength(s.pathLength);
    s = hinted.state;
    const moved = dispatchMaze(s, { type: 'move', ...nextStepTowardGoal(s) });
    expect(moved.state.hintPath).toEqual([]);
    const hintedAgain = dispatchMaze(moved.state, { type: 'hint' });
    expect(hintedAgain.state.hintsUsed).toBe(2);
    expect(hintedAgain.state.hintPath).toHaveLength(s.pathLength - 1);
    expect(hintedAgain.state.hintPath[0]).toEqual(moved.state.pos);
  });

  it('ticks blitz countdown, times out and ignores ticks in classic mode', () => {
    const classic = createStateMaze(3, { size: 7, mode: 'classic' });
    expect(dispatchMaze(classic, { type: 'tick', ms: 5000 }).state).toBe(classic);

    let s = createStateMaze(3, { size: 7, mode: 'blitz' });
    expect(dispatchMaze(s, { type: 'tick', ms: -100 }).state).toBe(s);
    expect(dispatchMaze(s, { type: 'tick', ms: NaN }).state).toBe(s);
    let step = dispatchMaze(s, { type: 'tick', ms: 30_000 });
    expect(step.events).toEqual([]);
    expect(step.state.elapsedMs).toBe(30_000);
    expect(mazeTimeLeftMs(step.state)).toBe(MAZE_BLITZ_MS - 30_000);
    step = dispatchMaze(step.state, { type: 'tick', ms: 100_000 });
    expect(step.events).toEqual([{ type: 'timeout' }]);
    expect(step.state.status).toBe('timeout');
    expect(step.state.elapsedMs).toBe(MAZE_BLITZ_MS);
    expect(mazeTimeLeftMs(step.state)).toBe(0);
    expect(mazeScore(step.state)).toBe(0);
    expect(dispatchMaze(step.state, { type: 'move', ...nextStepTowardGoal(step.state) }).state).toBe(step.state);
    expect(dispatchMaze(step.state, { type: 'tick', ms: 1 }).events).toEqual([]);
  });

  it('scores efficiency and applies hint / time penalties', () => {
    const s = createStateMaze(21, { size: 7, mode: 'classic' });
    const base = mazeScore(s);
    expect(base).toBe(1000 + s.pathLength * 10);
    expect(mazeScore({ ...s, moves: 10 })).toBe(base - 60);
    expect(mazeScore({ ...s, hintsUsed: 2 })).toBe(base - 300);
    expect(mazeScore({ ...s, elapsedMs: 20_000 })).toBe(base);
    const blitz = { ...s, mode: 'blitz' as const, limitMs: MAZE_BLITZ_MS, elapsedMs: 25_000 };
    expect(mazeScore(blitz)).toBe(base - 125);
    expect(mazeScore({ ...s, moves: 1000, hintsUsed: 100 })).toBe(0);
  });
});