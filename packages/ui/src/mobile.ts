/**
 * Mobile full-screen shell helpers shared by every template.
 *
 * The CSS layer (tokens.css + ui.css) already locks the page to the visual
 * viewport, respects notch / home-indicator safe areas and disables browser
 * scroll / selection / callout. This module adds the few things CSS cannot:
 *  - standalone / installed-app detection (data-standalone on <html>),
 *  - iOS pinch / gesture zoom guard and long-press context-menu guard,
 *  - optional native Fullscreen API toggle (#btn-fullscreen) where supported,
 *  - keeping meta theme-color + iOS status-bar style in sync with the skin.
 */
import { getPlatform, initPlatform } from './platform';

export interface SystemChrome {
  themeColor: string;
  statusBarStyle: 'default' | 'black-translucent';
}

/** Pure mapping used by syncSystemChrome and unit tests. */
export function systemChromeFor(dark: boolean, themeColor: string): SystemChrome {
  return { themeColor, statusBarStyle: dark ? 'black-translucent' : 'default' };
}

type StandaloneWindow = Window & { navigator: Navigator & { standalone?: boolean } };

/** True when launched from an installed PWA / home-screen icon (no browser chrome). */
export function isStandaloneDisplay(win: Window | null = typeof window === 'undefined' ? null : window): boolean {
  if (!win) return false;
  try {
    if (win.matchMedia?.('(display-mode: standalone)').matches) return true;
    if (win.matchMedia?.('(display-mode: fullscreen)').matches) return true;
    if ((win as StandaloneWindow).navigator?.standalone === true) return true;
  } catch {
    // matchMedia unavailable: treat as browser tab
  }
  return false;
}

/** Keep Android Chrome status bar (theme-color) and iOS standalone status bar in sync with the active skin. */
export function syncSystemChrome(color: string, dark: boolean, doc: Document = document): void {
  const chrome = systemChromeFor(dark, color);
  doc.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', chrome.themeColor);
  doc
    .querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-status-bar-style"]')
    ?.setAttribute('content', chrome.statusBarStyle);
  // Also notify the active platform driver so native shells update the OS status bar.
  try {
    getPlatform().setStatusBarTheme(chrome.themeColor, dark);
  } catch {
    // platform bridge is best-effort; the DOM updates above already succeeded
  }
}

/**
 * Install the shared mobile shell once per document. Safe to call from every
 * template's boot (idempotent). Also wires `#btn-fullscreen` when the markup
 * contains it: the button stays hidden on iOS Safari (no element fullscreen),
 * inside preview iframes (sandboxed), and in installed standalone mode.
 */
export function installMobileShell(doc: Document = document): void {
  const win = doc.defaultView;
  if (!win) return;
  initPlatform();
  const root = doc.documentElement as HTMLElement & { __gamesMobileShell?: boolean };
  if (root.__gamesMobileShell) return;
  root.__gamesMobileShell = true;

  if (isStandaloneDisplay(win)) root.dataset.standalone = 'true';

  // iOS Safari pinch zoom (gesture* events) and multi-touch pinch fallback.
  const blockGesture = (event: Event): void => {
    event.preventDefault();
  };
  doc.addEventListener('gesturestart', blockGesture, { passive: false });
  doc.addEventListener('gesturechange', blockGesture, { passive: false });
  doc.addEventListener(
    'touchmove',
    (event: TouchEvent) => {
      if (event.touches && event.touches.length > 1) event.preventDefault();
    },
    { passive: false },
  );

  // Long-press context menu (Android / desktop) — keep native menus on real inputs.
  doc.addEventListener('contextmenu', (event: MouseEvent) => {
    const target = event.target as Element | null;
    if (target && typeof target.closest === 'function' && target.closest('input, textarea, [contenteditable="true"]')) {
      return;
    }
    event.preventDefault();
  });

  const btn = doc.querySelector<HTMLButtonElement>('#btn-fullscreen');
  if (!btn) return;

  let inIframe = false;
  try {
    inIframe = win.self !== win.top;
  } catch {
    inIframe = true;
  }
  const supported =
    typeof root.requestFullscreen === 'function' &&
    doc.fullscreenEnabled !== false &&
    !inIframe &&
    !isStandaloneDisplay(win);
  if (!supported) {
    btn.hidden = true;
    return;
  }

  btn.hidden = false;
  const sync = (): void => {
    const active = !!doc.fullscreenElement;
    btn.setAttribute('aria-pressed', String(active));
    btn.setAttribute('aria-label', active ? '退出全屏' : '进入全屏');
    btn.title = active ? '退出全屏' : '进入全屏';
  };
  btn.addEventListener('click', () => {
    try {
      const result = doc.fullscreenElement
        ? doc.exitFullscreen()
        : root.requestFullscreen({ navigationUI: 'hide' });
      void result?.catch?.(() => {});
    } catch {
      // Fullscreen denied (permissions / not a user gesture): stay windowed.
    }
  });
  doc.addEventListener('fullscreenchange', sync);
  sync();
}