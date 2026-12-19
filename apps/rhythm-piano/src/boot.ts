import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { VirtualStage } from '@games/render/virtual-stage';
import {
  clamp,
  laneFromKey,
  laneFromX,
  scaleSemitone,
  semitoneFreq,
  PENTATONIC_MAJOR,
} from '@games/timing';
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
  KEYS_GRADE_LABEL,
  KEYS_LANES,
  KEYS_SPEED_LABEL,
  KEYS_TRACKS,
  createStateKeys,
  dispatchKeys,
  keysAccuracy,
  keysMultiplier,
  normalizeConfigKeys,
  tickKeys,
  type KeysConfig,
  type KeysEvent,
  type KeysGrade,
  type KeysNote,
  type KeysSpeed,
  type KeysTrackId,
  type StateKeys,
} from '@games/kernel-keys';

export interface GameKeysOptions {
  track?: KeysTrackId;
  speed?: KeysSpeed;
}

export interface BootKeysConfig {
  brand: BrandConfig;
  game?: GameKeysOptions;
}

const META_W = 360;
const META_H = 520;
const PANEL_X = 22;
const PANEL_W = 316;
const PANEL_TOP = 48;
const PANEL_BOTTOM = 468;
const LANE_W = PANEL_W / KEYS_LANES;
const JUDGE_Y = 430;
const NOTE_TRAVEL_MS = 1400;
const OVER_MODAL_DELAY_MS = 650;
const LANE_COLORS = ['#38bdf8', '#a78bfa', '#fb7185', '#fbbf24'] as const;
const LANE_DARK = ['#075985', '#4c1d95', '#881337', '#92400e'] as const;
const LANE_KEYS = ['A', 'S', 'D', 'F'] as const;
const GRADE_COLOR: Record<KeysGrade, string> = {
  perfect: '#fde047',
  good: '#7dd3fc',
  ok: '#e2e8f0',
  miss: '#fca5a5',
};
const STARS = Array.from({ length: 30 }, (_, i) => ({
  x: (i * 137 + 53) % META_W,
  y: (i * 89 + 17) % 430,
  r: 0.7 + ((i * 31) % 10) / 10 * 1.1,
  p: i * 1.7,
}));

interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
  small?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

function laneCenter(lane: number): number {
  return PANEL_X + LANE_W * (lane + 0.5);
}

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + k, y);
  c.arcTo(x + w, y, x + w, y + h, k);
  c.arcTo(x + w, y + h, x, y + h, k);
  c.arcTo(x, y + h, x, y, k);
  c.arcTo(x, y, x + w, y, k);
  c.closePath();
}

export function bootKeys({ brand, game }: BootKeysConfig): void {
  const cfg: KeysConfig = normalizeConfigKeys(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'pulse' });
  const bestSlot = `keys:best:${cfg.track}:${cfg.speed}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;
  let bestAtStart = best;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#aim-tip');
  const scoreEl = $('#score');
  const comboEl = $('#combo');
  const accuracyEl = $('#accuracy');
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
    logicalWidth: META_W,
    logicalHeight: META_H,
    mode: 'contain',
    safeInset: { top: 6, right: 6, bottom: 6, left: 6 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';

  let state: StateKeys = createStateKeys(newSeed(), cfg);
  let visualMs = 0;
  let endTimer: number | undefined;
  let roundToken = 0;
  let roundEnded = false;
  let lastHud = '';
  let lastTip = '';
  let shake = 0;
  const laneFlash = [0, 0, 0, 0];
  const popups: Popup[] = [];
  const particles: Particle[] = [];

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
      onTheme: () => draw(),
    },
  });

  function tipTextFor(): string {
    if (state.status === 'ready') return '点按舞台或按空格开始';
    if (state.status === 'over') return '曲终，稍候结算…';
    if (state.timeMs < 1200) return '准备好了，音符马上落下';
    if (state.combo >= 10) return `连击 x${state.combo}，倍率 x${keysMultiplier(state.combo)}`;
    return '音符落到判定线时敲下 A S D F';
  }

  function nextUnjudged(): KeysNote | null {
    for (const note of state.notes) {
      if (!note.judged) return note;
    }
    return null;
  }

  function accuracyPercent(): number {
    const total = state.counts.perfect + state.counts.good + state.counts.ok + state.counts.miss;
    if (total <= 0) return 100;
    return Math.round(keysAccuracy(state.counts) * 100);
  }

  function updateHud(): void {
    const acc = accuracyPercent();
    const sig = `${state.score}|${state.combo}|${state.resolved}|${acc}|${best}`;
    if (sig !== lastHud) {
      lastHud = sig;
      setText(scoreEl, String(state.score));
      setText(comboEl, `x${state.combo}`);
      setText(accuracyEl, `${acc}%`);
    }
    setText(bestEl, String(best));
    const tip = tipTextFor();
    if (tip !== lastTip) {
      lastTip = tip;
      setText(tipEl, tip);
    }
    const next = nextUnjudged();
    stageEl.dataset.status = state.status;
    stageEl.dataset.track = state.track;
    stageEl.dataset.speed = state.speed;
    stageEl.dataset.timeMs = String(Math.round(state.timeMs));
    stageEl.dataset.endMs = String(Math.round(state.endMs));
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.combo = String(state.combo);
    stageEl.dataset.maxCombo = String(state.maxCombo);
    stageEl.dataset.multiplier = String(keysMultiplier(state.combo));
    stageEl.dataset.resolved = String(state.resolved);
    stageEl.dataset.totalNotes = String(state.totalNotes);
    stageEl.dataset.perfect = String(state.counts.perfect);
    stageEl.dataset.good = String(state.counts.good);
    stageEl.dataset.ok = String(state.counts.ok);
    stageEl.dataset.miss = String(state.counts.miss);
    stageEl.dataset.accuracy = String(acc);
    stageEl.dataset.lastGrade = state.lastGrade ?? '';
    stageEl.dataset.lastOffset = String(Math.round(state.lastOffsetMs));
    stageEl.dataset.nextLane = next ? String(next.lane) : '-1';
    stageEl.dataset.nextTime = next ? String(Math.round(next.timeMs - state.timeMs)) : '';
    stageEl.dataset.best = String(best);
  }

  function recordBest(): void {
    if (state.score > best) {
      best = state.score;
      store.save(bestSlot, best);
    }
  }

  function burst(lane: number, grade: KeysGrade): void {
    const cx = laneCenter(lane);
    const color = LANE_COLORS[lane] ?? '#ffffff';
    const count = grade === 'perfect' ? 9 : grade === 'good' ? 6 : grade === 'ok' ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const a = Math.PI + (Math.PI * (i + 0.5)) / count + (Math.random() - 0.5) * 0.3;
      const sp = 70 + Math.random() * 110;
      particles.push({
        x: cx + (Math.random() - 0.5) * 26,
        y: JUDGE_Y,
        vx: Math.cos(a) * sp * 0.9,
        vy: Math.sin(a) * sp,
        life: 0,
        max: 320 + Math.random() * 220,
        color: grade === 'miss' ? '#f87171' : color,
        size: grade === 'perfect' ? 3.2 : 2.4,
      });
    }
  }

  function pushPopup(lane: number, text: string, color: string, max = 620, small = false): void {
    let y = JUDGE_Y - 56;
    for (const p of popups) {
      if (Math.abs(p.x - clamp(laneCenter(lane), 44, META_W - 44)) < 2 && p.max <= 640) y -= 15;
    }
    popups.push({ x: clamp(laneCenter(lane), 44, META_W - 44), y: clamp(y, 86, JUDGE_Y - 30), text, life: 0, max, color, small });
  }

  // ---------- events / flow ----------

  function handleOver(ev: Extract<KeysEvent, { type: 'over' }>): void {
    if (roundEnded) return;
    roundEnded = true;
    recordBest();
    const record = state.score > bestAtStart && state.score > 0;
    const acc = Math.round(ev.accuracy * 100);
    sfx.play('win', { delay: 0.08 });
    if (record) sfx.play('record', { delay: 0.42 });
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      const meta = KEYS_TRACKS[state.track];
      setText(modalEyebrow, 'STAGE CLEAR');
      setText(modalTitle, record ? '新纪录！' : '曲终！');
      setText(
        modalText,
        `${meta.name} · ${KEYS_SPEED_LABEL[state.speed]} · 完美 ${ev.counts.perfect} / 不错 ${ev.counts.good} / 还行 ${ev.counts.ok} / 漏拍 ${ev.counts.miss} · 最大连击 x${ev.maxCombo} · 准确率 ${acc}%${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(ev.score));
      setText(modalBest, String(best));
      dialog.open();
    }, OVER_MODAL_DELAY_MS);
  }

  function handleEvents(events: KeysEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'start') {
        sfx.unlock();
        sfx.play('select');
        hapticCue('tap');
        chrome.toast('曲目开始！跟着节拍敲下 A S D F', 1500);
      } else if (ev.type === 'hit') {
        laneFlash[ev.lane] = 1;
        burst(ev.lane, ev.grade);
        pushPopup(ev.lane, `${KEYS_GRADE_LABEL[ev.grade]} +${ev.points}`, GRADE_COLOR[ev.grade]);
        pulseClass(scoreEl, 'is-bumped');
        pulseClass(comboEl, 'is-bumped');
        // Original procedural pentatonic tone — one scale degree per lane.
        const freq = semitoneFreq(scaleSemitone(5 + ev.lane, PENTATONIC_MAJOR));
        sfx.playTone(freq, 300, {
          type: ev.lane === 0 || ev.lane === 3 ? 'sine' : 'triangle',
          gain: 0.085,
        });
        if (ev.grade === 'perfect') {
          sfx.playTone(freq * 2, 180, { type: 'sine', gain: 0.026 });
        }
        if (ev.combo >= 10 && ev.combo % 10 === 0) {
          sfx.play('combo');
          hapticCue('combo');
          chrome.toast(`连击 x${ev.combo}！得分倍率 x${ev.multiplier}`, 950);
        } else {
          hapticCue('tap');
        }
      } else if (ev.type === 'miss') {
        laneFlash[ev.lane] = Math.min(laneFlash[ev.lane] ?? 0, 0.01);
        pushPopup(ev.lane, ev.stray ? '空拍' : '漏拍', GRADE_COLOR.miss, ev.stray ? 520 : 620, ev.stray);
        burst(ev.lane, 'miss');
        shake = Math.max(shake, ev.stray ? 4 : 2.4);
        sfx.play('miss');
        if (ev.stray) hapticCue('warning');
      } else if (ev.type === 'over') {
        handleOver(ev);
      }
    }
    updateHud();
  }

  function startGame(): void {
    if (state.status !== 'ready' || dialog.isOpen) return;
    sfx.unlock();
    const res = dispatchKeys(state, { type: 'start' });
    state = res.state;
    handleEvents(res.events);
  }

  function pressLane(lane: number): void {
    if (dialog.isOpen) return;
    if (state.status === 'ready') {
      startGame();
      return;
    }
    if (state.status !== 'playing') return;
    if (lane < 0 || lane >= KEYS_LANES) return;
    laneFlash[lane] = Math.max(laneFlash[lane] ?? 0, 0.55);
    const res = dispatchKeys(state, { type: 'hit', lane });
    state = res.state;
    handleEvents(res.events);
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    popups.length = 0;
    particles.length = 0;
    for (let i = 0; i < KEYS_LANES; i++) laneFlash[i] = 0;
    shake = 0;
    bestAtStart = best;
    state = createStateKeys(newSeed(), cfg);
    lastHud = '';
    lastTip = '';
    updateHud();
    draw();
    chrome.toast(`${KEYS_TRACKS[cfg.track].name} · ${KEYS_SPEED_LABEL[cfg.speed]}`, 1500);
  }

  function stepSim(dtMs: number): void {
    visualMs += dtMs;
    shake = Math.max(0, shake - dtMs / 30);
    for (let i = 0; i < KEYS_LANES; i++) {
      const f = laneFlash[i] ?? 0;
      laneFlash[i] = Math.max(0, f - dtMs / 220);
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i] as Popup;
      p.life += dtMs;
      if (p.life >= p.max) popups.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i] as Particle;
      p.life += dtMs;
      if (p.life >= p.max) {
        particles.splice(i, 1);
        continue;
      }
      p.x += (p.vx * dtMs) / 1000;
      p.y += (p.vy * dtMs) / 1000;
      p.vy += (300 * dtMs) / 1000;
    }
    if (state.status === 'playing') {
      const step = tickKeys(state, dtMs);
      state = step.state;
      if (step.events.length) handleEvents(step.events);
    }
    updateHud();
  }

  // ---------- drawing ----------

  function drawBackdrop(c: CanvasRenderingContext2D): void {
    rr(c, 0, 0, META_W, META_H, 22);
    const g = c.createLinearGradient(0, 0, 0, META_H);
    g.addColorStop(0, '#070b18');
    g.addColorStop(0.55, '#111a33');
    g.addColorStop(1, '#0a0f1f');
    c.fillStyle = g;
    c.fill();

    // Stage glow behind lanes.
    const glow = c.createRadialGradient(META_W / 2, 250, 40, META_W / 2, 250, 260);
    glow.addColorStop(0, 'rgba(99,102,241,0.16)');
    glow.addColorStop(0.6, 'rgba(56,189,248,0.06)');
    glow.addColorStop(1, 'rgba(56,189,248,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, META_W, META_H);

    // Twinkling star field.
    for (let i = 0; i < STARS.length; i++) {
      const s = STARS[i] as (typeof STARS)[number];
      const a = 0.18 + 0.3 * (0.5 + 0.5 * Math.sin(visualMs / 760 + s.p));
      c.beginPath();
      c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      c.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
      c.fill();
    }
  }

  function drawLanes(c: CanvasRenderingContext2D): void {
    // Outer panel.
    rr(c, PANEL_X, PANEL_TOP, PANEL_W, PANEL_BOTTOM - PANEL_TOP, 20);
    c.fillStyle = 'rgba(6,10,24,0.6)';
    c.fill();
    c.save();
    rr(c, PANEL_X, PANEL_TOP, PANEL_W, PANEL_BOTTOM - PANEL_TOP, 20);
    c.clip();

    // Lane tints.
    for (let i = 0; i < KEYS_LANES; i++) {
      const lx = PANEL_X + LANE_W * i;
      const lg = c.createLinearGradient(0, PANEL_TOP, 0, PANEL_BOTTOM);
      lg.addColorStop(0, 'rgba(255,255,255,0.02)');
      lg.addColorStop(0.55, `${LANE_COLORS[i] as string}14`);
      lg.addColorStop(1, `${LANE_COLORS[i] as string}30`);
      c.fillStyle = lg;
      c.fillRect(lx, PANEL_TOP, LANE_W, PANEL_BOTTOM - PANEL_TOP);
    }
    // Lane separator lines.
    c.strokeStyle = 'rgba(255,255,255,0.07)';
    c.lineWidth = 1;
    for (let i = 1; i < KEYS_LANES; i++) {
      const lx = PANEL_X + LANE_W * i;
      c.beginPath();
      c.moveTo(lx, PANEL_TOP + 8);
      c.lineTo(lx, PANEL_BOTTOM - 8);
      c.stroke();
    }

    // Combo watermark behind notes.
    if (state.status === 'playing' && state.combo >= 5) {
      c.save();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.globalAlpha = 0.11;
      c.font = '900 76px system-ui, sans-serif';
      c.fillStyle = '#ffffff';
      c.fillText(String(state.combo), META_W / 2, 250);
      c.restore();
      if (keysMultiplier(state.combo) > 1) {
        c.save();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '800 13px system-ui, sans-serif';
        c.fillStyle = '#fde047';
        c.fillText(`得分倍率 x${keysMultiplier(state.combo)}`, META_W / 2, PANEL_TOP + 22);
        c.restore();
      }
    }

    // Judge line.
    c.strokeStyle = 'rgba(255,255,255,0.38)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(PANEL_X, JUDGE_Y);
    c.lineTo(PANEL_X + PANEL_W, JUDGE_Y);
    c.stroke();

    // Falling notes.
    if (state.status === 'playing' || state.status === 'ready') {
      for (const note of state.notes) {
        if (note.judged) continue;
        const dy = note.timeMs - state.timeMs;
        if (dy > NOTE_TRAVEL_MS + 50) continue;
        if (dy < -220) continue;
        const y = JUDGE_Y - (dy / NOTE_TRAVEL_MS) * (JUDGE_Y - PANEL_TOP);
        if (y < PANEL_TOP - 16 || y > PANEL_BOTTOM + 12) continue;
        const fadeIn = clamp((y - (PANEL_TOP - 12)) / 42, 0, 1);
        const cx = laneCenter(note.lane);
        const w = LANE_W - 22;
        c.save();
        c.globalAlpha = fadeIn;
        const ng = c.createLinearGradient(0, y - 11, 0, y + 11);
        ng.addColorStop(0, LANE_COLORS[note.lane] ?? '#ffffff');
        ng.addColorStop(1, LANE_DARK[note.lane] ?? '#1e293b');
        rr(c, cx - w / 2, y - 11, w, 22, 10);
        c.fillStyle = ng;
        c.fill();
        c.lineWidth = 1.4;
        c.strokeStyle = 'rgba(255,255,255,0.55)';
        c.stroke();
        rr(c, cx - w / 2 + 6, y - 8, w - 12, 4, 2);
        c.fillStyle = 'rgba(255,255,255,0.45)';
        c.fill();
        c.restore();
      }
    }

    // Hit pads + keycaps.
    for (let i = 0; i < KEYS_LANES; i++) {
      const cx = laneCenter(i);
      const fl = laneFlash[i] ?? 0;
      const color = LANE_COLORS[i] as string;
      if (fl > 0.02) {
        const padGlow = c.createRadialGradient(cx, JUDGE_Y, 6, cx, JUDGE_Y, 62);
        padGlow.addColorStop(0, `${color}aa`);
        padGlow.addColorStop(0.5, `${color}44`);
        padGlow.addColorStop(1, `${color}00`);
        c.globalAlpha = clamp(fl, 0, 1);
        c.fillStyle = padGlow;
        c.fillRect(cx - 64, JUDGE_Y - 64, 128, 128);
        c.globalAlpha = 1;
      }
      rr(c, cx - 27, JUDGE_Y - 13, 54, 26, 12);
      c.fillStyle = fl > 0.02 ? `${color}${Math.round(60 + clamp(fl, 0, 1) * 130).toString(16).padStart(2, '0')}` : 'rgba(255,255,255,0.06)';
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = color;
      c.globalAlpha = 0.45 + clamp(fl, 0, 1) * 0.55;
      c.stroke();
      c.globalAlpha = 1;

      // Keycap.
      rr(c, cx - 13, JUDGE_Y + 19, 26, 21, 6);
      c.fillStyle = fl > 0.02 ? `${color}cc` : 'rgba(255,255,255,0.1)';
      c.fill();
      c.lineWidth = 1;
      c.strokeStyle = 'rgba(255,255,255,0.22)';
      c.stroke();
      c.font = '800 11px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = fl > 0.02 ? '#0b1020' : 'rgba(255,255,255,0.82)';
      c.fillText(LANE_KEYS[i] as string, cx, JUDGE_Y + 29.5);
    }

    // Particles.
    for (const p of particles) {
      const k = p.life / p.max;
      c.globalAlpha = Math.max(0, 1 - k * k);
      c.beginPath();
      c.arc(p.x, p.y, p.size * (1 - k * 0.4), 0, Math.PI * 2);
      c.fillStyle = p.color;
      c.fill();
    }
    c.globalAlpha = 1;
    c.restore();

    // Panel outline.
    rr(c, PANEL_X, PANEL_TOP, PANEL_W, PANEL_BOTTOM - PANEL_TOP, 20);
    c.lineWidth = 1.5;
    c.strokeStyle = 'rgba(255,255,255,0.12)';
    c.stroke();
  }

  function drawTopBadges(c: CanvasRenderingContext2D): void {
    c.save();
    c.font = '700 12px system-ui, sans-serif';
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    rr(c, 12, 12, 150, 28, 14);
    c.fillStyle = 'rgba(255,255,255,0.12)';
    c.fill();
    c.fillStyle = '#ffffff';
    c.fillText(`${KEYS_TRACKS[state.track].name} · ${KEYS_SPEED_LABEL[state.speed]}`, 87, 26);

    rr(c, 226, 12, 122, 28, 14);
    c.fillStyle = 'rgba(255,255,255,0.12)';
    c.fill();
    c.fillStyle = '#ffffff';
    c.fillText(`进度 ${state.resolved}/${state.totalNotes}`, 287, 26);
    c.restore();
  }

  function drawReadyOverlay(c: CanvasRenderingContext2D): void {
    const meta = KEYS_TRACKS[state.track];
    rr(c, 42, 146, 276, 216, 20);
    c.fillStyle = 'rgba(7,11,24,0.86)';
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = 'rgba(255,255,255,0.16)';
    c.stroke();

    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#ffffff';
    c.font = '900 26px system-ui, sans-serif';
    c.fillText(meta.name, 180, 182);
    c.fillStyle = 'rgba(255,255,255,0.68)';
    c.font = '700 12px system-ui, sans-serif';
    c.fillText(`BPM ${meta.bpm} · ${KEYS_SPEED_LABEL[state.speed]} · ${meta.notes} 音符`, 180, 212);
    c.fillStyle = 'rgba(255,255,255,0.82)';
    c.font = '600 12px system-ui, sans-serif';
    c.fillText(meta.hint, 180, 236);

    // Lane legend.
    for (let i = 0; i < KEYS_LANES; i++) {
      const cx = 180 + (i - 1.5) * 42;
      rr(c, cx - 14, 258, 28, 24, 7);
      c.fillStyle = LANE_COLORS[i] as string;
      c.fill();
      c.fillStyle = '#0b1020';
      c.font = '900 12px system-ui, sans-serif';
      c.fillText(LANE_KEYS[i] as string, cx, 270.5);
    }

    const pulse = 0.68 + 0.32 * Math.sin(visualMs / 300);
    c.globalAlpha = pulse;
    c.fillStyle = '#fde047';
    c.font = '800 14px system-ui, sans-serif';
    c.fillText('点按舞台 / 空格开始', 180, 312);
    c.globalAlpha = 1;
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.font = '600 10px system-ui, sans-serif';
    c.fillText('原创五声音阶程序化谱面', 180, 338);
    c.restore();
  }

  function drawOverOverlay(c: CanvasRenderingContext2D): void {
    c.save();
    rr(c, 0, 0, META_W, META_H, 22);
    c.fillStyle = 'rgba(7,11,24,0.6)';
    c.fill();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#ffffff';
    c.font = '900 32px system-ui, sans-serif';
    c.fillText('曲终！', 180, 224);
    c.fillStyle = '#fde047';
    c.font = '800 15px system-ui, sans-serif';
    c.fillText(`得分 ${state.score}`, 180, 264);
    c.restore();
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.restore();

    c.save();
    if (shake > 0.15) {
      c.translate(Math.sin(shake * 3.1) * shake * 0.5, Math.cos(shake * 2.3) * shake * 0.35);
    }
    drawBackdrop(c);
    drawLanes(c);
    drawTopBadges(c);

    if (state.status === 'ready') drawReadyOverlay(c);
    if (state.status === 'over') drawOverOverlay(c);

    for (const p of popups) {
      const k = p.life / p.max;
      c.save();
      c.globalAlpha = 1 - k * k;
      c.lineWidth = 3.2;
      c.strokeStyle = 'rgba(7,11,24,0.75)';
      c.font = p.small ? '800 12px system-ui, sans-serif' : '800 13px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const ty = p.y - k * 20;
      c.strokeText(p.text, p.x, ty);
      c.fillStyle = p.color;
      c.fillText(p.text, p.x, ty);
      c.restore();
    }
    c.restore();
  }

  // ---------- input ----------

  function pointerLane(e: PointerEvent): number {
    const rect = stageEl.getBoundingClientRect();
    const p = view.clientToLogical(e.clientX, e.clientY, { left: rect.left, top: rect.top });
    if (!p.insideDesign) return -1;
    return laneFromX(p.x, META_W, KEYS_LANES, PANEL_X);
  }

  stageEl.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    sfx.unlock();
    if (dialog.isOpen) return;
    if (state.status === 'ready') {
      startGame();
      return;
    }
    if (state.status === 'playing') {
      const lane = pointerLane(e);
      if (lane >= 0) pressLane(lane);
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      newGame();
      return;
    }
    if (e.key === ' ' || e.key === 'Enter') {
      if (e.repeat || dialog.isOpen) return;
      e.preventDefault();
      if (state.status === 'ready') startGame();
      return;
    }
    const lane = laneFromKey(e.key, KEYS_LANES);
    if (lane === null) return;
    if (dialog.isOpen) return;
    e.preventDefault();
    if (e.repeat) return;
    sfx.unlock();
    pressLane(lane);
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
      onError: (error) => console.error('[keys] loop error', error),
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
  chrome.toast(`${KEYS_TRACKS[cfg.track].name} · ${KEYS_SPEED_LABEL[cfg.speed]}`, 1600);
}