import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootTowerMaze , type GameTowerMazeOptions } from './boot';
import { SHELL_TOWER_MAZE } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameTowerMazeOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_TOWER_MAZE;
try {
  bootTowerMaze({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}