import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootWordCross, type GameWordCrossOptions } from './boot';
import { SHELL_WORD_CROSS } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameWordCrossOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_WORD_CROSS;
try {
  bootWordCross({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}
