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
  BINGO_MODE_LABEL,
  bingoLineIndexes,
  createStateBoardBingo,
  dispatchBoardBingo,
  normalizeConfigBoardBingo,
  type ActionBoardBingo,
  type BingoMode,
  type ConfigBoardBingo,
  type ResultBoardBingo,
  type StateBoardBingo,
} from '@games/kernel-board-bingo';

export interface GameBoardBingoOptions {
  mode?: BingoMode;
}

export interface BootBoardBingoConfig {
  brand: BrandConfig;
  game?: GameBoardBingoOptions;
}

const STATUS_DEFAULT = '听清叫号，点亮号码抢先连线';
const TICK_MS = 250;

export function bootBoardBingo({ brand, game }: BootBoardBingoConfig): void {
  const cfg: ConfigBoardBingo = normalizeConfigBoardBingo(game as Partial<Record<string, unknown>> | undefined);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'pulse' });
  const bestSlot = `board-bingo:best:${cfg.mode}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const callsEl = $('#calls');
  const linesEl = $('#lines');
  const scoreEl = $('#score');
  const bestEl = $('#best');
  const statusEl = $('#status');
  const modeTagEl = $('#mode-tag');
  const rivalTagEl = $('#rival-tag');
  const calledNumEl = $('#called-number');
  const historyEl = $('#history');
  const cardEl = $('#card');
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

  let state: StateBoardBingo = createStateBoardBingo(newSeed(), cfg);
  let roundEnded = false;
  let timer: number | undefined;
  let lastTick = 0;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function statusOf(): string {
    if (state.status === 'won') return `宾果！你抢先连成 ${state.linesToWin === 1 ? '一线' : '两线'} · 得分 ${state.score}`;
    if (state.status === 'lost') return state.endedReason === 'rival' ? '对手先连成线了，再接再厉' : '号码叫完了，本局未连线';
    if (state.lastEvent === 'call') return `叫号 ${state.lastNumber}！在卡片上点亮它`;
    if (state.lastEvent === 'daub') return `点亮 ${state.lastNumber} · +${state.lastPoints} 分`;
    if (state.lastEvent === 'line') return `连成一线！+${state.lastPoints} 分（含连线奖励 +${state.lastLineBonus}）`;
    if (state.lastEvent === 'miss') return '这个号码还没叫到，再找找';
    if (state.lastEvent === 'reset') return '已重开本局';
    return STATUS_DEFAULT;
  }

  function feedbackOf(): string {
    if (state.status === 'won') return `宾果！叫号 ${state.calls} 次完成连线`;
    if (state.status === 'lost') {
      return state.endedReason === 'rival' ? '对手在你之前连成了线' : `号码全部叫完 · 点亮 ${state.daubs} 格`;
    }
    if (state.lastEvent === 'call') return `新号码 ${state.lastNumber} · 找到它并点亮`;
    if (state.lastEvent === 'daub') return `✓ 点亮 ${state.lastNumber} · +${state.lastPoints} 分`;
    if (state.lastEvent === 'line') return `✓ 连线！+${state.lastPoints} 分`;
    if (state.lastEvent === 'miss') return `✗ ${state.lastNumber === 0 ? '免费格' : state.lastNumber} 还没叫到 · 连击已清零`;
    if (state.lastEvent === 'reset') return '已重开本局';
    return '读一读上方号码，在卡片上找到并点亮它';
  }

  function renderCard(): void {
    const size = state.size;
    const activeCell = document.activeElement;
    const focusIndex = activeCell instanceof HTMLElement ? activeCell.dataset.index : undefined;
    const lineSet = new Set<number>();
    for (const line of bingoLineIndexes(state.mode)) {
      if (line.every((idx) => state.marked[Math.floor(idx / size)]?.[idx % size])) line.forEach((idx) => lineSet.add(idx));
    }
    const calledSet = new Set(state.called);
    const letters = size === 5 ? ['B', 'I', 'N', 'G', 'O'] : ['B', 'I', 'N', 'G'];
    cardEl.style.setProperty('--n', String(size));
    cardEl.innerHTML = '';
    for (const letter of letters) {
      const head = document.createElement('span');
      head.className = 'bng-letter';
      head.textContent = letter;
      head.setAttribute('aria-hidden', 'true');
      cardEl.appendChild(head);
    }
    for (let idx = 0; idx < size * size; idx++) {
      const r = Math.floor(idx / size);
      const c = idx % size;
      const value = state.card[r]?.[c] ?? 0;
      const isFree = value === 0;
      const marked = state.marked[r]?.[c] === true;
      const called = !isFree && calledSet.has(value);
      const kind = isFree ? 'free' : marked ? 'marked' : called ? 'called' : 'idle';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `bng-cell bng-cell--${kind}${lineSet.has(idx) ? ' is-line' : ''}`;
      btn.dataset.index = String(idx);
      btn.dataset.value = String(value);
      btn.dataset.kind = kind;
      btn.textContent = isFree ? '★' : String(value);
      btn.setAttribute('aria-pressed', marked ? 'true' : 'false');
      btn.setAttribute(
        'aria-label',
        isFree
          ? '免费格，已点亮'
          : marked
            ? `号码 ${value}，已点亮`
            : called
              ? `号码 ${value}，已叫到，点击点亮`
              : `号码 ${value}，未叫到`,
      );
      cardEl.appendChild(btn);
    }
    if (focusIndex !== undefined) {
      cardEl.querySelector<HTMLButtonElement>(`.bng-cell[data-index="${focusIndex}"]`)?.focus();
    }
  }

  function renderHistory(): void {
    historyEl.innerHTML = '';
    const recent = state.history.slice(-5).reverse();
    for (const num of recent) {
      const chip = document.createElement('span');
      chip.className = 'bng-chip';
      chip.textContent = String(num);
      historyEl.appendChild(chip);
    }
  }

  function render(): void {
    setText(callsEl, String(state.calls));
    setText(linesEl, `${state.lines}/${state.linesToWin}`);
    setText(scoreEl, String(state.score));
    setText(bestEl, String(best));
    setText(statusEl, statusOf());
    setText(modeTagEl, BINGO_MODE_LABEL[state.mode]);
    setText(rivalTagEl, `对手连线 ${Math.min(state.rivalLines, state.linesToWin)}/${state.linesToWin}`);
    rivalTagEl.classList.toggle('is-danger', state.status === 'playing' && state.rivalLines >= state.linesToWin);
    setText(calledNumEl, state.lastNumber > 0 ? String(state.lastNumber) : '—');
    calledNumEl.classList.toggle('is-fresh', state.lastEvent === 'call');
    renderHistory();
    renderCard();
    setText(feedbackEl, feedbackOf());
    feedbackEl.classList.toggle('is-good', state.lastEvent === 'daub' || state.lastEvent === 'line');
    feedbackEl.classList.toggle('is-bad', state.lastEvent === 'miss');

    stageEl.dataset.status = state.status;
    stageEl.dataset.mode = state.mode;
    stageEl.dataset.size = String(state.size);
    stageEl.dataset.calls = String(state.calls);
    stageEl.dataset.called = state.called.join(',');
    stageEl.dataset.markedCount = String(state.markedCount);
    stageEl.dataset.lines = String(state.lines);
    stageEl.dataset.linesToWin = String(state.linesToWin);
    stageEl.dataset.rivalLines = String(state.rivalLines);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.streak = String(state.streak);
    stageEl.dataset.bestStreak = String(state.bestStreak);
    stageEl.dataset.daubs = String(state.daubs);
    stageEl.dataset.misses = String(state.misses);
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastNumber = String(state.lastNumber);
    stageEl.dataset.lastCell = String(state.lastCell);
    stageEl.dataset.lastPoints = String(state.lastPoints);
    stageEl.dataset.lastLineBonus = String(state.lastLineBonus);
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
      const res = dispatchBoardBingo(state, { type: 'tick', ms: delta });
      if (res.events.length) apply(res);
      else state = res.state;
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
    const won = state.status === 'won';
    const byRival = state.endedReason === 'rival';
    setText(modalEyebrow, won ? 'BINGO!' : 'ROUND OVER');
    setText(modalTitle, won ? '宾果！连成一线' : byRival ? '对手抢先连线' : '号码已叫完');
    setText(
      modalText,
      `${BINGO_MODE_LABEL[state.mode]} · 叫号 ${state.calls} 次 · 点亮 ${state.daubs} 格 · 最高连击 ×${state.bestStreak} · 失误 ${state.misses} 次${isRecord ? ' · 新纪录！' : ''}`,
    );
    setText(modalScore, String(state.score));
    setText(modalBest, String(best));
    render();
    dialog.open();
    stageEl.dataset.modalOpen = '1';
    if (isRecord && state.score > 0) {
      sfx.play('record');
      hapticCue('record');
    } else if (won) {
      sfx.play('win');
    }
  }

  function apply(res: ResultBoardBingo): void {
    state = res.state;
    if (res.events.includes('call')) {
      sfx.play('select');
    }
    if (res.events.includes('won')) {
      sfx.play('win');
      hapticCue('combo');
      pulseClass(scoreEl, 'is-bumped');
    } else if (res.events.includes('line')) {
      sfx.play('combo');
      hapticCue('combo');
      pulseClass(scoreEl, 'is-bumped');
    } else if (res.events.includes('daub')) {
      sfx.play('place');
      hapticCue(state.streak >= 3 ? 'combo' : 'success');
      pulseClass(scoreEl, 'is-bumped');
    } else if (res.events.includes('miss')) {
      sfx.play('fail');
      hapticCue('fail');
      pulseClass(cardEl, 'is-shake');
    } else if (res.events.includes('lost')) {
      sfx.play('over');
      hapticCue('warning');
    } else if (res.events.includes('reset')) {
      sfx.play('click');
    }
    render();
    if ((res.events.includes('won') || res.events.includes('lost')) && !roundEnded) finishRound();
  }

  function act(action: ActionBoardBingo): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchBoardBingo(state, action);
    if (!res.events.length) return;
    apply(res);
  }

  function newGame(): void {
    stopTimer();
    roundEnded = false;
    dialog.close();
    state = createStateBoardBingo(newSeed(), cfg);
    render();
    startTimer();
    chrome.toast(`${BINGO_MODE_LABEL[state.mode]} · 连线 ${state.linesToWin} 条即胜`, 1500);
  }

  function resetRound(): void {
    stopTimer();
    roundEnded = false;
    dialog.close();
    const res = dispatchBoardBingo(state, { type: 'reset' });
    state = res.state;
    apply(res);
    lastTick = performance.now();
    startTimer();
    chrome.toast('已重开本局', 1000);
  }

  cardEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.bng-cell');
    if (!btn) return;
    act({ type: 'daub', index: Number(btn.dataset.index) });
  });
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
    if (e.key.startsWith('Arrow')) {
      const current = document.activeElement;
      const cell = current instanceof HTMLElement ? current.closest<HTMLButtonElement>('.bng-cell') : null;
      if (!cell) return;
      e.preventDefault();
      const idx = Number(cell.dataset.index);
      const size = state.size;
      const r = Math.floor(idx / size);
      const c = idx % size;
      let nr = r;
      let nc = c;
      if (e.key === 'ArrowLeft') nc = Math.max(0, c - 1);
      else if (e.key === 'ArrowRight') nc = Math.min(size - 1, c + 1);
      else if (e.key === 'ArrowUp') nr = Math.max(0, r - 1);
      else if (e.key === 'ArrowDown') nr = Math.min(size - 1, r + 1);
      cardEl.querySelector<HTMLButtonElement>(`.bng-cell[data-index="${nr * size + nc}"]`)?.focus();
    }
  });

  newGame();
}