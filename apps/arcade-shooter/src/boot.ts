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
  kernelShooter,
  normalizeConfigShooter,
  type ConfigShooter,
  type EnemyKind,
  type ShooterDensity,
  type ShooterDifficulty,
  type StateShooter,
} from '@games/kernel-shooter';

export type GameShooterOptions = ConfigShooter;

export interface BootShooterConfig {
  brand: BrandConfig;
  game?: GameShooterOptions;
}

const DIFF_LABEL: Record<ShooterDifficulty, string> = { easy: '轻松', normal: '标准', hard: '硬核' };
const DENSITY_LABEL: Record<ShooterDensity, string> = { sparse: '稀疏', normal: '标准', dense: '密集' };
const KEY_SPEED = 360;
const ENEMY_BULLET_COLOR = '#e0525f';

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

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
}

export function bootShooter({ brand, game }: BootShooterConfig): void {
  const cfg = normalizeConfigShooter(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'pulse' });
  const bestSlot = `shooter:best:${cfg.difficulty}:${cfg.density}:${cfg.powerups ? 'on' : 'off'}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;
  let reducedMotion = prefersReducedMotion();

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const scoreEl = $('#score');
  const bestEl = $('#best');
  const livesEl = $('#lives');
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

  const view = new VirtualStage({
    logicalWidth: WORLD_W,
    logicalHeight: WORLD_H,
    mode: 'contain',
    safeInset: { top: 8, right: 8, bottom: 8, left: 8 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateShooter = kernelShooter.createInitialState(newSeed(), cfg);
  let endTimer: number | undefined;
  let roundToken = 0;
  let roundEnded = false;
  let palette: Palette;
  let lastDpr = window.devicePixelRatio || 1;
  let lastFrame = performance.now();
  let particles: Particle[] = [];
  let lastScore = -1;
  let lastLives = -1;
  let lastBest = -1;
  let activePointer: number | null = null;
  const keyDown = new Set<string>();

  function readPalette(): Palette {
    const cs = getComputedStyle(document.documentElement);
    const get = (name: string, fallback: string): string => cs.getPropertyValue(name).trim() || fallback;
    return {
      bg: get('--bg', '#070b18'),
      bgGlow: get('--bg-glow', '#12203a'),
      surface: get('--surface', '#101827'),
      surface2: get('--surface-2', '#18233a'),
      surface3: get('--surface-3', '#26344f'),
      text: get('--text', '#e8eefc'),
      textDim: get('--text-dim', '#93a2c4'),
      accent: get('--accent', '#38bdf8'),
      accentStrong: get('--accent-strong', '#0ea5e9'),
      accentSoft: get('--accent-soft', 'rgba(56, 189, 248, 0.16)'),
      accentInk: get('--accent-ink', '#04131f'),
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
    if (reduced) particles = [];
    draw();
  });

  // ---------- simulation ----------

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => {
        const now = performance.now();
        const pdt = Math.min(50, Math.max(0, now - lastFrame));
        lastFrame = now;
        if (!reducedMotion && particles.length > 0) {
          const alive: Particle[] = [];
          for (const p of particles) {
            const life = p.life - pdt;
            if (life <= 0) continue;
            alive.push({ ...p, life, x: p.x + (p.vx * pdt) / 1000, y: p.y + (p.vy * pdt) / 1000, vy: p.vy + 120 * (pdt / 1000) });
          }
          particles = alive;
        }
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
      onError: (error) => console.error('[shooter] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  function explosion(x: number, y: number, big: boolean): void {
    const count = big ? 14 : 7;
    const base = (state.score % 7) * 0.4;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + base;
      const sp = (big ? 130 : 95) + (i % 3) * 34;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        life: big ? 460 : 340,
        max: big ? 460 : 340,
        size: big ? 3.4 : 2.4,
        color: i % 3 === 0 ? palette.accent : i % 3 === 1 ? palette.accentStrong : palette.textDim,
      });
    }
    if (particles.length > 80) particles = particles.slice(particles.length - 80);
  }

  function stepSim(dtMs: number): void {
    if (state.status !== 'playing') return;
    const dx = (keyDown.has('ArrowRight') || keyDown.has('d') ? 1 : 0) - (keyDown.has('ArrowLeft') || keyDown.has('a') ? 1 : 0);
    const dy = (keyDown.has('ArrowDown') || keyDown.has('s') ? 1 : 0) - (keyDown.has('ArrowUp') || keyDown.has('w') ? 1 : 0);
    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy) || 1;
      const move = (KEY_SPEED * dtMs) / 1000;
      state = kernelShooter.dispatch(state, {
        type: 'moveTo',
        x: state.player.tx + (dx / len) * move,
        y: state.player.ty + (dy / len) * move,
      }).state;
    }
    const res = kernelShooter.tick!(state, dtMs);
    state = res.state;
    if (res.events.length === 0) return;
    let dirty = false;
    for (const ev of res.events) {
      if (ev.type === 'hit') {
        if (ev.destroyed) {
          sfx.play(ev.kind === 'gunship' ? 'score' : 'match');
          hapticCue(ev.kind === 'gunship' ? 'combo' : 'tap');
          explosion(ev.x, ev.y, ev.kind === 'gunship');
          if (state.score > best) {
            best = state.score;
            store.save(bestSlot, best);
          }
          dirty = true;
        } else {
          sfx.play('hit');
        }
      } else if (ev.type === 'enemyShoot') {
        sfx.play('tick');
      } else if (ev.type === 'pickup') {
        sfx.play('gold');
        hapticCue('success');
        if (ev.kind === 'power') {
          chrome.toast(ev.weaponLevel >= 3 ? `火力 Lv.${ev.weaponLevel} 已满` : `火力升至 Lv.${ev.weaponLevel}`, 1300);
        } else {
          chrome.toast('护盾已启动', 1300);
        }
      } else if (ev.type === 'shieldBreak') {
        sfx.play('bump');
        hapticCue('warning');
        chrome.toast('护盾被击破', 1200);
      } else if (ev.type === 'hitPlayer') {
        sfx.play('fail');
        hapticCue('fail');
        if (!reducedMotion) pulseClass(stageEl, 'is-shake');
        explosion(state.player.x, state.player.y, true);
        dirty = true;
      } else if (ev.type === 'over') {
        handleOver();
        dirty = true;
      }
    }
    if (dirty) updateStats();
  }

  function handleOver(): void {
    if (roundEnded) return;
    roundEnded = true;
    sfx.play('over');
    if (best > bestAtStart && state.score >= best) sfx.play('record', { delay: 0.25 });
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken || state.status !== 'lost') return;
      setText(modalText, `难度 ${DIFF_LABEL[cfg.difficulty]} · 击落 ${state.kills} 架敌机`);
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

  // ---------- flow ----------

  function movePointer(x: number, y: number): void {
    if (state.status === 'lost') return;
    const res = kernelShooter.dispatch(state, { type: 'moveTo', x, y });
    if (!res.events.some((e) => e.type === 'invalid')) state = res.state;
  }

  function applyPointer(e: PointerEvent): void {
    const p = view.clientToLogical(e.clientX, e.clientY, stageEl.getBoundingClientRect());
    if (!p.insideViewport) return;
    const lift = e.pointerType === 'mouse' ? 0 : 26;
    movePointer(p.x, p.y - lift);
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    bestAtStart = best;
    particles = [];
    activePointer = null;
    state = kernelShooter.createInitialState(newSeed(), cfg);
    lastScore = -1;
    lastLives = -1;
    updateStats();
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

  function drawEnemy(kind: EnemyKind, x: number, y: number, r: number, hp: number, hpMax: number): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.lineWidth = 2;
    c.strokeStyle = palette.text;
    if (kind === 'scout') {
      c.beginPath();
      c.moveTo(x, y + r);
      c.lineTo(x - r, y - r * 0.62);
      c.lineTo(x, y - r * 0.18);
      c.lineTo(x + r, y - r * 0.62);
      c.closePath();
      c.fillStyle = palette.text;
      c.fill();
      c.beginPath();
      c.arc(x, y + r * 0.18, 2.4, 0, Math.PI * 2);
      c.fillStyle = palette.accentStrong;
      c.fill();
    } else if (kind === 'zig') {
      c.beginPath();
      c.moveTo(x, y - r);
      c.lineTo(x + r, y);
      c.lineTo(x, y + r);
      c.lineTo(x - r, y);
      c.closePath();
      c.fillStyle = palette.textDim;
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(x, y - r * 0.45);
      c.lineTo(x + r * 0.45, y);
      c.lineTo(x, y + r * 0.45);
      c.lineTo(x - r * 0.45, y);
      c.closePath();
      c.fillStyle = palette.bg;
      c.fill();
    } else {
      c.beginPath();
      c.moveTo(x - r, y);
      c.lineTo(x - r * 0.58, y - r * 0.82);
      c.lineTo(x + r * 0.58, y - r * 0.82);
      c.lineTo(x + r, y);
      c.lineTo(x + r * 0.58, y + r * 0.82);
      c.lineTo(x - r * 0.58, y + r * 0.82);
      c.closePath();
      c.fillStyle = palette.text;
      c.fill();
      c.beginPath();
      c.arc(x, y, r * 0.42, 0, Math.PI * 2);
      c.fillStyle = palette.accentStrong;
      c.fill();
      c.strokeStyle = palette.bg;
      c.lineWidth = 1.5;
      c.stroke();
      // twin wing cannons
      c.fillStyle = palette.textDim;
      c.fillRect(x - r * 0.82, y + r * 0.3, 4, r * 0.5);
      c.fillRect(x + r * 0.82 - 4, y + r * 0.3, 4, r * 0.5);
    }
    c.restore();
    // hp bar for damaged multi-hit enemies
    if (hpMax > 1 && hp < hpMax) {
      const bw = r * 2;
      const bx = x - r;
      const by = y - r - 10;
      rr(bx, by, bw, 4, 2);
      c.fillStyle = palette.surface3;
      c.fill();
      rr(bx, by, Math.max(2, (bw * hp) / hpMax), 4, 2);
      c.fillStyle = palette.accent;
      c.fill();
    }
  }

  function drawDrop(kind: 'power' | 'shield', x: number, y: number, r: number): void {
    const c = ctx as CanvasRenderingContext2D;
    rr(x - r, y - r, r * 2, r * 2, 6);
    c.fillStyle = kind === 'power' ? palette.accent : palette.surface;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = palette.accentStrong;
    c.stroke();
    c.font = '700 13px system-ui, -apple-system, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = kind === 'power' ? palette.accentInk : palette.accentStrong;
    c.fillText(kind === 'power' ? 'P' : 'S', x, y + 0.8);
  }

  function drawShip(now: number): void {
    const c = ctx as CanvasRenderingContext2D;
    const p = state.player;
    const blink = state.invulnMs > 0 && Math.floor(now / 90) % 2 === 0;
    c.save();
    if (blink) c.globalAlpha = 0.32;

    // engine flame
    const flame = reducedMotion ? 7 : 8 + Math.sin(now / 45) * 3;
    c.beginPath();
    c.moveTo(p.x - 6, p.y + 12);
    c.lineTo(p.x, p.y + 14 + flame);
    c.lineTo(p.x + 6, p.y + 12);
    c.closePath();
    c.fillStyle = palette.accentSoft;
    c.fill();
    c.beginPath();
    c.moveTo(p.x - 3, p.y + 12);
    c.lineTo(p.x, p.y + 11 + flame * 0.6);
    c.lineTo(p.x + 3, p.y + 12);
    c.closePath();
    c.fillStyle = palette.accent;
    c.fill();

    // hull
    c.beginPath();
    c.moveTo(p.x, p.y - 19);
    c.lineTo(p.x + 7, p.y - 3);
    c.lineTo(p.x + 17, p.y + 9);
    c.lineTo(p.x + 7, p.y + 7);
    c.lineTo(p.x + 4, p.y + 13);
    c.lineTo(p.x - 4, p.y + 13);
    c.lineTo(p.x - 7, p.y + 7);
    c.lineTo(p.x - 17, p.y + 9);
    c.lineTo(p.x - 7, p.y - 3);
    c.closePath();
    c.fillStyle = palette.accent;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = palette.text;
    c.stroke();

    // wing stripes
    c.save();
    c.globalAlpha = 0.6;
    c.fillStyle = palette.accentStrong;
    c.fillRect(p.x - 15, p.y + 4.5, 7, 2.6);
    c.fillRect(p.x + 8, p.y + 4.5, 7, 2.6);
    c.restore();

    // cockpit
    c.beginPath();
    c.arc(p.x, p.y - 5, 4.2, 0, Math.PI * 2);
    c.fillStyle = palette.surface;
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = palette.text;
    c.stroke();

    c.restore();

    // shield bubble
    if (state.shield) {
      c.save();
      c.globalAlpha = reducedMotion ? 0.75 : 0.55 + Math.sin(now / 180) * 0.2;
      c.beginPath();
      c.arc(p.x, p.y - 1, 30, 0, Math.PI * 2);
      c.lineWidth = 2.2;
      c.strokeStyle = palette.accent;
      c.setLineDash([7, 5]);
      c.stroke();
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

    // deep background gradient
    const bg = c.createLinearGradient(0, 0, 0, WORLD_H);
    bg.addColorStop(0, palette.bg);
    bg.addColorStop(0.45, palette.bgGlow);
    bg.addColorStop(1, palette.bg);
    c.fillStyle = bg;
    c.fillRect(0, 0, WORLD_W, WORLD_H);

    // scrolling star dust (static when reduced motion)
    c.save();
    c.fillStyle = palette.textDim;
    for (let i = 0; i < 26; i++) {
      const sx = 8 + ((i * 67 + 13) % (WORLD_W - 16));
      const speed = 0.03 + (i % 3) * 0.022;
      const sy = reducedMotion ? (i * 113 + 41) % WORLD_H : ((i * 113 + 41) + state.elapsedMs * speed) % WORLD_H;
      c.globalAlpha = 0.16 + (i % 3) * 0.08;
      c.beginPath();
      c.arc(sx, sy, 1 + (i % 2) * 0.7, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();

    // side rails
    c.save();
    c.globalAlpha = 0.5;
    c.fillStyle = palette.surface3;
    c.fillRect(0, 0, 2, WORLD_H);
    c.fillRect(WORLD_W - 2, 0, 2, WORLD_H);
    c.restore();

    // pickups
    for (const d of state.drops) drawDrop(d.kind, d.x, d.y, d.r);

    // enemies
    for (const e of state.enemies) drawEnemy(e.kind, e.x, e.y, e.r, e.hp, e.hpMax);

    // player bullets
    c.fillStyle = palette.accentStrong;
    for (const b of state.bullets) {
      rr(b.x - 2.2, b.y - 6, 4.4, 12, 2.2);
      c.fill();
    }

    // particles (explosions)
    for (const p of particles) {
      c.save();
      c.globalAlpha = Math.max(0, p.life / p.max);
      c.fillStyle = p.color;
      c.beginPath();
      c.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    // enemy bullets
    for (const b of state.enemyBullets) {
      c.beginPath();
      c.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      c.fillStyle = ENEMY_BULLET_COLOR;
      c.fill();
      c.beginPath();
      c.arc(b.x - 1.2, b.y - 1.2, b.r * 0.36, 0, Math.PI * 2);
      c.fillStyle = 'rgba(255,255,255,0.65)';
      c.fill();
    }

    // player ship
    drawShip(now);

    // in-canvas weapon / shield readout (bottom row is below the ship's lowest reach)
    c.save();
    c.font = '600 12px system-ui, -apple-system, sans-serif';
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillStyle = palette.textDim;
    c.fillText(`火力 Lv.${state.weaponLevel}`, 12, WORLD_H - 14);
    if (state.shield) {
      c.textAlign = 'right';
      c.fillStyle = palette.accent;
      c.fillText('护盾 ●', WORLD_W - 12, WORLD_H - 14);
    }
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
      /* pointer capture is best-effort */
    }
    applyPointer(e);
  });
  stageEl.addEventListener('pointermove', (e) => {
    if (activePointer !== e.pointerId) return;
    applyPointer(e);
  });
  const releasePointer = (e: PointerEvent): void => {
    if (activePointer === e.pointerId) activePointer = null;
  };
  stageEl.addEventListener('pointerup', releasePointer);
  stageEl.addEventListener('pointercancel', releasePointer);
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown' || k === 'a' || k === 'd' || k === 'w' || k === 's') {
      e.preventDefault();
      sfx.unlock();
      keyDown.add(k);
      return;
    }
    if (k === 'r') newGame();
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    keyDown.delete(k);
  });
  window.addEventListener('blur', () => {
    keyDown.clear();
    activePointer = null;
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
    `难度：${DIFF_LABEL[cfg.difficulty]} · 密度：${DENSITY_LABEL[cfg.density]}${cfg.powerups ? ' · 道具开启' : ''}`,
    1800,
  );
}