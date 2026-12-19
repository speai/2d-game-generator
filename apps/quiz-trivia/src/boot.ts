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
  TRIVIA_BANK_LABEL,
  kernelTrivia,
  normalizeConfigTrivia,
  questionById,
  type ConfigTrivia,
  type EventTrivia,
  type StateTrivia,
} from '@games/kernel-trivia';

export type GameTriviaOptions = ConfigTrivia;

export interface BootTriviaConfig {
  brand: BrandConfig;
  game?: GameTriviaOptions;
}

const LETTERS = ['A', 'B', 'C', 'D'] as const;
const DAILY_CFG: ConfigTrivia = { bank: 'starter', count: 10, mode: 'classic' };
const DAILY_SALT = 'trivia:daily';

export function bootTrivia({ brand, game }: BootTriviaConfig): void {
  const cfg = normalizeConfigTrivia(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });

  const progressEl = $('#progress');
  const scoreEl = $('#score');
  const streakEl = $('#streak');
  const bankEl = $('#q-bank');
  const tagEl = $('#q-tag');
  const questionEl = $('#question');
  const explainEl = $('#explain');
  const optionsEl = $('#options');
  const feedbackEl = $('#feedback');
  const nextBtn = $<HTMLButtonElement>('#btn-next');
  const dailyBtn = $<HTMLButtonElement>('#btn-daily');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalCorrect = $('#modal-correct');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalDaily = $('#modal-daily');
  const modalDays = $('#modal-days');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  const dailyCfg = normalizeConfigTrivia(DAILY_CFG);
  let dailyDay: string | null = null;
  let effCfg = cfg;
  let state: StateTrivia = kernelTrivia.createInitialState(newSeed(), cfg);
  let bestScore = 0;
  let bestSlot = '';
  let renderedKey = '';
  let optionButtons: HTMLButtonElement[] = [];
  let dailyResult: { rank: number | null; isBest: boolean; current: number; best: number; day: string } | null = null;

  // ---------- storage ----------

  function slotFor(c: { bank: string; count: number; mode: string }): string {
    return `trivia:best:${c.bank}:${c.count}:${c.mode}`;
  }

  function loadBest(): void {
    bestSlot = slotFor(effCfg);
    const raw = store.load<number>(bestSlot, 0);
    bestScore = Number.isFinite(raw) && raw > 0 ? raw : 0;
  }

  // ---------- rendering ----------

  function renderChrome(): void {
    const item = state.deck[state.index];
    const q = item ? questionById(item.qid) : null;
    setText(progressEl, `${Math.min(state.index + 1, state.count)} / ${state.count}`);
    setText(scoreEl, String(state.score));
    setText(streakEl, String(state.streak));
    setText(
      bankEl,
      `${TRIVIA_BANK_LABEL[state.bank]} · ${state.mode === 'streak' ? '连对模式' : '经典模式'}${dailyDay ? ' · 每日' : ''}`,
    );
    setText(tagEl, `第 ${Math.min(state.index + 1, state.count)} 题`);
    if (q) setText(questionEl, q.q);
    dailyBtn.setAttribute('aria-pressed', String(dailyDay !== null));
    dailyBtn.classList.toggle('is-active', dailyDay !== null);
  }

  function renderQuestion(): void {
    const item = state.deck[state.index];
    if (!item) return;
    const q = questionById(item.qid);
    const key = `${state.index}:${q.id}:${state.count}:${state.mode}`;
    if (renderedKey !== key) {
      renderedKey = key;
      optionsEl.innerHTML = '';
      optionButtons = [];
      item.options.forEach((orig, pos) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'qz-opt';
        btn.dataset.i = String(pos);
        const k = document.createElement('span');
        k.className = 'qz-opt__k';
        k.textContent = LETTERS[pos] as string;
        const t = document.createElement('span');
        t.className = 'qz-opt__t';
        t.textContent = q.options[orig] as string;
        btn.append(k, t);
        btn.addEventListener('click', () => answer(pos));
        optionsEl.appendChild(btn);
        optionButtons.push(btn);
      });
      explainEl.hidden = true;
      explainEl.textContent = '';
      setText(feedbackEl, '');
      feedbackEl.removeAttribute('data-tone');
      nextBtn.disabled = true;
      setText(nextBtn, '选择答案后继续');
    }
    renderChrome();
  }

  function paintAnswered(choice: number, ev: Extract<EventTrivia, { type: 'answer' }>): void {
    optionButtons.forEach((btn, pos) => {
      btn.disabled = true;
      if (pos === ev.answerPos) {
        btn.classList.add('is-correct');
        if (ev.correct) pulseClass(btn, 'is-pop');
      } else if (pos === choice) {
        btn.classList.add('is-wrong');
        pulseClass(btn, 'is-shake');
      } else {
        btn.classList.add('is-dim');
      }
    });
    if (ev.correct) {
      setText(
        feedbackEl,
        `答对了！+${ev.gained} 分${ev.streak > 1 ? ` · 连对 ${ev.streak}` : ''}`,
      );
      feedbackEl.dataset.tone = 'good';
    } else {
      setText(feedbackEl, `答错了，正确答案是 ${LETTERS[ev.answerPos] as string}`);
      feedbackEl.dataset.tone = 'bad';
    }
    setText(explainEl, `解析：${ev.explain}`);
    explainEl.hidden = false;
    nextBtn.disabled = false;
    setText(nextBtn, state.index + 1 >= state.count ? '查看结果' : '下一题');
  }

  // ---------- flow ----------

  function newGame(): void {
    dialog.close();
    dailyResult = null;
    modalDaily.hidden = true;
    modalDays.hidden = true;
    modalDays.innerHTML = '';
    effCfg = dailyDay ? dailyCfg : cfg;
    loadBest();
    renderedKey = '';
    optionButtons = [];
    const seed = dailyDay ? dailySeed(dailyDay, DAILY_SALT) : newSeed();
    state = kernelTrivia.createInitialState(seed, effCfg);
    explainEl.hidden = true;
    setText(feedbackEl, '');
    feedbackEl.removeAttribute('data-tone');
    nextBtn.disabled = true;
    setText(nextBtn, '选择答案后继续');
    renderQuestion();
  }

  function toggleDaily(): void {
    sfx.unlock();
    sfx.play('click');
    if (dailyDay !== null) {
      dailyDay = null;
      newGame();
      chrome.toast('已退出每日一答，回到当前配置', 1500);
      return;
    }
    const today = dateKey(new Date());
    dailyDay = today;
    newGame();
    chrome.toast(`每日一答 · ${formatDayLabel(today)} · 入门 10 题`, 1800);
  }

  function answer(choice: number): void {
    if (state.status !== 'playing' || state.picked !== -1) return;
    sfx.unlock();
    const res = kernelTrivia.dispatch(state, { type: 'answer', choice });
    const ev = res.events.find((e): e is Extract<EventTrivia, { type: 'answer' }> => e.type === 'answer');
    if (!ev) return;
    state = res.state;
    sfx.play(ev.correct ? (ev.streak >= 3 ? 'combo' : 'match') : 'mismatch');
    hapticCue(ev.correct ? 'hit' : 'warning');
    renderChrome();
    paintAnswered(choice, ev);
  }

  function recordDailyRun(): void {
    if (!dailyDay) {
      dailyResult = null;
      return;
    }
    const day = dailyDay;
    const scope = dailyScope(day);
    const boardSlot = leaderboardSlot('trivia', scope);
    const board = parseLeaderboard(store.load<unknown>(boardSlot, null), scope, 'desc');
    const out = submitScore(
      board,
      { id: `r-${newSeed().toString(36)}`, score: state.score, at: Date.now(), label: `${state.correctCount}/${state.count}` },
      10,
    );
    store.save(boardSlot, out.board);
    const sSlot = streakSlot('trivia');
    const marked = markDailyDone(parseStreak(store.load<unknown>(sSlot, null)), day);
    store.save(sSlot, marked.streak);
    dailyResult = { rank: out.rank, isBest: out.isBest, current: marked.status.current, best: marked.status.best, day };
  }

  function renderDailyDays(day: string): void {
    const streak = parseStreak(store.load<unknown>(streakSlot('trivia'), null));
    const list = recentDays(streak, day, 7);
    modalDays.innerHTML = list
      .map(
        (c) =>
          `<span class="daily-day${c.done ? ' is-done' : ''}${c.isToday ? ' is-today' : ''}" title="${c.label} · ${c.done ? '已打卡' : '未打卡'}"><b>${c.weekday}</b>${c.label.replace(' 月 ', '/').replace(' 日', '')}</span>`,
      )
      .join('');
    modalDays.hidden = false;
  }

  function finish(): void {
    recordDailyRun();
    const perfect = state.correctCount === state.count;
    const newRecord = state.score > bestScore;
    if (newRecord) {
      bestScore = state.score;
      store.save(bestSlot, bestScore);
    }
    const pct = Math.round((state.correctCount / Math.max(1, state.count)) * 100);
    sfx.play(perfect ? 'win' : pct >= 60 ? 'success' : 'over');
    if (newRecord) sfx.play('record', { delay: 0.22 });
    hapticCue(perfect ? 'record' : 'success');

    setText(modalEyebrow, dailyResult ? 'DAILY QUIZ' : 'QUIZ DONE');
    setText(modalTitle, perfect ? '全对！太强了' : pct >= 60 ? '答完啦！' : '继续加油');
    setText(
      modalText,
      `${TRIVIA_BANK_LABEL[state.bank]}题库 · ${state.count} 题 · 答对 ${state.correctCount} 道（${pct}%）${newRecord ? ' · 新纪录！' : ''}`,
    );
    setText(modalCorrect, `${state.correctCount}/${state.count}`);
    setText(modalScore, String(state.score));
    setText(modalBest, String(Math.max(bestScore, state.score)));
    if (dailyResult) {
      const rankText = dailyResult.rank ? `今日第 ${dailyResult.rank} 名` : '未进今日榜';
      setText(
        modalDaily,
        `${formatDayLabel(dailyResult.day)} 每日一答 · ${rankText}${dailyResult.isBest ? ' · 今日最佳！' : ''} · 连续打卡 ${dailyResult.current} 天（最长 ${dailyResult.best} 天）`,
      );
      modalDaily.hidden = false;
      renderDailyDays(dailyResult.day);
    } else {
      modalDaily.hidden = true;
      modalDays.hidden = true;
    }
    renderChrome();
    dialog.open();
  }

  function next(): void {
    if (state.status !== 'playing' || state.picked === -1) return;
    sfx.unlock();
    sfx.play('click');
    const res = kernelTrivia.dispatch(state, { type: 'next' });
    const fin = res.events.find((e) => e.type === 'finish');
    if (fin) {
      state = res.state;
      finish();
      return;
    }
    state = res.state;
    renderQuestion();
  }

  // ---------- bindings ----------

  nextBtn.addEventListener('click', next);
  dailyBtn.addEventListener('click', toggleDaily);
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key >= '1' && e.key <= '4') {
      answer(Number(e.key) - 1);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      next();
    }
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  // ---------- boot ----------

  newGame();
}