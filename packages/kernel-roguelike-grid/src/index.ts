import { Rng } from '@games/core';
import { addGold, applyModifier, createRun, damageRun, healRun, statValue, type RogueRunState } from '@games/roguelike';

export type DungeonSize = 'small' | 'large';
export type DungeonEnemies = 'few' | 'many';

export interface ConfigRoguelikeGrid {
  dungeon?: DungeonSize;
  enemies?: DungeonEnemies;
}

export interface ResolvedRoguelikeGridConfig {
  dungeon: DungeonSize;
  enemies: DungeonEnemies;
}

export interface EnemyCell {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  atk: number;
}

export interface PickupCell {
  x: number;
  y: number;
  kind: 'potion' | 'relic';
  taken: boolean;
}

export interface StateRoguelikeGrid {
  cfg: ResolvedRoguelikeGridConfig;
  size: number;
  walls: boolean[];
  player: { x: number; y: number };
  exit: { x: number; y: number };
  enemies: EnemyCell[];
  pickups: PickupCell[];
  run: RogueRunState;
  turn: number;
  status: 'playing' | 'won' | 'lost';
  log: string;
}

export type ActionRoguelikeGrid = { type: 'move'; dx: number; dy: number };

export type EventRoguelikeGrid =
  | { type: 'step' }
  | { type: 'blocked' }
  | { type: 'attack'; enemyId: number; damage: number }
  | { type: 'kill'; enemyId: number }
  | { type: 'hurt'; damage: number }
  | { type: 'pickup'; kind: 'potion' | 'relic'; text: string }
  | { type: 'won' }
  | { type: 'lost' };

export interface ResultRoguelikeGrid {
  state: StateRoguelikeGrid;
  events: EventRoguelikeGrid[];
}

export function normalizeConfigRoguelikeGrid(cfg: ConfigRoguelikeGrid = {}): ResolvedRoguelikeGridConfig {
  return {
    dungeon: cfg.dungeon === 'large' ? 'large' : 'small',
    enemies: cfg.enemies === 'many' ? 'many' : 'few',
  };
}

function buildWalls(size: number, seed: number): boolean[] {
  const walls = Array.from({ length: size * size }, () => false);
  const rng = new Rng(seed >>> 0);
  const idx = (x: number, y: number) => y * size + x;
  // border
  for (let i = 0; i < size; i++) {
    walls[idx(i, 0)] = true;
    walls[idx(i, size - 1)] = true;
    walls[idx(0, i)] = true;
    walls[idx(size - 1, i)] = true;
  }
  // keep player start, exit, pickups and enemy posts free of pillars
  const safe = new Set<string>([
    '1,1', '2,1', '1,2',
    `${size - 2},${size - 2}`, `${size - 3},1`, `1,${size - 2}`,
  ]);
  const posts = size <= 6 ? ['4,1', '3,3', '4,4', '2,4', '3,2'] : ['5,1', '3,3', '5,5', '2,5', '4,2'];
  for (const post of posts) safe.add(post);
  // a few pillars leaving corridors open
  const pillars = size <= 6 ? 3 : 5;
  let placed = 0;
  let guard = 0;
  while (placed < pillars && guard++ < 60) {
    const x = rng.int(2, size - 2);
    const y = rng.int(2, size - 2);
    if (safe.has(`${x},${y}`)) continue;
    if (walls[idx(x, y)]) continue;
    walls[idx(x, y)] = true;
    placed++;
  }
  return walls;
}

export function createStateRoguelikeGrid(cfg: ConfigRoguelikeGrid = {}, seed = 1): StateRoguelikeGrid {
  const r = normalizeConfigRoguelikeGrid(cfg);
  const size = r.dungeon === 'large' ? 8 : 6;
  const s = seed >>> 0;
  const walls = buildWalls(size, s ^ 0x9e3779b9);
  const run = createRun(s, { maxHp: 40, floors: 1 });
  const enemyCount = r.enemies === 'many' ? (size <= 6 ? 4 : 5) : size <= 6 ? 2 : 3;
  const enemySpots = size <= 6 ? [{ x: 4, y: 1 }, { x: 3, y: 3 }, { x: 4, y: 4 }, { x: 2, y: 4 }, { x: 3, y: 2 }] : [{ x: 5, y: 1 }, { x: 3, y: 3 }, { x: 5, y: 5 }, { x: 2, y: 5 }, { x: 4, y: 2 }];
  const freeEnemySpots = enemySpots.filter((p) => !walls[p.y * size + p.x]);
  const enemies: EnemyCell[] = freeEnemySpots.slice(0, enemyCount).map((p, i) => ({ id: i + 1, x: p.x, y: p.y, hp: 12, maxHp: 12, atk: 4 }));
  const pickups: PickupCell[] = [
    { x: size - 3, y: 1, kind: 'potion', taken: false },
    { x: 1, y: size - 2, kind: 'relic', taken: false },
  ];
  return {
    cfg: r,
    size,
    walls,
    player: { x: 1, y: 1 },
    exit: { x: size - 2, y: size - 2 },
    enemies,
    pickups,
    run,
    turn: 0,
    status: 'playing',
    log: '探索地牢 · 击败怪物找到出口',
  };
}

function wallAt(s: StateRoguelikeGrid, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= s.size || y >= s.size) return true;
  return s.walls[y * s.size + x] === true;
}

function clone(s: StateRoguelikeGrid): StateRoguelikeGrid {
  return { ...s, player: { ...s.player }, enemies: s.enemies.map((e) => ({ ...e })), pickups: s.pickups.map((p) => ({ ...p })) };
}

export function dispatchRoguelikeGrid(state: StateRoguelikeGrid, action: ActionRoguelikeGrid): ResultRoguelikeGrid {
  if (state.status !== 'playing') return { state, events: [] };
  const dx = Math.sign(action.dx);
  const dy = Math.sign(action.dy);
  if ((dx === 0 && dy === 0) || (dx !== 0 && dy !== 0)) return { state, events: [{ type: 'blocked' }] };
  const next = clone(state);
  const events: EventRoguelikeGrid[] = [];
  const nx = next.player.x + dx;
  const ny = next.player.y + dy;
  if (wallAt(next, nx, ny)) {
    return { state, events: [{ type: 'blocked' }] };
  }
  const target = next.enemies.find((e) => e.x === nx && e.y === ny);
  if (target) {
    const dmg = Math.max(1, Math.round(statValue(next.run, 'damage', 6)));
    target.hp -= dmg;
    events.push({ type: 'attack', enemyId: target.id, damage: dmg });
    if (target.hp <= 0) {
      next.enemies = next.enemies.filter((e) => e.id !== target.id);
      next.run = addGold(next.run, 8);
      next.log = `击败怪物 +8 金币`;
      events.push({ type: 'kill', enemyId: target.id });
    } else {
      next.log = `击中怪物 ${dmg} 点`;
    }
  } else {
    next.player = { x: nx, y: ny };
    events.push({ type: 'step' });
    const pickup = next.pickups.find((p) => !p.taken && p.x === nx && p.y === ny);
    if (pickup) {
      pickup.taken = true;
      if (pickup.kind === 'potion') {
        next.run = healRun(next.run, 12);
        next.log = '喝下药水回复 12 生命';
      } else {
        next.run = applyModifier(next.run, { id: 'dungeon-edge', label: '地牢锋刃', stat: 'damage', kind: 'add', value: 2 });
        next.log = '拾取遗物：伤害 +2';
      }
      events.push({ type: 'pickup', kind: pickup.kind, text: next.log });
    } else {
      next.log = '前进一步';
    }
  }
  next.turn += 1;
  // enemy turns (only if hero didn't just die / win)
  if (!(next.player.x === next.exit.x && next.player.y === next.exit.y)) {
    for (const e of next.enemies) {
      const ex = e.x - next.player.x;
      const ey = e.y - next.player.y;
      const dist = Math.abs(ex) + Math.abs(ey);
      if (dist === 1) {
        const raw = Math.max(0, e.atk);
        const dmg = Math.max(0, raw);
        next.run = damageRun(next.run, dmg);
        next.log = `怪物反击 ${dmg} 点`;
        events.push({ type: 'hurt', damage: dmg });
        if (next.run.status === 'dead') break;
        continue;
      }
      if (dist <= 5 && dist > 1) {
        const moves: { x: number; y: number }[] = [];
        if (Math.abs(ex) >= Math.abs(ey)) {
          if (ex !== 0) moves.push({ x: e.x - Math.sign(ex), y: e.y });
          if (ey !== 0) moves.push({ x: e.x, y: e.y - Math.sign(ey) });
        } else {
          if (ey !== 0) moves.push({ x: e.x, y: e.y - Math.sign(ey) });
          if (ex !== 0) moves.push({ x: e.x - Math.sign(ex), y: e.y });
        }
        for (const m of moves) {
          if (wallAt(next, m.x, m.y)) continue;
          if (m.x === next.player.x && m.y === next.player.y) continue;
          if (next.enemies.some((o) => o.id !== e.id && o.x === m.x && o.y === m.y)) continue;
          e.x = m.x;
          e.y = m.y;
          break;
        }
      }
    }
  }
  if (next.run.status === 'dead') {
    next.status = 'lost';
    events.push({ type: 'lost' });
  } else if (next.player.x === next.exit.x && next.player.y === next.exit.y) {
    next.run = { ...next.run, floor: next.run.totalFloors, status: 'victory' };
    next.status = 'won';
    next.log = '找到出口 · 地牢通关！';
    events.push({ type: 'won' });
  }
  return { state: next, events };
}

export function roguelikeGridScore(state: StateRoguelikeGrid): number {
  return state.status === 'won' ? 500 + state.run.hp * 5 + state.run.gold : state.turn * 2 + state.run.gold;
}