import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootGravity, type GameGravityOptions } from './boot';
import { SHELL_GRAVITY } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameGravityOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_GRAVITY;
try {
  bootGravity({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}