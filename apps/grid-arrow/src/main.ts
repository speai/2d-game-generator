import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootArrow, type GameArrowOptions } from './boot';
import { SHELL_ARROW } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameArrowOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_ARROW;
try {
  bootArrow({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}