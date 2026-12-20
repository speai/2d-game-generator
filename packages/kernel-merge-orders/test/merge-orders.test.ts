import { describe, expect, it } from 'vitest';
import {
  createStateMergeOrders,
  dispatchMergeOrders,
  hasMergeMove,
  maxTileValue,
  mergeOrderTargets,
  mergeOrderTimeMs,
  normalizeConfigMergeOrders,
  tickMergeOrders,
  type StateMergeOrders,
} from '../src/index';

function zeros(size: number): number[][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
}

function fullBoard(): number[][] {
  return [
    [2, 2, 4, 8],
    [4, 8, 16, 32],
    [8, 16, 32, 64],
    [16, 32, 64, 128],
  ];
}

function stateOf(board: number[][], partial: Partial<StateMergeOrders> = {}): StateMergeOrders {
  const targets = partial.targets ?? mergeOrderTargets(3);
  const orderIndex = partial.orderIndex ?? 0;
  const orderTimeMs = mergeOrderTimeMs(targets[orderIndex] ?? targets[0]);
  return {
    seed: 11,
    rng: 424242,
    size: board.length as 4 | 5,
    ordersTotal: 3,
    targets,
    orderIndex,
    orderTimeMs,
    orderRemainingMs: orderTimeMs,
    board,
    selected: null,
    score: 0,
    merges: 0,
    delivered: 0,
    maxTile: maxTileValue(board),
    status: 'playing',
    cleared: false,
    ...partial,
  };
}

function countTiles(board: number[][]): number {
  return board.flat().filter((v) => v > 0).length;
}

function countEmpty(board: number[][]): number {
  return board.flat().filter((v) => v === 0).length;
}

describe('kernel-merge-orders config & creation', () => {
  it('normalizes order count and board size', () => {
    expect(normalizeConfigMergeOrders()).toEqual({ orders: 3, board: 4 });
    expect(normalizeConfigMergeOrders({ orders: 5, board: 5 })).toEqual({ orders: 5, board: 5 });
    expect(normalizeConfigMergeOrders({ orders: '4', board: '5' })).toEqual({ orders: 4, board: 5 });
    expect(normalizeConfigMergeOrders({ orders: 9, board: 2 })).toEqual({ orders: 3, board: 4 });
  });

  it('builds the order target sequence and per-target time limits', () => {
    expect(mergeOrderTargets(3)).toEqual([8, 16, 32]);
    expect(mergeOrderTargets(4)).toEqual([8, 16, 32, 64]);
    expect(mergeOrderTargets(5)).toEqual([8, 16, 32, 64, 128]);
    expect(mergeOrderTimeMs(8)).toBe(30000);
    expect(mergeOrderTimeMs(16)).toBe(42000);
    expect(mergeOrderTimeMs(32)).toBe(54000);
    expect(mergeOrderTimeMs(64)).toBe(66000);
    expect(mergeOrderTimeMs(128)).toBe(78000);
    expect(mergeOrderTimeMs(2)).toBe(30000);
  });

  it('creates deterministic starting boards with holes and an available merge', () => {
    const a = createStateMergeOrders(2026, { orders: 3, board: 4 });
    const b = createStateMergeOrders(2026, { orders: 3, board: 4 });
    expect(a).toEqual(b);
    expect(a.board).toHaveLength(4);
    expect(a.board.every((row) => row.length === 4)).toBe(true);
    expect(countTiles(a.board)).toBe(12);
    expect(countEmpty(a.board)).toBe(4);
    expect(a.board.flat().every((v) => v === 0 || v === 2 || v === 4)).toBe(true);
    expect(hasMergeMove(a.board, 4)).toBe(true);
    expect(a.targets).toEqual([8, 16, 32]);
    expect(a.orderIndex).toBe(0);
    expect(a.orderTimeMs).toBe(30000);
    expect(a.orderRemainingMs).toBe(30000);
    expect(a.maxTile).toBe(maxTileValue(a.board));

    const big = createStateMergeOrders(77, { orders: 5, board: 5 });
    expect(big.board).toHaveLength(5);
    expect(countTiles(big.board)).toBe(19);
    expect(countEmpty(big.board)).toBe(6);
    expect(hasMergeMove(big.board, 5)).toBe(true);
    expect(big.targets).toHaveLength(5);
  });

  it('maxTileValue and hasMergeMove handle empty boards and diagonal-only pairs', () => {
    const board = zeros(4);
    expect(maxTileValue(board)).toBe(0);
    expect(hasMergeMove(board, 4)).toBe(false);
    board[0][0] = 2;
    board[1][1] = 2;
    expect(hasMergeMove(board, 4)).toBe(false);
    board[0][1] = 4;
    board[0][2] = 4;
    expect(hasMergeMove(board, 4)).toBe(true);
    expect(maxTileValue(board)).toBe(4);
  });
});

describe('kernel-merge-orders selection', () => {
  it('selects a tile, toggles off on repeat or empty tap, and rejects invalid input', () => {
    const block = zeros(4);
    block[0][0] = 2;
    block[0][1] = 4;
    block[1][0] = 2;
    const s = stateOf(block);
    expect(dispatchMergeOrders(s, { type: 'tap', r: 3, c: 3 }).state).toBe(s);
    expect(dispatchMergeOrders(s, { type: 'tap', r: -1, c: 0 }).state).toBe(s);
    expect(dispatchMergeOrders(s, { type: 'tap', r: 0.5, c: 0 }).state).toBe(s);

    const sel = dispatchMergeOrders(s, { type: 'tap', r: 0, c: 0 });
    expect(sel.state.selected).toEqual({ r: 0, c: 0 });
    expect(sel.events).toEqual([{ type: 'select', r: 0, c: 0 }]);

    const off = dispatchMergeOrders(sel.state, { type: 'tap', r: 0, c: 0 });
    expect(off.state.selected).toBeNull();
    expect(off.events).toEqual([{ type: 'deselect' }]);

    const off2 = dispatchMergeOrders(sel.state, { type: 'tap', r: 2, c: 2 });
    expect(off2.state.selected).toBeNull();
    expect(off2.events).toEqual([{ type: 'deselect' }]);

    const switchTile = dispatchMergeOrders(sel.state, { type: 'tap', r: 0, c: 1 });
    expect(switchTile.state.selected).toEqual({ r: 0, c: 1 });
    expect(switchTile.events).toEqual([{ type: 'select', r: 0, c: 1 }]);

    const done = { ...sel.state, status: 'done' as const };
    expect(dispatchMergeOrders(done, { type: 'tap', r: 0, c: 1 }).state).toBe(done);
  });

  it('switches selection when tapping a non-adjacent or different-valued tile', () => {
    const board = fullBoard();
    const s = { ...stateOf(board), selected: { r: 0, c: 0 } };
    const diff = dispatchMergeOrders(s, { type: 'tap', r: 0, c: 2 }); // 4, not 2
    expect(diff.state.selected).toEqual({ r: 0, c: 2 });
    expect(diff.events).toEqual([{ type: 'select', r: 0, c: 2 }]);
    expect(diff.state.board).toEqual(board);

    const far = dispatchMergeOrders({ ...s, selected: { r: 0, c: 1 } }, { type: 'tap', r: 1, c: 1 }); // 8 vs 2
    expect(far.state.selected).toEqual({ r: 1, c: 1 });
    expect(far.state.merges).toBe(0);

    const block2 = zeros(4);
    block2[0][0] = 2;
    block2[2][2] = 2;
    const nonAdj = dispatchMergeOrders({ ...stateOf(block2), selected: { r: 0, c: 0 } }, { type: 'tap', r: 2, c: 2 });
    expect(nonAdj.state.selected).toEqual({ r: 2, c: 2 });
    expect(nonAdj.state.merges).toBe(0);
  });
});

describe('kernel-merge-orders merging & orders', () => {
  it('merges adjacent equal tiles, doubles the target, spawns one new tile and scores the new value', () => {
    const s = stateOf(fullBoard());
    const sel = dispatchMergeOrders(s, { type: 'tap', r: 0, c: 0 }).state;
    const res = dispatchMergeOrders(sel, { type: 'tap', r: 0, c: 1 });
    expect(res.events[0]).toEqual({
      type: 'merge',
      from: { r: 0, c: 0 },
      to: { r: 0, c: 1 },
      value: 4,
      points: 4,
    });
    const spawn = res.events.find((e) => e.type === 'spawn');
    expect(spawn).toBeDefined();
    expect(res.state.board[0][1]).toBe(4);
    expect([2, 4]).toContain(res.state.board[0][0]);
    expect(res.state.score).toBe(4);
    expect(res.state.merges).toBe(1);
    expect(res.state.delivered).toBe(0);
    expect(res.state.selected).toBeNull();
    expect(res.state.status).toBe('playing');
    expect(countTiles(res.state.board)).toBe(16);
    expect(res.state.orderRemainingMs).toBe(30000);
  });

  it('delivers a tile that reaches the current target, consumes it and resets the next order timer', () => {
    const board = [
      [4, 4, 8, 16],
      [2, 8, 32, 64],
      [4, 16, 64, 128],
      [16, 32, 128, 256],
    ];
    const s = stateOf(board, { orderRemainingMs: 12345 });
    const res = dispatchMergeOrders(
      dispatchMergeOrders(s, { type: 'tap', r: 0, c: 0 }).state,
      { type: 'tap', r: 0, c: 1 },
    );
    expect(res.events.slice(0, 2).map((e) => e.type)).toEqual(['merge', 'deliver']);
    expect(res.events.some((e) => e.type === 'spawn')).toBe(true);
    expect(res.events[0]).toMatchObject({ value: 8, points: 8 });
    expect(res.events[1]).toEqual({ type: 'deliver', target: 8, points: 24, delivered: 1, nextTarget: 16 });
    expect(res.state.score).toBe(32);
    expect(res.state.delivered).toBe(1);
    expect(res.state.orderIndex).toBe(1);
    expect(res.state.orderTimeMs).toBe(42000);
    expect(res.state.orderRemainingMs).toBe(42000);
    expect(res.state.maxTile).toBe(256);
    expect(res.state.status).toBe('playing');
    // 交付消耗了目标格的 8，源格与目标格共 2 个空格，补入 1 个后剩 1 个空格
    expect(countEmpty(res.state.board)).toBe(1);
    expect(countTiles(res.state.board)).toBe(15);
  });

  it('delivers an over-target tile but only awards the current order bonus', () => {
    const board = [
      [8, 8, 4, 16],
      [2, 16, 32, 64],
      [4, 8, 64, 128],
      [16, 32, 128, 256],
    ];
    const s = stateOf(board);
    const res = dispatchMergeOrders(
      dispatchMergeOrders(s, { type: 'tap', r: 0, c: 0 }).state,
      { type: 'tap', r: 0, c: 1 },
    );
    expect(res.events[0]).toMatchObject({ type: 'merge', value: 16, points: 16 });
    expect(res.events[1]).toMatchObject({ type: 'deliver', target: 8, points: 24, nextTarget: 16 });
    expect(res.state.score).toBe(40);
    expect(res.state.orderIndex).toBe(1);
    expect(res.state.orderRemainingMs).toBe(42000);
    expect(countTiles(res.state.board)).toBe(15);
    expect(countEmpty(res.state.board)).toBe(1);
  });

  it('advances through the order sequence and resets timers per target', () => {
    const board = zeros(4);
    board[0][0] = 8;
    board[0][1] = 8;
    board[3][3] = 2;
    const s = stateOf(board, { orderIndex: 1, delivered: 1, score: 100 });
    const res = dispatchMergeOrders(
      dispatchMergeOrders(s, { type: 'tap', r: 0, c: 0 }).state,
      { type: 'tap', r: 0, c: 1 },
    );
    expect(res.events.find((e) => e.type === 'deliver')).toEqual({
      type: 'deliver',
      target: 16,
      points: 48,
      delivered: 2,
      nextTarget: 32,
    });
    expect(res.state.orderIndex).toBe(2);
    expect(res.state.orderTimeMs).toBe(54000);
    expect(res.state.orderRemainingMs).toBe(54000);
    expect(res.state.score).toBe(100 + 16 + 48);
  });

  it('wins immediately after the final order is delivered, without spawning', () => {
    const board = zeros(4);
    board[0][0] = 16;
    board[0][1] = 16;
    board[3][3] = 2;
    const s = stateOf(board, { orderIndex: 2, delivered: 2, score: 200 });
    const res = dispatchMergeOrders(
      dispatchMergeOrders(s, { type: 'tap', r: 0, c: 0 }).state,
      { type: 'tap', r: 0, c: 1 },
    );
    expect(res.events.map((e) => e.type)).toEqual(['merge', 'deliver', 'won']);
    expect(res.events[1]).toMatchObject({ target: 32, points: 96, delivered: 3, nextTarget: null });
    expect(res.events[2]).toMatchObject({ type: 'won', score: 200 + 32 + 96, delivered: 3, merges: 1 });
    expect(res.state.status).toBe('done');
    expect(res.state.cleared).toBe(true);
    expect(res.state.orderIndex).toBe(3);
    expect(res.state.score).toBe(328);
    expect(res.state.maxTile).toBe(32);
    // 仅剩原来的单个 2，没有补入新方块
    expect(countTiles(res.state.board)).toBe(1);
    expect(res.state.board[3][3]).toBe(2);
    expect(dispatchMergeOrders(res.state, { type: 'tap', r: 0, c: 1 }).events).toEqual([]);
  });

  it('keeps the highest tile ever merged after that tile is delivered', () => {
    const board = zeros(4);
    board[0][0] = 4;
    board[0][1] = 4;
    board[3][0] = 2;
    board[3][1] = 2;
    const s = stateOf(board);
    expect(s.maxTile).toBe(4);
    const res = dispatchMergeOrders(
      dispatchMergeOrders(s, { type: 'tap', r: 0, c: 0 }).state,
      { type: 'tap', r: 0, c: 1 },
    );
    expect(res.events.map((e) => e.type)).toEqual(['merge', 'deliver', 'spawn']);
    expect(res.state.delivered).toBe(1);
    expect(res.state.maxTile).toBe(8);
    expect(Math.max(...res.state.board.flat())).toBeLessThanOrEqual(4);
  });

  it('keeps score for a merge even when it does not reach the target', () => {
    const board = zeros(4);
    board[1][1] = 2;
    board[1][2] = 2;
    board[2][2] = 4;
    board[2][3] = 4;
    board[3][0] = 16;
    const s = stateOf(board, { score: 10 });
    const res = dispatchMergeOrders(
      dispatchMergeOrders(s, { type: 'tap', r: 1, c: 1 }).state,
      { type: 'tap', r: 1, c: 2 },
    );
    expect(res.state.score).toBe(14);
    expect(res.state.board[1][2]).toBe(4);
    expect(res.state.orderIndex).toBe(0);
    expect(res.state.orderRemainingMs).toBe(30000);
  });
});

describe('kernel-merge-orders timer, shuffle & deadlock', () => {
  it('ticks down the order timer and fails when time runs out', () => {
    const s = stateOf(fullBoard(), { orderRemainingMs: 2000 });
    expect(tickMergeOrders(s, 0).state).toBe(s);
    expect(tickMergeOrders(s, NaN).state).toBe(s);
    expect(tickMergeOrders(s, -10).state).toBe(s);
    const mid = tickMergeOrders(s, 1500);
    expect(mid.state.orderRemainingMs).toBe(500);
    expect(mid.events).toEqual([]);
    const over = tickMergeOrders(mid.state, 600);
    expect(over.state.status).toBe('done');
    expect(over.state.cleared).toBe(false);
    expect(over.state.orderRemainingMs).toBe(0);
    expect(over.events).toEqual([{ type: 'over', reason: 'time', score: 0, delivered: 0, merges: 0 }]);
    const again = tickMergeOrders(over.state, 1000);
    expect(again.state).toBe(over.state);
    expect(again.events).toEqual([]);
  });

  it('clamps huge tick deltas and never lets remaining time go negative', () => {
    const s = stateOf(fullBoard(), { orderRemainingMs: 100 });
    const over = tickMergeOrders(s, 999999);
    expect(over.state.orderRemainingMs).toBe(0);
    expect(over.state.status).toBe('done');
  });

  it('auto-shuffles when the board has no merge moves but duplicate values remain', () => {
    const board = [
      [2, 2, 8, 16],
      [4, 8, 32, 64],
      [8, 16, 64, 128],
      [16, 32, 128, 4],
    ];
    let shuffledRes = null as ReturnType<typeof dispatchMergeOrders> | null;
    for (let rng = 1; rng <= 400 && !shuffledRes; rng++) {
      const s = stateOf(board.map((row) => row.slice()), { rng });
      const a = dispatchMergeOrders(dispatchMergeOrders(s, { type: 'tap', r: 0, c: 0 }).state, { type: 'tap', r: 0, c: 1 });
      if (a.events.some((e) => e.type === 'shuffled')) shuffledRes = a;
    }
    expect(shuffledRes).not.toBeNull();
    if (shuffledRes) {
      expect(shuffledRes.state.status).toBe('playing');
      expect(hasMergeMove(shuffledRes.state.board, 4)).toBe(true);
      expect(countTiles(shuffledRes.state.board)).toBe(16);
      const before = board.flat().filter((v) => v > 0).sort((x, y) => x - y);
      const spawn = shuffledRes.events.find((e) => e.type === 'spawn');
      const expected = before.slice();
      expected.splice(expected.indexOf(2), 1);
      expected.splice(expected.indexOf(2), 1);
      expected.push(4);
      if (spawn?.type === 'spawn') expected.push(spawn.value);
      expected.sort((x, y) => x - y);
      const after = shuffledRes.state.board.flat().filter((v) => v > 0).sort((x, y) => x - y);
      expect(after).toEqual(expected);
    }
  });

  it('ends the game with a deadlock when no pair or duplicate remains', () => {
    const board = zeros(4);
    board[0][0] = 2;
    board[0][1] = 2;
    let dead = null as ReturnType<typeof dispatchMergeOrders> | null;
    for (let rng = 1; rng <= 400 && !dead; rng++) {
      const s = stateOf(board, { rng });
      const a = dispatchMergeOrders(dispatchMergeOrders(s, { type: 'tap', r: 0, c: 0 }).state, { type: 'tap', r: 0, c: 1 });
      if (a.events.some((e) => e.type === 'over' && e.reason === 'deadlock')) dead = a;
    }
    expect(dead).not.toBeNull();
    if (dead) {
      expect(dead.state.status).toBe('done');
      expect(dead.state.cleared).toBe(false);
      expect(dead.state.score).toBe(4);
      expect(countTiles(dead.state.board)).toBe(2);
      expect(dead.events.map((e) => e.type)).toEqual(['merge', 'spawn', 'over']);
    }
  });
});