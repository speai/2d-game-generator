import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootSkip, type GameSkipOptions } from './boot';
import { SHELL_SKIP } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameSkipOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_SKIP;
try {
  bootSkip({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}