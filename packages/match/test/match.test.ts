import { describe, expect, it } from 'vitest';
import {
  RUN_DIRS,
  applyGravity,
  areAdjacent,
  cloneGrid,
  collapseAndRefill,
  connectedGroup,
  findGroups,
  findRuns,
  inGrid,
  lineRun,
  makeGrid,
  pickWeighted,
  refill,
  shuffledBag,
  swapCells,
  uniqueCells,
} from '../src/index';

describe('@games/match grid basics', () => {
  it('makeGrid supports fixed fill and factory fill', () => {
    expect(makeGrid(2, 3, 0)).toEqual([
      [0, 0, 0],
      [0, 0, 0],
    ]);
    expect(makeGrid(2, 2, (r, c) => r * 10 + c)).toEqual([
      [0, 1],
      [10, 11],
    ]);
  });

  it('cloneGrid is independent from the source', () => {
    const src = [
      [1, 2],
      [3, 4],
    ];
    const copy = cloneGrid(src);
    copy[0][0] = 9;
    expect(src[0][0]).toBe(1);
    expect(copy).toEqual([
      [9, 2],
      [3, 4],
    ]);
  });

  it('inGrid and areAdjacent respect bounds and 4-neighbourhood', () => {
    expect(inGrid(3, 3, 0, 0)).toBe(true);
    expect(inGrid(3, 3, 3, 0)).toBe(false);
    expect(inGrid(3, 3, -1, 2)).toBe(false);
    expect(areAdjacent({ r: 1, c: 1 }, { r: 1, c: 2 })).toBe(true);
    expect(areAdjacent({ r: 1, c: 1 }, { r: 2, c: 2 })).toBe(false);
    expect(areAdjacent({ r: 1, c: 1 }, { r: 1, c: 1 })).toBe(false);
  });

  it('swapCells swaps two cells immutably and ignores out-of-range input', () => {
    const g = [
      [1, 2],
      [3, 4],
    ];
    const s = swapCells(g, { r: 0, c: 0 }, { r: 1, c: 1 });
    expect(s).toEqual([
      [4, 2],
      [3, 1],
    ]);
    expect(g[0][0]).toBe(1);
    expect(swapCells(g, { r: 0, c: 0 }, { r: 5, c: 0 })).toEqual(g);
  });
});

describe('@games/match runs and groups', () => {
  const sameNum = (a: number, b: number): boolean => a === b && a >= 0;

  it('lineRun returns both directions around the origin', () => {
    const g = [
      [0, 5, 6, 7, 8],
      [0, 0, 0, 0, 0],
    ];
    const run = lineRun(g, 2, 5, 1, 0, sameNum, 0, 1);
    expect(run).toEqual([
      { r: 1, c: 0 },
      { r: 1, c: 1 },
      { r: 1, c: 2 },
      { r: 1, c: 3 },
      { r: 1, c: 4 },
    ]);
    expect(lineRun(g, 2, 5, 9, 9, sameNum, 0, 1)).toEqual([]);
  });

  it('findRuns finds horizontal and vertical runs of at least 3, deduplicated by start', () => {
    const g = [
      [1, 1, 1, 2],
      [3, 4, 1, 2],
      [3, 4, 1, 2],
      [3, 4, 5, 6],
    ];
    const runs = findRuns(g, 4, 4, sameNum, 3);
    expect(runs.map((r) => r.length)).toEqual([3, 3, 3, 3, 3]);
    const horiz = runs.find((r) => r.dc === 1);
    expect(horiz?.cells).toEqual([
      { r: 0, c: 0 },
      { r: 0, c: 1 },
      { r: 0, c: 2 },
    ]);
    const vert = runs.find((r) => r.dr === 1 && r.cells[0].c === 2);
    expect(vert?.cells).toHaveLength(3);
  });

  it('findRuns supports diagonal directions when requested', () => {
    const g = [
      [1, 0, 0, 0],
      [0, 1, 0, 0],
      [0, 0, 1, 0],
      [0, 0, 0, 1],
    ];
    const runs = findRuns(
      g,
      4,
      4,
      (a, b) => a === b && a === 1,
      3,
      RUN_DIRS.filter((d) => d.dr === 1 && d.dc === 1),
    );
    expect(runs).toHaveLength(1);
    expect(runs[0].cells).toHaveLength(4);
  });

  it('findRuns ignores empty markers via custom same predicate', () => {
    const g = [
      [-1, -1, -1],
      [1, 1, 1],
    ];
    const runs = findRuns(g, 2, 3, sameNum, 3);
    expect(runs).toHaveLength(1);
    expect(runs[0].cells[0].r).toBe(1);
  });

  it('uniqueCells deduplicates while preserving order', () => {
    const out = uniqueCells([
      { r: 1, c: 2 },
      { r: 0, c: 0 },
      { r: 1, c: 2 },
      { r: 0, c: 0 },
      { r: 3, c: 1 },
    ]);
    expect(out).toEqual([
      { r: 1, c: 2 },
      { r: 0, c: 0 },
      { r: 3, c: 1 },
    ]);
  });

  it('connectedGroup returns a 4-connected component and ignores diagonals', () => {
    const g = [
      [1, 1, 9],
      [9, 1, 9],
      [1, 9, 1],
    ];
    const grp = connectedGroup(g, 3, 3, { r: 0, c: 0 }, (a, b) => a === b && a !== 9);
    expect(grp).toHaveLength(3);
    expect(grp.some((p) => p.r === 2 && p.c === 0)).toBe(false);
  });

  it('findGroups lists all components meeting minSize', () => {
    const g = [
      [1, 1, 2, 2],
      [1, 2, 2, 2],
      [3, 3, 3, 2],
    ];
    const groups = findGroups(g, 3, 4, (a, b) => a === b, 3);
    expect(groups).toHaveLength(3);
    expect(groups.map((x) => x.length).sort((a, b) => a - b)).toEqual([3, 3, 6]);
    expect(findGroups(g, 3, 4, (a, b) => a === b, 7)).toEqual([]);
  });
});

describe('@games/match gravity and refill', () => {
  it('applyGravity drops tiles down inside each column and leaves full grids untouched', () => {
    const g = [
      [1, 0, 2],
      [0, 3, 0],
      [4, 0, 5],
    ];
    const res = applyGravity(g, 3, 3, (v) => v === 0);
    expect(res.moved).toBe(3);
    expect(res.grid).toEqual([
      [0, 0, 0],
      [1, 0, 2],
      [4, 3, 5],
    ]);
    const full = applyGravity(
      [
        [1, 2],
        [3, 4],
      ],
      2,
      2,
      (v) => v === 0,
    );
    expect(full.moved).toBe(0);
    expect(full.grid).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it('refill fills empty cells bottom-up and reports spawn order', () => {
    const g = [
      [0, 0],
      [1, 0],
      [0, 2],
    ];
    const res = refill(g, 3, 2, (v) => v === 0, (_r, _c, order) => 10 + order);
    expect(res.grid).toEqual([
      [11, 13],
      [1, 12],
      [10, 2],
    ]);
    expect(res.spawned).toEqual([
      { r: 2, c: 0 },
      { r: 0, c: 0 },
      { r: 1, c: 1 },
      { r: 0, c: 1 },
    ]);
  });

  it('collapseAndRefill combines gravity then refill', () => {
    const g = [
      [0, 1],
      [2, 0],
      [0, 0],
    ];
    const res = collapseAndRefill(g, 3, 2, (v) => v === 0, (_r, _c, order) => 100 + order);
    expect(res.grid[2][0]).toBe(2);
    expect(res.grid[2][1]).toBe(1);
    expect(res.grid).toEqual([
      [101, 103],
      [100, 102],
      [2, 1],
    ]);
    expect(res.spawned).toHaveLength(4);
  });
});

describe('@games/match deterministic helpers', () => {
  it('pickWeighted maps rolls to weighted buckets and clamps edges', () => {
    expect(pickWeighted([1, 3], 0)).toBe(0);
    expect(pickWeighted([1, 3], 0.24)).toBe(0);
    expect(pickWeighted([1, 3], 0.25)).toBe(1);
    expect(pickWeighted([1, 3], 0.999999)).toBe(1);
    expect(pickWeighted([0, 0], 0.5)).toBe(0);
    expect(pickWeighted([-1, 2], 0.9)).toBe(1);
  });

  it('shuffledBag is deterministic for the same seed and preserves items', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const a = shuffledBag(items, 12345);
    const b = shuffledBag(items, 12345);
    expect(a).toEqual(b);
    expect(a.slice().sort((x, y) => x - y)).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(shuffledBag(items, 0)).toEqual(shuffledBag(items, 1));
  });
});