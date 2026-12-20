/**
 * kernel-gravity — deterministic gravity-flip corridor kernel.
 *
 * The runner is pinned to a fixed x and falls toward whichever wall gravity points at.
 * Tapping flips gravity, letting the runner climb to the opposite wall. Gates scroll in
 * with their opening at the top or the bottom; the runner must be inside the opening when
 * the gate crosses. Classic mode ends on the first hit; Shield mode absorbs three hits.
 */

import type { GameKernel } from '@games/core';
import { clamp, stepBodyY } from '@games/motion';

export type GravitySpeed = 'slow' | 'normal' | 'fast';
export type GravityMode = 'classic' | 'shield';
export type GravitySide = 'top' | 'bottom';

export const GRAV_STAGE_W = 360;
export const GRAV_STAGE_H = 520;
export const GRAV_PLAY_TOP = 56;
export const GRAV_PLAY_BOTTOM = 468;
export const GRAV_PLAYER_X = 86;
export const GRAV_PLAYER_R = 12;
export const GRAV_GATE_W = 18;
export const GRAV_ACCEL = 1500;
export const GRAV_MAX_SPEED = 460;
export const GRAV_SHIELD_LIVES = 3;

export interface GravitySpeedDef {
  id: GravitySpeed;
  name: string;
  scroll: number;
  gap: number;
  spacingMs: number;
}

export const GRAVITY_SPEEDS: Record<GravitySpeed, GravitySpeedDef> = {
  slow: { id: 'slow', name: '舒缓', scroll: 118, gap: 204, spacingMs: 1620 },
  normal: { id: 'normal', name: '标准', scroll: 142, gap: 186, spacingMs: 1420 },
  fast: { id: 'fast', name: '疾速', scroll: 168, gap: 168, spacingMs: 1220 },
};

export const GRAVITY_SPEED_ORDER: readonly GravitySpeed[] = ['slow', 'normal', 'fast'];

export const GRAVITY_MODES: Record<GravityMode, { id: GravityMode; name: string; lives: number }> = {
  classic: { id: 'classic', name: '经典一命', lives: 1 },
  shield: { id: 'shield', name: '三重护盾', lives: GRAV_SHIELD_LIVES },
};

export const GRAVITY_MODE_ORDER: readonly GravityMode[] = ['classic', 'shield'];

export interface ConfigGravity {
  speed: GravitySpeed;
  mode: GravityMode;
}

export interface GravityGate {
  id: number;
  x: number;
  side: GravitySide;
  /** For side 'top': y below which the wall begins. For side 'bottom': y above which the wall ends. */
  edge: number;
  resolved: boolean;
}

export interface StateGravity {
  config: ConfigGravity;
  speed: GravitySpeed;
  mode: GravityMode;
  y: number;
  vy: number;
  dir: 1 | -1;
  distance: number;
  gates: GravityGate[];
  gateCount: number;
  lives: number;
  lastSide: GravitySide | null;
  spawnInMs: number;
  nextGateId: number;
  rngState: number;
  elapsedMs: number;
  status: 'playing' | 'done';
  endedReason: 'crash' | null;
}

export type CommandGravity = { type: 'flip' };

export type GravityEvent =
  | { type: 'flip'; dir: 1 | -1 }
  | { type: 'pass'; gateId: number; side: GravitySide; gateCount: number; score: number }
  | { type: 'hit'; gateId: number; side: GravitySide; lives: number; score: number }
  | { type: 'crash'; gateId: number; side: GravitySide; x: number; y: number; score: number; distance: number; gateCount: number }
  | { type: 'done'; reason: 'crash'; score: number; distance: number; gateCount: number; elapsedMs: number };

export interface GravityStep {
  state: StateGravity;
  events: GravityEvent[];
}

export function normalizeConfigGravity(raw?: { speed?: unknown; mode?: unknown } | null): ConfigGravity {
  const speed: GravitySpeed = raw?.speed === 'slow' || raw?.speed === 'normal' || raw?.speed === 'fast' ? raw.speed : 'normal';
  const mode: GravityMode = raw?.mode === 'classic' || raw?.mode === 'shield' ? raw.mode : 'classic';
  return { speed, mode };
}

function cloneStateGravity(s: StateGravity): StateGravity {
  return {
    ...s,
    config: { ...s.config },
    gates: s.gates.map((g) => ({ ...g })),
  };
}

function nextRandom(s: StateGravity): number {
  s.rngState = (Math.imul(s.rngState, 1664525) + 1013904223) >>> 0;
  return s.rngState / 4294967296;
}

export function gravityScore(s: Pick<StateGravity, 'distance' | 'gateCount'>): number {
  return Math.floor(Math.max(0, s.distance) / 10) + s.gateCount * 12;
}

export function gravityGateEdge(side: GravitySide, gap: number): number {
  return side === 'top' ? GRAV_PLAY_TOP + gap : GRAV_PLAY_BOTTOM - gap;
}

/** Safe vertical band (centre of the runner) for a gate side. */
export function gravitySafeBand(side: GravitySide, gap: number): { min: number; max: number } {
  const minY = GRAV_PLAY_TOP + GRAV_PLAYER_R;
  const maxY = GRAV_PLAY_BOTTOM - GRAV_PLAYER_R;
  if (side === 'top') return { min: minY, max: GRAV_PLAY_TOP + gap - GRAV_PLAYER_R };
  return { min: GRAV_PLAY_BOTTOM - gap + GRAV_PLAYER_R, max: maxY };
}

export function createStateGravity(seed: number, rawConfig?: { speed?: unknown; mode?: unknown } | null): StateGravity {
  const config = normalizeConfigGravity(rawConfig);
  const lives = GRAVITY_MODES[config.mode].lives;
  return {
    config,
    speed: config.speed,
    mode: config.mode,
    y: GRAV_PLAY_TOP + 70,
    vy: 0,
    dir: 1,
    distance: 0,
    gates: [],
    gateCount: 0,
    lives,
    lastSide: null,
    spawnInMs: 240,
    nextGateId: 1,
    rngState: (seed >>> 0) || 1,
    elapsedMs: 0,
    status: 'playing',
    endedReason: null,
  };
}

function spawnGate(next: StateGravity): void {
  const prof = GRAVITY_SPEEDS[next.speed];
  let side: GravitySide;
  if (next.lastSide === null) {
    side = 'top'; // First gate always opens upward: the opening is visible and readable.
  } else {
    const alternate = next.lastSide === 'top' ? 'bottom' : 'top';
    side = nextRandom(next) < 0.68 ? alternate : next.lastSide;
  }
  next.lastSide = side;
  next.gates.push({
    id: next.nextGateId++,
    x: GRAV_STAGE_W + 30,
    side,
    edge: gravityGateEdge(side, prof.gap),
    resolved: false,
  });
}

export function dispatchGravity(state: StateGravity, command: CommandGravity): GravityStep {
  const next = cloneStateGravity(state);
  const events: GravityEvent[] = [];
  if (next.status !== 'playing' || command.type !== 'flip') return { state: next, events };
  next.dir = next.dir === 1 ? -1 : 1;
  next.vy = next.vy * 0.35 + next.dir * 110;
  events.push({ type: 'flip', dir: next.dir });
  return { state: next, events };
}

export function tickGravity(state: StateGravity, dtMs: number): GravityStep {
  const next = cloneStateGravity(state);
  const events: GravityEvent[] = [];
  if (next.status !== 'playing') return { state: next, events };
  const dt = clamp(dtMs, 0, 50);
  if (dt <= 0) return { state: next, events };
  const dtSec = dt / 1000;
  const prof = GRAVITY_SPEEDS[next.speed];
  next.elapsedMs += dt;

  const body = stepBodyY(next.y, next.vy, next.dir * GRAV_ACCEL, dt, { drag: 0.18, maxAbsVy: GRAV_MAX_SPEED });
  let ny = body.y;
  let nvy = body.vy;
  const minY = GRAV_PLAY_TOP + GRAV_PLAYER_R;
  const maxY = GRAV_PLAY_BOTTOM - GRAV_PLAYER_R;
  if (ny <= minY) {
    ny = minY;
    if (nvy < 0) nvy = 0;
  } else if (ny >= maxY) {
    ny = maxY;
    if (nvy > 0) nvy = 0;
  }
  next.y = ny;
  next.vy = nvy;

  const advance = prof.scroll * dtSec;
  next.distance += advance;
  for (const g of next.gates) g.x -= advance;

  next.spawnInMs -= dt;
  let guard = 0;
  while (next.spawnInMs <= 0 && guard++ < 4) {
    spawnGate(next);
    next.spawnInMs += prof.spacingMs;
  }

  let crashed = false;
  for (const g of next.gates) {
    const touching = Math.abs(g.x - GRAV_PLAYER_X) <= GRAV_PLAYER_R + GRAV_GATE_W / 2;
    if (!g.resolved && touching) {
      const safe = g.side === 'top' ? next.y + GRAV_PLAYER_R <= g.edge : next.y - GRAV_PLAYER_R >= g.edge;
      if (safe) {
        g.resolved = true;
        next.gateCount += 1;
        events.push({ type: 'pass', gateId: g.id, side: g.side, gateCount: next.gateCount, score: gravityScore(next) });
      } else if (next.mode === 'classic') {
        g.resolved = true;
        next.status = 'done';
        next.endedReason = 'crash';
        events.push({
          type: 'crash',
          gateId: g.id,
          side: g.side,
          x: g.x,
          y: next.y,
          score: gravityScore(next),
          distance: Math.floor(next.distance),
          gateCount: next.gateCount,
        });
        crashed = true;
        break;
      } else {
        g.resolved = true;
        next.lives -= 1;
        if (next.lives <= 0) {
          next.lives = 0;
          next.status = 'done';
          next.endedReason = 'crash';
          events.push({
            type: 'crash',
            gateId: g.id,
            side: g.side,
            x: g.x,
            y: next.y,
            score: gravityScore(next),
            distance: Math.floor(next.distance),
            gateCount: next.gateCount,
          });
          crashed = true;
          break;
        }
        events.push({ type: 'hit', gateId: g.id, side: g.side, lives: next.lives, score: gravityScore(next) });
      }
    }
  }
  next.gates = next.gates.filter((g) => g.x > -40);

  if (crashed) {
    events.push({
      type: 'done',
      reason: 'crash',
      score: gravityScore(next),
      distance: Math.floor(next.distance),
      gateCount: next.gateCount,
      elapsedMs: next.elapsedMs,
    });
  }
  return { state: next, events };
}

function checksumGravity(s: StateGravity): string {
  const parts = [
    'grav1',
    s.status,
    s.mode,
    Math.round(s.y),
    Math.round(s.vy),
    s.dir,
    s.lives,
    Math.floor(s.distance),
    s.gateCount,
    s.gates.length,
    Math.round(s.elapsedMs),
    s.rngState,
  ];
  let h = 2166136261;
  for (const ch of parts.join('|')) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export const gravityKernel: GameKernel<StateGravity, CommandGravity, GravityEvent, ConfigGravity> = {
  id: 'arcade-gravity',
  version: '1.0.0',
  mode: 'real-time',
  createInitialState: (seed, config) => createStateGravity(seed, config),
  dispatch: (state, command) => dispatchGravity(state, command),
  tick: (state, dtMs) => tickGravity(state, dtMs),
  isTerminal: (state) => state.status === 'done',
  score: (state) => gravityScore(state),
  checksum: (state) => checksumGravity(state),
};