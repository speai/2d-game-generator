/**
 * Accessibility & haptic helpers shared by every template.
 * - reduced-motion detection + live subscription (CSS handles most of it globally).
 * - haptics with semantic cues, reduced-motion disablement, throttling and safe fallback.
 * - polite aria-live announcer used for score/modal summaries.
 */
import type { PlatformDriver } from '@games/platform';
import { getActivePlatform } from './platform';

export interface MotionMediaQueryList {
  matches: boolean;
  addEventListener?(type: 'change', listener: () => void): void;
  removeEventListener?(type: 'change', listener: () => void): void;
  addListener?(listener: () => void): void;
  removeListener?(listener: () => void): void;
}

export interface MotionWindow {
  matchMedia?(query: string): MotionMediaQueryList;
}

export function prefersReducedMotion(win: MotionWindow | null = typeof window === 'undefined' ? null : window): boolean {
  try {
    return win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  } catch {
    return false;
  }
}

/** Subscribe to reduced-motion changes; returns an unsubscribe function. */
export function watchReducedMotion(
  onChange: (reduced: boolean) => void,
  win: MotionWindow | null = typeof window === 'undefined' ? null : window,
): () => void {
  let mql: MotionMediaQueryList | null = null;
  try {
    mql = win?.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null;
  } catch {
    mql = null;
  }
  if (!mql) return () => {};
  const handler = (): void => onChange(mql?.matches === true);
  if (mql.addEventListener) {
    mql.addEventListener('change', handler);
    return () => mql?.removeEventListener?.('change', handler);
  }
  if (mql.addListener) {
    mql.addListener(handler);
    return () => mql?.removeListener?.(handler);
  }
  return () => {};
}

export type HapticCue = 'tap' | 'select' | 'hit' | 'combo' | 'success' | 'fail' | 'record' | 'warning' | 'step';

/** Short vibration patterns (ms). Kept subtle: haptics accent touch, never buzz. */
const CUE_PATTERNS: Readonly<Record<HapticCue, number | readonly number[]>> = {
  tap: 5,
  select: 6,
  step: 4,
  hit: 8,
  combo: [8, 20, 8],
  success: [12, 40, 12],
  fail: [30, 40, 30],
  warning: [18, 30, 18],
  record: [10, 30, 12, 30, 18],
};

export interface HapticsEnv {
  vibrate?: (pattern: number | number[]) => boolean;
  /** Optional platform driver (Capacitor haptics / web vibrate). Takes precedence over `vibrate`. */
  platform?: () => PlatformDriver | null;
  reducedMotion?: () => boolean;
  now?: () => number;
}

export interface HapticsOptions {
  env?: HapticsEnv;
  /** Minimum ms between two haptic pulses. Default 30. */
  minIntervalMs?: number;
}

/**
 * Haptic dispatcher with graceful degradation: unsupported devices, thrown
 * errors, user reduced-motion preference and rapid repeats all resolve to false.
 */
export class Haptics {
  private readonly env: HapticsEnv;
  private readonly minIntervalMs: number;
  private lastAt = -Infinity;

  constructor(options: HapticsOptions = {}) {
    this.env = options.env ?? {};
    this.minIntervalMs = Math.max(0, options.minIntervalMs ?? 30);
  }

  private canPulse(): boolean {
    try {
      if (this.env.reducedMotion?.() === true) return false;
      if (!this.env.vibrate && !this.resolvePlatform()) return false;
      const now = this.env.now?.() ?? Date.now();
      if (now - this.lastAt < this.minIntervalMs) return false;
      this.lastAt = now;
      return true;
    } catch {
      return false;
    }
  }

  private resolveVibrate(): ((pattern: number | number[]) => boolean) | undefined {
    if (this.env.vibrate) return this.env.vibrate;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        return (pattern) => navigator.vibrate(pattern);
      }
    } catch {
      // ignore
    }
    return undefined;
  }

  private resolvePlatform(): PlatformDriver | null {
    try {
      return this.env.platform?.() ?? null;
    } catch {
      return null;
    }
  }

  /** Fire a semantic haptic cue. Returns true when the device accepted it. */
  cue(kind: HapticCue): boolean {
    if (!this.canPulse()) return false;
    const platform = this.resolvePlatform();
    if (platform) {
      try {
        return platform.haptic(kind) !== false;
      } catch {
        return false;
      }
    }
    const pattern = CUE_PATTERNS[kind];
    const vibrate = this.resolveVibrate();
    if (!vibrate) return false;
    try {
      const payload: number | number[] = typeof pattern === 'number' ? pattern : [...pattern];
      return vibrate(payload) !== false;
    } catch {
      return false;
    }
  }

  /** Raw pattern escape hatch (legacy `haptic(pattern)`), still throttled and motion-aware. */
  raw(pattern: number | number[]): boolean {
    if (!this.canPulse()) return false;
    const platform = this.resolvePlatform();
    if (platform) {
      try {
        return platform.haptic(typeof pattern === 'number' ? [pattern] : [...pattern]) !== false;
      } catch {
        return false;
      }
    }
    const vibrate = this.resolveVibrate();
    if (!vibrate) return false;
    try {
      const payload: number | number[] = typeof pattern === 'number' ? pattern : [...pattern];
      return vibrate(payload) !== false;
    } catch {
      return false;
    }
  }
}

/** Shared default instance (browser navigator + active platform driver + live reduced-motion check). */
export const haptics = new Haptics({
  env: {
    platform: () => getActivePlatform(),
    reducedMotion: () => prefersReducedMotion(),
    now: () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
  },
});

/** Semantic haptic cue on the shared instance. */
export function hapticCue(kind: HapticCue): boolean {
  return haptics.cue(kind);
}

/** Best-effort raw haptic pattern (legacy API; silently ignored where unsupported). */
export function haptic(pattern: number | number[]): void {
  haptics.raw(pattern);
}

/** Ensure the document has a single visually-hidden polite live region; returns it. */
export function ensureLiveRegion(doc: Document = document): HTMLElement {
  const existing = doc.getElementById('live-region');
  if (existing) {
    existing.classList.add('sr-only');
    if (!existing.hasAttribute('role')) existing.setAttribute('role', 'status');
    if (!existing.hasAttribute('aria-live')) existing.setAttribute('aria-live', 'polite');
    if (!existing.hasAttribute('aria-atomic')) existing.setAttribute('aria-atomic', 'true');
    return existing;
  }
  const region = doc.createElement('div');
  region.id = 'live-region';
  region.className = 'sr-only';
  region.setAttribute('role', 'status');
  region.setAttribute('aria-live', 'polite');
  region.setAttribute('aria-atomic', 'true');
  (doc.body ?? doc.documentElement).appendChild(region);
  return region;
}

/** Announce a message to assistive technology without stealing focus. */
export function announce(message: string, doc: Document = document): void {
  try {
    const region = ensureLiveRegion(doc);
    const text = message.trim();
    if (!text) {
      region.textContent = '';
      return;
    }
    if (region.textContent === text) {
      // Same text again: clear first so screen readers re-announce it.
      region.textContent = '';
      setTimeout(() => {
        region.textContent = text;
      }, 30);
      return;
    }
    region.textContent = text;
  } catch {
    // no DOM — ignore
  }
}