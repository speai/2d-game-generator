import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootMines, type GameMinesOptions } from './boot';
import { SHELL_MINES } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameMinesOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_MINES;
try {
  bootMines({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}