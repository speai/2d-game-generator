import { SaveStore } from '@games/core';
import {
  $,
  setText,
  pulseClass,
  GameChrome,
  AudioDirector,
  DialogController,
  hapticCue,
  newSeed,
  platformStorage,
  type BrandConfig,
} from '@games/ui';
import {
  cardsDungeonCard,
  cardsDungeonDeckSpec,
  cardsDungeonFloorsCount,
  cardsDungeonSummary,
  createStateCardsDungeon,
  currentEnemyIntent,
  dispatchCardsDungeon,
  intentEffectiveValue,
  intentLabel,
  normalizeConfigCardsDungeon,
  type ActionCardsDungeon,
  type CardDef,
  type ConfigCardsDungeon,
  type DungeonDeckId,
  type EventCardsDungeon,
  type StateCardsDungeon,
} from '@games/kernel-cards-dungeon';

export type GameCardsDungeonOptions = Partial<ConfigCardsDungeon>;

export interface BootCardsDungeonConfig {
  brand: BrandConfig;
  game?: GameCardsDungeonOptions;
}

interface BestRecord {
  score: number;
  floor: number;
  hp: number;
  won: boolean;
}

const DECK_ORDER: readonly DungeonDeckId[] = ['blade', 'arcane', 'ranger'];

const CARD_GLYPHS: Record<string, string> = {
  'blade-slash': '斩',
  'blade-guard': '架',
  'blade-sweep': '回',
  'blade-flurry': '刺',
  'blade-riposte': '反',
  'blade-heavy': '裂',
  'blade-cry': '吼',
  'blade-eclipse': '蚀',
  'blade-iron': '铁',
  'arcane-spark': '星',
  'arcane-ward': '符',
  'arcane-bolt': '雷',
  'arcane-meditate': '冥',
  'arcane-fireball': '火',
  'arcane-spring': '泉',
  'arcane-frost': '冰',
  'arcane-thunder': '霆',
  'arcane-meteor': '陨',
  'ranger-shot': '射',
  'ranger-dodge': '闪',
  'ranger-volley': '连',
  'ranger-focus': '集',
  'ranger-pierce': '穿',
  'ranger-trap': '陷',
  'ranger-mark': '标',
  'ranger-rain': '雨',
  'ranger-giant': '巨',
};

const INTENT_ICON: Record<string, string> = {
  attack: '攻',
  guard: '守',
  charge: '蓄',
  drain: '吸',
  none: '清',
};

function sanitizeBest(raw: unknown): BestRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<BestRecord>;
  if (typeof o.score !== 'number' || !Number.isFinite(o.score) || o.score <= 0) return null;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);
  return { score: Math.round(o.score), floor: num(o.floor), hp: num(o.hp), won: o.won === true };
}

function cardGlyph(card: CardDef): string {
  return CARD_GLYPHS[card.id] ?? card.name.slice(0, 1);
}

function cardAttrs(card: CardDef): string {
  return [
    `data-card-id="${card.id}"`,
    `data-cost="${card.cost}"`,
    `data-type="${card.type}"`,
    `data-value="${card.value}"`,
    `data-block="${card.block ?? 0}"`,
    `data-heal="${card.heal ?? 0}"`,
    `data-draw="${card.draw ?? 0}"`,
    `data-energy-gain="${card.energyGain ?? 0}"`,
    `data-hits="${card.hits ?? 1}"`,
    `data-exhaust="${card.exhaust ? 1 : 0}"`,
  ].join(' ');
}

export function bootCardsDungeon({ brand, game }: BootCardsDungeonConfig): void {
  let config: ConfigCardsDungeon = normalizeConfigCardsDungeon(game);
  let state: StateCardsDungeon = createStateCardsDungeon(config, newSeed());
  let isNewBest = false;
  let lastMessage = '';

  const store = new SaveStore(platformStorage(brand.storagePrefix ?? 'games:'));
  const sfx = new AudioDirector();

  function bestSlotFor(cfg: ConfigCardsDungeon): string {
    return `cards-dungeon:best:${cfg.deck ?? 'blade'}:${cfg.floors ?? 'three'}`;
  }
  let best: BestRecord | null = sanitizeBest(store.load<unknown>(bestSlotFor(config), null));

  const stageEl = $('#stage');
  const hpEl = $('#hp');
  const blockEl = $('#block');
  const energyEl = $('#energy');
  const floorEl = $('#floor');
  const enemyEl = $('#enemy');
  const enemyGlyphEl = $('#enemy-glyph');
  const enemyNameEl = $('#enemy-name');
  const enemyBadgeEl = $('#enemy-badge');
  const enemyHpFillEl = $('#enemy-hp-fill');
  const enemyHpTextEl = $('#enemy-hp-text');
  const enemyBlockEl = $('#enemy-block');
  const enemyStrengthEl = $('#enemy-strength');
  const intentEl = $('#intent');
  const intentIconEl = $('#intent-icon');
  const intentLabelEl = $('#intent-label');
  const heroGlyphEl = $('#hero-glyph');
  const heroNameEl = $('#hero-name');
  const pileEl = $('#pile-text');
  const goldEl = $('#gold');
  const handEl = $('#hand');
  const btnEnd = $<HTMLButtonElement>('#btn-end');
  const logEl = $('#log-text');
  const modal = $('#modal');
  const modalEyebrow = $('#modal-eyebrow');
  const modalTitle = $('#modal-title');
  const modalText = $('#modal-text');
  const modalScore = $('#modal-score');
  const modalBest = $('#modal-best');
  const modalPrimary = $<HTMLButtonElement>('#modal-primary');
  const modalSecondary = $<HTMLButtonElement>('#modal-secondary');

  const dialog = new DialogController(modal, {
    onOpen: () => sfx.duck(true),
    onClose: () => sfx.duck(false),
  });

  const chrome = new GameChrome({
    brand,
    store,
    audio: sfx,
    bridge: {
      onRestart: () => newGame(),
      onBack: () => {
        if (dialog.isOpen) return false;
        newGame();
        return true;
      },
      onTheme: () => {},
    },
  });

  function enemyFloating(text: string, tone: 'hit' | 'block' | 'heal' | 'buff'): void {
    const span = document.createElement('span');
    span.className = `gcd-pop gcd-pop--${tone}`;
    span.textContent = text;
    enemyEl.appendChild(span);
    window.setTimeout(() => span.remove(), 720);
  }

  function heroFloating(text: string, tone: 'hit' | 'heal'): void {
    const span = document.createElement('span');
    span.className = `gcd-pop gcd-pop--${tone} gcd-pop--hero`;
    span.textContent = text;
    stageEl.appendChild(span);
    window.setTimeout(() => span.remove(), 720);
  }

  // ---------- event handling ----------

  function handleEvents(events: readonly EventCardsDungeon[]): void {
    for (const ev of events) {
      if (ev.type === 'played') {
        const card = cardsDungeonCard(ev.cardId);
        const name = card?.name ?? ev.cardId;
        const bits: string[] = [];
        if (ev.damage > 0) bits.push(`造成 ${ev.damage} 伤害`);
        if (ev.block > 0) bits.push(`获得 ${ev.block} 护盾`);
        if (ev.heal > 0) bits.push(`回复 ${ev.heal} 生命`);
        if (ev.drawn > 0) bits.push(`抽 ${ev.drawn} 张牌`);
        if (ev.energyGain > 0) bits.push(`能量 +${ev.energyGain}`);
        lastMessage = `打出「${name}」${bits.length ? '：' + bits.join('，') : ''}`;
        if (card?.type === 'attack') sfx.play('hit');
        else if ((card?.block ?? 0) > 0) sfx.play('place');
        else sfx.play('tick');
      } else if (ev.type === 'enemy-hit') {
        if (ev.damage > 0) {
          enemyFloating(`-${ev.damage}`, 'hit');
          pulseClass(enemyEl, 'is-hit');
        }
        if (ev.blocked > 0) enemyFloating(`格挡 ${ev.blocked}`, 'block');
        sfx.play('bump');
      } else if (ev.type === 'enemy-turn') {
        const label = ev.intent.kind === 'attack' ? '攻击' : ev.intent.kind === 'guard' ? '防御' : ev.intent.kind === 'charge' ? '蓄力' : '吸取';
        lastMessage = `敌方${label} ${ev.effective}${ev.absorbed > 0 ? `，护盾挡下 ${ev.absorbed}` : ''}${ev.damage > 0 ? `，你受到 ${ev.damage} 伤害` : ''}`;
        if (ev.damage > 0) {
          heroFloating(`-${ev.damage}`, 'hit');
          pulseClass(hpEl, 'is-bumped');
          hapticCue('fail');
          sfx.play('warn');
        } else {
          sfx.play('place');
        }
      } else if (ev.type === 'enemy-guard') {
        enemyFloating(`+${ev.block} 盾`, 'block');
        lastMessage = `敌方获得 ${ev.block} 点护盾`;
        sfx.play('place');
      } else if (ev.type === 'enemy-charge') {
        enemyFloating(`力 +${ev.strength}`, 'buff');
        lastMessage = `敌方蓄力，之后攻击 +${ev.strength}`;
        sfx.play('warn');
      } else if (ev.type === 'enemy-heal') {
        enemyFloating(`+${ev.heal}`, 'heal');
        lastMessage = `敌方回复 ${ev.heal} 点生命`;
        sfx.play('tick');
      } else if (ev.type === 'enemy-defeated') {
        lastMessage = `击败「${ev.name}」，获得 ${ev.gold} 金币`;
        sfx.play('gold');
        pulseClass(goldEl, 'is-bumped');
        chrome.toast(`击败 ${ev.name}！+${ev.gold} 金币，选一张奖励牌`, 2000);
      } else if (ev.type === 'reward') {
        const card = cardsDungeonCard(ev.cardId);
        lastMessage = `「${card?.name ?? ev.cardId}」加入了牌组`;
        sfx.play('match');
      } else if (ev.type === 'floor') {
        lastMessage = `进入第 ${ev.floor} 层 · ${ev.name}${ev.boss ? '（首领）' : ''}`;
        sfx.play('open');
        chrome.toast(`第 ${ev.floor} 层 · ${ev.name}${ev.boss ? ' · 首领压阵' : ''}`, 1800);
      } else if (ev.type === 'heal') {
        lastMessage = `休整回复 ${ev.amount} 点生命`;
        heroFloating(`+${ev.amount}`, 'heal');
        sfx.play('match');
      } else if (ev.type === 'invalid') {
        sfx.play('bump');
      } else if (ev.type === 'won' || ev.type === 'lost') {
        const won = ev.type === 'won';
        lastMessage = won ? '通关成功！' : '生命归零，冒险结束';
        commitBest();
        if (won) {
          sfx.play(isNewBest ? 'record' : 'win');
          hapticCue(isNewBest ? 'record' : 'success');
        } else {
          sfx.play('over');
          hapticCue('fail');
        }
        showResultModal(won);
      }
    }
  }

  // ---------- rendering ----------

  function renderHand(): void {
    const spec = cardsDungeonDeckSpec(state.cfg.deck);
    handEl.dataset.mode = state.screen === 'battle' ? 'battle' : state.screen === 'reward' ? 'reward' : 'over';
    if (state.screen === 'battle') {
      const html = state.deck.hand
        .map((id, index) => {
          const card = cardsDungeonCard(id);
          if (!card) return '';
          const affordable = card.cost <= state.deck.energy;
          return `<button type="button" class="gcd-card is-${card.type}${affordable ? '' : ' is-locked'}" data-index="${index}" data-card-id="${card.id}" ${cardAttrs(card)} ${affordable ? '' : 'disabled'} aria-label="${card.name}，费用 ${card.cost}，${card.desc}"><span class="gcd-card__cost">${card.cost}</span><span class="gcd-card__glyph" aria-hidden="true">${cardGlyph(card)}</span><span class="gcd-card__name">${card.name}</span><span class="gcd-card__desc">${card.desc}</span></button>`;
        })
        .join('');
      handEl.innerHTML = html || `<div class="gcd-hand__empty">${spec.name}手里暂时没有牌了</div>`;
      return;
    }
    if (state.screen === 'reward') {
      const html = state.rewards
        .map((card, i) => {
          return `<button type="button" class="gcd-card is-reward is-${card.type}" data-reward-id="${card.id}" data-reward-index="${i}" data-card-id="${card.id}" ${cardAttrs(card)} aria-label="奖励牌 ${card.name}，费用 ${card.cost}，${card.desc}"><span class="gcd-card__ribbon">奖励 ${i + 1}</span><span class="gcd-card__cost">${card.cost}</span><span class="gcd-card__glyph" aria-hidden="true">${cardGlyph(card)}</span><span class="gcd-card__name">${card.name}</span><span class="gcd-card__desc">${card.desc}</span></button>`;
        })
        .join('');
      handEl.innerHTML = html || '<div class="gcd-hand__empty">没有可选奖励</div>';
      return;
    }
    handEl.innerHTML = `<div class="gcd-hand__empty">${state.screen === 'won' ? '地下城已清空' : '冒险已结束'}</div>`;
  }

  function syncDataset(): void {
    const summary = cardsDungeonSummary(state);
    const inBattle = state.screen === 'battle';
    const intent = currentEnemyIntent(state.enemy);
    stageEl.dataset.phase = state.screen;
    stageEl.dataset.deck = state.cfg.deck;
    stageEl.dataset.floors = state.cfg.floors;
    stageEl.dataset.hp = String(state.run.hp);
    stageEl.dataset.maxHp = String(state.run.maxHp);
    stageEl.dataset.block = String(state.deck.block);
    stageEl.dataset.energy = String(state.deck.energy);
    stageEl.dataset.maxEnergy = String(state.deck.maxEnergy);
    stageEl.dataset.floor = String(state.run.floor);
    stageEl.dataset.totalFloors = String(state.totalFloors);
    stageEl.dataset.turn = String(state.turn);
    stageEl.dataset.enemyId = state.enemy.id;
    stageEl.dataset.enemyHp = String(state.enemy.hp);
    stageEl.dataset.enemyMaxHp = String(state.enemy.maxHp);
    stageEl.dataset.enemyBlock = String(state.enemy.block);
    stageEl.dataset.enemyStrength = String(state.enemy.strength);
    stageEl.dataset.enemyBoss = state.enemy.boss ? '1' : '0';
    stageEl.dataset.intent = inBattle ? intent.kind : 'none';
    stageEl.dataset.intentValue = String(inBattle ? intentEffectiveValue(state.enemy) : 0);
    stageEl.dataset.hand = state.deck.hand.join(',');
    stageEl.dataset.rewards = state.rewards.map((r) => r.id).join(',');
    stageEl.dataset.drawPile = String(state.deck.draw.length);
    stageEl.dataset.discard = String(state.deck.discard.length);
    stageEl.dataset.deckSize = String(state.cards.length);
    stageEl.dataset.gold = String(state.goldEarned);
    stageEl.dataset.score = String(summary.score);
    stageEl.dataset.modalOpen = dialog.isOpen ? '1' : '0';
    stageEl.dataset.defeated = String(state.defeated.length);
  }

  function renderAll(): void {
    const spec = cardsDungeonDeckSpec(state.cfg.deck);
    const inBattle = state.screen === 'battle';

    setText(hpEl, `${state.run.hp}/${state.run.maxHp}`);
    setText(blockEl, String(state.deck.block));
    setText(energyEl, `${state.deck.energy}/${state.deck.maxEnergy}`);
    setText(floorEl, `${state.run.floor}/${state.totalFloors}`);

    setText(enemyGlyphEl, state.enemy.glyph);
    setText(enemyNameEl, state.enemy.name);
    setText(enemyBadgeEl, state.screen === 'battle' ? (state.enemy.boss ? '首领' : '守卫') : '已击败');
    enemyEl.classList.toggle('is-boss', state.enemy.boss);
    enemyEl.classList.toggle('is-cleared', !inBattle);
    const pct = state.enemy.maxHp > 0 ? Math.max(0, Math.min(100, (state.enemy.hp / state.enemy.maxHp) * 100)) : 0;
    enemyHpFillEl.style.width = `${pct}%`;
    setText(enemyHpTextEl, `${state.enemy.hp}/${state.enemy.maxHp}`);
    enemyBlockEl.hidden = state.enemy.block <= 0;
    setText(enemyBlockEl, `盾 ${state.enemy.block}`);
    enemyStrengthEl.hidden = state.enemy.strength <= 0;
    setText(enemyStrengthEl, `力 ${state.enemy.strength}`);

    if (inBattle) {
      const intent = currentEnemyIntent(state.enemy);
      intentEl.dataset.kind = intent.kind;
      intentEl.className = `gcd-intent gcd-intent--${intent.kind}`;
      setText(intentIconEl, INTENT_ICON[intent.kind] ?? '攻');
      setText(intentLabelEl, `意图：${intentLabel(state.enemy)}`);
    } else {
      intentEl.dataset.kind = 'none';
      intentEl.className = 'gcd-intent gcd-intent--none';
      setText(intentIconEl, INTENT_ICON.none ?? '清');
      setText(intentLabelEl, state.screen === 'reward' ? '本层已清除，选择一张奖励牌' : '对局结束');
    }

    setText(heroGlyphEl, spec.glyph);
    setText(heroNameEl, spec.name);
    setText(pileEl, `抽 ${state.deck.draw.length} · 弃 ${state.deck.discard.length} · 牌组 ${state.cards.length}`);
    setText(goldEl, `金币 ${state.goldEarned}`);

    renderHand();

    if (state.screen === 'battle') {
      setText(btnEnd, '结束回合');
      btnEnd.disabled = false;
    } else if (state.screen === 'reward') {
      setText(btnEnd, '先选一张奖励牌');
      btnEnd.disabled = true;
    } else {
      setText(btnEnd, '对局结束');
      btnEnd.disabled = true;
    }
    setText(logEl, lastMessage || '选择一张手牌开始战斗');
    syncDataset();
  }

  // ---------- flow ----------

  function commitBest(): void {
    const summary = cardsDungeonSummary(state);
    if (!best || summary.score > best.score) {
      best = { score: summary.score, floor: summary.floor, hp: summary.hp, won: state.screen === 'won' };
      store.save(bestSlotFor(config), best);
      isNewBest = true;
    }
  }

  function showResultModal(won: boolean): void {
    if (dialog.isOpen) return;
    const summary = cardsDungeonSummary(state);
    const spec = cardsDungeonDeckSpec(state.cfg.deck);
    setText(modalEyebrow, `${won ? 'DUNGEON CLEARED' : 'ADVENTURE OVER'}${isNewBest ? ' · NEW BEST' : ''}`);
    setText(modalTitle, won ? `通关成功！${state.totalFloors} 层` : `倒在第 ${summary.floor} 层`);
    setText(
      modalText,
      `${spec.name} · ${state.totalFloors} 层挑战｜击败 ${summary.defeated}/${state.totalFloors} 位敌人 · 牌组 ${summary.deckSize} 张 · 金币 ${state.goldEarned} · 生命 ${summary.hp}/${summary.maxHp}｜共 ${state.turnsTotal} 回合`,
    );
    setText(modalScore, String(summary.score));
    setText(modalBest, best ? `${best.score} · 第 ${best.floor} 层${best.won ? ' · 通关' : ''}` : '—');
    setText(modalPrimary, '再来一局');
    setText(modalSecondary, '换个卡组');
    dialog.open();
  }

  function newGame(override?: Partial<ConfigCardsDungeon>): void {
    config = normalizeConfigCardsDungeon({ ...config, ...(override ?? {}) });
    state = createStateCardsDungeon(config, newSeed());
    best = sanitizeBest(store.load<unknown>(bestSlotFor(config), null));
    isNewBest = false;
    lastMessage = '';
    dialog.close();
    const spec = cardsDungeonDeckSpec(state.cfg.deck);
    chrome.toast(`${spec.name} · ${cardsDungeonFloorsCount(config.floors ?? 'three')} 层 — ${spec.subtitle}`, 2400);
    renderAll();
  }

  function act(action: ActionCardsDungeon): void {
    if (dialog.isOpen) return;
    const res = dispatchCardsDungeon(state, action);
    state = res.state;
    handleEvents(res.events);
    renderAll();
  }

  // ---------- input ----------

  handEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('button[data-index], button[data-reward-id]');
    if (!btn || btn.disabled) return;
    sfx.unlock();
    if (btn.dataset.rewardId) {
      act({ type: 'choose', rewardId: btn.dataset.rewardId });
    } else if (btn.dataset.index !== undefined) {
      act({ type: 'play', index: Number(btn.dataset.index) });
    }
  });
  btnEnd.addEventListener('click', () => {
    sfx.unlock();
    if (state.screen !== 'battle') return;
    sfx.play('click');
    act({ type: 'endTurn' });
  });
  modalPrimary.addEventListener('click', () => {
    sfx.play('click');
    newGame();
  });
  modalSecondary.addEventListener('click', () => {
    sfx.play('click');
    const idx = DECK_ORDER.indexOf(config.deck ?? 'blade');
    newGame({ deck: DECK_ORDER[(idx + 1) % DECK_ORDER.length]! });
  });
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || dialog.isOpen) return;
    const k = e.key.toLowerCase();
    if (state.screen !== 'battle') return;
    if (k >= '1' && k <= '5') {
      const idx = Number(k) - 1;
      if (idx < state.deck.hand.length) {
        e.preventDefault();
        const card = cardsDungeonCard(state.deck.hand[idx]!);
        if (card && card.cost <= state.deck.energy) act({ type: 'play', index: idx });
      }
    } else if (k === 'e') {
      e.preventDefault();
      sfx.play('click');
      act({ type: 'endTurn' });
    }
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });

  newGame();
}