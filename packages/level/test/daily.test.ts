import { describe, expect, it } from 'vitest';
import {
  createLeaderboard,
  createStreak,
  dailyScope,
  leaderboardSlot,
  markDailyDone,
  parseLeaderboard,
  parseStreak,
  recentDays,
  streakSlot,
  streakStatus,
  submitScore,
  type ScoreEntry,
} from '../src/index';

const entry = (id: string, score: number, at = 1000): ScoreEntry => ({ id, score, at });

describe('leaderboard', () => {
  it('createLeaderboard defaults', () => {
    expect(createLeaderboard('all')).toEqual({ version: 1, scope: 'all', order: 'desc', entries: [] });
    expect(createLeaderboard('daily:2026-12-18', 'asc').order).toBe('asc');
  });

  it('sorts descending, ranks entries and marks best', () => {
    let board = createLeaderboard('daily:2026-12-18');
    let out = submitScore(board, entry('r1', 100, 100));
    expect(out.rank).toBe(1);
    expect(out.isBest).toBe(true);
    expect(out.improved).toBe(true);
    board = out.board;

    out = submitScore(board, entry('r2', 300, 200));
    expect(out.rank).toBe(1);
    expect(out.isBest).toBe(true);
    board = out.board;
    expect(board.entries.map((e) => e.score)).toEqual([300, 100]);

    out = submitScore(board, entry('r3', 200, 300));
    expect(out.rank).toBe(2);
    expect(out.isBest).toBe(false);
    board = out.board;
    expect(board.entries.map((e) => e.id)).toEqual(['r2', 'r3', 'r1']);
    expect(board.entries[1]?.id).toBe('r3');
  });

  it('ties keep the earlier run first', () => {
    let board = createLeaderboard('all');
    board = submitScore(board, entry('late', 50, 2000)).board;
    const out = submitScore(board, entry('early', 50, 1000));
    expect(out.rank).toBe(1);
    expect(out.board.entries.map((e) => e.id)).toEqual(['early', 'late']);
  });

  it('ascending order ranks lower scores first (time boards)', () => {
    let board = createLeaderboard('daily:2026-12-18', 'asc');
    board = submitScore(board, entry('slow', 90_000, 1)).board;
    const out = submitScore(board, entry('fast', 45_000, 2));
    expect(out.rank).toBe(1);
    expect(out.isBest).toBe(true);
    expect(out.board.entries.map((e) => e.id)).toEqual(['fast', 'slow']);
  });

  it('same id only improves when strictly better', () => {
    let board = createLeaderboard('all');
    board = submitScore(board, entry('me', 100, 10)).board;
    const worse = submitScore(board, entry('me', 80, 20));
    expect(worse.improved).toBe(false);
    expect(worse.rank).toBe(1);
    expect(worse.board.entries[0]?.score).toBe(100);
    const better = submitScore(worse.board, entry('me', 120, 30));
    expect(better.improved).toBe(true);
    expect(better.isBest).toBe(true);
    expect(better.board.entries).toHaveLength(1);
    expect(better.board.entries[0]?.score).toBe(120);
  });

  it('caps entries and returns null rank when dropped', () => {
    let board = createLeaderboard('all');
    for (let i = 0; i < 12; i++) board = submitScore(board, entry(`r${i}`, i * 10 + 1, i), 5).board;
    expect(board.entries).toHaveLength(5);
    expect(board.entries.map((e) => e.score)).toEqual([111, 101, 91, 81, 71]);
    const dropped = submitScore(board, entry('low', 1, 999), 5);
    expect(dropped.rank).toBeNull();
    expect(dropped.isBest).toBe(false);
    expect(dropped.board.entries).toHaveLength(5);
    expect(dropped.board.entries.some((e) => e.id === 'low')).toBe(false);
  });

  it('never mutates the input board', () => {
    const board = createLeaderboard('all');
    const out = submitScore(board, entry('a', 10));
    expect(board.entries).toHaveLength(0);
    expect(out.board).not.toBe(board);
  });

  it('rejects non-finite scores and missing ids', () => {
    const board = createLeaderboard('all');
    expect(() => submitScore(board, { id: 'x', score: Number.NaN, at: 1 })).toThrow(/finite/);
    expect(() => submitScore(board, { id: '', score: 1, at: 1 })).toThrow(/id/);
  });

  it('parseLeaderboard handles corrupt and hostile data', () => {
    expect(parseLeaderboard(null, 'all')).toEqual(createLeaderboard('all'));
    expect(parseLeaderboard({ version: 2, entries: [] }, 'all').entries).toEqual([]);
    const raw = {
      version: 1,
      scope: 'daily:2026-12-18',
      order: 'asc',
      entries: [
        { id: 'a', score: 30, at: 5, label: '小明' },
        { id: 'b', score: 'nope', at: 1 },
        { id: 'a', score: 10, at: 1 },
        { id: 'c', score: 20, at: 3, label: 'x'.repeat(50) },
        null,
      ],
    };
    const parsed = parseLeaderboard(raw, 'fallback', 'desc');
    expect(parsed.order).toBe('asc');
    expect(parsed.scope).toBe('daily:2026-12-18');
    expect(parsed.entries.map((e) => e.id)).toEqual(['c', 'a']);
    expect(parsed.entries[0]?.label).toHaveLength(24);
  });

  it('slot helpers', () => {
    expect(leaderboardSlot('sudoku')).toBe('sudoku:leaderboard:all');
    expect(leaderboardSlot('sudoku', dailyScope('2026-12-18'))).toBe('sudoku:leaderboard:daily:2026-12-18');
    expect(dailyScope('2026-12-18')).toBe('daily:2026-12-18');
    expect(streakSlot('sudoku')).toBe('sudoku:streak');
  });
});

describe('streak check-in', () => {
  it('first check-in starts at 1', () => {
    const out = markDailyDone(createStreak(), '2026-12-18');
    expect(out.first).toBe(true);
    expect(out.status).toEqual({ current: 1, best: 1, doneToday: true, totalDays: 1 });
  });

  it('marking the same day twice is a no-op', () => {
    const first = markDailyDone(createStreak(), '2026-12-18');
    const again = markDailyDone(first.streak, '2026-12-18');
    expect(again.first).toBe(false);
    expect(again.streak).toBe(first.streak);
    expect(again.status.current).toBe(1);
  });

  it('consecutive days extend current and best', () => {
    let s = createStreak();
    for (const day of ['2026-12-16', '2026-12-17', '2026-12-18']) {
      s = markDailyDone(s, day).streak;
    }
    expect(streakStatus(s, '2026-12-18')).toEqual({ current: 3, best: 3, doneToday: true, totalDays: 3 });
  });

  it('current streak survives until end of today when yesterday was done', () => {
    let s = createStreak();
    for (const day of ['2026-12-16', '2026-12-17']) s = markDailyDone(s, day).streak;
    expect(streakStatus(s, '2026-12-18')).toEqual({ current: 2, best: 2, doneToday: false, totalDays: 2 });
    expect(streakStatus(s, '2026-12-19')).toEqual({ current: 0, best: 2, doneToday: false, totalDays: 2 });
  });

  it('a gap resets current but keeps best; out-of-order days sort in', () => {
    let s = createStreak();
    s = markDailyDone(s, '2026-12-10').streak;
    s = markDailyDone(s, '2026-12-12').streak;
    s = markDailyDone(s, '2026-12-11').streak;
    expect(s.dates).toEqual(['2026-12-10', '2026-12-11', '2026-12-12']);
    expect(streakStatus(s, '2026-12-12')).toEqual({ current: 3, best: 3, doneToday: true, totalDays: 3 });
    s = markDailyDone(s, '2026-12-15').streak;
    expect(streakStatus(s, '2026-12-15')).toEqual({ current: 1, best: 3, doneToday: true, totalDays: 4 });
  });

  it('parseStreak filters garbage and invalid dates', () => {
    expect(parseStreak(undefined)).toEqual(createStreak());
    expect(parseStreak({ version: 2, dates: [] })).toEqual(createStreak());
    const parsed = parseStreak({
      version: 1,
      dates: ['2026-12-18', '2026-02-30', 'nope', 42, '2026-12-17', '2026-12-18'],
    });
    expect(parsed).toEqual({ version: 1, dates: ['2026-12-17', '2026-12-18'] });
  });

  it('recentDays returns oldest→newest cells ending today', () => {
    let s = createStreak();
    s = markDailyDone(s, '2026-12-17').streak;
    s = markDailyDone(s, '2026-12-18').streak;
    const cells = recentDays(s, '2026-12-18', 7);
    expect(cells).toHaveLength(7);
    expect(cells[0]?.day).toBe('2026-12-12');
    expect(cells[6]?.day).toBe('2026-12-18');
    expect(cells[6]?.isToday).toBe(true);
    expect(cells[6]?.done).toBe(true);
    expect(cells[5]?.done).toBe(true);
    expect(cells[4]?.done).toBe(false);
    expect(cells[6]?.label).toBe('12 月 18 日');
    expect(cells[6]?.weekday).toBe('五');
  });
});