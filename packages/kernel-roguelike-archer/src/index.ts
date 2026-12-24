import { Rng } from '@games/core';
import {
  createLevelState,
  grantXp,
  pickUpgradeOptions,
  type Draftable,
  type LevelState,
} from '@games/roguelike';

export const ARCHER_WIDTH = 360;
export const ARCHER_HEIGHT = 520;
export const ARCHER_BOUNDS = { left: 14, right: 346, top: 34, bottom: 506 } as const;
const PLAYER_RADIUS = 11;
const INTERMISSION_MS = 1300;
const INVULN_MS = 650;
const GEM_MAGNET_SPEED = 320;

export type ArcherHeroId = 'ranger' | 'ember' | 'frost';
export type ArcherWeaponId = 'repeater' | 'longbow' | 'burst';
export type ArcherPhase = 'playing' | 'levelup' | 'won' | 'lost';
export type ArcherEnemyKind = 'slime' | 'bat' | 'golem' | 'boss';

export interface ArcherHeroDef {
  id: ArcherHeroId;
  name: string;
  glyph: string;
  tagline: string;
  maxHp: number;
  speed: number;
  pickup: number;
  contactArmor: number;
  slowMs: number;
}

export interface ArcherWeaponDef {
  id: ArcherWeaponId;
  name: string;
  glyph: string;
  tagline: string;
  intervalMs: number;
  dmg: number;
  speed: number;
  range: number;
  pierce: number;
  splash: number;
}

export interface ArcherEnemyDef {
  kind: ArcherEnemyKind;
  name: string;
  glyph: string;
  hp: number;
  speed: number;
  dmg: number;
  xp: number;
  radius: number;
}

export const ARCHER_HEROES: Record<ArcherHeroId, ArcherHeroDef> = {
  ranger: { id: 'ranger', name: '疾风游侠', glyph: '风', tagline: '移速最快 · 吸取范围最大', maxHp: 92, speed: 168, pickup: 54, contactArmor: 0, slowMs: 0 },
  ember: { id: 'ember', name: '炎羽猎手', glyph: '炎', tagline: '生命最高 · 接触伤害减免 2', maxHp: 112, speed: 146, pickup: 42, contactArmor: 2, slowMs: 0 },
  frost: { id: 'frost', name: '冰弦哨兵', glyph: '冰', tagline: '命中减速敌人 30%', maxHp: 96, speed: 150, pickup: 42, contactArmor: 0, slowMs: 900 },
};

export const ARCHER_WEAPONS: Record<ArcherWeaponId, ArcherWeaponDef> = {
  repeater: { id: 'repeater', name: '连珠短弓', glyph: '连', tagline: '射速快 · 单发 9', intervalMs: 360, dmg: 9, speed: 430, range: 240, pierce: 0, splash: 0 },
  longbow: { id: 'longbow', name: '穿云长弓', glyph: '穿', tagline: '高伤害 · 可穿透 2 个目标', intervalMs: 740, dmg: 25, speed: 560, range: 330, pierce: 2, splash: 0 },
  burst: { id: 'burst', name: '爆裂重弩', glyph: '爆', tagline: '命中范围爆炸 · 清理成群敌人', intervalMs: 900, dmg: 16, speed: 360, range: 250, pierce: 0, splash: 42 },
};

export const ARCHER_ENEMIES: Record<ArcherEnemyKind, ArcherEnemyDef> = {
  slime: { kind: 'slime', name: '墨团', glyph: '墨', hp: 16, speed: 62, dmg: 8, xp: 3, radius: 12 },
  bat: { kind: 'bat', name: '夜蝠', glyph: '夜', hp: 12, speed: 118, dmg: 7, xp: 3, radius: 10 },
  golem: { kind: 'golem', name: '岩傀', glyph: '岩', hp: 48, speed: 50, dmg: 14, xp: 8, radius: 16 },
  boss: { kind: 'boss', name: '森林守卫', glyph: '卫', hp: 250, speed: 78, dmg: 20, xp: 40, radius: 26 },
};

export interface ArcherWaveDef {
  wave: 1 | 2 | 3;
  count: number;
  durationMs: number;
  pool: readonly ArcherEnemyKind[];
}
export const ARCHER_WAVES: readonly ArcherWaveDef[] = [
  { wave: 1, count: 12, durationMs: 12000, pool: ['slime', 'slime', 'slime', 'slime', 'bat', 'slime', 'slime', 'bat', 'bat', 'slime', 'bat', 'slime'] },
  { wave: 2, count: 16, durationMs: 14500, pool: ['slime', 'bat', 'golem', 'bat', 'slime', 'golem', 'bat', 'slime', 'slime', 'golem', 'bat', 'slime', 'golem', 'bat', 'slime', 'golem'] },
  { wave: 3, count: 20, durationMs: 17000, pool: ['golem', 'bat', 'slime', 'golem', 'bat', 'slime', 'golem', 'bat', 'golem', 'slime', 'bat', 'golem', 'slime', 'bat', 'golem', 'slime', 'bat', 'slime', 'golem', 'bat'] },
];

export interface ArcherUpgradeDef extends Draftable {
  id: string;
  name: string;
  glyph: string;
  desc: string;
  maxStacks: number;
}

export const ARCHER_UPGRADES: readonly ArcherUpgradeDef[] = [
  { id: 'multishot', name: '分裂箭', glyph: '分', desc: '每次射击额外射出 1 支箭', maxStacks: 3 },
  { id: 'rapid', name: '疾弦', glyph: '弦', desc: '攻击间隔缩短 14%', maxStacks: 3 },
  { id: 'power', name: '重箭头', glyph: '重', desc: '每支箭伤害 +4', maxStacks: 4 },
  { id: 'reach', name: '远望', glyph: '望', desc: '自动瞄准范围 +30', maxStacks: 3 },
  { id: 'boots', name: '鹿皮靴', glyph: '靴', desc: '移动速度 +18', maxStacks: 3 },
  { id: 'heart', name: '林心果', glyph: '心', desc: '生命上限 +18 并回复 18', maxStacks: 3 },
  { id: 'magnet', name: '星屑袋', glyph: '袋', desc: '经验吸取范围 +26', maxStacks: 2 },
  { id: 'pierce', name: '破甲镞', glyph: '破', desc: '箭矢额外穿透 1 个敌人', maxStacks: 2 },
  { id: 'armor', name: '树皮甲', glyph: '甲', desc: '每次受到的接触伤害 −2', maxStacks: 3 },
];

export interface ArcherStats {
  multishot: number;
  intervalMul: number;
  dmgBonus: number;
  rangeBonus: number;
  speedBonus: number;
  magnetBonus: number;
  pierceBonus: number;
  armor: number;
}

export interface ArcherEnemy {
  id: number;
  kind: ArcherEnemyKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  dmg: number;
  xp: number;
  radius: number;
  slowMs: number;
  hitFlashMs: number;
}

export interface ArcherProjectile {
  id: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  dmg: number;
  ttlMs: number;
  pierce: number;
  splash: number;
  slowMs: number;
  hit: number[];
}

export interface ArcherGem {
  id: number;
  x: number;
  y: number;
  xp: number;
}

export interface ConfigRoguelikeArcher {
  hero?: ArcherHeroId;
  weapon?: ArcherWeaponId;
}

export interface ResolvedArcherConfig {
  hero: ArcherHeroId;
  weapon: ArcherWeaponId;
}

export interface StateRoguelikeArcher {
  cfg: ResolvedArcherConfig;
  hero: ArcherHeroId;
  weapon: ArcherWeaponId;
  phase: ArcherPhase;
  timeMs: number;
  wave: number; // 1..3 regular waves, 4 = boss wave
  waveElapsedMs: number;
  waveDurationMs: number;
  waveTotal: number;
  waveSpawned: number;
  intermissionMs: number;
  wavesCleared: number;
  player: { x: number; y: number; hp: number; maxHp: number; invulnMs: number };
  moveX: number;
  moveY: number;
  shotTimerMs: number;
  spawnRng: number;
  draftRng: number;
  nextId: number;
  level: LevelState;
  pendingLevels: number;
  upgrades: Record<string, number>;
  options: ArcherUpgradeDef[];
  stats: ArcherStats;
  enemies: ArcherEnemy[];
  projectiles: ArcherProjectile[];
  gems: ArcherGem[];
  kills: number;
  damageDealt: number;
  bossDefeated: boolean;
}

export type ActionRoguelikeArcher =
  | { type: 'move'; dx: number; dy: number }
  | { type: 'pick'; upgradeId: string };

export type EventRoguelikeArcher =
  | { type: 'wave'; wave: number; boss: boolean }
  | { type: 'spawn'; enemyId: number; kind: ArcherEnemyKind; x: number; y: number }
  | { type: 'shot'; angle: number; count: number }
  | { type: 'hit'; enemyId: number; damage: number; killed: boolean; x: number; y: number; boss: boolean }
  | { type: 'kill'; enemyId: number; kind: ArcherEnemyKind; x: number; y: number; xp: number }
  | { type: 'gem'; xp: number; totalXp: number }
  | { type: 'levelup'; level: number }
  | { type: 'upgrade'; upgradeId: string; level: number }
  | { type: 'player-hit'; damage: number; hp: number }
  | { type: 'wave-clear'; wave: number }
  | { type: 'won' }
  | { type: 'lost' }
  | { type: 'invalid'; reason: 'not-levelup' | 'unknown-option' | 'unknown' };

export interface ResultRoguelikeArcher {
  state: StateRoguelikeArcher;
  events: EventRoguelikeArcher[];
}

export function normalizeConfigRoguelikeArcher(cfg: ConfigRoguelikeArcher = {}): ResolvedArcherConfig {
  const hero: ArcherHeroId = cfg.hero === 'ember' || cfg.hero === 'frost' ? cfg.hero : 'ranger';
  const weapon: ArcherWeaponId = cfg.weapon === 'longbow' || cfg.weapon === 'burst' ? cfg.weapon : 'repeater';
  return { hero, weapon };
}

function baseStats(): ArcherStats {
  return { multishot: 0, intervalMul: 1, dmgBonus: 0, rangeBonus: 0, speedBonus: 0, magnetBonus: 0, pierceBonus: 0, armor: 0 };
}

export function createStateRoguelikeArcher(cfg: ConfigRoguelikeArcher = {}, seed = 1): StateRoguelikeArcher {
  const r = normalizeConfigRoguelikeArcher(cfg);
  const hero = ARCHER_HEROES[r.hero];
  const state: StateRoguelikeArcher = {
    cfg: r,
    hero: r.hero,
    weapon: r.weapon,
    phase: 'playing',
    timeMs: 0,
    wave: 1,
    waveElapsedMs: 0,
    waveDurationMs: ARCHER_WAVES[0]!.durationMs,
    waveTotal: ARCHER_WAVES[0]!.count,
    waveSpawned: 0,
    intermissionMs: 0,
    wavesCleared: 0,
    player: { x: ARCHER_WIDTH / 2, y: 310, hp: hero.maxHp, maxHp: hero.maxHp, invulnMs: 0 },
    moveX: 0,
    moveY: 0,
    shotTimerMs: 0,
    spawnRng: (seed >>> 0) || 1,
    draftRng: ((seed >>> 0) ^ 0x9e3779b9) >>> 0 || 7,
    nextId: 1,
    level: createLevelState(1),
    pendingLevels: 0,
    upgrades: {},
    options: [],
    stats: baseStats(),
    enemies: [],
    projectiles: [],
    gems: [],
    kills: 0,
    damageDealt: 0,
    bossDefeated: false,
  };
  return state;
}

function dist2(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

/** Distance from point (px,py) to segment (ax,ay)-(bx,by). */
function segPointDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const len2 = vx * vx + vy * vy;
  let t = len2 > 0 ? ((px - ax) * vx + (py - ay) * vy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

export function archerUpgradeById(id: string): ArcherUpgradeDef | undefined {
  return ARCHER_UPGRADES.find((u) => u.id === id);
}

export function archerIntervalMs(state: StateRoguelikeArcher): number {
  return ARCHER_WEAPONS[state.weapon].intervalMs * state.stats.intervalMul;
}

export function archerPlayerSpeed(state: StateRoguelikeArcher): number {
  return ARCHER_HEROES[state.hero].speed + state.stats.speedBonus;
}

export function archerPickupRadius(state: StateRoguelikeArcher): number {
  return ARCHER_HEROES[state.hero].pickup + state.stats.magnetBonus;
}

export function archerScore(state: StateRoguelikeArcher): number {
  return (
    state.kills * 10 +
    state.wavesCleared * 80 +
    state.player.hp * 2 +
    (state.level.level - 1) * 20 +
    (state.bossDefeated ? 300 : 0)
  );
}

export function roguelikeArcherSummary(state: StateRoguelikeArcher): {
  hero: ArcherHeroId;
  weapon: ArcherWeaponId;
  wave: number;
  kills: number;
  level: number;
  score: number;
  hp: number;
  maxHp: number;
  timeMs: number;
  won: boolean;
  upgrades: Record<string, number>;
} {
  return {
    hero: state.hero,
    weapon: state.weapon,
    wave: state.wave,
    kills: state.kills,
    level: state.level.level,
    score: archerScore(state),
    hp: state.player.hp,
    maxHp: state.player.maxHp,
    timeMs: Math.round(state.timeMs),
    won: state.phase === 'won',
    upgrades: { ...state.upgrades },
  };
}

function openDraft(state: StateRoguelikeArcher): StateRoguelikeArcher {
  const exclude = ARCHER_UPGRADES.filter((u) => (state.upgrades[u.id] ?? 0) >= u.maxStacks).map((u) => u.id);
  const draft = pickUpgradeOptions(state.draftRng, ARCHER_UPGRADES, 3, { exclude });
  if (draft.options.length === 0) {
    return { ...state, draftRng: draft.rngState, options: [], pendingLevels: 0 };
  }
  return { ...state, draftRng: draft.rngState, options: draft.options, phase: 'levelup', moveX: 0, moveY: 0 };
}

function applyUpgrade(state: StateRoguelikeArcher, id: string): StateRoguelikeArcher {
  const stats = { ...state.stats };
  const player = { ...state.player };
  if (id === 'multishot') stats.multishot += 1;
  else if (id === 'rapid') stats.intervalMul = Math.max(0.35, stats.intervalMul * 0.86);
  else if (id === 'power') stats.dmgBonus += 4;
  else if (id === 'reach') stats.rangeBonus += 30;
  else if (id === 'boots') stats.speedBonus += 18;
  else if (id === 'heart') {
    player.maxHp += 18;
    player.hp = Math.min(player.maxHp, player.hp + 18);
  } else if (id === 'magnet') stats.magnetBonus += 26;
  else if (id === 'pierce') stats.pierceBonus += 1;
  else if (id === 'armor') stats.armor += 2;
  const upgrades = { ...state.upgrades, [id]: (state.upgrades[id] ?? 0) + 1 };
  return { ...state, stats, player, upgrades };
}

export function dispatchRoguelikeArcher(state: StateRoguelikeArcher, action: ActionRoguelikeArcher): ResultRoguelikeArcher {
  if (action.type === 'move') {
    const dx = Number.isFinite(action.dx) ? action.dx : 0;
    const dy = Number.isFinite(action.dy) ? action.dy : 0;
    const len = Math.hypot(dx, dy);
    if (len > 0.001) return { state: { ...state, moveX: dx / len, moveY: dy / len }, events: [] };
    return { state: { ...state, moveX: 0, moveY: 0 }, events: [] };
  }
  if (action.type === 'pick') {
    if (state.phase !== 'levelup') return { state, events: [{ type: 'invalid', reason: 'not-levelup' }] };
    const option = state.options.find((o) => o.id === action.upgradeId);
    if (!option) return { state, events: [{ type: 'invalid', reason: 'unknown-option' }] };
    let next = applyUpgrade(state, option.id);
    const pendingLevels = next.pendingLevels - 1;
    next = { ...next, pendingLevels, options: [], phase: 'playing' };
    const events: EventRoguelikeArcher[] = [{ type: 'upgrade', upgradeId: option.id, level: next.upgrades[option.id] ?? 1 }];
    if (pendingLevels > 0) next = openDraft(next);
    return { state: next, events };
  }
  return { state, events: [{ type: 'invalid', reason: 'unknown' }] };
}

function spawnEnemy(
  kind: ArcherEnemyKind,
  x: number,
  y: number,
  id: number,
  overrides?: { hp?: number },
): ArcherEnemy {
  const def = ARCHER_ENEMIES[kind];
  const hp = overrides?.hp ?? def.hp;
  return { id, kind, x, y, hp, maxHp: hp, speed: def.speed, dmg: def.dmg, xp: def.xp, radius: def.radius, slowMs: 0, hitFlashMs: 0 };
}

function pickEdgeSpawn(rng: Rng, px: number, py: number): { x: number; y: number } {
  let best = { x: 20, y: 40 };
  let bestD = -1;
  for (let i = 0; i < 8; i += 1) {
    const side = rng.int(0, 4);
    const t = rng.next();
    let x = 20 + t * (ARCHER_WIDTH - 40);
    let y = 20 + t * (ARCHER_HEIGHT - 40);
    if (side === 0) y = ARCHER_BOUNDS.top;
    else if (side === 1) y = ARCHER_BOUNDS.bottom - 4;
    else if (side === 2) x = ARCHER_BOUNDS.left;
    else x = ARCHER_BOUNDS.right;
    if (side < 2) {
      x = 22 + t * (ARCHER_WIDTH - 44);
    } else {
      y = ARCHER_BOUNDS.top + t * (ARCHER_BOUNDS.bottom - ARCHER_BOUNDS.top);
    }
    const d = dist2(x, y, px, py);
    if (d > bestD) {
      bestD = d;
      best = { x, y };
    }
    if (d >= 115 * 115) return { x, y };
  }
  return best;
}

export function stepRoguelikeArcher(state: StateRoguelikeArcher, dtMs: number): ResultRoguelikeArcher {
  const events: EventRoguelikeArcher[] = [];
  if (state.phase !== 'playing') return { state, events };
  const dt = Math.max(0, Math.min(50, Number.isFinite(dtMs) ? dtMs : 0));
  if (dt <= 0) return { state, events };
  const dtS = dt / 1000;

  const hero = ARCHER_HEROES[state.hero];
  const weapon = ARCHER_WEAPONS[state.weapon];

  let timeMs = state.timeMs + dt;
  let wave = state.wave;
  let waveElapsedMs = state.waveElapsedMs;
  let waveDurationMs = state.waveDurationMs;
  let waveTotal = state.waveTotal;
  let waveSpawned = state.waveSpawned;
  let intermissionMs = state.intermissionMs;
  let wavesCleared = state.wavesCleared;
  let nextId = state.nextId;
  let spawnRng = state.spawnRng;
  let shotTimerMs = state.shotTimerMs;
  let kills = state.kills;
  let damageDealt = state.damageDealt;
  let bossDefeated = state.bossDefeated;
  let phase: ArcherPhase = 'playing';

  let player = { ...state.player, x: state.player.x, y: state.player.y };
  let level = state.level;
  let pendingLevels = state.pendingLevels;
  let draftRng = state.draftRng;

  let enemies = state.enemies.map((e) => ({ ...e }));
  let projectiles = state.projectiles.map((p) => ({ ...p, hit: [...p.hit] }));
  let gems = state.gems.map((g) => ({ ...g }));

  // ── 1. Move the player ────────────────────────────────────────────────
  const speed = archerPlayerSpeed(state);
  player.x = Math.max(ARCHER_BOUNDS.left, Math.min(ARCHER_BOUNDS.right, player.x + state.moveX * speed * dtS));
  player.y = Math.max(ARCHER_BOUNDS.top, Math.min(ARCHER_BOUNDS.bottom, player.y + state.moveY * speed * dtS));
  if (player.invulnMs > 0) player.invulnMs = Math.max(0, player.invulnMs - dt);

  // ── 2. Wave spawning / intermission ──────────────────────────────────
  if (wave <= 3) {
    const wd = ARCHER_WAVES[wave - 1]!;
    waveElapsedMs += dt;
    const rng = new Rng(spawnRng);
    while (waveSpawned < waveTotal) {
      const nextSpawnAt = (waveSpawned * waveDurationMs) / waveTotal;
      if (waveElapsedMs < nextSpawnAt) break;
      const kind = wd.pool[waveSpawned % wd.pool.length]!;
      const pos = pickEdgeSpawn(rng, player.x, player.y);
      const enemy = spawnEnemy(kind, pos.x, pos.y, nextId);
      nextId += 1;
      waveSpawned += 1;
      enemies.push(enemy);
      events.push({ type: 'spawn', enemyId: enemy.id, kind, x: enemy.x, y: enemy.y });
    }
    spawnRng = rng.state;
    if (waveSpawned >= waveTotal && enemies.length === 0) {
      intermissionMs += dt;
      if (intermissionMs >= INTERMISSION_MS) {
        const clearedWave = wave;
        wavesCleared += 1;
        intermissionMs = 0;
        if (wave < 3) {
          wave += 1;
          const nextWd = ARCHER_WAVES[wave - 1]!;
          waveElapsedMs = 0;
          waveDurationMs = nextWd.durationMs;
          waveTotal = nextWd.count;
          waveSpawned = 0;
          shotTimerMs = 0;
          events.push({ type: 'wave', wave, boss: false });
        } else {
          wave = 4;
          waveElapsedMs = 0;
          waveDurationMs = 0;
          waveTotal = 1;
          waveSpawned = 1;
          const boss = spawnEnemy('boss', ARCHER_WIDTH / 2, 54, nextId);
          nextId += 1;
          enemies.push(boss);
          events.push({ type: 'spawn', enemyId: boss.id, kind: 'boss', x: boss.x, y: boss.y });
          events.push({ type: 'wave', wave: 4, boss: true });
        }
        void clearedWave;
      }
    }
  } else {
    waveElapsedMs += dt;
  }

  // ── 3. Auto-target & shooting ─────────────────────────────────────────
  shotTimerMs -= dt;
  const range = weapon.range + state.stats.rangeBonus;
  let target: ArcherEnemy | null = null;
  let targetD = Infinity;
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    const d = dist2(player.x, player.y, e.x, e.y);
    if (d <= range * range && d < targetD) {
      targetD = d;
      target = e;
    }
  }
  if (target && shotTimerMs <= 0) {
    const baseAngle = Math.atan2(target.y - player.y, target.x - player.x);
    const count = 1 + state.stats.multishot;
    const fan = 0.14;
    const dmg = weapon.dmg + state.stats.dmgBonus;
    const pierce = weapon.pierce + state.stats.pierceBonus;
    const ttl = (range / weapon.speed) * 1000 + 40;
    for (let i = 0; i < count; i += 1) {
      const angle = baseAngle + (i - (count - 1) / 2) * fan;
      const proj: ArcherProjectile = {
        id: nextId,
        x: player.x,
        y: player.y,
        prevX: player.x,
        prevY: player.y,
        vx: Math.cos(angle) * weapon.speed,
        vy: Math.sin(angle) * weapon.speed,
        dmg,
        ttlMs: ttl,
        pierce,
        splash: weapon.splash,
        slowMs: hero.slowMs,
        hit: [],
      };
      nextId += 1;
      projectiles.push(proj);
    }
    shotTimerMs = archerIntervalMs(state) - dt;
    if (shotTimerMs < 0) shotTimerMs = 0;
    events.push({ type: 'shot', angle: baseAngle, count });
  } else if (!target && shotTimerMs < 0) {
    shotTimerMs = 0;
  }

  // ── 4. Enemies chase & contact damage ────────────────────────────────
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    if (e.hitFlashMs > 0) e.hitFlashMs = Math.max(0, e.hitFlashMs - dt);
    if (e.slowMs > 0) e.slowMs = Math.max(0, e.slowMs - dt);
    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const slowFactor = e.slowMs > 0 ? 0.7 : 1;
    const stepLen = e.speed * slowFactor * dtS;
    if (d > e.radius + PLAYER_RADIUS) {
      const move = Math.min(stepLen, d - (e.radius + PLAYER_RADIUS) + 1);
      e.x += (dx / d) * move;
      e.y += (dy / d) * move;
    }
    const hitDist = e.radius + PLAYER_RADIUS;
    if (dist2(e.x, e.y, player.x, player.y) <= hitDist * hitDist && player.invulnMs <= 0) {
      const dmg = Math.max(1, e.dmg - hero.contactArmor - state.stats.armor);
      player.hp = Math.max(0, player.hp - dmg);
      player.invulnMs = INVULN_MS;
      events.push({ type: 'player-hit', damage: dmg, hp: player.hp });
      if (player.hp <= 0) {
        phase = 'lost';
        events.push({ type: 'lost' });
        break;
      }
    }
  }

  if (phase !== 'lost') {
    // ── 5. Projectiles: move + segment-circle collision ────────────────
    const aliveProjectiles: ArcherProjectile[] = [];
    for (const p of projectiles) {
      if (p.ttlMs <= 0) continue;
      p.prevX = p.x;
      p.prevY = p.y;
      const move = Math.min(dt, p.ttlMs);
      p.x += p.vx * (move / 1000);
      p.y += p.vy * (move / 1000);
      p.ttlMs -= dt;
      let dead = p.x < -20 || p.x > ARCHER_WIDTH + 20 || p.y < -20 || p.y > ARCHER_HEIGHT + 20;
      let exploded = false;

      const hitEnemy = (e: ArcherEnemy, dmg: number) => {
        if (e.hp <= 0) return;
        e.hp -= dmg;
        e.hitFlashMs = 90;
        damageDealt += dmg;
        if (p.slowMs > 0) e.slowMs = Math.max(e.slowMs, p.slowMs);
        const killed = e.hp <= 0;
        if (killed) {
          kills += 1;
          gems.push({ id: nextId, x: e.x, y: e.y, xp: e.xp });
          nextId += 1;
          if (e.kind === 'boss') bossDefeated = true;
          events.push({ type: 'kill', enemyId: e.id, kind: e.kind, x: e.x, y: e.y, xp: e.xp });
        }
        events.push({ type: 'hit', enemyId: e.id, damage: dmg, killed, x: e.x, y: e.y, boss: e.kind === 'boss' });
      };

      if (!dead) {
        for (const e of enemies) {
          if (e.hp <= 0 || p.hit.includes(e.id)) continue;
          if (segPointDist(e.x, e.y, p.prevX, p.prevY, p.x, p.y) <= e.radius + 3) {
            p.hit.push(e.id);
            hitEnemy(e, p.dmg);
            if (p.splash > 0 && !exploded) {
              exploded = true;
              for (const o of enemies) {
                if (o.id === e.id || o.hp <= 0) continue;
                if (dist2(o.x, o.y, e.x, e.y) <= p.splash * p.splash) hitEnemy(o, p.dmg);
              }
            }
            if (exploded) {
              dead = true;
              break;
            }
            if (p.pierce > 0) p.pierce -= 1;
            else {
              dead = true;
              break;
            }
          }
        }
      }
      if (!dead) aliveProjectiles.push(p);
    }
    projectiles = aliveProjectiles;

    // ── 6. Remove defeated enemies ─────────────────────────────────────
    enemies = enemies.filter((e) => e.hp > 0);

    // ── 7. Gems: magnet + XP + level-up draft ──────────────────────────
    const pickupR = archerPickupRadius(state);
    const aliveGems: ArcherGem[] = [];
    for (const g of gems) {
      const dx = player.x - g.x;
      const dy = player.y - g.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d <= 12 + 4) {
        const granted = grantXp(level, g.xp);
        level = granted.state;
        if (granted.levelsGained > 0) pendingLevels += granted.levelsGained;
        events.push({ type: 'gem', xp: g.xp, totalXp: level.xp });
        continue;
      }
      if (d <= pickupR) {
        const stepToPlayer = Math.min(d, GEM_MAGNET_SPEED * dtS);
        g.x += (dx / d) * stepToPlayer;
        g.y += (dy / d) * stepToPlayer;
      }
      aliveGems.push(g);
    }
    gems = aliveGems;

    // ── 8. Boss victory / wave progress ────────────────────────────────
    if (bossDefeated) {
      phase = 'won';
      events.push({ type: 'won' });
    } else if (wave <= 3 && waveSpawned >= waveTotal && enemies.length === 0 && intermissionMs === 0 && events.every((ev) => ev.type !== 'wave')) {
      // First frame the wave is found cleared → emit wave-clear. (Intermission accrues on subsequent steps.)
      events.push({ type: 'wave-clear', wave });
    }
  }

  // ── 9. Level-up draft (pauses the run) ───────────────────────────────
  let nextState: StateRoguelikeArcher = {
    ...state,
    phase,
    timeMs,
    wave,
    waveElapsedMs,
    waveDurationMs,
    waveTotal,
    waveSpawned,
    intermissionMs,
    wavesCleared,
    player,
    shotTimerMs,
    spawnRng,
    draftRng,
    nextId,
    level,
    pendingLevels,
    enemies,
    projectiles,
    gems,
    kills,
    damageDealt,
    bossDefeated,
  };
  if (phase === 'playing' && pendingLevels > 0) {
    nextState = openDraft(nextState);
    events.push({ type: 'levelup', level: level.level });
  }
  return { state: nextState, events };
}