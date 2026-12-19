import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootFlip, type GameFlipOptions } from './boot';
import { SHELL_FLIP } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameFlipOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_FLIP;
try {
  bootFlip({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}