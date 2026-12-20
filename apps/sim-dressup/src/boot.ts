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
  DRESS_DIFFICULTIES,
  DRESS_SCENES,
  DRESS_SLOT_LABELS,
  DRESS_SLOT_ORDER,
  DRESS_TAG_LABELS,
  createStateDressup,
  dispatchDressup,
  dressCurrentOccasion,
  dressOptions,
  dressReady,
  dressSelectedItems,
  normalizeConfigDressup,
  tickDressup,
  type ConfigDressup,
  type DressDifficulty,
  type DressEvent,
  type DressItemDef,
  type DressScene,
  type DressSlot,
  type StateDressup,
} from '@games/kernel-dressup';

export interface GameDressupOptions {
  scene?: DressScene;
  difficulty?: DressDifficulty;
}

export interface BootDressupConfig {
  brand: BrandConfig;
  game?: GameDressupOptions;
}

const RESULT_PAUSE_MS = 420;

const OUTLINE = 'stroke="rgba(15,23,42,0.28)" stroke-width="1.2" stroke-linejoin="round"';
const HILITE = 'stroke="rgba(255,255,255,0.62)" stroke-width="1.5" fill="none" stroke-linecap="round"';

/** Original abstract mannequin (100×120 viewBox) dressed with whatever items are chosen. */
function topShape(it: DressItemDef): string {
  const c = it.color;
  if (it.shape === 'jacket') {
    return (
      `<g ${OUTLINE}><path d="M33 36c5-4 29-4 34 0l4 13-8 2v13H37V51l-8-2z" fill="${c}"/>` +
      `<path d="M45 34l5 9 5-9" ${HILITE}/><circle cx="50" cy="53" r="1.2" fill="rgba(255,255,255,0.72)"/></g>`
    );
  }
  if (it.shape === 'sweater') {
    return (
      `<g ${OUTLINE}><path d="M33 37c5-3 29-3 34 0v29H33z" fill="${c}"/>` +
      `<path d="M43 36c2 4 12 4 14 0" ${HILITE}/>` +
      `<path d="M37 43v18M63 43v18" stroke="rgba(255,255,255,0.28)" stroke-width="1" fill="none"/></g>`
    );
  }
  if (it.shape === 'shirt') {
    return (
      `<g ${OUTLINE}><path d="M34 36c5-3 27-3 32 0l3 11-6 2v17H37V49l-6-2z" fill="${c}"/>` +
      '<path d="M45 34l5 8 5-8" fill="rgba(255,255,255,0.78)"/>' +
      '<path d="M50 42v24" stroke="rgba(15,23,42,0.2)" stroke-width="1"/>' +
      '<circle cx="50" cy="50" r="1" fill="rgba(15,23,42,0.32)"/><circle cx="50" cy="58" r="1" fill="rgba(15,23,42,0.32)"/></g>'
    );
  }
  return (
    `<g ${OUTLINE}><path d="M31 36c6-3 32-3 38 0l3 9-6 1v18H34V46l-6-1z" fill="${c}"/>` +
    `<path d="M44 36c2 4 10 4 12 0" ${HILITE}/></g>`
  );
}

function bottomShape(it: DressItemDef): string {
  const c = it.color;
  if (it.shape === 'skirt') {
    return (
      `<g ${OUTLINE}><path d="M35 62h30l6 25H29z" fill="${c}"/>` +
      '<path d="M40 66v18M50 66v18M60 66v18" stroke="rgba(15,23,42,0.16)" stroke-width="1" fill="none"/></g>'
    );
  }
  if (it.shape === 'shorts') {
    return `<g ${OUTLINE}><path d="M35 62h30l1 16h-11l-5-8-5 8H34z" fill="${c}"/></g>`;
  }
  return (
    `<g ${OUTLINE}><path d="M35 62h30l-2 31h-10l-3-21-3 21H39z" fill="${c}"/>` +
    '<path d="M50 65v7" stroke="rgba(255,255,255,0.28)" stroke-width="1" fill="none"/></g>'
  );
}

function shoesShape(it: DressItemDef): string {
  const c = it.color;
  if (it.shape === 'sneakers') {
    return (
      `<g ${OUTLINE}><rect x="34" y="99" width="14" height="9" rx="4" fill="${c}"/>` +
      `<rect x="52" y="99" width="14" height="9" rx="4" fill="${c}"/></g>` +
      '<rect x="34" y="105.4" width="14" height="2.6" rx="1.2" fill="rgba(255,255,255,0.78)"/>' +
      '<rect x="52" y="105.4" width="14" height="2.6" rx="1.2" fill="rgba(255,255,255,0.78)"/>'
    );
  }
  if (it.shape === 'loafers') {
    return (
      `<g ${OUTLINE}><path d="M35 100h12c2 0 2 2 2 4v4H35z" fill="${c}"/>` +
      `<path d="M53 100h12v8H53z" fill="${c}"/></g>` +
      '<path d="M36 102.5h10M54 102.5h10" stroke="rgba(255,255,255,0.48)" stroke-width="1.2" stroke-linecap="round"/>'
    );
  }
  return (
    `<g ${OUTLINE}><rect x="35" y="101" width="13" height="7" rx="3.5" fill="${c}"/>` +
    `<rect x="52" y="101" width="13" height="7" rx="3.5" fill="${c}"/></g>` +
    '<ellipse cx="41.5" cy="102.6" rx="3" ry="1.4" fill="rgba(255,255,255,0.65)"/>' +
    '<ellipse cx="58.5" cy="102.6" rx="3" ry="1.4" fill="rgba(255,255,255,0.65)"/>'
  );
}

function dollSvg(selected: Partial<Record<DressSlot, DressItemDef>>): string {
  const top = selected.top ? topShape(selected.top) : '';
  const bottom = selected.bottom ? bottomShape(selected.bottom) : '';
  const shoes = selected.shoes ? shoesShape(selected.shoes) : '';
  return (
    '<svg class="du-doll__svg" viewBox="0 0 100 120" aria-hidden="true" focusable="false">' +
    '<ellipse cx="50" cy="114" rx="24" ry="4" fill="rgba(15,23,42,0.1)"/>' +
    // neutral mannequin base
    '<rect x="39" y="60" width="9" height="42" rx="4" fill="#ecd9c6"/>' +
    '<rect x="52" y="60" width="9" height="42" rx="4" fill="#ecd9c6"/>' +
    '<rect x="34" y="102" width="13" height="6" rx="3" fill="#d8cfc4"/>' +
    '<rect x="52" y="102" width="13" height="6" rx="3" fill="#d8cfc4"/>' +
    '<path d="M36 62h28l-1 14h-9l-4-6-4 6h-10z" fill="#e2dbd0"/>' +
    '<rect x="33" y="34" width="34" height="28" rx="8" fill="#f1ece4"/>' +
    '<circle cx="50" cy="18" r="11" fill="#ecd9c6"/>' +
    '<path d="M38.6 17c.4-8.4 22.4-8.4 22.8 0-3-4.2-6.8-5.4-11.4-5.4s-8.4 1.2-11.4 5.4z" fill="#5b4a3d"/>' +
    '<rect x="45.5" y="27" width="9" height="7" rx="2" fill="#ecd9c6"/>' +
    bottom +
    top +
    shoes +
    '</svg>'
  );
}

/** Mini slot-specific garment swatch (28×28 viewBox) for option buttons. */
function swatchSvg(it: DressItemDef): string {
  const c = it.color;
  const o = 'stroke="rgba(15,23,42,0.25)" stroke-width="1.2" stroke-linejoin="round"';
  let art = '';
  if (it.slot === 'top') {
    art =
      `<path d="M5 8l5-3c1 2 7 2 8 0l5 3 3 6-4 1v9H6v-9l-4-1z" fill="${c}" ${o}/>` +
      '<path d="M12 5c1 2 5 2 6 0" fill="none" stroke="rgba(255,255,255,0.66)" stroke-width="1.2"/>';
  } else if (it.slot === 'bottom') {
    if (it.shape === 'skirt') {
      art = `<path d="M9 6h10l4 16H5z" fill="${c}" ${o}/>`;
    } else if (it.shape === 'shorts') {
      art = `<path d="M8 7h12l1 12h-5l-2-5-2 5H7z" fill="${c}" ${o}/>`;
    } else {
      art = `<path d="M8 6h12l-1 16h-4l-1-10-1 10H9z" fill="${c}" ${o}/>`;
    }
  } else {
    art =
      `<path d="M4 19c0-5 3-8 7-8 2 3 5 4 9 5 3 1 4 2 4 4v1H4z" fill="${c}" ${o}/>` +
      '<rect x="4" y="20" width="20" height="2.6" rx="1.3" fill="rgba(255,255,255,0.78)" stroke="rgba(15,23,42,0.2)" stroke-width="0.8"/>';
  }
  return `<svg class="garment__swatch" viewBox="0 0 28 28" aria-hidden="true" focusable="false">${art}</svg>`;
}

function fmtTime(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function bootDressup({ brand, game }: BootDressupConfig): void {
  const cfg: ConfigDressup = normalizeConfigDressup(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `dressup:best:${cfg.scene}:${cfg.difficulty}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const headCard = $('#occasion-card');
  const dollEl = $('#doll');
  const occNameEl = $('#occasion-name');
  const occBriefEl = $('#occasion-brief');
  const orderIdxEl = $('#order-idx');
  const rowsEl = $('#du-rows');
  const confirmBtn = $<HTMLButtonElement>('#btn-confirm');
  const confirmLabel = $('#confirm-label');
  const statusEl = $('#status');
  const scoreEl = $('#score');
  const leftEl = $('#left');
  const timeEl = $('#time');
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

  let state: StateDressup = createStateDressup(newSeed(), cfg);
  let roundToken = 0;
  let roundEnded = false;
  let endTimer: number | undefined;
  let lastSecond = -1;
  let lastTs = 0;
  let lastEvent = '';
  let lastSlot = '';
  let lastItem = '';
  let lastResult = '';
  let lastPoints = 0;
  let lastMatched = 0;
  let lastMissing = '';

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
    },
  });

  function sceneName(): string {
    return DRESS_SCENES[state.scene].name;
  }

  function diffName(): string {
    return DRESS_DIFFICULTIES[state.difficulty].name;
  }

  function tagLabel(tag: string): string {
    return DRESS_TAG_LABELS[tag] ?? tag;
  }

  function missingSlots(): DressSlot[] {
    return DRESS_SLOT_ORDER.filter((slot) => !state.selected[slot]);
  }

  // ---------- rendering ----------

  function statusText(): string {
    if (state.status === 'done') return state.cleared ? '全部搭配完成！' : '时间到！';
    if (dressReady(state)) return '三件都选好了，点「确认这套搭配」看看标签命中';
    return '看清场合标签，为三个部位各挑一件最合适的单品';
  }

  function renderRows(): void {
    const occ = dressCurrentOccasion(state);
    const options = dressOptions(state);
    const playing = state.status === 'playing';
    let html = '';
    for (const slot of DRESS_SLOT_ORDER) {
      const need = occ.need[slot];
      const needChips = need.map((t) => `<span class="du-tag">${tagLabel(t)}</span>`).join('');
      let optsHtml = '';
      for (const it of options[slot]) {
        const selected = state.selected[slot] === it.id;
        const tags = it.tags.map((t) => `<span class="garment__tag">${tagLabel(t)}</span>`).join('');
        optsHtml +=
          `<button type="button" class="garment${selected ? ' is-selected' : ''}" data-slot="${slot}" data-item="${it.id}" data-tags="${it.tags.join(',')}" data-label="${it.label}" aria-pressed="${selected ? 'true' : 'false'}" aria-label="${it.label}，标签：${it.tags.map(tagLabel).join('、')}${selected ? '，已选中' : ''}"${playing ? '' : ' disabled'}>` +
          swatchSvg(it) +
          `<span class="garment__info"><span class="garment__label">${it.label}</span><span class="garment__tags">${tags}</span></span>` +
          '</button>';
      }
      html +=
        `<div class="du-row" data-slot="${slot}">` +
        `<div class="du-row__label"><span class="du-row__name">${DRESS_SLOT_LABELS[slot]}</span><span class="du-row__need">${needChips}</span></div>` +
        `<div class="du-row__opts" role="group" aria-label="${DRESS_SLOT_LABELS[slot]}候选">${optsHtml}</div>` +
        '</div>';
    }
    rowsEl.innerHTML = html;
  }

  function render(): void {
    const occ = dressCurrentOccasion(state);
    const playing = state.status === 'playing';
    const ready = dressReady(state);
    const missing = missingSlots();
    const left = playing ? Math.max(0, state.totalOrders - state.completed) : 0;

    setText(scoreEl, String(state.score));
    setText(leftEl, String(left));
    setText(timeEl, fmtTime(state.remainingMs));
    setText(bestEl, String(best));
    setText(statusEl, statusText());
    setText(occNameEl, occ.name);
    setText(occBriefEl, occ.brief);
    setText(orderIdxEl, `${Math.min(state.orderIndex + 1, state.totalOrders)} / ${state.totalOrders}`);
    dollEl.innerHTML = dollSvg(dressSelectedItems(state));

    renderRows();

    confirmBtn.disabled = !playing;
    confirmBtn.classList.toggle('is-ready', ready);
    confirmBtn.setAttribute('aria-disabled', playing && !ready ? 'true' : 'false');
    setText(
      confirmLabel,
      !playing ? '本局结束' : ready ? '确认这套搭配' : `确认搭配 · 还差 ${missing.length} 件`,
    );

    stageEl.dataset.status = state.status;
    stageEl.dataset.scene = state.scene;
    stageEl.dataset.difficulty = state.difficulty;
    stageEl.dataset.orderIndex = String(state.orderIndex);
    stageEl.dataset.orderTotal = String(state.totalOrders);
    stageEl.dataset.order = state.occasions.map((o) => o.id).join(',');
    stageEl.dataset.occasionId = occ.id;
    stageEl.dataset.occasionName = occ.name;
    stageEl.dataset.need = DRESS_SLOT_ORDER.map((slot) => `${slot}:${occ.need[slot].join('+')}`).join('|');
    stageEl.dataset.selectedTop = state.selected.top ?? '';
    stageEl.dataset.selectedBottom = state.selected.bottom ?? '';
    stageEl.dataset.selectedShoes = state.selected.shoes ?? '';
    stageEl.dataset.ready = ready ? '1' : '0';
    stageEl.dataset.left = String(left);
    stageEl.dataset.completed = String(state.completed);
    stageEl.dataset.perfects = String(state.perfects);
    stageEl.dataset.mistakes = String(state.mistakes);
    stageEl.dataset.combo = String(state.combo);
    stageEl.dataset.bestCombo = String(state.bestCombo);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.remainingMs = String(Math.max(0, Math.round(state.remainingMs)));
    stageEl.dataset.cleared = state.status === 'done' ? (state.cleared ? '1' : '0') : '';
    stageEl.dataset.lastEvent = lastEvent;
    stageEl.dataset.lastSlot = lastSlot;
    stageEl.dataset.lastItem = lastItem;
    stageEl.dataset.lastResult = lastResult;
    stageEl.dataset.lastPoints = String(lastPoints);
    stageEl.dataset.lastMatched = String(lastMatched);
    stageEl.dataset.lastMissing = lastMissing;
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

  function floatText(el: HTMLElement, text: string): void {
    const span = document.createElement('span');
    span.className = 'du-float';
    span.textContent = text;
    el.appendChild(span);
    window.setTimeout(() => span.remove(), 780);
  }

  // ---------- events / flow ----------

  function handleDone(ev: Extract<DressEvent, { type: 'done' }>): void {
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
      setText(modalEyebrow, ev.cleared ? 'STYLE COMPLETE' : 'TIME UP');
      setText(modalTitle, ev.cleared ? '全部搭配完成！' : '时间到！');
      setText(
        modalText,
        `${sceneName()} · ${diffName()} · 完成 ${ev.completed}/${ev.totalOrders} 套 · 完美 ${state.perfects} 套 · 最高连击 x${ev.bestCombo}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(ev.score));
      setText(modalBest, String(best));
      dialog.open();
    }, RESULT_PAUSE_MS);
  }

  function handleEvents(events: DressEvent[]): void {
    let doneEv: Extract<DressEvent, { type: 'done' }> | null = null;
    const pulses: Array<[string, string]> = [];
    let floatPoints = 0;
    for (const ev of events) {
      if (ev.type === 'choose') {
        lastEvent = 'choose';
        lastSlot = ev.slot;
        lastItem = ev.item;
        lastMissing = '';
        lastPoints = 0;
        sfx.play('select');
        hapticCue('tap');
        pulses.push([`.garment[data-item="${ev.item}"]`, 'is-pop']);
      } else if (ev.type === 'incomplete') {
        lastEvent = 'incomplete';
        lastMissing = ev.missing.join(',');
        lastPoints = 0;
        sfx.play('fail');
        hapticCue('warning');
        pulses.push(['#btn-confirm', 'is-shake']);
        chrome.toast(`还差 ${ev.missing.map((s) => DRESS_SLOT_LABELS[s]).join('、')} 还没选`, 1400);
      } else if (ev.type === 'confirm') {
        lastEvent = 'confirm';
        lastSlot = '';
        lastItem = '';
        lastMissing = '';
        lastResult = ev.perfect ? 'perfect' : 'good';
        lastPoints = ev.points;
        lastMatched = ev.matched;
        const big = ev.perfect && ev.bonus > 0;
        sfx.play(big ? 'combo' : 'match');
        hapticCue(big ? 'combo' : 'tap');
        pulses.push(['#occasion-card', 'is-pop']);
        floatPoints = ev.points;
        const tag = ev.perfect ? (big ? ' · 完美连击' : ' · 完美') : ` · 标签命中 ${ev.matched}/6`;
        chrome.toast(`「${ev.occasionName}」搭配完成 +${ev.points} 分${tag}`, 1500);
      } else if (ev.type === 'done') {
        lastEvent = 'done';
        doneEv = ev;
      }
    }
    render();
    for (const [selector, cls] of pulses) {
      const el = document.querySelector<HTMLElement>(selector);
      if (el) pulseClass(el, cls);
    }
    if (floatPoints > 0) floatText(headCard, `+${floatPoints}`);
    if (doneEv) handleDone(doneEv);
  }

  function onChoose(slot: DressSlot, item: string): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchDressup(state, { type: 'choose', slot, item });
    if (res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
  }

  function onConfirm(): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchDressup(state, { type: 'confirm' });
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
    state = createStateDressup(newSeed(), cfg);
    lastEvent = '';
    lastSlot = '';
    lastItem = '';
    lastResult = '';
    lastPoints = 0;
    lastMatched = 0;
    lastMissing = '';
    lastSecond = -1;
    lastTs = 0;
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
    const res = tickDressup(state, dt);
    state = res.state;
    if (res.events.length) {
      handleEvents(res.events);
    } else {
      updateTimer();
    }
  }

  document.addEventListener('visibilitychange', () => {
    lastTs = 0;
  });

  // ---------- bindings ----------

  rowsEl.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    const btn = target?.closest<HTMLButtonElement>('.garment');
    if (!btn) return;
    onChoose(btn.dataset.slot as DressSlot, btn.dataset.item ?? '');
  });
  confirmBtn.addEventListener('click', () => onConfirm());
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') newGame();
  });

  // ---------- boot ----------

  newGame();
  window.requestAnimationFrame(frame);
}