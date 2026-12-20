/**
 * @games/interact — shared interaction primitives for tap / hold / matching templates.
 *
 * Zero runtime dependencies, pure and deterministic: press-and-hold accumulation,
 * rectangle hit testing, tag matching for outfit-style scoring, streak bonuses,
 * deterministic LCG shuffles and slot helpers. Used by kernel-cook, kernel-fix,
 * kernel-flower and kernel-dressup.
 */

export interface HoldState {
  /** Total accumulated active time in ms (clamped to [0, targetMs]). */
  elapsedMs: number;
  /** Completion ratio in [0, 1]. */
  ratio: number;
  /** True once elapsedMs reaches targetMs. */
  done: boolean;
}

/**
 * Advance a press-and-hold timer by one frame.
 * Holding is paused (elapsed unchanged) while `active` is false; releasing never loses progress
 * inside this helper, so callers decide whether an interrupted hold resets or resumes.
 */
export function holdProgress(elapsedMs: number, dtMs: number, targetMs: number, active = true): HoldState {
  const target = Number.isFinite(targetMs) ? Math.max(1, targetMs) : 1;
  const base = Number.isFinite(elapsedMs) ? Math.min(target, Math.max(0, elapsedMs)) : 0;
  const dt = active && Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0;
  const next = Math.min(target, base + dt);
  return { elapsedMs: next, ratio: next / target, done: next >= target };
}

export interface HitRect {
  id: string;
  /** Top-left corner and size in any consistent unit (px, %, logical units). */
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Return the topmost rectangle containing the point, or null.
 * Later entries in the list paint on top, so the search runs back to front.
 */
export function hitTestTargets<T extends HitRect>(targets: readonly T[], x: number, y: number): T | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  for (let i = targets.length - 1; i >= 0; i--) {
    const t = targets[i] as T;
    if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) return t;
  }
  return null;
}

export interface TagMatch {
  /** How many required tags are present in the actual tag list. */
  matched: number;
  /** Number of required tags. */
  total: number;
  /** matched / total, or 1 when nothing is required. */
  ratio: number;
  /** True when every required tag is present. */
  exact: boolean;
}

/** Score how well an item's tags satisfy a required set of tags. */
export function matchTags(required: readonly string[], actual: readonly string[]): TagMatch {
  const have = new Set(actual);
  let matched = 0;
  for (const tag of required) {
    if (have.has(tag)) matched++;
  }
  const total = required.length;
  return { matched, total, ratio: total === 0 ? 1 : matched / total, exact: matched === total };
}

/**
 * Streak bonus for the current combo count (1-based: the first success is combo 1 and earns 0).
 * The bonus grows by `unit` per extra consecutive success and is capped at `cap`.
 */
export function streakBonus(combo: number, unit = 20, cap = 80): number {
  if (!Number.isFinite(combo) || combo <= 1) return 0;
  const safeUnit = Number.isFinite(unit) ? Math.max(0, unit) : 0;
  const safeCap = Number.isFinite(cap) ? Math.max(0, cap) : 80;
  return Math.min(safeCap, (Math.floor(combo) - 1) * safeUnit);
}

export interface LcgState {
  state: number;
}

/** Create a deterministic 32-bit LCG state; a zero seed is replaced with the golden-ratio constant. */
export function createLcg(seed: number): LcgState {
  return { state: (Number.isFinite(seed) ? seed >>> 0 : 0) || 0x9e3779b9 };
}

/** Advance the LCG in place and return a float in [0, 1). */
export function lcgNext(rng: LcgState): number {
  rng.state = (Math.imul(rng.state, 1664525) + 1013904223) >>> 0;
  return rng.state / 4294967296;
}

/** Fisher–Yates shuffle returning a new array, drawing randomness from the supplied LCG. */
export function seededShuffle<T>(list: readonly T[], rng: LcgState): T[] {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(lcgNext(rng) * (i + 1));
    const a = out[i] as T;
    out[i] = out[j] as T;
    out[j] = a;
  }
  return out;
}

/** Count slots that already hold a non-empty value (null / undefined / '' count as empty). */
export function countFilled<T>(slots: readonly (T | null | undefined)[]): number {
  let n = 0;
  for (const slot of slots) {
    if (slot !== null && slot !== undefined && (slot as unknown) !== '') n++;
  }
  return n;
}

/** Index of the first empty slot, or -1 when every slot is filled. */
export function firstEmptySlot<T>(slots: readonly (T | null | undefined)[]): number {
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    if (slot === null || slot === undefined || (slot as unknown) === '') return i;
  }
  return -1;
}