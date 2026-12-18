import { Rng } from '@games/core';

export type PongAi = 'easy' | 'normal' | 'hard';
export type PongTarget = 7 | 11;

export const PONG_W = 360;
export const PONG_H = 520;
export const PONG_BALL_R = 6.5;
export const PONG_PLAYER_Y = 486;
export const PONG_AI_Y = 32;
export const PONG_PLAYER_W = 78;
export const PONG_AI_W = 70;

export interface ConfigPong {
  ai: PongAi;
  target: PongTarget;
}

export interface PongBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export interface StatePong {
  config: ConfigPong;
  rngState: number;
  ball: PongBall;
  playerX: number;
  aiX: number;
  aiBias: number;
  playerScore: number;
  aiScore: number;
  rally: number;
  bestRally: number;
  serveMs: number;
  serveDir: -1 | 1;
  status: 'playing' | 'over';
  winner: 'player' | 'ai' | null;
}

export type PongEvent =
  | { type: 'serve' }
  | { type: 'wall' }
  | { type: 'paddle'; seat: 'player' | 'ai'; rally: number }
  | { type: 'point'; winner: 'player' | 'ai'; playerScore: number; aiScore: number }
  | { type: 'over'; winner: 'player' | 'ai'; playerScore: number; aiScore: number };

export type PongCommand = { type: 'move'; x: number };

export interface PongStep {
  state: StatePong;
  events: PongEvent[];
}

interface AiSpec {
  speed: number;
  error: number;
}

const AI: Record<PongAi, AiSpec> = {
  easy: { speed: 145, error: 36 },
  normal: { speed: 205, error: 19 },
  hard: { speed: 270, error: 8 },
};

const BASE_SPEED = 222;
const MAX_SPEED = 430;

export function normalizeConfigPong(raw?: { ai?: unknown; target?: unknown } | null): ConfigPong {
  const ai: PongAi = raw?.ai === 'easy' || raw?.ai === 'normal' || raw?.ai === 'hard' ? raw.ai : 'normal';
  const target: PongTarget = raw?.target === 7 || raw?.target === 11 ? raw.target : 7;
  return { ai, target };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function clampPaddle(x: number, width: number): number {
  const half = width / 2 + 4;
  return clamp(x, half, PONG_W - half);
}

function serve(state: StatePong, rng: Rng, events: PongEvent[]): void {
  const aiSpec = AI[state.config.ai];
  const vx = (rng.next() * 2 - 1) * 74;
  const vy = Math.sqrt(Math.max(1, BASE_SPEED * BASE_SPEED - vx * vx)) * state.serveDir;
  state.ball = { x: PONG_W / 2, y: PONG_H / 2, vx, vy, r: PONG_BALL_R };
  state.serveMs = 0;
  state.aiBias = (rng.next() * 2 - 1) * aiSpec.error;
  events.push({ type: 'serve' });
}

export function createStatePong(seed: number, rawConfig?: { ai?: unknown; target?: unknown } | null): StatePong {
  const config = normalizeConfigPong(rawConfig);
  const rng = new Rng(seed);
  const state: StatePong = {
    config,
    rngState: rng.state,
    ball: { x: PONG_W / 2, y: PONG_H / 2, vx: 0, vy: 0, r: PONG_BALL_R },
    playerX: PONG_W / 2,
    aiX: PONG_W / 2,
    aiBias: 0,
    playerScore: 0,
    aiScore: 0,
    rally: 0,
    bestRally: 0,
    serveMs: 900,
    serveDir: -1,
    status: 'playing',
    winner: null,
  };
  // Advance the deterministic rng state so replays after serve are stable.
  rng.next();
  state.rngState = rng.state;
  return state;
}

export function dispatchPong(state: StatePong, command: PongCommand): PongStep {
  if (state.status !== 'playing' || command.type !== 'move') return { state, events: [] };
  const x = clampPaddle(command.x, PONG_PLAYER_W);
  if (x === state.playerX) return { state, events: [] };
  return { state: { ...state, playerX: x }, events: [] };
}

function resetBall(state: StatePong, rng: Rng, winner: 'player' | 'ai'): void {
  state.ball = { x: PONG_W / 2, y: PONG_H / 2, vx: 0, vy: 0, r: PONG_BALL_R };
  state.serveMs = 850;
  state.serveDir = state.serveDir === -1 ? 1 : -1;
  state.rally = 0;
  state.aiBias = (rng.next() * 2 - 1) * AI[state.config.ai].error;
  void winner;
}

export function tickPong(state: StatePong, dtMs: number): PongStep {
  if (state.status !== 'playing' || !(dtMs > 0)) return { state, events: [] };
  const events: PongEvent[] = [];
  const s: StatePong = { ...state, ball: { ...state.ball }, config: { ...state.config } };
  const rng = new Rng(s.rngState);
  const aiSpec = AI[s.config.ai];
  let remaining = Math.min(dtMs, 200);
  let guard = 0;
  while (remaining > 0 && s.status === 'playing' && guard < 60) {
    guard += 1;
    const stepMs = Math.min(4, remaining);
    remaining -= stepMs;
    const dt = stepMs / 1000;

    if (s.serveMs > 0) {
      s.serveMs -= stepMs;
      if (s.serveMs <= 0) {
        s.serveMs = 0;
        serve(s, rng, events);
      }
      // AI drifts home while waiting.
      const target = PONG_W / 2;
      s.aiX += clamp(target - s.aiX, -aiSpec.speed * dt, aiSpec.speed * dt);
      continue;
    }

    // AI paddle tracks the ball with difficulty-scaled error and speed.
    const target = clampPaddle(s.ball.x + s.aiBias, PONG_AI_W);
    s.aiX += clamp(target - s.aiX, -aiSpec.speed * dt, aiSpec.speed * dt);
    s.aiX = clampPaddle(s.aiX, PONG_AI_W);

    const b = s.ball;
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    if (b.x - b.r < 0) {
      b.x = b.r;
      b.vx = Math.abs(b.vx);
      events.push({ type: 'wall' });
    } else if (b.x + b.r > PONG_W) {
      b.x = PONG_W - b.r;
      b.vx = -Math.abs(b.vx);
      events.push({ type: 'wall' });
    }

    const speedNow = Math.hypot(b.vx, b.vy);

    // Player paddle (bottom), ball moving down.
    if (b.vy > 0 && b.y + b.r >= PONG_PLAYER_Y - 6 && b.y - b.r <= PONG_PLAYER_Y + 8) {
      if (Math.abs(b.x - s.playerX) <= PONG_PLAYER_W / 2 + b.r) {
        const rel = clamp((b.x - s.playerX) / (PONG_PLAYER_W / 2), -1, 1);
        const speed = Math.min(MAX_SPEED, Math.max(BASE_SPEED, speedNow * 1.04));
        const angle = clamp(rel * 0.78 + (b.vx / Math.max(1, speedNow)) * 0.18, -0.82, 0.82);
        b.vx = Math.sin(angle) * speed;
        b.vy = -Math.cos(angle) * speed;
        b.y = PONG_PLAYER_Y - 6 - b.r;
        s.rally += 1;
        s.bestRally = Math.max(s.bestRally, s.rally);
        events.push({ type: 'paddle', seat: 'player', rally: s.rally });
      }
    }

    // AI paddle (top), ball moving up.
    if (b.vy < 0 && b.y - b.r <= PONG_AI_Y + 6 && b.y + b.r >= PONG_AI_Y - 8) {
      if (Math.abs(b.x - s.aiX) <= PONG_AI_W / 2 + b.r) {
        const rel = clamp((b.x - s.aiX) / (PONG_AI_W / 2), -1, 1);
        const speed = Math.min(MAX_SPEED, Math.max(BASE_SPEED, speedNow * 1.035));
        const angle = clamp(rel * 0.68 + (b.vx / Math.max(1, speedNow)) * 0.16, -0.78, 0.78);
        b.vx = Math.sin(angle) * speed;
        b.vy = Math.cos(angle) * speed;
        b.y = PONG_AI_Y + 6 + b.r;
        s.rally += 1;
        s.bestRally = Math.max(s.bestRally, s.rally);
        s.aiBias = (rng.next() * 2 - 1) * aiSpec.error;
        events.push({ type: 'paddle', seat: 'ai', rally: s.rally });
      }
    }

    // Scoring: ball leaves past either baseline.
    let winner: 'player' | 'ai' | null = null;
    if (b.y - b.r > PONG_H) winner = 'ai';
    else if (b.y + b.r < 0) winner = 'player';

    if (winner) {
      if (winner === 'player') s.playerScore += 1;
      else s.aiScore += 1;
      events.push({ type: 'point', winner, playerScore: s.playerScore, aiScore: s.aiScore });
      if (s.playerScore >= s.config.target || s.aiScore >= s.config.target) {
        s.status = 'over';
        s.winner = s.playerScore > s.aiScore ? 'player' : 'ai';
        s.serveMs = 0;
        events.push({ type: 'over', winner: s.winner, playerScore: s.playerScore, aiScore: s.aiScore });
        break;
      }
      resetBall(s, rng, winner);
    }
  }
  s.rngState = rng.state;
  return { state: s, events };
}