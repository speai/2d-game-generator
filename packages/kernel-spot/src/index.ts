// @games/kernel-spot — spot-the-difference (0.13.0).
// Pure state + scene geometry. SVG artwork lives in the template and maps each
// selected candidate id to a visible change on the right-hand panel.
import { Rng } from '@games/core';

export type SpotSceneId = 'garden' | 'camp';
export type SpotCount = 5 | 7;

export const SPOT_WIDTH = 360;
export const SPOT_HEIGHT = 270;
/** Logical-pixel hit radius around each difference centre. */
export const SPOT_HIT_RADIUS = 32;

export interface SpotCandidate {
  id: string;
  x: number;
  y: number;
}

export interface SpotSceneDef {
  id: SpotSceneId;
  name: string;
  width: number;
  height: number;
  spots: readonly SpotCandidate[];
}

export const SPOT_SCENES: Record<SpotSceneId, SpotSceneDef> = {
  garden: {
    id: 'garden',
    name: '午后花园',
    width: SPOT_WIDTH,
    height: SPOT_HEIGHT,
    spots: [
      { id: 'sun', x: 58, y: 46 },
      { id: 'cloud', x: 228, y: 44 },
      { id: 'kite', x: 302, y: 70 },
      { id: 'butterfly', x: 152, y: 112 },
      { id: 'bench', x: 178, y: 200 },
      { id: 'flower', x: 250, y: 190 },
      { id: 'ball', x: 316, y: 236 },
    ],
  },
  camp: {
    id: 'camp',
    name: '星空营地',
    width: SPOT_WIDTH,
    height: SPOT_HEIGHT,
    spots: [
      { id: 'moon', x: 58, y: 48 },
      { id: 'star', x: 214, y: 42 },
      { id: 'flag', x: 158, y: 118 },
      { id: 'tent', x: 108, y: 190 },
      { id: 'lantern', x: 300, y: 140 },
      { id: 'fire', x: 234, y: 206 },
      { id: 'bush', x: 318, y: 228 },
    ],
  },
};

export interface ConfigSpot {
  scene: SpotSceneId;
  spots: SpotCount;
}

const SCENES: readonly SpotSceneId[] = ['garden', 'camp'];
const COUNTS: readonly SpotCount[] = [5, 7];

export function normalizeConfigSpot(raw?: { scene?: unknown; spots?: unknown } | null): ConfigSpot {
  const scene: SpotSceneId = SCENES.includes(raw?.scene as SpotSceneId) ? (raw?.scene as SpotSceneId) : 'garden';
  const count = Number(raw?.spots);
  const spots: SpotCount = (COUNTS as readonly number[]).includes(count) ? (count as SpotCount) : 5;
  return { scene, spots };
}

export interface StateSpot {
  config: ConfigSpot;
  seed: number;
  /** Candidate ids chosen as differences for this run (shuffled order). */
  selected: string[];
  /** Candidate ids already found, in discovery order. */
  found: string[];
  /** Candidate ids already revealed by hints (each hint is charged once). */
  hinted: string[];
  misses: number;
  clicks: number;
  hints: number;
  status: 'playing' | 'won';
}

export type SpotCommand = { type: 'click'; x: number; y: number } | { type: 'hint' };

export type SpotEvent =
  | { type: 'found'; id: string; remaining: number }
  | { type: 'miss'; misses: number }
  | { type: 'hint'; id: string; misses: number }
  | { type: 'won'; misses: number; clicks: number; hints: number };

export interface SpotStep {
  state: StateSpot;
  events: SpotEvent[];
}

export function spotScene(config: ConfigSpot): SpotSceneDef {
  return SPOT_SCENES[config.scene];
}

export function spotCandidate(config: ConfigSpot, id: string): SpotCandidate | undefined {
  return spotScene(config).spots.find((s) => s.id === id);
}

export function createStateSpot(seed: number, rawConfig?: { scene?: unknown; spots?: unknown } | null): StateSpot {
  const config = normalizeConfigSpot(rawConfig);
  const rng = new Rng(seed);
  const shuffled = rng.shuffle(spotScene(config).spots.map((s) => s.id));
  return {
    config,
    seed,
    selected: shuffled.slice(0, config.spots),
    found: [],
    hinted: [],
    misses: 0,
    clicks: 0,
    hints: 0,
    status: 'playing',
  };
}

export function spotScore(state: Pick<StateSpot, 'misses'>): number {
  return Math.max(0, 1000 - state.misses * 80);
}

function finishIfDone(state: StateSpot, events: SpotEvent[]): StateSpot {
  if (state.found.length < state.selected.length) return state;
  events.push({ type: 'won', misses: state.misses, clicks: state.clicks, hints: state.hints });
  return { ...state, status: 'won' };
}

export function dispatchSpot(state: StateSpot, command: SpotCommand): SpotStep {
  if (state.status === 'won') return { state, events: [] };
  const scene = spotScene(state.config);

  if (command.type === 'hint') {
    const nextId = state.selected.find((id) => !state.found.includes(id) && !state.hinted.includes(id));
    if (!nextId) return { state, events: [] };
    const misses = state.misses + 1;
    return {
      state: { ...state, misses, hints: state.hints + 1, hinted: [...state.hinted, nextId] },
      events: [{ type: 'hint', id: nextId, misses }],
    };
  }

  if (command.type !== 'click') return { state, events: [] };
  const { x, y } = command;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return { state, events: [] };

  const radius = SPOT_HIT_RADIUS;
  const hit = (id: string): boolean => {
    const spot = scene.spots.find((s) => s.id === id);
    if (!spot) return false;
    const dx = spot.x - x;
    const dy = spot.y - y;
    return dx * dx + dy * dy <= radius * radius;
  };

  // Clicking an already-found spot is ignored (no penalty, no click count).
  if (state.found.some(hit)) return { state, events: [] };

  const target = state.selected.find((id) => !state.found.includes(id) && hit(id));
  const clicks = state.clicks + 1;
  if (target) {
    const found = [...state.found, target];
    const events: SpotEvent[] = [{ type: 'found', id: target, remaining: state.selected.length - found.length }];
    const next = finishIfDone({ ...state, found, clicks }, events);
    return { state: next, events };
  }
  const misses = state.misses + 1;
  return {
    state: { ...state, misses, clicks },
    events: [{ type: 'miss', misses }],
  };
}