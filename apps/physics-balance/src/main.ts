import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootPhysicsBalance, type GamePhysicsBalanceOptions } from './boot';
import { SHELL_PHYSICS_BALANCE } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GamePhysicsBalanceOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_PHYSICS_BALANCE;
try {
  bootPhysicsBalance({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}