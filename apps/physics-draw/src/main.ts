import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootPhysicsDraw, type GamePhysicsDrawOptions } from './boot';
import { SHELL_PHYSICS_DRAW } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GamePhysicsDrawOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_PHYSICS_DRAW;
try {
  bootPhysicsDraw({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}