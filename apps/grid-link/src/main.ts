import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootLink, type GameLinkOptions } from './boot';
import { SHELL_LINK } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameLinkOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_LINK;
try {
  bootLink({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}