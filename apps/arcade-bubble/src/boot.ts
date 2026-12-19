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
  BUBBLE_COLOR_HEX,
  DEATH_LINE_Y,
  MAX_ANGLE_DEG,
  R,
  SHOOTER_X,
  SHOOTER_Y,
  TOP,
  WORLD_H,
  WORLD_W,
  cellCenterX,
  kernelBubble,
  normalizeConfigBubble,
  rowCenterY,
  type BubbleColor,
  type ConfigBubble,
  type StateBubble,
} from '@games/kernel-bubble';

export type GameBubbleOptions = ConfigBubble;

export interface BootBubbleConfig {
  brand: BrandConfig;
  game?: GameBubbleOptions;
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
  accentInk: string;
}

export function bootBubble({ brand, game }: BootBubbleConfig): void {
  const cfg = normalizeConfigBubble(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `bubble:best:${cfg.colors}:${cfg.pushEvery}:${cfg.guide ? 'g' : 'n'}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;
  let reducedMotion = prefersReducedMotion();

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const scoreEl = $('#score');
  const bestEl = $('#best');
  const leftEl = $('#left');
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

  let state: StateBubble = kernelBubble.createInitialState(newSeed(), cfg);
  let endTimer: number | undefined;
  let roundToken = 0;
  let roundEnded = false;
  let palette: Palette;
  let lastDpr = window.devicePixelRatio || 1;
  let lastScore = -1;
  let lastBest = -1;
  let lastLeft = -1;
  let activePointer: number | null = null;
  let snapFlashMs = 0;
  let snapFlashCell: { row: number; col: number } | null = null;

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
    draw();
  });

  function occupiedCount(s: StateBubble): number {
    let n = 0;
    for (const row of s.rows) for (const c of row.cells) if (c !== null) n++;
    return n;
  }

  // ---------- simulation ----------

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => {
        if (snapFlashMs > 0) snapFlashMs = Math.max(0, snapFlashMs - 16);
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
      onError: (error) => console.error('[bubble] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  function stepSim(dtMs: number): void {
    if (state.status !== 'playing') return;
    if (!state.flying) return;
    const res = kernelBubble.tick!(state, dtMs);
    state = res.state;
    if (res.events.length === 0) return;
    let dirty = false;
    for (const ev of res.events) {
      if (ev.type === 'snap') {
        sfx.play('place');
        snapFlashMs = 220;
        snapFlashCell = { row: ev.row, col: ev.col };
      } else if (ev.type === 'pop') {
        sfx.play('match');
        if (ev.count >= 5) sfx.play('combo', { delay: 0.07 });
        hapticCue('combo');
        dirty = true;
      } else if (ev.type === 'drop') {
        sfx.play('gold');
        hapticCue('success');
        chrome.toast(`震落 ${ev.count} 个泡泡 +${ev.gained}`, 1300);
        dirty = true;
      } else if (ev.type === 'push') {
        if (!ev.lost) {
          sfx.play('bump');
          hapticCue('warning');
          chrome.toast('天花板下降了一行！', 1200);
        }
        dirty = true;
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
      if (token !== roundToken) return;
      if (kind === 'win') {
        setText(modalEyebrow, 'YOU WIN');
        setText(modalTitle, '泡泡清空！');
        setText(modalText, `用了 ${state.shots} 发 · 震落 ${state.dropped} 个泡泡`);
      } else {
        setText(modalEyebrow, 'GAME OVER');
        setText(modalTitle, '泡泡触底啦');
        setText(modalText, `打爆 ${state.popped} 个 · 震落 ${state.dropped} 个泡泡`);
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
    if (best !== lastBest) {
      lastBest = best;
      setText(bestEl, String(best));
    }
    const left = occupiedCount(state);
    if (left !== lastLeft) {
      lastLeft = left;
      setText(leftEl, String(left));
    }
  }

  // ---------- flow ----------

  function aimAt(x: number, y: number): void {
    if (state.status !== 'playing') return;
    const deg = (Math.atan2(x - SHOOTER_X, SHOOTER_Y - y) * 180) / Math.PI;
    const res = kernelBubble.dispatch(state, { type: 'aim', deg });
    if (!res.events.some((e) => e.type === 'invalid')) state = res.state;
  }

  function shoot(): void {
    if (state.status !== 'playing' || state.flying) return;
    sfx.unlock();
    const res = kernelBubble.dispatch(state, { type: 'shoot' });
    if (res.events.some((e) => e.type === 'invalid')) return;
    state = res.state;
    sfx.play('select');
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
    activePointer = null;
    snapFlashMs = 0;
    snapFlashCell = null;
    state = kernelBubble.createInitialState(newSeed(), cfg);
    lastScore = -1;
    lastLeft = -1;
    updateStats();
    draw();
  }

  // ---------- canvas drawing (logical world 360 × 640) ----------

  function drawBubble(cx: number, cy: number, r: number, color: BubbleColor, ring?: string): void {
    const c = ctx as CanvasRenderingContext2D;
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fillStyle = BUBBLE_COLOR_HEX[color];
    c.fill();
    c.lineWidth = Math.max(1.2, r * 0.12);
    c.strokeStyle = ring ?? 'rgba(0, 0, 0, 0.2)';
    c.stroke();
    // glossy highlight
    c.save();
    c.globalAlpha = 0.55;
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.ellipse(cx - r * 0.32, cy - r * 0.36, r * 0.28, r * 0.17, -0.6, 0, Math.PI * 2);
    c.fill();
    c.restore();
    // lower rim shade
    c.save();
    c.globalAlpha = 0.22;
    c.strokeStyle = '#000000';
    c.lineWidth = Math.max(1, r * 0.1);
    c.beginPath();
    c.arc(cx, cy, r * 0.74, 0.25 * Math.PI, 0.75 * Math.PI);
    c.stroke();
    c.restore();
  }

  /** Dotted aim preview with one wall bounce, stopping at ceiling or the first bubble hit. */
  function traceAim(): { x: number; y: number }[] {
    const pts: { x: number; y: number }[] = [];
    if (!state.guide || state.status !== 'playing' || state.flying) return pts;
    const rad = (state.angleDeg * Math.PI) / 180;
    let dx = Math.sin(rad);
    let dy = -Math.cos(rad);
    let x = SHOOTER_X + dx * 26;
    let y = SHOOTER_Y + dy * 26;
    const step = 6;
    const stopDist = 2 * R - 1.5;
    for (let i = 0; i < 160; i++) {
      x += dx * step;
      y += dy * step;
      if (x - R < 0) {
        x = R;
        dx = Math.abs(dx);
      } else if (x + R > WORLD_W) {
        x = WORLD_W - R;
        dx = -Math.abs(dx);
      }
      if (y - R <= TOP) {
        pts.push({ x, y: TOP + R });
        break;
      }
      let hit = false;
      for (let r = 0; r < state.rows.length && !hit; r++) {
        const row = state.rows[r]!;
        const cy = rowCenterY(r);
        if (Math.abs(cy - y) > 2 * R) continue;
        for (let col = 0; col < row.cells.length; col++) {
          if (row.cells[col] === null) continue;
          const cx = cellCenterX(row.odd, col);
          if ((cx - x) * (cx - x) + (cy - y) * (cy - y) < stopDist * stopDist) {
            hit = true;
            break;
          }
        }
      }
      if (hit) break;
      if (i % 4 === 3) pts.push({ x, y });
    }
    return pts;
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    const now = performance.now();

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = palette.bg;
    c.fillRect(0, 0, canvas.width, canvas.height);
    view.applyCanvasTransform(c);

    // background
    const bg = c.createLinearGradient(0, 0, 0, WORLD_H);
    bg.addColorStop(0, palette.bgGlow);
    bg.addColorStop(0.55, palette.bg);
    bg.addColorStop(1, palette.bg);
    c.fillStyle = bg;
    c.fillRect(0, 0, WORLD_W, WORLD_H);

    // faint playfield dots
    c.save();
    c.globalAlpha = 0.45;
    c.fillStyle = palette.surface3;
    for (let i = 0; i < 14; i++) {
      const dx = 14 + ((i * 71 + 19) % 332);
      const dy = 70 + ((i * 109 + 37) % 480);
      c.beginPath();
      c.arc(dx, dy, 1.3, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();

    // ceiling beam
    c.fillStyle = palette.surface2;
    c.fillRect(0, 0, WORLD_W, TOP - 4);
    c.fillStyle = palette.surface3;
    c.fillRect(0, TOP - 6, WORLD_W, 4);
    c.save();
    c.globalAlpha = 0.75;
    c.fillStyle = palette.accentStrong;
    c.fillRect(0, TOP - 2, WORLD_W, 2);
    c.restore();

    // danger line
    c.save();
    c.globalAlpha = 0.55;
    c.strokeStyle = palette.accentStrong;
    c.lineWidth = 1.8;
    c.setLineDash([8, 8]);
    c.beginPath();
    c.moveTo(6, DEATH_LINE_Y);
    c.lineTo(WORLD_W - 6, DEATH_LINE_Y);
    c.stroke();
    c.setLineDash([]);
    c.font = '600 10px system-ui, -apple-system, sans-serif';
    c.textAlign = 'right';
    c.textBaseline = 'bottom';
    c.fillStyle = palette.accentStrong;
    c.fillText('警戒线', WORLD_W - 8, DEATH_LINE_Y - 4);
    c.restore();

    // aim guide
    for (const p of traceAim()) {
      c.beginPath();
      c.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
      c.fillStyle = palette.textDim;
      c.globalAlpha = 0.6;
      c.fill();
      c.globalAlpha = 1;
    }

    // grid bubbles
    for (let r = 0; r < state.rows.length; r++) {
      const row = state.rows[r]!;
      const cy = rowCenterY(r);
      for (let col = 0; col < row.cells.length; col++) {
        const color = row.cells[col];
        if (!color) continue;
        const cx = cellCenterX(row.odd, col);
        const flash = snapFlashCell && snapFlashCell.row === r && snapFlashCell.col === col && snapFlashMs > 0;
        drawBubble(cx, cy, R - 0.7, color, flash ? palette.accentStrong : undefined);
        if (flash) {
          c.save();
          c.globalAlpha = (snapFlashMs / 220) * 0.8;
          c.beginPath();
          c.arc(cx, cy, R + 2, 0, Math.PI * 2);
          c.lineWidth = 2.4;
          c.strokeStyle = palette.accentStrong;
          c.stroke();
          c.restore();
        }
      }
    }

    // flying bubble
    if (state.flying) {
      drawBubble(state.flying.x, state.flying.y, R, state.flying.color, 'rgba(0,0,0,0.28)');
    }

    // shooter base
    c.beginPath();
    c.arc(SHOOTER_X, SHOOTER_Y, 27, 0, Math.PI * 2);
    c.fillStyle = palette.surface2;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = palette.surface3;
    c.stroke();

    // barrel
    const rad = (state.angleDeg * Math.PI) / 180;
    const bx = Math.sin(rad);
    const by = -Math.cos(rad);
    c.save();
    c.lineCap = 'round';
    c.lineWidth = 10;
    c.strokeStyle = palette.accentStrong;
    c.beginPath();
    c.moveTo(SHOOTER_X + bx * 6, SHOOTER_Y + by * 6);
    c.lineTo(SHOOTER_X + bx * 36, SHOOTER_Y + by * 36);
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.beginPath();
    c.moveTo(SHOOTER_X + bx * 10, SHOOTER_Y + by * 10);
    c.lineTo(SHOOTER_X + bx * 32, SHOOTER_Y + by * 32);
    c.stroke();
    c.restore();

    // loaded bubble at the barrel tip (always the current colour; updates when firing)
    const pulse = reducedMotion ? 0 : Math.sin(now / 240) * 1.2;
    drawBubble(SHOOTER_X + bx * 26, SHOOTER_Y + by * 26, R + pulse * 0.25, state.current, 'rgba(0,0,0,0.28)');

    // hub cap
    c.beginPath();
    c.arc(SHOOTER_X, SHOOTER_Y, 7, 0, Math.PI * 2);
    c.fillStyle = palette.surface3;
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = palette.textDim;
    c.stroke();

    // next bubble preview
    const nx = SHOOTER_X + 92;
    const ny = SHOOTER_Y + 2;
    c.save();
    c.globalAlpha = 0.9;
    drawBubble(nx, ny, 11, state.next);
    c.restore();
    c.save();
    c.font = '600 10px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = palette.textDim;
    c.fillText('下一个', nx, ny + 23);
    c.restore();

    // shots until the ceiling drops
    c.save();
    c.font = '600 11px system-ui, -apple-system, sans-serif';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = palette.textDim;
    c.fillText(`下压 ${Math.max(0, state.pushEvery - state.shotsSincePush)} 发`, 14, SHOOTER_Y + 4);
    c.restore();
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
    const p = view.clientToLogical(e.clientX, e.clientY, stageEl.getBoundingClientRect());
    if (!p.insideViewport) return;
    aimAt(p.x, p.y);
    shoot();
  });
  stageEl.addEventListener('pointermove', (e) => {
    const held = e.pointerType === 'mouse' ? e.buttons > 0 : activePointer === e.pointerId;
    if (!held) return;
    const p = view.clientToLogical(e.clientX, e.clientY, stageEl.getBoundingClientRect());
    if (!p.insideViewport) return;
    aimAt(p.x, p.y);
  });
  const releasePointer = (e: PointerEvent): void => {
    if (activePointer === e.pointerId) activePointer = null;
  };
  stageEl.addEventListener('pointerup', releasePointer);
  stageEl.addEventListener('pointercancel', releasePointer);
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'a' || k === 'd') {
      e.preventDefault();
      sfx.unlock();
      const dir = k === 'ArrowRight' || k === 'd' ? 1 : -1;
      if (state.status === 'playing') {
        const next = Math.max(-MAX_ANGLE_DEG, Math.min(MAX_ANGLE_DEG, state.angleDeg + dir * 4));
        state = kernelBubble.dispatch(state, { type: 'aim', deg: next }).state;
      }
      return;
    }
    if (e.code === 'Space' || e.key === 'Enter') {
      e.preventDefault();
      sfx.unlock();
      shoot();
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
  chrome.toast(
    `配色：${cfg.colors} 色 · 每 ${cfg.pushEvery} 发下压${cfg.guide ? ' · 瞄准辅助开启' : ''}`,
    1900,
  );
}