import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootMemory, type GameMemoryOptions } from './boot';
import { SHELL_MEMORY } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameMemoryOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_MEMORY;
try {
  bootMemory({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}