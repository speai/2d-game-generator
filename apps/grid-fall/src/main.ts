import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootFall, type GameFallOptions } from './boot';
import { SHELL_FALL } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameFallOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_FALL;
try {
  bootFall({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}