import { describe, expect, it } from 'vitest';
import { Haptics, hapticCue, prefersReducedMotion, watchReducedMotion, type MotionWindow } from '../src/a11y';

describe('reduced motion helpers', () => {
  it('prefersReducedMotion is safe without matchMedia or when it throws', () => {
    expect(prefersReducedMotion(null)).toBe(false);
    expect(prefersReducedMotion({})).toBe(false);
    expect(
      prefersReducedMotion({
        matchMedia: () => {
          throw new Error('nope');
        },
      }),
    ).toBe(false);
    expect(prefersReducedMotion({ matchMedia: () => ({ matches: true }) })).toBe(true);
    expect(prefersReducedMotion({ matchMedia: () => ({ matches: false }) })).toBe(false);
  });

  it('watchReducedMotion subscribes, reports changes and unsubscribes', () => {
    const listeners = new Set<() => void>();
    let matches = false;
    const win: MotionWindow = {
      matchMedia: () => ({
        get matches() {
          return matches;
        },
        addEventListener: (_type, listener) => void listeners.add(listener),
        removeEventListener: (_type, listener) => void listeners.delete(listener),
      }),
    };
    const seen: boolean[] = [];
    const stop = watchReducedMotion((reduced) => seen.push(reduced), win);
    expect(listeners.size).toBe(1);
    matches = true;
    for (const listener of [...listeners]) listener();
    matches = false;
    for (const listener of [...listeners]) listener();
    expect(seen).toEqual([true, false]);
    stop();
    expect(listeners.size).toBe(0);
  });

  it('watchReducedMotion supports legacy addListener and no-ops without matchMedia', () => {
    let legacy: (() => void) | null = null;
    const win: MotionWindow = {
      matchMedia: () => ({
        matches: true,
        addListener: (listener) => {
          legacy = listener;
        },
        removeListener: () => {
          legacy = null;
        },
      }),
    };
    const seen: boolean[] = [];
    const stop = watchReducedMotion((reduced) => seen.push(reduced), win);
    (legacy as (() => void) | null)?.();
    expect(seen).toEqual([true]);
    stop();
    expect(legacy).toBeNull();
    expect(() => watchReducedMotion(() => {}, {})()).not.toThrow();
  });
});

describe('Haptics', () => {
  it('maps semantic cues to short patterns', () => {
    const calls: Array<number | number[]> = [];
    const h = new Haptics({
      env: {
        vibrate: (pattern) => {
          calls.push(pattern);
          return true;
        },
        reducedMotion: () => false,
        now: () => 1000,
      },
      minIntervalMs: 0,
    });
    expect(h.cue('tap')).toBe(true);
    expect(h.cue('success')).toBe(true);
    expect(h.cue('fail')).toBe(true);
    expect(h.cue('warning')).toBe(true);
    expect(h.cue('combo')).toBe(true);
    expect(calls[0]).toBe(5);
    expect(calls[1]).toEqual([12, 40, 12]);
    expect(calls[2]).toEqual([30, 40, 30]);
    expect(calls[3]).toEqual([18, 30, 18]);
    expect(calls[4]).toEqual([8, 20, 8]);
  });

  it('degrades to false when unsupported, already reduced, throwing or throttled', () => {
    expect(new Haptics({ env: { reducedMotion: () => false } }).cue('tap')).toBe(false);
    expect(
      new Haptics({
        env: { vibrate: () => true, reducedMotion: () => true },
        minIntervalMs: 0,
      }).cue('tap'),
    ).toBe(false);
    expect(
      new Haptics({
        env: {
          vibrate: () => {
            throw new Error('blocked');
          },
          reducedMotion: () => false,
        },
        minIntervalMs: 0,
      }).cue('hit'),
    ).toBe(false);
    expect(
      new Haptics({
        env: { vibrate: () => false, reducedMotion: () => false },
        minIntervalMs: 0,
      }).cue('hit'),
    ).toBe(false);

    let now = 100;
    let count = 0;
    const throttled = new Haptics({
      env: {
        vibrate: () => {
          count++;
          return true;
        },
        reducedMotion: () => false,
        now: () => now,
      },
      minIntervalMs: 30,
    });
    expect(throttled.cue('tap')).toBe(true);
    expect(throttled.cue('tap')).toBe(false); // within 30ms
    now += 31;
    expect(throttled.raw([10, 20])).toBe(true);
    expect(count).toBe(2);
  });

  it('exports a shared default dispatcher that never throws in Node', () => {
    expect(() => hapticCue('tap')).not.toThrow();
    expect(typeof hapticCue('select')).toBe('boolean');
  });
});