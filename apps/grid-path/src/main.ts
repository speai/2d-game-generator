import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootPath, type GamePathOptions } from './boot';
import { SHELL_PATH } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GamePathOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_PATH;
try {
  bootPath({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}