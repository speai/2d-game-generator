/**
 * kernel-golf — deterministic top-down mini-golf course runner.
 * Seven original layouts, stroke counting, wall rebounds, sand drag, water penalties,
 * cup capture and hole progression. Pure data, no DOM.
 */

export type GolfHoles = 3 | 5 | 7;
export type GolfGuide = 'on' | 'off';

export interface ConfigGolf {
  holes: GolfHoles;
  guide: GolfGuide;
}

export interface GolfWall {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GolfCircle {
  x: number;
  y: number;
  r: number;
}

export interface GolfHoleDef {
  tee: { x: number; y: number };
  cup: { x: number; y: number };
  par: number;
  walls: GolfWall[];
  water: GolfCircle[];
  sand: GolfCircle[];
}

export interface GolfHoleResult {
  strokes: number;
  par: number;
}

export interface StateGolf {
  config: ConfigGolf;
  holeIndex: number;
  ball: { x: number; y: number; vx: number; vy: number };
  status: 'aiming' | 'moving' | 'holed' | 'done';
  strokesThisHole: number;
  totalStrokes: number;
  results: GolfHoleResult[];
  pickedUp: boolean;
}

export type GolfCommand =
  | { type: 'shoot'; dirX: number; dirY: number; power: number }
  | { type: 'tick'; ms: number }
  | { type: 'next' };

export type GolfEvent =
  | { type: 'shoot'; power: number; strokes: number }
  | { type: 'bounce'; x: number; y: number }
  | { type: 'water'; x: number; y: number; penalty: number; strokes: number }
  | { type: 'holed'; hole: number; strokes: number; par: number; pickedUp: boolean }
  | { type: 'hole'; hole: number }
  | { type: 'done'; strokes: number; par: number; relative: number; holes: number };

export interface GolfStep {
  state: StateGolf;
  events: GolfEvent[];
}

export const GOLF_W = 360;
export const GOLF_H = 520;
export const GOLF_BALL_R = 5;
export const GOLF_CUP_R = 11;
export const GOLF_MAX_STROKES = 8;
export const GOLF_MIN_SPEED = 110;
export const GOLF_MAX_SPEED = 620;
export const GOLF_DECEL = 220;
export const GOLF_STOP_SPEED = 3;
export const GOLF_WALL_E = 0.76;
export const GOLF_SAND_DECEL_MULT = 3.2;
export const GOLF_CUP_CAPTURE_SPEED = 420;

export const GOLF_HOLES: readonly GolfHoleDef[] = [
  {
    tee: { x: 180, y: 455 },
    cup: { x: 180, y: 72 },
    par: 2,
    walls: [{ x: 160, y: 235, w: 40, h: 70 }],
    water: [],
    sand: [{ x: 105, y: 165, r: 32 }],
  },
  {
    tee: { x: 180, y: 450 },
    cup: { x: 90, y: 85 },
    par: 3,
    walls: [
      { x: 0, y: 190, w: 220, h: 18 },
      { x: 140, y: 330, w: 220, h: 18 },
    ],
    water: [{ x: 275, y: 260, r: 30 }],
    sand: [],
  },
  {
    tee: { x: 90, y: 450 },
    cup: { x: 270, y: 85 },
    par: 3,
    walls: [{ x: 150, y: 150, w: 18, h: 220 }],
    water: [],
    sand: [{ x: 260, y: 320, r: 38 }],
  },
  {
    tee: { x: 180, y: 460 },
    cup: { x: 180, y: 80 },
    par: 3,
    walls: [
      { x: 92, y: 210, w: 176, h: 16 },
      { x: 92, y: 320, w: 176, h: 16 },
    ],
    water: [{ x: 180, y: 265, r: 24 }],
    sand: [{ x: 70, y: 265, r: 26 }],
  },
  {
    tee: { x: 60, y: 460 },
    cup: { x: 300, y: 80 },
    par: 3,
    walls: [
      { x: 120, y: 120, w: 18, h: 130 },
      { x: 222, y: 270, w: 18, h: 130 },
    ],
    water: [{ x: 95, y: 300, r: 28 }],
    sand: [{ x: 258, y: 165, r: 34 }],
  },
  {
    tee: { x: 300, y: 460 },
    cup: { x: 60, y: 80 },
    par: 4,
    walls: [
      { x: 70, y: 160, w: 140, h: 18 },
      { x: 150, y: 270, w: 140, h: 18 },
      { x: 70, y: 380, w: 140, h: 18 },
    ],
    water: [{ x: 270, y: 250, r: 28 }],
    sand: [{ x: 190, y: 105, r: 28 }],
  },
  {
    tee: { x: 180, y: 470 },
    cup: { x: 180, y: 68 },
    par: 4,
    walls: [
      { x: 64, y: 140, w: 16, h: 230 },
      { x: 280, y: 140, w: 16, h: 230 },
      { x: 64, y: 370, w: 96, h: 16 },
      { x: 200, y: 370, w: 96, h: 16 },
    ],
    water: [{ x: 180, y: 255, r: 28 }],
    sand: [{ x: 112, y: 100, r: 28 }],
  },
];

export function normalizeConfigGolf(raw?: { holes?: unknown; guide?: unknown } | null): ConfigGolf {
  const h = raw?.holes;
  const holes: GolfHoles = h === 7 || h === '7' ? 7 : h === 5 || h === '5' ? 5 : 3;
  const guide: GolfGuide = raw?.guide === 'off' ? 'off' : 'on';
  return { holes, guide };
}

export function golfCourse(config: ConfigGolf): readonly GolfHoleDef[] {
  return GOLF_HOLES.slice(0, config.holes);
}

export function golfTotalPar(config: ConfigGolf): number {
  return golfCourse(config).reduce((sum, h) => sum + h.par, 0);
}

export function currentGolfHole(state: StateGolf): GolfHoleDef {
  return (GOLF_HOLES[state.holeIndex] ?? GOLF_HOLES[0]) as GolfHoleDef;
}

export function createStateGolf(_seed: number, rawConfig?: { holes?: unknown; guide?: unknown } | null): StateGolf {
  const config = normalizeConfigGolf(rawConfig);
  const first = GOLF_HOLES[0] as GolfHoleDef;
  return {
    config,
    holeIndex: 0,
    ball: { x: first.tee.x, y: first.tee.y, vx: 0, vy: 0 },
    status: 'aiming',
    strokesThisHole: 0,
    totalStrokes: 0,
    results: [],
    pickedUp: false,
  };
}

function cloneState(s: StateGolf): StateGolf {
  return {
    ...s,
    config: { ...s.config },
    ball: { ...s.ball },
    results: s.results.map((r) => ({ ...r })),
  };
}

function inSand(hole: GolfHoleDef, x: number, y: number): boolean {
  for (const s of hole.sand) {
    if (Math.hypot(x - s.x, y - s.y) <= s.r) return true;
  }
  return false;
}

function hitWater(hole: GolfHoleDef, x: number, y: number): GolfCircle | null {
  for (const w of hole.water) {
    if (Math.hypot(x - w.x, y - w.y) <= w.r) return w;
  }
  return null;
}

/** Resolves a circle vs axis-aligned wall; returns true when a bounce happened. */
function collideWall(ball: { x: number; y: number; vx: number; vy: number }, wall: GolfWall, r: number, e: number): boolean {
  const minX = wall.x;
  const maxX = wall.x + wall.w;
  const minY = wall.y;
  const maxY = wall.y + wall.h;
  const cx = Math.max(minX, Math.min(maxX, ball.x));
  const cy = Math.max(minY, Math.min(maxY, ball.y));
  let dx = ball.x - cx;
  let dy = ball.y - cy;
  let dist = Math.hypot(dx, dy);
  if (dist >= r) return false;

  let nx: number;
  let ny: number;
  if (dist > 1e-6) {
    nx = dx / dist;
    ny = dy / dist;
    ball.x += nx * (r - dist);
    ball.y += ny * (r - dist);
  } else {
    const left = ball.x - minX;
    const right = maxX - ball.x;
    const top = ball.y - minY;
    const bottom = maxY - ball.y;
    const m = Math.min(left, right, top, bottom);
    if (m === left) {
      nx = -1;
      ny = 0;
      ball.x = minX - r;
    } else if (m === right) {
      nx = 1;
      ny = 0;
      ball.x = maxX + r;
    } else if (m === top) {
      nx = 0;
      ny = -1;
      ball.y = minY - r;
    } else {
      nx = 0;
      ny = 1;
      ball.y = maxY + r;
    }
    dist = 0;
  }
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + e) * vn * nx;
    ball.vy -= (1 + e) * vn * ny;
    return Math.abs(vn) > 30;
  }
  return false;
}

function finishHole(s: StateGolf, pickedUp: boolean, events: GolfEvent[]): void {
  const hole = currentGolfHole(s);
  s.ball.vx = 0;
  s.ball.vy = 0;
  s.pickedUp = pickedUp;
  s.status = 'holed';
  s.results.push({ strokes: s.strokesThisHole, par: hole.par });
  events.push({
    type: 'holed',
    hole: s.holeIndex + 1,
    strokes: s.strokesThisHole,
    par: hole.par,
    pickedUp,
  });
}

function loadNextHole(s: StateGolf): void {
  const hole = currentGolfHole(s);
  s.ball = { x: hole.tee.x, y: hole.tee.y, vx: 0, vy: 0 };
  s.strokesThisHole = 0;
  s.pickedUp = false;
  s.status = 'aiming';
}

export function dispatchGolf(state: StateGolf, command: GolfCommand): GolfStep {
  const events: GolfEvent[] = [];
  const next = cloneState(state);

  if (command.type === 'shoot') {
    if (next.status !== 'aiming') return { state: next, events };
    const len = Math.hypot(command.dirX, command.dirY);
    const power = Math.max(0, Math.min(1, command.power));
    if (len < 1e-6 || power <= 0.02) return { state: next, events };
    const speed = GOLF_MIN_SPEED + power * (GOLF_MAX_SPEED - GOLF_MIN_SPEED);
    next.ball.vx = (command.dirX / len) * speed;
    next.ball.vy = (command.dirY / len) * speed;
    next.strokesThisHole += 1;
    next.totalStrokes += 1;
    next.pickedUp = false;
    next.status = 'moving';
    events.push({ type: 'shoot', power, strokes: next.strokesThisHole });
    return { state: next, events };
  }

  if (command.type === 'next') {
    if (next.status !== 'holed') return { state: next, events };
    const hole = currentGolfHole(next);
    if (next.holeIndex + 1 >= next.config.holes) {
      next.status = 'done';
      const par = golfTotalPar(next.config);
      events.push({
        type: 'done',
        strokes: next.totalStrokes,
        par,
        relative: next.totalStrokes - par,
        holes: next.config.holes,
      });
    } else {
      next.holeIndex += 1;
      loadNextHole(next);
      void hole;
      events.push({ type: 'hole', hole: next.holeIndex + 1 });
    }
    return { state: next, events };
  }

  if (command.type === 'tick') {
    if (next.status !== 'moving') return { state: next, events };
    const total = Math.max(0, Math.min(120, command.ms));
    if (total <= 0) return { state: next, events };
    const steps = Math.max(1, Math.ceil(total / (1000 / 120)));
    const dt = total / 1000 / steps;
    const hole = currentGolfHole(next);
    const r = GOLF_BALL_R;

    for (let step = 0; step < steps; step++) {
      const b = next.ball;
      const speed = Math.hypot(b.vx, b.vy);
      if (speed <= GOLF_STOP_SPEED) {
        b.vx = 0;
        b.vy = 0;
        break;
      }
      const decel = GOLF_DECEL * (inSand(hole, b.x, b.y) ? GOLF_SAND_DECEL_MULT : 1);
      const ns = Math.max(0, speed - decel * dt);
      if (ns <= GOLF_STOP_SPEED) {
        b.vx = 0;
        b.vy = 0;
        break;
      }
      const k = ns / speed;
      b.vx *= k;
      b.vy *= k;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      const water = hitWater(hole, b.x, b.y);
      if (water) {
        const tx = water.x;
        const ty = water.y;
        next.ball = { x: hole.tee.x, y: hole.tee.y, vx: 0, vy: 0 };
        next.strokesThisHole += 1;
        next.totalStrokes += 1;
        events.push({ type: 'water', x: tx, y: ty, penalty: 1, strokes: next.strokesThisHole });
        if (next.strokesThisHole >= GOLF_MAX_STROKES) {
          finishHole(next, true, events);
        } else {
          next.status = 'aiming';
        }
        return { state: next, events };
      }

      const cupDist = Math.hypot(b.x - hole.cup.x, b.y - hole.cup.y);
      const curSpeed = Math.hypot(b.vx, b.vy);
      if (cupDist <= GOLF_CUP_R - 2 || (cupDist <= GOLF_CUP_R && curSpeed <= GOLF_CUP_CAPTURE_SPEED)) {
        b.x = hole.cup.x;
        b.y = hole.cup.y;
        finishHole(next, false, events);
        return { state: next, events };
      }

      for (const wall of hole.walls) {
        if (collideWall(b, wall, r, GOLF_WALL_E)) events.push({ type: 'bounce', x: b.x, y: b.y });
      }
      if (b.x < r) {
        b.x = r;
        if (b.vx < 0) {
          if (-b.vx > 30) events.push({ type: 'bounce', x: b.x, y: b.y });
          b.vx = -b.vx * GOLF_WALL_E;
        }
      } else if (b.x > GOLF_W - r) {
        b.x = GOLF_W - r;
        if (b.vx > 0) {
          if (b.vx > 30) events.push({ type: 'bounce', x: b.x, y: b.y });
          b.vx = -b.vx * GOLF_WALL_E;
        }
      }
      if (b.y < r) {
        b.y = r;
        if (b.vy < 0) {
          if (-b.vy > 30) events.push({ type: 'bounce', x: b.x, y: b.y });
          b.vy = -b.vy * GOLF_WALL_E;
        }
      } else if (b.y > GOLF_H - r) {
        b.y = GOLF_H - r;
        if (b.vy > 0) {
          if (b.vy > 30) events.push({ type: 'bounce', x: b.x, y: b.y });
          b.vy = -b.vy * GOLF_WALL_E;
        }
      }
    }

    if (next.status === 'moving' && next.ball.vx === 0 && next.ball.vy === 0) {
      if (next.strokesThisHole >= GOLF_MAX_STROKES) finishHole(next, true, events);
      else next.status = 'aiming';
    }
    return { state: next, events };
  }

  return { state: next, events };
}