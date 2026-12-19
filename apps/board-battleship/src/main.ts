import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootBattleship, type GameBattleshipOptions } from './boot';
import { SHELL_BATTLESHIP } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameBattleshipOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_BATTLESHIP;
try {
  bootBattleship({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}
