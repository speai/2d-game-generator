import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootDodge, type GameDodgeOptions } from './boot';
import { SHELL_DODGE } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameDodgeOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_DODGE;
try {
  bootDodge({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}