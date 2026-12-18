import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootWordle, type GameWordleOptions } from './boot';
import { SHELL_WORDLE } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameWordleOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_WORDLE;
try {
  bootWordle({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}