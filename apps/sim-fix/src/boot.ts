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
  FIX_DIFFICULTIES,
  FIX_SCENES,
  FIX_TOOLS,
  FIX_WRONG_PENALTY_MS,
  FIX_WRONG_POINTS,
  createStateFix,
  dispatchFix,
  fixHoldRatio,
  fixRemainingSpots,
  fixToolLabel,
  normalizeConfigFix,
  tickFix,
  type ConfigFix,
  type FixDifficulty,
  type FixEvent,
  type FixScene,
  type FixTool,
  type StateFix,
} from '@games/kernel-fix';

export interface GameFixOptions {
  scene?: FixScene;
  difficulty?: FixDifficulty;
}

export interface BootFixConfig {
  brand: BrandConfig;
  game?: GameFixOptions;
}

const RESULT_PAUSE_MS = 420;

const TOOL_ICONS: Record<FixTool, string> = {
  cloth:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 8.5l10.6-4 4.4 10.6-10.6 4.4z"/><path d="M8.6 11.8l6-2.3M10.4 15.4l6-2.3"/></svg>',
  screwdriver:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19l6.8-6.8"/><path d="M10.8 11.2L18 4l2 2-7.2 7.2z"/><path d="M4 20l2.2-2.2"/></svg>',
  wrench:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.6 5.2a4.6 4.6 0 0 0-4 6.8L4.7 17.9 6.1 19.3l5.9-5.9a4.6 4.6 0 0 0 6.8-4l-2.5 1.5-2.1-2.1 1.4-2.5a4.6 4.6 0 0 0-1-1.1z"/></svg>',
};

const SCENE_ART: Record<FixScene, string> = {
  sink: `<svg viewBox="0 0 300 300" preserveAspectRatio="xMidYMid slice">
    <rect x="0" y="0" width="300" height="176" class="a-wall"/>
    <path d="M0 40h300M0 80h300M0 120h300M0 160h300M50 0v176M100 0v176M150 0v176M200 0v176M250 0v176" class="a-line" stroke-width="2"/>
    <rect x="0" y="176" width="300" height="124" class="a-cab"/>
    <rect x="0" y="168" width="300" height="16" rx="5" class="a-top"/>
    <ellipse cx="150" cy="160" rx="94" ry="24" class="a-basin"/>
    <ellipse cx="150" cy="157" rx="72" ry="15" class="a-basin-in"/>
    <g class="a-metal" fill="none" stroke-width="10" stroke-linecap="round">
      <path d="M150 164V88"/>
      <path d="M150 88c2-30 54-34 60-6"/>
      <path d="M210 82v24"/>
    </g>
    <rect x="26" y="206" width="116" height="76" rx="9" class="a-door"/>
    <rect x="158" y="206" width="116" height="76" rx="9" class="a-door"/>
    <circle cx="124" cy="244" r="5" class="a-knob"/>
    <circle cx="176" cy="244" r="5" class="a-knob"/>
    <path d="M40 52c10 8 0 16 10 24M258 196c-8 8 0 16-8 24" class="a-line" stroke-width="3" stroke-linecap="round"/>
  </svg>`,
  window: `<svg viewBox="0 0 300 300" preserveAspectRatio="xMidYMid slice">
    <rect width="300" height="300" class="a-wall"/>
    <rect x="56" y="20" width="188" height="176" rx="12" class="a-soft"/>
    <rect x="68" y="32" width="76" height="70" rx="5" class="a-glass"/>
    <rect x="156" y="32" width="76" height="70" rx="5" class="a-glass"/>
    <rect x="68" y="112" width="76" height="72" rx="5" class="a-glass"/>
    <rect x="156" y="112" width="76" height="72" rx="5" class="a-glass"/>
    <path d="M76 92l56-46M164 170l56-46" class="a-glint" stroke-width="6" stroke-linecap="round"/>
    <rect x="38" y="196" width="224" height="16" rx="6" class="a-top"/>
    <rect x="38" y="212" width="224" height="88" class="a-cab"/>
    <path d="M38 236h224" class="a-line" stroke-width="2"/>
    <rect x="86" y="164" width="38" height="32" rx="5" class="a-accent"/>
    <path d="M105 164c-16-14-20-30-10-36 12 4 16 20 10 36zM105 164c14-16 26-24 32-16-2 12-16 20-32 16z" class="a-leaf"/>
    <rect x="166" y="178" width="58" height="18" rx="4" class="a-soft"/>
    <rect x="174" y="168" width="42" height="10" rx="3" class="a-accent"/>
  </svg>`,
  shelf: `<svg viewBox="0 0 300 300" preserveAspectRatio="xMidYMid slice">
    <rect width="300" height="300" class="a-wall"/>
    <rect x="28" y="18" width="10" height="270" rx="4" class="a-metal-fill"/>
    <rect x="262" y="18" width="10" height="270" rx="4" class="a-metal-fill"/>
    <rect x="24" y="90" width="252" height="14" rx="5" class="a-top"/>
    <rect x="24" y="172" width="252" height="14" rx="5" class="a-top"/>
    <rect x="24" y="254" width="252" height="14" rx="5" class="a-top"/>
    <rect x="46" y="54" width="30" height="36" rx="5" class="a-accent"/>
    <path d="M61 54c-10-14-8-26 2-32 8 8 8 20-2 32zM61 54c10-10 22-14 28-6-4 10-16 12-28 6z" class="a-leaf"/>
    <rect x="92" y="66" width="12" height="24" rx="3" class="a-soft"/>
    <rect x="108" y="58" width="12" height="32" rx="3" class="a-glass"/>
    <rect x="124" y="64" width="12" height="26" rx="3" class="a-accent"/>
    <rect x="190" y="52" width="48" height="38" rx="6" class="a-soft"/>
    <rect x="198" y="60" width="32" height="6" rx="3" class="a-line"/>
    <rect x="52" y="136" width="44" height="36" rx="6" class="a-door"/>
    <rect x="108" y="146" width="12" height="26" rx="3" class="a-accent"/>
    <rect x="124" y="138" width="12" height="34" rx="3" class="a-glass"/>
    <path d="M198 168c-8-22 4-40 28-42 4 22-8 38-28 42z" class="a-leaf"/>
    <rect x="190" y="168" width="44" height="4" rx="2" class="a-top"/>
    <rect x="56" y="220" width="52" height="34" rx="6" class="a-soft"/>
    <rect x="120" y="228" width="36" height="26" rx="5" class="a-accent"/>
    <rect x="214" y="222" width="12" height="32" rx="3" class="a-glass"/>
    <rect x="230" y="230" width="12" height="24" rx="3" class="a-accent"/>
  </svg>`,
};

function fmtTime(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function bootFix({ brand, game }: BootFixConfig): void {
  const cfg: ConfigFix = normalizeConfigFix(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `fix:best:${cfg.scene}:${cfg.difficulty}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const sceneArtEl = $('#scene-art');
  const spotsEl = $('#spots');
  const toolsEl = $('#tools');
  const statusEl = $('#status');
  const scoreEl = $('#score');
  const leftEl = $('#left');
  const timeEl = $('#time');
  const bestEl = $('#best');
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

  let state: StateFix = createStateFix(newSeed(), cfg);
  const spotBtns = new Map<string, HTMLButtonElement>();
  const toolBtns = new Map<FixTool, HTMLButtonElement>();
  let roundToken = 0;
  let roundEnded = false;
  let endTimer: number | undefined;
  let lastSecond = -1;
  let lastTs = 0;
  let lastEvent = '';
  let lastSpot = '';
  let lastTool = '';
  let lastExpected = '';
  let lastPoints = 0;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
    },
  });

  function sceneName(): string {
    return FIX_SCENES[state.scene].name;
  }

  function diffName(): string {
    return FIX_DIFFICULTIES[state.difficulty].name;
  }

  function spotLabel(id: string): string {
    return state.spots.find((sp) => sp.id === id)?.label ?? id;
  }

  // ---------- board construction ----------

  function buildTools(): void {
    toolsEl.innerHTML = '';
    toolBtns.clear();
    const frag = document.createDocumentFragment();
    for (const tool of FIX_TOOLS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fx-tool';
      btn.dataset.tool = tool.id;
      btn.innerHTML = `${TOOL_ICONS[tool.id]}<span>${tool.name}</span>`;
      btn.addEventListener('click', () => onToolClick(tool.id));
      frag.appendChild(btn);
      toolBtns.set(tool.id, btn);
    }
    toolsEl.appendChild(frag);
  }

  function buildScene(): void {
    sceneArtEl.innerHTML = SCENE_ART[state.scene];
    spotsEl.innerHTML = '';
    spotBtns.clear();
    const frag = document.createDocumentFragment();
    for (const sp of state.spots) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fx-spot';
      btn.dataset.spot = sp.id;
      btn.dataset.tool = sp.tool;
      btn.dataset.label = sp.label;
      btn.style.left = `${sp.x}%`;
      btn.style.top = `${sp.y}%`;
      btn.innerHTML = `<span class="fx-spot__ico" aria-hidden="true">${TOOL_ICONS[sp.tool]}</span><span class="fx-spot__bar" aria-hidden="true"><i></i></span>`;
      btn.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        e.preventDefault();
        try {
          btn.setPointerCapture(e.pointerId);
        } catch {
          /* synthetic events may not support capture */
        }
        onSpotDown(sp.id);
      });
      btn.addEventListener('pointerup', (e) => {
        e.preventDefault();
        onSpotUp();
      });
      btn.addEventListener('keydown', (e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          onSpotDown(sp.id);
        }
      });
      btn.addEventListener('keyup', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          onSpotUp();
        }
      });
      frag.appendChild(btn);
      spotBtns.set(sp.id, btn);
    }
    spotsEl.appendChild(frag);
  }

  // ---------- rendering ----------

  function statusText(): string {
    if (state.status === 'done') return state.cleared ? '全部修好！' : '时间到！';
    if (state.activeSpotId) return `正在修「${spotLabel(state.activeSpotId)}」…按住别松手`;
    if (state.selectedTool) return `已选「${fixToolLabel(state.selectedTool)}」，按住对应位置修好它`;
    return '先选一件工具，再按住要修补的位置';
  }

  function renderHold(): void {
    const ratio = fixHoldRatio(state);
    const active = state.activeSpotId;
    spotBtns.forEach((btn, id) => {
      const working = id === active && state.status === 'playing';
      btn.classList.toggle('is-working', working);
      btn.style.setProperty('--p', working ? ratio.toFixed(3) : '0');
    });
    stageEl.dataset.activeSpot = active ?? '';
    stageEl.dataset.holdMs = String(Math.round(state.holdElapsedMs));
    stageEl.dataset.holdRatio = ratio.toFixed(2);
  }

  function render(): void {
    const remaining = state.status === 'playing' ? fixRemainingSpots(state) : 0;
    setText(scoreEl, String(state.score));
    setText(leftEl, String(remaining));
    setText(timeEl, fmtTime(state.remainingMs));
    setText(bestEl, String(best));
    setText(statusEl, statusText());

    toolBtns.forEach((btn, id) => {
      const selected = state.selectedTool === id;
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
      btn.disabled = state.status !== 'playing' || state.activeSpotId !== null;
    });

    for (const sp of state.spots) {
      const btn = spotBtns.get(sp.id);
      if (!btn) continue;
      btn.classList.toggle('is-done', sp.done);
      btn.disabled = sp.done || state.status !== 'playing';
      btn.setAttribute('aria-label', `${sp.label}，需要${fixToolLabel(sp.tool)}${sp.done ? '，已修好' : ''}`);
      if (sp.done) btn.classList.remove('is-working');
    }

    renderHold();
    stageEl.dataset.status = state.status;
    stageEl.dataset.scene = state.scene;
    stageEl.dataset.difficulty = state.difficulty;
    stageEl.dataset.selectedTool = state.selectedTool ?? '';
    stageEl.dataset.holdTargetMs = String(state.holdTargetMs);
    stageEl.dataset.fixed = String(state.fixed);
    stageEl.dataset.total = String(state.totalSpots);
    stageEl.dataset.mistakes = String(state.mistakes);
    stageEl.dataset.combo = String(state.combo);
    stageEl.dataset.bestCombo = String(state.bestCombo);
    stageEl.dataset.score = String(state.score);
    stageEl.dataset.remainingMs = String(Math.max(0, Math.round(state.remainingMs)));
    stageEl.dataset.cleared = state.status === 'done' ? (state.cleared ? '1' : '0') : '';
    stageEl.dataset.lastEvent = lastEvent;
    stageEl.dataset.lastSpot = lastSpot;
    stageEl.dataset.lastTool = lastTool;
    stageEl.dataset.lastExpected = lastExpected;
    stageEl.dataset.lastPoints = String(lastPoints);
    stageEl.dataset.best = String(best);
    lastSecond = Math.ceil(state.remainingMs / 1000);
  }

  function updateTimer(): void {
    if (state.status !== 'playing') return;
    const sec = Math.ceil(state.remainingMs / 1000);
    if (sec !== lastSecond) {
      lastSecond = sec;
      setText(timeEl, fmtTime(state.remainingMs));
    }
    stageEl.dataset.remainingMs = String(Math.max(0, Math.round(state.remainingMs)));
  }

  function floatText(btn: HTMLElement, text: string): void {
    const span = document.createElement('span');
    span.className = 'fx-float';
    span.textContent = text;
    btn.appendChild(span);
    window.setTimeout(() => span.remove(), 780);
  }

  // ---------- events / flow ----------

  function handleDone(ev: Extract<FixEvent, { type: 'done' }>): void {
    if (roundEnded) return;
    roundEnded = true;
    document.querySelector('#toast')?.classList.remove('is-open');
    const record = state.score > best && state.score > 0;
    if (record) {
      best = state.score;
      store.save(bestSlot, best);
      render();
    }
    if (ev.cleared) {
      sfx.play('win');
      if (record) sfx.play('record', { delay: 0.22 });
      hapticCue('success');
    } else {
      sfx.play('over');
      hapticCue('warning');
    }
    const token = roundToken;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = window.setTimeout(() => {
      endTimer = undefined;
      if (token !== roundToken) return;
      setText(modalEyebrow, ev.cleared ? 'ALL FIXED' : 'TIME UP');
      setText(modalTitle, ev.cleared ? '全部修好！' : '时间到！');
      setText(
        modalText,
        `${sceneName()} · ${diffName()} · 修好 ${ev.fixed}/${ev.totalSpots} 处 · 失误 ${ev.mistakes} 次 · 最高连击 x${ev.bestCombo}${record ? ' · 新纪录！' : ''}`,
      );
      setText(modalScore, String(ev.score));
      setText(modalBest, String(best));
      dialog.open();
    }, RESULT_PAUSE_MS);
  }

  function handleEvents(events: FixEvent[]): void {
    let doneEv: Extract<FixEvent, { type: 'done' }> | null = null;
    for (const ev of events) {
      if (ev.type === 'select') {
        lastEvent = 'select';
        sfx.play(ev.tool ? 'select' : 'click');
        hapticCue('tap');
      } else if (ev.type === 'needTool') {
        lastEvent = 'needTool';
        sfx.play('click');
        hapticCue('tap');
        chrome.toast('先选一件工具，再按住要修补的位置', 1300);
      } else if (ev.type === 'holdStart') {
        lastEvent = 'holdStart';
        sfx.play('click');
        hapticCue('tap');
      } else if (ev.type === 'holdEnd') {
        lastEvent = 'holdEnd';
      } else if (ev.type === 'fixed') {
        lastEvent = 'fixed';
        lastSpot = ev.spot;
        lastTool = ev.tool;
        lastExpected = '';
        lastPoints = ev.points;
        sfx.play(ev.points > 100 ? 'combo' : 'match');
        hapticCue(ev.points > 100 ? 'combo' : 'tap');
        const btn = spotBtns.get(ev.spot);
        if (btn) {
          pulseClass(btn, 'is-flash');
          floatText(btn, `+${ev.points}`);
        }
        chrome.toast(`「${ev.label}」修好了 +${ev.points} 分${ev.points > 100 ? ' · 连击' : ''}`, 1300);
      } else if (ev.type === 'wrong') {
        lastEvent = 'wrong';
        lastSpot = ev.spot;
        lastTool = ev.tool;
        lastExpected = ev.expected;
        lastPoints = 0;
        sfx.play('fail');
        hapticCue('warning');
        const btn = spotBtns.get(ev.spot);
        if (btn) pulseClass(btn, 'is-shake');
        chrome.toast(
          `工具不对：「${spotLabel(ev.spot)}」要用${fixToolLabel(ev.expected)} · -${FIX_WRONG_POINTS} 分 / -${FIX_WRONG_PENALTY_MS / 1000} 秒`,
          1600,
        );
      } else if (ev.type === 'done') {
        lastEvent = 'done';
        doneEv = ev;
      }
    }
    render();
    if (doneEv) handleDone(doneEv);
  }

  function onToolClick(tool: string): void {
    if (dialog.isOpen || state.status !== 'playing' || state.activeSpotId) return;
    sfx.unlock();
    const res = dispatchFix(state, { type: 'select', tool });
    if (res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
  }

  function onSpotDown(spotId: string): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    if (state.activeSpotId === spotId) return;
    const res = dispatchFix(state, { type: 'holdStart', spot: spotId });
    if (res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
  }

  function onSpotUp(): void {
    if (!state.activeSpotId) return;
    const res = dispatchFix(state, { type: 'holdEnd' });
    if (res.events.length === 0) return;
    state = res.state;
    handleEvents(res.events);
  }

  function newGame(): void {
    roundToken++;
    roundEnded = false;
    if (endTimer !== undefined) window.clearTimeout(endTimer);
    endTimer = undefined;
    dialog.close();
    state = createStateFix(newSeed(), cfg);
    lastEvent = '';
    lastSpot = '';
    lastTool = '';
    lastExpected = '';
    lastPoints = 0;
    lastSecond = -1;
    lastTs = 0;
    buildTools();
    buildScene();
    render();
    chrome.toast(`${sceneName()} · ${diffName()}`, 1500);
  }

  // ---------- timer loop ----------

  function frame(ts: number): void {
    window.requestAnimationFrame(frame);
    if (document.hidden) {
      lastTs = 0;
      return;
    }
    if (lastTs === 0) {
      lastTs = ts;
      return;
    }
    const dt = Math.min(250, Math.max(0, ts - lastTs));
    lastTs = ts;
    if (state.status !== 'playing') return;
    const wasActive = state.activeSpotId !== null;
    const res = tickFix(state, dt);
    state = res.state;
    if (res.events.length) {
      handleEvents(res.events);
    } else {
      updateTimer();
      if (wasActive || state.activeSpotId) renderHold();
    }
  }

  document.addEventListener('visibilitychange', () => {
    lastTs = 0;
    if (document.hidden) onSpotUp();
  });

  // ---------- bindings ----------

  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
  window.addEventListener('pointerup', () => onSpotUp());
  window.addEventListener('pointercancel', () => onSpotUp());
  window.addEventListener('blur', () => onSpotUp());
  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') newGame();
  });

  // ---------- boot ----------

  newGame();
  window.requestAnimationFrame(frame);
}