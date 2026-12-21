import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootQuizTyping, type GameQuizTypingOptions } from './boot';
import { SHELL_QUIZ_TYPING } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameQuizTypingOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_QUIZ_TYPING;
try {
  bootQuizTyping({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}