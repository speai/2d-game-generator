import type {
  PlatformDriver,
  PlatformHapticInput,
  SharePayload,
  ShareResult,
} from './types';
import { shareText } from './types';
import { createWebPlatform, type WebHost } from './web';

export interface CapacitorPlugins {
  StatusBar?: {
    setBackgroundColor?: (opts: { color: string }) => Promise<void> | void;
    setStyle?: (opts: { style: string }) => Promise<void> | void;
  };
  Haptics?: {
    impact?: (opts: { style: string }) => Promise<void> | void;
    notification?: (opts: { type: string }) => Promise<void> | void;
  };
  App?: {
    addListener?: (event: string, cb: (data?: any) => void) => Promise<any> | any;
    exitApp?: () => Promise<void> | void;
  };
  Share?: {
    share?: (opts: { title?: string; text?: string; url?: string; dialogTitle?: string }) => Promise<void>;
  };
  SplashScreen?: { hide?: () => Promise<void> | void };
  Keyboard?: Record<string, unknown>;
  [name: string]: any;
}

export interface CapacitorBridge {
  Plugins?: CapacitorPlugins;
  isNativePlatform?: () => boolean;
  isPluginAvailable?: (name: string) => boolean;
}

export interface CapacitorHost extends WebHost {
  Capacitor?: CapacitorBridge;
}

function resolveCapacitor(host?: CapacitorHost): CapacitorBridge | undefined {
  const g = globalThis as any;
  return host?.Capacitor ?? g.Capacitor ?? host?.win?.Capacitor;
}

function callSafe(fn: (() => any) | undefined): boolean {
  if (typeof fn !== 'function') return false;
  try {
    const out = fn();
    if (out && typeof out.catch === 'function') out.catch(() => undefined);
    return true;
  } catch {
    return false;
  }
}

/**
 * Capacitor driver: uses plugins injected by the native shell when present,
 * otherwise falls back to the web driver. The Android shell's back button,
 * app-state changes, status bar, haptics and share all route through here.
 */
export function createCapacitorPlatform(host?: CapacitorHost): PlatformDriver {
  const cap = resolveCapacitor(host);
  const plugins = cap?.Plugins ?? {};
  const native = typeof cap?.isNativePlatform === 'function' ? Boolean(cap.isNativePlatform()) : Boolean(cap?.Plugins);
  const web = createWebPlatform(host);
  if (!native) return web;

  const cleanups: Array<() => void> = [];
  let storage = web.getStorage();

  const addPluginListener = (plugin: any, event: string, cb: (data?: any) => void): void => {
    if (!plugin || typeof plugin.addListener !== 'function') return;
    try {
      const handle = plugin.addListener(event, cb);
      if (handle && typeof handle.then === 'function') {
        handle
          .then((h: any) => {
            if (h?.remove) cleanups.push(() => h.remove());
          })
          .catch(() => undefined);
      } else if (handle?.remove) {
        cleanups.push(() => handle.remove());
      }
    } catch {
      // plugin unavailable: ignore
    }
  };

  return {
    name: 'capacitor',
    init() {
      web.init();
      try {
        const doc = host?.doc ?? (globalThis as any).document;
        if (doc?.documentElement) doc.documentElement.dataset.platform = 'capacitor';
      } catch {
        // ignore
      }
      callSafe(() => plugins.SplashScreen?.hide?.());
    },
    setStatusBarTheme(color, dark) {
      web.setStatusBarTheme(color, dark);
      const sb = plugins.StatusBar;
      callSafe(() => sb?.setBackgroundColor?.({ color }));
      // Capacitor Style.Dark means light text for dark backgrounds (dark chrome).
      callSafe(() => sb?.setStyle?.({ style: dark ? 'DARK' : 'LIGHT' }));
    },
    haptic(cue: PlatformHapticInput) {
      const h = plugins.Haptics;
      if (!h) return web.haptic(cue);
      if (typeof cue === 'string' && (cue === 'success' || cue === 'record' || cue === 'fail' || cue === 'warning')) {
        const type = cue === 'fail' ? 'ERROR' : cue === 'warning' ? 'WARNING' : 'SUCCESS';
        if (callSafe(() => h.notification?.({ type }))) return true;
      }
      const style = cue === 'hit' || cue === 'combo' || cue === 'success' ? 'MEDIUM' : 'LIGHT';
      if (callSafe(() => h.impact?.({ style }))) return true;
      return web.haptic(cue);
    },
    onVisibility(listener) {
      const app = plugins.App;
      if (app) {
        addPluginListener(app, 'appStateChange', (data) => listener(Boolean(data?.isActive)));
        return () => {
          const last = cleanups.pop();
          last?.();
        };
      }
      return web.onVisibility(listener);
    },
    onResume(listener) {
      const app = plugins.App;
      if (app) {
        addPluginListener(app, 'appStateChange', (data) => {
          if (data?.isActive) listener();
        });
        addPluginListener({ addListener: app.addListener?.bind(app) }, 'resume', () => listener());
        return () => {
          const last = cleanups.pop();
          last?.();
        };
      }
      return web.onResume(listener);
    },
    onBack(handler) {
      const app = plugins.App;
      if (app) {
        addPluginListener(app, 'backButton', () => {
          let consumed = false;
          try {
            consumed = Boolean(handler());
          } catch {
            consumed = false;
          }
          if (!consumed) callSafe(() => app.exitApp?.());
        });
        return () => {
          const last = cleanups.pop();
          last?.();
        };
      }
      return web.onBack(handler);
    },
    async share(payload: SharePayload): Promise<ShareResult> {
      const sharePlugin = plugins.Share;
      if (typeof sharePlugin?.share === 'function') {
        try {
          await sharePlugin.share({ title: payload.title, text: payload.text, url: payload.url, dialogTitle: payload.title });
          return { ok: true, method: 'native' };
        } catch (error: any) {
          if (/cancel/i.test(String(error?.message ?? ''))) return { ok: false, method: 'native', reason: 'cancelled' };
          // fall through to web share/clipboard below
        }
      }
      const fallback = await web.share(payload);
      if (fallback.ok) return fallback;
      if (payload.url || payload.title || payload.text) {
        // Last resort: at least keep the composed text available to callers.
        void shareText(payload);
      }
      return fallback;
    },
    getStorage() {
      if (!storage) storage = web.getStorage();
      return storage;
    },
    dispose() {
      for (const c of cleanups.splice(0)) {
        try {
          c();
        } catch {
          // ignore
        }
      }
      web.dispose();
    },
  };
}