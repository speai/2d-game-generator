import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootTrivia, type GameTriviaOptions } from './boot';
import { SHELL_TRIVIA } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameTriviaOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_TRIVIA;
try {
  bootTrivia({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}