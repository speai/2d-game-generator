import { describe, expect, it } from 'vitest';
import { awardScore } from '@games/drill';
import {
  BINGO_MODE_SPEC,
  bingoCardFor,
  bingoCallOrder,
  bingoLineIndexes,
  bingoSignature,
  countBingoLines,
  createStateBoardBingo,
  dispatchBoardBingo,
  linesForCalled,
  normalizeConfigBoardBingo,
  type StateBoardBingo,
} from '../src/index';

const SEED = 20261222;
const INTERVAL = BINGO_MODE_SPEC.classic.callIntervalMs;

/** A rigged classic card: five rows, free center at (2,2). */
const CARD: number[][] = [
  [1, 16, 31, 46, 61],
  [2, 17, 32, 47, 62],
  [3, 18, 0, 48, 63],
  [4, 19, 34, 49, 64],
  [5, 20, 35, 50, 65],
];

/** Rival card with numbers that are never called in the rigged tests. */
const QUIET_RIVAL: number[][] = Array.from({ length: 5 }, (_, r) => Array.from({ length: 5 }, (_, c) => 100 + r * 5 + c));

function rigged(mode: 'classic' | 'full' = 'classic', callOrder: number[] = [1, 16, 31, 46, 61, 2, 17, 32, 47, 62, 3, 18, 34, 48, 63]): StateBoardBingo {
  const base = createStateBoardBingo(SEED, { mode });
  const marked = CARD.map((row) => row.map((value) => value === 0));
  return {
    ...base,
    card: CARD,
    rivalCard: QUIET_RIVAL,
    marked,
    markedCount: marked.flat().filter(Boolean).length,
    lines: countBingoLines(CARD, marked, mode),
    callOrder,
    calls: 0,
    called: [],
    history: [],
    msIntoCall: 0,
    rivalLines: 0,
    linesToWin: BINGO_MODE_SPEC[mode].linesToWin,
  };
}

describe('kernel-board-bingo', () => {
  it('normalizes mode config with classic fallback', () => {
    expect(normalizeConfigBoardBingo(undefined)).toEqual({ mode: 'classic' });
    expect(normalizeConfigBoardBingo({ mode: 'speed' })).toEqual({ mode: 'speed' });
    expect(normalizeConfigBoardBingo({ mode: 'full' })).toEqual({ mode: 'full' });
    expect(normalizeConfigBoardBingo({ mode: 'nope' })).toEqual({ mode: 'classic' });
  });

  it('builds a classic 5x5 card with B-I-N-G-O column bands and a free center', () => {
    for (const seed of [1, 42, SEED, 987654]) {
      const card = bingoCardFor(seed, 'classic');
      expect(card).toHaveLength(5);
      for (let c = 0; c < 5; c++) {
        const col = card.map((row) => row[c] as number);
        const isFreeColumn = c === 2;
        const values = col.filter((v) => v !== 0);
        expect(values).toHaveLength(isFreeColumn ? 4 : 5);
        for (const v of values) {
          expect(v).toBeGreaterThanOrEqual(c * 15 + 1);
          expect(v).toBeLessThanOrEqual(c * 15 + 15);
        }
        expect(new Set(values).size).toBe(values.length);
        expect([...values].sort((a, b) => a - b)).toEqual(values);
      }
      expect(card[2]![2]).toBe(0);
    }
  });

  it('builds a speed 4x4 card from 1..40 without a free cell', () => {
    const card = bingoCardFor(SEED, 'speed');
    expect(card).toHaveLength(4);
    expect(card.flat().every((v) => v >= 1 && v <= 40)).toBe(true);
    expect(new Set(card.flat()).size).toBe(16);
    for (let c = 0; c < 4; c++) {
      for (const row of card) {
        expect(row[c]).toBeGreaterThanOrEqual(c * 10 + 1);
        expect(row[c]).toBeLessThanOrEqual(c * 10 + 10);
      }
    }
  });

  it('is deterministic per seed/mode/owner and varies across seeds and owners', () => {
    expect(bingoCardFor(SEED, 'classic')).toEqual(bingoCardFor(SEED, 'classic'));
    expect(bingoCardFor(SEED, 'classic', 'rival')).toEqual(bingoCardFor(SEED, 'classic', 'rival'));
    expect(bingoCardFor(SEED, 'classic')).not.toEqual(bingoCardFor(SEED + 1, 'classic'));
    expect(bingoCardFor(SEED, 'classic')).not.toEqual(bingoCardFor(SEED, 'classic', 'rival'));
    const calls = bingoCallOrder(SEED, 'classic');
    expect(calls).toEqual(bingoCallOrder(SEED, 'classic'));
    expect(new Set(calls).size).toBe(75);
    expect(calls).not.toEqual(bingoCallOrder(SEED + 1, 'classic'));
    expect(new Set(bingoCallOrder(SEED, 'speed')).size).toBe(40);
  });

  it('exposes 12 lines on a 5x5 board and 10 lines on a 4x4 board', () => {
    expect(bingoLineIndexes('classic')).toHaveLength(12);
    expect(bingoLineIndexes('full')).toHaveLength(12);
    expect(bingoLineIndexes('speed')).toHaveLength(10);
    for (const line of bingoLineIndexes('classic')) {
      expect(line).toHaveLength(5);
      expect(new Set(line).size).toBe(5);
    }
  });

  it('starts with zero calls, free center marked and empty history', () => {
    const s = createStateBoardBingo(SEED, { mode: 'classic' });
    expect(s.status).toBe('playing');
    expect(s.calls).toBe(0);
    expect(s.called).toEqual([]);
    expect(s.history).toEqual([]);
    expect(s.markedCount).toBe(1);
    expect(s.marked[2]![2]).toBe(true);
    expect(s.lines).toBe(0);
    expect(s.rivalLines).toBe(0);
    expect(s.score).toBe(0);
    expect(s.linesToWin).toBe(1);
    expect(bingoSignature(s)).toBe('classic');
    expect(createStateBoardBingo(SEED, { mode: 'full' }).linesToWin).toBe(2);
  });

  it('waits for the interval before the first call and announces the call order', () => {
    const s = createStateBoardBingo(SEED, { mode: 'classic' });
    const order = bingoCallOrder(SEED, 'classic');
    const t0 = dispatchBoardBingo(s, { type: 'tick', ms: INTERVAL - 1 });
    expect(t0.events).toEqual([]);
    expect(t0.state.calls).toBe(0);
    const t1 = dispatchBoardBingo(t0.state, { type: 'tick', ms: 1 });
    expect(t1.events).toEqual(['call']);
    expect(t1.state.calls).toBe(1);
    expect(t1.state.lastNumber).toBe(order[0]);
    expect(t1.state.called).toEqual([order[0]]);
    expect(t1.state.history).toEqual([order[0]]);
    expect(t1.state.msIntoCall).toBe(0);
    expect(t1.state.lastEvent).toBe('call');
  });

  it('counts a miss when daubing an uncalled number and breaks the streak', () => {
    const s = createStateBoardBingo(SEED, { mode: 'classic' });
    const t = dispatchBoardBingo(s, { type: 'tick', ms: INTERVAL });
    const called = new Set(t.state.called);
    const idx = t.state.card.flat().findIndex((v) => v !== 0 && !called.has(v));
    expect(idx).toBeGreaterThanOrEqual(0);
    const res = dispatchBoardBingo(t.state, { type: 'daub', index: idx });
    expect(res.events).toEqual(['miss']);
    expect(res.state.misses).toBe(1);
    expect(res.state.daubs).toBe(0);
    expect(res.state.streak).toBe(0);
    expect(res.state.score).toBe(0);
    expect(res.state.lastEvent).toBe('miss');
    expect(res.state.marked[Math.floor(idx / 5)]![idx % 5]).toBe(false);
  });

  it('ignores taps on the already-marked free center and duplicate or invalid daubs', () => {
    const s = createStateBoardBingo(SEED, { mode: 'classic' });
    const center = dispatchBoardBingo(s, { type: 'daub', index: 12 });
    expect(center.events).toEqual([]);
    expect(center.state).toBe(s);
    let t = s;
    let idx = -1;
    for (let i = 0; i < 80 && idx < 0; i++) {
      t = dispatchBoardBingo(t, { type: 'tick', ms: INTERVAL }).state;
      const found = t.card.flat().indexOf(t.lastNumber);
      if (found >= 0 && t.lastNumber !== 0) idx = found;
    }
    expect(idx).toBeGreaterThanOrEqual(0);
    const d1 = dispatchBoardBingo(t, { type: 'daub', index: idx });
    expect(d1.events).toEqual(['daub']);
    expect(d1.state.markedCount).toBe(2);
    const dup = dispatchBoardBingo(d1.state, { type: 'daub', index: idx });
    expect(dup.events).toEqual([]);
    expect(dup.state).toBe(d1.state);
    const bad = dispatchBoardBingo(d1.state, { type: 'daub', index: 999 });
    expect(bad.events).toEqual([]);
    const frac = dispatchBoardBingo(d1.state, { type: 'daub', index: 1.5 });
    expect(frac.events).toEqual([]);
    expect(frac.state).toBe(d1.state);
  });

  it('daubing called numbers scores 10 then 11 with the streak multiplier', () => {
    const s = createStateBoardBingo(SEED, { mode: 'classic' });
    /** Tick until the freshly called number sits on an unmarked player cell. */
    const callOnCard = (start: StateBoardBingo) => {
      let cur = start;
      for (let i = 0; i < 80; i++) {
        cur = dispatchBoardBingo(cur, { type: 'tick', ms: INTERVAL }).state;
        const flat = cur.card.flat();
        const idx = flat.indexOf(cur.lastNumber);
        if (idx >= 0 && cur.lastNumber !== 0 && !cur.marked[Math.floor(idx / 5)]![idx % 5]) {
          return { state: cur, idx };
        }
      }
      throw new Error('no called number landed on the player card');
    };
    const c1 = callOnCard(s);
    const order = [...c1.state.called];
    const d1 = dispatchBoardBingo(c1.state, { type: 'daub', index: c1.idx });
    expect(d1.events).toEqual(['daub']);
    expect(d1.state.score).toBe(10);
    expect(d1.state.lastPoints).toBe(10);
    expect(d1.state.streak).toBe(1);
    expect(d1.state.bestStreak).toBe(1);
    expect(d1.state.daubs).toBe(1);
    expect(d1.state.lastNumber).toBe(order[order.length - 1]);
    expect(d1.state.lastCell).toBe(c1.idx);
    const c2 = callOnCard(d1.state);
    const d2 = dispatchBoardBingo(c2.state, { type: 'daub', index: c2.idx });
    expect(d2.events).toEqual(['daub']);
    expect(d2.state.streak).toBe(2);
    expect(d2.state.lastPoints).toBe(awardScore(10, 2, { step: 0.1, cap: 2 }));
    expect(d2.state.lastPoints).toBe(11);
    expect(d2.state.score).toBe(21);
  });

  it('completing a line grants +100 bonus and wins in classic mode', () => {
    let s = rigged('classic');
    const firstRow = [1, 16, 31, 46, 61];
    for (let i = 0; i < firstRow.length; i++) {
      s = dispatchBoardBingo(s, { type: 'tick', ms: INTERVAL }).state;
      const value = firstRow[i] as number;
      const idx = s.card.flat().indexOf(value);
      const res = dispatchBoardBingo(s, { type: 'daub', index: idx });
      s = res.state;
      if (i < firstRow.length - 1) {
        expect(res.events).toEqual(['daub']);
        expect(s.lines).toBe(0);
        expect(s.status).toBe('playing');
      } else {
        expect(res.events).toEqual(['daub', 'line', 'won']);
        expect(s.lines).toBe(1);
        expect(s.lastLineBonus).toBe(100);
        expect(s.lastEvent).toBe('won');
        expect(s.status).toBe('won');
        expect(s.endedReason).toBe('line');
        expect(s.score).toBe(10 + 11 + 12 + 13 + 14 + 100);
      }
    }
  });

  it('requires two completed lines to win in full mode', () => {
    let s = rigged('full');
    const sequence = [1, 16, 31, 46, 61, 2, 17, 32, 47, 62];
    for (let i = 0; i < sequence.length; i++) {
      s = dispatchBoardBingo(s, { type: 'tick', ms: INTERVAL }).state;
      const idx = s.card.flat().indexOf(sequence[i] as number);
      const res = dispatchBoardBingo(s, { type: 'daub', index: idx });
      s = res.state;
      if (i === 4) {
        expect(res.events).toEqual(['daub', 'line']);
        expect(s.lines).toBe(1);
        expect(s.status).toBe('playing');
        expect(s.lastEvent).toBe('line');
        expect(s.lastLineBonus).toBe(100);
      }
      if (i < 9) expect(s.status).toBe('playing');
    }
    expect(s.lines).toBe(2);
    expect(s.status).toBe('won');
    expect(s.endedReason).toBe('line');
    expect(s.lastEvent).toBe('won');
    expect(s.lastLineBonus).toBe(100);
  });

  it('rival needs one extra interval to win, then the round ends as lost', () => {
    const base = createStateBoardBingo(SEED, { mode: 'classic' });
    const rivalCard = [
      [1, 16, 31, 46, 61],
      [100, 101, 102, 103, 104],
      [105, 106, 107, 108, 109],
      [110, 111, 112, 113, 114],
      [115, 116, 117, 118, 119],
    ];
    let s: StateBoardBingo = {
      ...base,
      card: QUIET_RIVAL,
      rivalCard,
      marked: QUIET_RIVAL.map((row) => row.map(() => false)),
      markedCount: 0,
      lines: 0,
      rivalLines: 0,
      callOrder: [1, 16, 31, 46, 61, 2, 17, 32, 47, 62],
    };
    const five = dispatchBoardBingo(s, { type: 'tick', ms: INTERVAL * 5 });
    s = five.state;
    expect(s.calls).toBe(5);
    expect(s.rivalLines).toBe(1);
    expect(s.status).toBe('playing');
    expect(linesForCalled(rivalCard, s.called, 'classic')).toBe(1);
    const next = dispatchBoardBingo(s, { type: 'tick', ms: INTERVAL });
    expect(next.events).toEqual(['rival', 'lost']);
    expect(next.state.status).toBe('lost');
    expect(next.state.endedReason).toBe('rival');
    expect(next.state.lastEvent).toBe('lost');
    expect(next.state.calls).toBe(5);
  });

  it('ends as exhausted when the call pool runs dry without a winner', () => {
    const base = createStateBoardBingo(SEED, { mode: 'speed' });
    let s: StateBoardBingo = {
      ...base,
      card: QUIET_RIVAL,
      rivalCard: QUIET_RIVAL,
      marked: QUIET_RIVAL.map((row) => row.map(() => false)),
      markedCount: 0,
      lines: 0,
      rivalLines: 0,
      callOrder: [7, 9],
      callIntervalMs: 100,
    };
    s = dispatchBoardBingo(s, { type: 'tick', ms: 150 }).state;
    expect(s.calls).toBe(1);
    const res = dispatchBoardBingo(s, { type: 'tick', ms: 100 });
    expect(res.state.calls).toBe(2);
    expect(res.state.status).toBe('playing');
    const over = dispatchBoardBingo(res.state, { type: 'tick', ms: 100 });
    expect(over.events).toEqual(['exhausted', 'lost']);
    expect(over.state.status).toBe('lost');
    expect(over.state.endedReason).toBe('exhausted');
  });

  it('reset restores the same card and call order, clears progress, and freezes finished rounds', () => {
    let s = rigged('classic');
    s = dispatchBoardBingo(s, { type: 'tick', ms: INTERVAL }).state;
    s = dispatchBoardBingo(s, { type: 'daub', index: s.card.flat().indexOf(s.lastNumber) }).state;
    const reset = dispatchBoardBingo(s, { type: 'reset' });
    expect(reset.events).toEqual(['reset']);
    expect(reset.state.lastEvent).toBe('reset');
    expect(reset.state.called).toEqual([]);
    expect(reset.state.score).toBe(0);
    expect(reset.state.misses).toBe(0);
    const seeded = createStateBoardBingo(SEED, { mode: 'classic' });
    expect(reset.state.card).toEqual(seeded.card);
    expect(reset.state.card).not.toEqual(s.card);
    expect(reset.state.callOrder).toEqual(seeded.callOrder);
    expect(reset.state.status).toBe('playing');

    const won = createStateBoardBingo(SEED, { mode: 'classic' });
    const finished: StateBoardBingo = { ...won, status: 'won', endedReason: 'line' };
    const afterTick = dispatchBoardBingo(finished, { type: 'tick', ms: INTERVAL * 3 });
    expect(afterTick.events).toEqual([]);
    expect(afterTick.state).toBe(finished);
    const afterDaub = dispatchBoardBingo(finished, { type: 'daub', index: 0 });
    expect(afterDaub.events).toEqual([]);
  });
});