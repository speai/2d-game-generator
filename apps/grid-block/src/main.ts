import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootBlock, type GameBlockOptions } from './boot';
import { SHELL_BLOCK } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameBlockOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_BLOCK;
try {
  bootBlock({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}