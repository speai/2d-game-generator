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
  type BrandConfig,
  platformStorage,
} from '@games/ui';
import {
  dailyScope,
  dailySeed,
  dateKey,
  formatDayLabel,
  leaderboardSlot,
  markDailyDone,
  parseLeaderboard,
  parseStreak,
  recentDays,
  streakSlot,
  submitScore,
} from '@games/level';
import {
  kernelSudoku,
  normalizeConfigSudoku,
  type ConfigSudoku,
  type StateSudoku,
  type SudokuDifficulty,
} from '@games/kernel-sudoku';

export type GameSudokuOptions = ConfigSudoku;

export interface BootSudokuConfig {
  brand: BrandConfig;
  game?: GameSudokuOptions;
}

const DIFF_LABEL: Record<SudokuDifficulty, string> = { easy: '轻松', normal: '标准', hard: '大师' };

function boxOf(i: number): number {
  return Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);
}

function fmtTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function notesMarkup(mask: number): string {
  let html = '';
  for (let d = 1; d <= 9; d++) html += mask & (1 << (d - 1)) ? `<span>${d}</span>` : '<span></span>';
  return html;
}

export function bootSudoku({ brand, game }: BootSudokuConfig): void {
  const cfg = normalizeConfigSudoku(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });

  const boardEl = $('#board');
  const timeEl = $('#time');
  const mistakesEl = $('#mistakes');
  const hintsEl = $('#hints');
  const keypadEl = $('#keypad');
  const notesBtn = $<HTMLButtonElement>('#btn-notes');
  const eraseBtn = $<HTMLButtonElement>('#btn-erase');
  const hintBtn = $<HTMLButtonElement>('#btn-hint');
  const dailyBtn = $<HTMLButtonElement>('#btn-daily');
  const modal = $('#modal');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalDaily = $('#modal-daily');
  const modalDays = $('#modal-days');
  const modalTime = $('#modal-time');
  const modalBest = $('#modal-best');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateSudoku = kernelSudoku.createInitialState(newSeed(), cfg);
  let notes: number[] = new Array<number>(81).fill(0);
  let selected: number | null = null;
  let noteMode = false;
  let startedAt: number | null = null;
  let elapsedMs = 0;
  let timerId: number | undefined;
  /** Active daily-challenge day key (`YYYY-MM-DD`), or null for free play. */
  let dailyDay: string | null = null;
  let runId = '';
  let dailyResult: { rank: number | null; isBest: boolean; current: number; best: number; day: string } | null = null;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
    },
  });

  // ---------- build board & keypad once ----------

  const cells: HTMLButtonElement[] = new Array<HTMLButtonElement>(81);
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const box = document.createElement('div');
      box.className = 'sbox';
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          const r = br * 3 + dr;
          const c = bc * 3 + dc;
          const idx = r * 9 + c;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'scell';
          btn.dataset.i = String(idx);
          btn.addEventListener('click', () => onCellClick(idx));
          cells[idx] = btn;
          box.appendChild(btn);
        }
      }
      boardEl.appendChild(box);
    }
  }

  const numKeys: HTMLButtonElement[] = [];
  const leftEls: HTMLElement[] = [];
  for (let d = 1; d <= 9; d++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'numpad__key';
    btn.dataset.d = String(d);
    btn.setAttribute('aria-label', `填入 ${d}`);
    const digit = document.createElement('span');
    digit.className = 'numpad__digit';
    digit.textContent = String(d);
    const left = document.createElement('span');
    left.className = 'numpad__left';
    btn.append(digit, left);
    btn.addEventListener('click', () => handleDigit(d));
    numKeys.push(btn);
    leftEls.push(left);
    keypadEl.appendChild(btn);
  }

  // ---------- timer ----------

  function startTimer(): void {
    if (startedAt !== null || state.status === 'won') return;
    startedAt = performance.now() - elapsedMs;
    timerId = window.setInterval(tickTimer, 250);
  }

  function tickTimer(): void {
    if (startedAt === null) return;
    elapsedMs = performance.now() - startedAt;
    setText(timeEl, fmtTime(elapsedMs));
  }

  function stopTimer(): void {
    if (timerId !== undefined) window.clearInterval(timerId);
    timerId = undefined;
    if (startedAt !== null) {
      elapsedMs = performance.now() - startedAt;
      startedAt = null;
    }
    setText(timeEl, fmtTime(elapsedMs));
  }

  // ---------- rendering ----------

  function render(flashIndex: number | null = null): void {
    const selVal = selected !== null ? (state.values[selected] as number) : 0;
    const selRow = selected !== null ? Math.floor(selected / 9) : -1;
    const selCol = selected !== null ? selected % 9 : -1;
    const selBox = selected !== null ? boxOf(selected) : -1;

    for (let i = 0; i < 81; i++) {
      const el = cells[i] as HTMLButtonElement;
      const v = state.values[i] as number;
      const given = state.puzzle[i] !== 0;
      const wrong = !given && v !== 0 && v !== state.solution[i];
      let cls = 'scell';
      if (given) cls += ' is-given';
      else if (v !== 0) cls += wrong ? ' is-wrong' : ' is-edited';
      if (selected !== null) {
        if (i === selected) cls += ' is-selected';
        else if (Math.floor(i / 9) === selRow || i % 9 === selCol || boxOf(i) === selBox) cls += ' is-peer';
        if (selVal !== 0 && v === selVal && i !== selected) cls += ' is-same';
      }
      if (el.className !== cls) el.className = cls;

      const mask = notes[i] ?? 0;
      const html = v !== 0 ? String(v) : mask !== 0 ? notesMarkup(mask) : '';
      if (el.innerHTML !== html) el.innerHTML = html;
      const label = `第 ${Math.floor(i / 9) + 1} 行第 ${(i % 9) + 1} 列，${v !== 0 ? v : '空'}`;
      if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label);
    }
    if (flashIndex !== null) pulseClass(cells[flashIndex] as HTMLButtonElement, 'is-flash');

    for (let d = 1; d <= 9; d++) {
      let used = 0;
      for (let i = 0; i < 81; i++) if (state.values[i] === d) used++;
      const left = 9 - used;
      const key = numKeys[d - 1] as HTMLButtonElement;
      key.classList.toggle('is-done', left <= 0);
      setText(leftEls[d - 1] as HTMLElement, left > 0 ? String(left) : '');
    }

    notesBtn.classList.toggle('is-active', noteMode);
    notesBtn.setAttribute('aria-pressed', String(noteMode));
    setText(notesBtn, noteMode ? '笔记 开' : '笔记 关');
    setText(hintBtn, `提示 ${state.hintsLeft}`);
    hintBtn.disabled = state.hintsLeft <= 0 || state.status === 'won';
    setText(hintsEl, String(state.hintsLeft));
    setText(mistakesEl, String(state.mistakes));
    dailyBtn.setAttribute('aria-pressed', String(dailyDay !== null));
    dailyBtn.classList.toggle('is-active', dailyDay !== null);
  }

  // ---------- game flow ----------

  function openModal(): void {
    dialog.open();
  }

  function closeModal(): void {
    dialog.close();
  }

  function newGame(): void {
    stopTimer();
    elapsedMs = 0;
    setText(timeEl, '0:00');
    closeModal();
    selected = null;
    notes = new Array<number>(81).fill(0);
    dailyResult = null;
    modalDaily.hidden = true;
    modalDays.hidden = true;
    modalDays.innerHTML = '';
    runId = `r-${Date.now().toString(36)}-${newSeed().toString(36)}`;
    const seed = dailyDay ? dailySeed(dailyDay, `sudoku:${cfg.difficulty}`) : newSeed();
    state = kernelSudoku.createInitialState(seed, cfg);
    render();
  }

  /** Toggles the daily challenge: same date + difficulty + salt → the same puzzle on every device. */
  function toggleDaily(): void {
    sfx.unlock();
    sfx.play('click');
    if (dailyDay !== null) {
      dailyDay = null;
      newGame();
      chrome.toast('已退出每日一题，回到随机对局', 1500);
      return;
    }
    const today = dateKey(new Date());
    dailyDay = today;
    newGame();
    chrome.toast(`每日一题 · ${formatDayLabel(today)} · ${DIFF_LABEL[cfg.difficulty]}`, 1800);
  }

  function recordDailyWin(): void {
    if (!dailyDay) {
      dailyResult = null;
      return;
    }
    const day = dailyDay;
    const scope = dailyScope(day);
    const boardSlot = leaderboardSlot('sudoku', scope);
    const board = parseLeaderboard(store.load<unknown>(boardSlot, null), scope, 'asc');
    const out = submitScore(
      board,
      { id: runId || `r-${newSeed().toString(36)}`, score: Math.round(elapsedMs), at: Date.now(), label: DIFF_LABEL[state.difficulty] },
      10,
    );
    store.save(boardSlot, out.board);

    const sSlot = streakSlot('sudoku');
    const marked = markDailyDone(parseStreak(store.load<unknown>(sSlot, null)), day);
    store.save(sSlot, marked.streak);
    dailyResult = { rank: out.rank, isBest: out.isBest, current: marked.status.current, best: marked.status.best, day };
  }

  function renderDailyDays(day: string): void {
    const streak = parseStreak(store.load<unknown>(streakSlot('sudoku'), null));
    const cells = recentDays(streak, day, 7);
    modalDays.innerHTML = cells
      .map(
        (c) =>
          `<span class="daily-day${c.done ? ' is-done' : ''}${c.isToday ? ' is-today' : ''}" title="${c.label} · ${c.done ? '已打卡' : '未打卡'}"><b>${c.weekday}</b>${c.label.replace(' 月 ', '/').replace(' 日', '')}</span>`,
      )
      .join('');
    modalDays.hidden = false;
  }

  function onWin(): void {
    stopTimer();
    recordDailyWin();
    const slot = `sudoku:best:${state.difficulty}`;
    const prevBest = store.load<number>(slot, 0);
    const newRecord = prevBest <= 0 || elapsedMs < prevBest;
    const best = newRecord ? elapsedMs : prevBest;
    if (newRecord) store.save(slot, best);

    window.setTimeout(() => {
      if (state.status !== 'won') return;
      sfx.play('success');
      if (newRecord) sfx.play('record', { delay: 0.22 });
      hapticCue('success');
      const label = DIFF_LABEL[state.difficulty];
      setText(modalTitle, dailyResult ? '每日一题完成！' : '解出来了！');
      setText(modalText, `难度：${label} · 失误 ${state.mistakes} 次${newRecord ? ' · 新纪录！' : ''}`);
      if (dailyResult) {
        const rankText = dailyResult.rank ? `今日第 ${dailyResult.rank} 名` : '未进今日榜';
        setText(
          modalDaily,
          `${formatDayLabel(dailyResult.day)} 每日一题 · ${rankText}${dailyResult.isBest ? ' · 今日最佳！' : ''} · 连续打卡 ${dailyResult.current} 天（最长 ${dailyResult.best} 天）`,
        );
        modalDaily.hidden = false;
        renderDailyDays(dailyResult.day);
      } else {
        modalDaily.hidden = true;
        modalDays.hidden = true;
      }
      setText(modalTime, fmtTime(elapsedMs));
      setText(modalBest, fmtTime(best));
      openModal();
    }, 320);
  }

  function clearPeerNotes(idx: number, value: number): void {
    const bit = 1 << (value - 1);
    const r = Math.floor(idx / 9);
    const c = idx % 9;
    const b = boxOf(idx);
    for (let j = 0; j < 81; j++) {
      if (j === idx) continue;
      if (Math.floor(j / 9) === r || j % 9 === c || boxOf(j) === b) {
        notes[j] = (notes[j] ?? 0) & ~bit;
      }
    }
  }

  function onCellClick(idx: number): void {
    if (state.status !== 'playing') return;
    selected = idx;
    sfx.play('click');
    render();
  }

  function handleDigit(d: number): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    if (selected === null) {
      chrome.toast('先点一个格子', 1400);
      return;
    }
    const idx = selected;
    if (state.puzzle[idx] !== 0) {
      pulseClass(cells[idx] as HTMLButtonElement, 'is-shake');
      sfx.play('click');
      return;
    }
    if (noteMode) {
      if (state.values[idx] !== 0) {
        pulseClass(cells[idx] as HTMLButtonElement, 'is-shake');
        sfx.play('click');
        return;
      }
      startTimer();
      notes[idx] = (notes[idx] ?? 0) ^ (1 << (d - 1));
      sfx.play('click');
      render();
      return;
    }
    const res = kernelSudoku.dispatch(state, { type: 'set', index: idx, value: d });
    if (res.events.some((e) => e.type === 'invalid')) return;
    startTimer();
    state = res.state;
    if (res.events.some((e) => e.type === 'mistake')) {
      sfx.play('warn');
      hapticCue('warning');
      pulseClass(mistakesEl, 'is-bumped');
    } else {
      sfx.play('digit');
      hapticCue('tap');
      notes[idx] = 0;
      clearPeerNotes(idx, d);
    }
    const won = res.events.some((e) => e.type === 'win');
    render();
    if (won) onWin();
  }

  function handleErase(): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    if (selected === null) return;
    const idx = selected;
    if (state.puzzle[idx] !== 0) {
      pulseClass(cells[idx] as HTMLButtonElement, 'is-shake');
      return;
    }
    if (state.values[idx] !== 0) {
      const res = kernelSudoku.dispatch(state, { type: 'erase', index: idx });
      if (res.events.some((e) => e.type === 'invalid')) return;
      startTimer();
      state = res.state;
      notes[idx] = 0;
      sfx.play('erase');
      render();
      return;
    }
    if ((notes[idx] ?? 0) !== 0) {
      notes[idx] = 0;
      sfx.play('click');
      render();
    }
  }

  function handleHint(): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    if (state.hintsLeft <= 0) {
      chrome.toast('提示已经用完了', 1600);
      return;
    }
    const res = kernelSudoku.dispatch(state, { type: 'hint' });
    const ev = res.events.find((e) => e.type === 'hint');
    if (!ev || ev.type !== 'hint') return;
    startTimer();
    state = res.state;
    notes[ev.index] = 0;
    clearPeerNotes(ev.index, ev.value);
    selected = ev.index;
    sfx.play('match');
    hapticCue('tap');
    render(ev.index);
    if (res.events.some((e) => e.type === 'win')) onWin();
  }

  function toggleNotes(): void {
    if (state.status === 'won') return;
    noteMode = !noteMode;
    sfx.play('click');
    render();
  }

  function moveSelection(key: string): void {
    if (state.status !== 'playing') return;
    if (selected === null) {
      selected = 40;
      render();
      return;
    }
    let r = Math.floor(selected / 9);
    let c = selected % 9;
    if (key === 'ArrowUp') r = Math.max(0, r - 1);
    else if (key === 'ArrowDown') r = Math.min(8, r + 1);
    else if (key === 'ArrowLeft') c = Math.max(0, c - 1);
    else if (key === 'ArrowRight') c = Math.min(8, c + 1);
    selected = r * 9 + c;
    render();
  }

  // ---------- bindings ----------

  notesBtn.addEventListener('click', toggleNotes);
  eraseBtn.addEventListener('click', handleErase);
  hintBtn.addEventListener('click', handleHint);
  dailyBtn.addEventListener('click', toggleDaily);
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key >= '1' && e.key <= '9') {
      e.preventDefault();
      handleDigit(Number(e.key));
      return;
    }
    if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
      e.preventDefault();
      handleErase();
      return;
    }
    const k = e.key.toLowerCase();
    if (k === 'n') {
      toggleNotes();
      return;
    }
    if (k === 'h') {
      handleHint();
      return;
    }
    if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      moveSelection(e.key);
    }
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

  render();
  chrome.toast(`难度：${DIFF_LABEL[cfg.difficulty]} · 提示 ${cfg.hints} 次`, 1600);
}