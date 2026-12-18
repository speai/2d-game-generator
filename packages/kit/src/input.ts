/**
 * Input helpers for real-time templates:
 * - InputBuffer: a tiny ring buffer with timestamps so a tap during an animation is
 *   not lost (consume the latest fresh input).
 * - AxisInput: digital key state -> normalized 2D vector (WASD / arrows / custom map).
 * - HitStop: frame-time scaling for hit feedback.
 */

export interface BufferedInput<T> {
  value: T;
  at: number;
}

export class InputBuffer<T> {
  private readonly capacity: number;
  private items: BufferedInput<T>[] = [];

  constructor(capacity = 8) {
    this.capacity = Math.max(1, Math.floor(capacity));
  }

  get size(): number {
    return this.items.length;
  }

  push(value: T, nowMs: number): void {
    this.items.push({ value, at: nowMs });
    if (this.items.length > this.capacity) this.items.splice(0, this.items.length - this.capacity);
  }

  /** Newest buffered input regardless of age. */
  latest(): BufferedInput<T> | undefined {
    return this.items[this.items.length - 1];
  }

  /**
   * Pops the newest input if it is at most `maxAgeMs` old; older inputs are
   * discarded. Returns undefined when nothing fresh is buffered.
   */
  consume(nowMs: number, maxAgeMs = 180): BufferedInput<T> | undefined {
    this.dropStale(nowMs, maxAgeMs);
    return this.items.pop();
  }

  /** Removes entries older than `maxAgeMs`; returns how many were dropped. */
  dropStale(nowMs: number, maxAgeMs = 180): number {
    const before = this.items.length;
    this.items = this.items.filter((item) => nowMs - item.at <= maxAgeMs);
    return before - this.items.length;
  }

  clear(): void {
    this.items = [];
  }
}

export interface AxisKey {
  x: number;
  y: number;
}

export const DEFAULT_AXIS_KEYS: Record<string, AxisKey> = {
  ArrowLeft: { x: -1, y: 0 },
  KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyD: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  KeyS: { x: 0, y: 1 },
};

/** Tracks held keys by `event.code` and turns them into a normalized move vector. */
export class AxisInput {
  private readonly keys = new Set<string>();
  private readonly mapping: Record<string, AxisKey>;

  constructor(mapping: Record<string, AxisKey> = DEFAULT_AXIS_KEYS) {
    this.mapping = mapping;
  }

  set(code: string, down: boolean): void {
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }

  isDown(code: string): boolean {
    return this.keys.has(code);
  }

  clear(): void {
    this.keys.clear();
  }

  /** (x, y) with length 0 or 1; diagonals are normalized so they are not faster. */
  vector(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    for (const code of this.keys) {
      const axis = this.mapping[code];
      if (!axis) continue;
      x += axis.x;
      y += axis.y;
    }
    x = Math.max(-1, Math.min(1, x));
    y = Math.max(-1, Math.min(1, y));
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }
}

/**
 * Hit-stop (freeze frames) on real elapsed time. `step(realDtMs)` returns the
 * scaled delta the simulation should advance: while active, only a fraction
 * (`scale`) of the delta passes through; the timer itself burns real time.
 */
export class HitStop {
  private remainingMs = 0;
  private scaleValue = 0.05;

  get active(): boolean {
    return this.remainingMs > 0;
  }

  get remaining(): number {
    return this.remainingMs;
  }

  /** Requests a freeze of `durationMs` real ms. A longer active freeze wins; a shorter one does not cut it short. */
  trigger(durationMs: number, scale = 0.05): void {
    if (durationMs <= 0) return;
    const clampedScale = Math.max(0, Math.min(1, scale));
    if (durationMs > this.remainingMs) {
      this.remainingMs = durationMs;
      this.scaleValue = clampedScale;
    }
  }

  /** Advances the hit-stop clock and returns the scaled simulation delta. */
  step(realDtMs: number): number {
    if (realDtMs <= 0) return 0;
    if (this.remainingMs <= 0) return realDtMs;
    const frozenPart = Math.min(realDtMs, this.remainingMs);
    this.remainingMs -= frozenPart;
    if (this.remainingMs < 1e-9) this.remainingMs = 0;
    return realDtMs - frozenPart + frozenPart * this.scaleValue;
  }

  reset(): void {
    this.remainingMs = 0;
    this.scaleValue = 0.05;
  }
}