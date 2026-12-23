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
  RACER_CARS,
  RACER_DIFFS,
  RACER_PLAYER_Y,
  RACER_ROAD_LEFT,
  RACER_ROAD_RIGHT,
  RACER_STAGE_H,
  RACER_STAGE_W,
  RACER_TRACKS,
  createStateRacer,
  dispatchRacer,
  racerSummary,
  type ConfigRacer,
  type RacerCar,
  type RacerDifficulty,
  type RacerEvent,
  type RacerTrack,
  type StateRacer,
} from '@games/kernel-arcade-racer';

export interface GameArcadeRacerOptions {
  track?: RacerTrack;
  car?: RacerCar;
  difficulty?: RacerDifficulty;
}

export interface BootArcadeRacerConfig {
  brand: BrandConfig;
  game?: GameArcadeRacerOptions;
}

const W = RACER_STAGE_W;
const H = RACER_STAGE_H;
const ROAD_LEFT = RACER_ROAD_LEFT;
const ROAD_RIGHT = RACER_ROAD_RIGHT;
const TAU = Math.PI * 2;
const FONT = 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';

interface TrackLook {
  skyA: string;
  skyB: string;
  roadA: string;
  roadB: string;
  lane: string;
  edge: string;
  curbA: string;
  curbB: string;
  sideA: string;
  sideB: string;
  accent: string;
  scenery: 'city' | 'coast' | 'night';
  motifs: readonly string[];
  traffic: readonly string[];
  sun: string;
}

const LOOKS: Record<RacerTrack, TrackLook> = {
  city: {
    skyA: '#fef3c7',
    skyB: '#fde68a',
    roadA: '#475569',
    roadB: '#334155',
    lane: '#fde68a',
    edge: '#f8fafc',
    curbA: '#ef4444',
    curbB: '#f8fafc',
    sideA: '#e2e8f0',
    sideB: '#cbd5e1',
    accent: '#f97316',
    scenery: 'city',
    motifs: ['#fb923c', '#60a5fa', '#f472b6', '#facc15', '#34d399', '#a78bfa'],
    traffic: ['#ef4444', '#3b82f6', '#10b981', '#a855f7', '#f59e0b', '#e2e8f0'],
    sun: '#fb923c',
  },
  coast: {
    skyA: '#a5f3fc',
    skyB: '#67e8f9',
    roadA: '#64748b',
    roadB: '#475569',
    lane: '#ffffff',
    edge: '#fffbeb',
    curbA: '#fbbf24',
    curbB: '#fff7ed',
    sideA: '#38bdf8',
    sideB: '#0ea5e9',
    accent: '#0ea5e9',
    scenery: 'coast',
    motifs: ['#fef08a', '#ffffff', '#fb7185', '#f97316'],
    traffic: ['#f43f5e', '#0ea5e9', '#14b8a6', '#f59e0b', '#8b5cf6', '#f8fafc'],
    sun: '#fde047',
  },
  night: {
    skyA: '#0f172a',
    skyB: '#1e1b4b',
    roadA: '#1f2937',
    roadB: '#111827',
    lane: '#f0abfc',
    edge: '#67e8f9',
    curbA: '#ec4899',
    curbB: '#312e81',
    sideA: '#0b1026',
    sideB: '#1e1b4b',
    accent: '#f472b6',
    scenery: 'night',
    motifs: ['#f472b6', '#22d3ee', '#a78bfa', '#facc15'],
    traffic: ['#f43f5e', '#38bdf8', '#34d399', '#c084fc', '#fbbf24', '#e2e8f0'],
    sun: '#e0e7ff',
  },
};

interface BestRecord {
  score: number;
  distanceM: number;
  coins: number;
  nearMisses: number;
  bestCombo: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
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

function sanitizeBest(raw: unknown): BestRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<BestRecord>;
  if (typeof o.score !== 'number' || !Number.isFinite(o.score) || o.score <= 0) return null;
  return {
    score: Math.round(o.score),
    distanceM: typeof o.distanceM === 'number' && Number.isFinite(o.distanceM) ? Math.max(0, Math.round(o.distanceM)) : 0,
    coins: typeof o.coins === 'number' && Number.isFinite(o.coins) ? Math.max(0, Math.floor(o.coins)) : 0,
    nearMisses: typeof o.nearMisses === 'number' && Number.isFinite(o.nearMisses) ? Math.max(0, Math.floor(o.nearMisses)) : 0,
    bestCombo: typeof o.bestCombo === 'number' && Number.isFinite(o.bestCombo) ? Math.max(0, Math.floor(o.bestCombo)) : 0,
  };
}

function carColor(car: RacerCar): { a: string; b: string; stripe: string } {
  return car === 'muscle'
    ? { a: '#f87171', b: '#b91c1c', stripe: '#fef2f2' }
    : { a: '#fdba74', b: '#ea580c', stripe: '#fff7ed' };
}

export function bootArcadeRacer({ brand, game }: BootArcadeRacerConfig): void {
  const initial = createStateRacer(newSeed(), game);
  const cfg: ConfigRacer = { track: initial.track, car: initial.car, difficulty: initial.difficulty };
  const trackSpec = RACER_TRACKS[cfg.track];
  const carSpec = RACER_CARS[cfg.car];
  const diffSpec = RACER_DIFFS[cfg.difficulty];
  const look = LOOKS[cfg.track];
  const modeTag = `${trackSpec.name} · ${carSpec.name} · ${diffSpec.name}`;

  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'pulse' });
  const bestSlot = `arcade-racer:best:${cfg.track}:${cfg.car}:${cfg.difficulty}`;
  let best = sanitizeBest(store.load<unknown>(bestSlot, null));

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#ctrl-tip');
  const scoreEl = $('#score');
  const distEl = $('#dist');
  const heartsEl = $('#hearts');
  const bestEl = $('#best');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const btnLeft = $<HTMLButtonElement>('#btn-left');
  const btnRight = $<HTMLButtonElement>('#btn-right');
  const btnNitro = $<HTMLButtonElement>('#btn-nitro');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D not supported');

  const view = new VirtualStage({
    logicalWidth: W,
    logicalHeight: H,
    mode: 'contain',
    safeInset: { top: 8, right: 8, bottom: 8, left: 8 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';
  stageEl.dataset.modeTag = modeTag;
  stageEl.dataset.track = cfg.track;
  stageEl.dataset.car = cfg.car;
  stageEl.dataset.difficulty = cfg.difficulty;

  let state: StateRacer = initial;
  let endTimer: number | undefined;
  let roundToken = 0;
  let roundEnded = false;
  let tipVisible = true;
  let lastHud = '';
  let lastEvent = 'ready';
  let palette = readPalette();

  let pointerSteer: number | null = null;
  let activePointer: number | null = null;
  let holdLeft = false;
  let holdRight = false;
  let holdNitro = false;
  const keys = new Set<string>();

  const sparks: Spark[] = [];
  const popups: Popup[] = [];
  let shakeMs = 0;
  let shakeMax = 1;
  let shakeAmp = 0;

  function readPalette(): { text: string; dim: string; bg: string; surface: string; accent: string } {
    const cs = getComputedStyle(document.documentElement);
    const get = (name: string, fallback: string): string => cs.getPropertyValue(name).trim() || fallback;
    return {
      text: get('--text', '#1c1917'),
      dim: get('--text-dim', '#78716c'),
      bg: get('--bg', '#faf8ef'),
      surface: get('--surface', '#ffffff'),
      accent: get('--accent', '#f97316'),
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
      onBack: () => {
        if (dialog.isOpen) return false;
        releaseInputs();
        return true;
      },
    },
  });
  palette = readPalette();

  function setTipVisible(show: boolean): void {
    if (show === tipVisible) return;
    tipVisible = show;
    tipEl.classList.toggle('is-hidden', !show);
  }

  function releaseInputs(): void {
    pointerSteer = null;
    activePointer = null;
    holdLeft = false;
    holdRight = false;
    holdNitro = false;
    keys.clear();
  }

  // ---------- HUD / dataset ----------

  function updateHud(): void {
    const sig = `${state.status}:${state.score}:${Math.round(state.distanceM)}:${state.health}:${best ? best.score : 0}`;
    if (sig === lastHud) return;
    lastHud = sig;
    setText(scoreEl, String(state.score));
    setText(distEl, `${Math.round(state.distanceM)}m`);
    setText(heartsEl, '♥'.repeat(state.health) + '♡'.repeat(Math.max(0, state.maxHealth - state.health)));
    heartsEl.setAttribute('aria-label', `剩余 ${state.health} 颗心`);
    setText(bestEl, best ? String(best.score) : '—');
  }

  function syncDataset(): void {
    stageEl.dataset.status = state.status;
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.distanceM = String(Math.round(state.distanceM));
    stageEl.dataset.coins = String(state.coins);
    stageEl.dataset.health = String(state.health);
    stageEl.dataset.maxHealth = String(state.maxHealth);
    stageEl.dataset.nearMisses = String(state.nearMisses);
    stageEl.dataset.combo = String(state.combo);
    stageEl.dataset.bestCombo = String(state.bestCombo);
    stageEl.dataset.nitro = state.nitro.toFixed(2);
    stageEl.dataset.nitroActive = state.nitroActive ? '1' : '0';
    stageEl.dataset.speed = state.speed.toFixed(1);
    stageEl.dataset.playerX = state.playerX.toFixed(1);
    stageEl.dataset.timeMs = String(Math.round(state.timeMs));
    stageEl.dataset.lastEvent = lastEvent;
    stageEl.dataset.endedReason = state.endedReason;
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
  }

  // ---------- effects ----------

  function addPopup(x: number, y: number, text: string, color: string, lifeMs = 850): void {
    popups.push({ x: clamp(x, 42, W - 42), y: clamp(y, 70, H - 90), text, life: 0, max: lifeMs, color });
    if (popups.length > 8) popups.shift();
  }

  function spawnSparks(x: number, y: number, count: number, colors: readonly string[], power = 1): void {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * TAU + (i % 3) * 0.3 + x * 0.013;
      const speed = (40 + ((i * 41) % 90)) * power;
      const life = 340 + ((i * 47) % 260);
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 28 * power,
        life: 0,
        max: life,
        size: 1.8 + ((i * 11) % 5) * 0.6,
        color: colors[i % colors.length] as string,
      });
    }
    if (sparks.length > 140) sparks.splice(0, sparks.length - 140);
  }

  function addShake(amp: number, ms: number): void {
    shakeAmp = Math.max(shakeAmp, amp);
    shakeMs = Math.max(shakeMs, ms);
    shakeMax = Math.max(shakeMax, ms);
  }

  // ---------- round lifecycle ----------

  function finishRound(): void {
    if (roundEnded) return;
    roundEnded = true;
    releaseInputs();
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    const summary = racerSummary(state);
    const record = !best || summary.score > best.score;
    if (record) {
      best = {
        score: summary.score,
        distanceM: summary.distanceM,
        coins: summary.coins,
        nearMisses: summary.nearMisses,
        bestCombo: summary.bestCombo,
      };
      store.save(bestSlot, best);
    }
    const token = ++roundToken;
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, record ? 'NEW RECORD' : 'RUN COMPLETE');
      setText(modalTitle, record ? '刷新纪录！' : '极速抵达！');
      setText(
        modalText,
        `${modeTag} · 里程 ${summary.distanceM}m · 金币 ${summary.coins} · 擦车 ${summary.nearMisses} 次 · 最高连击 ×${summary.bestCombo}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(summary.score));
      setText(modalBest, best ? String(best.score) : '—');
      updateHud();
      dialog.open();
      syncDataset();
      if (record) {
        sfx.play('record');
        hapticCue('record');
      } else {
        sfx.play('finish');
        hapticCue('success');
      }
    }, 520);
  }

  function handleEvents(events: RacerEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'near-miss') {
        lastEvent = 'near-miss';
        addPopup(ev.x, ev.y, `擦车 +${ev.points}`, '#fbbf24');
        spawnSparks(ev.x, ev.y, 8, ['#fde047', '#fbbf24', '#ffffff'], 0.9);
        sfx.play('gold', { semitone: Math.min(8, ev.combo * 2) });
        if (ev.combo >= 2) hapticCue('success');
        pulseClass(scoreEl, 'is-bumped');
      } else if (ev.type === 'coin') {
        lastEvent = 'coin';
        addPopup(ev.x, ev.y, `+${ev.points}`, '#f59e0b');
        spawnSparks(ev.x, ev.y, 10, ['#fde047', '#f59e0b', '#ffffff'], 1);
        sfx.play('gold', { semitone: 4 });
        hapticCue('success');
        pulseClass(scoreEl, 'is-bumped');
      } else if (ev.type === 'heart') {
        lastEvent = 'heart';
        addPopup(ev.x, ev.y - 8, '+1 ♥', '#f43f5e');
        spawnSparks(ev.x, ev.y, 12, ['#fda4af', '#f43f5e', '#ffffff'], 1);
        sfx.play('success');
        hapticCue('success');
        pulseClass(heartsEl, 'is-bumped');
        chrome.toast('拾回一颗心，继续冲刺！', 1200);
      } else if (ev.type === 'crash') {
        lastEvent = 'crash';
        addPopup(ev.x, ev.y, '撞车 -1♥', '#fecaca');
        spawnSparks(ev.x, ev.y, 18, ['#fb923c', '#ef4444', '#fef08a', '#ffffff'], 1.35);
        addShake(9, 420);
        sfx.play('fail');
        hapticCue('fail');
        pulseClass(heartsEl, 'is-bumped');
      } else if (ev.type === 'nitro') {
        lastEvent = ev.active ? 'nitro' : 'nitro-off';
        if (ev.active) {
          sfx.play('slide');
          hapticCue('warning');
          spawnSparks(state.playerX, RACER_PLAYER_Y + carSpec.height / 2 + 6, 10, ['#67e8f9', '#f0abfc', '#ffffff'], 1.1);
        }
      } else if (ev.type === 'done') {
        lastEvent = 'done';
        finishRound();
      }
    }
  }

  // ---------- simulation ----------

  function inputSteer(): number {
    if (pointerSteer !== null) return pointerSteer;
    let steer = 0;
    if (holdLeft || keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) steer -= 1;
    if (holdRight || keys.has('ArrowRight') || keys.has('d') || keys.has('D')) steer += 1;
    return clamp(steer, -1, 1);
  }

  function inputNitro(): boolean {
    return holdNitro || keys.has(' ') || keys.has('Shift') || keys.has('ArrowUp') || keys.has('w') || keys.has('W');
  }

  function stepSim(dtMs: number): void {
    const dt = dtMs / 1000;
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i] as Popup;
      p.life += dtMs;
      if (p.life >= p.max) popups.splice(i, 1);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i] as Spark;
      s.life += dtMs;
      if (s.life >= s.max) {
        sparks.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= Math.max(0, 1 - 1.4 * dt);
      s.vy = s.vy * Math.max(0, 1 - 1.1 * dt) + 60 * dt;
    }
    if (shakeMs > 0) shakeMs = Math.max(0, shakeMs - dtMs);

    if (state.status === 'playing') {
      if (state.timeMs > 3400 || inputSteer() !== 0 || pointerSteer !== null || inputNitro()) setTipVisible(false);
      const res = dispatchRacer(state, { type: 'tick', ms: dtMs, steer: inputSteer(), nitro: inputNitro() });
      if (res.state !== state) {
        state = res.state;
        if (res.events.length > 0) handleEvents(res.events);
      }
    }
    updateHud();
    syncDataset();
  }

  // ---------- drawing helpers ----------

  function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + rad, y);
    c.arcTo(x + w, y, x + w, y + h, rad);
    c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad);
    c.arcTo(x, y, x + w, y, rad);
    c.closePath();
  }

  function drawHeart(c: CanvasRenderingContext2D, x: number, y: number, s: number, fill: string): void {
    c.save();
    c.translate(x, y);
    c.scale(s / 16, s / 16);
    c.beginPath();
    c.moveTo(0, 5);
    c.bezierCurveTo(-10, -3, -6, -11, 0, -5);
    c.bezierCurveTo(6, -11, 10, -3, 0, 5);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    c.restore();
  }

  function drawScenery(c: CanvasRenderingContext2D, t: number): void {
    const scroll = state.odometer;
    if (look.scenery === 'city') {
      const period = 164;
      const off = scroll * 0.42;
      for (let i = -1; i < 5; i++) {
        const y = i * period + (off % period);
        for (let side = 0; side < 2; side++) {
          const seed = Math.abs((i + 3) * 13 + side * 7);
          const bh = 96 + (seed * 29) % 52;
          const bx = side === 0 ? 1 : W - 31;
          const col = look.motifs[seed % look.motifs.length] as string;
          rr(c, bx, y, 30, bh, 7);
          c.fillStyle = col;
          c.fill();
          c.fillStyle = 'rgba(255,255,255,0.28)';
          rr(c, bx + 3, y + 3, 24, bh * 0.34, 4);
          c.fill();
          c.fillStyle = 'rgba(15,23,42,0.22)';
          for (let wy = y + bh * 0.45; wy < y + bh - 8; wy += 14) {
            for (let wx = bx + 6; wx < bx + 26; wx += 11) {
              rr(c, wx, wy, 6, 7, 2);
              c.fill();
            }
          }
        }
      }
    } else if (look.scenery === 'coast') {
      const period = 116;
      const off = scroll * 0.5;
      for (let i = -1; i < 7; i++) {
        const y = i * period + (off % period);
        const wob = Math.sin((t + i * 370) * 0.003) * 3;
        for (let side = 0; side < 2; side++) {
          const cx = side === 0 ? 16 : W - 16;
          c.strokeStyle = 'rgba(255,255,255,0.62)';
          c.lineWidth = 2.2;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(cx - 8, y + wob);
          c.quadraticCurveTo(cx, y - 4 + wob, cx + 8, y + wob);
          c.stroke();
          c.beginPath();
          c.moveTo(cx - 5, y + 14 - wob);
          c.quadraticCurveTo(cx + 1, y + 10 - wob, cx + 6, y + 14 - wob);
          c.stroke();
        }
        if (i % 2 === 0) {
          for (let side = 0; side < 2; side++) {
            const ux = side === 0 ? 12 : W - 12;
            c.fillStyle = look.motifs[(i + side) % look.motifs.length] as string;
            c.beginPath();
            c.arc(ux, y + 58, 8, Math.PI, 0);
            c.closePath();
            c.fill();
            c.fillStyle = 'rgba(255,255,255,0.7)';
            c.fillRect(ux - 0.8, y + 58, 1.6, 9);
          }
        }
      }
    } else {
      const period = 98;
      const off = scroll * 0.55;
      for (let i = -1; i < 8; i++) {
        const y = i * period + (off % period);
        for (let side = 0; side < 2; side++) {
          const nx = side === 0 ? 8 : W - 30;
          const col = look.motifs[(i + side * 2 + 8) % look.motifs.length] as string;
          c.save();
          c.shadowColor = col;
          c.shadowBlur = 10;
          rr(c, nx, y, 22, 52, 7);
          c.fillStyle = 'rgba(15,23,42,0.86)';
          c.fill();
          c.shadowBlur = 0;
          rr(c, nx + 3, y + 5, 16, 6, 3);
          c.fillStyle = col;
          c.fill();
          rr(c, nx + 3, y + 41, 16, 6, 3);
          c.fillStyle = col;
          c.globalAlpha = 0.75;
          c.fill();
          c.restore();
          c.fillStyle = 'rgba(255,255,255,0.55)';
          for (let k = 0; k < 3; k++) {
            c.beginPath();
            c.arc(side === 0 ? 31 : W - 31, y + 11 + k * 15, 1.4, 0, TAU);
            c.fill();
          }
        }
      }
    }
  }

  function drawRoad(c: CanvasRenderingContext2D): void {
    c.fillStyle = look.roadA;
    c.fillRect(ROAD_LEFT, 0, ROAD_RIGHT - ROAD_LEFT, H);
    const g = c.createLinearGradient(ROAD_LEFT, 0, ROAD_RIGHT, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.16)');
    g.addColorStop(0.16, 'rgba(255,255,255,0.05)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.09)');
    g.addColorStop(0.84, 'rgba(255,255,255,0.04)');
    g.addColorStop(1, 'rgba(0,0,0,0.18)');
    c.fillStyle = g;
    c.fillRect(ROAD_LEFT, 0, ROAD_RIGHT - ROAD_LEFT, H);

    const cperiod = 26;
    const coff = state.odometer % cperiod;
    for (let i = -1; i < Math.ceil(H / cperiod) + 2; i++) {
      const y = i * cperiod + coff;
      const parity = Math.abs(i + Math.floor(state.odometer / cperiod)) % 2;
      c.fillStyle = parity === 0 ? look.curbA : look.curbB;
      c.fillRect(ROAD_LEFT - 6, y, 6, cperiod + 0.6);
      c.fillRect(ROAD_RIGHT, y, 6, cperiod + 0.6);
    }

    c.fillStyle = look.edge;
    c.globalAlpha = 0.9;
    c.fillRect(ROAD_LEFT + 2, 0, 2.5, H);
    c.fillRect(ROAD_RIGHT - 4.5, 0, 2.5, H);
    c.globalAlpha = 1;

    const dperiod = 58;
    const doff = state.odometer % dperiod;
    c.fillStyle = look.lane;
    c.globalAlpha = 0.82;
    for (let i = -1; i < Math.ceil(H / dperiod) + 1; i++) {
      const y = i * dperiod + doff;
      rr(c, 131.5, y, 5, 30, 2.5);
      c.fill();
      rr(c, 223.5, y, 5, 30, 2.5);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  function drawSpeedLines(c: CanvasRenderingContext2D): void {
    const intense = state.nitroActive || state.speed > 190;
    if (!intense) return;
    const n = state.nitroActive ? 16 : 7;
    c.save();
    c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = ROAD_LEFT + 8 + ((i * 53) % (ROAD_RIGHT - ROAD_LEFT - 16));
      const len = 30 + (i % 4) * 16;
      const y = ((i * 137 + state.timeMs * (0.85 + (i % 3) * 0.2)) % (H + 120)) - 60;
      c.strokeStyle = `rgba(255,255,255,${state.nitroActive ? 0.2 : 0.1})`;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, y + len);
      c.stroke();
    }
    c.restore();
  }

  function drawPickups(c: CanvasRenderingContext2D): void {
    for (const p of state.pickups) {
      const bob = Math.sin(p.y * 0.05 + state.timeMs * 0.006) * 1.4;
      if (p.kind === 'coin') {
        const glow = c.createRadialGradient(p.x, p.y + bob, 2, p.x, p.y + bob, 17);
        glow.addColorStop(0, 'rgba(253,224,71,0.45)');
        glow.addColorStop(1, 'rgba(253,224,71,0)');
        c.fillStyle = glow;
        c.beginPath();
        c.arc(p.x, p.y + bob, 17, 0, TAU);
        c.fill();
        c.beginPath();
        c.arc(p.x, p.y + bob, 9, 0, TAU);
        c.fillStyle = '#fbbf24';
        c.fill();
        c.lineWidth = 2;
        c.strokeStyle = '#fef08a';
        c.stroke();
        c.beginPath();
        c.arc(p.x, p.y + bob, 5, 0, TAU);
        c.fillStyle = '#f59e0b';
        c.fill();
        c.fillStyle = 'rgba(255,255,255,0.85)';
        c.beginPath();
        c.arc(p.x - 2.6, p.y + bob - 2.6, 1.6, 0, TAU);
        c.fill();
      } else {
        const pulse = 1 + Math.sin(state.timeMs * 0.008 + p.y * 0.03) * 0.06;
        c.save();
        c.shadowColor = '#fb7185';
        c.shadowBlur = 12;
        drawHeart(c, p.x, p.y + bob, 19 * pulse, '#f43f5e');
        c.restore();
        drawHeart(c, p.x - 2, p.y + bob - 2, 6 * pulse, 'rgba(255,255,255,0.55)');
      }
    }
  }

  function drawTraffic(c: CanvasRenderingContext2D, t: StateRacer['traffic'][number]): void {
    const { x, y, w, h, kind } = t;
    const tint = look.traffic[((t.tint % look.traffic.length) + look.traffic.length) % look.traffic.length] as string;
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.beginPath();
    c.ellipse(x, y + h * 0.42, w * 0.55, h * 0.13, 0, 0, TAU);
    c.fill();

    // wheels
    c.fillStyle = '#0f172a';
    rr(c, x - w / 2 - 2, y - h * 0.28, 3, h * 0.2, 1.5);
    c.fill();
    rr(c, x + w / 2 - 1, y - h * 0.28, 3, h * 0.2, 1.5);
    c.fill();
    rr(c, x - w / 2 - 2, y + h * 0.12, 3, h * 0.2, 1.5);
    c.fill();
    rr(c, x + w / 2 - 1, y + h * 0.12, 3, h * 0.2, 1.5);
    c.fill();

    const body = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    body.addColorStop(0, 'rgba(0,0,0,0.24)');
    body.addColorStop(0.24, 'rgba(255,255,255,0.26)');
    body.addColorStop(0.55, 'rgba(255,255,255,0.04)');
    body.addColorStop(1, 'rgba(0,0,0,0.26)');
    rr(c, x - w / 2, y - h / 2, w, h, kind === 'truck' ? 6 : 9);
    c.fillStyle = tint;
    c.fill();
    c.fillStyle = body;
    c.fill();
    c.lineWidth = 1.2;
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.stroke();

    if (kind === 'truck') {
      rr(c, x - w / 2 + 3, y - h / 2 + 4, w - 6, h * 0.54, 3);
      c.fillStyle = 'rgba(255,255,255,0.22)';
      c.fill();
      c.strokeStyle = 'rgba(15,23,42,0.25)';
      c.lineWidth = 1;
      for (let k = 1; k <= 3; k++) {
        const ly = y - h / 2 + 4 + (h * 0.54 * k) / 4;
        c.beginPath();
        c.moveTo(x - w / 2 + 5, ly);
        c.lineTo(x + w / 2 - 5, ly);
        c.stroke();
      }
      rr(c, x - w / 2 + 4, y + h / 2 - 17, w - 8, 11, 3);
      c.fillStyle = 'rgba(15,23,42,0.62)';
      c.fill();
    } else {
      rr(c, x - w / 2 + 4, y - h / 2 + 8, w - 8, 12, 4);
      c.fillStyle = 'rgba(15,23,42,0.72)';
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.22)';
      rr(c, x - w / 2 + 6, y - h / 2 + 9.5, w - 12, 3, 1.5);
      c.fill();
      rr(c, x - w / 2 + 5, y + 1, w - 10, 12, 4);
      c.fillStyle = 'rgba(15,23,42,0.34)';
      c.fill();
    }

    // rear lights
    c.fillStyle = '#ef4444';
    rr(c, x - w / 2 + 3, y + h / 2 - 5, 7, 3, 1.5);
    c.fill();
    rr(c, x + w / 2 - 10, y + h / 2 - 5, 7, 3, 1.5);
    c.fill();
    // blinkers when near-miss available
    c.fillStyle = 'rgba(255,236,150,0.9)';
    c.beginPath();
    c.arc(x - w / 2 + 4, y + h / 2 - 6, 1.2 + Math.sin(t.y * 0.08 + state.timeMs * 0.01) * 0.5, 0, TAU);
    c.fill();
    c.restore();
  }

  function drawPlayer(c: CanvasRenderingContext2D, t: number): void {
    const { width: w, height: h } = carSpec;
    const x = state.playerX;
    const y = RACER_PLAYER_Y;
    const col = carColor(state.car);
    const blink = state.invulnMs > 0 && Math.floor(state.timeMs / 85) % 2 === 0;
    c.save();

    // ground shadow
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.beginPath();
    c.ellipse(x, y + h * 0.46, w * 0.58, h * 0.15, 0, 0, TAU);
    c.fill();

    // nitro flame
    if (state.nitroActive) {
      const flick = 0.75 + Math.sin(t * 0.045) * 0.25;
      const fg = c.createLinearGradient(0, y + h / 2, 0, y + h / 2 + 34 * flick);
      fg.addColorStop(0, 'rgba(255,255,255,0.95)');
      fg.addColorStop(0.35, 'rgba(103,232,249,0.9)');
      fg.addColorStop(0.7, 'rgba(168,85,247,0.7)');
      fg.addColorStop(1, 'rgba(168,85,247,0)');
      c.fillStyle = fg;
      for (const fx of [-w * 0.26, 0, w * 0.26]) {
        c.beginPath();
        c.moveTo(x + fx - 4, y + h / 2 - 2);
        c.lineTo(x + fx + 4, y + h / 2 - 2);
        c.lineTo(x + fx, y + h / 2 + (fx === 0 ? 36 : 26) * flick);
        c.closePath();
        c.fill();
      }
    }

    if (blink) c.globalAlpha = 0.42;

    // wheels
    c.fillStyle = '#0b1020';
    rr(c, x - w / 2 - 3, y - h * 0.3, 4, h * 0.22, 2);
    c.fill();
    rr(c, x + w / 2 - 1, y - h * 0.3, 4, h * 0.22, 2);
    c.fill();
    rr(c, x - w / 2 - 3, y + h * 0.1, 4, h * 0.24, 2);
    c.fill();
    rr(c, x + w / 2 - 1, y + h * 0.1, 4, h * 0.24, 2);
    c.fill();

    // body
    const body = c.createLinearGradient(x - w / 2, y - h / 2, x + w / 2, y + h / 2);
    body.addColorStop(0, col.a);
    body.addColorStop(0.55, col.b);
    body.addColorStop(1, col.b);
    rr(c, x - w / 2, y - h / 2, w, h, state.car === 'muscle' ? 8 : 10);
    c.fillStyle = body;
    c.fill();
    c.lineWidth = 1.4;
    c.strokeStyle = 'rgba(255,255,255,0.45)';
    c.stroke();

    // racing stripe
    c.fillStyle = col.stripe;
    c.globalAlpha *= 0.86;
    if (state.car === 'muscle') {
      rr(c, x - 6, y - h / 2 + 4, 4, h - 8, 2);
      c.fill();
      rr(c, x + 2, y - h / 2 + 4, 4, h - 8, 2);
      c.fill();
    } else {
      rr(c, x - 2.5, y - h / 2 + 3, 5, h - 6, 2.5);
      c.fill();
    }
    c.globalAlpha = blink ? 0.42 : 1;

    // windshield + roof
    rr(c, x - w / 2 + 4, y - h / 2 + 10, w - 8, 13, 5);
    c.fillStyle = 'rgba(15,23,42,0.78)';
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.28)';
    rr(c, x - w / 2 + 6, y - h / 2 + 11.5, w - 12, 3.4, 1.7);
    c.fill();
    rr(c, x - w / 2 + 5, y + 2, w - 10, 10, 4);
    c.fillStyle = 'rgba(15,23,42,0.36)';
    c.fill();

    // spoiler for hatch, hood vents for muscle
    if (state.car === 'muscle') {
      c.fillStyle = 'rgba(15,23,42,0.5)';
      rr(c, x - w / 2 + 6, y - h / 2 + 5, 5, 3, 1.5);
      c.fill();
      rr(c, x + w / 2 - 11, y - h / 2 + 5, 5, 3, 1.5);
      c.fill();
    }
    c.fillStyle = 'rgba(15,23,42,0.7)';
    rr(c, x - w / 2 + 2, y + h / 2 - 8, w - 4, 4, 2);
    c.fill();

    // headlights & tail lights
    c.fillStyle = '#fef9c3';
    rr(c, x - w / 2 + 4, y - h / 2 + 3, 6, 4, 2);
    c.fill();
    rr(c, x + w / 2 - 10, y - h / 2 + 3, 6, 4, 2);
    c.fill();
    c.fillStyle = '#ef4444';
    rr(c, x - w / 2 + 4, y + h / 2 - 5, 7, 3, 1.5);
    c.fill();
    rr(c, x + w / 2 - 11, y + h / 2 - 5, 7, 3, 1.5);
    c.fill();

    if (state.invulnMs > 0) {
      c.globalAlpha = 0.5;
      c.strokeStyle = '#93c5fd';
      c.lineWidth = 2;
      c.setLineDash([6, 5]);
      c.beginPath();
      c.arc(x, y, w * 0.85, 0, TAU);
      c.stroke();
      c.setLineDash([]);
    }
    c.restore();
  }

  function drawEffects(c: CanvasRenderingContext2D): void {
    for (const s of sparks) {
      const k = 1 - s.life / s.max;
      c.globalAlpha = Math.max(0, k);
      c.fillStyle = s.color;
      c.beginPath();
      c.arc(s.x, s.y, s.size * (0.5 + k * 0.6), 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
    for (const p of popups) {
      const k = p.life / p.max;
      c.save();
      c.globalAlpha = Math.max(0, 1 - k * k);
      c.font = `900 15px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 3.4;
      c.strokeStyle = 'rgba(15,23,42,0.82)';
      c.strokeText(p.text, p.x, p.y - k * 30);
      c.fillStyle = p.color;
      c.fillText(p.text, p.x, p.y - k * 30);
      c.restore();
    }
  }

  function drawHud(c: CanvasRenderingContext2D): void {
    c.save();
    c.textBaseline = 'middle';

    // top-left tag
    c.fillStyle = 'rgba(15,23,42,0.62)';
    rr(c, 12, 14, 170, 28, 14);
    c.fill();
    c.fillStyle = '#f8fafc';
    c.font = `800 11.5px ${FONT}`;
    c.textAlign = 'left';
    c.fillText(`${trackSpec.name} · ${carSpec.name}`, 24, 28.5);

    // top-right difficulty
    c.fillStyle = 'rgba(15,23,42,0.62)';
    rr(c, W - 78, 14, 66, 28, 14);
    c.fill();
    c.fillStyle = look.scenery === 'night' ? '#f9a8d4' : '#fdba74';
    c.font = `800 11.5px ${FONT}`;
    c.textAlign = 'center';
    c.fillText(diffSpec.name, W - 45, 28.5);

    // speed pill
    c.fillStyle = 'rgba(15,23,42,0.62)';
    rr(c, 12, H - 66, 102, 50, 15);
    c.fill();
    const kmh = Math.round(state.speed * 0.92);
    c.fillStyle = '#f8fafc';
    c.textAlign = 'left';
    c.font = `900 25px ${FONT}`;
    c.fillText(String(kmh), 24, H - 44);
    c.fillStyle = 'rgba(248,250,252,0.68)';
    c.font = `700 9.5px ${FONT}`;
    c.fillText('km/h', 24, H - 24);

    // nitro bar
    const nx = 126;
    const nw = 108;
    const ny = H - 32;
    c.fillStyle = 'rgba(248,250,252,0.72)';
    c.font = `800 9px ${FONT}`;
    c.textAlign = 'left';
    c.fillText('NITRO', nx, ny - 12);
    c.fillStyle = 'rgba(15,23,42,0.65)';
    rr(c, nx, ny, nw, 11, 5.5);
    c.fill();
    const pct = clamp(state.nitro, 0, 1);
    if (pct > 0.015) {
      const ng = c.createLinearGradient(nx, 0, nx + nw, 0);
      ng.addColorStop(0, '#22d3ee');
      ng.addColorStop(1, '#e879f9');
      c.fillStyle = ng;
      if (state.nitroActive) {
        c.shadowColor = '#67e8f9';
        c.shadowBlur = 10;
      }
      rr(c, nx + 1.5, ny + 1.5, Math.max(4, (nw - 3) * pct), 8, 4);
      c.fill();
      c.shadowBlur = 0;
    }
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.lineWidth = 1;
    rr(c, nx, ny, nw, 11, 5.5);
    c.stroke();

    // right: coins + combo
    c.textAlign = 'right';
    c.fillStyle = '#fde047';
    c.beginPath();
    c.arc(W - 64, H - 36, 5.5, 0, TAU);
    c.fill();
    c.fillStyle = '#f8fafc';
    c.font = `800 12px ${FONT}`;
    c.fillText(`×${state.coins}`, W - 18, H - 36);
    if (state.combo >= 2) {
      c.fillStyle = 'rgba(249,115,22,0.92)';
      rr(c, W - 88, H - 68, 76, 24, 12);
      c.fill();
      c.fillStyle = '#fff7ed';
      c.textAlign = 'center';
      c.font = `900 12px ${FONT}`;
      c.fillText(`连击 ×${state.combo}`, W - 50, H - 55.5);
    }
    c.restore();
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = palette.bg;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.restore();

    const t = state.timeMs;
    let sx = 0;
    let sy = 0;
    if (shakeMs > 0 && shakeMax > 0) {
      const k = shakeMs / shakeMax;
      sx = Math.sin(t * 0.21 + 1.7) * shakeAmp * k;
      sy = Math.cos(t * 0.27) * shakeAmp * k * 0.8;
    }

    c.save();
    c.translate(sx, sy);

    // side ground + sky gradient
    const bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, look.skyA);
    bg.addColorStop(0.45, look.skyB);
    bg.addColorStop(1, look.sideA);
    c.fillStyle = bg;
    c.fillRect(-12, -12, W + 24, H + 24);

    const side = c.createLinearGradient(0, 0, 0, H);
    side.addColorStop(0, look.sideA);
    side.addColorStop(1, look.sideB);
    c.fillStyle = side;
    c.fillRect(0, 0, ROAD_LEFT, H);
    c.fillRect(ROAD_RIGHT, 0, W - ROAD_RIGHT, H);

    drawScenery(c, t);
    drawRoad(c);
    drawSpeedLines(c);
    drawPickups(c);
    for (const tr of state.traffic) drawTraffic(c, tr);
    drawPlayer(c, t);
    drawEffects(c);
    drawHud(c);

    c.restore();
  }

  // ---------- input ----------

  function logicalFromEvent(e: PointerEvent): { x: number; y: number } {
    const rect = stageEl.getBoundingClientRect();
    return view.clientToLogical(e.clientX, e.clientY, rect);
  }

  function updatePointerSteer(e: PointerEvent): void {
    if (activePointer !== e.pointerId || state.status !== 'playing') return;
    const p = logicalFromEvent(e);
    pointerSteer = clamp((p.x - state.playerX) / 46, -1, 1);
  }

  stageEl.addEventListener('pointerdown', (e) => {
    if (state.status !== 'playing' || dialog.isOpen) return;
    e.preventDefault();
    sfx.unlock();
    activePointer = e.pointerId;
    setTipVisible(false);
    try {
      stageEl.setPointerCapture(e.pointerId);
    } catch {
      /* best effort */
    }
    updatePointerSteer(e);
  });
  stageEl.addEventListener('pointermove', (e) => updatePointerSteer(e));
  function finishPointer(e: PointerEvent): void {
    if (activePointer !== e.pointerId) return;
    activePointer = null;
    pointerSteer = null;
    try {
      if (stageEl.hasPointerCapture(e.pointerId)) stageEl.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  }
  stageEl.addEventListener('pointerup', finishPointer);
  stageEl.addEventListener('pointercancel', finishPointer);
  stageEl.addEventListener('lostpointercapture', (e) => {
    if (activePointer === e.pointerId) {
      activePointer = null;
      pointerSteer = null;
    }
  });

  function bindHoldButton(btn: HTMLButtonElement, onDown: () => void, onUp: () => void): void {
    btn.addEventListener('pointerdown', (e) => {
      if (state.status !== 'playing' || dialog.isOpen) return;
      e.preventDefault();
      sfx.unlock();
      setTipVisible(false);
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        /* best effort */
      }
      btn.classList.add('is-pressed');
      onDown();
    });
    const release = (): void => {
      btn.classList.remove('is-pressed');
      onUp();
    };
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  bindHoldButton(
    btnLeft,
    () => {
      holdLeft = true;
    },
    () => {
      holdLeft = false;
    },
  );
  bindHoldButton(
    btnRight,
    () => {
      holdRight = true;
    },
    () => {
      holdRight = false;
    },
  );
  bindHoldButton(
    btnNitro,
    () => {
      holdNitro = true;
    },
    () => {
      holdNitro = false;
    },
  );
  for (const el of [stageEl, btnLeft, btnRight, btnNitro]) el.addEventListener('contextmenu', (e) => e.preventDefault());

  const CONTROL_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'a', 'd', 'w', 'A', 'D', 'W', ' ', 'Shift']);
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'r' || e.key === 'R') {
      if (!e.repeat) newGame();
      return;
    }
    if (!CONTROL_KEYS.has(e.key)) return;
    if (dialog.isOpen || state.status !== 'playing') return;
    e.preventDefault();
    keys.add(e.key);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key);
  });
  window.addEventListener('blur', () => {
    releaseInputs();
  });

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- lifecycle ----------

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    releaseInputs();
    sparks.length = 0;
    popups.length = 0;
    shakeMs = 0;
    state = createStateRacer(newSeed(), cfg);
    lastHud = '';
    lastEvent = 'ready';
    setTipVisible(true);
    updateHud();
    syncDataset();
    draw();
    chrome.toast(`${trackSpec.name} · ${carSpec.name} · ${diffSpec.hint}`, 1900);
  }

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => draw(),
      onError: (error) => console.error('[arcade-racer] loop error', error),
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
  newGame();
  loop.start();
  bindVisibilityPause(loop);
}