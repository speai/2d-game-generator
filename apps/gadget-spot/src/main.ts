import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootSpot, type GameSpotOptions } from './boot';
import { SHELL_SPOT } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameSpotOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_SPOT;
try {
  bootSpot({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}