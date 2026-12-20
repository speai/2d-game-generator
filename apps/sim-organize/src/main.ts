import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootOrganize, type GameOrganizeOptions } from './boot';
import { SHELL_ORGANIZE } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameOrganizeOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_ORGANIZE;
try {
  bootOrganize({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}