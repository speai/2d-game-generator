import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootGomoku, type GameGomokuOptions } from './boot';
import { SHELL_GOMOKU } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameGomokuOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_GOMOKU;
try {
  bootGomoku({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}