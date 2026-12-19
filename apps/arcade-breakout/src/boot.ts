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
  WORLD_H,
  WORLD_W,
  kernelBreakout,
  normalizeConfigBreakout,
  type BreakoutLayout,
  type BreakoutSpeed,
  type ConfigBreakout,
  type StateBreakout,
} from '@games/kernel-breakout';

export type GameBreakoutOptions = ConfigBreakout;

export interface BootBreakoutConfig {
  brand: BrandConfig;
  game?: GameBreakoutOptions;
}

const LAYOUT_LABEL: Record<BreakoutLayout, string> = { classic: '经典', diamond: '菱形', fortress: '堡垒' };
const SPEED_LABEL: Record<BreakoutSpeed, string> = { easy: '轻松', normal: '标准', hard: '硬核' };
const KB_SPEED = 560;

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

export function bootBreakout({ brand, game }: BootBreakoutConfig): void {
  const cfg = normalizeConfigBreakout(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'pulse' });
  const bestSlot = `breakout:best:${cfg.layout}:${cfg.speed}:${cfg.powerups ? 'on' : 'off'}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;
  let reducedMotion = prefersReducedMotion();

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#start-tip');
  const scoreEl = $('#score');
  const bestEl = $('#best');
  const livesEl = $('#lives');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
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
   * Fixed logical world 360×640 mapped onto the 9:16 stage without stretching.
   * `contain` keeps the whole world visible; a `data-vstage` probe lets
   * adapt-smoke verify the mapping against the live canvas backing store.
   */
  const view = new VirtualStage({
    logicalWidth: WORLD_W,
    logicalHeight: WORLD_H,
    mode: 'contain',
    safeInset: { top: 8, right: 8, bottom: 8, left: 8 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateBreakout = kernelBreakout.createInitialState(newSeed(), cfg);
  let endTimer: number | undefined;
  let roundToken = 0;
  let roundEnded = false;
  let palette: Palette;
  let lastDpr = window.devicePixelRatio || 1;
  let lastScore = -1;
  let lastLives = -1;
  let lastBest = -1;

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

  const keyDown = new Set<string>();

  function keyDir(): number {
    const right = keyDown.has('ArrowRight') || keyDown.has('d') ? 1 : 0;
    const left = keyDown.has('ArrowLeft') || keyDown.has('a') ? 1 : 0;
    return right - left;
  }

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => {
        const dpr = window.devicePixelRatio || 1;
        if (dpr !== lastDpr) {
          lastDpr = dpr;
          const rect = stageEl.getBoundingClientRect();
          view.resize(rect.width, rect.height, dpr);
          view.syncCanvas(canvas);
          publishProbe();
        }
        draw();
      },
      onError: (error) => console.error('[breakout] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  function stepSim(dtMs: number): void {
    if (state.status === 'won' || state.status === 'lost') return;
    const dir = keyDir();
    if (dir !== 0) {
      const target = state.paddle.targetX + (dir * KB_SPEED * dtMs) / 1000;
      state = kernelBreakout.dispatch(state, { type: 'movePaddle', x: target }).state;
    }
    const res = kernelBreakout.tick!(state, dtMs);
    state = res.state;
    if (res.events.length === 0) return;
    let dirty = false;
    for (const ev of res.events) {
      if (ev.type === 'brick') {
        sfx.play(ev.destroyed ? 'match' : 'hit');
        if (ev.destroyed) hapticCue('tap');
        if (state.score > best) {
          best = state.score;
          store.save(bestSlot, best);
        }
        dirty = true;
      } else if (ev.type === 'drop') {
        sfx.play('gold');
        hapticCue('combo');
        chrome.toast(ev.kind === 'wide' ? '挡板加宽 10 秒' : '多重球 +2', 1400);
      } else if (ev.type === 'paddle') {
        sfx.play('bump');
      } else if (ev.type === 'lifeLost') {
        sfx.play('fail');
        hapticCue('fail');
        if (!reducedMotion) pulseClass(stageEl, 'is-shake');
        dirty = true;
      } else if (ev.type === 'win' || ev.type === 'lose') {
        handleEnd(ev.type);
        dirty = true;
      }
    }
    if (dirty) updateStats();
    syncTip();
  }

  function handleEnd(kind: 'win' | 'lose'): void {
    if (roundEnded) return;
    roundEnded = true;
    sfx.play(kind === 'win' ? 'win' : 'over');
    if (best > bestAtStart && state.score >= best) sfx.play('record', { delay: 0.25 });
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken || state.status === 'playing' || state.status === 'ready') return;
      if (kind === 'win') {
        setText(modalEyebrow, 'YOU WIN');
        setText(modalTitle, '全部击碎！');
      } else {
        setText(modalEyebrow, 'GAME OVER');
        setText(modalTitle, '球用完啦');
      }
      setText(modalText, `${LAYOUT_LABEL[cfg.layout]}布局 · 打碎 ${state.bricksBroken} 块砖`);
      setText(modalScore, String(state.score));
      setText(modalBest, String(best));
      dialog.open();
    }, 560);
  }

  // ---------- HUD ----------

  function hearts(lives: number): string {
    const n = Math.max(0, Math.min(3, lives));
    return '♥'.repeat(n) + '♡'.repeat(3 - n);
  }

  function updateStats(): void {
    if (state.score !== lastScore) {
      if (lastScore >= 0 && state.score > lastScore) pulseClass(scoreEl, 'is-bumped');
      lastScore = state.score;
      setText(scoreEl, String(state.score));
    }
    if (state.lives !== lastLives) {
      lastLives = state.lives;
      setText(livesEl, hearts(state.lives));
    }
    if (best !== lastBest) {
      lastBest = best;
      setText(bestEl, String(best));
    }
  }

  function syncTip(): void {
    tipEl.classList.toggle('is-hidden', state.status !== 'ready');
  }

  // ---------- flow ----------

  function launch(): void {
    if (state.status !== 'ready') return;
    sfx.unlock();
    const res = kernelBreakout.dispatch(state, { type: 'launch' });
    if (res.events.some((e) => e.type === 'invalid')) return;
    state = res.state;
    sfx.play('select');
    hapticCue('tap');
    syncTip();
    draw();
  }

  function pointerTo(x: number): void {
    if (state.status === 'won' || state.status === 'lost') return;
    const res = kernelBreakout.dispatch(state, { type: 'movePaddle', x });
    if (!res.events.some((e) => e.type === 'invalid')) state = res.state;
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    bestAtStart = best;
    state = kernelBreakout.createInitialState(newSeed(), cfg);
    lastScore = -1;
    lastLives = -1;
    updateStats();
    syncTip();
    draw();
  }

  // ---------- canvas drawing (logical world 360 × 640) ----------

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

  function drawBrick(x: number, y: number, w: number, h: number, hp: number): void {
    const c = ctx as CanvasRenderingContext2D;
    const inset = 1.3;
    const bx = x + inset;
    const by = y + inset;
    const bw = w - inset * 2;
    const bh = h - inset * 2;
    // color reflects remaining hit points: 3 strong → 1 light
    const fill = hp >= 3 ? palette.accentStrong : hp === 2 ? palette.accent : palette.surface3;
    const stroke = hp >= 3 ? palette.text : hp === 2 ? palette.accentStrong : palette.textDim;
    rr(bx, by, bw, bh, 4);
    c.fillStyle = fill;
    c.fill();
    c.save();
    c.globalAlpha = hp >= 3 ? 0.32 : 0.5;
    c.lineWidth = 1.2;
    c.strokeStyle = stroke;
    c.stroke();
    c.restore();
    // top shine
    c.save();
    c.globalAlpha = hp === 1 ? 0.55 : 0.3;
    c.fillStyle = '#ffffff';
    rr(bx + 3, by + 2.4, Math.max(2, bw - 6), 2.2, 1.1);
    c.fill();
    c.restore();
    // damage pips (one small notch per lost hit point on tough bricks)
    if (hp === 1 && stroke) {
      c.save();
      c.globalAlpha = 0.45;
      c.strokeStyle = palette.textDim;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(bx + bw * 0.3, by + bh - 4.2);
      c.lineTo(bx + bw * 0.42, by + bh - 8.2);
      c.lineTo(bx + bw * 0.56, by + bh - 5.2);
      c.stroke();
      c.restore();
    }
  }

  function drawDrop(x: number, y: number, w: number, h: number, kind: 'wide' | 'multi'): void {
    const c = ctx as CanvasRenderingContext2D;
    rr(x - w / 2, y - h / 2, w, h, 7);
    c.fillStyle = palette.surface;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = palette.accentStrong;
    c.stroke();
    c.fillStyle = palette.accentStrong;
    if (kind === 'wide') {
      // double-headed horizontal arrow
      c.lineWidth = 2.4;
      c.strokeStyle = palette.accentStrong;
      c.beginPath();
      c.moveTo(x - 6, y);
      c.lineTo(x + 6, y);
      c.moveTo(x - 6, y);
      c.lineTo(x - 2.5, y - 3.2);
      c.moveTo(x - 6, y);
      c.lineTo(x - 2.5, y + 3.2);
      c.moveTo(x + 6, y);
      c.lineTo(x + 2.5, y - 3.2);
      c.moveTo(x + 6, y);
      c.lineTo(x + 2.5, y + 3.2);
      c.stroke();
    } else {
      // three-ball cluster
      c.beginPath();
      c.arc(x, y - 3.6, 2.4, 0, Math.PI * 2);
      c.arc(x - 4.2, y + 3.2, 2.4, 0, Math.PI * 2);
      c.arc(x + 4.2, y + 3.2, 2.4, 0, Math.PI * 2);
      c.fill();
    }
  }

  function drawPaddle(): void {
    const c = ctx as CanvasRenderingContext2D;
    const pad = state.paddle;
    const x = pad.x - pad.w / 2;
    const g = c.createLinearGradient(0, pad.y, 0, pad.y + pad.h);
    g.addColorStop(0, palette.accent);
    g.addColorStop(0.55, palette.accentStrong);
    g.addColorStop(1, palette.accentStrong);
    rr(x, pad.y, pad.w, pad.h, pad.h / 2);
    c.fillStyle = g;
    c.fill();
    c.save();
    c.globalAlpha = 0.55;
    c.fillStyle = '#ffffff';
    rr(x + 5, pad.y + 2.2, Math.max(2, pad.w - 10), 2.2, 1.1);
    c.fill();
    c.restore();
    if (state.paddleWideMs > 0) {
      rr(x - 2, pad.y - 2, pad.w + 4, pad.h + 4, (pad.h + 4) / 2);
      c.save();
      c.globalAlpha = 0.85;
      c.lineWidth = 1.6;
      c.strokeStyle = palette.accent;
      c.stroke();
      c.restore();
    }
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    const now = performance.now();

    // clear whole backing store (theme-colored letterbox bars if any)
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = palette.bg;
    c.fillRect(0, 0, canvas.width, canvas.height);
    view.applyCanvasTransform(c);

    // background
    const bg = c.createLinearGradient(0, 0, 0, WORLD_H);
    bg.addColorStop(0, palette.bgGlow);
    bg.addColorStop(0.5, palette.bg);
    bg.addColorStop(1, palette.bg);
    c.fillStyle = bg;
    c.fillRect(0, 0, WORLD_W, WORLD_H);

    // faint backdrop dots for depth
    c.save();
    c.globalAlpha = 0.5;
    c.fillStyle = palette.surface3;
    for (let i = 0; i < 16; i++) {
      const dx = 12 + ((i * 53 + 17) % 340);
      const dy = 26 + ((i * 97 + 41) % 530);
      c.beginPath();
      c.arc(dx, dy, 1.3, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();

    // playfield side rails
    c.save();
    c.globalAlpha = 0.55;
    c.fillStyle = palette.surface3;
    c.fillRect(0, 0, 2, WORLD_H);
    c.fillRect(WORLD_W - 2, 0, 2, WORLD_H);
    c.restore();

    // bricks
    for (const b of state.bricks) drawBrick(b.x, b.y, b.w, b.h, b.hp);

    // falling power-up drops
    for (const d of state.drops) drawDrop(d.x, d.y, d.w, d.h, d.kind);

    // paddle
    drawPaddle();

    // balls
    for (const b of state.balls) {
      c.beginPath();
      c.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      c.fillStyle = palette.text;
      c.fill();
      if (!reducedMotion && b.attached) {
        const pulse = 0.55 + Math.sin(now / 220) * 0.35;
        c.save();
        c.globalAlpha = pulse;
        c.beginPath();
        c.arc(b.x, b.y, b.r + 4.5, 0, Math.PI * 2);
        c.lineWidth = 1.6;
        c.strokeStyle = palette.accent;
        c.stroke();
        c.restore();
      }
      c.beginPath();
      c.arc(b.x - 2, b.y - 2.1, 1.9, 0, Math.PI * 2);
      c.fillStyle = 'rgba(255, 255, 255, 0.55)';
      c.fill();
    }

    // ready baseline: subtle launch hint zone near the paddle
    if (state.status === 'ready') {
      c.save();
      c.globalAlpha = 0.35;
      c.strokeStyle = palette.accentStrong;
      c.lineWidth = 1.2;
      c.setLineDash([3, 5]);
      c.beginPath();
      c.moveTo(state.paddle.x, state.paddle.y - state.paddle.h - 2);
      c.lineTo(state.paddle.x, state.paddle.y - 64);
      c.stroke();
      c.restore();
    }
  }

  function publishProbe(): void {
    stageEl.dataset.vstage = JSON.stringify(view.probe());
  }

  function onViewportChange(): void {
    view.syncCanvas(canvas);
    publishProbe();
    draw();
  }

  // ---------- input ----------

  stageEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sfx.unlock();
    const p = view.clientToLogical(e.clientX, e.clientY, stageEl.getBoundingClientRect());
    if (!p.insideViewport) return;
    pointerTo(p.x);
    launch();
  });
  stageEl.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && e.buttons === 0) return;
    const p = view.clientToLogical(e.clientX, e.clientY, stageEl.getBoundingClientRect());
    if (!p.insideViewport) return;
    pointerTo(p.x);
  });
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'a' || k === 'd') {
      e.preventDefault();
      sfx.unlock();
      keyDown.add(k);
      return;
    }
    if (e.code === 'Space' || e.key === 'Enter') {
      e.preventDefault();
      sfx.unlock();
      launch();
      return;
    }
    if (k === 'r') newGame();
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    keyDown.delete(k);
  });
  window.addEventListener('blur', () => keyDown.clear());
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });

  // ---------- boot ----------

  view.observe(stageEl, onViewportChange);
  updateStats();
  syncTip();
  loop.start();
  bindVisibilityPause(loop);
  chrome.toast(
    `布局：${LAYOUT_LABEL[cfg.layout]} · 难度：${SPEED_LABEL[cfg.speed]}${cfg.powerups ? ' · 道具开启' : ''}`,
    1800,
  );
}