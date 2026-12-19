import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootPeg, type GamePegOptions } from './boot';
import { SHELL_PEG } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GamePegOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_PEG;
try {
  bootPeg({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}
