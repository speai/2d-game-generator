import { afterEach, describe, expect, it } from 'vitest';
import type { PlatformDriver, PlatformHapticInput, SharePayload, ShareResult } from '@games/platform';
import { Haptics } from '../src/a11y';
import { syncSystemChrome } from '../src/mobile';
import { getActivePlatform, initPlatform, platformStorage, setActivePlatform } from '../src/platform';

interface FakeDriver extends PlatformDriver {
  initCalls: number;
  haptics: PlatformHapticInput[];
  chrome: Array<[string, boolean]>;
  disposed: number;
  keys: Map<string, string>;
}

function makeDriver(overrides: Partial<PlatformDriver> = {}): FakeDriver {
  const keys = new Map<string, string>();
  const driver: FakeDriver = {
    name: 'fake',
    initCalls: 0,
    haptics: [],
    chrome: [],
    disposed: 0,
    keys,
    init() {
      driver.initCalls++;
    },
    setStatusBarTheme(color, dark) {
      driver.chrome.push([color, dark]);
    },
    haptic(cue) {
      driver.haptics.push(cue);
      return true;
    },
    onVisibility() {
      return () => {};
    },
    onResume() {
      return () => {};
    },
    onBack() {
      return () => {};
    },
    async share(_payload: SharePayload): Promise<ShareResult> {
      return { ok: false, method: 'unavailable' };
    },
    getStorage() {
      return {
        getItem: (key) => (keys.has(key) ? (keys.get(key) as string) : null),
        setItem: (key, value) => {
          keys.set(key, value);
        },
        removeItem: (key) => {
          keys.delete(key);
        },
      };
    },
    dispose() {
      driver.disposed++;
    },
    ...overrides,
  };
  return driver;
}

afterEach(() => {
  setActivePlatform(null);
});

describe('platform bridge', () => {
  it('initializes the active driver once and survives a throwing init', () => {
    const driver = makeDriver();
    setActivePlatform(driver);
    expect(getActivePlatform()).toBe(driver);
    expect(initPlatform()).toBe(driver);
    expect(initPlatform()).toBe(driver);
    expect(driver.initCalls).toBe(1);

    const broken = makeDriver({
      init() {
        throw new Error('host exploded');
      },
    });
    setActivePlatform(broken);
    expect(() => initPlatform()).not.toThrow();
    expect(driver.disposed).toBe(1);
  });

  it('prefixes platform storage and removes keys cleanly', () => {
    const driver = makeDriver();
    setActivePlatform(driver);
    const store = platformStorage('brand:');
    store.setItem('prefs', '{"muted":true}');
    expect(driver.keys.get('brand:prefs')).toBe('{"muted":true}');
    expect(store.getItem('prefs')).toBe('{"muted":true}');
    expect(store.getItem('missing')).toBeNull();
    store.removeItem('prefs');
    expect(store.getItem('prefs')).toBeNull();
    expect(driver.keys.has('brand:prefs')).toBe(false);
  });

  it('falls back to memory when the driver storage throws', () => {
    const throwing = makeDriver({
      getStorage() {
        return {
          getItem() {
            throw new Error('blocked');
          },
          setItem() {
            throw new Error('quota');
          },
          removeItem() {
            throw new Error('blocked');
          },
        };
      },
    });
    setActivePlatform(throwing);
    const store = platformStorage('games:');
    expect(store.getItem('best')).toBeNull();
    store.setItem('best', '7');
    expect(store.getItem('best')).toBe('7');
    store.removeItem('best');
    expect(store.getItem('best')).toBeNull();
  });

  it('routes system chrome updates to the active driver', () => {
    const driver = makeDriver();
    setActivePlatform(driver);
    const meta = { setAttribute: () => {} };
    const doc = { querySelector: () => meta } as unknown as Document;
    syncSystemChrome('#0c0f15', true, doc);
    expect(driver.chrome).toEqual([['#0c0f15', true]]);
  });

  it('lets Haptics dispatch semantic cues and raw patterns through the platform driver', () => {
    const driver = makeDriver();
    const h = new Haptics({
      env: { platform: () => driver, reducedMotion: () => false, now: () => 100 },
      minIntervalMs: 0,
    });
    expect(h.cue('success')).toBe(true);
    expect(h.raw([10, 20])).toBe(true);
    expect(driver.haptics).toEqual(['success', [10, 20]]);

    const reduced = new Haptics({
      env: { platform: () => driver, reducedMotion: () => true, now: () => 200 },
      minIntervalMs: 0,
    });
    expect(reduced.cue('hit')).toBe(false);
    expect(driver.haptics).toHaveLength(2);

    const failing = new Haptics({
      env: {
        platform: () =>
          makeDriver({
            haptic() {
              throw new Error('bridge down');
            },
          }),
        reducedMotion: () => false,
        now: () => 300,
      },
      minIntervalMs: 0,
    });
    expect(failing.cue('tap')).toBe(false);
  });
});