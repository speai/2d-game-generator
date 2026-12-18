import { Rng } from '@games/core';
import { DECK_CARD_POOL, STARTER_DECK, createDeckState, endTurn, playCard, type CardDef, type DeckState } from '@games/deck';
import { advanceFloor, createRun, damageRun, healRun, pickRewards, statValue, takeReward, type RogueReward, type RogueRunState } from '@games/roguelike';

export type HeroClass = 'warrior' | 'mage';
export type CardsDifficulty = 'normal' | 'hard';

export interface ConfigCardsRoguelike {
  hero?: HeroClass;
  difficulty?: CardsDifficulty;
}

export interface ResolvedCardsConfig {
  hero: HeroClass;
  difficulty: CardsDifficulty;
}

export interface EnemyState {
  name: string;
  hp: number;
  maxHp: number;
  attack: number;
}

export interface StateCardsRoguelike {
  cfg: ResolvedCardsConfig;
  run: RogueRunState;
  deck: DeckState;
  enemy: EnemyState;
  screen: 'battle' | 'reward' | 'won' | 'lost';
  rewards: RogueReward[];
  turn: number;
  catalog: CardDef[];
}

export type ActionCardsRoguelike =
  | { type: 'play'; index: number }
  | { type: 'endTurn' }
  | { type: 'choose'; rewardId: string };

export type EventCardsRoguelike =
  | { type: 'played'; cardId: string; damage: number; block: number }
  | { type: 'invalid' }
  | { type: 'enemy-hit'; damage: number }
  | { type: 'enemy-turn'; damage: number }
  | { type: 'victory'; rewardIds: string[] }
  | { type: 'reward'; rewardId: string }
  | { type: 'won' }
  | { type: 'lost' };

export interface ResultCardsRoguelike {
  state: StateCardsRoguelike;
  events: EventCardsRoguelike[];
}

const ENEMY_NAMES = ['史莱姆', '骷髅兵', '石像鬼', '暗影法师', '深渊领主'];

export function normalizeConfigCards(cfg: ConfigCardsRoguelike = {}): ResolvedCardsConfig {
  return {
    hero: cfg.hero === 'mage' ? 'mage' : 'warrior',
    difficulty: cfg.difficulty === 'hard' ? 'hard' : 'normal',
  };
}

function enemyFor(cfg: ResolvedCardsConfig, floor: number): EnemyState {
  const baseHp = (24 + floor * 12) * (cfg.difficulty === 'hard' ? 1.35 : 1);
  const hp = Math.round(baseHp);
  return {
    name: ENEMY_NAMES[Math.min(ENEMY_NAMES.length - 1, floor - 1)] ?? '敌人',
    hp,
    maxHp: hp,
    attack: Math.round((5 + floor * 2) * (cfg.difficulty === 'hard' ? 1.25 : 1)),
  };
}

function freshDeck(cfg: ResolvedCardsConfig, run: RogueRunState): DeckState {
  const ids = STARTER_DECK.map((c) => c.id);
  if (cfg.hero === 'mage') ids.push('fireball');
  const seed = (run.seed + run.floor * 7919 + run.rngState) >>> 0;
  return createDeckState(ids, seed, { maxEnergy: cfg.hero === 'mage' ? 4 : 3, handSize: 5 });
}

function bumpRunRng(run: RogueRunState): RogueRunState {
  const rng = new Rng(run.rngState);
  rng.next();
  return { ...run, rngState: rng.state };
}

function startBattle(state: StateCardsRoguelike, run: RogueRunState): StateCardsRoguelike {
  const cfg = state.cfg;
  const catalog = state.catalog.slice();
  if (cfg.hero === 'mage' && !catalog.some((c) => c.id === 'fireball')) catalog.push(...DECK_CARD_POOL.filter((c) => c.id === 'fireball'));
  return {
    ...state,
    run,
    deck: freshDeck(cfg, run),
    enemy: enemyFor(cfg, run.floor),
    screen: 'battle',
    rewards: [],
    turn: 1,
    catalog,
  };
}

export function createStateCardsRoguelike(cfg: ConfigCardsRoguelike = {}, seed = 1): StateCardsRoguelike {
  const r = normalizeConfigCards(cfg);
  let run = createRun(seed, { maxHp: r.hero === 'mage' ? 32 : 42, floors: 3 });
  if (r.hero === 'warrior') {
    run = { ...run, modifiers: [{ id: 'warrior-training', label: '战士训练', stat: 'damage', kind: 'add', value: 2 }] };
  } else {
    run = { ...run, modifiers: [{ id: 'mage-focus', label: '法师专注', stat: 'damage', kind: 'add', value: 1 }] };
  }
  const base = {
    cfg: r,
    run,
    deck: freshDeck(r, run),
    enemy: enemyFor(r, 1),
    screen: 'battle' as const,
    rewards: [],
    turn: 1,
    catalog: DECK_CARD_POOL.slice(),
  };
  return base;
}

export function dispatchCardsRoguelike(state: StateCardsRoguelike, action: ActionCardsRoguelike): ResultCardsRoguelike {
  if (action.type === 'play') {
    if (state.screen !== 'battle') return { state, events: [{ type: 'invalid' }] };
    const res = playCard(state.deck, action.index, state.catalog);
    if (!res.ok || !res.cardId) return { state, events: [{ type: 'invalid' }] };
    const events: EventCardsRoguelike[] = [{ type: 'played', cardId: res.cardId, damage: 0, block: 0 }];
    let run = state.run;
    let enemy = { ...state.enemy };
    if (res.damage > 0) {
      const dmg = Math.max(1, Math.round(statValue(run, 'damage', res.damage)));
      enemy.hp = Math.max(0, enemy.hp - dmg);
      events[0] = { type: 'played', cardId: res.cardId, damage: dmg, block: res.block };
      events.push({ type: 'enemy-hit', damage: dmg });
    } else if (res.block > 0) {
      events[0] = { type: 'played', cardId: res.cardId, damage: 0, block: res.block };
    }
    if (enemy.hp <= 0) {
      run = { ...run, gold: run.gold + 6 + run.floor * 3 };
      const picked = pickRewards(run, 3);
      run = picked.state;
      events.push({ type: 'victory', rewardIds: picked.rewards.map((r) => r.id) });
      return { state: { ...state, run, deck: res.state, enemy, screen: 'reward', rewards: picked.rewards }, events };
    }
    return { state: { ...state, run, deck: res.state, enemy }, events };
  }
  if (action.type === 'endTurn') {
    if (state.screen !== 'battle') return { state, events: [{ type: 'invalid' }] };
    const enemyAtk = state.enemy.attack;
    const blocked = Math.min(state.deck.block, enemyAtk);
    const dmg = Math.max(0, enemyAtk - blocked);
    let run = damageRun(state.run, dmg);
    const events: EventCardsRoguelike[] = [{ type: 'enemy-turn', damage: dmg }];
    if (run.status === 'dead') {
      events.push({ type: 'lost' });
      return { state: { ...state, run, screen: 'lost' }, events };
    }
    const ended = endTurn(state.deck);
    return { state: { ...state, run, deck: ended.state, turn: state.turn + 1 }, events };
  }
  // choose reward
  if (state.screen !== 'reward') return { state, events: [{ type: 'invalid' }] };
  const reward = state.rewards.find((r) => r.id === action.rewardId);
  if (!reward) return { state, events: [{ type: 'invalid' }] };
  let run = takeReward(state.run, reward);
  // reward card for flavour: every reward also adds a card (except healing bread)
  let deck = state.deck;
  if (reward.id === 'whetstone') deck = { ...deck, discard: [...deck.discard, 'twin-slash'] };
  if (reward.id === 'iron-plate' || reward.id === 'tower-shield') deck = { ...deck, discard: [...deck.discard, 'iron-wall'] };
  run = bumpRunRng(run);
  run = advanceFloor(run);
  const events: EventCardsRoguelike[] = [{ type: 'reward', rewardId: reward.id }];
  if (run.status === 'victory') {
    events.push({ type: 'won' });
    return { state: { ...state, run, deck, screen: 'won', rewards: [] }, events };
  }
  const nextState = startBattle({ ...state, deck }, run);
  return { state: nextState, events };
}

export function cardsScore(state: StateCardsRoguelike): number {
  return state.run.floor * 100 + state.run.gold + state.deck.damageDealt;
}

export function healBetweenFloors(state: StateCardsRoguelike, amount = 0): StateCardsRoguelike {
  return { ...state, run: healRun(state.run, amount) };
}