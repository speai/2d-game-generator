import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootRoguelikeArcher , type GameRoguelikeArcherOptions } from './boot';
import { SHELL_ROGUELIKE_ARCHER } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameRoguelikeArcherOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_ROGUELIKE_ARCHER;
try {
  bootRoguelikeArcher({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}