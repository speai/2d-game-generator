import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootGolf, type GameGolfOptions } from './boot';
import { SHELL_GOLF } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameGolfOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_GOLF;
try {
  bootGolf({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}