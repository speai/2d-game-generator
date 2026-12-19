import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootPool, type GamePoolOptions } from './boot';
import { SHELL_POOL } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GamePoolOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_POOL;
try {
  bootPool({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}