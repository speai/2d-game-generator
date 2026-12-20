import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { VirtualStage } from '@games/render/virtual-stage';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  newSeed,
  hapticCue,
  platformStorage,
  type BrandConfig,
} from '@games/ui';
import {
  GRAVITY_MODES,
  GRAVITY_SPEEDS,
  GRAV_GATE_W,
  GRAV_PLAYER_R,
  GRAV_PLAYER_X,
  GRAV_PLAY_BOTTOM,
  GRAV_PLAY_TOP,
  createStateGravity,
  dispatchGravity,
  gravityScore,
  normalizeConfigGravity,
  tickGravity,
  type ConfigGravity,
  type GravityEvent,
  type GravityGate,
  type GravityMode,
    type GravitySpeed,
  type StateGravity,
} from '@games/kernel-gravity';

export interface GameGravityOptions {
  speed?: GravitySpeed;
  mode?: GravityMode;
}

export interface BootGravityConfig {
  brand: BrandConfig;
  game?: GameGravityOptions;
}

const STAGE_W = 360;
const STAGE_H = 520;
const RESULT_PAUSE_MS = 640;

interface Palette {
  bg: string;
  surface: string;
  surface2: string;
  surface3: string;
  text: string;
  textDim: string;
  accent: string;
  accentStrong: string;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
  big: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  grav: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function fmtTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return `rgba(100,116,139,${alpha})`;
  const n = parseInt(m[1] as string, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

export function bootGravity({ brand, game }: BootGravityConfig): void {
  const cfg: ConfigGravity = normalizeConfigGravity(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `gravity:best:${cfg.speed}:${cfg.mode}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#aim-tip');
  const scoreEl = $('#score');
  const gatesEl = $('#gates');
  const livesEl = $('#lives');
  const bestEl = $('#best');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D not supported');

  const view = new VirtualStage({
    logicalWidth: STAGE_W,
    logicalHeight: STAGE_H,
    mode: 'contain',
    safeInset: { top: 6, right: 6, bottom: 6, left: 6 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateGravity = createStateGravity(newSeed(), cfg);
  let started = false;
  let roundToken = 0;
  let roundEnded = false;
  let endTimer: number | undefined;
  let lastHud = '';
  let lastTip = '';
  let animMs = 0;
  let shake = 0;
  let flash = 0;
  let palette: Palette;
  const popups: Popup[] = [];
  const particles: Particle[] = [];

  function readPalette(): Palette {
    const cs = getComputedStyle(stageEl);
    const get = (name: string, fallback: string): string => cs.getPropertyValue(name).trim() || fallback;
    return {
      bg: get('--bg', '#faf8ef'),
      surface: get('--surface', '#ffffff'),
      surface2: get('--surface-2', '#f3eee4'),
      surface3: get('--surface-3', '#e7e0d3'),
      text: get('--text', '#3b332b'),
      textDim: get('--text-dim', '#8a7f72'),
      accent: get('--accent', '#f5a623'),
      accentStrong: get('--accent-strong', '#d97706'),
    };
  }

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
      onTheme: () => {
        palette = readPalette();
        draw();
      },
    },
  });
  palette = readPalette();

  function speedLabel(): string {
    return GRAVITY_SPEEDS[state.speed].name;
  }

  function modeLabel(): string {
    return state.mode === 'shield' ? `护盾 ${state.lives}/${GRAVITY_MODES.shield.lives}` : '经典一命';
  }

  function tipTextFor(): string {
    if (state.status === 'done') return '撞墙了，按 R 或点重新开始';
    if (!started) return '点按开始 · 翻转重力穿门';
    if (state.mode === 'shield' && state.lives < GRAVITY_MODES.shield.lives) {
      return `护盾尚余 ${state.lives} 层 · 看准开口再翻转`;
    }
    return state.dir === 1 ? '重力向下 · 点按翻到上壁' : '重力向上 · 点按翻到下壁';
  }

  function updateHud(): void {
    const score = gravityScore(state);
    const sig = `${score}:${state.gateCount}:${state.lives}:${state.status}:${Math.floor(state.elapsedMs / 250)}:${best}`;
    if (sig !== lastHud) {
      lastHud = sig;
      setText(scoreEl, String(score));
      setText(gatesEl, String(state.gateCount));
      setText(livesEl, String(state.lives));
    }
    setText(bestEl, String(best));
    const tip = tipTextFor();
    if (tip !== lastTip) {
      lastTip = tip;
      setText(tipEl, tip);
    }
    const nextGate = state.gates.find((g) => !g.resolved && g.x >= GRAV_PLAYER_X - 12) ?? null;
    stageEl.dataset.status = started ? state.status : 'ready';
    stageEl.dataset.speed = state.speed;
    stageEl.dataset.mode = state.mode;
    stageEl.dataset.y = state.y.toFixed(1);
    stageEl.dataset.vy = state.vy.toFixed(1);
    stageEl.dataset.dir = String(state.dir);
    stageEl.dataset.distance = String(Math.floor(state.distance));
    stageEl.dataset.gates = String(state.gateCount);
    stageEl.dataset.lives = String(state.lives);
    stageEl.dataset.score = String(score);
    stageEl.dataset.elapsedMs = String(Math.round(state.elapsedMs));
    stageEl.dataset.best = String(best);
    stageEl.dataset.endedReason = state.endedReason ?? '';
    stageEl.dataset.nextGateIn = nextGate ? String(Math.round(nextGate.x - GRAV_PLAYER_X)) : '-1';
    stageEl.dataset.nextGateSide = nextGate ? nextGate.side : '';
    stageEl.dataset.nextGateEdge = nextGate ? String(Math.round(nextGate.edge)) : '';
  }

  function pushPopup(x: number, y: number, text: string, color: string, big: boolean): void {
    popups.push({ x: clamp(x, 46, STAGE_W - 46), y: clamp(y, 76, STAGE_H - 72), text, life: 0, max: 760, color, big });
  }

  function spawnBurst(x: number, y: number, colors: readonly string[], count: number, power: number, grav: number): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (i % 3) * 0.35;
      const sp = power * (0.45 + ((i * 37) % 11) / 18);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0,
        max: 360 + ((i * 53) % 240),
        size: 2 + (i % 3),
        color: colors[i % colors.length] as string,
        grav,
      });
    }
  }

  function handleDone(ev: Extract<GravityEvent, { type: 'done' }>): void {
    if (roundEnded) return;
    roundEnded = true;
    const score = ev.score;
    const record = score > best && score > 0;
    if (record) {
      best = score;
      store.save(bestSlot, best);
    }
    sfx.play('over');
    if (record) sfx.play('record', { delay: 0.22 });
    hapticCue('fail');
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, 'CORRIDOR ENDED');
      setText(modalTitle, '撞墙了！');
      setText(
        modalText,
        `${speedLabel()} · ${GRAVITY_MODES[state.mode].name} · 穿过 ${ev.gateCount} 道门 · 飞行 ${Math.floor(ev.distance / 10)} 米 · 用时 ${fmtTime(ev.elapsedMs)}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(score));
      setText(modalBest, String(best));
      dialog.open();
    }, RESULT_PAUSE_MS);
  }

  function handleEvents(events: GravityEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'flip') {
        sfx.play('flip');
        hapticCue('tap');
        const cols = ev.dir === 1 ? ['#fde047', '#fb923c', '#ffffff'] : ['#bae6fd', '#38bdf8', '#ffffff'];
        spawnBurst(GRAV_PLAYER_X, state.y, cols, 6, 70, 0);
      } else if (ev.type === 'pass') {
        sfx.play('score');
        pushPopup(GRAV_PLAYER_X + 34, state.y - 34, '过门 +12', '#fde68a', false);
        pulseClass(scoreEl, 'is-bumped');
      } else if (ev.type === 'hit') {
        sfx.play('bump');
        hapticCue('warning');
        shake = Math.max(shake, 0.8);
        flash = Math.max(flash, 0.65);
        pushPopup(GRAV_PLAYER_X + 20, state.y - 28, `护盾 -1`, '#fecaca', true);
        spawnBurst(GRAV_PLAYER_X + 8, state.y, ['#fda4af', '#fde047', '#ffffff'], 12, 120, 120);
        pulseClass(livesEl, 'is-bumped');
      } else if (ev.type === 'crash') {
        sfx.play('boom');
        hapticCue('fail');
        shake = 1;
        flash = 1;
        spawnBurst(ev.x, ev.y, ['#fb923c', '#fda4af', '#fde047', '#f8fafc'], 22, 190, 260);
      } else if (ev.type === 'done') {
        handleDone(ev);
      }
    }
    updateHud();
  }

  function flip(): void {
    if (state.status !== 'playing' || dialog.isOpen) return;
    started = true;
    const res = dispatchGravity(state, { type: 'flip' });
    state = res.state;
    handleEvents(res.events);
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    popups.length = 0;
    particles.length = 0;
    shake = 0;
    flash = 0;
    started = false;
    state = createStateGravity(newSeed(), cfg);
    lastHud = '';
    lastTip = '';
    updateHud();
    draw();
    chrome.toast(`${speedLabel()}速度 · ${GRAVITY_MODES[cfg.mode].name} · 点按翻转重力`, 1600);
  }

  function stepSim(dtMs: number): void {
    animMs += dtMs;
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i] as Popup;
      p.life += dtMs;
      if (p.life >= p.max) popups.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i] as Particle;
      p.life += dtMs;
      if (p.life >= p.max) {
        particles.splice(i, 1);
        continue;
      }
      const dtSec = dtMs / 1000;
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.vy += p.grav * dtSec;
    }
    if (shake > 0) shake = Math.max(0, shake - dtMs / 420);
    if (flash > 0) flash = Math.max(0, flash - dtMs / 260);
    if (started && state.status === 'playing') {
      const res = tickGravity(state, dtMs);
      state = res.state;
      handleEvents(res.events);
    }
    updateHud();
  }

  // ---------- drawing ----------

  function rr(x: number, y: number, w: number, h: number, r: number): void {
    const c = ctx as CanvasRenderingContext2D;
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + rad, y);
    c.arcTo(x + w, y, x + w, y + h, rad);
    c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad);
    c.arcTo(x, y, x + w, y, rad);
    c.closePath();
  }

  function drawBackdrop(): void {
    const c = ctx as CanvasRenderingContext2D;
    rr(0, 0, STAGE_W, STAGE_H, 22);
    const bg = c.createLinearGradient(0, 0, 0, STAGE_H);
    bg.addColorStop(0, palette.bg);
    bg.addColorStop(0.5, palette.surface2);
    bg.addColorStop(1, palette.surface3);
    c.fillStyle = bg;
    c.fill();
    const warm = c.createLinearGradient(0, GRAV_PLAY_TOP, 0, 250);
    warm.addColorStop(0, 'rgba(251,113,133,0.11)');
    warm.addColorStop(1, 'rgba(251,113,133,0)');
    c.fillStyle = warm;
    c.fillRect(0, GRAV_PLAY_TOP, STAGE_W, 200);
    const cool = c.createLinearGradient(0, GRAV_PLAY_BOTTOM, 0, 280);
    cool.addColorStop(0, 'rgba(56,189,248,0.12)');
    cool.addColorStop(1, 'rgba(56,189,248,0)');
    c.fillStyle = cool;
    c.fillRect(0, 280, STAGE_W, GRAV_PLAY_BOTTOM - 280);
    c.save();
    c.fillStyle = palette.textDim;
    c.globalAlpha = 0.16;
    for (let i = 0; i < 22; i++) {
      const sx = 12 + ((i * 83) % 336);
      const sy = 70 + ((i * 67) % 380);
      c.beginPath();
      c.arc(sx, sy, 1 + (i % 3) * 0.5, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  function drawField(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.beginPath();
    c.rect(0, GRAV_PLAY_TOP, STAGE_W, GRAV_PLAY_BOTTOM - GRAV_PLAY_TOP);
    c.clip();
    // Faint horizontal guide lanes.
    c.save();
    c.strokeStyle = hexToRgba(palette.text, 0.07);
    c.lineWidth = 1.2;
    c.setLineDash([4, 9]);
    for (let i = 1; i <= 3; i++) {
      const y = GRAV_PLAY_TOP + ((GRAV_PLAY_BOTTOM - GRAV_PLAY_TOP) * i) / 4;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(STAGE_W, y);
      c.stroke();
    }
    c.restore();
    // Scrolling chevron columns for depth.
    c.save();
    c.strokeStyle = hexToRgba(palette.text, 0.06);
    c.lineWidth = 2;
    c.lineCap = 'round';
    const span = 76;
    for (let i = 0; i < 6; i++) {
      const x = STAGE_W - ((((i * span) + state.distance * 0.5) % (span * 6)) + span * 6) % (span * 6) + 24;
      for (let y = GRAV_PLAY_TOP + 40; y < GRAV_PLAY_BOTTOM - 30; y += 64) {
        c.beginPath();
        c.moveTo(x - 7, y + 8);
        c.lineTo(x, y);
        c.lineTo(x + 7, y + 8);
        c.stroke();
      }
    }
    c.restore();
    // Speed lines.
    c.strokeStyle = hexToRgba(palette.text, 0.09);
    c.lineWidth = 1.5;
    for (let i = 0; i < 10; i++) {
      const s = 480;
      const par = 0.9 + (i % 3) * 0.45;
      const x = STAGE_W - ((((i * 97) + state.distance * par) % s) + s) % s + 40;
      const y = GRAV_PLAY_TOP + 24 + ((i * 59) % (GRAV_PLAY_BOTTOM - GRAV_PLAY_TOP - 60));
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 14 + (i % 4) * 7, y);
      c.stroke();
    }
    c.restore();
  }

  function drawSlabs(): void {
    const c = ctx as CanvasRenderingContext2D;
    // Ceiling slab.
    const top = c.createLinearGradient(0, 0, 0, GRAV_PLAY_TOP);
    top.addColorStop(0, '#0b1220');
    top.addColorStop(1, '#334155');
    c.fillStyle = top;
    c.fillRect(0, 0, STAGE_W, GRAV_PLAY_TOP);
    c.fillStyle = 'rgba(251,113,133,0.9)';
    c.fillRect(0, GRAV_PLAY_TOP - 3, STAGE_W, 3);
    c.fillStyle = 'rgba(226,232,240,0.25)';
    for (let x = 20; x < STAGE_W; x += 44) {
      c.beginPath();
      c.arc(x, 40, 2.4, 0, Math.PI * 2);
      c.fill();
    }
    // Floor slab.
    const bot = c.createLinearGradient(0, GRAV_PLAY_BOTTOM, 0, STAGE_H);
    bot.addColorStop(0, '#334155');
    bot.addColorStop(1, '#0b1220');
    c.fillStyle = bot;
    c.fillRect(0, GRAV_PLAY_BOTTOM, STAGE_W, STAGE_H - GRAV_PLAY_BOTTOM);
    c.fillStyle = 'rgba(56,189,248,0.9)';
    c.fillRect(0, GRAV_PLAY_BOTTOM, STAGE_W, 3);
    c.fillStyle = 'rgba(226,232,240,0.25)';
    for (let x = 20; x < STAGE_W; x += 44) {
      c.beginPath();
      c.arc(x, GRAV_PLAY_BOTTOM + 18, 2.4, 0, Math.PI * 2);
      c.fill();
    }
  }

  function drawGate(g: GravityGate): void {
    const c = ctx as CanvasRenderingContext2D;
    if (g.x < -30 || g.x > STAGE_W + 30) return;
    const half = GRAV_GATE_W / 2;
    const warm = g.side === 'bottom';
    const bright = warm ? '#fb7185' : '#38bdf8';
    const mid = warm ? '#e11d48' : '#0284c7';
    const dark = warm ? '#7f1d1d' : '#0c4a6e';
    const y0 = g.side === 'bottom' ? 0 : g.edge;
    const y1 = g.side === 'bottom' ? g.edge : STAGE_H;
    if (y1 - y0 < 2) return;
    c.save();
    if (g.resolved) c.globalAlpha = 0.62;
    c.save();
    c.shadowColor = warm ? 'rgba(251,113,133,0.5)' : 'rgba(56,189,248,0.55)';
    c.shadowBlur = 10;
    rr(g.x - half, y0, GRAV_GATE_W, y1 - y0, 4);
    const wall = c.createLinearGradient(g.x - half, 0, g.x + half, 0);
    wall.addColorStop(0, dark);
    wall.addColorStop(0.45, bright);
    wall.addColorStop(0.62, mid);
    wall.addColorStop(1, dark);
    c.fillStyle = wall;
    c.fill();
    c.restore();
    // Hazard stripes clipped to the slab.
    c.save();
    rr(g.x - half, y0, GRAV_GATE_W, y1 - y0, 4);
    c.clip();
    c.strokeStyle = 'rgba(255,255,255,0.2)';
    c.lineWidth = 3;
    for (let yy = y0 - 24; yy < y1 + 24; yy += 22) {
      c.beginPath();
      c.moveTo(g.x - half, yy + 12);
      c.lineTo(g.x + half, yy);
      c.stroke();
    }
    c.restore();
    rr(g.x - half, y0, GRAV_GATE_W, y1 - y0, 4);
    c.strokeStyle = 'rgba(15,23,42,0.8)';
    c.lineWidth = 1.4;
    c.stroke();
    // Rounded end cap facing the opening, with a chevron pointing into the safe gap.
    const capY = g.side === 'bottom' ? g.edge - 13 : g.edge;
    c.save();
    c.shadowColor = warm ? 'rgba(251,113,133,0.75)' : 'rgba(56,189,248,0.8)';
    c.shadowBlur = 12;
    rr(g.x - 13, capY, 26, 13, 6);
    const capGrad = c.createLinearGradient(g.x, capY, g.x, capY + 13);
    capGrad.addColorStop(0, warm ? '#fecdd3' : '#bae6fd');
    capGrad.addColorStop(1, bright);
    c.fillStyle = capGrad;
    c.fill();
    c.restore();
    rr(g.x - 13, capY, 26, 13, 6);
    c.strokeStyle = dark;
    c.lineWidth = 1.5;
    c.stroke();
    c.save();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    if (g.side === 'bottom') {
      // Opening below: chevron points down.
      c.moveTo(g.x - 4.5, capY + 4);
      c.lineTo(g.x, capY + 8.5);
      c.lineTo(g.x + 4.5, capY + 4);
    } else {
      // Opening above: chevron points up.
      c.moveTo(g.x - 4.5, capY + 9);
      c.lineTo(g.x, capY + 4.5);
      c.lineTo(g.x + 4.5, capY + 9);
    }
    c.stroke();
    c.restore();
    c.restore();
  }

  function drawPlayer(): void {
    const c = ctx as CanvasRenderingContext2D;
    const down = state.dir === 1;
    const warm = down ? '#fde047' : '#bae6fd';
    const hot = down ? '#f97316' : '#0ea5e9';
    const outline = down ? '#7c2d12' : '#0c4a6e';
    const crashed = state.status === 'done' && state.endedReason === 'crash';

    // Velocity ghosts trailing opposite the motion.
    for (let i = 3; i >= 1; i--) {
      const ty = clamp(state.y - state.vy * 0.014 * i, GRAV_PLAY_TOP + 6, GRAV_PLAY_BOTTOM - 6);
      c.beginPath();
      c.arc(GRAV_PLAYER_X, ty, GRAV_PLAYER_R - i * 2.2, 0, Math.PI * 2);
      c.fillStyle = hexToRgba(hot, 0.14 - i * 0.03);
      c.fill();
    }

    c.save();
    c.translate(GRAV_PLAYER_X, state.y);
    // Rotating dashed gravity ring.
    c.save();
    c.rotate((animMs / 900) * state.dir);
    c.setLineDash([6, 5]);
    c.strokeStyle = hexToRgba(hot, crashed ? 0.3 : 0.65);
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, GRAV_PLAYER_R + 5.5, 0, Math.PI * 2);
    c.stroke();
    c.restore();

    if (crashed) {
      c.globalAlpha = 0.82;
    }
    c.save();
    c.shadowColor = crashed ? 'rgba(148,163,184,0.6)' : down ? 'rgba(251,146,60,0.85)' : 'rgba(56,189,248,0.85)';
    c.shadowBlur = 14;
    c.beginPath();
    c.arc(0, 0, GRAV_PLAYER_R, 0, Math.PI * 2);
    const orb = c.createRadialGradient(-4, -4, 1.5, 0, 0, GRAV_PLAYER_R + 1);
    orb.addColorStop(0, crashed ? '#f1f5f9' : '#ffffff');
    orb.addColorStop(0.35, crashed ? '#cbd5e1' : warm);
    orb.addColorStop(1, crashed ? '#64748b' : hot);
    c.fillStyle = orb;
    c.fill();
    c.restore();
    c.beginPath();
    c.arc(0, 0, GRAV_PLAYER_R, 0, Math.PI * 2);
    c.strokeStyle = crashed ? '#334155' : outline;
    c.lineWidth = 1.8;
    c.stroke();

    if (!crashed) {
      // Core arrow shows which wall gravity currently pulls toward.
      c.save();
      c.strokeStyle = outline;
      c.lineWidth = 2.4;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      const s = down ? 1 : -1;
      c.beginPath();
      c.moveTo(0, -4.5 * s);
      c.lineTo(0, 5 * s);
      c.moveTo(-3.8 * s, 1.4 * s);
      c.lineTo(0, 5 * s);
      c.lineTo(3.8 * s, 1.4 * s);
      c.stroke();
      c.restore();
    } else {
      c.strokeStyle = '#334155';
      c.lineWidth = 2;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-4, -4);
      c.lineTo(4, 4);
      c.moveTo(4, -4);
      c.lineTo(-4, 4);
      c.stroke();
    }
    c.restore();
  }

  function drawHeader(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.textBaseline = 'middle';
    c.shadowColor = 'rgba(0,0,0,0.55)';
    c.shadowBlur = 4;
    c.font = '800 13px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillStyle = '#f8fafc';
    c.textAlign = 'left';
    c.fillText(`${speedLabel()} · ${modeLabel()}`, 16, 26);
    c.textAlign = 'right';
    c.font = '700 12px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillStyle = '#cbd5e1';
    c.fillText(`过门 ${state.gateCount}`, STAGE_W - 16, 26);
    c.restore();
  }

  function drawPopups(): void {
    const c = ctx as CanvasRenderingContext2D;
    for (const p of popups) {
      const k = p.life / p.max;
      c.save();
      c.globalAlpha = 1 - k * k;
      c.lineWidth = p.big ? 4 : 3;
      c.strokeStyle = 'rgba(15,23,42,0.72)';
      c.font = `${p.big ? 900 : 800} ${p.big ? 17 : 14}px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const py = p.y - k * 24;
      c.strokeText(p.text, p.x, py);
      c.fillStyle = p.color;
      c.fillText(p.text, p.x, py);
      c.restore();
    }
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.restore();

    c.save();
    drawBackdrop();
    const sx = shake > 0 ? Math.sin(animMs * 0.085) * shake * 6 : 0;
    const sy = shake > 0 ? Math.cos(animMs * 0.11) * shake * 4 : 0;
    c.save();
    c.translate(sx, sy);
    drawField();
    c.save();
    c.beginPath();
    c.rect(-20, GRAV_PLAY_TOP, STAGE_W + 40, GRAV_PLAY_BOTTOM - GRAV_PLAY_TOP);
    c.clip();
    for (const g of state.gates) drawGate(g);
    drawPlayer();
    c.restore();
    for (const p of particles) {
      const k = p.life / p.max;
      c.save();
      c.globalAlpha = Math.max(0, 1 - k * k);
      c.fillStyle = p.color;
      c.beginPath();
      c.arc(p.x, clamp(p.y, GRAV_PLAY_TOP + 2, GRAV_PLAY_BOTTOM - 2), p.size * (1 - k * 0.45), 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    c.restore();
    drawSlabs();
    drawHeader();
    drawPopups();
    if (flash > 0) {
      c.fillStyle = `rgba(255,255,255,${(flash * 0.42).toFixed(3)})`;
      c.fillRect(0, 0, STAGE_W, STAGE_H);
    }
    c.restore();
  }

  // ---------- input ----------

  stageEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    sfx.unlock();
    if (dialog.isOpen) return;
    flip();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      if (!e.repeat) newGame();
      return;
    }
    if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'w' || e.key === 'W') {
      e.preventDefault();
      if (e.repeat) return;
      sfx.unlock();
      flip();
    }
  });

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => draw(),
      onError: (error) => console.error('[gravity] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  function publishProbe(): void {
    stageEl.dataset.vstage = JSON.stringify(view.probe());
  }

  function onViewportChange(): void {
    view.syncCanvas(canvas);
    view.applyCanvasTransform(ctx as CanvasRenderingContext2D);
    publishProbe();
    draw();
  }

  view.observe(stageEl, onViewportChange);
  updateHud();
  loop.start();
  bindVisibilityPause(loop);
  chrome.toast(`${speedLabel()}速度 · ${GRAVITY_MODES[cfg.mode].name} · 点按翻转重力`, 1600);
}