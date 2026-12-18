import { describe, expect, it } from 'vitest';
import {
  BLOCK_SHAPES,
  anyPlacement,
  canPlace,
  kernelBlock,
  normalizeConfigBlock,
  type BlockPiece,
  type StateBlock,
} from '../src';

function pieceOf(cells: Array<[number, number]>, shape = 0): BlockPiece {
  return { shape, cells };
}

function emptyState(size: 8 | 9 = 8, grid?: number[]): StateBlock {
  return {
    size,
    shapes: 'classic',
    mode: 'classic',
    grid: grid ?? new Array<number>(size * size).fill(0),
    tray: [pieceOf([[0, 0]]), pieceOf([[0, 0], [0, 1]]), pieceOf([[0, 0]])],
    score: 0,
    lines: 0,
    combo: 0,
    bestCombo: 0,
    placed: 0,
    rngState: 1,
    status: 'playing',
  };
}

describe('kernel-block: config & shape sets', () => {
  it('normalizes config with safe defaults', () => {
    expect(normalizeConfigBlock(undefined)).toEqual({ size: 8, shapes: 'classic', mode: 'classic' });
    expect(normalizeConfigBlock({ size: 9, shapes: 'big', mode: 'combo' })).toEqual({ size: 9, shapes: 'big', mode: 'combo' });
    expect(normalizeConfigBlock({ size: 99 as never, shapes: 'x' as never, mode: 'y' as never })).toEqual({ size: 8, shapes: 'classic', mode: 'classic' });
  });

  it('shape sets are non-empty, normalised to origin and big has heavier pieces', () => {
    for (const pack of ['classic', 'big'] as const) {
      const shapes = BLOCK_SHAPES[pack];
      expect(shapes.length).toBeGreaterThanOrEqual(10);
      for (const s of shapes) {
        const minR = Math.min(...s.map(([r]) => r));
        const minC = Math.min(...s.map(([, c]) => c));
        expect(minR).toBe(0);
        expect(minC).toBe(0);
        const keys = new Set(s.map(([r, c]) => `${r},${c}`));
        expect(keys.size).toBe(s.length);
      }
    }
    const maxClassic = Math.max(...BLOCK_SHAPES.classic.map((s) => s.length));
    const maxBig = Math.max(...BLOCK_SHAPES.big.map((s) => s.length));
    expect(maxBig).toBeGreaterThan(maxClassic);
  });

  it('creates an 8×8 board with a 3-piece tray', () => {
    const s = kernelBlock.createInitialState(42);
    expect(s.size).toBe(8);
    expect(s.grid.length).toBe(64);
    expect(s.grid.every((v) => v === 0)).toBe(true);
    expect(s.tray.length).toBe(3);
    expect(s.tray.every((p) => p !== null)).toBe(true);
    expect(s.status).toBe('playing');
  });

  it('is deterministic for the same seed and varies across seeds', () => {
    expect(kernelBlock.createInitialState(5)).toEqual(kernelBlock.createInitialState(5));
    expect(kernelBlock.createInitialState(5).tray).not.toEqual(kernelBlock.createInitialState(6).tray);
  });
});

describe('kernel-block: placement rules', () => {
  it('canPlace checks board bounds and occupied cells', () => {
    const grid = new Array<number>(64).fill(0);
    grid[0] = 1;
    const p = pieceOf([[0, 0], [0, 1]]);
    expect(canPlace(grid, 8, p, 0, 0)).toBe(false);
    expect(canPlace(grid, 8, p, 0, 1)).toBe(true);
    expect(canPlace(grid, 8, p, 0, 7)).toBe(false);
    expect(canPlace(grid, 8, p, -1, 0)).toBe(false);
  });

  it('rejects occupied targets, out-of-range slots and out-of-bounds placements', () => {
    const s = emptyState();
    const occupied = s.grid.slice();
    occupied[0] = 1;
    const blocked = kernelBlock.dispatch({ ...s, grid: occupied }, { type: 'place', slot: 0, row: 0, col: 0 });
    expect(blocked.events).toEqual([{ type: 'invalid' }]);
    expect(kernelBlock.dispatch({ ...s, tray: [null, null, null] }, { type: 'place', slot: 0, row: 0, col: 0 }).events).toEqual([{ type: 'invalid' }]);
    expect(kernelBlock.dispatch(s, { type: 'place', slot: 7, row: 0, col: 0 }).events).toEqual([{ type: 'invalid' }]);
    expect(kernelBlock.dispatch(s, { type: 'place', slot: 1, row: 0, col: 7 }).events).toEqual([{ type: 'invalid' }]);
  });

  it('places a piece and scores its cell count', () => {
    const s = emptyState();
    const res = kernelBlock.dispatch(s, { type: 'place', slot: 1, row: 2, col: 3 });
    expect(res.events[0]).toEqual({ type: 'place', slot: 1, cells: [2 * 8 + 3, 2 * 8 + 4] });
    expect(res.state.grid[19]).toBe(1);
    expect(res.state.grid[20]).toBe(1);
    expect(res.state.score).toBe(2);
    expect(res.state.placed).toBe(1);
    expect(res.state.tray[1]).toBeNull();
    expect(res.state.tray[0]).not.toBeNull();
  });

  it('clears a completed row and awards line points', () => {
    const grid = new Array<number>(64).fill(0);
    for (let c = 0; c < 7; c++) grid[7 * 8 + c] = 1; // row 7 missing col 7
    const s = { ...emptyState(), grid };
    const res = kernelBlock.dispatch(s, { type: 'place', slot: 0, row: 7, col: 7 });
    const clear = res.events.find((e) => e.type === 'clear');
    expect(clear).toEqual({ type: 'clear', rows: [7], cols: [], lines: 1, combo: 1, points: 1 + 10 });
    expect(res.state.grid.slice(56).every((v) => v === 0)).toBe(true);
    expect(res.state.lines).toBe(1);
    expect(res.state.score).toBe(11);
    expect(res.state.combo).toBe(1);
  });

  it('clears a completed column as well', () => {
    const grid = new Array<number>(64).fill(0);
    for (let r = 0; r < 8; r++) grid[r * 8 + 2] = 1;
    const res = kernelBlock.dispatch({ ...emptyState(), grid }, { type: 'place', slot: 1, row: 4, col: 5 });
    expect(res.state.grid[2]).toBe(0);
    expect(res.state.grid[10]).toBe(0);
  });

  it('clears a row and a column with one piece and counts both lines', () => {
    const grid = new Array<number>(64).fill(0);
    for (let c = 0; c < 8; c++) if (c !== 0) grid[0 * 8 + c] = 1;
    for (let r = 1; r < 8; r++) grid[r * 8 + 0] = 1;
    const res = kernelBlock.dispatch({ ...emptyState(), grid }, { type: 'place', slot: 0, row: 0, col: 0 });
    const clear = res.events.find((e) => e.type === 'clear');
    expect(clear).toMatchObject({ rows: [0], cols: [0], lines: 2, combo: 1 });
    expect(res.state.lines).toBe(2);
    expect(res.state.grid[0]).toBe(0);
    expect(res.state.grid[63]).toBe(0);
  });

  it('combo mode multiplies consecutive clearing placements and resets without a clear', () => {
    const base = emptyState();
    const comboState: StateBlock = { ...base, mode: 'combo' };
    const grid1 = new Array<number>(64).fill(0);
    for (let c = 0; c < 7; c++) grid1[0 * 8 + c] = 1;
    const r1 = kernelBlock.dispatch({ ...comboState, grid: grid1 }, { type: 'place', slot: 0, row: 0, col: 7 });
    expect(r1.state.combo).toBe(1);
    expect(r1.state.score).toBe(11); // (1 + 10) * 1

    const grid2 = r1.state.grid.slice();
    for (let c = 0; c < 7; c++) grid2[7 * 8 + c] = 1;
    const r2 = kernelBlock.dispatch({ ...r1.state, grid: grid2 }, { type: 'place', slot: 1, row: 7, col: 6 });
    // placed 2 cells? slot 1 is a 1×2 piece at col 6 → (7,6) occupied! use slot 2 (single cell) instead
    expect(r2.events).toEqual([{ type: 'invalid' }]);

    const r2b = kernelBlock.dispatch({ ...r1.state, grid: grid2 }, { type: 'place', slot: 2, row: 7, col: 7 });
    expect(r2b.state.combo).toBe(2);
    expect(r2b.state.score).toBe(11 + (1 + 10) * 2);
    expect(r2b.state.bestCombo).toBe(2);

    const r3 = kernelBlock.dispatch({ ...r2b.state, grid: new Array<number>(64).fill(0) }, { type: 'place', slot: 1, row: 0, col: 0 });
    expect(r3.state.combo).toBe(0);
    expect(r3.state.score).toBe(11 + 22 + 2);
  });

  it('classic mode ignores the combo multiplier', () => {
    const grid = new Array<number>(64).fill(0);
    for (let c = 0; c < 7; c++) grid[c] = 1;
    const s: StateBlock = { ...emptyState(), combo: 4 };
    const res = kernelBlock.dispatch({ ...s, grid }, { type: 'place', slot: 0, row: 0, col: 7 });
    expect(res.state.score).toBe(11);
    expect(res.state.combo).toBe(5);
  });

  it('refills the tray after all three pieces are placed', () => {
    let s: StateBlock = {
      ...emptyState(),
      tray: [pieceOf([[0, 0]]), pieceOf([[0, 0]]), pieceOf([[0, 0]])],
    };
    s = kernelBlock.dispatch(s, { type: 'place', slot: 0, row: 0, col: 0 }).state;
    s = kernelBlock.dispatch(s, { type: 'place', slot: 1, row: 0, col: 1 }).state;
    const res = kernelBlock.dispatch(s, { type: 'place', slot: 2, row: 0, col: 2 });
    expect(res.events.some((e) => e.type === 'refill')).toBe(true);
    expect(res.state.tray.every((p) => p !== null)).toBe(true);
    expect(res.state.placed).toBe(3);
  });

  it('ends the game when no remaining tray piece fits anywhere', () => {
    // 8×8 board with only (0,0), (0,1) and (1,0) empty: placing the single at (0,0)
    // completes neither row 0 nor column 0, no 2×2 block remains for the big piece,
    // and the tray has no other piece → game over.
    const grid = new Array<number>(64).fill(1);
    grid[0] = 0;
    grid[1] = 0;
    grid[8] = 0;
    // One empty cell per remaining row/column on the diagonal keeps every line non-full.
    for (let i = 2; i < 8; i++) grid[i * 8 + i] = 0;
    const big = pieceOf([[0, 0], [0, 1], [1, 0], [1, 1]]);
    const s: StateBlock = { ...emptyState(), grid, tray: [pieceOf([[0, 0]]), big, null] };
    expect(anyPlacement(grid, 8, big)).toBe(false);
    expect(anyPlacement(grid, 8, s.tray[0] as BlockPiece)).toBe(true);
    const res = kernelBlock.dispatch(s, { type: 'place', slot: 0, row: 0, col: 0 });
    expect(res.state.status).toBe('over');
    expect(res.events.some((e) => e.type === 'over')).toBe(true);
    expect(kernelBlock.dispatch(res.state, { type: 'place', slot: 0, row: 0, col: 0 }).events).toEqual([{ type: 'invalid' }]);
  });

  it('9×9 board works and state round-trips through JSON', () => {
    const s = kernelBlock.createInitialState(11, { size: 9, shapes: 'big', mode: 'combo' });
    expect(s.size).toBe(9);
    expect(s.grid.length).toBe(81);
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });

  it('restart yields a fresh playable board', () => {
    const s = kernelBlock.createInitialState(3);
    const played = kernelBlock.dispatch(s, { type: 'place', slot: 0, row: 3, col: 3 }).state;
    const res = kernelBlock.dispatch(played, { type: 'restart' });
    expect(res.state.score).toBe(0);
    expect(res.state.placed).toBe(0);
    expect(res.state.grid.every((v) => v === 0)).toBe(true);
    expect(res.state.status).toBe('playing');
  });
});