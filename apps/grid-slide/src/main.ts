import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootSlide, type GameSlideOptions } from './boot';
import { SHELL_SLIDE } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameSlideOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_SLIDE;
try {
  bootSlide({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}