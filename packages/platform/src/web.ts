import type {
  PlatformDriver,
  PlatformHapticInput,
  PlatformStorage,
  SharePayload,
  ShareResult,
} from './types';
import { resolveHapticPattern, shareText } from './types';

/**
 * Minimal host surface used by the web driver. Real browsers pass the global
 * objects; tests inject plain fakes without jsdom.
 */
export interface WebHost {
  win?: any;
  doc?: any;
  navigator?: any;
  history?: any;
}

interface ResolvedHost {
  win: any;
  doc: any;
  navigator: any;
  history: any;
}

function resolveHost(host?: WebHost): ResolvedHost {
  const g = globalThis as any;
  const win = host?.win ?? (typeof window === 'undefined' ? undefined : window) ?? g;
  const doc = host?.doc ?? win?.document ?? g.document;
  const nav = host?.navigator ?? win?.navigator ?? g.navigator;
  const history = host?.history ?? win?.history ?? g.history;
  return { win, doc, navigator: nav, history };
}

function createMemoryStorage(): PlatformStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key, value) => {
      map.set(key, String(value));
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function createSafeStorage(win: any, nav: any): PlatformStorage {
  let raw: any = null;
  const candidates: Array<() => any> = [() => win?.localStorage, () => nav?.localStorage];
  for (const pick of candidates) {
    try {
      const candidate = pick();
      if (!candidate) continue;
      const probe = '__games_storage_probe__';
      candidate.setItem(probe, '1');
      candidate.removeItem(probe);
      raw = candidate;
      break;
    } catch {
      // try the next host location (browsers expose localStorage on window; some webviews on navigator)
    }
  }
  if (!raw) return createMemoryStorage();
  const memory = createMemoryStorage();
  return {
    getItem: (key) => {
      try {
        return raw.getItem(key);
      } catch {
        return memory.getItem(key);
      }
    },
    setItem: (key, value) => {
      try {
        raw.setItem(key, String(value));
      } catch {
        memory.setItem(key, value);
      }
    },
    removeItem: (key) => {
      try {
        raw.removeItem(key);
      } catch {
        memory.removeItem(key);
      }
    },
  };
}

/**
 * Web/PWA driver. Behaviour matches the existing templates (meta theme-color,
 * navigator.vibrate, localStorage) and never throws when an API is missing.
 */
export function createWebPlatform(host?: WebHost): PlatformDriver {
  const h = resolveHost(host);
  const listeners: Array<{ target: any; type: string; fn: (ev?: any) => void }> = [];
  let storage: PlatformStorage | null = null;
  let backHandler: (() => boolean | void) | null = null;
  let backRegistered = false;
  let initialized = false;

  const add = (target: any, type: string, fn: (ev?: any) => void): void => {
    if (!target || typeof target.addEventListener !== 'function') return;
    target.addEventListener(type, fn);
    listeners.push({ target, type, fn });
  };
  const removeAll = (): void => {
    for (const l of listeners.splice(0)) {
      try {
        l.target.removeEventListener?.(l.type, l.fn);
      } catch {
        // ignore broken hosts
      }
    }
  };

  const onPopState = (): void => {
    if (!backHandler) return;
    let consumed = false;
    try {
      consumed = Boolean(backHandler());
    } catch {
      consumed = false;
    }
    if (consumed && h.history?.pushState) {
      try {
        h.history.pushState({ __gamesBackSentinel: true }, '');
      } catch {
        // history may be unavailable in sandboxed frames
      }
    }
  };
  const ensureBackSentinel = (): void => {
    if (backRegistered || !h.history?.pushState) return;
    backRegistered = true;
    try {
      h.history.pushState({ __gamesBackSentinel: true }, '');
      add(h.win, 'popstate', onPopState);
    } catch {
      backRegistered = false;
    }
  };

  return {
    name: 'web',
    init() {
      if (initialized) return;
      initialized = true;
      try {
        if (h.doc?.documentElement) h.doc.documentElement.dataset.platform = 'web';
      } catch {
        // ignore
      }
    },
    setStatusBarTheme(color, dark) {
      try {
        h.doc?.querySelector?.('meta[name="theme-color"]')?.setAttribute('content', color);
        h.doc
          ?.querySelector?.('meta[name="apple-mobile-web-app-status-bar-style"]')
          ?.setAttribute('content', dark ? 'black-translucent' : 'default');
      } catch {
        // ignore
      }
    },
    haptic(cue: PlatformHapticInput) {
      const vibrate = h.navigator?.vibrate;
      if (typeof vibrate !== 'function') return false;
      try {
        return Boolean(vibrate.call(h.navigator, [...resolveHapticPattern(cue)]));
      } catch {
        return false;
      }
    },
    onVisibility(listener) {
      const fn = () => {
        try {
          listener(!h.doc?.hidden);
        } catch {
          // listener errors must not break the driver
        }
      };
      add(h.doc, 'visibilitychange', fn);
      return () => {
        try {
          h.doc?.removeEventListener?.('visibilitychange', fn);
        } catch {
          // ignore
        }
        const at = listeners.findIndex((l) => l.fn === fn);
        if (at >= 0) listeners.splice(at, 1);
      };
    },
    onResume(listener) {
      const fn = () => {
        try {
          listener();
        } catch {
          // ignore
        }
      };
      const vis = () => {
        if (!h.doc?.hidden) fn();
      };
      add(h.doc, 'visibilitychange', vis);
      add(h.win, 'focus', fn);
      add(h.win, 'pageshow', fn);
      add(h.win, 'game:resume', fn);
      return () => {
        try {
          h.doc?.removeEventListener?.('visibilitychange', vis);
        } catch {
          // ignore
        }
        for (const l of listeners.filter((x) => x.fn === vis || x.fn === fn)) {
          try {
            l.target.removeEventListener?.(l.type, l.fn);
          } catch {
            // ignore
          }
        }
        for (let i = listeners.length - 1; i >= 0; i--) {
          if (listeners[i].fn === vis || listeners[i].fn === fn) listeners.splice(i, 1);
        }
      };
    },
    onBack(handler) {
      backHandler = handler;
      ensureBackSentinel();
      return () => {
        if (backHandler === handler) backHandler = null;
      };
    },
    async share(payload: SharePayload): Promise<ShareResult> {
      const nav = h.navigator;
      if (typeof nav?.share === 'function') {
        try {
          await nav.share(payload);
          return { ok: true, method: 'native' };
        } catch (error: any) {
          if (error?.name === 'AbortError') return { ok: false, method: 'native', reason: 'cancelled' };
          // fall through to clipboard
        }
      }
      try {
        const write = nav?.clipboard?.writeText;
        if (typeof write === 'function') {
          await write.call(nav.clipboard, shareText(payload));
          return { ok: true, method: 'clipboard' };
        }
      } catch {
        // ignore and report unavailable
      }
      return { ok: false, method: 'unavailable', reason: 'no-share-api' };
    },
    getStorage() {
      if (!storage) storage = createSafeStorage(h.win, h.navigator);
      return storage;
    },
    dispose() {
      removeAll();
      backHandler = null;
      backRegistered = false;
    },
  };
}