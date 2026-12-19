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
  ANCHOR,
  BALL_R,
  GROUND_Y,
  WORLD_H,
  WORLD_W,
  aimIsValid,
  createInitialState,
  dispatch,
  normalizeConfigSlingshot,
  previewTrajectory,
  type ConfigSlingshot,
  type SlingBlock,
  type StateSlingshot,
} from '@games/kernel-slingshot';

export type GameSlingshotOptions = ConfigSlingshot;

export interface BootSlingshotConfig {
  brand: BrandConfig;
  game?: GameSlingshotOptions;
}

const LAYOUT_LABEL = { tower: '高塔', bridge: '石桥', fort: '堡垒' } as const;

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

interface BoomFx {
  x: number;
  y: number;
  age: number;
  max: number;
}

export function bootSlingshot({ brand, game }: BootSlingshotConfig): void {
  const cfg = normalizeConfigSlingshot(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'pulse' });
  const bestSlot = `slingshot:best:${cfg.layout}:${cfg.ammo}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;
  let reducedMotion = prefersReducedMotion();

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#start-tip');
  const scoreEl = $('#score');
  const leftEl = $('#left');
  const ammoEl = $('#ammo');
  const bestEl = $('#best');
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

  const view = new VirtualStage({
    logicalWidth: WORLD_W,
    logicalHeight: WORLD_H,
    mode: 'contain',
    safeInset: { top: 8, right: 8, bottom: 8, left: 8 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateSlingshot = createInitialState(newSeed(), cfg);
  let endTimer: number | undefined;
  let roundToken = 0;
  let roundEnded = false;
  let palette: Palette;
  let lastDpr = window.devicePixelRatio || 1;
  let lastScore = -1;
  let lastLeft = -1;
  let lastAmmo = -1;
  let lastBest = -1;
  let dragging = false;
  const booms: BoomFx[] = [];

  function readPalette(): Palette {
    const cs = getComputedStyle(document.documentElement);
    const get = (name: string, fallback: string): string => cs.getPropertyValue(name).trim() || fallback;
    return {
      bg: get('--bg', '#140d0b'),
      bgGlow: get('--bg-glow', '#2a1810'),
      surface: get('--surface', '#1e1512'),
      surface2: get('--surface-2', '#2a1c17'),
      surface3: get('--surface-3', '#3a2820'),
      text: get('--text', '#f7ead9'),
      textDim: get('--text-dim', '#b49c88'),
      accent: get('--accent', '#f97316'),
      accentStrong: get('--accent-strong', '#fb923c'),
      accentSoft: get('--accent-soft', 'rgba(249,115,22,0.16)'),
      accentInk: get('--accent-ink', '#1b0f06'),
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
      onError: (error) => console.error('[slingshot] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  function stepSim(dtMs: number): void {
    for (let i = booms.length - 1; i >= 0; i--) {
      const fx = booms[i] as BoomFx;
      fx.age += dtMs;
      if (fx.age >= fx.max) booms.splice(i, 1);
    }
    if (state.status !== 'flying') return;
    const res = dispatch(state, { type: 'tick', dtMs });
    state = res.state;
    if (res.events.length === 0) return;
    let dirty = false;
    for (const ev of res.events) {
      if (ev.type === 'hit') {
        sfx.play(ev.destroyed ? 'match' : 'hit');
        hapticCue(ev.destroyed ? 'hit' : 'tap');
        booms.push({ x: ev.x, y: ev.y, age: 0, max: 420 });
        dirty = true;
      } else if (ev.type === 'boom') {
        sfx.play('boom');
        hapticCue('combo');
        booms.push({ x: ev.x, y: ev.y, age: 0, max: 520 });
        dirty = true;
      } else if (ev.type === 'bounce') {
        sfx.play('bump');
      } else if (ev.type === 'land') {
        sfx.play('click');
        booms.push({ x: ev.x, y: ev.y, age: 0, max: 320 });
      } else if (ev.type === 'win') {
        handleEnd('win');
        dirty = true;
      } else if (ev.type === 'lose') {
        handleEnd('lose');
        dirty = true;
      }
    }
    if (state.score > best) {
      best = state.score;
      store.save(bestSlot, best);
      dirty = true;
    }
    if (dirty) updateStats();
    syncTip();
  }

  function handleEnd(kind: 'win' | 'lose'): void {
    if (roundEnded) return;
    roundEnded = true;
    if (best > bestAtStart && state.score >= best) {
      sfx.play('win');
      sfx.play('record', { delay: 0.25 });
    } else {
      sfx.play(kind === 'win' ? 'win' : 'over');
    }
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken || state.status === 'aiming' || state.status === 'flying') return;
      if (kind === 'win') {
        setText(modalEyebrow, 'SLINGSHOT CLEAR');
        setText(modalTitle, '目标清空！');
        setText(modalText, `${LAYOUT_LABEL[cfg.layout]}布局 · 剩余弹药 ${state.shotsLeft} 发奖励已计入`);
      } else {
        setText(modalEyebrow, 'OUT OF AMMO');
        setText(modalTitle, '弹药打完了');
        setText(modalText, `${LAYOUT_LABEL[cfg.layout]}布局 · 还剩 ${state.blocks.length} 个目标，换个角度再试一次`);
      }
      setText(modalScore, String(state.score));
      setText(modalBest, String(best));
      dialog.open();
    }, 560);
  }

  // ---------- HUD ----------

  function updateStats(): void {
    if (state.score !== lastScore) {
      if (lastScore >= 0 && state.score > lastScore) pulseClass(scoreEl, 'is-bumped');
      lastScore = state.score;
      setText(scoreEl, String(state.score));
    }
    if (state.blocks.length !== lastLeft) {
      lastLeft = state.blocks.length;
      setText(leftEl, String(state.blocks.length));
    }
    if (state.shotsLeft !== lastAmmo) {
      lastAmmo = state.shotsLeft;
      setText(ammoEl, String(state.shotsLeft));
    }
    if (best !== lastBest) {
      lastBest = best;
      setText(bestEl, String(best));
    }
  }

  function syncTip(): void {
    const show = state.shotsUsed === 0 && state.status === 'aiming' && !dragging;
    tipEl.classList.toggle('is-hidden', !show);
  }

  // ---------- flow ----------

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    booms.length = 0;
    dragging = false;
    bestAtStart = best;
    state = createInitialState(newSeed(), cfg);
    lastScore = -1;
    lastLeft = -1;
    lastAmmo = -1;
    updateStats();
    syncTip();
    draw();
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

  function drawBlock(b: SlingBlock): void {
    const c = ctx as CanvasRenderingContext2D;
    const fill = b.kind === 'gold' ? palette.accent : b.kind === 'stone' ? palette.surface3 : palette.surface2;
    const stroke = b.kind === 'gold' ? palette.accentInk : palette.textDim;
    rr(b.x, b.y, b.w, b.h, 6);
    c.fillStyle = fill;
    c.fill();
    c.save();
    c.globalAlpha = 0.55;
    c.lineWidth = 1.4;
    c.strokeStyle = stroke;
    c.stroke();
    c.restore();
    // plank / stone seams
    c.save();
    c.globalAlpha = b.kind === 'wood' ? 0.32 : 0.18;
    c.strokeStyle = b.kind === 'gold' ? palette.accentInk : palette.text;
    c.lineWidth = 1.2;
    if (b.kind === 'wood') {
      for (let y = b.y + b.h / 3; y < b.y + b.h - 4; y += b.h / 3) {
        c.beginPath();
        c.moveTo(b.x + 5, y);
        c.lineTo(b.x + b.w - 5, y);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(b.x + b.w / 2, b.y + 4);
      c.lineTo(b.x + b.w / 2, b.y + b.h - 4);
      c.stroke();
    } else if (b.kind === 'stone') {
      c.beginPath();
      c.moveTo(b.x + 6, b.y + b.h * 0.4);
      c.lineTo(b.x + b.w * 0.45, b.y + b.h * 0.28);
      c.lineTo(b.x + b.w - 7, b.y + b.h * 0.45);
      c.stroke();
    }
    c.restore();
    // top shine
    c.save();
    c.globalAlpha = 0.35;
    c.fillStyle = '#ffffff';
    rr(b.x + 4, b.y + 3, Math.max(4, b.w - 8), 3, 1.5);
    c.fill();
    c.restore();
    // hp pips
    if (b.maxHp > 1) {
      for (let i = 0; i < b.maxHp; i++) {
        c.beginPath();
        c.arc(b.x + b.w / 2 - (b.maxHp - 1) * 5 + i * 10, b.y + b.h - 8, 2.6, 0, Math.PI * 2);
        c.fillStyle = i < b.hp ? palette.accentStrong : palette.surface;
        c.fill();
      }
    }
  }

  function drawSling(): void {
    const c = ctx as CanvasRenderingContext2D;
    const pullLen = Math.hypot(state.aim.pullX, state.aim.pullY);
    const hasPull = state.status === 'aiming' && pullLen >= 8;
    const tipX = hasPull ? ANCHOR.x + state.aim.pullX : ANCHOR.x;
    const tipY = hasPull ? ANCHOR.y + state.aim.pullY : ANCHOR.y;

    // wooden Y frame
    c.save();
    c.lineCap = 'round';
    c.strokeStyle = palette.textDim;
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(ANCHOR.x, ANCHOR.y + 10);
    c.lineTo(ANCHOR.x, GROUND_Y - 4);
    c.moveTo(ANCHOR.x, ANCHOR.y + 6);
    c.lineTo(ANCHOR.x - 20, ANCHOR.y - 22);
    c.moveTo(ANCHOR.x, ANCHOR.y + 6);
    c.lineTo(ANCHOR.x + 20, ANCHOR.y - 22);
    c.stroke();
    // bands
    c.strokeStyle = palette.accent;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(ANCHOR.x - 20, ANCHOR.y - 22);
    c.lineTo(tipX, tipY);
    c.lineTo(ANCHOR.x + 20, ANCHOR.y - 22);
    c.stroke();
    c.restore();

    // pouch + ball
    c.beginPath();
    c.arc(tipX, tipY, hasPull ? BALL_R : 0.1, 0, Math.PI * 2);
    c.fillStyle = palette.text;
    c.fill();

    // pull power ring
    if (hasPull) {
      const clamped = Math.min(pullLen, 112);
      c.save();
      c.globalAlpha = 0.28;
      c.strokeStyle = palette.accent;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(ANCHOR.x, ANCHOR.y, 28 + clamped * 0.34, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
  }

  function drawPreview(): void {
    if (state.status !== 'aiming') return;
    const pts = previewTrajectory(state);
    if (pts.length < 2) return;
    const c = ctx as CanvasRenderingContext2D;
    for (let i = 1; i < pts.length; i += 2) {
      const p = pts[i]!;
      const fade = 1 - i / pts.length;
      c.save();
      c.globalAlpha = 0.25 + fade * 0.55;
      c.beginPath();
      c.arc(p.x, p.y, 3.2 - fade * 1.6, 0, Math.PI * 2);
      c.fillStyle = palette.accentStrong;
      c.fill();
      c.restore();
    }
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    const now = performance.now();

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = palette.bg;
    c.fillRect(0, 0, canvas.width, canvas.height);
    view.applyCanvasTransform(c);

    const bg = c.createLinearGradient(0, 0, 0, WORLD_H);
    bg.addColorStop(0, palette.bgGlow);
    bg.addColorStop(0.55, palette.bg);
    bg.addColorStop(1, palette.bg);
    c.fillStyle = bg;
    c.fillRect(0, 0, WORLD_W, WORLD_H);

    // stars / dust
    c.save();
    c.globalAlpha = 0.45;
    c.fillStyle = palette.textDim;
    for (let i = 0; i < 18; i++) {
      const dx = 14 + ((i * 61 + 23) % 332);
      const dy = 20 + ((i * 89 + 37) % 330);
      c.beginPath();
      c.arc(dx, dy, 1 + (i % 2) * 0.5, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();

    // distance markers
    c.save();
    c.globalAlpha = 0.18;
    c.strokeStyle = palette.text;
    c.lineWidth = 1;
    c.setLineDash([4, 10]);
    c.beginPath();
    c.moveTo(0, GROUND_Y - 210);
    c.lineTo(WORLD_W, GROUND_Y - 210);
    c.stroke();
    c.restore();

    // ground
    const gg = c.createLinearGradient(0, GROUND_Y, 0, WORLD_H);
    gg.addColorStop(0, palette.surface2);
    gg.addColorStop(1, palette.surface);
    c.fillStyle = gg;
    c.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);
    c.fillStyle = palette.accent;
    c.fillRect(0, GROUND_Y, WORLD_W, 2.5);

    for (const b of state.blocks) drawBlock(b);
    drawPreview();
    drawSling();

    // trajectory dust when flying
    const p = state.projectile;
    if (state.status === 'flying' && p) {
      c.save();
      c.globalAlpha = 0.28;
      c.strokeStyle = palette.accent;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025);
      c.lineTo(p.x, p.y);
      c.stroke();
      c.restore();
      c.beginPath();
      c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      c.fillStyle = palette.text;
      c.fill();
      c.beginPath();
      c.arc(p.x - 3, p.y - 3, 3, 0, Math.PI * 2);
      c.fillStyle = 'rgba(255,255,255,0.6)';
      c.fill();
    }

    // explosion rings
    for (const fx of booms) {
      const k = fx.age / fx.max;
      c.save();
      c.globalAlpha = Math.max(0, 1 - k) * 0.8;
      c.strokeStyle = palette.accentStrong;
      c.lineWidth = 3 - k * 2;
      c.beginPath();
      c.arc(fx.x, fx.y, 8 + k * 46, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    // aim sway hint at anchor
    if (state.status === 'aiming' && !dragging && state.shotsUsed === 0 && !reducedMotion) {
      const pulse = 0.35 + Math.sin(now / 260) * 0.3;
      c.save();
      c.globalAlpha = pulse;
      c.beginPath();
      c.arc(ANCHOR.x, ANCHOR.y, 18, 0, Math.PI * 2);
      c.lineWidth = 1.6;
      c.strokeStyle = palette.accent;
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

  function pointFromEvent(e: PointerEvent): { x: number; y: number; inside: boolean } {
    const p = view.clientToLogical(e.clientX, e.clientY, stageEl.getBoundingClientRect());
    return { x: p.x, y: p.y, inside: p.insideViewport };
  }

  function aimAt(x: number, y: number): void {
    if (state.status !== 'aiming') return;
    const res = dispatch(state, { type: 'aim', pullX: x - ANCHOR.x, pullY: y - ANCHOR.y });
    state = res.state;
    draw();
  }

  stageEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sfx.unlock();
    if (state.status !== 'aiming') return;
    const pt = pointFromEvent(e);
    if (!pt.inside) return;
    dragging = true;
    try {
      stageEl.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic pointers have no active pointer to capture */
    }
    aimAt(pt.x, pt.y);
    syncTip();
  });

  stageEl.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const pt = pointFromEvent(e);
    aimAt(pt.x, pt.y);
  });

  function releasePointer(e: PointerEvent): void {
    if (!dragging) return;
    dragging = false;
    if (state.status !== 'aiming') return;
    const pt = pointFromEvent(e);
    const pullX = pt.x - ANCHOR.x;
    const pullY = pt.y - ANCHOR.y;
    if (!aimIsValid(pullX, pullY)) {
      state = dispatch(state, { type: 'cancelAim' }).state;
      draw();
      syncTip();
      return;
    }
    const res = dispatch(state, { type: 'launch', pullX, pullY });
    if (res.events.some((ev) => ev.type === 'invalid')) {
      state = dispatch(state, { type: 'cancelAim' }).state;
      draw();
      syncTip();
      return;
    }
    state = res.state;
    sfx.play('select');
    hapticCue('tap');
    syncTip();
    draw();
  }

  stageEl.addEventListener('pointerup', releasePointer);
  stageEl.addEventListener('pointercancel', (e) => {
    if (!dragging) return;
    dragging = false;
    if (state.status === 'aiming') {
      state = dispatch(state, { type: 'cancelAim' }).state;
      draw();
      syncTip();
    }
    void e;
  });
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') newGame();
  });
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
  chrome.toast(`布局：${LAYOUT_LABEL[cfg.layout]} · 弹药 ${cfg.ammo} 发`, 1800);
}