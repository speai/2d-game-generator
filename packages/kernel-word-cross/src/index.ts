import { awardScore, createRng, hashSeed, shuffle } from '@games/drill';
import {
  buildCrossword,
  cellKey,
  pickDistractors,
  uniqueChars,
  type CrosswordEntry,
  type CrosswordEntrySpec,
} from '@games/lexicon';

export type CrossDeck = 'scenery' | 'daily' | 'animals';
export type CrossDifficulty = 'easy' | 'hard';

export interface ConfigWordCross {
  deck: CrossDeck;
  difficulty: CrossDifficulty;
}

export interface CrossPuzzleDef {
  label: string;
  entries: CrosswordEntrySpec[];
}

export const CROSS_ROWS = 4;
export const CROSS_COLS = 4;
export const CROSS_EASY_ENTRIES = 4;

const CROSS_SPECS: Record<CrossDeck, CrosswordEntrySpec[]> = {
  scenery: [
    { id: 'c0', row: 0, col: 0, dir: 'across', word: '春风', clue: '和暖的春天气息' },
    { id: 'c1', row: 0, col: 1, dir: 'down', word: '风雨', clue: '风和雨' },
    { id: 'c2', row: 1, col: 1, dir: 'across', word: '雨露', clue: '雨和露水，喻恩泽' },
    { id: 'c3', row: 1, col: 2, dir: 'down', word: '露水', clue: '清晨凝在地面的小水珠' },
    { id: 'c4', row: 2, col: 2, dir: 'across', word: '水波', clue: '水面上的波纹' },
    { id: 'c5', row: 2, col: 3, dir: 'down', word: '波光', clue: '水波反射的光' },
  ],
  daily: [
    { id: 'c0', row: 0, col: 0, dir: 'across', word: '清晨', clue: '天刚亮的时候' },
    { id: 'c1', row: 0, col: 1, dir: 'down', word: '晨风', clue: '早晨吹拂的风' },
    { id: 'c2', row: 1, col: 1, dir: 'across', word: '风景', clue: '自然或人工形成的景观' },
    { id: 'c3', row: 1, col: 2, dir: 'down', word: '景色', clue: '眼前的景物与色彩' },
    { id: 'c4', row: 2, col: 2, dir: 'across', word: '色彩', clue: '颜色的种类与样子' },
    { id: 'c5', row: 2, col: 3, dir: 'down', word: '彩霞', clue: '日光映照下的彩色云霞' },
  ],
  animals: [
    { id: 'c0', row: 0, col: 0, dir: 'across', word: '河马', clue: '住在河里的大型哺乳动物' },
    { id: 'c1', row: 0, col: 1, dir: 'down', word: '马蜂', clue: '尾端有蜇针的野蜂' },
    { id: 'c2', row: 1, col: 1, dir: 'across', word: '蜂蜜', clue: '蜜蜂酿出的甜汁' },
    { id: 'c3', row: 1, col: 2, dir: 'down', word: '蜜桃', clue: '味道很甜的桃子' },
    { id: 'c4', row: 2, col: 2, dir: 'across', word: '桃树', clue: '结桃子的树' },
    { id: 'c5', row: 2, col: 3, dir: 'down', word: '树木', clue: '成片生长的树' },
  ],
};

export const CROSS_DECKS: Record<CrossDeck, CrossPuzzleDef> = {
  scenery: { label: '自然风物', entries: CROSS_SPECS.scenery },
  daily: { label: '晨间风景', entries: CROSS_SPECS.daily },
  animals: { label: '动物草木', entries: CROSS_SPECS.animals },
};

export const CROSS_DECK_LABEL: Record<CrossDeck, string> = {
  scenery: '自然风物',
  daily: '晨间风景',
  animals: '动物草木',
};

export const CROSS_DIFFICULTY_LABEL: Record<CrossDifficulty, string> = {
  easy: '入门',
  hard: '挑战',
};

const ALL_POOL_CHARS = uniqueChars(
  Object.values(CROSS_DECKS).flatMap((deck) => deck.entries.map((entry) => entry.word)),
);

export type CrossEndedReason = '' | 'complete';
export type CrossEvent =
  | ''
  | 'select'
  | 'fill'
  | 'word-correct'
  | 'word-wrong'
  | 'hint'
  | 'erase'
  | 'reset';

export interface StateWordCross {
  seed: number;
  deck: CrossDeck;
  difficulty: CrossDifficulty;
  rows: number;
  cols: number;
  /** 4x4 完整答案，空格为 ''。 */
  solution: string[][];
  /** 当前难度实际参与的词条（入门 4 条 / 挑战 6 条）。 */
  entries: CrosswordEntry[];
  prefilled: Record<string, string>;
  /** 当前已填字符，包含预填字符。 */
  filled: Record<string, string>;
  /** 每个词条是否已锁定（答对或提示揭示）。 */
  locked: boolean[];
  activeEntry: number;
  activePos: number;
  bank: string[];
  score: number;
  streak: number;
  bestStreak: number;
  completed: number;
  total: number;
  misses: number;
  hints: number;
  status: 'playing' | 'done';
  endedReason: CrossEndedReason;
  lastEvent: CrossEvent;
  lastWord: string;
  lastPoints: number;
  lastPicked: string;
  lastCorrect: boolean | null;
}

export type ActionWordCross =
  | { type: 'select'; entry?: number; pos?: number }
  | { type: 'pick'; char: string }
  | { type: 'erase' }
  | { type: 'hint' }
  | { type: 'reset' };

export interface ResultWordCross {
  state: StateWordCross;
  events: string[];
}

export function normalizeConfigWordCross(raw: unknown): ConfigWordCross {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const deck: CrossDeck =
    g.deck === 'scenery' || g.deck === 'daily' || g.deck === 'animals' ? g.deck : 'scenery';
  const difficulty: CrossDifficulty = g.difficulty === 'hard' ? 'hard' : 'easy';
  return { deck, difficulty };
}

function protectedKeys(state: Pick<StateWordCross, 'entries' | 'locked' | 'prefilled'>): Set<string> {
  const keys = new Set<string>(Object.keys(state.prefilled));
  state.entries.forEach((entry, i) => {
    if (!state.locked[i]) return;
    for (const cell of entry.cells) keys.add(cellKey(cell.r, cell.c));
  });
  return keys;
}

function firstEmptyPos(entry: CrosswordEntry, filled: Record<string, string>): number {
  for (let i = 0; i < entry.cells.length; i++) {
    const cell = entry.cells[i]!;
    if (!filled[cellKey(cell.r, cell.c)]) return i;
  }
  return 0;
}

function nextUnlockedEntry(entries: readonly CrosswordEntry[], locked: readonly boolean[], skip = 0): number {
  for (let step = 1; step <= entries.length; step++) {
    const idx = (skip + step) % entries.length;
    if (!locked[idx]) return idx;
  }
  for (let i = 0; i < entries.length; i++) if (!locked[i]) return i;
  return 0;
}

function buildBank(
  seed: number,
  deck: CrossDeck,
  difficulty: CrossDifficulty,
  entries: readonly CrosswordEntry[],
): string[] {
  const activeChars = uniqueChars(entries.map((entry) => entry.word));
  const rng = createRng(hashSeed(`${seed}:word-cross-bank:${deck}:${difficulty}`));
  const decoyCount = difficulty === 'easy' ? 2 : 3;
  const decoys = pickDistractors(ALL_POOL_CHARS, '__', activeChars, decoyCount, rng);
  return shuffle([...activeChars, ...decoys], rng);
}

/** 交叉处已填满且字母与答案一致、但尚未锁定的词条自动锁定（并继续计分/连击）。 */
function cascadeLock(
  entries: readonly CrosswordEntry[],
  locked: boolean[],
  filled: Record<string, string>,
  startStreak: number,
  startScore: number,
  startCompleted: number,
): { streak: number; score: number; bestStreak: number; completed: number } {
  let streak = startStreak;
  let score = startScore;
  let bestStreak = startStreak;
  let completed = startCompleted;
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < entries.length; i++) {
      if (locked[i]) continue;
      const entry = entries[i] as CrosswordEntry;
      if (!entry.cells.every((cell) => !!filled[cellKey(cell.r, cell.c)])) continue;
      const attempt = entry.cells.map((cell) => filled[cellKey(cell.r, cell.c)] ?? '').join('');
      if (attempt !== entry.word) continue;
      locked[i] = true;
      completed++;
      streak++;
      bestStreak = Math.max(bestStreak, streak);
      score += awardScore(100, streak, { step: 0.1, cap: 2 });
      changed = true;
    }
  }
  return { streak, score, bestStreak, completed };
}

export function createStateWordCross(seed: number, raw?: unknown): StateWordCross {
  const config = normalizeConfigWordCross(raw);
  const deckDef = CROSS_DECKS[config.deck];
  const activeCount = config.difficulty === 'easy' ? CROSS_EASY_ENTRIES : deckDef.entries.length;
  const activeSpecs = deckDef.entries.slice(0, activeCount);
  const board = buildCrossword(CROSS_ROWS, CROSS_COLS, activeSpecs);
  const prefilled: Record<string, string> =
    config.difficulty === 'easy'
      ? {
          [cellKey(0, 0)]: board.solution[0]?.[0] ?? '',
          [cellKey(2, 2)]: board.solution[2]?.[2] ?? '',
        }
      : {};
  const filled: Record<string, string> = { ...prefilled };
  const locked = board.entries.map(() => false);
  return {
    seed,
    deck: config.deck,
    difficulty: config.difficulty,
    rows: board.rows,
    cols: board.cols,
    solution: board.solution,
    entries: board.entries,
    prefilled,
    filled,
    locked,
    activeEntry: 0,
    activePos: firstEmptyPos(board.entries[0] as CrosswordEntry, filled),
    bank: buildBank(seed, config.deck, config.difficulty, board.entries),
    score: 0,
    streak: 0,
    bestStreak: 0,
    completed: 0,
    total: board.entries.length,
    misses: 0,
    hints: 0,
    status: 'playing',
    endedReason: '',
    lastEvent: '',
    lastWord: '',
    lastPoints: 0,
    lastPicked: '',
    lastCorrect: null,
  };
}

export function isActiveCrossCell(state: Pick<StateWordCross, 'entries'>, r: number, c: number): boolean {
  return state.entries.some((entry) => entry.cells.some((cell) => cell.r === r && cell.c === c));
}

export function correctCrossChar(state: Pick<StateWordCross, 'solution'>, r: number, c: number): string {
  return state.solution[r]?.[c] ?? '';
}

export function activeCrossWord(state: Pick<StateWordCross, 'entries' | 'activeEntry'>): string {
  return state.entries[state.activeEntry]?.word ?? '';
}

export function dispatchWordCross(state: StateWordCross, action: ActionWordCross): ResultWordCross {
  if (action.type === 'reset') {
    return { state: { ...createStateWordCross(state.seed, state), lastEvent: 'reset' }, events: ['reset'] };
  }
  if (state.status !== 'playing') return { state, events: [] };

  if (action.type === 'select') {
    const total = state.entries.length;
    if (!total) return { state, events: [] };
    const rawEntry = action.entry === undefined ? state.activeEntry : Math.floor(Number(action.entry));
    const entryIdx = Math.min(total - 1, Math.max(0, Number.isFinite(rawEntry) ? rawEntry : 0));
    const entry = state.entries[entryIdx] as CrosswordEntry;
    let pos: number;
    if (action.pos === undefined || !Number.isFinite(Number(action.pos))) {
      pos = firstEmptyPos(entry, state.filled);
    } else {
      pos = Math.min(entry.cells.length - 1, Math.max(0, Math.floor(Number(action.pos))));
    }
    return {
      state: { ...state, activeEntry: entryIdx, activePos: pos, lastEvent: 'select' },
      events: ['select'],
    };
  }

  if (action.type === 'hint') {
    let target: number;
    if (!state.locked[state.activeEntry]) target = state.activeEntry;
    else target = nextUnlockedEntry(state.entries, state.locked, state.activeEntry);
    if (state.locked[target]) return { state, events: [] };
    const entry = state.entries[target] as CrosswordEntry;
    const filled = { ...state.filled };
    for (const cell of entry.cells) {
      filled[cellKey(cell.r, cell.c)] = state.solution[cell.r]?.[cell.c] ?? '';
    }
    const locked = [...state.locked];
    locked[target] = true;
    const cascaded = cascadeLock(state.entries, locked, filled, 0, state.score, state.completed + 1);
    const done = cascaded.completed >= state.total;
    const nextIdx = done ? target : nextUnlockedEntry(state.entries, locked, target);
    const nextEntry = state.entries[nextIdx] as CrosswordEntry;
    return {
      state: {
        ...state,
        filled,
        locked,
        completed: cascaded.completed,
        hints: state.hints + 1,
        streak: cascaded.streak,
        score: cascaded.score,
        bestStreak: Math.max(state.bestStreak, cascaded.bestStreak),
        activeEntry: nextIdx,
        activePos: done ? 0 : firstEmptyPos(nextEntry, filled),
        status: done ? 'done' : 'playing',
        endedReason: done ? 'complete' : '',
        lastEvent: 'hint',
        lastWord: entry.word,
        lastPoints: 0,
        lastPicked: '',
        lastCorrect: null,
      },
      events: done ? ['hint', 'done'] : ['hint'],
    };
  }

  if (action.type === 'erase') {
    const entry = state.entries[state.activeEntry];
    if (!entry || state.locked[state.activeEntry]) return { state, events: [] };
    const cell = entry.cells[state.activePos];
    if (!cell) return { state, events: [] };
    const key = cellKey(cell.r, cell.c);
    if (protectedKeys(state).has(key)) return { state, events: [] };
    if (!(key in state.filled)) return { state, events: [] };
    const filled = { ...state.filled };
    delete filled[key];
    return {
      state: { ...state, filled, activePos: state.activePos, lastEvent: 'erase', lastCorrect: null },
      events: ['erase'],
    };
  }

  if (action.type !== 'pick') return { state, events: [] };
  const char = typeof action.char === 'string' ? Array.from(action.char)[0] ?? '' : '';
  if (!char) return { state, events: [] };
  const entry = state.entries[state.activeEntry];
  if (!entry || state.locked[state.activeEntry]) return { state, events: [] };
  const cell = entry.cells[state.activePos];
  if (!cell) return { state, events: [] };
  const key = cellKey(cell.r, cell.c);
  if (protectedKeys(state).has(key)) return { state, events: [] };

  const filled = { ...state.filled, [key]: char };
  const filledAll = entry.cells.every((item) => !!filled[cellKey(item.r, item.c)]);
  if (!filledAll) {
    let nextPos = state.activePos;
    for (let step = 1; step <= entry.cells.length; step++) {
      const idx = (state.activePos + step) % entry.cells.length;
      const candidate = entry.cells[idx] as { r: number; c: number };
      if (!filled[cellKey(candidate.r, candidate.c)]) {
        nextPos = idx;
        break;
      }
    }
    return {
      state: {
        ...state,
        filled,
        activePos: nextPos,
        lastEvent: 'fill',
        lastPicked: char,
        lastCorrect: null,
        lastWord: '',
        lastPoints: 0,
      },
      events: ['fill'],
    };
  }

  const attempt = entry.cells.map((item) => filled[cellKey(item.r, item.c)] ?? '').join('');
  if (attempt === entry.word) {
    const locked = [...state.locked];
    locked[state.activeEntry] = true;
    const streak = state.streak + 1;
    const points = awardScore(100, streak, { step: 0.1, cap: 2 });
    const baseScore = state.score + points;
    const cascaded = cascadeLock(
      state.entries,
      locked,
      filled,
      streak,
      baseScore,
      state.completed + 1,
    );
    const done = cascaded.completed >= state.total;
    const nextIdx = done ? state.activeEntry : nextUnlockedEntry(state.entries, locked, state.activeEntry);
    const nextEntry = state.entries[nextIdx] as CrosswordEntry;
    return {
      state: {
        ...state,
        filled,
        locked,
        completed: cascaded.completed,
        score: cascaded.score,
        streak: cascaded.streak,
        bestStreak: Math.max(state.bestStreak, cascaded.bestStreak),
        activeEntry: nextIdx,
        activePos: done ? 0 : firstEmptyPos(nextEntry, filled),
        status: done ? 'done' : 'playing',
        endedReason: done ? 'complete' : '',
        lastEvent: 'word-correct',
        lastWord: entry.word,
        lastPoints: points,
        lastPicked: char,
        lastCorrect: true,
      },
      events: done ? ['word-correct', 'done'] : ['word-correct'],
    };
  }

  // 填错：清掉该词条中非预填、且不属于已锁定词条的字母，保留交叉处的正确字母。
  const guarded = protectedKeys(state);
  const cleared: Record<string, string> = { ...filled };
  for (const item of entry.cells) {
    const itemKey = cellKey(item.r, item.c);
    if (!guarded.has(itemKey)) delete cleared[itemKey];
  }
  // 恢复该词条与已锁定词条交叉的字母（guarded 已包含，但 cleared 来自 filled 无删）
  for (const guardedKey of guarded) {
    if (state.filled[guardedKey] !== undefined) cleared[guardedKey] = state.filled[guardedKey] as string;
  }
  return {
    state: {
      ...state,
      filled: cleared,
      activePos: firstEmptyPos(entry, cleared),
      misses: state.misses + 1,
      streak: 0,
      lastEvent: 'word-wrong',
      lastWord: entry.word,
      lastPoints: 0,
      lastPicked: char,
      lastCorrect: false,
    },
    events: ['word-wrong'],
  };
}

export function wordCrossSignature(state: Pick<StateWordCross, 'deck' | 'difficulty'>): string {
  return `${state.deck}:${state.difficulty}`;
}