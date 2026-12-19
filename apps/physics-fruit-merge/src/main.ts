import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootFruitMerge, type GameFruitMergeOptions } from './boot';
import { SHELL_FRUITMERGE } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameFruitMergeOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_FRUITMERGE;
try {
  bootFruitMerge({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}