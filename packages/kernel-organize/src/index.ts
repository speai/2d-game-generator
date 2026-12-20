/**
 * kernel-organize — deterministic "tidy up" sorting kernel.
 *
 * Three original scenes (desk / kitchen / wardrobe) each have three bins and a list of
 * original everyday items authored in this package. Pick an item from the shelf, then tap
 * the matching bin: +100 points (chain bonus every 3 in a row) and the item is filed. A
 * wrong bin costs points, 3 seconds and breaks the chain. Casual = 9 items / 60 s, challenge
 * = 12 items / 45 s. Pure state, no DOM / timers.
 */

export type OrganizeScene = 'desk' | 'kitchen' | 'wardrobe';
export type OrganizeDifficulty = 'casual' | 'challenge';

export const ORGANIZE_WRONG_PENALTY_MS = 3000;
export const ORGANIZE_WRONG_POINTS = 20;

export interface OrganizeBinDef {
  id: string;
  name: string;
}

export interface OrganizeItemDef {
  id: string;
  label: string;
  bin: string;
}

export interface OrganizeSceneDef {
  id: OrganizeScene;
  name: string;
  bins: readonly OrganizeBinDef[];
  items: readonly OrganizeItemDef[];
}

function makeItems(scene: OrganizeScene, rows: readonly [string, string][]): OrganizeItemDef[] {
  return rows.map(([label, bin], i) => ({ id: `${scene}-${i + 1}`, label, bin }));
}

export const ORGANIZE_SCENES: Record<OrganizeScene, OrganizeSceneDef> = {
  desk: {
    id: 'desk',
    name: '书桌文具',
    bins: [
      { id: 'write', name: '书写' },
      { id: 'book', name: '本册' },
      { id: 'tool', name: '工具' },
    ],
    items: makeItems('desk', [
      ['铅笔', 'write'],
      ['钢笔', 'write'],
      ['记号笔', 'write'],
      ['毛笔', 'write'],
      ['笔记本', 'book'],
      ['练习本', 'book'],
      ['便签本', 'book'],
      ['单词本', 'book'],
      ['直尺', 'tool'],
      ['橡皮', 'tool'],
      ['订书机', 'tool'],
      ['圆规', 'tool'],
    ]),
  },
  kitchen: {
    id: 'kitchen',
    name: '厨房餐台',
    bins: [
      { id: 'ware', name: '餐具' },
      { id: 'food', name: '食材' },
      { id: 'clean', name: '清洁' },
    ],
    items: makeItems('kitchen', [
      ['饭碗', 'ware'],
      ['汤勺', 'ware'],
      ['筷子', 'ware'],
      ['盘子', 'ware'],
      ['番茄', 'food'],
      ['鸡蛋', 'food'],
      ['土豆', 'food'],
      ['青椒', 'food'],
      ['抹布', 'clean'],
      ['海绵', 'clean'],
      ['刷子', 'clean'],
      ['洗洁精', 'clean'],
    ]),
  },
  wardrobe: {
    id: 'wardrobe',
    name: '衣柜收纳',
    bins: [
      { id: 'top', name: '上衣' },
      { id: 'bottom', name: '下装' },
      { id: 'acc', name: '配饰' },
    ],
    items: makeItems('wardrobe', [
      ['衬衫', 'top'],
      ['毛衣', 'top'],
      ['外套', 'top'],
      ['卫衣', 'top'],
      ['长裤', 'bottom'],
      ['短裤', 'bottom'],
      ['半身裙', 'bottom'],
      ['运动裤', 'bottom'],
      ['围巾', 'acc'],
      ['帽子', 'acc'],
      ['手套', 'acc'],
      ['袜子', 'acc'],
    ]),
  },
};

export const ORGANIZE_SCENE_ORDER: readonly OrganizeScene[] = ['desk', 'kitchen', 'wardrobe'];
export const ORGANIZE_DIFFICULTY_ORDER: readonly OrganizeDifficulty[] = ['casual', 'challenge'];

export interface OrganizeDifficultyDef {
  id: OrganizeDifficulty;
  name: string;
  seconds: number;
  perBin: number;
}

export const ORGANIZE_DIFFICULTIES: Record<OrganizeDifficulty, OrganizeDifficultyDef> = {
  casual: { id: 'casual', name: '标准 60 秒', seconds: 60, perBin: 3 },
  challenge: { id: 'challenge', name: '挑战 45 秒', seconds: 45, perBin: 4 },
};

export interface ConfigOrganize {
  scene: OrganizeScene;
  difficulty: OrganizeDifficulty;
}

export interface OrganizeResult {
  item: string;
  bin: string;
  correct: boolean;
}

export interface StateOrganize {
  config: ConfigOrganize;
  scene: OrganizeScene;
  difficulty: OrganizeDifficulty;
  bins: OrganizeBinDef[];
  items: OrganizeItemDef[];
  /** Bin id per shelf item, or null while still waiting on the shelf. */
  placed: (string | null)[];
  selectedId: string | null;
  status: 'playing' | 'done';
  cleared: boolean;
  totalMs: number;
  remainingMs: number;
  elapsedMs: number;
  totalItems: number;
  correct: number;
  mistakes: number;
  combo: number;
  bestCombo: number;
  score: number;
  last: OrganizeResult | null;
  rngState: number;
}

export type OrganizeCommand =
  | { type: 'select'; item: string }
  | { type: 'place'; bin: string };

export type OrganizeEvent =
  | { type: 'select'; item: string | null }
  | { type: 'correct'; item: string; bin: string; points: number; combo: number; score: number; correct: number; remaining: number }
  | { type: 'wrong'; item: string; bin: string; expected: string; mistakes: number; penaltyMs: number; score: number }
  | { type: 'done'; cleared: boolean; score: number; correct: number; mistakes: number; bestCombo: number; elapsedMs: number; remainingMs: number };

export interface OrganizeStep {
  state: StateOrganize;
  events: OrganizeEvent[];
}

export function normalizeConfigOrganize(raw?: { scene?: unknown; difficulty?: unknown } | null): ConfigOrganize {
  const s = raw?.scene;
  const scene: OrganizeScene = s === 'kitchen' || s === 'wardrobe' ? s : 'desk';
  const difficulty: OrganizeDifficulty = raw?.difficulty === 'challenge' ? 'challenge' : 'casual';
  return { scene, difficulty };
}

function shuffle<T>(list: T[], rand: () => number): T[] {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const a = out[i] as T;
    out[i] = out[j] as T;
    out[j] = a;
  }
  return out;
}

export function organizeBonus(combo: number): number {
  if (!Number.isFinite(combo) || combo <= 0) return 0;
  return Math.min(200, Math.floor(combo / 3) * 50);
}

export function createStateOrganize(seed: number, rawConfig?: { scene?: unknown; difficulty?: unknown } | null): StateOrganize {
  const config = normalizeConfigOrganize(rawConfig);
  const sceneDef = ORGANIZE_SCENES[config.scene];
  const diff = ORGANIZE_DIFFICULTIES[config.difficulty];
  const rngState0 = (seed >>> 0) || 0x9e3779b9;
  const rng = { rngState: rngState0 };
  const rand = (): number => {
    rng.rngState = (Math.imul(rng.rngState, 1664525) + 1013904223) >>> 0;
    return rng.rngState / 4294967296;
  };
  // Keep an even count per bin so the shelf is always solvable; shuffle order deterministically.
  const picked: OrganizeItemDef[] = [];
  for (const bin of sceneDef.bins) {
    picked.push(...sceneDef.items.filter((it) => it.bin === bin.id).slice(0, diff.perBin));
  }
  const items = shuffle(picked, rand);
  return {
    config,
    scene: config.scene,
    difficulty: config.difficulty,
    bins: sceneDef.bins.map((b) => ({ ...b })),
    items,
    placed: items.map(() => null),
    selectedId: null,
    status: 'playing',
    cleared: false,
    totalMs: diff.seconds * 1000,
    remainingMs: diff.seconds * 1000,
    elapsedMs: 0,
    totalItems: items.length,
    correct: 0,
    mistakes: 0,
    combo: 0,
    bestCombo: 0,
    score: 0,
    last: null,
    rngState: rng.rngState,
  };
}

function cloneState(s: StateOrganize): StateOrganize {
  return {
    ...s,
    config: { ...s.config },
    bins: s.bins.map((b) => ({ ...b })),
    items: s.items.map((it) => ({ ...it })),
    placed: s.placed.slice(),
    last: s.last ? { ...s.last } : null,
  };
}

function itemIndex(state: StateOrganize, id: string): number {
  return state.items.findIndex((it) => it.id === id);
}

export function organizeRemaining(state: StateOrganize): number {
  return state.placed.filter((p) => p === null).length;
}

export function dispatchOrganize(state: StateOrganize, command: OrganizeCommand): OrganizeStep {
  const events: OrganizeEvent[] = [];
  const next = cloneState(state);
  if (next.status !== 'playing') return { state: next, events };

  if (command.type === 'select') {
    const idx = itemIndex(next, command.item);
    if (idx < 0 || next.placed[idx] !== null) return { state: next, events };
    next.selectedId = next.selectedId === command.item ? null : command.item;
    events.push({ type: 'select', item: next.selectedId });
    return { state: next, events };
  }

  if (command.type === 'place') {
    if (!next.selectedId) return { state: next, events };
    const bin = next.bins.find((b) => b.id === command.bin);
    if (!bin) return { state: next, events };
    const idx = itemIndex(next, next.selectedId);
    if (idx < 0) return { state: next, events };
    const item = next.items[idx] as OrganizeItemDef;
    if (next.placed[idx] !== null) {
      next.selectedId = null;
      return { state: next, events };
    }

    if (item.bin === bin.id) {
      next.placed[idx] = bin.id;
      next.selectedId = null;
      next.correct += 1;
      next.combo += 1;
      next.bestCombo = Math.max(next.bestCombo, next.combo);
      const points = 100 + organizeBonus(next.combo);
      next.score += points;
      next.last = { item: item.id, bin: bin.id, correct: true };
      events.push({
        type: 'correct',
        item: item.id,
        bin: bin.id,
        points,
        combo: next.combo,
        score: next.score,
        correct: next.correct,
        remaining: organizeRemaining(next),
      });
      if (organizeRemaining(next) === 0) {
        next.status = 'done';
        next.cleared = true;
        events.push({
          type: 'done',
          cleared: true,
          score: next.score,
          correct: next.correct,
          mistakes: next.mistakes,
          bestCombo: next.bestCombo,
          elapsedMs: next.elapsedMs,
          remainingMs: next.remainingMs,
        });
      }
      return { state: next, events };
    }

    next.mistakes += 1;
    next.combo = 0;
    next.score = Math.max(0, next.score - ORGANIZE_WRONG_POINTS);
    const penaltyMs = Math.min(ORGANIZE_WRONG_PENALTY_MS, next.remainingMs);
    next.remainingMs -= penaltyMs;
    next.last = { item: item.id, bin: bin.id, correct: false };
    events.push({
      type: 'wrong',
      item: item.id,
      bin: bin.id,
      expected: item.bin,
      mistakes: next.mistakes,
      penaltyMs,
      score: next.score,
    });
    if (next.remainingMs <= 0) {
      next.status = 'done';
      next.cleared = false;
      events.push({
        type: 'done',
        cleared: false,
        score: next.score,
        correct: next.correct,
        mistakes: next.mistakes,
        bestCombo: next.bestCombo,
        elapsedMs: next.elapsedMs,
        remainingMs: 0,
      });
    }
    return { state: next, events };
  }

  return { state: next, events };
}

export function tickOrganize(state: StateOrganize, dtMs: number): OrganizeStep {
  const events: OrganizeEvent[] = [];
  if (state.status !== 'playing') return { state, events };
  const dt = Math.max(0, Number.isFinite(dtMs) ? dtMs : 0);
  if (dt <= 0) return { state, events };
  const remainingMs = Math.max(0, state.remainingMs - dt);
  const next: StateOrganize = { ...state, remainingMs, elapsedMs: state.elapsedMs + dt };
  if (remainingMs <= 0) {
    next.status = 'done';
    next.cleared = false;
    events.push({
      type: 'done',
      cleared: false,
      score: next.score,
      correct: next.correct,
      mistakes: next.mistakes,
      bestCombo: next.bestCombo,
      elapsedMs: next.elapsedMs,
      remainingMs: 0,
    });
  }
  return { state: next, events };
}

/** Deterministic shelf order helper used by tests / tooling. */
export function organizeSeedOrder(seed: number, config?: { scene?: unknown; difficulty?: unknown } | null): string[] {
  return createStateOrganize(seed, config).items.map((it) => it.id);
}