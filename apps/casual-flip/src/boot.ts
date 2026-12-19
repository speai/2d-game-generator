import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { VirtualStage } from '@games/render/virtual-stage';
import { clamp, cycle01, drawTimingMeter, GRADE_LABEL, type ZoneSpec } from '@games/timing';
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
  FLIP_CENTER_X,
  FLIP_GROUND_Y,
  FLIP_H,
  FLIP_HALF_H,
  FLIP_TUNING,
  FLIP_W,
  createStateFlip,
  dispatchFlip,
  flipRemaining,
  normalizeConfigFlip,
  tickFlip,
  type ConfigFlip,
  type FlipDifficulty,
  type FlipEvent,
  type FlipMode,
  type StateFlip,
} from '@games/kernel-flip';

export interface GameFlipOptions {
  mode?: FlipMode;
  difficulty?: FlipDifficulty;
}

export interface BootFlipConfig {
  brand: BrandConfig;
  game?: GameFlipOptions;
}

const DIFF_LABEL: Record<FlipDifficulty, string> = { easy: '轻松', normal: '标准', hard: '硬核' };
const MODE_LABEL: Record<FlipMode, string> = { classic: '经典十翻', endless: '无尽三命' };
const ZONE: ZoneSpec = { center: 0.5, halfWidth: 0.325, goodHalf: 0.16, perfectHalf: 0.05 };
const RESULT_PAUSE_MS = 700;
const OVER_MODAL_DELAY_MS = 700;
const META_W = 360;
const META_H = 520;
const METER = { x: 56, y: 462, w: 248, h: 16 };

interface Palette {
  bg: string;
  surface: string;
  surface2: string;
  surface3: string;
  text: string;
  textDim: string;
  accent: string;
  accentStrong: string;
  accentSoft: string;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
}

function rad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function bootFlip({ brand, game }: BootFlipConfig): void {
  const cfg: ConfigFlip = normalizeConfigFlip(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `flip:best:${cfg.mode}:${cfg.difficulty}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#aim-tip');
  const scoreEl = $('#score');
  const leftEl = $('#left');
  const comboEl = $('#combo');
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
    logicalWidth: FLIP_W,
    logicalHeight: FLIP_H,
    mode: 'contain',
    safeInset: { top: 6, right: 6, bottom: 6, left: 6 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateFlip = createStateFlip(newSeed(), cfg);
  let meterMs = 0;
  let pendingNext = false;
  let resultTimer = 0;
  let endTimer: number | undefined;
  let roundToken = 0;
  let roundEnded = false;
  let palette: Palette;
  let lastHud = '';
  let lastTip = '';
  let flash = 0;
  let shake = 0;
  const popups: Popup[] = [];

  function readPalette(): Palette {
    const cs = getComputedStyle(stageEl);
    const get = (name: string, fallback: string): string => cs.getPropertyValue(name).trim() || fallback;
    return {
      bg: get('--bg', '#faf8ef'),
      surface: get('--surface', '#ffffff'),
      surface2: get('--surface-2', '#f3eee4'),
      surface3: get('--surface-3', '#e7e0d3'),
      text: get('--text', '#3b332b'),
      textDim: get('--text-dim', '#8a7f72'),
      accent: get('--accent', '#f5a623'),
      accentStrong: get('--accent-strong', '#d97706'),
      accentSoft: get('--accent-soft', 'rgba(245,158,11,0.14)'),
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

  function pointerPosition(): number {
    if (state.phase !== 'ready') return 0.5;
    return cycle01(meterMs, FLIP_TUNING[state.difficulty].pointerPeriodMs);
  }

  function tipTextFor(): string {
    if (state.status === 'over') return '本局结束';
    if (state.phase === 'ready') return '指针到中间时点按，抛起瓶子';
    if (state.phase === 'flying') return '瓶子翻转中，稳住…';
    if (state.last?.success) return `${GRADE_LABEL[state.last.grade]}落稳！准备下一次`;
    return '瓶身歪了，等它停稳再来';
  }

  function updateHud(): void {
    const pointer = pointerPosition();
    const left = flipRemaining(state);
    const sig = `${state.score}:${left}:${state.combo}:${state.attempts}:${state.successes}:${state.status}:${state.phase}:${best}`;
    if (sig !== lastHud) {
      lastHud = sig;
      setText(scoreEl, String(state.score));
      setText(leftEl, String(left));
      setText(comboEl, `x${state.combo}`);
    }
    setText(bestEl, String(best));
    const tip = tipTextFor();
    if (tip !== lastTip) {
      lastTip = tip;
      setText(tipEl, tip);
    }
    stageEl.dataset.status = state.status;
    stageEl.dataset.phase = state.phase;
    stageEl.dataset.mode = state.mode;
    stageEl.dataset.difficulty = state.difficulty;
    stageEl.dataset.attempts = String(state.attempts);
    stageEl.dataset.successes = String(state.successes);
    stageEl.dataset.left = String(left);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.combo = String(state.combo);
    stageEl.dataset.lives = String(state.lives);
    stageEl.dataset.pointer = pointer.toFixed(3);
    stageEl.dataset.lastGrade = state.last?.grade ?? '';
    stageEl.dataset.lastSuccess = state.last ? (state.last.success ? '1' : '0') : '';
  }

  function pushPopup(x: number, y: number, text: string, color: string): void {
    popups.push({ x: clamp(x, 56, FLIP_W - 56), y: clamp(y, 38, FLIP_H - 48), text, life: 0, max: 900, color });
  }

  function recordBest(): void {
    if (state.score > best) {
      best = state.score;
      store.save(bestSlot, best);
    }
  }

  // ---------- events / flow ----------

  function handleOver(ev: Extract<FlipEvent, { type: 'over' }>): void {
    if (roundEnded) return;
    roundEnded = true;
    recordBest();
    const record = state.score > bestAtStart && state.score > 0;
    sfx.play('over', { delay: 0.2 });
    if (record) sfx.play('record', { delay: 0.48 });
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, 'GAME OVER');
      setText(modalTitle, state.mode === 'endless' ? '三次失手，翻转结束！' : '十次翻转完成！');
      setText(
        modalText,
        `${MODE_LABEL[state.mode]} · ${DIFF_LABEL[state.difficulty]} · 成功 ${ev.successes}/${ev.attempts} 次 · 最高连击 x${ev.bestCombo}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(ev.score));
      setText(modalBest, String(best));
      dialog.open();
    }, OVER_MODAL_DELAY_MS);
  }

  function handleEvents(events: FlipEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'toss') {
        sfx.unlock();
        sfx.play('select');
        hapticCue('tap');
      } else if (ev.type === 'landed') {
        const res = ev.result;
        recordBest();
        if (res.success) {
          const color = res.grade === 'perfect' ? '#fde047' : res.grade === 'good' ? '#fb923c' : '#f8fafc';
          pushPopup(state.x, Math.max(84, state.y - 66), `${GRADE_LABEL[res.grade]} +${res.points}`, color);
          flash = 1;
          pulseClass(scoreEl, 'is-bumped');
          if (res.grade === 'perfect') {
            sfx.play('match');
            hapticCue('success');
          } else {
            sfx.play('score');
            hapticCue('tap');
          }
          chrome.toast(`${GRADE_LABEL[res.grade]}！连击 x${ev.combo}`, 820);
        } else {
          pushPopup(state.x, Math.max(84, state.y - 66), '没立住', '#fca5a5');
          shake = 9;
          sfx.play('miss');
          hapticCue('fail');
          chrome.toast(state.mode === 'endless' ? `失手，还剩 ${ev.lives} 次机会` : '瓶身没立稳，下一翻稳住', 950);
        }
        pendingNext = true;
        resultTimer = RESULT_PAUSE_MS;
      } else if (ev.type === 'over') {
        handleOver(ev);
      }
    }
    updateHud();
  }

  function tryToss(): void {
    if (state.status !== 'playing' || state.phase !== 'ready' || dialog.isOpen) return;
    const timing = pointerPosition();
    const res = dispatchFlip(state, { type: 'toss', timing });
    if (res.events.length === 0) return;
    state = res.state;
    meterMs = 0;
    handleEvents(res.events);
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    popups.length = 0;
    pendingNext = false;
    resultTimer = 0;
    flash = 0;
    shake = 0;
    bestAtStart = best;
    state = createStateFlip(newSeed(), cfg);
    meterMs = 0;
    lastHud = '';
    lastTip = '';
    updateHud();
    draw();
    chrome.toast(`${MODE_LABEL[cfg.mode]} · ${DIFF_LABEL[cfg.difficulty]}`, 1500);
  }

  function stepSim(dtMs: number): void {
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i] as Popup;
      p.life += dtMs;
      if (p.life >= p.max) popups.splice(i, 1);
    }
    flash = Math.max(0, flash - dtMs / 320);
    shake = Math.max(0, shake - dtMs / 45);

    if (state.status === 'playing') {
      if (state.phase === 'ready') {
        meterMs += dtMs;
      } else if (state.phase === 'flying') {
        const step = tickFlip(state, dtMs);
        state = step.state;
        if (step.events.length) handleEvents(step.events);
      } else if (state.phase === 'result' && pendingNext) {
        resultTimer -= dtMs;
        if (resultTimer <= 0) {
          pendingNext = false;
          const step = dispatchFlip(state, { type: 'next' });
          state = step.state;
          if (step.events.length) handleEvents(step.events);
          if (state.phase === 'ready') meterMs = 0;
        }
      }
    }
    updateHud();
  }

  // ---------- canvas drawing ----------

  function rr(x: number, y: number, w: number, h: number, r: number): void {
    const c = ctx as CanvasRenderingContext2D;
    const rad2 = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + rad2, y);
    c.arcTo(x + w, y, x + w, y + h, rad2);
    c.arcTo(x + w, y + h, x, y + h, rad2);
    c.arcTo(x, y + h, x, y, rad2);
    c.arcTo(x, y, x + w, y, rad2);
    c.closePath();
  }

  function drawBottle(cx: number, cy: number, angleRad: number, scale = 1): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.translate(cx, cy);
    c.rotate(angleRad);
    c.scale(scale, scale);

    // Soft drop shadow inside the bottle body.
    c.save();
    c.globalAlpha = 0.18;
    c.translate(2, 3);
    c.beginPath();
    c.ellipse(0, 12, 16, 24, 0, 0, Math.PI * 2);
    c.fillStyle = '#0f172a';
    c.fill();
    c.restore();

    // Glass body silhouette (cap → neck → shoulder → body).
    c.beginPath();
    c.moveTo(-6, -38);
    c.lineTo(6, -38);
    c.lineTo(6, -30);
    c.quadraticCurveTo(6, -21, 15, -9);
    c.lineTo(17, 22);
    c.quadraticCurveTo(17, 38, 0, 38);
    c.quadraticCurveTo(-17, 38, -17, 22);
    c.lineTo(-15, -9);
    c.quadraticCurveTo(-6, -21, -6, -30);
    c.closePath();
    const glass = c.createLinearGradient(-17, -38, 17, 38);
    glass.addColorStop(0, '#e0f2fe');
    glass.addColorStop(0.45, '#7dd3fc');
    glass.addColorStop(1, '#0284c7');
    c.fillStyle = glass;
    c.fill();
    c.lineWidth = 2;
    c.lineJoin = 'round';
    c.strokeStyle = 'rgba(8,47,73,0.6)';
    c.stroke();

    // Water inside the lower body.
    c.save();
    c.beginPath();
    c.moveTo(-14, 6);
    c.quadraticCurveTo(-7, 2, 0, 6);
    c.quadraticCurveTo(7, 10, 14, 6);
    c.lineTo(15, 22);
    c.quadraticCurveTo(15, 35, 0, 35);
    c.quadraticCurveTo(-15, 35, -15, 22);
    c.closePath();
    c.fillStyle = 'rgba(14,116,144,0.45)';
    c.fill();
    c.restore();

    // Paper label band (original, no brand marks).
    c.save();
    c.beginPath();
    c.rect(-15.5, 14, 31, 12);
    c.clip();
    c.fillStyle = 'rgba(255,255,255,0.86)';
    c.fillRect(-16, 14, 32, 12);
    c.strokeStyle = 'rgba(2,132,199,0.55)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-12, 21);
    c.quadraticCurveTo(-6, 17, 0, 21);
    c.quadraticCurveTo(6, 25, 12, 21);
    c.stroke();
    c.restore();

    // Cap.
    rr(-7, -42, 14, 8, 3);
    c.fillStyle = '#f97316';
    c.fill();
    c.strokeStyle = 'rgba(124,45,18,0.6)';
    c.lineWidth = 1.6;
    c.stroke();

    // Glass highlight.
    c.strokeStyle = 'rgba(255,255,255,0.75)';
    c.lineWidth = 3;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-10, -4);
    c.lineTo(-11, 8);
    c.stroke();
    c.restore();
  }

  function drawBackdrop(): void {
    const c = ctx as CanvasRenderingContext2D;
    rr(0, 0, META_W, META_H, 22);
    const bg = c.createLinearGradient(0, 0, 0, META_H);
    bg.addColorStop(0, palette.bg);
    bg.addColorStop(0.72, palette.surface2);
    bg.addColorStop(1, palette.surface3);
    c.fillStyle = bg;
    c.fill();

    // Soft halo behind the bottle.
    const halo = c.createRadialGradient(180, 228, 20, 180, 228, 170);
    halo.addColorStop(0, 'rgba(255,255,255,0.35)');
    halo.addColorStop(0.55, palette.accentSoft);
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = halo;
    c.fillRect(0, 40, META_W, 400);

    // Decorative stars / dots.
    c.save();
    c.fillStyle = palette.textDim;
    c.globalAlpha = 0.28;
    for (let i = 0; i < 14; i++) {
      const sx = 24 + ((i * 97) % 312);
      const sy = 34 + ((i * 53) % 250);
      const rr2 = 1.2 + (i % 3) * 0.7;
      c.beginPath();
      c.arc(sx, sy, rr2, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();

    // Table surface.
    rr(0, FLIP_GROUND_Y - 6, META_W, META_H - FLIP_GROUND_Y + 6, 22);
    const floor = c.createLinearGradient(0, FLIP_GROUND_Y - 6, 0, META_H);
    floor.addColorStop(0, palette.surface);
    floor.addColorStop(1, palette.surface3);
    c.fillStyle = floor;
    c.fill();
    c.strokeStyle = palette.accentStrong;
    c.globalAlpha = 0.4;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, FLIP_GROUND_Y);
    c.lineTo(META_W, FLIP_GROUND_Y);
    c.stroke();
    c.globalAlpha = 1;
  }

  function drawGroundShadow(x: number, height: number, alpha = 0.24): void {
    const c = ctx as CanvasRenderingContext2D;
    const k = clamp(1 - height / 320, 0.35, 1);
    c.save();
    c.globalAlpha = alpha * k;
    c.fillStyle = '#0f172a';
    c.beginPath();
    c.ellipse(x, FLIP_GROUND_Y + 3, 30 * k, 7 * k, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function drawMeter(): void {
    const c = ctx as CanvasRenderingContext2D;
    const pos = pointerPosition();
    drawTimingMeter(c, {
      x: METER.x,
      y: METER.y,
      w: METER.w,
      h: METER.h,
      position: pos,
      zone: ZONE,
      colors: {
        track: 'rgba(100,116,139,0.28)',
        trackLine: 'rgba(15,23,42,0.25)',
        zone: 'rgba(245,158,11,0.32)',
        good: 'rgba(245,158,11,0.72)',
        perfect: '#fde047',
        marker: '#ffffff',
        markerOutline: 'rgba(15,23,42,0.55)',
        text: palette.text,
      },
      gradeLabel: state.phase === 'ready' ? '完美区' : undefined,
    });
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.restore();

    c.save();
    if (shake > 0.2) {
      c.translate(Math.sin(shake * 3.1) * shake * 0.5, Math.cos(shake * 2.3) * shake * 0.35);
    }
    drawBackdrop();

    const groundY = FLIP_GROUND_Y - FLIP_HALF_H;
    if (state.status === 'over' || (state.phase === 'result' && !state.last?.success)) {
      drawGroundShadow(state.x, 0);
      drawBottle(state.x, groundY, rad(state.angleDeg));
    } else if (state.phase === 'ready') {
      const bob = Math.sin(meterMs / 280) * 1.6;
      drawGroundShadow(FLIP_CENTER_X, 60 + bob);
      // Pulsing ready ring under the bottle.
      const pulse = 1 + Math.sin(meterMs / 220) * 0.06;
      c.save();
      c.globalAlpha = 0.32;
      c.strokeStyle = palette.accentStrong;
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(FLIP_CENTER_X, FLIP_GROUND_Y + 2, 36 * pulse, 8 * pulse, 0, 0, Math.PI * 2);
      c.stroke();
      c.restore();
      drawBottle(FLIP_CENTER_X, groundY + bob, 0);
    } else if (state.phase === 'flying') {
      const height = Math.max(0, groundY - state.y);
      drawGroundShadow(state.x, height);
      // Motion trail.
      c.save();
      c.globalAlpha = 0.22;
      c.strokeStyle = palette.accentStrong;
      c.lineWidth = 3;
      c.setLineDash([3, 6]);
      c.beginPath();
      c.moveTo(FLIP_CENTER_X, groundY - 10);
      c.quadraticCurveTo(FLIP_CENTER_X, state.y, state.x, state.y);
      c.stroke();
      c.setLineDash([]);
      c.restore();
      drawBottle(state.x, state.y, rad(state.angleDeg));
    } else {
      drawGroundShadow(state.x, 0);
      drawBottle(state.x, groundY, 0);
    }

    if (flash > 0.01) {
      const g = c.createRadialGradient(state.x, groundY - 8, 4, state.x, groundY - 8, 90);
      g.addColorStop(0, `rgba(253,224,71,${(flash * 0.45).toFixed(3)})`);
      g.addColorStop(1, 'rgba(253,224,71,0)');
      c.fillStyle = g;
      c.fillRect(state.x - 100, groundY - 110, 200, 200);
    }

    if (state.status === 'playing') drawMeter();

    for (const p of popups) {
      const k = p.life / p.max;
      c.save();
      c.globalAlpha = 1 - k * k;
      c.lineWidth = 3.5;
      c.strokeStyle = 'rgba(15,23,42,0.65)';
      c.font = '800 15px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.strokeText(p.text, p.x, p.y - k * 22);
      c.fillStyle = p.color;
      c.fillText(p.text, p.x, p.y - k * 22);
      c.restore();
    }
    c.restore();
  }

  // ---------- input ----------

  stageEl.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    sfx.unlock();
    tryToss();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      newGame();
      return;
    }
    if (e.repeat) return;
    if (e.key === ' ' || e.key === 'Enter') {
      if (state.status === 'playing' && state.phase === 'ready' && !dialog.isOpen) {
        e.preventDefault();
        tryToss();
      }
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
      onError: (error) => console.error('[flip] loop error', error),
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
  chrome.toast(`${MODE_LABEL[cfg.mode]} · ${DIFF_LABEL[cfg.difficulty]}`, 1600);
}