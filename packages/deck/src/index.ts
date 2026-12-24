import { Rng } from '@games/core';

export type CardType = 'attack' | 'skill' | 'power';

export interface CardDef {
  id: string;
  name: string;
  cost: number;
  type: CardType;
  value: number;
  block?: number;
  hits?: number;
  exhaust?: boolean;
  /** Optional utility effects (0.33.0): restore hero HP / draw cards / refund energy. */
  heal?: number;
  draw?: number;
  energyGain?: number;
  desc: string;
}

export interface DeckState {
  seed: number;
  rngState: number;
  draw: string[];
  hand: string[];
  discard: string[];
  exhaust: string[];
  energy: number;
  maxEnergy: number;
  handSize: number;
  block: number;
  played: number;
  damageDealt: number;
}

export interface PlayResult {
  state: DeckState;
  ok: boolean;
  error?: 'not-enough-energy' | 'invalid-index' | 'unknown-card';
  damage: number;
  block: number;
  cardId?: string;
  /** Utility effects resolved by playCard (0.33.0); callers without these cards simply ignore them. */
  heal: number;
  drawn: string[];
  energyGain: number;
}

export interface EndTurnResult {
  state: DeckState;
  drawn: string[];
}

export const STARTER_DECK: readonly CardDef[] = [
  { id: 'strike', name: '打击', cost: 1, type: 'attack', value: 6, desc: '造成 6 点伤害' },
  { id: 'strike', name: '打击', cost: 1, type: 'attack', value: 6, desc: '造成 6 点伤害' },
  { id: 'strike', name: '打击', cost: 1, type: 'attack', value: 6, desc: '造成 6 点伤害' },
  { id: 'strike', name: '打击', cost: 1, type: 'attack', value: 6, desc: '造成 6 点伤害' },
  { id: 'strike', name: '打击', cost: 1, type: 'attack', value: 6, desc: '造成 6 点伤害' },
  { id: 'defend', name: '防御', cost: 1, type: 'skill', value: 0, block: 5, desc: '获得 5 点护盾' },
  { id: 'defend', name: '防御', cost: 1, type: 'skill', value: 0, block: 5, desc: '获得 5 点护盾' },
  { id: 'defend', name: '防御', cost: 1, type: 'skill', value: 0, block: 5, desc: '获得 5 点护盾' },
  { id: 'defend', name: '防御', cost: 1, type: 'skill', value: 0, block: 5, desc: '获得 5 点护盾' },
  { id: 'bash', name: '重击', cost: 2, type: 'attack', value: 10, desc: '造成 10 点伤害' },
];

export const DECK_CARD_POOL: readonly CardDef[] = [
  ...STARTER_DECK,
  { id: 'twin-slash', name: '连斩', cost: 1, type: 'attack', value: 4, hits: 2, desc: '造成 4 点伤害两次' },
  { id: 'iron-wall', name: '铁壁', cost: 2, type: 'skill', value: 0, block: 12, desc: '获得 12 点护盾' },
  { id: 'fury', name: '战意', cost: 1, type: 'power', value: 0, block: 2, exhaust: true, desc: '获得 2 点护盾并消耗（能力牌）' },
  { id: 'fireball', name: '火球', cost: 2, type: 'attack', value: 14, desc: '造成 14 点伤害' },
];

function shuffleWithRng(items: readonly string[], state: number): { items: string[]; rngState: number } {
  const rng = new Rng(state);
  const out = rng.shuffle(items);
  return { items: out, rngState: rng.state };
}

/** Draw `count` cards; reshuffles discard into draw when empty. Draw pile order is top-first. */
export function drawCards(state: DeckState, count: number): { state: DeckState; drawn: string[] } {
  let draw = state.draw.slice();
  let discard = state.discard.slice();
  let rngState = state.rngState;
  const hand = state.hand.slice();
  const drawn: string[] = [];
  for (let i = 0; i < count; i++) {
    if (draw.length === 0) {
      if (discard.length === 0) break;
      const sh = shuffleWithRng(discard, rngState);
      draw = sh.items;
      rngState = sh.rngState;
      discard = [];
    }
    const card = draw.shift();
    if (card === undefined) break;
    hand.push(card);
    drawn.push(card);
  }
  return { state: { ...state, draw, discard, hand, rngState }, drawn };
}

export function createDeckState(deck: readonly string[], seed: number, opts: { maxEnergy?: number; handSize?: number } = {}): DeckState {
  const maxEnergy = Math.max(1, Math.floor(opts.maxEnergy ?? 3));
  const handSize = Math.max(1, Math.floor(opts.handSize ?? 5));
  const sh = shuffleWithRng(deck, seed >>> 0);
  const base: DeckState = {
    seed: seed >>> 0,
    rngState: sh.rngState,
    draw: sh.items,
    hand: [],
    discard: [],
    exhaust: [],
    energy: maxEnergy,
    maxEnergy,
    handSize,
    block: 0,
    played: 0,
    damageDealt: 0,
  };
  return drawCards(base, handSize).state;
}

export function cardDef(id: string, catalog: readonly CardDef[] = DECK_CARD_POOL): CardDef | undefined {
  return catalog.find((c) => c.id === id);
}

export function playCard(state: DeckState, handIndex: number, catalog: readonly CardDef[] = DECK_CARD_POOL): PlayResult {
  const reject = (error: PlayResult['error']): PlayResult => ({ state, ok: false, error, damage: 0, block: 0, heal: 0, drawn: [], energyGain: 0 });
  if (!Number.isInteger(handIndex) || handIndex < 0 || handIndex >= state.hand.length) return reject('invalid-index');
  const cardId = state.hand[handIndex] as string;
  const def = cardDef(cardId, catalog);
  if (!def) return reject('unknown-card');
  if (def.cost > state.energy) return reject('not-enough-energy');
  const hand = state.hand.slice();
  hand.splice(handIndex, 1);
  const discard = state.discard.slice();
  const exhaust = state.exhaust.slice();
  if (def.exhaust || def.type === 'power') exhaust.push(cardId);
  else discard.push(cardId);
  const hits = Math.max(1, Math.floor(def.hits ?? 1));
  const damage = def.type === 'attack' ? def.value * hits : 0;
  const block = Math.max(0, def.block ?? 0);
  const heal = Math.max(0, Math.floor(def.heal ?? 0));
  const energyGain = Math.max(0, Math.floor(def.energyGain ?? 0));
  const drawCount = Math.max(0, Math.floor(def.draw ?? 0));
  const next: DeckState = {
    ...state,
    hand,
    discard,
    exhaust,
    energy: state.energy - def.cost + energyGain,
    block: state.block + block,
    played: state.played + 1,
    damageDealt: state.damageDealt + damage,
  };
  if (drawCount > 0) {
    const drawnCards = drawCards(next, drawCount);
    return { state: drawnCards.state, ok: true, damage, block, cardId, heal, drawn: drawnCards.drawn, energyGain };
  }
  return { state: next, ok: true, damage, block, cardId, heal, drawn: [], energyGain };
}

export function endTurn(state: DeckState): EndTurnResult {
  const discard = [...state.discard, ...state.hand];
  const reset: DeckState = { ...state, discard, hand: [], block: 0, energy: state.maxEnergy };
  return drawCards(reset, state.handSize);
}

export function addCardToDiscard(state: DeckState, cardId: string): DeckState {
  return { ...state, discard: [...state.discard, cardId] };
}