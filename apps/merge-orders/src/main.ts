import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootOrders, type GameOrdersOptions } from './boot';
import { SHELL_ORDERS } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameOrdersOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_ORDERS;
try {
  bootOrders({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}