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
  PLATFORMER_HEROES,
  PLATFORMER_STAGE_H,
  PLATFORMER_STAGE_W,
  PLATFORMER_WORLDS,
  createStatePlatformer,
  dispatchPlatformer,
  platformerLayout,
  platformerSummary,
  type ConfigPlatformer,
  type PlatformerEnemy,
  type PlatformerEvent,
  type PlatformerHero,
  type PlatformerWorld,
  type StatePlatformer,
} from '@games/kernel-arcade-platformer';

export interface GameArcadePlatformerOptions {
  world?: PlatformerWorld;
  hero?: PlatformerHero;
}

export interface BootArcadePlatformerConfig {
  brand: BrandConfig;
  game?: GameArcadePlatformerOptions;
}

const W = PLATFORMER_STAGE_W;
const H = PLATFORMER_STAGE_H;
const TAU = Math.PI * 2;
const FONT = 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';

interface WorldLook {
  skyA: string;
  skyB: string;
  far: string;
  mid: string;
  near: string;
  body: string;
  bodyDark: string;
  cap: string;
  capHi: string;
  edge: string;
  spike: string;
  spikeDark: string;
  coin: string;
  coinRim: string;
  slime: string;
  slimeHi: string;
  beetle: string;
  beetleHi: string;
  accent: string;
  accentInk: string;
  pillText: string;
  deco: readonly string[];
  dark: boolean;
}

const LOOKS: Record<PlatformerWorld, WorldLook> = {
  meadow: {
    skyA: '#bae6fd',
    skyB: '#e0f2fe',
    far: '#86efac',
    mid: '#4ade80',
    near: '#22c55e',
    body: '#a16207',
    bodyDark: '#713f12',
    cap: '#4ade80',
    capHi: '#bbf7d0',
    edge: '#14532d',
    spike: '#64748b',
    spikeDark: '#334155',
    coin: '#fbbf24',
    coinRim: '#f59e0b',
    slime: '#22c55e',
    slimeHi: '#bbf7d0',
    beetle: '#a855f7',
    beetleHi: '#e9d5ff',
    accent: '#16a34a',
    accentInk: '#f0fdf4',
    pillText: '#f8fafc',
    deco: ['#fde047', '#f472b6', '#ffffff'],
    dark: false,
  },
  cavern: {
    skyA: '#0f172a',
    skyB: '#1e293b',
    far: '#312e81',
    mid: '#3730a3',
    near: '#1e1b4b',
    body: '#475569',
    bodyDark: '#1f2937',
    cap: '#94a3b8',
    capHi: '#e2e8f0',
    edge: '#020617',
    spike: '#a78bfa',
    spikeDark: '#6d28d9',
    coin: '#fbbf24',
    coinRim: '#d97706',
    slime: '#2dd4bf',
    slimeHi: '#ccfbf1',
    beetle: '#fb923c',
    beetleHi: '#fed7aa',
    accent: '#22d3ee',
    accentInk: '#062430',
    pillText: '#f1f5f9',
    deco: ['#22d3ee', '#c084fc', '#f472b6', '#facc15'],
    dark: true,
  },
  sky: {
    skyA: '#a5b4fc',
    skyB: '#e0e7ff',
    far: '#c4b5fd',
    mid: '#a5b4fc',
    near: '#818cf8',
    body: '#818cf8',
    bodyDark: '#4f46e5',
    cap: '#86efac',
    capHi: '#dcfce7',
    edge: '#312e81',
    spike: '#f472b6',
    spikeDark: '#be185d',
    coin: '#fbbf24',
    coinRim: '#f59e0b',
    slime: '#38bdf8',
    slimeHi: '#bae6fd',
    beetle: '#fb7185',
    beetleHi: '#fecdd3',
    accent: '#6366f1',
    accentInk: '#eef2ff',
    pillText: '#f8fafc',
    deco: ['#ffffff', '#fde68a', '#f9a8d4'],
    dark: false,
  },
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

export function bootArcadePlatformer({ brand, game }: BootArcadePlatformerConfig): void {
  const initial = createStatePlatformer(newSeed(), game);
  const cfg: ConfigPlatformer = { world: initial.world, hero: initial.hero };
  const worldSpec = PLATFORMER_WORLDS[cfg.world];
  const heroSpec = PLATFORMER_HEROES[cfg.hero];
  const look = LOOKS[cfg.world];
  const modeTag = `${worldSpec.name} · ${heroSpec.name}`;

  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `arcade-platformer:best:${cfg.world}:${cfg.hero}`;
  let best = sanitizeBest(store.load<unknown>(bestSlot, null));

  const stageEl = $('#stage');
  const canvas = $<HTMLCanvasElement>('#canvas');
  const tipEl = $('#ctrl-tip');
  const scoreEl = $('#score');
  const heartsEl = $('#hearts');
  const coinsEl = $('#coins');
  const bestEl = $('#best');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalPrimary = $<HTMLButtonElement>('#modal-primary');
  const modalSecondary = $<HTMLButtonElement>('#modal-secondary');
  const btnLeft = $<HTMLButtonElement>('#btn-left');
  const btnRight = $<HTMLButtonElement>('#btn-right');
  const btnJump = $<HTMLButtonElement>('#btn-jump');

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
  stageEl.dataset.world = cfg.world;
  stageEl.dataset.hero = cfg.hero;

  let state: StatePlatformer = initial;
  let modalMode: ModalMode = 'none';
  let pendingTimer: number | undefined;
  let pendingToken = 0;
  let tipVisible = true;
  let lastHud = '';
  let lastEvent = 'ready';
  let camX = 0;
  let palette = readPalette();

  let holdLeft = false;
  let holdRight = false;
  let holdJump = false;
  let jumpQueued = false;
  const keys = new Set<string>();

  const particles: Particle[] = [];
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
    holdLeft = false;
    holdRight = false;
    holdJump = false;
    jumpQueued = false;
    keys.clear();
  }

  function clearPending(): void {
    pendingToken++;
    if (pendingTimer !== undefined) {
      window.clearTimeout(pendingTimer);
      pendingTimer = undefined;
    }
  }

  // ---------- HUD / dataset ----------

  function updateHud(): void {
    const sig = `${state.phase}:${state.score}:${state.hearts}:${state.coins}:${best ? best.score : 0}`;
    if (sig === lastHud) return;
    lastHud = sig;
    setText(scoreEl, String(state.score));
    setText(heartsEl, '♥'.repeat(state.hearts) + '♡'.repeat(Math.max(0, state.maxHearts - state.hearts)));
    heartsEl.setAttribute('aria-label', `剩余 ${state.hearts} 颗心`);
    setText(coinsEl, String(state.coins));
    setText(bestEl, best ? String(best.score) : '—');
  }

  function syncDataset(): void {
    stageEl.dataset.status = state.phase;
    stageEl.dataset.phase = state.phase;
    stageEl.dataset.levelIndex = String(state.levelIndex);
    stageEl.dataset.levelCount = String(state.levelCount);
    stageEl.dataset.levelId = platformerLayout(state.levelIndex).id;
    stageEl.dataset.levelWidth = String(state.levelWidth);
    stageEl.dataset.hearts = String(state.hearts);
    stageEl.dataset.coins = String(state.coins);
    stageEl.dataset.stomps = String(state.stomps);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.totalStars = String(state.totalStars);
    stageEl.dataset.levelStars = String(state.levelStars);
    stageEl.dataset.playerX = state.player.x.toFixed(1);
    stageEl.dataset.playerY = state.player.y.toFixed(1);
    stageEl.dataset.onGround = state.player.onGround ? '1' : '0';
    stageEl.dataset.timeMs = String(Math.round(state.timeMs));
    stageEl.dataset.lastEvent = lastEvent;
    stageEl.dataset.endedReason = state.endedReason;
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
    stageEl.dataset.modalMode = modalMode;
  }

  // ---------- particles ----------

  function addPopup(x: number, y: number, text: string, color: string, lifeMs = 850): void {
    popups.push({ x: clamp(x, 42, W - 42), y: clamp(y, 66, H - 80), text, life: 0, max: lifeMs, color });
    if (popups.length > 8) popups.shift();
  }

  function spawnBurst(x: number, y: number, count: number, colors: readonly string[], power = 1, box = false): void {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * TAU + (i % 3) * 0.35 + x * 0.011;
      const speed = (36 + ((i * 43) % 96)) * power;
      const life = 320 + ((i * 53) % 320);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 46 * power,
        life: 0,
        max: life,
        size: box ? 3 + ((i * 7) % 4) * 0.9 : 1.8 + ((i * 11) % 5) * 0.6,
        color: colors[i % colors.length] as string,
        box,
        rot: (i * 37) % 6,
        vr: ((i % 2 === 0 ? 1 : -1) * (0.008 + (i % 5) * 0.003)),
      });
    }
    if (particles.length > 180) particles.splice(0, particles.length - 180);
  }

  function addShake(amp: number, ms: number): void {
    shakeAmp = Math.max(shakeAmp, amp);
    shakeMs = Math.max(shakeMs, ms);
    shakeMax = Math.max(shakeMax, ms);
  }

  function targetCamX(): number {
    return clamp(state.player.x - 128, 0, Math.max(0, state.levelWidth - W));
  }

  // ---------- modal / round lifecycle ----------

  function setSecondaryVisible(visible: boolean): void {
    if (visible) modalSecondary.removeAttribute('hidden');
    else modalSecondary.setAttribute('hidden', '');
  }

  function showClearModal(): void {
    modalMode = 'clear';
    const layout = platformerLayout(state.levelIndex);
    setText(modalEyebrow, `LEVEL ${state.levelIndex + 1} CLEAR`);
    setText(modalTitle, '过关成功！');
    setText(modalText, `${worldSpec.name} · ${layout.name} · 本关 ${state.levelStars} 星 · 累计 ${state.totalStars} 星 · 当前得分 ${state.score}`);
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
    const layout = platformerLayout(state.levelIndex);
    setText(modalEyebrow, 'TRY AGAIN');
    setText(modalTitle, '差一点点！');
    setText(modalText, `${worldSpec.name} · ${layout.name} · 三颗心用完了。尖刺和侧面撞怪会掉心，从上方踩中巡逻怪才能把它踩扁。`);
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
    modalMode = 'done';
    const summary = platformerSummary(state);
    const record = !best || summary.score > best.score || (summary.score === best.score && summary.stars > best.stars);
    if (record) {
      best = { score: summary.score, stars: summary.stars };
      store.save(bestSlot, best);
    }
    setText(modalEyebrow, record ? 'NEW RECORD' : 'ALL CLEAR');
    setText(modalTitle, record ? '刷新纪录，三关全通！' : '三关全通！');
    setText(
      modalText,
      `${worldSpec.name} · ${heroSpec.name} · 星星 ${summary.stars}/${summary.totalLevels * 3} · 金币 ${summary.coins} · 踩敌 ${summary.stomps} · 总得分 ${summary.score}${record ? ' · 新纪录！' : ''}`,
    );
    setText(modalScore, String(summary.score));
    setText(modalBest, best ? `${best.score}（${best.stars} 星）` : '—');
    setText(modalPrimary, '再来一局');
    setSecondaryVisible(false);
    updateHud();
    syncDataset();
    dialog.open();
    syncDataset();
    if (record) {
      sfx.play('record');
      hapticCue('record');
    } else {
      sfx.play('win');
      hapticCue('success');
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
        const res = dispatchPlatformer(state, { type: 'next' });
        state = res.state;
        lastEvent = 'done';
        finishRun();
        return;
      }
      showClearModal();
    }, 620);
  }

  function scheduleFailModal(): void {
    clearPending();
    const token = pendingToken;
    pendingTimer = window.setTimeout(() => {
      pendingTimer = undefined;
      if (token !== pendingToken) return;
      if (state.phase === 'failed') showFailModal();
    }, 480);
  }

  function advanceNext(): void {
    if (state.phase !== 'level-clear') return;
    clearPending();
    const res = dispatchPlatformer(state, { type: 'next' });
    state = res.state;
    dialog.close();
    clearEffects();
    camX = targetCamX();
    lastEvent = 'next';
    modalMode = 'none';
    if (state.phase === 'done') {
      finishRun();
      return;
    }
    sfx.play('flag');
    hapticCue('tap');
    const layout = platformerLayout(state.levelIndex);
    chrome.toast(`第 ${state.levelIndex + 1}/${state.levelCount} 关 · ${layout.name} — ${layout.subtitle}`, 1900);
    updateHud();
    syncDataset();
    draw();
  }

  function retryLevel(): void {
    if (state.phase !== 'failed') return;
    const res = dispatchPlatformer(state, { type: 'retry' });
    state = res.state;
    dialog.close();
    clearEffects();
    camX = targetCamX();
    lastEvent = 'retry';
    modalMode = 'none';
    sfx.play('spawn');
    chrome.toast('回到出生点，再试一次！', 1300);
    updateHud();
    syncDataset();
    draw();
  }

  function clearEffects(): void {
    particles.length = 0;
    popups.length = 0;
    shakeMs = 0;
    setTipVisible(false);
  }

  function handleEvents(events: PlatformerEvent[]): void {
    let cleared = false;
    let failed = false;
    for (const ev of events) {
      if (ev.type === 'jump') {
        lastEvent = 'jump';
        sfx.play(ev.double ? 'select' : 'slide', ev.double ? { semitone: 5 } : undefined);
        hapticCue('tap');
        spawnBurst(ev.x, ev.y + 2, 4, [look.capHi, '#ffffff'], 0.55);
      } else if (ev.type === 'coin') {
        lastEvent = 'coin';
        addPopup(ev.x, ev.y, `+${ev.points}`, '#fde047');
        spawnBurst(ev.x, ev.y, 10, ['#fde047', '#f59e0b', '#ffffff'], 0.9);
        sfx.play('gold', { semitone: 5 });
        hapticCue('success');
        pulseClass(coinsEl, 'is-bumped');
        pulseClass(scoreEl, 'is-bumped');
      } else if (ev.type === 'stomp') {
        lastEvent = 'stomp';
        addPopup(ev.x, ev.y - 8, `踩扁 +${ev.points}`, '#c4b5fd');
        spawnBurst(ev.x, ev.y, 16, [look.beetle, look.beetleHi, '#ffffff', look.slimeHi], 1.2, true);
        addShake(4, 160);
        sfx.play('combo');
        hapticCue('hit');
        pulseClass(scoreEl, 'is-bumped');
      } else if (ev.type === 'hurt') {
        lastEvent = 'hurt';
        addPopup(ev.x, ev.y - 12, '−1 ♥', '#fecaca');
        spawnBurst(ev.x, ev.y, 12, ['#fda4af', '#f43f5e', '#ffffff'], 1.05);
        addShake(8, 340);
        sfx.play('fail');
        hapticCue('fail');
        pulseClass(heartsEl, 'is-bumped');
      } else if (ev.type === 'respawn') {
        lastEvent = 'respawn';
        camX = targetCamX();
      } else if (ev.type === 'clear') {
        lastEvent = 'clear';
        cleared = true;
        addPopup(state.goal.x, state.goal.y - 96, '过关！', '#fef08a', 1100);
        spawnBurst(state.goal.x, state.goal.y - 70, 36, ['#fde047', look.accent, '#ffffff', '#f472b6', '#34d399'], 1.7, true);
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
      }
    }
    if (cleared) scheduleAfterClear();
    else if (failed) scheduleFailModal();
  }

  // ---------- simulation ----------

  function inputMove(): number {
    let move = 0;
    if (holdLeft || keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) move -= 1;
    if (holdRight || keys.has('ArrowRight') || keys.has('d') || keys.has('D')) move += 1;
    return clamp(move, -1, 1);
  }

  function stepSim(dtMs: number): void {
    const dt = dtMs / 1000;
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
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.box ? 260 : 150) * dt;
      p.vx *= Math.max(0, 1 - 1.1 * dt);
      p.rot += p.vr * dtMs;
    }
    if (shakeMs > 0) shakeMs = Math.max(0, shakeMs - dtMs);

    if (state.phase === 'playing') {
      const keyJumpHeld = keys.has(' ') || keys.has('ArrowUp') || keys.has('w') || keys.has('W');
      if (state.timeMs > 3400 || inputMove() !== 0 || holdJump || keyJumpHeld) setTipVisible(false);
      // Holding a jump key (space / ↑ / W) must keep feeding `jump` into the kernel so the
      // variable jump height and double-jump arcs respond to key hold, just like the on-screen button.
      const jumpNow = holdJump || jumpQueued || keyJumpHeld;
      jumpQueued = false;
      const res = dispatchPlatformer(state, { type: 'tick', ms: dtMs, move: inputMove(), jump: jumpNow });
      if (res.state !== state) {
        state = res.state;
        if (res.events.length > 0) handleEvents(res.events);
      }
      const k = Math.min(1, dtMs / 75);
      camX += (targetCamX() - camX) * k;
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

  function drawCloud(c: CanvasRenderingContext2D, x: number, y: number, s: number, alpha: number): void {
    c.save();
    c.fillStyle = `rgba(255,255,255,${alpha})`;
    c.beginPath();
    c.arc(x, y, 16 * s, 0, TAU);
    c.arc(x + 18 * s, y - 8 * s, 20 * s, 0, TAU);
    c.arc(x + 42 * s, y - 2 * s, 16 * s, 0, TAU);
    c.arc(x + 58 * s, y + 4 * s, 11 * s, 0, TAU);
    rr(c, x - 8 * s, y + 2 * s, 74 * s, 16 * s, 8 * s);
    c.fill();
    c.restore();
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

  function drawBackdrop(c: CanvasRenderingContext2D, t: number): void {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, look.skyA);
    g.addColorStop(1, look.skyB);
    c.fillStyle = g;
    c.fillRect(-12, -12, W + 24, H + 24);

    if (state.world === 'meadow') {
      // sun
      c.fillStyle = 'rgba(254,240,138,0.9)';
      c.beginPath();
      c.arc(302, 86, 30, 0, TAU);
      c.fill();
      c.fillStyle = 'rgba(254,240,138,0.35)';
      c.beginPath();
      c.arc(302, 86, 44, 0, TAU);
      c.fill();
      for (let i = 0; i < 3; i++) {
        const cx = ((i * 168 + 40 - camX * 0.16 - t * 0.006) % (W + 180) + (W + 180)) % (W + 180) - 90;
        drawCloud(c, cx, 96 + (i % 2) * 46, 0.8 + (i % 3) * 0.12, 0.82);
      }
      // rolling hills
      for (let layer = 0; layer < 2; layer++) {
        const par = layer === 0 ? 0.12 : 0.26;
        const baseY = layer === 0 ? 476 : 500;
        const rad = layer === 0 ? 176 : 136;
        c.fillStyle = layer === 0 ? look.far : look.mid;
        c.globalAlpha = layer === 0 ? 0.72 : 0.92;
        c.beginPath();
        c.moveTo(-20, H + 10);
        for (let i = -1; i < 6; i++) {
          const cx = i * 168 - ((camX * par) % 168);
          c.arc(cx + 40, baseY, rad, Math.PI, 0, false);
        }
        c.lineTo(W + 20, H + 10);
        c.closePath();
        c.fill();
        c.globalAlpha = 1;
      }
      // distant trees on far hill
      for (let i = 0; i < 5; i++) {
        const tx = ((i * 131 - camX * 0.26) % (W + 80) + (W + 80)) % (W + 80) - 40;
        const ty = 452 + (i % 2) * 8;
        c.fillStyle = '#15803d';
        c.beginPath();
        c.moveTo(tx, ty - 26);
        c.lineTo(tx + 11, ty);
        c.lineTo(tx - 11, ty);
        c.closePath();
        c.fill();
        c.fillStyle = '#166534';
        c.fillRect(tx - 2, ty, 4, 7);
      }
    } else if (state.world === 'cavern') {
      // glow spots
      for (let i = 0; i < 6; i++) {
        const gx = ((i * 97 + 30 - camX * 0.2) % (W + 160) + (W + 160)) % (W + 160) - 80;
        const gy = 210 + (i % 3) * 52;
        const col = look.deco[i % look.deco.length] as string;
        const gg = c.createRadialGradient(gx, gy, 2, gx, gy, 54);
        gg.addColorStop(0, col);
        gg.addColorStop(1, 'rgba(0,0,0,0)');
        c.globalAlpha = 0.2;
        c.fillStyle = gg;
        c.beginPath();
        c.arc(gx, gy, 54, 0, TAU);
        c.fill();
        c.globalAlpha = 1;
      }
      // crystal diamonds
      for (let i = 0; i < 5; i++) {
        const gx = ((i * 113 + 66 - camX * 0.3) % (W + 120) + (W + 120)) % (W + 120) - 60;
        const gy = 190 + (i % 2) * 70;
        const col = look.deco[(i + 1) % look.deco.length] as string;
        c.save();
        c.translate(gx, gy);
        c.rotate(0.25 + (i % 3) * 0.15);
        c.globalAlpha = 0.5;
        c.shadowColor = col;
        c.shadowBlur = 12;
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(0, -16);
        c.lineTo(9, 0);
        c.lineTo(0, 18);
        c.lineTo(-9, 0);
        c.closePath();
        c.fill();
        c.restore();
      }
      // stalactites
      c.fillStyle = '#0b1224';
      for (let i = 0; i < 10; i++) {
        const sx = ((i * 59 - camX * 0.18) % (W + 80) + (W + 80)) % (W + 80) - 40;
        const len = 34 + ((i * 37) % 62);
        const sw = 16 + (i % 3) * 6;
        c.beginPath();
        c.moveTo(sx - sw / 2, -4);
        c.lineTo(sx + sw / 2, -4);
        c.lineTo(sx + (i % 2 === 0 ? 2 : -2), len);
        c.closePath();
        c.fill();
      }
      // floating dust
      for (let i = 0; i < 12; i++) {
        const dx = ((i * 71 + t * 0.006 * (1 + (i % 3))) % (W + 40)) - 20;
        const dy = 120 + ((i * 97) % 280) + Math.sin(t * 0.002 + i) * 8;
        c.globalAlpha = 0.22 + (i % 3) * 0.1;
        c.fillStyle = look.deco[i % look.deco.length] as string;
        c.beginPath();
        c.arc(dx, dy, 1.2 + (i % 2), 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;
    } else {
      // sky world: layered clouds and floating ruins
      c.fillStyle = 'rgba(255,255,255,0.28)';
      c.beginPath();
      c.arc(74, 128, 46, 0, TAU);
      c.fill();
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 152 + 24 - camX * 0.14 - t * 0.008) % (W + 190) + (W + 190)) % (W + 190) - 100;
        drawCloud(c, cx, 110 + (i % 2) * 64, 0.9 + (i % 3) * 0.16, 0.86);
      }
      for (let i = 0; i < 3; i++) {
        const ix = ((i * 214 + 90 - camX * 0.32) % (W + 200) + (W + 200)) % (W + 200) - 100;
        const iy = 300 + (i % 2) * 56;
        c.fillStyle = 'rgba(129,140,248,0.65)';
        c.beginPath();
        c.moveTo(ix - 34, iy);
        c.lineTo(ix + 34, iy);
        c.lineTo(ix + 12, iy + 26);
        c.lineTo(ix - 8, iy + 22);
        c.closePath();
        c.fill();
        c.fillStyle = 'rgba(134,239,172,0.9)';
        rr(c, ix - 34, iy - 5, 68, 8, 4);
        c.fill();
        c.fillStyle = 'rgba(255,255,255,0.8)';
        c.beginPath();
        c.arc(ix - 14, iy - 12, 10, 0, TAU);
        c.arc(ix + 6, iy - 16, 13, 0, TAU);
        c.arc(ix + 20, iy - 9, 9, 0, TAU);
        c.fill();
      }
      for (let i = 0; i < 10; i++) {
        const sx = ((i * 97 + 30 - camX * 0.05) % W + W) % W;
        const sy = 70 + ((i * 61) % 130);
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.002 + i * 1.7));
        c.globalAlpha = tw * 0.85;
        c.fillStyle = '#ffffff';
        drawStar(c, sx, sy, 3 + (i % 2) * 1.4, '#ffffff');
      }
      c.globalAlpha = 1;
    }
  }

  function drawPlatform(c: CanvasRenderingContext2D, p: StatePlatformer['platforms'][number]): void {
    if (p.x + p.w < camX - 24 || p.x > camX + W + 24) return;
    const ground = p.h > 30;
    const body = c.createLinearGradient(0, p.y, 0, p.y + p.h);
    body.addColorStop(0, look.body);
    body.addColorStop(1, look.bodyDark);
    rr(c, p.x, p.y, p.w, p.h, ground ? 9 : 7);
    c.fillStyle = body;
    c.fill();
    // cap
    const capH = ground ? 13 : 7;
    rr(c, p.x - 1, p.y - 2, p.w + 2, capH + 2, 5);
    c.fillStyle = look.cap;
    c.fill();
    c.fillStyle = look.capHi;
    rr(c, p.x + 3, p.y - 1, Math.max(4, p.w - 6), 2.6, 1.3);
    c.fill();
    c.strokeStyle = look.edge;
    c.lineWidth = 1.1;
    rr(c, p.x, p.y, p.w, p.h, ground ? 9 : 7);
    c.stroke();

    if (ground) {
      if (state.world === 'meadow') {
        // grass tufts along the top
        for (let gx = p.x + 10; gx < p.x + p.w - 8; gx += 26) {
          c.fillStyle = look.cap;
          c.beginPath();
          c.moveTo(gx, p.y - 1);
          c.lineTo(gx + 2.5, p.y - 6);
          c.lineTo(gx + 5, p.y - 1);
          c.closePath();
          c.fill();
        }
        // soil pebbles
        c.fillStyle = 'rgba(255,255,255,0.1)';
        for (let gx = p.x + 16; gx < p.x + p.w - 10; gx += 44) {
          c.beginPath();
          c.arc(gx, p.y + 28 + ((gx * 7) % 18), 2.4, 0, TAU);
          c.fill();
        }
      } else if (state.world === 'cavern') {
        c.fillStyle = 'rgba(226,232,240,0.22)';
        for (let gx = p.x + 14; gx < p.x + p.w - 10; gx += 38) {
          rr(c, gx, p.y + 20 + ((gx * 5) % 20), 10, 3, 1.5);
          c.fill();
        }
        // crystal studs on top
        for (let gx = p.x + 24; gx < p.x + p.w - 12; gx += 62) {
          c.fillStyle = look.deco[(Math.floor(gx / 62) + 4) % look.deco.length] as string;
          c.beginPath();
          c.moveTo(gx, p.y - 1);
          c.lineTo(gx + 4, p.y - 9);
          c.lineTo(gx + 8, p.y - 1);
          c.closePath();
          c.fill();
        }
      } else {
        c.fillStyle = 'rgba(255,255,255,0.24)';
        for (let gx = p.x + 18; gx < p.x + p.w - 12; gx += 34) {
          drawStar(c, gx, p.y + 26 + ((gx * 3) % 16), 3, 'rgba(255,255,255,0.3)');
        }
      }
    } else {
      // hanging brackets
      c.fillStyle = 'rgba(0,0,0,0.14)';
      rr(c, p.x + 6, p.y + p.h - 1, p.w - 12, 3, 1.5);
      c.fill();
    }
  }

  function drawSpikes(c: CanvasRenderingContext2D, s: StatePlatformer['spikes'][number]): void {
    if (s.x + s.w < camX - 20 || s.x > camX + W + 20) return;
    const n = Math.max(1, Math.round(s.w / 13));
    const sw = s.w / n;
    for (let i = 0; i < n; i++) {
      const x0 = s.x + i * sw;
      c.beginPath();
      c.moveTo(x0, s.y + s.h);
      c.lineTo(x0 + sw / 2, s.y);
      c.lineTo(x0 + sw, s.y + s.h);
      c.closePath();
      c.fillStyle = look.spike;
      c.fill();
      c.beginPath();
      c.moveTo(x0 + sw / 2, s.y);
      c.lineTo(x0 + sw, s.y + s.h);
      c.lineTo(x0 + sw / 2, s.y + s.h);
      c.closePath();
      c.fillStyle = look.spikeDark;
      c.globalAlpha = 0.7;
      c.fill();
      c.globalAlpha = 1;
      c.strokeStyle = 'rgba(255,255,255,0.45)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x0 + sw / 2 - 1.4, s.y + s.h * 0.36);
      c.lineTo(x0 + sw / 2, s.y + 2);
      c.stroke();
    }
    c.fillStyle = 'rgba(0,0,0,0.18)';
    c.fillRect(s.x, s.y + s.h - 2, s.w, 2.5);
  }

  function drawGoal(c: CanvasRenderingContext2D, t: number): void {
    const gx = state.goal.x;
    const gy = state.goal.y;
    if (gx < camX - 50 || gx > camX + W + 50) return;
    const wave = Math.sin(t * 0.006);
    const wave2 = Math.sin(t * 0.006 + 1.4);

    // glow when close
    const near = clamp(1 - Math.abs(state.player.x - gx) / 160, 0, 1);
    if (near > 0.05) {
      const gg = c.createRadialGradient(gx, gy - 40, 4, gx, gy - 40, 70);
      gg.addColorStop(0, look.accent);
      gg.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalAlpha = 0.28 * near;
      c.fillStyle = gg;
      c.beginPath();
      c.arc(gx, gy - 40, 70, 0, TAU);
      c.fill();
      c.globalAlpha = 1;
    }
    // base
    c.fillStyle = look.cap;
    rr(c, gx - 15, gy - 7, 30, 8, 4);
    c.fill();
    c.fillStyle = 'rgba(0,0,0,0.25)';
    rr(c, gx - 11, gy - 2, 22, 3, 1.5);
    c.fill();
    // pole
    const pole = c.createLinearGradient(gx - 2.5, 0, gx + 2.5, 0);
    pole.addColorStop(0, '#e2e8f0');
    pole.addColorStop(1, '#94a3b8');
    rr(c, gx - 2.2, gy - 86, 4.4, 82, 2);
    c.fillStyle = pole;
    c.fill();
    // top orb
    c.fillStyle = '#fde047';
    c.beginPath();
    c.arc(gx, gy - 88, 4.8, 0, TAU);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.75)';
    c.beginPath();
    c.arc(gx - 1.4, gy - 89.6, 1.6, 0, TAU);
    c.fill();
    // waving flag
    c.beginPath();
    c.moveTo(gx + 1.5, gy - 84);
    c.quadraticCurveTo(gx + 16, gy - 84 + wave * 2.5, gx + 32, gy - 76 + wave2 * 3.5);
    c.quadraticCurveTo(gx + 18, gy - 71 + wave * 2, gx + 1.5, gy - 64);
    c.closePath();
    c.fillStyle = look.accent;
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.55)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(gx + 5, gy - 79);
    c.quadraticCurveTo(gx + 16, gy - 78 + wave * 1.5, gx + 26, gy - 75 + wave2 * 2);
    c.stroke();
    c.fillStyle = look.accentInk;
    c.beginPath();
    c.arc(gx + 9, gy - 74, 3, 0, TAU);
    c.fill();
  }

  function drawCoin(c: CanvasRenderingContext2D, coin: StatePlatformer['coinList'][number], t: number): void {
    if (coin.taken) return;
    if (coin.x < camX - 20 || coin.x > camX + W + 20) return;
    const bob = Math.sin(t * 0.005 + coin.id * 1.7) * 2.2;
    const sx = 0.58 + 0.42 * Math.abs(Math.cos(t * 0.004 + coin.id));
    const x = coin.x;
    const y = coin.y + bob;
    const gg = c.createRadialGradient(x, y, 2, x, y, 15);
    gg.addColorStop(0, 'rgba(253,224,71,0.5)');
    gg.addColorStop(1, 'rgba(253,224,71,0)');
    c.fillStyle = gg;
    c.beginPath();
    c.arc(x, y, 15, 0, TAU);
    c.fill();
    c.save();
    c.translate(x, y);
    c.scale(sx, 1);
    c.beginPath();
    c.arc(0, 0, 8, 0, TAU);
    c.fillStyle = look.coin;
    c.fill();
    c.lineWidth = 1.8;
    c.strokeStyle = look.coinRim;
    c.stroke();
    c.beginPath();
    c.arc(0, 0, 4.4, 0, TAU);
    c.strokeStyle = 'rgba(255,255,255,0.6)';
    c.lineWidth = 1.2;
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.beginPath();
    c.arc(-2.6, -2.8, 1.5, 0, TAU);
    c.fill();
    c.restore();
  }

  function drawEnemy(c: CanvasRenderingContext2D, e: PlatformerEnemy, t: number): void {
    if (!e.alive) return;
    if (e.x < camX - 30 || e.x > camX + W + 30) return;
    c.save();
    if (e.kind === 'slime') {
      const hop = Math.abs(Math.sin(t * 0.006 + e.id * 1.3)) * 2.6;
      c.translate(e.x, e.y - hop);
      c.fillStyle = 'rgba(0,0,0,0.16)';
      c.beginPath();
      c.ellipse(0, hop + 1, 12, 3.4, 0, 0, TAU);
      c.fill();
      const w = 24;
      const h = 19;
      const g = c.createLinearGradient(0, -h, 0, 0);
      g.addColorStop(0, look.slimeHi);
      g.addColorStop(1, look.slime);
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-w / 2, 0);
      c.quadraticCurveTo(-w / 2 - 1.5, -h * 0.92, 0, -h);
      c.quadraticCurveTo(w / 2 + 1.5, -h * 0.92, w / 2, 0);
      c.quadraticCurveTo(0, 3.4, -w / 2, 0);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(15,23,42,0.2)';
      c.lineWidth = 1.2;
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.beginPath();
      c.ellipse(-5.5, -h * 0.68, 4, 2.2, -0.5, 0, TAU);
      c.fill();
      const dx = e.dir * 3;
      for (const off of [-4.4, 4.4]) {
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(dx + off, -h * 0.5, 3.1, 0, TAU);
        c.fill();
        c.fillStyle = '#0f172a';
        c.beginPath();
        c.arc(dx + off + e.dir * 1.1, -h * 0.5 + 0.3, 1.5, 0, TAU);
        c.fill();
      }
      c.strokeStyle = '#0f172a';
      c.lineWidth = 1.2;
      c.lineCap = 'round';
      c.beginPath();
      c.arc(dx, -h * 0.3, 2.4, 0.15 * Math.PI, 0.85 * Math.PI);
      c.stroke();
    } else {
      const step = Math.abs(Math.sin(t * 0.008 + e.id)) * 1.4;
      c.translate(e.x, e.y - step);
      c.fillStyle = 'rgba(0,0,0,0.16)';
      c.beginPath();
      c.ellipse(0, step + 1, 13, 3.4, 0, 0, TAU);
      c.fill();
      // legs
      c.strokeStyle = '#1e1b4b';
      c.lineWidth = 1.8;
      c.lineCap = 'round';
      for (const lx of [-8, 0, 8]) {
        c.beginPath();
        c.moveTo(lx, -7);
        c.lineTo(lx + e.dir * 2, -1 + Math.sin(t * 0.012 + lx) * 1.2);
        c.stroke();
      }
      // shell
      const g = c.createLinearGradient(0, -21, 0, -3);
      g.addColorStop(0, look.beetleHi);
      g.addColorStop(1, look.beetle);
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(0, -12, 12.5, 9.5, 0, Math.PI, 0);
      c.lineTo(12.5, -6);
      c.quadraticCurveTo(0, -1, -12.5, -6);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(15,23,42,0.28)';
      c.lineWidth = 1.2;
      c.stroke();
      c.beginPath();
      c.moveTo(0, -21);
      c.lineTo(0, -3.4);
      c.strokeStyle = 'rgba(15,23,42,0.3)';
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.4)';
      c.beginPath();
      c.ellipse(-5, -16, 3.4, 1.8, -0.4, 0, TAU);
      c.fill();
      // head
      const hx = e.dir * 10.5;
      c.fillStyle = '#1e1b4b';
      c.beginPath();
      c.arc(hx, -10, 5.4, 0, TAU);
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(hx + e.dir * 1.6, -10.6, 2.3, 0, TAU);
      c.fill();
      c.fillStyle = '#0f172a';
      c.beginPath();
      c.arc(hx + e.dir * 2.4, -10.6, 1.1, 0, TAU);
      c.fill();
      // antennae
      c.strokeStyle = '#1e1b4b';
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(hx, -14.5);
      c.lineTo(hx + e.dir * 4, -20);
      c.moveTo(hx, -14.5);
      c.lineTo(hx - e.dir * 3, -19.5);
      c.stroke();
    }
    c.restore();
  }

  function drawPlayer(c: CanvasRenderingContext2D, t: number): void {
    const p = state.player;
    const blink = p.invulnMs > 0 && Math.floor(state.timeMs / 80) % 2 === 0;
    c.save();
    if (p.onGround) {
      c.fillStyle = 'rgba(0,0,0,0.2)';
      c.beginPath();
      c.ellipse(p.x, p.y + 1, 9, 3, 0, 0, TAU);
      c.fill();
    }
    if (blink) c.globalAlpha = 0.4;

    const running = p.onGround && Math.abs(p.vx) > 24;
    const stride = Math.sin(t * 0.024);
    const bobY = running ? Math.abs(stride) * 1.2 : 0;
    c.translate(p.x, p.y - bobY);
    c.scale(p.facing, 1);

    if (state.hero === 'runner') {
      // legs
      c.fillStyle = '#1e3a8a';
      if (running) {
        rr(c, -5 + stride * 2.4, -6, 4.4, 6.2, 2);
        c.fill();
        rr(c, 0.6 - stride * 2.4, -6, 4.4, 6.2, 2);
        c.fill();
      } else {
        rr(c, -5, -6, 4.4, 6, 2);
        c.fill();
        rr(c, 1, -6, 4.4, 6, 2);
        c.fill();
      }
      // scarf
      const sc = Math.sin(t * 0.012) * 2.2;
      c.fillStyle = '#f97316';
      c.beginPath();
      c.moveTo(-4, -15.5);
      c.quadraticCurveTo(-11 - Math.abs(p.vx) * 0.02, -14 + sc, -15 - Math.abs(p.vx) * 0.03, -10 + sc);
      c.quadraticCurveTo(-10, -12.5 + sc * 0.6, -3, -12.5);
      c.closePath();
      c.fill();
      // body (hoodie)
      const bg = c.createLinearGradient(-6, -17, 6, -5);
      bg.addColorStop(0, '#38bdf8');
      bg.addColorStop(1, '#0284c7');
      rr(c, -6.2, -17, 12.4, 12.2, 4.4);
      c.fillStyle = bg;
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)';
      rr(c, -4.4, -15.4, 4, 4.4, 2);
      c.fill();
      // head
      c.fillStyle = '#fde68a';
      c.beginPath();
      c.arc(0.4, -19.6, 5.6, 0, TAU);
      c.fill();
      // hair cap
      c.fillStyle = '#334155';
      c.beginPath();
      c.arc(0.4, -20.4, 5.7, Math.PI * 1.02, Math.PI * 1.98);
      c.quadraticCurveTo(3.6, -21.6, 0.4, -22.2);
      c.closePath();
      c.fill();
      // eye
      c.fillStyle = '#1e293b';
      c.beginPath();
      c.arc(3, -19.2, 1.2, 0, TAU);
      c.fill();
      c.fillStyle = 'rgba(244,114,182,0.6)';
      c.beginPath();
      c.arc(1.4, -17.4, 1.4, 0, TAU);
      c.fill();
    } else {
      // spring under feet when jumping
      c.strokeStyle = '#94a3b8';
      c.lineWidth = 2;
      c.beginPath();
      if (p.onGround) {
        c.moveTo(-4, -2);
        c.lineTo(4, -2);
      } else {
        c.moveTo(-3.4, -1);
        c.lineTo(3.4, -1);
        c.lineTo(-3.4, -3.4);
        c.lineTo(3.4, -3.4);
        c.lineTo(-3.4, -5.8);
      }
      c.stroke();
      // legs
      c.fillStyle = '#64748b';
      rr(c, -5.6, -8, 4.4, 4.4, 1.6);
      c.fill();
      rr(c, 1.2, -8, 4.4, 4.4, 1.6);
      c.fill();
      // body
      const bg = c.createLinearGradient(-7, -18, 7, -7);
      bg.addColorStop(0, '#e2e8f0');
      bg.addColorStop(1, '#94a3b8');
      rr(c, -7.4, -17.4, 14.8, 11.2, 3.4);
      c.fillStyle = bg;
      c.fill();
      c.strokeStyle = '#475569';
      c.lineWidth = 1.1;
      c.stroke();
      // chest light
      c.fillStyle = '#22d3ee';
      rr(c, -2, -14.6, 5.4, 3.2, 1.4);
      c.fill();
      // head
      const hg = c.createLinearGradient(0, -24, 0, -17);
      hg.addColorStop(0, '#f1f5f9');
      hg.addColorStop(1, '#94a3b8');
      rr(c, -6.6, -24.2, 13.2, 7.6, 2.8);
      c.fillStyle = hg;
      c.fill();
      c.strokeStyle = '#475569';
      c.lineWidth = 1.1;
      c.stroke();
      // visor
      c.fillStyle = '#0f172a';
      rr(c, -0.4, -22.2, 6, 3.4, 1.5);
      c.fill();
      c.fillStyle = '#22d3ee';
      rr(c, 0.6, -21.4, 2.2, 1.9, 0.9);
      c.fill();
      // antenna
      c.strokeStyle = '#475569';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(-1.4, -24.2);
      c.lineTo(-2.6, -28);
      c.stroke();
      c.fillStyle = '#f97316';
      c.beginPath();
      c.arc(-2.8, -28.6, 1.8, 0, TAU);
      c.fill();
      // side rivet
      c.fillStyle = '#fbbf24';
      c.beginPath();
      c.arc(-4.6, -11, 1.2, 0, TAU);
      c.fill();
    }
    c.restore();
  }

  function drawEffects(c: CanvasRenderingContext2D): void {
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
      c.strokeStyle = 'rgba(15,23,42,0.82)';
      c.strokeText(p.text, p.x, p.y - k * 32);
      c.fillStyle = p.color;
      c.fillText(p.text, p.x, p.y - k * 32);
      c.restore();
    }
  }

  function drawHud(c: CanvasRenderingContext2D): void {
    const layout = platformerLayout(state.levelIndex);
    const progress = clamp(state.player.x / Math.max(1, state.goal.x), 0, 1);
    c.save();
    c.textBaseline = 'middle';

    // top-left pill
    const label = `${worldSpec.name} · ${state.levelIndex + 1}/${state.levelCount} ${layout.name}`;
    c.font = `800 11px ${FONT}`;
    const tw = Math.min(240, c.measureText(label).width + 24);
    c.fillStyle = 'rgba(15,23,42,0.62)';
    rr(c, 12, 12, tw, 26, 13);
    c.fill();
    c.fillStyle = look.pillText;
    c.textAlign = 'left';
    c.fillText(label, 24, 25.5);

    // top-right hearts as potential stars
    c.fillStyle = 'rgba(15,23,42,0.62)';
    rr(c, W - 72, 12, 60, 26, 13);
    c.fill();
    for (let i = 0; i < 3; i++) {
      const filled = i < state.hearts;
      drawStar(c, W - 57 + i * 15, 25.5, 5.4, filled ? '#fde047' : 'rgba(248,250,252,0.28)');
    }

    // progress bar
    const bx = 14;
    const by = 46;
    const bw = W - 28;
    c.fillStyle = 'rgba(15,23,42,0.32)';
    rr(c, bx, by, bw, 6, 3);
    c.fill();
    c.fillStyle = look.dark ? '#67e8f9' : look.accent;
    if (progress > 0.012) {
      rr(c, bx, by, Math.max(6, bw * progress), 6, 3);
      c.fill();
    }
    // goal marker on progress bar
    c.fillStyle = '#fde047';
    c.beginPath();
    c.arc(bx + bw, by + 3, 4.2, 0, TAU);
    c.fill();
    // player marker
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(bx + bw * progress, by + 3, 4.6, 0, TAU);
    c.fill();
    c.fillStyle = look.dark ? '#0f172a' : '#1e293b';
    c.beginPath();
    c.arc(bx + bw * progress, by + 3, 2.2, 0, TAU);
    c.fill();

    // hero subtitle chip bottom-left if space? keep minimal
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
      sx = Math.sin(t * 0.22 + 1.3) * shakeAmp * k;
      sy = Math.cos(t * 0.29) * shakeAmp * k * 0.8;
    }

    c.save();
    c.translate(sx, sy);
    drawBackdrop(c, t);

    c.save();
    c.translate(-camX, 0);
    drawGoal(c, t);
    for (const p of state.platforms) drawPlatform(c, p);
    for (const s of state.spikes) drawSpikes(c, s);
    for (const coin of state.coinList) drawCoin(c, coin, t);
    for (const e of state.enemyList) drawEnemy(c, e, t);
    drawPlayer(c, t);
    drawEffects(c);
    c.restore();

    drawHud(c);
    c.restore();
  }

  // ---------- input ----------

  function bindHoldButton(btn: HTMLButtonElement, onDown: () => void, onUp: () => void): void {
    btn.addEventListener('pointerdown', (e) => {
      if (state.phase !== 'playing' || dialog.isOpen) return;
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
    btnJump,
    () => {
      holdJump = true;
      jumpQueued = true;
    },
    () => {
      holdJump = false;
    },
  );

  const MOVE_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'a', 'd', 'A', 'D']);
  const JUMP_KEYS = new Set([' ', 'ArrowUp', 'w', 'W']);
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'r' || e.key === 'R') {
      if (!e.repeat) newGame();
      return;
    }
    if (MOVE_KEYS.has(e.key)) {
      if (dialog.isOpen || state.phase !== 'playing') return;
      e.preventDefault();
      keys.add(e.key);
      return;
    }
    if (JUMP_KEYS.has(e.key)) {
      if (dialog.isOpen || state.phase !== 'playing') return;
      e.preventDefault();
      if (!e.repeat) jumpQueued = true;
      keys.add(e.key);
    }
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key);
  });
  window.addEventListener('blur', () => {
    holdLeft = false;
    holdRight = false;
    holdJump = false;
    jumpQueued = false;
    keys.clear();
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

  // ---------- lifecycle ----------

  function newGame(): void {
    clearPending();
    modalMode = 'none';
    dialog.close();
    releaseInputs();
    particles.length = 0;
    popups.length = 0;
    shakeMs = 0;
    state = createStatePlatformer(newSeed(), cfg);
    camX = targetCamX();
    lastHud = '';
    lastEvent = 'ready';
    setTipVisible(true);
    updateHud();
    syncDataset();
    draw();
    chrome.toast(`${worldSpec.name} · ${heroSpec.name} — ${heroSpec.subtitle}`, 1900);
  }

  const loop = new GameLoop(
    {
      update: (dtMs) => stepSim(dtMs),
      render: () => draw(),
      onError: (error) => console.error('[arcade-platformer] loop error', error),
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