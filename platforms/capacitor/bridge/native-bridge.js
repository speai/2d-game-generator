/*
 * Capacitor native bridge for @games exports.
 * Injected by `npm run native:prepare` into platforms/capacitor/www/index.html.
 * Plain ES5-compatible JS: no bundler, no imports.
 *
 * Responsibilities:
 *  - mark <html data-platform="capacitor">
 *  - expose window.GamesNative for games/@games/platform to call
 *  - sync StatusBar background/style whenever <meta name="theme-color"> changes
 *  - hide SplashScreen once the page has loaded
 *  - translate Android hardware back into cancelable `game:back` CustomEvent
 *  - forward App.appStateChange to `game:visibility` + `game:resume`
 *  - wire Keyboard events to <html data-keyboard="open|closed">
 */
(function () {
  var C = window.Capacitor || {};
  var P = C.Plugins || {};
  var isNative = typeof C.isNativePlatform === 'function' ? !!C.isNativePlatform() : !!P.App;
  var root = document.documentElement;
  root.dataset.platform = isNative ? 'capacitor' : 'web';
  if (!isNative) return;

  function safeCall(fn, args) {
    try {
      var out = fn && fn.apply(null, args || []);
      if (out && typeof out.catch === 'function') out.catch(function () {});
      return true;
    } catch (e) {
      return false;
    }
  }

  function luminance(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return 0;
    var n = parseInt(m[1], 16);
    var r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function applyStatusBar(color) {
    var dark = luminance(color) < 0.45;
    if (P.StatusBar) {
      safeCall(P.StatusBar.setBackgroundColor, [{ color: color }]);
      safeCall(P.StatusBar.setStyle, [{ style: dark ? 'DARK' : 'LIGHT' }]);
    }
  }

  function readThemeColor() {
    var meta = document.querySelector('meta[name="theme-color"]');
    return meta && meta.getAttribute('content') ? meta.getAttribute('content') : root.dataset.themeColor || '#0c0f15';
  }

  // Keep the native status bar in sync with player skin switches.
  function observeThemeColor() {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta || typeof MutationObserver === 'undefined') return;
    var last = meta.getAttribute('content') || '';
    new MutationObserver(function () {
      var next = meta.getAttribute('content') || '';
      if (next && next !== last) {
        last = next;
        applyStatusBar(next);
      }
    }).observe(meta, { attributes: true, attributeFilter: ['content'] });
  }

  var CUE = {
    tap: { style: 'LIGHT' }, select: { style: 'LIGHT' }, step: { style: 'LIGHT' },
    hit: { style: 'MEDIUM' }, combo: { style: 'MEDIUM' },
    success: { type: 'SUCCESS' }, fail: { type: 'ERROR' }, record: { type: 'SUCCESS' }, warning: { type: 'WARNING' }
  };

  window.GamesNative = {
    isNative: true,
    setStatusBarTheme: function (color, dark) {
      if (P.StatusBar) {
        safeCall(P.StatusBar.setBackgroundColor, [{ color: color }]);
        safeCall(P.StatusBar.setStyle, [{ style: dark ? 'DARK' : 'LIGHT' }]);
      }
    },
    haptic: function (cue) {
      var spec = CUE[cue] || CUE.tap;
      if (P.Haptics) {
        if (spec.type && safeCall(P.Haptics.notification, [{ type: spec.type }])) return true;
        if (safeCall(P.Haptics.impact, [{ style: spec.style || 'LIGHT' }])) return true;
      }
      if (navigator.vibrate) {
        try { return !!navigator.vibrate(10); } catch (e) { return false; }
      }
      return false;
    }
  };

  if (P.App && P.App.addListener) {
    safeCall(P.App.addListener, ['backButton', function () {
      var ev = new CustomEvent('game:back', { cancelable: true });
      var notConsumed = window.dispatchEvent(ev);
      if (notConsumed) safeCall(P.App.exitApp, []);
    }]);
    safeCall(P.App.addListener, ['appStateChange', function (state) {
      var active = !!(state && state.isActive);
      root.dataset.nativeActive = active ? 'true' : 'false';
      window.dispatchEvent(new CustomEvent('game:visibility', { detail: { visible: active } }));
      if (active) window.dispatchEvent(new CustomEvent('game:resume'));
    }]);
  }

  if (P.Keyboard && P.Keyboard.addListener) {
    safeCall(P.Keyboard.addListener, ['keyboardWillShow', function () { root.dataset.keyboard = 'open'; }]);
    safeCall(P.Keyboard.addListener, ['keyboardWillHide', function () { root.dataset.keyboard = 'closed'; }]);
  }

  function boot() {
    applyStatusBar(readThemeColor());
    observeThemeColor();
    if (P.SplashScreen) safeCall(P.SplashScreen.hide, []);
    root.dataset.nativeBoot = 'ready';
    window.dispatchEvent(new CustomEvent('game:native-ready'));
  }
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(boot, 0);
  } else {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 0); });
  }
})();