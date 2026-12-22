import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootKidsMath, type GameKidsMathOptions } from './boot';
import { SHELL_KIDS_MATH } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameKidsMathOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_KIDS_MATH;
try {
  bootKidsMath({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}