import { describe, expect, it } from 'vitest';
import {
  WORD_DIRECTIONS,
  buildCrossword,
  buildWordSearch,
  canPlaceWord,
  cellKey,
  crosswordEntryCells,
  formatCells,
  lineBetween,
  lineCells,
  parseCells,
  pickDistractors,
  uniqueChars,
  writeWord,
} from '@games/lexicon';
import { createRng, hashSeed } from '@games/drill';

describe('@games/lexicon grid primitives', () => {
  it('lineCells walks in each direction and lineBetween accepts row/col/diagonal only', () => {
    expect(lineCells({ r: 1, c: 2 }, [0, 1], 3)).toEqual([
      { r: 1, c: 2 },
      { r: 1, c: 3 },
      { r: 1, c: 4 },
    ]);
    expect(lineBetween({ r: 0, c: 0 }, { r: 2, c: 2 })).toHaveLength(3);
    expect(lineBetween({ r: 2, c: 2 }, { r: 0, c: 0 })).toEqual([
      { r: 2, c: 2 },
      { r: 1, c: 1 },
      { r: 0, c: 0 },
    ]);
    expect(lineBetween({ r: 0, c: 0 }, { r: 1, c: 2 })).toEqual([]);
    expect(lineBetween({ r: 3, c: 3 }, { r: 3, c: 3 })).toEqual([{ r: 3, c: 3 }]);
  });

  it('cellKey / parseCells / formatCells round-trip', () => {
    const cells = [
      { r: 0, c: 1 },
      { r: 2, c: 3 },
    ];
    expect(formatCells(cells)).toBe('0,1;2,3');
    expect(parseCells('0,1;2,3')).toEqual(cells);
    expect(parseCells('')).toEqual([]);
    expect(cellKey(4, 5)).toBe('4,5');
  });

  it('canPlaceWord allows empty and matching overlaps but rejects mismatch/out of bounds', () => {
    const grid = [
      ['', '', ''],
      ['', '', ''],
      ['', '', ''],
    ];
    const cells = lineCells({ r: 0, c: 0 }, [0, 1], 2);
    expect(canPlaceWord(grid, cells, '春风')).toBe(true);
    writeWord(grid, cells, '春风');
    expect(grid[0]).toEqual(['春', '风', '']);
    expect(canPlaceWord(grid, cells, '春风')).toBe(true);
    expect(canPlaceWord(grid, cells, '春雨')).toBe(false);
    expect(canPlaceWord(grid, [{ r: 2, c: 2 }, { r: 2, c: 3 }], '山水')).toBe(false);
    expect(canPlaceWord(grid, cells, '春')).toBe(false);
  });

  it('WORD_DIRECTIONS has four forward directions in bounds for small words', () => {
    expect(WORD_DIRECTIONS).toHaveLength(4);
    expect(WORD_DIRECTIONS).toContainEqual([0, 1]);
    expect(WORD_DIRECTIONS).toContainEqual([1, 0]);
    expect(WORD_DIRECTIONS).toContainEqual([1, 1]);
    expect(WORD_DIRECTIONS).toContainEqual([1, -1]);
  });
});

describe('@games/lexicon buildWordSearch', () => {
  const words = ['春风', '明月', '青山', '绿水', '白云', '大海', '星空', '花开'];

  it('places every word with matching letters and no conflicting cells (8x8, several seeds)', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const board = buildWordSearch(words, 8, createRng(hashSeed(seed)), '云山水月花风日星海天草木石雨');
      expect(board.size).toBe(8);
      expect(board.placements).toHaveLength(words.length);
      expect(board.grid).toHaveLength(8);
      expect(board.grid.every((row) => row.length === 8 && row.every((ch) => ch.length === 1))).toBe(true);
      for (const placement of board.placements) {
        expect(placement.cells).toHaveLength(2);
        placement.cells.forEach((cell, i) => {
          expect(board.grid[cell.r]?.[cell.c]).toBe(Array.from(placement.word)[i]);
        });
      }
    }
  });

  it('produces the same board for the same seed and a valid 10x10 board', () => {
    const a = buildWordSearch(words, 10, createRng(hashSeed('same')), '云山水月花风日星海天草木石雨');
    const b = buildWordSearch(words, 10, createRng(hashSeed('same')), '云山水月花风日星海天草木石雨');
    expect(a).toEqual(b);
    expect(a.size).toBe(10);
    expect(a.placements).toHaveLength(8);
    expect(a.grid).toHaveLength(10);
    expect(a.grid.every((row) => row.length === 10)).toBe(true);
  });

  it('deduplicates repeated words and rejects words longer than the board', () => {
    const board = buildWordSearch(['春风', '春风', '明月'], 6, createRng(7), '山水云月');
    expect(board.placements.map((p) => p.word)).toEqual(['春风', '明月']);
    expect(() => buildWordSearch(['非常长的词语'], 4, createRng(1), '山水')).toThrow();
  });
});

describe('@games/lexicon buildCrossword and helpers', () => {
  it('places crossing entries and keeps the shared character consistent', () => {
    const board = buildCrossword(4, 5, [
      { id: 'a', row: 0, col: 0, dir: 'across', word: '春风', clue: '和暖的春天气息' },
      { id: 'b', row: 0, col: 1, dir: 'down', word: '风雨', clue: '风和雨' },
    ]);
    expect(board.rows).toBe(4);
    expect(board.cols).toBe(5);
    expect(board.solution[0]?.[1]).toBe('风');
    expect(board.solution[1]?.[1]).toBe('雨');
    expect(board.entries[1]?.cells).toEqual([
      { r: 0, c: 1 },
      { r: 1, c: 1 },
    ]);
  });

  it('throws on crossing conflicts and out-of-bounds entries', () => {
    expect(() =>
      buildCrossword(4, 4, [
        { id: 'a', row: 0, col: 0, dir: 'across', word: '春风', clue: 'x' },
        { id: 'b', row: 0, col: 1, dir: 'down', word: '山水', clue: 'y' },
      ]),
    ).toThrow(/conflict/);
    expect(() =>
      buildCrossword(2, 2, [{ id: 'a', row: 1, col: 1, dir: 'across', word: '春风', clue: 'x' }]),
    ).toThrow(/out of bounds/);
  });

  it('crosswordEntryCells handles across and down', () => {
    expect(crosswordEntryCells({ row: 1, col: 2, dir: 'across', word: '青山' })).toEqual([
      { r: 1, c: 2 },
      { r: 1, c: 3 },
    ]);
    expect(crosswordEntryCells({ row: 1, col: 2, dir: 'down', word: '绿叶' })).toEqual([
      { r: 1, c: 2 },
      { r: 2, c: 2 },
    ]);
  });

  it('uniqueChars and pickDistractors keep order and exclude the answer', () => {
    expect(uniqueChars(['山水', '水月', '明月'])).toEqual(['山', '水', '月', '明']);
    const rng = createRng(11);
    const out = pickDistractors(['工', '可', '木', '丁', '鸟'], '工', [], 3, rng);
    expect(out).toHaveLength(3);
    expect(out).not.toContain('工');
    expect(new Set(out).size).toBe(3);
  });
});