import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootScratch, type GameScratchOptions } from './boot';
import { SHELL_SCRATCH } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameScratchOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_SCRATCH;
try {
  bootScratch({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}