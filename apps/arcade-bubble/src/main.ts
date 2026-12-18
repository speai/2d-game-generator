import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootBubble, type GameBubbleOptions } from './boot';
import { SHELL_BUBBLE } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameBubbleOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_BUBBLE;
try {
  bootBubble({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}