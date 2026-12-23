import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootArcadeRacer, type GameArcadeRacerOptions } from './boot';
import { SHELL_ARCADE_RACER } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameArcadeRacerOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_ARCADE_RACER;
try {
  bootArcadeRacer({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}
