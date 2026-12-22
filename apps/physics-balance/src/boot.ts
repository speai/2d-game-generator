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
  BALANCE_BALL_R,
  BALANCE_BOUNDS,
  BALANCE_CONTROLS,
  BALANCE_LEVEL_IDS,
  createStatePhysicsBalance,
  dispatchPhysicsBalance,
  getBalanceLevel,
  tickPhysicsBalance,
  type BalanceControlId,
  type BalanceLevelId,
  type BalanceLevelSpec,
  type PhysicsBalanceEvent,
  type StatePhysicsBalance,
} from '@games/kernel-physics-balance';

export interface GamePhysicsBalanceOptions {
  level?: BalanceLevelId;
  control?: BalanceControlId;
}

export interface BootPhysicsBalanceConfig {
  brand: BrandConfig;
  game?: GamePhysicsBalanceOptions;
}

const W = 360;
const H = 520;
const TAU = Math.PI * 2;
const FONT = 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';

interface Palette {
  bg: string;
  bgGlow: string;
  surface: string;
  surface2: string;
  surface3: string;
  text: string;
  textDim: string;
  accent: string;
  accentStrong: string;
  accentSoft: string;
  accentInk: string;
}

interface LevelTheme {
  motif: 'garden' | 'workshop' | 'sky';
  panelA: string;
  panelB: string;
  border: string;
  wall: string;
  apron: string;
  holeRim: string;
  holeCore: string;
  holeGlow: string;
  pegA: string;
  pegB: string;
  pegEdge: string;
  goal: string;
  goalSoft: string;
  gem: string;
  gemSoft: string;
}

const LEVEL_THEMES: Record<BalanceLevelId, LevelTheme> = {
  garden: {
    motif: 'garden',
    panelA: '#f7fdf3',
    panelB: '#d5eed8',
    border: '#8cc79b',
    wall: '#5b9f75',
    apron: '#4c7d60',
    holeRim: '#41604f',
    holeCore: '#101d15',
    holeGlow: 'rgba(16,29,21,0.30)',
    pegA: '#a6e0a9',
    pegB: '#3f8f5c',
    pegEdge: '#25633f',
    goal: '#16a34a',
    goalSoft: '#dcfce7',
    gem: '#f59e0b',
    gemSoft: '#fde68a',
  },
  workshop: {
    motif: 'workshop',
    panelA: '#fffaf0',
    panelB: '#f7dfb5',
    border: '#d6a154',
    wall: '#b87a2d',
    apron: '#8a5a22',
    holeRim: '#5e3d19',
    holeCore: '#1d1106',
    holeGlow: 'rgba(29,17,6,0.32)',
    pegA: '#f6c477',
    pegB: '#b45309',
    pegEdge: '#7c3d08',
    goal: '#0d9488',
    goalSoft: '#ccfbf1',
    gem: '#eab308',
    gemSoft: '#fef08a',
  },
  sky: {
    motif: 'sky',
    panelA: '#f6f7ff',
    panelB: '#d7e0ff',
    border: '#93a4f4',
    wall: '#6474dc',
    apron: '#4a5ab4',
    holeRim: '#37327f',
    holeCore: '#0c0a2c',
    holeGlow: 'rgba(12,10,44,0.32)',
    pegA: '#c7d2fe',
    pegB: '#5b67e0',
    pegEdge: '#3b44a8',
    goal: '#f59e0b',
    goalSoft: '#fef3c7',
    gem: '#ec4899',
    gemSoft: '#fbcfe8',
  },
};

interface BestRecord {
  timeMs: number;
  gems: number;
  falls: number;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  shape: 'dot' | 'rect';
}

interface TrailPoint {
  x: number;
  y: number;
  age: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function fmtSec(ms: number): string {
  return `${(Math.max(0, ms) / 1000).toFixed(1)}s`;
}

function sanitizeBest(raw: unknown): BestRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<BestRecord>;
  if (typeof o.timeMs !== 'number' || !Number.isFinite(o.timeMs) || o.timeMs <= 0) return null;
  return {
    timeMs: Math.round(o.timeMs),
    gems: typeof o.gems === 'number' && Number.isFinite(o.gems) ? Math.max(0, Math.min(3, Math.floor(o.gems))) : 0,
    falls: typeof o.falls === 'number' && Number.isFinite(o.falls) ? Math.max(0, Math.floor(o.falls)) : 0,
  };
}

export function bootPhysicsBalance({ brand, game }: BootPhysicsBalanceConfig): void {
  const initial = createStatePhysicsBalance(newSeed(), game);
  const cfg = initial.config;
  const levelSpec: BalanceLevelSpec = getBalanceLevel(cfg.level);
  const theme = LEVEL_THEMES[cfg.level];
  const controlSpec = BALANCE_CONTROLS[cfg.control];
  const modeTag = `${levelSpec.name} · ${controlSpec.name}`;

  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `physics-balance:best:${cfg.level}:${cfg.control}`;
  let best = sanitizeBest(store.load<unknown>(bestSlot, null));

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#ctrl-tip');
  const gemsEl = $('#gems');
  const heartsEl = $('#hearts');
  const timeEl = $('#time');
  const bestEl = $('#best');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalTime = $('#modal-time');
  const modalBest = $('#modal-best');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D not supported');

  const view = new VirtualStage({
    logicalWidth: W,
    logicalHeight: H,
    mode: 'contain',
    safeInset: { top: 8, right: 8, bottom: 8, left: 8 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';
  stageEl.dataset.modeTag = modeTag;
  stageEl.dataset.level = cfg.level;
  stageEl.dataset.control = cfg.control;

  let state: StatePhysicsBalance = initial;
  let endTimer: number | undefined;
  let roundToken = 0;
  let roundEnded = false;
  let palette: Palette;
  let lastHud = '';
  let lastEvent = 'ready';
  let tipVisible = true;
  let dragging = false;
  let dragPointerId: number | null = null;
  const dragOrigin = { x: 0, y: 0 };
  let keyboardActive = false;
  const keys = new Set<string>();
  const popups: Popup[] = [];
  const sparks: Spark[] = [];
  const trail: TrailPoint[] = [];
  let shakeMs = 0;
  let shakeMax = 1;
  let shakeAmp = 0;

  function readPalette(): Palette {
    const cs = getComputedStyle(document.documentElement);
    const get = (name: string, fallback: string): string => cs.getPropertyValue(name).trim() || fallback;
    return {
      bg: get('--bg', '#f0faf7'),
      bgGlow: get('--bg-glow', '#d9f5ee'),
      surface: get('--surface', '#ffffff'),
      surface2: get('--surface-2', '#e8f5f1'),
      surface3: get('--surface-3', '#d5e9e3'),
      text: get('--text', '#143a33'),
      textDim: get('--text-dim', '#5d7f78'),
      accent: get('--accent', '#14b8a6'),
      accentStrong: get('--accent-strong', '#0f766e'),
      accentSoft: get('--accent-soft', 'rgba(20,184,166,0.14)'),
      accentInk: get('--accent-ink', '#042f2e'),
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
      onBack: () => {
        if (dialog.isOpen) return false;
        releaseControls();
        return true;
      },
    },
  });
  palette = readPalette();

  // ---------- HUD ----------

  function updateHud(): void {
    const clock = fmtSec(state.timeMs);
    const sig = `${state.status}:${state.gemsTaken}:${state.gems.length}:${state.hearts}:${state.falls}:${clock}:${best ? best.timeMs : 0}`;
    if (sig === lastHud) return;
    lastHud = sig;
    setText(gemsEl, `${state.gemsTaken}/${state.gems.length}`);
    setText(heartsEl, '♥'.repeat(state.hearts) + '♡'.repeat(Math.max(0, state.maxHearts - state.hearts)));
    heartsEl.setAttribute('aria-label', `剩余 ${state.hearts} 次机会`);
    setText(timeEl, clock);
    setText(bestEl, best ? fmtSec(best.timeMs) : '—');
  }

  function syncDataset(): void {
    stageEl.dataset.status = state.status;
    stageEl.dataset.gems = String(state.gemsTaken);
    stageEl.dataset.gemsTotal = String(state.gems.length);
    stageEl.dataset.hearts = String(state.hearts);
    stageEl.dataset.falls = String(state.falls);
    stageEl.dataset.timeMs = String(Math.round(state.timeMs));
    stageEl.dataset.ballX = state.ball.x.toFixed(1);
    stageEl.dataset.ballY = state.ball.y.toFixed(1);
    stageEl.dataset.tiltX = state.tilt.x.toFixed(2);
    stageEl.dataset.tiltY = state.tilt.y.toFixed(2);
    stageEl.dataset.lastEvent = lastEvent;
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
    stageEl.dataset.modeTag = modeTag;
  }

  function setTipVisible(show: boolean): void {
    if (show === tipVisible) return;
    tipVisible = show;
    tipEl.classList.toggle('is-hidden', !show);
  }

  // ---------- visual effects helpers ----------

  function pushPopup(x: number, y: number, text: string, color: string, lifeMs = 900): void {
    popups.push({ x: clamp(x, 44, W - 44), y: clamp(y, 88, H - 40), text, life: 0, max: lifeMs, color });
  }

  function spawnSparks(x: number, y: number, count: number, colors: readonly string[], power = 1, shape: Spark['shape'] = 'dot'): void {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * TAU + (i % 2) * 0.35 + x * 0.01;
      const speed = (46 + ((i * 37) % 74)) * power;
      const life = 420 + ((i * 53) % 260);
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 34 * power,
        life: 0,
        max: life,
        size: 2.2 + ((i * 13) % 5) * 0.55,
        color: colors[i % colors.length] as string,
        shape,
      });
    }
  }

  function addShake(amp: number, ms: number): void {
    shakeAmp = Math.max(shakeAmp, amp);
    shakeMs = Math.max(shakeMs, ms);
    shakeMax = Math.max(shakeMax, ms);
  }

  // ---------- simulation ----------

  function setTilt(x: number, y: number): void {
    if (state.status !== 'playing') return;
    const res = dispatchPhysicsBalance(state, { type: 'setTilt', x, y });
    if (res.state !== state) state = res.state;
  }

  function releaseControls(): void {
    dragging = false;
    dragPointerId = null;
    keyboardActive = false;
    keys.clear();
    if (state.status === 'playing') setTilt(0, 0);
  }

  function finishRound(outcome: 'won' | 'lost'): void {
    if (roundEnded) return;
    roundEnded = true;
    dragging = false;
    dragPointerId = null;
    keys.clear();
    keyboardActive = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    const token = ++roundToken;
    if (outcome === 'won') {
      const record = !best || state.timeMs < best.timeMs;
      if (record) {
        best = { timeMs: Math.round(state.timeMs), gems: state.gemsTaken, falls: state.falls };
        store.save(bestSlot, best);
      }
      sfx.play('success', { delay: 0.04 });
      hapticCue(record ? 'record' : 'success');
      if (record) sfx.play('record', { delay: 0.34 });
      endTimer = window.setTimeout(() => {
        endTimer = undefined;
        if (token !== roundToken) return;
        const allStars = state.gemsTaken >= state.gems.length;
        setText(modalEyebrow, record ? 'NEW RECORD' : 'LEVEL CLEAR');
        setText(modalTitle, allStars ? '三星通关！' : '过关成功！');
        setText(
          modalText,
          `用时 ${fmtSec(state.timeMs)} · 收集星星 ${state.gemsTaken}/${state.gems.length} · 掉坑 ${state.falls} 次${record ? ' · 新纪录！' : ''}`,
        );
        setText(modalTime, fmtSec(state.timeMs));
        setText(modalBest, best ? fmtSec(best.timeMs) : '—');
        updateHud();
        dialog.open();
        syncDataset();
      }, 480);
    } else {
      sfx.play('over', { delay: 0.16 });
      hapticCue('fail');
      endTimer = window.setTimeout(() => {
        endTimer = undefined;
        if (token !== roundToken) return;
        setText(modalEyebrow, 'OUT OF HEARTS');
        setText(modalTitle, '别灰心，再来一次');
        setText(modalText, `坚持了 ${fmtSec(state.timeMs)} · 收集星星 ${state.gemsTaken}/${state.gems.length} · 掉坑 ${state.falls} 次`);
        setText(modalTime, fmtSec(state.timeMs));
        setText(modalBest, best ? fmtSec(best.timeMs) : '—');
        updateHud();
        dialog.open();
        syncDataset();
      }, 420);
    }
  }

  function handleEvents(events: PhysicsBalanceEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'gem') {
        lastEvent = 'gem';
        const gem = state.gems[ev.index];
        if (gem) {
          spawnSparks(gem.x, gem.y, 14, [theme.gem, theme.gemSoft, '#ffffff'], 1.05);
          pushPopup(gem.x, gem.y - 18, `★ ${ev.gemsTaken}/${ev.total}`, '#b45309');
        }
        sfx.play('gold', { semitone: ev.gemsTaken * 2 });
        hapticCue('success');
        pulseClass(gemsEl, 'is-bumped');
        chrome.toast(ev.gemsTaken >= ev.total ? `星星集齐 ${ev.gemsTaken}/${ev.total}，冲向终点光环！` : `收集星星 ${ev.gemsTaken}/${ev.total}`, 1200);
      } else if (ev.type === 'fall') {
        lastEvent = 'fall';
        const hole = levelSpec.holes[ev.hole];
        if (hole) {
          spawnSparks(hole.x, hole.y, 9, ['#fca5a5', '#ef4444', '#ffffff'], 0.85);
          pushPopup(hole.x, hole.y - hole.r - 12, '掉坑 -1♥', '#b91c1c');
        }
        trail.length = 0;
        addShake(5.5, 320);
        sfx.play('fail');
        hapticCue('fail');
        pulseClass(heartsEl, 'is-bumped');
        chrome.toast(ev.hearts > 0 ? `掉进深坑！还剩 ${ev.hearts} 次机会` : '生命耗尽，再来一次吧', 1500);
      } else if (ev.type === 'win') {
        lastEvent = 'win';
        const goal = levelSpec.goal;
        spawnSparks(goal.x, goal.y, 38, [theme.goal, '#fde047', '#38bdf8', '#f472b6', '#ffffff'], 1.75, 'rect');
        pushPopup(goal.x, goal.y - 30, '过关！', '#15803d', 1100);
        finishRound('won');
      } else if (ev.type === 'lost') {
        lastEvent = 'lost';
        finishRound('lost');
      } else if (ev.type === 'tilt') {
        // Continuous input stream — intentionally not surfaced through lastEvent.
      }
    }
  }

  function applyKeyboardTilt(): void {
    if (dragging || state.status !== 'playing') return;
    let kx = 0;
    let ky = 0;
    if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) kx -= 1;
    if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) kx += 1;
    if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) ky -= 1;
    if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) ky += 1;
    if (kx !== 0 || ky !== 0) {
      keyboardActive = true;
      setTipVisible(false);
      setTilt(kx, ky);
    } else if (keyboardActive) {
      keyboardActive = false;
      setTilt(0, 0);
    }
  }

  function stepSim(dtMs: number): void {
    const dt = dtMs / 1000;
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i] as Popup;
      p.life += dtMs;
      if (p.life >= p.max) popups.splice(i, 1);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i] as Spark;
      s.life += dtMs;
      if (s.life >= s.max) {
        sparks.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 250 * dt;
      s.vx *= Math.max(0, 1 - 1.1 * dt);
    }
    if (shakeMs > 0) shakeMs = Math.max(0, shakeMs - dtMs);
    for (let i = trail.length - 1; i >= 0; i--) {
      const t = trail[i] as TrailPoint;
      t.age += dtMs;
      if (t.age > 320) trail.splice(i, 1);
    }

    if (state.status === 'playing') {
      applyKeyboardTilt();
      const res = tickPhysicsBalance(state, dtMs);
      if (res.state !== state) {
        state = res.state;
        if (res.events.length > 0) handleEvents(res.events);
      }
      if (state.status === 'playing' || state.status === 'won') {
        const b = state.ball;
        const last = trail[trail.length - 1];
        if (!last || Math.hypot(b.x - last.x, b.y - last.y) > 2.4) {
          trail.push({ x: b.x, y: b.y, age: 0 });
          if (trail.length > 18) trail.shift();
        }
      }
    }
    updateHud();
    syncDataset();
  }

  // ---------- canvas drawing (logical world 360 × 520) ----------

  function rrPath(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + rad, y);
    c.arcTo(x + w, y, x + w, y + h, rad);
    c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad);
    c.arcTo(x, y, x + w, y, rad);
    c.closePath();
  }

  function gearPath(c: CanvasRenderingContext2D, x: number, y: number, rOuter: number, rInner: number, teeth: number, rot: number): void {
    const step = TAU / teeth;
    c.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a = rot + i * step;
      const seq: ReadonlyArray<readonly [number, number]> = [
        [rInner, a],
        [rOuter, a + step * 0.12],
        [rOuter, a + step * 0.38],
        [rInner, a + step * 0.5],
        [rInner, a + step * 0.72],
        [rInner, a + step],
      ];
      for (let j = 0; j < seq.length; j++) {
        if (i > 0 && j === seq.length - 1) continue;
        const [rad, ang] = seq[j] as readonly [number, number];
        const px = x + Math.cos(ang) * rad;
        const py = y + Math.sin(ang) * rad;
        if (i === 0 && j === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
    }
    c.closePath();
  }

  function starPath(c: CanvasRenderingContext2D, x: number, y: number, outer: number, inner: number, rot: number): void {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? outer : inner;
      const ang = rot - Math.PI / 2 + (i * Math.PI) / 5;
      const px = x + Math.cos(ang) * rad;
      const py = y + Math.sin(ang) * rad;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
  }

  function drawStar(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    outer: number,
    rot: number,
    fill: string | CanvasGradient | null,
    stroke?: string,
    lineWidth = 1.6,
  ): void {
    starPath(c, x, y, outer, outer * 0.46, rot);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = lineWidth;
      c.lineJoin = 'round';
      c.stroke();
    }
  }

  function drawBanner(c: CanvasRenderingContext2D): void {
    const idx = Math.max(0, BALANCE_LEVEL_IDS.indexOf(cfg.level));
    c.save();
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.font = `800 10.5px ${FONT}`;
    c.fillStyle = palette.textDim;
    c.fillText(`第 ${String(idx + 1).padStart(2, '0')} 关 · ${controlSpec.name}模式`, 24, 24);
    c.font = `900 18px ${FONT}`;
    c.fillStyle = palette.text;
    c.fillText(levelSpec.name, 24, 44);

    // Star slot indicators on the right.
    for (let i = 0; i < state.gems.length; i++) {
      const gx = 286 + i * 22;
      const gy = 34;
      const taken = state.gems[i]?.taken === true;
      if (taken) {
        drawStar(c, gx, gy, 8.5, -Math.PI / 2, theme.gem, '#ffffff', 1.6);
      } else {
        drawStar(c, gx, gy, 8.5, -Math.PI / 2, null, palette.textDim, 1.7);
      }
    }
    c.restore();
  }

  function drawMotif(c: CanvasRenderingContext2D, t: number): void {
    if (theme.motif === 'garden') {
      c.fillStyle = 'rgba(47,111,74,0.08)';
      const dots: ReadonlyArray<readonly [number, number, number]> = [
        [40, 104, 18],
        [318, 136, 12],
        [56, 296, 24],
        [312, 382, 16],
        [88, 456, 13],
        [250, 98, 10],
        [304, 264, 9],
        [180, 448, 20],
      ];
      for (const [x, y, r] of dots) {
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.fill();
      }
      c.strokeStyle = 'rgba(47,111,74,0.11)';
      c.lineWidth = 2.2;
      for (let i = 0; i < 5; i++) {
        const x = 34 + i * 74;
        c.beginPath();
        c.arc(x, 528, 50, Math.PI * 1.04, Math.PI * 1.96);
        c.stroke();
      }
    } else if (theme.motif === 'workshop') {
      c.strokeStyle = 'rgba(146,84,18,0.065)';
      c.lineWidth = 1;
      for (let x = 8; x <= 352; x += 32) {
        c.beginPath();
        c.moveTo(x, 62);
        c.lineTo(x, 514);
        c.stroke();
      }
      for (let y = 78; y <= 514; y += 32) {
        c.beginPath();
        c.moveTo(8, y);
        c.lineTo(352, y);
        c.stroke();
      }
      gearPath(c, 180, 286, 152, 130, 20, t * 0.00008);
      c.fillStyle = 'rgba(180,83,9,0.065)';
      c.fill();
      c.strokeStyle = 'rgba(180,83,9,0.08)';
      c.lineWidth = 2;
      c.stroke();
      c.beginPath();
      c.arc(180, 286, 82, 0, TAU);
      c.stroke();
    } else {
      // Faint starfield + soft cloud bands.
      c.strokeStyle = 'rgba(79,70,229,0.16)';
      c.lineWidth = 1.6;
      c.lineCap = 'round';
      const stars: ReadonlyArray<readonly [number, number, number]> = [
        [46, 104, 4],
        [128, 92, 3],
        [300, 110, 4],
        [322, 180, 3],
        [42, 250, 3],
        [318, 342, 4],
        [70, 410, 3],
        [286, 458, 3],
        [150, 130, 3],
      ];
      for (const [x, y, r] of stars) {
        c.beginPath();
        c.moveTo(x - r, y);
        c.lineTo(x + r, y);
        c.moveTo(x, y - r);
        c.lineTo(x, y + r);
        c.stroke();
      }
      c.fillStyle = 'rgba(99,102,241,0.07)';
      const clouds: ReadonlyArray<readonly [number, number, number, number]> = [
        [66, 458, 56, 18],
        [286, 156, 48, 15],
        [250, 470, 62, 18],
      ];
      for (const [x, y, rx, ry] of clouds) {
        c.beginPath();
        c.ellipse(x, y, rx, ry, 0, 0, TAU);
        c.fill();
        c.beginPath();
        c.ellipse(x + rx * 0.55, y - 2, rx * 0.5, ry * 0.75, 0, 0, TAU);
        c.fill();
      }
    }
  }

  function drawPanel(c: CanvasRenderingContext2D, t: number): void {
    rrPath(c, 8, 62, 344, 452, 26);
    const pg = c.createLinearGradient(0, 62, 0, 514);
    pg.addColorStop(0, theme.panelA);
    pg.addColorStop(1, theme.panelB);
    c.fillStyle = pg;
    c.fill();
    c.save();
    rrPath(c, 8, 62, 344, 452, 26);
    c.clip();
    drawMotif(c, t);
    c.restore();

    rrPath(c, 8, 62, 344, 452, 26);
    c.lineWidth = 1.6;
    c.strokeStyle = theme.border;
    c.stroke();

    // Top bevel highlight.
    c.save();
    c.globalAlpha = 0.65;
    c.strokeStyle = 'rgba(255,255,255,0.9)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(34, 67);
    c.lineTo(326, 67);
    c.stroke();
    c.restore();

    // Playfield wall outline aligned with physics bounds.
    const bw = BALANCE_BOUNDS.right - BALANCE_BOUNDS.left;
    const bh = BALANCE_BOUNDS.bottom - BALANCE_BOUNDS.top;
    c.save();
    c.globalAlpha = 0.55;
    rrPath(c, BALANCE_BOUNDS.left, BALANCE_BOUNDS.top, bw, bh, 12);
    c.lineWidth = 5;
    c.strokeStyle = theme.wall;
    c.stroke();
    c.globalAlpha = 0.7;
    rrPath(c, BALANCE_BOUNDS.left + 2, BALANCE_BOUNDS.top + 2, bw - 4, bh - 4, 10);
    c.lineWidth = 1.2;
    c.strokeStyle = 'rgba(255,255,255,0.75)';
    c.stroke();
    c.restore();

    // Bottom apron dots.
    c.save();
    c.globalAlpha = 0.5;
    c.fillStyle = theme.apron;
    for (let x = 44; x <= 316; x += 26) {
      c.beginPath();
      c.arc(x, 500, 1.5, 0, TAU);
      c.fill();
    }
    c.restore();
  }

  function drawHoles(c: CanvasRenderingContext2D, t: number): void {
    for (let i = 0; i < levelSpec.holes.length; i++) {
      const h = levelSpec.holes[i] as { x: number; y: number; r: number };
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.004 + i * 1.7);
      const halo = c.createRadialGradient(h.x, h.y, h.r * 0.55, h.x, h.y, h.r + 11);
      halo.addColorStop(0, theme.holeGlow);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = halo;
      c.beginPath();
      c.arc(h.x, h.y, h.r + 11, 0, TAU);
      c.fill();

      c.fillStyle = theme.holeRim;
      c.beginPath();
      c.arc(h.x, h.y, h.r, 0, TAU);
      c.fill();

      const coreR = Math.max(1, h.r - 4);
      const cg = c.createRadialGradient(h.x - coreR * 0.25, h.y - coreR * 0.3, 1, h.x, h.y, coreR);
      cg.addColorStop(0, theme.holeRim);
      cg.addColorStop(0.45, theme.holeCore);
      cg.addColorStop(1, '#000000');
      c.fillStyle = cg;
      c.beginPath();
      c.arc(h.x, h.y, coreR, 0, TAU);
      c.fill();

      // Top rim highlight.
      c.save();
      c.strokeStyle = 'rgba(255,255,255,0.22)';
      c.lineWidth = 1.6;
      c.lineCap = 'round';
      c.beginPath();
      c.arc(h.x, h.y, h.r - 1.5, -2.5, -1.25);
      c.stroke();
      c.restore();

      // Swirling inner arcs.
      c.save();
      c.translate(h.x, h.y);
      c.rotate(t * 0.0008 + i * 1.3);
      c.strokeStyle = 'rgba(255,255,255,0.16)';
      c.lineWidth = 1.6;
      c.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        c.arc(0, 0, coreR * 0.46, (k * TAU) / 3, (k * TAU) / 3 + 0.9);
        c.stroke();
      }
      c.strokeStyle = 'rgba(255,255,255,0.10)';
      c.beginPath();
      c.arc(0, 0, coreR * 0.74, 0.4, 2.1);
      c.stroke();
      c.restore();

      // Animated danger dashes.
      c.save();
      c.setLineDash([3, 5]);
      c.lineDashOffset = -t * 0.006;
      c.strokeStyle = `rgba(220,38,38,${(0.3 + 0.25 * pulse).toFixed(3)})`;
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(h.x, h.y, h.r + 2.5, 0, TAU);
      c.stroke();
      c.restore();
    }
  }

  function drawPegs(c: CanvasRenderingContext2D, t: number): void {
    for (let i = 0; i < levelSpec.pegs.length; i++) {
      const p = levelSpec.pegs[i] as { x: number; y: number; r: number };
      c.save();
      c.fillStyle = 'rgba(15,23,42,0.14)';
      c.beginPath();
      c.ellipse(p.x + 2, p.y + 5, p.r * 0.92, p.r * 0.8, 0, 0, TAU);
      c.fill();

      if (theme.motif === 'workshop') {
        const depth = Math.max(4, p.r * 0.17);
        const teeth = Math.max(8, Math.round(p.r / 3.4));
        const rot = t * 0.00032 * (i % 2 === 0 ? 1 : -1) + i * 0.4;
        gearPath(c, p.x, p.y, p.r, p.r - depth, teeth, rot);
        const gg = c.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.35, p.r * 0.1, p.x, p.y, p.r * 1.05);
        gg.addColorStop(0, theme.pegA);
        gg.addColorStop(0.6, theme.pegB);
        gg.addColorStop(1, theme.pegEdge);
        c.fillStyle = gg;
        c.fill();
        c.lineWidth = 2;
        c.lineJoin = 'round';
        c.strokeStyle = theme.pegEdge;
        c.stroke();

        c.beginPath();
        c.arc(p.x, p.y, p.r * 0.42, 0, TAU);
        c.fillStyle = theme.panelA;
        c.fill();
        c.lineWidth = 1.5;
        c.strokeStyle = 'rgba(120,60,10,0.35)';
        c.stroke();
        c.beginPath();
        c.arc(p.x, p.y, p.r * 0.17, 0, TAU);
        c.fillStyle = theme.pegEdge;
        c.fill();
        for (let k = 0; k < 3; k++) {
          const a = rot * 0.6 + (k * TAU) / 3;
          c.beginPath();
          c.arc(p.x + Math.cos(a) * p.r * 0.29, p.y + Math.sin(a) * p.r * 0.29, Math.max(1.1, p.r * 0.05), 0, TAU);
          c.fillStyle = 'rgba(124,61,8,0.55)';
          c.fill();
        }
      } else {
        const rg = c.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.42, p.r * 0.1, p.x, p.y, p.r);
        rg.addColorStop(0, theme.pegA);
        rg.addColorStop(0.55, theme.pegB);
        rg.addColorStop(1, theme.pegEdge);
        c.fillStyle = rg;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, TAU);
        c.fill();
        c.lineWidth = 2;
        c.strokeStyle = theme.pegEdge;
        c.stroke();

        if (theme.motif === 'garden') {
          c.strokeStyle = 'rgba(255,255,255,0.34)';
          c.lineWidth = Math.max(1.5, p.r * 0.06);
          c.beginPath();
          c.arc(p.x, p.y, p.r * 0.64, 0, TAU);
          c.stroke();
          c.strokeStyle = 'rgba(255,255,255,0.7)';
          c.lineWidth = Math.max(2, p.r * 0.11);
          c.lineCap = 'round';
          c.beginPath();
          c.arc(p.x, p.y, p.r * 0.76, -2.55, -1.55);
          c.stroke();

          const pr = Math.max(3, p.r * 0.15);
          for (let k = 0; k < 5; k++) {
            const a = -Math.PI / 2 + (k * TAU) / 5 + (i % 2 === 0 ? 0 : 0.32);
            c.fillStyle = 'rgba(255,255,255,0.84)';
            c.beginPath();
            c.ellipse(
              p.x + Math.cos(a) * pr * 1.15,
              p.y + Math.sin(a) * pr * 1.15,
              pr * 0.85,
              pr * 0.55,
              a,
              0,
              TAU,
            );
            c.fill();
          }
          c.fillStyle = '#fbbf24';
          c.beginPath();
          c.arc(p.x, p.y, pr * 0.62, 0, TAU);
          c.fill();
        } else {
          // Sky level: orbiting dashed halo + central star.
          c.save();
          c.strokeStyle = 'rgba(255,255,255,0.55)';
          c.lineWidth = 1.5;
          c.setLineDash([3, 4]);
          c.lineDashOffset = t * 0.005 * (i % 2 === 0 ? 1 : -1);
          c.beginPath();
          c.arc(p.x, p.y, p.r + 5, 0, TAU);
          c.stroke();
          c.restore();

          c.fillStyle = 'rgba(255,255,255,0.28)';
          c.beginPath();
          c.arc(p.x - p.r * 0.28, p.y - p.r * 0.3, p.r * 0.3, 0, TAU);
          c.fill();
          drawStar(c, p.x, p.y, p.r * 0.32, t * 0.001 + i, 'rgba(255,255,255,0.85)');
        }
      }
      c.restore();
    }
  }

  function drawGoal(c: CanvasRenderingContext2D, t: number): void {
    const g = levelSpec.goal;
    const pulse = 0.5 + 0.5 * Math.sin(t / 280);

    c.save();
    c.globalAlpha = 0.18 + 0.1 * pulse;
    c.fillStyle = theme.goal;
    c.beginPath();
    c.arc(g.x, g.y, g.r + 15 + pulse * 4, 0, TAU);
    c.fill();
    c.restore();

    c.save();
    c.strokeStyle = theme.goal;
    c.globalAlpha = 0.55;
    c.lineWidth = 2;
    c.setLineDash([5, 6]);
    c.lineDashOffset = -t * 0.01;
    c.beginPath();
    c.arc(g.x, g.y, g.r + 7, 0, TAU);
    c.stroke();
    c.restore();

    const dg = c.createRadialGradient(g.x - g.r * 0.3, g.y - g.r * 0.35, g.r * 0.1, g.x, g.y, g.r);
    dg.addColorStop(0, '#ffffff');
    dg.addColorStop(0.7, theme.goalSoft);
    dg.addColorStop(1, theme.goalSoft);
    c.fillStyle = dg;
    c.beginPath();
    c.arc(g.x, g.y, g.r, 0, TAU);
    c.fill();
    c.lineWidth = 3.5;
    c.strokeStyle = theme.goal;
    c.beginPath();
    c.arc(g.x, g.y, g.r - 1, 0, TAU);
    c.stroke();
    c.lineWidth = 1.4;
    c.strokeStyle = 'rgba(0,0,0,0.12)';
    c.beginPath();
    c.arc(g.x, g.y, g.r - 5, 0, TAU);
    c.stroke();

    // Flag emblem.
    c.save();
    c.translate(g.x - 2, g.y + 11);
    c.strokeStyle = '#334155';
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -22);
    c.stroke();
    c.fillStyle = theme.goal;
    c.beginPath();
    c.moveTo(0, -22);
    c.lineTo(13, -17);
    c.lineTo(0, -12);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.75)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, -21);
    c.lineTo(10, -17.3);
    c.stroke();
    c.fillStyle = '#334155';
    c.beginPath();
    c.ellipse(0, 1, 7, 2.5, 0, 0, TAU);
    c.fill();
    c.restore();
  }

  function drawGems(c: CanvasRenderingContext2D, t: number): void {
    for (let i = 0; i < state.gems.length; i++) {
      const gem = state.gems[i];
      if (!gem) continue;
      if (gem.taken) {
        c.save();
        c.globalAlpha = 0.26;
        c.strokeStyle = theme.gem;
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(gem.x, gem.y, gem.r * 0.68, 0, TAU);
        c.stroke();
        c.restore();
        continue;
      }
      const bob = Math.sin(t * 0.004 + i * 1.4) * 2.2;
      const x = gem.x;
      const y = gem.y + bob;
      const spin = t * 0.0012 * (i % 2 === 0 ? 1 : -1);
      c.save();
      c.globalAlpha = 0.22 + 0.08 * Math.sin(t * 0.006 + i);
      c.fillStyle = theme.gem;
      c.beginPath();
      c.arc(x, y, gem.r * 2.1, 0, TAU);
      c.fill();
      c.restore();

      const sg = c.createRadialGradient(x - gem.r * 0.35, y - gem.r * 0.4, 1, x, y, gem.r * 1.6);
      sg.addColorStop(0, '#ffffff');
      sg.addColorStop(0.35, theme.gemSoft);
      sg.addColorStop(1, theme.gem);
      drawStar(c, x, y, gem.r * 1.58, spin, sg, '#ffffff', 1.6);

      c.save();
      c.globalAlpha = 0.8;
      c.strokeStyle = '#ffffff';
      c.lineWidth = 1.4;
      c.lineCap = 'round';
      const sx = x + gem.r * 1.02;
      const sy = y - gem.r * 1.02;
      c.beginPath();
      c.moveTo(sx - 3, sy);
      c.lineTo(sx + 3, sy);
      c.moveTo(sx, sy - 3);
      c.lineTo(sx, sy + 3);
      c.stroke();
      c.restore();
    }
  }

  function drawTrail(c: CanvasRenderingContext2D): void {
    for (const tp of trail) {
      const k = 1 - tp.age / 320;
      if (k <= 0) continue;
      c.save();
      c.globalAlpha = k * 0.26;
      c.fillStyle = '#fb923c';
      c.beginPath();
      c.arc(tp.x, tp.y, BALANCE_BALL_R * (0.35 + 0.55 * k), 0, TAU);
      c.fill();
      c.restore();
    }
  }

  function drawBall(c: CanvasRenderingContext2D): void {
    const b = state.ball;
    const r = BALANCE_BALL_R;
    c.save();
    c.globalAlpha = 0.22;
    c.fillStyle = '#0f172a';
    c.beginPath();
    c.ellipse(b.x + 3, b.y + 5, r * 0.95, r * 0.8, 0, 0, TAU);
    c.fill();
    c.restore();

    const rg = c.createRadialGradient(b.x - r * 0.38, b.y - r * 0.42, r * 0.08, b.x, b.y, r * 1.05);
    rg.addColorStop(0, '#fff7ed');
    rg.addColorStop(0.28, '#fdba74');
    rg.addColorStop(0.62, '#f97316');
    rg.addColorStop(1, '#9a3412');
    c.fillStyle = rg;
    c.beginPath();
    c.arc(b.x, b.y, r, 0, TAU);
    c.fill();
    c.lineWidth = 1.8;
    c.strokeStyle = '#7c2d12';
    c.beginPath();
    c.arc(b.x, b.y, r - 0.6, 0, TAU);
    c.stroke();

    c.save();
    c.beginPath();
    c.arc(b.x, b.y, r - 1.2, 0, TAU);
    c.clip();
    c.strokeStyle = 'rgba(255,255,255,0.45)';
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(b.x + r * 0.8, b.y + r * 0.9, r * 1.25, Math.PI * 1.05, Math.PI * 1.55);
    c.stroke();
    c.strokeStyle = 'rgba(124,45,18,0.25)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(b.x - r * 0.15, b.y - r * 0.1, r * 0.72, 0.2, 1.5);
    c.stroke();
    c.restore();

    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.beginPath();
    c.ellipse(b.x - r * 0.36, b.y - r * 0.38, r * 0.24, r * 0.16, -0.6, 0, TAU);
    c.fill();
  }

  function drawControlOverlay(c: CanvasRenderingContext2D): void {
    const mag = Math.hypot(state.tilt.x, state.tilt.y);
    if (mag > 0.08 && state.status === 'playing') {
      const b = state.ball;
      const ux = state.tilt.x / mag;
      const uy = state.tilt.y / mag;
      const startX = b.x + ux * (BALANCE_BALL_R + 5);
      const startY = b.y + uy * (BALANCE_BALL_R + 5);
      const len = 24 + 18 * Math.min(1, mag);
      const tipX = startX + ux * len;
      const tipY = startY + uy * len;
      c.save();
      c.strokeStyle = theme.goal;
      c.globalAlpha = 0.78;
      c.lineWidth = 3;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(startX, startY);
      c.lineTo(tipX, tipY);
      c.stroke();
      c.beginPath();
      c.moveTo(tipX + ux * 7, tipY + uy * 7);
      c.lineTo(tipX - uy * 5, tipY + ux * 5);
      c.lineTo(tipX + uy * 5, tipY - ux * 5);
      c.closePath();
      c.fillStyle = theme.goal;
      c.fill();
      c.restore();
    }

    if (dragging && state.status === 'playing') {
      const cx = clamp(dragOrigin.x, 42, W - 42);
      const cy = clamp(dragOrigin.y, 112, H - 42);
      const kx = clamp(state.tilt.x, -1, 1) * 30;
      const ky = clamp(state.tilt.y, -1, 1) * 30;
      c.save();
      c.globalAlpha = 0.86;
      c.fillStyle = 'rgba(255,255,255,0.42)';
      c.strokeStyle = 'rgba(15,23,42,0.22)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(cx, cy, 32, 0, TAU);
      c.fill();
      c.stroke();
      c.beginPath();
      c.arc(cx + kx, cy + ky, 11, 0, TAU);
      c.fillStyle = theme.goal;
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.85)';
      c.stroke();
      c.restore();
    }
  }

  function drawEffects(c: CanvasRenderingContext2D): void {
    for (const s of sparks) {
      const k = Math.max(0, 1 - s.life / s.max);
      c.save();
      c.globalAlpha = k;
      c.fillStyle = s.color;
      if (s.shape === 'rect') {
        c.translate(s.x, s.y);
        c.rotate(s.life * 0.012);
        c.fillRect(-s.size, -s.size * 0.6, s.size * 2, s.size * 1.2);
      } else {
        c.beginPath();
        c.arc(s.x, s.y, s.size * k + 0.6, 0, TAU);
        c.fill();
      }
      c.restore();
    }
    for (const p of popups) {
      const k = p.life / p.max;
      c.save();
      c.globalAlpha = Math.max(0, 1 - k * k);
      c.font = `900 15px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 3.2;
      c.strokeStyle = 'rgba(255,255,255,0.88)';
      c.strokeText(p.text, p.x, p.y - k * 26);
      c.fillStyle = p.color;
      c.fillText(p.text, p.x, p.y - k * 26);
      c.restore();
    }
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = palette.bg;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.restore();

    const t = state.timeMs;
    let sx = 0;
    let sy = 0;
    if (shakeMs > 0 && shakeMax > 0) {
      const k = shakeMs / shakeMax;
      sx = Math.sin(t * 0.19 + 1.3) * shakeAmp * k;
      sy = Math.cos(t * 0.23) * shakeAmp * k * 0.8;
    }

    c.save();
    c.translate(sx, sy);

    const bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, palette.bgGlow);
    bg.addColorStop(0.62, palette.bg);
    bg.addColorStop(1, palette.bg);
    c.fillStyle = bg;
    c.fillRect(-10, -10, W + 20, H + 20);

    c.save();
    c.globalAlpha = 0.55;
    c.strokeStyle = palette.surface3;
    c.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(334, 26, 44 + i * 24, 0, TAU);
      c.stroke();
    }
    c.restore();

    drawBanner(c);
    drawPanel(c, t);
    drawHoles(c, t);
    drawPegs(c, t);
    drawGoal(c, t);
    drawGems(c, t);
    drawTrail(c);
    drawBall(c);
    drawControlOverlay(c);
    drawEffects(c);

    c.restore();
  }

  // ---------- input ----------

  function logicalFromEvent(e: PointerEvent): { x: number; y: number } {
    const rect = stageEl.getBoundingClientRect();
    return view.clientToLogical(e.clientX, e.clientY, rect);
  }

  function updateDrag(e: PointerEvent): void {
    if (!dragging || dragPointerId !== e.pointerId || state.status !== 'playing') return;
    const p = logicalFromEvent(e);
    const dx = (p.x - dragOrigin.x) / 70;
    const dy = (p.y - dragOrigin.y) / 70;
    setTilt(dx, dy);
  }

  stageEl.addEventListener('pointerdown', (e) => {
    if (state.status !== 'playing' || dialog.isOpen) return;
    e.preventDefault();
    sfx.unlock();
    const p = logicalFromEvent(e);
    dragging = true;
    dragPointerId = e.pointerId;
    dragOrigin.x = p.x;
    dragOrigin.y = p.y;
    keyboardActive = false;
    keys.clear();
    setTipVisible(false);
    try {
      stageEl.setPointerCapture(e.pointerId);
    } catch {
      /* best effort */
    }
    setTilt(0, 0);
  });
  stageEl.addEventListener('pointermove', (e) => updateDrag(e));
  function finishDrag(e: PointerEvent): void {
    if (!dragging || dragPointerId !== e.pointerId) return;
    dragging = false;
    dragPointerId = null;
    try {
      if (stageEl.hasPointerCapture(e.pointerId)) stageEl.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (state.status === 'playing') setTilt(0, 0);
  }
  stageEl.addEventListener('pointerup', finishDrag);
  stageEl.addEventListener('pointercancel', finishDrag);
  stageEl.addEventListener('lostpointercapture', (e) => {
    if (dragging && dragPointerId === e.pointerId) {
      dragging = false;
      dragPointerId = null;
      if (state.status === 'playing') setTilt(0, 0);
    }
  });
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());

  const CONTROL_KEYS = new Set([
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
    'a',
    'd',
    'w',
    's',
    'A',
    'D',
    'W',
    'S',
  ]);

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'r' || e.key === 'R') {
      if (!e.repeat) newGame();
      return;
    }
    if (!CONTROL_KEYS.has(e.key)) return;
    if (dialog.isOpen || state.status !== 'playing') return;
    e.preventDefault();
    keys.add(e.key);
  });

  window.addEventListener('keyup', (e) => {
    if (CONTROL_KEYS.has(e.key)) keys.delete(e.key);
  });

  window.addEventListener('blur', () => {
    releaseControls();
  });

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });

  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- lifecycle ----------

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    popups.length = 0;
    sparks.length = 0;
    trail.length = 0;
    keys.clear();
    keyboardActive = false;
    dragging = false;
    dragPointerId = null;
    shakeMs = 0;
    state = createStatePhysicsBalance(newSeed(), cfg);
    lastHud = '';
    lastEvent = 'ready';
    setTipVisible(true);
    updateHud();
    syncDataset();
    draw();
    chrome.toast(`${levelSpec.name} · ${controlSpec.name} · ${controlSpec.hint}`, 1900);
  }

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => draw(),
      onError: (error) => console.error('[physics-balance] loop error', error),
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
  newGame();
  loop.start();
  bindVisibilityPause(loop);
}