import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootSokoban, type GameSokobanOptions } from './boot';
import { SHELL_SOKOBAN } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameSokobanOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_SOKOBAN;
try {
  bootSokoban({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}