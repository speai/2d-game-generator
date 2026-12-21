import {
  accuracy,
  compareTyping,
  createRng,
  hashSeed,
  shuffle,
  typingChars,
  type TypingCharState,
} from '@games/drill';

export type TypingLang = 'en' | 'zh';
export type TypingMode = 'words' | 'sentences' | 'mixed';

export interface ConfigQuizTyping {
  lang: TypingLang;
  mode: TypingMode;
}

export const TYPING_ROUNDS = 5;
export const TYPING_LANG_LABEL: Record<TypingLang, string> = { en: 'English', zh: '中文' };
export const TYPING_MODE_LABEL: Record<TypingMode, string> = { words: '单词', sentences: '句子', mixed: '混合' };

/** Original short practice words (lowercase ASCII). */
export const TYPING_WORDS: Record<TypingLang, string[]> = {
  en: [
    'sun', 'moon', 'star', 'river', 'cloud', 'garden', 'pencil', 'window', 'orange', 'silver',
    'planet', 'bridge', 'forest', 'coffee', 'summer', 'gentle', 'bright', 'puzzle', 'market', 'breeze',
  ],
  zh: [
    '早晨', '河流', '星光', '花园', '铅笔', '窗户', '清风', '远方', '书本', '山川',
    '春雨', '秋叶', '白云', '灯塔', '小路', '晨光', '田野', '海浪', '青草', '夜空',
  ],
};

/** Original short practice sentences written for this template. */
export const TYPING_SENTENCES: Record<TypingLang, string[]> = {
  en: [
    'The morning sun warms the quiet garden.',
    'A small boat drifts along the calm river.',
    'Green leaves dance in the soft spring wind.',
    'The old clock ticks beside the wooden desk.',
    'Bright stars fill the clear night sky.',
    'A paper plane glides across the classroom.',
    'Fresh bread smells wonderful in the kitchen.',
    'Two friends share a map and a smile.',
  ],
  zh: [
    '清晨的阳光照进安静的小院。',
    '一只小船缓缓驶过平静的河面。',
    '春风轻轻吹过绿色的田野。',
    '窗外的树叶在雨里沙沙作响。',
    '夜幕降临，星星点亮了整片天空。',
    '小猫趴在窗台上晒太阳。',
    '远处的灯塔照亮了回家的路。',
    '秋天的风把树叶染成了金色。',
  ],
};

export function normalizeConfigQuizTyping(raw: unknown): ConfigQuizTyping {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const lang: TypingLang = g.lang === 'zh' ? 'zh' : 'en';
  const mode: TypingMode = g.mode === 'sentences' || g.mode === 'mixed' ? g.mode : 'words';
  return { lang, mode };
}

/** Deterministic five-prompt queue for a run. */
export function typingQueue(seed: number, raw?: unknown): string[] {
  const config = normalizeConfigQuizTyping(raw);
  const rng = createRng(hashSeed(`typing:${seed}:${config.lang}:${config.mode}`));
  const words = shuffle(TYPING_WORDS[config.lang], rng);
  const sentences = shuffle(TYPING_SENTENCES[config.lang], rng);
  const out: string[] = [];
  for (let i = 0; i < TYPING_ROUNDS; i++) {
    if (config.mode === 'words') out.push(words[i % words.length] as string);
    else if (config.mode === 'sentences') out.push(sentences[i % sentences.length] as string);
    else if (i % 2 === 0) out.push(words[Math.floor(i / 2) % words.length] as string);
    else out.push(sentences[Math.floor(i / 2) % sentences.length] as string);
  }
  return out;
}

export type TypingLastEvent = '' | 'input' | 'line' | 'skip' | 'done' | 'reset';

export interface StateQuizTyping {
  seed: number;
  lang: TypingLang;
  mode: TypingMode;
  total: number;
  /** Zero-based current prompt (equals total once done). */
  round: number;
  queue: string[];
  prompt: string;
  input: string;
  states: TypingCharState[];
  typedChars: number;
  correctChars: number;
  progress: number;
  keystrokes: number;
  mistakes: number;
  lineKeys: number;
  lineMistakes: number;
  totalCorrectChars: number;
  totalTargetChars: number;
  skipped: number;
  score: number;
  status: 'playing' | 'done';
  lastEvent: TypingLastEvent;
  lastPoints: number;
  lastAccuracy: number;
  lastLine: string;
  lastLineChars: number;
  lastSkipped: boolean;
}

export type ActionQuizTyping =
  | { type: 'input'; value: string }
  | { type: 'skip' }
  | { type: 'reset' };

export interface ResultQuizTyping {
  state: StateQuizTyping;
  events: string[];
}

function liveState(prompt: string, input: string): Pick<StateQuizTyping, 'states' | 'typedChars' | 'correctChars' | 'progress'> {
  const cmp = compareTyping(prompt, input);
  return {
    states: cmp.states,
    typedChars: cmp.typedChars,
    correctChars: cmp.correctChars,
    progress: cmp.progress,
  };
}

export function createStateQuizTyping(seed: number, raw?: unknown): StateQuizTyping {
  const config = normalizeConfigQuizTyping(raw);
  const queue = typingQueue(seed, config);
  const prompt = queue[0] as string;
  return {
    seed,
    lang: config.lang,
    mode: config.mode,
    total: TYPING_ROUNDS,
    round: 0,
    queue,
    prompt,
    input: '',
    states: Array.from({ length: typingChars(prompt).length }, () => 'pending' as const),
    typedChars: 0,
    correctChars: 0,
    progress: 0,
    keystrokes: 0,
    mistakes: 0,
    lineKeys: 0,
    lineMistakes: 0,
    totalCorrectChars: 0,
    totalTargetChars: 0,
    skipped: 0,
    score: 0,
    status: 'playing',
    lastEvent: '',
    lastPoints: 0,
    lastAccuracy: 0,
    lastLine: '',
    lastLineChars: 0,
    lastSkipped: false,
  };
}

function nextPrompt(
  state: StateQuizTyping,
  lastEvent: TypingLastEvent,
  lastLine: string,
  lastPoints: number,
  lastAccuracy: number,
  lastSkipped: boolean,
): ResultQuizTyping {
  if (state.round + 1 >= state.total) {
    return {
      state: {
        ...state,
        round: state.total,
        status: 'done',
        lastEvent: 'done',
        lastPoints,
        lastAccuracy,
        lastLine,
        lastLineChars: typingChars(lastLine).length,
        lastSkipped,
      },
      events: [lastEvent, 'done'].filter((e, i, arr) => arr.indexOf(e) === i),
    };
  }
  const round = state.round + 1;
  const prompt = state.queue[round] as string;
  return {
    state: {
      ...state,
      round,
      prompt,
      input: '',
      states: Array.from({ length: typingChars(prompt).length }, () => 'pending' as const),
      typedChars: 0,
      correctChars: 0,
      progress: 0,
      lineKeys: 0,
      lineMistakes: 0,
      lastEvent,
      lastPoints,
      lastAccuracy,
      lastLine,
      lastLineChars: typingChars(lastLine).length,
      lastSkipped,
    },
    events: [lastEvent],
  };
}

export function dispatchQuizTyping(state: StateQuizTyping, action: ActionQuizTyping): ResultQuizTyping {
  if (action.type === 'reset') {
    return { state: { ...createStateQuizTyping(state.seed, state), lastEvent: 'reset' }, events: ['reset'] };
  }
  if (state.status !== 'playing') return { state, events: [] };

  if (action.type === 'skip') {
    const skipped = state.skipped + 1;
    const targetLen = typingChars(state.prompt).length;
    const base: StateQuizTyping = {
      ...state,
      skipped,
      totalTargetChars: state.totalTargetChars + targetLen,
    };
    return nextPrompt(base, 'skip', state.prompt, 0, 0, true);
  }

  if (action.type === 'input') {
    const targetChars = typingChars(state.prompt);
    const oldChars = typingChars(state.input);
    const rawChars = typingChars(typeof action.value === 'string' ? action.value : '');
    const newChars = rawChars.slice(0, targetChars.length);
    const newValue = newChars.join('');
    if (newValue === state.input) return { state, events: [] };

    let prefix = 0;
    while (prefix < oldChars.length && prefix < newChars.length && oldChars[prefix] === newChars[prefix]) prefix++;
    let addedKeys = 0;
    let addedMistakes = 0;
    for (let i = prefix; i < newChars.length; i++) {
      addedKeys++;
      if (newChars[i] !== targetChars[i]) addedMistakes++;
    }
    const lineKeys = state.lineKeys + addedKeys;
    const lineMistakes = state.lineMistakes + addedMistakes;
    const keystrokes = state.keystrokes + addedKeys;
    const mistakes = state.mistakes + addedMistakes;
    const live = liveState(state.prompt, newValue);
    const base: StateQuizTyping = {
      ...state,
      input: newValue,
      ...live,
      keystrokes,
      mistakes,
      lineKeys,
      lineMistakes,
      lastEvent: 'input',
    };
    const cmp = compareTyping(state.prompt, newValue);
    if (!cmp.done) return { state: base, events: ['input'] };

    const targetLen = targetChars.length;
    const lineAccuracy = lineKeys > 0 ? accuracy(lineKeys - lineMistakes, lineKeys) : 1;
    const linePoints = Math.max(10, targetLen * 10 - lineMistakes * 15);
    const scored: StateQuizTyping = {
      ...base,
      totalCorrectChars: state.totalCorrectChars + targetLen,
      totalTargetChars: state.totalTargetChars + targetLen,
      score: state.score + linePoints,
    };
    return nextPrompt(scored, 'line', state.prompt, linePoints, lineAccuracy, false);
  }

  return { state, events: [] };
}

/** Overall accuracy 0..1 based on completed prompt characters vs all presented prompt characters. */
export function typingOverallAccuracy(state: StateQuizTyping): number {
  return accuracy(state.totalCorrectChars, state.totalTargetChars);
}