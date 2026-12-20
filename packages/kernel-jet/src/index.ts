/**
 * kernel-jet — deterministic "hold to rise, release to sink" jet flight kernel.
 *
 * A small jet flies at a fixed x while crystal gates scroll in from the right. Holding
 * thrust lifts the jet, releasing lets gravity pull it down. Crossing a gate awards
 * points; the coin floating in each gap adds a bonus. Two modes (endless / 45 s sprint)
 * and three speed profiles. Pure state, fixed-step `tick`, no DOM or timers.
 */

import type { GameKernel } from '@games/core';
import { clamp, gapWindow, stepBodyY } from '@games/motion';

export type JetSpeed = 'slow' | 'normal' | 'fast';
export type JetMode = 'endless' | 'sprint';

export const JET_STAGE_W = 360;
export const JET_STAGE_H = 520;
export const JET_PLAY_TOP = 56;
export const JET_PLAY_BOTTOM = 468;
export const JET_PLAY_H = JET_PLAY_BOTTOM - JET_PLAY_TOP;
export const JET_PLAYER_X = 88;
export const JET_PLAYER_R = 13;
export const JET_SPRINT_MS = 45_000;
export const JET_GATE_W = 18;

export interface JetSpeedDef {
  id: JetSpeed;
  name: string;
  scroll: number;
  gap: number;
  spacingMs: number;
  maxShift: number;
  gravity: number;
  thrust: number;
  maxFall: number;
  maxRise: number;
}

export const JET_SPEEDS: Record<JetSpeed, JetSpeedDef> = {
  slow: { id: 'slow', name: '舒缓', scroll: 112, gap: 170, spacingMs: 1750, maxShift: 126, gravity: 620, thrust: 1240, maxFall: 300, maxRise: 280 },
  normal: { id: 'normal', name: '标准', scroll: 132, gap: 152, spacingMs: 1550, maxShift: 138, gravity: 680, thrust: 1320, maxFall: 320, maxRise: 300 },
  fast: { id: 'fast', name: '疾速', scroll: 156, gap: 136, spacingMs: 1350, maxShift: 150, gravity: 740, thrust: 1420, maxFall: 340, maxRise: 320 },
};

export const JET_SPEED_ORDER: readonly JetSpeed[] = ['slow', 'normal', 'fast'];

export const JET_MODES: Record<JetMode, { id: JetMode; name: string; limitMs: number }> = {
  endless: { id: 'endless', name: '无尽', limitMs: 0 },
  sprint: { id: 'sprint', name: '冲刺 45 秒', limitMs: JET_SPRINT_MS },
};

export const JET_MODE_ORDER: readonly JetMode[] = ['endless', 'sprint'];

export interface ConfigJet {
  speed: JetSpeed;
  mode: JetMode;
}

export interface JetGate {
  id: number;
  x: number;
  gapCenter: number;
  gapMin: number;
  gapMax: number;
  passed: boolean;
  coinTaken: boolean;
}

export type JetEndedReason = 'crash' | 'time';

export interface StateJet {
  config: ConfigJet;
  speed: JetSpeed;
  mode: JetMode;
  y: number;
  vy: number;
  thrusting: boolean;
  distance: number;
  gates: JetGate[];
  gateCount: number;
  coins: number;
  spawnInMs: number;
  nextGateId: number;
  rngState: number;
  elapsedMs: number;
  status: 'playing' | 'done';
  endedReason: JetEndedReason | null;
}

export type CommandJet = { type: 'thrust'; active: boolean };

export type JetEvent =
  | { type: 'thrust'; active: boolean }
  | { type: 'pass'; gateId: number; gateCount: number; score: number }
  | { type: 'coin'; gateId: number; x: number; y: number; coins: number; score: number }
  | { type: 'crash'; gateId: number; x: number; y: number; score: number; distance: number; gateCount: number; coins: number }
  | { type: 'done'; reason: JetEndedReason; score: number; distance: number; gateCount: number; coins: number; elapsedMs: number };

export interface JetStep {
  state: StateJet;
  events: JetEvent[];
}

export function normalizeConfigJet(raw?: { speed?: unknown; mode?: unknown } | null): ConfigJet {
  const speed: JetSpeed = raw?.speed === 'slow' || raw?.speed === 'normal' || raw?.speed === 'fast' ? raw.speed : 'normal';
  const mode: JetMode = raw?.mode === 'endless' || raw?.mode === 'sprint' ? raw.mode : 'endless';
  return { speed, mode };
}

function cloneStateJet(s: StateJet): StateJet {
  return {
    ...s,
    config: { ...s.config },
    gates: s.gates.map((g) => ({ ...g })),
  };
}

function nextRandom(s: StateJet): number {
  s.rngState = (Math.imul(s.rngState, 1664525) + 1013904223) >>> 0;
  return s.rngState / 4294967296;
}

export function jetScore(s: Pick<StateJet, 'distance' | 'gateCount' | 'coins'>): number {
  return Math.floor(Math.max(0, s.distance) / 10) + s.gateCount * 15 + s.coins * 25;
}

export function createStateJet(seed: number, rawConfig?: { speed?: unknown; mode?: unknown } | null): StateJet {
  const config = normalizeConfigJet(rawConfig);
  return {
    config,
    speed: config.speed,
    mode: config.mode,
    y: (JET_PLAY_TOP + JET_PLAY_BOTTOM) / 2,
    vy: 0,
    thrusting: false,
    distance: 0,
    gates: [],
    gateCount: 0,
    coins: 0,
    spawnInMs: 260,
    nextGateId: 1,
    rngState: (seed >>> 0) || 1,
    elapsedMs: 0,
    status: 'playing',
    endedReason: null,
  };
}

function spawnGate(next: StateJet): void {
  const prof = JET_SPEEDS[next.speed];
  const prev = next.gates.length > 0 ? (next.gates[next.gates.length - 1] as JetGate).gapCenter - JET_PLAY_TOP : undefined;
  const win = gapWindow(nextRandom(next), JET_PLAY_H, prof.gap, 10, prev, prof.maxShift);
  const gapCenter = JET_PLAY_TOP + win.center;
  next.gates.push({
    id: next.nextGateId++,
    x: JET_STAGE_W + 30,
    gapCenter,
    gapMin: gapCenter - prof.gap / 2,
    gapMax: gapCenter + prof.gap / 2,
    passed: false,
    coinTaken: false,
  });
}

export function dispatchJet(state: StateJet, command: CommandJet): JetStep {
  const next = cloneStateJet(state);
  const events: JetEvent[] = [];
  if (next.status !== 'playing' || command.type !== 'thrust') return { state: next, events };
  const active = Boolean(command.active);
  if (next.thrusting !== active) {
    next.thrusting = active;
    events.push({ type: 'thrust', active });
  }
  return { state: next, events };
}

/**
 * Advances the flight by dtMs (clamped to 50 ms so a stalled tab cannot tunnel gates).
 * The app's GameLoop calls this at a fixed 1/60 s step.
 */
export function tickJet(state: StateJet, dtMs: number): JetStep {
  const next = cloneStateJet(state);
  const events: JetEvent[] = [];
  if (next.status !== 'playing') return { state: next, events };
  const dt = clamp(dtMs, 0, 50);
  if (dt <= 0) return { state: next, events };
  const dtSec = dt / 1000;
  const prof = JET_SPEEDS[next.speed];

  next.elapsedMs += dt;
  const accel = next.thrusting ? -prof.thrust : prof.gravity;
  const body = stepBodyY(next.y, next.vy, accel, dt, { drag: 0.25, maxAbsVy: prof.maxFall });
  let ny = body.y;
  let nvy = Math.max(-prof.maxRise, body.vy);
  const minY = JET_PLAY_TOP + JET_PLAYER_R;
  const maxY = JET_PLAY_BOTTOM - JET_PLAYER_R;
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
    // Coin at the exact centre of the gap.
    if (!g.coinTaken && Math.abs(g.x - JET_PLAYER_X) <= JET_PLAYER_R + 4 && Math.abs(g.gapCenter - next.y) <= 24) {
      g.coinTaken = true;
      next.coins += 1;
      events.push({ type: 'coin', gateId: g.id, x: g.x, y: g.gapCenter, coins: next.coins, score: jetScore(next) });
    }
    // Collision against the two solid halves of the gate.
    const dx = Math.abs(g.x - JET_PLAYER_X);
    if (dx <= JET_PLAYER_R + JET_GATE_W / 2) {
      const hitTop = next.y - JET_PLAYER_R < g.gapMin;
      const hitBottom = next.y + JET_PLAYER_R > g.gapMax;
      if (hitTop || hitBottom) {
        next.status = 'done';
        next.endedReason = 'crash';
        events.push({
          type: 'crash',
          gateId: g.id,
          x: g.x,
          y: next.y,
          score: jetScore(next),
          distance: Math.floor(next.distance),
          gateCount: next.gateCount,
          coins: next.coins,
        });
        crashed = true;
        break;
      }
    }
    // A gate is "passed" once its trailing edge clears the jet.
    if (!g.passed && g.x < JET_PLAYER_X - JET_PLAYER_R) {
      g.passed = true;
      next.gateCount += 1;
      events.push({ type: 'pass', gateId: g.id, gateCount: next.gateCount, score: jetScore(next) });
    }
  }
  next.gates = next.gates.filter((g) => g.x > -40);

  if (!crashed && next.mode === 'sprint' && next.elapsedMs >= JET_SPRINT_MS) {
    next.elapsedMs = JET_SPRINT_MS;
    next.status = 'done';
    next.endedReason = 'time';
  }
  if (next.status === 'done') {
    events.push({
      type: 'done',
      reason: next.endedReason ?? 'crash',
      score: jetScore(next),
      distance: Math.floor(next.distance),
      gateCount: next.gateCount,
      coins: next.coins,
      elapsedMs: next.elapsedMs,
    });
  }
  return { state: next, events };
}

function checksumJet(s: StateJet): string {
  const parts = [
    'jet1',
    s.status,
    s.endedReason ?? '-',
    Math.round(s.y),
    Math.round(s.vy),
    s.thrusting ? 1 : 0,
    Math.floor(s.distance),
    s.gateCount,
    s.coins,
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

export const jetKernel: GameKernel<StateJet, CommandJet, JetEvent, ConfigJet> = {
  id: 'arcade-jet',
  version: '1.0.0',
  mode: 'real-time',
  createInitialState: (seed, config) => createStateJet(seed, config),
  dispatch: (state, command) => dispatchJet(state, command),
  tick: (state, dtMs) => tickJet(state, dtMs),
  isTerminal: (state) => state.status === 'done',
  score: (state) => jetScore(state),
  checksum: (state) => checksumJet(state),
};