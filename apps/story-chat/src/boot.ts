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
  createStateStoryChat,
  dispatchStoryChat,
  normalizeConfigStoryChat,
  storyChatCase,
  storyChatClueTotal,
  storyChatClues,
  storyChatEnding,
  storyChatNode,
  storyChatReplies,
  storyChatTurns,
  type ConfigStoryChat,
  type StateStoryChat,
  type StoryChatCase,
  type StoryChatHints,
} from '@games/kernel-story-chat';

export interface GameStoryChatOptions {
  case?: StoryChatCase;
  hints?: StoryChatHints;
}

export interface BootStoryChatConfig {
  brand: BrandConfig;
  game?: GameStoryChatOptions;
}

export function bootStoryChat({ brand, game }: BootStoryChatConfig): void {
  const cfg: ConfigStoryChat = normalizeConfigStoryChat(game);
  const caseDef = storyChatCase(cfg);
  const script = caseDef.script;
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const slot = `story-chat:endings:${cfg.case}`;
  const validEndings = Object.keys(script.endings);
  const loaded = store.load<unknown>(slot, []);
  let unlocked: string[] = Array.isArray(loaded) ? loaded.filter((id): id is string => typeof id === 'string' && validEndings.includes(id)) : [];
  unlocked = [...new Set(unlocked)];
  const endingTotal = validEndings.length;

  const messagesEl = $('#messages');
  const repliesEl = $('#replies');
  const clueListEl = $('#clue-list');
  const statusEl = $('#chat-status');
  const statCluesEl = $('#st-clues');
  const statTurnsEl = $('#st-turns');
  const statEndingsEl = $('#endings');
  const nameEl = $('#chat-name');
  const roleEl = $('#chat-role');
  const avatarEl = $('#chat-avatar');
  const caseEl = $('#chat-case');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalClues = $('#modal-clues');
  const modalTurns = $('#modal-turns');
  const modalEndings = $('#modal-endings');
  const modalRestart = $<HTMLButtonElement>('#modal-restart');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateStoryChat = createStateStoryChat(newSeed(), cfg);
  let endingTimer: number | undefined;
  let endingToken = 0;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function updateHud(): void {
    setText(statCluesEl, `${storyChatClues(cfg, state.narrative).length}/${storyChatClueTotal(cfg)}`);
    setText(statTurnsEl, String(storyChatTurns(state.narrative)));
    setText(statEndingsEl, `${unlocked.length}/${endingTotal}`);
  }

  function appendLine(line: { text: string; kind?: string }): void {
    const div = document.createElement('div');
    div.className = line.kind === 'system' ? 'msg msg--system' : 'msg msg--them';
    div.textContent = line.text;
    messagesEl.append(div);
  }

  function appendMe(text: string): void {
    const div = document.createElement('div');
    div.className = 'msg msg--me';
    div.textContent = text;
    messagesEl.append(div);
  }

  function renderClues(pulseLast = false): void {
    const clues = storyChatClues(cfg, state.narrative);
    clueListEl.replaceChildren();
    if (clues.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'clue clue--empty';
      empty.textContent = '尚未发现线索';
      clueListEl.append(empty);
      return;
    }
    for (const clue of clues) {
      const chip = document.createElement('span');
      chip.className = 'clue';
      chip.textContent = clue.label;
      clueListEl.append(chip);
    }
    if (pulseLast) {
      const last = clueListEl.lastElementChild;
      if (last instanceof HTMLElement) pulseClass(last, 'is-new');
    }
  }

  function renderReplies(): void {
    repliesEl.replaceChildren();
    if (state.narrative.endingId) return;
    const replies = storyChatReplies(cfg, state.narrative);
    for (const reply of replies) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'reply';
      btn.dataset.choice = reply.id;
      const label = document.createElement('span');
      label.className = 'reply__label';
      label.textContent = reply.label;
      btn.append(label);
      if (cfg.hints === 'on' && reply.hint) {
        const hint = document.createElement('span');
        hint.className = 'reply__hint';
        hint.textContent = reply.hint;
        btn.append(hint);
      }
      btn.addEventListener('click', () => onReply(reply.id));
      repliesEl.append(btn);
    }
  }

  function showEnding(ending: NonNullable<ReturnType<typeof storyChatEnding>>, isNew: boolean): void {
    setText(modalEyebrow, `CASE CLOSED · ${ending.rank}`);
    setText(modalTitle, ending.title);
    setText(modalText, `${ending.summary}${isNew ? ' · 新结局！' : ''}`);
    setText(modalClues, `${storyChatClues(cfg, state.narrative).length}/${storyChatClueTotal(cfg)}`);
    setText(modalTurns, String(storyChatTurns(state.narrative)));
    setText(modalEndings, `${unlocked.length}/${endingTotal}`);
    dialog.open();
    sfx.play(ending.rank === 'S' ? 'record' : 'success');
    hapticCue(ending.rank === 'S' ? 'combo' : 'success');
  }

  function onReply(choiceId: string): void {
    if (dialog.isOpen) return;
    sfx.unlock();
    const previousClues = new Set(storyChatClues(cfg, state.narrative).map((c) => c.label));
    const picked = storyChatReplies(cfg, state.narrative).find((r) => r.id === choiceId);
    const res = dispatchStoryChat(state, { type: 'reply', choiceId });
    if (res.state === state) return;
    state = res.state;

    if (picked) appendMe(picked.label);
    const node = storyChatNode(cfg, state.narrative);
    for (const line of node.lines) appendLine(line);

    const clues = storyChatClues(cfg, state.narrative);
    const gained = clues.find((c) => !previousClues.has(c.label));
    renderClues(Boolean(gained));
    updateHud();
    renderReplies();
    messagesEl.scrollTop = messagesEl.scrollHeight;

    if (gained) {
      sfx.play('match');
      hapticCue('tap');
      setText(statusEl, `获得线索 · ${gained.label}`);
      chrome.toast(`获得线索：${gained.label}`, 1500);
      if (clues.length === storyChatClueTotal(cfg)) pulseClass(statCluesEl, 'is-bumped');
    } else {
      sfx.play('tick');
      hapticCue('tap');
      setText(statusEl, node.id === 'accuse' ? '选择你的最终判断' : '选择你的回复…');
    }

    const ending = storyChatEnding(cfg, state.narrative);
    if (ending) {
      const isNew = !unlocked.includes(ending.id);
      if (isNew) {
        unlocked = [...unlocked, ending.id];
        store.save(slot, unlocked);
        updateHud();
      }
      setText(statusEl, `结案 · ${ending.title}`);
      endingToken += 1;
      const token = endingToken;
      if (endingTimer !== undefined) window.clearTimeout(endingTimer);
      endingTimer = window.setTimeout(() => {
        endingTimer = undefined;
        if (token !== endingToken) return;
        showEnding(ending, isNew);
      }, 680);
    }
  }

  function newGame(): void {
    endingToken += 1;
    if (endingTimer !== undefined) {
      window.clearTimeout(endingTimer);
      endingTimer = undefined;
    }
    dialog.close();
    state = createStateStoryChat(newSeed(), cfg);
    messagesEl.replaceChildren();
    for (const line of storyChatNode(cfg, state.narrative).lines) appendLine(line);
    renderClues();
    renderReplies();
    updateHud();
    messagesEl.scrollTop = 0;
    setText(statusEl, cfg.hints === 'on' ? '选择你的回复…' : '无提示模式 · 选择你的回复…');
    chrome.toast(`${caseDef.title} · ${cfg.hints === 'on' ? '显示线索提示' : '无提示模式'}`, 1600);
  }

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('keydown', (e) => {
    if (dialog.isOpen || state.narrative.endingId) return;
    const idx = ['1', '2', '3', '4'].indexOf(e.key);
    if (idx < 0) return;
    const btn = repliesEl.querySelectorAll<HTMLButtonElement>('.reply')[idx];
    if (btn) {
      e.preventDefault();
      btn.click();
    }
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  setText(nameEl, caseDef.contact);
  setText(roleEl, caseDef.role);
  setText(avatarEl, Array.from(caseDef.contact)[0] ?? '?');
  setText(caseEl, caseDef.title);
  for (const line of storyChatNode(cfg, state.narrative).lines) appendLine(line);
  renderClues();
  renderReplies();
  updateHud();
  setText(statusEl, cfg.hints === 'on' ? '选择你的回复…' : '无提示模式 · 选择你的回复…');
  chrome.toast(`${caseDef.title} · ${cfg.hints === 'on' ? '显示线索提示' : '无提示模式'}`, 1800);
}