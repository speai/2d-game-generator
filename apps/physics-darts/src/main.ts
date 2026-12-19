import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootDarts, type GameDartsOptions } from './boot';
import { SHELL_DARTS } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameDartsOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_DARTS;
try {
  bootDarts({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}