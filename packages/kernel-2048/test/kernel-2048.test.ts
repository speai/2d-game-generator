import { describe, expect, it } from 'vitest';
import { Rng, runReplay } from '@games/core';
import { kernel2048 } from '../src/kernel';
import type { Direction, Event2048, State2048, Tile2048 } from '../src/types';

function gridOf(values: number[][], overrides: Partial<State2048> = {}): State2048 {
  const tiles: Tile2048[] = [];
  let id = 1;
  values.forEach((row, r) =>
    row.forEach((v, c) => {
      if (v > 0) tiles.push({ id: id++, value: v, r, c });
    }),
  );
  return {
    size: values.length,
    tiles,
    nextTileId: id,
    score: 0,
    moves: 0,
    target: 2048,
    targetReached: false,
    status: 'playing',
    rngState: 42,
    ...overrides,
  };
}

function tileAt(state: State2048, r: number, c: number): Tile2048 | undefined {
  return state.tiles.find((t) => t.r === r && t.c === c);
}

function move(state: State2048, dir: Direction) {
  return kernel2048.dispatch(state, { type: 'move', dir });
}

function mergedEvents(events: readonly Event2048[]) {
  return events.filter((e): e is Extract<Event2048, { type: 'merge' }> => e.type === 'merge');
}

describe('kernel-2048: initial state', () => {
  it('spawns two tiles with ids 1 and 2 and keeps RNG state', () => {
    const s = kernel2048.createInitialState(123, {});
    expect(s.tiles).toHaveLength(2);
    expect(s.tiles.map((t) => t.id)).toEqual([1, 2]);
    expect(s.tiles.every((t) => t.value === 2 || t.value === 4)).toBe(true);
    expect(s.score).toBe(0);
    expect(s.status).toBe('playing');
    expect(s.nextTileId).toBe(3);
  });

  it('is deterministic for the same seed', () => {
    expect(kernel2048.createInitialState(777, {})).toEqual(kernel2048.createInitialState(777, {}));
  });

  it('supports other board sizes', () => {
    const s = kernel2048.createInitialState(5, { size: 3 });
    expect(s.size).toBe(3);
    expect(s.tiles.every((t) => t.r < 3 && t.c < 3)).toBe(true);
  });
});

describe('kernel-2048: movement & merging', () => {
  it('merges equal tiles once per move and does not chain', () => {
    const s = gridOf([
      [2, 2, 4, 4],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const { state, events } = move(s, 'left');

    // id1 (2) + id2 (2) -> 4 at (0,0); id3 (4) + id4 (4) -> 8 at (0,1)
    expect(state.tiles.find((t) => t.id === 1)).toMatchObject({ value: 4, r: 0, c: 0 });
    expect(state.tiles.find((t) => t.id === 3)).toMatchObject({ value: 8, r: 0, c: 1 });
    expect(state.tiles.some((t) => t.id === 2 || t.id === 4)).toBe(false);
    expect(state.score).toBe(12);
    expect(state.moves).toBe(1);

    const merges = mergedEvents(events).flatMap((e) => e.merges);
    expect(merges).toHaveLength(2);
    expect(merges.map((m) => m.value)).toEqual([4, 8]);

    const spawn = events.find((e) => e.type === 'spawn');
    expect(spawn).toBeDefined();
    expect(state.tiles).toHaveLength(3); // two survivors + one spawned tile
    expect(events.some((e) => e.type === 'score')).toBe(true);
  });

  it('does not merge a freshly merged tile again in the same move', () => {
    const s = gridOf([
      [2, 2, 4, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const { state } = move(s, 'left');
    expect(state.tiles.find((t) => t.id === 1)).toMatchObject({ value: 4, r: 0, c: 0 });
    expect(state.tiles.find((t) => t.id === 3)).toMatchObject({ value: 4, r: 0, c: 1 });
    expect(state.score).toBe(4);
  });

  it('merges two pairs of identical tiles in one row', () => {
    const s = gridOf([
      [2, 2, 2, 2],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const { state } = move(s, 'left');
    expect(state.tiles.find((t) => t.id === 1)).toMatchObject({ value: 4, r: 0, c: 0 });
    expect(state.tiles.find((t) => t.id === 3)).toMatchObject({ value: 4, r: 0, c: 1 });
    expect(state.score).toBe(8);
  });

  it('moves and merges toward the right edge', () => {
    const s = gridOf([
      [2, 2, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const { state } = move(s, 'right');
    // The tile closer to the edge (id2 at c=1) survives; the other one slides into it.
    expect(tileAt(state, 0, 3)).toMatchObject({ id: 2, value: 4 });
    expect(state.tiles.some((t) => t.id === 1)).toBe(false);
    expect(state.score).toBe(4);
  });

  it('moves vertically (up/down)', () => {
    const s = gridOf([
      [8, 0, 0, 0],
      [8, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const up = move(s, 'up').state;
    expect(up.tiles.find((t) => t.id === 1)).toMatchObject({ value: 16, r: 0, c: 0 });

    const s2 = gridOf([
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [4, 0, 0, 0],
      [4, 0, 0, 0],
    ]);
    const down = move(s2, 'down').state;
    expect(tileAt(down, 3, 0)).toMatchObject({ value: 8 });
    expect(tileAt(down, 2, 0)?.value).not.toBe(4);
    expect(down.score).toBe(8);
  });

  it('returns the same state and an invalid event when nothing can move', () => {
    const s = gridOf([
      [2, 4, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const res = move(s, 'left');
    expect(res.state).toBe(s);
    expect(res.events).toEqual([{ type: 'invalid' }]);
  });

  it('ignores commands after game over', () => {
    const s = gridOf(
      [
        [2, 4, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
      { status: 'over' },
    );
    expect(kernel2048.isTerminal(s)).toBe(true);
    expect(move(s, 'right').events).toEqual([{ type: 'invalid' }]);
  });

  it('emits target once when reaching the target value', () => {
    const s = gridOf([
      [1024, 1024, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const first = move(s, 'left');
    expect(first.state.targetReached).toBe(true);
    expect(first.events.some((e) => e.type === 'target')).toBe(true);

    // target event is not repeated on later moves
    let state = first.state;
    for (const dir of ['down', 'right', 'up', 'left'] as Direction[]) {
      const r = move(state, dir);
      expect(r.events.some((e) => e.type === 'target')).toBe(false);
      state = r.state;
    }
  });
});

describe('kernel-2048: game over', () => {
  it('detects a full board with no merges and emits gameover', () => {
    // After moving left: row3 becomes [4, 8, 16, _] and the spawned 2 lands at (3,3),
    // leaving a full board with no adjacent equals.
    const s = gridOf([
      [2, 4, 2, 4],
      [4, 2, 4, 2],
      [2, 4, 2, 4],
      [2, 2, 8, 16],
    ]);

    // Pick an RNG state whose next draw spawns a 2 (>= 0.1).
    let seed = 1;
    while (new Rng(seed).next() < 0.1) seed++;

    const res = move({ ...s, rngState: seed }, 'left');
    expect(res.events.some((e) => e.type === 'gameover')).toBe(true);
    expect(res.state.status).toBe('over');
    expect(kernel2048.isTerminal(res.state)).toBe(true);
    expect(tileAt(res.state, 3, 3)?.value).toBe(2);
    expect(res.state.tiles).toHaveLength(16);
  });
});

describe('kernel-2048: replay & checksum', () => {
  it('replays the same command log to the identical state', () => {
    const commands = ['left', 'down', 'right', 'up', 'left', 'left', 'down', 'right'] as const;
    const log = {
      kernelId: kernel2048.id,
      kernelVersion: kernel2048.version,
      seed: 2026,
      config: {},
      commands: commands.map((dir) => ({ type: 'move' as const, dir })),
    };

    const a = runReplay(kernel2048, log);
    const b = runReplay(kernel2048, log);
    expect(a).toEqual(b);
    expect(kernel2048.checksum(a)).toBe(kernel2048.checksum(b));

    // Step-by-step dispatch matches replay
    let state = kernel2048.createInitialState(log.seed, log.config);
    for (const cmd of log.commands) state = kernel2048.dispatch(state, cmd).state;
    expect(kernel2048.checksum(state)).toBe(kernel2048.checksum(a));
  });

  it('produces different checksums for different command orders', () => {
    let a = kernel2048.createInitialState(11, {});
    let b = kernel2048.createInitialState(11, {});
    a = move(a, 'left').state;
    a = move(a, 'down').state;
    b = move(b, 'down').state;
    b = move(b, 'left').state;
    expect(kernel2048.checksum(a)).not.toBe(kernel2048.checksum(b));
  });
});