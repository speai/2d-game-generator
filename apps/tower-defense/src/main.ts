import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootTower, type GameTowerOptions } from './boot';
import { SHELL_TOWER } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameTowerOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_TOWER;
try {
  bootTower({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}
