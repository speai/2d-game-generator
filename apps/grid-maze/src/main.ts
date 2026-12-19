import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootMaze, type GameMazeOptions } from './boot';
import { SHELL_MAZE } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameMazeOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_MAZE;
try {
  bootMaze({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}
