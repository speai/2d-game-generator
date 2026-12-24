import { bfsPath, type Cell } from '@games/board';

export type TowerMazeMapId = 'meadow' | 'dune' | 'frost';
export type TowerMazeRule = 'guard' | 'endless';
export type TowerMazeKind = 'arrow' | 'frost' | 'cannon';
export type MazeEnemyKind = 'wisp' | 'dart' | 'shell' | 'boss';

export interface ConfigTowerMaze {
  map?: TowerMazeMapId;
  rule?: TowerMazeRule;
}

export interface ResolvedTowerMazeConfig {
  map: TowerMazeMapId;
  rule: TowerMazeRule;
}

export interface TowerMazeMapDef {
  id: TowerMazeMapId;
  name: string;
  tagline: string;
  grid: readonly string[];
  rows: number;
  cols: number;
  start: Cell;
  end: Cell;
  coins: number;
  lives: number;
}

function parseMap(id: TowerMazeMapId, name: string, tagline: string, grid: readonly string[], coins: number, lives: number): TowerMazeMapDef {
  let start: Cell = { r: -1, c: -1 };
  let end: Cell = { r: -1, c: -1 };
  grid.forEach((row, r) => {
    for (let c = 0; c < row.length; c += 1) {
      if (row[c] === 'S') start = { r, c };
      if (row[c] === 'E') end = { r, c };
    }
  });
  return { id, name, tagline, grid, rows: grid.length, cols: grid[0]?.length ?? 0, start, end, coins, lives };
}

export const TOWER_MAZE_MAPS: Record<TowerMazeMapId, TowerMazeMapDef> = {
  meadow: parseMap(
    'meadow',
    '青苔门庭',
    '三排矮篱 · 摆塔把入侵者绕成回廊',
    [
      '....S....',
      '.........',
      '..##.##..',
      '.........',
      '.........',
      '..##.##..',
      '.........',
      '.........',
      '..##.##..',
      '.........',
      '....E....',
    ],
    140,
    10,
  ),
  dune: parseMap(
    'dune',
    '风蚀回廊',
    '沙岩立柱 · 一条中轴等待被改写',
    [
      '.........',
      '..#...#..',
      '..#...#..',
      '..#...#..',
      '.........',
      'S.......E',
      '.........',
      '..#...#..',
      '..#...#..',
      '..#...#..',
      '.........',
    ],
    130,
    10,
  ),
  frost: parseMap(
    'frost',
    '霜晶迷阵',
    '双层冰墙 · 只有一条曲径，挡一格就改道',
    [
      '....E....',
      '.##...##.',
      '.##...##.',
      '.........',
      '...###...',
      '.........',
      '...###...',
      '.........',
      '.##...##.',
      '.##...##.',
      '.........',
      '.........',
      '....S....',
    ],
    150,
    10,
  ),
};

export interface TowerSpec {
  kind: TowerMazeKind;
  name: string;
  glyph: string;
  cost: number;
  upgradeCost: number;
  range: number;
  damage: number;
  intervalMs: number;
  slowFactor?: number;
  slowMs?: number;
  splash?: number;
}

export const TOWER_MAZE_TOWERS: Record<TowerMazeKind, TowerSpec> = {
  arrow: { kind: 'arrow', name: '风弦塔', glyph: '弦', cost: 40, upgradeCost: 45, range: 2.7, damage: 9, intervalMs: 480 },
  frost: { kind: 'frost', name: '霜晶塔', glyph: '霜', cost: 55, upgradeCost: 60, range: 2.3, damage: 5, intervalMs: 760, slowFactor: 0.55, slowMs: 1400 },
  cannon: { kind: 'cannon', name: '重炮塔', glyph: '炮', cost: 70, upgradeCost: 75, range: 2.5, damage: 18, intervalMs: 1150, splash: 1.05 },
};

export interface TowerStats {
  range: number;
  damage: number;
  intervalMs: number;
  slowFactor: number;
  slowMs: number;
  splash: number;
}

export function towerMazeStats(kind: TowerMazeKind, level: 1 | 2): TowerStats {
  const spec = TOWER_MAZE_TOWERS[kind];
  const max: TowerStats = {
    range: spec.range + (level >= 2 ? 0.35 : 0),
    damage: Math.round(spec.damage * (level >= 2 ? 1.45 : 1)),
    intervalMs: Math.round(spec.intervalMs * (level >= 2 ? 0.86 : 1)),
    slowFactor: Math.max(0.35, (spec.slowFactor ?? 0.55) - (level >= 2 ? 0.05 : 0)),
    slowMs: (spec.slowMs ?? 0) + (level >= 2 ? 400 : 0),
    splash: (spec.splash ?? 0) + (level >= 2 ? 0.15 : 0),
  };
  return max;
}

export interface EnemySpec {
  name: string;
  glyph: string;
  hp: number;
  speed: number;
  bounty: number;
  leak: number;
}

export const MAZE_ENEMIES: Record<MazeEnemyKind, EnemySpec> = {
  wisp: { name: '莹火虫', glyph: '萤', hp: 24, speed: 0.96, bounty: 7, leak: 1 },
  dart: { name: '风刃雀', glyph: '雀', hp: 18, speed: 1.34, bounty: 8, leak: 1 },
  shell: { name: '石甲龟', glyph: '龟', hp: 56, speed: 0.62, bounty: 12, leak: 1 },
  boss: { name: '苔原巨像', glyph: '像', hp: 260, speed: 0.5, bounty: 46, leak: 3 },
};

export const GUARD_WAVES = 8;

/** Handcrafted guard-mode wave lineups; each list is spawned in order. */
const GUARD_LINEUPS: readonly (readonly MazeEnemyKind[])[] = [
  ['wisp', 'wisp', 'wisp', 'wisp', 'wisp'],
  ['wisp', 'wisp', 'dart', 'wisp', 'wisp', 'dart', 'wisp'],
  ['wisp', 'shell', 'wisp', 'dart', 'shell', 'wisp', 'dart'],
  ['dart', 'wisp', 'shell', 'dart', 'wisp', 'shell', 'dart'],
  ['wisp', 'dart', 'wisp', 'shell', 'wisp', 'dart', 'shell', 'wisp'],
  ['shell', 'dart', 'dart', 'shell', 'wisp', 'dart', 'shell', 'dart'],
  ['dart', 'wisp', 'shell', 'dart', 'wisp', 'shell', 'dart', 'wisp'],
  ['wisp', 'shell', 'dart', 'shell', 'wisp', 'boss', 'wisp', 'dart'],
];

export interface SpawnOrder {
  at: number;
  kind: MazeEnemyKind;
  hpMul: number;
  speedMul: number;
}

export interface MazeEnemy {
  id: number;
  kind: MazeEnemyKind;
  hp: number;
  maxHp: number;
  speed: number;
  bounty: number;
  leak: number;
  /** Last cell occupied (center of the enemy interpolates toward path[1] by t). */
  cell: Cell;
  /** Remaining path starting at `cell` (inclusive). */
  path: Cell[];
  /** Progress in [0, 1) toward path[1]. */
  t: number;
  slowLeftMs: number;
  slowFactor: number;
}

export interface MazeTower {
  id: number;
  r: number;
  c: number;
  kind: TowerMazeKind;
  level: 1 | 2;
  cooldown: number;
}

export interface StateTowerMaze {
  cfg: ResolvedTowerMazeConfig;
  mapId: TowerMazeMapId;
  rule: TowerMazeRule;
  rows: number;
  cols: number;
  coins: number;
  lives: number;
  maxLives: number;
  wave: number;
  totalWaves: number;
  status: 'playing' | 'won' | 'lost';
  waveActive: boolean;
  waveElapsedMs: number;
  spawnQueue: SpawnOrder[];
  spawnIndex: number;
  enemies: MazeEnemy[];
  towers: MazeTower[];
  nextId: number;
  kills: number;
  leaks: number;
  built: number;
  upgrades: number;
  timeMs: number;
}

export type ActionTowerMaze =
  | { type: 'build'; r: number; c: number; kind: TowerMazeKind }
  | { type: 'upgrade'; r: number; c: number }
  | { type: 'startWave' };

export type InvalidReason =
  | 'wall'
  | 'occupied'
  | 'blocked'
  | 'poor'
  | 'max-level'
  | 'no-tower'
  | 'no-wave'
  | 'game-over'
  | 'bad-cell';

export type EventTowerMaze =
  | { type: 'built'; kind: TowerMazeKind; r: number; c: number; cost: number; pathCells: number }
  | { type: 'upgraded'; kind: TowerMazeKind; r: number; c: number; level: 2; cost: number }
  | { type: 'invalid'; reason: InvalidReason }
  | { type: 'wave-start'; wave: number }
  | { type: 'spawn'; id: number; kind: MazeEnemyKind }
  | { type: 'shot'; kind: TowerMazeKind; level: 1 | 2; from: { x: number; y: number }; to: { x: number; y: number }; splash: boolean }
  | { type: 'kill'; id: number; kind: MazeEnemyKind; bounty: number; x: number; y: number }
  | { type: 'leak'; id: number; kind: MazeEnemyKind; leak: number; lives: number }
  | { type: 'wave-clear'; wave: number; bonus: number }
  | { type: 'won' }
  | { type: 'lost' };

export interface ResultTowerMaze {
  state: StateTowerMaze;
  events: EventTowerMaze[];
}

export function normalizeConfigTowerMaze(cfg: ConfigTowerMaze = {}): ResolvedTowerMazeConfig {
  return {
    map: cfg.map === 'dune' || cfg.map === 'frost' ? cfg.map : 'meadow',
    rule: cfg.rule === 'endless' ? 'endless' : 'guard',
  };
}

export function towerMazeMap(id: TowerMazeMapId): TowerMazeMapDef {
  return TOWER_MAZE_MAPS[id];
}

function isWallCell(def: TowerMazeMapDef, r: number, c: number): boolean {
  if (r < 0 || c < 0 || r >= def.rows || c >= def.cols) return true;
  const ch = def.grid[r]?.[c] ?? '#';
  return ch === '#';
}

function towerAt(state: StateTowerMaze, r: number, c: number): MazeTower | undefined {
  return state.towers.find((t) => t.r === r && t.c === c);
}

function passableFor(state: StateTowerMaze, extraR?: number, extraC?: number): (r: number, c: number) => boolean {
  const def = towerMazeMap(state.mapId);
  return (r, c) => {
    if (isWallCell(def, r, c)) return false;
    if (extraR !== undefined && r === extraR && c === extraC) return false;
    return !towerAt(state, r, c);
  };
}

/** Current shortest path from the entrance to the exit through open (tower-free) cells. */
export function currentPath(state: StateTowerMaze): Cell[] {
  const def = towerMazeMap(state.mapId);
  return bfsPath(def, def.start, def.end, passableFor(state)) ?? [];
}

export function pathCellCount(state: StateTowerMaze): number {
  return Math.max(0, currentPath(state).length - 1);
}

export function enemyPosition(enemy: MazeEnemy): { x: number; y: number } {
  const a = enemy.cell;
  const b = enemy.path[1] ?? enemy.cell;
  return { x: a.c + 0.5 + (b.c - a.c) * enemy.t, y: a.r + 0.5 + (b.r - a.r) * enemy.t };
}

function enemyRemaining(enemy: MazeEnemy): number {
  return Math.max(0, enemy.path.length - 1 - enemy.t);
}

function waveLineup(wave: number, rule: TowerMazeRule): { lineup: MazeEnemyKind[]; hpMul: number; speedMul: number } {
  if (rule === 'guard') {
    const lineup = (GUARD_LINEUPS[Math.min(GUARD_LINEUPS.length, Math.max(1, wave)) - 1] ?? ['wisp']).slice();
    return { lineup, hpMul: 1 + 0.08 * (wave - 1), speedMul: 1 + 0.012 * (wave - 1) };
  }
  const lineup: MazeEnemyKind[] = [];
  const wisp = 4 + Math.floor(wave * 1.15);
  const dart = wave >= 2 ? 1 + Math.floor(wave * 0.55) : 0;
  const shell = wave >= 3 ? Math.floor(wave * 0.45) : 0;
  const boss = wave % 5 === 0 ? Math.floor(wave / 5) : 0;
  for (let i = 0; i < wisp; i += 1) lineup.push('wisp');
  for (let i = 0; i < dart; i += 1) lineup.push('dart');
  for (let i = 0; i < shell; i += 1) lineup.push('shell');
  for (let i = 0; i < boss; i += 1) lineup.push('boss');
  // Keep endless waves bounded and readable on a phone screen.
  const limited = lineup.slice(0, 34);
  return { lineup: limited, hpMul: 1 + 0.12 * (wave - 1), speedMul: 1 + 0.02 * (wave - 1) };
}

function buildSpawnQueue(wave: number, rule: TowerMazeRule): SpawnOrder[] {
  const { lineup, hpMul, speedMul } = waveLineup(wave, rule);
  let at = 180;
  const out: SpawnOrder[] = [];
  for (const kind of lineup) {
    out.push({ at, kind, hpMul, speedMul });
    at += kind === 'boss' ? 900 : 560;
  }
  return out;
}

export function createStateTowerMaze(cfg: ConfigTowerMaze = {}, _seed = 1): StateTowerMaze {
  const r = normalizeConfigTowerMaze(cfg);
  const def = towerMazeMap(r.map);
  return {
    cfg: r,
    mapId: r.map,
    rule: r.rule,
    rows: def.rows,
    cols: def.cols,
    coins: def.coins,
    lives: def.lives,
    maxLives: def.lives,
    wave: 0,
    totalWaves: r.rule === 'guard' ? GUARD_WAVES : 0,
    status: 'playing',
    waveActive: false,
    waveElapsedMs: 0,
    spawnQueue: [],
    spawnIndex: 0,
    enemies: [],
    towers: [],
    nextId: 1,
    kills: 0,
    leaks: 0,
    built: 0,
    upgrades: 0,
    timeMs: 0,
  };
}

export function dispatchTowerMaze(state: StateTowerMaze, action: ActionTowerMaze): ResultTowerMaze {
  if (state.status !== 'playing') return { state, events: [{ type: 'invalid', reason: 'game-over' }] };
  if (action.type === 'startWave') {
    if (state.waveActive) return { state, events: [{ type: 'invalid', reason: 'no-wave' }] };
    if (state.rule === 'guard' && state.wave >= state.totalWaves) return { state, events: [{ type: 'invalid', reason: 'no-wave' }] };
    const wave = state.wave + 1;
    const queue = buildSpawnQueue(wave, state.rule);
    const next: StateTowerMaze = {
      ...state,
      wave,
      waveActive: true,
      waveElapsedMs: 0,
      spawnQueue: queue,
      spawnIndex: 0,
    };
    return { state: next, events: [{ type: 'wave-start', wave }] };
  }
  if (action.type === 'build') {
    const def = towerMazeMap(state.mapId);
    const { r, c } = action;
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || c < 0 || r >= def.rows || c >= def.cols) return { state, events: [{ type: 'invalid', reason: 'bad-cell' }] };
    if (isWallCell(def, r, c) || (r === def.start.r && c === def.start.c) || (r === def.end.r && c === def.end.c)) return { state, events: [{ type: 'invalid', reason: 'wall' }] };
    if (towerAt(state, r, c)) return { state, events: [{ type: 'invalid', reason: 'occupied' }] };
    if (state.enemies.some((e) => (e.cell.r === r && e.cell.c === c) || (e.t > 0 && e.path[1] && e.path[1].r === r && e.path[1].c === c))) {
      return { state, events: [{ type: 'invalid', reason: 'occupied' }] };
    }
    const spec = TOWER_MAZE_TOWERS[action.kind];
    if (!spec) return { state, events: [{ type: 'invalid', reason: 'bad-cell' }] };
    if (state.coins < spec.cost) return { state, events: [{ type: 'invalid', reason: 'poor' }] };
    const passable = passableFor(state, r, c);
    if (!bfsPath(def, def.start, def.end, passable)) return { state, events: [{ type: 'invalid', reason: 'blocked' }] };
    // Never strand an enemy in a sealed pocket: every live enemy must still reach the exit.
    for (const e of state.enemies) {
      if (!bfsPath(def, e.cell, def.end, passable)) return { state, events: [{ type: 'invalid', reason: 'blocked' }] };
    }
    const tower: MazeTower = { id: state.nextId, r, c, kind: action.kind, level: 1, cooldown: 0 };
    const next: StateTowerMaze = {
      ...state,
      coins: state.coins - spec.cost,
      towers: [...state.towers, tower],
      nextId: state.nextId + 1,
      built: state.built + 1,
    };
    // Re-route enemies whose next cell is now a tower (or whose shortest route changed).
    next.enemies = state.enemies.map((e) => rerouteEnemy(next, e));
    return { state: next, events: [{ type: 'built', kind: action.kind, r, c, cost: spec.cost, pathCells: pathCellCount(next) }] };
  }
  if (action.type === 'upgrade') {
    const tower = towerAt(state, action.r, action.c);
    if (!tower) return { state, events: [{ type: 'invalid', reason: 'no-tower' }] };
    if (tower.level >= 2) return { state, events: [{ type: 'invalid', reason: 'max-level' }] };
    const cost = TOWER_MAZE_TOWERS[tower.kind].upgradeCost;
    if (state.coins < cost) return { state, events: [{ type: 'invalid', reason: 'poor' }] };
    const next: StateTowerMaze = {
      ...state,
      coins: state.coins - cost,
      upgrades: state.upgrades + 1,
      towers: state.towers.map((t) => (t.id === tower.id ? { ...t, level: 2 as const } : t)),
    };
    return { state: next, events: [{ type: 'upgraded', kind: tower.kind, r: tower.r, c: tower.c, level: 2, cost }] };
  }
  return { state, events: [{ type: 'invalid', reason: 'bad-cell' }] };
}

function rerouteEnemy(state: StateTowerMaze, enemy: MazeEnemy): MazeEnemy {
  const def = towerMazeMap(state.mapId);
  const nextPath = bfsPath(def, enemy.cell, def.end, passableFor(state)) ?? [enemy.cell];
  const oldNext = enemy.path[1];
  const newNext = nextPath[1];
  const changed = !oldNext || !newNext || oldNext.r !== newNext.r || oldNext.c !== newNext.c;
  return { ...enemy, path: nextPath, t: changed ? 0 : enemy.t };
}

function advanceEnemy(state: StateTowerMaze, enemy: MazeEnemy, dtMs: number): { enemy: MazeEnemy; leaked: boolean } {
  const def = towerMazeMap(state.mapId);
  let e: MazeEnemy = { ...enemy };
  let remainingSec = (dtMs / 1000) * (e.slowLeftMs > 0 ? e.slowFactor : 1);
  if (e.slowLeftMs > 0) e.slowLeftMs = Math.max(0, e.slowLeftMs - dtMs);
  let guard = 0;
  while (remainingSec > 0 && guard < 64) {
    guard += 1;
    if (e.path.length <= 1) {
      // At the exit cell.
      return { enemy: e, leaked: true };
    }
    const toNext = (1 - e.t) / Math.max(0.05, e.speed);
    if (remainingSec < toNext) {
      e.t += remainingSec * e.speed;
      remainingSec = 0;
      break;
    }
    remainingSec -= toNext;
    const reached = e.path[1] as Cell;
    e.cell = reached;
    e.path = e.path.slice(1);
    e.t = 0;
    if (e.cell.r === def.end.r && e.cell.c === def.end.c) return { enemy: e, leaked: true };
    // Safety: if something changed and the path is stale, recompute from the new cell.
    if (e.path.length <= 1) {
      e.path = bfsPath(def, e.cell, def.end, passableFor(state)) ?? [e.cell];
    }
  }
  return { enemy: e, leaked: false };
}

function damageEnemy(state: StateTowerMaze, enemies: MazeEnemy[], targetId: number, damage: number, events: EventTowerMaze[], slow?: { factor: number; ms: number }): void {
  const idx = enemies.findIndex((e) => e.id === targetId);
  if (idx < 0) return;
  const e = enemies[idx] as MazeEnemy;
  let next: MazeEnemy = { ...e, hp: e.hp - damage };
  if (slow && slow.ms > 0) {
    // Refresh slow: strongest factor sticks while active, timer takes the larger remainder.
    const factor = next.slowLeftMs > 0 ? Math.min(next.slowFactor, slow.factor) : slow.factor;
    next = { ...next, slowLeftMs: Math.max(next.slowLeftMs, slow.ms), slowFactor: factor };
  }
  if (next.hp <= 0) {
    enemies.splice(idx, 1);
    const pos = enemyPosition(e);
    events.push({ type: 'kill', id: e.id, kind: e.kind, bounty: e.bounty, x: pos.x, y: pos.y });
    state.coins += e.bounty;
    state.kills += 1;
    // `enemies` is the caller's working copy; the caller reassigns it after damage resolution.
    return;
  }
  enemies[idx] = next;
}

/**
 * Advance the simulation by `dtMs`. Only spawns and moves enemies while a wave
 * is active; tower cooldowns also tick between waves so freshly built towers
 * are ready for the next wave.
 */
export function stepTowerMaze(state: StateTowerMaze, dtMs: number): ResultTowerMaze {
  const events: EventTowerMaze[] = [];
  if (state.status !== 'playing' || !Number.isFinite(dtMs) || dtMs <= 0) return { state, events };
  const dt = Math.min(120, dtMs);
  let next: StateTowerMaze = {
    ...state,
    timeMs: state.timeMs + dt,
    enemies: state.enemies.map((e) => ({ ...e })),
    towers: state.towers.map((t) => ({ ...t })),
  };
  if (!next.waveActive) return { state: next, events };

  next.waveElapsedMs += dt;
  while (next.spawnIndex < next.spawnQueue.length && (next.spawnQueue[next.spawnIndex] as SpawnOrder).at <= next.waveElapsedMs) {
    const order = next.spawnQueue[next.spawnIndex] as SpawnOrder;
    next.spawnIndex += 1;
    const def = towerMazeMap(next.mapId);
    const base = MAZE_ENEMIES[order.kind];
    const path = bfsPath(def, def.start, def.end, passableFor(next)) ?? [def.start];
    const hp = Math.round(base.hp * order.hpMul);
    const enemy: MazeEnemy = {
      id: next.nextId,
      kind: order.kind,
      hp,
      maxHp: hp,
      speed: base.speed * order.speedMul,
      bounty: base.bounty,
      leak: base.leak,
      cell: { ...def.start },
      path: path.map((p) => ({ ...p })),
      t: 0,
      slowLeftMs: 0,
      slowFactor: 1,
    };
    next.nextId += 1;
    next.enemies.push(enemy);
    events.push({ type: 'spawn', id: enemy.id, kind: enemy.kind });
  }

  // Move enemies.
  const survivors: MazeEnemy[] = [];
  for (const e of next.enemies) {
    const moved = advanceEnemy(next, e, dt);
    if (moved.leaked) {
      next.leaks += 1;
      next.lives = Math.max(0, next.lives - e.leak);
      events.push({ type: 'leak', id: e.id, kind: e.kind, leak: e.leak, lives: next.lives });
      if (next.lives <= 0) break;
    } else {
      survivors.push(moved.enemy);
    }
  }
  if (next.lives <= 0) {
    next.status = 'lost';
    next.waveActive = false;
    next.enemies = [];
    events.push({ type: 'lost' });
    return { state: next, events };
  }
  next.enemies = survivors;

  // Towers fire.
  for (const tower of next.towers) {
    tower.cooldown = Math.max(0, tower.cooldown - dt);
    if (tower.cooldown > 0) continue;
    const stats = towerMazeStats(tower.kind, tower.level);
    const from = { x: tower.c + 0.5, y: tower.r + 0.5 };
    let target: MazeEnemy | null = null;
    let bestRemain = Number.POSITIVE_INFINITY;
    for (const e of next.enemies) {
      const pos = enemyPosition(e);
      const dist = Math.hypot(pos.x - from.x, pos.y - from.y);
      if (dist > stats.range + 0.25) continue;
      const remain = enemyRemaining(e);
      if (remain < bestRemain || (remain === bestRemain && target !== null && e.id < target.id)) {
        bestRemain = remain;
        target = e;
      }
    }
    if (!target) {
      tower.cooldown = 0;
      continue;
    }
    tower.cooldown = stats.intervalMs;
    const hitPos = enemyPosition(target);
    const splash = tower.kind === 'cannon' && stats.splash > 0;
    events.push({ type: 'shot', kind: tower.kind, level: tower.level, from, to: hitPos, splash });
    if (splash) {
      const inBlast = next.enemies.filter((e) => {
        const p = enemyPosition(e);
        return Math.hypot(p.x - hitPos.x, p.y - hitPos.y) <= stats.splash;
      });
      for (const e of inBlast) damageEnemy(next, next.enemies, e.id, stats.damage, events, tower.kind === 'frost' ? { factor: stats.slowFactor, ms: stats.slowMs } : undefined);
    } else {
      damageEnemy(next, next.enemies, target.id, stats.damage, events, tower.kind === 'frost' ? { factor: stats.slowFactor, ms: stats.slowMs } : undefined);
    }
  }

  // Wave cleared?
  if (next.waveActive && next.spawnIndex >= next.spawnQueue.length && next.enemies.length === 0) {
    next.waveActive = false;
    const bonus = 14 + next.wave * 4;
    next.coins += bonus;
    events.push({ type: 'wave-clear', wave: next.wave, bonus });
    if (next.rule === 'guard' && next.wave >= next.totalWaves) {
      next.status = 'won';
      events.push({ type: 'won' });
    }
  }
  return { state: next, events };
}

export function towerMazeScore(state: StateTowerMaze): number {
  return state.kills * 10 + state.wave * 55 + state.lives * 8 + state.coins;
}

export function towerMazeSummary(state: StateTowerMaze): { score: number; wave: number; kills: number; leaks: number; lives: number; towers: number; pathCells: number } {
  return {
    score: towerMazeScore(state),
    wave: state.wave,
    kills: state.kills,
    leaks: state.leaks,
    lives: state.lives,
    towers: state.towers.length,
    pathCells: pathCellCount(state),
  };
}