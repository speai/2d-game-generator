import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootIdle, type GameIdleOptions } from './boot';
import { SHELL_IDLE } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameIdleOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_IDLE;
try {
  bootIdle({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}