import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootCook, type GameCookOptions } from './boot';
import { SHELL_COOK } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameCookOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_COOK;
try {
  bootCook({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}