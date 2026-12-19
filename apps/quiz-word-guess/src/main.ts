import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootWordGuess, type GameWordGuessOptions } from './boot';
import { SHELL_WORDGUESS } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameWordGuessOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_WORDGUESS;
try {
  bootWordGuess({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}