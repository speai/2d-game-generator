import '@games/ui/tokens.css';
import '@games/ui/ui.css';
import './style.css';

import brandConfig from '../game.config.json';
import type { BrandConfig } from '@games/ui';
import { bootGadgetRoom , type GameGadgetRoomOptions } from './boot';
import { SHELL_GADGET_ROOM } from './shell';

const brand = brandConfig as BrandConfig;
const game = (brandConfig as { game?: GameGadgetRoomOptions }).game;

const root = document.getElementById('game-root') ?? document.body;
root.innerHTML = SHELL_GADGET_ROOM;
try {
  bootGadgetRoom({ brand, game });
} catch (error) {
  console.error('[game] failed to boot', error);
}