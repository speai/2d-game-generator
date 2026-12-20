import tokensCss from '../../../packages/ui/src/tokens.css?inline';
import uiCss from '../../../packages/ui/src/ui.css?inline';
import appCss from './style.css?inline';
import { bootOrders, type GameOrdersOptions } from './boot';
import { SHELL_ORDERS } from './shell';
import type { BrandConfig } from '@games/ui';
import type { MergeOrdersCount, MergeOrdersSize } from '@games/kernel-merge-orders';

interface RawRuntimeConfig {
  brand?: Partial<BrandConfig>;
  game?: Record<string, unknown>;
}

function readConfig(): { brand: BrandConfig; game: GameOrdersOptions } {
  const host = window as unknown as { __GAME_CONFIG__?: RawRuntimeConfig };
  const raw = host.__GAME_CONFIG__;
  const b = raw?.brand ?? {};
  const id = typeof b.id === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(b.id) ? b.id : 'my-merge-orders';
  const brand: BrandConfig = {
    id,
    name: typeof b.name === 'string' && b.name.trim() ? b.name.trim().slice(0, 40) : '合成订单',
    tagline: typeof b.tagline === 'string' ? b.tagline.slice(0, 80) : '',
    description: typeof b.description === 'string' ? b.description.slice(0, 200) : '',
    defaultTheme: typeof b.defaultTheme === 'string' ? b.defaultTheme : 'cream',
    themeColors: b.themeColors && typeof b.themeColors === 'object' ? b.themeColors : {},
    storagePrefix: typeof b.storagePrefix === 'string' ? b.storagePrefix : 'games:',
  };
  const g = raw?.game ?? {};
  const on = typeof g.orders === 'number' ? g.orders : Number(g.orders);
  const orders: MergeOrdersCount | undefined = on === 3 || on === 4 || on === 5 ? on : undefined;
  const bn = typeof g.board === 'number' ? g.board : Number(g.board);
  const board: MergeOrdersSize | undefined = bn === 4 || bn === 5 ? bn : undefined;
  return { brand, game: { orders, board } };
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
    root.innerHTML = SHELL_ORDERS;
    bootOrders(config);
  } catch (error) {
    console.error('[game] failed to boot', error);
    showFatal(error);
  }
}

main();