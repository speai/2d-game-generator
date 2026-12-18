import { defineConfig, type Plugin } from 'vite';
import brand from './game.config.json';

/**
 * Injects the white-label brand config (game.config.json) into index.html so the
 * first paint already shows the right name, title, theme and theme-color.
 * Runtime code reads the same config for save slots and theme switching.
 */
function brandHtml(): Plugin {
  return {
    name: 'brand-html',
    transformIndexHtml(html: string): string {
      const themeColors = brand.themeColors as Record<string, string>;
      const themeColor = themeColors[brand.defaultTheme] ?? '#ffffff';
      return html
        .replaceAll('%BRAND_NAME%', brand.name)
        .replaceAll('%BRAND_TAGLINE%', brand.tagline)
        .replaceAll('%BRAND_DESCRIPTION%', brand.description)
        .replaceAll('%BRAND_DEFAULT_THEME%', brand.defaultTheme)
        .replaceAll('%BRAND_THEME_COLOR%', themeColor);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [brandHtml()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1600,
  },
});