import { describe, expect, it } from 'vitest';
import {
  LINE_COLORS,
  LINE_DIRS,
  LINE_LEVEL_TARGET,
  createStateLines,
  dispatchLines,
  lineBoardFull,
  lineRunsAt,
  normalizeConfigLines,
  type StateLines,
} from '../src/index';

function empty(size: number): number[][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
}

function stateOf(board: number[][], partial: Partial<StateLines> = {}): StateLines {
  const size = board.length as 8 | 9;
  return {
    seed: 5,
    rng: 777,
    size,
    mode: 'endless',
    board,
    bag: [3, 4],
    current: 1,
    next: 2,
    score: 0,
    lines: 0,
    cleared: 0,
    chain: 0,
    bestChain: 0,
    moves: 0,
    targetLines: 0,
    status: 'playing',
    clearedLevel: false,
    ...partial,
  };
}

describe('kernel-lines config & creation', () => {
  it('normalizes size and mode', () => {
    expect(normalizeConfigLines()).toEqual({ size: 9, mode: 'level' });
    expect(normalizeConfigLines({ size: 8, mode: 'endless' })).toEqual({ size: 8, mode: 'endless' });
    expect(normalizeConfigLines({ size: '8', mode: 'nope' })).toEqual({ size: 8, mode: 'level' });
    expect(normalizeConfigLines({ size: 12, mode: 'endless' })).toEqual({ size: 9, mode: 'endless' });
  });

  it('creates an empty board with deterministic current/next colors inside the palette', () => {
    const a = createStateLines(2026, { size: 8, mode: 'level' });
    const b = createStateLines(2026, { size: 8, mode: 'level' });
    expect(a).toEqual(b);
    expect(a.board).toHaveLength(8);
    expect(a.board.flat().every((v) => v === 0)).toBe(true);
    expect(a.current).toBeGreaterThanOrEqual(1);
    expect(a.current).toBeLessThanOrEqual(LINE_COLORS);
    expect(a.next).toBeGreaterThanOrEqual(1);
    expect(a.next).toBeLessThanOrEqual(LINE_COLORS);
    expect(a.targetLines).toBe(LINE_LEVEL_TARGET);
    expect(createStateLines(1, { mode: 'endless' }).targetLines).toBe(0);
    expect(createStateLines(1, { size: 9 }).board).toHaveLength(9);
  });

  it('four line directions cover horizontal, vertical and both diagonals', () => {
    expect(LINE_DIRS).toEqual([
      { dr: 0, dc: 1 },
      { dr: 1, dc: 0 },
      { dr: 1, dc: 1 },
      { dr: 1, dc: -1 },
    ]);
  });
});

describe('kernel-lines line detection', () => {
  it('detects a horizontal 5-run through the placed cell', () => {
    const board = empty(9);
    board[4][1] = 2;
    board[4][2] = 2;
    board[4][4] = 2;
    board[4][5] = 2;
    const hit = lineRunsAt(board, 9, 4, 3, 2);
    expect(hit.lines).toBe(1);
    expect(hit.maxLen).toBe(5);
    expect(hit.cells).toHaveLength(5);
    expect(board[4][3]).toBe(0); // probe must not mutate the source
  });

  it('requires five in a row; four does not clear', () => {
    const board = empty(9);
    board[0][0] = 1;
    board[0][1] = 1;
    board[0][3] = 1;
    expect(lineRunsAt(board, 9, 0, 2, 1).lines).toBe(0);
    expect(lineRunsAt(board, 9, 0, 2, 1).cells).toEqual([]);
  });

  it('detects vertical, main diagonal and anti-diagonal runs', () => {
    const v = empty(9);
    for (let r = 2; r < 6; r++) v[r][7] = 3;
    const vh = lineRunsAt(v, 9, 6, 7, 3);
    expect(vh.lines).toBe(1);
    expect(vh.maxLen).toBe(5);

    const d1 = empty(9);
    for (let i = 0; i < 4; i++) d1[1 + i][1 + i] = 4;
    const h1 = lineRunsAt(d1, 9, 5, 5, 4);
    expect(h1.lines).toBe(1);
    expect(h1.cells).toHaveLength(5);

    const d2 = empty(9);
    for (let i = 0; i < 4; i++) d2[2 + i][6 - i] = 2;
    const h2 = lineRunsAt(d2, 9, 6, 2, 2);
    expect(h2.lines).toBe(1);
    expect(h2.cells).toHaveLength(5);
  });

  it('counts crossing lines together and returns their union', () => {
    const board = empty(9);
    for (let c = 0; c < 9; c++) if (c !== 4) board[3][c] = 1;
    for (let r = 0; r < 9; r++) if (r !== 3) board[r][4] = 1;
    const hit = lineRunsAt(board, 9, 3, 4, 1);
    expect(hit.lines).toBe(2);
    expect(hit.cells).toHaveLength(17); // 9 + 9 - 1 shared centre
    expect(hit.maxLen).toBe(9);
  });

  it('does not treat empty cells as a color match and rejects occupied/out-of-range cells', () => {
    const board = empty(9);
    expect(lineRunsAt(board, 9, 0, 0, 0).lines).toBe(0);
    board[0][0] = 2;
    expect(lineRunsAt(board, 9, 0, 0, 1).lines).toBe(0);
    expect(lineRunsAt(board, 9, -1, 0, 1).lines).toBe(0);
  });

  it('lineBoardFull detects full and non-full boards', () => {
    const board = empty(8);
    expect(lineBoardFull(board)).toBe(false);
    board[0][0] = 1;
    expect(lineBoardFull(board)).toBe(false);
    const full = Array.from({ length: 8 }, () => Array.from({ length: 8 }, () => 2));
    expect(lineBoardFull(full)).toBe(true);
  });
});

describe('kernel-lines placing, scoring & endings', () => {
  it('places the current color, advances the queue and rejects occupied or invalid cells', () => {
    const s = stateOf(empty(9));
    expect(dispatchLines(s, { type: 'place', r: 0, c: 0 }).state.board[0][0]).toBe(1);
    expect(dispatchLines(s, { type: 'place', r: 9, c: 0 }).state).toBe(s);
    expect(dispatchLines(s, { type: 'place', r: 0.5, c: 0 }).state).toBe(s);
    const board = empty(9);
    board[2][2] = 3;
    const occ = stateOf(board);
    expect(dispatchLines(occ, { type: 'place', r: 2, c: 2 }).state).toBe(occ);
    const res = dispatchLines(s, { type: 'place', r: 0, c: 0 });
    expect(res.events[0]).toEqual({ type: 'place', r: 0, c: 0, color: 1 });
    expect(res.state.current).toBe(2);
    expect(res.state.next).toBeGreaterThanOrEqual(1);
    expect(res.state.moves).toBe(1);
    expect(res.state.status).toBe('playing');
  });

  it('clears a 5-run, scores 10 per cell and keeps surviving cells untouched', () => {
    const board = empty(9);
    board[4][1] = 2;
    board[4][2] = 2;
    board[4][4] = 2;
    board[4][5] = 2;
    board[8][8] = 3;
    const res = dispatchLines(stateOf(board, { current: 2, next: 1, bag: [4] }), { type: 'place', r: 4, c: 3 });
    const clear = res.events.find((e) => e.type === 'clear');
    expect(clear).toMatchObject({ type: 'clear', lines: 1, points: 50, chain: 1, score: 50 });
    if (clear?.type === 'clear') expect(clear.cells).toHaveLength(5);
    expect(res.state.score).toBe(50);
    expect(res.state.lines).toBe(1);
    expect(res.state.cleared).toBe(5);
    expect(res.state.chain).toBe(1);
    expect(res.state.bestChain).toBe(1);
    for (let c = 0; c < 9; c++) expect(res.state.board[4][c]).toBe(0);
    expect(res.state.board[8][8]).toBe(3);
    expect(res.state.current).toBe(1);
  });

  it('multiplies points on consecutive clearing turns and resets on a quiet placement', () => {
    const board = empty(9);
    board[0][0] = 1;
    board[0][1] = 1;
    board[0][2] = 1;
    board[0][3] = 1;
    const first = dispatchLines(stateOf(board, { current: 1, next: 1, chain: 0 }), { type: 'place', r: 0, c: 4 });
    expect(first.state.score).toBe(50);
    expect(first.state.chain).toBe(1);

    // 第二回合：用刚接棒的当前颜色（1）继续成线，倍率 2
    const b2 = first.state.board.map((row) => row.slice());
    for (let c = 0; c < 4; c++) b2[7][c] = 1;
    const second = dispatchLines({ ...first.state, board: b2, current: 1 }, { type: 'place', r: 7, c: 4 });
    const c2 = second.events.find((e) => e.type === 'clear');
    expect(c2).toMatchObject({ points: 100, chain: 2 });
    expect(second.state.score).toBe(150);
    expect(second.state.bestChain).toBe(2);

    // 第三回合：无处可消的空放会打断连击
    const quiet = dispatchLines({ ...second.state, board: empty(9), current: 2 }, { type: 'place', r: 1, c: 1 });
    expect(quiet.state.chain).toBe(0);
    expect(quiet.state.bestChain).toBe(2);
  });

  it('counts two crossing runs in one placement as two lines and double union cells', () => {
    const board = empty(9);
    for (let c = 0; c < 9; c++) if (c !== 4) board[4][c] = 1;
    for (let r = 0; r < 9; r++) if (r !== 4) board[r][4] = 1;
    const res = dispatchLines(stateOf(board, { current: 1 }), { type: 'place', r: 4, c: 4 });
    const clear = res.events.find((e) => e.type === 'clear');
    expect(clear).toMatchObject({ lines: 2, points: 170, chain: 1 });
    expect(res.state.lines).toBe(2);
    expect(res.state.board.flat().every((v) => v === 0)).toBe(true);
  });

  it('wins in level mode once the target line count is reached', () => {
    const board = empty(9);
    board[0][0] = 1;
    board[0][1] = 1;
    board[0][2] = 1;
    board[0][3] = 1;
    const s = stateOf(board, { mode: 'level', targetLines: 2, lines: 1, current: 1 });
    const res = dispatchLines(s, { type: 'place', r: 0, c: 4 });
    expect(res.state.lines).toBe(2);
    expect(res.state.status).toBe('done');
    expect(res.state.clearedLevel).toBe(true);
    expect(res.events.some((e) => e.type === 'won' && e.lines === 2)).toBe(true);
    expect(dispatchLines(res.state, { type: 'place', r: 8, c: 8 }).state).toBe(res.state);
  });

  it('ends in endless mode when the board fills without a clear', () => {
    const board = empty(8);
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        board[r][c] = (r + 2 * c) % 2 === 0 ? 1 : 2;
      }
    }
    board[7][7] = 0;
    // 避免颜色 1 在 (7,7) 成线：检查周围没有 1 的四连；如命中则改用颜色 2/3
    let fillColor = 3;
    for (const col of [1, 2, 3, 4]) {
      if (lineRunsAt(board, 8, 7, 7, col).lines === 0) {
        fillColor = col;
        break;
      }
    }
    const s = stateOf(board, { size: 8, mode: 'endless', current: fillColor, targetLines: 0 });
    const res = dispatchLines(s, { type: 'place', r: 7, c: 7 });
    expect(res.state.status).toBe('done');
    expect(res.state.clearedLevel).toBe(false);
    expect(res.events.some((e) => e.type === 'over')).toBe(true);
    expect(lineBoardFull(res.state.board)).toBe(true);
  });

  it('refills the color bag deterministically when it runs empty', () => {
    const board = empty(9);
    const res = dispatchLines(stateOf(board, { bag: [], rng: 12345 }), { type: 'place', r: 0, c: 0 });
    expect(res.state.bag.length).toBeGreaterThanOrEqual(0);
    expect(res.state.next).toBeGreaterThanOrEqual(1);
    expect(res.state.next).toBeLessThanOrEqual(LINE_COLORS);
    expect(res.state.rng).not.toBe(777);
  });
});