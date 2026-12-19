/**
 * Shared building blocks for thin DOM templates (new templates since batch 2).
 * Keeps every app's shell/boot small: one consistent top bar, chrome bindings
 * (theme / mute / restart / prefs persistence), toast and a tiny WebAudio synth.
 */
import { AudioDirector, type AudioDirectorOptions, type ToneOptions as AudioToneOptions } from '@games/audio';
import type { PlatformDriver } from '@games/platform';
import {
  DARK_THEMES,
  applyBrandToDocument,
  applyTheme,
  isThemeName,
  nextTheme,
  resolveThemeColor,
  type BrandConfig,
  type ThemeName,
} from './index';
import { installMobileShell, syncSystemChrome } from './mobile';
import { initPlatform, setActivePlatform } from './platform';

export { haptic } from './a11y';

export interface SeedCrypto {
  getRandomValues(array: Uint32Array): Uint32Array;
}

/** Cryptographically random 32-bit seed for a new round. Presentation-layer only. */
export function newSeed(): number {
  try {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] as number;
  } catch {
    return (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
  }
}

const ICON_SOUND_ON = `<svg id="ico-sound-on" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>`;
const ICON_SOUND_OFF = `<svg id="ico-sound-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" hidden><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>`;
const ICON_THEME = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>`;
const ICON_RESTART = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>`;
const ICON_FULLSCREEN = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>`;

export interface FrameOptions {
  /** Footer hint text (short one-liner). */
  hint?: string;
}

/**
 * Standard game frame: top bar (brand + sound / theme / restart buttons),
 * game-specific main HTML and toast slot. Boot code queries the fixed ids:
 * #btn-sound, #btn-theme, #btn-restart, #ico-sound-on, #ico-sound-off, #toast.
 */
export function gameFrameHtml(appClass: string, mainHtml: string, options: FrameOptions = {}): string {
  return /* html */ `
<div id="app" class="g-app ${appClass}">
  <header class="topbar">
    <div class="brand">
      <span class="brand__title" data-brand="name"></span>
      <span class="brand__sub" data-brand="tagline"></span>
    </div>
    <div class="actions">
      <button id="btn-sound" class="icon-btn" type="button" aria-label="音效开关" title="音效">
        ${ICON_SOUND_ON}${ICON_SOUND_OFF}
      </button>
      <button id="btn-theme" class="icon-btn" type="button" aria-label="切换皮肤" title="切换皮肤">${ICON_THEME}</button>
      <button id="btn-fullscreen" class="icon-btn" type="button" aria-label="进入全屏" title="进入全屏" aria-pressed="false" hidden>${ICON_FULLSCREEN}</button>
      <button id="btn-restart" class="icon-btn" type="button" aria-label="重新开始" title="重新开始">${ICON_RESTART}</button>
    </div>
  </header>
  ${mainHtml}
  <footer class="hint">${options.hint ?? ''}</footer>
</div>
<div id="toast" class="toast" role="status" aria-live="polite"></div>`;
}

export interface ChromeStore {
  load<T>(slot: string, fallback: T): T;
  save<T>(slot: string, data: T): void;
}

export interface ChromeBridge {
  /** Called after the theme changed (e.g. repaint a canvas palette). */
  onTheme?(theme: ThemeName): void;
  /** Top-bar restart button. */
  onRestart?(): void;
  /** Called after mute toggled (apply to your Sfx instance). */
  onMute?(muted: boolean): void;
  /** Hardware/browser back. Return true when consumed (e.g. closed a modal). */
  onBack?(): boolean | void;
  /** Host visibility changes (Capacitor app state or web visibilitychange). */
  onVisibility?(visible: boolean): void;
  /** App returned to foreground. */
  onResume?(): void;
}

export interface ChromeInit {
  brand: BrandConfig;
  store: ChromeStore;
  bridge?: ChromeBridge;
  /** Optional AudioDirector; GameChrome keeps its mute state in sync with the persisted prefs. */
  audio?: AudioDirector;
  /** Optional platform driver override (defaults to the shared web/Capacitor driver). */
  platform?: PlatformDriver;
}

interface Prefs {
  theme: ThemeName;
  muted: boolean;
}

/**
 * White-label chrome shared by every template: applies brand + theme,
 * handles the top-bar buttons, persists {theme, muted} in `${id}-prefs`,
 * keeps the optional AudioDirector mute state in sync, and owns the toast.
 */
export class GameChrome {
  readonly brand: BrandConfig;
  /** Active platform driver (web/PWA or Capacitor); templates can use it for share/back/storage. */
  readonly platform: PlatformDriver;
  theme: ThemeName;
  muted: boolean;

  private readonly store: ChromeStore;
  private readonly bridge: ChromeBridge;
  private readonly prefsSlot: string;
  private readonly audio?: AudioDirector;
  private toastTimer: number | undefined;
  private readonly cleanups: Array<() => void> = [];

  constructor(init: ChromeInit) {
    this.brand = init.brand;
    this.store = init.store;
    this.bridge = init.bridge ?? {};
    this.audio = init.audio;
    this.prefsSlot = `${init.brand.id}-prefs`;

    const prefs = this.store.load<Partial<Prefs>>(this.prefsSlot, {});
    const fallback: ThemeName = isThemeName(init.brand.defaultTheme) ? init.brand.defaultTheme : 'cream';
    this.theme = isThemeName(prefs.theme) ? prefs.theme : fallback;
    this.muted = prefs.muted === true;
    this.audio?.setMuted(this.muted, { silent: true });

    if (init.platform) setActivePlatform(init.platform);
    this.platform = initPlatform();
    if (this.bridge.onVisibility) {
      this.cleanups.push(this.platform.onVisibility((visible) => this.bridge.onVisibility?.(visible)));
    }
    if (this.bridge.onResume) {
      this.cleanups.push(this.platform.onResume(() => this.bridge.onResume?.()));
    }
    if (this.bridge.onBack) {
      this.cleanups.push(this.platform.onBack(() => this.bridge.onBack?.() === true));
    }

    installMobileShell(document);
    applyBrandToDocument(this.brand);
    applyTheme(this.theme);
    this.applyThemeColor();
    this.reflectSoundUi();

    document.querySelector('#btn-theme')?.addEventListener('click', () => this.cycleTheme());
    document.querySelector('#btn-sound')?.addEventListener('click', () => this.toggleMute());
    document.querySelector('#btn-restart')?.addEventListener('click', () => this.bridge.onRestart?.());
  }

  /** Detach platform listeners and release the driver. Games normally live for the page lifetime. */
  dispose(): void {
    for (const off of this.cleanups.splice(0)) {
      try {
        off();
      } catch {
        // ignore
      }
    }
    try {
      this.platform.dispose();
    } catch {
      // ignore
    }
  }

  setTheme(next: ThemeName): void {
    this.theme = next;
    applyTheme(next);
    this.applyThemeColor();
    this.savePrefs();
    this.bridge.onTheme?.(next);
  }

  cycleTheme(): void {
    this.setTheme(nextTheme(this.theme));
  }

  setMuted(next: boolean): void {
    this.muted = next;
    this.audio?.setMuted(next);
    this.reflectSoundUi();
    this.savePrefs();
    this.bridge.onMute?.(next);
  }

  toggleMute(): void {
    this.setMuted(!this.muted);
  }

  applyThemeColor(): void {
    const color = resolveThemeColor(this.theme, this.brand.themeColors);
    syncSystemChrome(color, DARK_THEMES.includes(this.theme));
  }

  toast(message: string, ms = 2200): void {
    const el = document.querySelector<HTMLElement>('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('is-open');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => el.classList.remove('is-open'), ms);
  }

  private reflectSoundUi(): void {
    document.querySelector('#ico-sound-on')?.toggleAttribute('hidden', this.muted);
    document.querySelector('#ico-sound-off')?.toggleAttribute('hidden', !this.muted);
    const btn = document.querySelector('#btn-sound');
    if (btn) {
      const label = this.muted ? '开启音效' : '关闭音效';
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
      btn.setAttribute('aria-pressed', String(!this.muted));
    }
  }

  private savePrefs(): void {
    const prefs: Prefs = { theme: this.theme, muted: this.muted };
    this.store.save(this.prefsSlot, prefs);
  }
}

export type ToneOptions = AudioToneOptions;

/**
 * Backwards-compatible thin wrapper around `AudioDirector` with the legacy
 * convenience methods used by older templates. New code should instantiate
 * `AudioDirector` directly and call `play('click')` etc.
 */
export class SynthSfx extends AudioDirector {
  constructor(muted = false, options: Omit<AudioDirectorOptions, 'muted'> = {}) {
    super({ ...options, muted });
  }

  click(): void {
    this.play('click');
  }

  select(): void {
    this.play('select');
  }

  flip(): void {
    this.play('flip');
  }

  match(): void {
    this.play('match');
  }

  success(): void {
    this.play('success');
  }

  fail(): void {
    this.play('fail');
  }
}