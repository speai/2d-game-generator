/**
 * kernel-dressup — deterministic "match an outfit to the occasion" kernel.
 *
 * Three original wardrobes (city / campus / holiday) each hold three occasions. Every occasion
 * asks for two style tags on each of three slots (top / bottom / shoes) and offers two candidate
 * garments per slot: exactly one candidate matches both tags, the other matches one. Pick one
 * garment per slot, then confirm the outfit. Each slot scores 40 + 30 per matched tag; a perfect
 * three-slot outfit grows the streak bonus. Pure state, no DOM / timers.
 */

import { countFilled, matchTags, streakBonus } from '@games/interact';

export type DressScene = 'city' | 'campus' | 'holiday';
export type DressDifficulty = 'easy' | 'normal' | 'hard';
export type DressSlot = 'top' | 'bottom' | 'shoes';
export type DressShape = 'jacket' | 'sweater' | 'shirt' | 'tee' | 'pants' | 'skirt' | 'shorts' | 'sneakers' | 'loafers' | 'flats';

export const DRESS_SLOT_ORDER: readonly DressSlot[] = ['top', 'bottom', 'shoes'];
export const DRESS_SLOT_LABELS: Record<DressSlot, string> = {
  top: '上装',
  bottom: '下装',
  shoes: '鞋履',
};
export const DRESS_TAG_LABELS: Record<string, string> = {
  warm: '保暖',
  cool: '清爽',
  formal: '正式',
  casual: '休闲',
  sport: '运动',
  sweet: '甜美',
};

export interface DressItemDef {
  id: string;
  slot: DressSlot;
  label: string;
  color: string;
  shape: DressShape;
  tags: readonly string[];
}

export interface DressOccasionDef {
  id: string;
  name: string;
  brief: string;
  need: Record<DressSlot, readonly string[]>;
  /** Authored order: [best (matches both tags), alternate (matches one tag)]. */
  items: Record<DressSlot, readonly DressItemDef[]>;
}

export interface DressSceneDef {
  id: DressScene;
  name: string;
  occasions: readonly DressOccasionDef[];
}

type TagPair = readonly [string, string];
type ItemSpec = readonly [label: string, color: string, shape: DressShape];
type AltSpec = readonly [label: string, color: string, shape: DressShape, tags: TagPair];

interface OccasionSpec {
  id: string;
  name: string;
  brief: string;
  need: { top: TagPair; bottom: TagPair; shoes: TagPair };
  best: { top: ItemSpec; bottom: ItemSpec; shoes: ItemSpec };
  alt: { top: AltSpec; bottom: AltSpec; shoes: AltSpec };
}

function makeOccasion(spec: OccasionSpec): DressOccasionDef {
  const slots: DressSlot[] = ['top', 'bottom', 'shoes'];
  const items = {} as Record<DressSlot, DressItemDef[]>;
  for (const slot of slots) {
    const best = spec.best[slot];
    const alt = spec.alt[slot];
    items[slot] = [
      {
        id: `${spec.id}-${slot}-a`,
        slot,
        label: best[0],
        color: best[1],
        shape: best[2],
        tags: spec.need[slot].slice(),
      },
      {
        id: `${spec.id}-${slot}-b`,
        slot,
        label: alt[0],
        color: alt[1],
        shape: alt[2],
        tags: alt[3].slice(),
      },
    ];
  }
  return {
    id: spec.id,
    name: spec.name,
    brief: spec.brief,
    need: {
      top: spec.need.top.slice(),
      bottom: spec.need.bottom.slice(),
      shoes: spec.need.shoes.slice(),
    },
    items,
  };
}

export const DRESS_SCENES: Record<DressScene, DressSceneDef> = {
  city: {
    id: 'city',
    name: '都市衣橱',
    occasions: [
      makeOccasion({
        id: 'city-commute',
        name: '都市通勤',
        brief: '正式 · 保暖',
        need: { top: ['formal', 'warm'], bottom: ['formal', 'warm'], shoes: ['formal', 'warm'] },
        best: {
          top: ['呢子短外套', '#334155', 'jacket'],
          bottom: ['直筒西裤', '#1e293b', 'pants'],
          shoes: ['皮质乐福鞋', '#422006', 'loafers'],
        },
        alt: {
          top: ['连帽卫衣', '#7c3aed', 'sweater', ['casual', 'warm']],
          bottom: ['运动束脚裤', '#1d4ed8', 'pants', ['sport', 'warm']],
          shoes: ['加绒运动鞋', '#475569', 'sneakers', ['sport', 'warm']],
        },
      }),
      makeOccasion({
        id: 'city-coffee',
        name: '周末咖啡',
        brief: '休闲 · 保暖',
        need: { top: ['casual', 'warm'], bottom: ['casual', 'warm'], shoes: ['casual', 'warm'] },
        best: {
          top: ['粗针毛衣', '#d97706', 'sweater'],
          bottom: ['灯芯绒长裤', '#92400e', 'pants'],
          shoes: ['软底休闲鞋', '#78350f', 'flats'],
        },
        alt: {
          top: ['挺括西装外套', '#334155', 'jacket', ['formal', 'warm']],
          bottom: ['轻便运动裤', '#1d4ed8', 'pants', ['sport', 'warm']],
          shoes: ['专业跑鞋', '#0f766e', 'sneakers', ['sport', 'warm']],
        },
      }),
      makeOccasion({
        id: 'city-gym',
        name: '傍晚健身',
        brief: '运动 · 清爽',
        need: { top: ['sport', 'cool'], bottom: ['sport', 'cool'], shoes: ['sport', 'cool'] },
        best: {
          top: ['速干运动T恤', '#0ea5e9', 'tee'],
          bottom: ['轻量运动短裤', '#0284c7', 'shorts'],
          shoes: ['透气跑鞋', '#14b8a6', 'sneakers'],
        },
        alt: {
          top: ['纯棉衬衫', '#e2e8f0', 'shirt', ['casual', 'cool']],
          bottom: ['休闲短裤', '#a16207', 'shorts', ['casual', 'cool']],
          shoes: ['软底休闲鞋', '#78350f', 'flats', ['casual', 'cool']],
        },
      }),
    ],
  },
  campus: {
    id: 'campus',
    name: '校园衣橱',
    occasions: [
      makeOccasion({
        id: 'campus-class',
        name: '清晨上课',
        brief: '休闲 · 清爽',
        need: { top: ['casual', 'cool'], bottom: ['casual', 'cool'], shoes: ['casual', 'cool'] },
        best: {
          top: ['条纹T恤', '#38bdf8', 'tee'],
          bottom: ['水洗牛仔裤', '#3b82f6', 'pants'],
          shoes: ['帆布板鞋', '#e2e8f0', 'flats'],
        },
        alt: {
          top: ['运动背心', '#f97316', 'tee', ['sport', 'cool']],
          bottom: ['运动短裤', '#0f766e', 'shorts', ['sport', 'cool']],
          shoes: ['竞速跑鞋', '#ef4444', 'sneakers', ['sport', 'cool']],
        },
      }),
      makeOccasion({
        id: 'campus-library',
        name: '午后图书馆',
        brief: '甜美 · 保暖',
        need: { top: ['sweet', 'warm'], bottom: ['sweet', 'warm'], shoes: ['sweet', 'warm'] },
        best: {
          top: ['蝴蝶结针织衫', '#f472b6', 'sweater'],
          bottom: ['格纹百褶裙', '#db2777', 'skirt'],
          shoes: ['毛绒玛丽珍鞋', '#be185d', 'flats'],
        },
        alt: {
          top: ['宽松卫衣', '#a78bfa', 'sweater', ['casual', 'warm']],
          bottom: ['运动长裤', '#334155', 'pants', ['sport', 'warm']],
          shoes: ['加绒运动鞋', '#475569', 'sneakers', ['sport', 'warm']],
        },
      }),
      makeOccasion({
        id: 'campus-field',
        name: '操场活动',
        brief: '运动 · 清爽',
        need: { top: ['sport', 'cool'], bottom: ['sport', 'cool'], shoes: ['sport', 'cool'] },
        best: {
          top: ['透气球衣', '#22c55e', 'tee'],
          bottom: ['束脚运动裤', '#15803d', 'pants'],
          shoes: ['缓震跑鞋', '#16a34a', 'sneakers'],
        },
        alt: {
          top: ['泡泡袖衬衫', '#fbcfe8', 'shirt', ['sweet', 'cool']],
          bottom: ['甜美半身裙', '#ec4899', 'skirt', ['sweet', 'cool']],
          shoes: ['甜美单鞋', '#db2777', 'flats', ['sweet', 'cool']],
        },
      }),
    ],
  },
  holiday: {
    id: 'holiday',
    name: '假日衣橱',
    occasions: [
      makeOccasion({
        id: 'holiday-beach',
        name: '海边漫步',
        brief: '休闲 · 清爽',
        need: { top: ['casual', 'cool'], bottom: ['casual', 'cool'], shoes: ['casual', 'cool'] },
        best: {
          top: ['亚麻衬衫', '#fef3c7', 'shirt'],
          bottom: ['宽松阔腿裤', '#f0abfc', 'pants'],
          shoes: ['编织凉鞋', '#d97706', 'flats'],
        },
        alt: {
          top: ['运动背心', '#06b6d4', 'tee', ['sport', 'cool']],
          bottom: ['速干运动短裤', '#0d9488', 'shorts', ['sport', 'cool']],
          shoes: ['轻便跑鞋', '#0ea5e9', 'sneakers', ['sport', 'cool']],
        },
      }),
      makeOccasion({
        id: 'holiday-sunset',
        name: '黄昏晚餐',
        brief: '正式 · 清爽',
        need: { top: ['formal', 'cool'], bottom: ['formal', 'cool'], shoes: ['formal', 'cool'] },
        best: {
          top: ['轻薄西装', '#1e3a8a', 'jacket'],
          bottom: ['垂感直筒裤', '#0f172a', 'pants'],
          shoes: ['简洁乐福鞋', '#7c2d12', 'loafers'],
        },
        alt: {
          top: ['休闲衬衫', '#f1f5f9', 'shirt', ['casual', 'cool']],
          bottom: ['休闲半身裙', '#f97316', 'skirt', ['casual', 'cool']],
          shoes: ['帆布板鞋', '#e2e8f0', 'flats', ['casual', 'cool']],
        },
      }),
      makeOccasion({
        id: 'holiday-market',
        name: '清晨集市',
        brief: '甜美 · 清爽',
        need: { top: ['sweet', 'cool'], bottom: ['sweet', 'cool'], shoes: ['sweet', 'cool'] },
        best: {
          top: ['碎花短袖衫', '#fb7185', 'shirt'],
          bottom: ['轻盈伞裙', '#f472b6', 'skirt'],
          shoes: ['蝴蝶结平底鞋', '#ec4899', 'flats'],
        },
        alt: {
          top: ['休闲T恤', '#fbbf24', 'tee', ['casual', 'cool']],
          bottom: ['宽松长裤', '#fde68a', 'pants', ['casual', 'cool']],
          shoes: ['帆布板鞋', '#e2e8f0', 'flats', ['casual', 'cool']],
        },
      }),
    ],
  },
};

export const DRESS_SCENE_ORDER: readonly DressScene[] = ['city', 'campus', 'holiday'];
export const DRESS_DIFFICULTY_ORDER: readonly DressDifficulty[] = ['easy', 'normal', 'hard'];

export interface DressDifficultyDef {
  id: DressDifficulty;
  name: string;
  seconds: number;
  orders: number;
}

export const DRESS_DIFFICULTIES: Record<DressDifficulty, DressDifficultyDef> = {
  easy: { id: 'easy', name: '轻松 75 秒', seconds: 75, orders: 3 },
  normal: { id: 'normal', name: '标准 65 秒', seconds: 65, orders: 4 },
  hard: { id: 'hard', name: '困难 55 秒', seconds: 55, orders: 5 },
};

export interface ConfigDressup {
  scene: DressScene;
  difficulty: DressDifficulty;
}

export interface DressSelected {
  top: string | null;
  bottom: string | null;
  shoes: string | null;
}

export interface DressConfirm {
  occasion: string;
  occasionName: string;
  perfect: boolean;
  base: number;
  bonus: number;
  points: number;
  matched: number;
  combo: number;
}

export interface StateDressup {
  config: ConfigDressup;
  scene: DressScene;
  difficulty: DressDifficulty;
  occasions: DressOccasionDef[];
  orderIndex: number;
  totalOrders: number;
  selected: DressSelected;
  status: 'playing' | 'done';
  cleared: boolean;
  totalMs: number;
  remainingMs: number;
  elapsedMs: number;
  completed: number;
  perfects: number;
  mistakes: number;
  combo: number;
  bestCombo: number;
  score: number;
  last: DressConfirm | null;
}

export type DressCommand =
  | { type: 'choose'; slot: DressSlot; item: string }
  | { type: 'confirm' };

export type DressEvent =
  | { type: 'choose'; slot: DressSlot; item: string; selectedCount: number }
  | { type: 'incomplete'; missing: DressSlot[] }
  | {
      type: 'confirm';
      occasion: string;
      occasionName: string;
      perfect: boolean;
      base: number;
      bonus: number;
      points: number;
      matched: number;
      combo: number;
      score: number;
      completed: number;
      remainingOrders: number;
    }
  | {
      type: 'done';
      cleared: boolean;
      score: number;
      completed: number;
      totalOrders: number;
      mistakes: number;
      bestCombo: number;
      elapsedMs: number;
      remainingMs: number;
    };

export interface DressStep {
  state: StateDressup;
  events: DressEvent[];
}

export function normalizeConfigDressup(raw?: { scene?: unknown; difficulty?: unknown } | null): ConfigDressup {
  const s = raw?.scene;
  const scene: DressScene = s === 'campus' || s === 'holiday' ? s : 'city';
  const difficulty: DressDifficulty =
    raw?.difficulty === 'easy' || raw?.difficulty === 'hard' ? raw.difficulty : 'normal';
  return { scene, difficulty };
}

function cloneOccasion(occ: DressOccasionDef): DressOccasionDef {
  const items = {} as Record<DressSlot, DressItemDef[]>;
  for (const slot of DRESS_SLOT_ORDER) {
    items[slot] = occ.items[slot].map((it) => ({ ...it, tags: it.tags.slice() }));
  }
  return {
    id: occ.id,
    name: occ.name,
    brief: occ.brief,
    need: {
      top: occ.need.top.slice(),
      bottom: occ.need.bottom.slice(),
      shoes: occ.need.shoes.slice(),
    },
    items,
  };
}

export function createStateDressup(_seed: number, rawConfig?: { scene?: unknown; difficulty?: unknown } | null): StateDressup {
  const config = normalizeConfigDressup(rawConfig);
  const sceneDef = DRESS_SCENES[config.scene];
  const diff = DRESS_DIFFICULTIES[config.difficulty];
  const occasions: DressOccasionDef[] = [];
  for (let i = 0; i < diff.orders; i++) {
    const occ = sceneDef.occasions[i % sceneDef.occasions.length] as DressOccasionDef;
    occasions.push(cloneOccasion(occ));
  }
  const totalMs = diff.seconds * 1000;
  return {
    config,
    scene: config.scene,
    difficulty: config.difficulty,
    occasions,
    orderIndex: 0,
    totalOrders: occasions.length,
    selected: { top: null, bottom: null, shoes: null },
    status: 'playing',
    cleared: false,
    totalMs,
    remainingMs: totalMs,
    elapsedMs: 0,
    completed: 0,
    perfects: 0,
    mistakes: 0,
    combo: 0,
    bestCombo: 0,
    score: 0,
    last: null,
  };
}

function cloneState(s: StateDressup): StateDressup {
  return {
    ...s,
    config: { ...s.config },
    occasions: s.occasions.map(cloneOccasion),
    selected: { ...s.selected },
    last: s.last ? { ...s.last } : null,
  };
}

export function dressCurrentOccasion(state: StateDressup): DressOccasionDef {
  return state.occasions[Math.min(state.orderIndex, state.occasions.length - 1)] as DressOccasionDef;
}

/**
 * Candidate garments for the current occasion in display order. The two authored candidates are
 * swapped deterministically by occasion index + wardrobe so the better match is not always first.
 */
export function dressOptions(state: StateDressup): Record<DressSlot, DressItemDef[]> {
  const occ = dressCurrentOccasion(state);
  const flip = (state.orderIndex + DRESS_SCENE_ORDER.indexOf(state.scene)) % 2 === 1;
  const out = {} as Record<DressSlot, DressItemDef[]>;
  for (const slot of DRESS_SLOT_ORDER) {
    const list = occ.items[slot].map((it) => ({ ...it, tags: it.tags.slice() }));
    out[slot] = flip ? list.reverse() : list;
  }
  return out;
}

export function dressSelectedItems(state: StateDressup): Partial<Record<DressSlot, DressItemDef>> {
  const occ = dressCurrentOccasion(state);
  const out: Partial<Record<DressSlot, DressItemDef>> = {};
  for (const slot of DRESS_SLOT_ORDER) {
    const id = state.selected[slot];
    if (!id) continue;
    const found = occ.items[slot].find((it) => it.id === id);
    if (found) out[slot] = found;
  }
  return out;
}

/** True when all three slots are chosen and the run is still playing. */
export function dressReady(state: StateDressup): boolean {
  if (state.status !== 'playing') return false;
  return countFilled(DRESS_SLOT_ORDER.map((slot) => state.selected[slot])) === DRESS_SLOT_ORDER.length;
}

function doneEvent(state: StateDressup, cleared: boolean): Extract<DressEvent, { type: 'done' }> {
  return {
    type: 'done',
    cleared,
    score: state.score,
    completed: state.completed,
    totalOrders: state.totalOrders,
    mistakes: state.mistakes,
    bestCombo: state.bestCombo,
    elapsedMs: state.elapsedMs,
    remainingMs: state.remainingMs,
  };
}

export function dispatchDressup(state: StateDressup, command: DressCommand): DressStep {
  const events: DressEvent[] = [];
  const next = cloneState(state);
  if (next.status !== 'playing') return { state: next, events };

  if (command.type === 'choose') {
    if (!DRESS_SLOT_ORDER.includes(command.slot)) return { state: next, events };
    const occ = dressCurrentOccasion(next);
    const item = occ.items[command.slot].find((it) => it.id === command.item);
    if (!item) return { state: next, events };
    if (next.selected[command.slot] === command.item) return { state: next, events };
    next.selected = { ...next.selected, [command.slot]: command.item };
    events.push({
      type: 'choose',
      slot: command.slot,
      item: command.item,
      selectedCount: countFilled(DRESS_SLOT_ORDER.map((slot) => next.selected[slot])),
    });
    return { state: next, events };
  }

  if (command.type === 'confirm') {
    const occ = dressCurrentOccasion(next);
    const missing: DressSlot[] = [];
    const chosen: Record<DressSlot, DressItemDef> = {} as Record<DressSlot, DressItemDef>;
    for (const slot of DRESS_SLOT_ORDER) {
      const id = next.selected[slot];
      const item = id ? occ.items[slot].find((it) => it.id === id) : undefined;
      if (item) chosen[slot] = item;
      else missing.push(slot);
    }
    if (missing.length > 0) {
      events.push({ type: 'incomplete', missing });
      return { state: next, events };
    }

    let base = 0;
    let matched = 0;
    let perfect = true;
    for (const slot of DRESS_SLOT_ORDER) {
      const match = matchTags(occ.need[slot], chosen[slot].tags);
      matched += match.matched;
      if (!match.exact) perfect = false;
      base += 40 + 30 * match.matched;
    }
    if (perfect) {
      next.combo += 1;
      next.bestCombo = Math.max(next.bestCombo, next.combo);
      next.perfects += 1;
    } else {
      next.combo = 0;
      next.mistakes += 1;
    }
    const bonus = perfect ? streakBonus(next.combo) : 0;
    const points = base + bonus;
    next.score += points;
    next.completed += 1;
    next.last = {
      occasion: occ.id,
      occasionName: occ.name,
      perfect,
      base,
      bonus,
      points,
      matched,
      combo: next.combo,
    };
    events.push({
      type: 'confirm',
      occasion: occ.id,
      occasionName: occ.name,
      perfect,
      base,
      bonus,
      points,
      matched,
      combo: next.combo,
      score: next.score,
      completed: next.completed,
      remainingOrders: Math.max(0, next.totalOrders - next.completed),
    });
    if (next.completed >= next.totalOrders) {
      next.status = 'done';
      next.cleared = true;
      events.push(doneEvent(next, true));
    } else {
      next.orderIndex += 1;
      next.selected = { top: null, bottom: null, shoes: null };
    }
    return { state: next, events };
  }

  return { state: next, events };
}

export function tickDressup(state: StateDressup, dtMs: number): DressStep {
  const events: DressEvent[] = [];
  if (state.status !== 'playing') return { state, events };
  const dt = Math.max(0, Number.isFinite(dtMs) ? dtMs : 0);
  if (dt <= 0) return { state, events };
  const remainingMs = Math.max(0, state.remainingMs - dt);
  const next: StateDressup = { ...state, remainingMs, elapsedMs: state.elapsedMs + dt };
  if (remainingMs <= 0) {
    next.status = 'done';
    next.cleared = false;
    events.push(doneEvent(next, false));
  }
  return { state: next, events };
}