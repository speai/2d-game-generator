import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { boot2048, type Game2048Options } from './boot';

/**
 * Standalone 2048 demo app. Brand text/colors live in game.config.json
 * (or `npm run rebrand`). The same boot code powers the generator's exported
 * single-file game via runtime.ts.
 */
const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: Game2048Options }).game;

void boot2048({ brand, game }).catch((error: unknown) => {
  console.error('[game] failed to boot', error);
});