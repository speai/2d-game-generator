import tokensCss from '../../../packages/ui/src/tokens.css?inline';
import uiCss from '../../../packages/ui/src/ui.css?inline';
import appCss from './style.css?inline';
import { bootShooter, type GameShooterOptions } from './boot';
import { SHELL_SHOOTER } from './shell';
import type { BrandConfig } from '@games/ui';
import type { ShooterDensity, ShooterDifficulty } from '@games/kernel-shooter';

interface RawRuntimeConfig {
  brand?: Partial<BrandConfig>;
  game?: Record<string, unknown>;
}

function readConfig(): { brand: BrandConfig; game: GameShooterOptions } {
  const host = window as unknown as { __GAME_CONFIG__?: RawRuntimeConfig };
  const raw = host.__GAME_CONFIG__;
  const b = raw?.brand ?? {};
  const id = typeof b.id === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(b.id) ? b.id : 'my-shooter';
  const brand: BrandConfig = {
    id,
    name: typeof b.name === 'string' && b.name.trim() ? b.name.trim().slice(0, 40) : '飞机射击',
    tagline: typeof b.tagline === 'string' ? b.tagline.slice(0, 80) : '',
    description: typeof b.description === 'string' ? b.description.slice(0, 200) : '',
    defaultTheme: typeof b.defaultTheme === 'string' ? b.defaultTheme : 'midnight',
    themeColors: b.themeColors && typeof b.themeColors === 'object' ? b.themeColors : {},
    storagePrefix: typeof b.storagePrefix === 'string' ? b.storagePrefix : 'games:',
  };
  const g = raw?.game ?? {};
  const difficulty: ShooterDifficulty | undefined =
    g.difficulty === 'easy' || g.difficulty === 'normal' || g.difficulty === 'hard' ? g.difficulty : undefined;
  const density: ShooterDensity | undefined =
    g.density === 'sparse' || g.density === 'normal' || g.density === 'dense' ? g.density : undefined;
  const powerups = typeof g.powerups === 'boolean' ? g.powerups : undefined;
  return { brand, game: { difficulty, density, powerups } };
}

function injectStyles(): void {
  const style = document.createElement('style');
  style.dataset.gameStyles = '';
  style.textContent = [tokensCss, uiCss, appCss].join('\n');
  document.head.appendChild(style);
}

function showFatal(error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  const root = document.getElementById('game-root') ?? document.body;
  root.innerHTML = '';
  const box = document.createElement('pre');
  box.style.cssText = 'margin:24px;white-space:pre-wrap;font:14px/1.6 system-ui,sans-serif;color:#b91c1c';
  box.textContent = `游戏启动失败：${message}`;
  root.appendChild(box);
}

function main(): void {
  try {
    const config = readConfig();
    injectStyles();
    const root = document.getElementById('game-root') ?? document.body;
    root.innerHTML = SHELL_SHOOTER;
    bootShooter(config);
  } catch (error) {
    console.error('[game] failed to boot', error);
    showFatal(error);
  }
}

main();