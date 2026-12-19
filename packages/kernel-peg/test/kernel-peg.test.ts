import { describe, expect, it } from 'vitest';
import {
  createStatePeg,
  dispatchPeg,
  normalizeConfigPeg,
  pegCount,
  pegHintMove,
  pegMoves,
  PEG_HOLE_CELLS,
  PEG_HOLES,
  type PegCell,
} from '../src/index';

function setPegs(cells: readonly (readonly PegCell[])[], pegs: Array<[number, number]>): PegCell[][] {
  const out = cells.map((row) => row.map((v) => (v === -1 ? -1 : 0) as PegCell));
  for (const [r, c] of pegs) out[r]![c] = 1;
  return out;
}

describe('kernel-peg rules', () => {
  it('normalizes config and opens a 33-hole cross with 32 pegs', () => {
    expect(normalizeConfigPeg()).toEqual({ opening: 'center', assist: 'on' });
    expect(normalizeConfigPeg({ opening: 'top', assist: 'off' })).toEqual({ opening: 'top', assist: 'off' });
    expect(normalizeConfigPeg({ opening: 'weird', assist: 'x' })).toEqual({ opening: 'center', assist: 'on' });
    expect(PEG_HOLES).toBe(33);
    expect(PEG_HOLE_CELLS).toHaveLength(33);

    const center = createStatePeg();
    expect(pegCount(center.cells)).toBe(32);
    expect(center.cells[3]![3]).toBe(0);
    expect(center.cells[0]![0]).toBe(-1);
    expect(center.cells[0]![3]).toBe(1);
    expect(center.status).toBe('playing');
    expect(center.moves).toBe(0);
    expect(center.history).toEqual([]);
    expect(pegMoves(center.cells).length).toBeGreaterThan(0);

    const top = createStatePeg({ opening: 'top' });
    expect(pegCount(top.cells)).toBe(32);
    expect(top.cells[0]![3]).toBe(0);
    expect(top.cells[3]![3]).toBe(1);
  });

  it('applies legal jumps, rejects illegal ones, and undoes to the previous state', () => {
    const s = createStatePeg();
    const move = pegMoves(s.cells)[0]!;
    const res = dispatchPeg(s, { type: 'move', from: move.from, to: move.to });
    expect(res.events[0]).toMatchObject({ type: 'moved', pegs: 31 });
    expect(res.state.cells[move.from.r]![move.from.c]).toBe(0);
    expect(res.state.cells[move.over.r]![move.over.c]).toBe(0);
    expect(res.state.cells[move.to.r]![move.to.c]).toBe(1);
    expect(pegCount(res.state.cells)).toBe(31);
    expect(res.state.moves).toBe(1);
    expect(res.state.history).toHaveLength(1);

    const wrong = dispatchPeg(s, { type: 'move', from: move.to, to: move.from });
    expect(wrong.state).toBe(s);
    const diag = dispatchPeg(s, { type: 'move', from: { r: 3, c: 3 }, to: { r: 3, c: 3 } });
    expect(diag.state).toBe(s);

    const undone = dispatchPeg(res.state, { type: 'undo' });
    expect(undone.events).toEqual([{ type: 'undo' }]);
    expect(undone.state.cells).toEqual(s.cells);
    expect(undone.state.moves).toBe(0);
    expect(undone.state.history).toEqual([]);
    expect(dispatchPeg(s, { type: 'undo' }).state).toBe(s);
  });

  it('marks the run stuck when no jumps remain and ignores further input', () => {
    const base = createStatePeg();
    const cells = setPegs(base.cells, [
      [0, 2],
      [0, 3],
      [6, 4],
    ]);
    const s = { ...base, cells };
    expect(pegMoves(cells)).toHaveLength(1);
    const res = dispatchPeg(s, { type: 'move', from: { r: 0, c: 2 }, to: { r: 0, c: 4 } });
    expect(res.events.map((e) => e.type)).toEqual(['moved', 'stuck']);
    expect(res.state.status).toBe('stuck');
    expect(pegCount(res.state.cells)).toBe(2);
    expect(dispatchPeg(res.state, { type: 'move', from: { r: 0, c: 4 }, to: { r: 0, c: 0 } }).state).toBe(res.state);
    expect(dispatchPeg(res.state, { type: 'hint' }).events).toEqual([]);
    // A stuck-looking board in playing state has no hint either.
    expect(pegHintMove(res.state.cells)).toBeNull();
  });

  it('produces a real winning hint from both openings and finishes with one peg', () => {
    for (const opening of ['center', 'top'] as const) {
      let s = createStatePeg({ opening });
      const hinted = dispatchPeg(s, { type: 'hint' });
      expect(hinted.events[0]?.type).toBe('hint');
      expect(hinted.state.hintsUsed).toBe(1);
      const firstHint = hinted.state.hint!;
      expect(pegMoves(s.cells).some((m) => m.from.r === firstHint.from.r && m.from.c === firstHint.from.c && m.to.r === firstHint.to.r && m.to.c === firstHint.to.c)).toBe(true);
      s = hinted.state;

      let guard = 0;
      while (s.status === 'playing' && guard++ < 40) {
        const h = s.hint ?? pegHintMove(s.cells);
        expect(h).not.toBeNull();
        const res = dispatchPeg(s, { type: 'move', from: h!.from, to: h!.to });
        expect(res.events[0]?.type).toBe('moved');
        s = res.state;
      }
      expect(s.status).toBe('won');
      expect(pegCount(s.cells)).toBe(1);
      expect(guard).toBe(31);
    }
  });
});