/**
 * kernel-fishing — deterministic pond/lake/river fishing loop.
 *
 * Cast timing sets waiting time, rarity odds and bite window; waiting turns into a bite;
 * hooking opens a hold/release tension minigame (hold to reel, ease off to avoid snapping
 * the line). Each session is eight casts; caught fish return species, weight and points.
 * Fish names are common public-domain species; all numbers and behaviours are original.
 */

export type FishWater = 'pond' | 'lake' | 'river';
export type FishRod = 'bamboo' | 'carbon';
export type FishRarity = 1 | 2 | 3;
export type FishPhase = 'ready' | 'waiting' | 'bite' | 'reeling' | 'result';

export interface FishSpecies {
  id: string;
  name: string;
  rarity: FishRarity;
  basePoints: number;
  minG: number;
  maxG: number;
  /** Tension growth multiplier. */
  pull: number;
  /** Struggle oscillation tempo. */
  agility: number;
  /** Body hue for procedural rendering. */
  hue: number;
}

export const FISH_W = 360;
export const FISH_H = 520;
export const FISH_CASTS = 8;
export const FISH_REEL_SUBSTEP_MS = 20;

export const FISH_SPECIES: Record<FishWater, readonly FishSpecies[]> = {
  pond: [
    { id: 'crucian', name: '鲫鱼', rarity: 1, basePoints: 40, minG: 120, maxG: 650, pull: 0.82, agility: 0.9, hue: 38 },
    { id: 'grass-carp', name: '草鱼', rarity: 2, basePoints: 90, minG: 900, maxG: 4200, pull: 1.02, agility: 0.8, hue: 92 },
    { id: 'common-carp', name: '鲤鱼', rarity: 2, basePoints: 110, minG: 800, maxG: 5000, pull: 1.12, agility: 0.75, hue: 18 },
    { id: 'koi', name: '锦鲤', rarity: 3, basePoints: 260, minG: 700, maxG: 3600, pull: 1.18, agility: 1.0, hue: 8 },
  ],
  lake: [
    { id: 'bream', name: '鳊鱼', rarity: 1, basePoints: 50, minG: 250, maxG: 1100, pull: 0.85, agility: 0.9, hue: 190 },
    { id: 'black-carp', name: '青鱼', rarity: 2, basePoints: 130, minG: 1500, maxG: 8000, pull: 1.25, agility: 0.7, hue: 215 },
    { id: 'mandarin', name: '鳜鱼', rarity: 3, basePoints: 240, minG: 400, maxG: 1800, pull: 1.05, agility: 1.15, hue: 30 },
    { id: 'golden-carp', name: '金鳞鲤', rarity: 3, basePoints: 300, minG: 1200, maxG: 5200, pull: 1.28, agility: 0.95, hue: 45 },
  ],
  river: [
    { id: 'catfish', name: '鲶鱼', rarity: 1, basePoints: 60, minG: 400, maxG: 2200, pull: 0.95, agility: 0.85, hue: 265 },
    { id: 'bass', name: '鲈鱼', rarity: 2, basePoints: 110, minG: 300, maxG: 1900, pull: 1.05, agility: 1.15, hue: 150 },
    { id: 'trout', name: '溪鳟', rarity: 2, basePoints: 130, minG: 250, maxG: 1500, pull: 1.0, agility: 1.25, hue: 330 },
    { id: 'sturgeon', name: '鲟鱼', rarity: 3, basePoints: 320, minG: 1800, maxG: 9000, pull: 1.35, agility: 0.85, hue: 205 },
  ],
};

export interface ConfigFishing {
  water: FishWater;
  rod: FishRod;
}

export interface WaterTuning {
  waitMult: number;
  rareMult: number;
  label: string;
}

export interface RodTuning {
  /** Tension growth multiplier (<1 is more forgiving). */
  tension: number;
  /** Reel progress multiplier. */
  progress: number;
  /** Bite reaction window multiplier. */
  biteMult: number;
  /** Rare species weight multiplier. */
  rareMult: number;
  label: string;
}

export const FISH_WATER_TUNING: Record<FishWater, WaterTuning> = {
  pond: { waitMult: 1.0, rareMult: 1.0, label: '池塘' },
  lake: { waitMult: 1.08, rareMult: 1.12, label: '湖泊' },
  river: { waitMult: 0.85, rareMult: 1.05, label: '溪流' },
};

export const FISH_ROD_TUNING: Record<FishRod, RodTuning> = {
  bamboo: { tension: 1.0, progress: 1.0, biteMult: 1.0, rareMult: 1.0, label: '竹竿' },
  carbon: { tension: 0.8, progress: 1.08, biteMult: 1.16, rareMult: 1.12, label: '碳素竿' },
};

export interface FishOutcome {
  type: 'caught' | 'escaped';
  species: FishSpecies | null;
  name: string;
  weightG: number;
  points: number;
  reason: 'landed' | 'late' | 'snap';
}

export interface StateFishing {
  config: ConfigFishing;
  water: FishWater;
  rod: FishRod;
  status: 'playing' | 'over';
  phase: FishPhase;
  castsTotal: number;
  castsLeft: number;
  score: number;
  caughtCount: number;
  totalWeightG: number;
  bestWeightG: number;
  castAccuracy: number;
  castQuality: number;
  waitMs: number;
  waitTotalMs: number;
  biteLeftMs: number;
  biteTotalMs: number;
  fish: FishSpecies | null;
  fishWeightG: number;
  progress: number;
  tension: number;
  hold: boolean;
  reelMs: number;
  lastOutcome: FishOutcome | null;
  rngState: number;
}

export type FishingCommand =
  | { type: 'cast'; timing: number }
  | { type: 'hook' }
  | { type: 'reel'; hold: boolean }
  | { type: 'next' };

export type FishingEvent =
  | { type: 'cast'; accuracy: number; waitMs: number }
  | { type: 'bite'; fish: FishSpecies; windowMs: number }
  | { type: 'hooked'; fish: FishSpecies }
  | { type: 'caught'; fish: FishSpecies; weightG: number; points: number; score: number }
  | { type: 'escaped'; reason: 'late' | 'snap'; fish: FishSpecies | null; castsLeft: number }
  | { type: 'over'; score: number; caughtCount: number; totalWeightG: number; bestWeightG: number };

export interface FishingStep {
  state: StateFishing;
  events: FishingEvent[];
}

export function normalizeConfigFishing(raw?: { water?: unknown; rod?: unknown } | null): ConfigFishing {
  const w = raw?.water;
  const water: FishWater = w === 'pond' || w === 'river' ? w : 'lake';
  const r = raw?.rod;
  const rod: FishRod = r === 'bamboo' ? 'bamboo' : 'carbon';
  return { water, rod };
}

export function createStateFishing(seed: number, rawConfig?: { water?: unknown; rod?: unknown } | null): StateFishing {
  const config = normalizeConfigFishing(rawConfig);
  return {
    config,
    water: config.water,
    rod: config.rod,
    status: 'playing',
    phase: 'ready',
    castsTotal: FISH_CASTS,
    castsLeft: FISH_CASTS,
    score: 0,
    caughtCount: 0,
    totalWeightG: 0,
    bestWeightG: 0,
    castAccuracy: 0,
    castQuality: 0,
    waitMs: 0,
    waitTotalMs: 0,
    biteLeftMs: 0,
    biteTotalMs: 0,
    fish: null,
    fishWeightG: 0,
    progress: 0,
    tension: 0,
    hold: false,
    reelMs: 0,
    lastOutcome: null,
    rngState: (seed >>> 0) || 1,
  };
}

function cloneState(s: StateFishing): StateFishing {
  return {
    ...s,
    config: { ...s.config },
    fish: s.fish ? { ...s.fish } : null,
    lastOutcome: s.lastOutcome ? { ...s.lastOutcome, species: s.lastOutcome.species ? { ...s.lastOutcome.species } : null } : null,
  };
}

function nextRandom(s: StateFishing): number {
  s.rngState = (Math.imul(s.rngState, 1664525) + 1013904223) >>> 0;
  return s.rngState / 4294967296;
}

export function fishAccuracy(timing: number): number {
  const t = Number.isFinite(timing) ? Math.max(0, Math.min(1, timing)) : 0;
  return Math.max(0, 1 - Math.abs(t - 0.5) * 2);
}

/** Picks a species using rarity weights shifted by cast accuracy and rod quality. */
export function pickFishWithRandom(water: FishWater, rod: FishRod, accuracy: number, r1: number, r2: number): FishSpecies {
  const pool = FISH_SPECIES[water];
  const rareBoost = (0.55 + 0.95 * accuracy) * FISH_ROD_TUNING[rod].rareMult;
  const weights = pool.map((f) => {
    if (f.rarity === 1) return Math.max(6, 78 - 36 * accuracy);
    if (f.rarity === 2) return 34 + 6 * accuracy;
    return 9 * rareBoost;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = Math.max(0, Math.min(0.999999, r1)) * total;
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i] as number;
    if (roll <= 0) return pool[i] as FishSpecies;
  }
  void r2;
  return pool[pool.length - 1] as FishSpecies;
}

export function fishPoints(species: FishSpecies, weightG: number): number {
  return species.basePoints + Math.round(weightG / 50);
}

function finishOutcome(state: StateFishing, type: 'caught' | 'escaped', reason: FishOutcome['reason'], events: FishingEvent[]): void {
  const species = state.fish;
  state.castsLeft = Math.max(0, state.castsLeft - 1);
  state.hold = false;
  state.phase = 'result';
  if (type === 'caught' && species) {
    const pts = fishPoints(species, state.fishWeightG);
    state.score += pts;
    state.caughtCount += 1;
    state.totalWeightG += state.fishWeightG;
    state.bestWeightG = Math.max(state.bestWeightG, state.fishWeightG);
    state.lastOutcome = {
      type: 'caught',
      species: { ...species },
      name: species.name,
      weightG: state.fishWeightG,
      points: pts,
      reason,
    };
    events.push({
      type: 'caught',
      fish: { ...species },
      weightG: state.fishWeightG,
      points: pts,
      score: state.score,
    });
  } else {
    state.lastOutcome = {
      type: 'escaped',
      species: species ? { ...species } : null,
      name: species ? species.name : '鱼',
      weightG: state.fishWeightG,
      points: 0,
      reason,
    };
    events.push({ type: 'escaped', reason: reason === 'late' ? 'late' : 'snap', fish: species ? { ...species } : null, castsLeft: state.castsLeft });
  }
}

function reelStep(state: StateFishing, dtMs: number, events: FishingEvent[]): void {
  const fish = state.fish;
  if (!fish) return;
  let remaining = dtMs;
  while (remaining > 1e-9 && state.phase === 'reeling') {
    const stepMs = Math.min(remaining, FISH_REEL_SUBSTEP_MS);
    remaining -= stepMs;
    const dt = stepMs / 1000;
    const rodTune = FISH_ROD_TUNING[state.rod];
    state.reelMs += stepMs;
    if (state.hold) {
      const struggle = 0.65 + 0.35 * Math.sin((state.reelMs / 1000) * 2.4 * fish.agility + fish.hue);
      const pull = fish.pull * (0.55 + 0.55 * struggle);
      state.progress += dt * (0.36 * rodTune.progress) / (0.72 + fish.pull * 0.28);
      state.tension += dt * (0.26 + 0.5 * pull) * rodTune.tension;
    } else {
      state.tension -= dt * 0.62;
      state.progress -= dt * 0.04;
    }
    state.progress = Math.max(0, Math.min(1, state.progress));
    state.tension = Math.max(0, state.tension);
    if (state.tension >= 1) {
      state.tension = 1;
      finishOutcome(state, 'escaped', 'snap', events);
    } else if (state.progress >= 1) {
      state.progress = 1;
      finishOutcome(state, 'caught', 'landed', events);
    }
  }
}

export function dispatchFishing(state: StateFishing, command: FishingCommand): FishingStep {
  const events: FishingEvent[] = [];
  const next = cloneState(state);
  if (next.status !== 'playing') return { state: next, events };

  if (command.type === 'cast' && next.phase === 'ready') {
    const waterTune = FISH_WATER_TUNING[next.water];
    const rodTune = FISH_ROD_TUNING[next.rod];
    const accuracy = fishAccuracy(command.timing);
    const r1 = nextRandom(next);
    const r2 = nextRandom(next);
    const r3 = nextRandom(next);
    const waitMs = Math.round((620 + 480 * (1 - accuracy) + 420 * r1) * waterTune.waitMult);
    const species = pickFishWithRandom(next.water, next.rod, accuracy, r2, r3);
    const span = species.maxG - species.minG;
    const weightG = Math.round(species.minG + span * (0.25 + 0.5 * r3) * (0.72 + 0.38 * accuracy));
    next.castAccuracy = accuracy;
    next.castQuality = Math.round(accuracy * 100);
    next.fish = species;
    next.fishWeightG = Math.max(species.minG, Math.min(species.maxG, weightG));
    next.waitTotalMs = waitMs;
    next.waitMs = waitMs;
    next.biteTotalMs = Math.round((920 + 320 * accuracy) * rodTune.biteMult);
    next.biteLeftMs = 0;
    next.progress = 0;
    next.tension = 0;
    next.hold = false;
    next.reelMs = 0;
    next.lastOutcome = null;
    next.phase = 'waiting';
    events.push({ type: 'cast', accuracy, waitMs });
    return { state: next, events };
  }

  if (command.type === 'hook' && next.phase === 'bite' && next.fish) {
    next.phase = 'reeling';
    next.hold = false;
    next.progress = 0;
    next.tension = 0;
    next.reelMs = 0;
    events.push({ type: 'hooked', fish: { ...next.fish } });
    return { state: next, events };
  }

  if (command.type === 'reel' && next.phase === 'reeling') {
    next.hold = Boolean(command.hold);
    return { state: next, events };
  }

  if (command.type === 'next' && next.phase === 'result') {
    if (next.castsLeft <= 0) {
      next.status = 'over';
      events.push({
        type: 'over',
        score: next.score,
        caughtCount: next.caughtCount,
        totalWeightG: next.totalWeightG,
        bestWeightG: next.bestWeightG,
      });
      return { state: next, events };
    }
    next.phase = 'ready';
    next.fish = null;
    next.fishWeightG = 0;
    next.progress = 0;
    next.tension = 0;
    next.hold = false;
    next.reelMs = 0;
    next.waitMs = 0;
    next.biteLeftMs = 0;
  }
  return { state: next, events };
}

export function tickFishing(state: StateFishing, dtMs: number): FishingStep {
  const events: FishingEvent[] = [];
  const next = cloneState(state);
  if (next.status !== 'playing') return { state: next, events };
  const dt = Math.max(0, Number.isFinite(dtMs) ? dtMs : 0);
  if (dt <= 0) return { state: next, events };

  if (next.phase === 'waiting') {
    next.waitMs = Math.max(0, next.waitMs - dt);
    if (next.waitMs <= 0 && next.fish) {
      next.phase = 'bite';
      next.biteLeftMs = next.biteTotalMs;
      events.push({ type: 'bite', fish: { ...next.fish }, windowMs: next.biteTotalMs });
    }
  } else if (next.phase === 'bite') {
    next.biteLeftMs = Math.max(0, next.biteLeftMs - dt);
    if (next.biteLeftMs <= 0) {
      finishOutcome(next, 'escaped', 'late', events);
    }
  } else if (next.phase === 'reeling') {
    reelStep(next, dt, events);
  }
  return { state: next, events };
}

/** A deterministic, human-friendly pulse pattern for UI hints: hold while true, ease off while false. */
export function fishingSuggestedHold(elapsedMs: number, agility = 1): boolean {
  const phase = ((elapsedMs / 1000) * 2.4 * agility) % (Math.PI * 2);
  return Math.sin(phase) > -0.25;
}