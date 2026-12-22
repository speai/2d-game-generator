import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootQuizDuo, type GameQuizDuoOptions } from './boot';
import { SHELL_QUIZ_DUO } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameQuizDuoOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_QUIZ_DUO;
try {
  bootQuizDuo({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}