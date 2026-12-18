import { describe, expect, it } from 'vitest';
import {
  KERNEL_ID,
  canStackTableau,
  canToFoundation,
  cardOf,
  cardRank,
  cardSuit,
  dealSolitaire,
  foundationCount,
  isRed,
  isRun,
  kernelSolitaire,
  listFoundationMoves,
  normalizeConfigSolitaire,
  type CommandSolitaire,
  type EventSolitaire,
  type StateSolitaire,
  type Suit,
} from '../src/index';

const SPADE: Suit = 0;
const HEART: Suit = 1;
const DIAMOND: Suit = 2;
const CLUB: Suit = 3;

function play(state: StateSolitaire, cmds: CommandSolitaire[]): StateSolitaire {
  let s = state;
  for (const cmd of cmds) s = kernelSolitaire.dispatch(s, cmd).state;
  return s;
}

function blankState(patch: Partial<StateSolitaire> = {}): StateSolitaire {
  const base: StateSolitaire = {
    drawCount: 1,
    stock: [],
    waste: [],
    foundations: [[], [], [], []],
    tableau: [[], [], [], [], [], [], []],
    faceUp: [0, 0, 0, 0, 0, 0, 0],
    moves: 0,
    status: 'playing',
    history: [],
    rngState: 0,
  };
  return {
    ...base,
    ...patch,
    foundations: patch.foundations ? patch.foundations.map((p) => [...p]) : base.foundations,
    tableau: patch.tableau ? patch.tableau.map((p) => [...p]) : base.tableau,
    faceUp: patch.faceUp ? [...patch.faceUp] : base.faceUp,
  };
}

describe('card helpers', () => {
  it('encodes and decodes cards', () => {
    for (let c = 0; c < 52; c++) {
      expect(cardOf(cardSuit(c), cardRank(c))).toBe(c);
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThan(52);
    }
    expect(cardOf(SPADE, 0)).toBe(0);
    expect(cardOf(CLUB, 12)).toBe(51);
    expect(isRed(cardOf(HEART, 4))).toBe(true);
    expect(isRed(cardOf(DIAMOND, 4))).toBe(true);
    expect(isRed(cardOf(SPADE, 4))).toBe(false);
    expect(isRed(cardOf(CLUB, 4))).toBe(false);
  });

  it('stack rule: descending rank and alternating color', () => {
    expect(canStackTableau(cardOf(SPADE, 4), cardOf(HEART, 5))).toBe(true);
    expect(canStackTableau(cardOf(HEART, 4), cardOf(CLUB, 5))).toBe(true);
    expect(canStackTableau(cardOf(SPADE, 4), cardOf(CLUB, 5))).toBe(false);
    expect(canStackTableau(cardOf(SPADE, 4), cardOf(HEART, 6))).toBe(false);
    expect(canStackTableau(cardOf(SPADE, 5), cardOf(HEART, 5))).toBe(false);
    expect(canStackTableau(cardOf(SPADE, 0), cardOf(HEART, 12))).toBe(false);
  });

  it('recognises valid runs', () => {
    expect(isRun([cardOf(HEART, 6), cardOf(SPADE, 5), cardOf(HEART, 4)])).toBe(true);
    expect(isRun([cardOf(HEART, 6), cardOf(SPADE, 5), cardOf(CLUB, 4)])).toBe(false);
    expect(isRun([cardOf(HEART, 6)])).toBe(true);
    expect(isRun([])).toBe(true);
    expect(isRun([cardOf(HEART, 6), cardOf(SPADE, 3)])).toBe(false);
  });

  it('foundation accepts only the next rank of the matching suit', () => {
    const foundations = [[cardOf(SPADE, 0)], [], [], []];
    expect(canToFoundation(foundations, cardOf(SPADE, 1))).toBe(true);
    expect(canToFoundation(foundations, cardOf(SPADE, 2))).toBe(false);
    expect(canToFoundation(foundations, cardOf(HEART, 0))).toBe(true);
    expect(canToFoundation([[], [], [], []], cardOf(CLUB, 1))).toBe(false);
  });
});

describe('normalizeConfigSolitaire', () => {
  it('supports draw 1 and draw 3 only', () => {
    expect(normalizeConfigSolitaire()).toEqual({ drawCount: 1 });
    expect(normalizeConfigSolitaire({ drawCount: 3 })).toEqual({ drawCount: 3 });
    expect(normalizeConfigSolitaire({ drawCount: 2 as unknown as 1 })).toEqual({ drawCount: 1 });
  });
});

describe('solitaire deal', () => {
  it('deals a full deck with triangular tableau columns, one face-up each, 24 in stock', () => {
    const s = dealSolitaire(12345, 1);
    const all = [...s.stock, ...s.waste, ...s.tableau.flat(), ...s.foundations.flat()];
    expect(all.length).toBe(52);
    expect(new Set(all).size).toBe(52);
    expect(s.stock.length).toBe(24);
    expect(s.waste.length).toBe(0);
    expect(s.tableau.map((c) => c.length)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(s.faceUp).toEqual([1, 1, 1, 1, 1, 1, 1]);
    expect(s.foundations).toEqual([[], [], [], []]);
    expect(s.status).toBe('playing');
    expect(s.moves).toBe(0);
    expect(s.history.length).toBe(0);
  });

  it('is deterministic per seed and differs across seeds', () => {
    const a = kernelSolitaire.createInitialState(777, { drawCount: 1 });
    const b = kernelSolitaire.createInitialState(777, { drawCount: 1 });
    expect(kernelSolitaire.checksum(a)).toBe(kernelSolitaire.checksum(b));
    const c = kernelSolitaire.createInitialState(778, { drawCount: 1 });
    expect(kernelSolitaire.checksum(c)).not.toBe(kernelSolitaire.checksum(a));
    expect(kernelSolitaire.id).toBe(KERNEL_ID);
  });
});

describe('drawing', () => {
  it('draw 1 moves one card at a time and recycles the waste when the stock runs out', () => {
    let s = dealSolitaire(42, 1);
    let res = kernelSolitaire.dispatch(s, { type: 'draw' });
    expect(res.events[0]).toEqual({ type: 'draw', recycled: false, count: 1 });
    s = res.state;
    expect(s.waste.length).toBe(1);
    expect(s.stock.length).toBe(23);
    expect(s.moves).toBe(1);

    s = play(s, Array.from({ length: 23 }, () => ({ type: 'draw' }) as const));
    expect(s.stock.length).toBe(0);
    expect(s.waste.length).toBe(24);
    const wasteBefore = [...s.waste];

    res = kernelSolitaire.dispatch(s, { type: 'draw' });
    expect(res.events[0]).toEqual({ type: 'draw', recycled: true, count: 0 });
    s = res.state;
    expect(s.stock.length).toBe(24);
    expect(s.waste.length).toBe(0);
    expect(s.stock[0]).toBe(wasteBefore[23]);
    expect(s.stock[23]).toBe(wasteBefore[0]);
    expect(s.moves).toBe(25);

    const again = kernelSolitaire.dispatch(s, { type: 'draw' }).state;
    expect(again.waste[0]).toBe(wasteBefore[0]);
  });

  it('draw 3 draws three cards (or what remains) per tap', () => {
    let s = dealSolitaire(99, 3);
    s = kernelSolitaire.dispatch(s, { type: 'draw' }).state;
    expect(s.waste.length).toBe(3);
    expect(s.stock.length).toBe(21);
    s = play(s, Array.from({ length: 7 }, () => ({ type: 'draw' }) as const));
    expect(s.stock.length).toBe(0);
    expect(s.waste.length).toBe(24);
    const recycled = kernelSolitaire.dispatch(s, { type: 'draw' }).state;
    expect(recycled.stock.length).toBe(24);
  });

  it('rejects drawing when both stock and waste are empty', () => {
    const s = blankState();
    const res = kernelSolitaire.dispatch(s, { type: 'draw' });
    expect(res.events[0]).toEqual({ type: 'invalid', reason: 'empty' });
    expect(res.state).toBe(s);
  });
});

describe('tableau moves', () => {
  it('moves a single card onto an opposite-color next rank and flips the exposed card', () => {
    const s = blankState({
      tableau: [
        [cardOf(HEART, 8), cardOf(SPADE, 5)],
        [cardOf(SPADE, 11), cardOf(HEART, 6)],
        [],
        [],
        [],
        [],
        [],
      ],
      faceUp: [1, 1, 0, 0, 0, 0, 0],
    });
    // col0: 9♥ face-down, 6♠ face-up; col1: Q♠ face-down, 7♥ face-up
    const res = kernelSolitaire.dispatch(s, { type: 'move', from: { kind: 'tableau', col: 0 }, to: { kind: 'tableau', col: 1 } });
    const ev = res.events[0];
    expect(ev?.type).toBe('move');
    if (ev?.type === 'move') {
      expect(ev.count).toBe(1);
      expect(ev.flipped).toBe(true);
    }
    const t = res.state;
    expect(t.tableau[1]).toEqual([cardOf(SPADE, 11), cardOf(HEART, 6), cardOf(SPADE, 5)]);
    expect(t.faceUp[1]).toBe(2);
    expect(t.tableau[0]).toEqual([cardOf(HEART, 8)]);
    expect(t.faceUp[0]).toBe(1);
    expect(t.moves).toBe(1);
  });

  it('moves a valid multi-card run and updates face-up counts', () => {
    // col0: K♠(down), 8♥, 7♠, 6♥ — move the 7♠ 6♥ pair onto 8♦
    const s = blankState({
      tableau: [
        [cardOf(SPADE, 12), cardOf(HEART, 7), cardOf(SPADE, 6), cardOf(HEART, 5)],
        [cardOf(DIAMOND, 12), cardOf(DIAMOND, 7)],
        [],
        [],
        [],
        [],
        [],
      ],
      faceUp: [3, 1, 0, 0, 0, 0, 0],
    });
    const res = kernelSolitaire.dispatch(s, {
      type: 'move',
      from: { kind: 'tableau', col: 0 },
      to: { kind: 'tableau', col: 1 },
      count: 2,
    });
    const ev = res.events[0];
    if (ev?.type === 'move') {
      expect(ev.count).toBe(2);
      expect(ev.flipped).toBe(false);
    }
    expect(res.state.tableau[1]).toEqual([
      cardOf(DIAMOND, 12),
      cardOf(DIAMOND, 7),
      cardOf(SPADE, 6),
      cardOf(HEART, 5),
    ]);
    expect(res.state.faceUp[1]).toBe(3);
    expect(res.state.tableau[0]).toEqual([cardOf(SPADE, 12), cardOf(HEART, 7)]);
    expect(res.state.faceUp[0]).toBe(1);
  });

  it('only a King may move to an empty column', () => {
    const s = blankState({
      tableau: [[cardOf(SPADE, 12)], [cardOf(HEART, 8)], [], [], [], [], []],
      faceUp: [1, 1, 0, 0, 0, 0, 0],
    });
    const bad = kernelSolitaire.dispatch(s, { type: 'move', from: { kind: 'tableau', col: 1 }, to: { kind: 'tableau', col: 2 } });
    expect(bad.events[0]).toEqual({ type: 'invalid', reason: 'no-move' });
    const good = kernelSolitaire.dispatch(s, { type: 'move', from: { kind: 'tableau', col: 0 }, to: { kind: 'tableau', col: 2 } });
    expect(good.events[0]?.type).toBe('move');
    expect(good.state.tableau[2]).toEqual([cardOf(SPADE, 12)]);
    expect(good.state.tableau[0]).toEqual([]);
    expect(good.state.faceUp[0]).toBe(0);
  });

  it('rejects illegal tableau moves without mutating state', () => {
    const s = blankState({
      tableau: [
        [cardOf(SPADE, 5), cardOf(HEART, 4), cardOf(CLUB, 3)],
        [cardOf(HEART, 6)],
        [cardOf(DIAMOND, 8)],
        [],
        [],
        [],
        [],
      ],
      faceUp: [3, 1, 1, 0, 0, 0, 0],
    });
    const cases: CommandSolitaire[] = [
      // same column
      { type: 'move', from: { kind: 'tableau', col: 0 }, to: { kind: 'tableau', col: 0 } },
      // wrong color (5♠ onto 6♥ would be OK, but 4♥ onto 6♥ is not)
      { type: 'move', from: { kind: 'tableau', col: 0 }, to: { kind: 'tableau', col: 1 }, count: 2 },
      // non-run group
      { type: 'move', from: { kind: 'tableau', col: 0 }, to: { kind: 'tableau', col: 2 }, count: 2 },
      // more cards than face-up
      { type: 'move', from: { kind: 'tableau', col: 1 }, to: { kind: 'tableau', col: 2 }, count: 2 },
      { type: 'move', from: { kind: 'tableau', col: 1 }, to: { kind: 'tableau', col: 2 }, count: 0 },
      // wrong rank
      { type: 'move', from: { kind: 'tableau', col: 0 }, to: { kind: 'tableau', col: 2 }, count: 1 },
      // out of range
      { type: 'move', from: { kind: 'tableau', col: 9 }, to: { kind: 'tableau', col: 2 } },
      { type: 'move', from: { kind: 'tableau', col: 0 }, to: { kind: 'tableau', col: -1 } },
    ];
    for (const cmd of cases) {
      const res = kernelSolitaire.dispatch(s, cmd);
      expect(res.events[0]?.type).toBe('invalid');
      expect(res.state).toBe(s);
    }
  });
});

describe('foundation, waste and auto-collect', () => {
  it('sends waste and tableau aces to foundations, flipping cards underneath', () => {
    let s = blankState({
      waste: [cardOf(CLUB, 4), cardOf(HEART, 0)],
      tableau: [[cardOf(SPADE, 9), cardOf(SPADE, 0)], [], [], [], [], [], []],
      faceUp: [1, 0, 0, 0, 0, 0, 0],
    });
    const moves = listFoundationMoves(s);
    expect(moves).toEqual([
      { from: { kind: 'waste' }, card: cardOf(HEART, 0) },
      { from: { kind: 'tableau', col: 0 }, card: cardOf(SPADE, 0) },
    ]);
    let res = kernelSolitaire.dispatch(s, { type: 'move', from: { kind: 'waste' }, to: { kind: 'foundation' } });
    expect(res.events[0]?.type).toBe('move');
    s = res.state;
    expect(s.foundations[HEART]).toEqual([cardOf(HEART, 0)]);
    expect(s.waste).toEqual([cardOf(CLUB, 4)]);
    res = kernelSolitaire.dispatch(s, { type: 'move', from: { kind: 'tableau', col: 0 }, to: { kind: 'foundation' } });
    const ev = res.events[0];
    if (ev?.type === 'move') expect(ev.flipped).toBe(true);
    s = res.state;
    expect(s.foundations[SPADE]).toEqual([cardOf(SPADE, 0)]);
    expect(s.faceUp[0]).toBe(1);
    expect(s.tableau[0]).toEqual([cardOf(SPADE, 9)]);
    expect(foundationCount(s)).toBe(2);
    expect(kernelSolitaire.score(s)).toBe(20);
    expect(listFoundationMoves(s)).toEqual([]);
  });

  it('only moves one card at a time onto a foundation and enforces suit order', () => {
    const s = blankState({
      foundations: [[cardOf(SPADE, 0)], [], [], []],
      waste: [cardOf(SPADE, 2)],
      tableau: [[cardOf(SPADE, 0), cardOf(SPADE, 1)], [], [], [], [], [], []],
      faceUp: [2, 0, 0, 0, 0, 0, 0],
    });
    // 3♠ cannot go before 2♠ even though A♠ is down
    const blocked = kernelSolitaire.dispatch(s, { type: 'move', from: { kind: 'waste' }, to: { kind: 'foundation' } });
    expect(blocked.events[0]).toEqual({ type: 'invalid', reason: 'no-move' });
    const ok = kernelSolitaire.dispatch(s, { type: 'move', from: { kind: 'tableau', col: 0 }, to: { kind: 'foundation' } });
    expect(ok.events[0]?.type).toBe('move');
    expect(ok.state.foundations[SPADE]).toEqual([cardOf(SPADE, 0), cardOf(SPADE, 1)]);
    const now = kernelSolitaire.dispatch(ok.state, { type: 'move', from: { kind: 'waste' }, to: { kind: 'foundation' } });
    expect(now.events[0]?.type).toBe('move');
    expect(now.state.foundations[SPADE]).toEqual([cardOf(SPADE, 0), cardOf(SPADE, 1), cardOf(SPADE, 2)]);
    // multi-card to foundation is rejected
    const multi = kernelSolitaire.dispatch(s, { type: 'move', from: { kind: 'tableau', col: 0 }, to: { kind: 'foundation' }, count: 2 });
    expect(multi.events[0]?.type).toBe('invalid');
  });

  it('lets foundation cards return to a tableau column', () => {
    const s = blankState({
      foundations: [[cardOf(SPADE, 0), cardOf(SPADE, 1)], [], [], []],
      tableau: [[cardOf(HEART, 9), cardOf(DIAMOND, 2)], [], [], [], [], [], []],
      faceUp: [2, 0, 0, 0, 0, 0, 0],
    });
    const res = kernelSolitaire.dispatch(s, {
      type: 'move',
      from: { kind: 'foundation', suit: SPADE },
      to: { kind: 'tableau', col: 0 },
    });
    expect(res.events[0]?.type).toBe('move');
    expect(res.state.foundations[SPADE]).toEqual([cardOf(SPADE, 0)]);
    expect(res.state.tableau[0]).toEqual([cardOf(HEART, 9), cardOf(DIAMOND, 2), cardOf(SPADE, 1)]);
    expect(res.state.faceUp[0]).toBe(3);
    const emptyFoundation = kernelSolitaire.dispatch(s, {
      type: 'move',
      from: { kind: 'foundation', suit: DIAMOND },
      to: { kind: 'tableau', col: 0 },
    });
    expect(emptyFoundation.events[0]).toEqual({ type: 'invalid', reason: 'empty' });
  });

  it('sends a waste card onto a tableau column', () => {
    const s = blankState({
      waste: [cardOf(CLUB, 5)],
      tableau: [[cardOf(HEART, 6)], [], [], [], [], [], []],
      faceUp: [1, 0, 0, 0, 0, 0, 0],
    });
    const res = kernelSolitaire.dispatch(s, {
      type: 'move',
      from: { kind: 'waste' },
      to: { kind: 'tableau', col: 0 },
    });
    expect(res.events[0]?.type).toBe('move');
    expect(res.state.waste).toEqual([]);
    expect(res.state.tableau[0]).toEqual([cardOf(HEART, 6), cardOf(CLUB, 5)]);
    expect(res.state.faceUp[0]).toBe(2);
  });
});

describe('undo, win and checksum', () => {
  it('undo restores the previous position and rejects when history is empty', () => {
    let s = dealSolitaire(2024, 1);
    const initial = kernelSolitaire.checksum(s);
    const empty = kernelSolitaire.dispatch(s, { type: 'undo' });
    expect(empty.events[0]).toEqual({ type: 'invalid', reason: 'nothing-to-undo' });
    s = kernelSolitaire.dispatch(s, { type: 'draw' }).state;
    s = kernelSolitaire.dispatch(s, { type: 'draw' }).state;
    expect(s.history.length).toBe(2);
    const undone = kernelSolitaire.dispatch(s, { type: 'undo' });
    expect(undone.events[0]).toEqual({ type: 'undo' });
    s = undone.state;
    expect(s.waste.length).toBe(1);
    expect(s.moves).toBe(1);
    s = kernelSolitaire.dispatch(s, { type: 'undo' }).state;
    expect(kernelSolitaire.checksum(s)).toBe(initial);
    expect(s.history.length).toBe(0);
  });

  it('declares a win when all four foundations reach King and blocks further moves', () => {
    const nearWin: StateSolitaire = blankState({
      foundations: [
        Array.from({ length: 13 }, (_, r) => cardOf(SPADE, r)),
        Array.from({ length: 13 }, (_, r) => cardOf(HEART, r)),
        Array.from({ length: 13 }, (_, r) => cardOf(DIAMOND, r)),
        Array.from({ length: 12 }, (_, r) => cardOf(CLUB, r)),
      ],
      waste: [cardOf(CLUB, 12)],
    });
    expect(kernelSolitaire.isTerminal(nearWin)).toBe(false);
    const res = kernelSolitaire.dispatch(nearWin, { type: 'move', from: { kind: 'waste' }, to: { kind: 'foundation' } });
    expect(res.events.map((e) => e.type)).toEqual(['move', 'win']);
    const won = res.state;
    expect(won.status).toBe('won');
    expect(kernelSolitaire.isTerminal(won)).toBe(true);
    expect(kernelSolitaire.score(won)).toBe(520);
    const after: EventSolitaire | undefined = kernelSolitaire.dispatch(won, { type: 'draw' }).events[0];
    expect(after).toEqual({ type: 'invalid', reason: 'finished' });
    // undo from a won state is still allowed
    const back = kernelSolitaire.dispatch(won, { type: 'undo' });
    expect(back.events[0]).toEqual({ type: 'undo' });
    expect(back.state.status).toBe('playing');
    expect(back.state.foundations[CLUB]).toHaveLength(12);
  });

  it('checksums track moves and undo restores them', () => {
    let s = dealSolitaire(31337, 3);
    const a = kernelSolitaire.checksum(s);
    s = kernelSolitaire.dispatch(s, { type: 'draw' }).state;
    const b = kernelSolitaire.checksum(s);
    expect(b).not.toBe(a);
    s = kernelSolitaire.dispatch(s, { type: 'undo' }).state;
    expect(kernelSolitaire.checksum(s)).toBe(a);
  });

  it('a freshly dealt game always has at least one legal action (draw)', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = dealSolitaire(seed, 1);
      expect(s.stock.length).toBeGreaterThan(0);
      expect(kernelSolitaire.dispatch(s, { type: 'draw' }).events[0]?.type).toBe('draw');
    }
  });
});