import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootQuizDaily, type GameQuizDailyOptions } from './boot';
import { SHELL_QUIZ_DAILY } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameQuizDailyOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_QUIZ_DAILY;
try {
  bootQuizDaily({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}
