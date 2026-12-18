import { describe, expect, it } from 'vitest';
import {
  BUBBLE_COLORS,
  COLS,
  DEATH_LINE_Y,
  INITIAL_ROWS,
  MAX_ANGLE_DEG,
  MAX_ROWS,
  R,
  ROW_H,
  SHOOTER_X,
  SHOOTER_Y,
  TOP,
  cellCenterX,
  createBubbleState,
  kernelBubble,
  neighborsOf,
  normalizeConfigBubble,
  rowCenterY,
  rowLength,
  type BubbleColor,
  type BubbleRow,
  type ConfigBubble,
  type StateBubble,
} from '../src';

const tick = (state: StateBubble, dtMs: number) => kernelBubble.tick!(state, dtMs);

function mk(seed = 11, cfg: ConfigBubble = {}): StateBubble {
  return kernelBubble.createInitialState(seed, cfg);
}

function emptyRows(): BubbleRow[] {
  const rows: BubbleRow[] = [];
  for (let r = 0; r < MAX_ROWS; r++) {
    const odd = r % 2 === 1;
    rows.push({ odd, cells: Array.from({ length: rowLength(odd) }, () => null) });
  }
  return rows;
}

function withRows(rows: BubbleRow[], patch: Partial<StateBubble> = {}): StateBubble {
  return { ...mk(), rows, shotsSincePush: 0, flying: null, status: 'playing', score: 0, popped: 0, dropped: 0, shots: 0, ...patch };
}

function setCell(rows: BubbleRow[], row: number, col: number, color: BubbleColor | null): void {
  (rows[row]!.cells as (BubbleColor | null)[])[col] = color;
}

function flyingAt(x: number, y: number, color: BubbleColor, vy = -680, vx = 0) {
  return { x, y, vx, vy, color, r: R };
}

describe('kernel-bubble config & board setup', () => {
  it('normalizes config defaults and rejects out-of-range values', () => {
    expect(normalizeConfigBubble()).toEqual({ colors: 5, pushEvery: 7, guide: true });
    expect(normalizeConfigBubble({ colors: 4, pushEvery: 9, guide: false })).toEqual({ colors: 4, pushEvery: 9, guide: false });
    expect(normalizeConfigBubble({ colors: 6, pushEvery: 5 })).toEqual({ colors: 6, pushEvery: 5, guide: true });
    const bad = normalizeConfigBubble({ colors: 9, pushEvery: 2 });
    expect(bad.colors).toBe(5);
    expect(bad.pushEvery).toBe(7);
  });

  it('builds a 16-row hex grid with 5 filled rows, alternating row widths and palette-limited colours', () => {
    const s = mk(1, { colors: 4 });
    expect(s.status).toBe('playing');
    expect(s.rows).toHaveLength(MAX_ROWS);
    expect(s.rows[0]!.odd).toBe(false);
    expect(s.rows[0]!.cells).toHaveLength(COLS);
    expect(s.rows[1]!.odd).toBe(true);
    expect(s.rows[1]!.cells).toHaveLength(COLS - 1);
    for (let r = 0; r < INITIAL_ROWS; r++) {
      expect(s.rows[r]!.cells.every((c) => c !== null)).toBe(true);
      for (const c of s.rows[r]!.cells) expect(BUBBLE_COLORS.slice(0, 4)).toContain(c);
    }
    for (let r = INITIAL_ROWS; r < MAX_ROWS; r++) {
      expect(s.rows[r]!.cells.every((c) => c === null)).toBe(true);
    }
    expect(BUBBLE_COLORS.slice(0, 4)).toContain(s.current);
    expect(BUBBLE_COLORS.slice(0, 4)).toContain(s.next);
    expect(s.flying).toBeNull();
    expect(s.angleDeg).toBe(0);
    expect(s.score).toBe(0);
    expect(createBubbleState(1, { colors: 4 }).rows).toEqual(s.rows);
  });

  it('hex geometry: centres, row pitch and the death line', () => {
    expect(cellCenterX(false, 0)).toBe(R);
    expect(cellCenterX(false, 1)).toBe(R * 3);
    expect(cellCenterX(true, 0)).toBe(2 * R);
    expect(rowCenterY(0)).toBe(TOP + R);
    expect(rowCenterY(1) - rowCenterY(0)).toBeCloseTo(ROW_H, 6);
    expect(DEATH_LINE_Y).toBeCloseTo(rowCenterY(MAX_ROWS - 1) + R, 6);
    // neighbours: aligned (even) rows link to shifted cols; odd rows to col and col+1
    const rows = emptyRows();
    const evenN = neighborsOf(rows, 2, 3).map((c) => `${c.row}:${c.col}`).sort();
    expect(evenN).toEqual(['1:2', '1:3', '2:2', '2:4', '3:2', '3:3'].sort());
    const oddN = neighborsOf(rows, 3, 3).map((c) => `${c.row}:${c.col}`).sort();
    expect(oddN).toEqual(['2:3', '2:4', '3:2', '3:4', '4:3', '4:4'].sort());
  });
});

describe('kernel-bubble aiming & shooting', () => {
  it('aim clamps to ±78° and rejects NaN', () => {
    const s = mk();
    expect(kernelBubble.dispatch(s, { type: 'aim', deg: 200 }).state.angleDeg).toBe(MAX_ANGLE_DEG);
    expect(kernelBubble.dispatch(s, { type: 'aim', deg: -200 }).state.angleDeg).toBe(-MAX_ANGLE_DEG);
    expect(kernelBubble.dispatch(s, { type: 'aim', deg: 30 }).state.angleDeg).toBe(30);
    expect(kernelBubble.dispatch(s, { type: 'aim', deg: Number.NaN }).events[0]).toEqual({ type: 'invalid', reason: 'range' });
  });

  it('shoot launches the current colour from the barrel and rotates the queue', () => {
    const s = kernelBubble.dispatch(mk(4), { type: 'aim', deg: 30 }).state;
    const res = kernelBubble.dispatch(s, { type: 'shoot' });
    expect(res.events).toEqual([{ type: 'shoot', color: s.current }]);
    const f = res.state.flying!;
    expect(f).not.toBeNull();
    expect(f.color).toBe(s.current);
    expect(f.x).toBeCloseTo(SHOOTER_X + Math.sin((30 * Math.PI) / 180) * 26, 5);
    expect(f.y).toBeCloseTo(SHOOTER_Y - Math.cos((30 * Math.PI) / 180) * 26, 5);
    expect(f.vx).toBeGreaterThan(0);
    expect(f.vy).toBeLessThan(0);
    expect(Math.hypot(f.vx, f.vy)).toBeCloseTo(680, 4);
    expect(res.state.current).toBe(s.next);
    expect(res.state.next).not.toBe(undefined);
    expect(res.state.angleDeg).toBe(30);
  });

  it('rejects shooting while a bubble is in flight or after the game ended', () => {
    const flying = kernelBubble.dispatch(mk(), { type: 'shoot' }).state;
    const busy = kernelBubble.dispatch(flying, { type: 'shoot' });
    expect(busy.events[0]).toEqual({ type: 'invalid', reason: 'busy' });
    const over = { ...mk(), status: 'won' as const };
    expect(kernelBubble.dispatch(over, { type: 'shoot' }).events[0]).toEqual({ type: 'invalid', reason: 'finished' });
    expect(kernelBubble.dispatch(over, { type: 'aim', deg: 0 }).events[0]).toEqual({ type: 'invalid', reason: 'finished' });
    expect(kernelBubble.dispatch(mk(), { type: 'nope' } as never).events[0]).toEqual({ type: 'invalid', reason: 'range' });
  });

  it('a flying bubble moves upward and bounces off the side walls', () => {
    const s = withRows(emptyRows(), { flying: flyingAt(R + 1, 300, 'sky', -680, -680) });
    const res = tick(s, 16);
    expect(res.state.flying).not.toBeNull();
    expect(res.state.flying!.vx).toBeGreaterThan(0);
    expect(res.state.flying!.x).toBeGreaterThanOrEqual(R);
    expect(res.state.flying!.y).toBeLessThan(300);
  });

  it('reaching the ceiling snaps the bubble into row 0 at the nearest column', () => {
    const s = withRows(emptyRows(), { flying: flyingAt(180, TOP + R + 3, 'coral', -680, 0), current: 'coral', next: 'sky' });
    const res = tick(s, 16);
    expect(res.state.flying).toBeNull();
    const snap = res.events.find((e) => e.type === 'snap');
    expect(snap).toMatchObject({ type: 'snap', row: 0, color: 'coral' });
    expect(res.state.shots).toBe(1);
    expect(res.state.shotsSincePush).toBe(1);
    // x=180 sits exactly between col 5 (165) and col 6 (195): lower col wins the tie
    expect(res.state.rows[0]!.cells[5]).toBe('coral');
    expect(res.state.score).toBe(0);
  });
});

describe('kernel-bubble matching, drops and ceiling', () => {
  it('landing beside a same-colour bubble with no 3-match keeps both and scores nothing', () => {
    const rows = emptyRows();
    setCell(rows, 5, 5, 'coral'); // odd row: centre x = 30 + 30*5 = 180, y = 51 + 5*ROW_H
    const cx = cellCenterX(true, 5);
    const cy = rowCenterY(5);
    const s = withRows(rows, { flying: flyingAt(cx, cy + 2 * R + 3, 'coral', -680, 0) });
    const res = tick(s, 16);
    expect(res.state.flying).toBeNull();
    const snap = res.events.find((e) => e.type === 'snap');
    expect(snap).toBeDefined();
    const occupied = res.state.rows.flatMap((r, ri) => r.cells.map((c, ci) => (c ? `${ri}:${ci}` : null))).filter(Boolean);
    expect(occupied).toHaveLength(2);
    expect(res.events.some((e) => e.type === 'pop')).toBe(false);
    expect(res.state.score).toBe(0);
    expect(res.state.shots).toBe(1);
  });

  it('a 3+ connected same-colour cluster pops with bonus scoring', () => {
    const rows = emptyRows();
    setCell(rows, 5, 4, 'sky');
    setCell(rows, 5, 5, 'sky');
    setCell(rows, 5, 6, 'sky');
    const cy = rowCenterY(5);
    const s = withRows(rows, { flying: flyingAt(cellCenterX(true, 5), cy + 2 * R + 2, 'sky', -680, 0) });
    const res = tick(s, 16);
    expect(res.state.flying).toBeNull();
    const pop = res.events.find((e) => e.type === 'pop');
    expect(pop).toMatchObject({ type: 'pop', count: 4, gained: 4 * 10 + 10, score: 50 });
    expect(res.state.popped).toBe(4);
    expect(res.state.score).toBe(50);
    expect(res.state.rows.every((r) => r.cells.every((c) => c === null))).toBe(true);
    // clearing the whole board wins immediately (no ceiling push)
    expect(res.state.status).toBe('won');
    expect(res.events.some((e) => e.type === 'win')).toBe(true);
    expect(kernelBubble.isTerminal(res.state)).toBe(true);
  });

  it('pops the cluster and drops bubbles cut off from the ceiling', () => {
    const rows = emptyRows();
    setCell(rows, 0, 0, 'mint');
    setCell(rows, 1, 0, 'mint');
    setCell(rows, 6, 4, 'violet'); // floating island, no path to row 0
    const anchorY = rowCenterY(1);
    const s = withRows(rows, { flying: flyingAt(cellCenterX(true, 0), anchorY + 2 * R + 2, 'mint', -680, 0) });
    const res = tick(s, 16);
    expect(res.state.flying).toBeNull();
    const pop = res.events.find((e) => e.type === 'pop');
    expect(pop).toMatchObject({ count: 3, gained: 30 });
    const drop = res.events.find((e) => e.type === 'drop');
    expect(drop).toMatchObject({ count: 1, gained: 20 });
    expect(res.state.popped).toBe(3);
    expect(res.state.dropped).toBe(1);
    expect(res.state.score).toBe(50);
    expect(res.state.status).toBe('won'); // board is now empty
  });

  it('pushes a fresh ceiling row every pushEvery shots and keeps existing rows aligned', () => {
    const rows = emptyRows();
    setCell(rows, 4, 0, 'amber');
    const cx = cellCenterX(false, 0); // row 4 is even: x = 15
    const cy = rowCenterY(4);
    const base = withRows(rows, {
      pushEvery: 2,
      shotsSincePush: 1,
      colors: 5,
      flying: flyingAt(cx, cy + 2 * R + 2, 'rose', -680, 0),
    });
    // make the landing bubble not match by using a colour absent from neighbours (rose)
    const res = tick(base, 16);
    expect(res.state.flying).toBeNull();
    const push = res.events.find((e) => e.type === 'push');
    expect(push).toEqual({ type: 'push', lost: false });
    expect(res.state.shotsSincePush).toBe(0);
    expect(res.state.rows).toHaveLength(MAX_ROWS);
    const newTop = res.state.rows[0]!;
    expect(newTop.odd).toBe(true); // opposite parity of the previous top row (even)
    expect(newTop.cells).toHaveLength(COLS - 1);
    expect(newTop.cells.every((c) => c !== null)).toBe(true);
    // the amber at old row 4 moved down to row 5 keeping its aligned geometry
    expect(res.state.rows[5]!.odd).toBe(false);
    expect(res.state.rows[5]!.cells[0]).toBe('amber');
    expect(res.state.rngState).toBeDefined();
  });

  it('a ceiling push that shoves an occupied bottom row past the line loses the game', () => {
    const rows = emptyRows();
    setCell(rows, MAX_ROWS - 1, 0, 'amber');
    const cx = cellCenterX(false, 0);
    const cy = rowCenterY(4);
    const base = withRows(rows, {
      pushEvery: 1,
      shotsSincePush: 0,
      flying: flyingAt(cx, cy - 200, 'rose', -680, 0), // will hit row 4? nothing there → careful: place near ceiling instead
    });
    // Drop a bubble at the ceiling farthest from the amber so no match happens.
    const near = withRows(rows, {
      pushEvery: 1,
      shotsSincePush: 0,
      flying: flyingAt(300, TOP + R + 3, 'rose', -680, 0),
    });
    void base;
    const res = tick(near, 16);
    expect(res.events.some((e) => e.type === 'push' && e.lost === true)).toBe(true);
    expect(res.state.status).toBe('lost');
    expect(res.events.some((e) => e.type === 'lose')).toBe(true);
    expect(kernelBubble.isTerminal(res.state)).toBe(true);
    expect(tick(res.state, 16).state).toBe(res.state);
  });

  it('same seed + commands give the same checksum; different seeds differ', () => {
    const run = (seed: number): StateBubble => {
      let s = mk(seed);
      s = kernelBubble.dispatch(s, { type: 'aim', deg: 12 }).state;
      s = kernelBubble.dispatch(s, { type: 'shoot' }).state;
      for (let i = 0; i < 90 && s.flying; i++) s = tick(s, 16).state;
      return s;
    };
    const a = run(21);
    const b = run(21);
    expect(a.flying).toBeNull();
    expect(kernelBubble.checksum(a)).toBe(kernelBubble.checksum(b));
    expect(kernelBubble.checksum(a)).not.toBe(kernelBubble.checksum(run(22)));
    expect(kernelBubble.id).toBe('bubble');
    expect(kernelBubble.mode).toBe('real-time');
    expect(tick(a, 0).state).toBe(a);
    expect(tick(a, -1).state).toBe(a);
    expect(tick(a, Number.NaN).state).toBe(a);
    expect(tick(a, 16).state).toBe(a); // nothing flying → no-op
  });
});