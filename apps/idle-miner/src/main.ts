import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootMiner, type GameMinerOptions } from './boot';
import { SHELL_MINER } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameMinerOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_MINER;
try {
  bootMiner({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}
