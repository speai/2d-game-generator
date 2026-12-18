import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootHoop, type GameHoopOptions } from './boot';
import { SHELL_HOOP } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameHoopOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_HOOP;
try {
  bootHoop({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}