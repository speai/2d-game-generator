import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootHidden, type GameHiddenOptions } from './boot';
import { SHELL_HIDDEN } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameHiddenOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_HIDDEN;
try {
  bootHidden({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}
