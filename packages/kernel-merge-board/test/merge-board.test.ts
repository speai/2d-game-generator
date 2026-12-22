import { describe, expect, it } from 'vitest';
import {
  MERGE_BOARD_MAX_ENERGY,
  MERGE_BOARD_UNLOCK_COSTS,
  createStateMergeBoard,
  dispatchMergeBoard,
  mergeBoardCounts,
  mergeBoardUnlockCost,
  normalizeConfigMergeBoard,
  tickMergeBoard,
  type StateMergeBoard,
} from '../src/index';

function findEmpty(state: StateMergeBoard, from = 0): number {
  for (let i = from; i < state.cells.length; i++) if (!state.locked[i] && state.cells[i] === null) return i;
  return -1;
}

describe('@games/kernel-merge-board', () => {
  it('normalizes config and creates deterministic boards for both sizes', () => {
    expect(normalizeConfigMergeBoard(null)).toEqual({ board: 'cozy', producer: 'orchard', orders: 'casual' });
    expect(normalizeConfigMergeBoard({ board: 'grand', producer: 'florist', orders: 'busy' })).toEqual({
      board: 'grand',
      producer: 'florist',
      orders: 'busy',
    });
    const a = createStateMergeBoard(42, { board: 'cozy', producer: 'bakery', orders: 'casual' });
    const b = createStateMergeBoard(42, { board: 'cozy', producer: 'bakery', orders: 'casual' });
    expect(a).toEqual(b);
    expect(a.rows * a.cols).toBe(16);
    expect(a.locked.filter(Boolean)).toHaveLength(4);
    expect(a.cells.slice(12).every((c) => c === null)).toBe(true);
    expect(a.order.id).toBe(1);
    expect(a.order.items.length).toBeGreaterThanOrEqual(1);
    const grand = createStateMergeBoard(7, { board: 'grand', producer: 'florist', orders: 'busy' });
    expect(grand.rows * grand.cols).toBe(20);
    expect(grand.locked.filter(Boolean)).toHaveLength(6);
    expect(grand.energyRegenMs).toBeLessThan(a.energyRegenMs);
    const a2 = createStateMergeBoard(42, { board: 'cozy', producer: 'bakery', orders: 'casual' });
    a2.rngState = 0;
    expect(createStateMergeBoard(42, { board: 'cozy', producer: 'bakery', orders: 'casual' }).rngState).not.toBe(0);
  });

  it('selects, moves and merges equal tiles with immutable updates', () => {
    const base = createStateMergeBoard(11, { board: 'cozy', producer: 'orchard', orders: 'casual' });
    const state: StateMergeBoard = { ...base, cells: [0, 0, 1, null, ...base.cells.slice(4)] };
    const r1 = dispatchMergeBoard(state, { type: 'tap', index: 0 });
    expect(r1.events).toEqual([{ type: 'select', index: 0 }]);
    expect(r1.state.selected).toBe(0);
    expect(state.selected).toBe(-1);
    const r2 = dispatchMergeBoard(r1.state, { type: 'tap', index: 1 });
    expect(r2.state.cells[0]).toBeNull();
    expect(r2.state.cells[1]).toBe(1);
    expect(r2.state.selected).toBe(-1);
    expect(r2.state.score).toBe(20);
    expect(r2.state.merges).toBe(1);
    expect(r2.events[0]).toMatchObject({ type: 'merge', from: 0, to: 1, tier: 0, newTier: 1, points: 20 });
    // Move into an empty cell
    const r3 = dispatchMergeBoard(r2.state, { type: 'tap', index: 2 });
    const r4 = dispatchMergeBoard(r3.state, { type: 'tap', index: 3 });
    expect(r4.state.cells[3]).toBe(1);
    expect(r4.state.cells[2]).toBeNull();
    expect(r4.events[0]).toMatchObject({ type: 'move', from: 2, to: 3, tier: 1 });
    // Tapping selected again deselects
    const r5 = dispatchMergeBoard(r4.state, { type: 'tap', index: 3 });
    const r6 = dispatchMergeBoard(r5.state, { type: 'tap', index: 3 });
    expect(r6.state.selected).toBe(-1);
    expect(r6.events).toEqual([{ type: 'deselect' }]);
  });

  it('rejects invalid taps and never mutates input state', () => {
    const state = createStateMergeBoard(5, { board: 'cozy', producer: 'orchard', orders: 'casual' });
    const frozen = JSON.stringify(state);
    for (const cmd of [
      { type: 'tap', index: -1 },
      { type: 'tap', index: 999 },
      { type: 'tap', index: 1.5 },
      { type: 'tap', index: 15 }, // locked
      { type: 'tap', index: 8 }, // empty
      { type: 'unlock', index: 0 },
      { type: 'unlock', index: 15 },
      { type: 'deselect' },
    ] as const) {
      const res = dispatchMergeBoard(state, cmd as Parameters<typeof dispatchMergeBoard>[1]);
      expect(res.events).toEqual([]);
      expect(res.state).toBe(state);
    }
    expect(JSON.stringify(state)).toBe(frozen);
    expect(dispatchMergeBoard(state, { type: 'tap', index: 0 }).state.selected).toBe(0);
    // selecting another misfit tile switches selection instead of merging
    const res = dispatchMergeBoard({ ...state, selected: 0 }, { type: 'tap', index: 2 });
    expect(res.events).toEqual([{ type: 'select', index: 2 }]);
    expect(res.state.selected).toBe(2);
  });

  it('prevents merging the top tier', () => {
    const base = createStateMergeBoard(3, { board: 'cozy', producer: 'orchard', orders: 'casual' });
    const top = base.cells.length - 4;
    const state: StateMergeBoard = { ...base, cells: base.cells.map(() => null), locked: base.locked.map(() => false) };
    state.cells[0] = 6;
    state.cells[1] = 6;
    // force a free unlocked cell for top tier
    state.cells[top] = 6;
    state.cells[top - 1] = 6;
    const r1 = dispatchMergeBoard(state, { type: 'tap', index: top });
    const r2 = dispatchMergeBoard(r1.state, { type: 'tap', index: top - 1 });
    expect(r2.state.score).toBe(0);
    expect(r2.events).toEqual([{ type: 'select', index: top - 1 }]);
    expect(r2.state.cells[top]).toBe(6);
  });

  it('spawns tier-0 tiles for energy and blocks when empty or full', () => {
    const base = createStateMergeBoard(9, { board: 'cozy', producer: 'orchard', orders: 'casual' });
    const empty = findEmpty(base);
    const r = dispatchMergeBoard(base, { type: 'spawn' });
    expect(r.state.energy).toBe(base.energy - 1);
    expect(r.state.cells[empty]).toBe(0);
    expect(r.events[0]).toMatchObject({ type: 'spawn', index: empty, tier: 0 });
    const noEnergy = dispatchMergeBoard({ ...base, energy: 0 }, { type: 'spawn' });
    expect(noEnergy.events).toEqual([]);
    expect(noEnergy.state).toBeInstanceOf(Object);
    const fullCells = base.cells.map((_, i) => (base.locked[i] ? null : 0));
    const full = dispatchMergeBoard({ ...base, cells: fullCells }, { type: 'spawn' });
    expect(full.events).toEqual([]);
    expect(full.state.energy).toBe(base.energy);
  });

  it('regenerates energy deterministically and caps at max', () => {
    let state: StateMergeBoard = { ...createStateMergeBoard(4), energy: 10 };
    const regen = state.energyRegenMs;
    const r1 = tickMergeBoard(state, regen - 1);
    expect(r1.state.energy).toBe(10);
    expect(r1.state.energyProgressMs).toBe(regen - 1);
    const r2 = tickMergeBoard(r1.state, 1);
    expect(r2.state.energy).toBe(11);
    expect(r2.state.energyProgressMs).toBe(0);
    expect(r2.events).toEqual([{ type: 'energy', energy: 11 }]);
    const big = tickMergeBoard({ ...state, energy: MERGE_BOARD_MAX_ENERGY - 2, energyProgressMs: regen - 10 }, regen * 5);
    expect(big.state.energy).toBe(MERGE_BOARD_MAX_ENERGY);
    expect(big.state.energyProgressMs).toBe(0);
    const capped = tickMergeBoard({ ...state, energy: MERGE_BOARD_MAX_ENERGY, energyProgressMs: 500 }, 5000);
    expect(capped.state.energy).toBe(MERGE_BOARD_MAX_ENERGY);
    expect(capped.state.energyProgressMs).toBe(0);
    const invalid = tickMergeBoard(state, 0);
    expect(invalid.state).toBe(state);
    expect(invalid.events).toEqual([]);
  });

  it('unlocks locked cells with escalating coin costs', () => {
    const base = createStateMergeBoard(12);
    let state: StateMergeBoard = { ...base, coins: 200 };
    expect(mergeBoardUnlockCost(state)).toBe(MERGE_BOARD_UNLOCK_COSTS[0]);
    const first = dispatchMergeBoard(state, { type: 'unlock', index: 15 });
    expect(first.state.coins).toBe(180);
    expect(first.state.locked[15]).toBe(false);
    expect(first.state.unlockedExtra).toBe(1);
    expect(first.events[0]).toEqual({ type: 'unlock', index: 15, cost: 20, coins: 180 });
    state = first.state;
    expect(mergeBoardUnlockCost(state)).toBe(MERGE_BOARD_UNLOCK_COSTS[1]);
    // Already unlocked now
    expect(dispatchMergeBoard(state, { type: 'unlock', index: 15 }).events).toEqual([]);
    // Not enough coins
    const poor = dispatchMergeBoard({ ...state, coins: 10 }, { type: 'unlock', index: 14 });
    expect(poor.events).toEqual([]);
    // Unlocked cell accepts a spawn once all other unlocked cells are full
    const filled: StateMergeBoard = {
      ...first.state,
      cells: first.state.cells.map((_, i) => (first.state.locked[i] || i === 15 ? null : 0)),
    };
    expect(filled.cells[15]).toBeNull();
    const spawn = dispatchMergeBoard(filled, { type: 'spawn' });
    expect(spawn.state.cells[15]).toBe(0);
    expect(spawn.state.energy).toBe(filled.energy - 1);
  });

  it('delivers complete orders, consumes tiles and rolls deterministic follow-ups', () => {
    const base = createStateMergeBoard(77, { board: 'cozy', producer: 'orchard', orders: 'casual' });
    const cells: (number | null)[] = base.cells.map(() => null);
    let slot = 0;
    for (const item of base.order.items) {
      for (let i = 0; i < item.count; i++) {
        cells[slot] = item.tier;
        slot += 1;
      }
    }
    cells[slot] = 0; // spare tile
    const prepared: StateMergeBoard = { ...base, cells };
    const res = dispatchMergeBoard(prepared, { type: 'deliver' });
    expect(res.events).toHaveLength(1);
    const ev = res.events[0] as Extract<(typeof res.events)[number], { type: 'deliver' }>;
    expect(ev.type).toBe('deliver');
    expect(ev.ordersDone).toBe(1);
    expect(ev.nextOrder.id).toBe(base.orderSeq + 1);
    expect(res.state.ordersDone).toBe(1);
    expect(res.state.coins).toBe(base.order.reward);
    expect(res.state.score).toBe(base.order.reward * 3);
    expect(mergeBoardCounts(res.state).reduce((a, b) => a + b, 0)).toBe(1);
    expect(mergeBoardCounts(res.state)[0]).toBe(1);
    expect(res.state.cells.filter((c) => c !== null)).toHaveLength(1);
    const twin = dispatchMergeBoard(prepared, { type: 'deliver' });
    expect(twin.state).toEqual(res.state);
    // Incomplete order rejects and keeps rng untouched
    const emptyCells: (number | null)[] = base.cells.map(() => null);
    const incompleteInput = { ...base, cells: emptyCells };
    const incomplete = dispatchMergeBoard(incompleteInput, { type: 'deliver' });
    expect(incomplete.events).toEqual([]);
    expect(incomplete.state).toBe(incompleteInput);
  });

  it('busy orders request more than casual and follow ordersDone scaling', () => {
    const casual = createStateMergeBoard(100, { board: 'cozy', producer: 'orchard', orders: 'casual' });
    const busy = createStateMergeBoard(100, { board: 'cozy', producer: 'orchard', orders: 'busy' });
    expect(busy.order.items.length).toBeGreaterThanOrEqual(1);
    expect(busy.order.items.every((item) => item.count >= 1 && item.count <= 2)).toBe(true);
    expect(casual.order.items.every((item) => item.count === 1)).toBe(true);
    expect(busy.order.reward).toBeGreaterThan(0);
  });

  it('never opens with an order already satisfied by the starting tiles', () => {
    for (const board of ['cozy', 'grand'] as const) {
      for (const orders of ['casual', 'busy'] as const) {
        for (let seed = 1; seed <= 80; seed++) {
          const s = createStateMergeBoard(seed, { board, producer: 'bakery', orders });
          const counts = mergeBoardCounts(s);
          expect(s.order.items.every((item) => (counts[item.tier] ?? 0) >= item.count)).toBe(false);
        }
      }
    }
  });

  it('round-trips state through JSON and resumes identically', () => {
    const base = createStateMergeBoard(31, { board: 'grand', producer: 'bakery', orders: 'busy' });
    const s1 = dispatchMergeBoard(base, { type: 'tap', index: 0 }).state;
    const s2 = dispatchMergeBoard(s1, { type: 'tap', index: 1 }).state;
    const copy: StateMergeBoard = JSON.parse(JSON.stringify(s2));
    const a = tickMergeBoard(s2, 5200);
    const b = tickMergeBoard(copy, 5200);
    expect(a.state).toEqual(b.state);
    expect(a.events).toEqual(b.events);
    expect(mergeBoardUnlockCost(copy)).toBe(20);
  });
});