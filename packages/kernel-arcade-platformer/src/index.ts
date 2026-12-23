/**
 * @games/kernel-arcade-platformer — 云阶跳跃内核
 *
 * 横版平台跳跃：跑动、可变高度跳跃、土狼时间与跳跃缓冲，机器人角色带二段跳；
 * 踩敌、跳刺、吃金币、抵达旗杆过关。三套世界（草原/矿洞/云岛）× 两名角色，
 * 每套世界 3 张手工关卡。物理用 AABB 与固定小步长，纯函数状态机、零 DOM。
 */
import { stepRun } from '@games/motion';
import { rectsOverlap } from '@games/kit';

export type PlatformerWorld = 'meadow' | 'cavern' | 'sky';
export type PlatformerHero = 'runner' | 'robot';
export type PlatformerPhase = 'playing' | 'level-clear' | 'failed' | 'done';

export interface ConfigPlatformer {
  world: PlatformerWorld;
  hero: PlatformerHero;
}

export interface PlatformerWorldSpec {
  id: PlatformerWorld;
  name: string;
  subtitle: string;
  enemySpeedMul: number;
  seed: number;
}

export interface PlatformerHeroSpec {
  id: PlatformerHero;
  name: string;
  subtitle: string;
  speed: number;
  accel: number;
  friction: number;
  jumpVel: number;
  maxJumps: number;
  airAccelMul: number;
}

export interface PlatformerRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PlatformerSpike {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PlatformerCoin {
  id: number;
  x: number;
  y: number;
  taken: boolean;
}

export interface PlatformerEnemy {
  id: number;
  kind: 'slime' | 'beetle';
  x: number;
  y: number;
  w: number;
  h: number;
  minX: number;
  maxX: number;
  speed: number;
  dir: 1 | -1;
  alive: boolean;
}

export interface PlatformerPlayer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  facing: 1 | -1;
  jumpsUsed: number;
  coyoteMs: number;
  jumpBufferMs: number;
  cutJump: boolean;
  invulnMs: number;
}

export interface PlatformerLayout {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  width: number;
  spawn: { x: number; y: number };
  goal: { x: number; y: number };
  platforms: PlatformerRect[];
  spikes: PlatformerSpike[];
  enemies: { minX: number; maxX: number; y: number; speed: number; kind: 'slime' | 'beetle' }[];
  coins: { x: number; y: number }[];
}

export interface StatePlatformer {
  seed: number;
  world: PlatformerWorld;
  hero: PlatformerHero;
  levelIndex: number;
  levelCount: number;
  phase: PlatformerPhase;
  endedReason: string;
  score: number;
  totalStars: number;
  levelStars: number;
  hearts: number;
  maxHearts: number;
  hits: number;
  coins: number;
  stomps: number;
  timeMs: number;
  levelWidth: number;
  goal: { x: number; y: number };
  platforms: PlatformerRect[];
  spikes: PlatformerSpike[];
  enemyList: PlatformerEnemy[];
  coinList: PlatformerCoin[];
  player: PlatformerPlayer;
  lastEvent: string;
  lastPoints: number;
  lastX: number;
  lastY: number;
  /** 上一 tick 是否按住跳跃键（用于识别按下边沿，避免长按连跳）。 */
  jumpHeldPrev: boolean;
}

export type PlatformerCommand = { type: 'tick'; ms: number; move?: number; jump?: boolean } | { type: 'retry' } | { type: 'next' };

export type PlatformerEvent =
  | { type: 'jump'; x: number; y: number; double: boolean }
  | { type: 'coin'; id: number; x: number; y: number; points: number }
  | { type: 'stomp'; id: number; x: number; y: number; points: number }
  | { type: 'hurt'; hearts: number; x: number; y: number }
  | { type: 'respawn'; x: number; y: number }
  | { type: 'clear'; level: number; stars: number; score: number; coins: number }
  | { type: 'fail'; hearts: number }
  | { type: 'retry' }
  | { type: 'next'; level: number }
  | { type: 'done'; cleared: boolean; score: number; stars: number }
  | { type: 'invalid'; reason: string };

export interface PlatformerResult {
  state: StatePlatformer;
  events: PlatformerEvent[];
}

export interface PlatformerSummary {
  score: number;
  stars: number;
  levelsCleared: number;
  totalLevels: number;
  coins: number;
  stomps: number;
  cleared: boolean;
}

export const PLATFORMER_STAGE_W = 360;
export const PLATFORMER_STAGE_H = 520;
export const PLATFORMER_GROUND_Y = 452;
export const PLATFORMER_GRAVITY = 1500;
export const PLATFORMER_MAX_FALL = 760;
export const PLATFORMER_COYOTE_MS = 95;
export const PLATFORMER_JUMP_BUFFER_MS = 120;
export const PLATFORMER_PLAYER_W = 16;
export const PLATFORMER_PLAYER_H = 22;
export const PLATFORMER_MAX_HEARTS = 3;

export const PLATFORMER_WORLDS: Record<PlatformerWorld, PlatformerWorldSpec> = {
  meadow: { id: 'meadow', name: '晨露草原', subtitle: '风车与云团 · 最轻快的旅程', enemySpeedMul: 1, seed: 4101 },
  cavern: { id: 'cavern', name: '回声矿洞', subtitle: '萤石与吊灯 · 巡逻怪更急', enemySpeedMul: 1.12, seed: 4207 },
  sky: { id: 'sky', name: '云端浮岛', subtitle: '高台与飞鸟 · 冲刺终点', enemySpeedMul: 1.24, seed: 4319 },
};

export const PLATFORMER_HEROES: Record<PlatformerHero, PlatformerHeroSpec> = {
  runner: {
    id: 'runner',
    name: '风铃旅人',
    subtitle: '跑得快 · 跳得高 · 单段跳跃',
    speed: 186,
    accel: 1400,
    friction: 1550,
    jumpVel: 445,
    maxJumps: 1,
    airAccelMul: 0.85,
  },
  robot: {
    id: 'robot',
    name: '弹簧机甲',
    subtitle: '二段跳跃 · 空中更从容',
    speed: 160,
    accel: 1150,
    friction: 1300,
    jumpVel: 410,
    maxJumps: 2,
    airAccelMul: 0.92,
  },
};

const WORLD_IDS: readonly PlatformerWorld[] = ['meadow', 'cavern', 'sky'];
const HERO_IDS: readonly PlatformerHero[] = ['runner', 'robot'];

export function normalizeConfigPlatformer(
  raw?: { world?: unknown; hero?: unknown } | null,
): ConfigPlatformer {
  const world =
    typeof raw?.world === 'string' && (WORLD_IDS as readonly string[]).includes(raw.world)
      ? (raw.world as PlatformerWorld)
      : 'meadow';
  const hero =
    typeof raw?.hero === 'string' && (HERO_IDS as readonly string[]).includes(raw.hero)
      ? (raw.hero as PlatformerHero)
      : 'runner';
  return { world, hero };
}

export function platformerSignature(state: Pick<StatePlatformer, 'world' | 'hero'>): string {
  return `${state.world}:${state.hero}`;
}

function ground(x: number, w: number): PlatformerRect {
  return { x, y: PLATFORMER_GROUND_Y, w, h: 68 };
}

function float(x: number, y: number, w: number): PlatformerRect {
  return { x, y, w, h: 14 };
}

export const PLATFORMER_LAYOUTS: readonly PlatformerLayout[] = [
  {
    id: 'meadow-brook',
    index: 0,
    name: '青草坡',
    subtitle: '跳过小沟与尖刺，踩着软石桥到风车旗',
    width: 1040,
    spawn: { x: 44, y: PLATFORMER_GROUND_Y },
    goal: { x: 990, y: PLATFORMER_GROUND_Y },
    platforms: [
      ground(0, 300),
      ground(370, 260),
      ground(706, 334),
      float(312, 408, 56),
      float(180, 412, 70),
      float(470, 408, 76),
      float(644, 408, 56),
      float(820, 408, 80),
    ],
    spikes: [
      { x: 540, y: 436, w: 32, h: 16 },
      { x: 880, y: 436, w: 32, h: 16 },
    ],
    enemies: [
      { minX: 180, maxX: 270, y: PLATFORMER_GROUND_Y, speed: 40, kind: 'slime' },
      { minX: 390, maxX: 500, y: PLATFORMER_GROUND_Y, speed: 46, kind: 'slime' },
      { minX: 740, maxX: 840, y: PLATFORMER_GROUND_Y, speed: 52, kind: 'beetle' },
    ],
    coins: [
      { x: 240, y: 396 },
      { x: 330, y: 380 },
      { x: 425, y: 430 },
      { x: 500, y: 380 },
      { x: 644, y: 372 },
      { x: 740, y: 430 },
      { x: 860, y: 382 },
      { x: 915, y: 420 },
    ],
  },
  {
    id: 'cavern-bridge',
    index: 1,
    name: '断桥石阶',
    subtitle: '三段断桥与高台，尖刺之间留出落脚点',
    width: 1120,
    spawn: { x: 44, y: PLATFORMER_GROUND_Y },
    goal: { x: 1060, y: PLATFORMER_GROUND_Y },
    platforms: [
      ground(0, 220),
      ground(292, 228),
      ground(596, 224),
      ground(890, 230),
      float(238, 418, 44),
      float(536, 414, 46),
      float(838, 420, 44),
      float(330, 408, 80),
      float(650, 408, 84),
    ],
    spikes: [
      { x: 420, y: 436, w: 48, h: 16 },
      { x: 720, y: 436, w: 40, h: 16 },
      { x: 980, y: 436, w: 48, h: 16 },
    ],
    enemies: [
      { minX: 306, maxX: 400, y: PLATFORMER_GROUND_Y, speed: 46, kind: 'slime' },
      { minX: 620, maxX: 700, y: PLATFORMER_GROUND_Y, speed: 50, kind: 'beetle' },
      { minX: 900, maxX: 962, y: PLATFORMER_GROUND_Y, speed: 48, kind: 'slime' },
    ],
    coins: [
      { x: 120, y: 420 },
      { x: 258, y: 394 },
      { x: 360, y: 364 },
      { x: 470, y: 420 },
      { x: 558, y: 390 },
      { x: 690, y: 360 },
      { x: 760, y: 420 },
      { x: 860, y: 394 },
      { x: 1040, y: 420 },
    ],
  },
  {
    id: 'sky-run',
    index: 2,
    name: '高台冲刺',
    subtitle: '五段浮桥连跳，终点前最后一段尖刺阵',
    width: 1200,
    spawn: { x: 44, y: PLATFORMER_GROUND_Y },
    goal: { x: 1150, y: PLATFORMER_GROUND_Y },
    platforms: [
      ground(0, 200),
      ground(270, 170),
      ground(514, 206),
      ground(796, 204),
      ground(1068, 132),
      float(218, 416, 44),
      float(454, 414, 46),
      float(734, 418, 46),
      float(1016, 420, 44),
      float(120, 410, 64),
      float(300, 406, 76),
      float(560, 408, 70),
    ],
    spikes: [
      { x: 340, y: 436, w: 40, h: 16 },
      { x: 620, y: 436, w: 48, h: 16 },
      { x: 880, y: 436, w: 44, h: 16 },
      { x: 1100, y: 436, w: 32, h: 16 },
    ],
    enemies: [
      { minX: 276, maxX: 334, y: PLATFORMER_GROUND_Y, speed: 52, kind: 'slime' },
      { minX: 540, maxX: 612, y: PLATFORMER_GROUND_Y, speed: 56, kind: 'beetle' },
      { minX: 810, maxX: 870, y: PLATFORMER_GROUND_Y, speed: 56, kind: 'slime' },
      { minX: 1072, maxX: 1092, y: PLATFORMER_GROUND_Y, speed: 44, kind: 'beetle' },
    ],
    coins: [
      { x: 160, y: 378 },
      { x: 238, y: 392 },
      { x: 338, y: 360 },
      { x: 474, y: 390 },
      { x: 590, y: 362 },
      { x: 660, y: 420 },
      { x: 758, y: 392 },
      { x: 900, y: 410 },
      { x: 1038, y: 394 },
      { x: 1145, y: 420 },
    ],
  },
];

export function platformerLayout(index: number): PlatformerLayout {
  const n = PLATFORMER_LAYOUTS.length;
  return PLATFORMER_LAYOUTS[((index % n) + n) % n] as PlatformerLayout;
}

function makeLevelState(
  world: PlatformerWorld,
  hero: PlatformerHero,
  levelIndex: number,
  carry: Pick<StatePlatformer, 'seed' | 'score' | 'totalStars' | 'timeMs'>,
): StatePlatformer {
  const layout = platformerLayout(levelIndex);
  const worldSpec = PLATFORMER_WORLDS[world];
  const enemyList: PlatformerEnemy[] = layout.enemies.map((e, i) => ({
    id: i + 1,
    kind: e.kind,
    x: e.minX,
    y: e.y,
    w: 22,
    h: 18,
    minX: e.minX,
    maxX: e.maxX,
    speed: e.speed * worldSpec.enemySpeedMul,
    dir: 1,
    alive: true,
  }));
  return {
    seed: carry.seed,
    world,
    hero,
    levelIndex,
    levelCount: PLATFORMER_LAYOUTS.length,
    phase: 'playing',
    endedReason: '',
    score: carry.score,
    totalStars: carry.totalStars,
    levelStars: 0,
    hearts: PLATFORMER_MAX_HEARTS,
    maxHearts: PLATFORMER_MAX_HEARTS,
    hits: 0,
    coins: 0,
    stomps: 0,
    timeMs: carry.timeMs,
    levelWidth: layout.width,
    goal: { ...layout.goal },
    platforms: layout.platforms.map((p) => ({ ...p })),
    spikes: layout.spikes.map((s) => ({ ...s })),
    enemyList,
    coinList: layout.coins.map((c, i) => ({ id: i + 1, x: c.x, y: c.y, taken: false })),
    player: {
      x: layout.spawn.x,
      y: layout.spawn.y,
      vx: 0,
      vy: 0,
      onGround: true,
      facing: 1,
      jumpsUsed: 0,
      coyoteMs: PLATFORMER_COYOTE_MS,
      jumpBufferMs: 0,
      cutJump: false,
      invulnMs: 0,
    },
    lastEvent: '',
    lastPoints: 0,
    lastX: layout.spawn.x,
    lastY: layout.spawn.y,
    jumpHeldPrev: false,
  };
}

export function createStatePlatformer(seed: number, raw?: Partial<ConfigPlatformer> | null): StatePlatformer {
  const cfg = normalizeConfigPlatformer(raw);
  const baseSeed = ((Number.isFinite(seed) ? Math.floor(seed) : 1) ^ PLATFORMER_WORLDS[cfg.world].seed) >>> 0;
  return makeLevelState(cfg.world, cfg.hero, 0, { seed: baseSeed, score: 0, totalStars: 0, timeMs: 0 });
}

function playerRect(player: Pick<PlatformerPlayer, 'x' | 'y'>): PlatformerRect {
  return {
    x: player.x - PLATFORMER_PLAYER_W / 2,
    y: player.y - PLATFORMER_PLAYER_H,
    w: PLATFORMER_PLAYER_W,
    h: PLATFORMER_PLAYER_H,
  };
}

function respawnPlayer(state: StatePlatformer, layout: PlatformerLayout): void {
  state.player = {
    ...state.player,
    x: layout.spawn.x,
    y: layout.spawn.y,
    vx: 0,
    vy: 0,
    onGround: true,
    facing: 1,
    jumpsUsed: 0,
    coyoteMs: PLATFORMER_COYOTE_MS,
    jumpBufferMs: 0,
    cutJump: false,
    invulnMs: 1200,
  };
}

function hurtPlayer(state: StatePlatformer, reason: string, events: PlatformerEvent[]): void {
  if (state.player.invulnMs > 0 && reason !== 'pit') return;
  state.hits += 1;
  state.hearts = Math.max(0, state.hearts - 1);
  state.lastEvent = 'hurt';
  state.lastX = state.player.x;
  state.lastY = state.player.y - 12;
  events.push({ type: 'hurt', hearts: state.hearts, x: state.player.x, y: state.player.y - 12 });
  if (state.hearts <= 0) {
    state.phase = 'failed';
    state.endedReason = 'no-hearts';
    state.lastEvent = 'fail';
    events.push({ type: 'fail', hearts: 0 });
    return;
  }
  respawnPlayer(state, platformerLayout(state.levelIndex));
  events.push({ type: 'respawn', x: state.player.x, y: state.player.y });
}

function substep(
  state: StatePlatformer,
  dtMs: number,
  move: number,
  jumpHeld: boolean,
  wasJumpHeld: boolean,
  events: PlatformerEvent[],
): void {
  const hero = PLATFORMER_HEROES[state.hero];
  const p = state.player;
  const dt = dtMs / 1000;

  if (p.invulnMs > 0) p.invulnMs = Math.max(0, p.invulnMs - dtMs);
  if (p.coyoteMs > 0) p.coyoteMs = Math.max(0, p.coyoteMs - dtMs);
  if (p.jumpBufferMs > 0) p.jumpBufferMs = Math.max(0, p.jumpBufferMs - dtMs);

  // Jump press edge: buffer + ground/coyote jump or air jump.
  if (jumpHeld && !wasJumpHeld) {
    p.jumpBufferMs = PLATFORMER_JUMP_BUFFER_MS;
  }
  const tryJump = (air: boolean): void => {
    p.vy = -(air ? hero.jumpVel * 0.84 : hero.jumpVel);
    p.onGround = false;
    p.coyoteMs = 0;
    p.cutJump = false;
    p.jumpBufferMs = 0;
    events.push({ type: 'jump', x: p.x, y: p.y, double: air });
  };
  if (p.jumpBufferMs > 0) {
    if (p.onGround || p.coyoteMs > 0) {
      p.jumpsUsed = 1;
      tryJump(false);
    } else if (p.jumpsUsed < hero.maxJumps) {
      p.jumpsUsed += 1;
      tryJump(true);
    }
  }
  // Variable jump height: release while rising once.
  if (!jumpHeld && p.vy < -80 && !p.cutJump) {
    p.vy *= 0.55;
    p.cutJump = true;
  }

  // Horizontal speed via shared @games/motion helper.
  const accel = hero.accel * (p.onGround ? 1 : hero.airAccelMul);
  const friction = hero.friction * (p.onGround ? 1 : 0.35);
  p.vx = stepRun(p.vx, move, accel, friction, dtMs, hero.speed);
  if (p.vx > 8) p.facing = 1;
  else if (p.vx < -8) p.facing = -1;

  // Horizontal integration + solid resolution.
  p.x += p.vx * dt;
  p.x = Math.max(PLATFORMER_PLAYER_W / 2 + 2, Math.min(state.levelWidth - PLATFORMER_PLAYER_W / 2 - 2, p.x));
  let pr = playerRect(p);
  for (const plat of state.platforms) {
    if (!rectsOverlap(pr, plat)) continue;
    if (p.vx > 0) p.x = plat.x - PLATFORMER_PLAYER_W / 2;
    else if (p.vx < 0) p.x = plat.x + plat.w + PLATFORMER_PLAYER_W / 2;
    p.vx = 0;
    pr = playerRect(p);
  }

  // Vertical integration + landing/ceiling resolution.
  const prevFeet = p.y;
  p.vy = Math.min(PLATFORMER_MAX_FALL, p.vy + PLATFORMER_GRAVITY * dt);
  p.y += p.vy * dt;
  const wasGround = p.onGround;
  p.onGround = false;
  pr = playerRect(p);
  for (const plat of state.platforms) {
    if (!rectsOverlap(pr, plat)) continue;
    if (p.vy >= 0 && prevFeet <= plat.y + 4) {
      p.y = plat.y;
      p.vy = 0;
      p.onGround = true;
      p.jumpsUsed = 0;
      p.cutJump = false;
      p.coyoteMs = PLATFORMER_COYOTE_MS;
    } else if (p.vy < 0 && prevFeet - PLATFORMER_PLAYER_H >= plat.y + plat.h - 4) {
      p.y = plat.y + plat.h + PLATFORMER_PLAYER_H;
      p.vy = 0;
    }
    pr = playerRect(p);
  }
  if (p.onGround) {
    if (p.jumpBufferMs > 0) {
      p.jumpsUsed = 1;
      tryJump(false);
    }
  } else if (wasGround && p.vy >= 0) {
    // Just walked off a ledge: keep the coyote timer running from the last grounded tick.
    if (p.coyoteMs <= 0) p.coyoteMs = PLATFORMER_COYOTE_MS;
  }

  // Pit fall.
  if (p.y > PLATFORMER_STAGE_H + 80) {
    hurtPlayer(state, 'pit', events);
    if (state.phase !== 'playing') return;
    return;
  }

  // Spikes.
  pr = playerRect(p);
  for (const sp of state.spikes) {
    if (rectsOverlap(pr, sp)) {
      hurtPlayer(state, 'spike', events);
      if (state.phase !== 'playing') return;
      return;
    }
  }

  // Enemies: patrol, stomp or hurt.
  for (const enemy of state.enemyList) {
    if (!enemy.alive) continue;
    enemy.x += enemy.dir * enemy.speed * dt;
    if (enemy.x < enemy.minX) {
      enemy.x = enemy.minX;
      enemy.dir = 1;
    } else if (enemy.x > enemy.maxX) {
      enemy.x = enemy.maxX;
      enemy.dir = -1;
    }
    const er: PlatformerRect = { x: enemy.x - enemy.w / 2, y: enemy.y - enemy.h, w: enemy.w, h: enemy.h };
    pr = playerRect(p);
    if (rectsOverlap(pr, er)) {
      const stomp = p.vy > 40 && prevFeet <= enemy.y - enemy.h + 12;
      if (stomp) {
        enemy.alive = false;
        p.y = enemy.y - enemy.h;
        p.vy = -320;
        p.cutJump = false;
        state.stomps += 1;
        state.score += 100;
        state.lastPoints = 100;
        state.lastEvent = 'stomp';
        state.lastX = enemy.x;
        state.lastY = enemy.y - enemy.h;
        events.push({ type: 'stomp', id: enemy.id, x: enemy.x, y: enemy.y - enemy.h, points: 100 });
      } else {
        hurtPlayer(state, 'enemy', events);
        if (state.phase !== 'playing') return;
        return;
      }
    }
  }

  // Coins.
  pr = playerRect(p);
  for (const coin of state.coinList) {
    if (coin.taken) continue;
    const cr: PlatformerRect = { x: coin.x - 11, y: coin.y - 11, w: 22, h: 22 };
    if (rectsOverlap(pr, cr)) {
      coin.taken = true;
      state.coins += 1;
      state.score += 50;
      state.lastPoints = 50;
      state.lastEvent = 'coin';
      state.lastX = coin.x;
      state.lastY = coin.y;
      events.push({ type: 'coin', id: coin.id, x: coin.x, y: coin.y, points: 50 });
    }
  }

  // Goal flag.
  const goalZone: PlatformerRect = { x: state.goal.x - 10, y: state.goal.y - 84, w: 30, h: 84 };
  if (rectsOverlap(playerRect(p), goalZone)) {
    const stars = state.hearts === state.maxHearts ? 3 : state.hearts >= 2 ? 2 : 1;
    const bonus = 160 + state.hearts * 50 + state.coins * 10;
    state.score += bonus;
    state.levelStars = stars;
    state.totalStars += stars;
    state.phase = 'level-clear';
    state.lastEvent = 'clear';
    state.lastPoints = bonus;
    events.push({ type: 'clear', level: state.levelIndex, stars, score: state.score, coins: state.coins });
  }
}

function stepGame(
  state: StatePlatformer,
  ms: number,
  moveRaw: number,
  jumpHeld: boolean,
  wasJumpHeld: boolean,
  events: PlatformerEvent[],
): StatePlatformer {
  const next: StatePlatformer = {
    ...state,
    player: { ...state.player },
    platforms: state.platforms,
    spikes: state.spikes,
    enemyList: state.enemyList.map((e) => ({ ...e })),
    coinList: state.coinList.map((c) => ({ ...c })),
  };
  const move = Math.max(-1, Math.min(1, Number.isFinite(moveRaw) ? moveRaw : 0));
  let remaining = ms;
  let prevHeld = wasJumpHeld;
  const stepMs = 1000 / 120;
  while (remaining > 1e-6 && next.phase === 'playing') {
    const chunk = Math.min(remaining, stepMs);
    remaining -= chunk;
    next.timeMs += chunk;
    substep(next, chunk, move, jumpHeld, prevHeld, events);
    prevHeld = jumpHeld;
    // After a respawn inside substep the jump-held state is considered released.
    if (events.length && (events[events.length - 1]?.type === 'respawn' || events[events.length - 1]?.type === 'hurt')) {
      prevHeld = false;
    }
  }
  next.jumpHeldPrev = jumpHeld;
  return next;
}

export function dispatchPlatformer(state: StatePlatformer, cmd: PlatformerCommand): PlatformerResult {
  if (!cmd || typeof cmd !== 'object') return { state, events: [{ type: 'invalid', reason: 'command' }] };
  switch (cmd.type) {
    case 'tick': {
      if (!Number.isFinite(cmd.ms) || cmd.ms <= 0) return { state, events: [{ type: 'invalid', reason: 'tick' }] };
      if (state.phase !== 'playing') return { state, events: [] };
      const events: PlatformerEvent[] = [];
      const jumpHeld = cmd.jump === true;
      const next = stepGame(
        state,
        cmd.ms,
        typeof cmd.move === 'number' ? cmd.move : 0,
        jumpHeld,
        state.jumpHeldPrev,
        events,
      );
      next.jumpHeldPrev = jumpHeld;
      return { state: next, events };
    }
    case 'retry': {
      if (state.phase !== 'failed') return { state, events: [{ type: 'invalid', reason: 'phase' }] };
      const next = makeLevelState(state.world, state.hero, state.levelIndex, state);
      next.lastEvent = 'retry';
      return { state: next, events: [{ type: 'retry' }] };
    }
    case 'next': {
      if (state.phase !== 'level-clear') return { state, events: [{ type: 'invalid', reason: 'phase' }] };
      if (state.levelIndex + 1 >= state.levelCount) {
        const done: StatePlatformer = { ...state, phase: 'done', endedReason: 'all-clear', lastEvent: 'done' };
        return { state: done, events: [{ type: 'done', cleared: true, score: done.score, stars: done.totalStars }] };
      }
      const next = makeLevelState(state.world, state.hero, state.levelIndex + 1, state);
      next.lastEvent = 'next';
      return { state: next, events: [{ type: 'next', level: next.levelIndex }] };
    }
    default:
      return { state, events: [{ type: 'invalid', reason: 'type' }] };
  }
}

export function platformerSummary(state: StatePlatformer): PlatformerSummary {
  const cleared = state.phase === 'done' && state.endedReason === 'all-clear';
  return {
    score: state.score,
    stars: state.totalStars,
    levelsCleared: cleared ? state.levelCount : state.levelIndex,
    totalLevels: state.levelCount,
    coins: state.coins,
    stomps: state.stomps,
    cleared,
  };
}

/** 关卡推进进度（0..1，按当前关卡内 x 坐标估算，供 HUD 用）。 */
export function platformerProgress(state: StatePlatformer): number {
  return Math.max(0, Math.min(1, state.player.x / Math.max(1, state.goal.x)));
}