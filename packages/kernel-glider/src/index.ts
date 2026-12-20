/**
 * kernel-glider — deterministic "hold for lift, release to glide" paper-plane kernel.
 *
 * The aircraft flies to the right across an endless sky. Holding adds lift; releasing
 * lets gravity take over. Three original aircraft have distinct speed / lift / sink
 * profiles and two wind settings bend the vertical acceleration deterministically using
 * @games/motion's windAt. Collect floating rings for bonus points, stay airborne as long
 * as possible, and land softly for the final score.
 */

import type { GameKernel } from '@games/core';
import { clamp, stepBodyY, windAt } from '@games/motion';

export type GliderPlane = 'paper' | 'kite' | 'dart';
export type GliderWind = 'calm' | 'breeze';

export const GLIDER_STAGE_W = 360;
export const GLIDER_STAGE_H = 520;
export const GLIDER_PLAY_TOP = 50;
export const GLIDER_PLAY_BOTTOM = 470;
export const GLIDER_R = 13;
export const GLIDER_START_Y = 176;
export const GLIDER_RING_R = 38; // generous collection radius
export const GLIDER_RING_VISUAL_R = 17;

export interface GliderPlaneDef {
  id: GliderPlane;
  name: string;
  forward: number;
  gravity: number;
  lift: number;
  drag: number;
  maxFall: number;
  maxRise: number;
}

export const GLIDER_PLANES: Record<GliderPlane, GliderPlaneDef> = {
  paper: { id: 'paper', name: '纸飞机', forward: 136, gravity: 470, lift: 1010, drag: 0.22, maxFall: 240, maxRise: 250 },
  kite: { id: 'kite', name: '滑翔翼', forward: 108, gravity: 320, lift: 790, drag: 0.45, maxFall: 190, maxRise: 190 },
  dart: { id: 'dart', name: '尖翼机', forward: 170, gravity: 560, lift: 1120, drag: 0.16, maxFall: 290, maxRise: 300 },
};

export const GLIDER_PLANE_ORDER: readonly GliderPlane[] = ['paper', 'kite', 'dart'];

export interface GliderWindDef {
  id: GliderWind;
  name: string;
  strength: number;
  forwardFactor: number;
}

export const GLIDER_WINDS: Record<GliderWind, GliderWindDef> = {
  calm: { id: 'calm', name: '微风', strength: 36, forwardFactor: 0.015 },
  breeze: { id: 'breeze', name: '阵风', strength: 150, forwardFactor: 0.07 },
};

export const GLIDER_WIND_ORDER: readonly GliderWind[] = ['calm', 'breeze'];

export interface ConfigGlider {
  plane: GliderPlane;
  wind: GliderWind;
}

export interface GliderRing {
  id: number;
  x: number;
  y: number;
  resolved: boolean;
}

export interface StateGlider {
  config: ConfigGlider;
  plane: GliderPlane;
  wind: GliderWind;
  y: number;
  vy: number;
  lifting: boolean;
  distance: number;
  rings: GliderRing[];
  ringCount: number;
  nextRingAt: number;
  nextRingId: number;
  phase: number;
  rngState: number;
  elapsedMs: number;
  status: 'playing' | 'done';
  endedReason: 'landed' | null;
}

export type CommandGlider = { type: 'lift'; active: boolean };

export type GliderEvent =
  | { type: 'lift'; active: boolean }
  | { type: 'ring'; ringId: number; x: number; y: number; ringCount: number; score: number }
  | { type: 'done'; reason: 'landed'; score: number; distance: number; ringCount: number; elapsedMs: number };

export interface GliderStep {
  state: StateGlider;
  events: GliderEvent[];
}

export function normalizeConfigGlider(raw?: { plane?: unknown; wind?: unknown } | null): ConfigGlider {
  const plane: GliderPlane = raw?.plane === 'paper' || raw?.plane === 'kite' || raw?.plane === 'dart' ? raw.plane : 'paper';
  const wind: GliderWind = raw?.wind === 'calm' || raw?.wind === 'breeze' ? raw.wind : 'calm';
  return { plane, wind };
}

function cloneStateGlider(s: StateGlider): StateGlider {
  return {
    ...s,
    config: { ...s.config },
    rings: s.rings.map((r) => ({ ...r })),
  };
}

function nextRandom(s: StateGlider): number {
  s.rngState = (Math.imul(s.rngState, 1664525) + 1013904223) >>> 0;
  return s.rngState / 4294967296;
}

export function gliderScore(s: Pick<StateGlider, 'distance' | 'ringCount'>): number {
  return Math.floor(Math.max(0, s.distance) / 10) + s.ringCount * 30;
}

/** Signed wind at the current distance: norm in [-1, 1]; accelY in px/s² (negative lifts). */
export function gliderWind(s: Pick<StateGlider, 'distance' | 'phase' | 'wind'>): { norm: number; accelY: number; strength: number } {
  const def = GLIDER_WINDS[s.wind];
  const raw = windAt(s.distance, s.phase, 1);
  const norm = clamp(raw, -1, 1);
  return { norm, accelY: -norm * def.strength, strength: def.strength };
}

export function createStateGlider(seed: number, rawConfig?: { plane?: unknown; wind?: unknown } | null): StateGlider {
  const config = normalizeConfigGlider(rawConfig);
  const u = seed >>> 0;
  return {
    config,
    plane: config.plane,
    wind: config.wind,
    y: GLIDER_START_Y,
    vy: 0,
    lifting: false,
    distance: 0,
    rings: [],
    ringCount: 0,
    nextRingAt: 430,
    nextRingId: 1,
    phase: ((u % 997) / 997) * Math.PI * 2,
    rngState: u || 1,
    elapsedMs: 0,
    status: 'playing',
    endedReason: null,
  };
}

function spawnRing(next: StateGlider): void {
  const minY = GLIDER_PLAY_TOP + 82;
  const maxY = GLIDER_PLAY_BOTTOM - 96;
  const y = minY + nextRandom(next) * (maxY - minY);
  next.rings.push({ id: next.nextRingId++, x: next.nextRingAt, y, resolved: false });
  next.nextRingAt += 280 + nextRandom(next) * 170;
}

export function dispatchGlider(state: StateGlider, command: CommandGlider): GliderStep {
  const next = cloneStateGlider(state);
  const events: GliderEvent[] = [];
  if (next.status !== 'playing' || command.type !== 'lift') return { state: next, events };
  const active = Boolean(command.active);
  if (next.lifting !== active) {
    next.lifting = active;
    events.push({ type: 'lift', active });
  }
  return { state: next, events };
}

export function tickGlider(state: StateGlider, dtMs: number): GliderStep {
  const next = cloneStateGlider(state);
  const events: GliderEvent[] = [];
  if (next.status !== 'playing') return { state: next, events };
  const dt = clamp(dtMs, 0, 50);
  if (dt <= 0) return { state: next, events };
  const dtSec = dt / 1000;
  const prof = GLIDER_PLANES[next.plane];
  const windDef = GLIDER_WINDS[next.wind];
  next.elapsedMs += dt;

  const w = gliderWind(next);
  const speed = prof.forward * (1 + w.norm * windDef.forwardFactor);
  const advance = speed * dtSec;
  next.distance += advance;
  // nextRingAt is an absolute world x coordinate; only distance moves.
  let ringGuard = 0;
  while (next.nextRingAt < next.distance + GLIDER_STAGE_W + 100 && next.rings.length < 4 && ringGuard++ < 4) {
    spawnRing(next);
  }

  const accel = (next.lifting ? -prof.lift : 0) + prof.gravity + w.accelY;
  const body = stepBodyY(next.y, next.vy, accel, dt, { drag: prof.drag, maxAbsVy: prof.maxFall });
  let ny = body.y;
  let nvy = Math.max(-prof.maxRise, body.vy);
  const minY = GLIDER_PLAY_TOP + GLIDER_R;
  const maxY = GLIDER_PLAY_BOTTOM - GLIDER_R;
  let landed = false;
  if (ny <= minY) {
    ny = minY;
    if (nvy < 0) nvy = 0;
  }
  if (ny >= maxY) {
    ny = maxY;
    landed = true;
  }
  next.y = ny;
  next.vy = landed ? 0 : nvy;

  for (const r of next.rings) {
    if (r.resolved) continue;
    if (r.x <= next.distance + GLIDER_R) {
      r.resolved = true;
      if (Math.abs(r.y - next.y) <= GLIDER_RING_R) {
        next.ringCount += 1;
        events.push({ type: 'ring', ringId: r.id, x: r.x - next.distance, y: r.y, ringCount: next.ringCount, score: gliderScore(next) });
      }
    }
  }
  next.rings = next.rings.filter((r) => r.x > next.distance - 60);

  if (landed) {
    next.status = 'done';
    next.endedReason = 'landed';
    events.push({
      type: 'done',
      reason: 'landed',
      score: gliderScore(next),
      distance: Math.floor(next.distance),
      ringCount: next.ringCount,
      elapsedMs: next.elapsedMs,
    });
  }
  return { state: next, events };
}

function checksumGlider(s: StateGlider): string {
  const parts = [
    'glide1',
    s.status,
    s.plane,
    s.wind,
    Math.round(s.y),
    Math.round(s.vy),
    s.lifting ? 1 : 0,
    Math.floor(s.distance),
    s.ringCount,
    s.rings.length,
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

export const gliderKernel: GameKernel<StateGlider, CommandGlider, GliderEvent, ConfigGlider> = {
  id: 'arcade-glider',
  version: '1.0.0',
  mode: 'real-time',
  createInitialState: (seed, config) => createStateGlider(seed, config),
  dispatch: (state, command) => dispatchGlider(state, command),
  tick: (state, dtMs) => tickGlider(state, dtMs),
  isTerminal: (state) => state.status === 'done',
  score: (state) => gliderScore(state),
  checksum: (state) => checksumGlider(state),
};