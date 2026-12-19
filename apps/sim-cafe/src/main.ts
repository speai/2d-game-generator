import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootCafe, type GameCafeOptions } from './boot';
import { SHELL_CAFE } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameCafeOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_CAFE;
try {
  bootCafe({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}