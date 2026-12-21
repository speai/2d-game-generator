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
import { comboMultiplier } from '@games/drill';
import { cellKey } from '@games/lexicon';
import {
  WORD_SEARCH_DECK_LABEL,
  createStateWordSearch,
  dispatchWordSearch,
  normalizeConfigWordSearch,
  unfoundWords,
  type ActionWordSearch,
  type ResultWordSearch,
  type StateWordSearch,
  type WordSearchDeck,
  type WordSearchSize,
} from '@games/kernel-word-search';

export interface GameWordSearchOptions {
  deck?: WordSearchDeck;
  size?: WordSearchSize;
}

export interface BootWordSearchConfig {
  brand: BrandConfig;
  game?: GameWordSearchOptions;
}

const STATUS_DEFAULT = '按直线依次点选相邻的字，拼出词表里的词语';

export function bootWordSearch({ brand, game }: BootWordSearchConfig): void {
  const cfg = normalizeConfigWordSearch(game as Partial<Record<string, unknown>> | undefined);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `word-search:best:${cfg.deck}:${cfg.size}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const progressEl = $('#progress');
  const scoreEl = $('#score');
  const streakEl = $('#streak');
  const bestEl = $('#best');
  const statusEl = $('#status');
  const foundCountEl = $('#found-count');
  const deckTagEl = $('#deck-tag');
  const boardEl = $('#board');
  const selectionEl = $('#selection');
  const wordListEl = $('#word-list');
  const hintBtn = $<HTMLButtonElement>('#btn-hint');
  const clearBtn = $<HTMLButtonElement>('#btn-clear');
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

  let state: StateWordSearch = createStateWordSearch(newSeed(), cfg);
  let roundEnded = false;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function foundKeySet(): Set<string> {
    const keys = new Set<string>();
    for (const placement of state.placements) {
      if (!state.found.includes(placement.word)) continue;
      for (const cell of placement.cells) keys.add(cellKey(cell.r, cell.c));
    }
    return keys;
  }

  function hintKeySet(): Set<string> {
    const keys = new Set<string>();
    if (!state.hint) return keys;
    for (const cell of state.hint.cells) keys.add(cellKey(cell.r, cell.c));
    return keys;
  }

  function selectedKeySet(): Set<string> {
    return new Set(state.selected.map((cell) => cellKey(cell.r, cell.c)));
  }

  function statusOf(): string {
    if (state.status === 'done') return `全部找到！共 ${state.total} 个词 · 得分 ${state.score}`;
    if (state.lastEvent === 'reset') return '已重开本局';
    if (state.lastEvent === 'found') {
      const combo = state.streak >= 2 ? ` · 连击 ${state.streak}` : '';
      return `找到「${state.lastWord}」！+${state.lastPoints} 分${combo}`;
    }
    if (state.lastEvent === 'miss') {
      return state.lastReason === 'line' ? '要沿同一条直线继续选字' : '这样连不成词表中的词';
    }
    if (state.lastEvent === 'hint') return `提示：「${state.hint?.word ?? state.lastWord}」的开头两格已点亮`;
    if (state.lastEvent === 'clear') return '已清空选择';
    return STATUS_DEFAULT;
  }

  function feedbackOf(): string {
    const unfound = unfoundWords(state);
    if (state.status === 'done') return '8 个词全部找齐，漂亮！';
    if (state.lastEvent === 'found') {
      const combo = state.streak >= 2 ? ` · 连击 ×${comboMultiplier(state.streak, { step: 0.1, cap: 2 })}` : '';
      return `✓ ${state.lastWord} · +${state.lastPoints} 分${combo} · 还剩 ${unfound.length} 个词`;
    }
    if (state.lastEvent === 'miss') {
      return state.lastReason === 'line' ? '✗ 连线拐弯了 · 已清空选择' : '✗ 不是词表里的词 · 已清空选择';
    }
    if (state.lastEvent === 'hint') return `提示：把「${state.hint?.word ?? state.lastWord}」的开头两格连起来`;
    if (state.lastEvent === 'clear') return '已清空，重新选字';
    if (state.lastEvent === 'reset') return '已重开本局';
    return '从一个字开始，沿横、竖或斜线连选相邻字';
  }

  function renderBoard(selected: Set<string>, foundKeys: Set<string>, hintKeys: Set<string>): void {
    boardEl.style.setProperty('--size', String(state.size));
    boardEl.innerHTML = '';
    for (let r = 0; r < state.size; r++) {
      for (let c = 0; c < state.size; c++) {
        const ch = state.grid[r]?.[c] ?? '';
        const key = cellKey(r, c);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ws-cell';
        btn.dataset.r = String(r);
        btn.dataset.c = String(c);
        btn.dataset.key = key;
        btn.textContent = ch;
        btn.setAttribute('role', 'gridcell');
        btn.setAttribute('aria-label', `第 ${r + 1} 行第 ${c + 1} 列，${ch}`);
        if (foundKeys.has(key)) btn.classList.add('is-found');
        if (hintKeys.has(key)) btn.classList.add('is-hint');
        if (selected.has(key)) {
          btn.classList.add('is-selected');
          if (state.selected.length && cellKey(state.selected[state.selected.length - 1]!.r, state.selected[state.selected.length - 1]!.c) === key) {
            btn.classList.add('is-last');
          }
        }
        btn.disabled = state.status !== 'playing';
        boardEl.appendChild(btn);
      }
    }
  }

  function renderWordList(): void {
    wordListEl.innerHTML = '';
    for (const placement of state.placements) {
      const li = document.createElement('li');
      li.className = 'ws-word';
      li.dataset.word = placement.word;
      if (state.found.includes(placement.word)) li.classList.add('is-found');
      if (state.hint && state.hint.word === placement.word) li.classList.add('is-hint');
      const mark = document.createElement('span');
      mark.className = 'ws-word__mark';
      mark.textContent = state.found.includes(placement.word) ? '✓' : '·';
      mark.setAttribute('aria-hidden', 'true');
      const text = document.createElement('span');
      text.textContent = placement.word;
      li.append(mark, text);
      wordListEl.appendChild(li);
    }
  }

  function render(): void {
    const selected = selectedKeySet();
    const foundKeys = foundKeySet();
    const hintKeys = hintKeySet();
    setText(progressEl, `${state.found.length}/${state.total}`);
    setText(scoreEl, String(state.score));
    setText(streakEl, String(state.streak));
    setText(bestEl, String(best));
    setText(statusEl, statusOf());
    setText(foundCountEl, `${state.found.length}/${state.total} 已找`);
    setText(deckTagEl, `${WORD_SEARCH_DECK_LABEL[state.deck]} · ${state.size}×${state.size}`);
    renderBoard(selected, foundKeys, hintKeys);
    renderWordList();
    const selectedText = state.selected.map((cell) => state.grid[cell.r]?.[cell.c] ?? '').join('');
    setText(selectionEl, selectedText ? `已选：${selectedText}` : '已选：—');
    selectionEl.classList.toggle('is-active', selectedText.length > 0);
    const playing = state.status === 'playing';
    hintBtn.disabled = !playing;
    clearBtn.disabled = !playing || state.selected.length === 0;
    setText(feedbackEl, feedbackOf());
    feedbackEl.classList.toggle('is-good', state.lastEvent === 'found');
    feedbackEl.classList.toggle('is-bad', state.lastEvent === 'miss');

    stageEl.dataset.status = state.status;
    stageEl.dataset.deck = state.deck;
    stageEl.dataset.size = String(state.size);
    stageEl.dataset.total = String(state.total);
    stageEl.dataset.found = state.found.join('|');
    stageEl.dataset.unfound = unfoundWords(state).join('|');
    stageEl.dataset.selected = state.selected.map((cell) => cellKey(cell.r, cell.c)).join(';');
    stageEl.dataset.selectedText = selectedText;
    stageEl.dataset.placements = state.placements
      .map((p) => `${p.word}:${p.cells.map((cell) => cellKey(cell.r, cell.c)).join(';')}`)
      .join('|');
    stageEl.dataset.grid = state.grid.map((row) => row.join('')).join('/');
    stageEl.dataset.hintWord = state.hint ? state.hint.word : '';
    stageEl.dataset.hintCells = state.hint ? state.hint.cells.map((cell) => cellKey(cell.r, cell.c)).join(';') : '';
    stageEl.dataset.hints = String(state.hints);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.streak = String(state.streak);
    stageEl.dataset.bestStreak = String(state.bestStreak);
    stageEl.dataset.misses = String(state.misses);
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastWord = state.lastWord;
    stageEl.dataset.lastPoints = String(state.lastPoints);
    stageEl.dataset.lastReason = state.lastReason;
    stageEl.dataset.lastCell = state.lastCell;
    stageEl.dataset.endedReason = state.endedReason;
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
  }

  function finishRound(): void {
    if (roundEnded) return;
    roundEnded = true;
    const isRecord = state.score > best;
    if (isRecord) {
      best = state.score;
      store.save(bestSlot, best);
    }
    setText(modalEyebrow, 'ALL WORDS FOUND');
    setText(modalTitle, isRecord ? '全部找到，新纪录！' : '全部找到！');
    setText(
      modalText,
      `${WORD_SEARCH_DECK_LABEL[state.deck]} · ${state.size}×${state.size} · 找到 ${state.total} 个词 · 最高连击 ×${state.bestStreak} · 提示 ${state.hints} 次 · 失误 ${state.misses} 次 · 得分 ${state.score}${isRecord ? ' · 新纪录！' : ''}`,
    );
    setText(modalScore, String(state.score));
    setText(modalBest, String(best));
    render();
    dialog.open();
    stageEl.dataset.modalOpen = '1';
    if (isRecord) {
      sfx.play('record');
      hapticCue('record');
    } else {
      sfx.play('win');
    }
  }

  function apply(res: ResultWordSearch): void {
    state = res.state;
    const ev = res.events;
    if (ev.includes('found')) {
      sfx.play('success');
      hapticCue(state.streak >= 3 ? 'combo' : 'success');
      pulseClass(scoreEl, 'is-bumped');
    } else if (ev.includes('miss')) {
      sfx.play('fail');
      hapticCue('fail');
      pulseClass(boardEl, 'is-shake');
    } else if (ev.includes('hint')) {
      sfx.play('tap');
      hapticCue('tap');
    } else if (ev.includes('clear')) {
      sfx.play('tap');
    } else if (ev.includes('select')) {
      sfx.play('tap');
    }
    render();
    if (ev.includes('done') && !roundEnded) finishRound();
  }

  function act(action: ActionWordSearch): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchWordSearch(state, action);
    if (!res.events.length) return;
    apply(res);
  }

  function newGame(): void {
    roundEnded = false;
    dialog.close();
    state = createStateWordSearch(newSeed(), cfg);
    render();
    chrome.toast(`${WORD_SEARCH_DECK_LABEL[state.deck]} · ${state.size}×${state.size} · 8 个词`, 1500);
  }

  function resetRound(): void {
    roundEnded = false;
    dialog.close();
    state = dispatchWordSearch(state, { type: 'reset' }).state;
    render();
    sfx.play('click');
    chrome.toast('已重开本局', 1000);
  }

  boardEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.ws-cell');
    if (!btn || btn.disabled) return;
    act({ type: 'pick', row: Number(btn.dataset.r), col: Number(btn.dataset.c) });
  });
  hintBtn.addEventListener('click', () => act({ type: 'hint' }));
  clearBtn.addEventListener('click', () => act({ type: 'clear' }));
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
    if (e.key === 'h' || e.key === 'H') {
      e.preventDefault();
      act({ type: 'hint' });
    } else if (e.key === 'Escape') {
      e.preventDefault();
      act({ type: 'clear' });
    }
  });

  newGame();
}