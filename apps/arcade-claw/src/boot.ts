import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { burstFx, createFxState, popFx, shakeFx, stepFx, type FxState } from '@games/fx';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  FxDomRenderer,
  applyFxShake,
  hapticCue,
  platformStorage,
  prefersReducedMotion,
  watchReducedMotion,
  type BrandConfig,
} from '@games/ui';
import type { TimingGrade } from '@games/timing';
import {
  CLAW_MACHINES,
  CLAW_MODES,
  arcadeClawSummary,
  clawCollectionProgress,
  clawCurrentX,
  clawDropProgress,
  createStateArcadeClaw,
  dispatchArcadeClaw,
  normalizeConfigArcadeClaw,
  type ArcadeClawEvent,
  type ClawPrizeSpec,
  type StateArcadeClaw,
} from '@games/kernel-arcade-claw';
import { plushSvg } from './plush';

export interface GameArcadeClawOptions {
  machine?: string;
  mode?: string;
}

export interface BootArcadeClawConfig {
  brand: BrandConfig;
  game?: GameArcadeClawOptions;
}

const GRADE_LABEL: Record<TimingGrade, string> = {
  perfect: '完美',
  good: '不错',
  ok: '还行',
  miss: '扑空',
};

function sanitizeBest(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return Math.floor(raw);
  if (raw && typeof raw === 'object') {
    const score = (raw as { score?: unknown }).score;
    if (typeof score === 'number' && Number.isFinite(score) && score > 0) return Math.floor(score);
  }
  return 0;
}

export function bootArcadeClaw({ brand, game }: BootArcadeClawConfig): void {
  const cfg = normalizeConfigArcadeClaw(game);
  const machineSpec = CLAW_MACHINES[cfg.machine];
  const modeSpec = CLAW_MODES[cfg.mode];
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const collectionSlot = `arcade-claw:collection:${cfg.machine}`;
  const bestSlot = `arcade-claw:best:${cfg.machine}:${cfg.mode}`;
  let best = sanitizeBest(store.load<unknown>(bestSlot, 0));

  const stageEl = $('#stage');
  const cabinetEl = $('#cabinet');
  const glassEl = $('#glass');
  const toysEl = $('#toys');
  const clawEl = $('#claw');
  const beamEl = $('#beam');
  const fxLayer = $('#fx-layer');
  const scoreEl = $('#score');
  const caughtEl = $('#caught');
  const triesEl = $('#tries');
  const bestEl = $('#best');
  const statusEl = $('#status');
  const modeTagEl = $('#mode-tag');
  const dexCountEl = $('#dex-count');
  const machineNameEl = $('#machine-name');
  const machineSubEl = $('#machine-sub');
  const dexItemsEl = $('#dex-items');
  const dropBtn = $<HTMLButtonElement>('#drop-btn');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');

  cabinetEl.classList.remove('clw-cabinet--candy', 'clw-cabinet--forest', 'clw-cabinet--space');
  cabinetEl.classList.add(`clw-cabinet--${cfg.machine}`);
  machineNameEl.textContent = machineSpec.name;
  machineSubEl.textContent = machineSpec.subtitle.split(' · ')[1] ?? machineSpec.subtitle;
  modeTagEl.textContent = `${machineSpec.name} · ${modeSpec.name}`;
  modeTagEl.title = modeSpec.hint;

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  const fxRenderer = new FxDomRenderer(fxLayer);
  let reduced = prefersReducedMotion();
  let fx: FxState = createFxState(19, reduced ? 0 : 1);
  watchReducedMotion((r) => {
    reduced = r;
    fx = { ...fx, motion: r ? 0 : 1 };
  });

  const savedCollection = store.load<unknown>(collectionSlot, {});
  let state: StateArcadeClaw = createStateArcadeClaw(cfg, savedCollection);
  let roundEnded = false;
  let modalTimer = 0;
  let returnTimer = 0;
  let wasDropping = false;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
    },
  });

  interface DexChip {
    el: HTMLElement;
    countEl: HTMLElement;
    prize: ClawPrizeSpec;
  }
  const dexChips: DexChip[] = machineSpec.prizes.map((prize) => {
    const el = document.createElement('div');
    el.className = 'clw-dex__item';
    el.dataset.prize = prize.id;
    const icon = document.createElement('span');
    icon.className = 'clw-dex__icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = plushSvg(prize.kind);
    const name = document.createElement('span');
    name.className = 'clw-dex__name';
    name.textContent = prize.name;
    const countEl = document.createElement('span');
    countEl.className = 'clw-dex__count';
    countEl.textContent = '—';
    el.append(icon, name, countEl);
    dexItemsEl.appendChild(el);
    return { el, countEl, prize };
  });

  let slotEls: HTMLElement[] = [];

  function buildSlots(): void {
    toysEl.innerHTML = '';
    slotEls = state.slots.map((slot) => {
      const el = document.createElement('div');
      el.className = `clw-toy clw-toy--${slot.kind}`;
      el.dataset.slot = String(slot.index);
      el.dataset.kind = slot.kind;
      el.style.left = `${(slot.x * 100).toFixed(2)}%`;
      el.style.top = `${(slot.y * 100).toFixed(2)}%`;
      el.style.zIndex = String(Math.round(slot.y * 100));
      el.style.setProperty('--bob-delay', `${(-slot.index * 0.37).toFixed(2)}s`);
      el.innerHTML = `<span class="clw-toy__plush">${plushSvg(slot.kind)}</span>`;
      toysEl.appendChild(el);
      return el;
    });
    syncSlots();
  }

  function syncSlots(): void {
    state.slots.forEach((slot, i) => {
      const el = slotEls[i];
      if (!el) return;
      el.classList.toggle('is-caught', slot.caught);
      el.hidden = slot.caught;
      el.dataset.caught = slot.caught ? '1' : '0';
    });
  }

  function updateDex(pulsePrizeId?: string): void {
    const prog = clawCollectionProgress(state.collection, state.machine);
    for (const chip of dexChips) {
      const count = state.collection[chip.prize.id] ?? 0;
      chip.el.classList.toggle('is-owned', count > 0);
      chip.el.dataset.count = String(count);
      setText(chip.countEl, count > 0 ? `×${count}` : '—');
      chip.el.title = count > 0 ? `${chip.prize.name} · 已获得 ${count} 次` : `${chip.prize.name} · 未获得`;
      if (pulsePrizeId === chip.prize.id) pulseClass(chip.el, 'is-bumped');
    }
    setText(dexCountEl, `图鉴 ${prog.owned}/${prog.total}`);
    return;
  }

  function statusText(): string {
    if (state.phase === 'done') {
      const prog = clawCollectionProgress(state.collection, state.machine);
      return `本局结束：抓到 ${state.caught} 只 · 图鉴 ${prog.owned}/${prog.total}`;
    }
    if (state.phase === 'drop' || state.drop) {
      const grade = state.lastGrade ? GRADE_LABEL[state.lastGrade] : '';
      return state.lastGrade === 'miss' ? '落爪…看准位置' : `落爪：${grade}位置，等爪子合拢…`;
    }
    switch (state.lastEvent) {
      case 'catch':
        return `抓到 ${state.lastPrizeName}！+${state.lastPoints}${state.lastIsNew ? ' · 新发现' : ''}`;
      case 'miss':
        return `扑空了，还剩 ${state.triesLeft} 次机会`;
      case 'drop':
        return '落爪！等爪子合拢…';
      default:
        return '对准娃娃时按下落爪';
    }
  }

  function renderHud(): void {
    setText(scoreEl, String(state.score));
    setText(caughtEl, String(state.caught));
    setText(triesEl, `${state.triesLeft}/${state.triesTotal}`);
    setText(bestEl, String(best));
    setText(statusEl, statusText());
    setText(modalBest, String(best));
    dropBtn.classList.toggle('is-busy', state.phase === 'drop');
  }

  function syncFrame(): void {
    const glassH = glassEl.clientHeight;
    const clawH = clawEl.offsetHeight;
    const clawX = state.drop ? state.drop.x : clawCurrentX(state);
    const progress = state.drop ? clawDropProgress(state) : 0;

    if (state.drop) {
      if (wasDropping === false) {
        clawEl.classList.remove('is-returning');
        window.clearTimeout(returnTimer);
      }
      clawEl.classList.remove('is-returning');
      window.clearTimeout(returnTimer);
    } else if (wasDropping) {
      clawEl.classList.add('is-returning');
      window.clearTimeout(returnTimer);
      returnTimer = window.setTimeout(() => clawEl.classList.remove('is-returning'), 260);
    }
    wasDropping = !!state.drop;

    let travel = 0;
    if (state.drop && glassH > 0 && clawH > 0) {
      const slot = state.slots[state.drop.slot];
      const targetY = (slot ? slot.y : 0.68) * glassH;
      const maxTravel = Math.max(0, Math.min(glassH - clawH - 4, targetY - clawH * 0.88));
      const eased = 1 - Math.pow(1 - Math.min(1, Math.max(0, progress)), 2.2);
      travel = maxTravel * eased;
    }
    clawEl.style.left = `${(clawX * 100).toFixed(2)}%`;
    clawEl.style.transform = `translate(-50%, ${travel.toFixed(1)}px)`;
    clawEl.classList.toggle('is-drop', !!state.drop);
    clawEl.classList.toggle('is-closed', !!state.drop && progress >= 0.72);
    beamEl.style.left = `${(clawX * 100).toFixed(2)}%`;
    beamEl.classList.toggle('is-drop', !!state.drop);

    const prog = clawCollectionProgress(state.collection, state.machine);
    let targetSlot = '';
    let bestDist = Number.POSITIVE_INFINITY;
    for (const slot of state.slots) {
      if (slot.caught) continue;
      const d = Math.abs(clawX - slot.x);
      if (d < bestDist) {
        bestDist = d;
        targetSlot = String(slot.index);
      }
    }

    stageEl.dataset.timeMs = String(Math.round(state.timeMs));
    stageEl.dataset.swingMs = String(Math.round(state.swingMs));
    stageEl.dataset.swingPeriodMs = String(state.swingPeriodMs);
    stageEl.dataset.clawX = clawX.toFixed(4);
    stageEl.dataset.clawPct = (clawX * 100).toFixed(2);
    stageEl.dataset.dropActive = state.drop ? '1' : '0';
    stageEl.dataset.dropProgress = progress.toFixed(3);
    stageEl.dataset.dropSlot = state.drop ? String(state.drop.slot) : '';
    stageEl.dataset.dropGrade = state.drop ? state.drop.grade : '';
    stageEl.dataset.dropX = state.drop ? state.drop.x.toFixed(4) : '';
    stageEl.dataset.triesLeft = String(state.triesLeft);
    stageEl.dataset.triesTotal = String(state.triesTotal);
    stageEl.dataset.caught = String(state.caught);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.best = String(best);
    stageEl.dataset.dexOwned = String(prog.owned);
    stageEl.dataset.dexTotal = String(prog.total);
    stageEl.dataset.newThisRound = String(state.newThisRound);
    stageEl.dataset.targetSlot = targetSlot;
    stageEl.dataset.slots = state.slots.map((s) => `${s.x},${s.y},${s.caught ? 1 : 0}`).join('|');
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
  }

  function render(): void {
    renderHud();
    updateDex();
    stageEl.dataset.status = state.phase === 'done' ? 'done' : 'playing';
    stageEl.dataset.phase = state.phase;
    stageEl.dataset.endedReason = state.phase === 'done' ? 'done' : '';
    stageEl.dataset.machine = state.machine;
    stageEl.dataset.mode = state.mode;
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastGrade = state.lastGrade;
    stageEl.dataset.lastPrizeId = state.lastPrizeId;
    stageEl.dataset.lastPrizeName = state.lastPrizeName;
    stageEl.dataset.lastIsNew = String(state.lastIsNew);
    stageEl.dataset.lastPoints = String(state.lastPoints);
    stageEl.dataset.lastCount = String(state.lastCount);
    stageEl.dataset.lastDropX = state.lastDropX.toFixed(4);
    stageEl.dataset.lastDistance = state.lastDistance.toFixed(4);
    stageEl.dataset.modeTag = `${machineSpec.name} · ${modeSpec.name}`;
    stageEl.dataset.zoneHalf = String(state.zoneHalfWidth);
    syncSlots();
    syncFrame();
  }

  function cancelPendingModal(): void {
    if (modalTimer) {
      window.clearTimeout(modalTimer);
      modalTimer = 0;
    }
  }

  function finishRound(): void {
    if (roundEnded) return;
    roundEnded = true;
    const summary = arcadeClawSummary(state);
    const isRecord = state.score > best && state.score > 0;
    if (isRecord) {
      best = state.score;
      store.save(bestSlot, best);
    }
    setText(modalEyebrow, `${summary.owned}/${summary.total} 图鉴`);
    setText(
      modalTitle,
      summary.caught >= 6
        ? '全部抓中！神爪手'
        : summary.caught >= 3
          ? '收获满满！'
          : summary.caught >= 1
            ? '抓到啦！'
            : '差一点点！',
    );
    setText(
      modalText,
      `${machineSpec.name} · ${modeSpec.name} · 本局抓到 ${summary.caught} 只 · 得分 ${summary.score} · 新发现 ${summary.newThisRound} 只 · 图鉴 ${summary.owned}/${summary.total}${isRecord ? ' · 新纪录！' : ''}`,
    );
    setText(modalScore, String(state.score));
    setText(modalBest, String(best));
    render();
    cancelPendingModal();
    modalTimer = window.setTimeout(() => {
      modalTimer = 0;
      if (!roundEnded) return;
      dialog.open();
      stageEl.dataset.modalOpen = '1';
      if (isRecord) {
        sfx.play('record');
        hapticCue('record');
      } else if (summary.caught > 0) {
        sfx.play('win');
        hapticCue('success');
      } else {
        sfx.play('over');
        hapticCue('fail');
      }
    }, 700);
  }

  function handleEvents(events: ArcadeClawEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'drop') {
        pulseClass(clawEl, 'is-pop');
        sfx.play('select');
        hapticCue('tap');
      } else if (ev.type === 'catch') {
        store.save(collectionSlot, state.collection);
        const slot = state.slots[ev.slot];
        const bx = slot ? slot.x * 100 : 50;
        const by = slot ? slot.y * 100 : 70;
        const popX = 50;
        const popY = Math.max(20, by - 17);
        const perfect = ev.grade === 'perfect';
        fx = burstFx(fx, {
          x: bx,
          y: by - 4,
          preset: ev.isNew ? 'confetti' : perfect ? 'spark' : 'coin',
          count: ev.isNew ? 18 : perfect ? 12 : 8,
          colors: ev.isNew ? ['#f472b6', '#fde047', '#38bdf8', '#a78bfa', '#ffffff'] : ['#fde047', '#fb7185', '#ffffff', '#fdba74'],
          power: ev.isNew ? 1.15 : 0.95,
        });
        fx = popFx(fx, `${GRADE_LABEL[ev.grade]} · ${ev.prizeName} +${ev.points}${ev.isNew ? ' 新发现' : ''}`, {
          x: popX,
          y: popY,
          tone: ev.isNew || perfect ? 'gold' : 'good',
          lifeMs: 920,
        });
        if (ev.isNew) {
          sfx.play('record');
          hapticCue('record');
        } else if (perfect) {
          sfx.play('gold', { semitone: 4 });
          hapticCue('combo');
        } else if (ev.grade === 'good') {
          sfx.play('success');
          hapticCue('success');
        } else {
          sfx.play('score');
          hapticCue('hit');
        }
        pulseClass(scoreEl, 'is-bumped');
        updateDex(ev.prizeId);
      } else if (ev.type === 'miss') {
        const x = Math.min(78, Math.max(22, ev.x * 100));
        fx = shakeFx(fx, 2.2, 170);
        fx = burstFx(fx, {
          x: ev.x * 100,
          y: 72,
          preset: 'hit',
          count: 7,
          colors: ['#94a3b8', '#e2e8f0', '#ffffff', '#fb7185'],
          power: 0.8,
        });
        fx = popFx(fx, '扑空', { x, y: 58, tone: 'bad', lifeMs: 800 });
        sfx.play('miss');
        hapticCue('fail');
      } else if (ev.type === 'done') {
        finishRound();
      }
    }
  }

  function drop(): void {
    if (dialog.isOpen || state.phase !== 'aim') return;
    sfx.unlock();
    dropBtn.classList.add('is-down');
    window.setTimeout(() => dropBtn.classList.remove('is-down'), 120);
    const res = dispatchArcadeClaw(state, { type: 'drop' });
    if (res.events.some((e) => e.type === 'invalid')) {
      hapticCue('warning');
      return;
    }
    state = res.state;
    handleEvents(res.events);
    render();
  }

  function newGame(): void {
    cancelPendingModal();
    roundEnded = false;
    window.clearTimeout(returnTimer);
    wasDropping = false;
    dialog.close();
    clawEl.classList.remove('is-drop', 'is-closed', 'is-returning', 'is-pop');
    state = createStateArcadeClaw(cfg, store.load<unknown>(collectionSlot, {}));
    fx = createFxState(19, reduced ? 0 : 1);
    fxRenderer.clear();
    buildSlots();
    render();
    fxRenderer.render(fx);
    const prog = clawCollectionProgress(state.collection, state.machine);
    chrome.toast(`${machineSpec.name} · ${modeSpec.name} · ${state.triesTotal} 次机会 · 图鉴 ${prog.owned}/${prog.total}`, 1700);
  }

  dropBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    drop();
  });
  dropBtn.addEventListener('click', (e) => {
    if (e.detail !== 0) return;
    drop();
  });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'r' || k === 'R') {
      if (!e.repeat) newGame();
      return;
    }
    if (dialog.isOpen) return;
    if (k === ' ' || k === 'Spacebar' || k === 'ArrowDown' || k === 'Enter') {
      e.preventDefault();
      if (e.repeat) return;
      drop();
    }
  });

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  const loop = new GameLoop(
    {
      update: (dtMs) => {
        if (dialog.isOpen) return;
        if (state.phase !== 'done') {
          const res = dispatchArcadeClaw(state, { type: 'tick', ms: dtMs });
          state = res.state;
          if (res.events.length > 0) {
            handleEvents(res.events);
            render();
          }
        }
        fx = stepFx(fx, dtMs);
        fxRenderer.render(fx);
        applyFxShake(glassEl, fx);
        renderHud();
        syncFrame();
      },
      render: () => {},
      onError: (error) => console.error('[arcade-claw] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 250, maxStepsPerFrame: 16 },
  );

  newGame();
  loop.start();
  bindVisibilityPause(loop);
}