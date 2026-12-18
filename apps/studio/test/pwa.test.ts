import { describe, expect, it } from 'vitest';
import type { BrandConfig } from '@games/ui';
import { composeGameHtml, type RuntimeConfig, type SkinLook } from '../src/compose';
import { buildManifest, buildPwaFiles, buildPwaZip, buildServiceWorker, composePwaHtml, type PwaIcon } from '../src/pwa';
import { buildZip, crc32, readStoredZip, type ZipFile } from '../src/zip';

const brand: BrandConfig = {
  id: 'gomoku-demo-x1',
  name: '分享测试棋',
  tagline: '五子棋',
  description: '13 路五子棋，三档 AI',
  defaultTheme: 'ember',
  themeColors: { cream: '#faf8ef', ember: '#1f1512' },
  storagePrefix: 'games:',
};

const config: RuntimeConfig = { brand, game: { size: 13, ai: 'hard', first: 'ai' } };
const look: SkinLook = { bg: '#1f1512', accent: '#ff9f43', ink: '#2a1305', dark: true };
const icons: PwaIcon[] = [
  { size: 192, png: new Uint8Array([1, 2, 3, 4]) },
  { size: 512, png: new Uint8Array([5, 6, 7, 8, 9]) },
];
const runtimeJs = 'console.log("</script>");';

const decode = (bytes: Uint8Array): string => new TextDecoder().decode(bytes);

describe('zip writer', () => {
  it('crc32 matches the standard check vector', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });

  it('round-trips multiple files (UTF-8 names + binary payloads)', () => {
    const files: ZipFile[] = [
      { name: 'index.html', data: new TextEncoder().encode('<h1>你好</h1>') },
      { name: 'icon-192.png', data: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 255]) },
    ];
    const zip = buildZip(files, new Date(2026, 11, 18, 10, 30, 0));
    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    expect(view.getUint32(zip.length - 22, true)).toBe(0x06054b50);
    const back = readStoredZip(zip);
    expect(back.map((f) => f.name)).toEqual(['index.html', 'icon-192.png']);
    expect(decode(back[0]!.data)).toBe('<h1>你好</h1>');
    expect(Array.from(back[1]!.data)).toEqual([0x89, 0x50, 0x4e, 0x47, 0, 255]);
  });

  it('empty archive is valid and readStoredZip returns []', () => {
    const zip = buildZip([], new Date(2026, 0, 1));
    expect(zip.length).toBe(22);
    expect(readStoredZip(zip)).toEqual([]);
  });
});

describe('PWA kit', () => {
  it('manifest carries brand, standalone any-orientation, theme color and icons', () => {
    const manifest = JSON.parse(buildManifest(config, look, icons));
    expect(manifest.name).toBe('分享测试棋');
    expect(manifest.short_name).toBe('分享测试棋');
    expect(manifest.description).toBe('13 路五子棋，三档 AI');
    expect(manifest.start_url).toBe('./index.html');
    expect(manifest.scope).toBe('./');
    expect(manifest.display).toBe('standalone');
    expect(manifest.orientation).toBe('any');
    expect(manifest.background_color).toBe('#1f1512');
    expect(manifest.theme_color).toBe('#1f1512');
    expect(manifest.icons).toEqual([
      { src: './icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
      { src: './icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
    ]);
  });

  it('manifest falls back to look.bg when the theme color is missing', () => {
    const manifest = JSON.parse(buildManifest({ ...config, brand: { ...brand, themeColors: {} } }, look, icons));
    expect(manifest.theme_color).toBe('#1f1512');
  });

  it('service worker precaches the kit and handles fetch with cache-first fallback', () => {
    const sw = buildServiceWorker('Gomoku Demo X1');
    expect(sw).toContain('const CACHE = "game-gomokudemox1-v1";');
    expect(sw).toContain("'./index.html'");
    expect(sw).toContain("'./manifest.webmanifest'");
    expect(sw).toContain("'./icon-192.png'");
    expect(sw).toContain("'./icon-512.png'");
    expect(sw).toContain("addEventListener('install'");
    expect(sw).toContain("addEventListener('activate'");
    expect(sw).toContain("addEventListener('fetch'");
    expect(sw).toContain('caches.match(request)');
    expect(sw).toContain('OFFLINE_HTML');
    expect(sw).toContain('request.mode === \'navigate\'');
    expect(sw).toContain('重新加载');
    expect(buildServiceWorker('!!!')).toContain('const CACHE = "game-game-v1";');
  });

  it('composeGameHtml stays single-file by default and adds PWA hooks on request', () => {
    const plain = composeGameHtml(config, runtimeJs, look);
    expect(plain).not.toContain('rel="manifest"');
    expect(plain).not.toContain('apple-touch-icon');
    expect(plain).not.toContain('serviceWorker');
    expect(plain).toContain('viewport-fit=cover');
    expect(plain).toContain('name="mobile-web-app-capable"');
    expect(plain).toContain('name="format-detection"');
    expect(plain.match(/<script>/g)?.length).toBe(2);

    const pwa = composeGameHtml(config, runtimeJs, look, { pwa: true });
    expect(pwa).toContain('<link rel="manifest" href="./manifest.webmanifest" />');
    expect(pwa).toContain('<link rel="apple-touch-icon" href="./icon-192.png" />');
    expect(pwa).toContain("navigator.serviceWorker.register('./sw.js')");
    expect(pwa).toContain('beforeinstallprompt');
    expect(pwa).toContain('安装到桌面 · 离线可玩');
    expect(pwa).toContain('添加到主屏幕');
    expect(pwa).toContain("addEventListener('offline',syncOffline)");
    expect(pwa).toContain('离线模式 · 已缓存内容仍可游玩');
    expect(pwa).toContain('window.__GAME_CONFIG__=');
    expect(pwa).toContain('"ai":"hard"');
    expect(pwa).toContain('console.log("<\\/script>")');
    expect(pwa.split('<script').length - 1).toBe(3);
    expect(pwa).not.toMatch(/<script[^>]+src=/);
    expect(composePwaHtml(config, runtimeJs, look)).toBe(pwa);
  });

  it('buildPwaFiles lists the six kit files and preserves icon bytes', () => {
    const files = buildPwaFiles(config, runtimeJs, look, icons);
    expect(files.map((f) => f.name)).toEqual([
      'index.html',
      'manifest.webmanifest',
      'sw.js',
      'icon-192.png',
      'icon-512.png',
      'README.txt',
    ]);
    expect(decode(files[0]!.data)).toBe(composePwaHtml(config, runtimeJs, look));
    expect(JSON.parse(decode(files[1]!.data)).display).toBe('standalone');
    expect(decode(files[2]!.data)).toContain('game-gomoku-demo-x1-v1');
    expect(Array.from(files[3]!.data)).toEqual([1, 2, 3, 4]);
    expect(Array.from(files[4]!.data)).toEqual([5, 6, 7, 8, 9]);
    expect(decode(files[5]!.data)).toContain('Service Worker');
  });

  it('buildPwaZip is a readable zip containing the kit', () => {
    const zip = buildPwaZip(config, runtimeJs, look, icons, new Date(2026, 11, 18));
    const entries = readStoredZip(zip);
    expect(entries.map((e) => e.name)).toEqual([
      'index.html',
      'manifest.webmanifest',
      'sw.js',
      'icon-192.png',
      'icon-512.png',
      'README.txt',
    ]);
    expect(entries.every((e) => e.data.length > 0)).toBe(true);
  });
});