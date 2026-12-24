import { Rng } from '@games/core';
import {
  addCardToDiscard,
  cardDef,
  createDeckState,
  endTurn,
  playCard,
  type CardDef,
  type CardType,
  type DeckState,
} from '@games/deck';
export type { CardDef, CardType };
import {
  addGold,
  advanceFloor,
  createRun,
  damageRun,
  healRun,
  pickUpgradeOptions,
  type RogueRunState,
} from '@games/roguelike';

export type DungeonDeckId = 'blade' | 'arcane' | 'ranger';
export type DungeonFloorsOpt = 'three' | 'five' | 'seven';

export interface ConfigCardsDungeon {
  deck?: DungeonDeckId;
  floors?: DungeonFloorsOpt;
}

export interface ResolvedCardsDungeonConfig {
  deck: DungeonDeckId;
  floors: DungeonFloorsOpt;
}

export interface DungeonDeckSpec {
  id: DungeonDeckId;
  name: string;
  glyph: string;
  subtitle: string;
  maxHp: number;
  energy: number;
  handSize: number;
  starter: readonly string[];
  rewardPool: readonly string[];
}

const BLADE_STARTER = ['blade-slash', 'blade-slash', 'blade-slash', 'blade-slash', 'blade-slash', 'blade-guard', 'blade-guard', 'blade-guard', 'blade-guard', 'blade-sweep'];
const ARCANE_STARTER = ['arcane-spark', 'arcane-spark', 'arcane-spark', 'arcane-spark', 'arcane-ward', 'arcane-ward', 'arcane-ward', 'arcane-bolt', 'arcane-bolt', 'arcane-meditate'];
const RANGER_STARTER = ['ranger-shot', 'ranger-shot', 'ranger-shot', 'ranger-shot', 'ranger-dodge', 'ranger-dodge', 'ranger-dodge', 'ranger-volley', 'ranger-volley', 'ranger-focus'];

export const CARDS_DUNGEON_CARDS: readonly CardDef[] = [
  // ── 剑侍 · 近战与格挡 ──────────────────────────────────────────────
  { id: 'blade-slash', name: '斩击', cost: 1, type: 'attack', value: 6, desc: '造成 6 点伤害' },
  { id: 'blade-guard', name: '架势', cost: 1, type: 'skill', value: 0, block: 5, desc: '获得 5 点护盾' },
  { id: 'blade-sweep', name: '回风斩', cost: 2, type: 'attack', value: 13, desc: '造成 13 点伤害' },
  { id: 'blade-flurry', name: '连刺', cost: 1, type: 'attack', value: 4, hits: 2, desc: '造成 4 点伤害两次' },
  { id: 'blade-riposte', name: '反击架势', cost: 1, type: 'skill', value: 0, block: 5, draw: 1, desc: '获得 5 点护盾，抽 1 张牌' },
  { id: 'blade-heavy', name: '裂空重斩', cost: 2, type: 'attack', value: 17, desc: '造成 17 点伤害' },
  { id: 'blade-cry', name: '战吼', cost: 1, type: 'skill', value: 0, block: 3, heal: 3, desc: '回复 3 点生命，获得 3 点护盾' },
  { id: 'blade-eclipse', name: '月蚀斩', cost: 3, type: 'attack', value: 25, desc: '造成 25 点伤害' },
  { id: 'blade-iron', name: '铁衣', cost: 1, type: 'skill', value: 0, block: 9, exhaust: true, desc: '获得 9 点护盾，消耗' },

  // ── 符师 · 抽牌与回能 ──────────────────────────────────────────────
  { id: 'arcane-spark', name: '火花', cost: 1, type: 'attack', value: 4, draw: 1, desc: '造成 4 点伤害，抽 1 张牌' },
  { id: 'arcane-ward', name: '灵盾', cost: 1, type: 'skill', value: 0, block: 4, desc: '获得 4 点护盾' },
  { id: 'arcane-bolt', name: '星符', cost: 2, type: 'attack', value: 12, desc: '造成 12 点伤害' },
  { id: 'arcane-fireball', name: '炎符', cost: 2, type: 'attack', value: 16, desc: '造成 16 点伤害' },
  { id: 'arcane-meditate', name: '冥想', cost: 0, type: 'skill', value: 0, draw: 1, energyGain: 1, exhaust: true, desc: '获得 1 点能量，抽 1 张牌，消耗' },
  { id: 'arcane-spring', name: '回春符', cost: 1, type: 'skill', value: 0, heal: 7, draw: 1, desc: '回复 7 点生命，抽 1 张牌' },
  { id: 'arcane-frost', name: '霜环', cost: 1, type: 'skill', value: 0, block: 6, draw: 1, desc: '获得 6 点护盾，抽 1 张牌' },
  { id: 'arcane-thunder', name: '落雷', cost: 2, type: 'attack', value: 19, desc: '造成 19 点伤害' },
  { id: 'arcane-meteor', name: '天火', cost: 3, type: 'attack', value: 27, desc: '造成 27 点伤害' },

  // ── 游侠 · 连射与灵活 ──────────────────────────────────────────────
  { id: 'ranger-shot', name: '快射', cost: 1, type: 'attack', value: 5, desc: '造成 5 点伤害' },
  { id: 'ranger-dodge', name: '闪步', cost: 1, type: 'skill', value: 0, block: 4, draw: 1, desc: '获得 4 点护盾，抽 1 张牌' },
  { id: 'ranger-volley', name: '双矢', cost: 1, type: 'attack', value: 3, hits: 2, desc: '造成 3 点伤害两次' },
  { id: 'ranger-pierce', name: '穿云箭', cost: 1, type: 'attack', value: 8, desc: '造成 8 点伤害' },
  { id: 'ranger-trap', name: '荆棘陷阱', cost: 1, type: 'skill', value: 0, block: 7, heal: 2, desc: '获得 7 点护盾，回复 2 点生命' },
  { id: 'ranger-mark', name: '标记', cost: 0, type: 'skill', value: 0, draw: 1, desc: '抽 1 张牌' },
  { id: 'ranger-rain', name: '箭雨', cost: 2, type: 'attack', value: 4, hits: 3, desc: '造成 4 点伤害三次' },
  { id: 'ranger-focus', name: '凝神', cost: 1, type: 'skill', value: 0, heal: 4, draw: 1, desc: '回复 4 点生命，抽 1 张牌' },
  { id: 'ranger-giant', name: '巨兽猎手', cost: 2, type: 'attack', value: 18, desc: '造成 18 点伤害' },
];

export const CARDS_DUNGEON_DECKS: Record<DungeonDeckId, DungeonDeckSpec> = {
  blade: {
    id: 'blade',
    name: '剑侍',
    glyph: '剑',
    subtitle: '稳健近战 · 攻守兼备',
    maxHp: 48,
    energy: 3,
    handSize: 5,
    starter: BLADE_STARTER,
    rewardPool: ['blade-flurry', 'blade-riposte', 'blade-heavy', 'blade-cry', 'blade-eclipse', 'blade-iron'],
  },
  arcane: {
    id: 'arcane',
    name: '符师',
    glyph: '符',
    subtitle: '四格能量 · 抽牌连击',
    maxHp: 38,
    energy: 4,
    handSize: 5,
    starter: ARCANE_STARTER,
    rewardPool: ['arcane-fireball', 'arcane-spring', 'arcane-frost', 'arcane-thunder', 'arcane-meteor'],
  },
  ranger: {
    id: 'ranger',
    name: '游侠',
    glyph: '弓',
    subtitle: '多段连射 · 灵动续航',
    maxHp: 42,
    energy: 3,
    handSize: 5,
    starter: RANGER_STARTER,
    rewardPool: ['ranger-pierce', 'ranger-trap', 'ranger-mark', 'ranger-rain', 'ranger-giant'],
  },
};

export type IntentKind = 'attack' | 'guard' | 'charge' | 'drain';

export interface EnemyIntentDef {
  kind: IntentKind;
  value: number;
  /** For drain: HP the enemy restores when the intent resolves. */
  heal?: number;
}

export interface EnemyDef {
  id: string;
  name: string;
  glyph: string;
  boss: boolean;
  hp: number;
  pattern: readonly EnemyIntentDef[];
}

export const DUNGEON_ENEMIES: readonly EnemyDef[] = [
  {
    id: 'moss-slime',
    name: '青苔史莱姆',
    glyph: '苔',
    boss: false,
    hp: 30,
    pattern: [
      { kind: 'attack', value: 5 },
      { kind: 'attack', value: 5 },
      { kind: 'guard', value: 6 },
    ],
  },
  {
    id: 'lantern-wisp',
    name: '提灯幽魂',
    glyph: '灯',
    boss: false,
    hp: 38,
    pattern: [
      { kind: 'attack', value: 6 },
      { kind: 'guard', value: 6 },
      { kind: 'charge', value: 2 },
      { kind: 'attack', value: 6 },
    ],
  },
  {
    id: 'clock-knight',
    name: '钟楼守卫',
    glyph: '钟',
    boss: true,
    hp: 56,
    pattern: [
      { kind: 'attack', value: 7 },
      { kind: 'guard', value: 7 },
      { kind: 'attack', value: 10 },
    ],
  },
  {
    id: 'thorn-imp',
    name: '荆棘小妖',
    glyph: '棘',
    boss: false,
    hp: 46,
    pattern: [
      { kind: 'attack', value: 7 },
      { kind: 'guard', value: 6 },
      { kind: 'attack', value: 8 },
    ],
  },
  {
    id: 'star-scribe',
    name: '星穹司书',
    glyph: '书',
    boss: true,
    hp: 72,
    pattern: [
      { kind: 'attack', value: 8 },
      { kind: 'guard', value: 9 },
      { kind: 'drain', value: 8, heal: 6 },
    ],
  },
  {
    id: 'ash-golem',
    name: '灰烬魔像',
    glyph: '烬',
    boss: false,
    hp: 58,
    pattern: [
      { kind: 'attack', value: 8 },
      { kind: 'guard', value: 10 },
      { kind: 'attack', value: 11 },
    ],
  },
  {
    id: 'night-archon',
    name: '永夜塔主',
    glyph: '夜',
    boss: true,
    hp: 92,
    pattern: [
      { kind: 'attack', value: 10 },
      { kind: 'guard', value: 11 },
      { kind: 'charge', value: 2 },
      { kind: 'drain', value: 10, heal: 8 },
    ],
  },
];

const ROSTERS: Record<DungeonFloorsOpt, readonly number[]> = {
  three: [0, 1, 2],
  five: [0, 1, 3, 5, 4],
  seven: [0, 1, 3, 5, 2, 4, 6],
};

export interface EnemyState {
  id: string;
  name: string;
  glyph: string;
  boss: boolean;
  hp: number;
  maxHp: number;
  block: number;
  strength: number;
  pattern: EnemyIntentDef[];
  intentIndex: number;
}

export interface StateCardsDungeon {
  cfg: ResolvedCardsDungeonConfig;
  run: RogueRunState;
  /** Master deck used to rebuild a fresh shuffle at the start of every floor. */
  cards: string[];
  deck: DeckState;
  enemy: EnemyState;
  screen: 'battle' | 'reward' | 'won' | 'lost';
  rewards: CardDef[];
  totalFloors: number;
  turn: number;
  turnsTotal: number;
  goldEarned: number;
  lastGold: number;
  defeated: string[];
}

export type ActionCardsDungeon =
  | { type: 'play'; index: number }
  | { type: 'endTurn' }
  | { type: 'choose'; rewardId: string };

export type EventCardsDungeon =
  | { type: 'played'; cardId: string; damage: number; block: number; heal: number; drawn: number; energyGain: number }
  | { type: 'enemy-hit'; blocked: number; damage: number; hpLeft: number }
  | { type: 'enemy-turn'; intent: EnemyIntentDef; effective: number; absorbed: number; damage: number }
  | { type: 'enemy-guard'; block: number }
  | { type: 'enemy-charge'; strength: number }
  | { type: 'enemy-heal'; heal: number }
  | { type: 'enemy-defeated'; name: string; gold: number }
  | { type: 'reward'; cardId: string }
  | { type: 'floor'; floor: number; name: string; boss: boolean }
  | { type: 'heal'; amount: number }
  | { type: 'invalid'; reason: 'not-battle' | 'bad-card' | 'not-reward' | 'unknown-reward' }
  | { type: 'won' }
  | { type: 'lost' };

export interface ResultCardsDungeon {
  state: StateCardsDungeon;
  events: EventCardsDungeon[];
}

export function normalizeConfigCardsDungeon(cfg: ConfigCardsDungeon = {}): ResolvedCardsDungeonConfig {
  return {
    deck: cfg.deck === 'arcane' || cfg.deck === 'ranger' ? cfg.deck : 'blade',
    floors: cfg.floors === 'five' || cfg.floors === 'seven' ? cfg.floors : 'three',
  };
}

export function cardsDungeonFloorsCount(opt: DungeonFloorsOpt): number {
  return opt === 'seven' ? 7 : opt === 'five' ? 5 : 3;
}

export function cardsDungeonDeckSpec(id: DungeonDeckId): DungeonDeckSpec {
  return CARDS_DUNGEON_DECKS[id];
}

export function cardsDungeonCard(id: string): CardDef | undefined {
  return cardDef(id, CARDS_DUNGEON_CARDS);
}

export function cardsDungeonIntent(deckId: DungeonDeckId): readonly string[] {
  return CARDS_DUNGEON_DECKS[deckId].rewardPool;
}

function enemyFor(floors: DungeonFloorsOpt, floor: number): EnemyState {
  const roster = ROSTERS[floors];
  const idx = roster[Math.min(roster.length, Math.max(1, floor)) - 1] ?? 0;
  const def = DUNGEON_ENEMIES[idx] as EnemyDef;
  const finalFloor = floor >= roster.length;
  const hp = Math.round(def.hp * (def.boss && finalFloor ? 1.12 : 1));
  return {
    id: def.id,
    name: def.name,
    glyph: def.glyph,
    boss: def.boss,
    hp,
    maxHp: hp,
    block: 0,
    strength: 0,
    pattern: def.pattern.map((p) => ({ ...p })),
    intentIndex: 0,
  };
}

export function currentEnemyIntent(enemy: EnemyState): EnemyIntentDef {
  const p = enemy.pattern[enemy.intentIndex % enemy.pattern.length];
  return p ? { ...p } : { kind: 'attack', value: 0 };
}

/** Effective value shown to the player: attack / drain add the enemy's strength. */
export function intentEffectiveValue(enemy: EnemyState): number {
  const it = currentEnemyIntent(enemy);
  return it.kind === 'attack' || it.kind === 'drain' ? it.value + enemy.strength : it.value;
}

export function intentLabel(enemy: EnemyState): string {
  const it = currentEnemyIntent(enemy);
  const v = intentEffectiveValue(enemy);
  if (it.kind === 'attack') return `攻击 ${v}`;
  if (it.kind === 'guard') return `防御 ${v}`;
  if (it.kind === 'charge') return `蓄力 +${v}`;
  return `吸取 ${v}`;
}

function freshBattle(cfg: ResolvedCardsDungeonConfig, run: RogueRunState, cards: string[], floor: number): { deck: DeckState; enemy: EnemyState; turn: number } {
  const spec = cardsDungeonDeckSpec(cfg.deck);
  const seed = (run.seed + floor * 7919 + 17) >>> 0;
  return {
    deck: createDeckState(cards, seed, { maxEnergy: spec.energy, handSize: spec.handSize }),
    enemy: enemyFor(cfg.floors, floor),
    turn: 1,
  };
}

export function createStateCardsDungeon(cfg: ConfigCardsDungeon = {}, seed = 1): StateCardsDungeon {
  const r = normalizeConfigCardsDungeon(cfg);
  const spec = cardsDungeonDeckSpec(r.deck);
  const totalFloors = cardsDungeonFloorsCount(r.floors);
  let run = createRun(seed, { maxHp: spec.maxHp, floors: totalFloors, gold: 0 });
  // Persist a dedicated RNG stream for reward drafts, decoupled from floor progression.
  const rng = new Rng((seed ^ 0x9e3779b9) >>> 0);
  run = { ...run, rngState: rng.state };
  const cards = spec.starter.slice();
  const battle = freshBattle(r, run, cards, 1);
  return {
    cfg: r,
    run,
    cards,
    deck: battle.deck,
    enemy: battle.enemy,
    screen: 'battle',
    rewards: [],
    totalFloors,
    turn: 1,
    turnsTotal: 0,
    goldEarned: 0,
    lastGold: 0,
    defeated: [],
  };
}

export function dispatchCardsDungeon(state: StateCardsDungeon, action: ActionCardsDungeon): ResultCardsDungeon {
  if (action.type === 'play') {
    if (state.screen !== 'battle') return { state, events: [{ type: 'invalid', reason: 'not-battle' }] };
    const res = playCard(state.deck, action.index, CARDS_DUNGEON_CARDS);
    if (!res.ok || !res.cardId) return { state, events: [{ type: 'invalid', reason: 'bad-card' }] };
    let run = res.heal > 0 ? healRun(state.run, res.heal) : state.run;
    let enemy: EnemyState = { ...state.enemy };
    const events: EventCardsDungeon[] = [
      { type: 'played', cardId: res.cardId, damage: res.damage, block: res.block, heal: res.heal, drawn: res.drawn.length, energyGain: res.energyGain },
    ];
    if (res.heal > 0) events.push({ type: 'heal', amount: Math.min(res.heal, run.maxHp - state.run.hp) });
    if (res.damage > 0) {
      const blocked = Math.min(enemy.block, res.damage);
      enemy.block -= blocked;
      const hpDmg = res.damage - blocked;
      enemy.hp = Math.max(0, enemy.hp - hpDmg);
      events.push({ type: 'enemy-hit', blocked, damage: hpDmg, hpLeft: enemy.hp });
    }
    if (enemy.hp <= 0) {
      const gold = 8 + run.floor * 4;
      run = addGold(run, gold);
      const draft = pickUpgradeOptions(run.rngState, specRewardPool(state.cfg.deck), 3);
      run = { ...run, rngState: draft.rngState };
      events.push({ type: 'enemy-defeated', name: enemy.name, gold });
      const next: StateCardsDungeon = {
        ...state,
        run,
        deck: res.state,
        enemy,
        screen: 'reward',
        rewards: draft.options,
        turnsTotal: state.turnsTotal + 1,
        goldEarned: state.goldEarned + gold,
        lastGold: gold,
        defeated: [...state.defeated, enemy.name],
      };
      return { state: next, events };
    }
    return { state: { ...state, run, deck: res.state, enemy }, events };
  }

  if (action.type === 'endTurn') {
    if (state.screen !== 'battle') return { state, events: [{ type: 'invalid', reason: 'not-battle' }] };
    const intent = currentEnemyIntent(state.enemy);
    const effective = intentEffectiveValue(state.enemy);
    const enemy: EnemyState = { ...state.enemy, pattern: state.enemy.pattern.map((p) => ({ ...p })), block: 0 };
    let run = state.run;
    const events: EventCardsDungeon[] = [];
    let absorbed = 0;
    let damage = 0;
    if (intent.kind === 'attack' || intent.kind === 'drain') {
      absorbed = Math.min(state.deck.block, effective);
      damage = Math.max(0, effective - absorbed);
      run = damageRun(run, damage);
      if (intent.kind === 'drain' && damage > 0) {
        const before = enemy.hp;
        enemy.hp = Math.min(enemy.maxHp, enemy.hp + (intent.heal ?? 0));
        events.push({ type: 'enemy-heal', heal: enemy.hp - before });
      }
    } else if (intent.kind === 'guard') {
      enemy.block += effective;
      events.push({ type: 'enemy-guard', block: enemy.block });
    } else {
      enemy.strength += effective;
      events.push({ type: 'enemy-charge', strength: enemy.strength });
    }
    events.unshift({ type: 'enemy-turn', intent, effective, absorbed, damage });
    if (run.status === 'dead') {
      events.push({ type: 'lost' });
      return { state: { ...state, run, enemy, screen: 'lost', rewards: [] }, events };
    }
    const ended = endTurn(state.deck);
    enemy.intentIndex = (enemy.intentIndex + 1) % enemy.pattern.length;
    return {
      state: {
        ...state,
        run,
        deck: ended.state,
        enemy,
        turn: state.turn + 1,
        turnsTotal: state.turnsTotal + 1,
      },
      events,
    };
  }

  if (action.type === 'choose') {
    if (state.screen !== 'reward') return { state, events: [{ type: 'invalid', reason: 'not-reward' }] };
    const reward = state.rewards.find((c) => c.id === action.rewardId);
    if (!reward) return { state, events: [{ type: 'invalid', reason: 'unknown-reward' }] };
    const cards = [...state.cards, reward.id];
    let run = advanceFloor(state.run);
    const events: EventCardsDungeon[] = [{ type: 'reward', cardId: reward.id }];
    if (run.status === 'victory') {
      events.push({ type: 'won' });
      return {
        state: {
          ...state,
          run,
          cards,
          deck: addCardToDiscard(state.deck, reward.id),
          screen: 'won',
          rewards: [],
          turnsTotal: state.turnsTotal + 1,
        },
        events,
      };
    }
    const healedRun = healRun(run, 6);
    const healed = healedRun.hp - run.hp;
    run = healedRun;
    if (healed > 0) events.push({ type: 'heal', amount: healed });
    const battle = freshBattle(state.cfg, run, cards, run.floor);
    events.push({ type: 'floor', floor: run.floor, name: battle.enemy.name, boss: battle.enemy.boss });
    return {
      state: {
        ...state,
        run,
        cards,
        deck: battle.deck,
        enemy: battle.enemy,
        screen: 'battle',
        rewards: [],
        turn: 1,
        turnsTotal: state.turnsTotal + 1,
      },
      events,
    };
  }
  return { state, events: [{ type: 'invalid', reason: 'bad-card' }] };
}

function specRewardPool(deckId: DungeonDeckId): CardDef[] {
  const spec = cardsDungeonDeckSpec(deckId);
  // Build fresh objects so the draft helper cannot accidentally share array references;
  // reward cards are returned as plain CardDef copies.
  return spec.rewardPool.map((id) => ({ ...(cardsDungeonCard(id) as CardDef) }));
}

export function cardsDungeonScore(state: StateCardsDungeon): number {
  const winBonus = state.screen === 'won' ? 200 : 0;
  return state.run.floor * 120 + state.run.gold * 2 + state.deck.damageDealt + state.run.hp * 3 + winBonus;
}

export function cardsDungeonSummary(state: StateCardsDungeon): {
  score: number;
  floor: number;
  totalFloors: number;
  hp: number;
  maxHp: number;
  deckSize: number;
  defeated: number;
} {
  return {
    score: cardsDungeonScore(state),
    floor: state.run.floor,
    totalFloors: state.totalFloors,
    hp: state.run.hp,
    maxHp: state.run.maxHp,
    deckSize: state.cards.length,
    defeated: state.defeated.length,
  };
}