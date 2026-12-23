/**
 * @games/kernel-quiz-language — 外语学习闯关内核
 *
 * 三门外语（英语 / 日语罗马字 / 法语）× 三档难度，8 题一轮、3 颗心。
 * 题型覆盖：看词选义、看义选词、听音选词（浏览器本地语音可回退）、
 * 字母拼写。全部词条与选项在本地原创内置，不依赖网络或音频素材。
 * 纯函数状态机，零 DOM；随机只使用 state.rngState 推进的确定性 RNG。
 */
import { accuracy, awardScore, comboMultiplier, createRng, hashSeed, shuffle } from '@games/drill';

export type QuizLanguageLang = 'en' | 'ja' | 'fr';
export type QuizLanguageDifficulty = 'easy' | 'normal' | 'hard';
export type QuizLanguageKind = 'meaning' | 'word' | 'listen' | 'spell';
export type QuizLanguagePhase = 'asking' | 'feedback' | 'done';
export type QuizLanguageStatus = 'playing' | 'done';

export interface ConfigQuizLanguage {
  lang: QuizLanguageLang;
  difficulty: QuizLanguageDifficulty;
}

export interface QuizLanguageWord {
  id: string;
  term: string;
  reading: string;
  meaning: string;
  speech: string;
}

export interface QuizLanguageLangSpec {
  id: QuizLanguageLang;
  name: string;
  nativeName: string;
  speechLang: string;
  words: readonly QuizLanguageWord[];
}

export interface QuizLanguageDifficultySpec {
  id: QuizLanguageDifficulty;
  name: string;
  hint: string;
  hearts: number;
  basePoints: number;
  kinds: readonly QuizLanguageKind[];
}

export interface QuizLanguageTile {
  id: number;
  ch: string;
}

export interface QuizLanguageQuestion {
  id: number;
  wordId: string;
  kind: QuizLanguageKind;
  term: string;
  reading: string;
  speech: string;
  meaning: string;
  options: string[];
  /** 正确选项文本：选择题为选项内容，拼写题为完整拼写。 */
  answer: string;
  tiles: QuizLanguageTile[];
}

export interface StateQuizLanguage {
  seed: number;
  rngState: number;
  lang: QuizLanguageLang;
  difficulty: QuizLanguageDifficulty;
  questions: QuizLanguageQuestion[];
  index: number;
  total: number;
  phase: QuizLanguagePhase;
  status: QuizLanguageStatus;
  hearts: number;
  maxHearts: number;
  correct: number;
  wrong: number;
  streak: number;
  bestStreak: number;
  score: number;
  selected: number | null;
  lastPoints: number;
  lastEvent: string;
  lastCorrect: boolean | null;
  built: number[];
}

export type QuizLanguageCommand =
  | { type: 'choose'; index: number }
  | { type: 'take-tile'; tileId: number }
  | { type: 'erase' }
  | { type: 'submit-spell' }
  | { type: 'advance' };

export type QuizLanguageEvent =
  | 'correct'
  | 'wrong'
  | 'tile'
  | 'erase'
  | 'advance'
  | 'done'
  | 'invalid';

export interface QuizLanguageResult {
  state: StateQuizLanguage;
  events: QuizLanguageEvent[];
}

export interface QuizLanguageSummary {
  total: number;
  answered: number;
  correct: number;
  wrong: number;
  accuracy: number;
  stars: number;
  bestStreak: number;
  score: number;
  cleared: boolean;
  hearts: number;
  remaining: number;
}

export const QUIZ_LANGUAGE_QUESTION_COUNT = 8;

export const QUIZ_LANGUAGE_LANGS: Record<QuizLanguageLang, QuizLanguageLangSpec> = {
  en: {
    id: 'en',
    name: '英语',
    nativeName: 'English',
    speechLang: 'en-US',
    words: [
      { id: 'en-apple', term: 'apple', reading: '/ˈæp.əl/', meaning: '苹果', speech: 'apple' },
      { id: 'en-bread', term: 'bread', reading: '/bred/', meaning: '面包', speech: 'bread' },
      { id: 'en-water', term: 'water', reading: '/ˈwɔː.tər/', meaning: '水', speech: 'water' },
      { id: 'en-book', term: 'book', reading: '/bʊk/', meaning: '书', speech: 'book' },
      { id: 'en-cat', term: 'cat', reading: '/kæt/', meaning: '猫', speech: 'cat' },
      { id: 'en-dog', term: 'dog', reading: '/dɒɡ/', meaning: '狗', speech: 'dog' },
      { id: 'en-sun', term: 'sun', reading: '/sʌn/', meaning: '太阳', speech: 'sun' },
      { id: 'en-moon', term: 'moon', reading: '/muːn/', meaning: '月亮', speech: 'moon' },
      { id: 'en-rain', term: 'rain', reading: '/reɪn/', meaning: '雨', speech: 'rain' },
      { id: 'en-tree', term: 'tree', reading: '/triː/', meaning: '树', speech: 'tree' },
      { id: 'en-house', term: 'house', reading: '/haʊs/', meaning: '房子', speech: 'house' },
      { id: 'en-friend', term: 'friend', reading: '/frend/', meaning: '朋友', speech: 'friend' },
      { id: 'en-river', term: 'river', reading: '/ˈrɪv.ər/', meaning: '河流', speech: 'river' },
      { id: 'en-flower', term: 'flower', reading: '/ˈflaʊ.ər/', meaning: '花', speech: 'flower' },
      { id: 'en-music', term: 'music', reading: '/ˈmjuː.zɪk/', meaning: '音乐', speech: 'music' },
      { id: 'en-window', term: 'window', reading: '/ˈwɪn.dəʊ/', meaning: '窗户', speech: 'window' },
      { id: 'en-summer', term: 'summer', reading: '/ˈsʌm.ər/', meaning: '夏天', speech: 'summer' },
      { id: 'en-orange', term: 'orange', reading: '/ˈɒr.ɪndʒ/', meaning: '橙子', speech: 'orange' },
    ],
  },
  ja: {
    id: 'ja',
    name: '日语',
    nativeName: '日本語 · 罗马字',
    speechLang: 'ja-JP',
    words: [
      { id: 'ja-neko', term: 'neko', reading: 'ねこ', meaning: '猫', speech: 'ねこ' },
      { id: 'ja-inu', term: 'inu', reading: 'いぬ', meaning: '狗', speech: 'いぬ' },
      { id: 'ja-mizu', term: 'mizu', reading: 'みず', meaning: '水', speech: 'みず' },
      { id: 'ja-pan', term: 'pan', reading: 'パン', meaning: '面包', speech: 'パン' },
      { id: 'ja-hon', term: 'hon', reading: 'ほん', meaning: '书', speech: 'ほん' },
      { id: 'ja-hana', term: 'hana', reading: 'はな', meaning: '花', speech: 'はな' },
      { id: 'ja-tsuki', term: 'tsuki', reading: 'つき', meaning: '月亮', speech: 'つき' },
      { id: 'ja-taiyou', term: 'taiyou', reading: 'たいよう', meaning: '太阳', speech: 'たいよう' },
      { id: 'ja-ame', term: 'ame', reading: 'あめ', meaning: '雨', speech: 'あめ' },
      { id: 'ja-ki', term: 'ki', reading: 'き', meaning: '树', speech: 'き' },
      { id: 'ja-ie', term: 'ie', reading: 'いえ', meaning: '房子', speech: 'いえ' },
      { id: 'ja-tomo', term: 'tomo', reading: 'とも', meaning: '朋友', speech: 'とも' },
      { id: 'ja-kawa', term: 'kawa', reading: 'かわ', meaning: '河流', speech: 'かわ' },
      { id: 'ja-ongaku', term: 'ongaku', reading: 'おんがく', meaning: '音乐', speech: 'おんがく' },
      { id: 'ja-mado', term: 'mado', reading: 'まど', meaning: '窗户', speech: 'まど' },
      { id: 'ja-natsu', term: 'natsu', reading: 'なつ', meaning: '夏天', speech: 'なつ' },
      { id: 'ja-ringo', term: 'ringo', reading: 'りんご', meaning: '苹果', speech: 'りんご' },
      { id: 'ja-machi', term: 'machi', reading: 'まち', meaning: '城市', speech: 'まち' },
    ],
  },
  fr: {
    id: 'fr',
    name: '法语',
    nativeName: 'Français',
    speechLang: 'fr-FR',
    words: [
      { id: 'fr-pain', term: 'pain', reading: '/pɛ̃/', meaning: '面包', speech: 'pain' },
      { id: 'fr-eau', term: 'eau', reading: '/o/', meaning: '水', speech: 'eau' },
      { id: 'fr-livre', term: 'livre', reading: '/livʁ/', meaning: '书', speech: 'livre' },
      { id: 'fr-chat', term: 'chat', reading: '/ʃa/', meaning: '猫', speech: 'chat' },
      { id: 'fr-chien', term: 'chien', reading: '/ʃjɛ̃/', meaning: '狗', speech: 'chien' },
      { id: 'fr-soleil', term: 'soleil', reading: '/sɔ.lɛj/', meaning: '太阳', speech: 'soleil' },
      { id: 'fr-lune', term: 'lune', reading: '/lyn/', meaning: '月亮', speech: 'lune' },
      { id: 'fr-pluie', term: 'pluie', reading: '/plɥi/', meaning: '雨', speech: 'pluie' },
      { id: 'fr-arbre', term: 'arbre', reading: '/aʁbʁ/', meaning: '树', speech: 'arbre' },
      { id: 'fr-maison', term: 'maison', reading: '/mɛ.zɔ̃/', meaning: '房子', speech: 'maison' },
      { id: 'fr-ami', term: 'ami', reading: '/a.mi/', meaning: '朋友', speech: 'ami' },
      { id: 'fr-riviere', term: 'riviere', reading: '/ʁi.vjɛʁ/', meaning: '河流', speech: 'rivière' },
      { id: 'fr-fleur', term: 'fleur', reading: '/flœʁ/', meaning: '花', speech: 'fleur' },
      { id: 'fr-musique', term: 'musique', reading: '/my.zik/', meaning: '音乐', speech: 'musique' },
      { id: 'fr-fenetre', term: 'fenetre', reading: '/fə.nɛtʁ/', meaning: '窗户', speech: 'fenêtre' },
      { id: 'fr-ete', term: 'ete', reading: '/e.te/', meaning: '夏天', speech: 'été' },
      { id: 'fr-orange', term: 'orange', reading: '/ɔ.ʁɑ̃ʒ/', meaning: '橙子', speech: 'orange' },
      { id: 'fr-ville', term: 'ville', reading: '/vil/', meaning: '城市', speech: 'ville' },
    ],
  },
};

export const QUIZ_LANGUAGE_DIFFS: Record<QuizLanguageDifficulty, QuizLanguageDifficultySpec> = {
  easy: {
    id: 'easy',
    name: '启蒙',
    hint: '3 颗心 · 8 题 · 看词选义与听音选词',
    hearts: 3,
    basePoints: 100,
    kinds: ['meaning', 'listen', 'meaning', 'listen', 'meaning', 'listen', 'meaning', 'listen'],
  },
  normal: {
    id: 'normal',
    name: '进阶',
    hint: '3 颗心 · 8 题 · 加入看义选词与拼写',
    hearts: 3,
    basePoints: 125,
    kinds: ['word', 'listen', 'spell', 'word', 'listen', 'spell', 'word', 'listen'],
  },
  hard: {
    id: 'hard',
    name: '挑战',
    hint: '3 颗心 · 8 题 · 拼写与听音强化',
    hearts: 3,
    basePoints: 150,
    kinds: ['word', 'spell', 'listen', 'spell', 'word', 'listen', 'spell', 'word'],
  },
};

export const QUIZ_LANGUAGE_KIND_LABEL: Record<QuizLanguageKind, string> = {
  meaning: '看词选义',
  word: '看义选词',
  listen: '听音选词',
  spell: '字母拼写',
};

const LANG_IDS: readonly QuizLanguageLang[] = ['en', 'ja', 'fr'];
const DIFF_IDS: readonly QuizLanguageDifficulty[] = ['easy', 'normal', 'hard'];

export function normalizeConfigQuizLanguage(raw?: { lang?: unknown; difficulty?: unknown } | null): ConfigQuizLanguage {
  const lang = typeof raw?.lang === 'string' && (LANG_IDS as readonly string[]).includes(raw.lang)
    ? (raw.lang as QuizLanguageLang)
    : 'en';
  const difficulty =
    typeof raw?.difficulty === 'string' && (DIFF_IDS as readonly string[]).includes(raw.difficulty)
      ? (raw.difficulty as QuizLanguageDifficulty)
      : 'normal';
  return { lang, difficulty };
}

export function quizLanguageSignature(state: Pick<StateQuizLanguage, 'lang' | 'difficulty'>): string {
  return `${state.lang}:${state.difficulty}`;
}

function buildQuestion(
  id: number,
  word: QuizLanguageWord,
  pool: readonly QuizLanguageWord[],
  kind: QuizLanguageKind,
  seed: number,
): { question: QuizLanguageQuestion; rngState: number } {
  const state: StateQuizLanguage = {
    seed,
    rngState: (seed + id * 7919) >>> 0,
    lang: 'en',
    difficulty: 'normal',
    questions: [],
    index: 0,
    total: 0,
    phase: 'asking',
    status: 'playing',
    hearts: 3,
    maxHearts: 3,
    correct: 0,
    wrong: 0,
    streak: 0,
    bestStreak: 0,
    score: 0,
    selected: null,
    lastPoints: 0,
    lastEvent: '',
    lastCorrect: null,
    built: [],
  };
  const rng = createRng(state.rngState);
  const distractors = shuffle(
    pool.filter((w) => w.id !== word.id),
    rng,
  ).slice(0, 3);

  let options: string[] = [];
  let answer = '';
  let tiles: QuizLanguageTile[] = [];

  if (kind === 'meaning') {
    answer = word.meaning;
    options = shuffle([word, ...distractors], rng).map((w) => w.meaning);
  } else if (kind === 'word' || kind === 'listen') {
    answer = word.term;
    options = shuffle([word, ...distractors], rng).map((w) => w.term);
  } else {
    answer = word.term;
    const letters = [...word.term.toLowerCase()].map((ch, i) => ({ id: i, ch }));
    const extraPool = 'abcdefghijklmnopqrstuvwxyz'.split('');
    const used = new Set(letters.map((t) => t.ch));
    let extraId = letters.length;
    while (letters.length < word.term.length + 2) {
      const ch = extraPool[Math.floor(rng() * extraPool.length)] ?? 'a';
      if (used.has(ch) && rng() < 0.7) continue;
      used.add(ch);
      letters.push({ id: extraId++, ch });
    }
    tiles = shuffle(letters, rng);
  }

  state.rngState = Math.floor(rng() * 0xffffffff) >>> 0;
  const question: QuizLanguageQuestion = {
    id,
    wordId: word.id,
    kind,
    term: word.term,
    reading: word.reading,
    speech: word.speech,
    meaning: word.meaning,
    options,
    answer,
    tiles,
  };
  return { question, rngState: state.rngState };
}

export function createStateQuizLanguage(
  seed: number,
  raw?: Partial<ConfigQuizLanguage> | null,
): StateQuizLanguage {
  const cfg = normalizeConfigQuizLanguage(raw);
  const langSpec = QUIZ_LANGUAGE_LANGS[cfg.lang];
  const diff = QUIZ_LANGUAGE_DIFFS[cfg.difficulty];
  const baseSeed = (Number.isFinite(seed) ? Math.floor(seed) : 1) ^ hashSeed(`${cfg.lang}:${cfg.difficulty}`);
  const pickRng = createRng(baseSeed >>> 0);
  const picked = shuffle(langSpec.words, pickRng).slice(0, QUIZ_LANGUAGE_QUESTION_COUNT);

  const questions: QuizLanguageQuestion[] = [];
  let rngState = Math.floor(pickRng() * 0xffffffff) >>> 0;
  for (let i = 0; i < picked.length; i++) {
    const word = picked[i] as QuizLanguageWord;
    const kind = diff.kinds[i % diff.kinds.length] as QuizLanguageKind;
    const built = buildQuestion(i, word, langSpec.words, kind, (baseSeed + i * 977) >>> 0);
    questions.push(built.question);
    rngState = (rngState ^ built.rngState) >>> 0;
  }

  return {
    seed: baseSeed >>> 0,
    rngState,
    lang: cfg.lang,
    difficulty: cfg.difficulty,
    questions,
    index: 0,
    total: questions.length,
    phase: 'asking',
    status: 'playing',
    hearts: diff.hearts,
    maxHearts: diff.hearts,
    correct: 0,
    wrong: 0,
    streak: 0,
    bestStreak: 0,
    score: 0,
    selected: null,
    lastPoints: 0,
    lastEvent: '',
    lastCorrect: null,
    built: [],
  };
}

/** 当前题目；已结束时返回最后一题（避免 UI 空白）。 */
export function currentQuestion(state: StateQuizLanguage): QuizLanguageQuestion {
  const i = Math.min(Math.max(0, state.index), Math.max(0, state.questions.length - 1));
  return state.questions[i] as QuizLanguageQuestion;
}

/** 拼写题当前已经拼出的文本。 */
export function spellBuiltText(state: StateQuizLanguage): string {
  const q = currentQuestion(state);
  if (!q) return '';
  let out = '';
  for (const id of state.built) {
    const tile = q.tiles.find((t) => t.id === id);
    if (tile) out += tile.ch;
  }
  return out;
}

export function spellTileUsed(state: StateQuizLanguage, tileId: number): boolean {
  return state.built.includes(tileId);
}

function finishWrongOrCorrect(state: StateQuizLanguage, isCorrect: boolean): StateQuizLanguage {
  if (isCorrect) {
    const streak = state.streak + 1;
    const points = awardScore(QUIZ_LANGUAGE_DIFFS[state.difficulty].basePoints, streak, { step: 0.15, cap: 3 });
    return {
      ...state,
      phase: 'feedback',
      correct: state.correct + 1,
      streak,
      bestStreak: Math.max(state.bestStreak, streak),
      score: state.score + points,
      lastPoints: points,
      lastEvent: 'correct',
      lastCorrect: true,
    };
  }
  return {
    ...state,
    phase: 'feedback',
    wrong: state.wrong + 1,
    hearts: Math.max(0, state.hearts - 1),
    streak: 0,
    lastPoints: 0,
    lastEvent: 'wrong',
    lastCorrect: false,
  };
}

function dispatchChoose(state: StateQuizLanguage, index: number): QuizLanguageResult {
  if (state.status === 'done' || state.phase !== 'asking') {
    return { state, events: ['invalid'] };
  }
  const q = currentQuestion(state);
  if (!q || q.kind === 'spell') return { state, events: ['invalid'] };
  if (!Number.isInteger(index) || index < 0 || index >= q.options.length) {
    return { state, events: ['invalid'] };
  }
  const chosen = q.options[index] as string;
  const next = finishWrongOrCorrect({ ...state, selected: index }, chosen === q.answer);
  return { state: next, events: [next.lastEvent as QuizLanguageEvent] };
}

function dispatchTakeTile(state: StateQuizLanguage, tileId: number): QuizLanguageResult {
  if (state.status === 'done' || state.phase !== 'asking') return { state, events: ['invalid'] };
  const q = currentQuestion(state);
  if (!q || q.kind !== 'spell') return { state, events: ['invalid'] };
  const tile = q.tiles.find((t) => t.id === tileId);
  if (!tile || state.built.includes(tileId)) return { state, events: ['invalid'] };
  return { state: { ...state, built: [...state.built, tileId], lastEvent: 'tile' }, events: ['tile'] };
}

function dispatchErase(state: StateQuizLanguage): QuizLanguageResult {
  if (state.status === 'done' || state.phase !== 'asking') return { state, events: ['invalid'] };
  const q = currentQuestion(state);
  if (!q || q.kind !== 'spell' || state.built.length === 0) return { state, events: ['invalid'] };
  return { state: { ...state, built: state.built.slice(0, -1), lastEvent: 'erase' }, events: ['erase'] };
}

function dispatchSubmitSpell(state: StateQuizLanguage): QuizLanguageResult {
  if (state.status === 'done' || state.phase !== 'asking') return { state, events: ['invalid'] };
  const q = currentQuestion(state);
  if (!q || q.kind !== 'spell') return { state, events: ['invalid'] };
  const text = spellBuiltText(state);
  if (!text) return { state, events: ['invalid'] };
  const next = finishWrongOrCorrect(state, text.toLowerCase() === q.answer.toLowerCase());
  return { state: next, events: [next.lastEvent as QuizLanguageEvent] };
}

function dispatchAdvance(state: StateQuizLanguage): QuizLanguageResult {
  if (state.status === 'done' || state.phase !== 'feedback') return { state, events: ['invalid'] };
  const outOfHearts = state.hearts <= 0;
  const lastQuestion = state.index + 1 >= state.total;
  if (outOfHearts || lastQuestion) {
    const done: StateQuizLanguage = {
      ...state,
      phase: 'done',
      status: 'done',
      selected: null,
      built: [],
      lastEvent: 'done',
    };
    return { state: done, events: ['done'] };
  }
  return {
    state: {
      ...state,
      index: state.index + 1,
      phase: 'asking',
      selected: null,
      built: [],
      lastPoints: 0,
      lastCorrect: null,
      lastEvent: 'advance',
    },
    events: ['advance'],
  };
}

export function dispatchQuizLanguage(state: StateQuizLanguage, cmd: QuizLanguageCommand): QuizLanguageResult {
  if (!cmd || typeof cmd !== 'object') return { state, events: ['invalid'] };
  switch (cmd.type) {
    case 'choose':
      return dispatchChoose(state, cmd.index);
    case 'take-tile':
      return dispatchTakeTile(state, cmd.tileId);
    case 'erase':
      return dispatchErase(state);
    case 'submit-spell':
      return dispatchSubmitSpell(state);
    case 'advance':
      return dispatchAdvance(state);
    default:
      return { state, events: ['invalid'] };
  }
}

export function quizLanguageSummary(state: StateQuizLanguage): QuizLanguageSummary {
  const answered = state.correct + state.wrong;
  const acc = accuracy(state.correct, Math.max(1, answered));
  const cleared = state.status === 'done' && state.hearts > 0;
  const stars = !cleared ? 0 : acc >= 0.9 ? 3 : acc >= 0.7 ? 2 : 1;
  return {
    total: state.total,
    answered,
    correct: state.correct,
    wrong: state.wrong,
    accuracy: Math.round(acc * 100),
    stars,
    bestStreak: state.bestStreak,
    score: state.score,
    cleared,
    hearts: state.hearts,
    remaining: Math.max(0, state.total - state.index - (state.status === 'done' ? 0 : 1)),
  };
}

/** 当前连击倍率（供 UI 显示）。 */
export function quizLanguageCombo(state: StateQuizLanguage): number {
  return comboMultiplier(state.streak, { step: 0.15, cap: 3 });
}