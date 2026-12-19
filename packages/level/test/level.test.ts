import { describe, expect, it } from 'vitest';
import {
  createProgress,
  dailySeed,
  dateKey,
  daysBetween,
  findLevel,
  formatDayLabel,
  isLevelUnlocked,
  packSummary,
  parseDateKey,
  parseProgress,
  progressSlot,
  recordClear,
  shiftDateKey,
  starsForMoves,
  starsForTime,
  unlockedLevelIds,
  validateLevelPack,
  type LevelPack,
} from '../src';

const pack: LevelPack<{ n: number }> = {
  id: 'demo',
  name: 'Demo pack',
  levels: [
    { id: 'l1', name: 'One', data: { n: 1 } },
    { id: 'l2', name: 'Two', data: { n: 2 } },
    { id: 'l3', name: 'Three', data: { n: 3 } },
  ],
};

describe('@games/level date helpers', () => {
  it('formats a local calendar day as YYYY-MM-DD', () => {
    expect(dateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(dateKey(new Date(2026, 11, 18, 23, 59))).toBe('2026-12-18');
  });

  it('parses valid date keys and rejects malformed or impossible dates', () => {
    expect(parseDateKey('2026-02-28')?.getDate()).toBe(28);
    expect(parseDateKey('2026-02-30')).toBeNull();
    expect(parseDateKey('2026-13-01')).toBeNull();
    expect(parseDateKey('20261218')).toBeNull();
  });

  it('shifts across month and year boundaries', () => {
    expect(shiftDateKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDateKey('2026-03-01', -1)).toBe('2026-02-28');
    expect(shiftDateKey('2024-03-01', -1)).toBe('2024-02-29');
    expect(() => shiftDateKey('bad', 1)).toThrow();
  });

  it('counts whole days between two keys', () => {
    expect(daysBetween('2026-12-18', '2026-12-18')).toBe(0);
    expect(daysBetween('2026-12-18', '2026-12-19')).toBe(1);
    expect(daysBetween('2026-12-31', '2027-01-02')).toBe(2);
  });

  it('derives a deterministic daily seed from date + salt', () => {
    const a = dailySeed('2026-12-18', 'sudoku:easy');
    const b = dailySeed('2026-12-18', 'sudoku:easy');
    const c = dailySeed('2026-12-18', 'sudoku:hard');
    const d = dailySeed('2026-12-19', 'sudoku:easy');
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).not.toBe(d);
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThanOrEqual(0xffffffff);
    expect(Number.isInteger(a)).toBe(true);
  });

  it('rejects invalid date keys when deriving a seed', () => {
    expect(() => dailySeed('2026-02-30', 'x')).toThrow();
  });

  it('formats a friendly day label', () => {
    expect(formatDayLabel('2026-12-18')).toBe('12 月 18 日');
    expect(formatDayLabel('nope')).toBe('nope');
  });
});

describe('@games/level packs & progress', () => {
  it('validates well-formed packs', () => {
    expect(validateLevelPack(pack)).toEqual([]);
  });

  it('reports empty ids, duplicate ids and missing data', () => {
    const bad: LevelPack = {
      id: ' ',
      name: 'Bad',
      levels: [
        { id: '', name: '', data: null },
        { id: 'a', name: 'A', data: 1 },
        { id: 'a', name: 'A2', data: 2 },
      ],
    };
    const issues = validateLevelPack(bad);
    expect(issues.length).toBeGreaterThanOrEqual(5);
    expect(issues.some((i) => i.message.includes('duplicate'))).toBe(true);
    expect(validateLevelPack({ id: 'x', name: 'Empty', levels: [] })[0]?.message).toContain('no levels');
  });

  it('finds levels and indexes them', () => {
    expect(findLevel(pack, 'l2')?.data.n).toBe(2);
    expect(findLevel(pack, 'zzz')).toBeUndefined();
  });

  it('unlocks sequentially: first level open, rest locked until previous cleared', () => {
    let progress = createProgress();
    expect(isLevelUnlocked(pack, progress, 'l1')).toBe(true);
    expect(isLevelUnlocked(pack, progress, 'l2')).toBe(false);
    expect(unlockedLevelIds(pack, progress)).toEqual(['l1']);
    progress = recordClear(progress, 'l1', { stars: 2 }, 1000).progress;
    expect(isLevelUnlocked(pack, progress, 'l2')).toBe(true);
    expect(isLevelUnlocked(pack, progress, 'l3')).toBe(false);
    expect(unlockedLevelIds(pack, progress, 'all')).toEqual(['l1', 'l2', 'l3']);
  });

  it('recordClear does not mutate input and marks first clears', () => {
    const start = createProgress();
    const out = recordClear(start, 'l1', { stars: 1, moves: 30, ms: 5000 }, 123);
    expect(out.firstClear).toBe(true);
    expect(out.improved).toBe(true);
    expect(start.records).toEqual({});
    expect(out.progress.records.l1).toEqual({ stars: 1, bestMoves: 30, bestMs: 5000, completedAt: 123, clears: 1 });
    expect(out.progress.lastPlayed).toBe('l1');
  });

  it('keeps the best stars, moves and time across repeats', () => {
    let p = createProgress();
    p = recordClear(p, 'l1', { stars: 3, moves: 20, ms: 4000 }, 1).progress;
    const worse = recordClear(p, 'l1', { stars: 1, moves: 40, ms: 9000 }, 2);
    expect(worse.improved).toBe(false);
    expect(worse.firstClear).toBe(false);
    expect(worse.progress.records.l1).toMatchObject({ stars: 3, bestMoves: 20, bestMs: 4000, completedAt: 1, clears: 2 });

    const betterMoves = recordClear(worse.progress, 'l1', { stars: 2, moves: 15, ms: 4500 }, 3);
    expect(betterMoves.improved).toBe(true);
    expect(betterMoves.progress.records.l1).toMatchObject({ stars: 3, bestMoves: 15, bestMs: 4000, clears: 3 });

    const betterTime = recordClear(betterMoves.progress, 'l1', { stars: 1, moves: 30, ms: 3000 }, 4);
    expect(betterTime.improved).toBe(true);
    expect(betterTime.progress.records.l1.bestMs).toBe(3000);
  });

  it('maps moves / time onto 1–3 stars', () => {
    expect(starsForMoves(10, 12, 20)).toBe(3);
    expect(starsForMoves(12, 12, 20)).toBe(3);
    expect(starsForMoves(16, 12, 20)).toBe(2);
    expect(starsForMoves(21, 12, 20)).toBe(1);
    expect(starsForTime(900, 1000, 3000)).toBe(3);
    expect(starsForTime(2000, 1000, 3000)).toBe(2);
    expect(starsForTime(3001, 1000, 3000)).toBe(1);
  });

  it('summarises pack completion and points at the next level', () => {
    let p = createProgress();
    expect(packSummary(pack, p)).toMatchObject({ total: 3, completed: 0, stars: 0, maxStars: 9, nextLevelId: 'l1' });
    p = recordClear(p, 'l1', { stars: 3 }).progress;
    p = recordClear(p, 'l2', { stars: 2 }).progress;
    expect(packSummary(pack, p)).toMatchObject({ completed: 2, stars: 5, nextLevelId: 'l3' });
    p = recordClear(p, 'l3', { stars: 1 }).progress;
    expect(packSummary(pack, p).nextLevelId).toBeUndefined();
  });

  it('parses stored progress defensively', () => {
    expect(parseProgress(null)).toEqual({ version: 1, records: {} });
    expect(parseProgress({ version: 2, records: {} })).toEqual({ version: 1, records: {} });
    const parsed = parseProgress({
      version: 1,
      lastPlayed: 'l1',
      records: {
        l1: { stars: 3, bestMoves: 12, completedAt: 9, clears: 2 },
        bad: { stars: 9 },
        weird: 'nope',
      },
    });
    expect(Object.keys(parsed.records)).toEqual(['l1']);
    expect(parsed.records.l1).toEqual({ stars: 3, bestMoves: 12, completedAt: 9, clears: 2 });
    expect(parsed.lastPlayed).toBe('l1');
  });

  it('exposes a stable progress slot name', () => {
    expect(progressSlot('box-push')).toBe('box-push:levels');
  });
});