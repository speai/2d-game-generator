import type { BrandConfig } from '@games/ui';
import { customThemeCss, isAllowedLogoDataUrl } from './brand';

/** The object written into window.__GAME_CONFIG__ of a generated game. */
export interface RuntimeConfig {
  brand: BrandConfig;
  game: Record<string, unknown>;
  /** Optional local-only uploaded logo (data URL); used as favicon in single-file exports. */
  logoDataUrl?: string | null;
  /** Document language for the exported HTML (Studio 2.0 basic bilingual export). Defaults to zh-CN. */
  htmlLang?: 'zh-CN' | 'en';
}

export interface SkinLook {
  bg: string;
  accent: string;
  ink: string;
  dark: boolean;
  /** Present when the user picked a custom brand accent (Studio 2.0). */
  accentStrong?: string;
  accentSoft?: string;
  customAccent?: boolean;
}

export interface ComposeOptions {
  /** When true, link ./manifest.webmanifest and register ./sw.js (PWA kit mode). */
  pwa?: boolean;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** JSON safe to embed inside an inline <script> (no `</script>` or raw line separators). */
function safeJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/** Rounded-square favicon with the first character of the game name on the skin accent. */
export function buildFaviconSvg(name: string, look: Pick<SkinLook, 'accent' | 'ink'>): string {
  const glyph = escapeHtml((Array.from(name.trim())[0] ?? 'G').toUpperCase());
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
    `<rect width="64" height="64" rx="15" fill="${look.accent}"/>` +
    `<text x="32" y="34" text-anchor="middle" dominant-baseline="central" ` +
    `font-family="system-ui,-apple-system,'PingFang SC','Microsoft YaHei',sans-serif" ` +
    `font-size="34" font-weight="800" fill="${look.ink}">${glyph}</text>` +
    `</svg>`
  );
}

/**
 * Assembles a finished single-file game: HTML shell + inline brand/game config +
 * inlined template runtime (IIFE JS with CSS baked in). No external requests —
 * double-click the file or upload it to any static host.
 */
export function composeGameHtml(config: RuntimeConfig, runtimeJs: string, look: SkinLook, options: ComposeOptions = {}): string {
  const brand = config.brand;
  const safeConfig: RuntimeConfig = isAllowedLogoDataUrl(config.logoDataUrl)
    ? config
    : { brand: config.brand, game: config.game, ...(config.htmlLang ? { htmlLang: config.htmlLang } : {}) };
  const docLang = safeConfig.htmlLang === 'en' ? 'en' : 'zh-CN';
  const theme = brand.defaultTheme;
  const themeColor = brand.themeColors[theme] ?? look.bg;
  const title = brand.tagline ? `${brand.name} · ${brand.tagline}` : brand.name;
  const description = brand.description ?? '';
  const favicon = isAllowedLogoDataUrl(config.logoDataUrl)
    ? config.logoDataUrl
    : `data:image/svg+xml,${encodeURIComponent(buildFaviconSvg(brand.name, look))}`;
  const customCss =
    look.customAccent && look.accentStrong && look.accentSoft
      ? customThemeCss(theme, {
          accent: look.accent,
          accentStrong: look.accentStrong,
          accentSoft: look.accentSoft,
          accentInk: look.ink,
          contrastInk: 0,
          contrastBg: 0,
          lowContrast: false,
        })
      : '';
  const runtime = runtimeJs.replace(/<\/script/gi, '<\\/script');
  const pwaHead = options.pwa
    ? `    <link rel="manifest" href="./manifest.webmanifest" />\n    <link rel="apple-touch-icon" href="./icon-192.png" />\n`
    : '';
  const pwaScript = options.pwa
    ? `    <script>(function(){if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){window.addEventListener('load',function(){var reloaded=false;navigator.serviceWorker.addEventListener('controllerchange',function(){if(reloaded)return;reloaded=true;location.reload();});navigator.serviceWorker.register('./sw.js').then(function(reg){function bar(worker){if(!worker)return;var btn=document.createElement('button');btn.type='button';btn.textContent='有新版本，点击更新';btn.style.cssText='position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:99999;padding:10px 16px;border-radius:999px;border:0;background:#111;color:#fff;font:600 13px/1.2 system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.3)';btn.addEventListener('click',function(){btn.remove();worker.postMessage({type:'SKIP_WAITING'});});document.body.appendChild(btn);}if(reg.waiting)bar(reg.waiting);reg.addEventListener('updatefound',function(){var w=reg.installing;if(!w)return;w.addEventListener('statechange',function(){if(w.state==='installed'&&navigator.serviceWorker.controller)bar(w);});});}).catch(function(){});});}})();</script>\n`
    : '';

  return `<!doctype html>
<html lang="${docLang}" data-theme="${escapeHtml(theme)}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover, user-scalable=no" />
    <meta name="theme-color" content="${escapeHtml(themeColor)}" />
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="${look.dark ? 'black-translucent' : 'default'}" />
    <meta name="apple-mobile-web-app-title" content="${escapeHtml(brand.name)}" />
    <meta name="format-detection" content="telephone=no, email=no, address=no, date=no" />
    <link rel="icon" type="${isAllowedLogoDataUrl(config.logoDataUrl) ? favicon.slice(5, favicon.indexOf(';')) : 'image/svg+xml'}" href="${escapeHtml(favicon)}" />
${customCss ? `    <style id="studio-brand-accent">${customCss}</style>\n` : ''}${pwaHead}    <title>${escapeHtml(title)}</title>
  </head>
  <body>
    <div id="game-root"></div>
    <script>window.__GAME_CONFIG__=${safeJson(safeConfig)};</script>
    <script>${runtime}</script>
${pwaScript}  </body>
</html>
`;
}