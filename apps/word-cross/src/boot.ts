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
  CROSS_DECK_LABEL,
  CROSS_DIFFICULTY_LABEL,
  activeCrossWord,
  createStateWordCross,
  dispatchWordCross,
  isActiveCrossCell,
  normalizeConfigWordCross,
  type ActionWordCross,
  type CrossDeck,
  type CrossDifficulty,
  type ResultWordCross,
  type StateWordCross,
} from '@games/kernel-word-cross';

export interface GameWordCrossOptions {
  deck?: CrossDeck;
  difficulty?: CrossDifficulty;
}

export interface BootWordCrossConfig {
  brand: BrandConfig;
  game?: GameWordCrossOptions;
}

const STATUS_DEFAULT = '按线索选中词条，再点候选字库填入汉字';

export function bootWordCross({ brand, game }: BootWordCrossConfig): void {
  const cfg = normalizeConfigWordCross(game as Partial<Record<string, unknown>> | undefined);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `word-cross:best:${cfg.deck}:${cfg.difficulty}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const progressEl = $('#progress');
  const scoreEl = $('#score');
  const streakEl = $('#streak');
  const bestEl = $('#best');
  const statusEl = $('#status');
  const entryCountEl = $('#entry-count');
  const deckTagEl = $('#deck-tag');
  const boardEl = $('#cross-board');
  const activeClueEl = $('#active-clue');
  const cluesEl = $('#clues');
  const bankEl = $('#bank');
  const hintBtn = $<HTMLButtonElement>('#btn-hint');
  const eraseBtn = $<HTMLButtonElement>('#btn-erase');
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

  let state: StateWordCross = createStateWordCross(newSeed(), cfg);
  let roundEnded = false;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function lockedKeySet(): Set<string> {
    const keys = new Set<string>();
    state.entries.forEach((entry, i) => {
      if (!state.locked[i]) return;
      for (const cell of entry.cells) keys.add(cellKey(cell.r, cell.c));
    });
    return keys;
  }

  function activeEntryIndex(): number {
    return state.activeEntry;
  }

  function activeCell(): { r: number; c: number } | null {
    const entry = state.entries[state.activeEntry];
    return entry?.cells[state.activePos] ?? null;
  }

  function activeClueText(): string {
    const entry = state.entries[state.activeEntry];
    if (!entry) return '当前线索：—';
    const dir = entry.dir === 'across' ? '横向' : '纵向';
    const word = activeCrossWord(state);
    const complete = state.locked[state.activeEntry] ? ' · 已完成' : '';
    return `当前线索 · ${dir} ${Array.from(word).length} 字：${entry.clue}${complete}`;
  }

  function statusOf(): string {
    if (state.status === 'done') return `全部填完！完成 ${state.completed}/${state.total} 词 · 得分 ${state.score}`;
    if (state.lastEvent === 'reset') return '已重开本局';
    if (state.lastEvent === 'word-correct') return `「${state.lastWord}」填对了！+${state.lastPoints} 分`;
    if (state.lastEvent === 'word-wrong') return '这一词还不对，已清空可编辑格，再试试';
    if (state.lastEvent === 'hint') return `提示已揭晓「${state.lastWord}」`;
    if (state.lastEvent === 'erase') return '已擦除这个字';
    if (state.lastEvent === 'fill') return '继续填满当前词条';
    return STATUS_DEFAULT;
  }

  function feedbackOf(): string {
    if (state.status === 'done') return '全部词条完成，漂亮！';
    if (state.lastEvent === 'word-correct') {
      const combo = state.streak >= 2 ? ` · 连击 ×${comboMultiplier(state.streak, { step: 0.1, cap: 2 })}` : '';
      return `✓ ${state.lastWord} · +${state.lastPoints} 分${combo}`;
    }
    if (state.lastEvent === 'word-wrong') return '✗ 填错啦 · 已清空该词，再点候选字重试';
    if (state.lastEvent === 'hint') return `提示：${state.lastWord} 已直接揭示`;
    if (state.lastEvent === 'erase') return '已擦除 · 重新选一个字';
    if (state.lastEvent === 'reset') return '已重开本局';
    return '点线索或字格选中词条，再从候选字库点字填入';
  }

  function renderBoard(lockedKeys: Set<string>): void {
    const entry = state.entries[state.activeEntry];
    const currentCell = activeCell();
    boardEl.style.setProperty('--rows', String(state.rows));
    boardEl.style.setProperty('--cols', String(state.cols));
    boardEl.innerHTML = '';
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const key = cellKey(r, c);
        if (!isActiveCrossCell(state, r, c)) {
          const blank = document.createElement('span');
          blank.className = 'wc-cell is-block';
          blank.setAttribute('aria-hidden', 'true');
          boardEl.appendChild(blank);
          continue;
        }
        const ch = state.filled[key] ?? '';
        const solution = state.solution[r]?.[c] ?? '';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'wc-cell';
        btn.dataset.r = String(r);
        btn.dataset.c = String(c);
        btn.dataset.key = key;
        btn.dataset.solution = solution;
        btn.textContent = ch;
        btn.setAttribute('role', 'gridcell');
        btn.setAttribute('aria-label', `第 ${r + 1} 行第 ${c + 1} 列${ch ? `，${ch}` : '，空'}`);
        if (state.prefilled[key] !== undefined) btn.classList.add('is-prefilled');
        if (lockedKeys.has(key)) btn.classList.add('is-locked');
        if (entry && entry.cells.some((cell) => cell.r === r && cell.c === c)) btn.classList.add('is-entry');
        if (currentCell && currentCell.r === r && currentCell.c === c && !state.locked[state.activeEntry]) {
          btn.classList.add('is-current');
        }
        if (ch) btn.classList.add('has-char');
        btn.disabled = state.status !== 'playing' || lockedKeys.has(key) || state.prefilled[key] !== undefined;
        boardEl.appendChild(btn);
      }
    }
  }

  function renderClues(): void {
    cluesEl.innerHTML = '';
    state.entries.forEach((entry, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wc-clue';
      btn.dataset.entry = String(i);
      btn.dataset.dir = entry.dir;
      if (i === state.activeEntry) btn.classList.add('is-active');
      if (state.locked[i]) btn.classList.add('is-locked');
      btn.disabled = state.status !== 'playing' || state.locked[i];
      const tag = document.createElement('span');
      tag.className = 'wc-clue__tag';
      tag.textContent = `${entry.dir === 'across' ? '横' : '竖'} · ${Array.from(entry.word).length} 字`;
      const text = document.createElement('span');
      text.className = 'wc-clue__text';
      text.textContent = entry.clue;
      const mark = document.createElement('span');
      mark.className = 'wc-clue__mark';
      mark.textContent = state.locked[i] ? '✓' : `${i + 1}`;
      mark.setAttribute('aria-hidden', 'true');
      btn.append(tag, text, mark);
      cluesEl.appendChild(btn);
    });
  }

  function renderBank(): void {
    bankEl.innerHTML = '';
    const disabled = state.status !== 'playing' || !!state.locked[state.activeEntry];
    for (const ch of state.bank) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wc-key';
      btn.dataset.char = ch;
      btn.textContent = ch;
      btn.setAttribute('aria-label', `填入 ${ch}`);
      btn.disabled = disabled;
      bankEl.appendChild(btn);
    }
  }

  function render(): void {
    const lockedKeys = lockedKeySet();
    setText(progressEl, `${state.completed}/${state.total}`);
    setText(scoreEl, String(state.score));
    setText(streakEl, String(state.streak));
    setText(bestEl, String(best));
    setText(statusEl, statusOf());
    setText(entryCountEl, `${state.completed}/${state.total} 词`);
    setText(deckTagEl, `${CROSS_DECK_LABEL[state.deck]} · ${CROSS_DIFFICULTY_LABEL[state.difficulty]}`);
    setText(activeClueEl, activeClueText());
    renderBoard(lockedKeys);
    renderClues();
    renderBank();
    const cur = activeCell();
    const curKey = cur ? cellKey(cur.r, cur.c) : '';
    const curSolution = cur ? state.solution[cur.r]?.[cur.c] ?? '' : '';
    const activeUnlocked = !state.locked[state.activeEntry] && state.status === 'playing';
    hintBtn.disabled = state.status !== 'playing';
    eraseBtn.disabled = !activeUnlocked || !curKey || state.prefilled[curKey] !== undefined || lockedKeys.has(curKey) || state.filled[curKey] === undefined;
    setText(feedbackEl, feedbackOf());
    feedbackEl.classList.toggle('is-good', state.lastEvent === 'word-correct');
    feedbackEl.classList.toggle('is-bad', state.lastEvent === 'word-wrong' || state.lastEvent === 'hint');

    stageEl.dataset.status = state.status;
    stageEl.dataset.deck = state.deck;
    stageEl.dataset.difficulty = state.difficulty;
    stageEl.dataset.rows = String(state.rows);
    stageEl.dataset.cols = String(state.cols);
    stageEl.dataset.activeEntry = String(state.activeEntry);
    stageEl.dataset.activePos = String(state.activePos);
    stageEl.dataset.activeWord = activeCrossWord(state);
    stageEl.dataset.activeKey = curKey;
    stageEl.dataset.activeSolution = curSolution;
    stageEl.dataset.completed = String(state.completed);
    stageEl.dataset.total = String(state.total);
    stageEl.dataset.locked = state.locked.map((v) => (v ? '1' : '0')).join('');
    stageEl.dataset.filled = Object.entries(state.filled)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, ch]) => `${key}=${ch}`)
      .join(';');
    stageEl.dataset.solution = state.solution.map((row) => row.map((ch) => ch || '·').join('')).join('/');
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.streak = String(state.streak);
    stageEl.dataset.bestStreak = String(state.bestStreak);
    stageEl.dataset.misses = String(state.misses);
    stageEl.dataset.hints = String(state.hints);
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastWord = state.lastWord;
    stageEl.dataset.lastPoints = String(state.lastPoints);
    stageEl.dataset.lastPicked = state.lastPicked;
    stageEl.dataset.lastCorrect = state.lastCorrect === null ? '' : state.lastCorrect ? '1' : '0';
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
    setText(modalEyebrow, 'CROSSWORD COMPLETE');
    setText(modalTitle, isRecord ? '填字完成，新纪录！' : '填字完成！');
    setText(
      modalText,
      `${CROSS_DECK_LABEL[state.deck]} · ${CROSS_DIFFICULTY_LABEL[state.difficulty]} · 完成 ${state.completed}/${state.total} 词 · 最高连击 ×${state.bestStreak} · 提示 ${state.hints} 次 · 失误 ${state.misses} 次 · 得分 ${state.score}${isRecord ? ' · 新纪录！' : ''}`,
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

  function apply(res: ResultWordCross): void {
    state = res.state;
    const ev = res.events;
    if (ev.includes('word-correct')) {
      sfx.play('success');
      hapticCue(state.streak >= 3 ? 'combo' : 'success');
      pulseClass(scoreEl, 'is-bumped');
    } else if (ev.includes('word-wrong')) {
      sfx.play('fail');
      hapticCue('fail');
      pulseClass(boardEl, 'is-shake');
    } else if (ev.includes('hint')) {
      sfx.play('tap');
      hapticCue('tap');
    } else if (ev.includes('erase')) {
      sfx.play('tap');
    } else if (ev.includes('fill')) {
      sfx.play('tap');
    } else if (ev.includes('select')) {
      sfx.play('click');
    }
    render();
    if (ev.includes('done') && !roundEnded) finishRound();
  }

  function act(action: ActionWordCross): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchWordCross(state, action);
    if (!res.events.length) return;
    apply(res);
  }

  function newGame(): void {
    roundEnded = false;
    dialog.close();
    state = createStateWordCross(newSeed(), cfg);
    render();
    chrome.toast(`${CROSS_DECK_LABEL[state.deck]} · ${CROSS_DIFFICULTY_LABEL[state.difficulty]} · ${state.total} 词`, 1500);
  }

  function resetRound(): void {
    roundEnded = false;
    dialog.close();
    state = dispatchWordCross(state, { type: 'reset' }).state;
    render();
    sfx.play('click');
    chrome.toast('已重开本局', 1000);
  }

  boardEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.wc-cell');
    if (!btn || btn.disabled || !btn.dataset.r) return;
    const r = Number(btn.dataset.r);
    const c = Number(btn.dataset.c);
    const activeIdx = activeEntryIndex();
    let targetIdx = -1;
    const activeEntry = state.entries[activeIdx];
    if (
      activeEntry &&
      !state.locked[activeIdx] &&
      activeEntry.cells.some((cell) => cell.r === r && cell.c === c)
    ) {
      targetIdx = activeIdx;
    } else {
      targetIdx = state.entries.findIndex(
        (entry, i) => !state.locked[i] && entry.cells.some((cell) => cell.r === r && cell.c === c),
      );
    }
    if (targetIdx < 0) return;
    const entry = state.entries[targetIdx]!;
    const pos = entry.cells.findIndex((cell) => cell.r === r && cell.c === c);
    act({ type: 'select', entry: targetIdx, pos: pos < 0 ? undefined : pos });
  });
  cluesEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.wc-clue');
    if (!btn || btn.disabled) return;
    act({ type: 'select', entry: Number(btn.dataset.entry) });
  });
  bankEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.wc-key');
    if (!btn || btn.disabled) return;
    act({ type: 'pick', char: btn.dataset.char ?? '' });
  });
  hintBtn.addEventListener('click', () => act({ type: 'hint' }));
  eraseBtn.addEventListener('click', () => act({ type: 'erase' }));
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
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      act({ type: 'erase' });
    } else if (e.key >= '1' && e.key <= '6') {
      const idx = Number(e.key) - 1;
      if (idx < state.entries.length && !state.locked[idx]) {
        e.preventDefault();
        act({ type: 'select', entry: idx });
      }
    }
  });

  newGame();
}