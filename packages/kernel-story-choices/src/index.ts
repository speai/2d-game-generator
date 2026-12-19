// @games/kernel-story-choices — branching interactive fiction (0.13.0).
// Two original short stories built on @games/narrative; pure data + pure state.
import {
  createNarrativeState,
  narrativeAvailableChoices,
  narrativeChoose,
  narrativeCurrentNode,
  narrativeEnding,
  type NarrativeChoice,
  type NarrativeEnding,
  type NarrativeEvent,
  type NarrativeScript,
  type NarrativeState,
} from '@games/narrative';

export type StoryChoicesStory = 'bookshop' | 'lighthouse';
export type StoryChoicesGuide = 'on' | 'off';

export interface ConfigStoryChoices {
  story: StoryChoicesStory;
  guide: StoryChoicesGuide;
}

export interface StoryChoicesTraits {
  insight: number;
  warmth: number;
  courage: number;
}

const BOOKSHOP_SCRIPT: NarrativeScript = {
  id: 'bookshop',
  title: '旧书铺的灯',
  start: 'start',
  nodes: {
    start: {
      id: 'start',
      chapter: '第一章 · 雨夜书铺',
      lines: [
        { text: '雨点敲着「拾光书屋」的玻璃。' },
        { text: '姑妈住院前把钥匙交给你：今晚替她看店。' },
        { text: '柜台上，一本旧书里滑出一封没贴邮票的淡蓝信。' },
      ],
      choices: [
        { id: 'read', label: '先读完这封信', hint: '洞察 +1', next: 'read', effects: [{ flag: 'insight', delta: 1 }] },
        { id: 'shelve', label: '把信夹回去，等姑妈回来', hint: '温度 +1', next: 'wait', effects: [{ flag: 'warmth', delta: 1 }] },
      ],
    },
    read: {
      id: 'read',
      chapter: '第二章 · 信里的灯塔',
      lines: [
        { text: '信纸带着海风的潮气。写信的人说，二十年前托店主把一本《潮汐手册》交给北岸灯塔的守塔人，却一直没来取。' },
        { text: '落款只有一个字：岚。' },
      ],
      choices: [
        { id: 'check', label: '翻到扉页，找更多线索', hint: '洞察 +1', next: 'clue', effects: [{ flag: 'insight', delta: 1 }] },
        { id: 'call', label: '把信拍照发给姑妈', hint: '温度 +1', next: 'wait', effects: [{ flag: 'warmth', delta: 1 }] },
      ],
    },
    clue: {
      id: 'clue',
      chapter: '第二章 · 信里的灯塔',
      lines: [
        { text: '扉页上有一行铅笔字：「退潮时，灯下见。」' },
        { text: '门外风铃响了一声。' },
      ],
      choices: [
        { id: 'greet', label: '抬头招呼客人', hint: '温度 +1', next: 'visitor', effects: [{ flag: 'warmth', delta: 1 }] },
        { id: 'pocket', label: '先把信收进围裙口袋', hint: '洞察 +1', next: 'visitor', effects: [{ flag: 'insight', delta: 1 }] },
      ],
    },
    wait: {
      id: 'wait',
      chapter: '第二章 · 风铃响了',
      lines: [
        { text: '姑妈回信：「老读者的事，随你的心。」' },
        { text: '风铃轻响，一位撑伞的人站在门口，问起那本《潮汐手册》。' },
      ],
      choices: [
        { id: 'show', label: '把信拿给他看', hint: '温度 +1', next: 'visitor', effects: [{ flag: 'warmth', delta: 1 }] },
        { id: 'ask', label: '先问问他与这本书的渊源', hint: '洞察 +1', next: 'visitor', effects: [{ flag: 'insight', delta: 1 }] },
      ],
    },
    visitor: {
      id: 'visitor',
      chapter: '第三章 · 撑伞的人',
      lines: [
        { text: '他怔了一下：「我替家母来问的。她年轻时总说，书里夹着一句话。」' },
        { text: '雨小了些，北岸灯塔在巷口尽头亮着。' },
      ],
      choices: [
        { id: 'go', label: '关店，和他去北岸灯塔', hint: '勇气 +1', next: 'lighthouse', effects: [{ flag: 'courage', delta: 1 }] },
        { id: 'stay', label: '留在店里，把灯拨亮等他来取', hint: '温度 +1', next: 'lamp', effects: [{ flag: 'warmth', delta: 1 }] },
      ],
    },
    lighthouse: {
      id: 'lighthouse',
      chapter: '第四章 · 北岸的灯',
      lines: [
        { text: '灯塔下，一位守塔老人接过书，翻到扉页笑了：「她真守约。」' },
        { text: '他把信纸贴近灯，看了很久。' },
      ],
      choices: [
        { id: 'give', label: '把信郑重交到老人手里', hint: '勇气 +1', next: 'end_letter', effects: [{ flag: 'courage', delta: 1 }] },
        { id: 'tea', label: '请老人回书店喝杯热茶', hint: '温度 +1', next: 'end_lamp', effects: [{ flag: 'warmth', delta: 1 }] },
        { id: 'copy', label: '先抄下扉页的字，留作书店纪念', hint: '洞察 +1', next: 'end_mail', effects: [{ flag: 'insight', delta: 1 }] },
      ],
    },
    lamp: {
      id: 'lamp',
      chapter: '第四章 · 留一盏灯',
      lines: [
        { text: '你把橱窗的灯拨到最亮，信压在玻璃后面，雨声慢慢退了。' },
        { text: '午夜前，一把伞在门外停下。' },
      ],
      choices: [
        { id: 'door', label: '起身开门', hint: '温度 +1', next: 'end_lamp', effects: [{ flag: 'warmth', delta: 1 }] },
        { id: 'envelope', label: '把信装进信封，写下「明日寄出」', hint: '洞察 +1', next: 'end_mail', effects: [{ flag: 'insight', delta: 1 }] },
      ],
    },
    end_letter: {
      id: 'end_letter',
      ending: 'letter',
      lines: [{ text: '老人把信收进胸前的口袋。回程时，你回头看见灯塔的光正好扫过海面。' }],
    },
    end_lamp: {
      id: 'end_lamp',
      ending: 'lamp',
      lines: [{ text: '热茶冒着白气，旧书铺的灯一直亮到很晚。' }],
    },
    end_mail: {
      id: 'end_mail',
      ending: 'mail',
      lines: [{ text: '信封落进街角邮筒。有些话不必当面相认，也能抵达。' }],
    },
  },
  endings: {
    letter: { id: 'letter', title: '寄到灯塔的信', rank: 'S', summary: '你替二十年前的一句话，找到了收件人。' },
    lamp: { id: 'lamp', title: '为夜归人留灯', rank: 'A', summary: '旧书铺的灯亮到很晚，信被对的人接走。' },
    mail: { id: 'mail', title: '明日寄出', rank: 'B', summary: '一封信，也能替你把话说完。' },
  },
};

const LIGHTHOUSE_SCRIPT: NarrativeScript = {
  id: 'lighthouse',
  title: '潮汐灯塔',
  start: 'start',
  nodes: {
    start: {
      id: 'start',
      chapter: '第一章 · 雾夜值守',
      lines: [
        { text: '雾从海面漫上来。你是北岸灯塔今晚的值守人。' },
        { text: '值班表上写着：零点有一班补给船进港。' },
        { text: '主灯忽然闪了两下，控制台亮起黄灯。' },
      ],
      choices: [
        { id: 'panel', label: '先检查控制台报错', hint: '洞察 +1', next: 'panel', effects: [{ flag: 'insight', delta: 1 }] },
        { id: 'climb', label: '直接爬上灯室看看灯泡', hint: '勇气 +1', next: 'lamp', effects: [{ flag: 'courage', delta: 1 }] },
      ],
    },
    panel: {
      id: 'panel',
      chapter: '第二章 · 控制台',
      lines: [
        { text: '报错码指向备用电池：电量只剩一格。' },
        { text: '窗外，雾笛从很远的地方传来。' },
      ],
      choices: [
        { id: 'battery', label: '切换备用电池并记下电压', hint: '洞察 +1', next: 'fog', effects: [{ flag: 'insight', delta: 1 }] },
        { id: 'report', label: '先用无线电报备情况', hint: '温度 +1', next: 'fog', effects: [{ flag: 'warmth', delta: 1 }] },
      ],
    },
    lamp: {
      id: 'lamp',
      chapter: '第二章 · 灯室',
      lines: [
        { text: '灯室的玻璃结着细密的水珠，灯丝没有断。' },
        { text: '问题似乎出在转动的透镜齿轮上。' },
      ],
      choices: [
        { id: 'gear', label: '给齿轮上油，手动盘一圈', hint: '勇气 +1', next: 'fog', effects: [{ flag: 'courage', delta: 1 }] },
        { id: 'radio', label: '先回值班室用无线电呼叫', hint: '温度 +1', next: 'fog', effects: [{ flag: 'warmth', delta: 1 }] },
      ],
    },
    fog: {
      id: 'fog',
      chapter: '第三章 · 雾中的回声',
      lines: [
        { text: '雾更浓了。无线电里传来断断续续的呼叫：「北岸，北岸，能看见灯吗？」' },
        { text: '补给船的船长老周声音有些着急。' },
      ],
      choices: [
        { id: 'answer', label: '立刻回话：「灯还亮着，慢慢进港。」', hint: '温度 +1', next: 'harbor', effects: [{ flag: 'warmth', delta: 1 }] },
        { id: 'fix', label: '先修好主灯，再给他回话', hint: '勇气 +1', next: 'harbor', effects: [{ flag: 'courage', delta: 1 }] },
      ],
    },
    harbor: {
      id: 'harbor',
      chapter: '第四章 · 零点前',
      lines: [
        { text: '雾里透出一点昏黄，像有人在远处举着灯笼。' },
        { text: '你还有几分钟做最后的选择。' },
      ],
      choices: [
        {
          id: 'beacon',
          label: '点亮备用灯，把光束压到最低扫向港口',
          hint: '需要洞察 1 · 勇气 +1',
          next: 'end_beacon',
          requires: [{ flag: 'insight', atLeast: 1 }],
          effects: [{ flag: 'courage', delta: 1 }],
        },
        { id: 'voice', label: '守在无线电旁，一句句引导船长靠岸', hint: '温度 +1', next: 'end_radio', effects: [{ flag: 'warmth', delta: 1 }] },
        { id: 'wait', label: '拉响雾笛，等雾散一些再引航', hint: '洞察 +1', next: 'end_dawn', effects: [{ flag: 'insight', delta: 1 }] },
      ],
    },
    end_beacon: {
      id: 'end_beacon',
      ending: 'beacon',
      lines: [{ text: '备用灯穿透雾层，补给船在零点前稳稳靠岸。' }],
    },
    end_radio: {
      id: 'end_radio',
      ending: 'radio',
      lines: [{ text: '你一句句数着方位，把人稳稳引回了码头。' }],
    },
    end_dawn: {
      id: 'end_dawn',
      ending: 'dawn',
      lines: [{ text: '雾笛响了一夜，天亮时船才缓缓进港。' }],
    },
  },
  endings: {
    beacon: { id: 'beacon', title: '雾中灯亮', rank: 'S', summary: '备用灯穿透雾层，补给船在零点前靠岸。' },
    radio: { id: 'radio', title: '守在频道旁', rank: 'A', summary: '你一句句数着方位，把人稳稳引回了码头。' },
    dawn: { id: 'dawn', title: '等雾散去', rank: 'B', summary: '雾笛响了一夜，天亮时船才缓缓进港。' },
  },
};

export const STORY_CHOICES_SCRIPTS: Record<StoryChoicesStory, NarrativeScript> = {
  bookshop: BOOKSHOP_SCRIPT,
  lighthouse: LIGHTHOUSE_SCRIPT,
};

const STORIES: readonly StoryChoicesStory[] = ['bookshop', 'lighthouse'];
const GUIDES: readonly StoryChoicesGuide[] = ['on', 'off'];

export function normalizeConfigStoryChoices(raw?: { story?: unknown; guide?: unknown } | null): ConfigStoryChoices {
  const story: StoryChoicesStory = STORIES.includes(raw?.story as StoryChoicesStory) ? (raw?.story as StoryChoicesStory) : 'bookshop';
  const guide: StoryChoicesGuide = GUIDES.includes(raw?.guide as StoryChoicesGuide) ? (raw?.guide as StoryChoicesGuide) : 'on';
  return { story, guide };
}

export interface StateStoryChoices {
  config: ConfigStoryChoices;
  seed: number;
  narrative: NarrativeState;
}

export type StoryChoicesCommand = { type: 'choose'; choiceId: string };

export interface StoryChoicesStep {
  state: StateStoryChoices;
  events: NarrativeEvent[];
}

export function storyChoicesScript(config: ConfigStoryChoices): NarrativeScript {
  return STORY_CHOICES_SCRIPTS[config.story];
}

export function storyChoicesEndingCount(config: ConfigStoryChoices): number {
  return Object.keys(storyChoicesScript(config).endings).length;
}

export function createStateStoryChoices(seed: number, rawConfig?: { story?: unknown; guide?: unknown } | null): StateStoryChoices {
  const config = normalizeConfigStoryChoices(rawConfig);
  return {
    config,
    seed,
    narrative: createNarrativeState(storyChoicesScript(config)),
  };
}

export function storyChoicesAvailable(config: ConfigStoryChoices, state: NarrativeState): NarrativeChoice[] {
  return narrativeAvailableChoices(storyChoicesScript(config), state);
}

export function storyChoicesNode(config: ConfigStoryChoices, state: NarrativeState) {
  return narrativeCurrentNode(storyChoicesScript(config), state);
}

export function storyChoicesEnding(config: ConfigStoryChoices, state: NarrativeState): NarrativeEnding | null {
  return narrativeEnding(storyChoicesScript(config), state);
}

export function storyChoicesTraits(state: NarrativeState): StoryChoicesTraits {
  return {
    insight: state.flags.insight ?? 0,
    warmth: state.flags.warmth ?? 0,
    courage: state.flags.courage ?? 0,
  };
}

export function dispatchStoryChoices(state: StateStoryChoices, command: StoryChoicesCommand): StoryChoicesStep {
  if (command.type !== 'choose') return { state, events: [] };
  const script = storyChoicesScript(state.config);
  const res = narrativeChoose(script, state.narrative, command.choiceId);
  if (res.state === state.narrative) return { state, events: [] };
  return { state: { ...state, narrative: res.state }, events: res.events };
}