import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootSolitaire, type GameSolitaireOptions } from './boot';
import { SHELL_SOLITAIRE } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameSolitaireOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_SOLITAIRE;
try {
  bootSolitaire({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}