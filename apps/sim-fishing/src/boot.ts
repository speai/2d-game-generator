import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { VirtualStage } from '@games/render/virtual-stage';
import { clamp, cycle01, drawTimingMeter, drawTimingRing, type ZoneSpec } from '@games/timing';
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
  FISH_CASTS,
  FISH_H,
  FISH_ROD_TUNING,
  FISH_W,
  FISH_WATER_TUNING,
  createStateFishing,
  dispatchFishing,
  normalizeConfigFishing,
  tickFishing,
  type ConfigFishing,
  type FishRarity,
  type FishRod,
  type FishSpecies,
  type FishWater,
  type FishingEvent,
  type StateFishing,
} from '@games/kernel-fishing';

export interface GameFishingOptions {
  water?: FishWater;
  rod?: FishRod;
}

export interface BootFishingConfig {
  brand: BrandConfig;
  game?: GameFishingOptions;
}

const ZONE: ZoneSpec = { center: 0.5, halfWidth: 0.325, goodHalf: 0.16, perfectHalf: 0.05 };
const CAST_PERIOD_MS = 1150;
const RESULT_LOCK_MS = 420;
const OVER_MODAL_DELAY_MS = 500;
const META_W = FISH_W;
const META_H = FISH_H;
const HORIZON_Y = 250;
const WATER_FLOAT_Y = 326;
const ROD_TIP = { x: 194, y: 192 };
const ROD_BASE = { x: 312, y: 532 };
const CAST_METER = { x: 52, y: 440, w: 256, h: 16 };
const DEX_SLOT = 'fishing:dex';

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

interface DexEntry {
  count: number;
  maxG: number;
}

interface SceneSpec {
  skyB: string;
  hill1: string;
  hill2: string;
  waterTop: string;
  waterMid: string;
  waterBottom: string;
  bank: string;
  waveSpeed: number;
}

const SCENES: Record<FishWater, SceneSpec> = {
  pond: {
    skyB: '#dcfce7',
    hill1: 'rgba(22,101,52,0.30)',
    hill2: 'rgba(21,128,61,0.42)',
    waterTop: '#4ade80',
    waterMid: '#16a34a',
    waterBottom: '#14532d',
    bank: '#166534',
    waveSpeed: 0.35,
  },
  lake: {
    skyB: '#fde8c8',
    hill1: 'rgba(15,118,110,0.26)',
    hill2: 'rgba(15,118,110,0.4)',
    waterTop: '#38bdf8',
    waterMid: '#0ea5e9',
    waterBottom: '#0c4a6e',
    bank: '#0f766e',
    waveSpeed: 0.55,
  },
  river: {
    skyB: '#e0e7ff',
    hill1: 'rgba(67,56,202,0.22)',
    hill2: 'rgba(55,48,163,0.34)',
    waterTop: '#60a5fa',
    waterMid: '#3b82f6',
    waterBottom: '#1e3a8a',
    bank: '#1e40af',
    waveSpeed: 1.0,
  },
};

const RARITY_LABEL: Record<FishRarity, string> = { 1: '常见', 2: '少见', 3: '稀有' };

function hsl(h: number, s: number, l: number, a = 1): string {
  return `hsla(${h}, ${s}%, ${l}%, ${a})`;
}

function formatWeight(g: number): string {
  if (!Number.isFinite(g) || g <= 0) return '0 g';
  if (g >= 1000) return `${(g / 1000).toFixed(2)} kg`;
  return `${Math.round(g)} g`;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function bootFishing({ brand, game }: BootFishingConfig): void {
  const cfg: ConfigFishing = normalizeConfigFishing(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `fishing:best:${cfg.water}:${cfg.rod}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;

  let dex = store.load<Record<string, DexEntry>>(DEX_SLOT, {});
  if (!dex || typeof dex !== 'object' || Array.isArray(dex)) dex = {};
  function dexCount(): number {
    return Object.keys(dex).length;
  }

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#aim-tip');
  const scoreEl = $('#score');
  const castsEl = $('#casts');
  const weightEl = $('#weight');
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
    logicalWidth: FISH_W,
    logicalHeight: FISH_H,
    mode: 'contain',
    safeInset: { top: 6, right: 6, bottom: 6, left: 6 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateFishing = createStateFishing(newSeed(), cfg);
  let clockMs = 0;
  let visualMs = 0;
  let bobberX = 172;
  let pressHeld = false;
  let resultLockMs = 0;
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
      accent: get('--accent', '#0ea5e9'),
      accentStrong: get('--accent-strong', '#0369a1'),
      accentSoft: get('--accent-soft', 'rgba(14,165,233,0.14)'),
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
    if (state.phase === 'ready') return cycle01(clockMs, CAST_PERIOD_MS);
    return 0.5;
  }

  function tipTextFor(): string {
    if (state.status === 'over') return '本局结束';
    switch (state.phase) {
      case 'ready':
        return '指针到中间时点按，抛竿';
      case 'waiting':
        return '静候鱼讯…';
      case 'bite':
        return '咬钩了！快提竿';
      case 'reeling':
        return state.tension > 0.72 ? '张力过高！快松开泄力' : '按住收线，张力高了就松手';
      default: {
        const o = state.lastOutcome;
        if (!o) return '点按继续';
        return o.type === 'caught' ? '收获一尾！点按继续' : '跑掉一条…点按继续';
      }
    }
  }

  function updateHud(): void {
    const pointer = pointerPosition();
    const hudSig = `${state.score}|${state.castsLeft}|${state.bestWeightG}|${best}`;
    if (hudSig !== lastHud) {
      lastHud = hudSig;
      setText(scoreEl, String(state.score));
      setText(castsEl, String(state.castsLeft));
      setText(weightEl, formatWeight(state.bestWeightG));
    }
    setText(bestEl, String(best));
    const tip = tipTextFor();
    if (tip !== lastTip) {
      lastTip = tip;
      setText(tipEl, tip);
    }
    stageEl.dataset.status = state.status;
    stageEl.dataset.phase = state.phase;
    stageEl.dataset.water = state.water;
    stageEl.dataset.rod = state.rod;
    stageEl.dataset.castsLeft = String(state.castsLeft);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.caught = String(state.caughtCount);
    stageEl.dataset.weight = String(state.bestWeightG);
    stageEl.dataset.totalWeight = String(state.totalWeightG);
    stageEl.dataset.tension = state.tension.toFixed(3);
    stageEl.dataset.progress = state.progress.toFixed(3);
    stageEl.dataset.hold = state.hold ? '1' : '0';
    stageEl.dataset.waitMs = String(Math.round(state.waitMs));
    stageEl.dataset.biteLeftMs = String(Math.round(state.biteLeftMs));
    stageEl.dataset.fish = state.fish?.id ?? '';
    stageEl.dataset.fishName = state.fish?.name ?? '';
    stageEl.dataset.fishRarity = state.fish ? String(state.fish.rarity) : '';
    stageEl.dataset.lastType = state.lastOutcome?.type ?? '';
    stageEl.dataset.lastReason = state.lastOutcome?.reason ?? '';
    stageEl.dataset.pointer = pointer.toFixed(3);
    stageEl.dataset.dexCount = String(dexCount());
    stageEl.dataset.resultLocked = resultLockMs > 0 ? '1' : '0';
    stageEl.dataset.best = String(best);
  }

  function pushPopup(x: number, y: number, text: string, color: string, max = 900): void {
    popups.push({ x: clamp(x, 60, META_W - 60), y: clamp(y, 40, META_H - 70), text, life: 0, max, color });
  }

  function recordBest(): void {
    if (state.score > best) {
      best = state.score;
      store.save(bestSlot, best);
    }
  }

  function saveDex(fish: FishSpecies, weightG: number): void {
    const prev = dex[fish.id] ?? { count: 0, maxG: 0 };
    dex = { ...dex, [fish.id]: { count: prev.count + 1, maxG: Math.max(prev.maxG, weightG) } };
    store.save(DEX_SLOT, dex);
  }

  // ---------- events / flow ----------

  function handleOver(ev: Extract<FishingEvent, { type: 'over' }>): void {
    if (roundEnded) return;
    roundEnded = true;
    recordBest();
    const record = state.score > bestAtStart && state.score > 0;
    sfx.play('over', { delay: 0.18 });
    if (record) sfx.play('record', { delay: 0.46 });
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, 'FISHING LOG');
      setText(modalTitle, '八竿收工！');
      setText(
        modalText,
        `${FISH_WATER_TUNING[state.water].label} · ${FISH_ROD_TUNING[state.rod].label} · 收获 ${ev.caughtCount}/${FISH_CASTS} 尾 · 最重 ${formatWeight(ev.bestWeightG)} · 图鉴 ${dexCount()}/12${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(ev.score));
      setText(modalBest, String(best));
      dialog.open();
    }, OVER_MODAL_DELAY_MS);
  }

  function handleEvents(events: FishingEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'cast') {
        sfx.unlock();
        sfx.play('select');
        hapticCue('tap');
        const q = Math.round(ev.accuracy * 100);
        const color = q >= 90 ? '#fde047' : q >= 68 ? '#fdba74' : '#e2e8f0';
        pushPopup(bobberX, WATER_FLOAT_Y - 44, `抛投 ${q}%`, color, 820);
        chrome.toast('抛竿成功，静候鱼讯…', 900);
      } else if (ev.type === 'bite') {
        sfx.play('warn');
        hapticCue('warning');
        shake = 4.5;
        flash = 0.55;
        chrome.toast('咬钩了！快提竿！', 850);
      } else if (ev.type === 'hooked') {
        sfx.play('match');
        hapticCue('hit');
        flash = 0.4;
        chrome.toast(`提竿成功！${ev.fish.name}上钩了`, 900);
      } else if (ev.type === 'caught') {
        recordBest();
        saveDex(ev.fish, ev.weightG);
        pushPopup(180, 292, `+${ev.points}`, '#fde047', 1050);
        flash = 1;
        pulseClass(scoreEl, 'is-bumped');
        sfx.play('win');
        hapticCue('success');
        resultLockMs = RESULT_LOCK_MS;
        chrome.toast(`${ev.fish.rarity === 3 ? '稀有！' : ''}钓到 ${ev.fish.name} ${formatWeight(ev.weightG)}`, 1300);
      } else if (ev.type === 'escaped') {
        recordBest();
        pushPopup(180, 292, ev.reason === 'snap' ? '断线了' : '脱钩了', '#fca5a5', 1000);
        shake = 8;
        sfx.play('fail');
        hapticCue('fail');
        resultLockMs = RESULT_LOCK_MS;
        chrome.toast(ev.reason === 'snap' ? '张力爆表，鱼线断了' : '提竿慢了，鱼儿脱钩', 1200);
      } else if (ev.type === 'over') {
        handleOver(ev);
      }
    }
    updateHud();
  }

  function setHold(hold: boolean): void {
    if (state.status !== 'playing' || state.phase !== 'reeling') return;
    if (state.hold === hold) return;
    const res = dispatchFishing(state, { type: 'reel', hold });
    state = res.state;
    updateHud();
  }

  function primaryAction(): void {
    if (dialog.isOpen) return;
    if (state.status !== 'playing') return;
    if (state.phase === 'ready') {
      const res = dispatchFishing(state, { type: 'cast', timing: pointerPosition() });
      if (!res.events.length) return;
      state = res.state;
      clockMs = 0;
      bobberX = 140 + ((state.fishWeightG + state.castQuality * 37) % 76);
      handleEvents(res.events);
    } else if (state.phase === 'bite') {
      const res = dispatchFishing(state, { type: 'hook' });
      if (!res.events.length) return;
      state = res.state;
      handleEvents(res.events);
      if (pressHeld) setHold(true);
    } else if (state.phase === 'result') {
      if (resultLockMs > 0 || roundEnded) return;
      const res = dispatchFishing(state, { type: 'next' });
      state = res.state;
      handleEvents(res.events);
      if (state.phase === 'ready') clockMs = 0;
    }
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    popups.length = 0;
    pressHeld = false;
    resultLockMs = 0;
    flash = 0;
    shake = 0;
    bobberX = 172;
    bestAtStart = best;
    state = createStateFishing(newSeed(), cfg);
    clockMs = 0;
    lastHud = '';
    lastTip = '';
    updateHud();
    draw();
    chrome.toast(`${FISH_WATER_TUNING[cfg.water].label} · ${FISH_ROD_TUNING[cfg.rod].label}`, 1500);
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
    if (resultLockMs > 0) resultLockMs = Math.max(0, resultLockMs - dtMs);

    if (state.status === 'playing') {
      if (state.phase === 'ready') {
        clockMs += dtMs;
      } else if (state.phase === 'waiting' || state.phase === 'bite' || state.phase === 'reeling') {
        const step = tickFishing(state, dtMs);
        state = step.state;
        if (step.events.length) handleEvents(step.events);
      }
    }
    updateHud();
  }

  // ---------- drawing helpers ----------

  function rr(x: number, y: number, w: number, h: number, r: number): void {
    const c = ctx as CanvasRenderingContext2D;
    const k = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + k, y);
    c.arcTo(x + w, y, x + w, y + h, k);
    c.arcTo(x + w, y + h, x, y + h, k);
    c.arcTo(x, y + h, x, y, k);
    c.arcTo(x, y, x + w, y, k);
    c.closePath();
  }

  function drawBobber(x: number, y: number): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.strokeStyle = '#dc2626';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x, y - 15);
    c.lineTo(x, y - 6);
    c.stroke();
    c.beginPath();
    c.arc(x, y, 7.2, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.fill();
    c.save();
    c.beginPath();
    c.arc(x, y, 7.2, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = '#ef4444';
    c.fillRect(x - 8, y - 9, 16, 9);
    c.restore();
    c.lineWidth = 1.4;
    c.strokeStyle = 'rgba(15,23,42,0.55)';
    c.beginPath();
    c.arc(x, y, 7.2, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.arc(x - 2.4, y - 2.2, 1.8, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.fill();
    c.restore();
  }

  function drawFish(cx: number, cy: number, species: FishSpecies, weightG: number, scaleMul: number, angle: number, alpha = 1): void {
    const c = ctx as CanvasRenderingContext2D;
    const L = 33;
    const H = 15;
    const hue = species.hue;
    const ws = 0.85 + clamp(Math.sqrt(Math.max(0, weightG) / 5000), 0, 1) * 0.55;
    c.save();
    c.globalAlpha = alpha;
    c.translate(cx, cy);
    c.rotate(angle);
    c.scale(scaleMul * ws, scaleMul * ws);

    // Tail fin.
    c.beginPath();
    c.moveTo(-L + 5, 0);
    c.lineTo(-L - 15, -H + 1);
    c.quadraticCurveTo(-L - 8, 0, -L - 15, H - 1);
    c.closePath();
    c.fillStyle = hsl(hue, 62, 38);
    c.fill();
    c.lineWidth = 1.4;
    c.strokeStyle = 'rgba(15,23,42,0.4)';
    c.stroke();

    // Dorsal fin.
    c.beginPath();
    c.moveTo(-12, -H + 2);
    c.quadraticCurveTo(2, -H - 13, 17, -H + 2);
    c.closePath();
    c.fillStyle = hsl(hue, 58, 32, 0.92);
    c.fill();

    // Body.
    const g = c.createLinearGradient(0, -H, 0, H);
    g.addColorStop(0, hsl(hue, 72, 60));
    g.addColorStop(0.55, hsl(hue, 68, 46));
    g.addColorStop(1, hsl(hue, 55, 33));
    c.beginPath();
    c.ellipse(0, 0, L, H, 0, 0, Math.PI * 2);
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = 'rgba(15,23,42,0.45)';
    c.stroke();

    // Belly sheen.
    c.beginPath();
    c.ellipse(2, H * 0.46, L * 0.62, H * 0.3, 0, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,255,255,0.22)';
    c.fill();

    // Species stripes (deterministic from id).
    let hash = 0;
    for (let i = 0; i < species.id.length; i++) hash = (hash * 31 + species.id.charCodeAt(i)) >>> 0;
    const stripes = 1 + (hash % 3);
    c.save();
    c.beginPath();
    c.ellipse(0, 0, L - 1, H - 1, 0, 0, Math.PI * 2);
    c.clip();
    c.strokeStyle = 'rgba(15,23,42,0.24)';
    c.lineWidth = 3;
    for (let i = 0; i < stripes + 1; i++) {
      const sx = -17 + i * 10;
      c.beginPath();
      c.moveTo(sx, -H);
      c.quadraticCurveTo(sx + 4, 0, sx, H);
      c.stroke();
    }
    c.restore();

    // Pectoral fin.
    c.beginPath();
    c.moveTo(5, 2);
    c.quadraticCurveTo(17, 9, 9, 12);
    c.closePath();
    c.fillStyle = hsl(hue, 55, 30, 0.8);
    c.fill();

    // Eye.
    c.beginPath();
    c.arc(L * 0.62, -4, 4.2, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.fill();
    c.beginPath();
    c.arc(L * 0.65, -4, 2.1, 0, Math.PI * 2);
    c.fillStyle = '#0f172a';
    c.fill();
    c.beginPath();
    c.arc(L * 0.7, -4.8, 0.8, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.fill();

    // Gill arc.
    c.beginPath();
    c.arc(L * 0.4, 0, 7.5, -0.9, 0.9);
    c.strokeStyle = 'rgba(15,23,42,0.35)';
    c.lineWidth = 1.4;
    c.stroke();
    c.restore();
  }

  // ---------- scene drawing ----------

  function drawScene(): void {
    const c = ctx as CanvasRenderingContext2D;
    const scene = SCENES[state.water];

    rr(0, 0, META_W, META_H, 22);
    const sky = c.createLinearGradient(0, 0, 0, HORIZON_Y + 4);
    sky.addColorStop(0, palette.bg);
    sky.addColorStop(0.62, palette.surface2);
    sky.addColorStop(1, scene.skyB);
    c.fillStyle = sky;
    c.fill();

    // Sun with soft halo.
    const halo = c.createRadialGradient(288, 84, 6, 288, 84, 74);
    halo.addColorStop(0, 'rgba(251,191,36,0.5)');
    halo.addColorStop(1, 'rgba(251,191,36,0)');
    c.fillStyle = halo;
    c.fillRect(200, 0, 170, 170);
    c.beginPath();
    c.arc(288, 84, 22, 0, Math.PI * 2);
    c.fillStyle = '#fbbf24';
    c.fill();

    // Clouds.
    c.save();
    c.fillStyle = 'rgba(255,255,255,0.68)';
    for (const [cx, cy, k] of [
      [76, 66, 1],
      [224, 118, 0.65],
    ] as const) {
      c.beginPath();
      c.ellipse(cx, cy, 34 * k, 11 * k, 0, 0, Math.PI * 2);
      c.ellipse(cx + 22 * k, cy - 7 * k, 21 * k, 10 * k, 0, 0, Math.PI * 2);
      c.ellipse(cx - 20 * k, cy + 2 * k, 17 * k, 8 * k, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();

    // Distant hills.
    c.fillStyle = scene.hill1;
    c.beginPath();
    c.moveTo(0, HORIZON_Y + 4);
    c.quadraticCurveTo(56, 178, 122, HORIZON_Y);
    c.quadraticCurveTo(196, 172, 256, HORIZON_Y);
    c.quadraticCurveTo(316, 190, 360, HORIZON_Y - 2);
    c.lineTo(360, HORIZON_Y + 10);
    c.lineTo(0, HORIZON_Y + 10);
    c.closePath();
    c.fill();
    c.fillStyle = scene.hill2;
    c.beginPath();
    c.moveTo(0, HORIZON_Y + 6);
    c.quadraticCurveTo(70, 208, 140, HORIZON_Y + 2);
    c.quadraticCurveTo(222, 196, 300, HORIZON_Y + 2);
    c.quadraticCurveTo(334, 214, 360, HORIZON_Y);
    c.lineTo(360, HORIZON_Y + 10);
    c.lineTo(0, HORIZON_Y + 10);
    c.closePath();
    c.fill();

    // Lake sailboat accent.
    if (state.water === 'lake') {
      c.save();
      c.globalAlpha = 0.85;
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(64, 206);
      c.lineTo(64, 226);
      c.lineTo(80, 226);
      c.closePath();
      c.fill();
      c.fillStyle = '#0f172a';
      c.globalAlpha = 0.5;
      c.beginPath();
      c.moveTo(58, 229);
      c.lineTo(86, 229);
      c.lineTo(80, 234);
      c.lineTo(64, 234);
      c.closePath();
      c.fill();
      c.restore();
    }

    // Water body.
    const water = c.createLinearGradient(0, HORIZON_Y, 0, META_H);
    water.addColorStop(0, scene.waterTop);
    water.addColorStop(0.45, scene.waterMid);
    water.addColorStop(1, scene.waterBottom);
    c.fillStyle = water;
    c.fillRect(0, HORIZON_Y, META_W, META_H - HORIZON_Y);

    // Animated wave lines.
    c.save();
    c.lineWidth = 1.6;
    for (let row = 0; row < 7; row++) {
      const y = HORIZON_Y + 22 + row * 27;
      const amp = 1.6 + row * 0.4;
      const speed = scene.waveSpeed * (0.6 + row * 0.12);
      c.strokeStyle = `rgba(255,255,255,${(0.24 - row * 0.024).toFixed(3)})`;
      c.beginPath();
      for (let x = 0; x <= META_W; x += 12) {
        const yy = y + Math.sin((x + visualMs * speed) / 29 + row * 1.6) * amp;
        if (x === 0) c.moveTo(x, yy);
        else c.lineTo(x, yy);
      }
      c.stroke();
    }
    c.restore();

    // Pond lily pads.
    if (state.water === 'pond') {
      c.save();
      for (const [lx, ly, rx] of [
        [46, 408, 20],
        [318, 436, 18],
        [72, 464, 15],
      ] as const) {
        c.beginPath();
        c.ellipse(lx, ly, rx, rx * 0.42, 0, 0.25, Math.PI * 2 - 0.15);
        c.lineTo(lx, ly);
        c.closePath();
        c.fillStyle = 'rgba(22,101,52,0.75)';
        c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.25)';
        c.lineWidth = 1.2;
        c.stroke();
      }
      c.beginPath();
      c.arc(318, 430, 4.2, 0, Math.PI * 2);
      c.fillStyle = '#fbcfe8';
      c.fill();
      c.beginPath();
      c.arc(318, 430, 1.6, 0, Math.PI * 2);
      c.fillStyle = '#fde047';
      c.fill();
      c.restore();
    }

    // River bank rocks.
    if (state.water === 'river') {
      c.save();
      for (const [rx, ry, rw, rh] of [
        [34, 470, 30, 20],
        [324, 478, 26, 18],
        [290, 498, 18, 12],
      ] as const) {
        c.beginPath();
        c.ellipse(rx, ry, rw, rh, -0.1, 0, Math.PI * 2);
        c.fillStyle = 'rgba(30,41,59,0.72)';
        c.fill();
        c.beginPath();
        c.ellipse(rx - rw * 0.2, ry - rh * 0.35, rw * 0.45, rh * 0.3, -0.1, 0, Math.PI * 2);
        c.fillStyle = 'rgba(255,255,255,0.18)';
        c.fill();
      }
      c.restore();
    }

    // Near bank strip.
    c.fillStyle = scene.bank;
    c.beginPath();
    c.moveTo(0, META_H);
    c.lineTo(0, 506);
    c.quadraticCurveTo(90, 494, 180, 504);
    c.quadraticCurveTo(270, 514, 360, 500);
    c.lineTo(360, META_H);
    c.closePath();
    c.fill();

    // Reeds on both banks.
    c.save();
    c.strokeStyle = 'rgba(6,95,70,0.8)';
    c.lineWidth = 3;
    c.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const bx = 18 + i * 8;
      const sway = Math.sin(visualMs / 620 + i) * 5;
      c.beginPath();
      c.moveTo(bx, 516);
      c.quadraticCurveTo(bx + 4 + sway, 456 - i * 5, bx + 10 + sway * 1.4, 410 - i * 9);
      c.stroke();
    }
    for (let i = 0; i < 5; i++) {
      const bx = 334 + i * 7;
      const sway = Math.sin(visualMs / 580 + i + 2) * 5;
      c.beginPath();
      c.moveTo(bx, 516);
      c.quadraticCurveTo(bx + 3 + sway, 462 - i * 4, bx + 8 + sway * 1.3, 420 - i * 8);
      c.stroke();
    }
    c.restore();
  }

  function rodPoint(t: number): { x: number; y: number } {
    // Quadratic bezier from base to tip with a gentle bow.
    const cx = 292;
    const cy = 336;
    const u = 1 - t;
    return {
      x: u * u * ROD_BASE.x + 2 * u * t * cx + t * t * ROD_TIP.x,
      y: u * u * ROD_BASE.y + 2 * u * t * cy + t * t * ROD_TIP.y,
    };
  }

  function drawRod(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.lineCap = 'round';
    // Shaft.
    const shaft = state.rod === 'bamboo' ? '#b45309' : '#1f2937';
    const shaftHi = state.rod === 'bamboo' ? '#f59e0b' : '#64748b';
    c.strokeStyle = shaft;
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(ROD_BASE.x, ROD_BASE.y);
    c.quadraticCurveTo(292, 336, ROD_TIP.x, ROD_TIP.y);
    c.stroke();
    c.strokeStyle = shaftHi;
    c.globalAlpha = 0.55;
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(ROD_BASE.x - 2, ROD_BASE.y - 2);
    c.quadraticCurveTo(290, 334, ROD_TIP.x - 1, ROD_TIP.y + 2);
    c.stroke();
    c.globalAlpha = 1;

    // Bamboo nodes.
    if (state.rod === 'bamboo') {
      c.strokeStyle = '#78350f';
      c.lineWidth = 2.4;
      for (const t of [0.3, 0.52, 0.72]) {
        const p = rodPoint(t);
        c.beginPath();
        c.moveTo(p.x - 4, p.y + 2);
        c.lineTo(p.x + 4, p.y - 2);
        c.stroke();
      }
    }

    // Reel near the handle.
    c.fillStyle = state.rod === 'bamboo' ? '#92400e' : '#0f172a';
    c.beginPath();
    c.arc(286, 470, 11, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = shaftHi;
    c.beginPath();
    c.arc(286, 470, 5, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = shaftHi;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(286, 470);
    c.lineTo(296, 464);
    c.stroke();
    c.beginPath();
    c.arc(297, 463, 3.6, 0, Math.PI * 2);
    c.fillStyle = '#fde047';
    c.fill();
    c.restore();
  }

  function drawRig(): void {
    const c = ctx as CanvasRenderingContext2D;
    const phase = state.phase;
    if (phase === 'ready') {
      // Dotted cast guide.
      c.save();
      c.globalAlpha = 0.4;
      c.strokeStyle = '#ffffff';
      c.lineWidth = 2;
      c.setLineDash([4, 8]);
      c.beginPath();
      c.moveTo(ROD_TIP.x, ROD_TIP.y);
      c.quadraticCurveTo(256, 130, 186, WATER_FLOAT_Y);
      c.stroke();
      c.setLineDash([]);
      c.restore();

      // Hanging line, bobber and hook.
      const bob = Math.sin(visualMs / 300) * 2;
      c.save();
      c.strokeStyle = 'rgba(241,245,249,0.85)';
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(ROD_TIP.x, ROD_TIP.y);
      c.quadraticCurveTo(206, 238, 202, 288 + bob);
      c.stroke();
      drawBobber(202, 300 + bob);
      c.beginPath();
      c.moveTo(202, 308 + bob);
      c.quadraticCurveTo(204, 322 + bob, 196, 326 + bob);
      c.strokeStyle = 'rgba(241,245,249,0.85)';
      c.lineWidth = 1.3;
      c.stroke();
      c.beginPath();
      c.arc(196, 328 + bob, 3.2, -Math.PI * 0.1, Math.PI * 0.9);
      c.stroke();
      c.restore();
      return;
    }

    if (phase === 'waiting') {
      const y = WATER_FLOAT_Y + Math.sin(visualMs / 420) * 1.8;
      c.save();
      c.strokeStyle = 'rgba(241,245,249,0.8)';
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(ROD_TIP.x, ROD_TIP.y);
      c.quadraticCurveTo(194, 262, bobberX, y);
      c.stroke();
      for (let k = 0; k < 2; k++) {
        const ph = ((visualMs / 1400 + k * 0.5) % 1 + 1) % 1;
        c.strokeStyle = `rgba(255,255,255,${((1 - ph) * 0.5).toFixed(3)})`;
        c.lineWidth = 1.6;
        c.beginPath();
        c.ellipse(bobberX, WATER_FLOAT_Y + 5, 10 + ph * 20, (10 + ph * 20) * 0.34, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
      drawBobber(bobberX, y);
      return;
    }

    if (phase === 'bite') {
      const y = WATER_FLOAT_Y + 5 + Math.sin(visualMs / 70) * 3.6;
      c.save();
      c.strokeStyle = 'rgba(241,245,249,0.9)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(ROD_TIP.x, ROD_TIP.y);
      c.quadraticCurveTo(190, 260, bobberX, y);
      c.stroke();

      // Splash arcs around the float.
      c.strokeStyle = 'rgba(255,255,255,0.85)';
      c.lineWidth = 2;
      for (let k = 0; k < 3; k++) {
        const ph = ((visualMs / 520 + k * 0.33) % 1 + 1) % 1;
        const rx = 12 + ph * 24;
        c.globalAlpha = 1 - ph;
        c.beginPath();
        c.ellipse(bobberX, WATER_FLOAT_Y + 5, rx, rx * 0.35, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.globalAlpha = 1;
      c.restore();

      // Bite window countdown ring.
      const remain = clamp(state.biteLeftMs / Math.max(1, state.biteTotalMs), 0, 1);
      drawTimingRing(c, {
        x: bobberX,
        y: WATER_FLOAT_Y + 2,
        radius: 25,
        progress: remain,
        color: remain < 0.35 ? '#fca5a5' : '#fde047',
        trackColor: 'rgba(255,255,255,0.28)',
        lineWidth: 5,
      });
      drawBobber(bobberX, y);

      // Exclamation bubble.
      const bobY = WATER_FLOAT_Y - 58 + Math.sin(visualMs / 150) * 2.5;
      c.save();
      c.beginPath();
      c.arc(bobberX, bobY, 16, 0, Math.PI * 2);
      c.fillStyle = '#fde047';
      c.fill();
      c.lineWidth = 2.4;
      c.strokeStyle = 'rgba(15,23,42,0.6)';
      c.stroke();
      c.fillStyle = '#0f172a';
      c.font = '900 21px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('!', bobberX, bobY + 1);
      c.restore();
      return;
    }

    if (phase === 'reeling' && state.fish) {
      const fish = state.fish;
      const p = clamp(state.progress, 0, 1);
      const ease = p * p * (3 - 2 * p);
      const fx = lerp(bobberX, 176, ease);
      const fy = lerp(WATER_FLOAT_Y + 12, 392, ease);
      const wig = Math.sin((state.reelMs / 1000) * 2.4 * fish.agility + fish.hue);
      const angle = Math.atan2(ROD_TIP.y - fy, ROD_TIP.x - fx) + wig * 0.28;
      const ws = 0.85 + clamp(Math.sqrt(Math.max(0, state.fishWeightG) / 5000), 0, 1) * 0.55;
      const headX = fx + Math.cos(angle) * 30 * ws;
      const headY = fy + Math.sin(angle) * 30 * ws;

      // Taut line.
      c.save();
      c.strokeStyle = 'rgba(241,245,249,0.92)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(ROD_TIP.x, ROD_TIP.y);
      c.lineTo(headX, headY);
      c.stroke();
      c.restore();

      // Splash arcs around the struggling fish.
      c.save();
      c.strokeStyle = 'rgba(255,255,255,0.8)';
      c.lineWidth = 2;
      for (let k = 0; k < 3; k++) {
        const ph = ((visualMs / 420 + k * 0.33) % 1 + 1) % 1;
        const rr2 = 16 + ph * 26;
        c.globalAlpha = (1 - ph) * 0.8;
        c.beginPath();
        c.arc(fx, fy - 4, rr2, Math.PI * 1.1, Math.PI * 1.9);
        c.stroke();
      }
      c.restore();

      drawFish(fx, fy, fish, state.fishWeightG, 1.0, angle, 0.95);

      // Tension vignette warning.
      if (state.tension > 0.72) {
        const a = (0.18 + 0.14 * Math.sin(visualMs / 90)) * clamp((state.tension - 0.72) / 0.18, 0, 1);
        c.save();
        const vg = c.createRadialGradient(META_W / 2, META_H / 2, 120, META_W / 2, META_H / 2, 320);
        vg.addColorStop(0, 'rgba(248,113,113,0)');
        vg.addColorStop(1, `rgba(248,113,113,${Math.max(0, a).toFixed(3)})`);
        c.fillStyle = vg;
        c.fillRect(0, 0, META_W, META_H);
        c.restore();
      }
      return;
    }

    if (phase === 'result') {
      const o = state.lastOutcome;
      // Relaxed line from the tip.
      c.save();
      c.strokeStyle = 'rgba(241,245,249,0.55)';
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(ROD_TIP.x, ROD_TIP.y);
      c.quadraticCurveTo(206, 252, 204, 300);
      c.stroke();
      c.restore();

      rr(26, 310, 308, 122, 16);
      c.fillStyle = 'rgba(15,23,42,0.52)';
      c.fill();

      c.save();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      if (o && o.type === 'caught' && o.species) {
        drawFish(180, 344, o.species, o.weightG, 0.92, 0, 1);
        c.font = '800 15px system-ui, sans-serif';
        c.fillStyle = '#fde68a';
        c.fillText(`+${o.points} 分 · ${o.name} ${formatWeight(o.weightG)}`, 180, 390);
        c.font = '700 11px system-ui, sans-serif';
        c.fillStyle = 'rgba(255,255,255,0.78)';
        c.fillText(`${RARITY_LABEL[o.species.rarity]} · 点按继续`, 180, 412);
      } else {
        c.font = '800 16px system-ui, sans-serif';
        c.fillStyle = '#fecaca';
        c.fillText(o ? `${o.name}${o.reason === 'snap' ? ' 挣断了鱼线' : ' 脱钩跑了'}` : '鱼儿跑了', 180, 352);
        c.font = '700 12px system-ui, sans-serif';
        c.fillStyle = 'rgba(255,255,255,0.8)';
        c.fillText(o?.reason === 'snap' ? '张力越过红线，下次记得及时松手' : '浮漂一沉就要立刻点按提竿', 180, 378);
        c.fillStyle = 'rgba(255,255,255,0.7)';
        c.font = '700 11px system-ui, sans-serif';
        c.fillText('点按继续', 180, 406);
      }
      c.restore();
    }
  }

  function drawOverlays(): void {
    const c = ctx as CanvasRenderingContext2D;
    const phase = state.phase;
    if (state.status === 'playing' && phase === 'ready') {
      rr(36, 428, 288, 40, 19);
      c.fillStyle = 'rgba(15,23,42,0.42)';
      c.fill();
      drawTimingMeter(c, {
        x: CAST_METER.x,
        y: CAST_METER.y,
        w: CAST_METER.w,
        h: CAST_METER.h,
        position: pointerPosition(),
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
        gradeLabel: '抛竿时机',
      });
    } else if (phase === 'waiting') {
      const frac = clamp(1 - state.waitMs / Math.max(1, state.waitTotalMs), 0, 1);
      rr(100, 450, 160, 6, 3);
      c.fillStyle = 'rgba(15,23,42,0.35)';
      c.fill();
      rr(100, 450, Math.max(5, 160 * frac), 6, 3);
      c.fillStyle = '#5eead4';
      c.fill();
      c.save();
      c.font = '700 12px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 3;
      c.strokeStyle = 'rgba(15,23,42,0.55)';
      c.fillStyle = '#ffffff';
      c.strokeText('静候鱼讯…', 180, 436);
      c.fillText('静候鱼讯…', 180, 436);
      c.restore();
    } else if (phase === 'reeling') {
      rr(28, 402, 304, 78, 16);
      c.fillStyle = 'rgba(15,23,42,0.46)';
      c.fill();
      c.save();
      c.textBaseline = 'middle';
      c.font = '700 12px system-ui, sans-serif';
      c.fillStyle = '#ffffff';
      c.textAlign = 'left';
      c.fillText('收线', 44, 423);
      c.fillText('张力', 44, 451);

      // Progress bar.
      rr(90, 414, 222, 14, 7);
      c.fillStyle = 'rgba(255,255,255,0.22)';
      c.fill();
      const prog = clamp(state.progress, 0, 1);
      rr(90, 414, Math.max(8, 222 * prog), 14, 7);
      c.fillStyle = '#34d399';
      c.fill();

      // Tension bar.
      rr(90, 442, 222, 14, 7);
      c.fillStyle = 'rgba(255,255,255,0.22)';
      c.fill();
      const ten = clamp(state.tension, 0, 1);
      rr(90, 442, Math.max(8, 222 * ten), 14, 7);
      c.fillStyle = ten > 0.82 ? '#f87171' : ten > 0.6 ? '#fbbf24' : '#34d399';
      c.fill();
      // Safe marker at 84%.
      const mx = 90 + 222 * 0.84;
      c.strokeStyle = 'rgba(255,255,255,0.75)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(mx, 440);
      c.lineTo(mx, 458);
      c.stroke();

      if (state.tension > 0.72) {
        const pulse = 0.7 + 0.3 * Math.sin(visualMs / 90);
        c.globalAlpha = pulse;
        c.font = '800 13px system-ui, sans-serif';
        c.textAlign = 'center';
        c.lineWidth = 3.5;
        c.strokeStyle = 'rgba(15,23,42,0.7)';
        c.fillStyle = '#fecaca';
        c.strokeText('张力过高，快松手！', 180, 390);
        c.fillText('张力过高，快松手！', 180, 390);
      }
      c.restore();
    }
  }

  function drawBadges(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.font = '700 12px system-ui, sans-serif';
    c.textBaseline = 'middle';
    // Left: casts left.
    rr(12, 12, 100, 28, 14);
    c.fillStyle = 'rgba(15,23,42,0.36)';
    c.fill();
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    c.fillText(`剩余 ${state.castsLeft} 竿`, 62, 26);
    // Right: dex progress.
    rr(248, 12, 100, 28, 14);
    c.fillStyle = 'rgba(15,23,42,0.36)';
    c.fill();
    c.fillStyle = '#ffffff';
    c.fillText(`图鉴 ${dexCount()}/12`, 298, 26);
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
    drawScene();
    drawRod();
    drawRig();

    if (flash > 0.01) {
      const g = c.createRadialGradient(META_W / 2, 300, 30, META_W / 2, 300, 280);
      g.addColorStop(0, `rgba(255,255,255,${(flash * 0.28).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, META_W, META_H);
    }

    drawBadges();
    drawOverlays();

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
    pressHeld = true;
    if (state.status === 'playing' && state.phase === 'reeling' && !dialog.isOpen) {
      setHold(true);
    } else {
      primaryAction();
    }
  });

  function releasePress(): void {
    pressHeld = false;
    setHold(false);
  }
  window.addEventListener('pointerup', () => releasePress());
  window.addEventListener('pointercancel', () => releasePress());
  window.addEventListener('blur', () => releasePress());

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      newGame();
      return;
    }
    if (e.key === ' ' || e.key === 'Enter') {
      if (dialog.isOpen || e.repeat) return;
      if (state.status === 'playing' && state.phase === 'reeling') {
        e.preventDefault();
        pressHeld = true;
        setHold(true);
        return;
      }
      if (state.status === 'playing' && (state.phase === 'ready' || state.phase === 'bite' || state.phase === 'result')) {
        e.preventDefault();
        pressHeld = true;
        primaryAction();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.key === ' ' || e.key === 'Enter') releasePress();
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
      onError: (error) => console.error('[fishing] loop error', error),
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
  chrome.toast(`${FISH_WATER_TUNING[cfg.water].label} · ${FISH_ROD_TUNING[cfg.rod].label}`, 1600);
}