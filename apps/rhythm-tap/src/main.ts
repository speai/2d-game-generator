import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootRhythmTap, type GameRhythmTapOptions } from './boot';
import { SHELL_RHYTHM_TAP } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameRhythmTapOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_RHYTHM_TAP;
try {
  bootRhythmTap({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}