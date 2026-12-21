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
  CARDS_DECK_LABEL,
  CARDS_MODE_LABEL,
  createStateQuizCards,
  dispatchQuizCards,
  normalizeConfigQuizCards,
  type ActionQuizCards,
  type CardsDeckId,
  type CardsMode,
  type ConfigQuizCards,
  type ResultQuizCards,
  type StateQuizCards,
  type StudyCard,
} from '@games/kernel-quiz-cards';

export interface GameQuizCardsOptions {
  deck?: CardsDeckId;
  mode?: CardsMode;
}

export interface BootQuizCardsConfig {
  brand: BrandConfig;
  game?: GameQuizCardsOptions;
}

const STATUS_DEFAULT_STUDY = '先在心里回想答案，再点“翻看答案”';
const STATUS_DEFAULT_QUIZ = '选出下面四个选项中的正确答案';

export function bootQuizCards({ brand, game }: BootQuizCardsConfig): void {
  const cfg: ConfigQuizCards = normalizeConfigQuizCards(game as Partial<Record<string, unknown>> | undefined);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const boxesSlot = `cards:boxes:${cfg.deck}`;
  const bestSlot = `cards:best:${cfg.deck}:${cfg.mode}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  function loadBoxes(): Record<string, number> {
    const saved = store.load<Record<string, number>>(boxesSlot, {});
    return saved && typeof saved === 'object' ? saved : {};
  }

  const stageEl = $('#stage');
  const progressEl = $('#progress');
  const goodEl = $('#good');
  const scoreEl = $('#score');
  const bestEl = $('#best');
  const statusEl = $('#status');
  const cardCountEl = $('#card-count');
  const passBadge = $('#pass-badge');
  const deckTagEl = $('#deck-tag');
  const questionEl = $('#card-question');
  const answerBox = $('#card-answer');
  const answerTextEl = $('#answer-text');
  const noteEl = $('#card-note');
  const studyBox = $('#study-actions');
  const flipBtn = $<HTMLButtonElement>('#btn-flip');
  const ratingRow = $('#rating-row');
  const againBtn = $<HTMLButtonElement>('#btn-again');
  const hardBtn = $<HTMLButtonElement>('#btn-hard');
  const goodBtn = $<HTMLButtonElement>('#btn-good');
  const quizBox = $('#quiz-actions');
  const choicesEl = $('#choices');
  const nextBtn = $<HTMLButtonElement>('#btn-next');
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

  let state: StateQuizCards = createStateQuizCards(newSeed(), cfg, loadBoxes());
  let roundEnded = false;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function statusOf(): string {
    if (state.status === 'done') {
      if (state.mode === 'study') return `本轮记忆完成！得分 ${state.score}`;
      return state.passed ? `测验通过！答对 ${state.correctCount}/${state.total} 题` : `测验完成！答对 ${state.correctCount}/${state.total} 题`;
    }
    if (state.lastEvent === 'reset') return '已重开本局';
    if (state.mode === 'study') {
      if (state.revealed) return '核对答案后，选择“不认识 / 模糊 / 认识”';
      return STATUS_DEFAULT_STUDY;
    }
    if (state.picked !== null) {
      return state.lastCorrect ? `回答正确！+${state.lastPoints} 分` : `回答错误，正确答案是 ${state.lastAnswer}`;
    }
    return STATUS_DEFAULT_QUIZ;
  }

  function feedbackOf(): string {
    if (state.mode === 'study') {
      if (state.lastEvent === 'reset') return '已重开本局';
      if (state.revealed) return '如实评价会更新本机的复习熟练度';
      return '想好后翻卡，看看自己记得多少';
    }
    if (state.picked !== null) {
      return state.lastCorrect
        ? `✓ ${state.lastPicked} · +${state.lastPoints} 分`
        : `✗ ${state.lastPicked} · 正确答案 ${state.lastAnswer}`;
    }
    return state.lastEvent === 'reset' ? '已重开本局' : '选择一个选项作答';
  }

  function renderChoices(card: StudyCard | null): void {
    choicesEl.innerHTML = '';
    if (!card || state.mode !== 'quiz') return;
    state.choices.forEach((choice, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'qc-opt';
      btn.dataset.index = String(i);
      btn.textContent = choice;
      btn.setAttribute('aria-label', `选项 ${i + 1}：${choice}`);
      const picked = state.picked !== null;
      if (picked && choice === card.answer) btn.classList.add('is-correct');
      if (picked && state.picked === i && choice !== card.answer) btn.classList.add('is-wrong');
      if (picked && state.picked === i) btn.classList.add('is-picked');
      btn.disabled = picked || state.status !== 'playing';
      choicesEl.appendChild(btn);
    });
  }

  function render(): void {
    setText(progressEl, `${state.firstPassDone}/${state.total}`);
    setText(goodEl, String(state.goodCount));
    setText(scoreEl, String(state.score));
    setText(bestEl, String(best));
    setText(statusEl, statusOf());
    setText(deckTagEl, `${CARDS_DECK_LABEL[state.deck]} · ${CARDS_MODE_LABEL[state.mode]}`);
    const card = state.card;
    setText(
      cardCountEl,
      !card ? '全部完成' : state.mode === 'quiz' ? `第 ${state.firstPassDone + 1}/${state.total} 题` : state.pass === 1 ? '复习卡' : `第 ${state.firstPassDone + 1}/${state.total} 张`,
    );
    passBadge.hidden = state.pass !== 1;
    setText(questionEl, card ? card.question : '本轮卡片已全部完成');
    answerTextEl && setText(answerTextEl, card ? card.answer : '');
    noteEl && setText(noteEl, card ? card.note : '');
    const showStudy = state.mode === 'study';
    const showAnswer = !!card && state.status === 'playing' && (showStudy ? state.revealed : state.picked !== null);
    answerBox.hidden = !showAnswer;
    noteEl.hidden = !showAnswer;
    studyBox.hidden = !showStudy;
    quizBox.hidden = showStudy;
    if (showStudy) {
      flipBtn.hidden = state.revealed || state.status !== 'playing';
      ratingRow.hidden = !state.revealed || state.status !== 'playing';
      flipBtn.disabled = state.status !== 'playing';
      againBtn.disabled = state.status !== 'playing';
      hardBtn.disabled = state.status !== 'playing';
      goodBtn.disabled = state.status !== 'playing';
    } else {
      renderChoices(card);
      nextBtn.disabled = state.picked === null || state.status !== 'playing';
      nextBtn.textContent = state.queue.length <= 1 ? '查看结果' : '下一题';
    }
    setText(feedbackEl, feedbackOf());
    feedbackEl.classList.toggle('is-good', state.mode === 'quiz' && state.picked !== null && state.lastCorrect === true);
    feedbackEl.classList.toggle('is-bad', state.mode === 'quiz' && state.picked !== null && state.lastCorrect === false);
    const box = card ? (state.boxes[card.id] ?? 0) : '';

    stageEl.dataset.status = state.status;
    stageEl.dataset.mode = state.mode;
    stageEl.dataset.deck = state.deck;
    stageEl.dataset.total = String(state.total);
    stageEl.dataset.pass = String(state.pass);
    stageEl.dataset.cardIndex = String(state.cardIndex);
    stageEl.dataset.cardId = card ? card.id : '';
    stageEl.dataset.revealed = state.revealed ? '1' : '0';
    stageEl.dataset.picked = state.picked === null ? '' : String(state.picked);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.good = String(state.goodCount);
    stageEl.dataset.hard = String(state.hardCount);
    stageEl.dataset.again = String(state.againCount);
    stageEl.dataset.firstPassDone = String(state.firstPassDone);
    stageEl.dataset.correct = String(state.correctCount);
    stageEl.dataset.wrong = String(state.wrongCount);
    stageEl.dataset.streak = String(state.streak);
    stageEl.dataset.bestStreak = String(state.bestStreak);
    stageEl.dataset.box = String(box);
    stageEl.dataset.queueLeft = String(state.queue.length);
    stageEl.dataset.requeueLeft = String(state.requeue.length);
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastGrade = state.lastGrade;
    stageEl.dataset.lastPoints = String(state.lastPoints);
    stageEl.dataset.lastCorrect = state.lastCorrect === null ? '' : state.lastCorrect ? '1' : '0';
    stageEl.dataset.lastPicked = state.lastPicked;
    stageEl.dataset.lastAnswer = state.lastAnswer;
    stageEl.dataset.passed = state.status === 'done' ? (state.passed ? '1' : '0') : '';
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
    const study = state.mode === 'study';
    setText(modalEyebrow, study ? 'SESSION COMPLETE' : 'QUIZ COMPLETE');
    setText(
      modalTitle,
      study ? (state.passed ? '记忆完成！' : '本轮完成！') : state.passed ? '测验通过！' : '再练一次！',
    );
    const text = study
      ? `${CARDS_DECK_LABEL[state.deck]} · 翻卡记忆 · 完成 ${state.total} 张 · 认识 ${state.goodCount} · 模糊 ${state.hardCount} · 不认识 ${state.againCount} · 得分 ${state.score}${isRecord ? ' · 新纪录！' : ''}`
      : `${CARDS_DECK_LABEL[state.deck]} · 选择题测验 · 答对 ${state.correctCount}/${state.total} 题 · 最高连击 ×${state.bestStreak} · 得分 ${state.score}${isRecord ? ' · 新纪录！' : ''}`;
    setText(modalText, text);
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

  function applyResult(res: ResultQuizCards): void {
    state = res.state;
    const ev = res.events;
    if (ev.includes('flip')) sfx.play('flip');
    if (ev.includes('rate-good')) {
      sfx.play('success');
      hapticCue('success');
      store.save(boxesSlot, state.boxes);
    } else if (ev.includes('rate-hard')) {
      sfx.play('tap');
      hapticCue('tap');
      store.save(boxesSlot, state.boxes);
    } else if (ev.includes('rate-again')) {
      sfx.play('fail');
      hapticCue('warning');
      store.save(boxesSlot, state.boxes);
    }
    if (ev.includes('pick-correct')) {
      sfx.play('success');
      hapticCue(state.streak >= 3 ? 'combo' : 'success');
      pulseClass(scoreEl, 'is-bumped');
    } else if (ev.includes('pick-wrong')) {
      sfx.play('fail');
      hapticCue('fail');
    }
    if (ev.includes('next')) sfx.play('click');
    render();
    if (ev.includes('done') && !roundEnded) finishRound();
  }

  function act(action: ActionQuizCards): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchQuizCards(state, action);
    if (!res.events.length) return;
    applyResult(res);
  }

  function newGame(): void {
    roundEnded = false;
    dialog.close();
    state = createStateQuizCards(newSeed(), cfg, loadBoxes());
    render();
    chrome.toast(`${CARDS_DECK_LABEL[state.deck]} · ${CARDS_MODE_LABEL[state.mode]} · 8 张`, 1500);
  }

  function resetRound(): void {
    roundEnded = false;
    dialog.close();
    state = dispatchQuizCards(state, { type: 'reset' }).state;
    render();
    sfx.play('click');
    chrome.toast('已重开本局', 1000);
  }

  flipBtn.addEventListener('click', () => act({ type: 'flip' }));
  againBtn.addEventListener('click', () => act({ type: 'rate', grade: 'again' }));
  hardBtn.addEventListener('click', () => act({ type: 'rate', grade: 'hard' }));
  goodBtn.addEventListener('click', () => act({ type: 'rate', grade: 'good' }));
  choicesEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.qc-opt');
    if (!btn || btn.disabled) return;
    act({ type: 'pick', index: Number(btn.dataset.index) });
  });
  nextBtn.addEventListener('click', () => act({ type: 'next' }));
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
    if (state.mode === 'study') {
      if ((e.key === ' ' || e.key === 'Enter') && !state.revealed) {
        e.preventDefault();
        if (!e.repeat) act({ type: 'flip' });
      } else if (state.revealed && (e.key === '1' || e.key === '2' || e.key === '3')) {
        e.preventDefault();
        act({ type: 'rate', grade: e.key === '1' ? 'again' : e.key === '2' ? 'hard' : 'good' });
      }
    } else if (state.picked === null && e.key >= '1' && e.key <= '4') {
      e.preventDefault();
      act({ type: 'pick', index: Number(e.key) - 1 });
    } else if (state.picked !== null && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      if (!e.repeat) act({ type: 'next' });
    }
  });

  newGame();
}