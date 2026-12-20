import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootTangram, type GameTangramOptions } from './boot';
import { SHELL_TANGRAM } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameTangramOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_TANGRAM;
try {
  bootTangram({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}