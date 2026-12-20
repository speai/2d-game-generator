import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootColor, type GameColorOptions } from './boot';
import { SHELL_COLOR } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameColorOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_COLOR;
try {
  bootColor({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}