import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootRunner, type GameRunnerOptions } from './boot';
import { SHELL_RUNNER } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameRunnerOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_RUNNER;
try {
  bootRunner({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}