import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootMergeRush, type GameMergeRushOptions } from './boot';
import { SHELL_MERGE_RUSH } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameMergeRushOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_MERGE_RUSH;
try {
  bootMergeRush({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}