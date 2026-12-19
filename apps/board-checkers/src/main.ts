import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootCheckers, type GameCheckersOptions } from './boot';
import { SHELL_CHECKERS } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameCheckersOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_CHECKERS;
try {
  bootCheckers({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}