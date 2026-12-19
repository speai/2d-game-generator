import { describe, expect, it } from 'vitest';
import {
  bestReversiMove,
  createStateReversi,
  dispatchReversi,
  normalizeConfigReversi,
  reversiCounts,
  reversiLegalMoves,
  type Disc,
  type ReversiEvent,
  type StateReversi,
} from '../src/index';

function emptyBoard(size: 6 | 8): Disc[][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => 0 as Disc));
}

function customState(board: Disc[][], turn: 0 | 1): StateReversi {
  return {
    size: board.length as 6 | 8,
    level: 'normal',
    board,
    turn,
    status: 'playing',
    winner: null,
    lastMove: null,
    lastFlips: [],
    moves: 0,
    passes: 0,
  };
}

function placedEvent(events: readonly ReversiEvent[]): Extract<ReversiEvent, { type: 'placed' }> {
  const ev = events.find((e) => e.type === 'placed');
  if (!ev || ev.type !== 'placed') throw new Error('missing placed event');
  return ev;
}

describe('kernel-reversi rules', () => {
  it('normalizes config and opens with the four symmetric centre discs', () => {
    expect(normalizeConfigReversi()).toEqual({ size: 8, level: 'normal' });
    expect(normalizeConfigReversi({ size: 6, level: 'hard' })).toEqual({ size: 6, level: 'hard' });
    expect(normalizeConfigReversi({ size: 9, level: 'nope' })).toEqual({ size: 8, level: 'normal' });

    for (const size of [6, 8] as const) {
      const s = createStateReversi({ size });
      expect(s.board).toHaveLength(size);
      expect(reversiCounts(s.board)).toEqual({ black: 2, white: 2, empty: size * size - 4 });
      expect(s.turn).toBe(0);
      expect(s.status).toBe('playing');
      expect(reversiLegalMoves(s.board, 0)).toHaveLength(4);
      const mid = size / 2;
      expect(s.board[mid - 1]![mid - 1]).toBe(2);
      expect(s.board[mid]![mid]).toBe(2);
      expect(s.board[mid - 1]![mid]).toBe(1);
      expect(s.board[mid]![mid - 1]).toBe(1);
    }
  });

  it('places a disc, flips in multiple directions, and rejects illegal moves', () => {
    const s = createStateReversi({ size: 8 });
    const one = dispatchReversi(s, { type: 'place', r: 3, c: 2 });
    const ev = placedEvent(one.events);
    expect(ev).toMatchObject({ type: 'placed', r: 3, c: 2, player: 0 });
    expect(ev.flips).toEqual([{ r: 3, c: 3 }]);
    expect(one.state.board[3]![2]).toBe(1);
    expect(one.state.board[3]![3]).toBe(1);
    expect(one.state.turn).toBe(1);
    expect(one.state.moves).toBe(1);
    expect(reversiCounts(one.state.board)).toEqual({ black: 4, white: 1, empty: 59 });

    expect(dispatchReversi(one.state, { type: 'place', r: 3, c: 2 }).state).toBe(one.state);
    expect(dispatchReversi(one.state, { type: 'place', r: 0, c: 0 }).state).toBe(one.state);
    expect(dispatchReversi(one.state, { type: 'place', r: -1, c: 0 }).state).toBe(one.state);
    expect(dispatchReversi(one.state, { type: 'place', r: 4, c: 4 }).state).toBe(one.state);

    // Four-direction capture through the centre.
    const b = emptyBoard(6);
    b[2]![0] = 1;
    b[2]![1] = 2;
    b[2]![3] = 2;
    b[2]![4] = 1;
    b[0]![2] = 1;
    b[1]![2] = 2;
    b[3]![2] = 2;
    b[4]![2] = 1;
    const cross = customState(b, 0);
    const res = dispatchReversi(cross, { type: 'place', r: 2, c: 2 });
    const multi = placedEvent(res.events);
    expect(multi.flips).toHaveLength(4);
    expect(new Set(multi.flips.map((f) => `${f.r},${f.c}`))).toEqual(new Set(['2,1', '2,3', '1,2', '3,2']));
  });

  it('auto-passes a blocked side without consuming a move', () => {
    const b = emptyBoard(6);
    b[0]![0] = 1;
    b[0]![1] = 2;
    b[4]![5] = 2;
    b[5]![5] = 1;
    const s = customState(b, 0);
    const res = dispatchReversi(s, { type: 'place', r: 0, c: 2 });
    expect(res.events.map((e) => e.type)).toEqual(['placed', 'passed']);
    expect(res.events[1]).toEqual({ type: 'passed', player: 1 });
    expect(res.state.turn).toBe(0);
    expect(res.state.passes).toBe(1);
    expect(res.state.moves).toBe(1);
    expect(res.state.status).toBe('playing');
    expect(reversiLegalMoves(res.state.board, 0).some((m) => m.r === 3 && m.c === 5)).toBe(true);
  });

  it('ends when neither side can move and reports wins and draws', () => {
    const b = emptyBoard(6);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) b[r]![c] = 1;
    b[0]![4] = 2;
    b[0]![5] = 0;
    const res = dispatchReversi(customState(b, 0), { type: 'place', r: 0, c: 5 });
    expect(res.events.map((e) => e.type)).toEqual(['placed', 'ended']);
    expect(res.state.status).toBe('ended');
    expect(res.state.winner).toBe(0);
    expect(reversiCounts(res.state.board).empty).toBe(0);
    expect(dispatchReversi(res.state, { type: 'place', r: 1, c: 1 }).state).toBe(res.state);

    // 16 black / 19 white / 1 empty: black flips one white and fills the board -> 18:18 draw.
    const d = emptyBoard(6);
    d[0]![0] = 1;
    d[0]![1] = 2;
    d[0]![3] = 2;
    d[0]![4] = 2;
    d[0]![5] = 2;
    for (let r = 1; r < 6; r++) {
      for (let c = 0; c < 6; c++) d[r]![c] = (r + c) % 2 === 0 ? 1 : 2;
    }
    d[1]![2] = 1;
    d[1]![5] = 2;
    expect(reversiCounts(d)).toEqual({ black: 16, white: 19, empty: 1 });
    const drawn = dispatchReversi(customState(d, 0), { type: 'place', r: 0, c: 2 });
    const drawEv = placedEvent(drawn.events);
    expect(drawEv.flips).toEqual([{ r: 0, c: 1 }]);
    expect(drawn.state.status).toBe('ended');
    expect(drawn.state.winner).toBe('draw');
    expect(reversiCounts(drawn.state.board)).toEqual({ black: 18, white: 18, empty: 0 });
  });
});

describe('kernel-reversi AI', () => {
  it('returns a legal deterministic move at every level', () => {
    const s = createStateReversi({ size: 8, level: 'normal' });
    const legal = reversiLegalMoves(s.board, 0);
    for (const level of ['easy', 'normal', 'hard'] as const) {
      const a = bestReversiMove(s, level);
      const b = bestReversiMove(s, level);
      expect(a).toEqual(b);
      expect(a).not.toBeNull();
      expect(legal.some((m) => m.r === a!.r && m.c === a!.c)).toBe(true);
    }
  });

  it('takes a free corner and returns null when there is no legal move', () => {
    const b = emptyBoard(6);
    b[0]![1] = 2;
    b[0]![2] = 1;
    b[4]![4] = 2;
    b[5]![4] = 1;
    const s = customState(b, 0);
    expect(bestReversiMove(s, 'normal')).toEqual({ r: 0, c: 0 });

    const full = customState(
      Array.from({ length: 6 }, () => Array.from({ length: 6 }, () => 1 as Disc)),
      0,
    );
    expect(bestReversiMove(full, 'easy')).toBeNull();
    const ended = dispatchReversi(s, { type: 'place', r: 0, c: 0 }).state;
    expect(ended.status === 'ended' ? bestReversiMove(ended, 'hard') : null).toBeNull();
  });
});