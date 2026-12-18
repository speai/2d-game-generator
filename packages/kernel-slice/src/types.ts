import type { Projectile } from '@games/physics';

export type SliceSpeed = 'slow' | 'normal' | 'fast';
export type SliceBombs = 'few' | 'normal' | 'many';
export type SliceFruitKind = 'watermelon' | 'orange' | 'apple' | 'lemon' | 'kiwi' | 'bomb';

export interface ConfigSlice {
  speed?: SliceSpeed;
  bombs?: SliceBombs;
}

export interface ResolvedConfigSlice {
  speed: SliceSpeed;
  bombs: SliceBombs;
}

export interface SliceFruit {
  id: number;
  kind: SliceFruitKind;
  projectile: Projectile;
  alive: boolean;
}

export interface StateSlice {
  speed: SliceSpeed;
  bombs: SliceBombs;
  status: 'playing' | 'over';
  overReason: 'time' | 'lives' | 'bomb' | null;
  timeLeftMs: number;
  durationMs: number;
  score: number;
  combo: number;
  maxCombo: number;
  lives: number;
  sliced: number;
  missed: number;
  fruits: SliceFruit[];
  spawnTimerMs: number;
  elapsedMs: number;
  lastSliceAtMs: number;
  nextId: number;
  rngState: number;
  seed: number;
}

export type ActionSlice =
  | { type: 'slice'; x1: number; y1: number; x2: number; y2: number }
  | { type: 'tick'; dtMs: number }
  | { type: 'reset' };

export type EventSlice =
  | { type: 'slice'; id: number; kind: SliceFruitKind; x: number; y: number; score: number; combo: number }
  | { type: 'bomb'; x: number; y: number }
  | { type: 'miss'; kind: SliceFruitKind; x: number; y: number; lives: number }
  | { type: 'spawn'; id: number; kind: SliceFruitKind }
  | { type: 'multi'; count: number; score: number }
  | { type: 'over'; reason: 'time' | 'lives' | 'bomb'; score: number; maxCombo: number }
  | { type: 'invalid' };

export interface ResultSlice {
  state: StateSlice;
  events: EventSlice[];
}