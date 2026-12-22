import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootBoardBingo, type GameBoardBingoOptions } from './boot';
import { SHELL_BOARD_BINGO } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameBoardBingoOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_BOARD_BINGO;
try {
  bootBoardBingo({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}