import { describe, expect, it } from 'vitest';
import {
  bfsDistances,
  bfsPath,
  cloneGrid,
  createGrid,
  DIRS4,
  DIRS8,
  generateMaze,
  inBounds,
  neighbors4,
  neighbors8,
  opponent,
  searchBestMove,
} from '../src/index';

describe('@games/board grid primitives', () => {
  it('creates and clones grids without sharing rows', () => {
    const g = createGrid(2, 3, (r, c) => r * 3 + c);
    expect(g).toEqual([
      [0, 1, 2],
      [3, 4, 5],
    ]);
    const copy = cloneGrid(g);
    copy[0]![0] = 99;
    copy.push([6, 7, 8]);
    expect(g).toEqual([
      [0, 1, 2],
      [3, 4, 5],
    ]);
    expect(createGrid(0, 3, () => 1)).toEqual([]);
  });

  it('checks bounds for both Size and grid inputs', () => {
    const g = createGrid(3, 4, () => 0);
    expect(inBounds(g, 0, 0)).toBe(true);
    expect(inBounds(g, 2, 3)).toBe(true);
    expect(inBounds(g, 3, 0)).toBe(false);
    expect(inBounds(g, -1, 0)).toBe(false);
    expect(inBounds({ rows: 3, cols: 4 }, 1, 3)).toBe(true);
    expect(inBounds({ rows: 3, cols: 4 }, 1.5, 2)).toBe(false);
    expect(inBounds({ rows: 3, cols: 4 }, 0, 4)).toBe(false);
  });

  it('enumerates 4/8 neighbours inside the board', () => {
    expect(DIRS4).toHaveLength(4);
    expect(DIRS8).toHaveLength(8);
    expect(neighbors4({ rows: 3, cols: 3 }, 1, 1)).toHaveLength(4);
    expect(neighbors4({ rows: 3, cols: 3 }, 0, 0)).toEqual([
      { r: 0, c: 1 },
      { r: 1, c: 0 },
    ]);
    expect(neighbors8({ rows: 3, cols: 3 }, 0, 0)).toHaveLength(3);
    expect(neighbors8({ rows: 3, cols: 3 }, 1, 1)).toHaveLength(8);
    expect(opponent(0)).toBe(1);
    expect(opponent(1)).toBe(0);
  });
});

describe('@games/board pathfinding', () => {
  it('finds the shortest 4-neighbour path around obstacles', () => {
    // 5x5 grid with a vertical wall at column 2 except row 4.
    const path = bfsPath({ rows: 5, cols: 5 }, { r: 0, c: 0 }, { r: 0, c: 4 }, (r, c) => !(c === 2 && r < 4));
    expect(path).not.toBeNull();
    expect(path!.length).toBe(13); // 4 right + 4 down + 4 up... length = 1 + 4 down + 4 right + 4 up = 13 cells
    expect(path![0]).toEqual({ r: 0, c: 0 });
    expect(path![path!.length - 1]).toEqual({ r: 0, c: 4 });
    for (let i = 1; i < path!.length; i++) {
      const a = path![i - 1]!;
      const b = path![i]!;
      expect(Math.abs(a.r - b.r) + Math.abs(a.c - b.c)).toBe(1);
    }
  });

  it('handles start=goal, blocked cells and unreachable goals', () => {
    const pass = () => true;
    expect(bfsPath({ rows: 2, cols: 2 }, { r: 1, c: 1 }, { r: 1, c: 1 }, pass)).toEqual([{ r: 1, c: 1 }]);
    expect(bfsPath({ rows: 2, cols: 2 }, { r: 0, c: 0 }, { r: -1, c: 0 }, pass)).toBeNull();
    expect(bfsPath({ rows: 2, cols: 2 }, { r: 0, c: 0 }, { r: 1, c: 1 }, () => false)).toBeNull();
    const barricade = (_r: number, c: number) => c !== 1;
    expect(bfsPath({ rows: 3, cols: 3 }, { r: 0, c: 0 }, { r: 2, c: 2 }, barricade)).toBeNull();
  });

  it('computes a BFS distance field', () => {
    const dist = bfsDistances({ rows: 3, cols: 4 }, { r: 0, c: 0 }, (r, c) => !(r === 1 && c === 1));
    expect(dist[0]![0]).toBe(0);
    expect(dist[0]![3]).toBe(3);
    expect(dist[2]![0]).toBe(2);
    expect(dist[2]![3]).toBe(5);
    expect(dist[1]![1]).toBe(-1);
    const blockedStart = bfsDistances({ rows: 2, cols: 2 }, { r: 1, c: 1 }, () => false);
    expect(blockedStart.flat().every((n) => n === -1)).toBe(true);
  });
});

describe('@games/board perfect maze', () => {
  const lcg = (seed: number) => {
    let s = seed >>> 0;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };

  it('carves a deterministic, bordered, connected perfect maze', () => {
    const a = generateMaze(5, 4, lcg(7));
    const b = generateMaze(5, 4, lcg(7));
    expect(a).toEqual(b);
    expect(a.rows).toBe(9);
    expect(a.cols).toBe(11);
    expect(a.walls).toHaveLength(9);
    expect(a.walls.every((row) => row.length === 11)).toBe(true);
    // Border walls.
    for (let c = 0; c < a.cols; c++) {
      expect(a.walls[0]![c]).toBe(1);
      expect(a.walls[a.rows - 1]![c]).toBe(1);
    }
    for (let r = 0; r < a.rows; r++) {
      expect(a.walls[r]![0]).toBe(1);
      expect(a.walls[r]![a.cols - 1]).toBe(1);
    }
    // Every corridor is reachable and the open-cell count matches a spanning tree.
    let open = 0;
    for (const row of a.walls) for (const v of row) if (v === 0) open += 1;
    expect(open).toBe(5 * 4 * 2 - 1);
    const dist = bfsDistances(a, a.start, (r, c) => a.walls[r]![c] === 0);
    let reached = 0;
    for (let r = 0; r < a.rows; r++) for (let c = 0; c < a.cols; c++) if (dist[r]![c]! >= 0) reached += 1;
    expect(reached).toBe(open);
    expect(a.walls[a.start.r]![a.start.c]).toBe(0);
    expect(a.walls[a.goal.r]![a.goal.c]).toBe(0);
    expect(a.start).toEqual({ r: 1, c: 1 });
    expect(a.goal).toEqual({ r: 7, c: 9 });
    const path = bfsPath(a, a.start, a.goal, (r, c) => a.walls[r]![c] === 0);
    expect(path).not.toBeNull();
    expect(path!.length).toBeGreaterThanOrEqual(5 + 4 + 1);
  });

  it('supports a 1x1 logical maze and is random-source driven', () => {
    const one = generateMaze(1, 1, () => 0);
    expect(one.rows).toBe(3);
    expect(one.walls).toEqual([
      [1, 1, 1],
      [1, 0, 1],
      [1, 1, 1],
    ]);
    expect(one.start).toEqual({ r: 1, c: 1 });
    expect(one.goal).toEqual({ r: 1, c: 1 });
  });
});

describe('@games/board alpha-beta search', () => {
  type Pile = { n: number; turn: 0 | 1 };
  type Take = 1 | 2;
  // Take-away 1/2: taking the last token wins. evaluate() is from side-to-move.
  const game = {
    moves: (s: Pile): readonly Take[] => (s.n <= 0 ? [] : s.n >= 2 ? [1, 2] : [1]),
    apply: (s: Pile, m: Take): Pile => ({ n: s.n - m, turn: s.turn === 0 ? 1 : 0 }),
    evaluate: (s: Pile): number => (s.n <= 0 ? -100 : s.n),
  };

  it('finds the winning move in a take-away game', () => {
    // n=4 is winning for the side to move: take 1 leaves 3 (losing position).
    const win = searchBestMove({ state: { n: 4, turn: 0 }, ...game, depth: 4 });
    expect(win.move).toBe(1);
    expect(win.depth).toBe(4);
    expect(win.complete).toBe(true);
    expect(win.score).toBeGreaterThan(0);
    // n=3 is losing with perfect play.
    const lose = searchBestMove({ state: { n: 3, turn: 0 }, ...game, depth: 4 });
    expect(lose.score).toBeLessThan(0);
    expect([1, 2]).toContain(lose.move);
  });

  it('returns null move for terminal states', () => {
    const end = searchBestMove({ state: { n: 0, turn: 0 }, ...game, depth: 3 });
    expect(end).toEqual({ move: null, score: -100, nodes: 0, depth: 0, complete: true });
  });

  it('applies move ordering, deterministic tie-breaking and node budget fallback', () => {
    let orderCalls = 0;
    const res = searchBestMove({
      state: { n: 4, turn: 0 },
      ...game,
      depth: 2,
      order: (_s, ms) => {
        orderCalls += 1;
        return [...ms].reverse();
      },
    });
    expect(res.move).toBe(1);
    expect(res.score).toBe(searchBestMove({ state: { n: 4, turn: 0 }, ...game, depth: 2 }).score);
    expect(orderCalls).toBeGreaterThan(0);

    // Two equal moves: must keep the first one from ordering.
    const symmetric = {
      moves: () => ['a', 'b'] as const,
      apply: (s: string, _m: string): string => s,
      evaluate: () => 5,
    };
    expect(searchBestMove({ state: 's', ...symmetric, depth: 2 }).move).toBe('a');
    expect(
      searchBestMove({ state: 's', ...symmetric, depth: 2, order: (_s, ms) => [...ms].reverse() }).move,
    ).toBe('b');

    // Budget exhaustion during deep search still returns a legal move from an earlier depth or fallback.
    const deep = searchBestMove({ state: { n: 40, turn: 0 }, ...game, depth: 12, nodeBudget: 120 });
    expect([1, 2]).toContain(deep.move);
    expect(deep.nodes).toBeGreaterThan(0);
    expect(deep.complete).toBe(false);
    const micro = searchBestMove({ state: { n: 40, turn: 0 }, ...game, depth: 12, nodeBudget: 64 });
    expect([1, 2]).toContain(micro.move);
  });
});