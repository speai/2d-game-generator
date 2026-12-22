export type ThemeName = 'cream' | 'noir' | 'mint' | 'sakura' | 'midnight' | 'ember';

/** Order matters: the in-game theme button cycles through this list (cream → noir → …). */
export const THEMES: readonly ThemeName[] = ['cream', 'noir', 'mint', 'sakura', 'midnight', 'ember'];

/** Dark skins get `color-scheme: dark` so scrollbars and native controls match. */
export const DARK_THEMES: readonly ThemeName[] = ['noir', 'midnight', 'ember'];

/** Matches `--bg` in tokens.css. Used when a brand omits per-theme browser chrome colors. */
export const THEME_BASE_COLORS: Readonly<Record<ThemeName, string>> = {
  cream: '#faf8ef',
  noir: '#0c0f15',
  mint: '#f0faf7',
  sakura: '#fff5f7',
  midnight: '#070b18',
  ember: '#140d0b',
};

/** Brand override wins; otherwise fall back to the skin's real page background (never a stale white). */
export function resolveThemeColor(theme: ThemeName, overrides?: Partial<Record<string, string>>): string {
  const value = overrides?.[theme];
  return typeof value === 'string' && value.trim() ? value : THEME_BASE_COLORS[theme];
}

/**
 * White-label brand config (loaded from each app's game.config.json).
 * Everything user-visible that carries the game's name comes from here, so
 * re-branding a template is a one-file edit (or `npm run rebrand`).
 */
export interface BrandConfig {
  /** Unique app id — also derives save slots, so two re-brands never share saves. */
  id: string;
  name: string;
  tagline?: string;
  description?: string;
  /** Theme shown on first launch (validated with isThemeName at runtime). */
  defaultTheme: string;
  /** Browser theme-color per theme name. */
  themeColors: Record<string, string>;
  /** localStorage key prefix. Defaults to "games:". */
  storagePrefix?: string;
}

/** Apply brand text to <title>, meta description and any [data-brand] element. */
export function applyBrandToDocument(brand: BrandConfig, doc: Document = document): void {
  doc.title = brand.tagline ? `${brand.name} · ${brand.tagline}` : brand.name;
  for (const el of doc.querySelectorAll<HTMLElement>('[data-brand="name"]')) {
    el.textContent = brand.name;
  }
  for (const el of doc.querySelectorAll<HTMLElement>('[data-brand="tagline"]')) {
    el.textContent = brand.tagline ?? '';
  }
  if (brand.description) {
    doc.querySelector('meta[name="description"]')?.setAttribute('content', brand.description);
  }
}

export function isThemeName(value: unknown): value is ThemeName {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value);
}

/** Next skin in the THEMES cycle (wraps around). */
export function nextTheme(theme: ThemeName): ThemeName {
  const index = THEMES.indexOf(theme);
  return THEMES[(index + 1) % THEMES.length] ?? 'cream';
}

/** Switch the CSS token theme on <html>. Canvas palettes are handled by each app. */
export function applyTheme(theme: ThemeName, root: HTMLElement = document.documentElement): void {
  root.dataset.theme = theme;
  root.style.colorScheme = DARK_THEMES.includes(theme) ? 'dark' : 'light';
}

export function $<T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`Element not found: ${selector}`);
  return el;
}

/** Update text only when it changed (avoids needless layout work). */
export function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

/** Re-trigger a CSS animation class on an element. */
export function pulseClass(el: HTMLElement, cls: string): void {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

export function formatNumber(value: number): string {
  return value.toLocaleString('en-US');
}

export {
  GameChrome,
  SynthSfx,
  gameFrameHtml,
  newSeed,
  type ChromeBridge,
  type ChromeInit,
  type ChromeStore,
  type FrameOptions,
  type ToneOptions,
} from './kit';

export { AudioDirector, createAudioPrefs } from '@games/audio';
export type { AssetPackManifest, AudioDirectorOptions, PlayOptions } from '@games/audio';

export {
  Haptics,
  announce,
  ensureLiveRegion,
  haptic,
  hapticCue,
  haptics,
  prefersReducedMotion,
  watchReducedMotion,
  type HapticCue,
  type HapticsEnv,
  type HapticsOptions,
} from './a11y';

export { DialogController, describeModal, type DialogControllerOptions } from './dialog';

export {
  installMobileShell,
  isStandaloneDisplay,
  syncSystemChrome,
  systemChromeFor,
  type SystemChrome,
} from './mobile';

export {
  getActivePlatform,
  getPlatform,
  initPlatform,
  platformHaptic,
  platformStorage,
  setActivePlatform,
  type PlatformStorageAdapter,
} from './platform';

export { FxDomRenderer, applyFxShake } from './fx';