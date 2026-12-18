import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { boot2248, type Game2248Options } from './boot';
import { SHELL_2248 } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: Game2248Options }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_2248;
try {
  boot2248({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}