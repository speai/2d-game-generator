import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { VirtualStage } from '@games/render/virtual-stage';
import {
  $,
  setText,
  GameChrome,
  AudioDirector,
  DialogController,
  newSeed,
  hapticCue,
  platformStorage,
  type BrandConfig,
} from '@games/ui';
import type { Point } from '@games/space';
import {
  SCREW_COLORS,
  SCREW_PACKS,
  SCREW_W,
  SCREW_H,
  createStatePhysicsScrew,
  dispatchPhysicsScrew,
  physicsScrewAll,
  physicsScrewLevel,
  physicsScrewSolution,
  physicsScrewSummary,
  physicsScrewVisibleIds,
  type ConfigPhysicsScrew,
  type ScrewColor,
  type ScrewDef,
  type ScrewEvent,
  type ScrewLevelDef,
  type ScrewPack,
  type ScrewPlateDef,
  type ScrewTrayMode,
  type StatePhysicsScrew,
} from '@games/kernel-physics-screw';

export interface GamePhysicsScrewOptions {
  pack?: ScrewPack;
  tray?: ScrewTrayMode;
}

export interface BootPhysicsScrewConfig {
  brand: BrandConfig;
  game?: GamePhysicsScrewOptions;
}

interface PackLook {
  bgA: string;
  bgB: string;
  pattern: 'wood' | 'brass' | 'steel';
  plateColors: readonly string[];
  plateEdge: string;
  plateHi: string;
  plateText: string;
  shadow: string;
  trayBg: string;
  trayEdge: string;
  trayHi: string;
  traySlot: string;
  trayEmpty: string;
  accent: string;
  dark: boolean;
  pillBg: string;
  pillFg: string;
}

const W = SCREW_W;
const H = SCREW_H;
const TAU = Math.PI * 2;
const FONT = 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
const SCREW_HIT_R = 18;
const BOARD_TOP = 48;
const SX = 0.84;
const SY = 0.76;
const TRAY_Y = 444;
const TRAY_H = 64;

const LOOKS: Record<ScrewPack, PackLook> = {
  workshop: {
    bgA: '#fcf3e3',
    bgB: '#efd9b6',
    pattern: 'wood',
    plateColors: ['#d9a05b', '#cf924c', '#e6b877', '#bd7c40', '#d9a05b', '#c98a4b'],
    plateEdge: '#7c4a12',
    plateHi: '#fbe3bd',
    plateText: 'rgba(83,47,10,0.62)',
    shadow: 'rgba(83,47,10,0.26)',
    trayBg: '#3f2a16',
    trayEdge: '#1f140a',
    trayHi: 'rgba(255,224,178,0.22)',
    traySlot: 'rgba(255,224,178,0.16)',
    trayEmpty: 'rgba(255,224,178,0.34)',
    accent: '#d97706',
    dark: false,
    pillBg: 'rgba(41,24,8,0.8)',
    pillFg: '#fff7e6',
  },
  watchmaker: {
    bgA: '#f0f5ee',
    bgB: '#d7e5db',
    pattern: 'brass',
    plateColors: ['#e7c26a', '#d4a94f', '#f0d489', '#c79b42', '#e7c26a', '#d4a94f'],
    plateEdge: '#6b4a12',
    plateHi: '#fff3c4',
    plateText: 'rgba(72,45,8,0.6)',
    shadow: 'rgba(38,56,44,0.24)',
    trayBg: '#14342c',
    trayEdge: '#06201a',
    trayHi: 'rgba(190,242,220,0.22)',
    traySlot: 'rgba(190,242,220,0.14)',
    trayEmpty: 'rgba(190,242,220,0.34)',
    accent: '#b45309',
    dark: false,
    pillBg: 'rgba(8,42,34,0.82)',
    pillFg: '#ecfdf5',
  },
  cockpit: {
    bgA: '#0b1426',
    bgB: '#152742',
    pattern: 'steel',
    plateColors: ['#3d5272', '#314563', '#4b6385', '#293b56', '#3d5272', '#314563'],
    plateEdge: '#070d18',
    plateHi: '#bae6fd',
    plateText: 'rgba(224,242,254,0.64)',
    shadow: 'rgba(0,0,0,0.42)',
    trayBg: '#060d19',
    trayEdge: '#02060d',
    trayHi: 'rgba(125,211,252,0.22)',
    traySlot: 'rgba(125,211,252,0.12)',
    trayEmpty: 'rgba(125,211,252,0.34)',
    accent: '#38bdf8',
    dark: true,
    pillBg: 'rgba(3,10,22,0.84)',
    pillFg: '#e0f2fe',
  },
};

interface ScrewLook {
  edge: string;
  main: string;
  hi: string;
  mid: string;
}

const SCREW_LOOKS: Record<ScrewColor, ScrewLook> = {
  coral: { edge: '#881337', main: '#fb7185', mid: '#e11d48', hi: '#ffe4e6' },
  sky: { edge: '#0c4a6e', main: '#38bdf8', mid: '#0284c7', hi: '#e0f2fe' },
  gold: { edge: '#78350f', main: '#fbbf24', mid: '#d97706', hi: '#fef3c7' },
  leaf: { edge: '#14532d', main: '#4ade80', mid: '#16a34a', hi: '#dcfce7' },
};

interface BestRecord {
  score: number;
  stars: number;
}

type ModalMode = 'none' | 'clear' | 'fail' | 'done';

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
  life: number;
  max: number;
  color: string;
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

interface FallGhost {
  cx: number;
  cy: number;
  pts: Array<{ dx: number; dy: number }>;
  colorA: string;
  colorB: string;
  edge: string;
  hi: string;
  pattern: PackLook['pattern'];
  life: number;
  max: number;
  vy: number;
  vx: number;
  rot: number;
  vr: number;
}

interface Banner {
  text: string;
  sub: string;
  color: string;
  life: number;
  max: number;
}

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

function sanitizeBest(raw: unknown): BestRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<BestRecord>;
  if (typeof o.score !== 'number' || !Number.isFinite(o.score) || o.score <= 0) return null;
  return {
    score: Math.round(o.score),
    stars: typeof o.stars === 'number' && Number.isFinite(o.stars) ? clamp(Math.round(o.stars), 0, 9) : 0,
  };
}

function polygonCentroid(points: readonly Point[]): { x: number; y: number } {
  let x = 0;
  let y = 0;
  for (const p of points) {
    x += p.x;
    y += p.y;
  }
  const n = Math.max(1, points.length);
  return { x: x / n, y: y / n };
}

export function bootPhysicsScrew({ brand, game }: BootPhysicsScrewConfig): void {
  const initial = createStatePhysicsScrew(newSeed(), game);
  const cfg: ConfigPhysicsScrew = { pack: initial.pack, tray: initial.trayMode };
  const packSpec = SCREW_PACKS[cfg.pack];
  const look = LOOKS[cfg.pack];
  const trayLabel = cfg.tray === 'four' ? '四槽工具盘' : '五槽工具盘';
  const modeTag = `${packSpec.name} · ${trayLabel}`;

  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: cfg.pack === 'cockpit' ? 'pulse' : 'calm' });
  const bestSlot = `physics-screw:best:${cfg.pack}:${cfg.tray}`;
  let best = sanitizeBest(store.load<unknown>(bestSlot, null));
  let isNewBest = false;

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#ctrl-tip');
  const levelEl = $('#level');
  const starsEl = $('#stars');
  const heartsEl = $('#hearts');
  const scoreEl = $('#score');
  const btnHint = $<HTMLButtonElement>('#btn-hint');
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
  stageEl.dataset.tray = cfg.tray;

  let state: StatePhysicsScrew = initial;
  let modalMode: ModalMode = 'none';
  let pendingTimer: number | undefined;
  let pendingToken = 0;
  let tipVisible = true;
  let hintOn = false;
  let hintId: string | null = null;
  let hoverId: string | null = null;
  let lastHud = '';
  let visualMs = 0;
  let tapPoint: { x: number; y: number } = { x: W / 2, y: H / 2 };

  const particles: Particle[] = [];
  const popups: Popup[] = [];
  const rings: Ring[] = [];
  const fallGhosts: FallGhost[] = [];
  let shakeMs = 0;
  let shakeMax = 1;
  let shakeAmp = 0;
  let flashMs = 0;
  let flashMax = 1;
  let flashColor = 'rgba(244,63,94,0.3)';
  let banner: Banner | null = null;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
      onTheme: () => draw(),
      onBack: () => {
        if (dialog.isOpen) return false;
        if (hoverId) {
          hoverId = null;
          stageEl.classList.remove('is-screw');
          return true;
        }
        return false;
      },
    },
  });

  function levelDef(): ScrewLevelDef {
    return physicsScrewLevel(state.pack, state.levelIndex);
  }

  function byIdMap(): Map<string, ScrewDef> {
    return new Map(physicsScrewAll(levelDef()).map((s) => [s.id, s]));
  }

  function screenX(wx: number): number {
    return W / 2 + (wx - 180) * SX;
  }

  function screenY(wy: number): number {
    return BOARD_TOP + wy * SY;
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

  function updateHint(): void {
    if (!hintOn) {
      hintId = null;
      return;
    }
    const visible = new Set(physicsScrewVisibleIds(state));
    const removed = new Set(state.removedScrews);
    const sol = physicsScrewSolution(state.pack, state.levelIndex, state.trayMode) ?? [];
    hintId = sol.find((id) => visible.has(id) && !removed.has(id)) ?? [...visible][0] ?? null;
  }

  function toggleHint(): void {
    if (dialog.isOpen) return;
    hintOn = !hintOn;
    sfx.unlock();
    sfx.play('click');
    updateHint();
    lastHud = '';
    updateHud();
    syncDataset();
    if (hintOn && hintId) setTip('发亮的那颗螺丝现在就能拆 · 跟着光圈走', true);
  }

  // ---------- HUD & dataset ----------

  function updateHud(): void {
    const sig = `${state.phase}:${state.levelIndex}:${state.score}:${state.totalStars}:${state.hearts}:${state.combo}:${hintOn}:${hintId ?? ''}:${best ? `${best.score}:${best.stars}` : ''}`;
    if (sig === lastHud) return;
    lastHud = sig;
    setText(levelEl, `${state.levelIndex + 1}/${state.levelCount}`);
    setText(starsEl, `${state.totalStars}/9`);
    setText(heartsEl, '♥'.repeat(state.hearts) + '♡'.repeat(Math.max(0, state.maxHearts - state.hearts)));
    heartsEl.setAttribute('aria-label', `剩余 ${state.hearts} 颗心`);
    setText(scoreEl, `${state.score}`);
    btnHint.setAttribute('aria-pressed', hintOn ? 'true' : 'false');
    btnHint.textContent = hintOn ? '隐藏提示' : '提示';
  }

  function syncDataset(): void {
    stageEl.dataset.phase = state.phase;
    stageEl.dataset.level = String(state.levelIndex + 1);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.hearts = String(state.hearts);
    stageEl.dataset.stars = String(state.totalStars);
    stageEl.dataset.combo = String(state.combo);
    stageEl.dataset.trayCount = String(state.trayColors.length);
    stageEl.dataset.trayCapacity = String(state.trayCapacity);
    stageEl.dataset.removedPlates = String(state.removedPlates.length);
    stageEl.dataset.hint = hintOn ? '1' : '0';
    stageEl.dataset.hintId = hintId ?? '';
    if (hintOn && hintId) {
      const hintScrew = physicsScrewAll(levelDef()).find((s) => s.id === hintId);
      stageEl.dataset.hintPos = hintScrew
        ? `${Math.round(screenX(hintScrew.x) * 10) / 10},${Math.round(screenY(hintScrew.y) * 10) / 10}`
        : '';
    } else {
      stageEl.dataset.hintPos = '';
    }
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
    let visible = 0;
    try {
      visible = physicsScrewVisibleIds(state).length;
    } catch {
      visible = 0;
    }
    stageEl.dataset.visible = String(visible);
  }

  function publishProbe(): void {
    stageEl.dataset.vstage = JSON.stringify(view.probe());
  }

  // ---------- effects ----------

  function addRing(x: number, y: number, color: string, r0: number, r1: number, ms: number, lw = 3): void {
    rings.push({ x, y, life: 0, max: ms, color, r0, r1, lw });
  }

  function addPopup(x: number, y: number, text: string, color: string, ms = 900, size = 16): void {
    popups.push({ x, y, text, life: 0, max: ms, color, size });
  }

  function burst(x: number, y: number, colors: string[], count: number, speed = 180, round = true): void {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * TAU + Math.random() * 0.8;
      const v = speed * (0.4 + Math.random() * 0.8);
      const life = 460 + Math.random() * 420;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 60,
        life,
        max: life,
        size: 3 + Math.random() * 4,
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

  function spawnGhosts(plateIds: readonly string[]): void {
    const def = levelDef();
    for (const id of plateIds) {
      const plate = def.plates.find((p) => p.id === id);
      if (!plate) continue;
      const c = polygonCentroid(plate.points);
      const cx = screenX(c.x);
      const cy = screenY(c.y);
      const pts = plate.points.map((p) => ({ dx: screenX(p.x) - cx, dy: screenY(p.y) - cy }));
      fallGhosts.push({
        cx,
        cy,
        pts,
        colorA: plateColor(plate),
        colorB: plateColor2(plate),
        edge: look.plateEdge,
        hi: look.plateHi,
        pattern: look.pattern,
        life: 0,
        max: 640,
        vy: 90 + Math.random() * 60,
        vx: (Math.random() - 0.5) * 90,
        rot: 0,
        vr: (Math.random() - 0.5) * 3.6,
      });
    }
  }

  function stepEffects(dtMs: number): void {
    visualMs += dtMs;
    const dt = dtMs / 1000;
    for (let i = popups.length - 1; i >= 0; i -= 1) {
      const p = popups[i]!;
      p.life += dtMs;
      p.y -= dtMs * 0.024;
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
      p.vy += 460 * dt;
      p.vx *= Math.exp(-1.4 * dt);
      p.rot += p.vr * dt;
    }
    for (let i = fallGhosts.length - 1; i >= 0; i -= 1) {
      const g = fallGhosts[i]!;
      g.life += dtMs;
      if (g.life >= g.max) {
        fallGhosts.splice(i, 1);
        continue;
      }
      g.vy += 980 * dt;
      g.cx += g.vx * dt;
      g.cy += g.vy * dt;
      g.rot += g.vr * dt;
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
    fallGhosts.length = 0;
    shakeMs = 0;
    flashMs = 0;
    banner = null;
  }

  // ---------- transitions ----------

  function commitBest(): void {
    const summary = physicsScrewSummary(state);
    if (!best || state.score > best.score || (state.score === best.score && summary.stars > best.stars)) {
      best = { score: state.score, stars: summary.stars };
      store.save(bestSlot, best);
      isNewBest = true;
    }
  }

  function openModal(kind: ModalMode): void {
    modalMode = kind;
    setTip('', false);
    stageEl.dataset.modalOpen = '1';
    dialog.open();
  }

  function showClearModal(): void {
    if (state.phase !== 'level-clear' || dialog.isOpen) return;
    const def = levelDef();
    setText(modalEyebrow, state.levelStars === 3 ? 'SPOTLESS CLEAR' : 'LEVEL CLEAR');
    setText(modalTitle, state.levelStars === 3 ? '零失误拆板！' : '板子掉光啦！');
    setText(modalText, `${def.name} · ${state.levelStars} 星通关 · 连击最高 ×${state.maxCombo} · 当前 ${state.score} 分`);
    setText(modalScore, `${state.score}${isNewBest ? ' · 新纪录' : ''}`);
    setText(modalBest, best ? `${best.stars}★ ${best.score}` : '—');
    setText(modalPrimary, state.levelIndex + 1 >= state.levelCount ? '看总结' : '下一关');
    setText(modalSecondary, '从头开始');
    openModal('clear');
  }

  function showFailModal(): void {
    if (state.phase !== 'failed' || dialog.isOpen) return;
    setText(modalEyebrow, 'TRAY FULL');
    setText(modalTitle, '工具盘塞满了！');
    setText(
      modalText,
      `${levelDef().hint} 还剩 ${state.hearts} 颗心，换个顺序再拆一次。`,
    );
    setText(modalScore, `${state.score}`);
    setText(modalBest, best ? `${best.stars}★ ${best.score}` : '—');
    setText(modalPrimary, '重试本关');
    setText(modalSecondary, '从头开始');
    openModal('fail');
  }

  function showDoneModal(cleared: boolean): void {
    const summary = physicsScrewSummary(state);
    setText(modalEyebrow, cleared ? 'ALL CLEAR' : 'GAME OVER');
    setText(modalTitle, cleared ? '九关全部拆完！' : '挑战结束');
    setText(
      modalText,
      cleared
        ? `${packSpec.name} · ${trayLabel}：拿下 ${summary.stars} / 9 颗星，最高连击 ×${summary.maxCombo}${isNewBest ? '，刷新最佳纪录！' : '。'}`
        : `${packSpec.name} · ${trayLabel}：三颗心用完了，这次拆下 ${summary.stars} 颗星、拿到 ${state.score} 分。`,
    );
    setText(modalScore, `${state.score}${isNewBest ? ' · 新纪录' : ''}`);
    setText(modalBest, best ? `${best.stars}★ ${best.score}` : '—');
    setText(modalPrimary, '再来一局');
    setText(modalSecondary, '从头开始');
    openModal('done');
  }

  function handleEvents(events: readonly ScrewEvent[]): void {
    const gradeIndex = (c: ScrewColor): number => Math.max(0, SCREW_COLORS.indexOf(c));
    for (const ev of events) {
      if (ev.type === 'tap') {
        sfx.play('place', { semitone: gradeIndex(ev.color) * 2 });
        hapticCue('tap');
        const sl = SCREW_LOOKS[ev.color];
        addRing(tapPoint.x, tapPoint.y, sl.main, 6, 26, 300);
        burst(tapPoint.x, tapPoint.y, [sl.main, sl.hi], 6, 110, false);
      } else if (ev.type === 'match') {
        const sl = SCREW_LOOKS[ev.color];
        burst(tapPoint.x, tapPoint.y, [sl.main, sl.hi, '#ffffff'], 24, 220);
        addRing(tapPoint.x, tapPoint.y, sl.main, 10, 58, 460, 4);
        addPopup(tapPoint.x, tapPoint.y - 24, `同色三连 +${ev.score}`, sl.hi, 1100, 17);
        sfx.play('match', { semitone: Math.min(12, ev.combo * 2) });
        hapticCue(ev.combo >= 3 ? 'combo' : 'success');
      } else if (ev.type === 'plate') {
        spawnGhosts(ev.plates);
        const def = levelDef();
        const first = def.plates.find((p) => p.id === ev.plates[0]);
        const c = first ? polygonCentroid(first.points) : { x: 180, y: 260 };
        const px = screenX(c.x);
        const py = screenY(c.y);
        addRing(px, py, look.accent, 16, 86, 460, 4);
        burst(px, py, [look.plateColors[0]!, look.plateHi, look.accent], 18, 200, false);
        addPopup(px, py - 16, `整板掉落 +60`, look.dark ? '#fde68a' : '#b45309', 1100, 16);
        shake(3.5, 180);
        sfx.play('slide');
        hapticCue('success');
        if (ev.revealed.length > 0) {
          addPopup(W / 2, 112, `露出 ${ev.revealed.length} 颗螺丝`, look.dark ? '#7dd3fc' : '#0e7490', 900, 13);
        }
      } else if (ev.type === 'clear') {
        const def = levelDef();
        const c = polygonCentroid(def.plates[def.plates.length - 1]?.points ?? [{ x: 180, y: 260 }]);
        burst(screenX(c.x), screenY(c.y), [look.accent, '#fde047', '#fb7185', '#ffffff', look.plateHi], 36, 250);
        banner = {
          text: state.levelStars === 3 ? '三星过关！' : '过关！',
          sub: `本关 +${ev.score} 分 · 连击 ×${state.maxCombo}`,
          color: state.levelStars === 3 ? '#f59e0b' : look.dark ? '#7dd3fc' : '#b45309',
          life: 0,
          max: 900,
        };
        flash('rgba(253,224,71,0.22)', 260);
        sfx.play(state.levelStars === 3 ? 'record' : 'win');
        hapticCue(state.levelStars === 3 ? 'record' : 'success');
        setTip('', false);
        schedule(showClearModal, 700);
      } else if (ev.type === 'fail') {
        flash('rgba(244,63,94,0.32)', 320);
        shake(7, 340);
        sfx.play('fail');
        hapticCue('fail');
        addPopup(W / 2, 190, '工具盘满了！', '#f87171', 1000, 18);
        banner = { text: '哎呀！', sub: '换个顺序拆', color: '#f87171', life: 0, max: 700 };
        setTip('', false);
        if (state.phase === 'failed') schedule(showFailModal, 600);
      } else if (ev.type === 'next') {
        sfx.play('select');
      } else if (ev.type === 'done') {
        commitBest();
        if (!ev.cleared) schedule(() => showDoneModal(false), 640);
        else schedule(() => showDoneModal(true), 180);
        if (ev.cleared && isNewBest) {
          sfx.play('record');
          hapticCue('record');
        }
      } else if (ev.type === 'invalid') {
        sfx.play('bump');
      }
    }
    if (state.phase !== 'playing') {
      hoverId = null;
      stageEl.classList.remove('is-screw');
    }
    updateHint();
    updateHud();
    syncDataset();
  }

  function findScrewAt(lx: number, ly: number): ScrewDef | null {
    const visible = physicsScrewVisibleIds(state);
    const map = byIdMap();
    let bestScrew: ScrewDef | null = null;
    let bestDist = SCREW_HIT_R;
    for (const id of visible) {
      const s = map.get(id);
      if (!s) continue;
      const d = Math.hypot(lx - screenX(s.x), ly - screenY(s.y));
      if (d < bestDist) {
        bestDist = d;
        bestScrew = s;
      }
    }
    return bestScrew;
  }

  function tapScrew(id: string): void {
    if (dialog.isOpen || state.phase !== 'playing') return;
    const map = byIdMap();
    const s = map.get(id);
    if (s) {
      tapPoint = { x: screenX(s.x), y: screenY(s.y) };
    }
    const res = dispatchPhysicsScrew(state, { type: 'tap', screwId: id });
    if (res.state === state) {
      sfx.play('bump');
      addRing(tapPoint.x, tapPoint.y, 'rgba(255,255,255,0.7)', 4, 20, 220);
      return;
    }
    state = res.state;
    handleEvents(res.events);
    if (state.phase === 'playing') {
      const next = findScrewAt(tapPoint.x, tapPoint.y);
      hoverId = next ? next.id : null;
      stageEl.classList.toggle('is-screw', hoverId !== null);
      if (hintOn && hintId) setTip('发亮的那颗螺丝现在就能拆', true);
    }
  }

  function retryLevel(): void {
    if (state.phase !== 'failed') return;
    clearPending();
    dialog.close();
    modalMode = 'none';
    stageEl.dataset.modalOpen = '0';
    const res = dispatchPhysicsScrew(state, { type: 'retry' });
    state = res.state;
    resetFx();
    hoverId = null;
    stageEl.classList.remove('is-screw');
    handleEvents(res.events);
    setTip(TIP_DEFAULT, true);
  }

  function advanceNext(): void {
    if (state.phase !== 'level-clear') return;
    clearPending();
    dialog.close();
    modalMode = 'none';
    stageEl.dataset.modalOpen = '0';
    const res = dispatchPhysicsScrew(state, { type: 'next' });
    state = res.state;
    resetFx();
    hoverId = null;
    stageEl.classList.remove('is-screw');
    handleEvents(res.events);
    if (state.phase === 'playing') {
      setTip(TIP_DEFAULT, true);
      chrome.toast(`${levelDef().name}：${levelDef().hint}`, 2600);
    }
  }

  const TIP_DEFAULT = '轻点露出来的螺丝 · 同色三颗自动清空';

  function newGame(): void {
    clearPending();
    dialog.close();
    modalMode = 'none';
    stageEl.dataset.modalOpen = '0';
    resetFx();
    isNewBest = false;
    hintOn = false;
    hintId = null;
    hoverId = null;
    stageEl.classList.remove('is-screw');
    state = createStatePhysicsScrew(newSeed(), cfg);
    lastHud = '';
    updateHud();
    syncDataset();
    setTip(TIP_DEFAULT, true);
    draw();
    chrome.toast(`${packSpec.name} · ${trayLabel} — ${levelDef().name}：${levelDef().hint}`, 2800);
  }

  // ---------- pointer & keys ----------

  function logicalFromEvent(e: PointerEvent): { x: number; y: number } {
    return view.clientToLogical(e.clientX, e.clientY, stageEl.getBoundingClientRect());
  }

  function updateHover(lx: number, ly: number): void {
    if (state.phase !== 'playing' || dialog.isOpen) {
      hoverId = null;
    } else {
      hoverId = findScrewAt(lx, ly)?.id ?? null;
    }
    stageEl.classList.toggle('is-screw', hoverId !== null);
  }

  stageEl.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const p = logicalFromEvent(e);
    const prev = hoverId;
    updateHover(p.x, p.y);
    if (prev !== hoverId) syncDataset();
  });
  stageEl.addEventListener('pointerleave', () => {
    if (hoverId === null) return;
    hoverId = null;
    stageEl.classList.remove('is-screw');
  });
  stageEl.addEventListener('pointerdown', (e) => {
    if (dialog.isOpen || state.phase !== 'playing') return;
    e.preventDefault();
    sfx.unlock();
    setTip('', false);
    const p = logicalFromEvent(e);
    const screw = findScrewAt(p.x, p.y);
    if (screw) {
      tapScrew(screw.id);
    } else {
      sfx.play('bump');
      addRing(p.x, p.y, 'rgba(255,255,255,0.78)', 3, 18, 240);
      addPopup(p.x, p.y - 12, '点露出来的螺丝帽', look.dark ? '#e0f2fe' : '#7c2d12', 760, 13);
    }
  });
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());

  btnHint.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleHint();
  });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'r' || k === 'R') {
      if (!e.repeat) newGame();
      return;
    }
    if (dialog.isOpen) return;
    if (k === 'h' || k === 'H') {
      if (!e.repeat) toggleHint();
    }
  });

  modalPrimary.addEventListener('click', () => {
    sfx.play('click');
    if (modalMode === 'clear') advanceNext();
    else if (modalMode === 'fail') retryLevel();
    else if (modalMode === 'done') newGame();
  });
  modalSecondary.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- simulation loop ----------

  function stepSim(dtMs: number): void {
    if (dialog.isOpen) return;
    stepEffects(dtMs);
  }

  // ---------- drawing ----------

  function plateColor(plate: ScrewPlateDef): string {
    const idx = Math.max(0, levelDef().plates.findIndex((p) => p.id === plate.id));
    return look.plateColors[idx % look.plateColors.length]!;
  }

  function plateColor2(plate: ScrewPlateDef): string {
    const idx = Math.max(0, levelDef().plates.findIndex((p) => p.id === plate.id));
    return look.plateColors[(idx + 2) % look.plateColors.length]!;
  }

  function drawBackground(c: CanvasRenderingContext2D, t: number): void {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, look.bgA);
    g.addColorStop(1, look.bgB);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);

    if (look.pattern === 'wood') {
      c.save();
      c.strokeStyle = 'rgba(138,90,43,0.1)';
      c.lineWidth = 1.5;
      for (let y = 30; y < H; y += 76) {
        c.beginPath();
        c.moveTo(0, y);
        c.bezierCurveTo(90, y + 8, 220, y - 8, W, y + 2);
        c.stroke();
      }
      for (let i = 0; i < 14; i += 1) {
        const x = (i * 67) % W;
        const y = 60 + ((i * 89) % 380);
        c.fillStyle = 'rgba(180,120,60,0.18)';
        c.beginPath();
        c.arc(x, y, 1.6 + (i % 3), 0, TAU);
        c.fill();
      }
      c.restore();
    } else if (look.pattern === 'brass') {
      c.save();
      // faint clockwork circles behind the board
      c.translate(W - 46, 120);
      c.strokeStyle = 'rgba(15,118,110,0.16)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, 58, 0, TAU);
      c.stroke();
      c.beginPath();
      c.arc(0, 0, 44, 0, TAU);
      c.stroke();
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * TAU;
        c.beginPath();
        c.moveTo(Math.cos(a) * 46, Math.sin(a) * 46);
        c.lineTo(Math.cos(a) * 54, Math.sin(a) * 54);
        c.stroke();
      }
      c.rotate(t * 0.00012);
      c.strokeStyle = 'rgba(180,83,9,0.22)';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, 0, 26, 0, TAU);
      c.stroke();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * TAU;
        c.beginPath();
        c.moveTo(Math.cos(a) * 26, Math.sin(a) * 26);
        c.lineTo(Math.cos(a) * 35, Math.sin(a) * 35);
        c.stroke();
      }
      c.restore();
      c.save();
      c.strokeStyle = 'rgba(15,118,110,0.12)';
      c.lineWidth = 1;
      for (let i = 0; i < 5; i += 1) {
        c.beginPath();
        c.arc(52, 420, 22 + i * 13, 0, TAU);
        c.stroke();
      }
      c.restore();
    } else {
      c.save();
      for (let i = 0; i < 34; i += 1) {
        const x = (i * 97 + 13) % W;
        const y = 28 + ((i * 53) % 390);
        const tw = 0.35 + 0.4 * Math.sin(t * 0.0018 + i * 1.7);
        c.fillStyle = `rgba(191,219,254,${tw.toFixed(3)})`;
        c.beginPath();
        c.arc(x, y, i % 5 === 0 ? 1.6 : 1, 0, TAU);
        c.fill();
      }
      c.strokeStyle = 'rgba(56,189,248,0.1)';
      c.lineWidth = 1;
      for (let x = 0; x <= W; x += 30) {
        c.beginPath();
        c.moveTo(x + 0.5, 46);
        c.lineTo(x + 0.5, 440);
        c.stroke();
      }
      for (let y = 46; y <= 440; y += 30) {
        c.beginPath();
        c.moveTo(0, y + 0.5);
        c.lineTo(W, y + 0.5);
        c.stroke();
      }
      c.strokeStyle = 'rgba(56,189,248,0.35)';
      c.lineWidth = 1.6;
      for (const [cx, cy] of [
        [16, 46],
        [W - 16, 46],
        [16, 436],
        [W - 16, 436],
      ] as const) {
        c.beginPath();
        c.moveTo(cx - 7, cy);
        c.lineTo(cx + 7, cy);
        c.moveTo(cx, cy - 7);
        c.lineTo(cx, cy + 7);
        c.stroke();
      }
      c.restore();
    }
  }

  function tracePlate(c: CanvasRenderingContext2D, plate: ScrewPlateDef): { cx: number; cy: number } {
    const pts = plate.points;
    c.beginPath();
    pts.forEach((p, i) => {
      const x = screenX(p.x);
      const y = screenY(p.y);
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    });
    c.closePath();
    const cw = polygonCentroid(pts);
    return { cx: screenX(cw.x), cy: screenY(cw.y) };
  }

  function drawPlate(c: CanvasRenderingContext2D, plate: ScrewPlateDef): void {
    const colA = plateColor(plate);
    const colB = plateColor2(plate);
    c.save();
    // drop shadow
    c.save();
    c.translate(3, 4);
    tracePlate(c, plate);
    c.fillStyle = look.shadow;
    c.fill();
    c.restore();

    tracePlate(c, plate);
    const minX = Math.min(...plate.points.map((p) => screenX(p.x)));
    const maxX = Math.max(...plate.points.map((p) => screenX(p.x)));
    const minY = Math.min(...plate.points.map((p) => screenY(p.y)));
    const maxY = Math.max(...plate.points.map((p) => screenY(p.y)));
    const g = c.createLinearGradient(minX, minY, maxX, maxY);
    g.addColorStop(0, colA);
    g.addColorStop(0.55, colB);
    g.addColorStop(1, colA);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = look.plateEdge;
    c.lineWidth = 3;
    c.lineJoin = 'round';
    c.stroke();

    // clip texture inside the plate
    c.save();
    tracePlate(c, plate);
    c.clip();
    if (look.pattern === 'wood') {
      c.strokeStyle = 'rgba(92,52,14,0.22)';
      c.lineWidth = 1.4;
      for (let y = minY + 12; y < maxY; y += 24) {
        c.beginPath();
        c.moveTo(minX, y);
        c.bezierCurveTo(minX + (maxX - minX) * 0.3, y + 5, minX + (maxX - minX) * 0.7, y - 5, maxX, y + 2);
        c.stroke();
      }
      c.fillStyle = 'rgba(255,236,205,0.4)';
      c.beginPath();
      c.ellipse((minX + maxX) / 2, minY + 16, (maxX - minX) * 0.34, 5, 0, 0, TAU);
      c.fill();
    } else if (look.pattern === 'brass') {
      c.strokeStyle = 'rgba(255,248,220,0.26)';
      c.lineWidth = 1.2;
      for (let x = minX - 30; x < maxX + 30; x += 16) {
        c.beginPath();
        c.moveTo(x, minY);
        c.lineTo(x + 42, maxY);
        c.stroke();
      }
      c.fillStyle = 'rgba(120,77,15,0.28)';
      for (const [px, py] of [
        [minX + 12, minY + 12],
        [maxX - 12, minY + 12],
        [minX + 12, maxY - 12],
        [maxX - 12, maxY - 12],
      ] as const) {
        c.beginPath();
        c.arc(px, py, 2.6, 0, TAU);
        c.fill();
      }
    } else {
      c.strokeStyle = 'rgba(125,211,252,0.16)';
      c.lineWidth = 1.2;
      for (let x = minX - 30; x < maxX + 30; x += 22) {
        c.beginPath();
        c.moveTo(x, minY);
        c.lineTo(x + 28, maxY);
        c.stroke();
      }
      // caution stripe strip at bottom
      c.save();
      c.beginPath();
      c.rect(minX, maxY - 12, maxX - minX, 10);
      c.clip();
      c.fillStyle = 'rgba(251,191,36,0.38)';
      for (let x = minX - 20; x < maxX + 20; x += 18) {
        c.beginPath();
        c.moveTo(x, maxY);
        c.lineTo(x + 8, maxY);
        c.lineTo(x + 16, maxY - 12);
        c.lineTo(x + 8, maxY - 12);
        c.closePath();
        c.fill();
      }
      c.restore();
    }
    c.restore();

    // top bevel line
    c.save();
    tracePlate(c, plate);
    c.strokeStyle = look.plateHi;
    c.globalAlpha = 0.55;
    c.lineWidth = 1.2;
    c.stroke();
    c.restore();
    c.restore();
  }

  function drawScrew(c: CanvasRenderingContext2D, s: ScrewDef, t: number, visible: boolean): void {
    if (!visible) return;
    const x = screenX(s.x);
    const y = screenY(s.y);
    const sl = SCREW_LOOKS[s.color];
    const hovered = s.id === hoverId;
    const hinted = hintOn && s.id === hintId;
    const r = hovered ? 14.5 : 13;
    c.save();

    if (hinted) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.008);
      c.save();
      c.strokeStyle = look.dark ? '#fde047' : '#d97706';
      c.lineWidth = 3;
      c.globalAlpha = 0.55 + 0.4 * pulse;
      c.beginPath();
      c.arc(x, y, r + 6 + pulse * 3.5, 0, TAU);
      c.stroke();
      c.fillStyle = look.dark ? '#fde047' : '#b45309';
      c.beginPath();
      c.moveTo(x - 5, y - r - 17 - pulse * 2.5);
      c.lineTo(x + 5, y - r - 17 - pulse * 2.5);
      c.lineTo(x, y - r - 9 - pulse * 2.5);
      c.closePath();
      c.fill();
      c.restore();
    }
    if (hovered) {
      c.fillStyle = look.dark ? 'rgba(125,211,252,0.25)' : 'rgba(255,255,255,0.45)';
      c.beginPath();
      c.arc(x, y, r + 6, 0, TAU);
      c.fill();
    }

    // drop shadow
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.beginPath();
    c.ellipse(x + 1.5, y + 3, r, r * 0.92, 0, 0, TAU);
    c.fill();

    // metal outer ring
    const mg = c.createLinearGradient(x - r, y - r, x + r, y + r);
    mg.addColorStop(0, '#f8fafc');
    mg.addColorStop(0.45, '#cbd5e1');
    mg.addColorStop(1, '#64748b');
    c.fillStyle = mg;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(15,23,42,0.55)';
    c.lineWidth = 1.6;
    c.stroke();

    // colored cap
    const cg = c.createRadialGradient(x - r * 0.28, y - r * 0.3, 1.5, x, y, r * 0.82);
    cg.addColorStop(0, sl.hi);
    cg.addColorStop(0.38, sl.main);
    cg.addColorStop(1, sl.mid);
    c.fillStyle = cg;
    c.beginPath();
    c.arc(x, y, r * 0.76, 0, TAU);
    c.fill();
    c.strokeStyle = sl.edge;
    c.lineWidth = 1.4;
    c.stroke();

    // Phillips cross slot
    c.save();
    c.translate(x, y);
    c.rotate(hovered ? 0.45 : 0.18);
    c.lineCap = 'round';
    c.strokeStyle = sl.edge;
    c.globalAlpha = 0.8;
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(-r * 0.42, 0);
    c.lineTo(r * 0.42, 0);
    c.moveTo(0, -r * 0.42);
    c.lineTo(0, r * 0.42);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.7)';
    c.globalAlpha = 0.55;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-r * 0.38, -1.4);
    c.lineTo(r * 0.38, -1.4);
    c.moveTo(-1.4, -r * 0.38);
    c.lineTo(-1.4, r * 0.38);
    c.stroke();
    c.restore();

    // glossy arc
    c.strokeStyle = 'rgba(255,255,255,0.68)';
    c.lineWidth = 1.5;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(x, y, r * 0.88, Math.PI * 1.08, Math.PI * 1.55);
    c.stroke();
    c.restore();
  }

  function drawGhost(c: CanvasRenderingContext2D, g: FallGhost): void {
    const k = clamp(g.life / g.max, 0, 1);
    c.save();
    c.translate(g.cx, g.cy);
    c.rotate(g.rot);
    c.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
    c.beginPath();
    g.pts.forEach((p, i) => {
      if (i === 0) c.moveTo(p.dx, p.dy);
      else c.lineTo(p.dx, p.dy);
    });
    c.closePath();
    const grad = c.createLinearGradient(-80, -60, 80, 60);
    grad.addColorStop(0, g.colorA);
    grad.addColorStop(1, g.colorB);
    c.fillStyle = grad;
    c.fill();
    c.strokeStyle = g.edge;
    c.lineWidth = 3;
    c.lineJoin = 'round';
    c.stroke();
    c.strokeStyle = g.hi;
    c.globalAlpha *= 0.55;
    c.lineWidth = 1.2;
    c.stroke();
    c.restore();
  }

  function drawTray(c: CanvasRenderingContext2D): void {
    const x = 18;
    const y = TRAY_Y;
    const w = W - 36;
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.2)';
    rr(c, x + 1, y + 3, w, TRAY_H, 16);
    c.fill();
    rr(c, x, y, w, TRAY_H, 16);
    const g = c.createLinearGradient(0, y, 0, y + TRAY_H);
    g.addColorStop(0, look.trayBg);
    g.addColorStop(1, look.trayEdge);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = look.dark ? 'rgba(125,211,252,0.45)' : 'rgba(255,255,255,0.34)';
    c.lineWidth = 1.5;
    c.stroke();
    c.save();
    c.strokeStyle = look.trayHi;
    c.lineWidth = 1;
    rr(c, x + 3, y + 3, w - 6, TRAY_H - 6, 14);
    c.stroke();
    c.restore();

    // label
    c.save();
    c.font = `700 10.5px ${FONT}`;
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillStyle = 'rgba(255,248,235,0.86)';
    c.fillText(`工具盘 ${state.trayColors.length}/${state.trayCapacity}`, x + 14, y + 14);
    c.textAlign = 'right';
    if (state.combo >= 2) {
      c.fillStyle = look.dark ? '#7dd3fc' : '#fde68a';
      c.font = `800 11px ${FONT}`;
      c.fillText(`连击 ×${state.combo}`, x + w - 14, y + 14);
    } else {
      c.fillStyle = 'rgba(255,248,235,0.55)';
      c.fillText('同色 ×3 自动清空', x + w - 14, y + 14);
    }
    c.restore();

    // slots
    const n = state.trayCapacity;
    const slotR = 11.5;
    const gap = 8;
    const total = n * slotR * 2 + (n - 1) * gap;
    const startX = W / 2 - total / 2 + slotR;
    const cy = y + 42;
    for (let i = 0; i < n; i += 1) {
      const cx = startX + i * (slotR * 2 + gap);
      c.save();
      c.fillStyle = look.traySlot;
      c.beginPath();
      c.arc(cx, cy, slotR, 0, TAU);
      c.fill();
      const color = state.trayColors[i];
      if (color) {
        const sl = SCREW_LOOKS[color];
        const cg = c.createRadialGradient(cx - 3, cy - 3.5, 1.5, cx, cy, slotR);
        cg.addColorStop(0, sl.hi);
        cg.addColorStop(0.4, sl.main);
        cg.addColorStop(1, sl.mid);
        c.fillStyle = cg;
        c.beginPath();
        c.arc(cx, cy, slotR - 1, 0, TAU);
        c.fill();
        c.strokeStyle = sl.edge;
        c.lineWidth = 1.4;
        c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.62)';
        c.beginPath();
        c.ellipse(cx - 3, cy - 4, 3.2, 1.7, -0.6, 0, TAU);
        c.fill();
      } else {
        c.setLineDash([3, 3]);
        c.strokeStyle = look.trayEmpty;
        c.lineWidth = 1.4;
        c.beginPath();
        c.arc(cx, cy, slotR - 2, 0, TAU);
        c.stroke();
        c.setLineDash([]);
      }
      c.restore();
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
      c.globalAlpha = k < 0.15 ? k / 0.15 : 1 - Math.pow(Math.max(0, (k - 0.6) / 0.4), 2);
      c.font = `800 ${p.size}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 4;
      c.strokeStyle = 'rgba(15,23,42,0.66)';
      c.strokeText(p.text, p.x, p.y);
      c.fillStyle = p.color;
      c.fillText(p.text, p.x, p.y);
      c.restore();
    }
  }

  function drawBanner(c: CanvasRenderingContext2D): void {
    if (!banner) return;
    const k = clamp(banner.life / banner.max, 0, 1);
    const pop = k < 0.18 ? 0.72 + (k / 0.18) * 0.28 : 1;
    c.save();
    c.globalAlpha = k > 0.72 ? 1 - (k - 0.72) / 0.28 : 1;
    c.translate(W / 2, 214);
    c.scale(pop, pop);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `900 34px ${FONT}`;
    c.lineWidth = 8;
    c.strokeStyle = 'rgba(15,23,42,0.68)';
    c.strokeText(banner.text, 0, 0);
    c.fillStyle = banner.color;
    c.fillText(banner.text, 0, 0);
    if (banner.sub) {
      c.font = `700 13px ${FONT}`;
      c.lineWidth = 5;
      c.strokeStyle = 'rgba(15,23,42,0.62)';
      c.strokeText(banner.sub, 0, 30);
      c.fillStyle = '#f8fafc';
      c.fillText(banner.sub, 0, 30);
    }
    c.restore();
  }

  function drawPill(c: CanvasRenderingContext2D, x: number, y: number, text: string, align: 'left' | 'right' | 'center', h = 24): number {
    c.save();
    c.font = `700 11.5px ${FONT}`;
    const tw = c.measureText(text).width;
    const w = tw + 20;
    const left = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
    c.fillStyle = look.pillBg;
    rr(c, left, y, w, h, h / 2);
    c.fill();
    c.fillStyle = look.pillFg;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(text, left + 10, y + h / 2 + 0.5);
    c.restore();
    return w;
  }

  function drawHud(c: CanvasRenderingContext2D): void {
    drawPill(c, 14, 12, `${packSpec.name} · ${levelDef().name}`, 'left', 24);
    if (best) drawPill(c, W - 14, 40, `最佳 ${best.stars}★ · ${best.score}`, 'right', 20);
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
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
      sx = Math.sin(t * 0.23 + 1.1) * shakeAmp * k;
      sy = Math.cos(t * 0.31) * shakeAmp * k * 0.8;
    }

    const def = levelDef();
    const visible = new Set(physicsScrewVisibleIds(state));
    const removedPlates = new Set(state.removedPlates);
    const map = new Map(physicsScrewAll(def).map((s) => [s.id, s]));
    const plates = [...def.plates].filter((p) => !removedPlates.has(p.id)).sort((a, b) => a.layer - b.layer);

    c.save();
    c.translate(sx, sy);
    drawBackground(c, t);

    for (const plate of plates) drawPlate(c, plate);

    for (const id of visible) {
      const s = map.get(id);
      if (s) drawScrew(c, s, t, true);
    }
    for (const g of fallGhosts) drawGhost(c, g);

    drawTray(c);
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
      onError: (error) => console.error('[physics-screw] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 200 },
  );

  view.observe(stageEl, onViewportChange);
  newGame();
  loop.start();
  bindVisibilityPause(loop);
}