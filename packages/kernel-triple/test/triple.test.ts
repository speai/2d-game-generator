import { describe, expect, it } from 'vitest';
import {
  TRIPLE_MAX_TIER,
  createStateTriple,
  dispatchTriple,
  normalizeConfigTriple,
  tripleBestGroup,
  tripleGroupAt,
  tripleGroups,
  tripleMergePoints,
  type StateTriple,
} from '../src/index';

function zeros(size: number): number[][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
}

function stateOf(board: number[][], partial: Partial<StateTriple> = {}): StateTriple {
  const size = board.length as 6 | 7;
  return {
    seed: 99,
    rng: 1234567,
    size,
    goal: 1000,
    board,
    score: 0,
    moves: 0,
    maxMoves: size === 6 ? 12 : 16,
    bestTier: 1,
    status: 'playing',
    cleared: false,
    ...partial,
  };
}

function countTiles(board: number[][]): number {
  return board.flat().filter((v) => v > 0).length;
}

describe('kernel-triple config, points & creation', () => {
  it('normalizes size and goal configs', () => {
    expect(normalizeConfigTriple()).toEqual({ size: 6, goal: 600 });
    expect(normalizeConfigTriple({ size: 7, goal: 1000 })).toEqual({ size: 7, goal: 1000 });
    expect(normalizeConfigTriple({ size: '7', goal: '1000' })).toEqual({ size: 7, goal: 1000 });
    expect(normalizeConfigTriple({ size: 9, goal: 42 })).toEqual({ size: 6, goal: 600 });
  });

  it('computes merge points with overflow and tier bonuses', () => {
    expect(tripleMergePoints(3, 1)).toBe(30);
    expect(tripleMergePoints(4, 1)).toBe(60);
    expect(tripleMergePoints(3, 2)).toBe(60);
    expect(tripleMergePoints(3, 3)).toBe(120);
    expect(tripleMergePoints(4, 4)).toBe(230);
    expect(tripleMergePoints(3, TRIPLE_MAX_TIER)).toBe(360);
    expect(tripleMergePoints(5, TRIPLE_MAX_TIER)).toBe(520);
    expect(tripleMergePoints(4, 2)).toBeGreaterThan(tripleMergePoints(3, 2));
    expect(tripleMergePoints(3, 4)).toBeGreaterThan(tripleMergePoints(3, 3));
  });

  it('creates a deterministic full board with at least one merge group', () => {
    const a = createStateTriple(2026, { size: 6, goal: 600 });
    const b = createStateTriple(2026, { size: 6, goal: 600 });
    expect(a.board).toEqual(b.board);
    expect(a.rng).toBe(b.rng);
    expect(a.board).toHaveLength(6);
    expect(a.board.every((row) => row.length === 6)).toBe(true);
    expect(countTiles(a.board)).toBe(36);
    expect(a.board.flat().every((v) => v >= 1 && v <= TRIPLE_MAX_TIER)).toBe(true);
    expect(tripleGroups(a.board, 6).length).toBeGreaterThan(0);
    expect(a.maxMoves).toBe(12);
    expect(a.status).toBe('playing');
    expect(createStateTriple(7, { size: 7, goal: 1000 }).maxMoves).toBe(16);
    expect(createStateTriple(8, { size: 7, goal: 1000 }).board).toHaveLength(7);
  });

  it('tripleGroupAt finds 4-connected groups only and ignores diagonals or empties', () => {
    const board = zeros(6);
    board[0][0] = 2;
    board[0][1] = 2;
    board[1][0] = 2;
    board[1][1] = 3; // diagonal neighbour of (0,0) but different tier
    board[3][3] = 4;
    board[4][4] = 4;
    board[5][5] = 4;
    const s = stateOf(board);
    expect(tripleGroupAt(s, 0, 0)).toHaveLength(3);
    expect(tripleGroupAt(s, 0, 1)).toHaveLength(3);
    expect(tripleGroupAt(s, 1, 1)).toEqual([]);
    expect(tripleGroupAt(s, 3, 3)).toEqual([]); // diagonal only
    expect(tripleGroupAt(s, 9, 9)).toEqual([]);
    expect(tripleGroupAt(s, 5, 0)).toEqual([]); // empty
  });

  it('tripleBestGroup selects the largest group', () => {
    const board = zeros(6);
    board[0][0] = 1;
    board[0][1] = 1;
    board[0][2] = 1;
    board[5][0] = 2;
    board[5][1] = 2;
    board[5][2] = 2;
    board[5][3] = 2;
    const best = tripleBestGroup(stateOf(board));
    expect(best).toHaveLength(4);
    expect(best?.[0]).toEqual({ r: 5, c: 0 });
    expect(tripleBestGroup(stateOf(zeros(6)))).toBeNull();
  });
});

describe('kernel-triple merging & spawning', () => {
  it('ignores invalid taps without changing state', () => {
    const board = zeros(6);
    board[2][2] = 2;
    board[2][3] = 2;
    const s = stateOf(board);
    expect(dispatchTriple(s, { type: 'tap', r: 2, c: 2 }).state).toBe(s);
    expect(dispatchTriple(s, { type: 'tap', r: 2, c: 2 }).events).toEqual([]);
    expect(dispatchTriple(s, { type: 'tap', r: 9, c: 0 }).events).toEqual([]);
    expect(dispatchTriple(s, { type: 'tap', r: 1.5, c: 0 }).events).toEqual([]);
    const done = { ...s, status: 'done' as const };
    expect(dispatchTriple(done, { type: 'tap', r: 2, c: 2 }).state).toBe(done);
  });

  it('merges a group into the next tier, frees space and spawns one new base tile', () => {
    const board = zeros(6);
    board[2][1] = 2;
    board[2][2] = 2;
    board[2][3] = 2;
    board[5][0] = 1;
    board[5][1] = 1;
    board[5][2] = 1;
    const s = stateOf(board, { bestTier: 2 });
    const res = dispatchTriple(s, { type: 'tap', r: 2, c: 2 });
    const merged = res.events[0];
    expect(merged).toMatchObject({ type: 'merged', tier: 2, mergedTier: 3, count: 3, points: 60 });
    expect(res.state.score).toBe(60);
    expect(res.state.moves).toBe(1);
    expect(res.state.bestTier).toBe(3);
    expect(res.state.status).toBe('playing');
    expect(res.state.board[2][2]).toBe(3);
    expect(res.state.board[2][1]).toBe(0);
    expect(res.state.board[2][3]).toBe(0);
    // 原 6 个 - 清除 3 个 + 合成 1 个 + 补入 1 个 = 5 个
    expect(countTiles(res.state.board)).toBe(5);
    expect(res.state.board.flat().filter((v) => v === 1).length).toBe(4);
    expect(res.events.some((e) => e.type === 'over' || e.type === 'won')).toBe(false);
    // 棋盘确实腾出了空间：空格数从 30 变为 31
    expect(res.state.board.flat().filter((v) => v === 0).length).toBe(31);
  });

  it('long groups at low tiers earn overflow points', () => {
    const board = zeros(6);
    for (let c = 0; c < 4; c++) board[4][c] = 1;
    board[0][0] = 3;
    board[0][1] = 3;
    board[0][2] = 3;
    const res = dispatchTriple(stateOf(board), { type: 'tap', r: 4, c: 1 });
    expect(res.events[0]).toMatchObject({ type: 'merged', count: 4, mergedTier: 2, points: 60 });
    expect(res.state.board[4][1]).toBe(2);
  });

  it('clears a top-tier group without leaving a merged tile and awards the big bonus', () => {
    const board = zeros(6);
    board[1][0] = 5;
    board[1][1] = 5;
    board[1][2] = 5;
    board[4][0] = 1;
    board[4][1] = 1;
    board[4][2] = 1;
    const res = dispatchTriple(stateOf(board), { type: 'tap', r: 1, c: 1 });
    expect(res.events[0]).toMatchObject({ type: 'merged', tier: 5, mergedTier: 0, points: 360 });
    expect(res.state.board[1][1]).toBe(0);
    expect(res.state.board[1][0]).toBe(0);
    expect(res.state.score).toBe(360);
    expect(res.state.bestTier).toBe(5);
    expect(countTiles(res.state.board)).toBe(4); // 3 个一阶 + 1 个补入
  });

  it('does not overwrite the merged tile when spawning', () => {
    const board = zeros(6);
    for (let c = 0; c < 3; c++) board[0][c] = 1;
    board[5][0] = 2;
    board[5][1] = 2;
    board[5][2] = 2;
    const res = dispatchTriple(stateOf(board), { type: 'tap', r: 0, c: 0 });
    expect(res.state.board[0][0]).toBe(2);
    expect(res.state.board[0][1]).toBe(0);
    expect(res.state.board.flat().filter((v) => v === 1).length).toBe(1);
    expect(res.state.board.flat().filter((v) => v === 2).length).toBe(4);
    expect(countTiles(res.state.board)).toBe(5);
  });
});

describe('kernel-triple win, limits & reshuffle', () => {
  it('wins immediately when the merge reaches the goal score', () => {
    const board = zeros(6);
    board[0][0] = 1;
    board[0][1] = 1;
    board[0][2] = 1;
    board[5][0] = 2;
    board[5][1] = 2;
    board[5][2] = 2;
    const s = stateOf(board, { score: 570, goal: 600, moves: 3 });
    const res = dispatchTriple(s, { type: 'tap', r: 0, c: 1 });
    expect(res.state.score).toBe(600);
    expect(res.state.status).toBe('done');
    expect(res.state.cleared).toBe(true);
    expect(res.state.moves).toBe(4);
    expect(res.events.some((e) => e.type === 'won' && e.score === 600 && e.moves === 4)).toBe(true);
    // 过关后不再补位：只剩合并出的 2 阶 + 原来的另一组
    expect(countTiles(res.state.board)).toBe(4);
    expect(dispatchTriple(res.state, { type: 'tap', r: 5, c: 0 }).events).toEqual([]);
  });

  it('ends without winning when the move limit is reached', () => {
    const board = zeros(6);
    board[0][0] = 1;
    board[0][1] = 1;
    board[0][2] = 1;
    board[5][0] = 3;
    board[5][1] = 3;
    board[5][2] = 3;
    const s = stateOf(board, { moves: 11, maxMoves: 12, score: 0, goal: 1000 });
    const res = dispatchTriple(s, { type: 'tap', r: 0, c: 0 });
    expect(res.state.moves).toBe(12);
    expect(res.state.status).toBe('done');
    expect(res.state.cleared).toBe(false);
    expect(res.events.some((e) => e.type === 'over' && e.moves === 12)).toBe(true);
  });

  it('reshuffles when no group remains but a same-tier trio still exists', () => {
    const board = zeros(6);
    board[0][0] = 2;
    board[0][1] = 2;
    board[0][2] = 2;
    board[5][0] = 3;
    board[5][2] = 3;
    board[5][4] = 3;
    const s = stateOf(board, { moves: 0 });
    const res = dispatchTriple(s, { type: 'tap', r: 0, c: 1 });
    expect(res.events.some((e) => e.type === 'shuffled')).toBe(true);
    expect(res.state.status).toBe('playing');
    expect(tripleGroups(res.state.board, 6).length).toBeGreaterThan(0);
    // 重排不改变物品数量：3 个 3 阶 + 1 个 2 阶 + 1 个补入的 1 阶
    expect(countTiles(res.state.board)).toBe(5);
  });

  it('ends the game when no tier has three connected copies left', () => {
    const board = zeros(6);
    board[0][0] = 2;
    board[0][1] = 2;
    board[0][2] = 2;
    board[5][5] = 1;
    const s = stateOf(board, { moves: 2, maxMoves: 12, goal: 1000 });
    const res = dispatchTriple(s, { type: 'tap', r: 0, c: 0 });
    expect(res.state.status).toBe('done');
    expect(res.state.cleared).toBe(false);
    expect(res.events.some((e) => e.type === 'over')).toBe(true);
    expect(res.events.some((e) => e.type === 'shuffled')).toBe(false);
    // 合成出的 3 阶 1 个 + 补入后两个 1 阶
    expect(countTiles(res.state.board)).toBe(3);
    expect(res.state.board.flat().filter((v) => v === 1).length).toBe(2);
    expect(res.state.board.flat().filter((v) => v === 3).length).toBe(1);
  });
});