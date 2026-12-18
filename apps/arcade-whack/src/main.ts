import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootWhack, type GameWhackOptions } from './boot';

/**
 * Standalone whack-a-mole template. Brand text/colors live in game.config.json.
 * The same boot code powers the generator's exported single-file game via runtime.ts.
 */
const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameWhackOptions }).game;

try {
  bootWhack({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}