import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootCards24, type GameCards24Options } from './boot';
import { SHELL_CARDS_24 } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameCards24Options }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_CARDS_24;
try {
  bootCards24({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}