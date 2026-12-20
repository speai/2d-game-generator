import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootGlider, type GameGliderOptions } from './boot';
import { SHELL_GLIDER } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameGliderOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_GLIDER;
try {
  bootGlider({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}