/**
 * Daily challenge companions: a local leaderboard (per template + scope) and a
 * check-in streak calendar. Everything is plain JSON so it can live in SaveStore
 * slots and be unit-tested without a browser.
 */
import { daysBetween, formatDayLabel, shiftDateKey } from './date';

export type LeaderboardOrder = 'desc' | 'asc';

export interface ScoreEntry {
  /** Unique run id; re-submitting the same id keeps the better score. */
  id: string;
  score: number;
  /** Timestamp in ms (caller provided so tests stay deterministic). */
  at: number;
  /** Optional short label shown next to the score. */
  label?: string;
}

export interface Leaderboard {
  version: 1;
  /** Bucket name, e.g. `daily:2026-12-18`, `all`, `easy`. */
  scope: string;
  order: LeaderboardOrder;
  entries: ScoreEntry[];
}

export interface SubmitOutcome {
  board: Leaderboard;
  /** Rank (1-based) of the submitted entry inside the kept list, or null if it fell outside the cap. */
  rank: number | null;
  /** True when the submitted entry is better than the one previously stored under the same id (or new). */
  improved: boolean;
  /** True when the submitted entry is rank 1. */
  isBest: boolean;
}

export interface StreakState {
  version: 1;
  /** Unique valid `YYYY-MM-DD` keys, sorted ascending. */
  dates: string[];
}

export interface StreakStatus {
  /** Check-in days ending today (or yesterday when today is not done yet). */
  current: number;
  /** Longest consecutive run ever recorded. */
  best: number;
  doneToday: boolean;
  totalDays: number;
}

export interface DayCell {
  day: string;
  /** e.g. `12 月 18 日`. */
  label: string;
  /** Short weekday label: 一 二 三 四 五 六 日. */
  weekday: string;
  done: boolean;
  isToday: boolean;
}

export function createLeaderboard(scope: string, order: LeaderboardOrder = 'desc'): Leaderboard {
  return { version: 1, scope, order, entries: [] };
}

function isValidScore(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function compareEntries(a: ScoreEntry, b: ScoreEntry, order: LeaderboardOrder): number {
  if (a.score !== b.score) {
    return order === 'desc' ? b.score - a.score : a.score - b.score;
  }
  if (a.at !== b.at) return a.at - b.at;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function isBetter(candidate: ScoreEntry, previous: ScoreEntry | undefined, order: LeaderboardOrder): boolean {
  if (!previous) return true;
  if (candidate.score !== previous.score) {
    return order === 'desc' ? candidate.score > previous.score : candidate.score < previous.score;
  }
  return false;
}

/** Defensive parse; corrupt data yields an empty board. */
export function parseLeaderboard(raw: unknown, scope: string, order: LeaderboardOrder = 'desc'): Leaderboard {
  const fresh = createLeaderboard(scope, order);
  if (!raw || typeof raw !== 'object') return fresh;
  const obj = raw as { version?: unknown; scope?: unknown; order?: unknown; entries?: unknown };
  if (obj.version !== 1 || !Array.isArray(obj.entries)) return fresh;
  const parsedOrder: LeaderboardOrder = obj.order === 'asc' ? 'asc' : obj.order === 'desc' ? 'desc' : order;
  const seen = new Set<string>();
  const entries: ScoreEntry[] = [];
  for (const item of obj.entries) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Partial<ScoreEntry>;
    if (typeof e.id !== 'string' || !e.id || !isValidScore(e.score)) continue;
    if (seen.has(e.id)) continue;
    seen.add(e.id);
    const entry: ScoreEntry = {
      id: e.id,
      score: e.score,
      at: typeof e.at === 'number' && Number.isFinite(e.at) ? e.at : 0,
    };
    if (typeof e.label === 'string' && e.label) entry.label = e.label.slice(0, 24);
    entries.push(entry);
  }
  entries.sort((a, b) => compareEntries(a, b, parsedOrder));
  return {
    version: 1,
    scope: typeof obj.scope === 'string' && obj.scope ? obj.scope : scope,
    order: parsedOrder,
    entries: entries.slice(0, 50),
  };
}

/**
 * Inserts or improves a run. Never mutates the input board. Ties keep the earlier
 * run first. Same `id` only replaces when the new score is strictly better.
 */
export function submitScore(board: Leaderboard, entry: ScoreEntry, maxEntries = 10): SubmitOutcome {
  if (!Number.isFinite(entry.score)) throw new Error('submitScore: score must be finite');
  if (!entry.id) throw new Error('submitScore: id is required');
  const cap = Math.max(1, Math.floor(maxEntries));
  const prev = board.entries.find((e) => e.id === entry.id);
  const improved = isBetter(entry, prev, board.order);

  const kept: ScoreEntry = improved
    ? {
        id: entry.id,
        score: entry.score,
        at: Number.isFinite(entry.at) ? entry.at : 0,
        ...(entry.label ? { label: entry.label.slice(0, 24) } : {}),
      }
    : (prev as ScoreEntry);

  const merged = improved
    ? [...board.entries.filter((e) => e.id !== entry.id), kept]
    : board.entries.slice();
  merged.sort((a, b) => compareEntries(a, b, board.order));
  const capped = merged.slice(0, cap);
  const idx = capped.findIndex((e) => e.id === entry.id);
  return {
    board: { ...board, entries: capped },
    rank: idx >= 0 ? idx + 1 : null,
    improved,
    isBest: idx === 0 && improved,
  };
}

/** Storage slot for a template's leaderboard bucket. Prefix with SaveStore's own prefix. */
export function leaderboardSlot(templateKey: string, scope = 'all'): string {
  return `${templateKey}:leaderboard:${scope}`;
}

/** Scope name for a daily bucket. */
export function dailyScope(day: string): string {
  return `daily:${day}`;
}

export function createStreak(): StreakState {
  return { version: 1, dates: [] };
}

export function parseStreak(raw: unknown): StreakState {
  const fresh = createStreak();
  if (!raw || typeof raw !== 'object') return fresh;
  const obj = raw as { version?: unknown; dates?: unknown };
  if (obj.version !== 1 || !Array.isArray(obj.dates)) return fresh;
  const set = new Set<string>();
  for (const d of obj.dates) {
    if (typeof d !== 'string') continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
    // Validates the calendar date and normalizes.
    try {
      if (shiftDateKey(d, 0) === d) set.add(d);
    } catch {
      /* skip invalid */
    }
  }
  return { version: 1, dates: Array.from(set).sort() };
}

/**
 * Marks a day as checked in. Returns a new state; marking the same day twice is a
 * no-op (`first` = false).
 */
export function markDailyDone(state: StreakState, day: string): { streak: StreakState; first: boolean; status: StreakStatus } {
  // Throws when `day` is not a real date key.
  shiftDateKey(day, 0);
  const exists = state.dates.includes(day);
  const dates = exists ? state.dates : [...state.dates, day].sort();
  const streak: StreakState = exists ? state : { version: 1, dates };
  return { streak, first: !exists, status: streakStatus(streak, day) };
}

function runEndingAt(sortedDates: readonly string[], endDay: string): number {
  const set = new Set(sortedDates);
  if (!set.has(endDay)) return 0;
  let count = 0;
  let cursor = endDay;
  while (set.has(cursor)) {
    count++;
    cursor = shiftDateKey(cursor, -1);
  }
  return count;
}

/**
 * Current streak stays alive until the end of today: if today is not checked in
 * yet but yesterday was, the streak ending yesterday still counts as current.
 */
export function streakStatus(state: StreakState, today: string): StreakStatus {
  shiftDateKey(today, 0); // validate
  const dates = state.dates;
  const set = new Set(dates);
  const doneToday = set.has(today);
  const anchor = doneToday ? today : shiftDateKey(today, -1);
  const current = runEndingAt(dates, anchor);

  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of dates) {
    if (prev && daysBetween(prev, d) === 1) run++;
    else run = 1;
    if (run > best) best = run;
    prev = d;
  }
  return { current, best, doneToday, totalDays: new Set(dates).size };
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

/** `count` day cells ending at `today`, oldest first — for a check-in calendar strip. */
export function recentDays(state: StreakState, today: string, count = 7): DayCell[] {
  const n = Math.max(1, Math.min(31, Math.floor(count)));
  const set = new Set(state.dates);
  const cells: DayCell[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const day = shiftDateKey(today, -i);
    const d = new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
    cells.push({
      day,
      label: formatDayLabel(day),
      weekday: WEEKDAYS[d.getDay()] ?? '',
      done: set.has(day),
      isToday: day === today,
    });
  }
  return cells;
}

/** Storage slot for a template's check-in calendar. */
export function streakSlot(templateKey: string): string {
  return `${templateKey}:streak`;
}