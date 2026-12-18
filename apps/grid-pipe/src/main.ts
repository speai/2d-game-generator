import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootPipe, type GamePipeOptions } from './boot';
import { SHELL_PIPE } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GamePipeOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_PIPE;
try {
  bootPipe({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}