import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootStoryChat, type GameStoryChatOptions } from './boot';
import { SHELL_STORY_CHAT } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameStoryChatOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_STORY_CHAT;
try {
  bootStoryChat({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}