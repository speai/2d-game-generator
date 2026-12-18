export type BreakoutLayout = 'classic' | 'diamond' | 'fortress';
export type BreakoutSpeed = 'easy' | 'normal' | 'hard';
export type BreakoutStatus = 'ready' | 'playing' | 'won' | 'lost';
export type PowerupKind = 'wide' | 'multi';

export interface ConfigBreakout {
  layout?: BreakoutLayout;
  speed?: BreakoutSpeed;
  powerups?: boolean;
}

export interface Ball {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly r: number;
  /** Sitting on the paddle waiting for launch (status `ready`). */
  readonly attached: boolean;
}

export interface Paddle {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Requested centre x from pointer input; the paddle chases it at a capped speed. */
  readonly targetX: number;
}

export interface Brick {
  readonly id: number;
  readonly col: number;
  readonly row: number;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Remaining hit points; 0 means destroyed (kept out of `bricks`). */
  readonly hp: number;
  readonly hpMax: number;
}

export interface Drop {
  readonly id: number;
  readonly kind: PowerupKind;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly vy: number;
}

export interface StateBreakout {
  readonly layout: BreakoutLayout;
  readonly speed: BreakoutSpeed;
  readonly powerups: boolean;
  readonly status: BreakoutStatus;
  readonly paddle: Paddle;
  readonly balls: readonly Ball[];
  /** Only bricks with hp > 0 are stored. */
  readonly bricks: readonly Brick[];
  readonly drops: readonly Drop[];
  readonly basePaddleW: number;
  /** Remaining ms of the wide-paddle power-up. */
  readonly paddleWideMs: number;
  readonly lives: number;
  readonly score: number;
  readonly bricksBroken: number;
  readonly elapsedMs: number;
  readonly ballSpeed: number;
  readonly nextId: number;
  readonly rngState: number;
}

export type CommandBreakout =
  | { readonly type: 'movePaddle'; readonly x: number }
  | { readonly type: 'launch' };

export type EventBreakout =
  | { readonly type: 'launch' }
  | { readonly type: 'brick'; readonly brickId: number; readonly destroyed: boolean; readonly gained: number; readonly score: number }
  | { readonly type: 'wall' }
  | { readonly type: 'paddle' }
  | { readonly type: 'drop'; readonly kind: PowerupKind }
  | { readonly type: 'lifeLost'; readonly lives: number }
  | { readonly type: 'win'; readonly score: number }
  | { readonly type: 'lose'; readonly score: number }
  | { readonly type: 'invalid'; readonly reason: 'finished' | 'not-ready' | 'range' };