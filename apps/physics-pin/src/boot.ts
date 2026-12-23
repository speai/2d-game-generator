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
  PIN_BALL_R,
  PIN_BOUNDS,
  PIN_DIVIDERS,
  PIN_DIVIDER_TOP,
  PIN_H,
  PIN_PACKS,
  PIN_W,
  createStatePhysicsPin,
  dispatchPhysicsPin,
  parForLevel,
  pinLevelDef,
  pinSolutionIds,
  pinSummary,
  type ConfigPhysicsPin,
  type PinBallState,
  type PinColor,
  type PinDef,
  type PinEvent,
  type PinKind,
  type PinPack,
  type PinSlots,
  type StatePhysicsPin,
} from '@games/kernel-physics-pin';

export interface GamePhysicsPinOptions {
  pack?: PinPack;
  slots?: PinSlots;
}

export interface BootPhysicsPinConfig {
  brand: BrandConfig;
  game?: GamePhysicsPinOptions;
}

const W = PIN_W;
const H = PIN_H;
const TAU = Math.PI * 2;
const FONT = 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
const HIT_RADIUS = 17;

interface PinStyle {
  edge: string;
  main: string;
  hi: string;
}

interface PackLook {
  frame: string;
  frameHi: string;
  panelA: string;
  panelB: string;
  support: PinStyle;
  guide: PinStyle;
  gate: PinStyle;
  accent: string;
  chute: PinStyle;
  divider: PinStyle;
  pillBg: string;
  pillFg: string;
  grid: string;
  dark: boolean;
}

const PACK_LOOK: Record<PinPack, PackLook> = {
  workshop: {
    frame: '#8a5a2b',
    frameHi: '#d6a76a',
    panelA: '#fff8ea',
    panelB: '#fbe7c2',
    support: { edge: '#78350f', main: '#d97706', hi: '#fde68a' },
    guide: { edge: '#0e7490', main: '#38bdf8', hi: '#e0f2fe' },
    gate: { edge: '#9f1239', main: '#fb7185', hi: '#ffe4e6' },
    accent: '#b45309',
    chute: { edge: '#0e7490', main: 'rgba(56,189,248,0.55)', hi: '#e0f2fe' },
    divider: { edge: '#451a03', main: '#a16207', hi: '#fde68a' },
    pillBg: 'rgba(41,24,8,0.76)',
    pillFg: '#fff7e6',
    grid: '#b45309',
    dark: false,
  },
  garden: {
    frame: '#166534',
    frameHi: '#86efac',
    panelA: '#f4fdf7',
    panelB: '#d7f5e4',
    support: { edge: '#78350f', main: '#f59e0b', hi: '#fef3c7' },
    guide: { edge: '#0f766e', main: '#2dd4bf', hi: '#ccfbf1' },
    gate: { edge: '#9d174d', main: '#fb7185', hi: '#ffe4e6' },
    accent: '#15803d',
    chute: { edge: '#0f766e', main: 'rgba(45,212,191,0.5)', hi: '#ccfbf1' },
    divider: { edge: '#052e16', main: '#16a34a', hi: '#bbf7d0' },
    pillBg: 'rgba(6,78,59,0.78)',
    pillFg: '#ecfdf5',
    grid: '#15803d',
    dark: false,
  },
  cosmos: {
    frame: '#312e81',
    frameHi: '#818cf8',
    panelA: '#0b1026',
    panelB: '#1e1b4b',
    support: { edge: '#1e1b4b', main: '#c4b5fd', hi: '#ffffff' },
    guide: { edge: '#082f49', main: '#22d3ee', hi: '#ecfeff' },
    gate: { edge: '#701a75', main: '#f472b6', hi: '#fdf2f8' },
    accent: '#67e8f9',
    chute: { edge: '#0e7490', main: 'rgba(34,211,238,0.4)', hi: '#ecfeff' },
    divider: { edge: '#0f172a', main: '#6366f1', hi: '#c7d2fe' },
    pillBg: 'rgba(2,6,23,0.78)',
    pillFg: '#f1f5f9',
    grid: '#a5b4fc',
    dark: true,
  },
};

interface BallLook {
  a: string;
  b: string;
  glow: string;
  label: string;
}

const BALL_LOOK: Record<PinColor, BallLook> = {
  coral: { a: '#fda4af', b: '#e11d48', glow: 'rgba(251,113,133,0.55)', label: '珊瑚红' },
  sky: { a: '#7dd3fc', b: '#0284c7', glow: 'rgba(56,189,248,0.55)', label: '晴空蓝' },
  gold: { a: '#fde68a', b: '#d97706', glow: 'rgba(251,191,36,0.55)', label: '蜜糖金' },
};

interface BestRecord {
  score: number;
  stars: number;
}

type ModalMode = 'none' | 'clear' | 'fail' | 'done' | 'over';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  box: boolean;
  rot: number;
  vr: number;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
}

interface Ring {
  x: number;
  y: number;
  life: number;
  max: number;
  color: string;
  r0: number;
  r1: number;
}

interface Ghost {
  pin: PinDef;
  life: number;
  max: number;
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
    stars: typeof o.stars === 'number' && Number.isFinite(o.stars) ? clamp(Math.round(o.stars), 0, 9) : 0,
  };
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function bootPhysicsPin({ brand, game }: BootPhysicsPinConfig): void {
  const initial = createStatePhysicsPin(newSeed(), game);
  const cfg: ConfigPhysicsPin = { pack: initial.pack, slots: initial.slots };
  const packSpec = PIN_PACKS[cfg.pack];
  const look = PACK_LOOK[cfg.pack];
  const slotsLabel = cfg.slots === 'two' ? '双槽' : '三槽';
  const modeTag = `${packSpec.name} · ${slotsLabel}`;

  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `physics-pin:best:${cfg.pack}:${cfg.slots}`;
  let best = sanitizeBest(store.load<unknown>(bestSlot, null));

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#ctrl-tip');
  const starsEl = $('#stars');
  const heartsEl = $('#hearts');
  const scoreEl = $('#score');
  const bestEl = $('#best');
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
  stageEl.dataset.pack = cfg.pack;
  stageEl.dataset.slots = cfg.slots;

  let state: StatePhysicsPin = initial;
  let modalMode: ModalMode = 'none';
  let pendingTimer: number | undefined;
  let pendingToken = 0;
  let tipVisible = true;
  let lastHud = '';
  let lastEvent = 'ready';
  let hoverPinId: string | null = null;
  let palette = readPalette();

  const particles: Particle[] = [];
  const popups: Popup[] = [];
  const rings: Ring[] = [];
  const ghosts: Ghost[] = [];
  let shakeMs = 0;
  let shakeMax = 1;
  let shakeAmp = 0;
  let flashMs = 0;
  let flashMax = 1;
  let flashColor = 'rgba(244,63,94,0.35)';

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
        hoverPinId = null;
        stageEl.classList.remove('is-pin');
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

  function clearPending(): void {
    pendingToken++;
    if (pendingTimer !== undefined) {
      window.clearTimeout(pendingTimer);
      pendingTimer = undefined;
    }
  }

  function levelDef() {
    return pinLevelDef(state);
  }

  // ---------- HUD / dataset ----------

  function updateHud(): void {
    const sig = `${state.phase}:${state.score}:${state.hearts}:${state.totalStars}:${best ? best.score : 0}`;
    if (sig === lastHud) return;
    lastHud = sig;
    setText(starsEl, `${state.totalStars}/9`);
    setText(heartsEl, '♥'.repeat(state.hearts) + '♡'.repeat(Math.max(0, state.maxHearts - state.hearts)));
    heartsEl.setAttribute('aria-label', `剩余 ${state.hearts} 颗心`);
    setText(scoreEl, String(state.score));
    setText(bestEl, best ? String(best.score) : '—');
  }

  function syncDataset(): void {
    const def = levelDef();
    const removed = new Set(state.removedPins);
    const remaining = def.pins.filter((p) => !removed.has(p.id));
    const pullable = remaining.map((p) => ({
      id: p.id,
      kind: p.kind,
      x: Math.round((p.x1 + p.x2) / 2),
      y: Math.round((p.y1 + p.y2) / 2),
    }));
    const solution = pinSolutionIds(cfg.pack, state.levelIndex, cfg.slots).filter((id) => !removed.has(id));
    stageEl.dataset.status = state.phase;
    stageEl.dataset.phase = state.phase;
    stageEl.dataset.levelIndex = String(state.levelIndex);
    stageEl.dataset.levelCount = String(state.levelCount);
    stageEl.dataset.levelId = def.id;
    stageEl.dataset.levelName = def.name;
    stageEl.dataset.hearts = String(state.hearts);
    stageEl.dataset.maxHearts = String(state.maxHearts);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.totalStars = String(state.totalStars);
    stageEl.dataset.levelStars = String(state.levelStars);
    stageEl.dataset.pinsTotal = String(def.pins.length);
    stageEl.dataset.pinsRemaining = String(remaining.length);
    stageEl.dataset.pinsPulled = String(state.pinsPulled);
    stageEl.dataset.levelPulls = String(state.levelPulls);
    stageEl.dataset.par = String(parForLevel(def, cfg.slots));
    stageEl.dataset.filledCups = String(state.balls.filter((b) => b.landed).length);
    stageEl.dataset.lastEvent = lastEvent;
    stageEl.dataset.lastPinId = state.lastPinId;
    stageEl.dataset.hoverPin = hoverPinId ?? '';
    stageEl.dataset.endedReason = state.endedReason;
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
    stageEl.dataset.modalMode = modalMode;
    stageEl.dataset.pullable = JSON.stringify(pullable);
    stageEl.dataset.solution = JSON.stringify(solution);
  }

  // ---------- effects ----------

  function addPopup(x: number, y: number, text: string, color: string, lifeMs = 900): void {
    popups.push({ x: clamp(x, 48, W - 48), y: clamp(y, 60, H - 40), text, life: 0, max: lifeMs, color });
    if (popups.length > 8) popups.shift();
  }

  function addRing(x: number, y: number, color: string, r0 = 8, r1 = 44, lifeMs = 420): void {
    rings.push({ x, y, life: 0, max: lifeMs, color, r0, r1 });
    if (rings.length > 16) rings.shift();
  }

  function spawnBurst(x: number, y: number, count: number, colors: readonly string[], power = 1, box = false): void {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * TAU + (i % 3) * 0.37 + x * 0.013;
      const speed = (36 + ((i * 43) % 96)) * power;
      const life = 340 + ((i * 53) % 330);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 42 * power,
        life: 0,
        max: life,
        size: box ? 3 + ((i * 7) % 4) * 0.9 : 2 + ((i * 11) % 5) * 0.6,
        color: colors[i % colors.length] as string,
        box,
        rot: (i * 37) % 6,
        vr: (i % 2 === 0 ? 1 : -1) * (0.008 + (i % 5) * 0.003),
      });
    }
    if (particles.length > 190) particles.splice(0, particles.length - 190);
  }

  function addShake(amp: number, ms: number): void {
    shakeAmp = Math.max(shakeAmp, amp);
    shakeMs = Math.max(shakeMs, ms);
    shakeMax = Math.max(shakeMax, ms);
  }

  function addFlash(color: string, ms: number): void {
    flashColor = color;
    flashMs = ms;
    flashMax = ms;
  }

  function clearEffects(): void {
    particles.length = 0;
    popups.length = 0;
    rings.length = 0;
    ghosts.length = 0;
    shakeMs = 0;
    flashMs = 0;
    hoverPinId = null;
    stageEl.classList.remove('is-pin');
    setTipVisible(false);
  }

  // ---------- modal / round lifecycle ----------

  function setSecondaryVisible(visible: boolean): void {
    if (visible) modalSecondary.removeAttribute('hidden');
    else modalSecondary.setAttribute('hidden', '');
  }

  function showClearModal(): void {
    modalMode = 'clear';
    const def = levelDef();
    const par = parForLevel(def, cfg.slots);
    setText(modalEyebrow, `LEVEL ${state.levelIndex + 1} CLEAR`);
    setText(modalTitle, '过关成功！');
    setText(
      modalText,
      `${def.name} · 本关 ${state.levelStars} 星（拔针 ${state.levelPulls} 次，目标 ≤${par}）· 累计 ${state.totalStars} 星 · 当前得分 ${state.score}`,
    );
    setText(modalScore, String(state.score));
    setText(modalBest, best ? `${best.score}（${best.stars} 星）` : '—');
    setText(modalPrimary, '下一关');
    setText(modalSecondary, '从头开始');
    setSecondaryVisible(true);
    dialog.open();
    syncDataset();
  }

  function showFailModal(): void {
    modalMode = 'fail';
    const def = levelDef();
    setText(modalEyebrow, 'WRONG CUP');
    setText(modalTitle, '球进错槽了！');
    setText(
      modalText,
      `${def.name} · 同色球要落进同色槽，斜导板别拔。还剩 ${state.hearts} 颗心，重试本关会保留当前得分。`,
    );
    setText(modalScore, String(state.score));
    setText(modalBest, best ? `${best.score}（${best.stars} 星）` : '—');
    setText(modalPrimary, '重试本关');
    setText(modalSecondary, '从头开始');
    setSecondaryVisible(true);
    dialog.open();
    syncDataset();
  }

  function finishRun(): void {
    clearPending();
    const summary = pinSummary(state);
    const cleared = summary.cleared;
    const record = !best || summary.score > best.score;
    if (record) {
      best = { score: summary.score, stars: summary.stars };
      store.save(bestSlot, best);
    }
    modalMode = cleared ? 'done' : 'over';
    const def = levelDef();
    if (cleared) {
      setText(modalEyebrow, record ? 'NEW RECORD' : 'ALL CLEAR');
      setText(modalTitle, record ? '新纪录，三关全清！' : '三关全清！');
      setText(
        modalText,
        `${packSpec.name} · ${slotsLabel} · 星星 ${summary.stars}/9 · 总得分 ${summary.score}${record ? ' · 新纪录！' : ''}`,
      );
    } else {
      setText(modalEyebrow, record ? 'NEW RECORD' : 'GAME OVER');
      setText(modalTitle, '三颗心用完了');
      setText(
        modalText,
        `${packSpec.name} · ${slotsLabel} · 止步第 ${state.levelIndex + 1} 关「${def.name}」· 星星 ${summary.stars}/9 · 本局得分 ${summary.score}${record ? ' · 新纪录！' : ''}`,
      );
    }
    setText(modalScore, String(summary.score));
    setText(modalBest, best ? `${best.score}（${best.stars} 星）` : '—');
    setText(modalPrimary, '再来一局');
    setSecondaryVisible(false);
    updateHud();
    syncDataset();
    dialog.open();
    syncDataset();
    if (cleared) {
      if (record) {
        sfx.play('record');
        hapticCue('record');
      } else {
        sfx.play('win');
        hapticCue('success');
      }
    } else {
      sfx.play('over');
      hapticCue('fail');
    }
  }

  function scheduleAfterClear(): void {
    clearPending();
    const token = pendingToken;
    pendingTimer = window.setTimeout(() => {
      pendingTimer = undefined;
      if (token !== pendingToken) return;
      if (state.phase !== 'level-clear') return;
      if (state.levelIndex + 1 >= state.levelCount) {
        const res = dispatchPhysicsPin(state, { type: 'next' });
        state = res.state;
        lastEvent = 'done';
        finishRun();
        return;
      }
      showClearModal();
    }, 760);
  }

  function scheduleFailModal(): void {
    clearPending();
    const token = pendingToken;
    pendingTimer = window.setTimeout(() => {
      pendingTimer = undefined;
      if (token !== pendingToken) return;
      if (state.phase === 'failed') showFailModal();
    }, 640);
  }

  function scheduleGameOver(): void {
    clearPending();
    const token = pendingToken;
    pendingTimer = window.setTimeout(() => {
      pendingTimer = undefined;
      if (token !== pendingToken) return;
      if (state.phase === 'done' && state.endedReason === 'no-hearts') finishRun();
    }, 700);
  }

  function advanceNext(): void {
    if (state.phase !== 'level-clear') return;
    clearPending();
    const res = dispatchPhysicsPin(state, { type: 'next' });
    state = res.state;
    dialog.close();
    clearEffects();
    lastEvent = 'next';
    modalMode = 'none';
    if (state.phase === 'done') {
      finishRun();
      return;
    }
    sfx.play('flag');
    hapticCue('tap');
    const def = levelDef();
    chrome.toast(`第 ${state.levelIndex + 1}/${state.levelCount} 关 · ${def.name} — ${def.subtitle}`, 2000);
    updateHud();
    syncDataset();
    draw();
  }

  function retryLevel(): void {
    if (state.phase !== 'failed') return;
    clearPending();
    const res = dispatchPhysicsPin(state, { type: 'retry' });
    state = res.state;
    dialog.close();
    clearEffects();
    lastEvent = 'retry';
    modalMode = 'none';
    sfx.play('spawn');
    chrome.toast(`重试本关 · 还剩 ${state.hearts} 颗心`, 1500);
    updateHud();
    syncDataset();
    draw();
  }

  function handleEvents(events: PinEvent[]): void {
    const def = levelDef();
    let cleared = false;
    let failed = false;
    let finished = false;
    for (const ev of events) {
      if (ev.type === 'pull') {
        lastEvent = 'pull';
        const pin = def.pins.find((p) => p.id === ev.pinId);
        if (pin) {
          const mx = (pin.x1 + pin.x2) / 2;
          const my = (pin.y1 + pin.y2) / 2;
          ghosts.push({ pin, life: 0, max: 260 });
          const col = ev.kind === 'guide' ? '#38bdf8' : ev.kind === 'gate' ? '#fb7185' : '#fbbf24';
          spawnBurst(mx, my, 9, [col, '#ffffff'], 0.8);
          addRing(mx, my, col, 6, 34, 320);
          if (ev.kind === 'guide') {
            addPopup(mx, my - 16, '拆掉导板了…', '#fecaca', 950);
            sfx.play('warn');
            hapticCue('warning');
          } else {
            sfx.play('flip');
            hapticCue('tap');
          }
        }
      } else if (ev.type === 'landed') {
        lastEvent = 'landed';
        const cx = (def.cups[ev.cup]?.x1 ?? 60) + ((def.cups[ev.cup]?.x2 ?? 120) - (def.cups[ev.cup]?.x1 ?? 60)) / 2;
        const cy = 478;
        const col = BALL_LOOK[ev.color];
        addPopup(cx, cy - 26, '+100', '#fde047');
        spawnBurst(cx, cy, 14, [col.a, col.b, '#ffffff', '#fde047'], 1.1);
        addRing(cx, cy, col.b, 10, 48, 460);
        sfx.play('gold', { semitone: 4 });
        hapticCue('success');
        pulseClass(scoreEl, 'is-bumped');
      } else if (ev.type === 'wrong-cup') {
        lastEvent = 'wrong-cup';
        const cx = (def.cups[ev.cup]?.x1 ?? 60) + ((def.cups[ev.cup]?.x2 ?? 120) - (def.cups[ev.cup]?.x1 ?? 60)) / 2;
        addPopup(cx, 468, '进错槽 −1♥', '#fecaca', 1050);
        spawnBurst(cx, 480, 18, ['#fda4af', '#f43f5e', '#ffffff'], 1.3, true);
        addShake(9, 420);
        addFlash('rgba(244,63,94,0.32)', 340);
        sfx.play('fail');
        hapticCue('fail');
        pulseClass(heartsEl, 'is-bumped');
      } else if (ev.type === 'clear') {
        lastEvent = 'clear';
        cleared = true;
        for (let i = 0; i < 3; i++) {
          const cup = def.cups[i];
          const cx = (cup.x1 + cup.x2) / 2;
          const col = BALL_LOOK[cup.color];
          spawnBurst(cx, 458, 22, [col.a, col.b, '#fde047', '#ffffff'], 1.5, true);
          addRing(cx, 474, col.b, 12, 58, 560);
        }
        addPopup(W / 2, 300, '过关！', '#fef08a', 1200);
        sfx.play('win');
        hapticCue('success');
        pulseClass(scoreEl, 'is-bumped');
      } else if (ev.type === 'fail') {
        lastEvent = 'fail';
        failed = true;
      } else if (ev.type === 'retry') {
        lastEvent = 'retry';
      } else if (ev.type === 'next') {
        lastEvent = 'next';
      } else if (ev.type === 'done') {
        lastEvent = 'done';
        finished = true;
      }
    }
    if (cleared) scheduleAfterClear();
    else if (state.phase === 'failed' && failed) scheduleFailModal();
    else if (state.phase === 'done' && state.endedReason === 'no-hearts' && finished) scheduleGameOver();
  }

  // ---------- gameplay input ----------

  function findPinAt(lx: number, ly: number): PinDef | null {
    const removed = new Set(state.removedPins);
    let bestPin: PinDef | null = null;
    let bestDist = HIT_RADIUS;
    for (const pin of levelDef().pins) {
      if (removed.has(pin.id)) continue;
      const d = distToSegment(lx, ly, pin.x1, pin.y1, pin.x2, pin.y2);
      if (d < bestDist) {
        bestDist = d;
        bestPin = pin;
      }
    }
    return bestPin;
  }

  function logicalFromEvent(e: PointerEvent): { x: number; y: number } {
    return view.clientToLogical(e.clientX, e.clientY, stageEl.getBoundingClientRect());
  }

  function updateHover(lx: number, ly: number): void {
    if (state.phase !== 'playing' || dialog.isOpen) {
      hoverPinId = null;
    } else {
      hoverPinId = findPinAt(lx, ly)?.id ?? null;
    }
    stageEl.classList.toggle('is-pin', hoverPinId !== null);
  }

  function pullPin(pinId: string): void {
    if (state.phase !== 'playing' || dialog.isOpen) return;
    const res = dispatchPhysicsPin(state, { type: 'pull', pinId });
    if (res.state === state) return;
    state = res.state;
    handleEvents(res.events);
    if (hoverPinId === pinId) hoverPinId = null;
    stageEl.classList.toggle('is-pin', hoverPinId !== null);
    updateHud();
    syncDataset();
  }

  stageEl.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const p = logicalFromEvent(e);
    const prev = hoverPinId;
    updateHover(p.x, p.y);
    if (prev !== hoverPinId) syncDataset();
  });
  stageEl.addEventListener('pointerleave', () => {
    if (hoverPinId === null) return;
    hoverPinId = null;
    stageEl.classList.remove('is-pin');
    syncDataset();
  });
  stageEl.addEventListener('pointerdown', (e) => {
    if (state.phase !== 'playing' || dialog.isOpen) return;
    e.preventDefault();
    sfx.unlock();
    setTipVisible(false);
    const p = logicalFromEvent(e);
    const pin = findPinAt(p.x, p.y);
    if (pin) {
      pullPin(pin.id);
    } else {
      sfx.play('bump');
      addRing(p.x, p.y, 'rgba(255,255,255,0.85)', 4, 22, 260);
      addPopup(p.x, p.y - 8, '点中插销才能拔', '#f1f5f9', 620);
    }
  });
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'r' || e.key === 'R') {
      if (!e.repeat) newGame();
    }
  });
  modalPrimary.addEventListener('click', () => {
    sfx.play('click');
    if (modalMode === 'clear') advanceNext();
    else if (modalMode === 'fail') retryLevel();
    else if (modalMode === 'done' || modalMode === 'over') newGame();
  });
  modalSecondary.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- simulation ----------

  function stepSim(dtMs: number): void {
    const dt = dtMs / 1000;
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i] as Popup;
      p.life += dtMs;
      if (p.life >= p.max) popups.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i] as Ring;
      r.life += dtMs;
      if (r.life >= r.max) rings.splice(i, 1);
    }
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const g = ghosts[i] as Ghost;
      g.life += dtMs;
      if (g.life >= g.max) ghosts.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i] as Particle;
      p.life += dtMs;
      if (p.life >= p.max) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.box ? 280 : 170) * dt;
      p.vx *= Math.max(0, 1 - 1.1 * dt);
      p.rot += p.vr * dtMs;
    }
    if (shakeMs > 0) shakeMs = Math.max(0, shakeMs - dtMs);
    if (flashMs > 0) flashMs = Math.max(0, flashMs - dtMs);

    if (state.phase === 'playing') {
      if (state.timeMs > 3600) setTipVisible(false);
      const res = dispatchPhysicsPin(state, { type: 'tick', ms: dtMs });
      if (res.state !== state) {
        state = res.state;
        if (res.events.length > 0) handleEvents(res.events);
      }
    }
    updateHud();
    syncDataset();
  }

  // ---------- drawing primitives ----------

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

  function strokeSeg(c: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, w: number, color: string): void {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  }

  function drawStar(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string): void {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.46;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }

  function gear(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, teeth: number, rot: number, color: string): void {
    c.save();
    c.translate(cx, cy);
    c.rotate(rot);
    c.fillStyle = color;
    c.beginPath();
    const steps = teeth * 2;
    for (let i = 0; i < steps; i++) {
      const rad = i % 2 === 0 ? r : r * 0.8;
      const a = (i / steps) * TAU;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.moveTo(r * 0.34, 0);
    c.arc(0, 0, r * 0.34, 0, TAU, true);
    c.fill('evenodd');
    c.restore();
  }

  function drawPanelBg(c: CanvasRenderingContext2D, t: number): void {
    // outer wooden/neon frame
    rr(c, 2, 2, W - 4, H - 4, 28);
    c.fillStyle = look.frame;
    c.fill();
    c.strokeStyle = look.frameHi;
    c.lineWidth = 1.6;
    c.globalAlpha = 0.6;
    rr(c, 5, 5, W - 10, H - 10, 25);
    c.stroke();
    c.globalAlpha = 1;

    const g = c.createLinearGradient(0, 8, 0, H - 8);
    g.addColorStop(0, look.panelA);
    g.addColorStop(1, look.panelB);
    rr(c, 8, 8, W - 16, H - 16, 22);
    c.fillStyle = g;
    c.fill();

    c.save();
    rr(c, 8, 8, W - 16, H - 16, 22);
    c.clip();

    if (state.pack === 'workshop') {
      c.fillStyle = look.grid;
      c.globalAlpha = 0.1;
      for (let y = 26; y < H - 16; y += 22) {
        for (let x = 24; x < W - 16; x += 22) {
          c.beginPath();
          c.arc(x, y, 1.3, 0, TAU);
          c.fill();
        }
      }
      c.globalAlpha = 0.11;
      gear(c, 54, 66, 30, 9, t * 0.0004, look.grid);
      gear(c, 322, 142, 22, 8, -t * 0.0005, look.grid);
      gear(c, 34, 330, 24, 8, t * 0.00045, look.grid);
      gear(c, 334, 452, 26, 9, -t * 0.0004, look.grid);
      c.globalAlpha = 1;
      // corner rivets
      for (const [rx, ry] of [
        [22, 22],
        [W - 22, 22],
        [22, H - 22],
        [W - 22, H - 22],
      ] as const) {
        c.fillStyle = 'rgba(120,53,15,0.4)';
        c.beginPath();
        c.arc(rx, ry, 3.2, 0, TAU);
        c.fill();
        c.fillStyle = 'rgba(255,255,255,0.5)';
        c.beginPath();
        c.arc(rx - 0.9, ry - 0.9, 1.1, 0, TAU);
        c.fill();
      }
    } else if (state.pack === 'garden') {
      c.fillStyle = look.grid;
      c.globalAlpha = 0.12;
      for (const [lx, ly, rot, s] of [
        [28, 56, -0.5, 1.1],
        [334, 74, 0.6, 1],
        [30, 214, -0.9, 0.9],
        [332, 250, 0.4, 1.1],
        [26, 388, -0.3, 1],
        [336, 402, 0.8, 0.9],
      ] as const) {
        c.save();
        c.translate(lx, ly);
        c.rotate(rot);
        c.beginPath();
        c.ellipse(0, 0, 22 * s, 9 * s, 0, 0, TAU);
        c.fill();
        c.restore();
      }
      c.globalAlpha = 1;
      // little flowers along edges
      for (let i = 0; i < 5; i++) {
        const fx = 20 + (i % 2) * 320;
        const fy = 96 + i * 82;
        c.fillStyle = i % 2 === 0 ? 'rgba(251,113,133,0.45)' : 'rgba(253,224,71,0.55)';
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * TAU;
          c.beginPath();
          c.arc(fx + Math.cos(a) * 4, fy + Math.sin(a) * 4, 2.6, 0, TAU);
          c.fill();
        }
        c.fillStyle = 'rgba(255,255,255,0.85)';
        c.beginPath();
        c.arc(fx, fy, 2, 0, TAU);
        c.fill();
      }
    } else {
      // nebula clouds
      for (const [gx, gy, col] of [
        [300, 80, 'rgba(129,140,248,0.5)'],
        [46, 400, 'rgba(192,132,252,0.4)'],
        [320, 330, 'rgba(34,211,238,0.28)'],
      ] as const) {
        const ng = c.createRadialGradient(gx, gy, 2, gx, gy, 100);
        ng.addColorStop(0, col);
        ng.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = ng;
        c.beginPath();
        c.arc(gx, gy, 100, 0, TAU);
        c.fill();
      }
      for (let i = 0; i < 30; i++) {
        const sx = ((i * 97 + 23) % (W - 30)) + 15;
        const sy = ((i * 61 + 31) % (H - 40)) + 16;
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.002 + i * 1.7));
        c.globalAlpha = tw * 0.9;
        drawStar(c, sx, sy, 1.6 + (i % 3) * 1.1, '#ffffff');
      }
      c.globalAlpha = 1;
      // ringed planet
      c.fillStyle = 'rgba(196,181,253,0.75)';
      c.beginPath();
      c.arc(314, 86, 11, 0, TAU);
      c.fill();
      c.strokeStyle = 'rgba(233,213,255,0.65)';
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(314, 86, 19, 5, -0.35, 0, TAU);
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.55)';
      c.beginPath();
      c.arc(310, 82, 3, 0, TAU);
      c.fill();
    }
    c.restore();

    c.strokeStyle = look.dark ? 'rgba(165,180,252,0.35)' : 'rgba(120,53,15,0.25)';
    c.lineWidth = 1.2;
    rr(c, 8, 8, W - 16, H - 16, 22);
    c.stroke();
  }

  function drawCups(c: CanvasRenderingContext2D): void {
    const def = levelDef();
    for (let i = 0; i < 3; i++) {
      const cup = def.cups[i];
      if (!cup) continue;
      const col = BALL_LOOK[cup.color];
      const filled = state.balls.some((b) => b.landed && b.cupId === i);
      const x1 = cup.x1 + 7;
      const x2 = cup.x2 - 7;
      const w = x2 - x1;
      const cx = (cup.x1 + cup.x2) / 2;

      // glow when filled
      if (filled) {
        const gg = c.createRadialGradient(cx, 476, 4, cx, 476, 58);
        gg.addColorStop(0, col.glow);
        gg.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = gg;
        c.beginPath();
        c.arc(cx, 476, 58, 0, TAU);
        c.fill();
      }

      // glass jar
      c.save();
      const glass = c.createLinearGradient(0, 448, 0, 514);
      glass.addColorStop(0, col.a);
      glass.addColorStop(1, col.b);
      c.globalAlpha = look.dark ? 0.32 : 0.36;
      rr(c, x1, 448, w, 62, 13);
      c.fillStyle = glass;
      c.fill();
      c.globalAlpha = 1;
      // inner sheen
      c.fillStyle = 'rgba(255,255,255,0.32)';
      rr(c, x1 + 6, 456, 7, 40, 3.5);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.18)';
      rr(c, x2 - 11, 462, 4, 28, 2);
      c.fill();
      c.strokeStyle = col.b;
      c.lineWidth = 2;
      c.globalAlpha = 0.65;
      rr(c, x1, 448, w, 62, 13);
      c.stroke();
      c.globalAlpha = 1;
      c.restore();

      // rim
      const rim = c.createLinearGradient(0, 440, 0, 452);
      rim.addColorStop(0, col.a);
      rim.addColorStop(1, col.b);
      rr(c, cup.x1 + 3, 441, cup.x2 - cup.x1 - 6, 9.5, 4.7);
      c.fillStyle = rim;
      c.fill();
      c.strokeStyle = look.dark ? 'rgba(255,255,255,0.35)' : 'rgba(15,23,42,0.25)';
      c.lineWidth = 1.2;
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.55)';
      rr(c, cup.x1 + 9, 443.4, Math.max(6, cup.x2 - cup.x1 - 18), 2, 1);
      c.fill();

      // tiny color diamond mark above rim
      c.save();
      c.translate(cx, 436);
      c.rotate(Math.PI / 4);
      c.fillStyle = col.b;
      c.fillRect(-3.4, -3.4, 6.8, 6.8);
      c.strokeStyle = 'rgba(255,255,255,0.75)';
      c.lineWidth = 1.2;
      c.strokeRect(-3.4, -3.4, 6.8, 6.8);
      c.restore();
    }
  }

  function drawWalls(c: CanvasRenderingContext2D): void {
    const def = levelDef();
    // horizontal safety bar? no — vertical dividers between cups
    for (const dx of PIN_DIVIDERS) {
      rr(c, dx - 3.6, PIN_DIVIDER_TOP, 7.2, H - PIN_DIVIDER_TOP - 2, 3.6);
      c.fillStyle = look.divider.main;
      c.fill();
      c.strokeStyle = look.divider.edge;
      c.lineWidth = 1.4;
      c.stroke();
      c.fillStyle = look.divider.hi;
      c.globalAlpha = 0.55;
      rr(c, dx - 1.4, PIN_DIVIDER_TOP + 5, 1.8, H - PIN_DIVIDER_TOP - 14, 0.9);
      c.fill();
      c.globalAlpha = 1;
    }
    // outer rim lips
    for (const rx of [PIN_BOUNDS.left, PIN_BOUNDS.right] as const) {
      rr(c, rx - 3.2, 424, 6.4, 90, 3.2);
      c.fillStyle = look.divider.main;
      c.fill();
      c.strokeStyle = look.divider.edge;
      c.lineWidth = 1.3;
      c.stroke();
      c.fillStyle = look.divider.hi;
      c.globalAlpha = 0.5;
      rr(c, rx - 1.2, 430, 1.6, 78, 0.8);
      c.fill();
      c.globalAlpha = 1;
    }
    // chute wall above the middle divider (steers a sliding ball into the center cup)
    const chuteX = def.id.endsWith('-b') ? PIN_DIVIDERS[0] : PIN_DIVIDERS[1];
    rr(c, chuteX - 3.4, 290, 6.8, 142, 3.4);
    c.fillStyle = look.chute.main;
    c.fill();
    c.strokeStyle = look.chute.edge;
    c.lineWidth = 1.3;
    c.stroke();
    c.fillStyle = look.chute.hi;
    c.globalAlpha = 0.65;
    rr(c, chuteX - 1.4, 297, 1.8, 128, 0.9);
    c.fill();
    c.globalAlpha = 1;
    for (const cy of [290, 432]) {
      c.beginPath();
      c.arc(chuteX, cy, 4.2, 0, TAU);
      c.fillStyle = look.chute.edge;
      c.fill();
      c.beginPath();
      c.arc(chuteX - 1, cy - 1, 1.4, 0, TAU);
      c.fillStyle = look.chute.hi;
      c.fill();
    }
  }

  function pinStyle(kind: PinKind): PinStyle {
    if (kind === 'support') return look.support;
    if (kind === 'guide') return look.guide;
    return look.gate;
  }

  function drawPinRaw(c: CanvasRenderingContext2D, pin: PinDef, style: PinStyle): void {
    const dx = pin.x2 - pin.x1;
    const dy = pin.y2 - pin.y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;

    // drop shadow
    strokeSeg(c, pin.x1 + 1.2, pin.y1 + 2.6, pin.x2 + 1.2, pin.y2 + 2.6, 9.4, 'rgba(15,23,42,0.2)');
    // dark outline + body + highlight
    strokeSeg(c, pin.x1, pin.y1, pin.x2, pin.y2, 9.8, style.edge);
    strokeSeg(c, pin.x1, pin.y1, pin.x2, pin.y2, 6.4, style.main);
    c.save();
    c.globalAlpha = 0.85;
    strokeSeg(c, pin.x1 - nx * 1.5, pin.y1 - ny * 1.5, pin.x2 - nx * 1.5, pin.y2 - ny * 1.5, 1.9, style.hi);
    c.restore();

    // end knobs
    for (const [kx, ky] of [
      [pin.x1, pin.y1],
      [pin.x2, pin.y2],
    ] as const) {
      c.beginPath();
      c.arc(kx, ky, 5.2, 0, TAU);
      c.fillStyle = style.main;
      c.fill();
      c.strokeStyle = style.edge;
      c.lineWidth = 1.8;
      c.stroke();
      c.beginPath();
      c.arc(kx - 1.1, ky - 1.1, 1.7, 0, TAU);
      c.fillStyle = style.hi;
      c.fill();
    }

    const mx = (pin.x1 + pin.x2) / 2;
    const my = (pin.y1 + pin.y2) / 2;
    if (pin.kind === 'gate') {
      c.save();
      c.globalAlpha = 0.75;
      for (let d = 10; d < len - 8; d += 10) {
        const px = pin.x1 + ux * d;
        const py = pin.y1 + uy * d;
        strokeSeg(c, px - nx * 2.7, py - ny * 2.7, px + nx * 2.7, py + ny * 2.7, 1.8, 'rgba(255,255,255,0.85)');
      }
      c.restore();
    } else if (pin.kind === 'guide') {
      // downhill arrow chevrons
      const downhill = pin.y2 >= pin.y1 ? 1 : -1;
      const ddx = ux * downhill;
      const ddy = uy * downhill;
      c.save();
      c.strokeStyle = style.hi;
      c.lineWidth = 2.1;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      for (const off of [-6, 4]) {
        const cx = mx + ddx * off;
        const cy = my + ddy * off;
        const tipX = cx + ddx * 4.2;
        const tipY = cy + ddy * 4.2;
        const bx = cx - ddx * 4.2;
        const by = cy - ddy * 4.2;
        c.beginPath();
        c.moveTo(bx + nx * 4.4, by + ny * 4.4);
        c.lineTo(tipX, tipY);
        c.lineTo(bx - nx * 4.4, by - ny * 4.4);
        c.stroke();
      }
      c.restore();
    } else {
      // support latch diamond
      c.save();
      c.translate(mx, my);
      c.rotate(Math.PI / 4);
      c.fillStyle = style.hi;
      c.fillRect(-2.8, -2.8, 5.6, 5.6);
      c.strokeStyle = style.edge;
      c.lineWidth = 1.2;
      c.strokeRect(-2.8, -2.8, 5.6, 5.6);
      c.restore();
      // tiny arrows pointing outward showing it's a release latch
      c.save();
      c.fillStyle = style.hi;
      c.globalAlpha = 0.85;
      for (const dir of [-1, 1]) {
        const ax = mx + dir * 14;
        const ay = my;
        c.beginPath();
        c.moveTo(ax + dir * 4, ay);
        c.lineTo(ax - dir * 2, ay - 3.2);
        c.lineTo(ax - dir * 2, ay + 3.2);
        c.closePath();
        c.fill();
      }
      c.restore();
    }
  }

  function hoverLabel(kind: PinKind): string {
    if (kind === 'support') return '拔出插销';
    if (kind === 'guide') return '导板别拔！';
    return '拔出挡板';
  }

  function drawPin(c: CanvasRenderingContext2D, pin: PinDef, t: number): void {
    const hovered = pin.id === hoverPinId;
    const style = pinStyle(pin.kind);
    if (hovered) {
      c.save();
      const pulse = 0.55 + 0.3 * Math.sin(t * 0.012);
      c.globalAlpha = pulse;
      strokeSeg(c, pin.x1, pin.y1, pin.x2, pin.y2, 19, pin.kind === 'guide' ? '#f87171' : look.accent);
      c.globalAlpha = 0.8;
      strokeSeg(c, pin.x1, pin.y1, pin.x2, pin.y2, 12.5, '#ffffff');
      c.restore();
    }
    drawPinRaw(c, pin, style);

    if (hovered) {
      const mx = (pin.x1 + pin.x2) / 2;
      const my = (pin.y1 + pin.y2) / 2 - 26;
      const text = hoverLabel(pin.kind);
      c.save();
      c.font = `800 11.5px ${FONT}`;
      const tw = c.measureText(text).width + 20;
      const tx = clamp(mx - tw / 2, 16, W - 16 - tw);
      const ty = clamp(my - 12, 44, H - 40);
      c.fillStyle = pin.kind === 'guide' ? 'rgba(127,29,29,0.92)' : 'rgba(15,23,42,0.88)';
      rr(c, tx, ty, tw, 24, 12);
      c.fill();
      c.fillStyle = '#ffffff';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, tx + tw / 2, ty + 12.5);
      c.restore();
    }
  }

  function drawGhost(c: CanvasRenderingContext2D, gh: Ghost): void {
    const k = gh.life / gh.max;
    const mx = (gh.pin.x1 + gh.pin.x2) / 2;
    const my = (gh.pin.y1 + gh.pin.y2) / 2;
    c.save();
    c.globalAlpha = Math.max(0, 1 - k) * 0.85;
    const lift = k * 22;
    const p: PinDef = {
      ...gh.pin,
      x1: gh.pin.x1 + (gh.pin.x1 - mx) * k * 0.25,
      y1: gh.pin.y1 - lift + (gh.pin.y1 - my) * k * 0.25,
      x2: gh.pin.x2 + (gh.pin.x2 - mx) * k * 0.25,
      y2: gh.pin.y2 - lift + (gh.pin.y2 - my) * k * 0.25,
    };
    drawPinRaw(c, p, pinStyle(gh.pin.kind));
    c.restore();
  }

  function drawBall(c: CanvasRenderingContext2D, b: PinBallState, t: number): void {
    const col = BALL_LOOK[b.color];
    const r = PIN_BALL_R;

    // soft glow
    const gg = c.createRadialGradient(b.x, b.y, 2, b.x, b.y, r + 13);
    gg.addColorStop(0, col.glow);
    gg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gg;
    c.beginPath();
    c.arc(b.x, b.y, r + 13, 0, TAU);
    c.fill();

    // contact shadow
    if (!b.landed) {
      c.fillStyle = 'rgba(15,23,42,0.16)';
      c.beginPath();
      c.ellipse(b.x + 1.5, b.y + r * 0.82, r * 0.82, r * 0.34, 0, 0, TAU);
      c.fill();
    }

    // sphere
    const g = c.createRadialGradient(b.x - r * 0.36, b.y - r * 0.42, r * 0.12, b.x, b.y, r * 1.05);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.28, col.a);
    g.addColorStop(1, col.b);
    c.beginPath();
    c.arc(b.x, b.y, r, 0, TAU);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = 'rgba(15,23,42,0.38)';
    c.lineWidth = 1.5;
    c.stroke();

    // specular
    c.fillStyle = 'rgba(255,255,255,0.82)';
    c.beginPath();
    c.ellipse(b.x - r * 0.34, b.y - r * 0.42, r * 0.24, r * 0.17, -0.6, 0, TAU);
    c.fill();

    if (b.landed) {
      // happy settled sparkle ring
      const pulse = 0.6 + 0.4 * Math.sin(t * 0.006 + b.x);
      c.strokeStyle = `rgba(255,255,255,${0.55 * pulse})`;
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(b.x, b.y, r + 4.5, 0, TAU);
      c.stroke();
      drawStar(c, b.x + r * 0.72, b.y - r * 0.78, 3.2, '#ffffff');
    }
  }

  function drawEffects(c: CanvasRenderingContext2D): void {
    for (const r of rings) {
      const k = r.life / r.max;
      c.save();
      c.globalAlpha = Math.max(0, 1 - k) * 0.8;
      c.strokeStyle = r.color;
      c.lineWidth = 2.6 * (1 - k * 0.5);
      c.beginPath();
      c.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * k, 0, TAU);
      c.stroke();
      c.restore();
    }
    for (const p of particles) {
      const k = 1 - p.life / p.max;
      c.globalAlpha = Math.max(0, Math.min(1, k * 1.3));
      c.fillStyle = p.color;
      if (p.box) {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 1.5);
        c.restore();
      } else {
        c.beginPath();
        c.arc(p.x, p.y, p.size * (0.5 + k * 0.6), 0, TAU);
        c.fill();
      }
    }
    c.globalAlpha = 1;
    for (const p of popups) {
      const k = p.life / p.max;
      c.save();
      c.globalAlpha = Math.max(0, 1 - k * k);
      c.font = `900 15px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 3.6;
      c.strokeStyle = 'rgba(15,23,42,0.84)';
      c.strokeText(p.text, p.x, p.y - k * 28);
      c.fillStyle = p.color;
      c.fillText(p.text, p.x, p.y - k * 28);
      c.restore();
    }
  }

  function drawPill(c: CanvasRenderingContext2D, x: number, y: number, text: string, align: 'left' | 'right', h = 24): number {
    c.save();
    c.font = `800 11px ${FONT}`;
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    const tw = c.measureText(text).width + 24;
    const px = align === 'left' ? x : x - tw;
    c.fillStyle = look.pillBg;
    rr(c, px, y, tw, h, h / 2);
    c.fill();
    c.fillStyle = look.pillFg;
    c.fillText(text, px + 12, y + h / 2 + 0.5);
    c.restore();
    return tw;
  }

  function drawHud(c: CanvasRenderingContext2D): void {
    const def = levelDef();
    const par = parForLevel(def, cfg.slots);
    drawPill(c, 16, 14, `${packSpec.name} · ${def.name}`, 'left', 24);
    drawPill(c, W - 16, 14, `拔针 ${state.levelPulls}/${par}`, 'right', 24);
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
      sx = Math.sin(t * 0.23 + 1.1) * shakeAmp * k;
      sy = Math.cos(t * 0.31) * shakeAmp * k * 0.8;
    }

    c.save();
    c.translate(sx, sy);
    drawPanelBg(c, t);
    drawCups(c);
    drawWalls(c);

    const def = levelDef();
    const removed = new Set(state.removedPins);
    const alive = def.pins.filter((p) => !removed.has(p.id));
    // static apparatus first, then hovered pin on top, then release latches
    for (const pin of alive) if (pin.kind === 'guide' && pin.id !== hoverPinId) drawPin(c, pin, t);
    for (const pin of alive) if (pin.kind === 'gate' && pin.id !== hoverPinId) drawPin(c, pin, t);
    for (const pin of alive) if (pin.kind === 'support' && pin.id !== hoverPinId) drawPin(c, pin, t);
    const hovered = alive.find((p) => p.id === hoverPinId);
    if (hovered) drawPin(c, hovered, t);
    for (const gh of ghosts) drawGhost(c, gh);

    for (const b of state.balls) drawBall(c, b, t);

    drawEffects(c);
    drawHud(c);

    if (flashMs > 0 && flashMax > 0) {
      c.save();
      c.globalAlpha = flashMs / flashMax;
      c.fillStyle = flashColor;
      rr(c, 2, 2, W - 4, H - 4, 28);
      c.fill();
      c.restore();
    }
    c.restore();
  }

  // ---------- lifecycle ----------

  function newGame(): void {
    clearPending();
    modalMode = 'none';
    dialog.close();
    particles.length = 0;
    popups.length = 0;
    rings.length = 0;
    ghosts.length = 0;
    shakeMs = 0;
    flashMs = 0;
    state = createStatePhysicsPin(newSeed(), cfg);
    lastHud = '';
    lastEvent = 'ready';
    hoverPinId = null;
    stageEl.classList.remove('is-pin');
    setTipVisible(true);
    updateHud();
    syncDataset();
    draw();
    const def = levelDef();
    chrome.toast(`${packSpec.name} · ${slotsLabel} — ${def.name}：${def.subtitle}`, 2100);
  }

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => draw(),
      onError: (error) => console.error('[physics-pin] loop error', error),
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