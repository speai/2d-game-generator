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
  GLIDER_PLANES,
  GLIDER_PLAY_BOTTOM,
  GLIDER_PLAY_TOP,
  GLIDER_R,
  GLIDER_RING_VISUAL_R,
  GLIDER_WINDS,
  createStateGlider,
  dispatchGlider,
  gliderScore,
  gliderWind,
  normalizeConfigGlider,
  tickGlider,
  type ConfigGlider,
  type GliderEvent,
  type GliderPlane,
  type GliderRing,
  type GliderWind,
  type StateGlider,
} from '@games/kernel-glider';

export interface GameGliderOptions {
  plane?: GliderPlane;
  wind?: GliderWind;
}

export interface BootGliderConfig {
  brand: BrandConfig;
  game?: GameGliderOptions;
}

const STAGE_W = 360;
const STAGE_H = 520;
const PLANE_X = 84;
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

export function bootGlider({ brand, game }: BootGliderConfig): void {
  const cfg: ConfigGlider = normalizeConfigGlider(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `glider:best:${cfg.plane}:${cfg.wind}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#aim-tip');
  const scoreEl = $('#score');
  const distEl = $('#dist');
  const ringsEl = $('#rings');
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

  let state: StateGlider = createStateGlider(newSeed(), cfg);
  let started = false;
  let roundToken = 0;
  let roundEnded = false;
  let endTimer: number | undefined;
  let lastHud = '';
  let lastTip = '';
  let animMs = 0;
  let trailAcc = 0;
  let landFlash = 0;
  let pointerHeld = false;
  let keyHeld = false;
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

  function planeName(): string {
    return GLIDER_PLANES[state.plane].name;
  }

  function windName(): string {
    return GLIDER_WINDS[state.wind].name;
  }

  function tipTextFor(): string {
    if (state.status === 'done') return '平稳落地，按 R 或点重新开始';
    if (!started) return '按住开始 · 松开滑翔 · 穿光环飞得更远';
    if (state.lifting) return '升力托举中 · 松开缓缓滑翔';
    return '按住升力 · 松手滑翔 · 穿光环飞得更远';
  }

  function updateHud(): void {
    const score = gliderScore(state);
    const meters = Math.floor(state.distance / 10);
    const sig = `${score}:${meters}:${state.ringCount}:${state.status}:${Math.floor(state.elapsedMs / 250)}:${best}`;
    if (sig !== lastHud) {
      lastHud = sig;
      setText(scoreEl, String(score));
      setText(distEl, `${meters}m`);
      setText(ringsEl, String(state.ringCount));
    }
    setText(bestEl, String(best));
    const tip = tipTextFor();
    if (tip !== lastTip) {
      lastTip = tip;
      setText(tipEl, tip);
    }
    const w = gliderWind(state);
    const nextRing = state.rings.find((r) => !r.resolved) ?? null;
    stageEl.dataset.status = started ? state.status : 'ready';
    stageEl.dataset.plane = state.plane;
    stageEl.dataset.wind = state.wind;
    stageEl.dataset.y = state.y.toFixed(1);
    stageEl.dataset.vy = state.vy.toFixed(1);
    stageEl.dataset.lifting = state.lifting ? '1' : '0';
    stageEl.dataset.distance = String(Math.floor(state.distance));
    stageEl.dataset.rings = String(state.ringCount);
    stageEl.dataset.score = String(score);
    stageEl.dataset.elapsedMs = String(Math.round(state.elapsedMs));
    stageEl.dataset.best = String(best);
    stageEl.dataset.endedReason = state.endedReason ?? '';
    stageEl.dataset.windY = w.accelY.toFixed(1);
    stageEl.dataset.windNorm = w.norm.toFixed(3);
    stageEl.dataset.nextRingIn = nextRing ? String(Math.round(nextRing.x - state.distance)) : '-1';
  }

  function pushPopup(x: number, y: number, text: string, color: string, big: boolean): void {
    popups.push({ x: clamp(x, 46, STAGE_W - 46), y: clamp(y, 72, STAGE_H - 74), text, life: 0, max: 760, color, big });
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

  function handleDone(ev: Extract<GliderEvent, { type: 'done' }>): void {
    if (roundEnded) return;
    roundEnded = true;
    const score = ev.score;
    const record = score > best && score > 0;
    if (record) {
      best = score;
      store.save(bestSlot, best);
    }
    sfx.play('win');
    if (record) sfx.play('record', { delay: 0.22 });
    hapticCue('success');
    spawnBurst(PLANE_X, GLIDER_PLAY_BOTTOM - GLIDER_R, ['#fef3c7', '#e2e8f0', '#bae6fd', '#fde68a'], 16, 80, -30);
    landFlash = 0.7;
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, 'GLIDE OVER');
      setText(modalTitle, '平稳落地！');
      setText(
        modalText,
        `${planeName()} · ${windName()} · 滑翔 ${Math.floor(ev.distance / 10)} 米 · 光环 ${ev.ringCount} 枚 · 用时 ${fmtTime(ev.elapsedMs)}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(score));
      setText(modalBest, String(best));
      dialog.open();
    }, RESULT_PAUSE_MS);
  }

  function handleEvents(events: GliderEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'lift') {
        if (ev.active) sfx.play('flap');
      } else if (ev.type === 'ring') {
        sfx.play('gold');
        const sx = PLANE_X + ev.x;
        pushPopup(sx, ev.y - 16, '+30', '#fde047', true);
        spawnBurst(sx, ev.y, ['#fde047', '#fbbf24', '#ffffff', '#bae6fd'], 12, 105, 90);
        pulseClass(ringsEl, 'is-bumped');
        pulseClass(scoreEl, 'is-bumped');
      } else if (ev.type === 'done') {
        handleDone(ev);
      }
    }
    updateHud();
  }

  function applyLift(): void {
    if ((pointerHeld || keyHeld) && state.status === 'playing' && !dialog.isOpen) started = true;
    const want = (pointerHeld || keyHeld) && state.status === 'playing' && !dialog.isOpen;
    if (want === state.lifting) return;
    const res = dispatchGlider(state, { type: 'lift', active: want });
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
    landFlash = 0;
    trailAcc = 0;
    started = false;
    pointerHeld = false;
    keyHeld = false;
    state = createStateGlider(newSeed(), cfg);
    lastHud = '';
    lastTip = '';
    updateHud();
    draw();
    chrome.toast(`${planeName()} · ${windName()} · 按住控制升力`, 1600);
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
    if (landFlash > 0) landFlash = Math.max(0, landFlash - dtMs / 380);
    if (started && state.status === 'playing') {
      if (state.lifting) {
        trailAcc += dtMs;
        while (trailAcc >= 58) {
          trailAcc -= 58;
          particles.push({
            x: PLANE_X - 16 - Math.random() * 8,
            y: state.y + 10 + Math.random() * 6,
            vx: -46 - Math.random() * 34,
            vy: 22 + Math.random() * 26,
            life: 0,
            max: 300 + Math.random() * 180,
            size: 1.6 + Math.random() * 2,
            color: Math.random() < 0.5 ? '#bae6fd' : '#ffffff',
            grav: 20,
          });
        }
      } else {
        trailAcc = 0;
      }
      const res = tickGlider(state, dtMs);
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
    bg.addColorStop(0.6, palette.surface2);
    bg.addColorStop(1, palette.surface3);
    c.fillStyle = bg;
    c.fill();
    // Warm sun disc with halo.
    const halo = c.createRadialGradient(278, 128, 6, 278, 128, 96);
    halo.addColorStop(0, 'rgba(253,224,71,0.3)');
    halo.addColorStop(1, 'rgba(253,224,71,0)');
    c.fillStyle = halo;
    c.fillRect(170, 20, 200, 220);
    c.beginPath();
    c.arc(278, 128, 30, 0, Math.PI * 2);
    const sun = c.createLinearGradient(278, 98, 278, 158);
    sun.addColorStop(0, '#fef3c7');
    sun.addColorStop(1, '#fbbf24');
    c.fillStyle = sun;
    c.fill();
    c.save();
    c.fillStyle = palette.textDim;
    c.globalAlpha = 0.14;
    for (let i = 0; i < 18; i++) {
      const sx = 16 + ((i * 83) % 330);
      const sy = 18 + ((i * 67) % 480);
      c.beginPath();
      c.arc(sx, sy, 1 + (i % 3) * 0.5, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  function drawCloud(cx: number, cy: number, s: number, color: string, alpha: number): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = color;
    c.beginPath();
    c.arc(cx, cy, 15 * s, 0, Math.PI * 2);
    c.arc(cx - 14 * s, cy + 4 * s, 11 * s, 0, Math.PI * 2);
    c.arc(cx + 14 * s, cy + 4 * s, 12 * s, 0, Math.PI * 2);
    c.arc(cx + 5 * s, cy - 7 * s, 10 * s, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function drawSky(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.beginPath();
    c.rect(0, GLIDER_PLAY_TOP, STAGE_W, GLIDER_PLAY_BOTTOM - GLIDER_PLAY_TOP);
    c.clip();
    // Parallax clouds.
    for (let layer = 0; layer < 2; layer++) {
      const par = layer === 0 ? 0.14 : 0.3;
      const alpha = layer === 0 ? 0.52 : 0.3;
      const col = layer === 0 ? palette.surface : palette.text;
      for (let i = 0; i < 4; i++) {
        const span = 560;
        const base = 46 + i * 138 + layer * 64;
        const x = (((base - state.distance * par) % span) + span) % span - 90;
        const y = layer === 0 ? 108 + ((i * 61) % 110) : 214 + ((i * 47) % 130);
        drawCloud(x, y, layer === 0 ? 1.1 : 0.72, col, alpha);
      }
    }
    // Layered rounded hills near the horizon.
    for (let layer = 0; layer < 2; layer++) {
      const yBase = GLIDER_PLAY_BOTTOM - (layer === 0 ? 20 : 4);
      c.fillStyle = hexToRgba(layer === 0 ? palette.accentStrong : palette.text, layer === 0 ? 0.1 : 0.07);
      c.beginPath();
      c.moveTo(0, GLIDER_PLAY_BOTTOM);
      for (let x = 0; x <= STAGE_W; x += 18) {
        const off = x + state.distance * (layer === 0 ? 0.18 : 0.32);
        const h = (layer === 0 ? 44 : 26) + Math.sin(off * 0.026 + layer) * 18 + Math.cos(off * 0.061) * 8;
        c.lineTo(x, yBase - h);
      }
      c.lineTo(STAGE_W, GLIDER_PLAY_BOTTOM);
      c.closePath();
      c.fill();
    }
    // Wavy wind lines showing the local current.
    const w = gliderWind(state);
    c.save();
    c.strokeStyle = hexToRgba(palette.text, 0.1);
    c.lineWidth = 1.6;
    c.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const span = 460;
      const x0 = STAGE_W - ((((i * 83) + state.distance * (0.5 + (i % 3) * 0.22)) % span) + span) % span + 30;
      const y0 = GLIDER_PLAY_TOP + 34 + ((i * 67) % 330);
      const slope = -w.norm * 9;
      c.beginPath();
      c.moveTo(x0, y0);
      c.quadraticCurveTo(x0 + 16, y0 + slope * 0.4 + 5, x0 + 32, y0 + slope);
      c.quadraticCurveTo(x0 + 46, y0 + slope * 1.4 - 4, x0 + 62, y0 + slope * 1.6);
      c.stroke();
    }
    c.restore();
    // Ground strip top edge and tufts.
    c.fillStyle = hexToRgba(palette.surface3, 0.85);
    c.fillRect(0, GLIDER_PLAY_BOTTOM, STAGE_W, STAGE_H - GLIDER_PLAY_BOTTOM);
    c.fillStyle = hexToRgba(palette.text, 0.18);
    c.fillRect(0, GLIDER_PLAY_BOTTOM, STAGE_W, 1.5);
    c.fillStyle = hexToRgba(palette.text, 0.14);
    for (let i = 0; i < 9; i++) {
      const gx = 14 + i * 42 + ((i * 19) % 13);
      c.beginPath();
      c.moveTo(gx, GLIDER_PLAY_BOTTOM + 24);
      c.lineTo(gx + 5, GLIDER_PLAY_BOTTOM + 11);
      c.lineTo(gx + 10, GLIDER_PLAY_BOTTOM + 24);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  function drawRings(): void {
    const c = ctx as CanvasRenderingContext2D;
    for (const ring of state.rings as GliderRing[]) {
      if (ring.resolved) continue;
      const sx = PLANE_X + (ring.x - state.distance);
      if (sx < -30 || sx > STAGE_W + 30) continue;
      const pulse = 1 + Math.sin(animMs / 220 + ring.id * 1.1) * 0.06;
      const r = GLIDER_RING_VISUAL_R * pulse;
      c.save();
      const halo = c.createRadialGradient(sx, ring.y, 4, sx, ring.y, r + 17);
      halo.addColorStop(0, 'rgba(253,224,71,0.38)');
      halo.addColorStop(1, 'rgba(253,224,71,0)');
      c.fillStyle = halo;
      c.beginPath();
      c.arc(sx, ring.y, r + 17, 0, Math.PI * 2);
      c.fill();
      c.shadowColor = 'rgba(245,158,11,0.75)';
      c.shadowBlur = 10;
      c.beginPath();
      c.arc(sx, ring.y, r, 0, Math.PI * 2);
      c.strokeStyle = '#fbbf24';
      c.lineWidth = 5.5;
      c.stroke();
      c.restore();
      c.beginPath();
      c.arc(sx, ring.y, r, 0, Math.PI * 2);
      c.strokeStyle = '#92400e';
      c.lineWidth = 1.3;
      c.stroke();
      c.beginPath();
      c.arc(sx, ring.y, r * 0.66, 0, Math.PI * 2);
      c.strokeStyle = 'rgba(255,251,235,0.92)';
      c.lineWidth = 2.2;
      c.stroke();
      // Four little diamond glints around the hoop.
      c.fillStyle = '#fef3c7';
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + animMs / 1400;
        const gx = sx + Math.cos(a) * (r + 2);
        const gy = ring.y + Math.sin(a) * (r + 2);
        c.beginPath();
        c.arc(gx, gy, 2, 0, Math.PI * 2);
        c.fill();
      }
    }
  }

  function drawPaperPlane(c: CanvasRenderingContext2D): void {
    // Lower wing.
    c.beginPath();
    c.moveTo(22, 0);
    c.lineTo(-6, 0);
    c.lineTo(-14, 12);
    c.closePath();
    const low = c.createLinearGradient(0, 0, 0, 12);
    low.addColorStop(0, '#e2e8f0');
    low.addColorStop(1, '#94a3b8');
    c.fillStyle = low;
    c.fill();
    c.strokeStyle = '#1e293b';
    c.lineWidth = 1.5;
    c.lineJoin = 'round';
    c.stroke();
    // Upper wing.
    c.beginPath();
    c.moveTo(22, 0);
    c.lineTo(-14, -12);
    c.lineTo(-6, 0);
    c.closePath();
    const up = c.createLinearGradient(-10, -12, 16, 4);
    up.addColorStop(0, '#ffffff');
    up.addColorStop(1, '#dbeafe');
    c.fillStyle = up;
    c.fill();
    c.strokeStyle = '#1e293b';
    c.stroke();
    // Fold crease and tail accent.
    c.beginPath();
    c.moveTo(22, 0);
    c.lineTo(-6, 0);
    c.strokeStyle = 'rgba(30,41,59,0.55)';
    c.lineWidth = 1.2;
    c.stroke();
    c.beginPath();
    c.moveTo(-11, -8);
    c.lineTo(-6, 0);
    c.lineTo(-10, 8);
    c.strokeStyle = '#38bdf8';
    c.lineWidth = 2.4;
    c.stroke();
    c.beginPath();
    c.arc(15, -0.4, 1.4, 0, Math.PI * 2);
    c.fillStyle = '#f59e0b';
    c.fill();
  }

  function drawKite(c: CanvasRenderingContext2D): void {
    // Wavy tail ribbons.
    c.save();
    c.lineCap = 'round';
    for (let t = 0; t < 2; t++) {
      c.beginPath();
      const baseY = t === 0 ? -2 : 3;
      c.moveTo(-15, baseY);
      for (let i = 1; i <= 6; i++) {
        const px = -15 - i * 4.2;
        const py = baseY + Math.sin(animMs / 150 + i * 0.9 + t * 1.7) * (2 + i * 0.5) + (t === 0 ? -i * 0.8 : i * 0.8);
        c.lineTo(px, py);
      }
      c.strokeStyle = t === 0 ? '#fbbf24' : '#38bdf8';
      c.lineWidth = 2.4;
      c.stroke();
    }
    c.restore();
    // Diamond canopy.
    c.beginPath();
    c.moveTo(19, 0);
    c.lineTo(-9, -16);
    c.lineTo(-16, 0);
    c.lineTo(-9, 16);
    c.closePath();
    const g = c.createLinearGradient(-14, -16, 16, 16);
    g.addColorStop(0, '#fecdd3');
    g.addColorStop(0.5, '#fb7185');
    g.addColorStop(1, '#e11d48');
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = '#7f1d1d';
    c.lineWidth = 1.7;
    c.lineJoin = 'round';
    c.stroke();
    // Inner panels.
    c.beginPath();
    c.moveTo(8, 0);
    c.lineTo(-6, -9);
    c.lineTo(-11, 0);
    c.lineTo(-6, 9);
    c.closePath();
    c.fillStyle = 'rgba(255,255,255,0.32)';
    c.fill();
    // Spars.
    c.beginPath();
    c.moveTo(19, 0);
    c.lineTo(-16, 0);
    c.moveTo(-9, -16);
    c.lineTo(-9, 16);
    c.strokeStyle = 'rgba(127,29,29,0.55)';
    c.lineWidth = 1.2;
    c.stroke();
    c.beginPath();
    c.arc(11, 0, 2, 0, Math.PI * 2);
    c.fillStyle = '#fef3c7';
    c.fill();
  }

  function drawDart(c: CanvasRenderingContext2D): void {
    // Tail winglets.
    c.beginPath();
    c.moveTo(-10, -6);
    c.lineTo(-19, -14);
    c.lineTo(-15, -3);
    c.closePath();
    c.fillStyle = '#1d4ed8';
    c.fill();
    c.strokeStyle = '#0c4a6e';
    c.lineWidth = 1.4;
    c.stroke();
    c.beginPath();
    c.moveTo(-10, 5);
    c.lineTo(-18, 15);
    c.lineTo(-14, 3);
    c.closePath();
    c.fillStyle = '#1d4ed8';
    c.fill();
    c.stroke();
    // Fuselage.
    c.beginPath();
    c.moveTo(24, 0);
    c.lineTo(-8, -10);
    c.lineTo(-15, -5);
    c.lineTo(-11, 0);
    c.lineTo(-15, 5);
    c.lineTo(-8, 10);
    c.closePath();
    const body = c.createLinearGradient(0, -10, 0, 10);
    body.addColorStop(0, '#e0f2fe');
    body.addColorStop(0.45, '#38bdf8');
    body.addColorStop(1, '#0369a1');
    c.fillStyle = body;
    c.fill();
    c.strokeStyle = '#0c4a6e';
    c.lineWidth = 1.6;
    c.lineJoin = 'round';
    c.stroke();
    // Racing stripe and canopy.
    c.beginPath();
    c.moveTo(18, 0);
    c.lineTo(-10, 0);
    c.strokeStyle = '#f97316';
    c.lineWidth = 2.2;
    c.stroke();
    c.beginPath();
    c.ellipse(5, -3.2, 5, 2.5, -0.1, 0, Math.PI * 2);
    c.fillStyle = '#fef08a';
    c.fill();
    c.strokeStyle = '#854d0e';
    c.lineWidth = 1;
    c.stroke();
  }

  function drawPlane(): void {
    const c = ctx as CanvasRenderingContext2D;
    const landed = state.status === 'done';
    const tilt = landed ? -0.05 : clamp(state.vy * 0.0011, -0.4, 0.5);
    c.save();
    c.translate(PLANE_X, state.y);
    // Lifting swirl under the wing.
    if (state.lifting && !landed) {
      c.save();
      c.strokeStyle = 'rgba(255,255,255,0.55)';
      c.lineWidth = 2;
      c.lineCap = 'round';
      for (let i = 0; i < 2; i++) {
        const off = ((animMs / 5 + i * 14) % 28) - 14;
        c.beginPath();
        c.arc(-6 + off, 12, 6, 0.2, Math.PI - 0.2);
        c.stroke();
      }
      c.restore();
    }
    c.rotate(tilt);
    c.save();
    c.shadowColor = state.plane === 'kite' ? 'rgba(251,113,133,0.65)' : state.plane === 'dart' ? 'rgba(56,189,248,0.75)' : 'rgba(148,163,184,0.65)';
    c.shadowBlur = 9;
    c.shadowOffsetX = -2;
    c.shadowOffsetY = 3;
    // Invisible underlay so the shadow follows the silhouette.
    c.beginPath();
    c.moveTo(22, 0);
    c.lineTo(-12, -11);
    c.lineTo(-12, 11);
    c.closePath();
    c.fillStyle = 'rgba(255,255,255,0.01)';
    c.fill();
    c.restore();
    if (state.plane === 'kite') drawKite(c);
    else if (state.plane === 'dart') drawDart(c);
    else drawPaperPlane(c);
    c.restore();
  }

  function drawWindPill(): void {
    const c = ctx as CanvasRenderingContext2D;
    const w = gliderWind(state);
    const label = w.norm > 0.22 ? '气流 ↑' : w.norm < -0.22 ? '气流 ↓' : '气流 ·';
    const x = STAGE_W - 16;
    const y = GLIDER_PLAY_TOP + 14;
    c.save();
    c.font = '700 11px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
    const tw = c.measureText(label).width;
    const ww = tw + 20;
    rr(x - ww, y, ww, 23, 11.5);
    c.fillStyle = hexToRgba(palette.bg, 0.78);
    c.fill();
    rr(x - ww, y, ww, 23, 11.5);
    c.strokeStyle = w.norm > 0.22 ? 'rgba(14,165,233,0.55)' : w.norm < -0.22 ? 'rgba(234,88,12,0.5)' : hexToRgba(palette.text, 0.16);
    c.lineWidth = 1.2;
    c.stroke();
    c.fillStyle = w.norm > 0.22 ? '#0369a1' : w.norm < -0.22 ? '#c2410c' : palette.textDim;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(label, x - ww + 10, y + 12);
    c.restore();
  }

  function drawHeader(): void {
    const c = ctx as CanvasRenderingContext2D;
    // Top fade so the HUD never collides with clouds or rings.
    const top = c.createLinearGradient(0, 0, 0, GLIDER_PLAY_TOP);
    top.addColorStop(0, hexToRgba(palette.bg, 0.98));
    top.addColorStop(0.82, hexToRgba(palette.bg, 0.86));
    top.addColorStop(1, hexToRgba(palette.bg, 0));
    c.fillStyle = top;
    c.fillRect(0, 0, STAGE_W, GLIDER_PLAY_TOP);
    c.save();
    c.textBaseline = 'middle';
    c.font = '800 13px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillStyle = palette.text;
    c.textAlign = 'left';
    c.fillText(`${planeName()} · ${windName()}`, 18, 25);
    c.textAlign = 'right';
    c.font = '700 12px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillStyle = palette.textDim;
    c.fillText(`光环 ${state.ringCount} · 滑翔 ${Math.floor(state.distance / 10)} 米`, STAGE_W - 18, 25);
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
    drawSky();
    c.save();
    c.beginPath();
    c.rect(-10, GLIDER_PLAY_TOP, STAGE_W + 20, GLIDER_PLAY_BOTTOM - GLIDER_PLAY_TOP + 2);
    c.clip();
    drawRings();
    drawPlane();
    c.restore();
    for (const p of particles) {
      const k = p.life / p.max;
      c.save();
      c.globalAlpha = Math.max(0, 1 - k * k);
      c.fillStyle = p.color;
      c.beginPath();
      c.arc(p.x, p.y, p.size * (1 - k * 0.45), 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    drawWindPill();
    drawHeader();
    drawPopups();
    if (landFlash > 0) {
      c.fillStyle = `rgba(255,251,235,${(landFlash * 0.35).toFixed(3)})`;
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
    pointerHeld = true;
    applyLift();
  });
  window.addEventListener('pointerup', () => {
    if (!pointerHeld) return;
    pointerHeld = false;
    applyLift();
  });
  window.addEventListener('pointercancel', () => {
    if (!pointerHeld && !keyHeld) return;
    pointerHeld = false;
    keyHeld = false;
    applyLift();
  });
  window.addEventListener('blur', () => {
    pointerHeld = false;
    keyHeld = false;
    applyLift();
  });

  const LIFT_KEYS = new Set([' ', 'Spacebar', 'ArrowUp', 'w', 'W']);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      if (!e.repeat) newGame();
      return;
    }
    if (!LIFT_KEYS.has(e.key)) return;
    e.preventDefault();
    if (e.repeat) return;
    keyHeld = true;
    applyLift();
  });
  window.addEventListener('keyup', (e) => {
    if (!LIFT_KEYS.has(e.key)) return;
    keyHeld = false;
    applyLift();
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
      onError: (error) => console.error('[glider] loop error', error),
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
  chrome.toast(`${planeName()} · ${windName()} · 按住控制升力`, 1600);
}