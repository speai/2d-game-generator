import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  hapticCue,
  newSeed,
  prefersReducedMotion,
  type BrandConfig,
  platformStorage,
} from '@games/ui';
import {
  GROW_DIFF_SPEC,
  GROW_DIFFICULTY_LABEL,
  GROW_DURATION_LABEL,
  GROW_ARENA,
  createStateArcadeGrow,
  dispatchArcadeGrow,
  growSizeLevel,
  normalizeConfigArcadeGrow,
  type StateArcadeGrow,
} from '@games/kernel-arcade-grow';

export interface GameArcadeGrowOptions {
  duration?: string;
  difficulty?: string;
}

export interface BootArcadeGrowConfig {
  brand: BrandConfig;
  game?: GameArcadeGrowOptions;
}

const NPC_FISH_SVG = /* html */ `
<svg class="grw-fish__art" viewBox="0 0 64 36" aria-hidden="true">
  <path d="M7 18 L1 4 L18 13 Z" fill="var(--fin)"/>
  <path d="M7 18 L1 32 L18 23 Z" fill="var(--fin)"/>
  <path d="M30 6 Q40 -1 50 6 Z" fill="var(--fin)"/>
  <ellipse cx="34" cy="18" rx="27" ry="13" fill="var(--body)"/>
  <path d="M21 14 Q30 18 21 23" fill="none" stroke="var(--stripe)" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M33 13 Q42 18 33 24" fill="none" stroke="var(--stripe)" stroke-width="2.4" stroke-linecap="round"/>
  <circle cx="48" cy="15" r="3.6" fill="#ffffff"/>
  <circle cx="49" cy="15" r="1.9" fill="#0f172a"/>
  <circle cx="49.7" cy="14.2" r="0.7" fill="#ffffff"/>
</svg>`;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function formatScore(n: number): string {
  return String(Math.max(0, Math.floor(n)));
}

export function bootArcadeGrow({ brand, game }: BootArcadeGrowConfig): void {
  const cfg = normalizeConfigArcadeGrow(game);
  const spec = GROW_DIFF_SPEC[cfg.difficulty];
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'pulse' });
  const bestSlot = `arcade-grow:best:${cfg.duration}:${cfg.difficulty}`;
  const rawBest = store.load<unknown>(bestSlot, 0);
  let best = typeof rawBest === 'number' && Number.isFinite(rawBest) && rawBest > 0 ? Math.floor(rawBest) : 0;
  let bestAtStart = best;
  const reducedMotion = prefersReducedMotion();

  const stageEl = $('#stage');
  const arenaEl = $('#arena');
  const fishLayer = $('#fish-layer');
  const fxLayer = $('#fx-layer');
  const playerEl = $('#player');
  const timeEl = $('#time');
  const scoreEl = $('#score');
  const sizeEl = $('#size');
  const bestEl = $('#best');
  const livesEl = $('#lives');
  const statusEl = $('#status');
  const comboEl = $('#combo');
  const modeTagEl = $('#mode-tag');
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

  let state: StateArcadeGrow = createStateArcadeGrow(cfg, newSeed());
  let endTimer: number | undefined;
  let roundToken = 0;
  const fishEls = new Map<number, HTMLDivElement>();
  let dragging = false;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  stageEl.dataset.difficulty = cfg.difficulty;
  stageEl.dataset.duration = cfg.duration;
  modeTagEl.textContent = `${GROW_DURATION_LABEL[cfg.duration]} · ${GROW_DIFFICULTY_LABEL[cfg.difficulty]}`;

  function layoutArena(): void {
    const w = stageEl.clientWidth;
    const h = stageEl.clientHeight;
    if (w < 2 || h < 2) return;
    const side = Math.max(120, Math.floor(Math.min(w, h)));
    arenaEl.style.width = `${side}px`;
    arenaEl.style.height = `${side}px`;
  }

  function reconcileFish(): void {
    const seen = new Set<number>();
    for (const f of state.fish) {
      seen.add(f.id);
      let el = fishEls.get(f.id);
      if (!el) {
        el = document.createElement('div');
        el.className = `grw-fish grw-fish--t${f.tier}`;
        el.innerHTML = NPC_FISH_SVG;
        el.style.setProperty('--ph', String(f.phase.toFixed(2)));
        fishLayer.appendChild(el);
        fishEls.set(f.id, el);
      }
      el.style.width = `${(f.r * 2 * 1.15).toFixed(2)}%`;
      el.style.left = `${f.x.toFixed(2)}%`;
      el.style.top = `${f.y.toFixed(2)}%`;
      el.style.transform = `translate(-50%, -50%) scaleX(${f.dir})`;
    }
    for (const [id, el] of fishEls) {
      if (!seen.has(id)) {
        el.remove();
        fishEls.delete(id);
      }
    }
  }

  function renderDynamic(): void {
    reconcileFish();
    const p = state.player;
    playerEl.style.width = `${(p.r * 2 * 1.15).toFixed(2)}%`;
    playerEl.style.left = `${p.x.toFixed(2)}%`;
    playerEl.style.top = `${p.y.toFixed(2)}%`;
    playerEl.style.transform = `translate(-50%, -50%) scaleX(${p.dir})`;
    playerEl.classList.toggle('is-hurt', state.invulnMs > 0);
    arenaEl.classList.toggle('is-eat', state.lastEvent === 'eat' && state.comboMs > 0 && state.combo >= 3);
  }

  function syncHud(): void {
    setText(timeEl, String(Math.ceil(state.remainingMs / 1000)));
    setText(scoreEl, formatScore(state.score));
    setText(sizeEl, `Lv.${growSizeLevel(state.eaten)}`);
    setText(bestEl, formatScore(Math.max(best, state.score)));
    const full = Math.max(0, Math.min(spec.lives, state.lives));
    setText(livesEl, '♥'.repeat(full) + '♡'.repeat(spec.lives - full));
    livesEl.setAttribute('aria-label', `生命 ${full}`);
    livesEl.classList.toggle('is-low', full <= 1);
    setText(comboEl, state.combo >= 2 ? `连击 ×${state.combo}` : '连击 ×1');
    comboEl.classList.toggle('is-hot', state.combo >= 2);
  }

  function syncDataset(): void {
    stageEl.dataset.status = state.status;
    stageEl.dataset.endedReason = state.endedReason;
    stageEl.dataset.remainingMs = String(Math.max(0, Math.round(state.remainingMs)));
    stageEl.dataset.elapsedMs = String(Math.round(state.elapsedMs));
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.combo = String(state.combo);
    stageEl.dataset.bestCombo = String(state.bestCombo);
    stageEl.dataset.eaten = String(state.eaten);
    stageEl.dataset.hits = String(state.hits);
    stageEl.dataset.lives = String(state.lives);
    stageEl.dataset.invulnMs = String(Math.max(0, Math.round(state.invulnMs)));
    stageEl.dataset.size = String(growSizeLevel(state.eaten));
    stageEl.dataset.playerR = state.player.r.toFixed(2);
    stageEl.dataset.playerX = state.player.x.toFixed(1);
    stageEl.dataset.playerY = state.player.y.toFixed(1);
    stageEl.dataset.targetX = state.player.targetX.toFixed(1);
    stageEl.dataset.targetY = state.player.targetY.toFixed(1);
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastPoints = String(state.lastPoints);
    stageEl.dataset.lastTier = String(state.lastTier);
    stageEl.dataset.lastReason = state.lastReason;
    stageEl.dataset.best = String(best);
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
    stageEl.dataset.fish = JSON.stringify(
      state.fish.map((f) => ({
        id: f.id,
        tier: f.tier,
        r: f.r,
        x: Number(f.x.toFixed(1)),
        y: Number(f.y.toFixed(1)),
        vx: Number(f.vx.toFixed(1)),
        vy: Number(f.vy.toFixed(1)),
      })),
    );
  }

  function showPop(text: string, x: number, y: number, bad = false): void {
    const el = document.createElement('span');
    el.className = `grw-pop${bad ? ' grw-pop--bad' : ''}`;
    el.textContent = text;
    el.style.left = `${clamp(x, 12, 88)}%`;
    el.style.top = `${clamp(y, 10, 90)}%`;
    fxLayer.appendChild(el);
    window.setTimeout(() => el.remove(), reducedMotion ? 520 : 780);
  }

  function scheduleEnd(): void {
    const token = ++roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    setText(statusEl, state.endedReason === 'time' ? '时间到！' : '被大鱼咬到啦！');
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken || state.status !== 'over') return;
      const record = state.score > bestAtStart && state.score > 0;
      const sizeLv = growSizeLevel(state.eaten);
      setText(modalEyebrow, state.endedReason === 'time' ? 'TIME UP' : 'CAUGHT');
      setText(modalTitle, state.endedReason === 'time' ? '时间到！' : '被大鱼咬到啦！');
      setText(
        modalText,
        `${GROW_DURATION_LABEL[cfg.duration]} · ${GROW_DIFFICULTY_LABEL[cfg.difficulty]} · 吃到 ${state.eaten} 条 · 体型 Lv.${sizeLv} · 最高连击 ×${Math.max(1, state.bestCombo)}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, formatScore(state.score));
      setText(modalBest, formatScore(best));
      syncDataset();
      dialog.open();
      syncDataset();
      if (record) sfx.play('record', { delay: 0.2 });
    }, 460);
  }

  function handleEvents(events: string[]): void {
    for (const ev of events) {
      if (ev === 'eat') {
        if (state.combo >= 2) {
          sfx.play('combo', { semitone: Math.min(state.combo, 6) * 1 });
          hapticCue('combo');
        } else {
          sfx.play('eat');
          hapticCue('success');
        }
        showPop(`+${state.lastPoints}`, state.player.x, state.player.y - 5);
        setText(
          statusEl,
          state.combo >= 2 ? `连吃 ×${state.combo} · +${state.lastPoints} 分` : `吃到一条 · +${state.lastPoints} 分`,
        );
        pulseClass(scoreEl, 'is-bumped');
        if (state.combo >= 2) pulseClass(comboEl, 'is-bumped');
        if (state.score > best) {
          best = state.score;
          store.save(bestSlot, best);
        }
      } else if (ev === 'hit') {
        sfx.play('hit');
        hapticCue('fail');
        showPop('−1 ♥', state.player.x, state.player.y - 5, true);
        pulseClass(livesEl, 'is-bumped');
        if (state.lives > 0) setText(statusEl, `被大鱼咬到了！还剩 ${state.lives} 颗心`);
      } else if (ev === 'over') {
        if (state.endedReason === 'time') sfx.play('over');
        scheduleEnd();
      }
    }
  }

  function apply(action: Parameters<typeof dispatchArcadeGrow>[1]): void {
    const before = state;
    const res = dispatchArcadeGrow(state, action);
    if (res.state === before) return;
    state = res.state;
    if (res.events.length) handleEvents(res.events);
    syncHud();
    syncDataset();
  }

  function setTarget(x: number, y: number): void {
    if (state.status !== 'playing' || dialog.isOpen) return;
    apply({ type: 'move', x, y });
  }

  function pointerToLogical(e: PointerEvent): void {
    const rect = arenaEl.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    const x = ((e.clientX - rect.left) / rect.width) * GROW_ARENA;
    const y = ((e.clientY - rect.top) / rect.height) * GROW_ARENA;
    setTarget(x, y);
  }

  function newGame(): void {
    roundToken++;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    bestAtStart = best;
    state = createStateArcadeGrow({ duration: cfg.duration, difficulty: cfg.difficulty }, newSeed());
    for (const el of fishEls.values()) el.remove();
    fishEls.clear();
    fxLayer.replaceChildren();
    setText(statusEl, '把小鱼带向更小的鱼，别碰大鱼');
    syncHud();
    renderDynamic();
    syncDataset();
    chrome.toast(`${GROW_DURATION_LABEL[cfg.duration]} · ${GROW_DIFFICULTY_LABEL[cfg.difficulty]} · 追上更小的鱼`, 1600);
  }

  const loop = new GameLoop(
    {
      update: (dtMs) => {
        if (state.status !== 'playing' || dialog.isOpen) return;
        apply({ type: 'tick', ms: dtMs });
      },
      render: () => {
        renderDynamic();
        syncDataset();
      },
      onError: (error) => console.error('[arcade-grow] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 250, maxStepsPerFrame: 16 },
  );

  arenaEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sfx.unlock();
    dragging = true;
    try {
      arenaEl.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic pointer events have no capture target */
    }
    pointerToLogical(e);
  });
  arenaEl.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' && !dragging) return;
    pointerToLogical(e);
  });
  arenaEl.addEventListener('pointerup', () => {
    dragging = false;
  });
  arenaEl.addEventListener('pointercancel', () => {
    dragging = false;
  });
  arenaEl.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('pointerup', () => {
    dragging = false;
  });

  const KEY_DIR: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    a: [-1, 0],
    A: [-1, 0],
    ArrowRight: [1, 0],
    d: [1, 0],
    D: [1, 0],
    ArrowUp: [0, -1],
    w: [0, -1],
    W: [0, -1],
    ArrowDown: [0, 1],
    s: [0, 1],
    S: [0, 1],
  };
  window.addEventListener('keydown', (e) => {
    const dir = KEY_DIR[e.key];
    if (dir) {
      e.preventDefault();
      if (state.status !== 'playing' || dialog.isOpen) return;
      const p = state.player;
      // Nudge the target 20 units from where the fish is heading right now.
      const baseX = Number.isFinite(p.targetX) ? p.targetX : p.x;
      const baseY = Number.isFinite(p.targetY) ? p.targetY : p.y;
      setTarget(clamp(baseX + dir[0] * 20, 0, GROW_ARENA), clamp(baseY + dir[1] * 20, 0, GROW_ARENA));
    } else if (e.key === 'r' || e.key === 'R') {
      if (e.repeat) return;
      newGame();
    }
  });

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => layoutArena());
    ro.observe(stageEl);
  }
  window.addEventListener('resize', () => layoutArena());

  layoutArena();
  syncHud();
  renderDynamic();
  syncDataset();
  loop.start();
  bindVisibilityPause(loop);
  chrome.toast(`${GROW_DURATION_LABEL[cfg.duration]} · ${GROW_DIFFICULTY_LABEL[cfg.difficulty]} · 追上更小的鱼`, 1800);
}