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
  kernelWordGuess,
  normalizeConfigWordGuess,
  type ConfigWordGuess,
  type StateWordGuess,
  type WordGuessMark,
} from '@games/kernel-word-guess';

export type GameWordGuessOptions = ConfigWordGuess;

export interface BootWordGuessConfig {
  brand: BrandConfig;
  game?: GameWordGuessOptions;
}

const KEY_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const MARK_RANK: Record<WordGuessMark, number> = { miss: 1, present: 2, hit: 3 };

export function bootWordGuess({ brand, game }: BootWordGuessConfig): void {
  const cfg = normalizeConfigWordGuess(game);
  const kernelConfig = { lang: cfg.lang, length: cfg.length, tries: cfg.triesMax } as const;
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `word-guess:best:${cfg.lang}:${cfg.length}:${cfg.triesMax}`;
  let bestTries = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(bestTries) || bestTries < 0) bestTries = 0;

  const boardEl = $('#board');
  const keysEl = $('#keys');
  const poolEl = $('#pool');
  const triesEl = $('#tries');
  const guessesEl = $('#guesses');
  const bestEl = $('#best');
  const statusEl = $('#status');
  const backBtn = $<HTMLButtonElement>('#btn-back');
  const enterBtn = $<HTMLButtonElement>('#btn-enter');
  const dailyBtn = $<HTMLButtonElement>('#btn-daily');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalTries = $('#modal-tries');
  const modalBest = $('#modal-best');
  const modalDaily = $('#modal-daily');
  const modalDays = $('#modal-days');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateWordGuess = kernelWordGuess.createInitialState(newSeed(), kernelConfig);
  let tiles: HTMLDivElement[] = [];
  let keys = new Map<string, HTMLButtonElement>();
  let typed: string[] = [];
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

  // ---------- build board & input ----------

  function buildBoard(s: StateWordGuess): void {
    boardEl.style.setProperty('--len', String(s.length));
    boardEl.style.setProperty('--tries', String(s.triesMax));
    boardEl.dataset.lang = s.lang;
    boardEl.innerHTML = '';
    tiles = [];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < s.length * s.triesMax; i++) {
      const tile = document.createElement('div');
      tile.className = 'wtile';
      tile.dataset.r = String(Math.floor(i / s.length));
      tile.dataset.c = String(i % s.length);
      frag.appendChild(tile);
      tiles.push(tile);
    }
    boardEl.appendChild(frag);
  }

  function buildInput(s: StateWordGuess): void {
    keys = new Map();
    poolEl.innerHTML = '';
    poolEl.hidden = s.lang !== 'zh';
    keysEl.hidden = s.lang !== 'en';
    keysEl.innerHTML = '';
    if (s.lang === 'en') {
      for (const row of KEY_ROWS) {
        const rowEl = document.createElement('div');
        rowEl.className = 'wrow';
        for (const ch of row) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'wkey';
          btn.dataset.key = ch;
          btn.textContent = ch;
          btn.setAttribute('aria-label', `字母 ${ch}`);
          btn.addEventListener('click', () => addChar(ch));
          rowEl.appendChild(btn);
          keys.set(ch, btn);
        }
        keysEl.appendChild(rowEl);
      }
    } else {
      for (const ch of s.pool) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'wkey wkey--char';
        btn.dataset.key = ch;
        btn.textContent = ch;
        btn.setAttribute('aria-label', `候选字 ${ch}`);
        btn.addEventListener('click', () => addChar(ch));
        poolEl.appendChild(btn);
        keys.set(ch, btn);
      }
    }
  }

  // ---------- rendering ----------

  function letterStates(s: StateWordGuess): Map<string, WordGuessMark> {
    const map = new Map<string, WordGuessMark>();
    for (const row of s.guesses) {
      for (let i = 0; i < row.marks.length; i++) {
        const ch = row.guess[i] as string;
        const mark = row.marks[i] as WordGuessMark;
        const prev = map.get(ch);
        if (!prev || MARK_RANK[mark] > MARK_RANK[prev]) map.set(ch, mark);
      }
    }
    return map;
  }

  function render(): void {
    const activeRow = state.guesses.length;
    for (let r = 0; r < state.triesMax; r++) {
      const guessed = r < state.guesses.length ? state.guesses[r] : undefined;
      for (let c = 0; c < state.length; c++) {
        const el = tiles[r * state.length + c] as HTMLDivElement;
        let ch = '';
        let cls = 'wtile';
        if (guessed) {
          ch = guessed.guess[c] as string;
          cls += ` is-${guessed.marks[c] as WordGuessMark}`;
        } else if (r === activeRow) {
          ch = typed[c] ?? '';
          if (ch) cls += ' is-filled';
        }
        if (el.className !== cls) el.className = cls;
        if (el.textContent !== ch) el.textContent = ch;
        const label = `第 ${r + 1} 行第 ${c + 1} 格，${ch || '空'}`;
        if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label);
      }
    }
    const states = letterStates(state);
    const playing = state.status === 'playing';
    for (const [ch, btn] of keys) {
      const mark = states.get(ch);
      let cls = btn.classList.contains('wkey--char') ? 'wkey wkey--char' : 'wkey';
      if (mark) cls += ` is-${mark}`;
      if (btn.className !== cls) btn.className = cls;
      btn.disabled = !playing;
    }
    backBtn.disabled = !playing;
    enterBtn.disabled = !playing;
    setText(triesEl, String(state.triesMax - state.guesses.length));
    setText(guessesEl, `${state.guesses.length}/${state.triesMax}`);
    setText(bestEl, bestTries > 0 ? `${bestTries} 次` : '--');
    if (state.status === 'won') setText(statusEl, '猜中了！');
    else if (state.status === 'lost') setText(statusEl, '机会用完了');
    else if (state.lang === 'en') setText(statusEl, `猜一个 ${state.length} 个字母的英文单词 · 第 ${activeRow + 1}/${state.triesMax} 次`);
    else setText(statusEl, `从候选字里拼出 ${state.length} 字词语 · 第 ${activeRow + 1}/${state.triesMax} 次`);
    statusEl.dataset.state = state.status;
    dailyBtn.setAttribute('aria-pressed', String(dailyDay !== null));
    dailyBtn.classList.toggle('is-active', dailyDay !== null);
  }

  // ---------- modal & flow ----------

  function closeModal(): void {
    dialog.close();
  }

  function newGame(): void {
    closeModal();
    typed = [];
    dailyResult = null;
    modalDaily.hidden = true;
    modalDays.hidden = true;
    modalDays.innerHTML = '';
    runId = `r-${Date.now().toString(36)}-${newSeed().toString(36)}`;
    const seed = dailyDay ? dailySeed(dailyDay, `word-guess:${cfg.lang}:${cfg.length}:${cfg.triesMax}`) : newSeed();
    state = kernelWordGuess.createInitialState(seed, kernelConfig);
    buildBoard(state);
    buildInput(state);
    render();
    chrome.toast(
      `${cfg.lang === 'en' ? '英文' : '中文'} ${cfg.length} ${cfg.lang === 'en' ? '字母' : '字'} · ${cfg.triesMax} 次机会${dailyDay ? ' · 每日同词' : ''}`,
      1600,
    );
  }

  function toggleDaily(): void {
    sfx.unlock();
    sfx.play('click');
    if (dailyDay !== null) {
      dailyDay = null;
      newGame();
      chrome.toast('已退出每日挑战，回到随机词库', 1500);
      return;
    }
    const today = dateKey(new Date());
    dailyDay = today;
    newGame();
    chrome.toast(`每日同词 · ${formatDayLabel(today)}`, 1800);
  }

  function recordDailyWin(): void {
    if (!dailyDay) {
      dailyResult = null;
      return;
    }
    const day = dailyDay;
    const scope = dailyScope(day);
    const boardSlot = leaderboardSlot('word-guess', scope);
    const board = parseLeaderboard(store.load<unknown>(boardSlot, null), scope, 'asc');
    const out = submitScore(
      board,
      { id: runId || `r-${newSeed().toString(36)}`, score: state.guesses.length, at: Date.now(), label: `${cfg.lang}${cfg.length}` },
      10,
    );
    store.save(boardSlot, out.board);
    const sSlot = streakSlot('word-guess');
    const marked = markDailyDone(parseStreak(store.load<unknown>(sSlot, null)), day);
    store.save(sSlot, marked.streak);
    dailyResult = { rank: out.rank, isBest: out.isBest, current: marked.status.current, best: marked.status.best, day };
  }

  function renderDailyDays(day: string): void {
    const streak = parseStreak(store.load<unknown>(streakSlot('word-guess'), null));
    const list = recentDays(streak, day, 7);
    modalDays.innerHTML = list
      .map(
        (c) =>
          `<span class="daily-day${c.done ? ' is-done' : ''}${c.isToday ? ' is-today' : ''}" title="${c.label} · ${c.done ? '已打卡' : '未打卡'}"><b>${c.weekday}</b>${c.label.replace(' 月 ', '/').replace(' 日', '')}</span>`,
      )
      .join('');
    modalDays.hidden = false;
  }

  function onWin(): void {
    recordDailyWin();
    const used = state.guesses.length;
    const newRecord = bestTries <= 0 || used < bestTries;
    if (newRecord) {
      bestTries = used;
      store.save(bestSlot, bestTries);
    }
    window.setTimeout(() => {
      if (state.status !== 'won') return;
      sfx.play('success');
      if (newRecord) sfx.play('record', { delay: 0.22 });
      hapticCue('success');
      setText(modalEyebrow, 'WORDGUESS');
      setText(modalTitle, dailyResult ? '每日同词完成！' : '猜中了！');
      setText(modalText, `答案「${state.answer}」 · 用了 ${used}/${state.triesMax} 次${newRecord ? ' · 新纪录！' : ''}`);
      if (dailyResult) {
        const rankText = dailyResult.rank ? `今日第 ${dailyResult.rank} 名` : '未进今日榜';
        setText(
          modalDaily,
          `${formatDayLabel(dailyResult.day)} 每日同词 · ${rankText}${dailyResult.isBest ? ' · 今日最佳！' : ''} · 连续打卡 ${dailyResult.current} 天（最长 ${dailyResult.best} 天）`,
        );
        modalDaily.hidden = false;
        renderDailyDays(dailyResult.day);
      } else {
        modalDaily.hidden = true;
        modalDays.hidden = true;
      }
      setText(modalTries, `${used} 次`);
      setText(modalBest, bestTries > 0 ? `${bestTries} 次` : '--');
      render();
      dialog.open();
    }, 320);
  }

  function onLose(): void {
    sfx.play('fail');
    hapticCue('fail');
    window.setTimeout(() => {
      if (state.status !== 'lost') return;
      setText(modalEyebrow, 'OUT OF TRIES');
      setText(modalTitle, '机会用完了');
      setText(modalText, `正确答案是「${state.answer}」，再来一局？`);
      setText(modalTries, `${state.guesses.length} 次`);
      setText(modalBest, bestTries > 0 ? `${bestTries} 次` : '--');
      modalDaily.hidden = true;
      modalDays.hidden = true;
      render();
      dialog.open();
    }, 320);
  }

  // ---------- input ----------

  function addChar(ch: string): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    if (typed.length >= state.length) return;
    typed.push(ch);
    sfx.play('flip');
    render();
  }

  function backspace(): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    if (typed.length === 0) return;
    typed.pop();
    sfx.play('click');
    render();
  }

  function submit(): void {
    if (state.status !== 'playing') return;
    sfx.unlock();
    if (typed.length < state.length) {
      sfx.play('warn');
      pulseClass(boardEl, 'is-shake');
      chrome.toast(`还差 ${state.length - typed.length} 个${state.lang === 'en' ? '字母' : '字'}`, 1200);
      return;
    }
    const res = kernelWordGuess.dispatch(state, { type: 'guess', guess: typed.join('') });
    const bad = res.events.find((e) => e.type === 'invalid');
    if (bad && bad.type === 'invalid') {
      sfx.play('warn');
      hapticCue('warning');
      pulseClass(boardEl, 'is-shake');
      chrome.toast(bad.reason === 'dict' ? '不在词库里，换一个词试试' : bad.reason === 'length' ? '长度不对' : '这个词不能提交', 1400);
      return;
    }
    state = res.state;
    typed = [];
    const won = res.events.some((e) => e.type === 'win');
    const lost = res.events.some((e) => e.type === 'lose');
    sfx.play(won ? 'success' : lost ? 'fail' : 'flip');
    hapticCue(won ? 'success' : lost ? 'fail' : 'tap');
    render();
    const lastRow = state.guesses.length - 1;
    for (let c = 0; c < state.length; c++) pulseClass(tiles[lastRow * state.length + c] as HTMLDivElement, 'is-pop');
    if (won) onWin();
    else if (lost) onLose();
  }

  // ---------- bindings ----------

  backBtn.addEventListener('click', backspace);
  enterBtn.addEventListener('click', submit);
  dailyBtn.addEventListener('click', toggleDaily);
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
      return;
    }
    if (e.key === 'Backspace') {
      e.preventDefault();
      backspace();
      return;
    }
    if (state.lang === 'en' && /^[a-zA-Z]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      addChar(e.key.toUpperCase());
    }
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

  newGame();
  render();
}