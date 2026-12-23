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
  QUIZ_LANGUAGE_DIFFS,
  QUIZ_LANGUAGE_KIND_LABEL,
  QUIZ_LANGUAGE_LANGS,
  createStateQuizLanguage,
  currentQuestion,
  dispatchQuizLanguage,
  normalizeConfigQuizLanguage,
  quizLanguageSummary,
  spellBuiltText,
  spellTileUsed,
  type ConfigQuizLanguage,
  type QuizLanguageDifficulty,
  type QuizLanguageEvent,
  type QuizLanguageLang,
  type QuizLanguageQuestion,
  type QuizLanguageResult,
  type StateQuizLanguage,
} from '@games/kernel-quiz-language';

export interface GameQuizLanguageOptions {
  lang?: QuizLanguageLang;
  difficulty?: QuizLanguageDifficulty;
}

export interface BootQuizLanguageConfig {
  brand: BrandConfig;
  game?: GameQuizLanguageOptions;
}

interface BestRecord {
  score: number;
  stars: number;
  accuracy: number;
  bestStreak: number;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D'];
const STATUS_DEFAULT = '选择正确释义，连击越高得分越多';

function sanitizeBest(raw: unknown): BestRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<BestRecord>;
  if (typeof o.score !== 'number' || !Number.isFinite(o.score) || o.score <= 0) return null;
  return {
    score: Math.round(o.score),
    stars: typeof o.stars === 'number' && Number.isFinite(o.stars) ? Math.max(0, Math.min(3, Math.floor(o.stars))) : 0,
    accuracy: typeof o.accuracy === 'number' && Number.isFinite(o.accuracy) ? Math.max(0, Math.min(100, Math.round(o.accuracy))) : 0,
    bestStreak: typeof o.bestStreak === 'number' && Number.isFinite(o.bestStreak) ? Math.max(0, Math.floor(o.bestStreak)) : 0,
  };
}

export function bootQuizLanguage({ brand, game }: BootQuizLanguageConfig): void {
  const cfg: ConfigQuizLanguage = normalizeConfigQuizLanguage(game as Partial<Record<string, unknown>> | undefined);
  const langSpec = QUIZ_LANGUAGE_LANGS[cfg.lang];
  const diffSpec = QUIZ_LANGUAGE_DIFFS[cfg.difficulty];

  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `quiz-language:best:${cfg.lang}:${cfg.difficulty}`;
  let best = sanitizeBest(store.load<unknown>(bestSlot, null));

  const stageEl = $('#stage');
  const scoreEl = $('#score');
  const streakEl = $('#streak');
  const heartsEl = $('#hearts');
  const bestEl = $('#best');
  const statusEl = $('#status');
  const progressEl = $('#progress');
  const tagEl = $('#lang-tag');
  const resetBtn = $<HTMLButtonElement>('#btn-reset');
  const kindEl = $('#kind-label');
  const wordEl = $('#prompt-word');
  const speakBtn = $<HTMLButtonElement>('#btn-speak');
  const speakLabel = $('#speak-label');
  const subEl = $('#prompt-sub');
  const optionsEl = $('#options');
  const spellEl = $('#spell');
  const spellAnswerEl = $('#spell-answer');
  const tilesEl = $('#tiles');
  const eraseBtn = $<HTMLButtonElement>('#btn-erase');
  const submitBtn = $<HTMLButtonElement>('#btn-submit');
  const feedbackEl = $('#feedback');
  const nextBtn = $<HTMLButtonElement>('#btn-next');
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

  let state: StateQuizLanguage = createStateQuizLanguage(newSeed(), cfg);
  let roundEnded = false;
  let spokeFor = '';

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  // ---------- speech (optional, local browser speechSynthesis only) ----------

  function speechAvailable(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  }

  function speakCurrent(announceFailure: boolean): void {
    const q = currentQuestion(state);
    if (!speechAvailable()) {
      if (announceFailure) chrome.toast('当前浏览器不支持本地朗读，可看音标与选项作答', 1600);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(q.speech);
      utterance.lang = langSpec.speechLang;
      utterance.rate = cfg.lang === 'ja' ? 0.8 : 0.88;
      utterance.pitch = 1;
      window.speechSynthesis.speak(utterance);
    } catch {
      if (announceFailure) chrome.toast('朗读暂时不可用，可看音标与选项作答', 1500);
    }
  }

  function maybeAutoSpeak(): void {
    if (state.status !== 'playing' || state.phase !== 'asking') return;
    const q = currentQuestion(state);
    if (q.kind !== 'listen') return;
    const key = `${state.seed}:${state.index}`;
    if (spokeFor === key) return;
    spokeFor = key;
    if (speechAvailable()) speakCurrent(false);
  }

  // ---------- status / prompt copy ----------

  function statusOf(): string {
    if (state.status === 'done') {
      const sum = quizLanguageSummary(state);
      if (!sum.cleared) return `生命耗尽，本局答对 ${state.correct}/${state.total} 题`;
      return `本局完成！答对 ${state.correct}/${state.total} 题 · 得分 ${state.score}`;
    }
    if (state.lastEvent === 'correct') {
      const combo = state.streak >= 2 ? ` · 连击 ${state.streak}` : '';
      return `回答正确！+${state.lastPoints} 分${combo}`;
    }
    if (state.lastEvent === 'wrong') return `回答错误，正确答案是 ${currentQuestion(state).answer}`;
    if (state.lastEvent === 'advance') return `第 ${state.index + 1} 题 · ${QUIZ_LANGUAGE_KIND_LABEL[currentQuestion(state).kind]}`;
    if (state.lastEvent === 'tile' || state.lastEvent === 'erase') return `已拼 ${spellBuiltText(state) || '…'} · 按“提交拼写”确认`;
    return STATUS_DEFAULT;
  }

  function feedbackOf(q: QuizLanguageQuestion): string {
    if (state.phase === 'feedback') {
      if (state.lastEvent === 'correct') {
        const combo = state.streak >= 2 ? ` · 连击 ${state.streak}` : '';
        return `✓ 答对了！+${state.lastPoints} 分${combo}`;
      }
      if (state.lastEvent === 'wrong') {
        return `✗ 正确答案：${q.answer}${state.hearts <= 0 ? ' · 生命耗尽' : ''}`;
      }
    }
    if (q.kind === 'spell') return '点字母块拼出单词，再按“提交拼写”';
    return '点选项作答，答错会失去一颗心';
  }

  function promptOf(q: QuizLanguageQuestion): { word: string; lang: string; sub: string; showSpeak: boolean; kind: string } {
    const kind = QUIZ_LANGUAGE_KIND_LABEL[q.kind];
    if (q.kind === 'meaning') {
      return { word: q.term, lang: langSpec.speechLang, sub: `选出「${q.term}」的正确释义${q.reading ? ` · ${q.reading}` : ''}`, showSpeak: true, kind };
    }
    if (q.kind === 'word') {
      return { word: q.meaning, lang: 'zh-CN', sub: '选出与释义对应的外语单词', showSpeak: false, kind };
    }
    if (q.kind === 'listen') {
      const cannot = !speechAvailable();
      return {
        word: '',
        lang: langSpec.speechLang,
        sub: cannot ? `当前环境无法朗读 · 音标提示：${q.reading}` : `听发音，选出正确的单词拼写 · ${q.reading}`,
        showSpeak: true,
        kind,
      };
    }
    return {
      word: q.meaning,
      lang: 'zh-CN',
      sub: `看释义拼出单词 · ${q.term.length} 个字母 · 多余的字母块是干扰项`,
      showSpeak: false,
      kind,
    };
  }

  // ---------- render ----------

  function buildOptionButton(index: number, text: string, q: QuizLanguageQuestion): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'gql-opt';
    btn.dataset.index = String(index);
    const locked = state.phase !== 'asking' || state.status !== 'playing';
    btn.disabled = locked;
    if (state.phase === 'feedback') {
      if (text === q.answer) btn.classList.add('is-correct');
      if (state.selected === index && text !== q.answer) btn.classList.add('is-wrong');
      if (state.selected === index) btn.classList.add('is-picked');
    }
    const key = document.createElement('span');
    key.className = 'gql-opt-key';
    key.textContent = OPTION_KEYS[index] ?? String(index + 1);
    const label = document.createElement('span');
    label.className = 'gql-opt-text';
    label.textContent = text;
    if (q.kind !== 'meaning') label.lang = langSpec.speechLang;
    btn.append(key, label);
    return btn;
  }

  function renderAnswers(q: QuizLanguageQuestion): void {
    optionsEl.innerHTML = '';
    tilesEl.innerHTML = '';
    const isSpell = q.kind === 'spell';
    optionsEl.hidden = isSpell;
    spellEl.hidden = !isSpell;
    if (!isSpell) {
      for (let i = 0; i < q.options.length; i++) {
        optionsEl.appendChild(buildOptionButton(i, q.options[i] as string, q));
      }
      return;
    }
    const built = spellBuiltText(state);
    setText(spellAnswerEl, built || '—');
    spellAnswerEl.classList.toggle('is-filled', built.length > 0);
    spellAnswerEl.classList.toggle('is-good', state.phase === 'feedback' && state.lastEvent === 'correct');
    spellAnswerEl.classList.toggle('is-bad', state.phase === 'feedback' && state.lastEvent === 'wrong');
    for (const tile of q.tiles) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gql-tile';
      btn.dataset.tileId = String(tile.id);
      btn.textContent = tile.ch;
      const used = spellTileUsed(state, tile.id);
      if (used) btn.classList.add('is-used');
      btn.disabled = used || state.phase !== 'asking' || state.status !== 'playing';
      tilesEl.appendChild(btn);
    }
    eraseBtn.disabled = state.phase !== 'asking' || built.length === 0;
    submitBtn.disabled = state.phase !== 'asking' || built.length === 0;
  }

  function render(): void {
    const q = currentQuestion(state);
    const sum = quizLanguageSummary(state);
    const prompt = promptOf(q);

    setText(scoreEl, String(state.score));
    setText(streakEl, String(state.streak));
    setText(heartsEl, '♥'.repeat(state.hearts) + '♡'.repeat(Math.max(0, state.maxHearts - state.hearts)));
    heartsEl.setAttribute('aria-label', `剩余 ${state.hearts} 颗心`);
    setText(bestEl, best ? String(best.score) : '—');
    setText(statusEl, statusOf());
    setText(progressEl, `第 ${Math.min(state.index + 1, state.total)}/${state.total} 题`);
    setText(tagEl, `${langSpec.name} · ${diffSpec.name}`);
    setText(kindEl, prompt.kind);
    setText(wordEl, prompt.word);
    wordEl.lang = prompt.lang;
    wordEl.hidden = prompt.word === '';
    wordEl.classList.toggle('is-long', prompt.word.length > 9);
    wordEl.classList.toggle('is-meaning', q.kind === 'word' || q.kind === 'spell');
    speakBtn.hidden = !prompt.showSpeak;
    setText(speakLabel, q.kind === 'listen' ? '播放发音 / 再听一遍' : '播放发音');
    setText(subEl, prompt.sub);
    renderAnswers(q);
    setText(feedbackEl, feedbackOf(q));
    feedbackEl.classList.toggle('is-good', state.phase === 'feedback' && state.lastEvent === 'correct');
    feedbackEl.classList.toggle('is-bad', state.phase === 'feedback' && state.lastEvent === 'wrong');
    nextBtn.hidden = state.phase !== 'feedback';
    setText(nextBtn, state.hearts <= 0 || state.index + 1 >= state.total ? '查看结果' : '下一题');
    resetBtn.disabled = false;

    stageEl.dataset.status = state.status;
    stageEl.dataset.phase = state.phase;
    stageEl.dataset.lang = state.lang;
    stageEl.dataset.difficulty = state.difficulty;
    stageEl.dataset.index = String(state.index);
    stageEl.dataset.total = String(state.total);
    stageEl.dataset.kind = q.kind;
    stageEl.dataset.hearts = String(state.hearts);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.correct = String(state.correct);
    stageEl.dataset.wrong = String(state.wrong);
    stageEl.dataset.streak = String(state.streak);
    stageEl.dataset.bestStreak = String(state.bestStreak);
    stageEl.dataset.built = spellBuiltText(state);
    stageEl.dataset.selected = state.selected === null ? '' : String(state.selected);
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastCorrect = state.lastCorrect === null ? '' : state.lastCorrect ? '1' : '0';
    stageEl.dataset.lastPoints = String(state.lastPoints);
    stageEl.dataset.accuracy = String(sum.accuracy);
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
  }

  // ---------- round lifecycle ----------

  function finishRound(): void {
    if (roundEnded) return;
    roundEnded = true;
    const sum = quizLanguageSummary(state);
    const record = !best || sum.score > best.score;
    if (record) {
      best = {
        score: sum.score,
        stars: Math.max(best?.stars ?? 0, sum.stars),
        accuracy: sum.accuracy,
        bestStreak: sum.bestStreak,
      };
      store.save(bestSlot, best);
    }
    const cleared = sum.cleared;
    setText(modalEyebrow, cleared ? (record ? 'NEW RECORD' : 'LANGUAGE COMPLETE') : 'OUT OF HEARTS');
    setText(modalTitle, cleared ? (sum.stars === 3 ? '三星通关！' : '闯关完成！') : '生命耗尽，再接再厉');
    const starText = `${'★'.repeat(sum.stars)}${'☆'.repeat(Math.max(0, 3 - sum.stars))}`;
    setText(
      modalText,
      cleared
        ? `${langSpec.name} · ${diffSpec.name} · 答对 ${sum.correct}/${sum.total} 题 · 正确率 ${sum.accuracy}% · 最高连击 ${sum.bestStreak} · ${starText}${record ? ' · 新纪录！' : ''}`
        : `${langSpec.name} · ${diffSpec.name} · 答对 ${sum.correct}/${sum.total} 题 · 正确率 ${sum.accuracy}% · 最高连击 ${sum.bestStreak}`,
    );
    setText(modalScore, String(sum.score));
    setText(modalBest, best ? String(best.score) : '—');
    render();
    dialog.open();
    stageEl.dataset.modalOpen = '1';
    if (cleared && record) {
      sfx.play('record');
      hapticCue('record');
    } else if (cleared) {
      sfx.play('win');
      hapticCue('success');
    } else {
      sfx.play('over');
      hapticCue('fail');
    }
  }

  function apply(res: QuizLanguageResult): void {
    const prevEvent = res.events[res.events.length - 1] as QuizLanguageEvent | undefined;
    state = res.state;
    if (prevEvent === 'correct') {
      sfx.play('success');
      hapticCue(state.streak >= 3 ? 'combo' : 'success');
      pulseClass(scoreEl, 'is-bumped');
    } else if (prevEvent === 'wrong') {
      sfx.play('fail');
      hapticCue('fail');
      pulseClass(heartsEl, 'is-bumped');
    } else if (prevEvent === 'tile') {
      sfx.play('tap');
    } else if (prevEvent === 'erase') {
      sfx.play('click');
    } else if (prevEvent === 'advance') {
      sfx.play('click');
    } else if (prevEvent === 'invalid') {
      sfx.play('warn');
    }
    render();
    if (prevEvent === 'advance') maybeAutoSpeak();
    if (prevEvent === 'done' && !roundEnded) finishRound();
  }

  function choose(index: number): void {
    if (dialog.isOpen || state.status !== 'playing' || state.phase !== 'asking') return;
    const q = currentQuestion(state);
    if (q.kind === 'spell') return;
    if (!Number.isInteger(index) || index < 0 || index >= q.options.length) return;
    sfx.unlock();
    apply(dispatchQuizLanguage(state, { type: 'choose', index }));
  }

  function takeTile(tileId: number): void {
    if (dialog.isOpen || state.status !== 'playing' || state.phase !== 'asking') return;
    const q = currentQuestion(state);
    if (q.kind !== 'spell' || spellTileUsed(state, tileId)) return;
    sfx.unlock();
    apply(dispatchQuizLanguage(state, { type: 'take-tile', tileId }));
  }

  function erase(): void {
    if (dialog.isOpen || state.status !== 'playing' || state.phase !== 'asking') return;
    if (currentQuestion(state).kind !== 'spell') return;
    sfx.unlock();
    apply(dispatchQuizLanguage(state, { type: 'erase' }));
  }

  function submitSpell(): void {
    if (dialog.isOpen || state.status !== 'playing' || state.phase !== 'asking') return;
    const q = currentQuestion(state);
    if (q.kind !== 'spell') return;
    sfx.unlock();
    if (!spellBuiltText(state)) {
      sfx.play('warn');
      pulseClass(spellAnswerEl, 'is-shake');
      chrome.toast('先点字母块拼出单词再提交', 1200);
      return;
    }
    apply(dispatchQuizLanguage(state, { type: 'submit-spell' }));
  }

  function advance(): void {
    if (dialog.isOpen || state.status !== 'playing' || state.phase !== 'feedback') return;
    sfx.unlock();
    apply(dispatchQuizLanguage(state, { type: 'advance' }));
  }

  function newGame(): void {
    roundEnded = false;
    spokeFor = '';
    dialog.close();
    state = createStateQuizLanguage(newSeed(), cfg);
    state.lastEvent = '';
    render();
    maybeAutoSpeak();
    chrome.toast(`${langSpec.name} · ${diffSpec.name} · ${diffSpec.hint}`, 1700);
  }

  function resetRound(): void {
    sfx.play('click');
    newGame();
  }

  // ---------- events ----------

  optionsEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.gql-opt');
    if (!btn || btn.disabled) return;
    choose(Number(btn.dataset.index));
  });
  tilesEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.gql-tile');
    if (!btn || btn.disabled) return;
    takeTile(Number(btn.dataset.tileId));
  });
  eraseBtn.addEventListener('click', erase);
  submitBtn.addEventListener('click', submitSpell);
  nextBtn.addEventListener('click', advance);
  speakBtn.addEventListener('click', () => {
    sfx.unlock();
    sfx.play('click');
    speakCurrent(true);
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
    if (dialog.isOpen) return;
    const q = currentQuestion(state);
    const isSpellAsking = q.kind === 'spell' && state.phase === 'asking' && state.status === 'playing';

    if ((e.key === 'r' || e.key === 'R') && !isSpellAsking) {
      if (!e.repeat) newGame();
      return;
    }
    if (e.key === 'Escape') {
      if (state.phase === 'feedback') advance();
      else newGame();
      return;
    }
    if (state.phase === 'feedback') {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        advance();
      }
      return;
    }
    if (state.phase !== 'asking' || state.status !== 'playing') return;
    if (q.kind === 'spell') {
      if (e.key === 'Backspace') {
        e.preventDefault();
        erase();
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        submitSpell();
        return;
      }
      if (/^[a-zA-Z]$/.test(e.key)) {
        const ch = e.key.toLowerCase();
        const tile = q.tiles.find((t) => !spellTileUsed(state, t.id) && t.ch.toLowerCase() === ch);
        if (tile) {
          e.preventDefault();
          takeTile(tile.id);
        }
      }
      return;
    }
    if (/^[1-4]$/.test(e.key)) {
      e.preventDefault();
      choose(Number(e.key) - 1);
    } else if (/^[a-dA-D]$/.test(e.key)) {
      e.preventDefault();
      choose(e.key.toUpperCase().charCodeAt(0) - 65);
    } else if (e.key === ' ' || e.key === 's' || e.key === 'S') {
      e.preventDefault();
      speakCurrent(true);
    }
  });

  newGame();
}