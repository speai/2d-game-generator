import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootDots, type GameDotsOptions } from './boot';
import { SHELL_DOTS } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameDotsOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_DOTS;
try {
  bootDots({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}