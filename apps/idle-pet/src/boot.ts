import { SaveStore } from '@games/core';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  hapticCue,
  platformStorage,
  type BrandConfig,
} from '@games/ui';
import {
  PET_GROW_XP,
  PET_KIND_LABEL,
  PET_THEME_LABEL,
  createStateIdlePet,
  dispatchIdlePet,
  normalizeConfigIdlePet,
  petLevelForXp,
  petLevelName,
  petMood,
  type ActionIdlePet,
  type ConfigIdlePet,
  type PetCareKind,
  type PetKind,
  type PetMood,
  type PetTheme,
  type ResultIdlePet,
  type StateIdlePet,
} from '@games/kernel-idle-pet';

export interface GameIdlePetOptions {
  pet?: PetKind;
  theme?: PetTheme;
}

export interface BootIdlePetConfig {
  brand: BrandConfig;
  game?: GameIdlePetOptions;
}

const TICK_MS = 1000;
const PET_BODY: Record<PetKind, string> = { cat: '#f59e0b', dog: '#b08968', rabbit: '#e5e7eb' };

function petSvg(pet: PetKind, mood: PetMood): string {
  const body = PET_BODY[pet];
  const dark = '#1f2937';
  let ears = '';
  if (pet === 'cat') {
    ears = `<path d="M24 42 L17 12 L44 30 Z" fill="${body}" stroke="${dark}" stroke-width="2.5" stroke-linejoin="round"/><path d="M76 42 L83 12 L56 30 Z" fill="${body}" stroke="${dark}" stroke-width="2.5" stroke-linejoin="round"/><path d="M26 36 L22 20 L37 30 Z" fill="#fda4af"/><path d="M74 36 L78 20 L63 30 Z" fill="#fda4af"/>`;
  } else if (pet === 'rabbit') {
    ears = `<ellipse cx="36" cy="18" rx="8" ry="16" fill="${body}" stroke="${dark}" stroke-width="2.5"/><ellipse cx="64" cy="18" rx="8" ry="16" fill="${body}" stroke="${dark}" stroke-width="2.5"/><ellipse cx="36" cy="18" rx="4" ry="11" fill="#fbcfe8"/><ellipse cx="64" cy="18" rx="4" ry="11" fill="#fbcfe8"/>`;
  } else {
    ears = `<ellipse cx="20" cy="54" rx="10" ry="19" transform="rotate(16 20 54)" fill="#8d6e5b" stroke="${dark}" stroke-width="2.5"/><ellipse cx="80" cy="54" rx="10" ry="19" transform="rotate(-16 80 54)" fill="#8d6e5b" stroke="${dark}" stroke-width="2.5"/>`;
  }
  let eyes = '';
  let mouth = '';
  let extra = '';
  if (mood === 'sleeping') {
    eyes = `<path d="M32 54 Q38 60 44 54" fill="none" stroke="${dark}" stroke-width="3" stroke-linecap="round"/><path d="M56 54 Q62 60 68 54" fill="none" stroke="${dark}" stroke-width="3" stroke-linecap="round"/>`;
    mouth = `<path d="M44 68 Q50 72 56 68" fill="none" stroke="${dark}" stroke-width="2.5" stroke-linecap="round"/>`;
    extra = `<text x="76" y="28" font-size="17" font-weight="900" fill="${dark}" opacity="0.55">z</text><text x="86" y="17" font-size="12" font-weight="900" fill="${dark}" opacity="0.4">z</text>`;
  } else if (mood === 'happy') {
    eyes = `<path d="M31 55 Q38 47 45 55" fill="none" stroke="${dark}" stroke-width="3.2" stroke-linecap="round"/><path d="M55 55 Q62 47 69 55" fill="none" stroke="${dark}" stroke-width="3.2" stroke-linecap="round"/>`;
    mouth = `<path d="M39 66 Q50 78 61 66" fill="none" stroke="${dark}" stroke-width="3" stroke-linecap="round"/>`;
    extra = `<circle cx="28" cy="64" r="5" fill="#fb7185" opacity="0.45"/><circle cx="72" cy="64" r="5" fill="#fb7185" opacity="0.45"/>`;
  } else if (mood === 'sad') {
    eyes = `<circle cx="38" cy="55" r="4" fill="${dark}"/><circle cx="62" cy="55" r="4" fill="${dark}"/>`;
    mouth = `<path d="M42 72 Q50 65 58 72" fill="none" stroke="${dark}" stroke-width="3" stroke-linecap="round"/>`;
    extra = `<path d="M74 44 Q78 52 74 56 Q70 52 74 44 Z" fill="#60a5fa" opacity="0.8"/>`;
  } else {
    eyes = `<circle cx="38" cy="55" r="4.2" fill="${dark}"/><circle cx="62" cy="55" r="4.2" fill="${dark}"/>`;
    mouth = `<path d="M43 68 Q50 74 57 68" fill="none" stroke="${dark}" stroke-width="2.8" stroke-linecap="round"/>`;
  }
  const nose = pet === 'rabbit' ? `<path d="M46 62 L54 62 L50 67 Z" fill="#f472b6"/>` : `<ellipse cx="50" cy="62" rx="4.2" ry="3.2" fill="${dark}"/>`;
  const whiskers =
    pet === 'cat'
      ? `<path d="M29 63 L14 60 M29 68 L15 72 M71 63 L86 60 M71 68 L85 72" stroke="${dark}" stroke-width="2" stroke-linecap="round" opacity="0.45"/>`
      : '';
  return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><ellipse cx="50" cy="92" rx="23" ry="13" fill="${body}" stroke="${dark}" stroke-width="2.5"/>${ears}<circle cx="50" cy="57" r="29" fill="${body}" stroke="${dark}" stroke-width="2.5"/>${extra}${eyes}${nose}${mouth}${whiskers}</svg>`;
}

const MOOD_TEXT: Record<PetMood, string> = {
  sleeping: 'Zzz…',
  happy: '好开心！',
  calm: '今天也不错',
  sad: '需要照顾…',
};

export function bootIdlePet({ brand, game }: BootIdlePetConfig): void {
  const cfg: ConfigIdlePet = normalizeConfigIdlePet(game as Partial<Record<string, unknown>> | undefined);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `idle-pet:best:${cfg.pet}:${cfg.theme}`;
  let best = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(best) || best < 0) best = 0;

  const stageEl = $('#stage');
  const levelEl = $('#level');
  const xpEl = $('#xp');
  const careEl = $('#care');
  const bestEl = $('#best');
  const statusEl = $('#status');
  const petTagEl = $('#pet-tag');
  const sleepTagEl = $('#sleep-tag');
  const sceneEl = $('#scene');
  const petEl = $('#pet');
  const bubbleEl = $('#bubble');
  const feedbackEl = $('#feedback');
  const sleepBtn = $<HTMLButtonElement>('#btn-sleep');
  const sleepLabelEl = $('#sleep-label');
  const resetBtn = $<HTMLButtonElement>('#btn-reset');
  const careBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.pet-act[data-care]'));
  const meterEls = {
    satiety: { fill: $('#fill-satiety'), val: $('#val-satiety'), bar: $('#bar-satiety') },
    mood: { fill: $('#fill-mood'), val: $('#val-mood'), bar: $('#bar-mood') },
    hygiene: { fill: $('#fill-hygiene'), val: $('#val-hygiene'), bar: $('#bar-hygiene') },
    energy: { fill: $('#fill-energy'), val: $('#val-energy'), bar: $('#bar-energy') },
  } as const;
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

  let state: StateIdlePet = createStateIdlePet(cfg);
  let roundEnded = false;
  let timer: number | undefined;
  let lastTick = 0;
  let petKey = '';

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function refusalText(): string {
    if (state.sleeping) return '正在睡觉，先叫醒它再照顾';
    if (state.lastRefuse === 'feed') return '已经吃得饱饱的啦，等一会儿再喂';
    if (state.lastRefuse === 'play') return '精力不足，先让它睡一觉吧';
    if (state.lastRefuse === 'clean') return '已经干干净净啦，不用再洗';
    return '现在做不了这件事';
  }

  function statusOf(): string {
    if (state.status === 'grown') return `长大啦！${PET_KIND_LABEL[state.pet]}成为了「贴心伙伴」`;
    const levelUp = state.lastLevelUp ? ` · 升到「${petLevelName(state.level)}」` : '';
    if (state.lastEvent === 'feed') return `喂得真香！成长 +${state.lastGain}${levelUp}`;
    if (state.lastEvent === 'play') return `玩得很开心！成长 +${state.lastGain}${levelUp}`;
    if (state.lastEvent === 'clean') return `洗得干干净净！成长 +${state.lastGain}${levelUp}`;
    if (state.lastEvent === 'sleep') return '安静地睡着了 · 精力慢慢恢复';
    if (state.lastEvent === 'wake') return '睡醒啦，精神满满';
    if (state.lastEvent === 'refuse') return refusalText();
    if (state.lastEvent === 'grown') return '成长值满了！它成为了「贴心伙伴」';
    if (state.lastEvent === 'reset') return '已重开本局';
    return '照顾好它：喂食、玩耍、清洁、睡觉';
  }

  function feedbackOf(): string {
    if (state.lastEvent === 'feed') return `✓ 饱食 +24 · 心情 +4 · 成长 +${state.lastGain}`;
    if (state.lastEvent === 'play') return `✓ 心情 +22 · 精力 −14 · 饱食 −6 · 成长 +${state.lastGain}`;
    if (state.lastEvent === 'clean') return `✓ 清洁 +28 · 心情 +2 · 成长 +${state.lastGain}`;
    if (state.lastEvent === 'sleep') return '睡觉时精力恢复更快，其他状态消耗减慢';
    if (state.lastEvent === 'wake') return '叫醒啦，继续陪它玩吧';
    if (state.lastEvent === 'refuse') return refusalText();
    if (state.lastEvent === 'grown') return `成长值 ${PET_GROW_XP} 达成 · 它成为了最贴心的伙伴`;
    if (state.lastEvent === 'reset') return '已重开一局';
    return '四项状态会慢慢下降，留意最低的那一项';
  }

  function renderMeters(): void {
    const meters = [
      ['satiety', state.satiety],
      ['mood', state.mood],
      ['hygiene', state.hygiene],
      ['energy', state.energy],
    ] as const;
    for (const [key, value] of meters) {
      const els = meterEls[key];
      els.fill.style.width = `${Math.max(0, Math.min(100, value))}%`;
      setText(els.val, String(Math.round(value)));
      els.bar.setAttribute('aria-valuenow', String(Math.round(value)));
      els.bar.classList.toggle('is-low', value < 25);
    }
  }

  function render(): void {
    const mood = petMood(state);
    setText(levelEl, `Lv.${state.level}`);
    setText(xpEl, `${state.xp}/${PET_GROW_XP}`);
    setText(careEl, String(state.careCount));
    setText(bestEl, best > 0 ? `Lv.${petLevelForXp(best)}` : '—');
    setText(statusEl, statusOf());
    setText(petTagEl, `${PET_KIND_LABEL[state.pet]} · ${PET_THEME_LABEL[state.theme]}`);
    setText(sleepTagEl, state.sleeping ? '睡觉中' : '清醒');
    sleepTagEl.classList.toggle('is-sleeping', state.sleeping);
    sceneEl.className = `pet-scene pet-scene--${state.theme}${state.sleeping ? ' is-night' : ''}`;
    sceneEl.dataset.theme = state.theme;
    const key = `${state.pet}:${mood}`;
    if (key !== petKey) {
      petKey = key;
      petEl.innerHTML = petSvg(state.pet, mood);
      petEl.dataset.mood = mood;
      petEl.setAttribute('aria-label', `${PET_KIND_LABEL[state.pet]}，${MOOD_TEXT[mood]}`);
    }
    setText(bubbleEl, MOOD_TEXT[mood]);
    renderMeters();
    setText(feedbackEl, feedbackOf());
    feedbackEl.classList.toggle('is-good', ['feed', 'play', 'clean', 'wake'].includes(state.lastEvent));
    feedbackEl.classList.toggle('is-bad', state.lastEvent === 'refuse');
    setText(sleepLabelEl, state.sleeping ? '叫醒' : '睡觉');
    sleepBtn.dataset.sleeping = state.sleeping ? '1' : '0';
    sleepBtn.classList.toggle('is-sleeping', state.sleeping);

    stageEl.dataset.status = state.status;
    stageEl.dataset.pet = state.pet;
    stageEl.dataset.theme = state.theme;
    stageEl.dataset.sleeping = state.sleeping ? '1' : '0';
    stageEl.dataset.satiety = String(state.satiety);
    stageEl.dataset.mood = String(state.mood);
    stageEl.dataset.hygiene = String(state.hygiene);
    stageEl.dataset.energy = String(state.energy);
    stageEl.dataset.xp = String(state.xp);
    stageEl.dataset.level = String(state.level);
    stageEl.dataset.careCount = String(state.careCount);
    stageEl.dataset.elapsedMs = String(state.elapsedMs);
    stageEl.dataset.endedReason = state.endedReason;
    stageEl.dataset.lastEvent = state.lastEvent;
    stageEl.dataset.lastGain = String(state.lastGain);
    stageEl.dataset.lastLevelUp = state.lastLevelUp ? '1' : '0';
    stageEl.dataset.lastRefuse = state.lastRefuse;
    stageEl.dataset.petMood = mood;
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
  }

  function stopTimer(): void {
    if (timer !== undefined) {
      window.clearInterval(timer);
      timer = undefined;
    }
  }

  function startTimer(): void {
    stopTimer();
    lastTick = performance.now();
    timer = window.setInterval(() => {
      const now = performance.now();
      const delta = Math.min(1200, Math.max(0, Math.round(now - lastTick)));
      lastTick = now;
      if (state.status !== 'playing' || dialog.isOpen || delta <= 0) return;
      const res = dispatchIdlePet(state, { type: 'tick', ms: delta });
      state = res.state;
      render();
    }, TICK_MS);
  }

  function finishRound(prevBest: number): void {
    if (roundEnded) return;
    roundEnded = true;
    stopTimer();
    const isRecord = state.xp > prevBest;
    setText(modalEyebrow, 'GROWN UP');
    setText(modalTitle, '长大啦！');
    setText(
      modalText,
      `${PET_KIND_LABEL[state.pet]} · ${PET_THEME_LABEL[state.theme]} · 成长 ${state.xp} · 照料 ${state.careCount} 次 · 用时 ${Math.max(1, Math.round(state.elapsedMs / 1000))} 秒${isRecord ? ' · 新纪录！' : ''}`,
    );
    setText(modalScore, String(state.xp));
    setText(modalBest, String(best));
    render();
    dialog.open();
    stageEl.dataset.modalOpen = '1';
    if (isRecord && state.xp > 0) {
      sfx.play('record');
      hapticCue('record');
    } else {
      sfx.play('win');
    }
  }

  function apply(res: ResultIdlePet): void {
    const prevBest = best;
    state = res.state;
    if (state.xp > best) {
      best = state.xp;
      store.save(bestSlot, best);
    }
    if (res.events.includes('grown')) {
      pulseClass(petEl, 'is-bumped');
    } else if (res.events.includes('feed')) {
      sfx.play('eat');
      hapticCue('success');
      pulseClass(petEl, 'is-bumped');
    } else if (res.events.includes('play')) {
      sfx.play('flip');
      hapticCue('success');
      pulseClass(petEl, 'is-bumped');
    } else if (res.events.includes('clean')) {
      sfx.play('pour');
      hapticCue('success');
      pulseClass(petEl, 'is-bumped');
    } else if (res.events.includes('sleep')) {
      sfx.play('tick');
      pulseClass(petEl, 'is-bumped');
    } else if (res.events.includes('wake')) {
      sfx.play('click');
      pulseClass(petEl, 'is-bumped');
    } else if (res.events.includes('refuse')) {
      sfx.play('bump');
      hapticCue('fail');
      pulseClass(petEl, 'is-shake');
    } else if (res.events.includes('reset')) {
      sfx.play('click');
    }
    if (res.events.includes('levelup') && !res.events.includes('grown')) {
      sfx.play('combo');
      hapticCue('combo');
    }
    render();
    if (res.events.includes('grown') && !roundEnded) finishRound(prevBest);
  }

  function act(action: ActionIdlePet): void {
    if (dialog.isOpen || state.status !== 'playing') return;
    sfx.unlock();
    const res = dispatchIdlePet(state, action);
    if (!res.events.length) return;
    apply(res);
  }

  function newGame(): void {
    stopTimer();
    roundEnded = false;
    dialog.close();
    state = createStateIdlePet({ pet: cfg.pet, theme: cfg.theme });
    petKey = '';
    render();
    startTimer();
    chrome.toast(`${PET_KIND_LABEL[state.pet]} · ${PET_THEME_LABEL[state.theme]} · 养成「贴心伙伴」`, 1600);
  }

  function resetRound(): void {
    stopTimer();
    roundEnded = false;
    dialog.close();
    const res = dispatchIdlePet(state, { type: 'reset' });
    state = res.state;
    apply(res);
    startTimer();
    chrome.toast('已重开本局', 1000);
  }

  careBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      act({ type: 'care', kind: btn.dataset.care as PetCareKind });
    });
  });
  sleepBtn.addEventListener('click', () => act({ type: 'sleep' }));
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
    if (e.key === '1') act({ type: 'care', kind: 'feed' });
    else if (e.key === '2') act({ type: 'care', kind: 'play' });
    else if (e.key === '3') act({ type: 'care', kind: 'clean' });
    else if (e.key === '4') act({ type: 'sleep' });
  });

  newGame();
}