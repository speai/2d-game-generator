import type { LevelPack } from '@games/level';
import type { LevelSokobanRaw, SokobanPackId } from './types';

// Legend: # wall · space floor · . goal · $ box · * box on goal · @ player · + player on goal
const STARTER: LevelSokobanRaw[] = [
  { rows: ['#######', '#     #', '# @$. #', '#     #', '#######'] },
  { rows: ['########', '#      #', '#  .   #', '#  $   #', '#  @   #', '#      #', '########'] },
  { rows: ['#########', '#       #', '# @$  . #', '#       #', '#########'] },
  { rows: ['#########', '#       #', '#  . .  #', '#  $ $  #', '#   @   #', '#       #', '#########'] },
  { rows: ['#########', '#       #', '#  . $  #', '#  @    #', '#       #', '#########'] },
  { rows: ['######', '#    #', '# .  #', '# $  #', '# @  #', '#    #', '######'] },
];

const CLASSIC: LevelSokobanRaw[] = [
  { rows: ['##########', '#        #', '#  .  .  #', '#  $  $  #', '#    @   #', '#        #', '##########'] },
  {
    rows: [
      '##########',
      '#   #    #',
      '#   # .  #',
      '# $ #    #',
      '# @      #',
      '#   #    #',
      '##########',
    ],
  },
  { rows: ['###########', '#         #', '#  .   .  #', '#  $ # $  #', '#    @    #', '#         #', '###########'] },
  { rows: ['#########', '#  .    #', '#       #', '#  $@   #', '#       #', '#       #', '#########'] },
  { rows: ['###########', '#         #', '#  . . .  #', '#  $ $ $  #', '#    @    #', '#         #', '###########'] },
  {
    rows: [
      '##########',
      '#        #',
      '#  .  .  #',
      '#  $  $  #',
      '#   #    #',
      '#  @     #',
      '#        #',
      '##########',
    ],
  },
  {
    rows: [
      '###########',
      '#         #',
      '#  .   .  #',
      '#  $   $  #',
      '#     #   #',
      '#  @      #',
      '#         #',
      '###########',
    ],
  },
  {
    rows: [
      '##########',
      '#        #',
      '#  .  #  #',
      '#  $  #  #',
      '#     #$ #',
      '#  @  #. #',
      '#        #',
      '##########',
    ],
  },
];

const EXPERT: LevelSokobanRaw[] = [
  { rows: ['###########', '#         #', '#  . . .  #', '#  $ $ $  #', '#         #', '#    @    #', '#         #', '###########'] },
  {
    rows: [
      '###########',
      '#   #     #',
      '# . # . . #',
      '# $ # $ $ #',
      '#   #     #',
      '#   @     #',
      '###########',
    ],
  },
  {
    rows: [
      '###########',
      '#         #',
      '#   # #   #',
      '#  $   $  #',
      '#  .   .  #',
      '#    @    #',
      '###########',
    ],
  },
  {
    rows: [
      '############',
      '#          #',
      '#  . . .   #',
      '#  $ $ $   #',
      '#        # #',
      '#    @   # #',
      '#          #',
      '############',
    ],
  },
  {
    rows: [
      '############',
      '#          #',
      '#  .    .  #',
      '#  $    $  #',
      '#   #  #   #',
      '#     @    #',
      '#          #',
      '############',
    ],
  },
  {
    rows: [
      '############',
      '#          #',
      '#  . . .   #',
      '#  $ $ $   #',
      '#   # #    #',
      '#  @       #',
      '#          #',
      '############',
    ],
  },
];

const PACK_NAMES: Record<SokobanPackId, string> = {
  starter: '入门',
  classic: '经典',
  expert: '挑战',
};

function toPack(id: SokobanPackId, raw: readonly LevelSokobanRaw[]): LevelPack<LevelSokobanRaw> {
  return {
    id: `sokoban-${id}`,
    name: PACK_NAMES[id],
    levels: raw.map((data, i) => ({ id: `${id}-${i + 1}`, name: `第 ${i + 1} 关`, data })),
  };
}

export const SOKOBAN_PACKS: Record<SokobanPackId, LevelPack<LevelSokobanRaw>> = {
  starter: toPack('starter', STARTER),
  classic: toPack('classic', CLASSIC),
  expert: toPack('expert', EXPERT),
};

export const SOKOBAN_PACK_IDS: readonly SokobanPackId[] = ['starter', 'classic', 'expert'];

export function packName(id: SokobanPackId): string {
  return PACK_NAMES[id];
}