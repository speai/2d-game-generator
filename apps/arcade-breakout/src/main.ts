import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootBreakout, type GameBreakoutOptions } from './boot';
import { SHELL_BREAKOUT } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameBreakoutOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_BREAKOUT;
try {
  bootBreakout({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}