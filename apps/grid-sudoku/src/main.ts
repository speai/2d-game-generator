import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootSudoku, type GameSudokuOptions } from './boot';
import { SHELL_SUDOKU } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameSudokuOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_SUDOKU;
try {
  bootSudoku({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}