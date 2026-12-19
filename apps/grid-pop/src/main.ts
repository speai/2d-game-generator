import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootPop, type GamePopOptions } from './boot';
import { SHELL_POP } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GamePopOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_POP;
try {
  bootPop({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}