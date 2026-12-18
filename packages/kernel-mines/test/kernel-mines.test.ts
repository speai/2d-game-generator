import { describe, expect, it } from 'vitest';
import { kernelMines, MINES_PRESETS, normalizeConfigMines } from '../src/kernel';
import { CELL_FLAG, CELL_MINE, CELL_REVEALED, type StateMines } from '../src/types';

const countBits = (state: StateMines, bit: number): number => state.cells.filter((c) => (c & bit) !== 0).length;

function neighbors(index: number, rows: number, cols: number): number[] {
  const r = Math.floor(index / cols);
  const c = index % cols;
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) out.push(nr * cols + nc);
    }
  }
  return out;
}

describe('kernel-mines: config & placement', () => {
  it('normalizes difficulty presets', () => {
    expect(normalizeConfigMines(undefined)).toBe('normal');
    expect(normalizeConfigMines({ difficulty: 'easy' })).toBe('easy');
    expect(normalizeConfigMines({ difficulty: 'weird' as never })).toBe('normal');
    expect(MINES_PRESETS.easy).toEqual({ rows: 9, cols: 9, mines: 10 });
    expect(MINES_PRESETS.normal).toEqual({ rows: 12, cols: 12, mines: 24 });
    expect(MINES_PRESETS.hard).toEqual({ rows: 16, cols: 16, mines: 40 });
    for (const d of ['easy', 'normal', 'hard'] as const) {
      const s = kernelMines.createInitialState(1, { difficulty: d });
      const p = MINES_PRESETS[d];
      expect(s.rows).toBe(p.rows);
      expect(s.cols).toBe(p.cols);
      expect(s.mines).toBe(p.mines);
      expect(s.cells).toHaveLength(p.rows * p.cols);
      expect(s.minesPlaced).toBe(false);
      expect(countBits(s, CELL_MINE)).toBe(0);
      expect(s.status).toBe('playing');
    }
  });

  it('places mines lazily, keeping the first opened cell and its neighbours safe', () => {
    const s0 = kernelMines.createInitialState(42, { difficulty: 'easy' });
    const first = 40; // center
    const res = kernelMines.dispatch(s0, { type: 'reveal', index: first });
    const s = res.state;
    expect(s.minesPlaced).toBe(true);
    expect(countBits(s, CELL_MINE)).toBe(10);
    expect((s.cells[first] as number) & CELL_REVEALED).not.toBe(0);
    expect((s.cells[first] as number) & CELL_MINE).toBe(0);
    for (const n of neighbors(first, 9, 9)) expect((s.cells[n] as number) & CELL_MINE).toBe(0);
    // Counts match actual neighbouring mines.
    for (let i = 0; i < 81; i++) {
      const expected = neighbors(i, 9, 9).filter((n) => ((s.cells[n] as number) & CELL_MINE) !== 0).length;
      expect(s.counts[i]).toBe(expected);
    }
    // Same seed + same first click => identical board.
    const again = kernelMines.dispatch(kernelMines.createInitialState(42, { difficulty: 'easy' }), { type: 'reveal', index: first }).state;
    expect(again.cells).toEqual(s.cells);
    expect(again.counts).toEqual(s.counts);
  });

  it('floods open zero-count regions and keeps non-zero borders closed', () => {
    const res = kernelMines.dispatch(kernelMines.createInitialState(7, { difficulty: 'easy' }), { type: 'reveal', index: 40 });
    const s = res.state;
    expect(s.revealedCount).toBeGreaterThanOrEqual(1);
    expect(res.events[0]).toMatchObject({ type: 'reveal' });
    for (let i = 0; i < 81; i++) {
      if (((s.cells[i] as number) & CELL_REVEALED) === 0) continue;
      if (s.counts[i] !== 0) continue;
      for (const n of neighbors(i, 9, 9)) {
        expect((s.cells[n] as number) & CELL_REVEALED).not.toBe(0);
      }
    }
    // Revealed count equals the number of cells with the REVEALED bit.
    expect(s.revealedCount).toBe(countBits(s, CELL_REVEALED));
  });
});

describe('kernel-mines: flags & end states', () => {
  it('toggles flags and refuses invalid operations', () => {
    let s = kernelMines.createInitialState(3, { difficulty: 'easy' });
    const flagged = kernelMines.dispatch(s, { type: 'flag', index: 5 });
    expect(flagged.events).toEqual([{ type: 'flag', index: 5, flagged: true }]);
    expect(flagged.state.flags).toBe(1);
    expect((flagged.state.cells[5] as number) & CELL_FLAG).toBe(CELL_FLAG);
    // Revealing a flagged cell is refused.
    expect(kernelMines.dispatch(flagged.state, { type: 'reveal', index: 5 }).events).toEqual([{ type: 'invalid' }]);
    // Unflagging works.
    const unflagged = kernelMines.dispatch(flagged.state, { type: 'flag', index: 5 });
    expect(unflagged.state.flags).toBe(0);
    expect((unflagged.state.cells[5] as number) & CELL_FLAG).toBe(0);
    // Out-of-range index is invalid.
    expect(kernelMines.dispatch(s, { type: 'reveal', index: 81 }).events).toEqual([{ type: 'invalid' }]);
    expect(kernelMines.dispatch(s, { type: 'reveal', index: -1 }).events).toEqual([{ type: 'invalid' }]);
    // Flags are excluded from mine placement when there are enough alternatives.
    s = kernelMines.dispatch(s, { type: 'flag', index: 0 }).state;
    const opened = kernelMines.dispatch(s, { type: 'reveal', index: 40 });
    expect((opened.state.cells[0] as number) & CELL_MINE).toBe(0);
    // Flagging a revealed cell is invalid.
    expect(kernelMines.dispatch(opened.state, { type: 'flag', index: 40 }).events).toEqual([{ type: 'invalid' }]);
  });

  it('loses when a mine is revealed and locks afterwards', () => {
    const s0 = kernelMines.createInitialState(42, { difficulty: 'easy' });
    const opened = kernelMines.dispatch(s0, { type: 'reveal', index: 40 }).state;
    const mineIdx = opened.cells.findIndex((c) => (c & CELL_MINE) !== 0);
    const boom = kernelMines.dispatch(opened, { type: 'reveal', index: mineIdx });
    expect(boom.state.status).toBe('lost');
    expect(boom.state.exploded).toBe(mineIdx);
    expect(boom.events).toEqual([{ type: 'explode', index: mineIdx }]);
    expect(kernelMines.isTerminal(boom.state)).toBe(true);
    expect(kernelMines.dispatch(boom.state, { type: 'reveal', index: 0 }).events).toEqual([{ type: 'invalid' }]);
    expect(kernelMines.dispatch(boom.state, { type: 'flag', index: 0 }).events).toEqual([{ type: 'invalid' }]);
  });

  it('wins after every safe cell is revealed', () => {
    let s = kernelMines.createInitialState(9, { difficulty: 'easy' });
    s = kernelMines.dispatch(s, { type: 'reveal', index: 0 }).state;
    let winEvents = 0;
    for (let i = 0; i < 81 && s.status === 'playing'; i++) {
      const c = s.cells[i] as number;
      if ((c & CELL_MINE) !== 0 || (c & CELL_REVEALED) !== 0) continue;
      const res = kernelMines.dispatch(s, { type: 'reveal', index: i });
      s = res.state;
      if (res.events.some((e) => e.type === 'win')) winEvents++;
    }
    expect(s.status).toBe('won');
    expect(winEvents).toBe(1);
    expect(s.revealedCount).toBe(81 - 10);
    expect(s.exploded).toBe(-1);
    expect(kernelMines.isTerminal(s)).toBe(true);
  });

  it('checksum is deterministic and changes with moves', () => {
    const a = kernelMines.createInitialState(5, { difficulty: 'normal' });
    const b = kernelMines.createInitialState(5, { difficulty: 'normal' });
    expect(kernelMines.checksum(a)).toBe(kernelMines.checksum(b));
    const c = kernelMines.dispatch(a, { type: 'flag', index: 3 }).state;
    expect(kernelMines.checksum(c)).not.toBe(kernelMines.checksum(a));
  });
});