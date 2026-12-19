import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootFishing, type GameFishingOptions } from './boot';
import { SHELL_FISHING } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameFishingOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_FISHING;
try {
  bootFishing({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}