import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootSlice, type GameSliceOptions } from './boot';
import { SHELL_SLICE } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameSliceOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_SLICE;
try {
  bootSlice({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}