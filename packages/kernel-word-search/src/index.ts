import { awardScore, createRng, hashSeed } from '@games/drill';
import {
  buildWordSearch,
  cellKey,
  sameCell,
  type Cell,
  type WordPlacement,
} from '@games/lexicon';

export type WordSearchDeck = 'nature' | 'life' | 'animals';
export type WordSearchSize = 8 | 10;

export interface ConfigWordSearch {
  deck: WordSearchDeck;
  size: WordSearchSize;
}

export interface WordSearchDeckDef {
  label: string;
  words: string[];
  fillers: string;
}

export const WORD_SEARCH_DECKS: Record<WordSearchDeck, WordSearchDeckDef> = {
  nature: {
    label: '自然风物',
    words: ['春风', '明月', '青山', '绿水', '白云', '花开', '雨落', '星光'],
    fillers: '山水云月花风日星海天草木石雨江河湖光',
  },
  life: {
    label: '生活器物',
    words: ['清晨', '书架', '茶香', '灯火', '纸笔', '门窗', '桌椅', '碗筷'],
    fillers: '木火竹水日月光风花石米线书香茶灯',
  },
  animals: {
    label: '动物草木',
    words: ['白兔', '黄牛', '金鱼', '飞鸟', '蝴蝶', '蜜蜂', '松鼠', '青蛙'],
    fillers: '山水草木花月风云雨虫鸟鱼兽青白黄绿',
  },
};

export const WORD_SEARCH_DECK_LABEL: Record<WordSearchDeck, string> = {
  nature: '自然风物',
  life: '生活器物',
  animals: '动物草木',
};

export const WORD_SEARCH_TOTAL = 8;

export type WordSearchEndedReason = '' | 'complete';

export interface HintCell {
  word: string;
  cells: Cell[];
}

export interface StateWordSearch {
  seed: number;
  deck: WordSearchDeck;
  size: WordSearchSize;
  grid: string[][];
  placements: WordPlacement[];
  found: string[];
  selected: Cell[];
  hint: HintCell | null;
  hints: number;
  score: number;
  streak: number;
  bestStreak: number;
  misses: number;
  total: number;
  status: 'playing' | 'done';
  endedReason: WordSearchEndedReason;
  lastEvent: '' | 'select' | 'found' | 'miss' | 'hint' | 'clear' | 'reset';
  lastWord: string;
  lastPoints: number;
  lastReason: '' | 'prefix' | 'line' | 'not-word';
  lastCell: string;
}

export type ActionWordSearch =
  | { type: 'pick'; row: number; col: number }
  | { type: 'hint' }
  | { type: 'clear' }
  | { type: 'reset' };

export interface ResultWordSearch {
  state: StateWordSearch;
  events: string[];
}

export function normalizeConfigWordSearch(raw: unknown): ConfigWordSearch {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const deck: WordSearchDeck =
    g.deck === 'nature' || g.deck === 'life' || g.deck === 'animals' ? g.deck : 'nature';
  const size: WordSearchSize = Number(g.size) === 10 ? 10 : 8;
  return { deck, size };
}

function cellsEqual(a: readonly Cell[], b: readonly Cell[]): boolean {
  return a.length === b.length && a.every((cell, i) => sameCell(cell, b[i] as Cell));
}

export function isWordSearchPrefix(prefix: string, words: readonly string[]): boolean {
  return words.some((word) => {
    const chars = Array.from(word);
    return word.startsWith(prefix) || chars.slice().reverse().join('').startsWith(prefix);
  });
}

export function isAdjacentCell(a: Cell, b: Cell): boolean {
  const dr = Math.abs(a.r - b.r);
  const dc = Math.abs(a.c - b.c);
  return dr <= 1 && dc <= 1 && (dr > 0 || dc > 0);
}

export function createStateWordSearch(seed: number, raw?: unknown): StateWordSearch {
  const config = normalizeConfigWordSearch(raw);
  const deck = WORD_SEARCH_DECKS[config.deck];
  const board = buildWordSearch(
    deck.words,
    config.size,
    createRng(hashSeed(`${seed}:word-search:${config.deck}:${config.size}`)),
    deck.fillers,
  );
  return {
    seed,
    deck: config.deck,
    size: config.size,
    grid: board.grid,
    placements: board.placements,
    found: [],
    selected: [],
    hint: null,
    hints: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    misses: 0,
    total: board.placements.length,
    status: 'playing',
    endedReason: '',
    lastEvent: '',
    lastWord: '',
    lastPoints: 0,
    lastReason: '',
    lastCell: '',
  };
}

export function unfoundWords(state: Pick<StateWordSearch, 'placements' | 'found'>): string[] {
  return state.placements.filter((p) => !state.found.includes(p.word)).map((p) => p.word);
}

export function dispatchWordSearch(state: StateWordSearch, action: ActionWordSearch): ResultWordSearch {
  if (action.type === 'reset') {
    return { state: { ...createStateWordSearch(state.seed, state), lastEvent: 'reset' }, events: ['reset'] };
  }
  if (state.status !== 'playing') return { state, events: [] };

  if (action.type === 'clear') {
    if (!state.selected.length) return { state, events: [] };
    return { state: { ...state, selected: [], lastEvent: 'clear', lastReason: '' }, events: ['clear'] };
  }

  if (action.type === 'hint') {
    const remaining = state.placements.filter((p) => !state.found.includes(p.word));
    if (!remaining.length) return { state, events: [] };
    const target = remaining[state.hints % remaining.length] as WordPlacement;
    return {
      state: {
        ...state,
        selected: [],
        hint: { word: target.word, cells: target.cells.slice(0, 2).map((cell) => ({ ...cell })) },
        hints: state.hints + 1,
        lastEvent: 'hint',
        lastWord: target.word,
        lastReason: '',
        lastCell: cellKey(target.cells[0]?.r ?? 0, target.cells[0]?.c ?? 0),
      },
      events: ['hint'],
    };
  }

  if (action.type !== 'pick') return { state, events: [] };
  const r = Math.floor(Number(action.row));
  const c = Math.floor(Number(action.col));
  const gridRow = state.grid[r];
  if (!gridRow || c < 0 || c >= gridRow.length) return { state, events: [] };
  const cell: Cell = { r, c };
  const key = cellKey(r, c);

  if (!state.selected.length) {
    return {
      state: {
        ...state,
        selected: [cell],
        lastEvent: 'select',
        lastReason: '',
        lastCell: key,
      },
      events: ['select'],
    };
  }

  const last = state.selected[state.selected.length - 1] as Cell;
  if (sameCell(last, cell)) {
    const nextSelected = state.selected.slice(0, -1);
    const cleared = nextSelected.length === 0;
    return {
      state: {
        ...state,
        selected: nextSelected,
        lastEvent: cleared ? 'clear' : 'select',
        lastReason: '',
        lastCell: key,
      },
      events: [cleared ? 'clear' : 'select'],
    };
  }
  if (state.selected.some((item) => sameCell(item, cell))) return { state, events: [] };

  let validLine = false;
  if (state.selected.length === 1) {
    validLine = isAdjacentCell(last, cell);
  } else {
    const prev = state.selected[state.selected.length - 2] as Cell;
    const dr = last.r - prev.r;
    const dc = last.c - prev.c;
    validLine = isAdjacentCell(last, cell) && cell.r - last.r === dr && cell.c - last.c === dc;
  }

  if (!validLine) {
    return {
      state: {
        ...state,
        selected: [],
        misses: state.misses + 1,
        streak: 0,
        lastEvent: 'miss',
        lastReason: 'line',
        lastWord: '',
        lastPoints: 0,
        lastCell: key,
      },
      events: ['miss'],
    };
  }

  const nextSelected = [...state.selected, cell];
  const candidate = nextSelected.map((item) => state.grid[item.r]?.[item.c] ?? '').join('');
  const remaining = state.placements.filter((p) => !state.found.includes(p.word));
  const matched = remaining.find((p) => {
    const forward = p.word === candidate && cellsEqual(p.cells, nextSelected);
    const reversedWord = Array.from(p.word).reverse().join('');
    const reversed = reversedWord === candidate && cellsEqual(p.cells, [...nextSelected].reverse());
    return forward || reversed;
  });

  if (matched) {
    const streak = state.streak + 1;
    const points = awardScore(100, streak, { step: 0.1, cap: 2 });
    const found = [...state.found, matched.word];
    const complete = found.length >= state.total;
    const hint = state.hint && state.hint.word === matched.word ? null : state.hint;
    return {
      state: {
        ...state,
        found,
        selected: [],
        hint,
        score: state.score + points,
        streak,
        bestStreak: Math.max(state.bestStreak, streak),
        status: complete ? 'done' : 'playing',
        endedReason: complete ? 'complete' : '',
        lastEvent: 'found',
        lastWord: matched.word,
        lastPoints: points,
        lastReason: '',
        lastCell: key,
      },
      events: complete ? ['found', 'done'] : ['found'],
    };
  }

  const stillPrefix = isWordSearchPrefix(
    candidate,
    remaining.map((p) => p.word),
  );
  if (stillPrefix) {
    return {
      state: {
        ...state,
        selected: nextSelected,
        lastEvent: 'select',
        lastReason: 'prefix',
        lastCell: key,
      },
      events: ['select'],
    };
  }

  return {
    state: {
      ...state,
      selected: [],
      misses: state.misses + 1,
      streak: 0,
      lastEvent: 'miss',
      lastReason: 'not-word',
      lastWord: '',
      lastPoints: 0,
      lastCell: key,
    },
    events: ['miss'],
  };
}

export function wordSearchSignature(state: Pick<StateWordSearch, 'deck' | 'size'>): string {
  return `${state.deck}:${state.size}`;
}