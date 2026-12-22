import { awardScore, createRng, hashSeed, shuffle, type Rng } from '@games/drill';

export type DuoDeck = 'nature' | 'science' | 'life';
export type DuoRounds = 6 | 10;

export interface ConfigQuizDuo {
  deck: DuoDeck;
  rounds: DuoRounds;
}

export interface DuoQuestion {
  id: string;
  q: string;
  options: readonly [string, string, string, string];
  answer: number;
  explain: string;
}

export interface DuoDeckDef {
  label: string;
  questions: readonly DuoQuestion[];
}

export const DUO_DECK_LABEL: Record<DuoDeck, string> = {
  nature: '自然常识',
  science: '科学常识',
  life: '生活常识',
};

/** All questions are original, self-written common-knowledge items. */
export const DUO_DECKS: Record<DuoDeck, DuoDeckDef> = {
  nature: {
    label: '自然常识',
    questions: [
      { id: 'n01', q: '企鹅主要生活在哪个区域？', options: ['北极', '南极', '赤道雨林', '热带沙漠'], answer: 1, explain: '企鹅大多分布在南半球，南极洲沿岸最为集中。' },
      { id: 'n02', q: '向日葵幼嫩的花盘通常会朝向哪里？', options: ['太阳', '月亮', '北方', '地心'], answer: 0, explain: '幼嫩花盘会跟着太阳转动，成熟后多半朝东。' },
      { id: 'n03', q: '下列哪种动物不是哺乳动物？', options: ['海豚', '鲸', '海龟', '蝙蝠'], answer: 2, explain: '海龟是爬行动物，到沙滩上产卵孵化。' },
      { id: 'n04', q: '彩虹通常由几种主要颜色组成？', options: ['三种', '五种', '七种', '九种'], answer: 2, explain: '彩虹常被分为红、橙、黄、绿、蓝、靛、紫七色。' },
      { id: 'n05', q: '地球上面积最大的海洋是？', options: ['大西洋', '印度洋', '北冰洋', '太平洋'], answer: 3, explain: '太平洋是地球上面积最大、最深的海洋。' },
      { id: 'n06', q: '仙人掌的刺主要有什么作用？', options: ['储存水分', '减少水分蒸发', '吸收阳光', '吸引昆虫'], answer: 1, explain: '刺是退化的叶，能减少水分蒸发并帮助防御。' },
      { id: 'n07', q: '蜜蜂在花丛中采蜜时，同时帮植物做了什么？', options: ['传播花粉', '搬运种子', '捕捉害虫', '制造露水'], answer: 0, explain: '蜜蜂沾上花粉后飞到别的花上，就完成了传粉。' },
      { id: 'n08', q: '北半球一年中白昼最长的节气是？', options: ['春分', '夏至', '秋分', '冬至'], answer: 1, explain: '夏至时北半球白昼最长、正午太阳最高。' },
      { id: 'n09', q: '下列哪种云通常出现在晴朗天气？', options: ['积雨云', '雨层云', '卷云', '雷雨云'], answer: 2, explain: '卷云又高又薄，常出现在晴朗少雨的天气里。' },
      { id: 'n10', q: '骆驼的驼峰里主要储存的是什么？', options: ['水', '脂肪', '空气', '盐'], answer: 1, explain: '驼峰储存的主要是脂肪，可转化为能量和水分。' },
    ],
  },
  science: {
    label: '科学常识',
    questions: [
      { id: 's01', q: '在标准大气压下，水的沸点是多少摄氏度？', options: ['50', '80', '100', '120'], answer: 2, explain: '标准大气压下水在 100℃ 沸腾。' },
      { id: 's02', q: '光在真空中的传播速度约为每秒多少？', options: ['3 万千米', '30 万千米', '300 万千米', '3000 万千米'], answer: 1, explain: '光速约为每秒 30 万千米。' },
      { id: 's03', q: '磁铁能吸引下列哪种材料？', options: ['铜', '铁', '铝', '木头'], answer: 1, explain: '铁、钴、镍等材料能被磁铁吸引。' },
      { id: 's04', q: '植物进行光合作用时主要吸收哪种气体？', options: ['氧气', '氮气', '二氧化碳', '氢气'], answer: 2, explain: '植物吸收二氧化碳和水，合成有机物并放出氧气。' },
      { id: 's05', q: '声音在下列哪种介质中传播得最快？', options: ['空气', '水', '钢铁', '真空'], answer: 2, explain: '声音在固体中传播最快，在真空中无法传播。' },
      { id: 's06', q: '人体最大的器官是？', options: ['心脏', '肝脏', '皮肤', '肺'], answer: 2, explain: '皮肤覆盖全身，是人体面积最大的器官。' },
      { id: 's07', q: '下列哪一项属于可再生能源？', options: ['煤炭', '石油', '太阳能', '天然气'], answer: 2, explain: '太阳能可以持续获得，属于可再生能源。' },
      { id: 's08', q: '冰在融化过程中，温度通常保持在多少摄氏度？', options: ['0', '4', '10', '20'], answer: 0, explain: '冰水混合时温度保持在 0℃ 左右，直到完全融化。' },
      { id: 's09', q: '指南针能指示方向，是因为地球有？', options: ['磁场', '引力', '大气层', '自转'], answer: 0, explain: '地球的磁场让磁针指向南北方向。' },
      { id: 's10', q: '下列哪种工具最适合观察非常小的细胞？', options: ['望远镜', '显微镜', '放大镜', '潜望镜'], answer: 1, explain: '显微镜能放大微小物体，适合观察细胞。' },
    ],
  },
  life: {
    label: '生活常识',
    questions: [
      { id: 'l01', q: '炒菜时油锅起火，最合适的处理方式是？', options: ['泼水', '盖上锅盖', '用嘴吹', '端起锅往外跑'], answer: 1, explain: '盖上锅盖可以隔绝空气，千万不要往油锅里泼水。' },
      { id: 'l02', q: '洗手时使用肥皂揉搓，建议至少洗多久？', options: ['3 秒', '5 秒', '20 秒', '2 分钟'], answer: 2, explain: '认真揉搓至少 20 秒，再用流动水冲净。' },
      { id: 'l03', q: '下列哪种食物通常需要冷藏保存？', options: ['大米', '鲜牛奶', '食盐', '干面条'], answer: 1, explain: '鲜牛奶开封后应冷藏，并尽快喝完。' },
      { id: 'l04', q: '过马路时看到红灯应该怎么做？', options: ['快速通过', '停下等待', '慢慢走过', '跟着别人走'], answer: 1, explain: '红灯停、绿灯行，先观察再通过。' },
      { id: 'l05', q: '下列哪种做法有助于节约用水？', options: ['开着水龙头刷牙', '用淘米水浇花', '长时间淋浴', '用自来水冲马路'], answer: 1, explain: '淘米水可以再次利用浇花，减少浪费。' },
      { id: 'l06', q: '快递纸箱属于哪一类垃圾？', options: ['厨余垃圾', '可回收物', '有害垃圾', '其他垃圾'], answer: 1, explain: '纸箱可以回收再利用，投放前压扁更好。' },
      { id: 'l07', q: '发现有人触电，首先应该做什么？', options: ['直接用手拉人', '切断电源', '泼水降温', '摇晃对方'], answer: 1, explain: '先切断电源或用绝缘物挑开电线，再施救。' },
      { id: 'l08', q: '夏天户外运动后，补充水分最合适的方式是？', options: ['一次猛喝冰水', '少量多次喝温水', '只吃冰块', '不喝水'], answer: 1, explain: '少量多次补水更舒服，也更利于身体吸收。' },
      { id: 'l09', q: '使用燃气灶做完饭后应该怎么做？', options: ['只关小火', '关闭燃气阀并检查', '打开窗户即可', '不用管'], answer: 1, explain: '做完饭要关好灶具和燃气阀门，确认没有泄漏。' },
      { id: 'l10', q: '连续看屏幕一段时间后，护眼的好做法是？', options: ['一直盯着不休息', '每 20 分钟远眺一会儿', '躲进被窝里看', '关灯看屏幕'], answer: 1, explain: '每隔 20 分钟左右远眺放松，能减轻眼睛疲劳。' },
    ],
  },
};

export type DuoEndedReason = '' | 'complete';
export type DuoWinner = '' | 'p1' | 'p2' | 'draw';

export interface StateQuizDuo {
  seed: number;
  deck: DuoDeck;
  rounds: DuoRounds;
  order: number[];
  /** Current question index 0..rounds-1 (equals rounds once finished). */
  index: number;
  answered: boolean;
  picked: number;
  scores: [number, number];
  streaks: [number, number];
  bestStreak: [number, number];
  correct: [number, number];
  status: 'playing' | 'done';
  endedReason: DuoEndedReason;
  winner: DuoWinner;
  lastEvent: '' | 'pick-correct' | 'pick-wrong' | 'next' | 'done' | 'reset';
  lastPoints: number;
  lastCorrect: boolean | null;
  lastPicked: string;
  lastAnswer: string;
  lastTurn: number;
}

export type ActionQuizDuo = { type: 'pick'; index: number } | { type: 'next' } | { type: 'reset' };

export interface ResultQuizDuo {
  state: StateQuizDuo;
  events: string[];
}

export function normalizeConfigQuizDuo(raw: unknown): ConfigQuizDuo {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const deck: DuoDeck = g.deck === 'science' || g.deck === 'life' || g.deck === 'nature' ? g.deck : 'nature';
  const rounds: DuoRounds = Number(g.rounds) === 10 ? 10 : 6;
  return { deck, rounds };
}

/** Deterministic shuffled question order for a round. */
export function duoQuestionOrder(seed: number, deck: DuoDeck, rounds: DuoRounds): number[] {
  const total = DUO_DECKS[deck].questions.length;
  const rng: Rng = createRng(hashSeed(`${seed}:quiz-duo:${deck}:${rounds}`));
  return shuffle(
    Array.from({ length: total }, (_, i) => i),
    rng,
  ).slice(0, rounds);
}

export function createStateQuizDuo(seed: number, raw?: unknown): StateQuizDuo {
  const config = normalizeConfigQuizDuo(raw);
  return {
    seed,
    deck: config.deck,
    rounds: config.rounds,
    order: duoQuestionOrder(seed, config.deck, config.rounds),
    index: 0,
    answered: false,
    picked: -1,
    scores: [0, 0],
    streaks: [0, 0],
    bestStreak: [0, 0],
    correct: [0, 0],
    status: 'playing',
    endedReason: '',
    winner: '',
    lastEvent: '',
    lastPoints: 0,
    lastCorrect: null,
    lastPicked: '',
    lastAnswer: '',
    lastTurn: 0,
  };
}

/** Whose turn it is for the current question (player 0 or 1). */
export function duoTurn(state: Pick<StateQuizDuo, 'index'>): 0 | 1 {
  return (state.index % 2) as 0 | 1;
}

export function currentDuoQuestion(state: Pick<StateQuizDuo, 'deck' | 'order' | 'index' | 'status'>): DuoQuestion | null {
  if (state.status !== 'playing') return null;
  const qIndex = state.order[state.index];
  if (qIndex === undefined) return null;
  return DUO_DECKS[state.deck].questions[qIndex] ?? null;
}

function decideWinner(scores: readonly [number, number], correct: readonly [number, number]): DuoWinner {
  if (scores[0] > scores[1]) return 'p1';
  if (scores[1] > scores[0]) return 'p2';
  if (correct[0] > correct[1]) return 'p1';
  if (correct[1] > correct[0]) return 'p2';
  return 'draw';
}

export function dispatchQuizDuo(state: StateQuizDuo, action: ActionQuizDuo): ResultQuizDuo {
  if (action.type === 'reset') {
    return {
      state: { ...createStateQuizDuo(state.seed, { deck: state.deck, rounds: state.rounds }), lastEvent: 'reset' },
      events: ['reset'],
    };
  }
  if (state.status !== 'playing') return { state, events: [] };

  if (action.type === 'pick') {
    if (state.answered) return { state, events: [] };
    const index = Number(action.index);
    if (!Number.isInteger(index) || index < 0 || index > 3) return { state, events: [] };
    const question = currentDuoQuestion(state);
    if (!question) return { state, events: [] };
    const turn = duoTurn(state);
    const pickedText = question.options[index] as string;
    const answerText = question.options[question.answer] as string;
    const isCorrect = index === question.answer;
    const scores: [number, number] = [state.scores[0], state.scores[1]];
    const streaks: [number, number] = [state.streaks[0], state.streaks[1]];
    const bestStreak: [number, number] = [state.bestStreak[0], state.bestStreak[1]];
    const correct: [number, number] = [state.correct[0], state.correct[1]];
    let points = 0;
    if (isCorrect) {
      streaks[turn] = streaks[turn] + 1;
      bestStreak[turn] = Math.max(bestStreak[turn], streaks[turn]);
      correct[turn] = correct[turn] + 1;
      points = awardScore(100, streaks[turn], { step: 0.1, cap: 2 });
      scores[turn] = scores[turn] + points;
    } else {
      streaks[turn] = 0;
    }
    return {
      state: {
        ...state,
        answered: true,
        picked: index,
        scores,
        streaks,
        bestStreak,
        correct,
        lastEvent: isCorrect ? 'pick-correct' : 'pick-wrong',
        lastPoints: points,
        lastCorrect: isCorrect,
        lastPicked: pickedText,
        lastAnswer: answerText,
        lastTurn: turn,
      },
      events: [isCorrect ? 'correct' : 'wrong'],
    };
  }

  if (action.type !== 'next') return { state, events: [] };
  if (!state.answered) return { state, events: [] };
  const nextIndex = state.index + 1;
  if (nextIndex >= state.rounds) {
    const winner = decideWinner(state.scores, state.correct);
    return {
      state: {
        ...state,
        index: state.rounds,
        answered: false,
        picked: -1,
        status: 'done',
        endedReason: 'complete',
        winner,
        lastEvent: 'done',
        lastPoints: 0,
        lastCorrect: null,
      },
      events: ['done'],
    };
  }
  return {
    state: {
      ...state,
      index: nextIndex,
      answered: false,
      picked: -1,
      lastEvent: 'next',
      lastPoints: 0,
      lastCorrect: null,
      lastPicked: '',
      lastAnswer: '',
      lastTurn: nextIndex % 2,
    },
    events: ['next'],
  };
}

export function quizDuoSignature(state: Pick<StateQuizDuo, 'deck' | 'rounds'>): string {
  return `${state.deck}:${state.rounds}`;
}