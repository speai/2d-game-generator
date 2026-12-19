import { describe, expect, it, vi } from 'vitest';
import {
  WEB_HAPTIC_PATTERNS,
  createCapacitorPlatform,
  createDefaultPlatform,
  createWebPlatform,
  resolveHapticPattern,
  shareText,
} from '../src/index';

function makeFakeHost(overrides: any = {}) {
  const events = new Map<string, Set<Function>>();
  const target = (name: string) => ({
    addEventListener(type: string, fn: Function) {
      if (!events.has(name + ':' + type)) events.set(name + ':' + type, new Set());
      events.get(name + ':' + type)!.add(fn);
    },
    removeEventListener(type: string, fn: Function) {
      events.get(name + ':' + type)?.delete(fn);
    },
    fire(type: string, ev?: any) {
      for (const fn of events.get(name + ':' + type) ?? []) fn(ev);
    },
  });
  const win: any = target('win');
  const doc: any = target('doc');
  doc.hidden = false;
  const metaTheme = { attrs: {} as Record<string, string>, setAttribute(k: string, v: string) { this.attrs[k] = v; } };
  const metaApple = { attrs: {} as Record<string, string>, setAttribute(k: string, v: string) { this.attrs[k] = v; } };
  doc.documentElement = { dataset: {} as Record<string, string> };
  doc.querySelector = (sel: string) => {
    if (sel.includes('theme-color')) return metaTheme;
    if (sel.includes('apple-mobile-web-app')) return metaApple;
    return null;
  };
  const nav: any = { vibrate: vi.fn(() => true), ...(overrides.nav ?? {}) };
  const history = {
    pushed: [] as any[],
    pushState(state: any) {
      this.pushed.push(state);
    },
  };
  const store = new Map<string, string>();
  const localStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => store.set(k, String(v)),
    removeItem: (k: string) => store.delete(k),
  };
  if (!overrides.nav) nav.localStorage = localStorage;
  return { host: { win, doc, navigator: nav, history }, win, doc, nav, history, metaTheme, metaApple, store, localStorage, events };
}

describe('@games/platform web driver', () => {
  it('resolves haptic cues and custom patterns', () => {
    expect(resolveHapticPattern('tap')).toEqual(WEB_HAPTIC_PATTERNS.tap);
    expect(resolveHapticPattern([1, 2, 3])).toEqual([1, 2, 3]);
    expect(resolveHapticPattern('unknown' as any)).toEqual(WEB_HAPTIC_PATTERNS.tap);
    expect(shareText({ title: 'T', text: 'Hello', url: 'https://x' })).toBe('T\nHello\nhttps://x');
  });

  it('init is idempotent and marks platform dataset', () => {
    const { host, doc } = makeFakeHost();
    const p = createWebPlatform(host);
    p.init();
    p.init();
    expect(doc.documentElement.dataset.platform).toBe('web');
  });

  it('syncs theme-color and apple status-bar style', () => {
    const { host, metaTheme, metaApple } = makeFakeHost();
    const p = createWebPlatform(host);
    p.setStatusBarTheme('#123456', true);
    expect(metaTheme.attrs.content).toBe('#123456');
    expect(metaApple.attrs.content).toBe('black-translucent');
    p.setStatusBarTheme('#abcdef', false);
    expect(metaTheme.attrs.content).toBe('#abcdef');
    expect(metaApple.attrs.content).toBe('default');
  });

  it('fires navigator.vibrate and reports unsupported hosts', () => {
    const ok = makeFakeHost();
    const p = createWebPlatform(ok.host);
    expect(p.haptic('combo')).toBe(true);
    expect(ok.nav.vibrate).toHaveBeenCalledWith([...WEB_HAPTIC_PATTERNS.combo]);
    const noVib = makeFakeHost();
    delete noVib.nav.vibrate;
    expect(createWebPlatform(noVib.host).haptic('tap')).toBe(false);
  });

  it('routes visibility changes and unsubscribes cleanly', () => {
    const { host, doc } = makeFakeHost();
    const p = createWebPlatform(host);
    const seen: boolean[] = [];
    const off = p.onVisibility((v) => seen.push(v));
    doc.hidden = false;
    doc.fire('visibilitychange');
    doc.hidden = true;
    doc.fire('visibilitychange');
    off();
    doc.fire('visibilitychange');
    expect(seen).toEqual([true, false]);
  });

  it('fires onResume for visible visibility, focus, pageshow and game:resume', () => {
    const { host, doc, win } = makeFakeHost();
    const p = createWebPlatform(host);
    const resume = vi.fn();
    const off = p.onResume(resume);
    doc.hidden = true;
    doc.fire('visibilitychange');
    doc.hidden = false;
    doc.fire('visibilitychange');
    win.fire('focus');
    win.fire('pageshow');
    win.fire('game:resume');
    expect(resume).toHaveBeenCalledTimes(4);
    off();
    win.fire('game:resume');
    expect(resume).toHaveBeenCalledTimes(4);
  });

  it('consumes browser back when handler returns true and re-arms sentinel', () => {
    const { host, win, history } = makeFakeHost();
    const p = createWebPlatform(host);
    let consumed = true;
    const off = p.onBack(() => consumed);
    expect(history.pushed).toHaveLength(1);
    win.fire('popstate');
    expect(history.pushed).toHaveLength(2);
    consumed = false;
    win.fire('popstate');
    expect(history.pushed).toHaveLength(2);
    off();
    win.fire('popstate');
    expect(history.pushed).toHaveLength(2);
  });

  it('shares natively, handles cancel, falls back to clipboard or unavailable', async () => {
    const native = makeFakeHost({ nav: { vibrate: () => true, share: vi.fn(async () => undefined) } });
    await expect(createWebPlatform(native.host).share({ title: 'T', url: 'https://x' })).resolves.toEqual({ ok: true, method: 'native' });

    const cancel = makeFakeHost({
      nav: {
        share: vi.fn(async () => {
          throw Object.assign(new Error('cancel'), { name: 'AbortError' });
        }),
      },
    });
    await expect(createWebPlatform(cancel.host).share({ title: 'T' })).resolves.toEqual({ ok: false, method: 'native', reason: 'cancelled' });

    const clip = makeFakeHost({ nav: { clipboard: { writeText: vi.fn(async () => undefined) } } });
    const res = await createWebPlatform(clip.host).share({ title: 'A', text: 'B' });
    expect(res).toEqual({ ok: true, method: 'clipboard' });
    expect(clip.nav.clipboard.writeText).toHaveBeenCalledWith('A\nB');

    const none = makeFakeHost();
    expect(await createWebPlatform(none.host).share({ title: 'A' })).toEqual({ ok: false, method: 'unavailable', reason: 'no-share-api' });
  });

  it('storage works and falls back to memory when localStorage throws', () => {
    const { host } = makeFakeHost();
    const p = createWebPlatform(host);
    const s = p.getStorage();
    s.setItem('k', 'v');
    expect(s.getItem('k')).toBe('v');
    expect(p.getStorage()).toBe(s);
    s.removeItem('k');
    expect(s.getItem('k')).toBeNull();

    const broken = makeFakeHost();
    broken.nav.localStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    const ms = createWebPlatform(broken.host).getStorage();
    ms.setItem('a', '1');
    expect(ms.getItem('a')).toBe('1');
  });

  it('uses window.localStorage in real browser hosts (navigator has no localStorage)', () => {
    const f = makeFakeHost();
    delete f.nav.localStorage;
    f.win.localStorage = f.localStorage;
    const s = createWebPlatform(f.host).getStorage();
    s.setItem('prefs', '{"muted":true}');
    expect(f.store.get('prefs')).toBe('{"muted":true}');
    expect(s.getItem('prefs')).toBe('{"muted":true}');
    s.removeItem('prefs');
    expect(f.store.has('prefs')).toBe(false);
    expect(s.getItem('prefs')).toBeNull();
  });
});

describe('@games/platform capacitor driver', () => {
  it('falls back to web driver when not on a native platform', () => {
    const { host } = makeFakeHost();
    const p = createCapacitorPlatform({ ...host, Capacitor: { isNativePlatform: () => false, Plugins: {} } });
    expect(p.name).toBe('web');
    const p2 = createDefaultPlatform(host);
    expect(p2.name).toBe('web');
  });

  it('routes status bar, haptics, share, splash and back through native plugins', async () => {
    const f = makeFakeHost();
    const listeners: Record<string, Function[]> = {};
    const handles: string[] = [];
    const plugins = {
      StatusBar: { setBackgroundColor: vi.fn(async () => undefined), setStyle: vi.fn(async () => undefined) },
      Haptics: { impact: vi.fn(async () => undefined), notification: vi.fn(async () => undefined) },
      SplashScreen: { hide: vi.fn(async () => undefined) },
      App: {
        addListener: (event: string, cb: Function) => {
          (listeners[event] ??= []).push(cb);
          return Promise.resolve({ remove: () => handles.push(event) });
        },
        exitApp: vi.fn(async () => undefined),
      },
      Share: { share: vi.fn(async () => undefined) },
    };
    const host = { ...f.host, Capacitor: { isNativePlatform: () => true, Plugins: plugins } };
    const p = createCapacitorPlatform(host);
    expect(p.name).toBe('capacitor');
    p.init();
    expect(plugins.SplashScreen.hide).toHaveBeenCalledTimes(1);
    expect(f.doc.documentElement.dataset.platform).toBe('capacitor');

    p.setStatusBarTheme('#0c0f15', true);
    expect(plugins.StatusBar.setBackgroundColor).toHaveBeenCalledWith({ color: '#0c0f15' });
    expect(plugins.StatusBar.setStyle).toHaveBeenCalledWith({ style: 'DARK' });
    expect(f.metaTheme.attrs.content).toBe('#0c0f15');

    expect(p.haptic('success')).toBe(true);
    expect(plugins.Haptics.notification).toHaveBeenCalledWith({ type: 'SUCCESS' });
    expect(p.haptic('tap')).toBe(true);
    expect(plugins.Haptics.impact).toHaveBeenCalledWith({ style: 'LIGHT' });

    await expect(p.share({ title: 'T', url: 'https://x' })).resolves.toEqual({ ok: true, method: 'native' });
    expect(plugins.Share.share).toHaveBeenCalledWith({ title: 'T', text: undefined, url: 'https://x', dialogTitle: 'T' });

    const seen: boolean[] = [];
    const offVis = p.onVisibility((v) => seen.push(v));
    const resume = vi.fn();
    const offRes = p.onResume(resume);
    const handler = vi.fn(() => true);
    p.onBack(handler);
    listeners.appStateChange?.forEach((cb) => cb({ isActive: false }));
    listeners.appStateChange?.forEach((cb) => cb({ isActive: true }));
    listeners.backButton?.forEach((cb) => cb({ canGoBack: true }));
    expect(seen).toEqual([false, true]);
    expect(resume).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(plugins.App.exitApp).not.toHaveBeenCalled();

    handler.mockReturnValue(false);
    listeners.backButton?.forEach((cb) => cb({ canGoBack: false }));
    expect(plugins.App.exitApp).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    await Promise.resolve();
    offVis();
    offRes();
    p.dispose();
    expect(handles.length).toBeGreaterThan(0);
  });

  it('default platform selects capacitor on native and web otherwise', () => {
    const f = makeFakeHost();
    expect(createDefaultPlatform({ ...f.host, Capacitor: { isNativePlatform: () => true, Plugins: {} } }).name).toBe('capacitor');
    expect(createDefaultPlatform(f.host).name).toBe('web');
  });
});