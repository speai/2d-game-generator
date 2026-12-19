import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootStack, type GameStackOptions } from './boot';
import { SHELL_STACK } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameStackOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_STACK;
try {
  bootStack({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}