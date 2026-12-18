import { describe, expect, it } from 'vitest';
import {
  contrastRatio,
  customThemeCss,
  deriveBrandStyle,
  isAllowedLogoDataUrl,
  mixHex,
  normalizeHex,
  relativeLuminance,
} from '../src/brand';
import { composeGameHtml, type RuntimeConfig, type SkinLook } from '../src/compose';

describe('brand color helpers', () => {
  it('normalizes 3/6 digit hex and rejects invalid values', () => {
    expect(normalizeHex('#abc')).toBe('#aabbcc');
    expect(normalizeHex('FF8800')).toBe('#ff8800');
    expect(normalizeHex(' #12AbEf ')).toBe('#12abef');
    expect(normalizeHex('#12345')).toBeNull();
    expect(normalizeHex('red')).toBeNull();
    expect(normalizeHex('#gggggg')).toBeNull();
  });

  it('computes WCAG contrast and luminance', () => {
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 3);
    expect(relativeLuminance('#000000')).toBeCloseTo(0, 3);
    expect(contrastRatio('#000000', '#ffffff')).toBe(21);
    expect(contrastRatio('#ffffff', '#ffffff')).toBe(1);
  });

  it('mixes colors by weight', () => {
    expect(mixHex('#ffffff', '#000000', 0.5)).toBe('#808080');
    expect(mixHex('#ffffff', '#000000', 1)).toBe('#ffffff');
    expect(mixHex('#ffffff', '#000000', 0)).toBe('#000000');
  });

  it('derives accent variables and picks a readable ink', () => {
    const dark = deriveBrandStyle('#0f172a', '#faf8ef');
    expect(dark).not.toBeNull();
    expect(dark?.accent).toBe('#0f172a');
    expect(dark?.accentInk).toBe('#ffffff');
    expect(dark?.accentStrong).not.toBe(dark?.accent);
    expect(dark?.accentSoft).toBe('rgba(15, 23, 42, 0.16)');
    expect(dark?.contrastInk).toBeGreaterThan(4.5);
    expect(dark?.contrastBg).toBeGreaterThan(3);
    expect(dark?.lowContrast).toBe(false);

    const light = deriveBrandStyle('#fde047', '#faf8ef');
    expect(light?.accentInk).toBe('#1b1405');
  });

  it('flags low contrast for a near-background accent', () => {
    const faint = deriveBrandStyle('#fefefe', '#faf8ef');
    expect(faint?.lowContrast).toBe(true);
    expect(deriveBrandStyle('not-a-color', '#fff')).toBeNull();
  });

  it('builds a higher-specificity CSS override scoped to the selected skin', () => {
    const style = deriveBrandStyle('#2563eb', '#faf8ef');
    if (!style) throw new Error('expected style');
    const css = customThemeCss('cream', style);
    expect(css).toContain(':root[data-theme="cream"]:root{');
    expect(css).toContain('--accent:#2563eb;');
    expect(css).toContain(`--accent-ink:${style.accentInk};`);
    expect(customThemeCss('bad"theme', style)).not.toContain('bad"theme');
  });

  it('validates local-only logo data URLs', () => {
    expect(isAllowedLogoDataUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isAllowedLogoDataUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(true);
    expect(isAllowedLogoDataUrl('https://example.com/logo.png')).toBe(false);
    expect(isAllowedLogoDataUrl('data:image/gif;base64,R0lGOD')).toBe(false);
    expect(isAllowedLogoDataUrl('data:image/png;base64,')).toBe(false);
    expect(isAllowedLogoDataUrl(null)).toBe(false);
  });
});

const brand = {
  id: 'accent-test',
  name: '主色测试',
  tagline: '副标题',
  description: '描述',
  defaultTheme: 'cream',
  themeColors: { cream: '#faf8ef' },
  storagePrefix: 'games:',
};
const config: RuntimeConfig = { brand, game: { size: 4 } };
const baseLook: SkinLook = { bg: '#faf8ef', accent: '#f5a623', ink: '#1b1405', dark: false };

describe('composeGameHtml with Studio 2.0 brand extras', () => {
  it('injects custom accent CSS only when a custom accent is active', () => {
    const style = deriveBrandStyle('#2563eb', '#faf8ef');
    if (!style) throw new Error('expected style');
    const html = composeGameHtml(config, '/*runtime*/', {
      ...baseLook,
      accent: style.accent,
      ink: style.accentInk,
      accentStrong: style.accentStrong,
      accentSoft: style.accentSoft,
      customAccent: true,
    });
    expect(html).toContain('<style id="studio-brand-accent">');
    expect(html).toContain('--accent:#2563eb;');
    const plain = composeGameHtml(config, '/*runtime*/', baseLook);
    expect(plain).not.toContain('studio-brand-accent');
  });

  it('uses an uploaded local logo as favicon but falls back to generated SVG', () => {
    const logo = 'data:image/png;base64,iVBORw0KGgo=';
    const html = composeGameHtml({ ...config, logoDataUrl: logo }, '/*runtime*/', baseLook);
    expect(html).toContain('rel="icon" type="image/png"');
    expect(html).toContain(logo);
    const fallback = composeGameHtml({ ...config, logoDataUrl: 'javascript:alert(1)' }, '/*runtime*/', baseLook);
    expect(fallback).toContain('rel="icon" type="image/svg+xml"');
    expect(fallback).not.toContain('javascript:');
  });
});