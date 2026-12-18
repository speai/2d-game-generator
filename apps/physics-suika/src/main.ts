import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootSuika, type GameSuikaOptions } from './boot';
import { SHELL_SUIKA } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameSuikaOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_SUIKA;
try {
  bootSuika({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}