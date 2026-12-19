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
  PONG_AI_W,
  PONG_AI_Y,
  PONG_BALL_R,
  PONG_H,
  PONG_PLAYER_W,
  PONG_PLAYER_Y,
  PONG_W,
  createStatePong,
  dispatchPong,
  normalizeConfigPong,
  tickPong,
  type ConfigPong,
  type PongAi,
  type PongEvent,
  type PongTarget,
  type StatePong,
} from '@games/kernel-pong';

export interface GamePongOptions {
  ai?: PongAi;
  target?: PongTarget;
}

export interface BootPongConfig {
  brand: BrandConfig;
  game?: GamePongOptions;
}

const AI_LABEL: Record<PongAi, string> = { easy: '悠闲', normal: '标准', hard: '硬核' };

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

interface TrailDot {
  x: number;
  y: number;
}

export function bootPong({ brand, game }: BootPongConfig): void {
  const cfg: ConfigPong = normalizeConfigPong(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'pulse' });
  const bestSlot = `arcade-pong:best:${cfg.ai}:${cfg.target}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  const reducedMotion = prefersReducedMotion();

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#serve-tip');
  const pScoreEl = $('#p-score');
  const aScoreEl = $('#a-score');
  const rallyEl = $('#rally');
  const targetEl = $('#target');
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
    logicalWidth: PONG_W,
    logicalHeight: PONG_H,
    mode: 'contain',
    safeInset: { top: 8, right: 8, bottom: 8, left: 8 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StatePong = createStatePong(newSeed(), cfg);
  let bestAtStart = best;
  let endTimer: number | undefined;
  let roundToken = 0;
  let roundEnded = false;
  let palette: Palette;
  let lastTip = '';
  let lastHud = '';
  const trail: TrailDot[] = [];
  const keys = new Set<string>();
  let dragging = false;

  function readPalette(): Palette {
    const cs = getComputedStyle(document.documentElement);
    const get = (name: string, fallback: string): string => cs.getPropertyValue(name).trim() || fallback;
    return {
      bg: get('--bg', '#f0faf7'),
      bgGlow: get('--bg-glow', '#dcf5ee'),
      surface: get('--surface', '#ffffff'),
      surface2: get('--surface-2', '#e6f5f0'),
      surface3: get('--surface-3', '#d2ebe3'),
      text: get('--text', '#233a34'),
      textDim: get('--text-dim', '#6b8a81'),
      accent: get('--accent', '#14b8a6'),
      accentStrong: get('--accent-strong', '#0d9488'),
      accentSoft: get('--accent-soft', 'rgba(20,184,166,0.16)'),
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
    },
  });
  palette = readPalette();
  watchReducedMotion(() => draw());

  // ---------- simulation ----------

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => draw(),
      onError: (error) => console.error('[pong] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  function updateHud(): void {
    const sig = `${state.playerScore}:${state.aiScore}:${state.rally}:${cfg.target}`;
    if (sig !== lastHud) {
      lastHud = sig;
      setText(pScoreEl, String(state.playerScore));
      setText(aScoreEl, String(state.aiScore));
      setText(rallyEl, String(state.rally));
      setText(targetEl, String(cfg.target));
    }
  }

  function updateTip(): void {
    let tip = '';
    if (state.status === 'over') tip = '比赛结束';
    else if (state.serveMs > 0) tip = `准备发球 ${(state.serveMs / 1000).toFixed(1)}s`;
    if (tip !== lastTip) {
      lastTip = tip;
      setText(tipEl, tip);
      tipEl.classList.toggle('is-hidden', tip === '');
    }
  }

  function handleEvents(events: PongEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'serve') {
        sfx.play('tick');
        trail.length = 0;
      } else if (ev.type === 'wall') {
        sfx.play('click', { semitone: 4 });
      } else if (ev.type === 'paddle') {
        sfx.play('flip', { semitone: Math.min(ev.rally, 8) * 2 });
        hapticCue(ev.rally >= 6 ? 'combo' : 'tap');
        pulseClass(rallyEl, 'is-bumped');
      } else if (ev.type === 'point') {
        const playerWon = ev.winner === 'player';
        sfx.play(playerWon ? 'score' : 'miss');
        hapticCue(playerWon ? 'success' : 'fail');
        pulseClass(playerWon ? pScoreEl : aScoreEl, 'is-bumped');
        chrome.toast(playerWon ? '漂亮！你得 1 分' : '对手得 1 分', 850);
        trail.length = 0;
      } else if (ev.type === 'over') {
        handleOver(ev.winner);
      }
    }
    updateHud();
  }

  function stepSim(dtMs: number): void {
    if (state.status !== 'playing') {
      updateTip();
      return;
    }
    let dir = 0;
    if (keys.has('left')) dir -= 1;
    if (keys.has('right')) dir += 1;
    if (dir !== 0) {
      const res = dispatchPong(state, { type: 'move', x: state.playerX + dir * 440 * (dtMs / 1000) });
      state = res.state;
    }
    trail.push({ x: state.ball.x, y: state.ball.y });
    if (trail.length > 7) trail.shift();
    const res = tickPong(state, dtMs);
    state = res.state;
    if (res.events.length > 0) handleEvents(res.events);
    updateHud();
    updateTip();
  }

  function handleOver(winner: 'player' | 'ai'): void {
    if (roundEnded) return;
    roundEnded = true;
    const playerWon = winner === 'player';
    let record = false;
    if (playerWon) {
      best += 1;
      if (best > bestAtStart) {
        record = true;
        store.save(bestSlot, best);
      }
    }
    sfx.play(playerWon ? 'win' : 'over');
    hapticCue(playerWon ? 'success' : 'fail');
    if (record) sfx.play('record', { delay: 0.3 });
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, playerWon ? 'YOU WIN' : 'AI WINS');
      setText(modalTitle, playerWon ? '拿下比赛！' : '对手先到目标分');
      setText(
        modalText,
        `比分 ${state.playerScore}:${state.aiScore} · 最长连拍 ${state.bestRally}${record ? ' · 新冠军！' : ''}`,
      );
      setText(modalScore, String(state.playerScore));
      setText(modalBest, String(best));
      dialog.open();
    }, 520);
  }

  // ---------- flow ----------

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    keys.clear();
    dragging = false;
    trail.length = 0;
    bestAtStart = best;
    state = createStatePong(newSeed(), cfg);
    lastHud = '';
    lastTip = '';
    updateHud();
    updateTip();
    chrome.toast(`${AI_LABEL[cfg.ai]}电脑 · 先到 ${cfg.target} 分`, 1600);
    draw();
  }

  // ---------- canvas drawing (logical world 360 × 520) ----------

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
    c.fillStyle = palette.bg;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.restore();

    const bg = c.createLinearGradient(0, 0, 0, PONG_H);
    bg.addColorStop(0, palette.bgGlow);
    bg.addColorStop(0.55, palette.bg);
    bg.addColorStop(1, palette.bg);
    c.fillStyle = bg;
    c.fillRect(0, 0, PONG_W, PONG_H);

    // Court markings.
    c.save();
    c.strokeStyle = palette.surface3;
    c.lineWidth = 3;
    rr(10, 10, PONG_W - 20, PONG_H - 20, 14);
    c.stroke();
    c.setLineDash([9, 11]);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(22, PONG_H / 2);
    c.lineTo(PONG_W - 22, PONG_H / 2);
    c.stroke();
    c.setLineDash([]);
    c.beginPath();
    c.arc(PONG_W / 2, PONG_H / 2, 44, 0, Math.PI * 2);
    c.stroke();
    c.restore();

    // Faint watermark score.
    c.save();
    c.globalAlpha = 0.16;
    c.fillStyle = palette.textDim;
    c.font = '800 54px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(`${state.aiScore}  :  ${state.playerScore}`, PONG_W / 2, PONG_H / 2 - 62);
    c.restore();

    // Ball trail.
    if (!reducedMotion && state.serveMs === 0) {
      for (let i = 0; i < trail.length; i++) {
        const t = trail[i] as TrailDot;
        const a = (i + 1) / trail.length;
        c.save();
        c.globalAlpha = a * 0.2;
        c.fillStyle = palette.accent;
        c.beginPath();
        c.arc(t.x, t.y, PONG_BALL_R * (0.35 + a * 0.55), 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }

    // AI paddle (top).
    const aiX = state.aiX - PONG_AI_W / 2;
    rr(aiX, PONG_AI_Y - 6, PONG_AI_W, 12, 6);
    c.fillStyle = palette.accentStrong;
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.32)';
    rr(aiX + 7, PONG_AI_Y - 3.5, PONG_AI_W - 14, 3, 1.5);
    c.fill();

    // Player paddle (bottom).
    const pX = state.playerX - PONG_PLAYER_W / 2;
    rr(pX, PONG_PLAYER_Y - 6, PONG_PLAYER_W, 12, 6);
    c.fillStyle = palette.accent;
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.36)';
    rr(pX + 8, PONG_PLAYER_Y - 3.5, PONG_PLAYER_W - 16, 3, 1.5);
    c.fill();

    // Ball shadow.
    const b = state.ball;
    c.save();
    c.globalAlpha = 0.16;
    c.fillStyle = palette.text;
    c.beginPath();
    c.ellipse(b.x, Math.min(PONG_H - 18, b.y + 10), b.r * 0.95, b.r * 0.45, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Ball.
    c.beginPath();
    c.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    c.fillStyle = palette.surface;
    c.fill();
    c.lineWidth = 2.4;
    c.strokeStyle = palette.text;
    c.stroke();
    c.beginPath();
    c.arc(b.x - 2, b.y - 2, b.r * 0.38, 0, Math.PI * 2);
    c.fillStyle = palette.accent;
    c.fill();

    // Serve pulse ring.
    if (state.serveMs > 0 && state.status === 'playing') {
      const p = 1 - Math.min(1, state.serveMs / 900);
      c.save();
      c.globalAlpha = 0.4 * (1 - p);
      c.strokeStyle = palette.accentStrong;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(PONG_W / 2, PONG_H / 2, 14 + p * 42, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
  }

  // ---------- input ----------

  function moveFromPointer(e: PointerEvent): void {
    if (state.status !== 'playing') return;
    const rect = stageEl.getBoundingClientRect();
    const pointer = view.clientToLogical(e.clientX, e.clientY, rect);
    if (!pointer.insideViewport) return;
    const res = dispatchPong(state, { type: 'move', x: pointer.x });
    if (res.state !== state) state = res.state;
  }

  stageEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sfx.unlock();
    dragging = true;
    try {
      stageEl.setPointerCapture(e.pointerId);
    } catch {
      /* pointer capture is best-effort */
    }
    moveFromPointer(e);
  });
  stageEl.addEventListener('pointermove', (e) => {
    if (!dragging && e.pointerType !== 'mouse') return;
    e.preventDefault();
    moveFromPointer(e);
  });
  const endDrag = (e: PointerEvent): void => {
    dragging = false;
    try {
      if (stageEl.hasPointerCapture(e.pointerId)) stageEl.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };
  stageEl.addEventListener('pointerup', endDrag);
  stageEl.addEventListener('pointercancel', endDrag);
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') {
      keys.add('left');
      e.preventDefault();
      sfx.unlock();
    } else if (k === 'arrowright' || k === 'd') {
      keys.add('right');
      e.preventDefault();
      sfx.unlock();
    } else if (k === 'r') {
      newGame();
    }
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') keys.delete('left');
    else if (k === 'arrowright' || k === 'd') keys.delete('right');
  });
  window.addEventListener('blur', () => keys.clear());

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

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
  updateTip();
  loop.start();
  bindVisibilityPause(loop);
  chrome.toast(`${AI_LABEL[cfg.ai]}电脑 · 先到 ${cfg.target} 分`, 1800);
}