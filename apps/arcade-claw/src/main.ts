import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootArcadeClaw, type GameArcadeClawOptions } from './boot';
import { SHELL_ARCADE_CLAW } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameArcadeClawOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_ARCADE_CLAW;
try {
  bootArcadeClaw({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}
