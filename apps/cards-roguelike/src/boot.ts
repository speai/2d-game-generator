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
import { cardDef } from '@games/deck';
import {
  cardsScore,
  createStateCardsRoguelike,
  dispatchCardsRoguelike,
  normalizeConfigCards,
  type ConfigCardsRoguelike,
  type StateCardsRoguelike,
} from '@games/kernel-cards-roguelike';

export type GameCardsOptions = ConfigCardsRoguelike;

export interface BootCardsConfig {
  brand: BrandConfig;
  game?: GameCardsOptions;
}

export function bootCards({ brand, game }: BootCardsConfig): void {
  const cfg = normalizeConfigCards(game);
  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector({ music: 'calm' });
  const bestSlot = `cards-roguelike:best:${cfg.hero}:${cfg.difficulty}`;
  let bestScore = store.load<number>(bestSlot, 0);
  if (!Number.isFinite(bestScore) || bestScore < 0) bestScore = 0;

  const hpEl = $('#hp');
  const floorEl = $('#floor');
  const goldEl = $('#gold');
  const enemyEl = $('#enemy');
  const enemyName = $('#enemy-name');
  const enemyAtk = $('#enemy-atk');
  const enemyHpBar = $('#enemy-hp-bar');
  const enemyHpText = $('#enemy-hp-text');
  const pileEl = $('#pile');
  const rewardEl = $('#reward');
  const rewardList = $('#reward-list');
  const energyEl = $('#energy');
  const blockEl = $('#block');
  const turnEl = $('#turn');
  const handEl = $('#hand');
  const btnEnd = $<HTMLButtonElement>('#btn-end');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalRestart = $('#modal-restart');
  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  let state: StateCardsRoguelike = createStateCardsRoguelike(cfg, newSeed());
  let modalShown = false;

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: { onRestart: () => newGame() },
  });

  function renderHand(): void {
    handEl.innerHTML = '';
    handEl.hidden = state.screen !== 'battle';
    const battle = state.screen === 'battle';
    state.deck.hand.forEach((cardId, index) => {
      const def = cardDef(cardId, state.catalog);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cr-card cr-card--${def?.type ?? 'skill'}`;
      btn.dataset.i = String(index);
      btn.dataset.card = cardId;
      const affordable = battle && (def?.cost ?? 0) <= state.deck.energy;
      btn.disabled = !affordable;
      const cost = document.createElement('span');
      cost.className = 'cr-card__cost';
      cost.textContent = String(def?.cost ?? 0);
      const name = document.createElement('span');
      name.className = 'cr-card__name';
      name.textContent = def?.name ?? cardId;
      const desc = document.createElement('span');
      desc.className = 'cr-card__desc';
      desc.textContent = def?.desc ?? '';
      btn.append(cost, name, desc);
      handEl.appendChild(btn);
    });
  }

  function renderRewards(): void {
    rewardList.innerHTML = '';
    if (state.screen !== 'reward') return;
    for (const r of state.rewards) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cr-reward__btn';
      btn.dataset.reward = r.id;
      btn.innerHTML = `<b>${r.label}</b><span>${r.description}</span>`;
      btn.addEventListener('click', () => choose(r.id));
      rewardList.appendChild(btn);
    }
  }

  function render(): void {
    const { run, deck, enemy } = state;
    setText(hpEl, `${run.hp}/${run.maxHp}`);
    setText(floorEl, `${run.floor}/${run.totalFloors}`);
    setText(goldEl, String(run.gold));
    setText(energyEl, `${deck.energy}/${deck.maxEnergy}`);
    setText(blockEl, String(deck.block));
    setText(turnEl, `第 ${state.turn} 回合`);
    setText(pileEl, `抽 ${deck.draw.length} · 弃 ${deck.discard.length}`);
    const rewardScreen = state.screen === 'reward';
    rewardEl.hidden = !rewardScreen;
    enemyEl.classList.toggle('is-defeated', rewardScreen);
    setText(enemyName, rewardScreen ? '敌人已倒下' : enemy.name);
    setText(enemyAtk, rewardScreen || state.screen !== 'battle' ? '—' : `意图：攻击 ${enemy.attack}`);
    const pct = Math.max(0, Math.round((enemy.hp / enemy.maxHp) * 100));
    enemyHpBar.style.width = `${pct}%`;
    setText(enemyHpText, `${Math.max(0, enemy.hp)} / ${enemy.maxHp}`);
    btnEnd.disabled = state.screen !== 'battle';
    renderHand();
    renderRewards();
  }

  function finish(result: 'won' | 'lost'): void {
    if (modalShown) return;
    modalShown = true;
    const won = result === 'won';
    const score = cardsScore(state);
    let record = false;
    if (!won) {
      const saved = store.load<number>(bestSlot, 0) ?? 0;
      if (score > saved) store.save(bestSlot, score);
    } else if (score > bestScore) {
      bestScore = score;
      store.save(bestSlot, score);
      record = true;
    }
    const shownBest = Math.max(bestScore, store.load<number>(bestSlot, 0) ?? 0);
    bestScore = shownBest;
    render();
    sfx.play(won ? 'success' : 'fail');
    if (record) sfx.play('record', { delay: 0.22 });
    hapticCue(won ? 'success' : 'fail');
    setText(modalEyebrow, won ? 'VICTORY' : 'DEFEAT');
    setText(modalTitle, won ? '三层全部通关！' : '倒在了第 ' + state.run.floor + ' 层');
    setText(modalText, won ? `剩余生命 ${state.run.hp}/${state.run.maxHp} · 金币 ${state.run.gold}${record ? ' · 新纪录！' : ''}` : '观察敌人意图，合理分配能量与护盾再试一次。');
    setText(modalScore, String(score));
    setText(modalBest, shownBest > 0 ? String(shownBest) : '—');
    pulseClass(modalScore, 'is-bumped');
    dialog.open();
  }

  function playAt(index: number): void {
    if (state.screen !== 'battle') return;
    sfx.unlock();
    const res = dispatchCardsRoguelike(state, { type: 'play', index });
    if (res.events.some((e) => e.type === 'invalid')) {
      sfx.play('fail');
      return;
    }
    state = res.state;
    const played = res.events.find((e) => e.type === 'played');
    sfx.play(played && played.type === 'played' && played.damage > 0 ? 'hit' : 'open');
    hapticCue('tap');
    render();
  }

  function endTurn(): void {
    if (state.screen !== 'battle') return;
    sfx.unlock();
    const res = dispatchCardsRoguelike(state, { type: 'endTurn' });
    if (res.events.some((e) => e.type === 'invalid')) return;
    state = res.state;
    const dmgEv = res.events.find((e) => e.type === 'enemy-turn');
    const dmg = dmgEv && dmgEv.type === 'enemy-turn' ? dmgEv.damage : 0;
    if (res.events.some((e) => e.type === 'lost')) {
      finish('lost');
      return;
    }
    sfx.play(dmg > 0 ? 'mismatch' : 'click');
    if (dmg > 0) {
      hapticCue('hit');
      pulseClass(hpEl, 'is-bumped');
    }
    render();
  }

  function choose(rewardId: string): void {
    if (state.screen !== 'reward') return;
    sfx.unlock();
    const res = dispatchCardsRoguelike(state, { type: 'choose', rewardId });
    if (res.events.some((e) => e.type === 'invalid')) return;
    state = res.state;
    if (res.events.some((e) => e.type === 'won')) {
      finish('won');
      return;
    }
    sfx.play('match');
    chrome.toast(`进入第 ${state.run.floor} 层 · ${state.enemy.name}`, 1500);
    render();
  }

  function newGame(): void {
    dialog.close();
    modalShown = false;
    state = createStateCardsRoguelike(cfg, newSeed());
    render();
    chrome.toast(`${cfg.hero === 'mage' ? '法师' : '战士'} · ${cfg.difficulty === 'hard' ? '困难' : '普通'}`, 1500);
  }

  handEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.cr-card');
    if (!btn || btn.disabled) return;
    const index = Number(btn.dataset.i);
    if (Number.isInteger(index)) playAt(index);
  });
  btnEnd.addEventListener('click', () => endTurn());
  modalRestart.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  newGame();
}