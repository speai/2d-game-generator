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
  PINBALL_BALL_R,
  PINBALL_BUMPER_COOLDOWN_MS,
  PINBALL_COMBO_WINDOW_MS,
  PINBALL_DRAIN_Y,
  createStateArcadePinball,
  dispatchArcadePinball,
  flipperSegments,
  getPinballDifficulty,
  getPinballTable,
  tickArcadePinball,
  type ArcadePinballEvent,
  type PinballDifficulty,
  type PinballTableId,
  type StateArcadePinball,
} from '@games/kernel-arcade-pinball';

export interface GameArcadePinballOptions {
  table?: PinballTableId;
  difficulty?: PinballDifficulty;
}

export interface BootArcadePinballConfig {
  brand: BrandConfig;
  game?: GameArcadePinballOptions;
}

const W = 360;
const H = 520;
const TAU = Math.PI * 2;
const FONT = 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';

interface TableTheme {
  bgTop: string;
  bgBot: string;
  frameA: string;
  frameB: string;
  frameEdge: string;
  playA: string;
  playB: string;
  rail: string;
  accent: string;
  accent2: string;
  text: string;
  textDim: string;
  flipper: string;
  flipperTip: string;
  flipperEdge: string;
  danger: string;
  bumperColors: readonly string[];
}

const TABLE_THEMES: Record<PinballTableId, TableTheme> = {
  aurora: {
    bgTop: '#050b1a',
    bgBot: '#0d1b3a',
    frameA: '#1c2f5c',
    frameB: '#0f1c3a',
    frameEdge: '#5eead4',
    playA: '#0a1730',
    playB: '#12245a',
    rail: '#38bdf8',
    accent: '#22d3ee',
    accent2: '#a78bfa',
    text: '#e0f2fe',
    textDim: '#8fa9cc',
    flipper: '#dbeafe',
    flipperTip: '#38bdf8',
    flipperEdge: '#1e3a8a',
    danger: '#fb7185',
    bumperColors: ['#38bdf8', '#a78bfa', '#f472b6', '#fbbf24', '#34d399', '#60a5fa'],
  },
  candy: {
    bgTop: '#1c0817',
    bgBot: '#3b0f2b',
    frameA: '#5a1a44',
    frameB: '#2c0d24',
    frameEdge: '#f9a8d4',
    playA: '#34102b',
    playB: '#5a183f',
    rail: '#fb7185',
    accent: '#f472b6',
    accent2: '#fde68a',
    text: '#fff1f2',
    textDim: '#d7a3bb',
    flipper: '#ffe4ef',
    flipperTip: '#fb7185',
    flipperEdge: '#831843',
    danger: '#f87171',
    bumperColors: ['#f472b6', '#fbbf24', '#fb7185', '#c084fc', '#34d399', '#fde047'],
  },
};

interface BestRecord {
  score: number;
  maxCombo: number;
  bumperHits: number;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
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
  shape: 'dot' | 'rect';
}

interface TrailPoint {
  x: number;
  y: number;
  age: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function withAlpha(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
}

function sanitizeBest(raw: unknown): BestRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<BestRecord>;
  if (typeof o.score !== 'number' || !Number.isFinite(o.score) || o.score <= 0) return null;
  return {
    score: Math.floor(o.score),
    maxCombo: typeof o.maxCombo === 'number' && Number.isFinite(o.maxCombo) ? Math.max(0, Math.floor(o.maxCombo)) : 0,
    bumperHits: typeof o.bumperHits === 'number' && Number.isFinite(o.bumperHits) ? Math.max(0, Math.floor(o.bumperHits)) : 0,
  };
}

export function bootArcadePinball({ brand, game }: BootArcadePinballConfig): void {
  const initial = createStateArcadePinball(newSeed(), game);
  const cfg = initial.config;
  const diff = getPinballDifficulty(cfg.difficulty);
  const tableSpec = getPinballTable(cfg.table);
  const art = TABLE_THEMES[cfg.table];
  const modeTag = `${tableSpec.name} · ${diff.name} · ${diff.balls} 球`;

  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'pulse' });
  const bestSlot = `arcade-pinball:best:${cfg.table}:${cfg.difficulty}`;
  let best = sanitizeBest(store.load<unknown>(bestSlot, null));

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#play-tip');
  const scoreEl = $('#score');
  const comboEl = $('#combo');
  const ballsEl = $('#balls');
  const hitsEl = $('#hits');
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
    logicalWidth: W,
    logicalHeight: H,
    mode: 'contain',
    safeInset: { top: 8, right: 8, bottom: 8, left: 8 },
    dprCap: 3,
  });
  stageEl.dataset.vstageMode = 'contain';
  stageEl.dataset.modeTag = modeTag;
  stageEl.dataset.table = cfg.table;
  stageEl.dataset.difficulty = cfg.difficulty;

  let state: StateArcadePinball = initial;
  let endTimer: number | undefined;
  let roundToken = 0;
  let roundEnded = false;
  let lastHud = '';
  let lastEvent = 'ready';
  let tipVisible = true;
  const popups: Popup[] = [];
  const sparks: Spark[] = [];
  const trail: TrailPoint[] = [];
  const pointers = new Map<number, 'left' | 'right'>();
  const heldKeys = new Set<string>();
  let shakeMs = 0;
  let shakeMax = 1;
  let shakeAmp = 0;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
      onBack: () => {
        if (dialog.isOpen) return false;
        releaseAllInputs();
        return true;
      },
    },
  });

  // ---------- HUD ----------

  function updateHud(): void {
    const sig = `${state.score}:${state.combo}:${state.ballsLeft}:${state.ballsTotal}:${state.bumperHits}:${state.status}:${state.maxCombo}`;
    if (sig === lastHud) return;
    lastHud = sig;
    setText(scoreEl, String(state.score));
    setText(comboEl, `x${state.combo}`);
    setText(ballsEl, `${state.ballsLeft}/${state.ballsTotal}`);
    setText(hitsEl, String(state.bumperHits));
    comboEl.classList.toggle('is-hot', state.combo >= 2);
    scoreEl.title = `历史最佳 ${best ? best.score : 0}`;
  }

  function syncDataset(): void {
    stageEl.dataset.status = state.status;
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.ballsLeft = String(state.ballsLeft);
    stageEl.dataset.ballsTotal = String(state.ballsTotal);
    stageEl.dataset.combo = String(state.combo);
    stageEl.dataset.comboMs = String(Math.round(state.comboMs));
    stageEl.dataset.maxCombo = String(state.maxCombo);
    stageEl.dataset.bumperHits = String(state.bumperHits);
    stageEl.dataset.kicks = String(state.kicks);
    stageEl.dataset.ballIndex = String(state.ballIndex);
    stageEl.dataset.ballX = state.ball.x.toFixed(1);
    stageEl.dataset.ballY = state.ball.y.toFixed(1);
    stageEl.dataset.flipperLeft = state.flippers.left ? '1' : '0';
    stageEl.dataset.flipperRight = state.flippers.right ? '1' : '0';
    stageEl.dataset.lastEvent = lastEvent;
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
    stageEl.dataset.modeTag = modeTag;
  }

  function setTipVisible(show: boolean): void {
    if (show === tipVisible) return;
    tipVisible = show;
    tipEl.classList.toggle('is-hidden', !show);
  }

  // ---------- effects helpers ----------

  function pushPopup(x: number, y: number, text: string, color: string, lifeMs = 820): void {
    popups.push({ x: clamp(x, 40, W - 40), y: clamp(y, 102, H - 18), text, life: 0, max: lifeMs, color });
  }

  function spawnSparks(x: number, y: number, count: number, colors: readonly string[], power = 1): void {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * TAU + (i % 2) * 0.4 + x * 0.01;
      const speed = (44 + ((i * 41) % 78)) * power;
      const life = 340 + ((i * 47) % 240);
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        max: life,
        size: 1.9 + ((i * 11) % 5) * 0.5,
        color: colors[i % colors.length] as string,
        shape: 'dot',
      });
    }
  }

  function addShake(amp: number, ms: number): void {
    shakeAmp = Math.max(shakeAmp, amp);
    shakeMs = Math.max(shakeMs, ms);
    shakeMax = Math.max(shakeMax, ms);
  }

  // ---------- input ----------

  function logicalFromEvent(e: PointerEvent): { x: number; y: number } {
    const rect = stageEl.getBoundingClientRect();
    return view.clientToLogical(e.clientX, e.clientY, rect);
  }

  function computeFlippers(): { left: boolean; right: boolean } {
    const space = heldKeys.has(' ');
    let left = space || heldKeys.has('ArrowLeft') || heldKeys.has('a') || heldKeys.has('A');
    let right = space || heldKeys.has('ArrowRight') || heldKeys.has('d') || heldKeys.has('D');
    for (const side of pointers.values()) {
      if (side === 'left') left = true;
      else right = true;
    }
    return { left, right };
  }

  function syncFlippers(): void {
    if (state.status !== 'playing' || dialog.isOpen) return;
    const f = computeFlippers();
    if (f.left === state.flippers.left && f.right === state.flippers.right) return;
    const res = dispatchArcadePinball(state, { type: 'setFlippers', left: f.left, right: f.right });
    if (res.state === state) return;
    state = res.state;
    handleEvents(res.events);
    updateHud();
    syncDataset();
  }

  function releaseAllInputs(): void {
    pointers.clear();
    heldKeys.clear();
    syncFlippers();
  }

  stageEl.addEventListener('pointerdown', (e) => {
    if (state.status !== 'playing' || dialog.isOpen) return;
    e.preventDefault();
    sfx.unlock();
    const p = logicalFromEvent(e);
    const side: 'left' | 'right' = p.x < W / 2 ? 'left' : 'right';
    pointers.set(e.pointerId, side);
    try {
      stageEl.setPointerCapture(e.pointerId);
    } catch {
      /* best effort */
    }
    setTipVisible(false);
    syncFlippers();
  });

  function endPointer(e: PointerEvent): void {
    if (pointers.delete(e.pointerId)) syncFlippers();
  }
  stageEl.addEventListener('pointerup', endPointer);
  stageEl.addEventListener('pointercancel', endPointer);
  stageEl.addEventListener('lostpointercapture', endPointer);
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());

  const FLIP_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'a', 'd', 'A', 'D', ' ']);

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'r' || e.key === 'R') {
      if (!e.repeat) newGame();
      return;
    }
    if (!FLIP_KEYS.has(e.key)) return;
    if (dialog.isOpen || state.status !== 'playing') return;
    e.preventDefault();
    if (e.repeat) return;
    heldKeys.add(e.key);
    setTipVisible(false);
    syncFlippers();
  });

  window.addEventListener('keyup', (e) => {
    if (!FLIP_KEYS.has(e.key)) return;
    if (heldKeys.delete(e.key)) syncFlippers();
  });

  window.addEventListener('blur', () => releaseAllInputs());

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });

  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- simulation ----------

  function finishRound(ev: Extract<ArcadePinballEvent, { type: 'over' }>): void {
    if (roundEnded) return;
    roundEnded = true;
    pointers.clear();
    heldKeys.clear();
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    const prevBest = best ? best.score : 0;
    const record = ev.score > prevBest;
    if (record) {
      best = { score: ev.score, maxCombo: ev.maxCombo, bumperHits: ev.bumperHits };
      store.save(bestSlot, best);
    }
    sfx.play('over', { delay: 0.15 });
    hapticCue(record ? 'record' : 'success');
    if (record) sfx.play('record', { delay: 0.42 });
    const token = ++roundToken;
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, record ? 'NEW RECORD' : 'GAME OVER');
      setText(modalTitle, record ? '刷新纪录！' : ev.bumperHits >= 15 ? '弹柱大师！' : '弹珠结束！');
      setText(
        modalText,
        `撞柱 ${ev.bumperHits} 次 · 最高连击 x${ev.maxCombo} · 弹射 ${state.kicks} 次 · 用球 ${ev.ballsUsed} 颗${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(ev.score));
      setText(modalBest, String(best ? best.score : 0));
      updateHud();
      dialog.open();
      syncDataset();
    }, 560);
  }

  function handleEvents(events: ArcadePinballEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'flip') {
        if (ev.down) {
          sfx.play('flap', { gain: 0.78, semitone: ev.side === 'left' ? 0 : 2 });
          hapticCue('tap');
          setTipVisible(false);
        }
      } else if (ev.type === 'bumper') {
        lastEvent = 'bumper';
        const color = art.bumperColors[ev.index % art.bumperColors.length] as string;
        spawnSparks(ev.x, ev.y, 10, [color, '#ffffff', art.accent2], 1.12);
        pushPopup(ev.x, ev.y - 8, `+${ev.points}`, ev.combo >= 3 ? '#fde047' : '#ffffff');
        if (ev.combo >= 2) pushPopup(ev.x, ev.y + 12, `连击 x${ev.combo}`, art.accent2, 720);
        sfx.play('match', { semitone: Math.min(10, ev.combo * 2 - 2) });
        hapticCue(ev.combo >= 3 ? 'combo' : 'success');
        pulseClass(scoreEl, 'is-bumped');
        if (ev.combo >= 2) pulseClass(comboEl, 'is-bumped');
        addShake(1.4 + ev.combo * 0.35, 85);
      } else if (ev.type === 'kick') {
        lastEvent = 'kick';
        spawnSparks(ev.x, ev.y, 4, [art.accent2, '#ffffff'], 0.62);
        sfx.play('tick', { gain: 0.75, semitone: 7 });
        hapticCue('tap');
      } else if (ev.type === 'drain') {
        lastEvent = 'drain';
        trail.length = 0;
        pushPopup(180, 458, '掉球！', '#fca5a5', 950);
        spawnSparks(180, 486, 12, [art.danger, '#ffffff', art.accent], 0.95);
        sfx.play('fail');
        hapticCue('fail');
        addShake(4.5, 260);
        pulseClass(ballsEl, 'is-bumped');
        chrome.toast(ev.ballsLeft > 0 ? `掉球啦！还剩 ${ev.ballsLeft} 球` : '最后一球也用完了', 1400);
      } else if (ev.type === 'over') {
        lastEvent = 'over';
        finishRound(ev);
      }
    }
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
      s.vy += 140 * dt;
      s.vx *= Math.max(0, 1 - 1.4 * dt);
    }
    if (shakeMs > 0) shakeMs = Math.max(0, shakeMs - dtMs);
    for (let i = trail.length - 1; i >= 0; i--) {
      const t = trail[i] as TrailPoint;
      t.age += dtMs;
      if (t.age > 240) trail.splice(i, 1);
    }

    if (state.status === 'playing' && !dialog.isOpen) {
      const res = tickArcadePinball(state, dtMs);
      if (res.state !== state) {
        state = res.state;
        if (res.events.length > 0) handleEvents(res.events);
      }
      if (state.status === 'playing') {
        const b = state.ball;
        const last = trail[trail.length - 1];
        if (!last || Math.hypot(b.x - last.x, b.y - last.y) > 3) {
          trail.push({ x: b.x, y: b.y, age: 0 });
          if (trail.length > 14) trail.shift();
        }
      }
    }
    updateHud();
    syncDataset();
  }

  // ---------- canvas drawing (logical world 360 × 520) ----------

  function rrPath(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + rad, y);
    c.arcTo(x + w, y, x + w, y + h, rad);
    c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad);
    c.arcTo(x, y, x + w, y, rad);
    c.closePath();
  }

  function drawMarquee(c: CanvasRenderingContext2D, t: number): void {
    const idx = cfg.table === 'aurora' ? '01' : '02';
    c.save();
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.font = `800 9.5px ${FONT}`;
    c.fillStyle = withAlpha(art.textDim, 0.95);
    c.fillText(`PINBALL · 台面 ${idx}`, 26, 23);
    c.font = `900 20px ${FONT}`;
    c.fillStyle = art.text;
    c.fillText(tableSpec.name, 26, 43);
    c.font = `700 9.5px ${FONT}`;
    c.fillStyle = withAlpha(art.textDim, 0.85);
    c.fillText(`${diff.name}难度 · ${diff.balls} 球`, 26, 62);

    // Bulbs along the top right.
    for (let i = 0; i < 6; i++) {
      const x = 198 + i * 26;
      const y = 21;
      const lit = Math.sin(t / 240 + i * 1.1) > 0;
      if (lit) {
        const glow = c.createRadialGradient(x, y, 1, x, y, 9);
        glow.addColorStop(0, withAlpha(art.accent2, 0.55));
        glow.addColorStop(1, withAlpha(art.accent2, 0));
        c.fillStyle = glow;
        c.beginPath();
        c.arc(x, y, 9, 0, TAU);
        c.fill();
      }
      c.fillStyle = lit ? art.accent2 : 'rgba(255,255,255,0.18)';
      c.beginPath();
      c.arc(x, y, 3, 0, TAU);
      c.fill();
    }

    // Combo readout + timer bar.
    c.textAlign = 'right';
    if (state.combo > 0) {
      c.font = `900 14px ${FONT}`;
      c.fillStyle = art.accent2;
      c.fillText(`连击 x${state.combo}`, 334, 42);
    } else {
      c.font = `800 10.5px ${FONT}`;
      c.fillStyle = withAlpha(art.textDim, 0.78);
      c.fillText(`最高连击 x${state.maxCombo}`, 334, 42);
    }
    rrPath(c, 234, 54, 100, 6, 3);
    c.fillStyle = 'rgba(255,255,255,0.12)';
    c.fill();
    if (state.combo > 0) {
      const ratio = clamp(state.comboMs / PINBALL_COMBO_WINDOW_MS, 0, 1);
      rrPath(c, 234, 54, Math.max(6, 100 * ratio), 6, 3);
      c.fillStyle = art.accent2;
      c.fill();
    }
    c.restore();
  }

  function drawPlayfield(c: CanvasRenderingContext2D, t: number): void {
    c.save();
    rrPath(c, 10, 80, 340, 430, 22);
    c.clip();
    const pg = c.createLinearGradient(0, 80, 0, 510);
    pg.addColorStop(0, art.playA);
    pg.addColorStop(0.55, art.playB);
    pg.addColorStop(1, art.playA);
    c.fillStyle = pg;
    c.fillRect(10, 80, 340, 430);

    const rg = c.createRadialGradient(180, 210, 10, 180, 240, 220);
    rg.addColorStop(0, withAlpha(art.accent, 0.2));
    rg.addColorStop(1, withAlpha(art.accent, 0));
    c.fillStyle = rg;
    c.fillRect(10, 80, 340, 430);

    // Dot matrix texture.
    c.fillStyle = 'rgba(255,255,255,0.05)';
    for (let y = 112; y <= 474; y += 28) {
      for (let x = 40; x <= 320; x += 28) {
        c.beginPath();
        c.arc(x, y, 1.1, 0, TAU);
        c.fill();
      }
    }

    // Top arch rails.
    c.strokeStyle = withAlpha(art.rail, 0.28);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(26, 168);
    c.quadraticCurveTo(180, 64, 334, 168);
    c.stroke();
    c.strokeStyle = withAlpha(art.accent2, 0.16);
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(42, 184);
    c.quadraticCurveTo(180, 96, 318, 184);
    c.stroke();

    // Side light strips.
    for (let y = 132; y <= 452; y += 40) {
      for (const x of [23, 337]) {
        const lit = 0.32 + 0.36 * (0.5 + 0.5 * Math.sin(t / 300 + y * 0.04 + (x < 180 ? 0 : 1.4)));
        c.fillStyle = withAlpha(art.accent2, lit * 0.25);
        c.beginPath();
        c.arc(x, y, 6, 0, TAU);
        c.fill();
        c.fillStyle = withAlpha(art.accent2, lit);
        c.beginPath();
        c.arc(x, y, 2.2, 0, TAU);
        c.fill();
      }
    }

    // Faint target rings behind the bumper cluster.
    c.strokeStyle = 'rgba(255,255,255,0.05)';
    c.lineWidth = 1.5;
    for (const rad of [96, 132, 168]) {
      c.beginPath();
      c.arc(180, 238, rad, 0, TAU);
      c.stroke();
    }

    // Drain trough.
    const dg = c.createLinearGradient(0, 472, 0, 510);
    dg.addColorStop(0, 'rgba(0,0,0,0)');
    dg.addColorStop(0.45, 'rgba(0,0,0,0.38)');
    dg.addColorStop(1, 'rgba(0,0,0,0.72)');
    c.fillStyle = dg;
    c.fillRect(10, 472, 340, 38);

    c.save();
    c.strokeStyle = withAlpha(art.danger, 0.3 + 0.12 * Math.sin(t / 260));
    c.lineWidth = 1.5;
    c.setLineDash([5, 7]);
    c.lineDashOffset = -t * 0.01;
    c.beginPath();
    c.moveTo(24, PINBALL_DRAIN_Y + 2);
    c.lineTo(336, PINBALL_DRAIN_Y + 2);
    c.stroke();
    c.restore();

    // Flipper key legends and drain label.
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `800 9.5px ${FONT}`;
    c.fillStyle = withAlpha(art.text, 0.66);
    c.fillText('A / ← 左挡板', 78, 503);
    c.fillText('D / → 右挡板', 282, 503);
    c.font = `900 9.5px ${FONT}`;
    c.fillStyle = withAlpha(art.text, 0.36);
    c.fillText('D R A I N', 180, 503);
    c.restore();

    rrPath(c, 10, 80, 340, 430, 22);
    c.strokeStyle = withAlpha(art.rail, 0.38);
    c.lineWidth = 1.5;
    c.stroke();
  }

  function drawBumpers(c: CanvasRenderingContext2D, t: number): void {
    for (let i = 0; i < tableSpec.bumpers.length; i++) {
      const b = tableSpec.bumpers[i] as { x: number; y: number; r: number; points: number };
      const color = art.bumperColors[i % art.bumperColors.length] as string;
      const cooldown = state.bumperCooldowns[i] ?? 0;
      const flash = clamp(cooldown / PINBALL_BUMPER_COOLDOWN_MS, 0, 1);
      const scale = 1 + flash * 0.07;

      c.save();
      const gr = c.createRadialGradient(b.x, b.y, b.r * 0.6, b.x, b.y, b.r * 1.7);
      gr.addColorStop(0, withAlpha(color, 0.26 + 0.36 * flash));
      gr.addColorStop(1, withAlpha(color, 0));
      c.fillStyle = gr;
      c.beginPath();
      c.arc(b.x, b.y, b.r * 1.7, 0, TAU);
      c.fill();
      c.restore();

      c.save();
      c.globalAlpha = 0.35;
      c.fillStyle = '#000000';
      c.beginPath();
      c.arc(b.x + 2, b.y + 4, b.r * scale, 0, TAU);
      c.fill();
      c.restore();

      c.save();
      c.translate(b.x, b.y);
      c.scale(scale, scale);
      const bg = c.createRadialGradient(-b.r * 0.35, -b.r * 0.4, b.r * 0.1, 0, 0, b.r);
      bg.addColorStop(0, '#ffffff');
      bg.addColorStop(0.26, color);
      bg.addColorStop(0.78, color);
      bg.addColorStop(1, withAlpha('#000000', 0.55));
      c.fillStyle = bg;
      c.beginPath();
      c.arc(0, 0, b.r, 0, TAU);
      c.fill();
      c.lineWidth = 2.2;
      c.strokeStyle = withAlpha('#ffffff', 0.55);
      c.beginPath();
      c.arc(0, 0, b.r - 1.1, 0, TAU);
      c.stroke();
      c.lineWidth = 1.5;
      c.strokeStyle = withAlpha('#ffffff', 0.38);
      c.beginPath();
      c.arc(0, 0, b.r * 0.64, 0, TAU);
      c.stroke();
      c.beginPath();
      c.arc(0, 0, b.r * 0.45, 0, TAU);
      c.fillStyle = withAlpha('#ffffff', 0.9);
      c.fill();
      c.font = `900 ${Math.max(7, Math.round(b.r * 0.34))}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#0f172a';
      c.fillText(String(b.points), 0, 0.5);
      c.restore();

      if (flash > 0) {
        c.save();
        c.globalAlpha = flash * 0.75;
        c.strokeStyle = '#ffffff';
        c.lineWidth = 2.2;
        c.beginPath();
        c.arc(b.x, b.y, b.r + (1 - flash) * 14, 0, TAU);
        c.stroke();
        c.restore();
      }
    }
    void t;
  }

  function drawFlippers(c: CanvasRenderingContext2D, t: number): void {
    const segs = flipperSegments(state.flippers);
    for (const seg of segs) {
      const active = seg.side === 'left' ? state.flippers.left : state.flippers.right;
      const dx = seg.x2 - seg.x1;
      const dy = seg.y2 - seg.y1;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy;
      const ny = ux;
      const w0 = 6.4;
      const w1 = 4.5;

      const shape = (extra: number): void => {
        c.beginPath();
        c.moveTo(seg.x1 + nx * (w0 + extra), seg.y1 + ny * (w0 + extra));
        c.lineTo(seg.x2 + nx * (w1 + extra), seg.y2 + ny * (w1 + extra));
        c.lineTo(seg.x2 - nx * (w1 + extra), seg.y2 - ny * (w1 + extra));
        c.lineTo(seg.x1 - nx * (w0 + extra), seg.y1 - ny * (w0 + extra));
        c.closePath();
        c.fill();
        c.beginPath();
        c.arc(seg.x2, seg.y2, w1 + extra, 0, TAU);
        c.fill();
        c.beginPath();
        c.arc(seg.x1, seg.y1, w0 + extra, 0, TAU);
        c.fill();
      };

      c.save();
      c.translate(2, 3);
      c.fillStyle = 'rgba(0,0,0,0.32)';
      shape(1.4);
      c.restore();

      c.fillStyle = art.flipperEdge;
      shape(1.6);

      const fg = c.createLinearGradient(seg.x1, seg.y1, seg.x2, seg.y2);
      fg.addColorStop(0, '#ffffff');
      fg.addColorStop(0.55, art.flipper);
      fg.addColorStop(1, art.flipperTip);
      c.fillStyle = fg;
      shape(0);

      c.save();
      c.strokeStyle = 'rgba(255,255,255,0.78)';
      c.lineWidth = 1.5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(seg.x1 + nx * 2.2 + ux * 5, seg.y1 + ny * 2.2 + uy * 5);
      c.lineTo(seg.x2 + nx * 1.2 - ux * 4, seg.y2 + ny * 1.2 - uy * 4);
      c.stroke();
      c.restore();

      c.beginPath();
      c.arc(seg.x1, seg.y1, 5.1, 0, TAU);
      c.fillStyle = art.frameEdge;
      c.fill();
      c.lineWidth = 1.2;
      c.strokeStyle = 'rgba(255,255,255,0.55)';
      c.stroke();
      c.beginPath();
      c.arc(seg.x1, seg.y1, 1.9, 0, TAU);
      c.fillStyle = 'rgba(15,23,42,0.65)';
      c.fill();

      if (active) {
        c.save();
        c.globalAlpha = 0.32 + 0.08 * Math.sin(t / 80);
        c.fillStyle = art.accent2;
        c.beginPath();
        c.arc(seg.x2, seg.y2, w1 + 5, 0, TAU);
        c.fill();
        c.restore();
      }
    }
  }

  function drawTrail(c: CanvasRenderingContext2D): void {
    for (const tp of trail) {
      const k = 1 - tp.age / 240;
      if (k <= 0) continue;
      c.save();
      c.globalAlpha = k * 0.36;
      c.fillStyle = art.rail;
      c.beginPath();
      c.arc(tp.x, tp.y, PINBALL_BALL_R * (0.28 + 0.62 * k), 0, TAU);
      c.fill();
      c.restore();
    }
  }

  function drawBall(c: CanvasRenderingContext2D): void {
    const b = state.ball;
    const r = PINBALL_BALL_R;
    // Spawn glow.
    c.save();
    const sg = c.createRadialGradient(b.x, b.y, r * 0.5, b.x, b.y, r * 2.1);
    sg.addColorStop(0, withAlpha(art.rail, 0.22));
    sg.addColorStop(1, withAlpha(art.rail, 0));
    c.fillStyle = sg;
    c.beginPath();
    c.arc(b.x, b.y, r * 2.1, 0, TAU);
    c.fill();
    c.restore();

    c.save();
    c.globalAlpha = 0.35;
    c.fillStyle = '#000000';
    c.beginPath();
    c.ellipse(b.x + 2.5, b.y + 4.5, r * 0.95, r * 0.8, 0, 0, TAU);
    c.fill();
    c.restore();

    const rg = c.createRadialGradient(b.x - r * 0.4, b.y - r * 0.42, r * 0.08, b.x, b.y, r * 1.05);
    rg.addColorStop(0, '#ffffff');
    rg.addColorStop(0.3, '#e2e8f0');
    rg.addColorStop(0.68, '#94a3b8');
    rg.addColorStop(1, '#475569');
    c.fillStyle = rg;
    c.beginPath();
    c.arc(b.x, b.y, r, 0, TAU);
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = '#0f172a';
    c.beginPath();
    c.arc(b.x, b.y, r - 0.5, 0, TAU);
    c.stroke();

    c.save();
    c.strokeStyle = withAlpha(art.rail, 0.6);
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(b.x, b.y, r - 2.2, 0.25, 1.35);
    c.stroke();
    c.restore();

    c.fillStyle = 'rgba(255,255,255,0.92)';
    c.beginPath();
    c.ellipse(b.x - r * 0.34, b.y - r * 0.38, r * 0.24, r * 0.15, -0.6, 0, TAU);
    c.fill();
  }

  function drawEffects(c: CanvasRenderingContext2D): void {
    for (const s of sparks) {
      const k = Math.max(0, 1 - s.life / s.max);
      c.save();
      c.globalAlpha = Math.min(1, k * 1.4);
      c.fillStyle = s.color;
      c.beginPath();
      c.arc(s.x, s.y, s.size * (0.4 + 0.6 * k) + 0.5, 0, TAU);
      c.fill();
      c.restore();
    }
    for (const p of popups) {
      const k = p.life / p.max;
      c.save();
      c.globalAlpha = Math.max(0, 1 - k * k);
      c.font = `900 15px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 3.4;
      c.strokeStyle = 'rgba(2,6,23,0.85)';
      c.strokeText(p.text, p.x, p.y - k * 24);
      c.fillStyle = p.color;
      c.fillText(p.text, p.x, p.y - k * 24);
      c.restore();
    }
  }

  function draw(): void {
    const c = ctx as CanvasRenderingContext2D;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = art.bgTop;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.restore();

    const t = state.timeMs;
    let sx = 0;
    let sy = 0;
    if (shakeMs > 0 && shakeMax > 0) {
      const k = shakeMs / shakeMax;
      sx = Math.sin(t * 0.21 + 1.1) * shakeAmp * k;
      sy = Math.cos(t * 0.27) * shakeAmp * k * 0.8;
    }

    c.save();
    c.translate(sx, sy);

    const bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, art.bgTop);
    bg.addColorStop(1, art.bgBot);
    c.fillStyle = bg;
    c.fillRect(-10, -10, W + 20, H + 20);

    // Backdrop glow orbs.
    const orb1 = c.createRadialGradient(36, 40, 4, 36, 40, 210);
    orb1.addColorStop(0, withAlpha(art.accent, 0.22));
    orb1.addColorStop(1, withAlpha(art.accent, 0));
    c.fillStyle = orb1;
    c.fillRect(-10, -10, W + 20, H + 20);
    const orb2 = c.createRadialGradient(330, 490, 4, 330, 490, 190);
    orb2.addColorStop(0, withAlpha(art.accent2, 0.2));
    orb2.addColorStop(1, withAlpha(art.accent2, 0));
    c.fillStyle = orb2;
    c.fillRect(-10, -10, W + 20, H + 20);

    // Cabinet shell.
    rrPath(c, 6, 6, 348, 508, 26);
    const fg = c.createLinearGradient(0, 6, 0, 514);
    fg.addColorStop(0, art.frameA);
    fg.addColorStop(1, art.frameB);
    c.fillStyle = fg;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = withAlpha(art.frameEdge, 0.75);
    c.stroke();
    rrPath(c, 9.5, 9.5, 341, 501, 23);
    c.lineWidth = 1;
    c.strokeStyle = 'rgba(255,255,255,0.10)';
    c.stroke();

    drawMarquee(c, t);
    drawPlayfield(c, t);
    drawBumpers(c, t);
    drawFlippers(c, t);
    drawTrail(c);
    drawBall(c);
    drawEffects(c);

    c.restore();
  }

  // ---------- lifecycle ----------

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    popups.length = 0;
    sparks.length = 0;
    trail.length = 0;
    pointers.clear();
    heldKeys.clear();
    shakeMs = 0;
    state = createStateArcadePinball(newSeed(), cfg);
    lastHud = '';
    lastEvent = 'ready';
    setTipVisible(true);
    updateHud();
    syncDataset();
    draw();
    chrome.toast(`${tableSpec.name} · ${diff.name} · ${diff.balls} 球`, 1700);
  }

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => draw(),
      onError: (error) => console.error('[arcade-pinball] loop error', error),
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