import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { VirtualStage } from '@games/render/virtual-stage';
import { clamp, cycle01, drawTimingMeter, drawTimingRing, GRADE_LABEL, type ZoneSpec } from '@games/timing';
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
  SKIP_GRAVITY,
  SKIP_H,
  SKIP_RIPPLE_PERIOD_MS,
  SKIP_START_X,
  SKIP_START_Y,
  SKIP_STONES,
  SKIP_TIMED_MS,
  SKIP_W,
  SKIP_WATER_Y,
  createStateSkip,
  dispatchSkip,
  normalizeConfigSkip,
  skipRippleProgress,
  tickSkip,
  type ConfigSkip,
  type SkipEvent,
  type SkipGrade,
  type SkipMode,
  type SkipPower,
  type StateSkip,
} from '@games/kernel-skip';

export interface GameSkipOptions {
  power?: SkipPower;
  mode?: SkipMode;
}

export interface BootSkipConfig {
  brand: BrandConfig;
  game?: GameSkipOptions;
}

const POWER_LABEL: Record<SkipPower, string> = { light: '轻抛', normal: '标准抛', heavy: '重抛' };
const MODE_LABEL: Record<SkipMode, string> = { stones: '计石挑战', timed: '限时 45 秒' };
const LAUNCH_PERIOD: Record<SkipPower, number> = { light: 1220, normal: 1100, heavy: 960 };
const ZONE: ZoneSpec = { center: 0.5, halfWidth: 0.325, goodHalf: 0.16, perfectHalf: 0.05 };
const RESULT_PAUSE_MS = 680;
const OVER_MODAL_DELAY_MS = 700;
const META_W = SKIP_W;
const META_H = SKIP_H;
const METER = { x: 52, y: 452, w: 256, h: 14 };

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

const GRADE_COLOR: Record<SkipGrade, string> = {
  perfect: '#fde047',
  good: '#fdba74',
  ok: '#e2e8f0',
  miss: '#fca5a5',
};

function rad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function bootSkip({ brand, game }: BootSkipConfig): void {
  const cfg: ConfigSkip = normalizeConfigSkip(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `skip:best:${cfg.power}:${cfg.mode}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#aim-tip');
  const scoreEl = $('#score');
  const distanceEl = $('#distance');
  const bouncesEl = $('#bounces');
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
    logicalWidth: SKIP_W,
    logicalHeight: SKIP_H,
    mode: 'contain',
    safeInset: { top: 6, right: 6, bottom: 6, left: 6 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateSkip = createStateSkip(newSeed(), cfg);
  let clockMs = 0;
  let visualMs = 0;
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
      accent: get('--accent', '#14b8a6'),
      accentStrong: get('--accent-strong', '#0f766e'),
      accentSoft: get('--accent-soft', 'rgba(20,184,166,0.14)'),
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
    if (state.phase === 'ready') return cycle01(clockMs, LAUNCH_PERIOD[state.power]);
    if (state.phase === 'ripple') return cycle01(state.rippleMs, SKIP_RIPPLE_PERIOD_MS);
    return 0.5;
  }

  function tipTextFor(): string {
    if (state.status === 'over') return '本局结束';
    if (state.phase === 'ready') return state.mode === 'timed' ? '倒计时中，指针到中间就点按抛石' : '指针到中间时点按，抛出石子';
    if (state.phase === 'flying') return '石子贴水飞行，盯住落点…';
    if (state.phase === 'ripple') return '触水了！指针到中间再点按连跳';
    return '石子沉底，准备下一块';
  }

  function updateHud(): void {
    const pointer = pointerPosition();
    const sig = `${state.score}:${Math.round(state.distanceM)}:${state.totalBounces}:${state.stones}:${Math.ceil(state.timeLeftMs / 100)}:${state.status}:${state.phase}:${best}`;
    if (sig !== lastHud) {
      lastHud = sig;
      setText(scoreEl, String(state.score));
      setText(distanceEl, `${Math.round(state.distanceM)} m`);
      setText(bouncesEl, `x${state.totalBounces}`);
    }
    setText(bestEl, String(best));
    const tip = tipTextFor();
    if (tip !== lastTip) {
      lastTip = tip;
      setText(tipEl, tip);
    }
    stageEl.dataset.status = state.status;
    stageEl.dataset.phase = state.phase;
    stageEl.dataset.power = state.power;
    stageEl.dataset.mode = state.mode;
    stageEl.dataset.stones = String(state.stones);
    stageEl.dataset.timeLeftMs = String(Math.round(state.timeLeftMs));
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.distance = String(Math.round(state.distanceM));
    stageEl.dataset.bounces = String(state.totalBounces);
    stageEl.dataset.bounce = String(state.bounces);
    stageEl.dataset.combo = String(state.combo);
    stageEl.dataset.bestBounce = String(state.bestBounce);
    stageEl.dataset.pointer = pointer.toFixed(3);
    stageEl.dataset.lastKind = state.last?.kind ?? '';
    stageEl.dataset.lastGrade = state.last?.grade ?? '';
  }

  function pushPopup(x: number, y: number, text: string, color: string): void {
    popups.push({ x: clamp(x, 58, META_W - 58), y: clamp(y, 38, META_H - 58), text, life: 0, max: 880, color });
  }

  function recordBest(): void {
    if (state.score > best) {
      best = state.score;
      store.save(bestSlot, best);
    }
  }

  // ---------- events / flow ----------

  function handleOver(ev: Extract<SkipEvent, { type: 'over' }>): void {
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
      setText(modalTitle, state.mode === 'timed' ? '时间到！' : '石子用完了！');
      setText(
        modalText,
        `${POWER_LABEL[state.power]} · ${MODE_LABEL[state.mode]} · 最远 ${Math.round(ev.distanceM)} 米 · 连跳 ${ev.bounces} 次 · 最高连击 x${ev.bestCombo}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(ev.score));
      setText(modalBest, String(best));
      dialog.open();
    }, OVER_MODAL_DELAY_MS);
  }

  function handleEvents(events: SkipEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'launch') {
        sfx.unlock();
        sfx.play('select');
        hapticCue('tap');
        popups.push({
          x: clamp(SKIP_START_X + 34, 58, META_W - 58),
          y: SKIP_START_Y - 24,
          text: `${GRADE_LABEL[ev.grade]}出手`,
          life: 0,
          max: 760,
          color: GRADE_COLOR[ev.grade],
        });
      } else if (ev.type === 'skip') {
        const r = ev.result;
        recordBest();
        pushPopup(state.x, SKIP_WATER_Y - 60, `${GRADE_LABEL[r.grade]} +${r.points}`, GRADE_COLOR[r.grade]);
        flash = 1;
        pulseClass(scoreEl, 'is-bumped');
        if (r.grade === 'perfect') {
          sfx.play('match');
          hapticCue('success');
        } else {
          sfx.play('score');
          hapticCue('tap');
        }
        chrome.toast(`连跳 x${r.bounce}！连击 x${ev.combo}`, 720);
      } else if (ev.type === 'sunk') {
        if (ev.respawn) {
          pushPopup(state.x, SKIP_WATER_Y - 44, '沉底', '#fca5a5');
          shake = 7;
          sfx.play('miss');
          hapticCue('fail');
          chrome.toast('石子沉了，趁时间还在快抛下一块', 950);
          pendingNext = false;
          clockMs = 0;
        } else {
          recordBest();
          pushPopup(state.x, SKIP_WATER_Y - 44, '沉底', '#fca5a5');
          shake = 8;
          sfx.play('miss');
          hapticCue('fail');
          chrome.toast(ev.reason === 'timeout' ? '错过波纹，石子沉底了' : '节奏没踩准，石子沉底了', 900);
          pendingNext = true;
          resultTimer = RESULT_PAUSE_MS;
        }
      } else if (ev.type === 'over') {
        handleOver(ev);
      }
    }
    updateHud();
  }

  function primaryAction(): void {
    if (state.status !== 'playing' || dialog.isOpen) return;
    if (state.phase === 'ready') {
      const res = dispatchSkip(state, { type: 'launch', timing: pointerPosition() });
      if (res.events.length === 0) return;
      state = res.state;
      clockMs = 0;
      handleEvents(res.events);
    } else if (state.phase === 'ripple') {
      const res = dispatchSkip(state, { type: 'skip', timing: pointerPosition() });
      if (res.events.length === 0) return;
      state = res.state;
      handleEvents(res.events);
    }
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
    state = createStateSkip(newSeed(), cfg);
    clockMs = 0;
    lastHud = '';
    lastTip = '';
    updateHud();
    draw();
    chrome.toast(`${POWER_LABEL[cfg.power]} · ${MODE_LABEL[cfg.mode]}`, 1500);
  }

  function stepSim(dtMs: number): void {
    visualMs += dtMs;
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i] as Popup;
      p.life += dtMs;
      if (p.life >= p.max) popups.splice(i, 1);
    }
    flash = Math.max(0, flash - dtMs / 320);
    shake = Math.max(0, shake - dtMs / 45);

    if (state.status === 'playing') {
      if (state.phase === 'ready') {
        clockMs += dtMs;
      } else if (state.phase === 'flying' || state.phase === 'ripple') {
        const step = tickSkip(state, dtMs);
        state = step.state;
        if (step.events.length) handleEvents(step.events);
        if (state.status === 'over') {
          // handled by over event above
        }
      } else if (state.phase === 'result' && pendingNext) {
        resultTimer -= dtMs;
        if (resultTimer <= 0) {
          pendingNext = false;
          const step = dispatchSkip(state, { type: 'next' });
          state = step.state;
          if (step.events.length) handleEvents(step.events);
          if (state.phase === 'ready') clockMs = 0;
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

  function drawBackdrop(): void {
    const c = ctx as CanvasRenderingContext2D;
    rr(0, 0, META_W, META_H, 22);
    const sky = c.createLinearGradient(0, 0, 0, 360);
    sky.addColorStop(0, palette.bg);
    sky.addColorStop(0.6, palette.surface2);
    sky.addColorStop(1, '#fde8c8');
    c.fillStyle = sky;
    c.fill();

    // Sun with soft halo.
    const halo = c.createRadialGradient(286, 92, 6, 286, 92, 78);
    halo.addColorStop(0, 'rgba(251,191,36,0.55)');
    halo.addColorStop(1, 'rgba(251,191,36,0)');
    c.fillStyle = halo;
    c.fillRect(190, 0, 190, 190);
    c.beginPath();
    c.arc(286, 92, 24, 0, Math.PI * 2);
    c.fillStyle = '#fbbf24';
    c.fill();

    // Clouds.
    c.save();
    c.fillStyle = 'rgba(255,255,255,0.7)';
    for (const [cx, cy, k] of [
      [84, 76, 1],
      [226, 136, 0.7],
    ] as const) {
      c.beginPath();
      c.ellipse(cx, cy, 34 * k, 12 * k, 0, 0, Math.PI * 2);
      c.ellipse(cx + 22 * k, cy - 7 * k, 22 * k, 11 * k, 0, 0, Math.PI * 2);
      c.ellipse(cx - 20 * k, cy + 2 * k, 18 * k, 9 * k, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();

    // Distant hills.
    c.fillStyle = 'rgba(15,118,110,0.28)';
    c.beginPath();
    c.moveTo(0, 356);
    c.quadraticCurveTo(70, 280, 138, 342);
    c.quadraticCurveTo(206, 300, 272, 344);
    c.quadraticCurveTo(322, 314, 360, 346);
    c.lineTo(360, 366);
    c.lineTo(0, 366);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(15,118,110,0.4)';
    c.beginPath();
    c.moveTo(0, 362);
    c.quadraticCurveTo(60, 326, 128, 358);
    c.quadraticCurveTo(210, 334, 286, 358);
    c.quadraticCurveTo(326, 342, 360, 356);
    c.lineTo(360, 372);
    c.lineTo(0, 372);
    c.closePath();
    c.fill();

    // Water body.
    const water = c.createLinearGradient(0, 356, 0, 520);
    water.addColorStop(0, '#38bdf8');
    water.addColorStop(0.4, '#0ea5e9');
    water.addColorStop(1, '#0c4a6e');
    c.fillStyle = water;
    c.fillRect(0, 356, META_W, META_H - 356);

    // Animated wave lines.
    c.save();
    c.lineWidth = 1.6;
    for (let row = 0; row < 6; row++) {
      const y = 382 + row * 25;
      const amp = 2 + row * 0.5;
      const speed = 0.55 + row * 0.11;
      c.strokeStyle = `rgba(255,255,255,${(0.24 - row * 0.028).toFixed(3)})`;
      c.beginPath();
      for (let x = 0; x <= META_W; x += 12) {
        const yy = y + Math.sin((x + visualMs * speed) / 28 + row * 1.7) * amp;
        if (x === 0) c.moveTo(x, yy);
        else c.lineTo(x, yy);
      }
      c.stroke();
    }
    c.restore();

    // Foreground dock on the left.
    c.save();
    c.fillStyle = '#7c4a1e';
    rr(-14, 344, 104, 16, 6);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.22)';
    rr(-14, 344, 104, 5, 3);
    c.fill();
    c.fillStyle = '#5b3413';
    rr(52, 360, 12, 74, 4);
    c.fill();
    c.beginPath();
    c.moveTo(58, 434);
    c.quadraticCurveTo(78, 452, 70, 480);
    c.lineTo(46, 480);
    c.quadraticCurveTo(40, 452, 58, 434);
    c.closePath();
    c.fillStyle = '#5b3413';
    c.fill();
    c.restore();

    // Reeds on the right bank.
    c.save();
    c.strokeStyle = 'rgba(6,95,70,0.75)';
    c.lineWidth = 3;
    c.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const bx = 326 + i * 8;
      const sway = Math.sin(visualMs / 600 + i) * 5;
      c.beginPath();
      c.moveTo(bx, 520);
      c.quadraticCurveTo(bx + 4 + sway, 468 - i * 4, bx + 10 + sway * 1.4, 424 - i * 8);
      c.stroke();
    }
    c.restore();
  }

  function drawStone(cx: number, cy: number, rotation: number, scale = 1, alpha = 1): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.globalAlpha = alpha;
    c.translate(cx, cy);
    c.rotate(rotation);
    c.scale(scale, scale);
    c.beginPath();
    c.ellipse(0, 0, 13, 7.2, 0, 0, Math.PI * 2);
    const g = c.createLinearGradient(-13, -7, 13, 7);
    g.addColorStop(0, '#cbd5e1');
    g.addColorStop(0.5, '#64748b');
    g.addColorStop(1, '#334155');
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = 'rgba(15,23,42,0.65)';
    c.stroke();
    c.beginPath();
    c.ellipse(-4, -2, 5.5, 2.2, -0.3, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,255,255,0.4)';
    c.fill();
    c.restore();
  }

  function drawGuideArc(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.globalAlpha = 0.35;
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2;
    c.setLineDash([4, 8]);
    c.beginPath();
    c.moveTo(SKIP_START_X + 8, SKIP_START_Y - 4);
    c.quadraticCurveTo(170, 196, 252, SKIP_WATER_Y);
    c.stroke();
    c.setLineDash([]);
    c.restore();
  }

  function drawFlight(): void {
    const c = ctx as CanvasRenderingContext2D;
    const originX = state.originX;
    const originY = state.originY;
    const vx = state.vx;
    const vy0 = state.vy0;

    // Landing target marker on the water.
    const landX = clamp(originX + vx * state.flightTime, 18, META_W - 18);
    c.save();
    c.strokeStyle = 'rgba(255,255,255,0.4)';
    c.lineWidth = 1.6;
    c.setLineDash([3, 5]);
    c.beginPath();
    c.moveTo(landX, SKIP_WATER_Y - 66);
    c.lineTo(landX, SKIP_WATER_Y);
    c.stroke();
    c.setLineDash([]);
    c.beginPath();
    c.ellipse(landX, SKIP_WATER_Y + 2, 16, 5, 0, 0, Math.PI * 2);
    c.stroke();
    c.restore();

    // Motion trail sampled from the closed-form parabola.
    c.save();
    for (let i = 1; i <= 11; i++) {
      const t = (state.flightT * i) / 11;
      const px = originX + vx * t;
      const py = originY + vy0 * t + 0.5 * SKIP_GRAVITY * t * t;
      if (t <= 0.002) continue;
      c.globalAlpha = 0.08 + (i / 11) * 0.22;
      c.beginPath();
      c.arc(px, py, 2 + (i / 11) * 2.2, 0, Math.PI * 2);
      c.fillStyle = '#ffffff';
      c.fill();
    }
    c.restore();

    drawStone(state.x, state.y, rad(state.rot), 1);
  }

  function drawRipple(): void {
    const c = ctx as CanvasRenderingContext2D;
    const x = state.x;
    const y = SKIP_WATER_Y;

    // Expanding ripple ellipses based on ripple age.
    c.save();
    for (let k = 0; k < 3; k++) {
      const phase = ((state.rippleMs / 1100 + k * 0.33) % 1 + 1) % 1;
      const rx = 14 + phase * 46;
      const alpha = (1 - phase) * 0.55;
      c.strokeStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(x, y + 4, rx, rx * 0.32, 0, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();

    // Timeout countdown ring around the stone.
    const timeout = skipRippleProgress(state);
    const ringColor = timeout > 0.75 ? '#f87171' : timeout > 0.5 ? '#fbbf24' : '#fde047';
    drawTimingRing(c, {
      x,
      y: y - 18,
      radius: 21,
      progress: timeout,
      color: ringColor,
      trackColor: 'rgba(255,255,255,0.28)',
      lineWidth: 4,
    });

    // Stone floating at the surface.
    drawStone(x, y + 2, rad(state.rot), 1, 0.95);
  }

  function drawMeter(): void {
    if (state.phase !== 'ready' && state.phase !== 'ripple') return;
    const c = ctx as CanvasRenderingContext2D;
    const pos = pointerPosition();
    rr(36, 440, 288, 36, 18);
    c.fillStyle = 'rgba(15,23,42,0.42)';
    c.fill();
    drawTimingMeter(c, {
      x: METER.x,
      y: METER.y,
      w: METER.w,
      h: METER.h,
      position: pos,
      zone: ZONE,
      colors: {
        track: 'rgba(255,255,255,0.22)',
        trackLine: 'rgba(255,255,255,0.18)',
        zone: 'rgba(251,191,36,0.4)',
        good: 'rgba(251,191,36,0.8)',
        perfect: '#fde047',
        marker: '#ffffff',
        markerOutline: 'rgba(15,23,42,0.55)',
        text: '#ffffff',
      },
      gradeLabel: state.phase === 'ripple' ? '再点按' : '完美区',
    });
  }

  function drawBadges(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.font = '700 12px system-ui, sans-serif';
    c.textBaseline = 'middle';
    if (state.mode === 'stones') {
      rr(12, 12, 92, 28, 14);
      c.fillStyle = 'rgba(15,23,42,0.36)';
      c.fill();
      c.fillStyle = '#ffffff';
      c.textAlign = 'left';
      c.fillText('石子', 24, 26);
      for (let i = 0; i < SKIP_STONES; i++) {
        c.beginPath();
        c.ellipse(60 + i * 13, 26, 5, 3.4, 0, 0, Math.PI * 2);
        c.fillStyle = i < state.stones ? '#fde047' : 'rgba(255,255,255,0.28)';
        c.fill();
      }
    } else {
      rr(228, 12, 120, 28, 14);
      c.fillStyle = 'rgba(15,23,42,0.36)';
      c.fill();
      const sec = Math.max(0, state.timeLeftMs) / 1000;
      c.fillStyle = sec <= 10 ? '#fca5a5' : '#ffffff';
      c.textAlign = 'center';
      c.fillText(`剩余 ${sec.toFixed(1)} 秒`, 288, 26);
      // Time bar.
      const frac = clamp(state.timeLeftMs / SKIP_TIMED_MS, 0, 1);
      c.fillStyle = 'rgba(15,23,42,0.3)';
      rr(240, 44, 96, 5, 2.5);
      c.fill();
      c.fillStyle = sec <= 10 ? '#f87171' : '#5eead4';
      rr(240, 44, Math.max(4, 96 * frac), 5, 2.5);
      c.fill();
    }
    c.restore();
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

    if (state.phase === 'ready' && state.status === 'playing') {
      drawGuideArc();
      const bob = Math.sin(visualMs / 260) * 1.6;
      drawStone(SKIP_START_X, SKIP_START_Y + bob, -0.22);
    } else if (state.phase === 'flying') {
      drawFlight();
    } else if (state.phase === 'ripple') {
      drawRipple();
    } else {
      drawStone(SKIP_START_X, SKIP_START_Y, -0.22, 1, 0.75);
    }

    if (flash > 0.01) {
      const gx = state.x;
      const gy = SKIP_WATER_Y;
      const g = c.createRadialGradient(gx, gy, 4, gx, gy, 84);
      g.addColorStop(0, `rgba(253,224,71,${(flash * 0.45).toFixed(3)})`);
      g.addColorStop(1, 'rgba(253,224,71,0)');
      c.fillStyle = g;
      c.fillRect(gx - 90, gy - 90, 180, 180);
    }

    drawBadges();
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
      c.strokeText(p.text, p.x, p.y - k * 24);
      c.fillStyle = p.color;
      c.fillText(p.text, p.x, p.y - k * 24);
      c.restore();
    }
    c.restore();
  }

  // ---------- input ----------

  stageEl.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    sfx.unlock();
    primaryAction();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      newGame();
      return;
    }
    if (e.repeat) return;
    if (e.key === ' ' || e.key === 'Enter') {
      if (state.status === 'playing' && (state.phase === 'ready' || state.phase === 'ripple') && !dialog.isOpen) {
        e.preventDefault();
        primaryAction();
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
      onError: (error) => console.error('[skip] loop error', error),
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
  chrome.toast(`${POWER_LABEL[cfg.power]} · ${MODE_LABEL[cfg.mode]}`, 1600);
}