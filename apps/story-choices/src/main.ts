import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootStoryChoices, type GameStoryChoicesOptions } from './boot';
import { SHELL_STORY_CHOICES } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameStoryChoicesOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_STORY_CHOICES;
try {
  bootStoryChoices({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}