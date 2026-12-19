/**
 * Bridge between `@games/ui` and `@games/platform`.
 *
 * Every template imports `@games/ui` anyway; routing the shared UI concerns
 * (storage, haptics, system chrome, back/lifecycle) through one lazy platform
 * driver means web/PWA and Capacitor shells get the same behaviour without
 * each template importing the platform package directly.
 */
import {
  createDefaultPlatform,
  type PlatformDriver,
  type PlatformHapticInput,
} from '@games/platform';

/** Structural storage adapter shared with `SaveStore` (same shape as `@games/core`). */
export interface PlatformStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

let active: PlatformDriver | null = null;
let initialized = false;

/** Return the shared driver, creating the best web/Capacitor driver on first use. */
export function getPlatform(): PlatformDriver {
  if (!active) active = createDefaultPlatform();
  return active;
}

/** Inspect the driver without forcing creation (used by haptics fallback). */
export function getActivePlatform(): PlatformDriver | null {
  return active;
}

/**
 * Swap the active driver (tests, custom hosts, embedded shells). Passing `null`
 * resets the singleton so the next `getPlatform()` re-detects the host.
 */
export function setActivePlatform(driver: PlatformDriver | null): void {
  const previous = active;
  active = driver;
  initialized = false;
  if (previous && previous !== driver) {
    try {
      previous.dispose();
    } catch {
      // disposal is best-effort
    }
  }
}

/** Idempotent one-time driver init; never throws into boot. */
export function initPlatform(): PlatformDriver {
  const driver = getPlatform();
  if (!initialized) {
    initialized = true;
    try {
      driver.init();
    } catch {
      // a broken host must never block game boot
    }
  }
  return driver;
}

/**
 * Prefix-aware storage backed by the active platform driver, with an in-memory
 * fallback for blocked or throwing hosts. Drop-in replacement for
 * `browserStorage(prefix)` from `@games/core`.
 */
export function platformStorage(prefix = 'games:'): PlatformStorageAdapter {
  let backing: ReturnType<PlatformDriver['getStorage']> | null = null;
  try {
    backing = getPlatform().getStorage();
  } catch {
    backing = null;
  }
  const memory = new Map<string, string>();
  const keyOf = (key: string): string => `${prefix}${key}`;
  return {
    getItem(key) {
      const full = keyOf(key);
      if (backing) {
        try {
          return backing.getItem(full);
        } catch {
          // status changed mid-session: fall back to the memory copy
        }
      }
      return memory.has(full) ? (memory.get(full) as string) : null;
    },
    setItem(key, value) {
      const full = keyOf(key);
      const text = String(value);
      if (backing) {
        try {
          backing.setItem(full, text);
          return;
        } catch {
          // storage blocked / quota exceeded: keep the session playable in memory
        }
      }
      memory.set(full, text);
    },
    removeItem(key) {
      const full = keyOf(key);
      if (backing) {
        try {
          backing.removeItem(full);
          memory.delete(full);
          return;
        } catch {
          // fall through and clear memory
        }
      }
      memory.delete(full);
    },
  };
}

/** Typed helper for callers that already hold a driver (capability checks, tests). */
export function platformHaptic(driver: PlatformDriver, cue: PlatformHapticInput): boolean {
  try {
    return driver.haptic(cue) !== false;
  } catch {
    return false;
  }
}