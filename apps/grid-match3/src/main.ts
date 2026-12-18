import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootMatch3, type GameMatch3Options } from './boot';
import { SHELL_MATCH3 } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameMatch3Options }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_MATCH3;
try {
  bootMatch3({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}