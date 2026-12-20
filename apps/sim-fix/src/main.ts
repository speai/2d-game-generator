import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootFix, type GameFixOptions } from './boot';
import { SHELL_FIX } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameFixOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_FIX;
try {
  bootFix({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}