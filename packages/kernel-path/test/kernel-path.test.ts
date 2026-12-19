import { describe, expect, it } from 'vitest';
import {
  createStatePath,
  dispatchPath,
  normalizeConfigPath,
  pathGoalFor,
  pathScore,
  pathVisited,
  solvePathFrom,
  type StatePath,
} from '../src/index';

function walkSolution(state: StatePath): StatePath {
  let cur = state;
  for (const cell of state.solution.slice(1)) {
    cur = dispatchPath(cur, { type: 'step', r: cell.r, c: cell.c }).state;
  }
  return cur;
}

describe('kernel-path', () => {
  it('normalizes config and picks parity-compatible goals', () => {
    expect(normalizeConfigPath(null)).toEqual({ size: 6, mode: 'classic' });
    expect(normalizeConfigPath({ size: '5', mode: 'relaxed' })).toEqual({ size: 5, mode: 'relaxed' });
    expect(normalizeConfigPath({ size: 99 })).toEqual({ size: 6, mode: 'classic' });
    expect(pathGoalFor(5)).toEqual({ r: 4, c: 4 });
    expect(pathGoalFor(6)).toEqual({ r: 5, c: 4 });
    expect(pathGoalFor(7)).toEqual({ r: 6, c: 6 });
  });

  it('generates deterministic Hamiltonian solutions for all sizes', () => {
    for (const size of [5, 6, 7] as const) {
      const a = createStatePath(12345, { size });
      const b = createStatePath(12345, { size });
      expect(a.solution).toEqual(b.solution);
      expect(a.solution.length).toBe(size * size);
      expect(new Set(a.solution.map((p) => `${p.r},${p.c}`)).size).toBe(size * size);
      expect(a.solution[0]).toEqual(a.start);
      expect(a.solution[a.solution.length - 1]).toEqual(a.goal);
      for (let i = 1; i < a.solution.length; i++) {
        const p = a.solution[i - 1]!;
        const q = a.solution[i]!;
        expect(Math.abs(p.r - q.r) + Math.abs(p.c - q.c)).toBe(1);
      }
    }
  });

  it('enforces adjacent unvisited steps, blocks early goal entry and rejects invalid moves', () => {
    const s = createStatePath(7, { size: 5 });
    // Diagonal move is illegal.
    expect(dispatchPath(s, { type: 'step', r: 1, c: 1 }).state).toBe(s);
    // Visiting an already used cell is illegal.
    expect(dispatchPath(s, { type: 'step', r: 0, c: 0 }).state).toBe(s);
    // Entering the goal before all cells are consumed is illegal.
    const earlyGoal = {
      ...s,
      path: [
        { r: 0, c: 0 },
        { r: 0, c: 1 },
        { r: 0, c: 2 },
        { r: 0, c: 3 },
        { r: 0, c: 4 },
        { r: 1, c: 4 },
        { r: 2, c: 4 },
        { r: 3, c: 4 },
      ],
    };
    expect(dispatchPath(earlyGoal, { type: 'step', r: 4, c: 4 }).state).toBe(earlyGoal);
    // First legal step works.
    const res = dispatchPath(s, { type: 'step', r: 0, c: 1 });
    expect(res.events[0]).toEqual({ type: 'stepped', r: 0, c: 1, length: 2 });
    expect(res.state.moves).toBe(1);
    expect(pathVisited(res.state)[0]![1]).toBe(true);
  });

  it('wins only after filling the board and ending on the goal', () => {
    const start = createStatePath(99, { size: 5, mode: 'relaxed' });
    const done = walkSolution(start);
    expect(done.status).toBe('won');
    expect(done.path.length).toBe(25);
    expect(done.path[done.path.length - 1]).toEqual(start.goal);
    const after = dispatchPath(done, { type: 'step', r: 0, c: 1 });
    expect(after.state).toBe(done);
  });

  it('undoes, resets, hints and ticks deterministically', () => {
    let s = createStatePath(42, { size: 5 });
    const first = s.solution[1]!;
    s = dispatchPath(s, { type: 'step', r: first.r, c: first.c }).state;
    const hinted = dispatchPath(s, { type: 'hint' });
    expect(hinted.events[0]).toEqual({ type: 'hinted', cell: s.solution[2] });
    expect(hinted.state.hintsUsed).toBe(1);
    const undone = dispatchPath(hinted.state, { type: 'undo' });
    expect(undone.state.path).toEqual([s.start]);
    expect(undone.state.moves).toBe(0);
    const ticked = dispatchPath(undone.state, { type: 'tick', ms: 500 });
    expect(ticked.state.elapsedMs).toBe(500);
    const reset = dispatchPath({ ...ticked.state, path: s.solution.slice() }, { type: 'reset' });
    expect(reset.state.path).toEqual([s.start]);
    expect(reset.state.elapsedMs).toBe(0);
    expect(reset.state.hintsUsed).toBe(0);
    expect(pathScore(reset.state)).toBeGreaterThan(pathScore({ ...reset.state, hintsUsed: 3 }));
  });

  it('hint recovers a full completion after a deviation', () => {
    // On 5×5 take a legal move that leaves the stored solution route.
    const s = createStatePath(5, { size: 5 });
    const storedSecond = s.solution[1]!;
    const alt = storedSecond.r === 0 ? { r: 1, c: 0 } : { r: 0, c: 1 };
    const deviated = dispatchPath(s, { type: 'step', r: alt.r, c: alt.c }).state;
    expect(deviated.path.length).toBe(2);
    const hinted = dispatchPath(deviated, { type: 'hint' });
    const cell = hinted.state.hintCell;
    expect(cell).not.toBeNull();
    if (cell) {
      expect(Math.abs(cell.r - alt.r) + Math.abs(cell.c - alt.c)).toBe(1);
      expect(pathVisited(deviated)[cell.r]![cell.c]).toBe(false);
    }
  });

  it('solvePathFrom reports impossible layouts', () => {
    const size = 3;
    const goal = { r: 2, c: 2 };
    const blocked = [
      [false, false, false],
      [false, false, false],
      [false, false, false],
    ];
    // 3×3 minus center is disconnected around the middle for a single stroke.
    blocked[1]![1] = true;
    const tail = solvePathFrom(size, { r: 0, c: 0 }, goal, blocked, () => 0.5, 10_000);
    // A 3×3 ring has 8 cells and opposite corners share parity, so no path exists.
    expect(tail).toBeNull();
  });
});