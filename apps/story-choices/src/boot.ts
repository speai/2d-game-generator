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
  createStateStoryChoices,
  dispatchStoryChoices,
  normalizeConfigStoryChoices,
  storyChoicesAvailable,
  storyChoicesEnding,
  storyChoicesEndingCount,
  storyChoicesNode,
  storyChoicesScript,
  storyChoicesTraits,
  type ConfigStoryChoices,
  type StateStoryChoices,
  type StoryChoicesGuide,
  type StoryChoicesStory,
} from '@games/kernel-story-choices';

export interface GameStoryChoicesOptions {
  story?: StoryChoicesStory;
  guide?: StoryChoicesGuide;
}

export interface BootStoryChoicesConfig {
  brand: BrandConfig;
  game?: GameStoryChoicesOptions;
}

export function bootStoryChoices({ brand, game }: BootStoryChoicesConfig): void {
  const cfg: ConfigStoryChoices = normalizeConfigStoryChoices(game);
  const script = storyChoicesScript(cfg);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const slot = `story-choices:endings:${cfg.story}`;
  const validEndings = Object.keys(script.endings);
  const loaded = store.load<unknown>(slot, []);
  let unlocked: string[] = Array.isArray(loaded) ? loaded.filter((id): id is string => typeof id === 'string' && validEndings.includes(id)) : [];
  unlocked = [...new Set(unlocked)];

  // Chapters can have sub-locations (e.g. 「第二章 · 控制台」与「第二章 · 灯室」), so progress
  // counts the distinct 「第N章」 groups rather than raw chapter strings.
  const chapterKey = (chapter?: string): string => (chapter ?? '尾声').split('·')[0]!.trim();
  const chapters: string[] = [];
  for (const node of Object.values(script.nodes)) {
    if (!node.chapter) continue;
    const key = chapterKey(node.chapter);
    if (!chapters.includes(key)) chapters.push(key);
  }

  const cardEl = $('#story-card');
  const chapterTagEl = $('#story-chapter');
  const titleEl = $('#story-title');
  const linesEl = $('#story-lines');
  const choicesEl = $('#story-choices');
  const statusEl = $('#story-status');
  const statChapterEl = $('#chapter');
  const statInsightEl = $('#st-insight');
  const statWarmthEl = $('#st-warmth');
  const statCourageEl = $('#st-courage');
  const statEndingsEl = $('#endings');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalInsight = $('#modal-insight');
  const modalWarmth = $('#modal-warmth');
  const modalCourage = $('#modal-courage');
  const modalEndings = $('#modal-endings');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');
  const originBtn = $<HTMLButtonElement>('#btn-origin');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateStoryChoices = createStateStoryChoices(newSeed(), cfg);
  let endingTimer: number | undefined;
  let endingToken = 0;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function chapterProgress(): number {
    let max = 1;
    for (const id of state.narrative.visited) {
      const ch = script.nodes[id]?.chapter;
      if (!ch) continue;
      const idx = chapters.indexOf(chapterKey(ch));
      if (idx >= 0) max = Math.max(max, idx + 1);
    }
    return max;
  }

  function updateHud(): void {
    const traits = storyChoicesTraits(state.narrative);
    setText(statChapterEl, `${chapterProgress()}/${chapters.length}`);
    setText(statInsightEl, String(traits.insight));
    setText(statWarmthEl, String(traits.warmth));
    setText(statCourageEl, String(traits.courage));
    setText(statEndingsEl, `${unlocked.length}/${storyChoicesEndingCount(cfg)}`);
  }

  function renderNode(animate: boolean): void {
    const node = storyChoicesNode(cfg, state.narrative);
    setText(chapterTagEl, node.chapter ?? '尾声');
    setText(titleEl, script.title);

    linesEl.replaceChildren();
    for (const line of node.lines) {
      const p = document.createElement('p');
      p.className = 'story-line';
      p.textContent = line.text;
      linesEl.append(p);
    }

    choicesEl.replaceChildren();
    if (!state.narrative.endingId) {
      const choices = storyChoicesAvailable(cfg, state.narrative);
      for (const choice of choices) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'story-choice';
        btn.dataset.choice = choice.id;
        const label = document.createElement('span');
        label.className = 'story-choice__label';
        label.textContent = choice.label;
        btn.append(label);
        if (cfg.guide === 'on' && choice.hint) {
          const hint = document.createElement('span');
          hint.className = 'story-choice__hint';
          hint.textContent = choice.hint;
          btn.append(hint);
        }
        btn.addEventListener('click', () => onChoose(choice.id));
        choicesEl.append(btn);
      }
    }

    if (animate) {
      cardEl.classList.remove('is-enter');
      void cardEl.offsetWidth;
      pulseClass(cardEl, 'is-enter');
    }
    updateHud();
  }

  function showEnding(ending: NonNullable<ReturnType<typeof storyChoicesEnding>>, isNew: boolean): void {
    const traits = storyChoicesTraits(state.narrative);
    setText(modalEyebrow, `ENDING · ${ending.rank}`);
    setText(modalTitle, ending.title);
    setText(modalText, `${ending.summary}${isNew ? ' · 新结局！' : ''}`);
    setText(modalInsight, String(traits.insight));
    setText(modalWarmth, String(traits.warmth));
    setText(modalCourage, String(traits.courage));
    setText(modalEndings, `${unlocked.length}/${storyChoicesEndingCount(cfg)}`);
    dialog.open();
    sfx.play(ending.rank === 'S' ? 'record' : 'success');
    hapticCue(ending.rank === 'S' ? 'combo' : 'success');
  }

  function onChoose(choiceId: string): void {
    if (dialog.isOpen) return;
    sfx.unlock();
    const res = dispatchStoryChoices(state, { type: 'choose', choiceId });
    if (res.state === state) return;
    state = res.state;
    sfx.play('flip');
    hapticCue('tap');

    const node = storyChoicesNode(cfg, state.narrative);
    renderNode(true);
    const ending = storyChoicesEnding(cfg, state.narrative);
    if (ending) {
      const isNew = !unlocked.includes(ending.id);
      if (isNew) {
        unlocked = [...unlocked, ending.id];
        store.save(slot, unlocked);
        updateHud();
      }
      setText(statusEl, `达成结局 · ${ending.title}`);
      endingToken += 1;
      const token = endingToken;
      if (endingTimer !== undefined) window.clearTimeout(endingTimer);
      endingTimer = window.setTimeout(() => {
        endingTimer = undefined;
        if (token !== endingToken) return;
        showEnding(ending, isNew);
      }, 680);
      return;
    }
    setText(statusEl, node.chapter ?? script.title);
  }

  function newGame(): void {
    endingToken += 1;
    if (endingTimer !== undefined) {
      window.clearTimeout(endingTimer);
      endingTimer = undefined;
    }
    dialog.close();
    state = createStateStoryChoices(newSeed(), cfg);
    renderNode(true);
    setText(statusEl, cfg.guide === 'on' ? '雨夜开始了…' : '沉浸阅读中…');
    chrome.toast(`${script.title} · ${cfg.guide === 'on' ? '显示选项提示' : '沉浸无提示'}`, 1600);
  }

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  originBtn.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('keydown', (e) => {
    if (dialog.isOpen || state.narrative.endingId) return;
    const idx = ['1', '2', '3', '4'].indexOf(e.key);
    if (idx < 0) return;
    const btn = choicesEl.querySelectorAll<HTMLButtonElement>('.story-choice')[idx];
    if (btn) {
      e.preventDefault();
      btn.click();
    }
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  renderNode(false);
  setText(statusEl, cfg.guide === 'on' ? '雨夜开始了…' : '沉浸阅读中…');
  chrome.toast(`${script.title} · ${cfg.guide === 'on' ? '显示选项提示' : '沉浸无提示'}`, 1800);
}