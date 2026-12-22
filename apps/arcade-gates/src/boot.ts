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
  GATES_COUNT,
  GATES_PLAYER_Y,
  GATES_STAGE_LABEL,
  GATES_START_LABEL,
  createStateArcadeGates,
  dispatchArcadeGates,
  normalizeConfigArcadeGates,
  type GatesGate,
  type StateArcadeGates,
} from '@games/kernel-arcade-gates';

export interface GameArcadeGatesOptions {
  stage?: string;
  start?: string;
}

export interface BootArcadeGatesConfig {
  brand: BrandConfig;
  game?: GameArcadeGatesOptions;
}

function fmtDelta(delta: number): string {
  if (delta > 0) return `+${delta}`;
  if (delta < 0) return `−${Math.abs(delta)}`;
  return '±0';
}

export function bootArcadeGates({ brand, game }: BootArcadeGatesConfig): void {
  const cfg = normalizeConfigArcadeGates(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'pulse' });
  const bestSlot = `arcade-gates:best:${cfg.stage}:${cfg.start}`;
  const rawBest = store.load<unknown>(bestSlot, 0);
  let best = typeof rawBest === 'number' && Number.isFinite(rawBest) && rawBest > 0 ? Math.floor(rawBest) : 0;
  let bestAtStart = best;
  const reducedMotion = prefersReducedMotion();

  const stageEl = $('#stage');
  const controlsEl = $('#controls');
  const trackEl = $('#track');
  const gatesLayer = $('#gates-layer');
  const laneLeftEl = $('#lane-left');
  const laneRightEl = $('#lane-right');
  const runnerEl = $('#runner');
  const runnerDotsEl = $('#runner-dots');
  const runnerCountEl = $('#runner-count');
  const fxLayer = $('#fx-layer');
  const flashEl = $('#flash');
  const crowdEl = $('#crowd');
  const progressEl = $('#progress');
  const peakEl = $('#peak');
  const bestEl = $('#best');
  const modeTagEl = $('#mode-tag');
  const statusEl = $('#status');
  const btnLeft = $<HTMLButtonElement>('#btn-left');
  const btnRight = $<HTMLButtonElement>('#btn-right');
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

  let state: StateArcadeGates = createStateArcadeGates(cfg, newSeed());
  let endTimer: number | undefined;
  let finishTimer: number | undefined;
  let roundToken = 0;
  const gateEls = new Map<number, HTMLDivElement>();
  let lastDots = -1;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  stageEl.dataset.stageMode = cfg.stage;
  stageEl.dataset.start = cfg.start;
  modeTagEl.textContent = `${GATES_STAGE_LABEL[cfg.stage]} · 起点 ${GATES_START_LABEL[cfg.start]}`;

  function layout(): void {
    const w = stageEl.clientWidth;
    const h = stageEl.clientHeight;
    if (w < 2 || h < 2) return;
    const controlsH = controlsEl.offsetHeight || 44;
    const availH = Math.max(70, h - controlsH - 8);
    const th = Math.max(70, Math.floor(Math.min(availH, w / 0.62)));
    const tw = Math.floor(th * 0.62);
    trackEl.style.height = `${th}px`;
    trackEl.style.width = `${tw}px`;
    controlsEl.style.width = `${Math.max(150, Math.min(360, tw))}px`;
  }

  function makeGateEl(g: GatesGate): HTMLDivElement {
    const el = document.createElement('div');
    el.className = 'gat-gate';
    el.dataset.gateId = String(g.id);
    const sides: Array<['left' | 'right', GatesGate['left']]> = [
      ['left', g.left],
      ['right', g.right],
    ];
    for (const [side, op] of sides) {
      const door = document.createElement('div');
      const positive = op.kind === 'add' || op.kind === 'mul';
      door.className = `gat-door gat-door--${side} ${positive ? 'is-up' : 'is-down'}`;
      const label = document.createElement('span');
      label.className = 'gat-door__label';
      label.textContent = op.label;
      door.appendChild(label);
      el.appendChild(door);
    }
    return el;
  }

  function reconcileGates(): void {
    const seen = new Set<number>();
    for (const g of state.gates) {
      seen.add(g.id);
      let el = gateEls.get(g.id);
      if (!el) {
        el = makeGateEl(g);
        gatesLayer.appendChild(el);
        gateEls.set(g.id, el);
      }
      el.style.top = `${g.y.toFixed(2)}%`;
      const inZone = g.y > GATES_PLAYER_Y - 16 && g.y < GATES_PLAYER_Y + 14;
      el.classList.toggle('is-near', inZone);
    }
    for (const [id, el] of gateEls) {
      if (!seen.has(id)) {
        el.remove();
        gateEls.delete(id);
      }
    }
  }

  function renderDynamic(): void {
    reconcileGates();
    const right = state.lane === 1;
    runnerEl.style.left = right ? '75%' : '25%';
    runnerEl.classList.toggle('is-right', right);
  }

  function syncHud(): void {
    setText(crowdEl, String(state.crowd));
    setText(progressEl, `${state.gatesPassed}/${GATES_COUNT}`);
    setText(peakEl, String(state.maxCrowd));
    setText(bestEl, String(Math.max(best, state.crowd)));
    setText(runnerCountEl, String(state.crowd));
    const dots = Math.max(1, Math.min(10, state.crowd));
    if (dots !== lastDots) {
      runnerDotsEl.innerHTML = '<i></i>'.repeat(dots);
      runnerDotsEl.dataset.count = String(dots);
      lastDots = dots;
    }
    laneLeftEl.classList.toggle('is-active', state.lane === 0);
    laneRightEl.classList.toggle('is-active', state.lane === 1);
    btnLeft.classList.toggle('is-active', state.lane === 0);
    btnRight.classList.toggle('is-active', state.lane === 1);
  }

  function syncDataset(): void {
    stageEl.dataset.status = state.status;
    stageEl.dataset.endedReason = state.endedReason;
    stageEl.dataset.crowd = String(state.crowd);
    stageEl.dataset.startCrowd = String(state.startCrowd);
    stageEl.dataset.maxCrowd = String(state.maxCrowd);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.lane = String(state.lane);
    stageEl.dataset.laneMoves = String(state.laneMoves);
    stageEl.dataset.gatesPassed = String(state.gatesPassed);
    stageEl.dataset.gatesSpawned = String(state.gatesSpawned);
    stageEl.dataset.finishMs = String(Math.round(state.finishMs));
    stageEl.dataset.elapsedMs = String(Math.round(state.elapsedMs));
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastGateId = String(state.lastGateId);
    stageEl.dataset.lastPicked = state.lastPicked;
    stageEl.dataset.lastPickedLabel = state.lastPickedLabel;
    stageEl.dataset.lastOtherLabel = state.lastOtherLabel;
    stageEl.dataset.lastCrowdBefore = String(state.lastCrowdBefore);
    stageEl.dataset.lastCrowdAfter = String(state.lastCrowdAfter);
    stageEl.dataset.lastCrowdDelta = String(state.lastCrowdDelta);
    stageEl.dataset.best = String(best);
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
    stageEl.dataset.gates = JSON.stringify(
      state.gates.map((g) => ({
        id: g.id,
        y: Number(g.y.toFixed(1)),
        left: g.left.label,
        right: g.right.label,
        lk: g.left.kind,
        rk: g.right.kind,
      })),
    );
  }

  function showPop(text: string, bad: boolean): void {
    const el = document.createElement('span');
    el.className = `gat-pop${bad ? ' gat-pop--bad' : ''}`;
    el.textContent = text;
    el.style.left = state.lane === 0 ? '25%' : '75%';
    el.style.top = `${GATES_PLAYER_Y - 6}%`;
    fxLayer.appendChild(el);
    window.setTimeout(() => el.remove(), reducedMotion ? 480 : 720);
  }

  function flash(bad: boolean): void {
    flashEl.classList.remove('is-bad', 'is-good');
    // restart the CSS animation
    flashEl.getBoundingClientRect();
    flashEl.classList.add(bad ? 'is-bad' : 'is-good');
    if (reducedMotion) window.setTimeout(() => flashEl.classList.remove('is-bad', 'is-good'), 200);
  }

  function scheduleEnd(): void {
    const token = ++roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    if (finishTimer !== undefined) window.clearTimeout(finishTimer);
    finishTimer = undefined;
    const finished = state.endedReason === 'finish';
    setText(statusEl, finished ? '冲过终点！' : '人群被减光了…');
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken || state.status === 'playing') return;
      const record = state.crowd > bestAtStart && state.crowd > 0;
      setText(modalEyebrow, finished ? 'FINISH' : 'WIPED OUT');
      setText(modalTitle, finished ? '到达终点！' : '全军覆没！');
      setText(
        modalText,
        `${GATES_STAGE_LABEL[state.stage]} · 起点 ${GATES_START_LABEL[state.start]} · ${GATES_COUNT} 道门 · 最终 ${state.crowd} 人 · 峰值 ${state.maxCrowd} 人${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(state.crowd));
      setText(modalBest, String(best));
      syncDataset();
      dialog.open();
      syncDataset();
      if (record) sfx.play('record', { delay: 0.2 });
    }, 480);
  }

  function handleEvents(events: string[]): void {
    for (const ev of events) {
      if (ev === 'move') {
        sfx.play('turn');
        hapticCue('tap');
      } else if (ev === 'gate') {
        const delta = state.lastCrowdDelta;
        const sideName = state.lastPicked === 'left' ? '左门' : '右门';
        const good = delta >= 0;
        setText(
          statusEl,
          `${sideName} ${state.lastPickedLabel}：${state.lastCrowdBefore} → ${state.lastCrowdAfter}（${fmtDelta(delta)}）`,
        );
        showPop(`${state.lastPickedLabel} ${fmtDelta(delta)}`, !good);
        flash(!good);
        pulseClass(crowdEl, good ? 'is-bumped' : 'is-shake');
        if (good) {
          sfx.play('score', { semitone: Math.min(4, Math.floor(Math.abs(delta) / 4)) });
          hapticCue(delta >= 8 ? 'combo' : 'step');
        } else {
          sfx.play('warn');
          hapticCue('warning');
        }
        if (state.crowd > best) {
          best = state.crowd;
          store.save(bestSlot, best);
        }
        if (state.gatesPassed >= GATES_COUNT && state.status === 'playing') {
          setText(statusEl, `最后一道门 ${state.lastPickedLabel} · 冲向终点…`);
        }
      } else if (ev === 'wipe') {
        sfx.play('fail');
        hapticCue('fail');
        scheduleEnd();
      } else if (ev === 'finish') {
        sfx.play('win');
        hapticCue('record');
        scheduleEnd();
      }
    }
  }

  function apply(action: Parameters<typeof dispatchArcadeGates>[1]): void {
    const before = state;
    const res = dispatchArcadeGates(state, action);
    if (res.state === before) return;
    state = res.state;
    if (res.events.length) handleEvents(res.events);
    syncHud();
    syncDataset();
  }

  function setLane(lane: 0 | 1): void {
    if (state.status !== 'playing' || dialog.isOpen) return;
    apply({ type: 'move', lane });
  }

  function newGame(): void {
    roundToken++;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    if (finishTimer !== undefined) window.clearTimeout(finishTimer);
    endTimer = undefined;
    finishTimer = undefined;
    dialog.close();
    bestAtStart = best;
    state = createStateArcadeGates({ stage: cfg.stage, start: cfg.start }, newSeed());
    for (const el of gateEls.values()) el.remove();
    gateEls.clear();
    fxLayer.replaceChildren();
    flashEl.classList.remove('is-bad', 'is-good');
    setText(statusEl, '看准加减乘除，切到数字更大的门');
    syncHud();
    renderDynamic();
    syncDataset();
    chrome.toast(`${GATES_STAGE_LABEL[cfg.stage]} · 起点 ${GATES_START_LABEL[cfg.start]} · ${GATES_COUNT} 道门`, 1600);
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
      onError: (error) => console.error('[arcade-gates] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 250, maxStepsPerFrame: 16 },
  );

  btnLeft.addEventListener('click', () => {
    sfx.unlock();
    setLane(0);
  });
  btnRight.addEventListener('click', () => {
    sfx.unlock();
    setLane(1);
  });

  trackEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sfx.unlock();
    const rect = trackEl.getBoundingClientRect();
    if (rect.width < 2) return;
    setLane(e.clientX - rect.left < rect.width / 2 ? 0 : 1);
  });
  trackEl.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      e.preventDefault();
      if (!e.repeat) setLane(0);
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      if (!e.repeat) setLane(1);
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

  // Layout is applied on the next animation frame: the resizer reads the stage box and
  // resizes the track inside it, so running it synchronously inside ResizeObserver would
  // re-enter layout in the same frame ("ResizeObserver loop" warning).
  let layoutQueued = false;
  function scheduleLayout(): void {
    if (layoutQueued) return;
    layoutQueued = true;
    const run = (): void => {
      layoutQueued = false;
      layout();
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
    else run();
  }
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => scheduleLayout());
    ro.observe(stageEl);
  }
  window.addEventListener('resize', () => scheduleLayout());

  layout();
  scheduleLayout();
  syncHud();
  renderDynamic();
  syncDataset();
  loop.start();
  bindVisibilityPause(loop);
  chrome.toast(`${GATES_STAGE_LABEL[cfg.stage]} · 起点 ${GATES_START_LABEL[cfg.start]} · ${GATES_COUNT} 道门`, 1800);
}