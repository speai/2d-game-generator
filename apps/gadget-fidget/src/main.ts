import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootFidget, type GameFidgetOptions } from './boot';
import { SHELL_FIDGET } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameFidgetOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_FIDGET;
try {
  bootFidget({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}