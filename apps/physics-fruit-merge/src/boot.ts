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
  DEATH_Y,
  DROP_Y,
  FLOOR_Y,
  FRUIT_COLORS,
  FRUIT_EMOJI,
  FRUIT_RADII,
  FRUIT_NAMES,
  WALL_L,
  WALL_R,
  WORLD_H,
  WORLD_W,
  kernelFruitMerge,
  normalizeConfigFruitMerge,
  type ConfigFruitMerge,
  type StateFruitMerge,
  type FruitMergePace,
} from '@games/kernel-fruit-merge';

export type GameFruitMergeOptions = ConfigFruitMerge;

export interface BootFruitMergeConfig {
  brand: BrandConfig;
  game?: GameFruitMergeOptions;
}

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
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  r: number;
}

interface Popup {
  x: number;
  y: number;
  life: number;
  text: string;
}

const PACE_LABEL: Record<FruitMergePace, string> = { relaxed: '舒缓', normal: '标准', brisk: '紧凑' };

export function bootFruitMerge({ brand, game }: BootFruitMergeConfig): void {
  const cfg = normalizeConfigFruitMerge(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `fruit-merge:best:${cfg.pace}:${cfg.guide ? 'g' : 'n'}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;
  let reducedMotion = prefersReducedMotion();

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const scoreEl = $('#score');
  const bestEl = $('#best');
  const maxEl = $('#max');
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
    logicalWidth: WORLD_W,
    logicalHeight: WORLD_H,
    mode: 'contain',
    safeInset: { top: 8, right: 8, bottom: 8, left: 8 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateFruitMerge = kernelFruitMerge.createInitialState(newSeed(), cfg);
  let endTimer: number | undefined;
  let roundToken = 0;
  let roundEnded = false;
  let palette: Palette;
  let lastDpr = window.devicePixelRatio || 1;
  let lastScore = -1;
  let lastBest = -1;
  let lastMax = '';
  let seenMaxLevel = 0;
  let activePointer: number | null = null;
  let particles: Particle[] = [];
  let popups: Popup[] = [];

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
      onError: (error) => console.error('[fruit-merge] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  function spawnMergeFx(x: number, y: number, level: number, gained: number): void {
    const color = FRUIT_COLORS[level] || '#f59e0b';
    popups.push({ x, y: Math.max(120, y - 8), life: 780, text: `+${gained}` });
    if (reducedMotion) return;
    const count = 9;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const sp = 55 + Math.random() * 120;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        life: 340 + Math.random() * 160,
        max: 500,
        color,
        r: 2 + Math.random() * 2.6,
      });
    }
  }

  function stepSim(dtMs: number): void {
    // Advance cosmetic particles / popups even when the round has ended.
    if (dtMs > 0) {
      for (const p of particles) {
        p.life -= dtMs;
        p.x += p.vx * (dtMs / 1000);
        p.y += p.vy * (dtMs / 1000);
        p.vy += 320 * (dtMs / 1000);
      }
      particles = particles.filter((p) => p.life > 0);
      for (const p of popups) {
        p.life -= dtMs;
        p.y -= 30 * (dtMs / 1000);
      }
      popups = popups.filter((p) => p.life > 0);
    }

    if (state.status !== 'playing') return;
    const res = kernelFruitMerge.tick!(state, dtMs);
    state = res.state;
    if (res.events.length === 0) return;
    let dirty = false;
    let chirp = 0;
    for (const ev of res.events) {
      if (ev.type === 'merge') {
        chirp++;
        if (chirp === 1) sfx.play('merge');
        else sfx.play('combo', { delay: 0.05 * (chirp - 1) });
        hapticCue('combo');
        spawnMergeFx(ev.x, ev.y, ev.level, ev.gained);
        if (ev.newLevel > 0 && ev.newLevel > seenMaxLevel) {
          seenMaxLevel = ev.newLevel;
          chrome.toast(`合成了 ${FRUIT_NAMES[ev.newLevel]}！`, 1400);
        }
        if (state.score > best) {
          best = state.score;
          store.save(bestSlot, best);
        }
        dirty = true;
      } else if (ev.type === 'lose') {
        handleEnd();
        dirty = true;
      }
    }
    if (dirty) updateStats();
  }

  function handleEnd(): void {
    if (roundEnded) return;
    roundEnded = true;
    sfx.play('over');
    if (best > bestAtStart && state.score === best) sfx.play('record', { delay: 0.25 });
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, 'JAR FULL');
      setText(modalTitle, '罐子满啦');
      setText(
        modalText,
        `最大合成 ${state.bestLevel > 0 ? FRUIT_NAMES[state.bestLevel] : '—'} · 合成 ${state.merges} 次 · 得分 ${state.score}`,
      );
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
    if (best !== lastBest) {
      lastBest = best;
      setText(bestEl, String(best));
    }
    const maxText = state.bestLevel > 0 ? FRUIT_NAMES[state.bestLevel] ?? '—' : '—';
    if (maxText !== lastMax) {
      lastMax = maxText;
      setText(maxEl, maxText);
    }
  }

  // ---------- flow ----------

  function aimAtClient(clientX: number, clientY: number): void {
    if (state.status !== 'playing') return;
    const p = view.clientToLogical(clientX, clientY, stageEl.getBoundingClientRect());
    if (!p.insideViewport) return;
    const res = kernelFruitMerge.dispatch(state, { type: 'move', x: p.x });
    if (!res.events.some((e) => e.type === 'invalid')) state = res.state;
  }

  function drop(): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    const res = kernelFruitMerge.dispatch(state, { type: 'drop' });
    if (res.events.some((e) => e.type === 'invalid')) return;
    state = res.state;
    sfx.play('pour');
    hapticCue('tap');
    draw();
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    bestAtStart = best;
    seenMaxLevel = 0;
    activePointer = null;
    particles = [];
    popups = [];
    state = kernelFruitMerge.createInitialState(newSeed(), cfg);
    lastScore = -1;
    lastMax = '';
    updateStats();
    draw();
    chrome.toast(`节奏：${PACE_LABEL[cfg.pace]}${cfg.guide ? ' · 落点辅助线开启' : ''}`, 1800);
  }

  // ---------- canvas drawing (logical world 360 × 640) ----------

  function roundRectPath(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    const rr = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.lineTo(x + w - rr, y);
    c.quadraticCurveTo(x + w, y, x + w, y + rr);
    c.lineTo(x + w, y + h - rr);
    c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    c.lineTo(x + rr, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - rr);
    c.lineTo(x, y + rr);
    c.quadraticCurveTo(x, y, x + rr, y);
    c.closePath();
  }

  function drawFruit(c: CanvasRenderingContext2D, x: number, y: number, r: number, level: number, alpha = 1): void {
    const color = FRUIT_COLORS[level] || '#f59e0b';
    c.save();
    c.globalAlpha = alpha;
    // body
    const grad = c.createRadialGradient(x - r * 0.32, y - r * 0.36, r * 0.12, x, y, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.18, color);
    grad.addColorStop(1, color);
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = grad;
    c.fill();
    c.lineWidth = Math.max(1.2, r * 0.065);
    c.strokeStyle = 'rgba(0, 0, 0, 0.22)';
    c.stroke();
    // glossy highlight
    c.globalAlpha = alpha * 0.5;
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.ellipse(x - r * 0.34, y - r * 0.38, r * 0.26, r * 0.15, -0.6, 0, Math.PI * 2);
    c.fill();
    // emoji glyph
    c.globalAlpha = alpha;
    const size = Math.max(10, Math.round(r * 1.02));
    c.font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", "Twemoji Mozilla", system-ui, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(FRUIT_EMOJI[level] || '🍎', x, y + r * 0.06);
    c.restore();
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    const now = performance.now();

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = palette.bg;
    c.fillRect(0, 0, canvas.width, canvas.height);
    view.applyCanvasTransform(c);

    // backdrop
    const bg = c.createLinearGradient(0, 0, 0, WORLD_H);
    bg.addColorStop(0, palette.bgGlow);
    bg.addColorStop(0.5, palette.bg);
    bg.addColorStop(1, palette.bg);
    c.fillStyle = bg;
    c.fillRect(0, 0, WORLD_W, WORLD_H);
    c.save();
    c.globalAlpha = 0.5;
    c.fillStyle = palette.surface3;
    for (let i = 0; i < 12; i++) {
      const dx = 18 + ((i * 67 + 23) % 324);
      const dy = 150 + ((i * 113 + 41) % 450);
      c.beginPath();
      c.arc(dx, dy, 1.4 + (i % 3) * 0.7, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();

    // jar interior wash
    roundRectPath(c, WALL_L - 6, 26, WALL_R - WALL_L + 12, FLOOR_Y - 16, 26);
    c.fillStyle = 'rgba(255, 255, 255, 0.28)';
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = 'rgba(0, 0, 0, 0.06)';
    c.stroke();

    // death line
    const dangerRatio = state.dangerMs > 0 ? Math.min(1, state.overMs / state.dangerMs) : 0;
    c.save();
    c.globalAlpha = 0.5 + dangerRatio * 0.45;
    c.strokeStyle = palette.accentStrong;
    c.lineWidth = 1.8 + dangerRatio * 1.4;
    c.setLineDash([8, 8]);
    c.beginPath();
    c.moveTo(WALL_L + 2, DEATH_Y);
    c.lineTo(WALL_R - 2, DEATH_Y);
    c.stroke();
    c.setLineDash([]);
    c.font = '700 10px system-ui, -apple-system, sans-serif';
    c.textAlign = 'left';
    c.textBaseline = 'bottom';
    c.fillStyle = palette.accentStrong;
    c.fillText('警戒线', WALL_L + 6, DEATH_Y - 4);
    c.restore();
    if (state.overMs > 0 && state.status === 'playing') {
      const remain = Math.max(0, (state.dangerMs - state.overMs) / 1000);
      const blink = reducedMotion ? 1 : 0.72 + 0.28 * Math.sin(now / 140);
      c.save();
      c.globalAlpha = blink;
      c.font = '800 13px system-ui, -apple-system, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'bottom';
      c.fillStyle = palette.accentStrong;
      c.fillText(`危险！${remain.toFixed(1)}s 内快合成`, (WALL_L + WALL_R) / 2, DEATH_Y - 4);
      c.restore();
    }

    // drop guide + current fruit
    const cur = state.current;
    const curR = FRUIT_RADII[cur.level] ?? 14;
    if (cfg.guide && state.status === 'playing') {
      c.save();
      c.globalAlpha = 0.45;
      c.strokeStyle = palette.textDim;
      c.lineWidth = 1.6;
      c.setLineDash([4, 6]);
      c.beginPath();
      c.moveTo(cur.x, DROP_Y + curR + 6);
      c.lineTo(cur.x, FLOOR_Y - 10);
      c.stroke();
      c.setLineDash([]);
      c.restore();
    }

    // fruits (small first so larger sit visually on top)
    const ordered = state.fruits.slice().sort((a, b) => a.r - b.r);
    for (const f of ordered) {
      drawFruit(c, f.x, f.y, f.r, f.level);
    }

    // currently held fruit at the drop line
    const held = state.status === 'playing';
    if (held) {
      const readyNow = state.spawnMs <= 0;
      const bob = readyNow && !reducedMotion ? Math.sin(now / 260) * 2 : 0;
      drawFruit(c, cur.x, DROP_Y + bob, curR, cur.level, readyNow ? 1 : 0.32);
      if (readyNow) {
        // tiny pointer notch above the held fruit
        c.save();
        c.globalAlpha = 0.75;
        c.fillStyle = palette.textDim;
        c.beginPath();
        c.moveTo(cur.x, Math.max(3, DROP_Y - curR - 9));
        c.lineTo(cur.x - 5, Math.max(0, DROP_Y - curR - 15));
        c.lineTo(cur.x + 5, Math.max(0, DROP_Y - curR - 15));
        c.closePath();
        c.fill();
        c.restore();
      }
    }

    // walls + floor drawn on top so fruit looks contained
    c.fillStyle = palette.surface2;
    c.strokeStyle = palette.surface3;
    c.lineWidth = 1.5;
    roundRectPath(c, WALL_L - 16, 34, 16, FLOOR_Y + 14 - 34, 8);
    c.fill();
    c.stroke();
    roundRectPath(c, WALL_R, 34, 16, FLOOR_Y + 14 - 34, 8);
    c.fill();
    c.stroke();
    roundRectPath(c, WALL_L - 22, FLOOR_Y, WALL_R - WALL_L + 44, 16, 8);
    c.fill();
    c.stroke();
    c.save();
    c.globalAlpha = 0.55;
    c.strokeStyle = palette.accentStrong;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(WALL_L - 16, FLOOR_Y + 1.5);
    c.lineTo(WALL_R + 16, FLOOR_Y + 1.5);
    c.stroke();
    c.restore();

    // top rail + next preview
    c.save();
    c.globalAlpha = 0.9;
    c.fillStyle = palette.surface2;
    roundRectPath(c, WALL_L - 16, 22, WALL_R - WALL_L + 32, 6, 3);
    c.fill();
    c.restore();
    c.save();
    c.font = '700 10px system-ui, -apple-system, sans-serif';
    c.textAlign = 'right';
    c.textBaseline = 'middle';
    c.fillStyle = palette.textDim;
    c.fillText('下一个', 296, 13);
    c.restore();
    drawFruit(c, 326, 13, 11, state.nextLevel);

    // particles
    for (const p of particles) {
      const a = Math.max(0, p.life / p.max);
      c.save();
      c.globalAlpha = a;
      c.fillStyle = p.color;
      c.beginPath();
      c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    // score popups
    for (const p of popups) {
      const a = Math.max(0, Math.min(1, p.life / 500));
      c.save();
      c.globalAlpha = a;
      c.font = '800 16px system-ui, -apple-system, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 3;
      c.strokeStyle = 'rgba(0, 0, 0, 0.25)';
      c.strokeText(p.text, p.x, p.y);
      c.fillStyle = '#ffffff';
      c.fillText(p.text, p.x, p.y);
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
    activePointer = e.pointerId;
    try {
      stageEl.setPointerCapture(e.pointerId);
    } catch {
      /* best effort */
    }
    aimAtClient(e.clientX, e.clientY);
  });
  stageEl.addEventListener('pointermove', (e) => {
    if (activePointer !== e.pointerId) return;
    aimAtClient(e.clientX, e.clientY);
  });
  const endPointer = (e: PointerEvent, doDrop: boolean): void => {
    if (activePointer !== e.pointerId) return;
    activePointer = null;
    if (doDrop) {
      aimAtClient(e.clientX, e.clientY);
      drop();
    }
  };
  stageEl.addEventListener('pointerup', (e) => endPointer(e, true));
  stageEl.addEventListener('pointercancel', (e) => endPointer(e, false));
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'a' || k === 'd') {
      e.preventDefault();
      sfx.unlock();
      if (state.status === 'playing') {
        const dir = k === 'ArrowRight' || k === 'd' ? 1 : -1;
        state = kernelFruitMerge.dispatch(state, { type: 'move', x: state.current.x + dir * 18 }).state;
      }
      return;
    }
    if (e.code === 'Space' || e.key === 'Enter') {
      e.preventDefault();
      sfx.unlock();
      drop();
      return;
    }
    if (k === 'r') newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });

  // ---------- boot ----------

  view.observe(stageEl, onViewportChange);
  updateStats();
  loop.start();
  bindVisibilityPause(loop);
  chrome.toast(`节奏：${PACE_LABEL[cfg.pace]}${cfg.guide ? ' · 落点辅助线开启' : ''}`, 1800);
}