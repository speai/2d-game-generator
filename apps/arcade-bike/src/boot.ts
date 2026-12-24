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
  BIKE_H,
  BIKE_SPECS,
  BIKE_TRACKS,
  BIKE_W,
  BIKE_WHEEL_R,
  arcadeBikeSummary,
  bikePickupAt,
  bikePickupsAround,
  bikeTerrainY,
  createStateArcadeBike,
  dispatchArcadeBike,
  distanceMeters,
  normalizeConfigArcadeBike,
  type BikeEvent,
  type BikeKind,
  type BikePickup,
  type BikeTrack,
  type ConfigArcadeBike,
  type StateArcadeBike,
} from '@games/kernel-arcade-bike';

export type GameArcadeBikeOptions = Partial<ConfigArcadeBike>;

export interface BootArcadeBikeConfig {
  brand: BrandConfig;
  game?: GameArcadeBikeOptions;
}

interface TrackLook {
  skyA: string;
  skyB: string;
  sun: string;
  sunGlow: string;
  far: string;
  mid: string;
  groundTop: string;
  groundEdge: string;
  groundDeep: string;
  highlight: string;
  dust: string;
  cloud: string;
  night: boolean;
}

interface BikeLook {
  frame: string;
  frameDark: string;
  fairing: string;
  accent: string;
  rider: string;
  pants: string;
  helmet: string;
  visor: string;
}

interface BestRecord {
  distanceM: number;
  score: number;
}

type ModalMode = 'none' | 'done';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  rot: number;
  vr: number;
  round: boolean;
  gravity: number;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  max: number;
  size: number;
}

interface Ring {
  x: number;
  y: number;
  life: number;
  max: number;
  color: string;
  r0: number;
  r1: number;
  lw: number;
}

interface Banner {
  text: string;
  sub: string;
  color: string;
  life: number;
  max: number;
}

const W = BIKE_W;
const H = BIKE_H;
const TAU = Math.PI * 2;
const FONT = 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
const SCREEN_X = 112;
const TIP_DEFAULT = '按住右侧油门 · 左侧刹车 / 后仰 · 空中松手自动回正';

const TRACK_LOOKS: Record<BikeTrack, TrackLook> = {
  meadow: {
    skyA: '#6fc3f2',
    skyB: '#e6f7ff',
    sun: '#fde68a',
    sunGlow: 'rgba(253,230,138,0.42)',
    far: '#a8d8ad',
    mid: '#74bd82',
    groundTop: '#86d75e',
    groundEdge: '#3d8f37',
    groundDeep: '#7a5733',
    highlight: 'rgba(255,255,255,0.45)',
    dust: '#d9f99d',
    cloud: 'rgba(255,255,255,0.88)',
    night: false,
  },
  dunes: {
    skyA: '#f97316',
    skyB: '#fde9a8',
    sun: '#fff7d6',
    sunGlow: 'rgba(255,237,160,0.5)',
    far: '#e8ad74',
    mid: '#d4864f',
    groundTop: '#f2c078',
    groundEdge: '#b9773a',
    groundDeep: '#9a5f31',
    highlight: 'rgba(255,247,220,0.5)',
    dust: '#fde68a',
    cloud: 'rgba(255,241,200,0.65)',
    night: false,
  },
  glacier: {
    skyA: '#0c2142',
    skyB: '#4f95c9',
    sun: '#f0f9ff',
    sunGlow: 'rgba(224,242,254,0.35)',
    far: '#bfdcf2',
    mid: '#8ebde0',
    groundTop: '#e9f7ff',
    groundEdge: '#5fb6e8',
    groundDeep: '#7ea7ca',
    highlight: 'rgba(255,255,255,0.7)',
    dust: '#e0f2fe',
    cloud: 'rgba(224,242,254,0.35)',
    night: true,
  },
};

const BIKE_LOOKS: Record<BikeKind, BikeLook> = {
  light: {
    frame: '#ef4444',
    frameDark: '#991b1b',
    fairing: '#fee2e2',
    accent: '#fde047',
    rider: '#0ea5e9',
    pants: '#1e293b',
    helmet: '#fff7ed',
    visor: '#0f172a',
  },
  heavy: {
    frame: '#475569',
    frameDark: '#0f172a',
    fairing: '#cbd5e1',
    accent: '#fb923c',
    rider: '#ea580c',
    pants: '#1e293b',
    helmet: '#e2e8f0',
    visor: '#020617',
  },
};

const TRACK_IDS: readonly BikeTrack[] = ['meadow', 'dunes', 'glacier'];
const BIKE_IDS: readonly BikeKind[] = ['light', 'heavy'];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

function hash01(v: number): number {
  const x = Math.sin(v * 12.9898 + 4.1414) * 43758.5453;
  return x - Math.floor(x);
}

function sanitizeBest(raw: unknown): BestRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<BestRecord>;
  if (typeof o.distanceM !== 'number' || !Number.isFinite(o.distanceM) || o.distanceM <= 0) return null;
  return {
    distanceM: Math.round(o.distanceM),
    score: typeof o.score === 'number' && Number.isFinite(o.score) ? Math.max(0, Math.round(o.score)) : 0,
  };
}

function musicForTrack(track: BikeTrack): string {
  if (track === 'dunes') return 'upbeat';
  if (track === 'glacier') return 'drive';
  return 'calm';
}

export function bootArcadeBike({ brand, game }: BootArcadeBikeConfig): void {
  let config: ConfigArcadeBike = normalizeConfigArcadeBike(game);
  let state: StateArcadeBike = createStateArcadeBike(newSeed(), config);

  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: musicForTrack(state.track) });

  function bestSlotFor(cfg: ConfigArcadeBike): string {
    return `arcade-bike:best:${cfg.track}:${cfg.bike}`;
  }

  let best: BestRecord | null = sanitizeBest(store.load<unknown>(bestSlotFor(config), null));
  let isNewBest = false;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#ctrl-tip');
  const distEl = $('#dist');
  const scoreEl = $('#score');
  const fuelEl = $('#fuel');
  const heartsEl = $('#hearts');
  const pickTrack = $<HTMLButtonElement>('#pick-track');
  const pickBike = $<HTMLButtonElement>('#pick-bike');
  const pickTrackV = $('#pick-track-v');
  const pickBikeV = $('#pick-bike-v');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalPrimary = $<HTMLButtonElement>('#modal-primary');
  const modalSecondary = $<HTMLButtonElement>('#modal-secondary');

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

  let modalMode: ModalMode = 'none';
  let pendingTimer: number | undefined;
  let pendingToken = 0;
  let tipVisible = true;
  let lastHud = '';
  let visualMs = 0;
  let shakeMs = 0;
  let shakeMax = 1;
  let shakeAmp = 0;
  let flashMs = 0;
  let flashMax = 1;
  let flashColor = 'rgba(244,63,94,0.22)';
  let banner: Banner | null = null;
  let lowFuelWarned = false;
  let dustAcc = 0;
  let exhaustAcc = 0;

  const particles: Particle[] = [];
  const popups: Popup[] = [];
  const rings: Ring[] = [];

  // input: either key or pointers hold each side
  let keyLeft = false;
  let keyRight = false;
  const leftPointers = new Set<number>();
  const rightPointers = new Set<number>();
  let currentInput = 0;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
      onTheme: () => draw(),
      onBack: () => {
        if (dialog.isOpen) return false;
        if (state.phase === 'playing') {
          newGame();
          return true;
        }
        return false;
      },
    },
  });

  function setTip(text: string, show = true): void {
    setText(tipEl, text);
    if (show === tipVisible) return;
    tipVisible = show;
    tipEl.classList.toggle('is-hidden', !show);
  }

  function clearPending(): void {
    pendingToken += 1;
    if (pendingTimer !== undefined) {
      window.clearTimeout(pendingTimer);
      pendingTimer = undefined;
    }
  }

  function schedule(fn: () => void, ms: number): void {
    clearPending();
    const token = pendingToken;
    pendingTimer = window.setTimeout(() => {
      pendingTimer = undefined;
      if (token !== pendingToken) return;
      fn();
    }, ms);
  }

  function leftActive(): boolean {
    return keyLeft || leftPointers.size > 0;
  }

  function rightActive(): boolean {
    return keyRight || rightPointers.size > 0;
  }

  function recomputeInput(): void {
    const l = leftActive();
    const r = rightActive();
    currentInput = r && !l ? 1 : l && !r ? -1 : 0;
  }

  function releaseAllInputs(): void {
    leftPointers.clear();
    rightPointers.clear();
    keyLeft = false;
    keyRight = false;
    recomputeInput();
  }

  function updatePickLabels(): void {
    const trackSpec = BIKE_TRACKS[config.track];
    const bikeSpec = BIKE_SPECS[config.bike];
    setText(pickTrackV, trackSpec.name);
    setText(pickBikeV, bikeSpec.name);
    stageEl.dataset.modeTag = `${trackSpec.name} · ${bikeSpec.name}`;
  }

  // ---------- HUD & dataset ----------

  function updateHud(force = false): void {
    const fuelRounded = Math.round(state.fuel);
    const sig = `${state.track}:${state.bike}:${distanceMeters(state)}:${Math.floor(state.score)}:${fuelRounded}:${state.hearts}:${state.coins}:${state.flips}`;
    if (!force && sig === lastHud) return;
    const prevScore = lastHud.split(':')[3];
    lastHud = sig;
    setText(distEl, `${distanceMeters(state)}m`);
    setText(scoreEl, `${Math.floor(state.score)}`);
    if (prevScore !== undefined && Number(prevScore) !== Math.floor(state.score) && Math.floor(state.score) > Number(prevScore)) {
      pulseClass(scoreEl, 'is-bumped');
    }
    setText(fuelEl, `${fuelRounded}%`);
    fuelEl.classList.toggle('is-low', fuelRounded < 25);
    setText(heartsEl, '♥'.repeat(state.hearts) + '♡'.repeat(Math.max(0, state.maxHearts - state.hearts)));
    heartsEl.setAttribute('aria-label', `剩余 ${state.hearts} 颗心`);
  }

  function syncDataset(): void {
    stageEl.dataset.phase = state.phase;
    stageEl.dataset.track = state.track;
    stageEl.dataset.bike = state.bike;
    stageEl.dataset.dist = String(distanceMeters(state));
    stageEl.dataset.score = String(Math.floor(state.score));
    stageEl.dataset.coins = String(state.coins);
    stageEl.dataset.flips = String(state.flips);
    stageEl.dataset.fuel = state.fuel.toFixed(1);
    stageEl.dataset.hearts = String(state.hearts);
    stageEl.dataset.speed = state.speed.toFixed(1);
    stageEl.dataset.onground = state.onGround ? '1' : '0';
    stageEl.dataset.airMs = String(Math.round(state.airTimeMs));
    stageEl.dataset.angle = state.angle.toFixed(3);
    stageEl.dataset.crashes = String(state.crashes);
    stageEl.dataset.invuln = String(Math.round(state.invulnMs));
    stageEl.dataset.input = String(currentInput);
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
  }

  function publishProbe(): void {
    stageEl.dataset.vstage = JSON.stringify(view.probe());
  }

  // ---------- effects ----------

  function addRing(x: number, y: number, color: string, r0: number, r1: number, ms: number, lw = 3): void {
    rings.push({ x, y, life: 0, max: ms, color, r0, r1, lw });
  }

  function addPopup(x: number, y: number, text: string, color: string, ms = 760, size = 15): void {
    popups.push({ x, y, text, color, life: 0, max: ms, size });
  }

  function burst(x: number, y: number, colors: string[], count: number, speed = 170, gravity = 380, round = true): void {
    for (let i = 0; i < count; i += 1) {
      if (particles.length > 150) break;
      const a = (i / count) * TAU + Math.random() * 0.7;
      const v = speed * (0.4 + Math.random() * 0.8);
      const life = 420 + Math.random() * 360;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 50,
        life,
        max: life,
        size: 2.5 + Math.random() * 3.5,
        color: colors[i % colors.length]!,
        rot: Math.random() * TAU,
        vr: (Math.random() - 0.5) * 12,
        round,
        gravity,
      });
    }
  }

  function flash(color: string, ms: number): void {
    flashColor = color;
    flashMs = ms;
    flashMax = ms;
  }

  function shake(amp: number, ms: number): void {
    shakeAmp = amp;
    shakeMs = ms;
    shakeMax = ms;
  }

  function stepEffects(dtMs: number): void {
    visualMs += dtMs;
    const dt = dtMs / 1000;
    for (let i = popups.length - 1; i >= 0; i -= 1) {
      const p = popups[i]!;
      p.life += dtMs;
      p.y -= dtMs * 0.028;
      if (p.life >= p.max) popups.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i -= 1) {
      const r = rings[i]!;
      r.life += dtMs;
      if (r.life >= r.max) rings.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i]!;
      p.life += dtMs;
      if (p.life >= p.max) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.vx *= Math.exp(-1.2 * dt);
      p.rot += p.vr * dt;
    }
    if (shakeMs > 0) shakeMs = Math.max(0, shakeMs - dtMs);
    if (flashMs > 0) flashMs = Math.max(0, flashMs - dtMs);
    if (banner) {
      banner.life += dtMs;
      if (banner.life >= banner.max) banner = null;
    }
  }

  function resetFx(): void {
    particles.length = 0;
    popups.length = 0;
    rings.length = 0;
    shakeMs = 0;
    flashMs = 0;
    banner = null;
    dustAcc = 0;
    exhaustAcc = 0;
    lowFuelWarned = false;
  }

  function pickupScreen(p: BikePickup): { x: number; y: number } {
    return { x: SCREEN_X + (p.x - state.dist), y: p.y };
  }

  // ---------- flow ----------

  function commitBest(): void {
    const summary = arcadeBikeSummary(state);
    if (
      !best ||
      summary.distanceM > best.distanceM ||
      (summary.distanceM === best.distanceM && summary.score > best.score)
    ) {
      best = { distanceM: summary.distanceM, score: summary.score };
      store.save(bestSlotFor(config), best);
      isNewBest = true;
    }
  }

  function showDoneModal(): void {
    if (state.phase !== 'done' || dialog.isOpen) return;
    const summary = arcadeBikeSummary(state);
    const trackSpec = BIKE_TRACKS[state.track];
    const bikeSpec = BIKE_SPECS[state.bike];
    const outOfHearts = summary.endedReason === 'no-hearts';
    modalMode = 'done';
    setText(modalEyebrow, isNewBest ? 'NEW RECORD' : 'RIDE OVER');
    setText(modalTitle, outOfHearts ? '摔车太多啦！' : '油箱见底啦！');
    const reasonText = outOfHearts ? '三颗心都用完了' : '油量耗尽，车子慢慢停了下来';
    setText(
      modalText,
      `${trackSpec.name} · ${bikeSpec.name}｜${reasonText}｜里程 ${summary.distanceM} m · 金币 ${summary.coins} · 翻转 ${summary.flips} · 最高连击 ×${summary.maxCombo} · 摔车 ${summary.crashes} 次${best ? `｜本组合最佳 ${best.score} 分` : ''}`,
    );
    setText(modalScore, `${summary.score}`);
    setText(modalBest, best ? `${best.distanceM} m` : '—');
    setText(modalPrimary, '再骑一次');
    setText(modalSecondary, '换条赛道');
    stageEl.dataset.modalOpen = '1';
    dialog.open();
  }

  function handleEvents(events: readonly BikeEvent[]): void {
    const look = TRACK_LOOKS[state.track];
    for (const ev of events) {
      if (ev.type === 'coin') {
        const p = pickupScreen(bikePickupAt(state.track, state.seed, ev.index));
        addPopup(p.x, p.y - 14, `+${ev.points}`, '#fde047', 640, 14);
        addRing(p.x, p.y, '#fde047', 6, 28, 300, 2.5);
        burst(p.x, p.y, ['#fde047', '#fef08a', '#f59e0b'], 8, 140, 280);
        sfx.play('score', { semitone: Math.min(12, state.combo * 2) });
        if (ev.coins > 0 && ev.coins % 5 === 0) {
          addPopup(SCREEN_X, state.y - 96, `${ev.coins} 枚金币！`, '#fde047', 820, 14);
        }
      } else if (ev.type === 'fuel') {
        const p = pickupScreen(bikePickupAt(state.track, state.seed, ev.index));
        addPopup(p.x, p.y - 14, `油量 +28`, '#86efac', 780, 15);
        addRing(p.x, p.y, '#4ade80', 6, 32, 340, 2.5);
        burst(p.x, p.y, ['#86efac', '#4ade80', '#dcfce7'], 12, 150, 260);
        sfx.play('reveal');
        lowFuelWarned = false;
      } else if (ev.type === 'flip') {
        addPopup(SCREEN_X, state.y - 88, `翻转 +${ev.points}`, '#fde047', 900, 17);
        addRing(SCREEN_X, state.y - 36, '#fde047', 18, 56, 420, 3);
        burst(SCREEN_X, state.y - 36, ['#fde047', '#fef08a', '#ffffff'], 16, 190, 220);
        sfx.play('combo', { semitone: Math.min(12, ev.combo * 2) });
        hapticCue('combo');
      } else if (ev.type === 'land') {
        if (ev.airMs >= 450) {
          addPopup(SCREEN_X, state.y - 72, ev.points > 0 ? `稳稳落地 +${ev.points}` : '稳稳落地', '#86efac', 860, 15);
          burst(SCREEN_X - 12, state.y - 4, [look.dust, '#ffffff'], 10, 120, 240);
          sfx.play('place');
          hapticCue('tap');
        }
      } else if (ev.type === 'crash') {
        flash('rgba(244,63,94,0.3)', 300);
        shake(8, 380);
        addPopup(SCREEN_X, state.y - 80, '摔车！', '#fb7185', 900, 19);
        burst(SCREEN_X, state.y - 8, [look.dust, '#fca5a5', '#ffffff'], 20, 200, 420);
        banner = { text: '摔车！', sub: '落地角度太陡了', color: '#fb7185', life: 0, max: 760 };
        sfx.play('fail');
        hapticCue('fail');
      } else if (ev.type === 'respawn') {
        addRing(SCREEN_X, state.y - 24, '#7dd3fc', 16, 48, 420, 3);
      } else if (ev.type === 'milestone') {
        const m = ev.meters;
        addPopup(W / 2, 178, `${m} m 达成 +${ev.points}`, look.night ? '#bae6fd' : '#b45309', 1100, 17);
        banner = { text: `${m} m`, sub: `里程碑 +${ev.points} · 继续冲！`, color: '#f59e0b', life: 0, max: 950 };
        burst(W / 2, 190, ['#fde047', '#fb923c', '#5eead4', '#ffffff'], 26, 210, 300);
        sfx.play('record');
        hapticCue('success');
      } else if (ev.type === 'heart') {
        if (ev.hearts <= 0) {
          shake(6, 260);
          flash('rgba(244,63,94,0.26)', 260);
        }
      } else if (ev.type === 'done') {
        const summary = arcadeBikeSummary(state);
        commitBest();
        releaseAllInputs();
        clearPending();
        setTip('', false);
        const outOfHearts = summary.endedReason === 'no-hearts';
        banner = {
          text: outOfHearts ? '摔车出局' : '油箱见底',
          sub: `${summary.distanceM} m · ${summary.score} 分`,
          color: outOfHearts ? '#fb7185' : '#fbbf24',
          life: 0,
          max: 1250,
        };
        sfx.play(isNewBest ? 'record' : 'over');
        hapticCue(isNewBest ? 'record' : 'fail');
        schedule(showDoneModal, 820);
      } else if (ev.type === 'invalid') {
        // ignore malformed commands
      }
    }
    updateHud();
    syncDataset();
  }

  function newGame(next?: Partial<ConfigArcadeBike>): void {
    clearPending();
    dialog.close();
    modalMode = 'none';
    stageEl.dataset.modalOpen = '0';
    releaseAllInputs();
    resetFx();
    config = normalizeConfigArcadeBike({ ...config, ...next });
    state = createStateArcadeBike(newSeed(), config);
    best = sanitizeBest(store.load<unknown>(bestSlotFor(config), null));
    isNewBest = false;
    lastHud = '';
    updatePickLabels();
    sfx.playMusic(musicForTrack(state.track));
    updateHud(true);
    syncDataset();
    setTip(TIP_DEFAULT, true);
    const trackSpec = BIKE_TRACKS[state.track];
    const bikeSpec = BIKE_SPECS[state.bike];
    chrome.toast(`${trackSpec.name} · ${bikeSpec.name} — ${trackSpec.subtitle}`, 2300);
    draw();
  }

  function cycleValue<T extends string>(list: readonly T[], current: T): T {
    const idx = Math.max(0, list.indexOf(current));
    return list[(idx + 1) % list.length]!;
  }

  function cycleTrack(): void {
    sfx.play('select');
    newGame({ track: cycleValue(TRACK_IDS, config.track) });
  }

  function cycleBike(): void {
    sfx.play('select');
    newGame({ bike: cycleValue(BIKE_IDS, config.bike) });
  }

  function ambient(dtMs: number): void {
    if (state.phase !== 'playing' || dialog.isOpen) return;
    const look = TRACK_LOOKS[state.track];
    if (state.onGround && state.speed > 40) {
      dustAcc += dtMs * clamp(state.speed / 315, 0, 1.3) * 0.016;
      while (dustAcc >= 1) {
        dustAcc -= 1;
        if (particles.length > 150) break;
        const life = 380 + Math.random() * 260;
        particles.push({
          x: SCREEN_X - 20 - Math.random() * 14,
          y: state.y - 3 - Math.random() * 4,
          vx: -state.speed * (0.25 + Math.random() * 0.25) - 12,
          vy: -12 - Math.random() * 36,
          life,
          max: life,
          size: 2 + Math.random() * 3.4,
          color: look.dust,
          rot: 0,
          vr: 0,
          round: true,
          gravity: 90,
        });
      }
    }
    if (state.onGround && currentInput > 0 && state.fuel > 0 && state.speed > 20) {
      exhaustAcc += dtMs * 0.022;
      while (exhaustAcc >= 1) {
        exhaustAcc -= 1;
        if (particles.length > 150) break;
        const life = 220 + Math.random() * 140;
        particles.push({
          x: SCREEN_X - 34,
          y: state.y - BIKE_WHEEL_R - 8,
          vx: -60 - Math.random() * 40 - state.speed * 0.25,
          vy: -6 - Math.random() * 18,
          life,
          max: life,
          size: 2 + Math.random() * 2.4,
          color: Math.random() < 0.5 ? '#fb923c' : '#fde047',
          rot: 0,
          vr: 0,
          round: true,
          gravity: -30,
        });
      }
    }
  }

  // ---------- pointer & keys ----------

  function logicalFromEvent(e: PointerEvent): { x: number; y: number } {
    return view.clientToLogical(e.clientX, e.clientY, stageEl.getBoundingClientRect());
  }

  stageEl.addEventListener('pointerdown', (e) => {
    if (dialog.isOpen || state.phase !== 'playing') return;
    e.preventDefault();
    sfx.unlock();
    setTip('', false);
    const p = logicalFromEvent(e);
    const sideLeft = p.x < W / 2;
    if (sideLeft) {
      rightPointers.delete(e.pointerId);
      leftPointers.add(e.pointerId);
    } else {
      leftPointers.delete(e.pointerId);
      rightPointers.add(e.pointerId);
    }
    try {
      stageEl.setPointerCapture(e.pointerId);
    } catch {
      // pointer capture is best-effort
    }
    recomputeInput();
    syncDataset();
  });
  const finishPointer = (e: PointerEvent): void => {
    if (!leftPointers.has(e.pointerId) && !rightPointers.has(e.pointerId)) return;
    leftPointers.delete(e.pointerId);
    rightPointers.delete(e.pointerId);
    recomputeInput();
    syncDataset();
  };
  stageEl.addEventListener('pointerup', finishPointer);
  stageEl.addEventListener('pointercancel', finishPointer);
  stageEl.addEventListener('lostpointercapture', finishPointer);
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'r') {
      e.preventDefault();
      if (!e.repeat) newGame();
      return;
    }
    if (k === 'escape' && !dialog.isOpen && state.phase === 'playing') {
      if (!e.repeat) newGame();
      return;
    }
    const isRight = k === 'arrowright' || k === 'd' || k === ' ';
    const isLeft = k === 'arrowleft' || k === 'a';
    if (!isRight && !isLeft) return;
    e.preventDefault();
    if (e.repeat) return;
    sfx.unlock();
    setTip('', false);
    if (isRight) keyRight = true;
    else keyLeft = true;
    recomputeInput();
    syncDataset();
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    const isRight = k === 'arrowright' || k === 'd' || k === ' ';
    const isLeft = k === 'arrowleft' || k === 'a';
    if (!isRight && !isLeft) return;
    e.preventDefault();
    if (isRight) keyRight = false;
    if (isLeft) keyLeft = false;
    recomputeInput();
    syncDataset();
  });
  window.addEventListener('blur', () => releaseAllInputs());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) releaseAllInputs();
  });

  pickTrack.addEventListener('click', (e) => {
    e.stopPropagation();
    cycleTrack();
  });
  pickBike.addEventListener('click', (e) => {
    e.stopPropagation();
    cycleBike();
  });

  modalPrimary.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  modalSecondary.addEventListener('click', () => {
    sfx.play('click');
    if (modalMode === 'done') cycleTrack();
    else newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- simulation loop ----------

  function stepSim(dtMs: number): void {
    if (dialog.isOpen) return;
    if (state.phase === 'playing') {
      const res = dispatchArcadeBike(state, { type: 'tick', ms: dtMs, input: currentInput });
      state = res.state;
      handleEvents(res.events);
      ambient(dtMs);
      if (state.phase === 'playing' && state.fuel < 25 && !lowFuelWarned) {
        lowFuelWarned = true;
        addPopup(W / 2, 150, '油量偏低 · 找油桶！', '#fbbf24', 1200, 16);
        sfx.play('warn');
      }
      if (tipVisible && state.speed > 45) setTip('', false);
    }
    stepEffects(dtMs);
    syncDataset();
  }

  // ---------- drawing ----------

  function wxAtScreen(sx: number): number {
    return state.dist - SCREEN_X + sx;
  }

  function drawCloud(c: CanvasRenderingContext2D, x: number, y: number, s: number, color: string): void {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.fillStyle = color;
    c.beginPath();
    c.arc(-16, 3, 10, 0, TAU);
    c.arc(0, -2, 14, 0, TAU);
    c.arc(17, 3, 11, 0, TAU);
    c.arc(3, 6, 13, 0, TAU);
    c.fill();
    c.restore();
  }

  function drawHills(
    c: CanvasRenderingContext2D,
    color: string,
    baseY: number,
    amp: number,
    freq: number,
    phase: number,
    parallax: number,
    jagged = false,
  ): void {
    c.beginPath();
    c.moveTo(0, H);
    for (let sx = 0; sx <= W; sx += 6) {
      const raw = Math.sin((sx + state.dist * parallax) * freq + phase);
      const w = jagged ? Math.pow(Math.abs(raw), 0.75) : 0.5 + 0.5 * raw;
      c.lineTo(sx, baseY - amp * (0.25 + 0.75 * w));
    }
    c.lineTo(W, H);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }

  function drawBackground(c: CanvasRenderingContext2D, t: number): void {
    const look = TRACK_LOOKS[state.track];
    const g = c.createLinearGradient(0, 0, 0, 420);
    g.addColorStop(0, look.skyA);
    g.addColorStop(1, look.skyB);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);

    if (state.track === 'meadow') {
      // sun with glow
      const sg = c.createRadialGradient(288, 84, 4, 288, 84, 60);
      sg.addColorStop(0, look.sunGlow);
      sg.addColorStop(1, 'rgba(253,230,138,0)');
      c.fillStyle = sg;
      c.fillRect(210, 10, 156, 150);
      c.fillStyle = look.sun;
      c.beginPath();
      c.arc(288, 84, 24, 0, TAU);
      c.fill();
      // drifting clouds
      const span = W + 160;
      for (let i = 0; i < 3; i += 1) {
        const cx = ((((i * 151 + 50 - state.dist * 0.05) % span) + span) % span) - 80;
        drawCloud(c, cx, 64 + i * 25, 0.85 + i * 0.12, look.cloud);
      }
      drawHills(c, look.far, 268, 46, 0.011, 0.4, 0.18);
      drawHills(c, look.mid, 306, 38, 0.017, 2.1, 0.36);
    } else if (state.track === 'dunes') {
      // big low sun with glow bands
      const sg = c.createRadialGradient(206, 150, 10, 206, 150, 150);
      sg.addColorStop(0, look.sunGlow);
      sg.addColorStop(1, 'rgba(255,237,160,0)');
      c.fillStyle = sg;
      c.fillRect(40, 0, 332, 320);
      const sunG = c.createLinearGradient(0, 96, 0, 208);
      sunG.addColorStop(0, '#fff7ed');
      sunG.addColorStop(0.55, '#fde68a');
      sunG.addColorStop(1, '#fb923c');
      c.fillStyle = sunG;
      c.beginPath();
      c.arc(206, 152, 56, 0, TAU);
      c.fill();
      c.fillStyle = 'rgba(234,88,12,0.18)';
      for (let i = 0; i < 4; i += 1) {
        c.fillRect(140, 168 + i * 12, 132, 3 + i * 1.2);
      }
      drawCloud(c, 70, 86, 0.9, look.cloud);
      drawHills(c, look.far, 246, 54, 0.0085, 0.9, 0.13);
      drawHills(c, look.mid, 296, 38, 0.014, 2.4, 0.28);
    } else {
      // moon + stars + light snow
      const sg = c.createRadialGradient(286, 84, 4, 286, 84, 66);
      sg.addColorStop(0, look.sunGlow);
      sg.addColorStop(1, 'rgba(224,242,254,0)');
      c.fillStyle = sg;
      c.fillRect(206, 6, 160, 156);
      c.fillStyle = look.sun;
      c.beginPath();
      c.arc(286, 84, 22, 0, TAU);
      c.fill();
      c.fillStyle = 'rgba(148,184,214,0.35)';
      c.beginPath();
      c.arc(279, 78, 5, 0, TAU);
      c.arc(292, 90, 3.5, 0, TAU);
      c.arc(288, 74, 2.4, 0, TAU);
      c.fill();
      for (let i = 0; i < 30; i += 1) {
        const x = (i * 89 + 23) % W;
        const y = 16 + ((i * 53) % 230);
        const tw = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(t * 0.002 + i * 1.7));
        c.fillStyle = `rgba(224,242,254,${tw.toFixed(3)})`;
        c.beginPath();
        c.arc(x, y, i % 6 === 0 ? 1.6 : 1, 0, TAU);
        c.fill();
      }
      // slow drifting snowflakes
      for (let i = 0; i < 18; i += 1) {
        const x = ((i * 71 - state.dist * 0.12 - t * 0.012) % (W + 20) + W + 20) % (W + 20) - 10;
        const y = 30 + ((i * 97 + t * 0.02 * (1 + (i % 3))) % 330);
        c.fillStyle = 'rgba(255,255,255,0.6)';
        c.beginPath();
        c.arc(x, y, 1.2 + (i % 2) * 0.6, 0, TAU);
        c.fill();
      }
      drawHills(c, look.far, 252, 64, 0.013, 0.6, 0.15, true);
      drawHills(c, look.mid, 304, 42, 0.02, 2.2, 0.32, true);
    }
  }

  function terrainTopPath(c: CanvasRenderingContext2D): void {
    c.beginPath();
    for (let sx = 0; sx <= W; sx += 4) {
      const y = bikeTerrainY(wxAtScreen(sx), state.track, state.seed);
      if (sx === 0) c.moveTo(sx, y);
      else c.lineTo(sx, y);
    }
  }

  function drawTerrain(c: CanvasRenderingContext2D): void {
    const look = TRACK_LOOKS[state.track];
    c.save();
    terrainTopPath(c);
    c.lineTo(W, H);
    c.lineTo(0, H);
    c.closePath();
    const g = c.createLinearGradient(0, 250, 0, H);
    g.addColorStop(0, look.groundTop);
    g.addColorStop(0.42, look.groundTop);
    g.addColorStop(0.6, look.groundDeep);
    g.addColorStop(1, look.groundDeep);
    c.fillStyle = g;
    c.fill();

    // surface texture marks below the top line
    const first = Math.floor((state.dist - SCREEN_X - 60) / 46) * 46;
    for (let wx = first; wx < state.dist + 260; wx += 46) {
      const sx = SCREEN_X + (wx - state.dist);
      if (sx < -10 || sx > W + 10) continue;
      const gy = bikeTerrainY(wx, state.track, state.seed);
      const h = 10 + hash01(wx) * 42;
      if (state.track === 'meadow') {
        c.strokeStyle = 'rgba(35,98,44,0.45)';
        c.lineWidth = 1.6;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(sx, gy + 14 + h * 0.2);
        c.lineTo(sx - 3, gy + 9 + h * 0.2);
        c.moveTo(sx, gy + 14 + h * 0.2);
        c.lineTo(sx + 3, gy + 8 + h * 0.2);
        c.stroke();
      } else if (state.track === 'dunes') {
        c.strokeStyle = 'rgba(146,88,40,0.3)';
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(sx, gy + 22 + h * 0.4, 8, Math.PI * 1.1, Math.PI * 1.9);
        c.stroke();
      } else {
        c.fillStyle = 'rgba(255,255,255,0.75)';
        const dx = sx;
        const dy = gy + 16 + h * 0.5;
        c.beginPath();
        c.moveTo(dx, dy - 3.2);
        c.lineTo(dx + 2, dy);
        c.lineTo(dx, dy + 3.2);
        c.lineTo(dx - 2, dy);
        c.closePath();
        c.fill();
      }
    }

    // top edge + highlight
    terrainTopPath(c);
    c.lineJoin = 'round';
    c.strokeStyle = look.groundEdge;
    c.lineWidth = 6;
    c.stroke();
    terrainTopPath(c);
    c.strokeStyle = look.highlight;
    c.lineWidth = 1.8;
    c.stroke();
    c.restore();
  }

  function drawRamps(c: CanvasRenderingContext2D): void {
    for (let k = 0; k < 14; k += 1) {
      const wx = 560 + k * 820;
      const sx = SCREEN_X + (wx - state.dist);
      if (sx < -40 || sx > W + 40) continue;
      const gy = bikeTerrainY(wx, state.track, state.seed);
      c.save();
      c.strokeStyle = '#475569';
      c.lineWidth = 2.4;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(sx, gy - 2);
      c.lineTo(sx, gy - 24);
      c.stroke();
      c.fillStyle = k % 2 === 0 ? '#fde047' : '#fb923c';
      c.strokeStyle = 'rgba(15,23,42,0.7)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(sx, gy - 24);
      c.lineTo(sx + 17, gy - 19);
      c.lineTo(sx, gy - 13);
      c.closePath();
      c.fill();
      c.stroke();
      c.restore();
    }
  }

  function drawPickups(c: CanvasRenderingContext2D, t: number): void {
    const list = bikePickupsAround(state);
    for (const p of list) {
      if (p.index < state.nextPickupIndex) continue;
      const sx = SCREEN_X + (p.x - state.dist);
      if (sx < -36 || sx > W + 36) continue;
      const bob = Math.sin(t * 0.005 + p.index * 1.4) * 3;
      const cy = p.y + bob;
      c.save();
      if (p.kind === 'coin') {
        const spin = Math.abs(Math.cos(t * 0.004 + p.index * 0.6));
        const rx = Math.max(2.5, 10 * spin);
        c.shadowColor = 'rgba(253,224,71,0.85)';
        c.shadowBlur = 12;
        c.fillStyle = '#f59e0b';
        c.beginPath();
        c.ellipse(sx, cy, rx, 10, 0, 0, TAU);
        c.fill();
        c.shadowBlur = 0;
        c.fillStyle = '#fde047';
        c.beginPath();
        c.ellipse(sx, cy, Math.max(1.5, rx - 2.2), 7.8, 0, 0, TAU);
        c.fill();
        c.strokeStyle = '#b45309';
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(sx, cy, rx, 10, 0, 0, TAU);
        c.stroke();
        if (rx > 5) {
          c.fillStyle = '#b45309';
          c.font = `900 10px ${FONT}`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText('¢', sx, cy + 0.5);
        }
      } else {
        // fuel can
        c.shadowColor = 'rgba(74,222,128,0.8)';
        c.shadowBlur = 12;
        c.fillStyle = '#dc2626';
        rr(c, sx - 8, cy - 9, 16, 19, 3.5);
        c.fill();
        c.shadowBlur = 0;
        c.strokeStyle = '#7f1d1d';
        c.lineWidth = 1.5;
        c.stroke();
        c.fillStyle = '#991b1b';
        rr(c, sx - 4, cy - 12, 7, 4, 1.5);
        c.fill();
        c.strokeStyle = '#b91c1c';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(sx - 2, cy - 7);
        c.lineTo(sx + 4, cy - 3);
        c.stroke();
        c.fillStyle = '#fef08a';
        c.beginPath();
        c.moveTo(sx + 1, cy - 4);
        c.lineTo(sx - 3, cy + 2);
        c.lineTo(sx + 0.5, cy + 2);
        c.lineTo(sx - 1, cy + 7);
        c.lineTo(sx + 4, cy);
        c.lineTo(sx + 0.5, cy);
        c.closePath();
        c.fill();
      }
      c.restore();
    }
  }

  function drawWheel(c: CanvasRenderingContext2D, x: number, y: number, spin: number): void {
    c.save();
    c.translate(x, y);
    c.strokeStyle = '#111827';
    c.lineWidth = 6;
    c.beginPath();
    c.arc(0, 0, 11, 0, TAU);
    c.stroke();
    c.strokeStyle = '#cbd5e1';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, 6.8, 0, TAU);
    c.stroke();
    c.strokeStyle = 'rgba(226,232,240,0.85)';
    c.lineWidth = 1.2;
    for (let i = 0; i < 4; i += 1) {
      const a = spin + (i * Math.PI) / 4;
      c.beginPath();
      c.moveTo(Math.cos(a) * 2, Math.sin(a) * 2);
      c.lineTo(Math.cos(a) * 6.5, Math.sin(a) * 6.5);
      c.moveTo(-Math.cos(a) * 2, -Math.sin(a) * 2);
      c.lineTo(-Math.cos(a) * 6.5, -Math.sin(a) * 6.5);
      c.stroke();
    }
    c.fillStyle = '#94a3b8';
    c.beginPath();
    c.arc(0, 0, 2.3, 0, TAU);
    c.fill();
    c.restore();
  }

  function drawRider(c: CanvasRenderingContext2D, look: BikeLook, t: number, throttle: boolean): void {
    // exhaust pipe
    c.strokeStyle = '#94a3b8';
    c.lineWidth = 3.6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-12, -10);
    c.lineTo(-28, -7);
    c.stroke();
    c.strokeStyle = '#475569';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-28, -7);
    c.lineTo(-32, -6.4);
    c.stroke();
    if (throttle) {
      const flick = 0.75 + 0.25 * Math.sin(t * 0.04);
      c.fillStyle = '#fb923c';
      c.beginPath();
      c.moveTo(-33, -11);
      c.lineTo(-33 - 13 * flick, -6.4);
      c.lineTo(-33, -2);
      c.closePath();
      c.fill();
      c.fillStyle = '#fde047';
      c.beginPath();
      c.moveTo(-33, -9);
      c.lineTo(-33 - 7 * flick, -6.4);
      c.lineTo(-33, -4);
      c.closePath();
      c.fill();
    }

    // frame lines
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = look.frameDark;
    c.lineWidth = 4.2;
    c.beginPath();
    c.moveTo(-19, 0);
    c.lineTo(-4, -11);
    c.moveTo(16, -28);
    c.lineTo(19, 0);
    c.moveTo(-4, -11);
    c.lineTo(12, -14);
    c.stroke();
    c.strokeStyle = look.frame;
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(-19, 0);
    c.lineTo(-4, -11);
    c.moveTo(16, -28);
    c.lineTo(19, 0);
    c.moveTo(-4, -11);
    c.lineTo(12, -14);
    c.stroke();
    // fork inner highlight
    c.strokeStyle = 'rgba(226,232,240,0.7)';
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(16.6, -25);
    c.lineTo(18.4, -6);
    c.stroke();

    // fuel tank
    const tg = c.createLinearGradient(0, -28, 0, -15);
    tg.addColorStop(0, look.fairing);
    tg.addColorStop(1, look.frame);
    c.fillStyle = tg;
    rr(c, -5, -27, 21, 11, 5.5);
    c.fill();
    c.strokeStyle = look.frameDark;
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = look.accent;
    rr(c, 1, -24.5, 10, 2.4, 1.2);
    c.fill();

    // seat
    c.fillStyle = '#111827';
    rr(c, -21, -29, 18, 5.5, 2.6);
    c.fill();

    // handlebar
    c.strokeStyle = '#1f2937';
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(16, -28);
    c.lineTo(22, -31);
    c.stroke();
    c.fillStyle = '#111827';
    c.beginPath();
    c.arc(22, -31, 2.2, 0, TAU);
    c.fill();

    // headlight
    c.save();
    c.shadowColor = '#fde68a';
    c.shadowBlur = 10;
    c.fillStyle = '#fef08a';
    c.beginPath();
    c.arc(22, -20, 4.4, 0, TAU);
    c.fill();
    c.restore();
    c.strokeStyle = '#475569';
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(22, -20, 4.4, 0, TAU);
    c.stroke();

    // rider leg
    c.strokeStyle = look.pants;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-7, -29);
    c.lineTo(3, -19);
    c.lineTo(-1, -9);
    c.stroke();
    c.fillStyle = '#0f172a';
    rr(c, -5, -11, 9, 4.5, 2);
    c.fill();

    // rider torso
    c.strokeStyle = look.rider;
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(-7, -30);
    c.lineTo(3, -44);
    c.stroke();
    // backpack
    c.fillStyle = look.frameDark;
    rr(c, -14, -43, 7, 13, 3.5);
    c.fill();

    // arm
    c.strokeStyle = look.rider;
    c.lineWidth = 4.4;
    c.beginPath();
    c.moveTo(4, -43);
    c.lineTo(12, -35);
    c.lineTo(19, -31);
    c.stroke();
    c.fillStyle = '#111827';
    c.beginPath();
    c.arc(20, -31, 2.8, 0, TAU);
    c.fill();

    // helmet + visor
    c.fillStyle = look.helmet;
    c.beginPath();
    c.arc(8, -52, 8, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(15,23,42,0.55)';
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = look.visor;
    c.beginPath();
    c.moveTo(9, -56);
    c.quadraticCurveTo(17, -55, 16.3, -50.5);
    c.quadraticCurveTo(12, -48.8, 8.5, -50.2);
    c.closePath();
    c.fill();
    // helmet stripe
    c.strokeStyle = look.accent;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(8, -52, 8.5, Math.PI * 1.12, Math.PI * 1.55);
    c.stroke();
  }

  function drawBike(c: CanvasRenderingContext2D, t: number): void {
    const look = BIKE_LOOKS[state.bike];
    const trackLook = TRACK_LOOKS[state.track];
    const ground = bikeTerrainY(state.dist, state.track, state.seed);
    const airHeight = Math.max(0, ground - state.y);
    const cx = SCREEN_X;
    const cy = state.y - BIKE_WHEEL_R;

    // ground shadow
    c.save();
    const shrink = 1 - clamp(airHeight / 150, 0, 0.65);
    c.globalAlpha = 0.24 * shrink;
    c.fillStyle = '#0f172a';
    c.beginPath();
    c.ellipse(cx, Math.min(ground + 7, H - 6), 24 * shrink, 5.5 * shrink, 0, 0, TAU);
    c.fill();
    c.restore();

    // speed streaks
    if (state.speed > 170 || !state.onGround) {
      const alpha = clamp((state.speed - 140) / 700, 0.06, 0.3);
      c.save();
      c.strokeStyle = trackLook.night ? 'rgba(224,242,254,1)' : 'rgba(255,255,255,1)';
      c.lineCap = 'round';
      for (let i = 0; i < 7; i += 1) {
        const len = 18 + (i % 3) * 12;
        const x = W - ((t * 0.55 * (0.6 + state.speed / 320) + i * 61) % (W + 80));
        const y = 150 + ((i * 43) % 210);
        if (x > cx + 10) continue;
        c.globalAlpha = alpha;
        c.lineWidth = i % 3 === 0 ? 2.2 : 1.4;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - len, y);
        c.stroke();
      }
      c.restore();
    }

    c.save();
    c.translate(cx, cy);
    c.rotate(state.angle);
    if (state.invulnMs > 0 && Math.floor(t / 85) % 2 === 0) c.globalAlpha = 0.55;

    const spin = state.dist / BIKE_WHEEL_R;
    // rear wheel, front wheel
    drawWheel(c, -19, 0, spin);
    drawWheel(c, 19, 0, spin);
    drawRider(c, look, t, currentInput > 0 && state.fuel > 0 && state.onGround);

    // invulnerability bubble
    if (state.invulnMs > 0) {
      c.globalAlpha = 0.55;
      c.strokeStyle = '#7dd3fc';
      c.lineWidth = 2.4;
      c.setLineDash([7, 5]);
      c.beginPath();
      c.arc(0, -26, 40, 0, TAU);
      c.stroke();
      c.setLineDash([]);
    }
    c.restore();
  }

  function drawEffects(c: CanvasRenderingContext2D): void {
    for (const r of rings) {
      const k = clamp(r.life / r.max, 0, 1);
      c.save();
      c.globalAlpha = 1 - k;
      c.strokeStyle = r.color;
      c.lineWidth = r.lw * (1 - k) + 0.6;
      c.beginPath();
      c.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * (1 - Math.pow(1 - k, 2)), 0, TAU);
      c.stroke();
      c.restore();
    }
    for (const p of particles) {
      const k = clamp(p.life / p.max, 0, 1);
      c.save();
      c.globalAlpha = (1 - k) * (p.max > 380 ? 0.85 : 0.95);
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.fillStyle = p.color;
      if (p.round) {
        c.beginPath();
        c.arc(0, 0, p.size * 0.6, 0, TAU);
        c.fill();
      } else {
        rr(c, -p.size / 2, -p.size / 2, p.size, p.size * 0.7, 1.2);
        c.fill();
      }
      c.restore();
    }
    for (const p of popups) {
      const k = clamp(p.life / p.max, 0, 1);
      c.save();
      c.globalAlpha = k < 0.12 ? k / 0.12 : 1 - Math.pow(Math.max(0, (k - 0.58) / 0.42), 2);
      c.font = `800 ${p.size}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 4;
      c.strokeStyle = 'rgba(15,23,42,0.72)';
      c.strokeText(p.text, p.x, p.y);
      c.fillStyle = p.color;
      c.fillText(p.text, p.x, p.y);
      c.restore();
    }
  }

  function drawBanner(c: CanvasRenderingContext2D): void {
    if (!banner) return;
    const k = clamp(banner.life / banner.max, 0, 1);
    const pop = k < 0.16 ? 0.72 + (k / 0.16) * 0.28 : 1;
    c.save();
    c.globalAlpha = k > 0.76 ? 1 - (k - 0.76) / 0.24 : 1;
    c.translate(W / 2, 204);
    c.scale(pop, pop);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `900 36px ${FONT}`;
    c.lineWidth = 8;
    c.strokeStyle = 'rgba(15,23,42,0.7)';
    c.strokeText(banner.text, 0, 0);
    c.fillStyle = banner.color;
    c.fillText(banner.text, 0, 0);
    if (banner.sub) {
      c.font = `700 13px ${FONT}`;
      c.lineWidth = 5;
      c.strokeStyle = 'rgba(15,23,42,0.66)';
      c.strokeText(banner.sub, 0, 30);
      c.fillStyle = '#f8fafc';
      c.fillText(banner.sub, 0, 30);
    }
    c.restore();
  }

  function drawPill(c: CanvasRenderingContext2D, x: number, y: number, text: string, align: 'left' | 'right', h = 22): void {
    c.save();
    c.font = `700 10.5px ${FONT}`;
    const tw = c.measureText(text).width;
    const w = tw + 18;
    const left = align === 'left' ? x : x - w;
    c.fillStyle = 'rgba(15,23,42,0.62)';
    rr(c, left, y, w, h, h / 2);
    c.fill();
    c.fillStyle = 'rgba(248,250,252,0.94)';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(text, left + 9, y + h / 2 + 0.5);
    c.restore();
  }

  function drawPedals(c: CanvasRenderingContext2D): void {
    const y = 474;
    const h = 34;
    const drawOne = (x: number, w: number, label: string, active: boolean, color: string): void => {
      c.save();
      c.fillStyle = active ? color : 'rgba(15,23,42,0.62)';
      rr(c, x, y, w, h, 17);
      c.fill();
      c.strokeStyle = active ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.3)';
      c.lineWidth = active ? 2 : 1.2;
      c.stroke();
      c.fillStyle = '#ffffff';
      c.font = `800 12px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(label, x + w / 2, y + h / 2 + 0.5);
      c.restore();
    };
    const onGround = state.onGround;
    drawOne(14, 136, onGround ? '◀ 刹车 / 后仰' : '◀ 空中后翻', leftActive(), '#d97706');
    drawOne(210, 136, onGround ? '油门 / 前翻 ▶' : '空中前翻 ▶', rightActive(), '#dc2626');
  }

  function drawHud(c: CanvasRenderingContext2D): void {
    const trackSpec = BIKE_TRACKS[state.track];
    const bikeSpec = BIKE_SPECS[state.bike];
    drawPill(c, 14, 10, `${trackSpec.name} · ${bikeSpec.name}`, 'left');
    drawPill(c, W - 14, 10, `金币 ${state.coins} · 翻转 ${state.flips}`, 'right');
    // speed badge
    const kmh = Math.round(Math.abs(state.speed) * 0.216);
    drawPill(c, W - 14, 38, `${kmh} km/h${state.onGround ? '' : ' · 腾空'}`, 'right', 20);
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    const look = TRACK_LOOKS[state.track];
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = look.skyA;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.restore();

    const t = visualMs;
    let sx = 0;
    let sy = 0;
    if (shakeMs > 0 && shakeMax > 0) {
      const k = shakeMs / shakeMax;
      sx = Math.sin(t * 0.25 + 1.2) * shakeAmp * k;
      sy = Math.cos(t * 0.34) * shakeAmp * k * 0.8;
    }

    c.save();
    c.translate(sx, sy);
    drawBackground(c, t);
    drawTerrain(c);
    drawRamps(c);
    drawPickups(c, t);
    drawBike(c, t);
    drawEffects(c);
    drawBanner(c);
    drawHud(c);
    drawPedals(c);
    if (flashMs > 0 && flashMax > 0) {
      c.save();
      c.globalAlpha = flashMs / flashMax;
      c.fillStyle = flashColor;
      rr(c, 2, 2, W - 4, H - 4, 24);
      c.fill();
      c.restore();
    }
    c.restore();
  }

  // ---------- boot ----------

  function onViewportChange(): void {
    view.syncCanvas(canvas);
    view.applyCanvasTransform(ctx as CanvasRenderingContext2D);
    publishProbe();
    draw();
  }

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => draw(),
      onError: (error) => console.error('[arcade-bike] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  view.observe(stageEl, onViewportChange);
  updatePickLabels();
  newGame();
  loop.start();
  bindVisibilityPause(loop);
}