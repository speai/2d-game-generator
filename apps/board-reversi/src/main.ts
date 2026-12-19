import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootReversi, type GameReversiOptions } from './boot';
import { SHELL_REVERSI } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameReversiOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_REVERSI;
try {
  bootReversi({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}
