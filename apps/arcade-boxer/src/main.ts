import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootArcadeBoxer, type GameArcadeBoxerOptions } from './boot';
import { SHELL_ARCADE_BOXER } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameArcadeBoxerOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_ARCADE_BOXER;
try {
  bootArcadeBoxer({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}
