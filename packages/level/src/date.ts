import { fnv1a } from '@games/core';

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Local calendar day as `YYYY-MM-DD`. Pass a Date or a timestamp. */
export function dateKey(date: Date | number = new Date()): string {
  const d = typeof date === 'number' ? new Date(date) : date;
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** Parses `YYYY-MM-DD` into a local-midnight Date, or null when invalid. */
export function parseDateKey(key: string): Date | null {
  const m = DATE_KEY_RE.exec(key);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const day = Number(m[3]);
  const d = new Date(y, mo - 1, day);
  if (d.getFullYear() !== y || d.getMonth() !== mo - 1 || d.getDate() !== day) return null;
  return d;
}

/** Moves a date key by whole days (negative goes back). Invalid keys throw. */
export function shiftDateKey(key: string, days: number): string {
  const d = parseDateKey(key);
  if (!d) throw new Error(`Invalid date key: ${key}`);
  d.setDate(d.getDate() + days);
  return dateKey(d);
}

/** Whole days from `from` to `to` (positive when `to` is later). Invalid keys throw. */
export function daysBetween(from: string, to: string): number {
  const a = parseDateKey(from);
  const b = parseDateKey(to);
  if (!a || !b) throw new Error(`Invalid date key: ${!a ? from : to}`);
  // Rounding absorbs DST shifts (23h / 25h days).
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

/**
 * Deterministic 32-bit seed for a calendar day. Same day + same salt → same seed on
 * every device, so "daily challenge" boards match without a server.
 */
export function dailySeed(day: string, salt: string): number {
  const d = parseDateKey(day);
  if (!d) throw new Error(`Invalid date key: ${day}`);
  return Number.parseInt(fnv1a(`daily|${day}|${salt}`), 16) >>> 0;
}

/** Formats a date key for display, e.g. `2026-12-18` → `12 月 18 日`. */
export function formatDayLabel(day: string): string {
  const d = parseDateKey(day);
  if (!d) return day;
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}