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
  SCRATCH_COLS,
  SCRATCH_H,
  SCRATCH_ROWS,
  SCRATCH_SCENES,
  SCRATCH_W,
  createStateScratch,
  dispatchScratch,
  normalizeConfigScratch,
  scratchPercent,
  scratchTargetPercent,
  tickScratch,
  type ConfigScratch,
  type ScratchEvent,
  type ScratchScene,
  type StateScratch,
} from '@games/kernel-scratch';
import { drawScratchScene } from './scenes';

export interface GameScratchOptions {
  scene?: ScratchScene;
}

export interface BootScratchConfig {
  brand: BrandConfig;
  game?: GameScratchOptions;
}

const FOG_SCALE = 2;
const CELL_W = SCRATCH_W / SCRATCH_COLS;
const CELL_H = SCRATCH_H / SCRATCH_ROWS;
const DONE_FADE_MS = 620;
const OVER_MODAL_DELAY_MS = 760;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function fmtTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function bootScratch({ brand, game }: BootScratchConfig): void {
  const cfg: ConfigScratch = normalizeConfigScratch(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `scratch:best:${cfg.scene}`;
  let bestMs = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(bestMs) || bestMs < 0) bestMs = 0;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#aim-tip');
  const percentEl = $('#percent');
  const targetEl = $('#target');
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

  // Logical-size fog layer (2× backing store for softer, crisper frost).
  const fogCanvas = document.createElement('canvas');
  fogCanvas.width = SCRATCH_W * FOG_SCALE;
  fogCanvas.height = SCRATCH_H * FOG_SCALE;
  const fctx0 = fogCanvas.getContext('2d');
  if (!fctx0) throw new Error('Canvas 2D not supported (fog layer)');
  const fctx: CanvasRenderingContext2D = fctx0;

  const view = new VirtualStage({
    logicalWidth: SCRATCH_W,
    logicalHeight: SCRATCH_H,
    mode: 'contain',
    safeInset: { top: 6, right: 6, bottom: 6, left: 6 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateScratch = createStateScratch(newSeed(), cfg);
  let roundToken = 0;
  let roundEnded = false;
  let endTimer: number | undefined;
  let lastHud = '';
  let lastTip = '';
  let animMs = 0;
  let doneFade = 0;
  let milestone = 0;
  let scrubbing = false;
  let activePointer = -1;
  let lastX = 0;
  let lastY = 0;
  const cursor = { x: 0, y: 0, active: false };

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
    },
  });

  // ---------- fog layer ----------

  function fillFogBase(): void {
    fctx.setTransform(FOG_SCALE, 0, 0, FOG_SCALE, 0, 0);
    fctx.globalCompositeOperation = 'source-over';
    fctx.clearRect(0, 0, SCRATCH_W, SCRATCH_H);
    const g = fctx.createLinearGradient(0, 0, 0, SCRATCH_H);
    g.addColorStop(0, 'rgba(241,245,249,0.955)');
    g.addColorStop(0.5, 'rgba(226,232,240,0.955)');
    g.addColorStop(1, 'rgba(203,213,225,0.955)');
    fctx.fillStyle = g;
    fctx.fillRect(0, 0, SCRATCH_W, SCRATCH_H);
    // Icy speckles and frost crosses.
    for (let i = 0; i < 78; i++) {
      const x = (i * 137 + 29) % SCRATCH_W;
      const y = (i * 89 + 17) % SCRATCH_H;
      const r = 1 + (i % 4) * 0.9;
      fctx.fillStyle = 'rgba(255,255,255,0.4)';
      fctx.beginPath();
      fctx.arc(x, y, r, 0, Math.PI * 2);
      fctx.fill();
    }
    fctx.strokeStyle = 'rgba(148,163,184,0.22)';
    fctx.lineWidth = 1.2;
    for (let i = 0; i < 26; i++) {
      const x = ((i * 163 + 53) % 340) + 8;
      const y = ((i * 71 + 31) % 500) + 8;
      fctx.beginPath();
      fctx.moveTo(x - 4, y);
      fctx.lineTo(x + 4, y);
      fctx.moveTo(x, y - 4);
      fctx.lineTo(x, y + 4);
      fctx.stroke();
    }
  }

  function eraseCell(i: number): void {
    const col = i % SCRATCH_COLS;
    const row = Math.floor(i / SCRATCH_COLS);
    const cx = (col + 0.5) * CELL_W;
    const cy = (row + 0.5) * CELL_H;
    const R = 24;
    const g = fctx.createRadialGradient(cx, cy, 2, cx, cy, R);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.95)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    fctx.globalCompositeOperation = 'destination-out';
    fctx.fillStyle = g;
    fctx.beginPath();
    fctx.arc(cx, cy, R, 0, Math.PI * 2);
    fctx.fill();
    fctx.globalCompositeOperation = 'source-over';
  }

  function eraseDiff(prev: Uint8Array, next: Uint8Array): void {
    for (let i = 0; i < next.length; i++) {
      if (next[i] === 1 && prev[i] !== 1) eraseCell(i);
    }
  }

  // ---------- HUD ----------

  function sceneName(): string {
    return SCRATCH_SCENES[state.scene].name;
  }

  function tipTextFor(): string {
    if (state.status === 'done') return '画面修复完成！';
    return `按住来回涂抹，擦开 ${scratchPercent(state)}% / 目标 ${scratchTargetPercent(state)}%`;
  }

  function updateHud(): void {
    const percent = scratchPercent(state);
    const sig = `${percent}:${state.revealed}:${state.strokes}:${state.status}:${Math.floor(state.elapsedMs / 500)}:${bestMs}`;
    if (sig !== lastHud) {
      lastHud = sig;
      setText(percentEl, `${percent}%`);
      setText(timeEl, fmtTime(state.elapsedMs));
    }
    setText(targetEl, `${scratchTargetPercent(state)}%`);
    setText(bestEl, bestMs > 0 ? fmtTime(bestMs) : '--:--');
    const tip = tipTextFor();
    if (tip !== lastTip) {
      lastTip = tip;
      setText(tipEl, tip);
    }
    stageEl.dataset.status = state.status;
    stageEl.dataset.scene = state.scene;
    stageEl.dataset.percent = String(percent);
    stageEl.dataset.target = String(scratchTargetPercent(state));
    stageEl.dataset.revealed = String(state.revealed);
    stageEl.dataset.total = String(state.total);
    stageEl.dataset.strokes = String(state.strokes);
    stageEl.dataset.elapsedMs = String(Math.round(state.elapsedMs));
    stageEl.dataset.cleared = state.status === 'done' ? '1' : '0';
    stageEl.dataset.lastAdded = String(state.lastAdded);
    stageEl.dataset.bestMs = String(bestMs);
  }

  // ---------- events / flow ----------

  function handleDone(ev: Extract<ScratchEvent, { type: 'done' }>): void {
    if (roundEnded) return;
    roundEnded = true;
    const elapsed = Math.max(0, Math.round(state.elapsedMs));
    const record = bestMs <= 0 || elapsed < bestMs;
    if (record) {
      bestMs = elapsed;
      store.save(bestSlot, bestMs);
    }
    sfx.play('win');
    if (record) sfx.play('record', { delay: 0.24 });
    hapticCue('success');
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, 'SCENE RESTORED');
      setText(modalTitle, '画面修复完成！');
      setText(
        modalText,
        `${sceneName()} · 用时 ${fmtTime(elapsed)} · 涂抹 ${ev.strokes} 次${record ? ' · 最快纪录！' : ''}`,
      );
      setText(modalTime, fmtTime(elapsed));
      setText(modalBest, fmtTime(bestMs));
      dialog.open();
    }, OVER_MODAL_DELAY_MS);
  }

  function handleEvents(events: ScratchEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'scrub') {
        if (milestone < 1 && ev.coverage >= 0.25) {
          milestone = 1;
          sfx.play('step');
          hapticCue('step');
        } else if (milestone < 2 && ev.coverage >= 0.5) {
          milestone = 2;
          sfx.play('step');
          hapticCue('step');
          pulseClass(percentEl, 'is-bumped');
        } else if (milestone < 3 && ev.coverage >= 0.75) {
          milestone = 3;
          sfx.play('step');
          hapticCue('step');
          pulseClass(percentEl, 'is-bumped');
        }
      } else if (ev.type === 'done') {
        handleDone(ev);
      }
    }
    updateHud();
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    doneFade = 0;
    milestone = 0;
    scrubbing = false;
    cursor.active = false;
    activePointer = -1;
    state = createStateScratch(newSeed(), cfg);
    fillFogBase();
    lastHud = '';
    lastTip = '';
    updateHud();
    draw();
    chrome.toast(`${sceneName()} · 擦开 ${scratchTargetPercent(state)}% 完成`, 1500);
  }

  function stepSim(dtMs: number): void {
    animMs += dtMs;
    if (state.status === 'playing') {
      state = tickScratch(state, dtMs);
    } else if (doneFade < 1) {
      doneFade = Math.min(1, doneFade + dtMs / DONE_FADE_MS);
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

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.restore();

    c.save();
    rr(0, 0, SCRATCH_W, SCRATCH_H, 22);
    c.clip();
    drawScratchScene(c, state.scene, animMs);
    if (state.status === 'playing' || doneFade < 1) {
      c.save();
      c.globalAlpha = state.status === 'done' ? Math.max(0, 1 - doneFade) : 1;
      c.drawImage(fogCanvas, 0, 0, SCRATCH_W, SCRATCH_H);
      c.restore();
    }
    // Soft inner border.
    rr(0.5, 0.5, SCRATCH_W - 1, SCRATCH_H - 1, 22);
    c.strokeStyle = 'rgba(15,23,42,0.12)';
    c.lineWidth = 1;
    c.stroke();

    if (cursor.active && state.status === 'playing') {
      c.save();
      c.strokeStyle = 'rgba(255,255,255,0.92)';
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(cursor.x, cursor.y, 28, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = 'rgba(15,23,42,0.35)';
      c.lineWidth = 1;
      c.beginPath();
      c.arc(cursor.x, cursor.y, 30.5, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
    c.restore();
  }

  // ---------- input ----------

  function scrubTo(x: number, y: number, fromX?: number, fromY?: number): void {
    if (state.status !== 'playing' || dialog.isOpen) return;
    const before = state.mask;
    const res =
      fromX !== undefined && fromY !== undefined
        ? dispatchScratch(state, { type: 'scrub', x, y, fromX, fromY })
        : dispatchScratch(state, { type: 'scrub', x, y });
    state = res.state;
    eraseDiff(before, state.mask);
    if (res.events.length) handleEvents(res.events);
  }

  stageEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    sfx.unlock();
    if (dialog.isOpen || state.status !== 'playing') return;
    const p = view.clientToLogical(e.clientX, e.clientY, stageEl.getBoundingClientRect());
    if (!p.insideDesign) return;
    scrubbing = true;
    activePointer = e.pointerId;
    try {
      stageEl.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic pointers may not be capturable */
    }
    const x = clamp(p.x, 0, SCRATCH_W);
    const y = clamp(p.y, 0, SCRATCH_H);
    lastX = x;
    lastY = y;
    cursor.x = x;
    cursor.y = y;
    cursor.active = true;
    scrubTo(x, y);
    updateHud();
  });

  stageEl.addEventListener('pointermove', (e) => {
    if (!scrubbing || e.pointerId !== activePointer) return;
    e.preventDefault();
    const p = view.clientToLogical(e.clientX, e.clientY, stageEl.getBoundingClientRect());
    const x = clamp(p.x, 0, SCRATCH_W);
    const y = clamp(p.y, 0, SCRATCH_H);
    cursor.x = x;
    cursor.y = y;
    if (Math.hypot(x - lastX, y - lastY) < 0.6) return;
    scrubTo(x, y, lastX, lastY);
    lastX = x;
    lastY = y;
    updateHud();
  });

  function endScrub(e: PointerEvent): void {
    if (!scrubbing) return;
    if (e.pointerId !== activePointer) return;
    scrubbing = false;
    cursor.active = false;
    try {
      if (stageEl.hasPointerCapture(e.pointerId)) stageEl.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    activePointer = -1;
  }
  stageEl.addEventListener('pointerup', endScrub);
  stageEl.addEventListener('pointercancel', endScrub);
  window.addEventListener('pointerup', endScrub);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') newGame();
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
      onError: (error) => console.error('[scratch] loop error', error),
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

  fillFogBase();
  view.observe(stageEl, onViewportChange);
  updateHud();
  loop.start();
  bindVisibilityPause(loop);
  chrome.toast(`${sceneName()} · 擦开 ${scratchTargetPercent(state)}% 完成`, 1600);
}