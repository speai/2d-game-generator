/**
 * @games/platform — tiny cross-platform contract shared by web/PWA, Capacitor
 * shells and future mini-game adapters. Zero dependencies, pure TypeScript.
 *
 * The package deliberately does NOT import Capacitor or DOM types at runtime:
 * native bridges are read from `globalThis.Capacitor` injected by the shell, so
 * the web bundles stay byte-for-byte free of native SDK code.
 */

/** Semantic haptic cues shared with `@games/ui`'s Haptics vocabulary. */
export type PlatformHapticCue =
  | 'tap'
  | 'select'
  | 'step'
  | 'hit'
  | 'combo'
  | 'success'
  | 'fail'
  | 'record'
  | 'warning';

export type PlatformHapticInput = PlatformHapticCue | readonly number[];

export interface SharePayload {
  title?: string;
  text?: string;
  url?: string;
}

export interface ShareResult {
  ok: boolean;
  method: 'native' | 'clipboard' | 'unavailable';
  reason?: string;
}

export interface PlatformStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface PlatformDriver {
  readonly name: string;
  /** Idempotent one-time setup (mark root dataset, etc.). */
  init(): void;
  /** Update system status bar / theme-color to follow the active skin. */
  setStatusBarTheme(color: string, dark: boolean): void;
  /** Fire a haptic cue; returns true when the host accepted it. */
  haptic(cue: PlatformHapticInput): boolean;
  /** Page/app visibility changes. Listener receives `visible`. */
  onVisibility(listener: (visible: boolean) => void): () => void;
  /** Fired when the app returns to foreground / regains focus. */
  onResume(listener: () => void): () => void;
  /**
   * Back navigation request (hardware back on Android / browser back in PWA).
   * Return `true` when the game consumed it (e.g. closed a modal); return
   * `false`/void to let the host perform the default action (exit/leave).
   */
  onBack(handler: () => boolean | void): () => void;
  share(payload: SharePayload): Promise<ShareResult>;
  /** Synchronous key-value storage; falls back to in-memory when blocked. */
  getStorage(): PlatformStorage;
  /** Remove listeners registered by this driver. */
  dispose(): void;
}

/** Numeric vibration patterns used by the web driver. */
export const WEB_HAPTIC_PATTERNS: Record<PlatformHapticCue, readonly number[]> = {
  tap: [10],
  select: [8],
  step: [12],
  hit: [18],
  combo: [12, 30, 18],
  success: [15, 40, 25],
  fail: [40, 30, 40],
  record: [20, 40, 20, 40, 35],
  warning: [30, 60, 30],
};

export function resolveHapticPattern(cue: PlatformHapticInput): readonly number[] {
  if (Array.isArray(cue)) return cue;
  return WEB_HAPTIC_PATTERNS[cue as PlatformHapticCue] ?? WEB_HAPTIC_PATTERNS.tap;
}

/** Compose a plain-text representation of a share payload. */
export function shareText(payload: SharePayload): string {
  return [payload.title, payload.text, payload.url].filter((v): v is string => Boolean(v && v.trim())).join('\n');
}