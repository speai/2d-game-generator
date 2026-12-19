import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootLaser, type GameLaserOptions } from './boot';
import { SHELL_LASER } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameLaserOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_LASER;
try {
  bootLaser({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}