import { Rng } from '@games/core';

export type JumpDifficulty = 'easy' | 'normal' | 'hard';
export type JumpHero = 'fox' | 'penguin' | 'robot';

export interface ConfigJump {
  difficulty: JumpDifficulty;
  hero: JumpHero;
}

export interface JumpPlatform {
  x: number;
  width: number;
}

export interface StateJump {
  config: ConfigJump;
  rngState: number;
  platforms: JumpPlatform[];
  index: number;
  playerX: number;
  charge: number;
  charging: boolean;
  score: number;
  combo: number;
  bestCombo: number;
  status: 'playing' | 'over';
  lastOffset: number;
}

export type JumpEvent =
  | { type: 'jump'; fromX: number; toX: number; power: number; landed: true; perfect: boolean; scoreDelta: number; combo: number }
  | { type: 'jump'; fromX: number; toX: number; power: number; landed: false; offset: number }
  | { type: 'over'; score: number };

export type JumpCommand = { type: 'press' } | { type: 'release' };

export interface JumpStep {
  state: StateJump;
  events: JumpEvent[];
}

interface JumpDifficultySpec {
  minWidth: number;
  maxWidth: number;
  minGap: number;
  maxGap: number;
  baseDist: number;
  powerDist: number;
  chargeMs: number;
}

const DIFF: Record<JumpDifficulty, JumpDifficultySpec> = {
  easy: { minWidth: 62, maxWidth: 88, minGap: 52, maxGap: 100, baseDist: 42, powerDist: 186, chargeMs: 900 },
  normal: { minWidth: 50, maxWidth: 74, minGap: 64, maxGap: 128, baseDist: 44, powerDist: 206, chargeMs: 800 },
  hard: { minWidth: 40, maxWidth: 62, minGap: 76, maxGap: 154, baseDist: 48, powerDist: 228, chargeMs: 700 },
};

const HEROES: readonly JumpHero[] = ['fox', 'penguin', 'robot'];

export function normalizeConfigJump(raw?: { difficulty?: unknown; hero?: unknown } | null): ConfigJump {
  const difficulty: JumpDifficulty =
    raw?.difficulty === 'easy' || raw?.difficulty === 'normal' || raw?.difficulty === 'hard' ? raw.difficulty : 'normal';
  const hero: JumpHero = HEROES.includes(raw?.hero as JumpHero) ? (raw?.hero as JumpHero) : 'fox';
  return { difficulty, hero };
}

export function jumpSpec(config: ConfigJump): JumpDifficultySpec {
  return DIFF[config.difficulty];
}

export function jumpPerfectRadius(platform: JumpPlatform): number {
  return Math.max(6, platform.width * 0.2);
}

function nextPlatform(rng: Rng, prev: JumpPlatform, spec: JumpDifficultySpec): JumpPlatform {
  const width = Math.round(spec.minWidth + rng.next() * (spec.maxWidth - spec.minWidth));
  const gap = Math.round(spec.minGap + rng.next() * (spec.maxGap - spec.minGap));
  return { x: prev.x + prev.width + gap, width };
}

function ensureAhead(state: StateJump): void {
  const spec = DIFF[state.config.difficulty];
  const rng = new Rng(state.rngState);
  while (state.platforms.length - state.index < 4) {
    const prev = state.platforms[state.platforms.length - 1];
    if (!prev) break;
    state.platforms.push(nextPlatform(rng, prev, spec));
  }
  state.rngState = rng.state;
}

export function createStateJump(seed: number, rawConfig?: { difficulty?: unknown; hero?: unknown } | null): StateJump {
  const config = normalizeConfigJump(rawConfig);
  const spec = DIFF[config.difficulty];
  const rng = new Rng(seed);
  const first: JumpPlatform = { x: 36, width: Math.round((spec.minWidth + spec.maxWidth) / 2) };
  const platforms: JumpPlatform[] = [first];
  for (let i = 0; i < 3; i++) {
    const prev = platforms[platforms.length - 1] as JumpPlatform;
    platforms.push(nextPlatform(rng, prev, spec));
  }
  const state: StateJump = {
    config,
    rngState: rng.state,
    platforms,
    index: 0,
    playerX: first.x + first.width / 2,
    charge: 0,
    charging: false,
    score: 0,
    combo: 0,
    bestCombo: 0,
    status: 'playing',
    lastOffset: 0,
  };
  ensureAhead(state);
  return state;
}

export function tickJump(state: StateJump, dtMs: number): JumpStep {
  if (state.status !== 'playing' || !state.charging || !(dtMs > 0)) return { state, events: [] };
  const spec = DIFF[state.config.difficulty];
  const charge = Math.min(1, state.charge + dtMs / spec.chargeMs);
  if (charge === state.charge) return { state, events: [] };
  return { state: { ...state, charge }, events: [] };
}

export function jumpVelocityForCharge(state: StateJump, charge: number): number {
  const spec = DIFF[state.config.difficulty];
  const c = Math.max(0, Math.min(1, charge));
  return spec.baseDist + c * spec.powerDist;
}

export function dispatchJump(state: StateJump, command: JumpCommand): JumpStep {
  if (state.status !== 'playing') return { state, events: [] };
  if (command.type === 'press') {
    if (state.charging) return { state, events: [] };
    return { state: { ...state, charging: true, charge: 0 }, events: [] };
  }
  if (!state.charging) return { state, events: [] };
  const spec = DIFF[state.config.difficulty];
  const power = state.charge;
  const fromX = state.playerX;
  const toX = fromX + spec.baseDist + power * spec.powerDist;
  const next = state.platforms[state.index + 1];
  const nextState: StateJump = { ...state, charging: false, charge: 0 };
  if (!next || toX < next.x || toX > next.x + next.width) {
    const offset = next ? (toX < next.x ? toX - next.x : toX - (next.x + next.width)) : 0;
    nextState.status = 'over';
    nextState.lastOffset = offset;
    nextState.playerX = toX;
    return {
      state: nextState,
      events: [
        { type: 'jump', fromX, toX, power, landed: false, offset },
        { type: 'over', score: state.score },
      ],
    };
  }
  const center = next.x + next.width / 2;
  const offset = toX - center;
  const perfect = Math.abs(offset) <= jumpPerfectRadius(next);
  const scoreDelta = perfect ? 3 : 1;
  nextState.index = state.index + 1;
  nextState.playerX = toX;
  nextState.score = state.score + scoreDelta;
  nextState.combo = perfect ? state.combo + 1 : 0;
  nextState.bestCombo = Math.max(state.bestCombo, nextState.combo);
  nextState.lastOffset = offset;
  // Trim old platforms once the runway gets long, keeping indices small for replay-friendly state.
  if (nextState.index > 8) {
    const keepFrom = nextState.index - 2;
    nextState.platforms = nextState.platforms.slice(keepFrom);
    nextState.index = 2;
  }
  ensureAhead(nextState);
  return {
    state: nextState,
    events: [
      {
        type: 'jump',
        fromX,
        toX,
        power,
        landed: true,
        perfect,
        scoreDelta,
        combo: nextState.combo,
      },
    ],
  };
}