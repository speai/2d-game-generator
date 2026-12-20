import { SaveStore } from '@games/core';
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
  COOK_DIFFICULTIES,
  COOK_SCENES,
  COOK_WRONG_PENALTY_MS,
  COOK_WRONG_POINTS,
  cookCurrentDish,
  cookNeedRemaining,
  createStateCook,
  dispatchCook,
  normalizeConfigCook,
  tickCook,
  type ConfigCook,
  type CookDifficulty,
  type CookEvent,
  type CookScene,
  type StateCook,
} from '@games/kernel-cook';

export interface GameCookOptions {
  scene?: CookScene;
  difficulty?: CookDifficulty;
}

export interface BootCookConfig {
  brand: BrandConfig;
  game?: GameCookOptions;
}

const RESULT_PAUSE_MS = 420;

/** Original palette of ingredient dots per scene — simple CSS colors, no images. */
const ING_COLORS: Record<CookScene, Record<string, string>> = {
  home: { tomato: '#ef4444', egg: '#facc15', scallion: '#22c55e', potato: '#d6a85a', pepper: '#16a34a', garlic: '#f5f0dc' },
  veg: { greens: '#4ade80', mushroom: '#a16207', tofu: '#fef9c3', cucumber: '#22c55e', garlic: '#f5f0dc', chili: '#ef4444' },
  sweet: { lotus: '#f9a8d4', osmanthus: '#fbbf24', redbean: '#b91c1c', riceball: '#ffffff', purple: '#7c3aed', coconut: '#e0f2fe' },
};

function fmtTime(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function bootCook({ brand, game }: BootCookConfig): void {
  const cfg: ConfigCook = normalizeConfigCook(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `cook:best:${cfg.scene}:${cfg.difficulty}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const dishEl = $('#dish');
  const needEl = $('#need');
  const trayEl = $('#tray');
  const statusEl = $('#status');
  const scoreEl = $('#score');
  const leftEl = $('#left');
  const timeEl = $('#time');
  const bestEl = $('#best');
  const dishNameEl = $('#dish-name');
  const dishIdxEl = $('#dish-idx');
  const btnStir = $<HTMLButtonElement>('#btn-stir');
  const stirFill = $('#stir-fill');
  const stirLabel = $('#stir-label');
  const stirPct = $('#stir-pct');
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

  let state: StateCook = createStateCook(newSeed(), cfg);
  const ingBtns = new Map<string, HTMLButtonElement>();
  let roundToken = 0;
  let roundEnded = false;
  let endTimer: number | undefined;
  let lastSecond = -1;
  let lastTs = 0;
  let lastEvent = '';
  let lastPoints = 0;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
    },
  });

  function sceneName(): string {
    return COOK_SCENES[state.scene].name;
  }

  function diffName(): string {
    return COOK_DIFFICULTIES[state.difficulty].name;
  }

  function ingName(id: string): string {
    return state.ingredients.find((it) => it.id === id)?.name ?? id;
  }

  function ingColor(id: string): string {
    return ING_COLORS[state.scene][id] ?? '#94a3b8';
  }

  // ---------- board construction ----------

  function buildTray(): void {
    trayEl.innerHTML = '';
    ingBtns.clear();
    const frag = document.createDocumentFragment();
    state.ingredients.forEach((ing) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ck-ing';
      btn.dataset.ing = ing.id;
      btn.style.setProperty('--dot', ingColor(ing.id));
      const dot = document.createElement('span');
      dot.className = 'ck-ing__dot';
      dot.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      label.className = 'ck-ing__label';
      label.textContent = ing.name;
      btn.append(dot, label);
      btn.addEventListener('click', () => onIngClick(ing.id));
      frag.appendChild(btn);
      ingBtns.set(ing.id, btn);
    });
    trayEl.appendChild(frag);
  }

  // ---------- rendering ----------

  function stirRatio(): number {
    if (state.stirTargetMs <= 0) return 0;
    return Math.min(1, Math.max(0, state.stirMs / state.stirTargetMs));
  }

  function renderNeed(): void {
    const dish = cookCurrentDish(state);
    needEl.innerHTML = '';
    const frag = document.createDocumentFragment();
    for (const need of dish.need) {
      const idx = state.ingredients.findIndex((it) => it.id === need.ing);
      const have = idx >= 0 ? (state.added[idx] ?? 0) : 0;
      const done = have >= need.count;
      const chip = document.createElement('span');
      chip.className = done ? 'ck-chip is-done' : 'ck-chip';
      chip.dataset.ing = need.ing;
      const dot = document.createElement('span');
      dot.className = 'ck-chip__dot';
      dot.style.setProperty('--dot', ingColor(need.ing));
      dot.setAttribute('aria-hidden', 'true');
      const nm = document.createElement('span');
      nm.className = 'ck-chip__name';
      nm.textContent = ingName(need.ing);
      const cnt = document.createElement('span');
      cnt.className = 'ck-chip__count';
      cnt.textContent = done ? '✓' : `${have}/${need.count}`;
      chip.append(dot, nm, cnt);
      chip.setAttribute('aria-label', `${ingName(need.ing)} ${Math.min(have, need.count)}/${need.count}`);
      frag.appendChild(chip);
    }
    needEl.appendChild(frag);
  }

  function statusText(): string {
    if (state.status === 'done') return state.cleared ? '全部出锅！' : '时间到！';
    if (state.holding) return '翻炒中…按住别松手';
    const missing = cookNeedRemaining(state);
    if (missing === 0) return '食材齐了！按住「翻炒」把菜炒熟';
    return `还差 ${missing} 样食材，点食材台补齐`;
  }

  function renderStir(): void {
    const ratio = stirRatio();
    const ready = state.status === 'playing' && cookNeedRemaining(state) === 0;
    stirFill.style.width = `${(ratio * 100).toFixed(1)}%`;
    btnStir.classList.toggle('is-ready', ready);
    btnStir.classList.toggle('is-holding', state.holding);
    let label = '先备齐食材';
    if (state.status === 'done') label = '本局结束';
    else if (state.holding) label = '翻炒中…';
    else if (ready) label = '按住翻炒';
    setText(stirLabel, label);
    setText(stirPct, `${Math.round(ratio * 100)}%`);
    btnStir.setAttribute(
      'aria-label',
      ready ? `按住翻炒，进度 ${Math.round(ratio * 100)}%` : state.status === 'done' ? '本局结束' : '按住翻炒，先备齐食材',
    );
    stageEl.dataset.holding = state.holding ? '1' : '0';
    stageEl.dataset.stirMs = String(Math.round(state.stirMs));
    stageEl.dataset.stirRatio = ratio.toFixed(2);
  }

  function phase(): string {
    if (state.status === 'done') return 'done';
    return cookNeedRemaining(state) === 0 ? 'stir' : 'gather';
  }

  function render(): void {
    const dish = cookCurrentDish(state);
    const missing = cookNeedRemaining(state);
    const ready = state.status === 'playing' && missing === 0;
    setText(scoreEl, String(state.score));
    setText(leftEl, state.status === 'playing' ? String(missing) : '0');
    setText(timeEl, fmtTime(state.remainingMs));
    setText(bestEl, String(best));
    setText(statusEl, statusText());
    setText(dishNameEl, dish.name);
    setText(dishIdxEl, `${Math.min(state.dishIndex + 1, state.totalDishes)} / ${state.totalDishes}`);
    renderNeed();

    state.ingredients.forEach((ing, idx) => {
      const btn = ingBtns.get(ing.id);
      if (!btn) return;
      const need = dish.need.find((n) => n.ing === ing.id);
      const have = state.added[idx] ?? 0;
      const full = Boolean(need && have >= need.count);
      btn.classList.toggle('is-full', full);
      btn.disabled = state.status !== 'playing' || ready || full;
      btn.setAttribute(
        'aria-label',
        need ? `${ing.name}，本道菜需要 ${need.count} 份，已加 ${Math.min(have, need.count)} 份` : `${ing.name}，本道菜不需要`,
      );
    });

    renderStir();
    stageEl.dataset.status = state.status;
    stageEl.dataset.scene = state.scene;
    stageEl.dataset.difficulty = state.difficulty;
    stageEl.dataset.phase = phase();
    stageEl.dataset.dishIndex = String(state.dishIndex);
    stageEl.dataset.dishTotal = String(state.totalDishes);
    stageEl.dataset.dishId = dish.id;
    stageEl.dataset.dishName = dish.name;
    stageEl.dataset.need = dish.need.map((n) => `${n.ing}:${n.count}`).join(',');
    stageEl.dataset.ingOrder = state.ingredients.map((it) => it.id).join(',');
    stageEl.dataset.addedCounts = state.added.join(',');
    stageEl.dataset.needRemaining = String(missing);
    stageEl.dataset.served = String(state.served);
    stageEl.dataset.mistakes = String(state.mistakes);
    stageEl.dataset.combo = String(state.combo);
    stageEl.dataset.bestCombo = String(state.bestCombo);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.remainingMs = String(Math.max(0, Math.round(state.remainingMs)));
    stageEl.dataset.cleared = state.status === 'done' ? (state.cleared ? '1' : '0') : '';
    stageEl.dataset.stirTargetMs = String(state.stirTargetMs);
    stageEl.dataset.lastEvent = lastEvent;
    stageEl.dataset.lastPoints = String(lastPoints);
    stageEl.dataset.best = String(best);
    lastSecond = Math.ceil(state.remainingMs / 1000);
  }

  function updateTimer(): void {
    if (state.status !== 'playing') return;
    const sec = Math.ceil(state.remainingMs / 1000);
    if (sec !== lastSecond) {
      lastSecond = sec;
      setText(timeEl, fmtTime(state.remainingMs));
    }
    stageEl.dataset.remainingMs = String(Math.max(0, Math.round(state.remainingMs)));
  }

  function floatText(btn: HTMLElement, text: string): void {
    const span = document.createElement('span');
    span.className = 'ck-float';
    span.textContent = text;
    btn.appendChild(span);
    window.setTimeout(() => span.remove(), 780);
  }

  // ---------- events / flow ----------

  function handleDone(ev: Extract<CookEvent, { type: 'done' }>): void {
    if (roundEnded) return;
    roundEnded = true;
    document.querySelector('#toast')?.classList.remove('is-open');
    const record = state.score > best && state.score > 0;
    if (record) {
      best = state.score;
      store.save(bestSlot, best);
      render();
    }
    if (ev.cleared) {
      sfx.play('win');
      if (record) sfx.play('record', { delay: 0.22 });
      hapticCue('success');
    } else {
      sfx.play('over');
      hapticCue('warning');
    }
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, ev.cleared ? 'ALL SERVED' : 'TIME UP');
      setText(modalTitle, ev.cleared ? '全部出锅！' : '时间到！');
      setText(
        modalText,
        `${sceneName()} · ${diffName()} · 出锅 ${ev.served}/${ev.totalDishes} 道 · 失误 ${ev.mistakes} 次 · 最高连击 x${ev.bestCombo}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(ev.score));
      setText(modalBest, String(best));
      dialog.open();
    }, RESULT_PAUSE_MS);
  }

  function handleEvents(events: CookEvent[]): void {
    let doneEv: Extract<CookEvent, { type: 'done' }> | null = null;
    for (const ev of events) {
      if (ev.type === 'add') {
        sfx.play('select');
        hapticCue('tap');
        lastEvent = 'add';
        const btn = ingBtns.get(ev.ingredient);
        if (btn) pulseClass(btn, 'is-pop');
      } else if (ev.type === 'wrong') {
        sfx.play('fail');
        hapticCue('warning');
        lastEvent = 'wrong';
        const btn = ingBtns.get(ev.ingredient);
        if (btn) pulseClass(btn, 'is-shake');
        if (dishEl) pulseClass(dishEl, 'is-shake');
        chrome.toast(
          `放错食材了：「${ingName(ev.ingredient)}」不该放进这道菜 · -${COOK_WRONG_POINTS} 分 / -${COOK_WRONG_PENALTY_MS / 1000} 秒`,
          1600,
        );
      } else if (ev.type === 'stirStart') {
        sfx.play('click');
        hapticCue('tap');
      } else if (ev.type === 'notReady') {
        sfx.play('click');
        hapticCue('tap');
        chrome.toast('先把这道菜的食材点齐，再按住翻炒', 1300);
      } else if (ev.type === 'served') {
        sfx.play(ev.points > 100 ? 'combo' : 'match');
        hapticCue(ev.points > 100 ? 'combo' : 'tap');
        lastEvent = 'served';
        lastPoints = ev.points;
        floatText(btnStir, `+${ev.points}${ev.perfect ? ' 完美' : ''}`);
        chrome.toast(`「${ev.dishName}」出锅 +${ev.points} 分${ev.perfect ? ' · 完美' : ''}`, 1400);
      } else if (ev.type === 'done') {
        lastEvent = 'done';
        doneEv = ev;
      }
    }
    render();
    if (doneEv) handleDone(doneEv);
  }

  function onIngClick(id: string): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchCook(state, { type: 'add', ingredient: id });
    if (res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
  }

  function startStir(): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchCook(state, { type: 'stirStart' });
    if (res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
  }

  function endStir(): void {
    if (!state.holding) return;
    const res = dispatchCook(state, { type: 'stirEnd' });
    if (res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    state = createStateCook(newSeed(), cfg);
    lastEvent = '';
    lastPoints = 0;
    lastSecond = -1;
    lastTs = 0;
    buildTray();
    render();
    chrome.toast(`${sceneName()} · ${diffName()}`, 1500);
  }

  // ---------- timer loop ----------

  function frame(ts: number): void {
    window.requestAnimationFrame(frame);
    if (document.hidden) {
      lastTs = 0;
      return;
    }
    if (lastTs === 0) {
      lastTs = ts;
      return;
    }
    const dt = Math.min(250, Math.max(0, ts - lastTs));
    lastTs = ts;
    if (state.status !== 'playing') return;
    const wasHolding = state.holding;
    const res = tickCook(state, dt);
    state = res.state;
    if (res.events.length) {
      handleEvents(res.events);
    } else {
      updateTimer();
      if (wasHolding || state.holding) renderStir();
    }
  }

  document.addEventListener('visibilitychange', () => {
    lastTs = 0;
    if (document.hidden) endStir();
  });

  // ---------- bindings ----------

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  btnStir.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    try {
      btnStir.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic events may not support capture */
    }
    startStir();
  });
  btnStir.addEventListener('pointerup', (e) => {
    e.preventDefault();
    endStir();
  });
  window.addEventListener('pointerup', () => endStir());
  window.addEventListener('pointercancel', () => endStir());
  window.addEventListener('blur', () => endStir());
  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      newGame();
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) startStir();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      endStir();
    }
  });

  // ---------- boot ----------

  newGame();
  window.requestAnimationFrame(frame);
}