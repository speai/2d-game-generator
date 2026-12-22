import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootIdlePet, type GameIdlePetOptions } from './boot';
import { SHELL_IDLE_PET } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameIdlePetOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_IDLE_PET;
try {
  bootIdlePet({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}