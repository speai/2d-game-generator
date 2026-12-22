import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootGridSort, type GameGridSortOptions } from './boot';
import { SHELL_GRID_SORT } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameGridSortOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_GRID_SORT;
try {
  bootGridSort({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}