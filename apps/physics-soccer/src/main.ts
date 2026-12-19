import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootSoccer, type GameSoccerOptions } from './boot';
import { SHELL_SOCCER } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameSoccerOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_SOCCER;
try {
  bootSoccer({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}