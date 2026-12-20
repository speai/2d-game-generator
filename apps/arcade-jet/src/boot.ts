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
  JET_GATE_W,
  JET_MODES,
    JET_PLAYER_X,
  JET_PLAY_BOTTOM,
  JET_PLAY_TOP,
  JET_SPEEDS,
  JET_SPRINT_MS,
  createStateJet,
  dispatchJet,
  jetScore,
  normalizeConfigJet,
  tickJet,
  type ConfigJet,
  type JetEvent,
  type JetGate,
  type JetMode,
  type JetSpeed,
  type StateJet,
} from '@games/kernel-jet';

export interface GameJetOptions {
  speed?: JetSpeed;
  mode?: JetMode;
}

export interface BootJetConfig {
  brand: BrandConfig;
  game?: GameJetOptions;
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

function hexToRgba(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return `rgba(100,116,139,${alpha})`;
  const n = parseInt(m[1] as string, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

export function bootJet({ brand, game }: BootJetConfig): void {
  const cfg: ConfigJet = normalizeConfigJet(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `jet:best:${cfg.speed}:${cfg.mode}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#aim-tip');
  const scoreEl = $('#score');
  const distEl = $('#dist');
  const coinsEl = $('#coins');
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

  let state: StateJet = createStateJet(newSeed(), cfg);
  let roundToken = 0;
  let roundEnded = false;
  let endTimer: number | undefined;
  let lastHud = '';
  let lastTip = '';
  let animMs = 0;
  let trailAcc = 0;
  let shake = 0;
  let flash = 0;
  let started = false;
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

  function speedLabel(): string {
    return JET_SPEEDS[state.speed].name;
  }

  function modeLabel(): string {
    return state.mode === 'sprint' ? '冲刺' : '无尽';
  }

  function tipTextFor(): string {
    if (state.status === 'done') return state.endedReason === 'time' ? '冲刺完成！' : '迫降了，按 R 或点重新开始';
    if (!started) return '按住开始 · 松开下落 · 穿过缺口吃金币';
    if (state.mode === 'sprint') {
      const left = Math.max(0, Math.ceil((JET_SPRINT_MS - state.elapsedMs) / 1000));
      return `冲刺剩余 ${left}s · 按住上升，松开下落`;
    }
    return state.thrusting ? '喷气上升中 · 松开下落' : '按住上升 · 松开下落 · 穿过缺口吃金币';
  }

  function updateHud(): void {
    const score = jetScore(state);
    const meters = Math.floor(state.distance / 10);
    const sig = `${score}:${meters}:${state.coins}:${state.gateCount}:${state.status}:${Math.floor(state.elapsedMs / 250)}:${best}`;
    if (sig !== lastHud) {
      lastHud = sig;
      setText(scoreEl, String(score));
      setText(distEl, `${meters}m`);
      setText(coinsEl, String(state.coins));
    }
    setText(bestEl, String(best));
    const tip = tipTextFor();
    if (tip !== lastTip) {
      lastTip = tip;
      setText(tipEl, tip);
    }
    const nextGate = state.gates.find((g) => !g.passed && g.x >= JET_PLAYER_X - 12) ?? null;
    stageEl.dataset.status = started ? state.status : 'ready';
    stageEl.dataset.speed = state.speed;
    stageEl.dataset.mode = state.mode;
    stageEl.dataset.y = state.y.toFixed(1);
    stageEl.dataset.vy = state.vy.toFixed(1);
    stageEl.dataset.thrusting = state.thrusting ? '1' : '0';
    stageEl.dataset.distance = String(Math.floor(state.distance));
    stageEl.dataset.gates = String(state.gateCount);
    stageEl.dataset.coins = String(state.coins);
    stageEl.dataset.score = String(score);
    stageEl.dataset.elapsedMs = String(Math.round(state.elapsedMs));
    stageEl.dataset.best = String(best);
    stageEl.dataset.endedReason = state.endedReason ?? '';
    stageEl.dataset.nextGateIn = nextGate ? String(Math.round(nextGate.x - JET_PLAYER_X)) : '-1';
    stageEl.dataset.nextGapMin = nextGate ? String(Math.round(nextGate.gapMin)) : '';
    stageEl.dataset.nextGapMax = nextGate ? String(Math.round(nextGate.gapMax)) : '';
  }

  function pushPopup(x: number, y: number, text: string, color: string, big: boolean): void {
    popups.push({ x: clamp(x, 42, STAGE_W - 42), y: clamp(y, 72, STAGE_H - 70), text, life: 0, max: 760, color, big });
  }

  function spawnBurst(x: number, y: number, colors: readonly string[], count: number, power: number, grav: number): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (i % 3) * 0.4;
      const sp = power * (0.45 + ((i * 37) % 11) / 18);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0,
        max: 380 + ((i * 53) % 240),
        size: 2 + (i % 3),
        color: colors[i % colors.length] as string,
        grav,
      });
    }
  }

  function handleDone(ev: Extract<JetEvent, { type: 'done' }>): void {
    if (roundEnded) return;
    roundEnded = true;
    const score = ev.score;
    const record = score > best && score > 0;
    if (record) {
      best = score;
      store.save(bestSlot, best);
    }
    const timed = ev.reason === 'time';
    sfx.play(timed ? 'win' : 'over');
    if (record) sfx.play('record', { delay: 0.22 });
    hapticCue(timed ? 'success' : 'fail');
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, timed ? 'SPRINT COMPLETE' : 'FLIGHT OVER');
      setText(modalTitle, timed ? '冲刺完成！' : '迫降了！');
      setText(
        modalText,
        `${speedLabel()} · ${JET_MODES[state.mode].name} · 穿过 ${ev.gateCount} 道门 · 金币 ${ev.coins} 枚 · 飞行 ${Math.floor(ev.distance / 10)} 米${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(score));
      setText(modalBest, String(best));
      dialog.open();
    }, RESULT_PAUSE_MS);
  }

  function handleEvents(events: JetEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'thrust') {
        if (ev.active) sfx.play('flap');
      } else if (ev.type === 'pass') {
        sfx.play('score');
        pushPopup(JET_PLAYER_X + 34, state.y - 36, '过门 +15', '#fde68a', false);
        pulseClass(scoreEl, 'is-bumped');
      } else if (ev.type === 'coin') {
        sfx.play('gold');
        pushPopup(ev.x, ev.y - 8, '+25', '#fde047', true);
        spawnBurst(ev.x, ev.y, ['#fde047', '#fbbf24', '#ffffff'], 10, 95, 160);
        pulseClass(coinsEl, 'is-bumped');
      } else if (ev.type === 'crash') {
        sfx.play('boom');
        hapticCue('warning');
        shake = 1;
        flash = 1;
        spawnBurst(ev.x, ev.y, ['#fb923c', '#fde047', '#f8fafc', '#38bdf8'], 22, 190, 420);
      } else if (ev.type === 'done') {
        handleDone(ev);
      }
    }
    updateHud();
  }

  function applyThrust(): void {
    const want = (pointerHeld || keyHeld) && state.status === 'playing' && !dialog.isOpen;
    if (want === state.thrusting) return;
    const res = dispatchJet(state, { type: 'thrust', active: want });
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
    trailAcc = 0;
    started = false;
    pointerHeld = false;
    keyHeld = false;
    state = createStateJet(newSeed(), cfg);
    lastHud = '';
    lastTip = '';
    updateHud();
    draw();
    chrome.toast(`${speedLabel()}速度 · ${modeLabel()} · 按住上升`, 1600);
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
      if (state.thrusting) {
        trailAcc += dtMs;
        while (trailAcc >= 34) {
          trailAcc -= 34;
          particles.push({
            x: JET_PLAYER_X - 16 - Math.random() * 4,
            y: state.y + (Math.random() - 0.5) * 7,
            vx: -70 - Math.random() * 60,
            vy: (Math.random() - 0.5) * 38,
            life: 0,
            max: 260 + Math.random() * 160,
            size: 2 + Math.random() * 2.6,
            color: Math.random() < 0.5 ? '#fb923c' : '#fde047',
            grav: 0,
          });
        }
      } else {
        trailAcc = 0;
      }
      const res = tickJet(state, dtMs);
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
    bg.addColorStop(0.58, palette.surface2);
    bg.addColorStop(1, palette.surface3);
    c.fillStyle = bg;
    c.fill();
    // Soft sun / moon glow in the upper right.
    const glow = c.createRadialGradient(292, 120, 4, 292, 120, 92);
    glow.addColorStop(0, hexToRgba(palette.accent, 0.22));
    glow.addColorStop(1, hexToRgba(palette.accent, 0));
    c.fillStyle = glow;
    c.fillRect(180, 30, 180, 210);
    c.beginPath();
    c.arc(292, 120, 28, 0, Math.PI * 2);
    c.fillStyle = hexToRgba(palette.accent, 0.2);
    c.fill();
    c.save();
    c.fillStyle = palette.textDim;
    c.globalAlpha = 0.16;
    for (let i = 0; i < 22; i++) {
      const sx = 14 + ((i * 83) % 334);
      const sy = 18 + ((i * 67) % 484);
      c.beginPath();
      c.arc(sx, sy, 1 + (i % 3) * 0.5, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  function drawBands(): void {
    const c = ctx as CanvasRenderingContext2D;
    // Ceiling and ground strips frame the 412 px flight corridor.
    const top = c.createLinearGradient(0, 0, 0, JET_PLAY_TOP);
    top.addColorStop(0, hexToRgba(palette.bg, 0.98));
    top.addColorStop(0.8, hexToRgba(palette.bg, 0.86));
    top.addColorStop(1, hexToRgba(palette.bg, 0));
    c.fillStyle = top;
    c.fillRect(0, 0, STAGE_W, JET_PLAY_TOP);
    const ground = c.createLinearGradient(0, JET_PLAY_BOTTOM, 0, STAGE_H);
    ground.addColorStop(0, hexToRgba(palette.bg, 0));
    ground.addColorStop(0.22, hexToRgba(palette.surface3, 0.75));
    ground.addColorStop(1, hexToRgba(palette.surface3, 0.98));
    c.fillStyle = ground;
    c.fillRect(0, JET_PLAY_BOTTOM, STAGE_W, STAGE_H - JET_PLAY_BOTTOM);
    // Hazard dashes along both corridor edges.
    c.save();
    c.strokeStyle = hexToRgba(palette.text, 0.2);
    c.lineWidth = 1.4;
    c.setLineDash([7, 7]);
    c.beginPath();
    c.moveTo(0, JET_PLAY_TOP + 0.5);
    c.lineTo(STAGE_W, JET_PLAY_TOP + 0.5);
    c.moveTo(0, JET_PLAY_BOTTOM - 0.5);
    c.lineTo(STAGE_W, JET_PLAY_BOTTOM - 0.5);
    c.stroke();
    c.restore();
    // Ground tufts.
    c.save();
    c.fillStyle = hexToRgba(palette.text, 0.12);
    for (let i = 0; i < 8; i++) {
      const gx = 18 + i * 46 + ((i * 17) % 11);
      c.beginPath();
      c.moveTo(gx, JET_PLAY_BOTTOM + 26);
      c.lineTo(gx + 5, JET_PLAY_BOTTOM + 14);
      c.lineTo(gx + 10, JET_PLAY_BOTTOM + 26);
      c.closePath();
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
    c.rect(0, JET_PLAY_TOP, STAGE_W, JET_PLAY_BOTTOM - JET_PLAY_TOP);
    c.clip();
    // Three parallax cloud bands.
    for (let layer = 0; layer < 2; layer++) {
      const par = layer === 0 ? 0.16 : 0.34;
      const alpha = layer === 0 ? 0.5 : 0.32;
      const col = layer === 0 ? palette.surface : palette.text;
      for (let i = 0; i < 4; i++) {
        const span = 560;
        const base = 50 + i * 140 + layer * 70;
        const x = (((base - state.distance * par) % span) + span) % span - 90;
        const y = layer === 0 ? 118 + ((i * 67) % 120) : 230 + ((i * 53) % 150);
        drawCloud(x, y, layer === 0 ? 1.05 : 0.72, col, alpha);
      }
    }
    // Distant ridge silhouettes near the bottom of the corridor.
    c.fillStyle = hexToRgba(palette.text, 0.06);
    c.beginPath();
    c.moveTo(0, JET_PLAY_BOTTOM);
    for (let x = 0; x <= STAGE_W; x += 20) {
      const off = (x + state.distance * 0.1) % 360;
      const h = 30 + Math.sin(off * 0.03) * 14 + Math.cos(off * 0.071) * 9;
      c.lineTo(x, JET_PLAY_BOTTOM - h);
    }
    c.lineTo(STAGE_W, JET_PLAY_BOTTOM);
    c.closePath();
    c.fill();
    // Speed streaks.
    c.strokeStyle = hexToRgba(palette.text, 0.09);
    c.lineWidth = 1.5;
    for (let i = 0; i < 10; i++) {
      const span = 480;
      const par = 0.9 + (i % 3) * 0.45;
      const x = STAGE_W - ((((i * 97) + state.distance * par) % span) + span) % span + 40;
      const y = JET_PLAY_TOP + 30 + ((i * 59) % (JET_PLAY_BOTTOM - JET_PLAY_TOP - 70));
      const len = 14 + (i % 4) * 7;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + len, y);
      c.stroke();
    }
    c.restore();
  }

  function drawPillar(cx: number, y0: number, y1: number): void {
    const c = ctx as CanvasRenderingContext2D;
    if (y1 - y0 < 2) return;
    const half = JET_GATE_W / 2;
    c.save();
    c.shadowColor = 'rgba(15,23,42,0.28)';
    c.shadowBlur = 8;
    c.shadowOffsetX = 3;
    rr(cx - half, y0, JET_GATE_W, y1 - y0, 5);
    const g = c.createLinearGradient(cx - half, 0, cx + half, 0);
    g.addColorStop(0, '#475569');
    g.addColorStop(0.45, '#1e293b');
    g.addColorStop(1, '#334155');
    c.fillStyle = g;
    c.fill();
    c.restore();
    rr(cx - half, y0, JET_GATE_W, y1 - y0, 5);
    c.strokeStyle = 'rgba(15,23,42,0.85)';
    c.lineWidth = 1.4;
    c.stroke();
    // Inner chevrons.
    c.save();
    rr(cx - half, y0, JET_GATE_W, y1 - y0, 5);
    c.clip();
    c.strokeStyle = 'rgba(148,163,184,0.45)';
    c.lineWidth = 1.6;
    c.lineCap = 'round';
    for (let yy = Math.ceil(y0 / 26) * 26; yy < y1; yy += 26) {
      c.beginPath();
      c.moveTo(cx - 4.5, yy + 5);
      c.lineTo(cx, yy);
      c.lineTo(cx + 4.5, yy + 5);
      c.stroke();
    }
    c.restore();
  }

  function drawGateCap(cx: number, cy: number, passed: boolean): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.shadowColor = passed ? 'rgba(148,163,184,0.4)' : 'rgba(56,189,248,0.75)';
    c.shadowBlur = 10;
    rr(cx - 13, cy - 5.5, 26, 11, 5);
    const g = c.createLinearGradient(cx, cy - 6, cx, cy + 6);
    g.addColorStop(0, passed ? '#cbd5e1' : '#bae6fd');
    g.addColorStop(1, passed ? '#64748b' : '#0284c7');
    c.fillStyle = g;
    c.fill();
    c.restore();
    rr(cx - 13, cy - 5.5, 26, 11, 5);
    c.strokeStyle = passed ? '#475569' : '#0c4a6e';
    c.lineWidth = 1.4;
    c.stroke();
    c.beginPath();
    c.moveTo(cx, cy - 3);
    c.lineTo(cx + 3.2, cy);
    c.lineTo(cx, cy + 3);
    c.lineTo(cx - 3.2, cy);
    c.closePath();
    c.fillStyle = passed ? 'rgba(241,245,249,0.6)' : '#ffffff';
    c.fill();
  }

  function drawGates(): void {
    const c = ctx as CanvasRenderingContext2D;
    for (const g of state.gates) {
      if (g.x < -30 || g.x > STAGE_W + 30) continue;
      const dim = g.passed;
      c.save();
      if (dim) c.globalAlpha = 0.62;
      drawPillar(g.x, 0, g.gapMin);
      drawPillar(g.x, g.gapMax, STAGE_H);
      drawGateCap(g.x, g.gapMin, dim);
      drawGateCap(g.x, g.gapMax, dim);
      c.restore();
    }
  }

  function drawCoinFor(g: JetGate): void {
    if (g.coinTaken || g.x < -20 || g.x > STAGE_W + 20) return;
    const c = ctx as CanvasRenderingContext2D;
    const pulse = Math.sin(animMs / 180 + g.id * 1.3);
    const r = 10 + pulse * 1.1;
    const cy = g.gapCenter;
    c.save();
    const halo = c.createRadialGradient(g.x, cy, 2, g.x, cy, r + 12);
    halo.addColorStop(0, 'rgba(253,224,71,0.42)');
    halo.addColorStop(1, 'rgba(253,224,71,0)');
    c.fillStyle = halo;
    c.beginPath();
    c.arc(g.x, cy, r + 12, 0, Math.PI * 2);
    c.fill();
    c.shadowColor = 'rgba(180,83,9,0.35)';
    c.shadowBlur = 6;
    c.shadowOffsetY = 2;
    c.beginPath();
    c.arc(g.x, cy, r, 0, Math.PI * 2);
    const grad = c.createLinearGradient(g.x - r, cy - r, g.x + r, cy + r);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.5, '#fbbf24');
    grad.addColorStop(1, '#f59e0b');
    c.fillStyle = grad;
    c.fill();
    c.restore();
    c.beginPath();
    c.arc(g.x, cy, r, 0, Math.PI * 2);
    c.strokeStyle = '#92400e';
    c.lineWidth = 1.8;
    c.stroke();
    c.beginPath();
    c.arc(g.x, cy, r * 0.62, 0, Math.PI * 2);
    c.fillStyle = '#fde68a';
    c.fill();
    c.beginPath();
    c.moveTo(g.x, cy - 4.6);
    c.lineTo(g.x + 4.2, cy);
    c.lineTo(g.x, cy + 4.6);
    c.lineTo(g.x - 4.2, cy);
    c.closePath();
    c.fillStyle = '#fff7d6';
    c.fill();
    c.strokeStyle = 'rgba(146,64,14,0.45)';
    c.lineWidth = 1;
    c.stroke();
  }

  function drawPlayer(): void {
    const c = ctx as CanvasRenderingContext2D;
    const crashed = state.status === 'done' && state.endedReason === 'crash';
    const tilt = clamp(state.vy * 0.0007, -0.26, 0.26) + (crashed ? 0.52 : 0);
    c.save();
    c.translate(JET_PLAYER_X, state.y);
    c.rotate(tilt);
    if (crashed) c.globalAlpha = 0.85;

    // Jet flame.
    if (state.thrusting && state.status === 'playing') {
      const flick = Math.sin(animMs / 28) * 3 + Math.sin(animMs / 17) * 2;
      const len = 16 + flick;
      const fg = c.createLinearGradient(-10, 0, -12 - len, 0);
      fg.addColorStop(0, '#fff7d6');
      fg.addColorStop(0.35, '#fde047');
      fg.addColorStop(0.7, '#fb923c');
      fg.addColorStop(1, 'rgba(239,68,68,0)');
      c.fillStyle = fg;
      c.beginPath();
      c.moveTo(-9, -5.5);
      c.quadraticCurveTo(-12 - len * 0.6, -2.4, -12 - len, 0);
      c.quadraticCurveTo(-12 - len * 0.6, 2.4, -9, 5.5);
      c.closePath();
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(-9, -2.4);
      c.lineTo(-15 - flick * 0.4, 0);
      c.lineTo(-9, 2.4);
      c.closePath();
      c.fill();
    }

    // Cyan aura keeps the silhouette readable on dark themes.
    c.save();
    c.shadowColor = 'rgba(56,189,248,0.8)';
    c.shadowBlur = 10;
    // Tail fin.
    c.beginPath();
    c.moveTo(-7, -6.5);
    c.lineTo(-14, -12);
    c.lineTo(-9, -3);
    c.closePath();
    c.fillStyle = '#f97316';
    c.fill();
    c.restore();
    c.beginPath();
    c.moveTo(-7, -6.5);
    c.lineTo(-14, -12);
    c.lineTo(-9, -3);
    c.closePath();
    c.strokeStyle = '#7c2d12';
    c.lineWidth = 1.4;
    c.stroke();

    // Swept orange wing.
    c.beginPath();
    c.moveTo(-2, 3.5);
    c.lineTo(-12.5, 12);
    c.lineTo(5, 7);
    c.closePath();
    c.fillStyle = '#fb923c';
    c.fill();
    c.strokeStyle = '#7c2d12';
    c.lineWidth = 1.4;
    c.stroke();

    // Fuselage.
    c.save();
    c.shadowColor = 'rgba(56,189,248,0.75)';
    c.shadowBlur = 9;
    c.beginPath();
    c.moveTo(17, 0);
    c.quadraticCurveTo(9, -8.5, 2, -8.5);
    c.lineTo(-11, -7);
    c.lineTo(-8, 0);
    c.lineTo(-11, 7);
    c.lineTo(2, 8.5);
    c.quadraticCurveTo(9, 8.5, 17, 0);
    c.closePath();
    const body = c.createLinearGradient(0, -9, 0, 9);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.55, '#e2e8f0');
    body.addColorStop(1, '#94a3b8');
    c.fillStyle = body;
    c.fill();
    c.restore();
    c.strokeStyle = '#0f172a';
    c.lineWidth = 1.6;
    c.stroke();
    // Cyan tail stripe and belly accent.
    c.save();
    c.beginPath();
    c.moveTo(17, 0);
    c.quadraticCurveTo(9, -8.5, 2, -8.5);
    c.lineTo(-11, -7);
    c.lineTo(-8, 0);
    c.lineTo(-11, 7);
    c.lineTo(2, 8.5);
    c.quadraticCurveTo(9, 8.5, 17, 0);
    c.closePath();
    c.clip();
    c.fillStyle = '#0ea5e9';
    c.fillRect(-12, -3, 8, 6);
    c.fillStyle = '#f97316';
    c.fillRect(-2, 5.5, 12, 3.5);
    c.restore();
    // Canopy.
    c.beginPath();
    c.ellipse(5.2, -2.4, 5.6, 3.3, -0.12, 0, Math.PI * 2);
    const glass = c.createLinearGradient(0, -6, 0, 0.5);
    glass.addColorStop(0, '#e0f2fe');
    glass.addColorStop(0.5, '#38bdf8');
    glass.addColorStop(1, '#0369a1');
    c.fillStyle = glass;
    c.fill();
    c.strokeStyle = '#0c4a6e';
    c.lineWidth = 1.2;
    c.stroke();
    c.beginPath();
    c.arc(3.6, -3.3, 1.2, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.fill();
    // Nose tip.
    c.beginPath();
    c.arc(15.2, 0, 1.4, 0, Math.PI * 2);
    c.fillStyle = '#fde047';
    c.fill();
    c.restore();

    if (crashed) {
      // Smoke puff above the wreck.
      for (let i = 0; i < 3; i++) {
        const k = (animMs / 900 + i / 3) % 1;
        c.beginPath();
        c.arc(JET_PLAYER_X - 6 + i * 7, state.y - 18 - k * 26, 6 + k * 7, 0, Math.PI * 2);
        c.fillStyle = `rgba(148,163,184,${(0.35 * (1 - k)).toFixed(3)})`;
        c.fill();
      }
    }
  }

  function drawHeader(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.textBaseline = 'middle';
    c.font = '800 13px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillStyle = palette.text;
    c.textAlign = 'left';
    c.fillText(`${speedLabel()} · ${modeLabel()}`, 18, 25);
    c.textAlign = 'right';
    c.font = '700 12px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
    if (state.mode === 'sprint') {
      const left = Math.max(0, Math.ceil((JET_SPRINT_MS - state.elapsedMs) / 1000));
      c.fillStyle = left <= 10 && state.status === 'playing' ? palette.accentStrong : palette.textDim;
      c.fillText(`剩余 ${left}s`, STAGE_W - 18, 25);
    } else {
      c.fillStyle = palette.textDim;
      c.fillText(`过门 ${state.gateCount} · 金币 ${state.coins}`, STAGE_W - 18, 25);
    }
    // Little wind indicator ticks on the left edge of the header.
    c.strokeStyle = hexToRgba(palette.accentStrong, 0.65);
    c.lineWidth = 2;
    c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(10, 36 + i * 4);
      c.lineTo(20 - i * 2, 36 + i * 4);
      c.stroke();
    }
    c.restore();
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.restore();

    c.save();
    drawBackdrop();
    drawBands();
    const sx = shake > 0 ? Math.sin(animMs * 0.085) * shake * 6 : 0;
    const sy = shake > 0 ? Math.cos(animMs * 0.11) * shake * 4 : 0;
    c.save();
    c.translate(sx, sy);
    drawSky();
    // Draw only the world above the bands by re-clipping gates and aircraft to the corridor.
    c.save();
    c.beginPath();
    c.rect(-20, JET_PLAY_TOP, STAGE_W + 40, JET_PLAY_BOTTOM - JET_PLAY_TOP);
    c.clip();
    drawGates();
    for (const g of state.gates) drawCoinFor(g);
    drawPlayer();
    c.restore();
    // Particles may drift slightly beyond the corridor.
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
    c.restore();
    drawBandsTop();
    drawHeader();
    drawPopups();
    if (flash > 0) {
      c.fillStyle = `rgba(255,255,255,${(flash * 0.45).toFixed(3)})`;
      c.fillRect(0, 0, STAGE_W, STAGE_H);
    }
    c.restore();
  }

  function drawBandsTop(): void {
    // Re-assert the header fade above the corridor so fast gates never clutter the HUD.
    const c = ctx as CanvasRenderingContext2D;
    const top = c.createLinearGradient(0, 0, 0, JET_PLAY_TOP);
    top.addColorStop(0, hexToRgba(palette.bg, 0.98));
    top.addColorStop(0.82, hexToRgba(palette.bg, 0.88));
    top.addColorStop(1, hexToRgba(palette.bg, 0));
    c.fillStyle = top;
    c.fillRect(0, 0, STAGE_W, JET_PLAY_TOP);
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

  // ---------- input ----------

  stageEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    sfx.unlock();
    if (dialog.isOpen) return;
    started = true;
    pointerHeld = true;
    applyThrust();
  });
  window.addEventListener('pointerup', () => {
    if (!pointerHeld) return;
    pointerHeld = false;
    applyThrust();
  });
  window.addEventListener('pointercancel', () => {
    if (!pointerHeld && !keyHeld) return;
    pointerHeld = false;
    keyHeld = false;
    applyThrust();
  });
  window.addEventListener('blur', () => {
    pointerHeld = false;
    keyHeld = false;
    applyThrust();
  });

  const THRUST_KEYS = new Set([' ', 'Spacebar', 'ArrowUp', 'w', 'W']);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      if (!e.repeat) newGame();
      return;
    }
    if (!THRUST_KEYS.has(e.key)) return;
    e.preventDefault();
    if (e.repeat) return;
    started = true;
    keyHeld = true;
    applyThrust();
  });
  window.addEventListener('keyup', (e) => {
    if (!THRUST_KEYS.has(e.key)) return;
    keyHeld = false;
    applyThrust();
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
      onError: (error) => console.error('[jet] loop error', error),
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
  chrome.toast(`${speedLabel()}速度 · ${modeLabel()} · 按住上升`, 1600);
}