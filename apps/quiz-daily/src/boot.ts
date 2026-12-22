import { GameLoop, SaveStore, bindVisibilityPause } from '@games/core';
import { burstFx, createFxState, shakeFx, stepFx, type FxState } from '@games/fx';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  FxDomRenderer,
  applyFxShake,
  hapticCue,
  platformStorage,
  prefersReducedMotion,
  watchReducedMotion,
  type BrandConfig,
} from '@games/ui';
import {
  dailyScope,
  dateKey,
  formatDayLabel,
  leaderboardSlot,
  markDailyDone,
  parseLeaderboard,
  parseStreak,
  recentDays,
  streakSlot,
  streakStatus,
  submitScore,
  type Leaderboard,
  type StreakState,
} from '@games/level';
import {
  QUIZ_OPTION_LABELS,
  QUIZ_PACKS,
  createStateQuizDaily,
  dispatchQuizDaily,
  normalizeConfigQuizDaily,
  quizDailySummary,
  quizQuestionById,
  type QuizQuestion,
  type StateQuizDaily,
} from '@games/kernel-quiz-daily';

export interface GameQuizDailyOptions {
  pack?: string;
}

export interface BootQuizDailyConfig {
  brand: BrandConfig;
  game?: GameQuizDailyOptions;
}

interface OutcomeInfo {
  rank: number | null;
  isBest: boolean;
  newRecord: boolean;
  firstToday: boolean;
}

export function bootQuizDaily({ brand, game }: BootQuizDailyConfig): void {
  const cfg = normalizeConfigQuizDaily(game);
  const packSpec = QUIZ_PACKS[cfg.pack];
  const today = dateKey();
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const streakStoreSlot = streakSlot('quiz-daily');
  const boardScope = `${cfg.pack}:${dailyScope(today)}`;
  const boardStoreSlot = leaderboardSlot('quiz-daily', boardScope);

  const stageEl = $('#stage');
  const scrollEl = $('#qscroll');
  const fxLayer = $('#fx-layer');
  const calEl = $('#calendar');
  const questionEl = $('#question');
  const optionsEl = $('#options');
  const optBtns = [...optionsEl.querySelectorAll<HTMLButtonElement>('.qzd-opt')];
  const optTextEls = optBtns.map((btn) => btn.querySelector<HTMLElement>('.qzd-opt__text') as HTMLElement);
  const feedbackEl = $('#feedback');
  const fbIcon = $('#fb-icon');
  const fbTitle = $('#fb-title');
  const fbDetail = $('#fb-detail');
  const fbExplain = $('#fb-explain');
  const fbFact = $('#fb-fact');
  const nextBtn = $<HTMLButtonElement>('#next-btn');
  const qIndexEl = $('#q-index');
  const qPackSubEl = $('#q-pack-sub');
  const scoreEl = $('#score');
  const streakRunEl = $('#streak-run');
  const bestEl = $('#best');
  const streakDaysEl = $('#streak-days');
  const statusEl = $('#status');
  const packTagEl = $('#pack-tag');
  const dateLabelEl = $('#date-label');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');

  packTagEl.textContent = packSpec.name;
  packTagEl.title = packSpec.subtitle;
  qPackSubEl.textContent = packSpec.subtitle;
  dateLabelEl.textContent = formatDayLabel(today);

  const dialog = new DialogController(modal, {
    closeOnEscape: true,
    onOpen: () => {
      sfx.duck(true);
      stageEl.dataset.modalOpen = '1';
    },
    onClose: () => {
      sfx.duck(false);
      stageEl.dataset.modalOpen = '0';
    },
  });

  const fxRenderer = new FxDomRenderer(fxLayer);
  let reduced = prefersReducedMotion();
  let fx: FxState = createFxState(23, reduced ? 0 : 1);
  let fxActive = false;
  watchReducedMotion((r) => {
    reduced = r;
    fx = { ...fx, motion: r ? 0 : 1 };
  });

  let streak: StreakState = parseStreak(store.load<unknown>(streakStoreSlot, null));
  let board: Leaderboard = parseLeaderboard(store.load<unknown>(boardStoreSlot, null), boardScope, 'desc');
  let todayBest = board.entries[0]?.score ?? 0;
  let state: StateQuizDaily = createStateQuizDaily(cfg, today);
  let roundRecorded = false;
  let summaryStatus = '';
  let lastOutcome: OutcomeInfo | null = null;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
    },
  });

  interface DayCellEls {
    cell: HTMLElement;
    wk: HTMLElement;
    num: HTMLElement;
    dot: HTMLElement;
  }
  const dayEls: DayCellEls[] = Array.from({ length: 7 }, () => {
    const cell = document.createElement('div');
    cell.className = 'qzd-day';
    const wk = document.createElement('span');
    wk.className = 'qzd-day__wk';
    const num = document.createElement('span');
    num.className = 'qzd-day__num';
    const dot = document.createElement('span');
    dot.className = 'qzd-day__dot';
    dot.setAttribute('aria-hidden', 'true');
    cell.append(wk, num, dot);
    calEl.appendChild(cell);
    return { cell, wk, num, dot };
  });

  function currentQuestion(): QuizQuestion | null {
    const id = state.picked[state.index];
    if (!id) return null;
    return quizQuestionById(state.pack, id);
  }

  function renderCalendar(): void {
    const cells = recentDays(streak, today, 7);
    cells.forEach((d, i) => {
      const el = dayEls[i];
      if (!el) return;
      setText(el.wk, d.weekday);
      setText(el.num, d.day.slice(8, 10));
      setText(el.dot, d.done ? '✓' : '');
      el.cell.classList.toggle('is-done', d.done);
      el.cell.classList.toggle('is-today', d.isToday);
      el.cell.title = `${d.label} 周${d.weekday}${d.done ? ' · 已打卡' : ' · 未打卡'}`;
    });
  }

  function statusText(): string {
    if (summaryStatus) return summaryStatus;
    if (state.answered) {
      if (state.lastCorrect) {
        return `答对了！+${state.lastPoints} 分${state.lastStreak >= 2 ? ` · 连对 ${state.lastStreak}` : ''}`;
      }
      return `答错了，正确答案是 ${QUIZ_OPTION_LABELS[state.lastAnswer] ?? ''}`;
    }
    if (state.lastEvent === 'next') return `第 ${state.index + 1}/${state.total} 题，选一个答案`;
    return '每天 5 题：答对 10 分起，连对每题再 +2 分';
  }

  function renderStats(): void {
    const st = streakStatus(streak, today);
    setText(scoreEl, String(state.score));
    setText(streakRunEl, String(state.roundStreak));
    setText(bestEl, String(todayBest));
    setText(streakDaysEl, `${st.current}天`);
    setText(statusEl, statusText());
    setText(modalBest, String(todayBest));
    stageEl.dataset.streakCurrent = String(st.current);
    stageEl.dataset.streakBest = String(st.best);
    stageEl.dataset.streakDoneToday = st.doneToday ? '1' : '0';
    stageEl.dataset.streakTotal = String(st.totalDays);
  }

  function renderQuestion(): void {
    const q = currentQuestion();
    setText(qIndexEl, `第 ${state.index + 1}/${state.total} 题`);
    if (q) {
      setText(questionEl, q.q);
      QUIZ_OPTION_LABELS.forEach((label, i) => {
        setText(optTextEls[i]!, q.options[i] ?? '');
        optBtns[i]!.setAttribute('aria-label', `选项 ${label}：${q.options[i] ?? ''}`);
      });
    }
  }

  function renderAnswerState(): void {
    const q = currentQuestion();
    const answered = state.answered;
    const correct = state.lastCorrect;
    optionsEl.hidden = answered;
    optBtns.forEach((btn, i) => {
      btn.disabled = answered;
      btn.classList.remove('is-correct', 'is-wrong', 'is-picked');
      if (answered) {
        if (q && i === q.answer) btn.classList.add('is-correct');
        if (i === state.lastChoice) {
          btn.classList.add('is-picked');
          if (!correct) btn.classList.add('is-wrong');
        }
      }
    });

    feedbackEl.hidden = !answered;
    if (answered) {
      feedbackEl.classList.toggle('is-correct', correct);
      feedbackEl.classList.toggle('is-wrong', !correct);
      setText(fbIcon, correct ? '✓' : '✗');
      const answerLabel = QUIZ_OPTION_LABELS[state.lastAnswer] ?? '';
      const answerText = q?.options[state.lastAnswer] ?? '';
      const choiceLabel = QUIZ_OPTION_LABELS[state.lastChoice] ?? '';
      const choiceText = q?.options[state.lastChoice] ?? '';
      let title = correct ? `答对了！+${state.lastPoints} 分` : `答错了 · 正确答案是 ${answerLabel}`;
      if (correct && state.lastStreak >= 2) title += ` · 连对 ${state.lastStreak}`;
      setText(fbTitle, title);
      setText(fbDetail, correct ? `答案：${answerLabel}. ${answerText}` : `正确答案：${answerLabel}. ${answerText} · 你选了 ${choiceLabel}. ${choiceText}`);
      setText(fbExplain, state.lastExplain);
      setText(fbFact, state.lastFact);
    }

    nextBtn.hidden = !answered;
    nextBtn.classList.toggle('is-result', state.done);
    setText(nextBtn, state.done ? '查看成绩 →' : '下一题 →');
  }

  function syncDataset(): void {
    const summary = quizDailySummary(state);
    const q = currentQuestion();
    const st = streakStatus(streak, today);
    stageEl.dataset.status = state.done ? 'done' : 'playing';
    stageEl.dataset.endedReason = state.done ? 'complete' : '';
    stageEl.dataset.day = state.day;
    stageEl.dataset.pack = state.pack;
    stageEl.dataset.packName = packSpec.name;
    stageEl.dataset.index = String(state.index);
    stageEl.dataset.questionNo = String(state.index + 1);
    stageEl.dataset.total = String(state.total);
    stageEl.dataset.questionId = q?.id ?? state.lastQuestionId;
    stageEl.dataset.answered = state.answered ? '1' : '0';
    stageEl.dataset.selected = String(state.selected);
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastCorrect = state.answered ? (state.lastCorrect ? '1' : '0') : '';
    stageEl.dataset.lastChoice = state.answered ? String(state.lastChoice) : '';
    stageEl.dataset.lastAnswer = state.answered ? String(state.lastAnswer) : '';
    stageEl.dataset.lastPoints = String(state.lastPoints);
    stageEl.dataset.lastStreak = String(state.lastStreak);
    stageEl.dataset.roundStreak = String(state.roundStreak);
    stageEl.dataset.maxStreak = String(state.maxStreak);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.correct = String(state.correct);
    stageEl.dataset.wrong = String(state.wrong);
    stageEl.dataset.accuracy = String(summary.accuracy);
    stageEl.dataset.verdict = summary.verdict;
    stageEl.dataset.best = String(todayBest);
    stageEl.dataset.todayBest = String(todayBest);
    stageEl.dataset.streakCurrent = String(st.current);
    stageEl.dataset.streakBest = String(st.best);
    stageEl.dataset.streakDoneToday = st.doneToday ? '1' : '0';
    stageEl.dataset.streakTotal = String(st.totalDays);
    stageEl.dataset.recorded = roundRecorded ? '1' : '0';
    stageEl.dataset.summaryOpen = summaryStatus ? '1' : '0';
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
    stageEl.dataset.boardCount = String(board.entries.length);
    stageEl.dataset.boardBest = String(board.entries[0]?.score ?? 0);
    stageEl.dataset.boardRank = lastOutcome?.rank ? String(lastOutcome.rank) : '';
    stageEl.dataset.boardIsBest = lastOutcome?.isBest ? '1' : '0';
    stageEl.dataset.newRecord = lastOutcome?.newRecord ? '1' : '0';
    stageEl.dataset.firstToday = lastOutcome?.firstToday ? '1' : '0';
    stageEl.dataset.optionsHidden = optionsEl.hidden ? '1' : '0';
    stageEl.dataset.feedbackVisible = feedbackEl.hidden ? '0' : '1';
    stageEl.dataset.nextVisible = nextBtn.hidden ? '0' : '1';
    stageEl.dataset.nextLabel = state.done ? 'result' : 'next';
    stageEl.dataset.modeTag = packSpec.name;
    stageEl.dataset.dateLabel = formatDayLabel(today);
  }

  function render(): void {
    renderQuestion();
    renderAnswerState();
    renderStats();
    renderCalendar();
    syncDataset();
  }

  function resetFx(): void {
    fx = createFxState(23, reduced ? 0 : 1);
    fxActive = false;
    fxRenderer.clear();
    applyFxShake(scrollEl, fx);
  }

  function answer(choice: number): void {
    if (dialog.isOpen || state.answered) return;
    sfx.unlock();
    const res = dispatchQuizDaily(state, { type: 'answer', choice });
    const ev = res.events.find((e) => e.type === 'answer');
    if (!ev || ev.type !== 'answer') return;
    state = res.state;
    if (ev.correct) {
      fx = burstFx(fx, {
        x: 50,
        y: 16,
        preset: ev.points >= 16 ? 'confetti' : 'spark',
        count: ev.points >= 16 ? 20 : 12,
        colors: ['#34d399', '#fde047', '#38bdf8', '#f472b6', '#ffffff'],
        power: 1.05,
      });
      sfx.play(ev.points >= 16 ? 'record' : ev.streak >= 2 ? 'gold' : 'success');
      hapticCue(ev.streak >= 3 ? 'combo' : 'success');
      pulseClass(scoreEl, 'is-bumped');
      if (ev.streak >= 2) pulseClass(streakRunEl, 'is-bumped');
    } else {
      fx = shakeFx(fx, 2.2, 180);
      sfx.play('fail');
      hapticCue('fail');
    }
    fxActive = true;
    render();
  }

  function nextQuestion(): void {
    if (dialog.isOpen || !state.answered || state.done) return;
    sfx.unlock();
    const res = dispatchQuizDaily(state, { type: 'next' });
    if (!res.events.some((e) => e.type === 'next')) return;
    state = res.state;
    resetFx();
    scrollEl.scrollTop = 0;
    sfx.play('click');
    hapticCue('tap');
    render();
    pulseClass(questionEl, 'is-swap');
  }

  function openResult(): void {
    if (dialog.isOpen || !state.done || !state.answered) return;
    sfx.unlock();
    if (!roundRecorded) {
      roundRecorded = true;
      const summary = quizDailySummary(state);
      const marked = markDailyDone(streak, today);
      streak = marked.streak;
      store.save(streakStoreSlot, streak);
      const prevBest = todayBest;
      const nowMs = Date.now();
      const outcome = submitScore(
        board,
        {
          id: `run-${nowMs.toString(36)}-${board.entries.length}`,
          score: state.score,
          at: nowMs,
          label: `${summary.correct}/${summary.total} 对`,
        },
        10,
      );
      board = outcome.board;
      store.save(boardStoreSlot, board);
      todayBest = board.entries[0]?.score ?? 0;
      const newRecord = state.score > prevBest && state.score > 0;
      lastOutcome = {
        rank: outcome.rank,
        isBest: outcome.isBest,
        newRecord,
        firstToday: marked.first,
      };
      setText(modalEyebrow, `${summary.verdict} · ${summary.score}/${summary.maxScore}`);
      setText(
        modalTitle,
        summary.perfect
          ? '满分！全答对啦'
          : summary.correct >= 4
            ? '太棒了，优秀！'
            : summary.correct >= 3
              ? '不错，继续保持'
              : '再接再厉！',
      );
      setText(
        modalText,
        `${formatDayLabel(today)} · ${packSpec.name} · 答对 ${summary.correct}/${summary.total} · 最高连对 ${summary.maxStreak} · ${marked.first ? '今日打卡成功' : '今日已打卡'}，连续 ${marked.status.current} 天（最长 ${marked.status.best} 天）${newRecord ? ' · 刷新今日最佳！' : ''}${outcome.rank ? ` · 今日榜第 ${outcome.rank} 名` : ''}`,
      );
      setText(modalScore, String(state.score));
      setText(modalBest, String(todayBest));
      summaryStatus = `今日成绩：${summary.score}/${summary.maxScore} 分 · ${summary.verdict}`;
      render();
    }
    dialog.open();
    stageEl.dataset.modalOpen = '1';
    const summary = quizDailySummary(state);
    if (lastOutcome?.newRecord || summary.perfect) {
      sfx.play('record');
      hapticCue('record');
    } else {
      sfx.play('success');
      hapticCue('success');
    }
  }

  function newGame(): void {
    roundRecorded = false;
    summaryStatus = '';
    lastOutcome = null;
    dialog.close();
    board = parseLeaderboard(store.load<unknown>(boardStoreSlot, null), boardScope, 'desc');
    todayBest = board.entries[0]?.score ?? 0;
    state = createStateQuizDaily(cfg, today);
    resetFx();
    scrollEl.scrollTop = 0;
    render();
    chrome.toast(
      `${formatDayLabel(today)} · ${packSpec.name} · 5 道题${todayBest > 0 ? ` · 今日最佳 ${todayBest} 分` : ''}`,
      1700,
    );
  }

  optBtns.forEach((btn, i) => {
    btn.addEventListener('click', () => {
      answer(i);
      btn.blur();
    });
  });

  nextBtn.addEventListener('click', () => {
    if (state.done) openResult();
    else nextQuestion();
    nextBtn.blur();
  });

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'r' || k === 'R') {
      if (!e.repeat) {
        sfx.play('click');
        newGame();
      }
      return;
    }
    if (dialog.isOpen) return;
    if (state.answered) {
      if (k === 'Enter' || k === ' ' || k === 'Spacebar') {
        e.preventDefault();
        if (e.repeat) return;
        if (state.done) openResult();
        else nextQuestion();
      }
      return;
    }
    if (e.repeat) return;
    const lower = k.toLowerCase();
    let idx = -1;
    if (k >= '1' && k <= '4') idx = Number(k) - 1;
    else if (lower >= 'a' && lower <= 'd') idx = lower.charCodeAt(0) - 97;
    if (idx >= 0) {
      e.preventDefault();
      answer(idx);
    }
  });

  const loop = new GameLoop(
    {
      update: (dtMs) => {
        if (dialog.isOpen || !fxActive) return;
        fx = stepFx(fx, dtMs);
        fxRenderer.render(fx);
        applyFxShake(scrollEl, fx);
        if (
          fx.particles.length === 0 &&
          fx.pops.length === 0 &&
          fx.shake.remainingMs <= 0 &&
          fx.flash.remainingMs <= 0
        ) {
          fxActive = false;
        }
      },
      render: () => {},
      onError: (error) => console.error('[quiz-daily] loop error', error),
    },
    { fixedStepMs: 1000 / 60, maxFrameMs: 120, maxStepsPerFrame: 8 },
  );

  newGame();
  loop.start();
  bindVisibilityPause(loop);
}