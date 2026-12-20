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
  FLOWER_DIFFICULTIES,
  FLOWER_SCENES,
  FLOWER_WRONG_PENALTY_MS,
  FLOWER_WRONG_POINTS,
  createStateFlower,
  dispatchFlower,
  flowerCurrentOrder,
  flowerNextRequired,
  flowerOrderRemaining,
  normalizeConfigFlower,
  tickFlower,
  type ConfigFlower,
  type FlowerDifficulty,
  type FlowerEvent,
  type FlowerKind,
  type FlowerScene,
  type StateFlower,
} from '@games/kernel-flower';

export interface GameFlowerOptions {
  scene?: FlowerScene;
  difficulty?: FlowerDifficulty;
}

export interface BootFlowerConfig {
  brand: BrandConfig;
  game?: GameFlowerOptions;
}

const RESULT_PAUSE_MS = 420;

/** Original procedural bloom artwork (40×40 viewBox) for every flower kind. */
function bloomSvg(kind: FlowerKind, color: string, accent: string, cls = 'fl-bloom'): string {
  const outline = 'stroke="rgba(15,23,42,0.22)" stroke-width="1"';
  const stem =
    '<path d="M20 38V18" stroke="#4f9d6b" stroke-width="2.4" stroke-linecap="round"/>' +
    '<path d="M20 31c4-4 8-4 11-2-3 4-7 5-11 3z" fill="#6fc08a"/>';
  let head = '';
  if (kind === 'tulip') {
    head =
      `<g ${outline}>` +
      `<path d="M20 6c4 4 5 10 4 15-3 2-5 2-8 0-1-5 0-11 4-15z" fill="${color}"/>` +
      `<path d="M11 10c4 0 7 5 7 10-4 1-8-2-9-6z" fill="${accent}"/>` +
      `<path d="M29 10c-4 0-7 5-7 10 4 1 8-2 9-6z" fill="${accent}"/>` +
      '</g>';
  } else if (kind === 'daisy' || kind === 'sun') {
    const count = kind === 'sun' ? 12 : 8;
    const rx = kind === 'sun' ? 3.1 : 3.6;
    const ry = kind === 'sun' ? 6.2 : 6.4;
    let petals = '';
    for (let i = 0; i < count; i++) {
      const angle = (360 / count) * i;
      petals += `<ellipse cx="0" cy="-8.6" rx="${rx}" ry="${ry}" fill="${color}" ${outline} transform="rotate(${angle})"/>`;
    }
    head =
      `<g transform="translate(20 15)">${petals}` +
      `<circle r="${kind === 'sun' ? 4.8 : 4.2}" fill="${accent}" ${outline}/>` +
      `<circle r="${kind === 'sun' ? 1.9 : 1.5}" fill="rgba(255,255,255,0.45)"/></g>`;
  } else if (kind === 'bell') {
    head =
      '<path d="M20 23c-2-7-6-10-10-11M20 23c2-7 5-11 9-11M20 23V9" fill="none" stroke="#4f9d6b" stroke-width="2" stroke-linecap="round"/>' +
      `<g fill="${color}" ${outline}>` +
      '<path d="M7.5 12c0-3.2 4.2-3.2 4.2 0 0 2.1-1.2 4.2-2.1 5.4-0.9-1.2-2.1-3.3-2.1-5.4z"/>' +
      '<path d="M17.9 9c0-3.2 4.2-3.2 4.2 0 0 2.1-1.2 4.2-2.1 5.4-0.9-1.2-2.1-3.3-2.1-5.4z"/>' +
      '<path d="M28.3 12c0-3.2 4.2-3.2 4.2 0 0 2.1-1.2 4.2-2.1 5.4-0.9-1.2-2.1-3.3-2.1-5.4z"/>' +
      '</g>' +
      `<g fill="${accent}"><circle cx="9.6" cy="17.6" r="1.3"/><circle cx="20" cy="14.6" r="1.3"/><circle cx="30.4" cy="17.6" r="1.3"/></g>`;
  } else if (kind === 'puff') {
    const dots: Array<[number, number, number]> = [
      [20, 14, 7.6],
      [12, 11, 4.8],
      [28, 11, 4.8],
      [13.4, 20, 4.8],
      [26.6, 20, 4.8],
      [15.4, 6.8, 4.4],
      [24.6, 6.8, 4.4],
    ];
    head =
      `<g fill="${color}" ${outline}>` +
      dots.map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`).join('') +
      '</g>' +
      `<g fill="${accent}"><circle cx="20" cy="14" r="2.2"/><circle cx="12" cy="11" r="1.4"/><circle cx="28" cy="11" r="1.4"/><circle cx="13.4" cy="20" r="1.4"/><circle cx="26.6" cy="20" r="1.4"/></g>`;
  } else {
    // leaf: a fan of four rounded leaves
    head =
      `<g fill="${color}" ${outline}>` +
      '<ellipse cx="12.5" cy="15" rx="5" ry="9" transform="rotate(-30 12.5 15)"/>' +
      '<ellipse cx="27.5" cy="15" rx="5" ry="9" transform="rotate(30 27.5 15)"/>' +
      '<ellipse cx="20" cy="10" rx="5" ry="9"/>' +
      `<ellipse cx="20" cy="23" rx="4.2" ry="7" transform="rotate(180 20 23)" fill="${accent}"/>` +
      '</g>' +
      `<path d="M20 6v22" stroke="rgba(15,23,42,0.18)" stroke-width="1.1" stroke-linecap="round"/>`;
  }
  return `<svg class="${cls}" viewBox="0 0 40 40" aria-hidden="true" focusable="false">${stem}${head}</svg>`;
}

function fmtTime(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function bootFlower({ brand, game }: BootFlowerConfig): void {
  const cfg: ConfigFlower = normalizeConfigFlower(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `flower:best:${cfg.scene}:${cfg.difficulty}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const orderCard = $('#order-card');
  const orderNameEl = $('#order-name');
  const orderIdxEl = $('#order-idx');
  const slotsEl = $('#order-slots');
  const rackEl = $('#rack');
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

  let state: StateFlower = createStateFlower(newSeed(), cfg);
  const flowerById = new Map(state.flowers.map((f) => [f.id, f]));
  const rackBtns = new Map<string, HTMLButtonElement>();
  let roundToken = 0;
  let roundEnded = false;
  let endTimer: number | undefined;
  let lastSecond = -1;
  let lastTs = 0;
  let lastEvent = '';
  let lastPicked = '';
  let lastExpected = '';
  let lastPoints = 0;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
    },
  });

  function flowerName(id: string): string {
    return flowerById.get(id)?.name ?? id;
  }

  function sceneName(): string {
    return FLOWER_SCENES[state.scene].name;
  }

  function diffName(): string {
    return FLOWER_DIFFICULTIES[state.difficulty].name;
  }

  // ---------- board construction ----------

  function buildRack(): void {
    rackEl.innerHTML = '';
    rackBtns.clear();
    const frag = document.createDocumentFragment();
    for (const f of state.flowers) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'flower-btn';
      btn.dataset.flower = f.id;
      btn.setAttribute('aria-label', `花材：${f.name}`);
      btn.innerHTML = `${bloomSvg(f.kind, f.color, f.accent)}<span class="flower-btn__name">${f.name}</span>`;
      btn.addEventListener('click', () => onPick(f.id));
      frag.appendChild(btn);
      rackBtns.set(f.id, btn);
    }
    rackEl.appendChild(frag);
  }

  // ---------- rendering ----------

  function statusText(): string {
    if (state.status === 'done') return state.cleared ? '花束全部完成！' : '时间到！';
    if (state.placed.length === 0) return `第 ${state.orderIndex + 1} 束：看清顺序，点选第一枝花材`;
    return `还差 ${flowerOrderRemaining(state)} 枝 · 按顺序点选下一枝`;
  }

  function renderSlots(): void {
    const order = flowerCurrentOrder(state);
    const placedCount = Math.min(state.placed.length, order.length);
    const playing = state.status === 'playing';
    let html = '';
    for (let i = 0; i < order.length; i++) {
      const f = flowerById.get(order[i]);
      if (!f) continue;
      const placed = i < placedCount;
      const next = playing && i === placedCount;
      const cls = `fl-slot${placed ? ' is-placed' : ''}${next ? ' is-next' : ''}`;
      const stateLabel = placed ? '已放入' : next ? '下一枝' : '等待';
      html +=
        `<div class="${cls}" data-slot="${i}" data-flower="${f.id}" role="listitem" aria-label="第 ${i + 1} 枝：${f.name}，${stateLabel}">` +
        `<span class="fl-slot__no" aria-hidden="true">${i + 1}</span>` +
        bloomSvg(f.kind, f.color, f.accent) +
        `<span class="fl-slot__name">${f.name}</span>` +
        (placed ? '<span class="fl-slot__tick" aria-hidden="true">✓</span>' : '') +
        '</div>';
    }
    slotsEl.innerHTML = html;
  }

  function render(): void {
    const order = flowerCurrentOrder(state);
    const playing = state.status === 'playing';
    const remaining = playing ? flowerOrderRemaining(state) : 0;
    setText(scoreEl, String(state.score));
    setText(leftEl, String(remaining));
    setText(timeEl, fmtTime(state.remainingMs));
    setText(bestEl, String(best));
    setText(statusEl, statusText());
    setText(orderNameEl, state.status === 'done' ? (state.cleared ? '本局花束' : '花束订单') : '花束订单');
    setText(orderIdxEl, `${Math.min(state.orderIndex + 1, state.totalOrders)} / ${state.totalOrders}`);

    renderSlots();

    rackBtns.forEach((btn, id) => {
      const used = playing && state.placed.includes(id);
      btn.classList.toggle('is-used', used);
      btn.disabled = !playing || used;
      btn.setAttribute('aria-pressed', used ? 'true' : 'false');
    });

    stageEl.dataset.status = state.status;
    stageEl.dataset.scene = state.scene;
    stageEl.dataset.difficulty = state.difficulty;
    stageEl.dataset.orderIndex = String(state.orderIndex);
    stageEl.dataset.orderTotal = String(state.totalOrders);
    stageEl.dataset.order = order.join(',');
    stageEl.dataset.cursor = String(state.placed.length);
    stageEl.dataset.placed = state.placed.join(',');
    stageEl.dataset.nextFlower = flowerNextRequired(state);
    stageEl.dataset.flowerOrder = state.flowers.map((f) => f.id).join(',');
    stageEl.dataset.left = String(remaining);
    stageEl.dataset.completed = String(state.completed);
    stageEl.dataset.mistakes = String(state.mistakes);
    stageEl.dataset.combo = String(state.combo);
    stageEl.dataset.bestCombo = String(state.bestCombo);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.remainingMs = String(Math.max(0, Math.round(state.remainingMs)));
    stageEl.dataset.cleared = state.status === 'done' ? (state.cleared ? '1' : '0') : '';
    stageEl.dataset.lastEvent = lastEvent;
    stageEl.dataset.lastPicked = lastPicked;
    stageEl.dataset.lastExpected = lastExpected;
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

  function floatText(el: HTMLElement, text: string): void {
    const span = document.createElement('span');
    span.className = 'fl-float';
    span.textContent = text;
    el.appendChild(span);
    window.setTimeout(() => span.remove(), 780);
  }

  // ---------- events / flow ----------

  function handleDone(ev: Extract<FlowerEvent, { type: 'done' }>): void {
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
      setText(modalEyebrow, ev.cleared ? 'BOUQUETS DONE' : 'TIME UP');
      setText(modalTitle, ev.cleared ? '花束全部完成！' : '时间到！');
      setText(
        modalText,
        `${sceneName()} · ${diffName()} · 完成 ${ev.completed}/${ev.totalOrders} 束 · 失误 ${ev.mistakes} 次 · 最高连击 x${ev.bestCombo}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(ev.score));
      setText(modalBest, String(best));
      dialog.open();
    }, RESULT_PAUSE_MS);
  }

  function handleEvents(events: FlowerEvent[]): void {
    let doneEv: Extract<FlowerEvent, { type: 'done' }> | null = null;
    for (const ev of events) {
      if (ev.type === 'place') {
        lastEvent = 'place';
        lastPicked = ev.flower;
        lastExpected = '';
        lastPoints = 0;
        sfx.play('select');
        hapticCue('tap');
      } else if (ev.type === 'wrong') {
        lastEvent = 'wrong';
        lastPicked = ev.flower;
        lastExpected = ev.expected;
        lastPoints = 0;
        sfx.play('fail');
        hapticCue('warning');
        const btn = rackBtns.get(ev.flower);
        if (btn) pulseClass(btn, 'is-shake');
        chrome.toast(
          `顺序不对：下一枝要「${flowerName(ev.expected)}」 · -${FLOWER_WRONG_POINTS} 分 / -${FLOWER_WRONG_PENALTY_MS / 1000} 秒`,
          1600,
        );
      } else if (ev.type === 'complete') {
        lastEvent = 'complete';
        lastPoints = ev.points;
        const big = ev.perfect && ev.points > 100;
        sfx.play(big ? 'combo' : 'match');
        hapticCue(big ? 'combo' : 'tap');
        pulseClass(orderCard, 'is-pop');
        floatText(orderCard, `+${ev.points}`);
        const tag = !ev.perfect ? '' : big ? ' · 完美连击' : ' · 完美';
        chrome.toast(`第 ${ev.completed} 束完成 +${ev.points} 分${tag}`, 1400);
      } else if (ev.type === 'done') {
        lastEvent = 'done';
        doneEv = ev;
      }
    }
    render();
    if (doneEv) handleDone(doneEv);
  }

  function onPick(flowerId: string): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchFlower(state, { type: 'pick', flower: flowerId });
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
    state = createStateFlower(newSeed(), cfg);
    flowerById.clear();
    for (const f of state.flowers) flowerById.set(f.id, f);
    lastEvent = '';
    lastPicked = '';
    lastExpected = '';
    lastPoints = 0;
    lastSecond = -1;
    lastTs = 0;
    buildRack();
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
    const res = tickFlower(state, dt);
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