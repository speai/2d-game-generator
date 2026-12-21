import { describe, expect, it } from 'vitest';
import {
  CROSS_COLS,
  CROSS_DECKS,
  CROSS_EASY_ENTRIES,
  CROSS_ROWS,
  activeCrossWord,
  correctCrossChar,
  createStateWordCross,
  dispatchWordCross,
  isActiveCrossCell,
  normalizeConfigWordCross,
  wordCrossSignature,
  type StateWordCross,
} from '@games/kernel-word-cross';
import { cellKey } from '@games/lexicon';

function solveEntryWithEvents(state: StateWordCross, entryIdx: number) {
  let s = dispatchWordCross(state, { type: 'select', entry: entryIdx }).state;
  let events: string[] = [];
  let guard = 0;
  while (!s.locked[entryIdx] && guard++ < 20) {
    const entry = s.entries[entryIdx]!;
    const cell = entry.cells[s.activePos]!;
    const ch = s.solution[cell.r]?.[cell.c] ?? '';
    const res = dispatchWordCross(s, { type: 'pick', char: ch });
    s = res.state;
    events = res.events;
  }
  return { state: s, events };
}

function solveEntry(state: StateWordCross, entryIdx: number): StateWordCross {
  let s = dispatchWordCross(state, { type: 'select', entry: entryIdx }).state;
  let guard = 0;
  while (!s.locked[entryIdx] && guard++ < 20) {
    const entry = s.entries[entryIdx]!;
    const cell = entry.cells[s.activePos]!;
    const ch = s.solution[cell.r]?.[cell.c] ?? '';
    s = dispatchWordCross(s, { type: 'pick', char: ch }).state;
  }
  return s;
}

describe('kernel-word-cross data and config', () => {
  it('normalizes config and defines three valid 4x4 puzzles', () => {
    expect(normalizeConfigWordCross(undefined)).toEqual({ deck: 'scenery', difficulty: 'easy' });
    expect(normalizeConfigWordCross({ deck: 'daily', difficulty: 'hard' })).toEqual({
      deck: 'daily',
      difficulty: 'hard',
    });
    expect(normalizeConfigWordCross({ deck: 'x', difficulty: 'ultra' })).toEqual({
      deck: 'scenery',
      difficulty: 'easy',
    });
    for (const deck of Object.values(CROSS_DECKS)) {
      expect(deck.entries).toHaveLength(6);
      expect(new Set(deck.entries.map((e) => e.word)).size).toBe(6);
      expect(deck.entries.every((e) => e.clue.length > 0)).toBe(true);
    }
  });

  it('boots deterministic easy and hard states with correct banking and prefill', () => {
    const easyA = createStateWordCross(8, { deck: 'scenery', difficulty: 'easy' });
    const easyB = createStateWordCross(8, { deck: 'scenery', difficulty: 'easy' });
    expect(easyA).toEqual(easyB);
    expect(easyA.rows).toBe(CROSS_ROWS);
    expect(easyA.cols).toBe(CROSS_COLS);
    expect(easyA.entries).toHaveLength(CROSS_EASY_ENTRIES);
    expect(easyA.total).toBe(4);
    expect(Object.keys(easyA.prefilled).sort()).toEqual([cellKey(0, 0), cellKey(2, 2)].sort());
    expect(easyA.filled[cellKey(0, 0)]).toBe(easyA.solution[0]?.[0]);
    expect(easyA.activePos).toBe(1);
    expect(easyA.bank.length).toBeGreaterThanOrEqual(7);
    expect(wordCrossSignature(easyA)).toBe('scenery:easy');
    expect(activeCrossWord(easyA)).toBe('春风');
    expect(correctCrossChar(easyA, 0, 0)).toBe('春');
    expect(isActiveCrossCell(easyA, 3, 3)).toBe(false);
    expect(isActiveCrossCell(easyA, 1, 1)).toBe(true);

    const hard = createStateWordCross(8, { deck: 'scenery', difficulty: 'hard' });
    expect(hard.entries).toHaveLength(6);
    expect(hard.total).toBe(6);
    expect(hard.prefilled).toEqual({});
    expect(hard.filled).toEqual({});
    expect(isActiveCrossCell(hard, 3, 3)).toBe(true);
    expect(hard.bank.length).toBeGreaterThan(easyA.bank.length);
    expect(wordCrossSignature(hard)).toBe('scenery:hard');
  });
});

describe('kernel-word-cross gameplay', () => {
  it('fills letters, locks a correct word and awards streak points', () => {
    let s = createStateWordCross(10, { deck: 'scenery', difficulty: 'easy' });
    // entry 0 春风: (0,0) is prefilled 春, so only (0,1) needs 风
    s = dispatchWordCross(s, { type: 'select', entry: 0 }).state;
    expect(s.activePos).toBe(1);
    const fill = dispatchWordCross(s, { type: 'pick', char: '风' });
    s = fill.state;
    expect(fill.events).toEqual(['word-correct']);
    expect(s.locked[0]).toBe(true);
    expect(s.completed).toBe(1);
    expect(s.streak).toBe(1);
    expect(s.score).toBe(100);
    expect(s.lastEvent).toBe('word-correct');
    expect(s.lastWord).toBe('春风');
    expect(s.lastCorrect).toBe(true);
    expect(s.activeEntry).toBe(1);
  });

  it('crossing letters cascade-complete the last word in easy mode', () => {
    let s = createStateWordCross(10, { deck: 'scenery', difficulty: 'easy' });
    s = solveEntry(s, 0);
    expect(s.completed).toBe(1);
    s = solveEntry(s, 1);
    expect(s.completed).toBe(2);
    const res = solveEntryWithEvents(s, 2);
    expect(res.state.status).toBe('done');
    expect(res.state.endedReason).toBe('complete');
    expect(res.state.completed).toBe(4);
    expect(res.state.locked).toEqual([true, true, true, true]);
    expect(res.events).toContain('done');
    expect(res.state.score).toBe(100 + 110 + 120 + 130);
  });

  it('selecting default pos lands on first empty cell, explicit pos is clamped', () => {
    let s = createStateWordCross(10, { deck: 'daily', difficulty: 'easy' });
    s = dispatchWordCross(s, { type: 'select', entry: 1 }).state;
    expect(s.activeEntry).toBe(1);
    expect(s.activePos).toBe(0); // entry 1 has no prefilled cells; (0,1) is empty
    s = dispatchWordCross(s, { type: 'select', entry: 99, pos: 99 }).state;
    expect(s.activeEntry).toBe(s.entries.length - 1);
    expect(s.activePos).toBeLessThanOrEqual(s.entries[s.activeEntry]!.cells.length - 1);
  });

  it('a wrong word clears editable cells but keeps a crossing locked letter', () => {
    let s = createStateWordCross(12, { deck: 'scenery', difficulty: 'easy' });
    // lock entry 0 so (0,1)=风 becomes protected
    s = solveEntry(s, 0);
    expect(s.locked[0]).toBe(true);
    // entry 1 风雨 shares (0,1)=风; fill (1,1) with wrong char 山
    s = dispatchWordCross(s, { type: 'select', entry: 1 }).state;
    expect(s.activePos).toBe(1);
    const res = dispatchWordCross(s, { type: 'pick', char: '山' });
    s = res.state;
    expect(res.events).toEqual(['word-wrong']);
    expect(s.lastEvent).toBe('word-wrong');
    expect(s.lastCorrect).toBe(false);
    expect(s.misses).toBe(1);
    expect(s.streak).toBe(0);
    expect(s.locked[1]).toBe(false);
    expect(s.filled[cellKey(0, 1)]).toBe('风');
    expect(s.filled[cellKey(1, 1)]).toBeUndefined();
    expect(s.activePos).toBe(1);
    // correct retry
    s = dispatchWordCross(s, { type: 'pick', char: '雨' }).state;
    expect(s.locked[1]).toBe(true);
    expect(s.score).toBe(200);
  });

  it('erase removes an editable letter, ignores prefilled and locked cells', () => {
    let t = createStateWordCross(14, { deck: 'animals', difficulty: 'hard' });
    t = dispatchWordCross(t, { type: 'select', entry: 0, pos: 0 }).state;
    t = dispatchWordCross(t, { type: 'pick', char: '河' }).state;
    expect(t.lastEvent).toBe('fill');
    t = dispatchWordCross(t, { type: 'select', entry: 0, pos: 0 }).state;
    const erased = dispatchWordCross(t, { type: 'erase' });
    expect(erased.events).toEqual(['erase']);
    expect(erased.state.filled[cellKey(0, 0)]).toBeUndefined();
    expect(erased.state.lastEvent).toBe('erase');
    // prefilled cell in easy cannot be erased
    let e = createStateWordCross(14, { deck: 'animals', difficulty: 'easy' });
    e = dispatchWordCross(e, { type: 'select', entry: 0, pos: 1 }).state;
    expect(dispatchWordCross(e, { type: 'erase' }).events).toEqual([]);
    // locked entry cannot be erased
    let l = createStateWordCross(14, { deck: 'animals', difficulty: 'easy' });
    l = solveEntry(l, 0);
    expect(l.locked[0]).toBe(true);
    expect(dispatchWordCross(l, { type: 'erase' }).events).toEqual([]);
  });

  it('hint solves the active entry without score and cascade finishes the puzzle', () => {
    let s = createStateWordCross(16, { deck: 'daily', difficulty: 'easy' });
    s = solveEntry(s, 0);
    const before = s.score;
    const hint = dispatchWordCross(s, { type: 'hint' });
    s = hint.state;
    expect(hint.events).toEqual(['hint']);
    expect(s.hints).toBe(1);
    expect(s.locked[1]).toBe(true);
    expect(s.score).toBe(before);
    expect(s.lastEvent).toBe('hint');
    expect(s.lastWord).toBe('晨风');
    const last = dispatchWordCross(s, { type: 'hint' });
    expect(last.events).toEqual(['hint', 'done']);
    expect(last.state.locked[2]).toBe(true);
    expect(last.state.locked[3]).toBe(true);
    expect(last.state.status).toBe('done');
    expect(last.state.endedReason).toBe('complete');
    expect(last.state.completed).toBe(4);
    expect(last.state.score).toBe(before + 100);
    expect(dispatchWordCross(last.state, { type: 'hint' }).events).toEqual([]);
    expect(dispatchWordCross(last.state, { type: 'pick', char: '清' }).events).toEqual([]);
  });

  it('hard mode can be fully solved word by word with all 6 entries', () => {
    let s = createStateWordCross(20, { deck: 'scenery', difficulty: 'hard' });
    for (let i = 0; i < s.entries.length; i++) s = solveEntry(s, i);
    expect(s.status).toBe('done');
    expect(s.endedReason).toBe('complete');
    expect(s.completed).toBe(6);
    expect(s.streak).toBe(6);
    expect(s.bestStreak).toBe(6);
    expect(s.score).toBe(100 + 110 + 120 + 130 + 140 + 150);
    // every solution cell is filled correctly
    s.entries.forEach((entry, idx) => {
      expect(s.locked[idx]).toBe(true);
      entry.cells.forEach((cell) => {
        expect(s.filled[cellKey(cell.r, cell.c)]).toBe(s.solution[cell.r]?.[cell.c]);
      });
    });
  });

  it('reset restores the same puzzle, prefills, bank and cleared progress', () => {
    let s = createStateWordCross(24, { deck: 'animals', difficulty: 'hard' });
    const bank = s.bank;
    s = solveEntry(s, 0);
    s = dispatchWordCross(s, { type: 'select', entry: 1 }).state;
    s = dispatchWordCross(s, { type: 'pick', char: '蜂' }).state;
    const reset = dispatchWordCross(s, { type: 'reset' });
    expect(reset.events).toEqual(['reset']);
    expect(reset.state.bank).toEqual(bank);
    expect(reset.state.filled).toEqual({});
    expect(reset.state.locked.every((v) => !v)).toBe(true);
    expect(reset.state.score).toBe(0);
    expect(reset.state.completed).toBe(0);
    expect(reset.state.activeEntry).toBe(0);
    expect(reset.state.lastEvent).toBe('reset');
  });
});
