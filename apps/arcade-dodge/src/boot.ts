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
  prefersReducedMotion,
  watchReducedMotion,
  type BrandConfig,
  platformStorage,
} from '@games/ui';
import {
  BIRD_R,
  BIRD_X,
  GROUND_Y,
  PIPE_W,
  WORLD_H,
  WORLD_W,
  kernelDodge,
  normalizeConfigDodge,
  type ConfigDodge,
  type DodgeDifficulty,
  type StateDodge,
} from '@games/kernel-dodge';

export type GameDodgeOptions = ConfigDodge;

export interface BootDodgeConfig {
  brand: BrandConfig;
  game?: GameDodgeOptions;
}

const DIFF_LABEL: Record<DodgeDifficulty, string> = { easy: '轻松', normal: '标准', hard: '硬核' };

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

export function bootDodge({ brand, game }: BootDodgeConfig): void {
  const difficulty = normalizeConfigDodge(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'pulse' });
  const bestSlot = `dodge:best:${difficulty}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;
  let reducedMotion = prefersReducedMotion();

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#start-tip');
  const scoreEl = $('#score');
  const bestEl = $('#best');
  const diffEl = $('#diff');
  const modal = $('#modal');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalRestart = $('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D not supported');

  /**
   * Fixed logical world 360×600 mapped onto the 3:5 stage without stretching.
   * `contain` keeps the whole world visible; if CSS rounding ever makes the stage
   * box differ from 3:5 the world is centered with theme-colored bars instead of
   * being distorted. A `data-vstage` probe lets adapt-smoke verify the mapping.
   */
  const view = new VirtualStage({
    logicalWidth: WORLD_W,
    logicalHeight: WORLD_H,
    mode: 'contain',
    safeInset: { top: 8, right: 8, bottom: 8, left: 8 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateDodge = kernelDodge.createInitialState(newSeed(), { difficulty });
  let dieTimer: number | undefined;
  let roundToken = 0;
  let palette: Palette;

  function readPalette(): Palette {
    const cs = getComputedStyle(document.documentElement);
    const get = (name: string, fallback: string): string => cs.getPropertyValue(name).trim() || fallback;
    return {
      bg: get('--bg', '#faf8ef'),
      bgGlow: get('--bg-glow', '#fff3dc'),
      surface: get('--surface', '#ffffff'),
      surface2: get('--surface-2', '#f3eee4'),
      surface3: get('--surface-3', '#e7e0d3'),
      text: get('--text', '#3b332b'),
      textDim: get('--text-dim', '#8a7f72'),
      accent: get('--accent', '#f5a623'),
      accentStrong: get('--accent-strong', '#d97706'),
      accentSoft: get('--accent-soft', 'rgba(245, 158, 11, 0.14)'),
      accentInk: get('--accent-ink', '#1b1405'),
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
  watchReducedMotion((reduced) => {
    reducedMotion = reduced;
    if (reduced) stageEl.classList.remove('is-shake');
    draw();
  });

  // ---------- simulation ----------

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => draw(),
      onError: (error) => console.error('[dodge] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  function stepSim(dtMs: number): void {
    if (state.status !== 'playing') return;
    const res = kernelDodge.tick!(state, dtMs);
    state = res.state;
    for (const ev of res.events) {
      if (ev.type === 'score') {
        sfx.play('score');
        hapticCue('tap');
        if (state.score > best) {
          best = state.score;
          store.save(bestSlot, best);
        }
      } else if (ev.type === 'die') {
        handleDie();
        break;
      }
    }
    updateStats(res.events.length > 0);
  }

  function handleDie(): void {
    sfx.play('fail');
    hapticCue('fail');
    if (!reducedMotion) pulseClass(stageEl, 'is-shake');
    const token = roundToken;
    if (dieTimer !== undefined) window.clearTimeout(dieTimer);
    dieTimer = window.setTimeout(() => {
      dieTimer = undefined;
      if (token !== roundToken || state.status !== 'over') return;
      setText(modalText, `本局穿过 ${state.score} 道缝隙`);
      setText(modalScore, String(state.score));
      setText(modalBest, String(best));
      openModal();
      if (state.score > 0 && state.score > bestAtStart) sfx.play('record');
    }, 480);
  }

  // ---------- HUD ----------

  function updateStats(bump = false): void {
    setText(scoreEl, String(state.score));
    setText(bestEl, String(best));
    setText(diffEl, DIFF_LABEL[difficulty]);
    if (bump) {
      pulseClass(scoreEl, 'is-bumped');
    }
  }

  function openModal(): void {
    dialog.open();
  }

  function closeModal(): void {
    dialog.close();
  }

  // ---------- flow ----------

  function flap(): void {
    if (state.status === 'over') return;
    sfx.unlock();
    const wasWaiting = state.status === 'waiting';
    const res = kernelDodge.dispatch(state, { type: 'flap' });
    if (res.events.some((e) => e.type === 'invalid')) return;
    state = res.state;
    if (wasWaiting) tipEl.classList.add('is-hidden');
    sfx.play('flap');
    hapticCue('tap');
    draw();
  }

  function newGame(): void {
    roundToken++;
    if (dieTimer !== undefined) window.clearTimeout(dieTimer);
    dieTimer = undefined;
    closeModal();
    bestAtStart = best;
    state = kernelDodge.createInitialState(newSeed(), { difficulty });
    tipEl.classList.remove('is-hidden');
    updateStats();
    draw();
  }

  // ---------- canvas drawing (logical world 360 × 600) ----------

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

  function drawPipeBody(x: number, y: number, w: number, h: number): void {
    if (h <= 0) return;
    const c = ctx as CanvasRenderingContext2D;
    const g = c.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, palette.accent);
    g.addColorStop(0.38, palette.accent);
    g.addColorStop(0.72, palette.accentStrong);
    g.addColorStop(1, palette.accentStrong);
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
    // left highlight & right shade
    c.fillStyle = 'rgba(255, 255, 255, 0.3)';
    c.fillRect(x + 9, y, 6, h);
    c.fillStyle = 'rgba(0, 0, 0, 0.14)';
    c.fillRect(x + w - 7, y, 5, h);
  }

  function drawPipeCap(x: number, y: number, w: number, h: number): void {
    const c = ctx as CanvasRenderingContext2D;
    rr(x, y, w, h, 6);
    c.fillStyle = palette.accentStrong;
    c.fill();
    c.fillStyle = 'rgba(255, 255, 255, 0.26)';
    c.fillRect(x + 7, y + 3, w - 14, 3);
  }

  function drawCloud(x: number, y: number, s: number): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.globalAlpha = 0.62;
    c.fillStyle = palette.surface;
    c.beginPath();
    c.arc(x, y, 22 * s, 0, Math.PI * 2);
    c.arc(x + 24 * s, y + 4 * s, 17 * s, 0, Math.PI * 2);
    c.arc(x - 24 * s, y + 5 * s, 15 * s, 0, Math.PI * 2);
    c.arc(x + 6 * s, y - 12 * s, 15 * s, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function drawBird(cx: number, cy: number, now: number): void {
    const c = ctx as CanvasRenderingContext2D;
    const angle = state.status === 'playing' ? Math.max(-0.38, Math.min(0.95, state.vy / 780)) : -0.12;
    const wingAngle = (reducedMotion ? 0 : Math.sin(now / 52) * 0.55) + (state.vy < 0 ? 0.45 : -0.15);

    c.save();
    c.translate(cx, cy);
    c.rotate(angle);

    // tail
    c.beginPath();
    c.moveTo(-9, 2);
    c.lineTo(-22, -4);
    c.lineTo(-22, 8);
    c.closePath();
    c.fillStyle = palette.accentStrong;
    c.fill();
    c.lineWidth = 1.8;
    c.strokeStyle = palette.text;
    c.stroke();

    // body
    c.beginPath();
    c.arc(0, 0, BIRD_R, 0, Math.PI * 2);
    c.fillStyle = palette.accent;
    c.fill();
    c.lineWidth = 2.4;
    c.strokeStyle = palette.text;
    c.stroke();

    // belly highlight
    c.beginPath();
    c.ellipse(2, 5.5, 7, 4, 0, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255, 255, 255, 0.36)';
    c.fill();

    // wing
    c.save();
    c.translate(-4, 1);
    c.rotate(wingAngle);
    c.beginPath();
    c.ellipse(0, 0, 8.5, 5, -0.18, 0, Math.PI * 2);
    c.globalAlpha = 0.94;
    c.fillStyle = palette.surface;
    c.fill();
    c.globalAlpha = 1;
    c.lineWidth = 1.6;
    c.strokeStyle = palette.text;
    c.stroke();
    c.restore();

    // eye
    c.beginPath();
    c.arc(6, -5, 5, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.fill();
    c.beginPath();
    c.arc(7.6, -5, 2.3, 0, Math.PI * 2);
    c.fillStyle = '#1f2937';
    c.fill();

    // beak
    c.beginPath();
    c.moveTo(12, -1.5);
    c.lineTo(22.5, 1.5);
    c.lineTo(12, 4.5);
    c.closePath();
    c.fillStyle = palette.accentStrong;
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = palette.text;
    c.stroke();

    c.restore();
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    const now = performance.now();

    // Theme-colored letterbox bars (only visible if the stage box is not exactly 3:5).
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = palette.bg;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.restore();

    // sky
    const sky = c.createLinearGradient(0, 0, 0, WORLD_H);
    sky.addColorStop(0, palette.bgGlow);
    sky.addColorStop(0.62, palette.bg);
    sky.addColorStop(1, palette.bg);
    c.fillStyle = sky;
    c.fillRect(0, 0, WORLD_W, WORLD_H);

    // sun
    c.beginPath();
    c.arc(286, 86, 46, 0, Math.PI * 2);
    c.fillStyle = palette.accentSoft;
    c.fill();
    c.beginPath();
    c.arc(286, 86, 27, 0, Math.PI * 2);
    c.fillStyle = palette.accent;
    c.globalAlpha = 0.75;
    c.fill();
    c.globalAlpha = 1;

    // drifting clouds (static under prefers-reduced-motion)
    const drift = reducedMotion ? 0 : (now * 0.008) % (WORLD_W + 200);
    drawCloud(WORLD_W + 80 - drift, 128, 1);
    drawCloud(WORLD_W + 300 - drift, 76, 0.72);
    drawCloud(WORLD_W + 520 - drift, 212, 0.9);

    // pipes
    for (const p of state.pipes) {
      drawPipeBody(p.x, -20, PIPE_W, p.gapY + 20);
      drawPipeCap(p.x - 5, p.gapY - 18, PIPE_W + 10, 18);
      const bottomTop = p.gapY + p.gapH;
      drawPipeBody(p.x, bottomTop, PIPE_W, GROUND_Y - bottomTop);
      drawPipeCap(p.x - 5, bottomTop, PIPE_W + 10, 18);
    }

    // ground
    c.fillStyle = palette.surface2;
    c.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);
    c.fillStyle = palette.surface3;
    c.fillRect(0, GROUND_Y, WORLD_W, 7);
    c.fillStyle = palette.accentStrong;
    c.fillRect(0, GROUND_Y, WORLD_W, 3);
    // ground texture dots
    c.fillStyle = 'rgba(0, 0, 0, 0.07)';
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      c.arc(24 + i * 42 + ((i * 17) % 11), GROUND_Y + 15 + ((i * 7) % 8), 2.2, 0, Math.PI * 2);
      c.fill();
    }

    // bird (gentle bob while waiting; static under reduced motion)
    const bob = state.status === 'waiting' && !reducedMotion ? Math.sin(now / 240) * 6 : 0;
    drawBird(BIRD_X, state.y + bob, now);
  }

  function publishProbe(): void {
    stageEl.dataset.vstage = JSON.stringify(view.probe());
  }

  function onViewportChange(): void {
    view.syncCanvas(canvas);
    view.applyCanvasTransform(ctx as CanvasRenderingContext2D);
    publishProbe();
    draw();
  }

  // ---------- input ----------

  stageEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const pointer = view.clientToLogical(e.clientX, e.clientY, stageEl.getBoundingClientRect());
    if (!pointer.insideViewport) return;
    flap();
  });
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      e.preventDefault();
      flap();
      return;
    }
    if (e.key === 'r' || e.key === 'R') newGame();
  });

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

  view.observe(stageEl, onViewportChange);

  updateStats();
  loop.start();
  bindVisibilityPause(loop);
  chrome.toast(`难度：${DIFF_LABEL[difficulty]} · 点一下起飞`, 1800);
}