import { defineConfig, type Plugin } from 'vite';
import brand from './game.config.json';

/** Injects the white-label brand config into index.html (see demo-2048/vite.config.ts). */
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
  },
});