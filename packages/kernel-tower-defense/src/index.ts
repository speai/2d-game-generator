export type TowerDifficulty = 'easy' | 'normal' | 'hard';
export type TowerMode = 'basic' | 'all';
export type TowerKind = 'arrow' | 'cannon';

export interface ConfigTower {
  difficulty?: TowerDifficulty;
  towers?: TowerMode;
}

export interface ResolvedTowerConfig {
  difficulty: TowerDifficulty;
  towers: TowerMode;
}

export interface TowerSpot {
  id: number;
  x: number;
  y: number;
}

export interface Enemy {
  id: number;
  hp: number;
  maxHp: number;
  dist: number;
  speed: number;
  leaked: boolean;
}

export interface Tower {
  spot: number;
  kind: TowerKind;
  cooldown: number;
  kills: number;
}

export interface StateTower {
  cfg: ResolvedTowerConfig;
  status: 'idle' | 'playing' | 'won' | 'lost';
  wave: number;
  totalWaves: number;
  gold: number;
  lives: number;
  enemies: Enemy[];
  towers: Tower[];
  spawnLeft: number;
  spawnTimer: number;
  nextId: number;
  score: number;
}

export type ActionTower =
  | { type: 'build'; spot: number; kind: TowerKind }
  | { type: 'upgrade'; spot: number }
  | { type: 'start' }
  | { type: 'tick'; dtMs: number };

export type EventTower =
  | { type: 'built'; spot: number; kind: TowerKind }
  | { type: 'spawn'; id: number }
  | { type: 'hit'; enemyId: number; damage: number }
  | { type: 'kill'; enemyId: number; gold: number }
  | { type: 'leak'; enemyId: number }
  | { type: 'wave-clear'; wave: number }
  | { type: 'won' }
  | { type: 'lost' }
  | { type: 'invalid' };

export interface ResultTower {
  state: StateTower;
  events: EventTower[];
}

export const GRID_COLS = 7;
export const GRID_ROWS = 5;
export const PATH: readonly { x: number; y: number }[] = [
  { x: -0.6, y: 2.5 },
  { x: 2.5, y: 2.5 },
  { x: 2.5, y: 0.5 },
  { x: 4.5, y: 0.5 },
  { x: 4.5, y: 4.5 },
  { x: 7.6, y: 4.5 },
];
export const SPOTS: readonly TowerSpot[] = [
  { id: 0, x: 1, y: 1 },
  { id: 1, x: 3, y: 2 },
  { id: 2, x: 5, y: 1 },
  { id: 3, x: 3, y: 4 },
  { id: 4, x: 5, y: 3 },
  { id: 5, x: 1, y: 4 },
];

export const TOWER_COST: Record<TowerKind, number> = { arrow: 20, cannon: 35 };
export const TOWER_STATS: Record<TowerKind, { range: number; damage: number; rate: number }> = {
  arrow: { range: 2.5, damage: 9, rate: 2.4 },
  cannon: { range: 2.1, damage: 18, rate: 0.9 },
};

const SEGMENTS = PATH.slice(1).map((p, i) => {
  const a = PATH[i] as { x: number; y: number };
  return { a, b: p, len: Math.hypot(p.x - a.x, p.y - a.y) };
});
export const PATH_LENGTH = SEGMENTS.reduce((sum, s) => sum + s.len, 0);

export function normalizeConfigTower(cfg: ConfigTower = {}): ResolvedTowerConfig {
  return {
    difficulty: cfg.difficulty === 'easy' || cfg.difficulty === 'hard' ? cfg.difficulty : 'normal',
    towers: cfg.towers === 'basic' ? 'basic' : 'all',
  };
}

export function posAt(dist: number): { x: number; y: number } {
  let d = Math.max(0, Math.min(PATH_LENGTH, dist));
  for (const seg of SEGMENTS) {
    if (d <= seg.len) {
      const t = seg.len === 0 ? 0 : d / seg.len;
      return { x: seg.a.x + (seg.b.x - seg.a.x) * t, y: seg.a.y + (seg.b.y - seg.a.y) * t };
    }
    d -= seg.len;
  }
  const last = PATH[PATH.length - 1] as { x: number; y: number };
  return { x: last.x, y: last.y };
}

export function createStateTower(cfg: ConfigTower = {}, seed = 1): StateTower {
  const r = normalizeConfigTower(cfg);
  const lives = r.difficulty === 'easy' ? 20 : r.difficulty === 'hard' ? 12 : 15;
  const gold = r.difficulty === 'easy' ? 85 : r.difficulty === 'hard' ? 55 : 68;
  void seed;
  return {
    cfg: r,
    status: 'idle',
    wave: 0,
    totalWaves: 3,
    gold,
    lives,
    enemies: [],
    towers: [],
    spawnLeft: 0,
    spawnTimer: 0,
    nextId: 1,
    score: 0,
  };
}

function waveHp(cfg: ResolvedTowerConfig, wave: number): number {
  const base = [18, 30, 46][Math.min(2, Math.max(0, wave - 1))] ?? 46;
  const scale = cfg.difficulty === 'easy' ? 0.8 : cfg.difficulty === 'hard' ? 1.3 : 1;
  return Math.round(base * scale);
}

function enemyCount(cfg: ResolvedTowerConfig, wave: number): number {
  const base = 3 + wave;
  return cfg.difficulty === 'hard' ? base + 1 : base;
}

function cloneState(s: StateTower): StateTower {
  return {
    ...s,
    enemies: s.enemies.map((e) => ({ ...e })),
    towers: s.towers.map((t) => ({ ...t })),
  };
}

export function dispatchTower(state: StateTower, action: ActionTower): ResultTower {
  if (action.type === 'build') {
    if (state.status === 'lost' || state.status === 'won') return { state, events: [{ type: 'invalid' }] };
    const spot = SPOTS.find((s) => s.id === action.spot);
    if (!spot || state.towers.some((t) => t.spot === spot.id)) return { state, events: [{ type: 'invalid' }] };
    if (action.kind === 'cannon' && state.cfg.towers === 'basic') return { state, events: [{ type: 'invalid' }] };
    const cost = TOWER_COST[action.kind];
    if (state.gold < cost) return { state, events: [{ type: 'invalid' }] };
    const next = cloneState(state);
    next.gold -= cost;
    next.towers.push({ spot: spot.id, kind: action.kind, cooldown: 0, kills: 0 });
    return { state: next, events: [{ type: 'built', spot: spot.id, kind: action.kind }] };
  }
  if (action.type === 'upgrade') {
    const existing = state.towers.find((t) => t.spot === action.spot);
    if (!existing || state.gold < 30 || (existing as Tower & { level?: number }).level) return { state, events: [{ type: 'invalid' }] };
    const next = cloneState(state);
    const tower = next.towers.find((t) => t.spot === action.spot) as Tower & { level?: number };
    next.gold -= 30;
    tower.level = 1;
    tower.cooldown = 0;
    return { state: next, events: [{ type: 'built', spot: action.spot, kind: tower.kind }] };
  }
  if (action.type === 'start') {
    if (state.status === 'playing' || state.status === 'lost' || state.status === 'won') return { state, events: [{ type: 'invalid' }] };
    const next = cloneState(state);
    next.wave += 1;
    next.status = 'playing';
    next.spawnLeft = enemyCount(next.cfg, next.wave);
    next.spawnTimer = 0;
    return { state: next, events: [] };
  }
  // tick
  if (state.status !== 'playing') return { state, events: [] };
  const next = cloneState(state);
  const events: EventTower[] = [];
  const dt = Math.max(0, Math.min(1000, action.dtMs)) / 1000;
  const speedScale = next.cfg.difficulty === 'hard' ? 1.15 : next.cfg.difficulty === 'easy' ? 0.9 : 1;
  const speed = 1.45 * speedScale;
  // spawn
  next.spawnTimer -= action.dtMs;
  while (next.spawnLeft > 0 && next.spawnTimer <= 0) {
    const hp = waveHp(next.cfg, next.wave);
    const enemy: Enemy = { id: next.nextId++, hp, maxHp: hp, dist: 0, speed, leaked: false };
    next.enemies.push(enemy);
    next.spawnLeft -= 1;
    next.spawnTimer += 650;
    events.push({ type: 'spawn', id: enemy.id });
  }
  // move enemies
  for (const e of next.enemies) {
    if (e.hp <= 0) continue;
    e.dist += e.speed * dt;
    if (e.dist >= PATH_LENGTH) {
      e.leaked = true;
      next.lives = Math.max(0, next.lives - 1);
      events.push({ type: 'leak', enemyId: e.id });
    }
  }
  next.enemies = next.enemies.filter((e) => e.hp > 0 && !e.leaked);
  // towers fire
  for (const tower of next.towers) {
    tower.cooldown = Math.max(0, tower.cooldown - dt);
    const stats = TOWER_STATS[tower.kind];
    const spot = SPOTS.find((s) => s.id === tower.spot) as TowerSpot;
    const lvl = (tower as Tower & { level?: number }).level ?? 0;
    const damage = stats.damage * (1 + lvl * 0.6);
    const range = stats.range + lvl * 0.25;
    const rate = stats.rate * (1 + lvl * 0.2);
    while (tower.cooldown <= 0) {
      // target furthest enemy in range
      let best: Enemy | undefined;
      let bestDist = -1;
      for (const e of next.enemies) {
        if (e.hp <= 0) continue;
        const p = posAt(e.dist);
        if (Math.hypot(p.x - spot.x, p.y - spot.y) <= range && e.dist > bestDist) {
          best = e;
          bestDist = e.dist;
        }
      }
      if (!best) break;
      best.hp -= damage;
      tower.cooldown += 1 / rate;
      events.push({ type: 'hit', enemyId: best.id, damage });
      if (best.hp <= 0) {
        const reward = 6 + next.wave * 2;
        next.gold += reward;
        next.score += Math.round(best.maxHp);
        tower.kills += 1;
        events.push({ type: 'kill', enemyId: best.id, gold: reward });
      }
    }
    tower.cooldown = Math.max(0, tower.cooldown);
  }
  next.enemies = next.enemies.filter((e) => e.hp > 0);
  if (next.lives <= 0) {
    next.status = 'lost';
    events.push({ type: 'lost' });
  } else if (next.spawnLeft === 0 && next.enemies.length === 0) {
    if (next.wave >= next.totalWaves) {
      next.status = 'won';
      next.score += next.lives * 25 + next.gold;
      events.push({ type: 'won' });
    } else {
      next.status = 'idle';
      next.gold += 12;
      next.score += 50;
      events.push({ type: 'wave-clear', wave: next.wave });
    }
  }
  return { state: next, events };
}