export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface Migration {
  /** Schema version this migration produces. */
  to: number;
  migrate(data: unknown): unknown;
}

interface Envelope {
  v: number;
  savedAt: number;
  data: unknown;
}

/** In-memory adapter. Useful for tests, SSR and private-mode fallback. */
export class MemoryStorage implements StorageAdapter {
  private readonly m = new Map<string, string>();

  getItem(key: string): string | null {
    return this.m.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.m.set(key, value);
  }

  removeItem(key: string): void {
    this.m.delete(key);
  }
}

/**
 * localStorage adapter that silently falls back to memory when storage is blocked
 * (Safari private mode, quota errors, embedded webviews).
 */
export function browserStorage(prefix = 'games:'): StorageAdapter {
  const memory = new MemoryStorage();
  return {
    getItem(key) {
      try {
        return globalThis.localStorage.getItem(prefix + key);
      } catch {
        return memory.getItem(prefix + key);
      }
    },
    setItem(key, value) {
      try {
        globalThis.localStorage.setItem(prefix + key, value);
      } catch {
        memory.setItem(prefix + key, value);
      }
    },
    removeItem(key) {
      try {
        globalThis.localStorage.removeItem(prefix + key);
      } catch {
        memory.removeItem(prefix + key);
      }
    },
  };
}

/**
 * Versioned save store.
 * Each slot is stored as `{ v, savedAt, data }`. When the schema moves on, add a
 * Migration and old saves are upgraded on load. Unreadable or newer-than-build
 * saves fall back instead of crashing or being overwritten.
 */
export class SaveStore {
  private readonly latest: number;

  constructor(
    private readonly adapter: StorageAdapter,
    private readonly migrations: Migration[] = [],
  ) {
    this.latest = migrations.reduce((max, m) => Math.max(max, m.to), 1);
  }

  load<T>(slot: string, fallback: T): T {
    const raw = this.adapter.getItem(slot);
    if (!raw) return fallback;
    try {
      const env = JSON.parse(raw) as Partial<Envelope> | null;
      if (!env || typeof env !== 'object' || typeof env.v !== 'number') return fallback;
      if (env.v > this.latest) return fallback;

      let data: unknown = env.data;
      let v = env.v;
      const steps = this.migrations.filter((m) => m.to > v).sort((a, b) => a.to - b.to);
      for (const step of steps) {
        data = step.migrate(data);
        v = step.to;
      }
      return (data ?? fallback) as T;
    } catch {
      return fallback;
    }
  }

  save<T>(slot: string, data: T): void {
    const env: Envelope = { v: this.latest, savedAt: Date.now(), data };
    try {
      this.adapter.setItem(slot, JSON.stringify(env));
    } catch {
      // Storage full or blocked — gameplay must continue regardless.
    }
  }

  remove(slot: string): void {
    try {
      this.adapter.removeItem(slot);
    } catch {
      // ignore
    }
  }

  has(slot: string): boolean {
    try {
      return this.adapter.getItem(slot) !== null;
    } catch {
      return false;
    }
  }
}