import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootPhysicsScrew, type GamePhysicsScrewOptions } from './boot';
import { SHELL_PHYSICS_SCREW } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GamePhysicsScrewOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_PHYSICS_SCREW;
try {
  bootPhysicsScrew({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}