import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootSimon, type GameSimonOptions } from './boot';
import { SHELL_SIMON } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameSimonOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_SIMON;
try {
  bootSimon({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}