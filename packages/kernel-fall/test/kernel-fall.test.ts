import { describe, expect, it } from 'vitest';
import {
  FALL_LOCK_DELAY_MS,
  createStateFall,
  dispatchFall,
  fallCollides,
  fallGhostRow,
  fallIntervalMs,
  fallPieceCells,
  normalizeConfigFall,
  type StateFall,
} from '../src';

function run(state: StateFall, cmd: Parameters<typeof dispatchFall>[1]) {
  return dispatchFall(state, cmd);
}

describe('kernel-fall', () => {
  it('normalizes board presets, speed and preview', () => {
    expect(normalizeConfigFall(null)).toEqual({ board: '10x20', cols: 10, rows: 20, speed: 'normal', preview: 3 });
    expect(normalizeConfigFall({ board: '8x16', speed: 'fast', preview: 1 })).toEqual({
      board: '8x16',
      cols: 8,
      rows: 16,
      speed: 'fast',
      preview: 1,
    });
    expect(normalizeConfigFall({ board: 'weird', speed: 'warp', preview: 9 }).board).toBe('10x20');
    expect(normalizeConfigFall({ preview: 2 }).preview).toBe(3);
  });

  it('ramps gravity with level and clamps to the per-speed floor', () => {
    expect(fallIntervalMs(1, 'normal')).toBeGreaterThan(fallIntervalMs(4, 'normal'));
    expect(fallIntervalMs(1, 'slow')).toBeGreaterThan(fallIntervalMs(1, 'normal'));
    expect(fallIntervalMs(1, 'normal')).toBeGreaterThan(fallIntervalMs(1, 'fast'));
    expect(fallIntervalMs(99, 'fast')).toBe(70);
    expect(fallIntervalMs(99, 'normal')).toBe(95);
    expect(fallIntervalMs(99, 'slow')).toBe(130);
  });

  it('creates deterministic boards with a seven-bag queue', () => {
    const a = createStateFall(12345);
    const b = createStateFall(12345);
    expect(a).toEqual(b);
    expect(a.board).toHaveLength(20);
    expect(a.board[0]).toHaveLength(10);
    expect(a.queue.length).toBeGreaterThanOrEqual(a.preview + 1);

    // Spawn the active piece and six successors without line clears.
    const seen: number[] = [a.active!.kind];
    let state = a;
    for (let i = 0; i < 6; i++) {
      const res = run(state, { type: 'hard' });
      state = res.state;
      const spawned = res.events.find((e) => e.type === 'spawned');
      expect(spawned).toBeTruthy();
      if (spawned && spawned.type === 'spawned') seen.push(spawned.kind);
    }
    expect(state.status).toBe('playing');
    expect(new Set(seen).size).toBe(7);
    expect(seen.slice().sort((x, y) => x - y)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('moves, blocks at walls and kicks rotations back inside the board', () => {
    let state = createStateFall(7);
    state = run(state, { type: 'left' }).state;
    const left = state.active!.c;
    for (let i = 0; i < 12; i++) state = run(state, { type: 'left' }).state;
    expect(state.active!.c).toBe(0);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(run(state, { type: 'left' }).events).toEqual([]);

    for (let i = 0; i < 20; i++) state = run(state, { type: 'right' }).state;
    const cols = state.cols;
    expect(state.active!.c).toBeLessThanOrEqual(cols - 1);
    expect(run(state, { type: 'right' }).events).toEqual([]);

    // An I block rotated to vertical at the right edge must kick left when
    // rotating back to horizontal.
    const vertical: StateFall = {
      ...state,
      active: { kind: 0, rot: 1, r: 2, c: cols - 1 },
    };
    const rotated = run(vertical, { type: 'rotate', dir: 1 });
    expect(rotated.events[0]).toEqual({ type: 'rotated', kicks: expect.any(Number) });
    expect(rotated.state.active!.rot).toBe(2);
    expect(rotated.state.active!.c).toBe(cols - 4);
    expect(fallCollides(rotated.state.board, rotated.state.active!)).toBe(false);
  });

  it('drops softly and hard, updates the ghost row, locks and resets hold', () => {
    let state = createStateFall(99);
    const kind = state.active!.kind;
    const startRow = state.active!.r;
    const ghost = fallGhostRow(state)!;
    expect(ghost).toBeGreaterThan(startRow);

    const held = run(state, { type: 'hold' });
    expect(held.events[0]).toEqual({ type: 'held', kind, activeKind: state.queue[0] });
    state = held.state;
    expect(state.hold).toBe(kind);
    expect(state.canHold).toBe(false);
    expect(run(state, { type: 'hold' }).events).toEqual([]);

    const soft = run(state, { type: 'soft' });
    expect(soft.events[0]).toEqual({ type: 'soft', row: state.active!.r + 1 });
    expect(soft.state.score).toBe(1);
    state = soft.state;

    const activeNow = state.active!;
    const expectedGhost = fallGhostRow(state)!;
    const hard = run(state, { type: 'hard' });
    const hardEv = hard.events.find((e) => e.type === 'hard');
    expect(hardEv && hardEv.type === 'hard' ? hardEv.distance : -1).toBe(expectedGhost - activeNow.r);
    expect(hard.events.some((e) => e.type === 'locked')).toBe(true);
    expect(hard.state.canHold).toBe(true);
    expect(hard.state.board.some((row) => row.some((v) => v !== 0))).toBe(true);
    expect(hard.state.score).toBeGreaterThanOrEqual(1 + (expectedGhost - activeNow.r) * 2);
    expect(hard.state.active).not.toBeNull();
  });

  it('clears full lines, scores by level and levels up every ten lines', () => {
    const base = createStateFall(5);
    const rows = base.rows;
    const cols = base.cols;
    const board = base.board.map((row) => row.slice());
    for (let c = 4; c < cols; c++) board[rows - 1]![c] = 2;
    board[rows - 2]![9] = 4; // marker that should fall into the cleared row's place
    const staged: StateFall = {
      ...base,
      board,
      active: { kind: 0, rot: 0, r: rows - 2, c: 0 }, // horizontal I above cols 0..3
      lines: 9,
      level: 1,
    };
    const res = run(staged, { type: 'hard' });
    const locked = res.events.find((e) => e.type === 'locked');
    expect(locked).toBeTruthy();
    if (locked && locked.type === 'locked') {
      expect(locked.cleared).toBe(1);
      expect(locked.rows).toEqual([rows - 1]);
      expect(locked.scoreDelta).toBe(100);
      expect(locked.lines).toBe(10);
      expect(locked.level).toBe(2);
    }
    expect(res.state.lines).toBe(10);
    expect(res.state.level).toBe(2);
    expect(res.state.board[rows - 1]![9]).toBe(4);
    expect(res.state.board[rows - 1]!.filter((v) => v !== 0)).toEqual([4]);
    expect(res.state.board[rows - 2]!.every((v) => v === 0)).toBe(true);
  });

  it('holds grounded pieces for the lock delay before locking', () => {
    let state = createStateFall(11);
    const rows = state.rows;
    state = {
      ...state,
      active: { kind: 1, rot: 0, r: rows - 2, c: 0 }, // O piece resting on the floor
    };
    state = run(state, { type: 'tick', ms: 250 }).state;
    state = run(state, { type: 'tick', ms: 100 }).state;
    expect(state.active).not.toBeNull();
    expect(state.lockMs).toBe(FALL_LOCK_DELAY_MS - 100);
    const locked = run(state, { type: 'tick', ms: 150 });
    expect(locked.events.some((e) => e.type === 'locked')).toBe(true);
    expect(locked.state.board[rows - 1]!.slice(0, 2)).toEqual([2, 2]);
  });

  it('caps lock resets, pauses cleanly and ends when the spawn collides', () => {
    let state = createStateFall(21);
    const rows = state.rows;
    state = { ...state, active: { kind: 1, rot: 0, r: rows - 2, c: 4 } };
    for (let i = 0; i < 10; i++) state = run(state, { type: 'left' }).state;
    expect(state.lockResets).toBeLessThanOrEqual(8);
    for (let i = 0; i < 10; i++) state = run(state, { type: 'right' }).state;
    expect(state.lockResets).toBeLessThanOrEqual(8);

    const paused = run(state, { type: 'pause' });
    expect(paused.state.status).toBe('paused');
    expect(run(paused.state, { type: 'hard' }).events).toEqual([]);
    expect(run(paused.state, { type: 'tick', ms: 100 }).state).toBe(paused.state);
    const resumed = run(paused.state, { type: 'resume' });
    expect(resumed.state.status).toBe('playing');

    // Fill the top rows (leaving one column open so they are not cleared) so
    // the next spawn collides immediately.
    const full: StateFall = {
      ...resumed.state,
      board: resumed.state.board.map((row, r) => (r < 8 ? row.map((_, c) => (c === 0 ? 0 : 3)) : row)),
    };
    const dead = run(full, { type: 'hard' });
    expect(dead.state.status).toBe('over');
    expect(dead.events.some((e) => e.type === 'over')).toBe(true);
    expect(dead.state.active).toBeNull();
    expect(fallPieceCells({ kind: 0, rot: 0, r: 0, c: 0 })).toHaveLength(4);
  });
});