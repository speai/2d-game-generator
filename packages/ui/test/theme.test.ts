import { describe, expect, it } from 'vitest';
import { DARK_THEMES, THEME_BASE_COLORS, THEMES, resolveThemeColor } from '../src/index';

describe('theme chrome colors', () => {
  it('exposes a real background for every skin in the cycle', () => {
    for (const theme of THEMES) {
      expect(THEME_BASE_COLORS[theme]).toMatch(/^#[0-9a-f]{6}$/);
      expect(resolveThemeColor(theme)).toBe(THEME_BASE_COLORS[theme]);
    }
    expect(DARK_THEMES).toEqual(['noir', 'midnight', 'ember']);
  });

  it('prefers a brand override and ignores blank values', () => {
    expect(resolveThemeColor('noir', { noir: '#111111' })).toBe('#111111');
    expect(resolveThemeColor('midnight', { midnight: '  ' })).toBe(THEME_BASE_COLORS.midnight);
    expect(resolveThemeColor('ember', {})).toBe(THEME_BASE_COLORS.ember);
  });
});