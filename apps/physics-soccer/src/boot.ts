import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { VirtualStage } from '@games/render/virtual-stage';
import {
  bindAimDrag,
  createAimStepper,
  drawDottedPath,
  drawPowerArc,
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
  SOCCER_CURVE_BEND,
  SOCCER_GOAL_X1,
  SOCCER_GOAL_X2,
  SOCCER_GOAL_Y,
  SOCCER_H,
  SOCCER_SHOTS,
  SOCCER_SPOT_X,
  SOCCER_SPOT_Y,
  SOCCER_W,
  createStateSoccer,
  dispatchSoccer,
  normalizeConfigSoccer,
  soccerShotsLeft,
  type ConfigSoccer,
  type SoccerDifficulty,
  type SoccerEvent,
  type SoccerMode,
  type StateSoccer,
} from '@games/kernel-soccer';

export interface GameSoccerOptions {
  difficulty?: SoccerDifficulty;
  mode?: SoccerMode;
}

export interface BootSoccerConfig {
  brand: BrandConfig;
  game?: GameSoccerOptions;
}

const DIFF_LABEL: Record<SoccerDifficulty, string> = { easy: '轻松', normal: '标准', hard: '硬核' };
const MODE_LABEL: Record<SoccerMode, string> = { series: '5 球挑战', timed: '限时 60 秒' };
const MAX_DRAG = 140;
const MIN_POWER = 0.06;

interface Palette {
  bg: string;
  surface: string;
  text: string;
  textDim: string;
  accent: string;
  accentStrong: string;
  accentInk: string;
  grass: string;
  grass2: string;
  line: string;
  keeper: string;
  keeper2: string;
  skin: string;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function fmtClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function bootSoccer({ brand, game }: BootSoccerConfig): void {
  const cfg: ConfigSoccer = normalizeConfigSoccer(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `soccer:best:${cfg.difficulty}:${cfg.mode}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#aim-tip');
  const scoreEl = $('#score');
  const goalsEl = $('#goals');
  const streakEl = $('#streak');
  const leftEl = $('#left');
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
    logicalWidth: SOCCER_W,
    logicalHeight: SOCCER_H,
    mode: 'contain',
    safeInset: { top: 6, right: 6, bottom: 6, left: 6 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateSoccer = createStateSoccer(newSeed(), cfg);
  let endTimer: number | undefined;
  let roundToken = 0;
  let roundEnded = false;
  let palette: Palette;
  let lastHud = '';
  let tipVisible = true;
  let pointerAim: AimVector | null = null;
  let keyboardAim = false;
  const stepper: AimStepper = createAimStepper({ dirX: 0, dirY: -1, power: 0.72 });
  const popups: Popup[] = [];

  function readPalette(): Palette {
    const cs = getComputedStyle(stageEl);
    const get = (name: string, fallback: string): string => cs.getPropertyValue(name).trim() || fallback;
    return {
      bg: get('--bg', '#faf8ef'),
      surface: get('--surface', '#ffffff'),
      text: get('--text', '#3b332b'),
      textDim: get('--text-dim', '#8a7f72'),
      accent: get('--accent', '#f5a623'),
      accentStrong: get('--accent-strong', '#d97706'),
      accentInk: get('--accent-ink', '#1b1405'),
      grass: get('--soccer-grass', '#2f9e57'),
      grass2: get('--soccer-grass-2', '#25874a'),
      line: get('--soccer-line', 'rgba(255,255,255,0.82)'),
      keeper: get('--soccer-keeper', '#f59e0b'),
      keeper2: get('--soccer-keeper-2', '#b45309'),
      skin: get('--soccer-skin', '#f6c9a0'),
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

  function updateHud(): void {
    const clock = fmtClock(state.timeLeftMs);
    const leftText = cfg.mode === 'timed' ? clock : String(soccerShotsLeft(state));
    const goalsText = cfg.mode === 'series' ? `${state.goals}/${SOCCER_SHOTS}` : String(state.goals);
    const sig = `${state.score}:${goalsText}:${state.streak}:${leftText}:${state.phase}`;
    if (sig !== lastHud) {
      lastHud = sig;
      setText(scoreEl, String(state.score));
      setText(goalsEl, goalsText);
      setText(streakEl, `x${state.streak}`);
      setText(leftEl, leftText);
    }
    stageEl.dataset.difficulty = cfg.difficulty;
    stageEl.dataset.mode = cfg.mode;
    stageEl.dataset.phase = state.phase;
    stageEl.dataset.status = state.phase;
    stageEl.dataset.goals = String(state.goals);
    stageEl.dataset.shots = String(state.shotsTaken);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.streak = String(state.streak);
    stageEl.dataset.time = String(Math.ceil(state.timeLeftMs / 1000));
  }

  function setTipVisible(show: boolean): void {
    if (show === tipVisible) return;
    tipVisible = show;
    tipEl.classList.toggle('is-hidden', !show);
  }

  function pushPopup(x: number, y: number, text: string, color: string): void {
    popups.push({ x: clamp(x, 48, SOCCER_W - 48), y: clamp(y, 34, SOCCER_H - 34), text, life: 0, max: 950, color });
  }

  function recordBest(): void {
    if (state.score > best) {
      best = state.score;
      store.save(bestSlot, best);
    }
  }

  // ---------- events / flow ----------

  function handleEvents(events: SoccerEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'shoot') {
        sfx.play('hit');
        hapticCue('tap');
        setTipVisible(false);
      } else if (ev.type === 'goal') {
        recordBest();
        sfx.play('match', { semitone: Math.min(ev.streak - 1, 6) * 2 });
        hapticCue(ev.streak >= 2 ? 'combo' : 'success');
        pulseClass(scoreEl, 'is-bumped');
        if (ev.streak >= 2) pulseClass(streakEl, 'is-bumped');
        const cornerTag = ev.corner ? ' 死角' : '';
        pushPopup(ev.aimX, GOAL_Y_LABEL, `+${ev.points}${cornerTag}`, '#fef08a');
        chrome.toast(
          `进球！+${ev.points}${ev.corner ? ' · 死角奖励' : ''}${ev.streak >= 2 ? ` · 连击 x${ev.streak}` : ''}`,
          1000,
        );
      } else if (ev.type === 'saved') {
        sfx.play('miss');
        hapticCue('fail');
        pushPopup(ev.aimX, GOAL_Y_LABEL, '被扑出！', '#e2e8f0');
        chrome.toast('被门将扑出，换个角度试试', 900);
      } else if (ev.type === 'wide') {
        sfx.play('miss');
        hapticCue('fail');
        pushPopup(ev.aimX, GOAL_Y_LABEL, '偏出！', '#fecaca');
        chrome.toast('偏出球门，往门框里收一点', 900);
      } else if (ev.type === 'reset') {
        pointerAim = null;
        keyboardAim = false;
      } else if (ev.type === 'over') {
        handleOver(ev);
      }
    }
    updateHud();
  }

  function handleOver(ev: Extract<SoccerEvent, { type: 'over' }>): void {
    if (roundEnded) return;
    roundEnded = true;
    recordBest();
    const record = state.score > bestAtStart && state.score > 0;
    sfx.play('over', { delay: 0.15 });
    if (record) sfx.play('record', { delay: 0.4 });
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      if (ev.reason === 'time') {
        setText(modalEyebrow, 'FULL TIME');
        setText(modalTitle, '时间到！');
      } else {
        setText(modalEyebrow, 'SHOOTOUT OVER');
        setText(modalTitle, '全部罚完！');
      }
      setText(
        modalText,
        `${ev.shots} 罚 ${ev.goals} 中 · 最高连击 x${ev.bestStreak} · ${DIFF_LABEL[cfg.difficulty]}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(ev.score));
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
    const idleSeries = state.phase === 'aiming' && cfg.mode === 'series';
    if (state.phase !== 'over' && !idleSeries) {
      const res = dispatchSoccer(state, { type: 'tick', ms: dtMs });
      state = res.state;
      if (res.events.length > 0) handleEvents(res.events);
    }
    updateHud();
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    popups.length = 0;
    pointerAim = null;
    keyboardAim = false;
    bestAtStart = best;
    state = createStateSoccer(newSeed(), cfg);
    stepper.aim = { dirX: 0, dirY: -1, power: 0.72, distance: 0.72 * 120, angle: -Math.PI / 2 };
    lastHud = '';
    setTipVisible(true);
    updateHud();
    draw();
    chrome.toast(`${DIFF_LABEL[cfg.difficulty]} · ${MODE_LABEL[cfg.mode]}`, 1600);
  }

  function aimXFromDirection(a: AimVector): number | null {
    if (a.dirY > -0.08) return null;
    const t = (SOCCER_GOAL_Y - SOCCER_SPOT_Y) / a.dirY;
    if (!Number.isFinite(t) || t <= 0) return null;
    return SOCCER_SPOT_X + a.dirX * t;
  }

  function shoot(aimX: number, power: number): void {
    if (state.phase !== 'aiming') return;
    const clamped = clamp(aimX, SOCCER_GOAL_X1 - 36, SOCCER_GOAL_X2 + 36);
    const res = dispatchSoccer(state, { type: 'shoot', aimX: clamped, power });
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

  function flightPoint(u: number, aimX: number, curve: number): Vec2 {
    const uc = clamp(u, 0, 1);
    const bend = curve * SOCCER_CURVE_BEND;
    return {
      x: SOCCER_SPOT_X + (aimX - SOCCER_SPOT_X) * uc + bend * Math.sin(Math.PI * uc),
      y: SOCCER_SPOT_Y + (SOCCER_GOAL_Y - SOCCER_SPOT_Y) * uc,
    };
  }

  function drawPitch(): void {
    const c = ctx as CanvasRenderingContext2D;
    rr(0, 0, SOCCER_W, SOCCER_H, 22);
    c.fillStyle = palette.grass2;
    c.fill();

    // Mown bands.
    const bands = 10;
    const bandH = SOCCER_H / bands;
    for (let i = 0; i < bands; i++) {
      if (i % 2 === 0) continue;
      c.fillStyle = 'rgba(255,255,255,0.045)';
      c.fillRect(0, i * bandH, SOCCER_W, bandH);
    }

    // Vignette edge.
    const vg = c.createRadialGradient(SOCCER_W / 2, SOCCER_H * 0.45, 90, SOCCER_W / 2, SOCCER_H / 2, 360);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.22)');
    c.fillStyle = vg;
    c.fillRect(0, 0, SOCCER_W, SOCCER_H);

    // Field lines.
    c.save();
    c.strokeStyle = palette.line;
    c.lineWidth = 2;
    c.globalAlpha = 0.78;
    c.beginPath();
    c.moveTo(14, SOCCER_GOAL_Y);
    c.lineTo(SOCCER_W - 14, SOCCER_GOAL_Y);
    c.stroke();
    // Penalty box.
    c.strokeRect(48, SOCCER_GOAL_Y, SOCCER_W - 96, 190);
    // Six-yard box.
    c.strokeRect(124, SOCCER_GOAL_Y, 112, 56);
    // Penalty spot.
    c.globalAlpha = 0.86;
    c.fillStyle = palette.line;
    c.beginPath();
    c.arc(SOCCER_SPOT_X, SOCCER_SPOT_Y, 3, 0, Math.PI * 2);
    c.fill();
    // Penalty arc.
    c.beginPath();
    c.arc(SOCCER_SPOT_X, SOCCER_SPOT_Y, 62, -Math.PI * 0.72, -Math.PI * 0.28);
    c.stroke();
    // Corner arcs.
    c.globalAlpha = 0.5;
    c.beginPath();
    c.arc(14, SOCCER_GOAL_Y, 0, 0, 0);
    c.stroke();
    c.restore();

    // Goal net (behind goal line).
    const netTop = 34;
    const netH = SOCCER_GOAL_Y - netTop;
    c.save();
    c.fillStyle = 'rgba(255,255,255,0.13)';
    c.fillRect(SOCCER_GOAL_X1, netTop, SOCCER_GOAL_X2 - SOCCER_GOAL_X1, netH);
    c.strokeStyle = 'rgba(255,255,255,0.34)';
    c.lineWidth = 1;
    for (let x = SOCCER_GOAL_X1 + 12; x < SOCCER_GOAL_X2; x += 12) {
      c.beginPath();
      c.moveTo(x, netTop);
      c.lineTo(x, SOCCER_GOAL_Y);
      c.stroke();
    }
    for (let y = netTop + 10; y < SOCCER_GOAL_Y; y += 10) {
      c.beginPath();
      c.moveTo(SOCCER_GOAL_X1, y);
      c.lineTo(SOCCER_GOAL_X2, y);
      c.stroke();
    }
    // Goal frame.
    c.strokeStyle = '#f8fafc';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(SOCCER_GOAL_X1, SOCCER_GOAL_Y + 2);
    c.lineTo(SOCCER_GOAL_X1, netTop);
    c.lineTo(SOCCER_GOAL_X2, netTop);
    c.lineTo(SOCCER_GOAL_X2, SOCCER_GOAL_Y + 2);
    c.stroke();
    c.strokeStyle = 'rgba(15,23,42,0.25)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(SOCCER_GOAL_X1 + 3, SOCCER_GOAL_Y + 2);
    c.lineTo(SOCCER_GOAL_X1 + 3, netTop + 3);
    c.lineTo(SOCCER_GOAL_X2 - 3, netTop + 3);
    c.lineTo(SOCCER_GOAL_X2 - 3, SOCCER_GOAL_Y + 2);
    c.stroke();
    c.restore();
  }

  function drawKeeper(): void {
    const c = ctx as CanvasRenderingContext2D;
    const kx = state.keeper.x;
    const baseY = SOCCER_GOAL_Y + 18;
    const diving = state.phase === 'flying' || state.phase === 'result';
    const tilt = diving ? clamp((state.keeper.x - SOCCER_SPOT_X) / 85, -1, 1) * 0.26 : 0;
    c.save();
    c.translate(kx, baseY);
    c.rotate(tilt);

    // Ground shadow.
    c.fillStyle = 'rgba(0,0,0,0.26)';
    c.beginPath();
    c.ellipse(0, 10, 24, 6, 0, 0, Math.PI * 2);
    c.fill();

    // Legs.
    c.fillStyle = '#1f2937';
    rr(-11, -2, 8, 17, 3);
    c.fill();
    rr(3, -2, 8, 17, 3);
    c.fill();
    // Boots.
    c.fillStyle = '#f8fafc';
    rr(-13, 12, 11, 5, 2.5);
    c.fill();
    rr(2, 12, 11, 5, 2.5);
    c.fill();

    // Torso.
    const tg = c.createLinearGradient(0, -24, 0, 2);
    tg.addColorStop(0, palette.keeper);
    tg.addColorStop(1, palette.keeper2);
    rr(-13, -24, 26, 26, 9);
    c.fillStyle = tg;
    c.fill();
    c.lineWidth = 1.4;
    c.strokeStyle = 'rgba(0,0,0,0.3)';
    c.stroke();
    // Number-ish stripe.
    c.fillStyle = 'rgba(255,255,255,0.75)';
    c.fillRect(-2.5, -21, 5, 20);

    // Arms with gloves.
    c.save();
    c.translate(0, -16);
    c.fillStyle = palette.keeper;
    c.strokeStyle = 'rgba(0,0,0,0.3)';
    c.lineWidth = 1.4;
    rr(-32, -4, 64, 8, 4);
    c.fill();
    c.stroke();
    c.fillStyle = '#fef08a';
    c.beginPath();
    c.arc(-33, 0, 5.2, 0, Math.PI * 2);
    c.arc(33, 0, 5.2, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.restore();

    // Head.
    c.beginPath();
    c.arc(0, -33, 8.5, 0, Math.PI * 2);
    c.fillStyle = palette.skin;
    c.fill();
    c.lineWidth = 1.3;
    c.strokeStyle = 'rgba(0,0,0,0.32)';
    c.stroke();
    // Hair.
    c.beginPath();
    c.arc(0, -35, 8.5, Math.PI * 1.05, Math.PI * 1.95);
    c.fillStyle = '#3f2a1d';
    c.fill();
    c.restore();
  }

  function drawBallAt(x: number, y: number, r: number): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.beginPath();
    c.ellipse(x + 1.6, y + 2.6, r * 0.95, r * 0.62, 0, 0, Math.PI * 2);
    c.fill();

    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, 0.5, x, y, r + 0.8);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.7, '#f1f5f9');
    g.addColorStop(1, '#cbd5e1');
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 1;
    c.strokeStyle = 'rgba(15,23,42,0.36)';
    c.stroke();

    // Pentagon pattern.
    c.fillStyle = '#1e293b';
    const pent = (cx: number, cy: number, rad: number, rot: number): void => {
      c.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = rot + (i * Math.PI * 2) / 5;
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fill();
    };
    pent(x, y, r * 0.3, -Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      pent(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.16, a + Math.PI / 5);
    }
    c.restore();
  }

  function drawAimPreview(): void {
    if (state.phase !== 'aiming') return;
    const active = pointerAim ?? (keyboardAim ? stepper.aim : null);
    if (!active) return;
    const aimX = aimXFromDirection(active);
    if (aimX === null) return;
    const clamped = clamp(aimX, SOCCER_GOAL_X1 - 36, SOCCER_GOAL_X2 + 36);
    const curve = clamp((clamped - SOCCER_SPOT_X) / 96, -1, 1);
    const c = ctx as CanvasRenderingContext2D;
    const pts: Vec2[] = [];
    for (let i = 0; i <= 18; i++) pts.push(flightPoint(i / 18, clamped, curve));
    const inside = clamped >= SOCCER_GOAL_X1 + 2 && clamped <= SOCCER_GOAL_X2 - 2;
    drawDottedPath(c, pts, { color: '#fffbe6', alpha: 0.86, step: 9, dotRadius: 2 });

    // Target reticle on the goal line.
    c.save();
    c.strokeStyle = inside ? '#fde047' : '#fb7185';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(clamped, SOCCER_GOAL_Y, 9, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.moveTo(clamped - 13, SOCCER_GOAL_Y);
    c.lineTo(clamped + 13, SOCCER_GOAL_Y);
    c.moveTo(clamped, SOCCER_GOAL_Y - 13);
    c.lineTo(clamped, SOCCER_GOAL_Y + 13);
    c.stroke();
    c.restore();

    // Power ring around the ball at the spot.
    drawPowerArc(c, SOCCER_SPOT_X, SOCCER_SPOT_Y, 13, active.power, {
      color: active.power > 0.82 ? '#fb7185' : '#fde68a',
      baseColor: 'rgba(255,255,255,0.28)',
      lineWidth: 3.2,
      alpha: 0.95,
    });
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.restore();

    drawPitch();
    drawAimPreview();
    drawKeeper();

    // Flight trail.
    if (state.phase === 'flying' && state.flightTotalMs > 0) {
      const u = clamp(1 - state.flightRemainMs / state.flightTotalMs, 0, 1);
      c.save();
      for (let i = 1; i <= 5; i++) {
        const uu = u - i * 0.028;
        if (uu < 0) break;
        const p = flightPoint(uu, state.aimX, state.curve);
        c.globalAlpha = 0.24 - i * 0.035;
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(p.x, p.y, 7 - i * 0.7, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    drawBallAt(state.ball.x, state.ball.y, 7);

    for (const p of popups) {
      const k = p.life / p.max;
      c.save();
      c.globalAlpha = 1 - k * k;
      c.fillStyle = p.color;
      c.font = '800 16px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(p.text, p.x, p.y - k * 18);
      c.restore();
    }
  }

  // ---------- input ----------

  const gesture = bindAimDrag({
    surface: stageEl,
    toLogical: (clientX, clientY) => view.clientToLogical(clientX, clientY, stageEl.getBoundingClientRect()),
    anchor: () => ({ x: SOCCER_SPOT_X, y: SOCCER_SPOT_Y }),
    maxDrag: MAX_DRAG,
    mode: 'toward',
    minPower: MIN_POWER,
    enabled: () => state.phase === 'aiming',
    onStart: (aim) => {
      sfx.unlock();
      keyboardAim = false;
      pointerAim = aim;
    },
    onAim: (aim) => {
      pointerAim = aim;
    },
    onRelease: (aim) => {
      const aimX = aimXFromDirection(aim);
      pointerAim = null;
      if (aimX === null) {
        chrome.toast('往球门方向拖动再松手', 900);
        return;
      }
      shoot(aimX, aim.power);
    },
    onCancel: () => {
      pointerAim = null;
    },
    onInvalid: () => {
      pointerAim = null;
      chrome.toast('往球门方向拖远一点再松手', 900);
    },
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      newGame();
      return;
    }
    if (state.phase !== 'aiming') return;
    if (stepper.nudge(e.key)) {
      e.preventDefault();
      keyboardAim = true;
      pointerAim = null;
      return;
    }
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      const aimX = aimXFromDirection(stepper.aim);
      if (aimX === null) {
        chrome.toast('往球门方向瞄准再射门', 900);
        return;
      }
      shoot(aimX, stepper.aim.power);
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
      onError: (error) => console.error('[soccer] loop error', error),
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
  chrome.toast(`${DIFF_LABEL[cfg.difficulty]} · ${MODE_LABEL[cfg.mode]}`, 1800);
  void gesture;
}

const GOAL_Y_LABEL = SOCCER_GOAL_Y - 34;