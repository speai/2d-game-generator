import { describe, expect, it } from 'vitest';
import { Rng } from '@games/core';
import {
  MERGE_RUSH_DIFFICULTIES,
  MERGE_RUSH_DURATIONS,
  createStateMergeRush,
  dispatchMergeRush,
  mergeRushCounts,
  mergeRushOrderMaxTier,
  normalizeConfigMergeRush,
  tickMergeRush,
  type StateMergeRush,
} from '../src/index';

function quietState(overrides: Partial<StateMergeRush>): StateMergeRush {
  const base = createStateMergeRush(21, { duration: 60, difficulty: 'normal' });
  const cells = new Array<number | null>(16).fill(null);
  return {
    ...base,
    cells,
    timeLeftMs: 60000,
    durationMs: 60000,
    spawnMs: 1150,
    spawnProgressMs: 0,
    score: 0,
    merges: 0,
    ordersDone: 0,
    streak: 0,
    maxTier: 0,
    order: { id: 1, items: [{ tier: 1, count: 1 }], reward: 30, bonusMs: 1000 },
    orderSeq: 1,
    selected: -1,
    rngState: 987654321,
    elapsedMs: 0,
    status: 'playing',
    ...overrides,
  };
}

describe('@games/kernel-merge-rush', () => {
  it('normalizes config, durations and difficulty scaling', () => {
    expect(normalizeConfigMergeRush(null)).toEqual({ duration: 60, difficulty: 'normal' });
    expect(normalizeConfigMergeRush({ duration: 90, difficulty: 'hard' })).toEqual({ duration: 90, difficulty: 'hard' });
    expect(normalizeConfigMergeRush({ duration: 45, difficulty: 'weird' })).toEqual({ duration: 60, difficulty: 'normal' });
    expect(MERGE_RUSH_DURATIONS[30].ms).toBe(30000);
    expect(MERGE_RUSH_DURATIONS[90].ms).toBe(90000);
    expect(mergeRushOrderMaxTier('easy', 0)).toBe(1);
    expect(mergeRushOrderMaxTier('easy', 10)).toBe(2);
    expect(mergeRushOrderMaxTier('normal', 3)).toBe(2);
    expect(mergeRushOrderMaxTier('normal', 99)).toBe(3);
    expect(mergeRushOrderMaxTier('hard', 0)).toBe(2);
    expect(mergeRushOrderMaxTier('hard', 99)).toBe(4);
    expect(MERGE_RUSH_DIFFICULTIES.hard.spawnMs).toBeLessThan(MERGE_RUSH_DIFFICULTIES.easy.spawnMs);
  });

  it('creates deterministic boards and never starts with a completed order', () => {
    const a = createStateMergeRush(77, { duration: 60, difficulty: 'normal' });
    const b = createStateMergeRush(77, { duration: 60, difficulty: 'normal' });
    expect(a).toEqual(b);
    expect(a.rows * a.cols).toBe(16);
    expect(a.timeLeftMs).toBe(60000);
    expect(a.status).toBe('playing');
    expect(a.order.id).toBeGreaterThanOrEqual(1);
    for (const difficulty of ['easy', 'normal', 'hard'] as const) {
      for (let seed = 1; seed <= 20; seed++) {
        const s = createStateMergeRush(seed, { duration: 30, difficulty });
        expect(s.cells).toHaveLength(16);
        const counts = mergeRushCounts(s);
        const complete = s.order.items.every((item) => (counts[item.tier] ?? 0) >= item.count);
        expect(complete).toBe(false);
        expect(s.ordersDone).toBe(0);
        expect(s.score).toBe(0);
        expect(s.streak).toBe(0);
        expect(s.timeLeftMs).toBeLessThanOrEqual(30000);
        expect(s.order.items.every((item) => item.tier >= 1 && item.tier <= MERGE_RUSH_DIFFICULTIES[difficulty].maxOrderTier)).toBe(true);
      }
    }
    expect(createStateMergeRush(1, { duration: 30, difficulty: 'hard' }).durationMs).toBe(30000);
  });

  it('selects, moves, merges and auto-delivers completing orders', () => {
    const state = quietState({
      cells: [0, 0, ...new Array<number | null>(14).fill(null)],
      timeLeftMs: 20000,
    });
    const r1 = dispatchMergeRush(state, { type: 'tap', index: 0 });
    expect(r1.events).toEqual([{ type: 'select', index: 0 }]);
    expect(r1.state.selected).toBe(0);
    const r2 = dispatchMergeRush(r1.state, { type: 'tap', index: 1 });
    expect(r2.events[0]).toMatchObject({ type: 'merge', from: 0, to: 1, tier: 0, newTier: 1, points: 20 });
    // merging produced the requested tier-1 tile and immediately delivered the order
    expect(r2.state.cells.every((c) => c === null)).toBe(true);
    expect(r2.state.ordersDone).toBe(1);
    expect(r2.state.streak).toBe(1);
    expect(r2.state.score).toBe(50);
    expect(r2.state.timeLeftMs).toBe(21000);
    expect(r2.state.order.id).toBe(2);
    const deliverEv = r2.events.find((e) => e.type === 'deliver');
    expect(deliverEv).toMatchObject({ type: 'deliver', orderId: 1, reward: 30, points: 30, streak: 1, bonusMs: 1000 });
    expect(state.cells[0]).toBe(0);
    expect(state.score).toBe(0);
    const twin = dispatchMergeRush(
      dispatchMergeRush(JSON.parse(JSON.stringify(state)), { type: 'tap', index: 0 }).state,
      { type: 'tap', index: 1 },
    );
    expect(twin.state).toEqual(r2.state);
    expect(twin.events).toEqual(r2.events);
  });

  it('moves tiles to empty cells, deselects and switches mismatched selections', () => {
    const state = quietState({
      cells: [0, 1, null, ...new Array<number | null>(13).fill(null)],
      order: { id: 1, items: [{ tier: 2, count: 1 }], reward: 30, bonusMs: 1000 },
    });
    const sel = dispatchMergeRush(state, { type: 'tap', index: 0 });
    const move = dispatchMergeRush(sel.state, { type: 'tap', index: 2 });
    expect(move.state.cells[0]).toBeNull();
    expect(move.state.cells[2]).toBe(0);
    expect(move.events).toEqual([{ type: 'move', from: 0, to: 2, tier: 0 }]);
    const s2 = dispatchMergeRush(move.state, { type: 'tap', index: 1 });
    const s3 = dispatchMergeRush(s2.state, { type: 'tap', index: 2 });
    expect(s3.events).toEqual([{ type: 'select', index: 2 }]);
    expect(s3.state.score).toBe(0);
    const again = dispatchMergeRush(s3.state, { type: 'tap', index: 2 });
    expect(again.events).toEqual([{ type: 'deselect' }]);
    const des = dispatchMergeRush(again.state, { type: 'deselect' });
    expect(des.events).toEqual([]);
    expect(des.state).toBe(again.state);
  });

  it('awards streak bonuses and caps bonus time at the full duration', () => {
    const state = quietState({
      cells: [0, 0],
      streak: 2,
      timeLeftMs: 59900,
      durationMs: 60000,
    });
    const a = dispatchMergeRush(state, { type: 'tap', index: 0 });
    const b = dispatchMergeRush(a.state, { type: 'tap', index: 1 });
    expect(b.state.streak).toBe(3);
    expect(b.state.score).toBe(70); // 20 merge + 30 reward + 20 streak bonus
    expect(b.state.timeLeftMs).toBe(60000);
    const ev = b.events.find((e) => e.type === 'deliver');
    expect(ev).toMatchObject({ points: 50, streak: 3, bonusMs: 1000 });
  });

  it('rejects invalid taps, max-tier merges and merges on finished runs', () => {
    const state = quietState({
      cells: [6, 6, ...new Array<number | null>(14).fill(null)],
      order: { id: 1, items: [{ tier: 7, count: 1 }], reward: 10, bonusMs: 100 },
    });
    const frozen = JSON.stringify(state);
    for (const cmd of [
      { type: 'tap', index: -1 },
      { type: 'tap', index: 16 },
      { type: 'tap', index: 2.5 },
      { type: 'tap', index: 3 },
      { type: 'deliver' },
    ] as const) {
      const res = dispatchMergeRush(state, cmd as Parameters<typeof dispatchMergeRush>[1]);
      expect(res.events).toEqual([]);
      expect(res.state).toBe(state);
    }
    expect(JSON.stringify(state)).toBe(frozen);
    const s1 = dispatchMergeRush(state, { type: 'tap', index: 0 });
    const s2 = dispatchMergeRush(s1.state, { type: 'tap', index: 1 });
    expect(s2.events).toEqual([{ type: 'select', index: 1 }]);
    expect(s2.state.score).toBe(0);
    expect(s2.state.cells[0]).toBe(6);
    const over = dispatchMergeRush({ ...state, status: 'over' }, { type: 'tap', index: 0 });
    expect(over.events).toEqual([]);
    expect(over.state.selected).toBe(-1);
  });

  it('resolves a manually completed order through the deliver command', () => {
    const state = quietState({
      cells: [1, null, null, ...new Array<number | null>(13).fill(null)],
    });
    const res = dispatchMergeRush(state, { type: 'deliver' });
    expect(res.state.ordersDone).toBe(1);
    expect(res.state.cells.every((c) => c === null)).toBe(true);
    expect(res.events[0]).toMatchObject({ type: 'deliver', orderId: 1 });
    expect(res.state.order.id).toBe(2);
    expect(res.state.selected).toBe(-1);
  });

  it('spawns deterministically over time and fills empty cells only', () => {
    const state = quietState({ spawnMs: 1000, spawnProgressMs: 0, rngState: 555 });
    const a0 = tickMergeRush(state, 999);
    expect(a0.state.cells.every((c) => c === null)).toBe(true);
    expect(a0.state.spawnProgressMs).toBe(999);
    expect(a0.state.timeLeftMs).toBe(59001);
    const a1 = tickMergeRush(a0.state, 1);
    const spawned = a1.events.filter((e) => e.type === 'spawn');
    expect(spawned).toHaveLength(1);
    expect(spawned[0]).toMatchObject({ type: 'spawn', tier: 0 });
    expect(a1.state.cells.filter((c) => c !== null)).toHaveLength(1);
    expect(a1.state.spawnProgressMs).toBe(0);
    const twin = tickMergeRush(tickMergeRush(JSON.parse(JSON.stringify(state)), 999).state, 1);
    expect(twin.state).toEqual(a1.state);
    expect(twin.events).toEqual(a1.events);

    const fullCells = new Array<number | null>(16).fill(0);
    const blocked = quietState({
      cells: fullCells,
      spawnMs: 1000,
      spawnProgressMs: 0,
      rngState: 555,
      order: { id: 1, items: [{ tier: 5, count: 1 }], reward: 30, bonusMs: 1000 },
    });
    const res = tickMergeRush(blocked, 1500);
    expect(res.events.some((e) => e.type === 'spawn')).toBe(false);
    expect(res.state.rngState).toBe(555);
    expect(res.state.spawnProgressMs).toBe(780);
    expect(res.state.cells.every((c) => c === 0)).toBe(true);
  });

  it('ends when the timer runs out and ignores later ticks', () => {
    const state = quietState({
      timeLeftMs: 60,
      spawnMs: 5000,
      order: { id: 1, items: [{ tier: 5, count: 1 }], reward: 30, bonusMs: 1000 },
    });
    const res = tickMergeRush(state, 100);
    expect(res.state.status).toBe('over');
    expect(res.state.timeLeftMs).toBe(0);
    expect(res.events.filter((e) => e.type === 'over')).toHaveLength(1);
    const overEv = res.events.find((e) => e.type === 'over');
    expect(overEv).toMatchObject({ type: 'over', score: 0, ordersDone: 0 });
    const again = tickMergeRush(res.state, 5000);
    expect(again.state).toBe(res.state);
    expect(again.events).toEqual([]);
    expect(tickMergeRush(state, 0).state).toBe(state);
    expect(tickMergeRush(state, Number.NaN).state).toBe(state);
  });

  it('keeps bonus time earned during a spawn tick instead of overwriting it', () => {
    let seed = 1;
    while (new Rng(seed).next() >= MERGE_RUSH_DIFFICULTIES.hard.tierOneChance) seed += 1;
    const state = quietState({
      config: { duration: 60, difficulty: 'hard' },
      spawnMs: 500,
      spawnProgressMs: 0,
      rngState: seed,
      timeLeftMs: 900,
      durationMs: 60000,
      order: { id: 1, items: [{ tier: 1, count: 1 }], reward: 30, bonusMs: 1000 },
    });
    const res = tickMergeRush(state, 600);
    expect(res.events.some((e) => e.type === 'spawn' && e.tier === 1)).toBe(true);
    expect(res.state.ordersDone).toBe(1);
    expect(res.state.status).toBe('playing');
    // 900 - 600 = 300 left, + round(1000 * 0.75) = 1050
    expect(res.state.timeLeftMs).toBe(1050);
    expect(res.state.score).toBeGreaterThan(0);
  });

  it('round-trips state through JSON and keeps spawn seed in sync', () => {
    const base = createStateMergeRush(64, { duration: 30, difficulty: 'normal' });
    const copy: StateMergeRush = JSON.parse(JSON.stringify(base));
    const a = tickMergeRush(base, 3000);
    const b = tickMergeRush(copy, 3000);
    expect(a.state).toEqual(b.state);
    expect(a.events).toEqual(b.events);
    expect(a.state.timeLeftMs).toBe(27000);
  });
});