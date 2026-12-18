import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootNonogram, type GameNonogramOptions } from './boot';
import { SHELL_NONOGRAM } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameNonogramOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_NONOGRAM;
try {
  bootNonogram({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}