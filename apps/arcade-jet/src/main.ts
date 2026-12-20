import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootJet, type GameJetOptions } from './boot';
import { SHELL_JET } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameJetOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_JET;
try {
  bootJet({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}