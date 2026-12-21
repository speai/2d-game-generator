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
import {
  HANZI_DECK_LABEL,
  HANZI_DIFFICULTY_LABEL,
  createStateQuizHanzi,
  currentHanziRound,
  dispatchQuizHanzi,
  hanziAnswerText,
  normalizeConfigQuizHanzi,
  type ActionQuizHanzi,
  type HanziDeck,
  type HanziDifficulty,
  type HanziRound,
  type ResultQuizHanzi,
  type StateQuizHanzi,
} from '@games/kernel-quiz-hanzi';

export interface GameQuizHanziOptions {
  deck?: HanziDeck;
  difficulty?: HanziDifficulty;
}

export interface BootQuizHanziConfig {
  brand: BrandConfig;
  game?: GameQuizHanziOptions;
}

const STATUS_DEFAULT_SPOT = '找出字阵中与众不同的那个字';
const STATUS_DEFAULT_BUILD = '选出能和偏旁组成新字的部件';

export function bootQuizHanzi({ brand, game }: BootQuizHanziConfig): void {
  const cfg = normalizeConfigQuizHanzi(game as Partial<Record<string, unknown>> | undefined);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `quiz-hanzi:best:${cfg.deck}:${cfg.difficulty}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const progressEl = $('#progress');
  const scoreEl = $('#score');
  const streakEl = $('#streak');
  const bestEl = $('#best');
  const statusEl = $('#status');
  const roundCountEl = $('#round-count');
  const kindTagEl = $('#kind-tag');
  const promptTitleEl = $('#prompt-title');
  const promptSubEl = $('#prompt-sub');
  const spotBoardEl = $('#spot-board');
  const buildOptionsEl = $('#build-options');
  const hintBtn = $<HTMLButtonElement>('#btn-hint');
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

  let state: StateQuizHanzi = createStateQuizHanzi(newSeed(), cfg);
  let roundEnded = false;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function statusOf(): string {
    if (state.status === 'done') return `闯关完成！答对 ${state.correct}/${state.total} 轮 · 得分 ${state.score}`;
    if (state.lastEvent === 'reset') return '已重开本局';
    if (state.lastEvent === 'correct') {
      const combo = state.streak >= 2 ? ` · 连击 ${state.streak}` : '';
      return `答对了！+${state.lastPoints} 分${combo}`;
    }
    if (state.lastEvent === 'wrong') return '不对，这个选项已排除，再选一个';
    if (state.lastEvent === 'hint') return `已排除 ${state.excluded.length} 个错误选项`;
    const round = currentHanziRound(state);
    return round?.kind === 'build' ? STATUS_DEFAULT_BUILD : STATUS_DEFAULT_SPOT;
  }

  function feedbackOf(): string {
    if (state.status === 'done') return '8 轮全部完成，漂亮！';
    if (state.lastEvent === 'correct') {
      const combo = state.streak >= 2 ? ` · 连击 ×${comboMultiplier(state.streak, { step: 0.1, cap: 2 })}` : '';
      return `✓ ${state.lastPicked} · +${state.lastPoints} 分${combo}`;
    }
    if (state.lastEvent === 'wrong') return `✗ 点到了「${state.lastPicked}」 · 已排除，再选`;
    if (state.lastEvent === 'hint') return `已排除 ${state.excluded.length} 个错误选项`;
    if (state.lastEvent === 'reset') return '已重开本局';
    const round = currentHanziRound(state);
    if (round?.kind === 'build') return '看偏旁和释义，选出能拼成新字的部件';
    return '仔细看清每一笔，找出不一样的那个字';
  }

  function renderPrompt(round: HanziRound | null): void {
    if (!round) {
      setText(promptTitleEl, '本轮 8 题已全部完成');
      setText(promptSubEl, '点“再来一局”重新挑战');
      return;
    }
    if (round.kind === 'spot') {
      setText(promptTitleEl, '找出字阵中唯一不同的字');
      setText(promptSubEl, `除一个外，其余格子里都是「${round.base}」`);
    } else {
      setText(promptTitleEl, `偏旁「${round.radical}」加哪个部件，能组成表示“${round.meaning}”的字？`);
      setText(promptSubEl, '选出正确的部件，和偏旁拼成新字');
    }
  }

  function renderSpot(round: Extract<HanziRound, { kind: 'spot' }>, excluded: Set<number>): void {
    spotBoardEl.style.setProperty('--cols', String(round.cols));
    spotBoardEl.style.setProperty('--rows', String(round.rows));
    spotBoardEl.hidden = false;
    spotBoardEl.innerHTML = '';
    const total = round.rows * round.cols;
    for (let i = 0; i < total; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hz-cell';
      btn.dataset.index = String(i);
      btn.dataset.kind = 'spot';
      btn.textContent = i === round.oddIndex ? round.odd : round.base;
      btn.setAttribute('aria-label', `第 ${i + 1} 格`);
      const isExcluded = excluded.has(i);
      if (isExcluded) btn.classList.add('is-excluded');
      btn.disabled = isExcluded || state.status !== 'playing';
      spotBoardEl.appendChild(btn);
    }
  }

  function renderBuild(round: Extract<HanziRound, { kind: 'build' }>, excluded: Set<number>): void {
    buildOptionsEl.hidden = false;
    buildOptionsEl.innerHTML = '';
    round.options.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hz-opt';
      btn.dataset.index = String(i);
      btn.dataset.kind = 'build';
      btn.textContent = opt;
      btn.setAttribute('aria-label', `选项 ${i + 1}：${opt}`);
      const isExcluded = excluded.has(i);
      if (isExcluded) btn.classList.add('is-excluded');
      btn.disabled = isExcluded || state.status !== 'playing';
      buildOptionsEl.appendChild(btn);
    });
  }

  function render(): void {
    const round = currentHanziRound(state);
    const excluded = new Set(state.excluded);
    setText(progressEl, `${Math.min(state.roundIndex + 1, state.total)}/${state.total}`);
    setText(scoreEl, String(state.score));
    setText(streakEl, String(state.streak));
    setText(bestEl, String(best));
    setText(statusEl, statusOf());
    setText(roundCountEl, `第 ${Math.min(state.roundIndex + 1, state.total)}/${state.total} 轮`);
    setText(kindTagEl, `${HANZI_DECK_LABEL[state.deck]} · ${HANZI_DIFFICULTY_LABEL[state.difficulty]}`);
    renderPrompt(round);
    spotBoardEl.hidden = true;
    buildOptionsEl.hidden = true;
    if (round?.kind === 'spot') renderSpot(round, excluded);
    else if (round?.kind === 'build') renderBuild(round, excluded);
    const playing = state.status === 'playing';
    hintBtn.disabled = !playing;
    setText(feedbackEl, feedbackOf());
    feedbackEl.classList.toggle('is-good', state.lastEvent === 'correct');
    feedbackEl.classList.toggle('is-bad', state.lastEvent === 'wrong');

    const answerIndex = round ? (round.kind === 'spot' ? round.oddIndex : round.answerIndex) : '';
    stageEl.dataset.status = state.status;
    stageEl.dataset.deck = state.deck;
    stageEl.dataset.difficulty = state.difficulty;
    stageEl.dataset.roundIndex = String(state.roundIndex);
    stageEl.dataset.total = String(state.total);
    stageEl.dataset.roundKind = round ? round.kind : '';
    stageEl.dataset.answerIndex = String(answerIndex);
    stageEl.dataset.answer = round ? hanziAnswerText(round) : '';
    stageEl.dataset.excluded = state.excluded.join(',');
    stageEl.dataset.rounds = String(state.rounds.length);
    stageEl.dataset.base = round?.kind === 'spot' ? round.base : '';
    stageEl.dataset.odd = round?.kind === 'spot' ? round.odd : '';
    stageEl.dataset.radical = round?.kind === 'build' ? round.radical : '';
    stageEl.dataset.radicalChar = round?.kind === 'build' ? round.char : '';
    stageEl.dataset.options = round?.kind === 'build' ? round.options.join('|') : '';
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.streak = String(state.streak);
    stageEl.dataset.bestStreak = String(state.bestStreak);
    stageEl.dataset.correct = String(state.correct);
    stageEl.dataset.misses = String(state.misses);
    stageEl.dataset.hints = String(state.hints);
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastPicked = state.lastPicked;
    stageEl.dataset.lastCorrect = state.lastCorrect === null ? '' : state.lastCorrect ? '1' : '0';
    stageEl.dataset.lastAnswer = state.lastAnswer;
    stageEl.dataset.lastPoints = String(state.lastPoints);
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
    setText(modalEyebrow, 'HANZI COMPLETE');
    setText(modalTitle, isRecord ? '闯关完成，新纪录！' : state.misses === 0 ? '全部答对，漂亮！' : '闯关完成！');
    setText(
      modalText,
      `${HANZI_DECK_LABEL[state.deck]} · ${HANZI_DIFFICULTY_LABEL[state.difficulty]} · 答对 ${state.correct}/${state.total} 轮 · 最高连击 ×${state.bestStreak} · 提示 ${state.hints} 次 · 失误 ${state.misses} 次 · 得分 ${state.score}${isRecord ? ' · 新纪录！' : ''}`,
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

  function apply(res: ResultQuizHanzi): void {
    state = res.state;
    const ev = res.events;
    if (ev.includes('correct')) {
      sfx.play('success');
      hapticCue(state.streak >= 3 ? 'combo' : 'success');
      pulseClass(scoreEl, 'is-bumped');
    } else if (ev.includes('wrong')) {
      sfx.play('fail');
      hapticCue('fail');
      pulseClass(stageEl, 'is-shake');
    } else if (ev.includes('hint')) {
      sfx.play('tap');
      hapticCue('tap');
    }
    render();
    if (ev.includes('done') && !roundEnded) finishRound();
  }

  function act(action: ActionQuizHanzi): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchQuizHanzi(state, action);
    if (!res.events.length) return;
    apply(res);
  }

  function newGame(): void {
    roundEnded = false;
    dialog.close();
    state = createStateQuizHanzi(newSeed(), cfg);
    render();
    chrome.toast(`${HANZI_DECK_LABEL[state.deck]} · ${HANZI_DIFFICULTY_LABEL[state.difficulty]} · 8 轮`, 1500);
  }

  function resetRound(): void {
    roundEnded = false;
    dialog.close();
    state = dispatchQuizHanzi(state, { type: 'reset' }).state;
    render();
    sfx.play('click');
    chrome.toast('已重开本局', 1000);
  }

  const handleChoice = (e: Event): void => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.hz-cell, .hz-opt');
    if (!btn || btn.disabled) return;
    act({ type: 'pick', index: Number(btn.dataset.index) });
  };
  spotBoardEl.addEventListener('click', handleChoice);
  buildOptionsEl.addEventListener('click', handleChoice);
  hintBtn.addEventListener('click', () => act({ type: 'hint' }));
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
    } else if (e.key >= '1' && e.key <= '4') {
      const round = currentHanziRound(state);
      if (round?.kind === 'build') {
        const idx = Number(e.key) - 1;
        if (!state.excluded.includes(idx)) {
          e.preventDefault();
          act({ type: 'pick', index: idx });
        }
      }
    }
  });

  newGame();
}