export type ShooterDifficulty = 'easy' | 'normal' | 'hard';
export type ShooterDensity = 'sparse' | 'normal' | 'dense';
export type ShooterStatus = 'playing' | 'lost';
export type EnemyKind = 'scout' | 'zig' | 'gunship';
export type PickupKind = 'power' | 'shield';

export interface ConfigShooter {
  difficulty?: ShooterDifficulty;
  density?: ShooterDensity;
  powerups?: boolean;
}

export interface Player {
  readonly x: number;
  readonly y: number;
  /** Requested destination from pointer/keyboard input; the ship chases it. */
  readonly tx: number;
  readonly ty: number;
  readonly r: number;
}

export interface PlayerBullet {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly r: number;
}

export interface EnemyBullet {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly r: number;
}

export interface Enemy {
  readonly id: number;
  readonly kind: EnemyKind;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly r: number;
  readonly hp: number;
  readonly hpMax: number;
  readonly score: number;
  readonly fireInMs: number;
}

export interface Pickup {
  readonly id: number;
  readonly kind: PickupKind;
  readonly x: number;
  readonly y: number;
  readonly vy: number;
  readonly r: number;
}

export interface StateShooter {
  readonly difficulty: ShooterDifficulty;
  readonly density: ShooterDensity;
  readonly powerups: boolean;
  readonly status: ShooterStatus;
  readonly player: Player;
  readonly lives: number;
  readonly score: number;
  readonly kills: number;
  readonly weaponLevel: number;
  readonly shield: boolean;
  readonly invulnMs: number;
  readonly fireInMs: number;
  readonly spawnInMs: number;
  readonly elapsedMs: number;
  readonly bullets: readonly PlayerBullet[];
  readonly enemyBullets: readonly EnemyBullet[];
  readonly enemies: readonly Enemy[];
  readonly drops: readonly Pickup[];
  readonly nextId: number;
  readonly rngState: number;
  readonly speedMul: number;
  readonly intervalMul: number;
  readonly fireMul: number;
  readonly bulletSpeed: number;
}

export type CommandShooter =
  | { readonly type: 'moveTo'; readonly x: number; readonly y: number };

export type EventShooter =
  | { readonly type: 'shoot' }
  | { readonly type: 'spawn'; readonly kind: EnemyKind }
  | { readonly type: 'enemyShoot' }
  | { readonly type: 'hit'; readonly kind: EnemyKind; readonly destroyed: boolean; readonly gained: number; readonly score: number; readonly x: number; readonly y: number }
  | { readonly type: 'escape'; readonly kind: EnemyKind }
  | { readonly type: 'pickup'; readonly kind: PickupKind; readonly weaponLevel: number; readonly shield: boolean }
  | { readonly type: 'shieldBreak' }
  | { readonly type: 'hitPlayer'; readonly lives: number }
  | { readonly type: 'over'; readonly score: number }
  | { readonly type: 'invalid'; readonly reason: 'finished' | 'range' };