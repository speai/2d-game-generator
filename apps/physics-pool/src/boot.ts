import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { VirtualStage } from '@games/render/virtual-stage';
import {
  bindAimDrag,
  createAimStepper,
  drawDottedPath,
  drawPowerArc,
  type AimStepper,
  type AimVector,
} from '@games/aim';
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
  POOL_H,
  POOL_POCKETS,
  POOL_POCKET_R,
  POOL_R,
  POOL_W,
  aimPool,
  createStatePool,
  cueBall,
  dispatchPool,
  normalizeConfigPool,
  type ConfigPool,
  type PoolAssist,
  type PoolBalls,
  type PoolEvent,
  type StatePool,
} from '@games/kernel-pool';

export interface GamePoolOptions {
  balls?: PoolBalls;
  assist?: PoolAssist;
}

export interface BootPoolConfig {
  brand: BrandConfig;
  game?: GamePoolOptions;
}

const BALLS_LABEL: Record<PoolBalls, string> = { 6: '6 球轻松局', 10: '10 球标准局' };
const ASSIST_LABEL: Record<PoolAssist, string> = { on: '辅助瞄准线开启', off: '辅助瞄准线关闭' };
const MAX_DRAG = 130;
const MIN_POWER = 0.05;

interface Palette {
  bg: string;
  surface: string;
  surface2: string;
  text: string;
  textDim: string;
  accent: string;
  accentStrong: string;
  accentInk: string;
  felt: string;
  felt2: string;
  cushion: string;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function bootPool({ brand, game }: BootPoolConfig): void {
  const cfg: ConfigPool = normalizeConfigPool(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `pool:best:${cfg.balls}:${cfg.assist}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#aim-tip');
  const scoreEl = $('#score');
  const pottedEl = $('#potted');
  const shotsEl = $('#shots');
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
    logicalWidth: POOL_W,
    logicalHeight: POOL_H,
    mode: 'contain',
    safeInset: { top: 4, right: 4, bottom: 4, left: 4 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StatePool = createStatePool(newSeed(), cfg);
  let endTimer: number | undefined;
  let roundToken = 0;
  let roundEnded = false;
  let palette: Palette;
  let lastHud = '';
  let tipVisible = true;
  let pointerAim: AimVector | null = null;
  let keyboardAim = false;
  const stepper: AimStepper = createAimStepper({ dirX: 0.94, dirY: -0.34, power: 0.74 });
  const popups: Popup[] = [];

  function readPalette(): Palette {
    const cs = getComputedStyle(stageEl);
    const get = (name: string, fallback: string): string => cs.getPropertyValue(name).trim() || fallback;
    return {
      bg: get('--bg', '#070b18'),
      surface: get('--surface', '#0f1626'),
      surface2: get('--surface-2', '#16213a'),
      text: get('--text', '#eef2ff'),
      textDim: get('--text-dim', '#9aa7c7'),
      accent: get('--accent', '#38bdf8'),
      accentStrong: get('--accent-strong', '#0ea5e9'),
      accentInk: get('--accent-ink', '#04121f'),
      felt: get('--pool-felt', '#0f766e'),
      felt2: get('--pool-felt-2', '#0b5f59'),
      cushion: get('--pool-cushion', '#0a3f3b'),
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

  function updateHud(): void {
    const sig = `${state.score}:${state.potted}:${state.shots}:${state.status}`;
    if (sig !== lastHud) {
      lastHud = sig;
      setText(scoreEl, String(state.score));
      setText(pottedEl, `${state.potted}/${cfg.balls}`);
      setText(shotsEl, String(state.shots));
    }
    setText(bestEl, String(best));
    stageEl.dataset.balls = String(cfg.balls);
    stageEl.dataset.assist = cfg.assist;
    stageEl.dataset.status = state.status;
    stageEl.dataset.potted = String(state.potted);
    stageEl.dataset.shots = String(state.shots);
    stageEl.dataset.score = String(state.score);
  }

  function setTipVisible(show: boolean): void {
    if (show === tipVisible) return;
    tipVisible = show;
    tipEl.classList.toggle('is-hidden', !show);
  }

  function pushPopup(x: number, y: number, text: string, color: string): void {
    popups.push({ x: clamp(x, 40, POOL_W - 40), y: clamp(y, 20, POOL_H - 24), text, life: 0, max: 800, color });
  }

  function recordBest(): void {
    if (state.score > best) {
      best = state.score;
      store.save(bestSlot, best);
    }
  }

  // ---------- events / flow ----------

  function handleEvents(events: PoolEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'shoot') {
        sfx.play('hit');
        hapticCue('tap');
        setTipVisible(false);
      } else if (ev.type === 'pocketed') {
        recordBest();
        if (ev.scratch) {
          sfx.play('warn');
          hapticCue('fail');
          pushPopup(ev.x, ev.y - 12, '白球落袋 -5', palette.textDim);
        } else {
          sfx.play('match');
          hapticCue('success');
          pushPopup(ev.x, ev.y - 12, `+${ev.points}`, '#fde68a');
        }
        pulseClass(scoreEl, 'is-bumped');
      } else if (ev.type === 'settled') {
        recordBest();
        if (ev.scratch) {
          chrome.toast('犯规：白球落袋 -5，已重新摆球', 1100);
        } else if (ev.potted > 0) {
          const extra = ev.bonus > 0 ? ` · 单杆 ${ev.potted} 球额外 +${ev.bonus}` : '';
          chrome.toast(`进球！${ev.potted > 1 ? `连进 ${ev.potted} 球` : `连击 x${ev.streak}`}${extra}`, 1000);
          if (ev.streak >= 2) pulseClass(pottedEl, 'is-bumped');
        }
        pointerAim = null;
        keyboardAim = false;
        updateHud();
      } else if (ev.type === 'won') {
        handleWon();
      }
    }
    updateHud();
  }

  function handleWon(): void {
    if (roundEnded) return;
    roundEnded = true;
    recordBest();
    const record = state.score > bestAtStart && state.score > 0;
    sfx.play('win', { delay: 0.12 });
    if (record) sfx.play('record', { delay: 0.42 });
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, 'TABLE CLEARED');
      setText(modalTitle, '清台成功！');
      setText(
        modalText,
        `${cfg.balls} 球全清 · 共 ${state.shots} 杆 · 最高连击 x${state.bestStreak}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(state.score));
      setText(modalBest, String(best));
      dialog.open();
    }, 520);
  }

  function stepSim(dtMs: number): void {
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i] as Popup;
      p.life += dtMs;
      if (p.life >= p.max) popups.splice(i, 1);
    }
    if (state.status === 'moving') {
      const res = dispatchPool(state, { type: 'tick', ms: dtMs });
      state = res.state;
      if (res.events.length > 0) handleEvents(res.events);
    }
    updateHud();
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    popups.length = 0;
    pointerAim = null;
    keyboardAim = false;
    bestAtStart = best;
    state = createStatePool(newSeed(), cfg);
    stepper.aim = { ...stepper.aim, dirX: 0.94, dirY: -0.34, power: 0.74, angle: Math.atan2(-0.34, 0.94) };
    lastHud = '';
    setTipVisible(true);
    updateHud();
    draw();
    chrome.toast(`${BALLS_LABEL[cfg.balls]} · ${ASSIST_LABEL[cfg.assist]}`, 1600);
  }

  function shoot(aim: AimVector): void {
    if (state.status !== 'aiming') return;
    if (aim.power < MIN_POWER || (aim.dirX === 0 && aim.dirY === 0)) {
      chrome.toast('把白球往后拖远一点再松手', 900);
      return;
    }
    const res = dispatchPool(state, { type: 'shoot', dirX: aim.dirX, dirY: aim.dirY, power: aim.power });
    if (res.events.length === 0) return;
    state = res.state;
    keyboardAim = false;
    pointerAim = null;
    handleEvents(res.events);
  }

  // ---------- canvas drawing ----------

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

  function drawTable(): void {
    const c = ctx as CanvasRenderingContext2D;
    // Cushion frame.
    const frame = c.createLinearGradient(0, 0, 0, POOL_H);
    frame.addColorStop(0, palette.cushion);
    frame.addColorStop(1, '#061f1d');
    rr(0, 0, POOL_W, POOL_H, 16);
    c.fillStyle = frame;
    c.fill();

    // Felt bed.
    const felt = c.createRadialGradient(POOL_W / 2, POOL_H / 2, 20, POOL_W / 2, POOL_H / 2, POOL_W * 0.6);
    felt.addColorStop(0, palette.felt);
    felt.addColorStop(1, palette.felt2);
    rr(7, 7, POOL_W - 14, POOL_H - 14, 11);
    c.fillStyle = felt;
    c.fill();

    // Subtle rail diamonds.
    c.save();
    c.fillStyle = 'rgba(255,255,255,0.22)';
    for (let i = 1; i <= 7; i++) {
      if (i === 4) continue;
      const dx = (POOL_W * i) / 8;
      c.beginPath();
      c.arc(dx, 3.5, 1.1, 0, Math.PI * 2);
      c.arc(dx, POOL_H - 3.5, 1.1, 0, Math.PI * 2);
      c.fill();
    }
    for (let i = 1; i <= 3; i++) {
      const dy = (POOL_H * i) / 4;
      if (i === 2) continue;
      c.beginPath();
      c.arc(3.5, dy, 1.1, 0, Math.PI * 2);
      c.arc(POOL_W - 3.5, dy, 1.1, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();

    // Pockets.
    for (const p of POOL_POCKETS) {
      c.save();
      c.beginPath();
      c.arc(p.x, p.y, POOL_POCKET_R, 0, Math.PI * 2);
      c.fillStyle = '#03090c';
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = 'rgba(255,255,255,0.14)';
      c.stroke();
      c.beginPath();
      c.arc(p.x, p.y, POOL_POCKET_R - 4, 0, Math.PI * 2);
      c.fillStyle = 'rgba(0,0,0,0.65)';
      c.fill();
      c.restore();
    }

    // Head string + foot spot.
    c.save();
    c.strokeStyle = 'rgba(255,255,255,0.09)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(86, 12);
    c.lineTo(86, POOL_H - 12);
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.16)';
    c.beginPath();
    c.arc(236, POOL_H / 2, 2, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function drawBall(b: StatePool['balls'][number]): void {
    const c = ctx as CanvasRenderingContext2D;
    if (b.pocketed) return;
    // Shadow.
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.32)';
    c.beginPath();
    c.ellipse(b.x + 1.6, b.y + 2.6, POOL_R * 0.95, POOL_R * 0.62, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Body.
    const g = c.createRadialGradient(b.x - 3, b.y - 3.2, 1, b.x, b.y, POOL_R + 0.5);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.28, b.color);
    g.addColorStop(1, b.id === 0 ? '#cbd5e1' : b.color);
    c.beginPath();
    c.arc(b.x, b.y, POOL_R, 0, Math.PI * 2);
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 1;
    c.strokeStyle = 'rgba(0,0,0,0.38)';
    c.stroke();

    if (b.id === 0) {
      c.beginPath();
      c.arc(b.x + 2, b.y - 2, 1.4, 0, Math.PI * 2);
      c.fillStyle = 'rgba(239,68,68,0.72)';
      c.fill();
    } else {
      c.beginPath();
      c.arc(b.x, b.y, 3.6, 0, Math.PI * 2);
      c.fillStyle = '#fff7ed';
      c.fill();
      c.fillStyle = '#1f2937';
      c.font = '800 6px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(b.id), b.x, b.y + 0.4);
    }

    // Specular highlight.
    c.beginPath();
    c.arc(b.x - 2.8, b.y - 3.2, 1.5, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,255,255,0.6)';
    c.fill();
  }

  function drawAimPreview(): void {
    if (state.status !== 'aiming') return;
    const active = pointerAim ?? (keyboardAim ? stepper.aim : null);
    if (!active) return;
    if (Math.hypot(active.dirX, active.dirY) < 1e-6) return;
    const c = ctx as CanvasRenderingContext2D;
    const cue = cueBall(state);
    const guideColor = '#fff7d6';

    if (cfg.assist === 'on') {
      const preview = aimPool(state, active.dirX, active.dirY, 1);
      if (preview && preview.points.length >= 2) {
        drawDottedPath(c, preview.points, {
          color: guideColor,
          alpha: 0.82,
          step: 9,
          dotRadius: 2,
        });
        if (preview.hitId !== null) {
          c.save();
          c.strokeStyle = guideColor;
          c.globalAlpha = 0.9;
          c.lineWidth = 1.6;
          c.setLineDash([3, 3]);
          c.beginPath();
          c.arc(preview.ghost.x, preview.ghost.y, POOL_R, 0, Math.PI * 2);
          c.stroke();
          c.restore();
        }
      }
    } else {
      const len = 44 + active.power * 36;
      drawDottedPath(
        c,
        [
          { x: cue.x, y: cue.y },
          { x: cue.x + active.dirX * len, y: cue.y + active.dirY * len },
        ],
        { color: guideColor, alpha: 0.85, step: 8, dotRadius: 1.9 },
      );
    }

    // Cue stick behind the ball.
    const stickLen = 36 + active.power * 34;
    const bx = cue.x - active.dirX * (POOL_R + 8 + (1 - active.power) * 22);
    const by = cue.y - active.dirY * (POOL_R + 8 + (1 - active.power) * 22);
    c.save();
    c.lineCap = 'round';
    c.lineWidth = 2.4;
    c.strokeStyle = '#e7c58f';
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(bx - active.dirX * stickLen, by - active.dirY * stickLen);
    c.stroke();
    c.strokeStyle = palette.accent;
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(bx - active.dirX * 7, by - active.dirY * 7);
    c.stroke();
    c.restore();

    drawPowerArc(c, cue.x, cue.y, POOL_R + 6.5, active.power, {
      color: active.power > 0.82 ? '#fb7185' : '#fde68a',
      baseColor: 'rgba(255,255,255,0.24)',
      lineWidth: 3,
      alpha: 0.95,
    });
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.restore();

    drawTable();
    drawAimPreview();
    for (const b of state.balls) drawBall(b);

    for (const p of popups) {
      const k = p.life / p.max;
      c.save();
      c.globalAlpha = 1 - k * k;
      c.fillStyle = p.color;
      c.font = '800 15px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(p.text, p.x, p.y - k * 20);
      c.restore();
    }
  }

  // ---------- input ----------

  const gesture = bindAimDrag({
    surface: stageEl,
    toLogical: (clientX, clientY) => view.clientToLogical(clientX, clientY, stageEl.getBoundingClientRect()),
    anchor: () => {
      const cue = cueBall(state);
      return { x: cue.x, y: cue.y };
    },
    maxDrag: MAX_DRAG,
    mode: 'pull',
    minPower: MIN_POWER,
    enabled: () => state.status === 'aiming',
    onStart: (aim) => {
      sfx.unlock();
      keyboardAim = false;
      pointerAim = aim;
    },
    onAim: (aim) => {
      pointerAim = aim;
    },
    onRelease: (aim) => {
      const next = { ...aim };
      pointerAim = null;
      shoot(next);
    },
    onCancel: () => {
      pointerAim = null;
    },
    onInvalid: () => {
      pointerAim = null;
      chrome.toast('把白球往后拖远一点再松手', 900);
    },
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      newGame();
      return;
    }
    if (state.status !== 'aiming') return;
    if (stepper.nudge(e.key)) {
      e.preventDefault();
      keyboardAim = true;
      pointerAim = null;
      return;
    }
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      shoot(stepper.aim);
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
      onError: (error) => console.error('[pool] loop error', error),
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
  chrome.toast(`${BALLS_LABEL[cfg.balls]} · ${ASSIST_LABEL[cfg.assist]}`, 1800);
  void gesture;
}