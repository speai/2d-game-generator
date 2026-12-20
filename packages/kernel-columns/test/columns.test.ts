import { describe, expect, it } from 'vitest';
import {
  COLUMN_COLS,
  COLUMN_ROWS,
  columnsDropInterval,
  columnsHardDropRow,
  createStateColumns,
  dispatchColumns,
  normalizeConfigColumns,
  tickColumns,
  type StateColumns,
} from '../src/index';

function blank(): number[][] {
  return Array.from({ length: COLUMN_ROWS }, () => Array.from({ length: COLUMN_COLS }, () => -1));
}

function stateWith(partial: Partial<StateColumns>): StateColumns {
  return { ...createStateColumns(42, { difficulty: 'normal', colors: 4 }), ...partial };
}

describe('kernel-columns config & creation', () => {
  it('normalizes config with defaults and valid values', () => {
    expect(normalizeConfigColumns()).toEqual({ difficulty: 'normal', colors: 4 });
    expect(normalizeConfigColumns({ difficulty: 'hard', colors: 5 })).toEqual({ difficulty: 'hard', colors: 5 });
    expect(normalizeConfigColumns({ difficulty: 'nope', colors: 9 })).toEqual({ difficulty: 'normal', colors: 4 });
    expect(normalizeConfigColumns({ colors: '3' })).toEqual({ difficulty: 'normal', colors: 3 });
  });

  it('creates an empty board and a centered 3-cell piece using configured color count', () => {
    const s = createStateColumns(42, { difficulty: 'easy', colors: 3 });
    expect(s.status).toBe('playing');
    expect(s.score).toBe(0);
    expect(s.level).toBe(1);
    expect(s.board).toHaveLength(COLUMN_ROWS);
    expect(s.board.every((row) => row.length === COLUMN_COLS && row.every((v) => v === -1))).toBe(true);
    expect(s.piece.col).toBe(2);
    expect(s.piece.row).toBe(0);
    expect(s.piece.cells).toHaveLength(3);
    expect(s.piece.cells.every((v) => v >= 0 && v < 3)).toBe(true);
  });

  it('drop interval shrinks with level and difficulty', () => {
    expect(columnsDropInterval({ difficulty: 'easy', level: 1 })).toBe(760);
    expect(columnsDropInterval({ difficulty: 'normal', level: 1 })).toBe(620);
    expect(columnsDropInterval({ difficulty: 'hard', level: 1 })).toBe(500);
    expect(columnsDropInterval({ difficulty: 'normal', level: 2 })).toBeLessThan(620);
    expect(columnsDropInterval({ difficulty: 'normal', level: 99 })).toBeGreaterThanOrEqual(140);
  });

  it('rejects malformed dt and non-playing states in tick', () => {
    const s = createStateColumns(7);
    expect(tickColumns(s, NaN).state).toBe(s);
    expect(tickColumns(s, -50).state).toBe(s);
    const over = stateWith({ status: 'over' });
    expect(tickColumns(over, 5000).state).toBe(over);
    expect(dispatchColumns(over, { type: 'left' }).state).toBe(over);
  });
});

describe('kernel-columns movement & cycle', () => {
  it('moves left/right and stops at walls', () => {
    let s = stateWith({ piece: { col: 2, row: 0, cells: [0, 1, 2] } });
    s = dispatchColumns(s, { type: 'left' }).state;
    expect(s.piece.col).toBe(1);
    s = dispatchColumns(s, { type: 'right' }).state;
    s = dispatchColumns(s, { type: 'right' }).state;
    expect(s.piece.col).toBe(3);
    s = { ...s, piece: { ...s.piece, col: 0 } };
    const wall = dispatchColumns(s, { type: 'left' });
    expect(wall.state.piece.col).toBe(0);
    expect(wall.events).toEqual([]);
    s = { ...s, piece: { ...s.piece, col: COLUMN_COLS - 1 } };
    expect(dispatchColumns(s, { type: 'right' }).events).toEqual([]);
  });

  it('blocks horizontal movement when the target column is occupied in the piece span', () => {
    const board = blank();
    board[1][3] = 2;
    const s = stateWith({ board, piece: { col: 2, row: 0, cells: [0, 1, 2] } });
    const res = dispatchColumns(s, { type: 'right' });
    expect(res.state).toBe(s);
    expect(res.events).toEqual([]);
  });

  it('cycles the three colors and returns to the original after three rotations', () => {
    const s = stateWith({ piece: { col: 2, row: 0, cells: [0, 1, 2] } });
    const a = dispatchColumns(s, { type: 'cycle' });
    expect(a.state.piece.cells).toEqual([2, 0, 1]);
    expect(a.events).toEqual([{ type: 'cycle', cells: [2, 0, 1] }]);
    const b = dispatchColumns(a.state, { type: 'cycle' });
    const c = dispatchColumns(b.state, { type: 'cycle' });
    expect(c.state.piece.cells).toEqual([0, 1, 2]);
  });
});

describe('kernel-columns drop & locking', () => {
  it('hard drop lands at the bottom and spawns a fresh piece', () => {
    const s = stateWith({ piece: { col: 2, row: 0, cells: [0, 1, 2] } });
    expect(columnsHardDropRow(s)).toBe(9);
    const res = dispatchColumns(s, { type: 'drop' });
    expect(res.state.piece.row).toBe(0);
    expect(res.state.piece.col).toBe(2);
    expect(res.state.board[11][2]).toBe(2);
    expect(res.state.board[10][2]).toBe(1);
    expect(res.state.board[9][2]).toBe(0);
    expect(res.state.score).toBe(0);
    expect(res.events[0]).toEqual({ type: 'drop', rows: 9 });
    expect(res.events[1]).toEqual({ type: 'land', col: 2, row: 11 });
  });

  it('hard drop respects an existing stack', () => {
    const board = blank();
    board[8][2] = 1;
    const s = stateWith({ board, piece: { col: 2, row: 0, cells: [0, 1, 2] } });
    const res = dispatchColumns(s, { type: 'drop' });
    expect(res.state.board[7][2]).toBe(2);
    expect(res.state.board[6][2]).toBe(1);
    expect(res.state.board[5][2]).toBe(0);
    expect(res.state.board[8][2]).toBe(1);
    expect(res.state.piece.row).toBe(0);
  });

  it('tick moves down after one interval and locks when the floor blocks it', () => {
    const base = stateWith({ piece: { col: 2, row: 0, cells: [0, 1, 2] }, difficulty: 'easy' });
    expect(tickColumns(base, 700).state.piece.row).toBe(0);
    const moved = tickColumns(base, 760);
    expect(moved.state.piece.row).toBe(1);
    expect(moved.state.dropTimer).toBe(0);
    const atFloor = stateWith({ piece: { col: 2, row: 9, cells: [0, 1, 2] }, dropTimer: 750 });
    const locked = tickColumns(atFloor, 20);
    expect(locked.state.board[11][2]).toBe(2);
    expect(locked.state.piece.row).toBe(0);
    expect(locked.events.some((e) => e.type === 'land')).toBe(true);
  });

  it('spawns in the next free column when the center is blocked', () => {
    const board = blank();
    board[0][2] = 1;
    board[1][2] = 2;
    board[2][2] = 3;
    const s = stateWith({ board, piece: { col: 1, row: 0, cells: [1, 2, 3] } });
    const res = dispatchColumns(s, { type: 'drop' });
    expect(res.state.status).toBe('playing');
    expect(res.state.piece.col).toBe(3);
  });
});

describe('kernel-columns clearing, chains & game over', () => {
  it('clears horizontal and vertical runs together and scores per cleared cell', () => {
    const board = blank();
    for (let c = 0; c < 4; c++) board[11][c] = 0;
    const s = stateWith({ board, piece: { col: 4, row: 9, cells: [0, 0, 0] } });
    const res = dispatchColumns(s, { type: 'drop' });
    const clear = res.events.find((e) => e.type === 'clear');
    expect(clear).toMatchObject({ type: 'clear', lines: 2, points: 140, chain: 1, score: 140 });
    if (clear?.type === 'clear') expect(clear.cells).toHaveLength(7);
    expect(res.state.score).toBe(140);
    expect(res.state.lines).toBe(2);
    expect(res.state.cleared).toBe(7);
    expect(res.state.bestChain).toBe(1);
    const occupied = res.state.board.flat().filter((v) => v >= 0);
    expect(occupied).toEqual([]);
  });

  it('cascades gravity clears into a second chain worth double points', () => {
    const board = blank();
    board[11][0] = 0;
    board[11][1] = 0;
    board[11][2] = 0;
    board[10][0] = 2;
    board[10][1] = 2;
    board[9][2] = 2;
    const s = stateWith({ board, piece: { col: 3, row: 9, cells: [1, 2, 1] } });
    const res = dispatchColumns(s, { type: 'drop' });
    const clears = res.events.filter((e) => e.type === 'clear');
    expect(clears).toHaveLength(2);
    expect(clears[0]).toMatchObject({ points: 60, chain: 1, lines: 1 });
    expect(clears[1]).toMatchObject({ points: 120, chain: 2, lines: 1 });
    expect(res.state.score).toBe(180);
    expect(res.state.bestChain).toBe(2);
    expect(res.state.cleared).toBe(6);
    expect(res.state.lines).toBe(2);
  });

  it('emits levelUp when line count crosses a level boundary', () => {
    const board = blank();
    for (let c = 0; c < 4; c++) board[11][c] = 0;
    const s = stateWith({ board, lines: 15, piece: { col: 4, row: 9, cells: [0, 0, 0] } });
    const res = dispatchColumns(s, { type: 'drop' });
    expect(res.state.lines).toBe(17);
    expect(res.state.level).toBe(3);
    expect(res.events.some((e) => e.type === 'levelUp' && e.level === 3)).toBe(true);
    expect(res.state.board[11][4]).toBe(-1);
  });

  it('ends the game when the new piece has no free spawn column', () => {
    const board = blank();
    for (let r = 0; r < COLUMN_ROWS; r++) {
      for (let c = 1; c < COLUMN_COLS; c++) board[r][c] = (r + 2 * c) % 4;
    }
    board[3][0] = 0;
    const s = stateWith({ board, piece: { col: 0, row: 0, cells: [1, 2, 3] }, dropTimer: 610 });
    const res = tickColumns(s, 20);
    expect(res.state.status).toBe('over');
    expect(res.events.some((e) => e.type === 'gameOver' && e.score === res.state.score)).toBe(true);
  });
});