import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootQuizMath, type GameQuizMathOptions } from './boot';
import { SHELL_QUIZ_MATH } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameQuizMathOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_QUIZ_MATH;
try {
  bootQuizMath({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}