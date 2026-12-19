import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootBoxPush, type GameBoxPushOptions } from './boot';
import { SHELL_BOXPUSH } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameBoxPushOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_BOXPUSH;
try {
  bootBoxPush({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}