/** Brand color utilities for Studio 2.0 (pure, DOM-free, unit-tested). */
export interface BrandColorStyle {
  /** Normalized #rrggbb. */
  accent: string;
  /** Darkened accent for pressed/hover states. */
  accentStrong: string;
  /** Translucent accent used for soft chips/backgrounds. */
  accentSoft: string;
  /** Text color placed on accent, chosen for the best contrast. */
  accentInk: string;
  /** Contrast ratio between accent and ink (WCAG normal text wants ≥ 4.5). */
  contrastInk: number;
  /** Contrast ratio between accent and the chosen skin background (UI component wants ≥ 3). */
  contrastBg: number;
  /** True when either contrast check is below the recommended threshold. */
  lowContrast: boolean;
}

export function normalizeHex(input: string): string | null {
  const raw = input.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(raw)) {
    return `#${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`;
  }
  if (/^[0-9a-f]{6}$/.test(raw)) return `#${raw}`;
  return null;
}

export function hexToRgb(hex: string): [number, number, number] | null {
  const norm = normalizeHex(hex);
  if (!norm) return null;
  return [parseInt(norm.slice(1, 3), 16), parseInt(norm.slice(3, 5), 16), parseInt(norm.slice(5, 7), 16)];
}

function toHex2(value: number): string {
  return Math.max(0, Math.min(255, Math.round(value)))
    .toString(16)
    .padStart(2, '0');
}

export function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return Number(((hi + 0.05) / (lo + 0.05)).toFixed(2));
}

/** Mix two hex colors; weight is the share of `a` (0..1). */
export function mixHex(a: string, b: string, weight: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  if (!ca || !cb) return a;
  const w = Math.max(0, Math.min(1, weight));
  return `#${toHex2(ca[0] * w + cb[0] * (1 - w))}${toHex2(ca[1] * w + cb[1] * (1 - w))}${toHex2(ca[2] * w + cb[2] * (1 - w))}`;
}

export function deriveBrandStyle(accentInput: string, skinBg: string): BrandColorStyle | null {
  const accent = normalizeHex(accentInput);
  const rgb = hexToRgb(accent ?? '');
  if (!accent || !rgb) return null;
  const darkInk = '#1b1405';
  const lightInk = '#ffffff';
  const contrastInk = Math.max(contrastRatio(accent, darkInk), contrastRatio(accent, lightInk));
  const accentInk = contrastRatio(accent, darkInk) >= contrastRatio(accent, lightInk) ? darkInk : lightInk;
  const contrastBg = contrastRatio(accent, skinBg);
  return {
    accent,
    accentStrong: mixHex(accent, '#000000', 0.82),
    accentSoft: `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.16)`,
    accentInk,
    contrastInk,
    contrastBg,
    lowContrast: contrastInk < 4.5 || contrastBg < 3,
  };
}

/** CSS override for the selected skin; higher specificity than the bundled tokens. */
export function customThemeCss(theme: string, style: BrandColorStyle): string {
  const safeTheme = theme.replace(/[^a-z0-9-]/gi, '');
  return (
    `:root[data-theme="${safeTheme}"]:root{` +
    `--accent:${style.accent};` +
    `--accent-strong:${style.accentStrong};` +
    `--accent-soft:${style.accentSoft};` +
    `--accent-ink:${style.accentInk};` +
    `}`
  );
}

export const ALLOWED_LOGO_PREFIX = /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
export const MAX_LOGO_LENGTH = 300_000;

export function isAllowedLogoDataUrl(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_LOGO_LENGTH && ALLOWED_LOGO_PREFIX.test(value);
}