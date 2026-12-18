/**
 * Shared building blocks for thin DOM templates (new templates since batch 2).
 * Keeps every app's shell/boot small: one consistent top bar, chrome bindings
 * (theme / mute / restart / prefs persistence), toast and a tiny WebAudio synth.
 */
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

/** Best-effort haptic feedback (silently ignored where unsupported). */
export function haptic(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // iOS Safari / desktop: ignore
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
}

export interface ChromeInit {
  brand: BrandConfig;
  store: ChromeStore;
  bridge?: ChromeBridge;
}

interface Prefs {
  theme: ThemeName;
  muted: boolean;
}

/**
 * White-label chrome shared by every thin template: applies brand + theme,
 * handles the three top-bar buttons, persists {theme, muted} in `${id}-prefs`,
 * and owns the toast. Game-specific audio stays in each app's Sfx class.
 */
export class GameChrome {
  readonly brand: BrandConfig;
  theme: ThemeName;
  muted: boolean;

  private readonly store: ChromeStore;
  private readonly bridge: ChromeBridge;
  private readonly prefsSlot: string;
  private toastTimer: number | undefined;

  constructor(init: ChromeInit) {
    this.brand = init.brand;
    this.store = init.store;
    this.bridge = init.bridge ?? {};
    this.prefsSlot = `${init.brand.id}-prefs`;

    const prefs = this.store.load<Partial<Prefs>>(this.prefsSlot, {});
    const fallback: ThemeName = isThemeName(init.brand.defaultTheme) ? init.brand.defaultTheme : 'cream';
    this.theme = isThemeName(prefs.theme) ? prefs.theme : fallback;
    this.muted = prefs.muted === true;

    installMobileShell(document);
    applyBrandToDocument(this.brand);
    applyTheme(this.theme);
    this.applyThemeColor();
    this.reflectSoundUi();

    document.querySelector('#btn-theme')?.addEventListener('click', () => this.cycleTheme());
    document.querySelector('#btn-sound')?.addEventListener('click', () => this.toggleMute());
    document.querySelector('#btn-restart')?.addEventListener('click', () => this.bridge.onRestart?.());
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

export interface ToneOptions {
  type?: OscillatorType;
  gain?: number;
  /** Slide linearly (exponential) from the start frequency to this one. */
  slideTo?: number;
  /** Seconds to wait before playing. */
  delay?: number;
}

/**
 * Tiny WebAudio synth shared by thin templates. No assets; iOS needs a user
 * gesture first, so call unlock() from the first pointerdown.
 */
export class SynthSfx {
  muted: boolean;
  private ctx: AudioContext | null = null;

  constructor(muted = false) {
    this.muted = muted;
  }

  unlock(): void {
    try {
      if (!this.ctx) {
        const Ctor =
          (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.ctx = new Ctor();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      // audio unavailable — stay silent
    }
  }

  tone(freq: number, durMs = 80, options: ToneOptions = {}): void {
    const ctx = this.muted ? null : this.ctx;
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + (options.delay ?? 0);
      const dur = Math.max(0.02, durMs / 1000);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = options.type ?? 'triangle';
      osc.frequency.setValueAtTime(Math.max(30, freq), t0);
      if (options.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, options.slideTo), t0 + dur);
      const peak = options.gain ?? 0.06;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // ignore audio errors during rapid calls
    }
  }

  click(): void {
    this.tone(540, 40, { type: 'triangle', gain: 0.045 });
  }

  select(): void {
    this.tone(660, 46, { type: 'sine', gain: 0.05 });
  }

  flip(): void {
    this.tone(420, 55, { type: 'sine', gain: 0.05, slideTo: 600 });
  }

  match(): void {
    this.tone(880, 90, { type: 'sine', gain: 0.06 });
    this.tone(1320, 110, { type: 'sine', gain: 0.05, delay: 0.07 });
  }

  success(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this.tone(f, 120, { type: 'triangle', gain: 0.06, delay: i * 0.075 }));
  }

  fail(): void {
    this.tone(240, 240, { type: 'sawtooth', gain: 0.05, slideTo: 110 });
  }
}