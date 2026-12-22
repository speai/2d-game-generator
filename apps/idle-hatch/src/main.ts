import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootIdleHatch, type GameIdleHatchOptions } from './boot';
import { SHELL_IDLE_HATCH } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameIdleHatchOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_IDLE_HATCH;
try {
  bootIdleHatch({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}