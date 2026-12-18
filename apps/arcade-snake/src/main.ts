import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootSnake, type GameSnakeOptions } from './boot';
import { SHELL_SNAKE } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameSnakeOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_SNAKE;
try {
  bootSnake({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}