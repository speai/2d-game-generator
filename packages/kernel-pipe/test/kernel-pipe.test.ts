import { describe, expect, it } from 'vitest';
import {
  PIPE_E,
  PIPE_N,
  PIPE_S,
  PIPE_W,
  flowCells,
  generateSolvedMasks,
  isPipeConnected,
  kernelPipe,
  normalizeConfigPipe,
  rotateMaskClockwise,
  rotateMaskCounterClockwise,
  type PipeSize,
  type StatePipe,
} from '../src';

describe('kernel-pipe: mask rotation', () => {
  it('rotates clockwise N→E→S→W→N', () => {
    expect(rotateMaskClockwise(PIPE_N)).toBe(PIPE_E);
    expect(rotateMaskClockwise(PIPE_E)).toBe(PIPE_S);
    expect(rotateMaskClockwise(PIPE_S)).toBe(PIPE_W);
    expect(rotateMaskClockwise(PIPE_W)).toBe(PIPE_N);
  });

  it('rotates counter-clockwise as the inverse', () => {
    expect(rotateMaskCounterClockwise(PIPE_N)).toBe(PIPE_W);
    expect(rotateMaskCounterClockwise(PIPE_E)).toBe(PIPE_N);
    expect(rotateMaskCounterClockwise(PIPE_W)).toBe(PIPE_S);
  });

  it('four quarter turns return any tile to its original shape', () => {
    for (let mask = 0; mask < 16; mask++) {
      let m = mask;
      for (let i = 0; i < 4; i++) m = rotateMaskClockwise(m);
      expect(m).toBe(mask);
      expect(rotateMaskCounterClockwise(rotateMaskClockwise(mask))).toBe(mask);
    }
  });

  it('preserves the number of openings', () => {
    for (let mask = 0; mask < 16; mask++) {
      const count = (m: number): number => [1, 2, 4, 8].filter((b) => (m & b) !== 0).length;
      expect(count(rotateMaskClockwise(mask))).toBe(count(mask));
    }
  });
});

describe('kernel-pipe: flow & connection checks', () => {
  it('connects a straight row from start to goal', () => {
    const size = 4;
    const tiles = new Array<number>(16).fill(0);
    // Row 0: horizontal pipe through every cell; remaining rows irrelevant.
    tiles[0] = PIPE_E;
    tiles[1] = PIPE_E | PIPE_W;
    tiles[2] = PIPE_E | PIPE_W;
    tiles[3] = PIPE_W;
    expect(flowCells(tiles, size, 0)).toEqual([0, 1, 2, 3]);
    expect(isPipeConnected(tiles, size)).toBe(false); // goal (15) is not on that row
  });

  it('connects start to goal along a bent path', () => {
    const size = 4;
    const tiles = new Array<number>(16).fill(0);
    tiles[0] = PIPE_E | PIPE_S;
    tiles[1] = PIPE_E | PIPE_W;
    tiles[2] = PIPE_E | PIPE_W;
    tiles[3] = PIPE_W | PIPE_S;
    tiles[7] = PIPE_N | PIPE_S;
    tiles[11] = PIPE_N | PIPE_S;
    tiles[15] = PIPE_N;
    expect(flowCells(tiles, size, 0)).toEqual([0, 1, 2, 3, 7, 11, 15]);
    expect(isPipeConnected(tiles, size)).toBe(true);
  });

  it('does not connect mismatched openings', () => {
    const size = 4;
    const tiles = new Array<number>(16).fill(0);
    tiles[0] = PIPE_E;
    tiles[1] = PIPE_N; // does not accept from the west
    tiles[2] = PIPE_E | PIPE_W;
    tiles[3] = PIPE_W;
    expect(flowCells(tiles, size, 0)).toEqual([0]);
    expect(isPipeConnected(tiles, size)).toBe(false);
  });

  it('ignores openings that point off the board', () => {
    const size = 4;
    const tiles = new Array<number>(16).fill(0);
    tiles[0] = PIPE_W | PIPE_N;
    expect(flowCells(tiles, size, 0)).toEqual([0]);
  });

  it('returns no flow for a mismatched tile array', () => {
    expect(flowCells([], 4)).toEqual([]);
  });
});

describe('kernel-pipe: generation', () => {
  it('normalizes config sizes to 4 / 5 / 6 with default 4', () => {
    expect(normalizeConfigPipe(undefined)).toBe(4);
    expect(normalizeConfigPipe({ size: 5 })).toBe(5);
    expect(normalizeConfigPipe({ size: 6 })).toBe(6);
    expect(normalizeConfigPipe({ size: 99 })).toBe(4);
  });

  it('solved spanning-tree masks connect every cell for each size and several seeds', () => {
    for (const size of [4, 5, 6] as PipeSize[]) {
      for (const seed of [1, 7, 42, 999, 20261218]) {
        const masks = generateSolvedMasks(seed, size);
        expect(masks.length).toBe(size * size);
        expect(masks.every((m) => m > 0 && m < 16)).toBe(true);
        const flow = flowCells(masks, size, 0);
        expect(flow.length).toBe(size * size);
        expect(isPipeConnected(masks, size)).toBe(true);
      }
    }
  });

  it('generation is deterministic per seed', () => {
    expect(generateSolvedMasks(123, 5)).toEqual(generateSolvedMasks(123, 5));
    expect(generateSolvedMasks(123, 5)).not.toEqual(generateSolvedMasks(124, 5));
  });

  it('createInitialState sets counters and board shape', () => {
    const s = kernelPipe.createInitialState(42, { size: 5 });
    expect(s.size).toBe(5);
    expect(s.tiles.length).toBe(25);
    expect(s.moves).toBe(0);
    expect(s.start).toBe(0);
    expect(s.goal).toBe(24);
  });

  it('same seed reproduces the exact same scrambled board', () => {
    const a = kernelPipe.createInitialState(77, { size: 4 });
    const b = kernelPipe.createInitialState(77, { size: 4 });
    expect(a).toEqual(b);
  });

  it('different seeds usually produce different boards', () => {
    const a = kernelPipe.createInitialState(1, { size: 4 });
    const b = kernelPipe.createInitialState(2, { size: 4 });
    expect(a.tiles).not.toEqual(b.tiles);
  });
});

describe('kernel-pipe: dispatch', () => {
  function stateFrom(tiles: number[], size: PipeSize): StatePipe {
    return {
      size,
      tiles,
      moves: 0,
      start: 0,
      goal: size * size - 1,
      status: 'playing',
    };
  }

  it('rotates one tile clockwise by default and increments moves', () => {
    const tiles = new Array<number>(16).fill(PIPE_N | PIPE_S);
    const s = stateFrom(tiles, 4);
    const res = kernelPipe.dispatch(s, { type: 'rotate', index: 0 });
    expect(res.events[0]).toEqual({ type: 'rotate', index: 0, mask: PIPE_E | PIPE_W });
    expect(res.state.tiles[0]).toBe(PIPE_E | PIPE_W);
    expect(res.state.moves).toBe(1);
    expect(s.tiles[0]).toBe(PIPE_N | PIPE_S); // input not mutated
  });

  it('supports counter-clockwise rotation', () => {
    const s = stateFrom(new Array<number>(16).fill(PIPE_N), 4);
    const res = kernelPipe.dispatch(s, { type: 'rotate', index: 5, dir: -1 });
    expect(res.state.tiles[5]).toBe(PIPE_W);
  });

  it('rejects out-of-range indexes with an invalid event', () => {
    const s = stateFrom(new Array<number>(16).fill(PIPE_N), 4);
    expect(kernelPipe.dispatch(s, { type: 'rotate', index: -1 }).events).toEqual([{ type: 'invalid' }]);
    expect(kernelPipe.dispatch(s, { type: 'rotate', index: 16 }).events).toEqual([{ type: 'invalid' }]);
    expect(kernelPipe.dispatch(s, { type: 'rotate', index: 1.5 }).events).toEqual([{ type: 'invalid' }]);
  });

  it('wins the moment source connects to the goal and emits a win event', () => {
    const size: PipeSize = 4;
    const solved = generateSolvedMasks(7, size);
    // Find a tile whose shape actually changes under a quarter turn.
    const idx = solved.findIndex((m) => rotateMaskClockwise(m) !== m);
    expect(idx).toBeGreaterThanOrEqual(0);
    // Pre-rotate that tile one step away from solved: one clockwise turn restores it.
    const tiles = solved.slice();
    tiles[idx] = rotateMaskCounterClockwise(solved[idx] as number);
    const s = stateFrom(tiles, size);
    expect(s.tiles).not.toEqual(solved);
    const res = kernelPipe.dispatch(s, { type: 'rotate', index: idx });
    expect(res.state.status).toBe('won');
    expect(res.events).toContainEqual({ type: 'win', moves: 1 });
    expect(res.state.tiles).toEqual(solved);
  });

  it('ignores rotations after winning', () => {
    const solved = generateSolvedMasks(9, 4);
    const s: StatePipe = { ...stateFrom(solved, 4), status: 'won' };
    const res = kernelPipe.dispatch(s, { type: 'rotate', index: 0 });
    expect(res.events).toEqual([{ type: 'invalid' }]);
    expect(res.state).toBe(s);
  });

  it('reset restores the given tiles and zeroes moves', () => {
    const tiles = new Array<number>(16).fill(PIPE_N);
    const s: StatePipe = { ...stateFrom(tiles, 4), moves: 9 };
    const res = kernelPipe.dispatch(s, { type: 'reset', tiles });
    expect(res.state.moves).toBe(0);
    expect(res.state.tiles).toEqual(tiles);
    expect(kernelPipe.dispatch(s, { type: 'reset', tiles: [1] }).events).toEqual([{ type: 'invalid' }]);
  });
});