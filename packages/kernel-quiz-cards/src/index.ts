import {
  awardScore,
  createRng,
  hashSeed,
  reviewCard,
  shuffle,
  type ReviewGrade,
} from '@games/drill';

export type CardsDeckId = 'science' | 'words' | 'life';
export type CardsMode = 'study' | 'quiz';

export interface StudyCard {
  id: string;
  question: string;
  answer: string;
  /** Three wrong options used only by quiz mode. */
  distractors: string[];
  note: string;
}

export interface CardsDeck {
  label: string;
  cards: StudyCard[];
}

export const QUIZ_CARDS_TOTAL = 8;
export const QUIZ_CARDS_PASS = 6;
export const CARDS_DECK_LABEL: Record<CardsDeckId, string> = {
  science: '自然科学',
  words: '语言文字',
  life: '生活常识',
};
export const CARDS_MODE_LABEL: Record<CardsMode, string> = {
  study: '翻卡记忆',
  quiz: '选择题测验',
};

export const CARDS_DECKS: Record<CardsDeckId, CardsDeck> = {
  science: {
    label: CARDS_DECK_LABEL.science,
    cards: [
      {
        id: 's01',
        question: '标准大气压下，纯水在多少摄氏度结冰？',
        answer: '0°C',
        distractors: ['10°C', '32°C', '100°C'],
        note: '标准大气压下水的凝固点是 0°C，沸点是 100°C。',
      },
      {
        id: 's02',
        question: '太阳系中体积最大的行星是哪一颗？',
        answer: '木星',
        distractors: ['土星', '地球', '海王星'],
        note: '木星是太阳系中体积和质量最大的行星。',
      },
      {
        id: 's03',
        question: '植物利用光能制造养分的过程叫什么？',
        answer: '光合作用',
        distractors: ['呼吸作用', '蒸腾作用', '发酵作用'],
        note: '绿色植物利用光能，把二氧化碳和水合成有机物并释放氧气。',
      },
      {
        id: 's04',
        question: '声音能在真空中传播吗？',
        answer: '不能',
        distractors: ['能，速度更快', '能，但听不见', '只在夜晚能'],
        note: '声音需要介质传播，真空中没有介质，所以不能传声。',
      },
      {
        id: 's05',
        question: '金刚石和石墨主要由哪种元素组成？',
        answer: '碳',
        distractors: ['硅', '铁', '氧'],
        note: '金刚石和石墨都是碳的单质，只是碳原子的排列方式不同。',
      },
      {
        id: 's06',
        question: '成年人身体通常有多少块骨头？',
        answer: '206 块',
        distractors: ['106 块', '306 块', '406 块'],
        note: '成年人骨骼通常为 206 块，婴儿时期更多，部分骨骼会随生长融合。',
      },
      {
        id: 's07',
        question: '彩虹通常按几种主要颜色描述？',
        answer: '七种',
        distractors: ['三种', '五种', '九种'],
        note: '彩虹常按红、橙、黄、绿、蓝、靛、紫七色描述。',
      },
      {
        id: 's08',
        question: '地球绕太阳公转一周大约需要多久？',
        answer: '一年',
        distractors: ['一天', '一个月', '十年'],
        note: '地球绕太阳公转一周约 365 天，也就是一年。',
      },
    ],
  },
  words: {
    label: CARDS_DECK_LABEL.words,
    cards: [
      {
        id: 'w01',
        question: '“明”字由哪两个部件组成？',
        answer: '日 + 月',
        distractors: ['木 + 子', '口 + 月', '日 + 木'],
        note: '“明”是左右结构，左边是日，右边是月。',
      },
      {
        id: 'w02',
        question: '成语“画蛇添足”比喻什么？',
        answer: '做了多余的事',
        distractors: ['画技非常高超', '做事速度很快', '缺少关键步骤'],
        note: '画蛇添足比喻做了多余的事，反而把事情弄糟。',
      },
      {
        id: 'w03',
        question: '《静夜思》的作者是谁？',
        answer: '李白',
        distractors: ['杜甫', '白居易', '王维'],
        note: '《静夜思》是唐代诗人李白的作品。',
      },
      {
        id: 'w04',
        question: '英语字母表一共有多少个字母？',
        answer: '26 个',
        distractors: ['24 个', '28 个', '30 个'],
        note: '英语字母表由 26 个拉丁字母组成。',
      },
      {
        id: 'w05',
        question: '“大”的反义词是什么？',
        answer: '小',
        distractors: ['多', '高', '远'],
        note: '“大”和“小”是一组常用反义词。',
      },
      {
        id: 'w06',
        question: '汉语拼音中，“b、p、m、f”属于什么？',
        answer: '声母',
        distractors: ['韵母', '声调', '整体认读音节'],
        note: 'b、p、m、f 都是汉语拼音的声母。',
      },
      {
        id: 'w07',
        question: '“山”字一共有几画？',
        answer: '3 画',
        distractors: ['2 画', '4 画', '5 画'],
        note: '“山”的笔顺是竖、竖折、竖，共 3 画。',
      },
      {
        id: 'w08',
        question: '下面哪个词表示“非常安静”？',
        answer: '鸦雀无声',
        distractors: ['人声鼎沸', '锣鼓喧天', '川流不息'],
        note: '鸦雀无声形容非常安静；其余三个词都形容热闹或连续不断。',
      },
    ],
  },
  life: {
    label: CARDS_DECK_LABEL.life,
    cards: [
      {
        id: 'l01',
        question: '一星期有多少天？',
        answer: '7 天',
        distractors: ['5 天', '6 天', '8 天'],
        note: '一星期通常按 7 天计算。',
      },
      {
        id: 'l02',
        question: '交通信号灯中，哪种颜色表示停止通行？',
        answer: '红灯',
        distractors: ['绿灯', '黄灯', '蓝灯'],
        note: '红灯停、绿灯行、黄灯亮了等一等。',
      },
      {
        id: 'l03',
        question: '做饭前和饭前便后，应该先做什么？',
        answer: '用流动水和肥皂洗手',
        distractors: ['直接用衣服擦手', '只喷香水', '用冷水冲一下餐具'],
        note: '用流动水和肥皂认真洗手有助于减少病菌传播。',
      },
      {
        id: 'l04',
        question: '标准大气压下，水的沸点是多少摄氏度？',
        answer: '100°C',
        distractors: ['0°C', '50°C', '200°C'],
        note: '标准大气压下水的沸点是 100°C。',
      },
      {
        id: 'l05',
        question: '三角形三个内角的和是多少度？',
        answer: '180°',
        distractors: ['90°', '270°', '360°'],
        note: '平面三角形内角和为 180°。',
      },
      {
        id: 'l06',
        question: '一天有多少小时？',
        answer: '24 小时',
        distractors: ['12 小时', '20 小时', '36 小时'],
        note: '一天通常按 24 小时计算。',
      },
      {
        id: 'l07',
        question: '人体面积最大的器官是什么？',
        answer: '皮肤',
        distractors: ['肝脏', '心脏', '肺'],
        note: '皮肤覆盖全身，是人体面积最大的器官。',
      },
      {
        id: 'l08',
        question: '下面哪项属于可回收物？',
        answer: '干净的塑料瓶',
        distractors: ['用过的纸巾', '果皮', '剩饭剩菜'],
        note: '干净的塑料瓶可以回收再利用；纸巾、果皮和剩饭剩菜不属于可回收物。',
      },
    ],
  },
};

export interface ConfigQuizCards {
  deck: CardsDeckId;
  mode: CardsMode;
}

export function normalizeConfigQuizCards(raw: unknown): ConfigQuizCards {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const deck: CardsDeckId = g.deck === 'words' || g.deck === 'life' || g.deck === 'science' ? g.deck : 'science';
  const mode: CardsMode = g.mode === 'quiz' ? 'quiz' : 'study';
  return { deck, mode };
}

export function deckCards(deck: CardsDeckId): StudyCard[] {
  return CARDS_DECKS[deck].cards;
}

/** Deterministic four-option order for a card. */
export function cardsChoices(card: StudyCard, seed: number | string): string[] {
  const rng = createRng(hashSeed(`cards:${seed}:${card.id}`));
  return shuffle([card.answer, ...card.distractors], rng);
}

export type CardsLastEvent =
  | ''
  | 'flip'
  | 'rate-again'
  | 'rate-hard'
  | 'rate-good'
  | 'pick-correct'
  | 'pick-wrong'
  | 'next'
  | 'done'
  | 'reset';

export interface StateQuizCards {
  seed: number;
  deck: CardsDeckId;
  mode: CardsMode;
  total: number;
  /** Remaining cards to show (current is queue[0]). */
  queue: number[];
  /** Cards to revisit once after the first pass (study mode only). */
  requeue: number[];
  pass: 0 | 1 | 2;
  cardIndex: number;
  card: StudyCard | null;
  revealed: boolean;
  choices: string[];
  picked: number | null;
  boxes: Record<string, number>;
  score: number;
  streak: number;
  bestStreak: number;
  correctCount: number;
  wrongCount: number;
  goodCount: number;
  hardCount: number;
  againCount: number;
  firstPassDone: number;
  status: 'playing' | 'done';
  passed: boolean;
  lastEvent: CardsLastEvent;
  lastGrade: '' | ReviewGrade;
  lastPoints: number;
  lastCorrect: boolean | null;
  lastPicked: string;
  lastAnswer: string;
}

export type ActionQuizCards =
  | { type: 'flip' }
  | { type: 'rate'; grade: ReviewGrade }
  | { type: 'pick'; index: number }
  | { type: 'next' }
  | { type: 'reset' };

export interface ResultQuizCards {
  state: StateQuizCards;
  events: string[];
}

function cardAt(deck: CardsDeckId, index: number): StudyCard {
  return CARDS_DECKS[deck].cards[index] as StudyCard;
}

export function createStateQuizCards(
  seed: number,
  raw?: unknown,
  prevBoxes?: Record<string, number>,
): StateQuizCards {
  const config = normalizeConfigQuizCards(raw);
  const rng = createRng(hashSeed(`cards-order:${seed}:${config.deck}:${config.mode}`));
  const order = shuffle(
    Array.from({ length: QUIZ_CARDS_TOTAL }, (_, i) => i),
    rng,
  );
  const boxes: Record<string, number> = {};
  for (const c of deckCards(config.deck)) {
    const saved = prevBoxes && typeof prevBoxes[c.id] === 'number' ? Math.max(0, Math.min(3, Math.floor(prevBoxes[c.id] as number))) : 0;
    boxes[c.id] = saved;
  }
  const first = order[0] as number;
  const card = cardAt(config.deck, first);
  return {
    seed,
    deck: config.deck,
    mode: config.mode,
    total: QUIZ_CARDS_TOTAL,
    queue: order,
    requeue: [],
    pass: 0,
    cardIndex: first,
    card,
    revealed: false,
    choices: config.mode === 'quiz' ? cardsChoices(card, seed) : [],
    picked: null,
    boxes,
    score: 0,
    streak: 0,
    bestStreak: 0,
    correctCount: 0,
    wrongCount: 0,
    goodCount: 0,
    hardCount: 0,
    againCount: 0,
    firstPassDone: 0,
    status: 'playing',
    passed: false,
    lastEvent: '',
    lastGrade: '',
    lastPoints: 0,
    lastCorrect: null,
    lastPicked: '',
    lastAnswer: '',
  };
}

function moveNext(state: StateQuizCards, events: string[]): ResultQuizCards {
  const movedDone = state.mode === 'quiz' ? state.firstPassDone + 1 : state.firstPassDone;
  if (state.queue.length > 1) {
    const queue = state.queue.slice(1);
    const nextIndex = queue[0] as number;
    const card = cardAt(state.deck, nextIndex);
    return {
      state: {
        ...state,
        queue,
        firstPassDone: movedDone,
        cardIndex: nextIndex,
        card,
        revealed: false,
        choices: state.mode === 'quiz' ? cardsChoices(card, state.seed) : [],
        picked: null,
      },
      events,
    };
  }
  if (state.mode === 'study' && state.pass === 0 && state.requeue.length > 0) {
    const queue = [...state.requeue];
    const nextIndex = queue[0] as number;
    const card = cardAt(state.deck, nextIndex);
    return {
      state: {
        ...state,
        pass: 1,
        queue,
        firstPassDone: movedDone,
        requeue: [],
        cardIndex: nextIndex,
        card,
        revealed: false,
        choices: [],
        picked: null,
      },
      events,
    };
  }
  return {
    state: {
      ...state,
      queue: [],
      requeue: [],
      pass: 2,
      firstPassDone: movedDone,
      cardIndex: -1,
      card: null,
      revealed: false,
      choices: [],
      picked: null,
      status: 'done',
      passed: state.mode === 'study' ? state.goodCount + state.hardCount >= QUIZ_CARDS_PASS : state.correctCount >= QUIZ_CARDS_PASS,
      lastEvent: 'done',
    },
    events: [...events, 'done'],
  };
}

export function dispatchQuizCards(state: StateQuizCards, action: ActionQuizCards): ResultQuizCards {
  if (action.type === 'reset') {
    const fresh = createStateQuizCards(state.seed, { deck: state.deck, mode: state.mode }, state.boxes);
    return { state: { ...fresh, lastEvent: 'reset' }, events: ['reset'] };
  }
  if (state.status !== 'playing') return { state, events: [] };

  if (state.mode === 'study') {
    if (action.type === 'flip') {
      if (state.revealed) return { state, events: [] };
      return { state: { ...state, revealed: true, lastEvent: 'flip' }, events: ['flip'] };
    }
    if (action.type === 'rate') {
      if (!state.revealed || !state.card) return { state, events: [] };
      const grade = action.grade === 'again' || action.grade === 'hard' || action.grade === 'good' ? action.grade : 'good';
      const id = state.card.id;
      const oldBox = state.boxes[id] ?? 0;
      const next = reviewCard(
        { id, box: oldBox, dueRound: 0, seen: 0, lapses: 0 },
        id,
        grade,
        state.pass,
      );
      const boxes = { ...state.boxes, [id]: next.box };
      const firstPass = state.pass === 0;
      const points = grade === 'good' ? (firstPass ? 100 : 50) : grade === 'hard' ? (firstPass ? 50 : 25) : 0;
      const goodCount = state.goodCount + (grade === 'good' ? 1 : 0);
      const hardCount = state.hardCount + (grade === 'hard' ? 1 : 0);
      const againCount = state.againCount + (grade === 'again' ? 1 : 0);
      const requeue = firstPass && grade === 'again' ? [...state.requeue, state.cardIndex] : state.requeue;
      const firstPassDone = firstPass ? state.firstPassDone + 1 : state.firstPassDone;
      const base: StateQuizCards = {
        ...state,
        boxes,
        score: state.score + points,
        goodCount,
        hardCount,
        againCount,
        firstPassDone,
        requeue,
        lastEvent: grade === 'again' ? 'rate-again' : grade === 'hard' ? 'rate-hard' : 'rate-good',
        lastGrade: grade,
        lastPoints: points,
        lastAnswer: state.card.answer,
        lastCorrect: grade !== 'again',
      };
      return moveNext(base, [base.lastEvent]);
    }
    return { state, events: [] };
  }

  if (action.type === 'pick') {
    if (!state.card || state.picked !== null) return { state, events: [] };
    const idx = action.index;
    if (!Number.isInteger(idx) || idx < 0 || idx >= state.choices.length) return { state, events: [] };
    const chosen = state.choices[idx] as string;
    const correct = chosen === state.card.answer;
    const streak = correct ? state.streak + 1 : 0;
    const points = correct ? awardScore(100, streak, { step: 0.1, cap: 2 }) : 0;
    const lastEvent: CardsLastEvent = correct ? 'pick-correct' : 'pick-wrong';
    return {
      state: {
        ...state,
        picked: idx,
        score: state.score + points,
        streak,
        bestStreak: Math.max(state.bestStreak, streak),
        correctCount: state.correctCount + (correct ? 1 : 0),
        wrongCount: state.wrongCount + (correct ? 0 : 1),
        lastEvent,
        lastPoints: points,
        lastCorrect: correct,
        lastPicked: chosen,
        lastAnswer: state.card.answer,
      },
      events: [lastEvent],
    };
  }

  if (action.type === 'next') {
    if (state.picked === null) return { state, events: [] };
    return moveNext({ ...state, lastEvent: 'next' }, ['next']);
  }

  return { state, events: [] };
}