import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootColumns, type GameColumnsOptions } from './boot';
import { SHELL_COLUMNS } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameColumnsOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_COLUMNS;
try {
  bootColumns({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}