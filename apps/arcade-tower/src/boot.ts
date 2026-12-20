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
  TOWER_BASE_H,
  TOWER_BASE_W,
  TOWER_BASE_X,
  TOWER_BASE_Y,
  TOWER_BLOCK_H,
  TOWER_BLOCK_W,
  TOWER_CRANE_BLOCK_TOP,
  TOWER_DIFFICULTIES,
  TOWER_MAX_BLOCKS,
  TOWER_MODES,
  createStateTower,
  dispatchTower,
  normalizeConfigTower,
  tickTower,
  towerTopBlock,
  towerTuning,
  type ConfigTower,
  type StateTower,
  type TowerDifficulty,
  type TowerEvent,
  type TowerMode,
} from '@games/kernel-tower';

export interface GameTowerOptions {
  difficulty?: TowerDifficulty;
  mode?: TowerMode;
}

export interface BootTowerConfig {
  brand: BrandConfig;
  game?: GameTowerOptions;
}

const STAGE_W = 360;
const STAGE_H = 520;
const CRATE_COLORS = ['#fb7185', '#fbbf24', '#34d399', '#60a5fa', '#c084fc', '#f97316'];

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
  spin: number;
  rot: number;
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

function shade(hex: string, amt: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1] as string, 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (amt >= 0) {
    r = Math.round(r + (255 - r) * amt);
    g = Math.round(g + (255 - g) * amt);
    b = Math.round(b + (255 - b) * amt);
  } else {
    const t = 1 + amt;
    r = Math.round(r * t);
    g = Math.round(g * t);
    b = Math.round(b * t);
  }
  return `rgb(${r},${g},${b})`;
}

export function bootTower({ brand, game }: BootTowerConfig): void {
  const cfg: ConfigTower = normalizeConfigTower(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `tower:best:${cfg.difficulty}:${cfg.mode}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#aim-tip');
  const scoreEl = $('#score');
  const heightEl = $('#height');
  const comboEl = $('#combo');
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

  let state: StateTower = createStateTower(newSeed(), cfg);
  let roundToken = 0;
  let roundEnded = false;
  let endTimer: number | undefined;
  let lastHud = '';
  let lastTip = '';
  let animMs = 0;
  let shake = 0;
  let flash = 0;
  let crownGlow = 0;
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

  function tuning() {
    return towerTuning(state.difficulty, state.mode);
  }

  function diffName(): string {
    return TOWER_DIFFICULTIES[state.difficulty].name;
  }

  function modeName(): string {
    return TOWER_MODES[state.mode].name;
  }

  function tipTextFor(): string {
    if (state.status === 'done') {
      if (state.endedReason === 'crown') return '封顶成功，按 R 或点重新开始';
      if (state.endedReason === 'miss') return '方块落空了 · 看准再松手，按 R 重开';
      return '重心偏移，塔身倾覆 · 按 R 重开';
    }
    if (state.phase === 'fall') return '方块下落中…';
    if (state.lastPerfect && state.combo > 0) return `完美对齐！连击 x${state.combo} · 下一块继续对准塔顶`;
    return '看准吊车滑到塔顶正上方，点按或按空格落块';
  }

  function updateHud(): void {
    const sig = `${state.score}:${state.blockCount}:${state.combo}:${state.status}:${state.phase}:${Math.floor(state.elapsedMs / 500)}:${best}`;
    if (sig !== lastHud) {
      lastHud = sig;
      setText(scoreEl, String(state.score));
      setText(heightEl, `${state.blockCount}/${TOWER_MAX_BLOCKS}`);
      setText(comboEl, `x${state.combo}`);
    }
    setText(bestEl, String(best));
    const tip = tipTextFor();
    if (tip !== lastTip) {
      lastTip = tip;
      setText(tipEl, tip);
    }
    const t = tuning();
    const top = towerTopBlock(state);
    stageEl.dataset.status = state.status;
    stageEl.dataset.difficulty = state.difficulty;
    stageEl.dataset.mode = state.mode;
    stageEl.dataset.phase = state.phase;
    stageEl.dataset.height = String(state.blockCount);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.combo = String(state.combo);
    stageEl.dataset.bestCombo = String(state.bestCombo);
    stageEl.dataset.lean = state.lean.toFixed(2);
    stageEl.dataset.maxLean = String(t.maxLean);
    stageEl.dataset.perfectWindow = String(t.perfectWindow);
    stageEl.dataset.overlapMin = String(t.overlapMin);
    stageEl.dataset.craneX = state.craneX.toFixed(1);
    stageEl.dataset.craneDir = String(state.craneDir);
    stageEl.dataset.topX = top.x.toFixed(1);
    stageEl.dataset.lastDx = state.lastDx.toFixed(2);
    stageEl.dataset.lastPerfect = state.lastPerfect ? '1' : '0';
    stageEl.dataset.lastPoints = String(state.lastPoints);
    stageEl.dataset.elapsedMs = String(Math.round(state.elapsedMs));
    stageEl.dataset.best = String(best);
    stageEl.dataset.endedReason = state.endedReason ?? '';
    stageEl.dataset.canDrop = state.status === 'playing' && state.phase === 'aim' ? '1' : '0';
  }

  function pushPopup(x: number, y: number, text: string, color: string, big: boolean): void {
    popups.push({ x: clamp(x, 52, STAGE_W - 52), y: clamp(y, 84, STAGE_H - 78), text, life: 0, max: 820, color, big });
  }

  function spawnDust(x: number, y: number, colors: readonly string[], count: number, power: number, grav: number, confetti = false): void {
    for (let i = 0; i < count; i++) {
      const a = confetti ? -Math.PI / 2 + ((i / count) - 0.5) * Math.PI * 1.3 : (i / count) * Math.PI * 2;
      const sp = power * (0.45 + ((i * 37) % 11) / 18);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0,
        max: confetti ? 700 + ((i * 53) % 420) : 340 + ((i * 53) % 220),
        size: confetti ? 3.5 + (i % 3) : 2 + (i % 3),
        color: colors[i % colors.length] as string,
        grav,
        spin: ((i % 5) - 2) * 2.4,
        rot: (i * 0.7) % (Math.PI * 2),
      });
    }
  }

  function handleDone(ev: Extract<TowerEvent, { type: 'done' }>): void {
    if (roundEnded) return;
    roundEnded = true;
    const score = ev.score;
    const record = score > best && score > 0;
    if (record) {
      best = score;
      store.save(bestSlot, best);
    }
    sfx.play(ev.reason === 'crown' ? 'win' : 'over');
    if (record) sfx.play('record', { delay: 0.22 });
    hapticCue(ev.reason === 'crown' ? 'success' : 'fail');
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      if (ev.reason === 'crown') {
        setText(modalEyebrow, 'TOWER CROWNED');
        setText(modalTitle, '封顶成功！');
        setText(
          modalText,
          `${diffName()} · ${modeName()} · 叠满 ${ev.blockCount} 层 · 最高连击 x${ev.bestCombo} · 用时 ${fmtTime(ev.elapsedMs)}${record ? ' · 新纪录！' : ''}`,
        );
      } else {
        setText(modalEyebrow, 'TOWER TOPPLED');
        setText(modalTitle, '塔倒了！');
        const why = ev.reason === 'miss' ? '方块落空' : '重心失稳';
        setText(
          modalText,
          `${diffName()} · ${modeName()} · 叠到 ${ev.blockCount} 层 · ${why}${ev.bestCombo > 0 ? ` · 最高连击 x${ev.bestCombo}` : ''} · 用时 ${fmtTime(ev.elapsedMs)}${record ? ' · 新纪录！' : ''}`,
        );
      }
      setText(modalScore, String(score));
      setText(modalBest, String(best));
      dialog.open();
    }, ev.reason === 'crown' ? 860 : 740);
  }

  function handleEvents(events: TowerEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'drop') {
        sfx.play('tick');
        hapticCue('tap');
      } else if (ev.type === 'land') {
        const idx = Math.max(0, ev.blockCount - 1);
        const color = CRATE_COLORS[idx % CRATE_COLORS.length] as string;
        const top = towerTopBlock(state);
        if (ev.perfect) {
          sfx.play('combo');
          hapticCue('success');
          pushPopup(ev.x, top.y - 14, `完美 +${ev.points}`, '#fde047', true);
          spawnDust(ev.x, top.y + 4, ['#fde047', '#ffffff', '#fbbf24', color], 12, 95, 140);
          pulseClass(comboEl, 'is-bumped');
        } else {
          sfx.play('place');
          hapticCue('step');
          pushPopup(ev.x, top.y - 12, `+${ev.points}`, '#fef3c7', false);
          spawnDust(ev.x - 32, top.y + TOWER_BLOCK_H, [color, '#e2e8f0'], 4, 42, 90);
          spawnDust(ev.x + 32, top.y + TOWER_BLOCK_H, [color, '#e2e8f0'], 4, 42, 90);
        }
        pulseClass(scoreEl, 'is-bumped');
        shake = Math.max(shake, ev.perfect ? 0.12 : 0.2);
      } else if (ev.type === 'miss') {
        sfx.play('miss');
        hapticCue('warning');
        shake = Math.max(shake, 0.42);
        pushPopup(ev.x, 430, '落空！', '#fecaca', true);
        spawnDust(clamp(ev.x, 30, 330), 468, ['#cbd5e1', '#94a3b8', '#ffffff'], 12, 110, 380);
      } else if (ev.type === 'topple') {
        sfx.play('bump');
        shake = 1;
        flash = 0.5;
        const top = towerTopBlock(state);
        pushPopup(top.x, top.y - 18, '重心失稳！', '#fecaca', true);
        spawnDust(top.x, top.y + 14, CRATE_COLORS, 22, 165, 430);
      } else if (ev.type === 'crown') {
        crownGlow = 1;
        spawnDust(180, 122, ['#fde047', '#fb7185', '#38bdf8', '#34d399', '#fbbf24', '#ffffff'], 40, 210, 260, true);
        pushPopup(180, 112, '封顶 +100', '#fde047', true);
      } else if (ev.type === 'done') {
        handleDone(ev);
      }
    }
    updateHud();
  }

  function drop(): void {
    if (state.status !== 'playing' || state.phase !== 'aim' || dialog.isOpen) return;
    const res = dispatchTower(state, { type: 'drop' });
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
    crownGlow = 0;
    state = createStateTower(newSeed(), cfg);
    lastHud = '';
    lastTip = '';
    updateHud();
    draw();
    chrome.toast(`${diffName()}摆速 · ${modeName()}判定 · 看准吊车落块`, 1600);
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
      p.rot += p.spin * dtSec;
    }
    if (shake > 0) shake = Math.max(0, shake - dtMs / 420);
    if (flash > 0) flash = Math.max(0, flash - dtMs / 320);
    if (crownGlow > 0) crownGlow = Math.max(0, crownGlow - dtMs / 1400);
    if (state.status === 'playing') {
      const res = tickTower(state, dtMs);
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
    const warm = c.createRadialGradient(180, 470, 20, 180, 470, 260);
    warm.addColorStop(0, hexToRgba(palette.accent, 0.16));
    warm.addColorStop(1, hexToRgba(palette.accent, 0));
    c.fillStyle = warm;
    c.fillRect(0, 140, STAGE_W, 380);
    // Soft skyline silhouette in the lower background.
    c.fillStyle = hexToRgba(palette.text, 0.05);
    for (let i = 0; i < 7; i++) {
      const bw = 28 + ((i * 13) % 26);
      const bh = 40 + ((i * 29) % 80);
      const bx = i * 54 - 6;
      c.fillRect(bx, 480 - bh, bw, bh);
    }
    c.save();
    c.fillStyle = palette.textDim;
    c.globalAlpha = 0.15;
    for (let i = 0; i < 20; i++) {
      const sx = 14 + ((i * 83) % 334);
      const sy = 18 + ((i * 67) % 480);
      c.beginPath();
      c.arc(sx, sy, 1 + (i % 3) * 0.5, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  function drawCourseLines(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.strokeStyle = hexToRgba(palette.text, 0.075);
    c.lineWidth = 1;
    c.setLineDash([3, 7]);
    for (let i = 1; i <= TOWER_MAX_BLOCKS; i++) {
      const y = TOWER_BASE_Y - i * TOWER_BLOCK_H + 0.5;
      c.beginPath();
      c.moveTo(12, y);
      c.lineTo(STAGE_W - 12, y);
      c.stroke();
    }
    c.restore();
    // Ground line and soft shadow under the pedestal.
    const c2 = ctx as CanvasRenderingContext2D;
    c2.fillStyle = hexToRgba(palette.text, 0.08);
    c2.fillRect(0, 510, STAGE_W, 10);
    c2.beginPath();
    c2.ellipse(TOWER_BASE_X, 510, 112, 8, 0, 0, Math.PI * 2);
    c2.fillStyle = 'rgba(15,23,42,0.18)';
    c2.fill();
  }

  function drawBase(): void {
    const c = ctx as CanvasRenderingContext2D;
    const x0 = TOWER_BASE_X - TOWER_BASE_W / 2;
    c.save();
    c.shadowColor = 'rgba(15,23,42,0.3)';
    c.shadowBlur = 12;
    c.shadowOffsetY = 4;
    rr(x0, TOWER_BASE_Y, TOWER_BASE_W, TOWER_BASE_H, 9);
    const g = c.createLinearGradient(0, TOWER_BASE_Y, 0, TOWER_BASE_Y + TOWER_BASE_H);
    g.addColorStop(0, '#64748b');
    g.addColorStop(0.45, '#334155');
    g.addColorStop(1, '#1e293b');
    c.fillStyle = g;
    c.fill();
    c.restore();
    rr(x0, TOWER_BASE_Y, TOWER_BASE_W, TOWER_BASE_H, 9);
    c.strokeStyle = 'rgba(15,23,42,0.88)';
    c.lineWidth = 1.8;
    c.stroke();
    // Gold trim and corner rivets.
    c.beginPath();
    c.moveTo(x0 + 10, TOWER_BASE_Y + 6.5);
    c.lineTo(x0 + TOWER_BASE_W - 10, TOWER_BASE_Y + 6.5);
    c.strokeStyle = '#fbbf24';
    c.lineWidth = 3;
    c.lineCap = 'round';
    c.stroke();
    c.fillStyle = 'rgba(226,232,240,0.55)';
    for (const dx of [10, TOWER_BASE_W - 10]) {
      c.beginPath();
      c.arc(x0 + dx, TOWER_BASE_Y + TOWER_BASE_H - 9, 2.2, 0, Math.PI * 2);
      c.fill();
    }
    // Centre emblem.
    c.beginPath();
    c.arc(TOWER_BASE_X, TOWER_BASE_Y + 21, 9.5, 0, Math.PI * 2);
    c.fillStyle = '#fbbf24';
    c.fill();
    c.strokeStyle = '#78350f';
    c.lineWidth = 1.6;
    c.stroke();
    c.beginPath();
    c.moveTo(TOWER_BASE_X, TOWER_BASE_Y + 15.5);
    c.lineTo(TOWER_BASE_X + 4.8, TOWER_BASE_Y + 21);
    c.lineTo(TOWER_BASE_X, TOWER_BASE_Y + 26.5);
    c.lineTo(TOWER_BASE_X - 4.8, TOWER_BASE_Y + 21);
    c.closePath();
    c.fillStyle = '#fffbeb';
    c.fill();
  }

  function drawCrate(x: number, y: number, w: number, h: number, color: string, index: number, perfect: boolean): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.shadowColor = 'rgba(15,23,42,0.26)';
    c.shadowBlur = 8;
    c.shadowOffsetY = 3;
    rr(x - w / 2, y, w, h, 8);
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, shade(color, 0.32));
    g.addColorStop(0.5, color);
    g.addColorStop(1, shade(color, -0.18));
    c.fillStyle = g;
    c.fill();
    c.restore();
    rr(x - w / 2, y, w, h, 8);
    c.strokeStyle = 'rgba(15,23,42,0.72)';
    c.lineWidth = 1.7;
    c.stroke();
    // Clip for embossed details.
    c.save();
    rr(x - w / 2, y, w, h, 8);
    c.clip();
    c.fillStyle = 'rgba(255,255,255,0.32)';
    rr(x - w / 2 + 6, y + 4.5, w - 12, 3.5, 1.75);
    c.fill();
    c.fillStyle = 'rgba(15,23,42,0.16)';
    c.fillRect(x - w / 2, y + h - 7, w, 3);
    c.strokeStyle = 'rgba(15,23,42,0.24)';
    c.lineWidth = 1.4;
    const pat = index % 3;
    if (pat === 0) {
      for (const side of [-1, 1]) {
        c.beginPath();
        c.arc(x + side * (w / 2 - 13), y + h / 2 + 1, 4.2, 0, Math.PI * 2);
        c.stroke();
      }
    } else if (pat === 1) {
      c.beginPath();
      c.moveTo(x, y + 10);
      c.lineTo(x + 7, y + h / 2 + 1);
      c.lineTo(x, y + h - 10);
      c.lineTo(x - 7, y + h / 2 + 1);
      c.closePath();
      c.stroke();
    } else {
      for (const off of [-11, 0, 11]) {
        c.beginPath();
        c.moveTo(x + off, y + 11);
        c.lineTo(x + off, y + h - 10);
        c.stroke();
      }
    }
    c.restore();
    if (perfect) {
      c.save();
      c.translate(x, y + h / 2 + 1);
      c.shadowColor = 'rgba(253,224,71,0.95)';
      c.shadowBlur = 8;
      c.fillStyle = '#fffbeb';
      c.beginPath();
      c.moveTo(0, -7);
      c.quadraticCurveTo(1.6, -1.6, 7, 0);
      c.quadraticCurveTo(1.6, 1.6, 0, 7);
      c.quadraticCurveTo(-1.6, 1.6, -7, 0);
      c.quadraticCurveTo(-1.6, -1.6, 0, -7);
      c.closePath();
      c.fill();
      c.restore();
    }
  }

  function drawTower(): void {
    const c = ctx as CanvasRenderingContext2D;
    drawBase();
    const angle = clamp(state.lean * 0.0038, -0.26, 0.26);
    c.save();
    c.translate(TOWER_BASE_X, TOWER_BASE_Y);
    c.rotate(angle);
    c.translate(-TOWER_BASE_X, -TOWER_BASE_Y);
    for (let i = 1; i < state.blocks.length; i++) {
      const b = state.blocks[i]!;
      const color = CRATE_COLORS[(i - 1) % CRATE_COLORS.length] as string;
      drawCrate(b.x, b.y, b.w, b.h, color, i - 1, b.perfect);
    }
    c.restore();
  }

  function drawCrane(): void {
    const c = ctx as CanvasRenderingContext2D;
    // Rail beam.
    c.save();
    c.shadowColor = 'rgba(15,23,42,0.3)';
    c.shadowBlur = 8;
    c.shadowOffsetY = 3;
    rr(18, 42, 324, 14, 7);
    const rail = c.createLinearGradient(0, 42, 0, 56);
    rail.addColorStop(0, '#64748b');
    rail.addColorStop(0.45, '#334155');
    rail.addColorStop(1, '#1e293b');
    c.fillStyle = rail;
    c.fill();
    c.restore();
    rr(18, 42, 324, 14, 7);
    c.strokeStyle = 'rgba(15,23,42,0.88)';
    c.lineWidth = 1.6;
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.2)';
    rr(24, 44.5, 312, 2.2, 1.1);
    c.fill();
    c.fillStyle = 'rgba(226,232,240,0.5)';
    for (const bx of [28, 332]) {
      c.beginPath();
      c.arc(bx, 49, 2.4, 0, Math.PI * 2);
      c.fill();
    }

    const tx = state.craneX;
    // Cable / hook.
    c.save();
    c.strokeStyle = '#94a3b8';
    c.lineWidth = 2.2;
    c.lineCap = 'round';
    if (state.phase === 'aim' && state.status === 'playing') {
      c.beginPath();
      c.moveTo(tx, 57);
      c.lineTo(tx, TOWER_CRANE_BLOCK_TOP - 2);
      c.stroke();
    } else {
      c.beginPath();
      c.moveTo(tx, 57);
      c.lineTo(tx, 70);
      c.stroke();
      c.beginPath();
      c.arc(tx, 73, 3.6, -0.3, Math.PI * 1.1);
      c.stroke();
    }
    c.restore();

    // Trolley on the rail.
    c.save();
    c.shadowColor = 'rgba(15,23,42,0.28)';
    c.shadowBlur = 6;
    c.shadowOffsetY = 2;
    rr(tx - 22, 37, 44, 18, 6);
    const tg = c.createLinearGradient(0, 37, 0, 55);
    tg.addColorStop(0, '#fde047');
    tg.addColorStop(0.5, '#fbbf24');
    tg.addColorStop(1, '#d97706');
    c.fillStyle = tg;
    c.fill();
    c.restore();
    rr(tx - 22, 37, 44, 18, 6);
    c.strokeStyle = '#78350f';
    c.lineWidth = 1.6;
    c.stroke();
    c.fillStyle = 'rgba(120,53,15,0.35)';
    rr(tx - 14, 44, 28, 3.4, 1.7);
    c.fill();
    c.fillStyle = '#0f172a';
    for (const wx of [-13, 13]) {
      c.beginPath();
      c.arc(tx + wx, 55.5, 4, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#fbbf24';
    for (const wx of [-13, 13]) {
      c.beginPath();
      c.arc(tx + wx, 55.5, 1.5, 0, Math.PI * 2);
      c.fill();
    }

    // Hanging crate while aiming.
    if (state.phase === 'aim' && state.status === 'playing') {
      const color = CRATE_COLORS[state.blockCount % CRATE_COLORS.length] as string;
      drawCrate(tx, TOWER_CRANE_BLOCK_TOP, TOWER_BLOCK_W, TOWER_BLOCK_H, color, state.blockCount, false);
    }
    // Falling crate with speed lines.
    if (state.phase === 'fall' && state.fall) {
      const f = state.fall;
      const color = CRATE_COLORS[state.blockCount % CRATE_COLORS.length] as string;
      c.save();
      c.strokeStyle = hexToRgba(palette.text, 0.18);
      c.lineWidth = 2;
      c.lineCap = 'round';
      for (const dx of [-24, 0, 24]) {
        const len = 10 + Math.abs(f.vy) * 0.03;
        c.beginPath();
        c.moveTo(f.x + dx, f.y - 5);
        c.lineTo(f.x + dx, Math.max(60, f.y - 5 - len));
        c.stroke();
      }
      c.restore();
      drawCrate(f.x, f.y, TOWER_BLOCK_W, TOWER_BLOCK_H, color, state.blockCount, false);
    }
  }

  function drawGauge(): void {
    const c = ctx as CanvasRenderingContext2D;
    const t = tuning();
    const cx = 180;
    const y = 63;
    const half = 62;
    const safeHalf = 46;
    rr(cx - half, y, half * 2, 7, 3.5);
    c.fillStyle = hexToRgba(palette.bg, 0.82);
    c.fill();
    rr(cx - safeHalf, y + 0.5, safeHalf * 2, 6, 3);
    c.fillStyle = 'rgba(52,211,153,0.55)';
    c.fill();
    // Danger tips.
    c.fillStyle = 'rgba(248,113,113,0.6)';
    rr(cx - half + 1, y + 1, half - safeHalf - 1, 5, 2.5);
    c.fill();
    rr(cx + safeHalf, y + 1, half - safeHalf - 1, 5, 2.5);
    c.fill();
    // Centre notch.
    c.strokeStyle = 'rgba(15,23,42,0.45)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(cx, y - 2);
    c.lineTo(cx, y + 9);
    c.stroke();
    // Marker.
    const ratio = clamp(state.lean / Math.max(1, t.maxLean), -1.35, 1.35);
    const mx = cx + ratio * safeHalf;
    const absR = Math.abs(ratio);
    const mk = absR > 0.82 ? '#ef4444' : absR > 0.5 ? '#f59e0b' : '#34d399';
    c.save();
    c.shadowColor = hexToRgba(mk, 0.7);
    c.shadowBlur = 6;
    c.beginPath();
    c.arc(mx, y + 3.5, 5, 0, Math.PI * 2);
    c.fillStyle = mk;
    c.fill();
    c.restore();
    c.beginPath();
    c.arc(mx, y + 3.5, 5, 0, Math.PI * 2);
    c.strokeStyle = '#0f172a';
    c.lineWidth = 1.5;
    c.stroke();
  }

  function drawHeader(): void {
    const c = ctx as CanvasRenderingContext2D;
    const top = c.createLinearGradient(0, 0, 0, 40);
    top.addColorStop(0, hexToRgba(palette.bg, 0.98));
    top.addColorStop(0.78, hexToRgba(palette.bg, 0.9));
    top.addColorStop(1, hexToRgba(palette.bg, 0));
    c.fillStyle = top;
    c.fillRect(0, 0, STAGE_W, 40);
    c.save();
    c.textBaseline = 'middle';
    c.font = '800 13px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillStyle = palette.text;
    c.textAlign = 'left';
    c.fillText(`${diffName()} · ${modeName()}`, 18, 21);
    c.textAlign = 'right';
    c.font = '700 12px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillStyle = state.blockCount >= TOWER_MAX_BLOCKS ? palette.accentStrong : palette.textDim;
    c.fillText(`第 ${state.blockCount}/${TOWER_MAX_BLOCKS} 层`, STAGE_W - 18, 21);
    c.restore();
  }

  function drawPopups(): void {
    const c = ctx as CanvasRenderingContext2D;
    for (const p of popups) {
      const k = p.life / p.max;
      c.save();
      c.globalAlpha = 1 - k * k;
      c.lineWidth = p.big ? 4 : 3;
      c.strokeStyle = 'rgba(15,23,42,0.75)';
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
    const sx = shake > 0 ? Math.sin(animMs * 0.09) * shake * 6 : 0;
    const sy = shake > 0 ? Math.cos(animMs * 0.115) * shake * 4 : 0;
    c.save();
    c.translate(sx, sy);
    drawCourseLines();
    drawTower();
    drawCrane();
    drawGauge();
    for (const p of particles) {
      const k = p.life / p.max;
      c.save();
      c.globalAlpha = Math.max(0, 1 - k * k);
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.fillStyle = p.color;
      if (p.size > 3.2) c.fillRect(-p.size, -p.size * 0.6, p.size * 2, p.size * 1.2);
      else {
        c.beginPath();
        c.arc(0, 0, p.size * (1 - k * 0.4), 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }
    c.restore();
    if (crownGlow > 0) {
      const gl = c.createRadialGradient(180, 120, 10, 180, 120, 240);
      gl.addColorStop(0, `rgba(253,224,71,${(crownGlow * 0.4).toFixed(3)})`);
      gl.addColorStop(1, 'rgba(253,224,71,0)');
      c.fillStyle = gl;
      c.fillRect(0, 0, STAGE_W, STAGE_H);
    }
    drawHeader();
    drawPopups();
    if (flash > 0) {
      c.fillStyle = `rgba(255,241,242,${(flash * 0.55).toFixed(3)})`;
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
    drop();
  });

  const DROP_KEYS = new Set([' ', 'Spacebar', 'Enter', 'ArrowDown', 's', 'S']);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      if (!e.repeat) newGame();
      return;
    }
    if (!DROP_KEYS.has(e.key)) return;
    e.preventDefault();
    if (e.repeat) return;
    sfx.unlock();
    drop();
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
      onError: (error) => console.error('[tower] loop error', error),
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
  chrome.toast(`${diffName()}摆速 · ${modeName()}判定 · 看准吊车落块`, 1600);
}