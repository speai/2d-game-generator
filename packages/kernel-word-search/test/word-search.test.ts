import { describe, expect, it } from 'vitest';
import {
  WORD_SEARCH_DECKS,
  WORD_SEARCH_TOTAL,
  createStateWordSearch,
  dispatchWordSearch,
  isAdjacentCell,
  isWordSearchPrefix,
  normalizeConfigWordSearch,
  unfoundWords,
  wordSearchSignature,
  type StateWordSearch,
} from '@games/kernel-word-search';

function pickCell(s: StateWordSearch, r: number, c: number) {
  return dispatchWordSearch(s, { type: 'pick', row: r, col: c });
}

function solveWord(s: StateWordSearch, word: string): StateWordSearch {
  const placement = s.placements.find((p) => p.word === word);
  if (!placement) throw new Error(`no placement ${word}`);
  let cur = s;
  for (const cell of placement.cells) cur = pickCell(cur, cell.r, cell.c).state;
  return cur;
}

describe('kernel-word-search helpers', () => {
  it('isAdjacentCell requires 8-neighbourhood and rejects the same cell', () => {
    expect(isAdjacentCell({ r: 1, c: 1 }, { r: 0, c: 0 })).toBe(true);
    expect(isAdjacentCell({ r: 1, c: 1 }, { r: 1, c: 2 })).toBe(true);
    expect(isAdjacentCell({ r: 1, c: 1 }, { r: 1, c: 1 })).toBe(false);
    expect(isAdjacentCell({ r: 1, c: 1 }, { r: 3, c: 1 })).toBe(false);
  });

  it('isWordSearchPrefix accepts forward and reversed prefixes', () => {
    expect(isWordSearchPrefix('春', ['春风', '明月'])).toBe(true);
    expect(isWordSearchPrefix('风', ['春风', '明月'])).toBe(true);
    expect(isWordSearchPrefix('风春', ['春风', '明月'])).toBe(true);
    expect(isWordSearchPrefix('山', ['春风', '明月'])).toBe(false);
  });
});

describe('kernel-word-search', () => {
  it('normalizes config and exposes three deck definitions', () => {
    expect(normalizeConfigWordSearch(undefined)).toEqual({ deck: 'nature', size: 8 });
    expect(normalizeConfigWordSearch({ deck: 'animals', size: 10 })).toEqual({ deck: 'animals', size: 10 });
    expect(normalizeConfigWordSearch({ deck: 'x', size: 7 })).toEqual({ deck: 'nature', size: 8 });
    for (const deck of Object.values(WORD_SEARCH_DECKS)) {
      expect(deck.words).toHaveLength(8);
      expect(new Set(deck.words).size).toBe(8);
    }
  });

  it('boots a deterministic 8x8 or 10x10 board with 8 placements', () => {
    const a = createStateWordSearch(42, { deck: 'life', size: 8 });
    const b = createStateWordSearch(42, { deck: 'life', size: 8 });
    expect(a.grid).toEqual(b.grid);
    expect(a.placements).toEqual(b.placements);
    expect(a.grid).toHaveLength(8);
    expect(a.total).toBe(WORD_SEARCH_TOTAL);
    expect(a.status).toBe('playing');
    expect(a.lastEvent).toBe('');
    expect(unfoundWords(a).sort()).toEqual([...WORD_SEARCH_DECKS.life.words].sort());
    expect(wordSearchSignature(a)).toBe('life:8');

    const big = createStateWordSearch(42, { deck: 'animals', size: 10 });
    expect(big.grid).toHaveLength(10);
    expect(big.grid.every((row) => row.length === 10)).toBe(true);
    expect(big.placements).toHaveLength(8);
  });

  it('selecting the cells of a placed word in order finds it and scores', () => {
    let s = createStateWordSearch(11, { deck: 'nature', size: 8 });
    const placement = s.placements[0]!;
    const first = pickCell(s, placement.cells[0]!.r, placement.cells[0]!.c);
    s = first.state;
    expect(first.events).toEqual(['select']);
    expect(s.selected).toHaveLength(1);
    s = pickCell(s, placement.cells[1]!.r, placement.cells[1]!.c).state;
    expect(s.found).toContain(placement.word);
    expect(s.selected).toEqual([]);
    expect(s.lastEvent).toBe('found');
    expect(s.lastWord).toBe(placement.word);
    expect(s.lastPoints).toBe(100);
    expect(s.streak).toBe(1);
    expect(s.score).toBe(100);
    expect(unfoundWords(s)).not.toContain(placement.word);
  });

  it('accepts a word selected in reverse direction', () => {
    let s = createStateWordSearch(13, { deck: 'life', size: 8 });
    const placement = s.placements[1]!;
    for (const cell of [...placement.cells].reverse()) {
      s = pickCell(s, cell.r, cell.c).state;
    }
    expect(s.found).toContain(placement.word);
  });

  it('tapping the last selected cell trims it, tapping it again clears, earlier cells are ignored', () => {
    let s = createStateWordSearch(15, { deck: 'nature', size: 8 });
    const p = s.placements.find((item) => item.cells.length === 2)!;
    // manually set a 2-cell selection so the test does not depend on board letters
    s = { ...s, selected: [p.cells[0]!, p.cells[1]!] };
    const trimmed = pickCell(s, p.cells[1]!.r, p.cells[1]!.c);
    expect(trimmed.events).toEqual(['select']);
    expect(trimmed.state.selected).toEqual([p.cells[0]!]);
    const cleared = pickCell(trimmed.state, p.cells[0]!.r, p.cells[0]!.c);
    expect(cleared.events).toEqual(['clear']);
    expect(cleared.state.selected).toEqual([]);
    const ignored = pickCell(s, p.cells[0]!.r, p.cells[0]!.c);
    expect(ignored.events).toEqual([]);
    expect(ignored.state).toBe(s);
  });

  it('a deviating third cell breaks the line and counts a miss', () => {
    const base = createStateWordSearch(21, { deck: 'animals', size: 8 });
    const s: StateWordSearch = {
      ...base,
      selected: [
        { r: 0, c: 0 },
        { r: 0, c: 1 },
      ],
    };
    const res = pickCell(s, 1, 0);
    expect(res.events).toEqual(['miss']);
    expect(res.state.lastReason).toBe('line');
    expect(res.state.selected).toEqual([]);
    expect(res.state.misses).toBe(1);
    expect(res.state.streak).toBe(0);
  });

  it('non-prefix selection counts a miss and clears selection', () => {
    const s = createStateWordSearch(33, { deck: 'nature', size: 8 });
    let missSeen = false;
    outer: for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const t = pickCell(s, r, c).state;
        if (t.lastEvent === 'miss') continue;
        for (const [dr, dc] of [
          [0, 1],
          [1, 0],
          [1, 1],
          [1, -1],
        ] as const) {
          const rr = r + dr;
          const cc = c + dc;
          if (rr < 0 || rr >= 8 || cc < 0 || cc >= 8) continue;
          const u = pickCell(t, rr, cc);
          if (u.state.lastEvent === 'miss' && u.state.lastReason === 'not-word') {
            missSeen = true;
            expect(u.state.selected).toEqual([]);
            expect(u.state.misses).toBe(1);
            expect(u.state.streak).toBe(0);
            break outer;
          }
        }
      }
    }
    expect(missSeen).toBe(true);
  });

  it('hint cycles unfound words, increments count and clears selection', () => {
    let s = createStateWordSearch(5, { deck: 'life', size: 8 });
    const p = s.placements[0]!;
    s = pickCell(s, p.cells[0]!.r, p.cells[0]!.c).state;
    const res = dispatchWordSearch(s, { type: 'hint' });
    s = res.state;
    expect(res.events).toEqual(['hint']);
    expect(s.hints).toBe(1);
    expect(s.selected).toEqual([]);
    expect(s.hint?.word).toBe(s.placements[0]!.word);
    expect(s.hint?.cells).toHaveLength(2);
    const second = dispatchWordSearch(s, { type: 'hint' }).state;
    expect(second.hints).toBe(2);
    expect(second.hint?.word).toBe(s.placements[1]!.word);
    expect(dispatchWordSearch(s, { type: 'clear' }).events).toEqual([]);
  });

  it('finding all eight words completes the round and late input is ignored', () => {
    let board = createStateWordSearch(17, { deck: 'nature', size: 8 });
    for (const placement of board.placements) {
      let next = board;
      for (const cell of placement.cells) next = pickCell(next, cell.r, cell.c).state;
      board = next;
    }
    expect(board.found).toHaveLength(8);
    expect(board.status).toBe('done');
    expect(board.endedReason).toBe('complete');
    expect(board.score).toBeGreaterThan(800);
    const after = pickCell(board, 0, 0);
    expect(after.events).toEqual([]);
    expect(after.state).toBe(board);
    expect(dispatchWordSearch(board, { type: 'hint' }).events).toEqual([]);
  });

  it('reset restores the same board and clears progress', () => {
    let s = createStateWordSearch(29, { deck: 'animals', size: 8 });
    const grid = s.grid;
    s = solveWord(s, s.placements[0]!.word);
    s = dispatchWordSearch(s, { type: 'hint' }).state;
    const reset = dispatchWordSearch(s, { type: 'reset' });
    expect(reset.events).toEqual(['reset']);
    expect(reset.state.grid).toEqual(grid);
    expect(reset.state.found).toEqual([]);
    expect(reset.state.hints).toBe(0);
    expect(reset.state.score).toBe(0);
    expect(reset.state.hint).toBeNull();
    expect(reset.state.lastEvent).toBe('reset');
  });
});