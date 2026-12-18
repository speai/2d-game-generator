import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootPong, type GamePongOptions } from './boot';
import { SHELL_PONG } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GamePongOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_PONG;
try {
  bootPong({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}