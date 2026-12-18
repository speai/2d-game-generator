import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootShooter, type GameShooterOptions } from './boot';
import { SHELL_SHOOTER } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameShooterOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_SHOOTER;
try {
  bootShooter({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}