import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootDice, type GameDiceOptions } from './boot';
import { SHELL_DICE } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameDiceOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_DICE;
try {
  bootDice({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}