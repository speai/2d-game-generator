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
  DUO_DECK_LABEL,
  createStateQuizDuo,
  currentDuoQuestion,
  dispatchQuizDuo,
  duoTurn,
  normalizeConfigQuizDuo,
  type ActionQuizDuo,
  type ConfigQuizDuo,
  type DuoDeck,
  type DuoRounds,
  type ResultQuizDuo,
  type StateQuizDuo,
} from '@games/kernel-quiz-duo';

export interface GameQuizDuoOptions {
  deck?: DuoDeck;
  rounds?: DuoRounds;
}

export interface BootQuizDuoConfig {
  brand: BrandConfig;
  game?: GameQuizDuoOptions;
}

export function bootQuizDuo({ brand, game }: BootQuizDuoConfig): void {
  const cfg: ConfigQuizDuo = normalizeConfigQuizDuo(game as Partial<Record<string, unknown>> | undefined);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'pulse' });
  const bestSlot = `quiz-duo:best:${cfg.deck}:${cfg.rounds}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const progressEl = $('#progress');
  const p1ScoreEl = $('#p1-score');
  const p2ScoreEl = $('#p2-score');
  const bestEl = $('#best');
  const statusEl = $('#status');
  const playerEls = [$('#player-0'), $('#player-1')];
  const p1BigEl = $('#p1-big');
  const p2BigEl = $('#p2-big');
  const p1StreakEl = $('#p1-streak');
  const p2StreakEl = $('#p2-streak');
  const deckTagEl = $('#deck-tag');
  const turnTagEl = $('#turn-tag');
  const qIndexEl = $('#q-index');
  const questionEl = $('#question');
  const optionsEl = $('#options');
  const feedbackEl = $('#feedback');
  const explainEl = $('#explain');
  const nextBtn = $<HTMLButtonElement>('#btn-next');
  const resetBtn = $<HTMLButtonElement>('#btn-reset');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalP1 = $('#modal-p1');
  const modalP2 = $('#modal-p2');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateQuizDuo = createStateQuizDuo(newSeed(), cfg);
  let roundEnded = false;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function winnerText(): string {
    if (state.winner === 'p1') return '玩家 1 获胜！';
    if (state.winner === 'p2') return '玩家 2 获胜！';
    return '平局！';
  }

  function statusOf(): string {
    if (state.status === 'done') return `${winnerText()} ${state.scores[0]} : ${state.scores[1]}`;
    if (state.lastEvent === 'pick-correct') return `玩家 ${state.lastTurn + 1} 答对了！+${state.lastPoints} 分`;
    if (state.lastEvent === 'pick-wrong') return `玩家 ${state.lastTurn + 1} 答错了，正确答案已标出`;
    if (state.lastEvent === 'next') return `轮到玩家 ${state.index % 2 === 0 ? 1 : 2} 答题`;
    if (state.lastEvent === 'reset') return '已重开本局';
    return `玩家 ${duoTurn(state) + 1} 先答题，同屏轮流作答`;
  }

  function feedbackOf(): string {
    if (state.answered && state.lastCorrect === true) {
      return `✓ 玩家 ${state.lastTurn + 1} 答对 +${state.lastPoints} 分`;
    }
    if (state.answered && state.lastCorrect === false) {
      return `✗ 玩家 ${state.lastTurn + 1} 答错 · 正确答案：${state.lastAnswer}`;
    }
    if (state.lastEvent === 'reset') return '已重开本局';
    if (state.lastEvent === 'next') return `轮到玩家 ${state.index % 2 === 0 ? 1 : 2} 作答，1–4 或点击选项`;
    return '双方轮流答题，答对得 100 分，连对还有加成';
  }

  function explainOf(): string {
    if (state.status === 'done') return '本局结束，点击「再来一局」换一批题目';
    if (state.answered) {
      const q = currentDuoQuestion(state);
      return q ? q.explain : '';
    }
    return '每题作答后会给出简短解析';
  }

  function renderOptions(): void {
    const q = currentDuoQuestion(state);
    optionsEl.innerHTML = '';
    if (!q) return;
    q.options.forEach((option, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'qdu-opt';
      btn.dataset.index = String(i);
      btn.dataset.option = option;
      btn.setAttribute('aria-label', `选项 ${i + 1}：${option}`);
      if (state.answered) {
        btn.disabled = true;
        if (i === q.answer) btn.classList.add('is-correct');
        if (i === state.picked && !state.lastCorrect) btn.classList.add('is-wrong');
      } else if (state.status !== 'playing') {
        btn.disabled = true;
      }
      if (state.picked === i && state.answered) btn.classList.add('is-picked');
      const key = document.createElement('span');
      key.className = 'qdu-opt__key';
      key.textContent = String(i + 1);
      key.setAttribute('aria-hidden', 'true');
      const text = document.createElement('span');
      text.className = 'qdu-opt__text';
      text.textContent = option;
      btn.append(key, text);
      optionsEl.appendChild(btn);
    });
  }

  function render(): void {
    const q = currentDuoQuestion(state);
    const activePlayer = state.status === 'playing' ? (state.answered ? state.lastTurn : duoTurn(state)) : -1;
    setText(progressEl, state.status === 'done' ? `${state.rounds}/${state.rounds}` : `${state.index + 1}/${state.rounds}`);
    setText(p1ScoreEl, String(state.scores[0]));
    setText(p2ScoreEl, String(state.scores[1]));
    setText(bestEl, String(best));
    setText(statusEl, statusOf());
    setText(p1BigEl, String(state.scores[0]));
    setText(p2BigEl, String(state.scores[1]));
    setText(p1StreakEl, `连击 ${state.streaks[0]}`);
    setText(p2StreakEl, `连击 ${state.streaks[1]}`);
    playerEls.forEach((el, i) => {
      el.classList.toggle('is-active', activePlayer === i);
      el.classList.toggle('is-winner', state.status === 'done' && (state.winner === 'p1' && i === 0 || state.winner === 'p2' && i === 1));
    });
    setText(deckTagEl, `${DUO_DECK_LABEL[state.deck]} · ${state.rounds} 题`);
    if (state.status === 'done') setText(turnTagEl, '本局结束');
    else if (state.answered) setText(turnTagEl, `玩家 ${state.lastTurn + 1} 已作答`);
    else setText(turnTagEl, `玩家 ${duoTurn(state) + 1} 的回合`);
    setText(qIndexEl, state.status === 'done' ? `共 ${state.rounds} 题` : `第 ${state.index + 1} / ${state.rounds} 题`);
    setText(questionEl, q ? q.q : '本局已结束');
    renderOptions();
    setText(feedbackEl, feedbackOf());
    feedbackEl.classList.toggle('is-good', state.answered && state.lastCorrect === true);
    feedbackEl.classList.toggle('is-bad', state.answered && state.lastCorrect === false);
    setText(explainEl, explainOf());
    nextBtn.hidden = !(state.answered && state.status === 'playing');
    setText(nextBtn, state.index + 1 >= state.rounds ? '查看结果 →' : '下一题 →');

    stageEl.dataset.status = state.status;
    stageEl.dataset.deck = state.deck;
    stageEl.dataset.rounds = String(state.rounds);
    stageEl.dataset.index = String(state.index);
    stageEl.dataset.turn = String(state.status === 'playing' ? (state.answered ? state.lastTurn : duoTurn(state)) : -1);
    stageEl.dataset.answered = state.answered ? '1' : '0';
    stageEl.dataset.picked = String(state.picked);
    stageEl.dataset.scores = `${state.scores[0]},${state.scores[1]}`;
    stageEl.dataset.streaks = `${state.streaks[0]},${state.streaks[1]}`;
    stageEl.dataset.bestStreak = `${state.bestStreak[0]},${state.bestStreak[1]}`;
    stageEl.dataset.correct = `${state.correct[0]},${state.correct[1]}`;
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastPoints = String(state.lastPoints);
    stageEl.dataset.lastCorrect = state.lastCorrect === null ? '' : state.lastCorrect ? '1' : '0';
    stageEl.dataset.lastPicked = state.lastPicked;
    stageEl.dataset.lastAnswer = state.lastAnswer;
    stageEl.dataset.lastTurn = String(state.lastTurn);
    stageEl.dataset.questionId = q ? q.id : '';
    stageEl.dataset.answer = q ? String(q.answer) : '-1';
    stageEl.dataset.winner = state.winner;
    stageEl.dataset.endedReason = state.endedReason;
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
  }

  function finishRound(): void {
    if (roundEnded) return;
    roundEnded = true;
    const topScore = Math.max(state.scores[0], state.scores[1]);
    const isRecord = topScore > best;
    if (isRecord) {
      best = topScore;
      store.save(bestSlot, best);
    }
    setText(modalEyebrow, 'MATCH OVER');
    setText(modalTitle, winnerText());
    setText(
      modalText,
      `${DUO_DECK_LABEL[state.deck]} · ${state.rounds} 题 · 玩家 1 答对 ${state.correct[0]} 题 · 玩家 2 答对 ${state.correct[1]} 题 · 最高连击 ×${Math.max(state.bestStreak[0], state.bestStreak[1])}${isRecord ? ' · 新纪录！' : ''}`,
    );
    setText(modalP1, String(state.scores[0]));
    setText(modalP2, String(state.scores[1]));
    render();
    dialog.open();
    stageEl.dataset.modalOpen = '1';
    if (isRecord && topScore > 0) {
      sfx.play('record');
      hapticCue('record');
    } else {
      sfx.play('win');
    }
  }

  function apply(res: ResultQuizDuo): void {
    state = res.state;
    const turnCard = playerEls[state.lastTurn] ?? playerEls[0];
    if (res.events.includes('done')) {
      // finishRound plays the win / record cue and opens the dialog.
    } else if (res.events.includes('correct')) {
      sfx.play('success');
      hapticCue(state.streaks[state.lastTurn] >= 3 ? 'combo' : 'success');
      if (turnCard) pulseClass(turnCard, 'is-bumped');
    } else if (res.events.includes('wrong')) {
      sfx.play('fail');
      hapticCue('fail');
      if (turnCard) pulseClass(turnCard, 'is-shake');
    } else if (res.events.includes('next')) {
      sfx.play('click');
    } else if (res.events.includes('reset')) {
      sfx.play('click');
    }
    render();
    if (res.events.includes('done') && !roundEnded) finishRound();
  }

  function act(action: ActionQuizDuo): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchQuizDuo(state, action);
    if (!res.events.length) return;
    apply(res);
  }

  function newGame(): void {
    roundEnded = false;
    dialog.close();
    state = createStateQuizDuo(newSeed(), cfg);
    render();
    chrome.toast(`${DUO_DECK_LABEL[state.deck]} · ${state.rounds} 题 · 玩家 1 先答`, 1600);
  }

  function resetRound(): void {
    roundEnded = false;
    dialog.close();
    const res = dispatchQuizDuo(state, { type: 'reset' });
    state = res.state;
    apply(res);
    chrome.toast('已重开本局', 1000);
  }

  optionsEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.qdu-opt');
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
    if (state.status !== 'playing') return;
    if (!state.answered && e.key >= '1' && e.key <= '4') {
      e.preventDefault();
      act({ type: 'pick', index: Number(e.key) - 1 });
    } else if (state.answered && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      act({ type: 'next' });
    }
  });

  newGame();
}