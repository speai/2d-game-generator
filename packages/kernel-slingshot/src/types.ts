import type { Projectile, TrajectoryPoint } from '@games/physics';

export type SlingshotLayout = 'tower' | 'bridge' | 'fort';
export type SlingshotAmmo = 3 | 5 | 7;

export interface ConfigSlingshot {
  layout?: SlingshotLayout;
  ammo?: SlingshotAmmo;
}

export interface ResolvedConfigSlingshot {
  layout: SlingshotLayout;
  ammo: SlingshotAmmo;
}

export interface SlingBlock {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 1 = wooden crate, 2 = stone block (explosion only), 3 = gold core (needs direct hit + adjacent boom). */
  hp: number;
  maxHp: number;
  kind: 'wood' | 'stone' | 'gold';
}

export interface SlingAim {
  /** Pull vector from anchor towards the pointer (usually left/down). */
  pullX: number;
  pullY: number;
}

export interface StateSlingshot {
  layout: SlingshotLayout;
  ammo: SlingshotAmmo;
  status: 'aiming' | 'flying' | 'won' | 'lost';
  blocks: SlingBlock[];
  shotsLeft: number;
  shotsUsed: number;
  score: number;
  aim: SlingAim;
  projectile: Projectile | null;
  explosions: number;
  seed: number;
}

export type ActionSlingshot =
  | { type: 'aim'; pullX: number; pullY: number }
  | { type: 'cancelAim' }
  | { type: 'launch'; pullX: number; pullY: number }
  | { type: 'tick'; dtMs: number }
  | { type: 'reset' };

export type EventSlingshot =
  | { type: 'launch'; vx: number; vy: number }
  | { type: 'hit'; blockId: string; x: number; y: number; destroyed: boolean; score: number }
  | { type: 'boom'; x: number; y: number; destroyed: string[] }
  | { type: 'bounce'; side: 'top' | 'right' }
  | { type: 'land'; x: number; y: number }
  | { type: 'win'; score: number }
  | { type: 'lose'; score: number }
  | { type: 'invalid' };

export interface ResultSlingshot {
  state: StateSlingshot;
  events: EventSlingshot[];
}

export interface PreviewPoint extends TrajectoryPoint {
  x: number;
  y: number;
}