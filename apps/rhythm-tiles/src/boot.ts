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
import { noteTravelProgress, notesInView, type RhythmRank, type TimingGrade } from '@games/timing';
import {
  TILES_COUNT_LABELS,
  TILES_LANES,
  TILES_LANE_LABELS,
  TILES_MODES,
  TILES_SONGS,
  TILES_SPEEDS,
  createStateRhythmTiles,
  dispatchRhythmTiles,
  normalizeConfigRhythmTiles,
  rhythmTilesProgress,
  rhythmTilesSignature,
  rhythmTilesSummary,
  type ConfigRhythmTiles,
  type StateRhythmTiles,
  type TilesEvent,
  type TilesMode,
  type TilesNote,
  type TilesSong,
  type TilesSpeed,
} from '@games/kernel-rhythm-tiles';

export type GameRhythmTilesOptions = Partial<ConfigRhythmTiles>;

export interface BootRhythmTilesConfig {
  brand: BrandConfig;
  game?: GameRhythmTilesOptions;
}

interface SongLook {
  bgA: string;
  bgB: string;
  accent: string;
  accent2: string;
  lanes: readonly [string, string, string, string];
  particleA: string;
  particleB: string;
}

interface BestRecord {
  score: number;
  accuracy: number;
  rank: RhythmRank;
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

const W = 360;
const H = 520;
const TAU = Math.PI * 2;
const FONT = 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
const LANE_X0 = 24;
const LANE_W = 78;
const LANES_W = LANE_W * TILES_LANES;
const LANE_TOP = 68;
const HIT_Y = 452;
const PAD_TOP = 464;
const PAD_H = 42;
const ORIGIN_MS = 2400;
const TILE_TEXT = '#071021';
const LANE_GLYPHS = ['←', '↓', '↑', '→'] as const;

const SONG_LOOKS: Record<TilesSong, SongLook> = {
  aurora: {
    bgA: '#0b1330',
    bgB: '#1c2358',
    accent: '#5eead4',
    accent2: '#c084fc',
    lanes: ['#5eead4', '#93c5fd', '#c084fc', '#fb7185'],
    particleA: '#a7f3d0',
    particleB: '#ddd6fe',
  },
  pulse: {
    bgA: '#190a2e',
    bgB: '#36104c',
    accent: '#f472b6',
    accent2: '#facc15',
    lanes: ['#f472b6', '#fb923c', '#facc15', '#38bdf8'],
    particleA: '#fbcfe8',
    particleB: '#fde68a',
  },
  rocket: {
    bgA: '#0a1022',
    bgB: '#2b120c',
    accent: '#fb923c',
    accent2: '#fde047',
    lanes: ['#fb923c', '#fde047', '#f87171', '#38bdf8'],
    particleA: '#fed7aa',
    particleB: '#fef08a',
  },
};

const SONG_IDS: readonly TilesSong[] = ['aurora', 'pulse', 'rocket'];
const SPEED_IDS: readonly TilesSpeed[] = ['relaxed', 'standard', 'turbo'];
const MODE_IDS: readonly TilesMode[] = ['practice', 'challenge'];

const GRADE_COLORS: Record<TimingGrade, string> = {
  perfect: '#fde047',
  good: '#86efac',
  ok: '#93c5fd',
  miss: '#fb7185',
};

const KEY_LANES: Record<string, number> = {
  d: 0,
  f: 1,
  j: 2,
  k: 3,
  arrowleft: 0,
  arrowdown: 1,
  arrowup: 2,
  arrowright: 3,
};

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

function laneCenter(lane: number): number {
  return LANE_X0 + lane * LANE_W + LANE_W / 2;
}

function laneAtX(x: number): number | null {
  if (x < LANE_X0 - 6 || x > LANE_X0 + LANES_W + 6) return null;
  return clamp(Math.floor((x - LANE_X0) / LANE_W), 0, TILES_LANES - 1);
}

function sanitizeBest(raw: unknown): BestRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<BestRecord>;
  if (typeof o.score !== 'number' || !Number.isFinite(o.score) || o.score <= 0) return null;
  const rank: RhythmRank = o.rank === 'S' || o.rank === 'A' || o.rank === 'B' || o.rank === 'C' ? o.rank : 'C';
  return {
    score: Math.round(o.score),
    accuracy: typeof o.accuracy === 'number' && Number.isFinite(o.accuracy) ? clamp(o.accuracy, 0, 100) : 0,
    rank,
  };
}

export function bootRhythmTiles({ brand, game }: BootRhythmTilesConfig): void {
  let config: ConfigRhythmTiles = normalizeConfigRhythmTiles(game);
  let state: StateRhythmTiles = createStateRhythmTiles(newSeed(), config);

  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: TILES_SONGS[state.song].music });
  const modeTag = `${TILES_SONGS[state.song].name} · ${TILES_SPEEDS[state.speed].name} · ${TILES_MODES[state.mode].name}`;

  function bestSlotFor(cfg: ConfigRhythmTiles): string {
    return `rhythm-tiles:best:${rhythmTilesSignature(cfg)}`;
  }

  let best: BestRecord | null = sanitizeBest(store.load<unknown>(bestSlotFor(config), null));
  let isNewBest = false;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#ctrl-tip');
  const scoreEl = $('#score');
  const comboEl = $('#combo');
  const accuracyEl = $('#accuracy');
  const heartsEl = $('#hearts');
  const pickSong = $<HTMLButtonElement>('#pick-song');
  const pickSpeed = $<HTMLButtonElement>('#pick-speed');
  const pickMode = $<HTMLButtonElement>('#pick-mode');
  const pickSongV = $('#pick-song-v');
  const pickSpeedV = $('#pick-speed-v');
  const pickModeV = $('#pick-mode-v');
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
  stageEl.dataset.modeTag = modeTag;

  let modalMode: ModalMode = 'none';
  let pendingTimer: number | undefined;
  let pendingToken = 0;
  let tipVisible = true;
  let lastHud = '';
  let prevCombo = 0;
  let visualMs = 0;
  let shakeMs = 0;
  let shakeMax = 1;
  let shakeAmp = 0;
  let flashMs = 0;
  let flashMax = 1;
  let flashColor = 'rgba(244,63,94,0.22)';
  let banner: Banner | null = null;

  const particles: Particle[] = [];
  const popups: Popup[] = [];
  const rings: Ring[] = [];
  const laneHitAt: number[] = [-9999, -9999, -9999, -9999];
  const laneMissAt: number[] = [-9999, -9999, -9999, -9999];

  // input state: a lane is "down" when either a key or at least one pointer holds it
  const keyHeld: boolean[] = [false, false, false, false];
  const pointerCount: number[] = [0, 0, 0, 0];
  const laneDown: boolean[] = [false, false, false, false];
  const pointerLane = new Map<number, number>();

  // cached chord lookup built from the current notes array
  let chordNotesRef: TilesNote[] | null = null;
  let chordMap: Map<number, number> = new Map();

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

  function songLook(): SongLook {
    return SONG_LOOKS[state.song];
  }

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

  function updatePickLabels(): void {
    setText(pickSongV, TILES_SONGS[config.song].name);
    setText(pickSpeedV, TILES_SPEEDS[config.speed].name);
    setText(pickModeV, TILES_MODES[config.mode].name);
    stageEl.dataset.modeTag = `${TILES_SONGS[config.song].name} · ${TILES_SPEEDS[config.speed].name} · ${TILES_MODES[config.mode].name}`;
  }

  // ---------- HUD & dataset ----------

  // 曲目开始、尚无判定音符时显示 100.0%（与顶栏初始文案一致）；首个音符判定后改为真实准确率。
  function displayAccuracyPct(): number {
    return state.accuracy.judged > 0 ? state.accuracyPct : 100;
  }

  function updateHud(force = false): void {
    const sig = `${state.song}:${state.speed}:${state.mode}:${state.score}:${state.combo}:${state.hearts}:${displayAccuracyPct().toFixed(2)}:${state.counts.perfect}:${state.counts.good}:${state.counts.ok}:${state.counts.miss}`;
    if (!force && sig === lastHud) return;
    lastHud = sig;
    setText(scoreEl, `${state.score}`);
    setText(comboEl, `${state.combo}`);
    if (state.combo > prevCombo && state.combo > 0) pulseClass(comboEl, 'is-bumped');
    prevCombo = state.combo;
    setText(accuracyEl, `${displayAccuracyPct().toFixed(1)}%`);
    setText(heartsEl, '♥'.repeat(state.hearts) + '♡'.repeat(Math.max(0, state.maxHearts - state.hearts)));
    heartsEl.setAttribute('aria-label', `剩余 ${state.hearts} 颗心`);
  }

  function nextPendingNote(): TilesNote | null {
    for (const n of state.notes) {
      if (n.status === 'pending') return n;
    }
    return null;
  }

  function syncDataset(): void {
    stageEl.dataset.phase = state.phase;
    stageEl.dataset.song = state.song;
    stageEl.dataset.speed = state.speed;
    stageEl.dataset.mode = state.mode;
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.combo = String(state.combo);
    stageEl.dataset.accuracy = displayAccuracyPct().toFixed(1);
    stageEl.dataset.hearts = String(state.hearts);
    stageEl.dataset.progress = rhythmTilesProgress(state).toFixed(3);
    stageEl.dataset.time = String(Math.round(state.timeMs));
    stageEl.dataset.travelMs = String(state.travelMs);
    stageEl.dataset.down = laneDown.map((d) => (d ? '1' : '0')).join('');
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
    const next = nextPendingNote();
    stageEl.dataset.nextLane = next ? String(next.lane) : '';
    stageEl.dataset.nextAt = next ? String(Math.round(next.atMs)) : '';
    stageEl.dataset.nextKind = next ? next.kind : '';
    stageEl.dataset.nextDur = next ? String(Math.round(next.durationMs)) : '';
  }

  function publishProbe(): void {
    stageEl.dataset.vstage = JSON.stringify(view.probe());
  }

  // ---------- effects ----------

  function addRing(x: number, y: number, color: string, r0: number, r1: number, ms: number, lw = 3): void {
    rings.push({ x, y, life: 0, max: ms, color, r0, r1, lw });
  }

  function addPopup(x: number, y: number, text: string, color: string, ms = 720, size = 16): void {
    popups.push({ x, y, text, color, life: 0, max: ms, size });
  }

  function burst(x: number, y: number, colors: string[], count: number, speed = 170, round = true): void {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * TAU + Math.random() * 0.7;
      const v = speed * (0.4 + Math.random() * 0.8);
      const life = 380 + Math.random() * 340;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 70,
        life,
        max: life,
        size: 2.5 + Math.random() * 3.5,
        color: colors[i % colors.length]!,
        rot: Math.random() * TAU,
        vr: (Math.random() - 0.5) * 12,
        round,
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
      p.y -= dtMs * 0.03;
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
      p.vy += 420 * dt;
      p.vx *= Math.exp(-1.6 * dt);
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
    for (let i = 0; i < TILES_LANES; i += 1) {
      laneHitAt[i] = -9999;
      laneMissAt[i] = -9999;
    }
  }

  // ---------- input transitions ----------

  function resetInputState(): void {
    for (let i = 0; i < TILES_LANES; i += 1) {
      keyHeld[i] = false;
      pointerCount[i] = 0;
      laneDown[i] = false;
    }
    pointerLane.clear();
  }

  function dispatchPress(lane: number): void {
    if (dialog.isOpen || state.phase !== 'playing') return;
    const res = dispatchRhythmTiles(state, { type: 'press', lane });
    state = res.state;
    handleEvents(res.events);
    syncDataset();
  }

  function dispatchRelease(lane: number): void {
    if (state.phase !== 'playing') return;
    const res = dispatchRhythmTiles(state, { type: 'release', lane });
    state = res.state;
    handleEvents(res.events);
    syncDataset();
  }

  function syncLaneDown(lane: number): void {
    const want = keyHeld[lane]! || pointerCount[lane]! > 0;
    if (want === laneDown[lane]) return;
    laneDown[lane] = want;
    if (want) dispatchPress(lane);
    else dispatchRelease(lane);
  }

  function pressFromKey(lane: number): void {
    if (keyHeld[lane]) return;
    keyHeld[lane] = true;
    sfx.unlock();
    setTip('', false);
    syncLaneDown(lane);
  }

  function releaseFromKey(lane: number): void {
    if (!keyHeld[lane]) return;
    keyHeld[lane] = false;
    syncLaneDown(lane);
  }

  function pressFromPointer(lane: number): void {
    pointerCount[lane] = (pointerCount[lane] ?? 0) + 1;
    sfx.unlock();
    setTip('', false);
    syncLaneDown(lane);
  }

  function releaseFromPointer(lane: number): void {
    if ((pointerCount[lane] ?? 0) <= 0) return;
    pointerCount[lane] = Math.max(0, (pointerCount[lane] ?? 0) - 1);
    syncLaneDown(lane);
  }

  function releaseAllInputs(): void {
    pointerLane.clear();
    for (let i = 0; i < TILES_LANES; i += 1) {
      keyHeld[i] = false;
      pointerCount[i] = 0;
      if (laneDown[i]) {
        laneDown[i] = false;
        dispatchRelease(i);
      }
    }
  }

  // ---------- flow ----------

  function commitBest(): void {
    const summary = rhythmTilesSummary(state);
    if (
      !best ||
      summary.score > best.score ||
      (summary.score === best.score && summary.accuracy > best.accuracy)
    ) {
      best = { score: summary.score, accuracy: Math.round(summary.accuracy * 10) / 10, rank: summary.rank };
      store.save(bestSlotFor(config), best);
      isNewBest = true;
    }
  }

  function openModal(): void {
    modalMode = 'done';
    stageEl.dataset.modalOpen = '1';
    dialog.open();
  }

  function showDoneModal(): void {
    if (state.phase !== 'done' || dialog.isOpen) return;
    const summary = rhythmTilesSummary(state);
    const spec = TILES_SONGS[state.song];
    const speed = TILES_SPEEDS[state.speed];
    const modeSpec = TILES_MODES[state.mode];
    const cleared = summary.cleared;
    const badge = summary.allPerfect ? 'ALL PERFECT' : summary.fullCombo ? 'FULL COMBO' : cleared ? 'TRACK COMPLETE' : 'TRACK ENDED';
    setText(modalEyebrow, `${badge}${isNewBest ? ' · NEW BEST' : ''}`);
    setText(modalTitle, cleared ? `${summary.rank} 评价${summary.fullCombo ? ' · 全连' : ''}` : '心用完啦');
    const pct = cleared ? '' : ` · 完成 ${Math.round(rhythmTilesProgress(state) * 100)}%`;
    setText(
      modalText,
      `${spec.name} · ${speed.name} · ${modeSpec.name}${pct}｜准确率 ${summary.accuracy.toFixed(1)}% · 最高连击 ×${summary.maxCombo}｜完美 ${summary.counts.perfect} · 很好 ${summary.counts.good} · 还行 ${summary.counts.ok} · 漏接 ${summary.counts.miss}`,
    );
    setText(modalScore, `${summary.score}`);
    setText(modalBest, best ? `${best.rank} · ${best.score}` : '—');
    setText(modalPrimary, '再来一次');
    setText(modalSecondary, '换下一首');
    openModal();
  }

  function handleEvents(events: readonly TilesEvent[]): void {
    const look = songLook();
    for (const ev of events) {
      if (ev.type === 'tap') {
        const cx = laneCenter(ev.lane);
        const col = GRADE_COLORS[ev.grade];
        laneHitAt[ev.lane] = visualMs;
        addPopup(cx, HIT_Y - 44, TILES_COUNT_LABELS[ev.grade], col, 620, ev.grade === 'perfect' ? 17 : 15);
        addPopup(cx, HIT_Y - 70, `+${ev.points}`, '#f8fafc', 560, 11.5);
        addRing(cx, HIT_Y, col, 10, 40, 280, 3);
        burst(cx, HIT_Y, [col, look.lanes[ev.lane]!, '#ffffff'], ev.grade === 'perfect' ? 10 : 6, 150);
        sfx.play(ev.grade === 'perfect' ? 'tick' : 'click', { semitone: ev.lane * 2 + (ev.grade === 'ok' ? -3 : 0) });
        if (ev.combo > 0 && ev.combo % 10 === 0) {
          sfx.play('combo');
          hapticCue('combo');
          addPopup(W / 2, 212, `${ev.combo} 连击！`, look.accent, 820, 18);
        }
      } else if (ev.type === 'hold-start') {
        const cx = laneCenter(ev.lane);
        const col = GRADE_COLORS[ev.grade];
        laneHitAt[ev.lane] = visualMs;
        addPopup(cx, HIT_Y - 44, `${TILES_COUNT_LABELS[ev.grade]} 长按`, col, 560, 13);
        addRing(cx, HIT_Y, look.lanes[ev.lane]!, 12, 46, 320, 3);
        sfx.play('click', { semitone: ev.lane * 2 + 7 });
      } else if (ev.type === 'hold-end') {
        const cx = laneCenter(ev.lane);
        const col = GRADE_COLORS[ev.grade];
        laneHitAt[ev.lane] = visualMs;
        addPopup(cx, HIT_Y - 44, TILES_COUNT_LABELS[ev.grade], col, 620, 16);
        addPopup(cx, HIT_Y - 70, `+${ev.points}`, '#f8fafc', 560, 11.5);
        addRing(cx, HIT_Y, col, 12, 48, 340, 3);
        burst(cx, HIT_Y, [col, look.lanes[ev.lane]!, '#ffffff'], 12, 170);
        sfx.play('match', { semitone: Math.min(12, ev.lane * 2) });
        hapticCue('tap');
        if (ev.combo > 0 && ev.combo % 10 === 0) {
          sfx.play('combo');
          hapticCue('combo');
        }
      } else if (ev.type === 'miss') {
        const cx = laneCenter(ev.lane);
        laneMissAt[ev.lane] = visualMs;
        addPopup(cx, HIT_Y - 28, '漏接', '#fb7185', 760, 15);
        addRing(cx, HIT_Y, '#fb7185', 8, 34, 260, 2.5);
        shake(3, 170);
        flash('rgba(244,63,94,0.16)', 170);
        sfx.play('miss');
      } else if (ev.type === 'stray') {
        addPopup(laneCenter(ev.lane), HIT_Y + 14, '空拍', '#94a3b8', 460, 11.5);
        sfx.play('bump');
      } else if (ev.type === 'heart') {
        if (ev.hearts <= 0) {
          shake(5, 240);
          flash('rgba(244,63,94,0.24)', 240);
        }
      } else if (ev.type === 'done') {
        const summary = rhythmTilesSummary(state);
        commitBest();
        clearPending();
        setTip('', false);
        const badge = summary.allPerfect ? 'AP' : summary.fullCombo ? 'FC' : '';
        banner = {
          text: summary.cleared ? `${summary.rank}${badge ? ` · ${badge}` : ''}` : 'GAME OVER',
          sub: `${summary.accuracy.toFixed(1)}% · ${summary.score} 分`,
          color: summary.cleared ? '#fde047' : '#fb7185',
          life: 0,
          max: 1250,
        };
        if (summary.cleared) {
          flash('rgba(253,224,71,0.18)', 240);
          sfx.play(summary.allPerfect || isNewBest ? 'record' : 'win');
          hapticCue(summary.allPerfect || isNewBest ? 'record' : 'success');
        } else {
          flash('rgba(244,63,94,0.26)', 280);
          sfx.play('over');
          hapticCue('fail');
        }
        schedule(showDoneModal, 760);
      } else if (ev.type === 'invalid') {
        // ignore malformed commands from the UI layer
      }
    }
    updateHud();
    syncDataset();
  }

  function stopCurrentRun(): void {
    dialog.close();
    modalMode = 'none';
    stageEl.dataset.modalOpen = '0';
    clearPending();
    resetFx();
    resetInputState();
    setTip('轻点上方胶囊可换曲目 · 流速 · 模式', true);
  }

  function newGame(nextConfig?: Partial<ConfigRhythmTiles>): void {
    stopCurrentRun();
    config = normalizeConfigRhythmTiles({ ...config, ...nextConfig });
    state = createStateRhythmTiles(newSeed(), config);
    best = sanitizeBest(store.load<unknown>(bestSlotFor(config), null));
    isNewBest = false;
    lastHud = '';
    prevCombo = 0;
    updatePickLabels();
    sfx.playMusic(TILES_SONGS[state.song].music);
    updateHud(true);
    syncDataset();
    setTip('D F J K 或点击轨道 · 长条按住到末尾', true);
    const spec = TILES_SONGS[state.song];
    const speed = TILES_SPEEDS[state.speed];
    const modeSpec = TILES_MODES[state.mode];
    chrome.toast(`${spec.name} · ${speed.name} · ${modeSpec.name} — ${spec.subtitle}`, 2200);
    draw();
  }

  function cycleValue<T extends string>(list: readonly T[], current: T, dir = 1): T {
    const idx = Math.max(0, list.indexOf(current));
    return list[(idx + dir + list.length) % list.length]!;
  }

  function cycleSong(dir = 1): void {
    const song = cycleValue(SONG_IDS, config.song, dir);
    sfx.play('select');
    newGame({ song });
  }

  function cycleSpeed(): void {
    const speed = cycleValue(SPEED_IDS, config.speed);
    sfx.play('select');
    newGame({ speed });
  }

  function cycleMode(): void {
    const mode = cycleValue(MODE_IDS, config.mode);
    sfx.play('select');
    newGame({ mode });
  }

  // ---------- pointer & keys ----------

  function logicalFromEvent(e: PointerEvent): { x: number; y: number } {
    return view.clientToLogical(e.clientX, e.clientY, stageEl.getBoundingClientRect());
  }

  stageEl.addEventListener('pointerdown', (e) => {
    if (dialog.isOpen || state.phase !== 'playing') return;
    e.preventDefault();
    const p = logicalFromEvent(e);
    const lane = laneAtX(p.x);
    if (lane === null || p.y < LANE_TOP - 20) return;
    pointerLane.set(e.pointerId, lane);
    try {
      stageEl.setPointerCapture(e.pointerId);
    } catch {
      // pointer capture is best-effort (older browsers)
    }
    pressFromPointer(lane);
  });
  const finishPointer = (e: PointerEvent): void => {
    const lane = pointerLane.get(e.pointerId);
    if (lane === undefined) return;
    pointerLane.delete(e.pointerId);
    releaseFromPointer(lane);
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
    const lane = KEY_LANES[k];
    if (lane === undefined) return;
    e.preventDefault();
    if (e.repeat) return;
    pressFromKey(lane);
  });
  window.addEventListener('keyup', (e) => {
    const lane = KEY_LANES[e.key.toLowerCase()];
    if (lane === undefined) return;
    e.preventDefault();
    releaseFromKey(lane);
  });
  const blurHandler = (): void => {
    releaseAllInputs();
  };
  window.addEventListener('blur', blurHandler);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) releaseAllInputs();
  });

  pickSong.addEventListener('click', (e) => {
    e.stopPropagation();
    cycleSong(1);
  });
  pickSpeed.addEventListener('click', (e) => {
    e.stopPropagation();
    cycleSpeed();
  });
  pickMode.addEventListener('click', (e) => {
    e.stopPropagation();
    cycleMode();
  });

  modalPrimary.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  modalSecondary.addEventListener('click', () => {
    sfx.play('click');
    if (modalMode === 'done') cycleSong(1);
    else newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- simulation loop ----------

  function stepSim(dtMs: number): void {
    if (dialog.isOpen) return;
    if (state.phase === 'playing') {
      const res = dispatchRhythmTiles(state, { type: 'tick', ms: dtMs });
      state = res.state;
      handleEvents(res.events);
    }
    stepEffects(dtMs);
    if (state.phase === 'playing') syncDataset();
  }

  // ---------- drawing ----------

  function noteY(atMs: number, nowMs: number, travelMs: number): number {
    const p = noteTravelProgress(atMs, nowMs, travelMs);
    return HIT_Y - p * (HIT_Y - LANE_TOP);
  }

  function chordCounts(): Map<number, number> {
    if (chordNotesRef === state.notes) return chordMap;
    chordNotesRef = state.notes;
    const map = new Map<number, number>();
    for (const n of state.notes) map.set(n.atMs, (map.get(n.atMs) ?? 0) + 1);
    chordMap = map;
    return map;
  }

  function drawBackground(c: CanvasRenderingContext2D, t: number): void {
    const look = songLook();
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, look.bgA);
    g.addColorStop(1, look.bgB);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);

    if (state.song === 'aurora') {
      // drifting aurora ribbons
      const ribbons: Array<[number, string, number, number]> = [
        [118, '#5eead4', 26, 0.00055],
        [172, '#c084fc', 22, -0.00042],
        [226, '#fb7185', 16, 0.00036],
      ];
      c.save();
      for (const [base, color, width, speed] of ribbons) {
        for (let pass = 0; pass < 2; pass += 1) {
          c.beginPath();
          for (let x = -10; x <= W + 10; x += 12) {
            const y =
              base +
              Math.sin(x * 0.018 + t * speed + base * 0.05) * 20 +
              Math.sin(x * 0.041 - t * speed * 0.6) * 7;
            if (x === -10) c.moveTo(x, y);
            else c.lineTo(x, y);
          }
          c.strokeStyle = color;
          c.globalAlpha = pass === 0 ? 0.14 : 0.22;
          c.lineWidth = pass === 0 ? width : 2.2;
          c.lineCap = 'round';
          c.stroke();
        }
      }
      c.restore();
      for (let i = 0; i < 46; i += 1) {
        const x = (i * 83 + 17) % W;
        const y = 20 + ((i * 47) % 380);
        const tw = 0.3 + 0.45 * (0.5 + 0.5 * Math.sin(t * 0.002 + i * 1.9));
        c.fillStyle = `rgba(219,234,254,${tw.toFixed(3)})`;
        c.beginPath();
        c.arc(x, y, i % 6 === 0 ? 1.6 : 1, 0, TAU);
        c.fill();
      }
      // distant pine ridge silhouette
      c.fillStyle = 'rgba(5,10,28,0.5)';
      c.beginPath();
      c.moveTo(0, H);
      c.lineTo(0, 420);
      for (let x = 0; x <= W; x += 24) {
        const h = 10 + 14 * Math.abs(Math.sin(x * 0.09 + 1.3));
        c.lineTo(x + 12, 420 - h);
        c.lineTo(x + 24, 420);
      }
      c.lineTo(W, H);
      c.closePath();
      c.fill();
    } else if (state.song === 'pulse') {
      // retro neon sun
      c.save();
      const sg = c.createLinearGradient(0, 54, 0, 150);
      sg.addColorStop(0, '#fde047');
      sg.addColorStop(0.55, '#fb7185');
      sg.addColorStop(1, '#c026d3');
      c.fillStyle = sg;
      c.beginPath();
      c.arc(280, 100, 46, 0, TAU);
      c.fill();
      c.fillStyle = look.bgA;
      for (let i = 0; i < 5; i += 1) {
        const yy = 106 + i * 9;
        c.fillRect(228, yy, 104, 2 + i * 1.2);
      }
      c.restore();
      // skyline silhouettes
      c.fillStyle = 'rgba(8,4,22,0.62)';
      for (let i = 0; i < 14; i += 1) {
        const bx = i * 28 - 6;
        const bh = 46 + ((i * 37) % 58);
        c.fillRect(bx, H - bh, 22, bh);
      }
      c.fillStyle = 'rgba(250,204,21,0.5)';
      for (let i = 0; i < 26; i += 1) {
        const wx = (i * 53 + 9) % W;
        const wy = 420 + ((i * 29) % 70);
        c.fillRect(wx, wy, 3, 4);
      }
      c.strokeStyle = 'rgba(244,114,182,0.16)';
      c.lineWidth = 1;
      for (let i = 0; i < 6; i += 1) {
        c.beginPath();
        c.moveTo(0, 330 + i * 20);
        c.lineTo(W, 330 + i * 20);
        c.stroke();
      }
    } else {
      // rocket: deep-space streaks, nebula and ringed planet
      const ng = c.createRadialGradient(40, 470, 10, 40, 470, 260);
      ng.addColorStop(0, 'rgba(251,146,60,0.34)');
      ng.addColorStop(0.5, 'rgba(239,68,68,0.12)');
      ng.addColorStop(1, 'rgba(239,68,68,0)');
      c.fillStyle = ng;
      c.fillRect(0, 0, W, H);
      c.save();
      c.strokeStyle = 'rgba(224,242,254,0.5)';
      c.lineCap = 'round';
      for (let i = 0; i < 26; i += 1) {
        const x = (i * 97 + ((t * 0.06 * (1 + (i % 3))) % 120)) % (W + 120) - 60;
        const y = 20 + ((i * 61) % 420);
        const len = 6 + (i % 4) * 5;
        c.globalAlpha = 0.25 + (i % 3) * 0.16;
        c.lineWidth = i % 5 === 0 ? 1.6 : 1;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + len, y + len * 0.6);
        c.stroke();
      }
      c.restore();
      // ringed planet
      c.save();
      c.translate(296, 92);
      const pg = c.createRadialGradient(-10, -10, 4, 0, 0, 30);
      pg.addColorStop(0, '#fdba74');
      pg.addColorStop(0.6, '#f97316');
      pg.addColorStop(1, '#7c2d12');
      c.fillStyle = pg;
      c.beginPath();
      c.arc(0, 0, 28, 0, TAU);
      c.fill();
      c.strokeStyle = 'rgba(254,240,138,0.6)';
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(0, 0, 44, 12, -0.32, 0, TAU);
      c.stroke();
      c.restore();
    }
  }

  function drawLanes(c: CanvasRenderingContext2D, t: number): void {
    const look = songLook();
    c.save();
    rr(c, 18, 60, W - 36, H - 66, 20);
    c.fillStyle = 'rgba(4,7,18,0.56)';
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.09)';
    c.lineWidth = 1;
    c.stroke();

    // lane columns
    for (let i = 0; i < TILES_LANES; i += 1) {
      const x = LANE_X0 + i * LANE_W;
      c.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.028)' : 'rgba(255,255,255,0.012)';
      c.fillRect(x, LANE_TOP, LANE_W, H - LANE_TOP - 6);
      if (i > 0) {
        c.strokeStyle = 'rgba(255,255,255,0.075)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x + 0.5, LANE_TOP);
        c.lineTo(x + 0.5, H - 6);
        c.stroke();
      }
    }

    // beat grid aligned to chart origin (900ms lead-in + 600ms) and BPM
    const beatMs = 60000 / TILES_SONGS[state.song].bpm;
    const span = HIT_Y - LANE_TOP;
    const kMin = Math.max(0, Math.floor((state.timeMs - 220 - ORIGIN_MS) / beatMs));
    const kMax = Math.ceil((state.timeMs + state.travelMs - ORIGIN_MS) / beatMs) + 1;
    for (let k = kMin; k <= kMax; k += 1) {
      const tb = ORIGIN_MS + k * beatMs;
      const p = (state.timeMs - tb + state.travelMs) / state.travelMs;
      const y = HIT_Y - p * span;
      if (y < LANE_TOP - 2 || y > HIT_Y + 8) continue;
      const strong = k % 4 === 0;
      c.strokeStyle = strong ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)';
      c.lineWidth = strong ? 1.6 : 1;
      c.beginPath();
      c.moveTo(LANE_X0, y);
      c.lineTo(LANE_X0 + LANES_W, y);
      c.stroke();
    }

    // hit zone glow
    const hz = c.createLinearGradient(0, HIT_Y - 78, 0, HIT_Y + 12);
    hz.addColorStop(0, 'rgba(255,255,255,0)');
    hz.addColorStop(1, hexAlpha(look.accent, 0.16));
    c.fillStyle = hz;
    c.fillRect(LANE_X0, HIT_Y - 78, LANES_W, 90);

    // combo watermark behind notes
    if (state.combo >= 5 && state.phase === 'playing') {
      c.save();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.globalAlpha = 0.16;
      c.fillStyle = '#ffffff';
      c.font = `900 64px ${FONT}`;
      c.fillText(`${state.combo}`, W / 2, 236);
      c.font = `800 13px ${FONT}`;
      c.fillText('C O M B O', W / 2, 272);
      c.restore();
    }

    // judgement line + receptors
    c.save();
    c.shadowColor = look.accent;
    c.shadowBlur = 14;
    c.fillStyle = look.accent;
    rr(c, LANE_X0 - 2, HIT_Y - 2, LANES_W + 4, 4, 2);
    c.fill();
    c.restore();

    for (let i = 0; i < TILES_LANES; i += 1) {
      const cx = laneCenter(i);
      const lc = look.lanes[i]!;
      const sinceHit = t - laneHitAt[i]!;
      const sinceMiss = t - laneMissAt[i]!;
      c.save();
      rr(c, cx - 21, HIT_Y - 15, 42, 30, 9);
      c.fillStyle = laneDown[i] ? hexAlpha(lc, 0.34) : 'rgba(255,255,255,0.04)';
      c.fill();
      c.strokeStyle = sinceMiss >= 0 && sinceMiss < 220 ? '#fb7185' : hexAlpha(lc, laneDown[i] ? 0.95 : 0.6);
      c.lineWidth = laneDown[i] ? 2.4 : 1.8;
      if (sinceHit >= 0 && sinceHit < 180) {
        c.shadowColor = lc;
        c.shadowBlur = 16 * (1 - sinceHit / 180);
      }
      c.stroke();
      c.restore();
      if (sinceHit >= 0 && sinceHit < 200) {
        const k = sinceHit / 200;
        c.save();
        c.globalAlpha = 1 - k;
        c.strokeStyle = lc;
        c.lineWidth = 2;
        rr(c, cx - 21 - k * 10, HIT_Y - 15 - k * 8, 42 + k * 20, 30 + k * 16, 12);
        c.stroke();
        c.restore();
      }
      // receptor arrow
      c.save();
      c.font = `700 18px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = hexAlpha(lc, laneDown[i] ? 0.95 : 0.45);
      c.fillText(LANE_GLYPHS[i]!, cx, HIT_Y + 1);
      c.restore();
    }

    // countdown before the first note arrives
    const first = state.notes[0];
    if (state.phase === 'playing' && first && state.timeMs < first.atMs - 40) {
      const remain = first.atMs - state.timeMs;
      const n = Math.max(1, Math.ceil(remain / beatMs));
      const beatPhase = 1 - ((remain % beatMs) / beatMs);
      const pop = 0.86 + 0.14 * Math.sin(clamp(beatPhase, 0, 1) * Math.PI);
      c.save();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.globalAlpha = 0.82;
      c.translate(W / 2, 240);
      c.scale(pop, pop);
      c.font = `900 72px ${FONT}`;
      c.fillStyle = '#ffffff';
      c.fillText(`${n}`, 0, 0);
      c.font = `700 12px ${FONT}`;
      c.globalAlpha = 0.75;
      c.fillStyle = look.accent;
      c.fillText('D  F  J  K  ·  接住下落的音符', 0, 54);
      c.restore();
    }
    c.restore();
  }

  function hexAlpha(hex: string, alpha: number): string {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map((ch) => ch + ch).join('') : h;
    const num = Number.parseInt(full, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function drawTile(c: CanvasRenderingContext2D, cx: number, cy: number, lane: number, chord: boolean, alpha = 1, scale = 1): void {
    const look = songLook();
    const color = look.lanes[lane]!;
    const w = (LANE_W - 16) * scale;
    const h = 23 * scale;
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = 'rgba(0,0,0,0.28)';
    rr(c, cx - w / 2 + 1.5, cy - h / 2 + 3, w, h, 8);
    c.fill();
    const g = c.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.28, color);
    g.addColorStop(1, color);
    rr(c, cx - w / 2, cy - h / 2, w, h, 8);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = chord ? '#fef08a' : 'rgba(255,255,255,0.78)';
    c.lineWidth = chord ? 2.4 : 1.6;
    c.stroke();
    // inner shade
    c.fillStyle = 'rgba(7,16,33,0.16)';
    rr(c, cx - w / 2 + 4, cy + h / 2 - 8, w - 8, 4, 2);
    c.fill();
    c.fillStyle = TILE_TEXT;
    c.font = `900 ${Math.round(15 * scale)}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(LANE_GLYPHS[lane]!, cx, cy + 1);
    if (chord) {
      c.fillStyle = '#fef08a';
      c.beginPath();
      c.arc(cx + w / 2 - 8, cy - h / 2 + 8, 3, 0, TAU);
      c.fill();
    }
    c.restore();
  }

  function drawHoldBody(
    c: CanvasRenderingContext2D,
    cx: number,
    yTop: number,
    yBottom: number,
    lane: number,
    active: boolean,
    alpha = 1,
  ): void {
    const look = songLook();
    const color = look.lanes[lane]!;
    const w = 36;
    if (yBottom <= yTop + 3) return;
    c.save();
    c.globalAlpha = alpha;
    const g = c.createLinearGradient(0, yTop, 0, yBottom);
    g.addColorStop(0, hexAlpha(color, active ? 0.6 : 0.32));
    g.addColorStop(1, hexAlpha(color, active ? 0.92 : 0.68));
    rr(c, cx - w / 2, yTop, w, yBottom - yTop, 14);
    c.fillStyle = g;
    if (active) {
      c.shadowColor = color;
      c.shadowBlur = 14;
    }
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = hexAlpha(color, 0.9);
    c.lineWidth = 1.6;
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.5)';
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.setLineDash([6, 7]);
    c.beginPath();
    c.moveTo(cx, yTop + 12);
    c.lineTo(cx, yBottom - 10);
    c.stroke();
    c.setLineDash([]);
    c.restore();
  }

  function drawNotes(c: CanvasRenderingContext2D): void {
    const t = state.timeMs;
    const travel = state.travelMs;
    const look = songLook();
    const chords = chordCounts();
    const viewNotes = notesInView(state.notes, t, travel, 150) as TilesNote[];
    const visible = viewNotes.filter((n) => n.status === 'pending' || n.status === 'holding');
    // draw hold ribbons first so note heads sit above them
    for (const n of visible) {
      if (n.kind !== 'hold') continue;
      const cx = laneCenter(n.lane);
      const yHead = noteY(n.atMs, t, travel);
      const yTail = noteY(n.atMs + n.durationMs, t, travel);
      if (n.status === 'holding') {
        const top = Math.max(LANE_TOP - 8, yTail);
        const bottom = Math.min(HIT_Y + 6, HIT_Y);
        if (bottom > top + 2) drawHoldBody(c, cx, top, bottom, n.lane, true);
      } else {
        const top = Math.max(LANE_TOP - 8, yTail);
        const bottom = Math.min(HIT_Y + 12, yHead);
        if (bottom > top + 2) drawHoldBody(c, cx, top, bottom, n.lane, false);
        // tail cap
        if (yTail > LANE_TOP - 4 && yTail < HIT_Y) {
          c.save();
          c.globalAlpha = 0.9;
          c.fillStyle = look.lanes[n.lane]!;
          rr(c, cx - 16, yTail - 3, 32, 7, 3.5);
          c.fill();
          c.strokeStyle = 'rgba(255,255,255,0.7)';
          c.lineWidth = 1.2;
          c.stroke();
          c.restore();
        }
      }
    }
    // then heads / tap notes, closest to the line drawn last
    const sorted = [...visible].sort((a, b) => a.atMs - b.atMs);
    for (const n of sorted) {
      const cx = laneCenter(n.lane);
      const chord = (chords.get(n.atMs) ?? 0) > 1;
      if (n.kind === 'hold') {
        if (n.status === 'holding') {
          // active hold head at the judgement line, gently pulsing
          const pulse = 1 + 0.04 * Math.sin((state.timeMs + n.id * 40) * 0.02);
          drawTile(c, cx, HIT_Y, n.lane, chord, 1, pulse);
        } else {
          const yHead = noteY(n.atMs, t, travel);
          if (yHead > LANE_TOP - 26 && yHead < HIT_Y + 26) {
            drawTile(c, cx, clamp(yHead, LANE_TOP - 12, HIT_Y + 18), n.lane, chord, 1, 1);
          }
        }
      } else {
        const y = noteY(n.atMs, t, travel);
        if (y > LANE_TOP - 26 && y < HIT_Y + 26) {
          drawTile(c, cx, clamp(y, LANE_TOP - 12, HIT_Y + 18), n.lane, chord, 1, 1);
        }
      }
    }
  }

  function drawPads(c: CanvasRenderingContext2D, t: number): void {
    const look = songLook();
    for (let i = 0; i < TILES_LANES; i += 1) {
      const cx = laneCenter(i);
      const lc = look.lanes[i]!;
      const down = laneDown[i]!;
      const w = LANE_W - 14;
      const x = cx - w / 2;
      const pressAge = Math.max(0, t - laneHitAt[i]!);
      const bump = down && pressAge < 120 ? 1 - (pressAge / 120) * 0.05 : 1;
      c.save();
      c.translate(cx, PAD_TOP + PAD_H / 2);
      c.scale(bump, bump);
      c.translate(-cx, -(PAD_TOP + PAD_H / 2));
      c.fillStyle = 'rgba(0,0,0,0.3)';
      rr(c, x + 1, PAD_TOP + 3, w, PAD_H, 12);
      c.fill();
      const g = c.createLinearGradient(0, PAD_TOP, 0, PAD_TOP + PAD_H);
      if (down) {
        g.addColorStop(0, hexAlpha(lc, 0.95));
        g.addColorStop(1, hexAlpha(lc, 0.62));
      } else {
        g.addColorStop(0, 'rgba(255,255,255,0.14)');
        g.addColorStop(1, 'rgba(255,255,255,0.05)');
      }
      rr(c, x, PAD_TOP, w, PAD_H, 12);
      c.fillStyle = g;
      if (down) {
        c.shadowColor = lc;
        c.shadowBlur = 16;
      }
      c.fill();
      c.shadowBlur = 0;
      c.strokeStyle = down ? '#ffffff' : hexAlpha(lc, 0.42);
      c.lineWidth = down ? 1.8 : 1.3;
      c.stroke();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = down ? TILE_TEXT : 'rgba(241,245,249,0.92)';
      c.font = `800 16px ${FONT}`;
      c.fillText(LANE_GLYPHS[i]!, cx, PAD_TOP + 15);
      c.font = `800 9.5px ${FONT}`;
      c.globalAlpha = down ? 0.86 : 0.62;
      c.fillText(TILES_LANE_LABELS[i]!, cx, PAD_TOP + 31);
      c.restore();
    }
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
      c.globalAlpha = 1 - k * k;
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.fillStyle = p.color;
      if (p.round) {
        c.beginPath();
        c.arc(0, 0, p.size * 0.55, 0, TAU);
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
      c.globalAlpha = k < 0.12 ? k / 0.12 : 1 - Math.pow(Math.max(0, (k - 0.55) / 0.45), 2);
      c.font = `800 ${p.size}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 4;
      c.strokeStyle = 'rgba(4,8,20,0.72)';
      c.strokeText(p.text, p.x, p.y);
      c.fillStyle = p.color;
      c.fillText(p.text, p.x, p.y);
      c.restore();
    }
  }

  function drawBanner(c: CanvasRenderingContext2D): void {
    if (!banner) return;
    const k = clamp(banner.life / banner.max, 0, 1);
    const pop = k < 0.16 ? 0.7 + (k / 0.16) * 0.3 : 1;
    c.save();
    c.globalAlpha = k > 0.74 ? 1 - (k - 0.74) / 0.26 : 1;
    c.translate(W / 2, 226);
    c.scale(pop, pop);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `900 40px ${FONT}`;
    c.lineWidth = 8;
    c.strokeStyle = 'rgba(4,8,20,0.72)';
    c.strokeText(banner.text, 0, 0);
    c.fillStyle = banner.color;
    c.fillText(banner.text, 0, 0);
    if (banner.sub) {
      c.font = `700 13px ${FONT}`;
      c.lineWidth = 5;
      c.strokeStyle = 'rgba(4,8,20,0.68)';
      c.strokeText(banner.sub, 0, 32);
      c.fillStyle = '#f8fafc';
      c.fillText(banner.sub, 0, 32);
    }
    c.restore();
  }

  function drawPill(c: CanvasRenderingContext2D, x: number, y: number, text: string, align: 'left' | 'right', h = 22): void {
    c.save();
    c.font = `700 10.5px ${FONT}`;
    const tw = c.measureText(text).width;
    const w = tw + 18;
    const left = align === 'left' ? x : x - w;
    c.fillStyle = 'rgba(4,8,20,0.66)';
    rr(c, left, y, w, h, h / 2);
    c.fill();
    c.fillStyle = 'rgba(248,250,252,0.92)';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(text, left + 9, y + h / 2 + 0.5);
    c.restore();
  }

  function drawHud(c: CanvasRenderingContext2D): void {
    const look = songLook();
    const spec = TILES_SONGS[state.song];
    const progress = rhythmTilesProgress(state);
    drawPill(c, 20, 9, `${spec.name} · ${spec.bpm} BPM`, 'left');
    drawPill(c, W - 20, 9, `进度 ${Math.round(progress * 100)}%`, 'right');
    // progress bar
    const bx = 24;
    const by = 38;
    const bw = LANES_W;
    c.save();
    c.fillStyle = 'rgba(255,255,255,0.14)';
    rr(c, bx, by, bw, 4, 2);
    c.fill();
    if (progress > 0) {
      const fg = c.createLinearGradient(bx, 0, bx + bw, 0);
      fg.addColorStop(0, look.accent);
      fg.addColorStop(1, look.accent2);
      rr(c, bx, by, Math.max(4, bw * progress), 4, 2);
      c.fillStyle = fg;
      c.fill();
    }
    c.restore();
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    const look = songLook();
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = look.bgA;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.restore();

    const t = visualMs;
    let sx = 0;
    let sy = 0;
    if (shakeMs > 0 && shakeMax > 0) {
      const k = shakeMs / shakeMax;
      sx = Math.sin(t * 0.24 + 0.8) * shakeAmp * k;
      sy = Math.cos(t * 0.33) * shakeAmp * k * 0.8;
    }

    c.save();
    c.translate(sx, sy);
    drawBackground(c, t);
    drawLanes(c, t);
    drawNotes(c);
    drawPads(c, t);
    drawEffects(c);
    drawBanner(c);
    drawHud(c);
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
      onError: (error) => console.error('[rhythm-tiles] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  view.observe(stageEl, onViewportChange);
  updatePickLabels();
  newGame();
  loop.start();
  bindVisibilityPause(loop);
}