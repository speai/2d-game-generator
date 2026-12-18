import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootCards, type GameCardsOptions } from './boot';
import { SHELL_CARDS } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameCardsOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_CARDS;
try {
  bootCards({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}
