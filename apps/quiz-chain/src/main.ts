import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootQuizChain, type GameQuizChainOptions } from './boot';
import { SHELL_QUIZ_CHAIN } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameQuizChainOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_QUIZ_CHAIN;
try {
  bootQuizChain({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}
