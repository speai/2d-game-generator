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
  SORT_COLOR_LABEL,
  SORT_DOTS_LABEL,
  SORT_RULE_LABEL,
  SORT_SHAPE_LABEL,
  SORT_SPEED_LABEL,
  createStateGridSort,
  currentSortAnswer,
  currentSortItem,
  dispatchGridSort,
  normalizeConfigGridSort,
  type ActionGridSort,
  type ConfigGridSort,
  type ResultGridSort,
  type SortItem,
  type SortRule,
  type StateGridSort,
} from '@games/kernel-grid-sort';

export interface GameGridSortOptions {
  rule?: SortRule;
  speed?: 'calm' | 'rush';
}

export interface BootGridSortConfig {
  brand: BrandConfig;
  game?: GameGridSortOptions;
}

const STATUS_DEFAULT = '看规则，把当前物品投进正确的分类箱';
const TICK_MS = 200;

const SHAPE_FILL = ['#ef4444', '#f59e0b', '#3b82f6'] as const;

function shapePath(shape: number, fill: string): string {
  if (shape === 1) return `<rect x="18" y="20" width="64" height="64" rx="12" fill="${fill}"/>`;
  if (shape === 2) return `<path d="M50 13 L89 86 L11 86 Z" fill="${fill}" stroke-linejoin="round"/>`;
  return `<circle cx="50" cy="52" r="33" fill="${fill}"/>`;
}

function dotsMarkup(dots: number, cy: number, fill: string): string {
  const xs = dots === 1 ? [50] : dots === 2 ? [38, 62] : [32, 50, 68];
  return xs
    .map(
      (x) =>
        `<circle cx="${x}" cy="${cy}" r="7" fill="${fill}" stroke="rgba(15,23,42,0.35)" stroke-width="1.6"/>`,
    )
    .join('');
}

function itemSvg(item: SortItem, dots = true): string {
  const fill = SHAPE_FILL[item.color] ?? '#3b82f6';
  const cy = item.shape === 2 ? 66 : 52;
  return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">${shapePath(item.shape, fill)}${dots ? dotsMarkup(item.dots, cy, '#ffffff') : ''}</svg>`;
}

function itemDesc(item: SortItem | null): string {
  if (!item) return '—';
  return `${SORT_COLOR_LABEL[item.color] ?? ''}${SORT_SHAPE_LABEL[item.shape] ?? ''} · ${item.dots} 点`;
}

function binLabel(rule: SortRule, bin: number): string {
  if (rule === 'shape') return SORT_SHAPE_LABEL[bin] ?? '';
  if (rule === 'dots') return SORT_DOTS_LABEL[bin] ?? '';
  return SORT_COLOR_LABEL[bin] ?? '';
}

function binIcon(rule: SortRule, bin: number): string {
  if (rule === 'color') {
    const fill = SHAPE_FILL[bin] ?? '#3b82f6';
    return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle cx="50" cy="50" r="34" fill="${fill}"/></svg>`;
  }
  if (rule === 'shape') {
    return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">${shapePath(bin, 'currentColor')}</svg>`;
  }
  const xs = bin === 0 ? [50] : bin === 1 ? [36, 64] : [28, 50, 72];
  return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">${xs
    .map((x) => `<circle cx="${x}" cy="50" r="10" fill="currentColor"/>`)
    .join('')}</svg>`;
}

export function bootGridSort({ brand, game }: BootGridSortConfig): void {
  const cfg: ConfigGridSort = normalizeConfigGridSort(game as Partial<Record<string, unknown>> | undefined);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'pulse' });
  const bestSlot = `grid-sort:best:${cfg.rule}:${cfg.speed}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const timeEl = $('#time');
  const scoreEl = $('#score');
  const streakEl = $('#streak');
  const bestEl = $('#best');
  const statusEl = $('#status');
  const ruleTagEl = $('#rule-tag');
  const nextTagEl = $('#next-tag');
  const ruleNameEl = $('#rule-name');
  const ruleHintEl = $('#rule-hint');
  const itemEl = $('#item');
  const nextItemEl = $('#next-item');
  const binsEl = $('#bins');
  const feedbackEl = $('#feedback');
  const resetBtn = $<HTMLButtonElement>('#btn-reset');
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

  let state: StateGridSort = createStateGridSort(newSeed(), cfg);
  let roundEnded = false;
  let timer: number | undefined;
  let lastTick = 0;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function ruleHintOf(): string {
    if (state.rule === 'shape') return '圆形 / 方形 / 三角';
    if (state.rule === 'dots') return '1 点 / 2 点 / 3 点';
    return '红色 / 黄色 / 蓝色';
  }

  function statusOf(): string {
    if (state.status === 'done') return `时间到！本局分对 ${state.correct} 件 · 得分 ${state.score}`;
    if (state.lastEvent === 'sort-correct') {
      return `分对了！+${state.lastPoints} 分${state.streak >= 2 ? ` · 连击 ×${state.streak}` : ''}`;
    }
    if (state.lastEvent === 'sort-wrong') return `放错箱了，再想想「${SORT_RULE_LABEL[state.rule]}」`;
    if (state.lastEvent === 'reset') return '已重开本局';
    if (state.lastEvent === 'timeout') return `时间到！本局分对 ${state.correct} 件 · 得分 ${state.score}`;
    return STATUS_DEFAULT;
  }

  function feedbackOf(): string {
    if (state.lastEvent === 'sort-correct') {
      return `✓ ${itemDesc(state.lastItem)} → ${binLabel(state.rule, state.lastBin)} · +${state.lastPoints} 分`;
    }
    if (state.lastEvent === 'sort-wrong') {
      return `✗ ${itemDesc(state.lastItem)} 不属于「${binLabel(state.rule, state.lastBin)}」 · 再试一次`;
    }
    if (state.lastEvent === 'timeout') return `时间到 · 分对 ${state.correct} 件`;
    if (state.lastEvent === 'reset') return '已重开本局';
    return '点一下正确分类箱；也可以把物品拖到箱子上';
  }

  function renderClock(): void {
    const secs = Math.ceil(state.remainingMs / 1000);
    setText(timeEl, String(secs));
    timeEl.classList.toggle('is-low', state.status === 'playing' && state.remainingMs <= 10_000);
    stageEl.dataset.elapsedMs = String(state.elapsedMs);
    stageEl.dataset.remainingMs = String(state.remainingMs);
  }

  function renderBins(): void {
    binsEl.innerHTML = '';
    for (let bin = 0; bin < 3; bin++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gst-bin';
      btn.dataset.bin = String(bin);
      btn.dataset.label = binLabel(state.rule, bin);
      btn.setAttribute('aria-label', `分类箱 ${bin + 1}：${binLabel(state.rule, bin)}`);
      const icon = document.createElement('span');
      icon.className = 'gst-bin__icon';
      icon.innerHTML = binIcon(state.rule, bin);
      const label = document.createElement('span');
      label.className = 'gst-bin__label';
      label.textContent = binLabel(state.rule, bin);
      btn.append(icon, label);
      binsEl.appendChild(btn);
    }
  }

  function render(): void {
    setText(scoreEl, String(state.score));
    setText(streakEl, String(state.streak));
    setText(bestEl, String(best));
    renderClock();
    setText(statusEl, statusOf());
    setText(ruleTagEl, `${SORT_RULE_LABEL[state.rule]} · ${SORT_SPEED_LABEL[state.speed]}`);
    setText(ruleNameEl, SORT_RULE_LABEL[state.rule]);
    setText(ruleHintEl, ruleHintOf());
    const item = currentSortItem(state);
    const next = state.queue[state.itemIndex + 1] ?? null;
    const answer = currentSortAnswer(state);
    if (item) {
      itemEl.innerHTML = itemSvg(item);
      itemEl.setAttribute('aria-label', `当前物品：${itemDesc(item)}`);
      itemEl.classList.toggle('is-fresh', state.lastEvent === 'reset');
    } else {
      itemEl.innerHTML = '';
      itemEl.setAttribute('aria-label', '没有更多物品');
    }
    nextItemEl.innerHTML = next ? itemSvg(next) : '';
    setText(nextTagEl, next ? `下一件：${itemDesc(next)}` : '下一件：—');
    renderBins();
    setText(feedbackEl, feedbackOf());
    feedbackEl.classList.toggle('is-good', state.lastEvent === 'sort-correct');
    feedbackEl.classList.toggle('is-bad', state.lastEvent === 'sort-wrong');

    stageEl.dataset.status = state.status;
    stageEl.dataset.rule = state.rule;
    stageEl.dataset.speed = state.speed;
    stageEl.dataset.totalMs = String(state.totalMs);
    stageEl.dataset.elapsedMs = String(state.elapsedMs);
    stageEl.dataset.remainingMs = String(state.remainingMs);
    stageEl.dataset.itemIndex = String(state.itemIndex);
    stageEl.dataset.itemShape = item ? String(item.shape) : '';
    stageEl.dataset.itemColor = item ? String(item.color) : '';
    stageEl.dataset.itemDots = item ? String(item.dots) : '';
    stageEl.dataset.answer = String(answer);
    stageEl.dataset.nextAnswer = String(next ? currentSortAnswer({ ...state, itemIndex: state.itemIndex + 1 }) : -1);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.streak = String(state.streak);
    stageEl.dataset.bestStreak = String(state.bestStreak);
    stageEl.dataset.correct = String(state.correct);
    stageEl.dataset.wrong = String(state.wrong);
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastPoints = String(state.lastPoints);
    stageEl.dataset.lastBin = String(state.lastBin);
    stageEl.dataset.lastCorrect = state.lastCorrect === null ? '' : state.lastCorrect ? '1' : '0';
    stageEl.dataset.lastAnswer = String(state.lastAnswer);
    stageEl.dataset.endedReason = state.endedReason;
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
  }

  function stopTimer(): void {
    if (timer !== undefined) {
      window.clearInterval(timer);
      timer = undefined;
    }
  }

  function startTimer(): void {
    stopTimer();
    lastTick = performance.now();
    timer = window.setInterval(() => {
      const now = performance.now();
      const delta = Math.min(1000, Math.max(0, Math.round(now - lastTick)));
      lastTick = now;
      if (state.status !== 'playing' || dialog.isOpen || delta <= 0) return;
      const res = dispatchGridSort(state, { type: 'tick', ms: delta });
      if (res.events.length) apply(res);
      else {
        state = res.state;
        renderClock();
      }
    }, TICK_MS);
  }

  function finishRound(): void {
    if (roundEnded) return;
    roundEnded = true;
    stopTimer();
    const isRecord = state.score > best;
    if (isRecord) {
      best = state.score;
      store.save(bestSlot, best);
    }
    setText(modalEyebrow, 'TIME UP');
    setText(modalTitle, '时间到！');
    setText(
      modalText,
      `${SORT_RULE_LABEL[state.rule]} · ${SORT_SPEED_LABEL[state.speed]} · 分对 ${state.correct} 件 · 最多连击 ×${state.bestStreak} · 失误 ${state.wrong} 次${isRecord ? ' · 新纪录！' : ''}`,
    );
    setText(modalScore, String(state.score));
    setText(modalBest, String(best));
    render();
    dialog.open();
    stageEl.dataset.modalOpen = '1';
    if (isRecord && state.score > 0) {
      sfx.play('record');
      hapticCue('record');
    }
  }

  function apply(res: ResultGridSort): void {
    state = res.state;
    if (res.events.includes('correct')) {
      sfx.play('success');
      hapticCue(state.streak >= 3 ? 'combo' : 'success');
      pulseClass(scoreEl, 'is-bumped');
      pulseClass(itemEl, 'is-bumped');
    } else if (res.events.includes('wrong')) {
      sfx.play('fail');
      hapticCue('fail');
      pulseClass(itemEl, 'is-shake');
    } else if (res.events.includes('timeout')) {
      sfx.play('over');
      hapticCue('warning');
    } else if (res.events.includes('reset')) {
      sfx.play('click');
    }
    render();
    if (res.events.includes('done') && !roundEnded) finishRound();
  }

  function act(action: ActionGridSort): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchGridSort(state, action);
    if (!res.events.length) return;
    apply(res);
  }

  function newGame(): void {
    stopTimer();
    roundEnded = false;
    dialog.close();
    state = createStateGridSort(newSeed(), cfg);
    render();
    startTimer();
    chrome.toast(`${SORT_RULE_LABEL[state.rule]} · ${SORT_SPEED_LABEL[state.speed]}`, 1500);
  }

  function resetRound(): void {
    stopTimer();
    roundEnded = false;
    dialog.close();
    const res = dispatchGridSort(state, { type: 'reset' });
    state = res.state;
    apply(res);
    startTimer();
    chrome.toast('已重开本局', 1000);
  }

  binsEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLElement>('.gst-bin');
    if (!btn) return;
    act({ type: 'sort', bin: Number(btn.dataset.bin) });
  });

  let drag: { id: number; x: number; y: number; moved: boolean } | null = null;
  itemEl.addEventListener('pointerdown', (e) => {
    if (dialog.isOpen || state.status !== 'playing' || e.button > 0) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    try {
      itemEl.setPointerCapture(e.pointerId);
    } catch {
      /* pointer capture is best-effort */
    }
  });
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 8) drag.moved = true;
      if (!drag.moved) return;
      e.preventDefault();
      itemEl.style.transform = `translate(${dx}px, ${dy}px)`;
      itemEl.classList.add('is-dragging');
      // Let elementFromPoint see the bin underneath the dragged item.
      itemEl.style.pointerEvents = 'none';
      const over = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.gst-bin');
      binsEl.querySelectorAll('.gst-bin').forEach((b) => b.classList.toggle('is-hover', b === over));
    },
    { passive: false },
  );
  function endDrag(e: PointerEvent): void {
    if (!drag || e.pointerId !== drag.id) return;
    const moved = drag.moved;
    drag = null;
    itemEl.style.transform = '';
    itemEl.style.pointerEvents = '';
    itemEl.classList.remove('is-dragging');
    binsEl.querySelectorAll('.gst-bin').forEach((b) => b.classList.remove('is-hover'));
    if (!moved) return;
    const bin = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.gst-bin');
    if (bin) act({ type: 'sort', bin: Number(bin.dataset.bin) });
  }
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  resetBtn.addEventListener('click', () => {
    if (dialog.isOpen) return;
    sfx.unlock();
    resetRound();
  });
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'r' || e.key === 'R') {
      if (!e.repeat) newGame();
      return;
    }
    if (dialog.isOpen) return;
    if (e.key >= '1' && e.key <= '3') {
      e.preventDefault();
      act({ type: 'sort', bin: Number(e.key) - 1 });
    }
  });

  newGame();
}