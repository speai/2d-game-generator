import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { VirtualStage } from '@games/render/virtual-stage';
import {
  bindAimDrag,
  aimFromDir,
  createAimStepper,
  drawDottedPath,
  drawPowerArc,
  normalize as norm2,
  rayRect,
  reflect,
  type AimStepper,
  type AimVector,
  type Vec2,
} from '@games/aim';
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
  GOLF_BALL_R,
  GOLF_CUP_R,
  GOLF_H,
  GOLF_W,
  createStateGolf,
  currentGolfHole,
  dispatchGolf,
  golfCourse,
  golfTotalPar,
  normalizeConfigGolf,
  type ConfigGolf,
  type GolfGuide,
  type GolfHoleDef,
  type GolfHoles,
  type GolfEvent,
  type StateGolf,
} from '@games/kernel-golf';

export interface GameGolfOptions {
  holes?: GolfHoles;
  guide?: GolfGuide;
}

export interface BootGolfConfig {
  brand: BrandConfig;
  game?: GameGolfOptions;
}

const HOLES_LABEL: Record<GolfHoles, string> = { 3: '3 洞短场', 5: '5 洞中巡', 7: '7 洞全赛' };
const GUIDE_LABEL: Record<GolfGuide, string> = { on: '瞄准辅助线开启', off: '瞄准辅助线关闭' };
const MAX_DRAG = 140;
const MIN_POWER = 0.05;

interface Palette {
  bg: string;
  surface: string;
  surface2: string;
  text: string;
  textDim: string;
  accent: string;
  accentStrong: string;
  accentInk: string;
  rough: string;
  fairway: string;
  fairway2: string;
  sand: string;
  sand2: string;
  water: string;
  water2: string;
  wall: string;
  wall2: string;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
}

interface GuideHit {
  t: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function bootGolf({ brand, game }: BootGolfConfig): void {
  const cfg: ConfigGolf = normalizeConfigGolf(game);
  const course: readonly GolfHoleDef[] = golfCourse(cfg);
  const totalPar = golfTotalPar(cfg);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `golf:best:${cfg.holes}:${cfg.guide}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#aim-tip');
  const holeEl = $('#hole');
  const strokesEl = $('#strokes');
  const parEl = $('#par');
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
    logicalWidth: GOLF_W,
    logicalHeight: GOLF_H,
    mode: 'contain',
    safeInset: { top: 6, right: 6, bottom: 6, left: 6 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateGolf = createStateGolf(newSeed(), cfg);
  let nextTimer: number | undefined;
  let endTimer: number | undefined;
  let roundToken = 0;
  let roundEnded = false;
  let lastBounceSfx = 0;
  let palette: Palette;
  let lastHud = '';
  let tipVisible = true;
  let pointerAim: AimVector | null = null;
  let keyboardAim = false;
  const stepper: AimStepper = createAimStepper({ dirX: 0, dirY: -1, power: 0.62 });
  const popups: Popup[] = [];

  function readPalette(): Palette {
    const cs = getComputedStyle(stageEl);
    const get = (name: string, fallback: string): string => cs.getPropertyValue(name).trim() || fallback;
    return {
      bg: get('--bg', '#f0faf7'),
      surface: get('--surface', '#ffffff'),
      surface2: get('--surface-2', '#e3f3ee'),
      text: get('--text', '#14342c'),
      textDim: get('--text-dim', '#5c7a72'),
      accent: get('--accent', '#10b981'),
      accentStrong: get('--accent-strong', '#059669'),
      accentInk: get('--accent-ink', '#032218'),
      rough: get('--golf-rough', '#0b4f3a'),
      fairway: get('--golf-fairway', '#1fa36b'),
      fairway2: get('--golf-fairway-2', '#178a59'),
      sand: get('--golf-sand', '#f7e3a1'),
      sand2: get('--golf-sand-2', '#e6c877'),
      water: get('--golf-water', '#38bdf8'),
      water2: get('--golf-water-2', '#0284c7'),
      wall: get('--golf-wall', '#c98a4b'),
      wall2: get('--golf-wall-2', '#9a612f'),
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

  function resetStepper(): void {
    const hole = currentGolfHole(state);
    const next = aimFromDir(hole.cup.x - state.ball.x, hole.cup.y - state.ball.y, 0.62, MAX_DRAG);
    stepper.aim = next;
  }
  resetStepper();

  function updateHud(): void {
    const sig = `${state.holeIndex}:${state.totalStrokes}:${state.status}:${best}`;
    if (sig !== lastHud) {
      lastHud = sig;
      setText(holeEl, `${state.holeIndex + 1}/${cfg.holes}`);
      setText(strokesEl, String(state.totalStrokes));
    }
    setText(parEl, String(totalPar));
    setText(bestEl, best > 0 ? String(best) : '—');
    stageEl.dataset.hole = String(state.holeIndex + 1);
    stageEl.dataset.holes = String(cfg.holes);
    stageEl.dataset.guide = cfg.guide;
    stageEl.dataset.status = state.status;
    stageEl.dataset.strokes = String(state.totalStrokes);
    stageEl.dataset.par = String(totalPar);
  }

  function setTipVisible(show: boolean): void {
    if (show === tipVisible) return;
    tipVisible = show;
    tipEl.classList.toggle('is-hidden', !show);
  }

  function pushPopup(x: number, y: number, text: string, color: string): void {
    popups.push({ x: clamp(x, 46, GOLF_W - 46), y: clamp(y, 26, GOLF_H - 30), text, life: 0, max: 900, color });
  }

  // ---------- events / flow ----------

  function handleEvents(events: GolfEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'shoot') {
        sfx.play('push');
        hapticCue('tap');
        setTipVisible(false);
      } else if (ev.type === 'bounce') {
        const now = performance.now();
        if (now - lastBounceSfx > 80) {
          lastBounceSfx = now;
          sfx.play('bump');
        }
      } else if (ev.type === 'water') {
        sfx.play('warn');
        hapticCue('fail');
        pushPopup(ev.x, ev.y, '落水 +1 杆', '#e0f2fe');
        chrome.toast('落水！罚 1 杆，回到发球点', 1200);
      } else if (ev.type === 'holed') {
        const hole = currentGolfHole(state);
        if (ev.pickedUp) {
          sfx.play('warn');
          chrome.toast(`达到 ${8} 杆上限，本洞结束`, 1100);
        } else {
          sfx.play('match');
          hapticCue('success');
          chrome.toast(
            `第 ${ev.hole} 洞进洞！用了 ${ev.strokes} 杆（标准杆 ${ev.par}）`,
            1200,
          );
        }
        pulseClass(strokesEl, 'is-bumped');
        pushPopup(hole.cup.x, hole.cup.y - 26, ev.pickedUp ? '上限' : '进洞！', '#fff7d6');
        scheduleNextHole(roundToken);
      } else if (ev.type === 'hole') {
        setTipVisible(true);
        pushPopup(state.ball.x, state.ball.y - 24, `第 ${ev.hole} 洞`, '#ffffff');
        chrome.toast(`第 ${ev.hole} 洞 · 标准杆 ${currentGolfHole(state).par}`, 1200);
      } else if (ev.type === 'done') {
        handleDone(ev.strokes, ev.par, ev.relative, ev.holes);
      }
    }
    updateHud();
  }

  function scheduleNextHole(token: number): void {
    if (nextTimer !== undefined) window.clearTimeout(nextTimer);
    nextTimer = window.setTimeout(() => {
      nextTimer = undefined;
      if (token !== roundToken || state.status !== 'holed') return;
      const res = dispatchGolf(state, { type: 'next' });
      state = res.state;
      pointerAim = null;
      keyboardAim = false;
      resetStepper();
      handleEvents(res.events);
      updateHud();
    }, 800);
  }

  function handleDone(strokes: number, par: number, relative: number, holes: number): void {
    if (roundEnded) return;
    roundEnded = true;
    const record = (bestAtStart === 0 || strokes < bestAtStart) && strokes > 0;
    if (best === 0 || strokes < best) {
      best = strokes;
      store.save(bestSlot, best);
    }
    sfx.play('win', { delay: 0.1 });
    if (record) sfx.play('record', { delay: 0.42 });
    const relText =
      relative < 0
        ? `低于标准杆 ${-relative} 杆`
        : relative === 0
          ? '平标准杆'
          : `高于标准杆 ${relative} 杆`;
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, 'COURSE CLEAR');
      setText(modalTitle, '完成球场！');
      setText(
        modalText,
        `${holes} 洞 · 总杆 ${strokes} 杆 · 标准杆 ${par} 杆 · ${relText}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(strokes));
      setText(modalBest, String(best));
      dialog.open();
    }, 520);
  }

  function stepSim(dtMs: number): void {
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i] as Popup;
      p.life += dtMs;
      if (p.life >= p.max) popups.splice(i, 1);
    }
    if (state.status === 'moving') {
      const res = dispatchGolf(state, { type: 'tick', ms: dtMs });
      state = res.state;
      if (res.events.length > 0) handleEvents(res.events);
    }
    updateHud();
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (nextTimer !== undefined) window.clearTimeout(nextTimer);
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    nextTimer = undefined;
    endTimer = undefined;
    dialog.close();
    popups.length = 0;
    pointerAim = null;
    keyboardAim = false;
    bestAtStart = best;
    state = createStateGolf(newSeed(), cfg);
    resetStepper();
    lastHud = '';
    setTipVisible(true);
    updateHud();
    draw();
    chrome.toast(`${HOLES_LABEL[cfg.holes]} · ${GUIDE_LABEL[cfg.guide]}`, 1600);
  }

  function shoot(aim: AimVector): void {
    if (state.status !== 'aiming') return;
    if (aim.power < MIN_POWER || (aim.dirX === 0 && aim.dirY === 0)) {
      chrome.toast('把小球往回拖远一点再松手', 900);
      return;
    }
    const res = dispatchGolf(state, { type: 'shoot', dirX: aim.dirX, dirY: aim.dirY, power: aim.power });
    if (res.events.length === 0) return;
    state = res.state;
    keyboardAim = false;
    pointerAim = null;
    handleEvents(res.events);
  }

  // ---------- canvas drawing ----------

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

  function castGuide(hole: GolfHoleDef, ox: number, oy: number, dx: number, dy: number): GuideHit {
    let bestHit: GuideHit | null = null;
    for (const w of hole.walls) {
      const hit = rayRect(ox, oy, dx, dy, w);
      if (hit && hit.t > 0.01 && (!bestHit || hit.t < bestHit.t)) {
        bestHit = { t: hit.t, x: hit.x, y: hit.y, nx: hit.nx, ny: hit.ny };
      }
    }
    const r = GOLF_BALL_R;
    const bounds: Array<{ t: number; nx: number; ny: number }> = [];
    if (dx < -1e-9) {
      const t = (r - ox) / dx;
      if (t > 0.01) bounds.push({ t, nx: 1, ny: 0 });
    } else if (dx > 1e-9) {
      const t = (GOLF_W - r - ox) / dx;
      if (t > 0.01) bounds.push({ t, nx: -1, ny: 0 });
    }
    if (dy < -1e-9) {
      const t = (r - oy) / dy;
      if (t > 0.01) bounds.push({ t, nx: 0, ny: 1 });
    } else if (dy > 1e-9) {
      const t = (GOLF_H - r - oy) / dy;
      if (t > 0.01) bounds.push({ t, nx: 0, ny: -1 });
    }
    for (const b of bounds) {
      if (!bestHit || b.t < bestHit.t) {
        bestHit = { t: b.t, x: ox + dx * b.t, y: oy + dy * b.t, nx: b.nx, ny: b.ny };
      }
    }
    return bestHit ?? { t: 0, x: ox, y: oy, nx: 0, ny: 0 };
  }

  function guidePoints(hole: GolfHoleDef, aim: AimVector): Vec2[] {
    const b = state.ball;
    const d0 = norm2(aim.dirX, aim.dirY);
    const hit1 = castGuide(hole, b.x, b.y, d0.x, d0.y);
    const pts: Vec2[] = [{ x: b.x, y: b.y }, { x: hit1.x, y: hit1.y }];
    if (hit1.t > 0.5) {
      const r = reflect(d0.x, d0.y, hit1.nx, hit1.ny);
      const sx = hit1.x + r.x * 0.6;
      const sy = hit1.y + r.y * 0.6;
      const hit2 = castGuide(hole, sx, sy, r.x, r.y);
      if (hit2.t > 0.5) {
        pts.push({ x: sx + r.x * hit2.t, y: sy + r.y * hit2.t });
      }
    }
    return pts;
  }

  function drawAimPreview(hole: GolfHoleDef): void {
    if (state.status !== 'aiming') return;
    const active = pointerAim ?? (keyboardAim ? stepper.aim : null);
    if (!active) return;
    if (Math.hypot(active.dirX, active.dirY) < 1e-6) return;
    const c = ctx as CanvasRenderingContext2D;
    const b = state.ball;
    const guideColor = '#fffbe6';

    if (cfg.guide === 'on') {
      const pts = guidePoints(hole, active);
      drawDottedPath(c, pts, { color: guideColor, alpha: 0.86, step: 9, dotRadius: 2 });
      const end = pts[pts.length - 1] as Vec2;
      c.save();
      c.globalAlpha = 0.7;
      c.strokeStyle = guideColor;
      c.lineWidth = 1.4;
      c.beginPath();
      c.arc(end.x, end.y, 4, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    } else {
      const len = 36 + active.power * 26;
      const d = norm2(active.dirX, active.dirY);
      drawDottedPath(
        c,
        [
          { x: b.x, y: b.y },
          { x: b.x + d.x * len, y: b.y + d.y * len },
        ],
        { color: guideColor, alpha: 0.86, step: 8, dotRadius: 1.9 },
      );
    }

    const n = norm2(active.dirX, active.dirY);
    const offset = GOLF_BALL_R + 9 + (1 - active.power) * 22;
    const bx = b.x - n.x * offset;
    const by = b.y - n.y * offset;
    const stickLen = 34 + active.power * 32;
    c.save();
    c.lineCap = 'round';
    c.lineWidth = 2.2;
    c.strokeStyle = '#e7c58f';
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(bx - n.x * stickLen, by - n.y * stickLen);
    c.stroke();
    c.strokeStyle = palette.accent;
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(bx - n.x * 7, by - n.y * 7);
    c.stroke();
    c.restore();

    drawPowerArc(c, b.x, b.y, GOLF_BALL_R + 7, active.power, {
      color: active.power > 0.82 ? '#fb7185' : '#fde68a',
      baseColor: 'rgba(255,255,255,0.26)',
      lineWidth: 3,
      alpha: 0.95,
    });
  }

  function drawHole(hole: GolfHoleDef): void {
    const c = ctx as CanvasRenderingContext2D;
    const cup = hole.cup;

    // Water ponds.
    for (const w of hole.water) {
      c.save();
      c.beginPath();
      c.arc(w.x, w.y, w.r + 4, 0, Math.PI * 2);
      c.fillStyle = 'rgba(6, 78, 98, 0.55)';
      c.fill();
      const wg = c.createRadialGradient(w.x - w.r * 0.3, w.y - w.r * 0.35, 2, w.x, w.y, w.r);
      wg.addColorStop(0, palette.water);
      wg.addColorStop(1, palette.water2);
      c.beginPath();
      c.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      c.fillStyle = wg;
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.45)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(w.x - w.r * 0.1, w.y - w.r * 0.12, w.r * 0.5, Math.PI * 1.05, Math.PI * 1.65);
      c.stroke();
      c.beginPath();
      c.arc(w.x + w.r * 0.1, w.y + w.r * 0.2, w.r * 0.34, Math.PI * 0.1, Math.PI * 0.65);
      c.stroke();
      c.restore();
    }

    // Sand traps.
    for (const s of hole.sand) {
      c.save();
      c.beginPath();
      c.arc(s.x, s.y, s.r + 3, 0, Math.PI * 2);
      c.fillStyle = 'rgba(0,0,0,0.14)';
      c.fill();
      const sg = c.createRadialGradient(s.x - s.r * 0.3, s.y - s.r * 0.3, 2, s.x, s.y, s.r);
      sg.addColorStop(0, palette.sand);
      sg.addColorStop(1, palette.sand2);
      c.beginPath();
      c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      c.fillStyle = sg;
      c.fill();
      c.strokeStyle = 'rgba(120, 83, 20, 0.35)';
      c.lineWidth = 1.5;
      c.stroke();
      // Rake marks.
      c.strokeStyle = 'rgba(146, 104, 32, 0.28)';
      c.lineWidth = 1;
      for (let i = -1; i <= 1; i++) {
        const yy = s.y + i * s.r * 0.32;
        const half = Math.sqrt(Math.max(0, s.r * s.r - (yy - s.y) * (yy - s.y))) * 0.62;
        c.beginPath();
        c.moveTo(s.x - half, yy);
        c.quadraticCurveTo(s.x, yy + 3, s.x + half, yy);
        c.stroke();
      }
      c.restore();
    }

    // Walls.
    for (const w of hole.walls) {
      c.save();
      c.fillStyle = 'rgba(0,0,0,0.24)';
      rr(w.x + 2, w.y + 3, w.w, w.h, 5);
      c.fill();
      const wg = c.createLinearGradient(w.x, w.y, w.x, w.y + w.h);
      wg.addColorStop(0, palette.wall);
      wg.addColorStop(1, palette.wall2);
      rr(w.x, w.y, w.w, w.h, 5);
      c.fillStyle = wg;
      c.fill();
      c.lineWidth = 1.4;
      c.strokeStyle = 'rgba(0,0,0,0.32)';
      c.stroke();
      rr(w.x + 2, w.y + 2, Math.max(0, w.w - 4), Math.max(0, Math.min(4, w.h - 4)), 2);
      c.fillStyle = 'rgba(255,255,255,0.22)';
      c.fill();
      c.restore();
    }

    // Tee pad.
    c.save();
    c.strokeStyle = 'rgba(255,255,255,0.42)';
    c.lineWidth = 1.4;
    c.setLineDash([4, 4]);
    c.beginPath();
    c.arc(hole.tee.x, hole.tee.y, 11, 0, Math.PI * 2);
    c.stroke();
    c.restore();

    // Cup + flag.
    c.save();
    c.beginPath();
    c.arc(cup.x, cup.y, GOLF_CUP_R + 4, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,255,255,0.24)';
    c.fill();
    c.beginPath();
    c.arc(cup.x, cup.y, GOLF_CUP_R, 0, Math.PI * 2);
    c.fillStyle = '#0b2f23';
    c.fill();
    c.beginPath();
    c.arc(cup.x, cup.y, GOLF_CUP_R - 3, 0, Math.PI * 2);
    c.fillStyle = '#041711';
    c.fill();

    // Pin pole & flag.
    c.strokeStyle = '#f8fafc';
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(cup.x, cup.y);
    c.lineTo(cup.x, cup.y - 38);
    c.stroke();
    c.beginPath();
    c.moveTo(cup.x, cup.y - 38);
    c.lineTo(cup.x + 24, cup.y - 31);
    c.lineTo(cup.x, cup.y - 23);
    c.closePath();
    c.fillStyle = palette.accentStrong;
    c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.28)';
    c.lineWidth = 1;
    c.stroke();
    c.restore();
  }

  function drawBall(): void {
    const c = ctx as CanvasRenderingContext2D;
    const b = state.ball;
    const holed = state.status === 'holed';
    const r = holed ? 3 : GOLF_BALL_R;
    c.save();
    if (!holed) {
      c.fillStyle = 'rgba(0,0,0,0.32)';
      c.beginPath();
      c.ellipse(b.x + 1.4, b.y + 2.2, r * 0.95, r * 0.66, 0, 0, Math.PI * 2);
      c.fill();
    }
    const g = c.createRadialGradient(b.x - 1.8, b.y - 2, 0.6, b.x, b.y, r + 0.6);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.62, '#f8fafc');
    g.addColorStop(1, '#cbd5e1');
    c.beginPath();
    c.arc(b.x, b.y, r, 0, Math.PI * 2);
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 1;
    c.strokeStyle = 'rgba(15,23,42,0.34)';
    c.stroke();
    if (!holed) {
      c.fillStyle = 'rgba(148,163,184,0.55)';
      c.beginPath();
      c.arc(b.x + 1.4, b.y + 1.8, 0.9, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(b.x - 1.6, b.y + 2.2, 0.7, 0, Math.PI * 2);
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

    const hole = currentGolfHole(state);

    // Rough frame.
    rr(0, 0, GOLF_W, GOLF_H, 22);
    c.fillStyle = palette.rough;
    c.fill();

    // Fairway.
    const fg = c.createLinearGradient(0, 0, 0, GOLF_H);
    fg.addColorStop(0, palette.fairway);
    fg.addColorStop(1, palette.fairway2);
    rr(12, 12, GOLF_W - 24, GOLF_H - 24, 16);
    c.fillStyle = fg;
    c.fill();

    // Mown stripes.
    c.save();
    rr(12, 12, GOLF_W - 24, GOLF_H - 24, 16);
    c.clip();
    c.fillStyle = 'rgba(255,255,255,0.055)';
    for (let y = 12; y < GOLF_H; y += 56) {
      c.fillRect(12, y, GOLF_W - 24, 28);
    }
    c.restore();

    // Inset outline.
    rr(12, 12, GOLF_W - 24, GOLF_H - 24, 16);
    c.lineWidth = 2;
    c.strokeStyle = 'rgba(255,255,255,0.16)';
    c.stroke();

    drawHole(hole);
    drawAimPreview(hole);
    drawBall();

    for (const p of popups) {
      const k = p.life / p.max;
      c.save();
      c.globalAlpha = 1 - k * k;
      c.fillStyle = p.color;
      c.font = '800 15px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(p.text, p.x, p.y - k * 22);
      c.restore();
    }
  }

  // ---------- input ----------

  const gesture = bindAimDrag({
    surface: stageEl,
    toLogical: (clientX, clientY) => view.clientToLogical(clientX, clientY, stageEl.getBoundingClientRect()),
    anchor: () => ({ x: state.ball.x, y: state.ball.y }),
    maxDrag: MAX_DRAG,
    mode: 'pull',
    minPower: MIN_POWER,
    enabled: () => state.status === 'aiming',
    onStart: (aim) => {
      sfx.unlock();
      keyboardAim = false;
      pointerAim = aim;
    },
    onAim: (aim) => {
      pointerAim = aim;
    },
    onRelease: (aim) => {
      const next = { ...aim };
      pointerAim = null;
      shoot(next);
    },
    onCancel: () => {
      pointerAim = null;
    },
    onInvalid: () => {
      pointerAim = null;
      chrome.toast('把小球往回拖远一点再松手', 900);
    },
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      newGame();
      return;
    }
    if (state.status !== 'aiming') return;
    if (stepper.nudge(e.key)) {
      e.preventDefault();
      keyboardAim = true;
      pointerAim = null;
      return;
    }
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      shoot(stepper.aim);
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
      onError: (error) => console.error('[golf] loop error', error),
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
  chrome.toast(`${HOLES_LABEL[cfg.holes]} · ${GUIDE_LABEL[cfg.guide]}`, 1800);
  void course;
  void gesture;
}