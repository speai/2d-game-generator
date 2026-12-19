import type { LevelPack } from '@games/level';
import type { LevelBoxPushRaw, BoxPushPackId } from './types';

// Legend: # wall · space floor · . goal · $ box · * box on goal · @ player · + player on goal
const STARTER: LevelBoxPushRaw[] = [
  { rows: ['#######', '#     #', '# @$. #', '#     #', '#######'] },
  { rows: ['########', '#      #', '#  .   #', '#  $   #', '#  @   #', '#      #', '########'] },
  { rows: ['#########', '#       #', '# @$  . #', '#       #', '#########'] },
  { rows: ['#########', '#       #', '#  . .  #', '#  $ $  #', '#   @   #', '#       #', '#########'] },
  { rows: ['#########', '#       #', '#  . $  #', '#  @    #', '#       #', '#########'] },
  { rows: ['######', '#    #', '# .  #', '# $  #', '# @  #', '#    #', '######'] },
];

const CLASSIC: LevelBoxPushRaw[] = [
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

const EXPERT: LevelBoxPushRaw[] = [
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

const PACK_NAMES: Record<BoxPushPackId, string> = {
  starter: '入门',
  classic: '经典',
  expert: '挑战',
};

function toPack(id: BoxPushPackId, raw: readonly LevelBoxPushRaw[]): LevelPack<LevelBoxPushRaw> {
  return {
    id: `box-push-${id}`,
    name: PACK_NAMES[id],
    levels: raw.map((data, i) => ({ id: `${id}-${i + 1}`, name: `第 ${i + 1} 关`, data })),
  };
}

export const BOXPUSH_PACKS: Record<BoxPushPackId, LevelPack<LevelBoxPushRaw>> = {
  starter: toPack('starter', STARTER),
  classic: toPack('classic', CLASSIC),
  expert: toPack('expert', EXPERT),
};

export const BOXPUSH_PACK_IDS: readonly BoxPushPackId[] = ['starter', 'classic', 'expert'];

export function packName(id: BoxPushPackId): string {
  return PACK_NAMES[id];
}