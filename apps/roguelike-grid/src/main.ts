import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootDungeon, type GameDungeonOptions } from './boot';
import { SHELL_DUNGEON } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameDungeonOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_DUNGEON;
try {
  bootDungeon({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}
