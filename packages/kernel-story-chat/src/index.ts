// @games/kernel-story-chat — chat-style narrative mystery (0.13.0).
// Reuses @games/narrative: questions set clue flags, the final answer unlocks only
// when the required evidence has been gathered.
import {
  createNarrativeState,
  narrativeAvailableChoices,
  narrativeChoose,
  narrativeCurrentNode,
  narrativeEnding,
  type NarrativeChoice,
  type NarrativeEnding,
  type NarrativeEvent,
  type NarrativeNode,
  type NarrativeScript,
  type NarrativeState,
} from '@games/narrative';

export type StoryChatCase = 'lostfound' | 'radio';
export type StoryChatHints = 'on' | 'off';

export interface ConfigStoryChat {
  case: StoryChatCase;
  hints: StoryChatHints;
}

export interface StoryChatClue {
  flag: string;
  label: string;
}

export interface StoryChatCaseDef {
  id: StoryChatCase;
  /** Short case name shown in the chat header. */
  title: string;
  contact: string;
  role: string;
  /** Ending id that counts as the best solution. */
  solvedEnding: string;
  clues: readonly StoryChatClue[];
  script: NarrativeScript;
}

const LOSTFOUND_SCRIPT: NarrativeScript = {
  id: 'lostfound',
  title: '失物招领处',
  start: 'start',
  nodes: {
    start: {
      id: 'start',
      lines: [
        { kind: 'message', speaker: '林夏', text: '晚上好，是地铁失物招领处吗？' },
        { kind: 'message', speaker: '林夏', text: '我今晚把一个灰色帆布包落在末班车上了，里面有一本《潮汐手册》。' },
        { kind: 'message', speaker: '林夏', text: '请问有人交上来吗？' },
      ],
      choices: [{ id: 'open', label: '我来帮你核对，先看看登记信息', next: 'hub' }],
    },
    hub: {
      id: 'hub',
      lines: [{ kind: 'system', text: '对方发来一个问号。你想先核对哪一条？' }],
      choices: [
        { id: 'ask_log', label: '查一下今晚的入库记录', hint: '线索：值班记录', next: 'log', effects: [{ flag: 'clue_record', set: 1 }] },
        { id: 'ask_receipt', label: '问包里还有什么能辨认的东西', hint: '线索：购物小票', next: 'receipt', effects: [{ flag: 'clue_receipt', set: 1 }] },
        { id: 'ask_cam', label: '请值班员调一下站台监控', hint: '线索：站台监控', next: 'cam', effects: [{ flag: 'clue_monitor', set: 1 }] },
        { id: 'ready', label: '核对得差不多了，决定把包交给谁', next: 'accuse' },
      ],
    },
    log: {
      id: 'log',
      lines: [
        { kind: 'system', text: '值班记录：21:40 末班车入库，灰色帆布包一只。侧袋挂着一只蓝色伞套，但伞不在包里。' },
      ],
      choices: [{ id: 'log_back', label: '继续询问', next: 'hub' }],
    },
    receipt: {
      id: 'receipt',
      lines: [
        { kind: 'message', speaker: '林夏', text: '包里有一张小票：20:55 在书店买了《潮汐手册》，只买了书，没有买伞。' },
      ],
      choices: [{ id: 'receipt_back', label: '继续询问', next: 'hub' }],
    },
    cam: {
      id: 'cam',
      lines: [
        { kind: 'system', text: '站台监控：22:10 末班车到站，一位乘客撑着蓝格子伞下车，帆布包落在座位上。' },
      ],
      choices: [{ id: 'cam_back', label: '继续询问', next: 'hub' }],
    },
    accuse: {
      id: 'accuse',
      lines: [{ kind: 'system', text: '你把帆布包放在柜台上。谁才是真正的主人？' }],
      choices: [
        { id: 'claim_blue', label: '穿蓝雨衣的女士：「包里有把蓝格子伞，对吧？」', next: 'wrong' },
        {
          id: 'claim_scarf',
          label: '灰围巾先生：「蓝格子伞一直在我手里，书是今晚新买的。」',
          hint: '需要：值班记录 + 站台监控',
          next: 'solved',
          requires: [{ flag: 'clue_record', atLeast: 1 }, { flag: 'clue_monitor', atLeast: 1 }],
        },
        { id: 'claim_courier', label: '跑腿员：「客人让我代领，说包里有个信封。」', next: 'wrong' },
        { id: 'hold', label: '先不交付，请对方补充小票上的书店名', next: 'verify' },
      ],
    },
    verify: {
      id: 'verify',
      ending: 'careful',
      lines: [
        { kind: 'message', speaker: '林夏', text: '是车站出口那家旧书铺。小票背面我还写了日期，明天我带证件来取。' },
      ],
    },
    solved: {
      id: 'solved',
      ending: 'solved',
      lines: [
        { kind: 'message', speaker: '林夏', text: '太谢谢了！蓝格子伞果然还在我手上。' },
        { kind: 'system', text: '帆布包与《潮汐手册》顺利归还。' },
      ],
    },
    wrong: {
      id: 'wrong',
      ending: 'wrong',
      lines: [{ kind: 'system', text: '你刚把包递出去，真正的失主发来消息：「等等，那本书扉页有我的名字……」' }],
    },
  },
  endings: {
    solved: { id: 'solved', title: '物归原主', rank: 'S', summary: '你用工牌记录和监控细节，识破了错误的认领。' },
    careful: { id: 'careful', title: '多问一句', rank: 'A', summary: '你没有急着交付，失主次日带着证件来取回了包。' },
    wrong: { id: 'wrong', title: '认错了人', rank: 'B', summary: '细节对不上，包差点被错领。下次先把线索问全。' },
  },
};

const RADIO_SCRIPT: NarrativeScript = {
  id: 'radio',
  title: '深夜频率',
  start: 'start',
  nodes: {
    start: {
      id: 'start',
      lines: [
        { kind: 'message', speaker: '小北', text: '主播好，我是《午夜频率》的新编辑。今晚台里收到一张没署名的明信片。' },
        { kind: 'message', speaker: '小北', text: '上面写着：「老时间，请再放一次《雾中航线》。」' },
        { kind: 'message', speaker: '小北', text: '你说，这位老听众到底是谁呀？' },
      ],
      choices: [{ id: 'open', label: '先把明信片和往期记录看一遍', next: 'hub' }],
    },
    hub: {
      id: 'hub',
      lines: [{ kind: 'system', text: '小北把线索一条条转给你。你想先核对哪一条？' }],
      choices: [
        { id: 'ask_post', label: '看明信片上的邮戳', hint: '线索：邮戳', next: 'post', effects: [{ flag: 'clue_post', set: 1 }] },
        { id: 'ask_records', label: '翻往期点歌簿', hint: '线索：点歌记录', next: 'records', effects: [{ flag: 'clue_request', set: 1 }] },
        { id: 'ask_voice', label: '听对方留下的语音留言', hint: '线索：留言背景音', next: 'voice', effects: [{ flag: 'clue_clock', set: 1 }] },
        { id: 'ready', label: '节目只剩两分钟，决定怎么回应', next: 'accuse' },
      ],
    },
    post: {
      id: 'post',
      lines: [{ kind: 'system', text: '明信片正面：邮戳来自北岸灯塔邮局，三天前盖戳。' }],
      choices: [{ id: 'post_back', label: '继续核对', next: 'hub' }],
    },
    records: {
      id: 'records',
      lines: [{ kind: 'system', text: '点歌簿：过去十二期，同一个号码每周三都点《雾中航线》。' }],
      choices: [{ id: 'records_back', label: '继续核对', next: 'hub' }],
    },
    voice: {
      id: 'voice',
      lines: [{ kind: 'system', text: '语音留言：背景里有海浪声，还有整点敲响的铜钟。' }],
      choices: [{ id: 'voice_back', label: '继续核对', next: 'hub' }],
    },
    accuse: {
      id: 'accuse',
      lines: [{ kind: 'system', text: '片尾曲已经响起。你想把这句话说给谁听？' }],
      choices: [
        {
          id: 'guess_keeper',
          label: '北岸灯塔的守夜人：邮戳在海边，留言里还有钟声',
          hint: '需要：邮戳 + 留言背景音',
          next: 'solved',
          requires: [{ flag: 'clue_post', atLeast: 1 }, { flag: 'clue_clock', atLeast: 1 }],
        },
        { id: 'guess_florist', label: '街角花店店主：她总在深夜听节目', next: 'wrong' },
        { id: 'guess_driver', label: '夜班出租车司机：他熟悉每一条海边公路', next: 'wrong' },
        { id: 'guess_wait', label: '不点名，只在节目里念出明信片，等对方回应', next: 'wait' },
      ],
    },
    wait: {
      id: 'wait',
      ending: 'wait',
      lines: [{ kind: 'system', text: '节目最后，你念了明信片。导播间热线亮起——对方说：「谢谢你，我听见了。」' }],
    },
    solved: {
      id: 'solved',
      ending: 'solved',
      lines: [
        { kind: 'message', speaker: '小北', text: '热线接通了！对方真的是灯塔的守夜人，说每周三都会守着广播。' },
        { kind: 'system', text: '今晚的《雾中航线》，准时响起。' },
      ],
    },
    wrong: {
      id: 'wrong',
      ending: 'wrong',
      lines: [{ kind: 'system', text: '电话那头沉默了几秒：「抱歉，你可能认错人了。」片尾曲已经播完。' }],
    },
  },
  endings: {
    solved: { id: 'solved', title: '电波里的回信', rank: 'S', summary: '邮戳与钟声对上了，守夜人在热线里听见了自己的点歌。' },
    wait: { id: 'wait', title: '留一盏频道', rank: 'A', summary: '你没有急着猜，把明信片念给了所有还没睡的人。' },
    wrong: { id: 'wrong', title: '猜错了人', rank: 'B', summary: '线索还没串起来，这通电话打给了错的人。' },
  },
};

export const STORY_CHAT_CASES: Record<StoryChatCase, StoryChatCaseDef> = {
  lostfound: {
    id: 'lostfound',
    title: '失物招领处',
    contact: '林夏',
    role: '失主',
    solvedEnding: 'solved',
    clues: [
      { flag: 'clue_record', label: '值班记录' },
      { flag: 'clue_receipt', label: '购物小票' },
      { flag: 'clue_monitor', label: '站台监控' },
    ],
    script: LOSTFOUND_SCRIPT,
  },
  radio: {
    id: 'radio',
    title: '深夜频率',
    contact: '小北',
    role: '电台编辑',
    solvedEnding: 'solved',
    clues: [
      { flag: 'clue_post', label: '邮戳' },
      { flag: 'clue_request', label: '点歌记录' },
      { flag: 'clue_clock', label: '留言背景音' },
    ],
    script: RADIO_SCRIPT,
  },
};

const CASES: readonly StoryChatCase[] = ['lostfound', 'radio'];
const HINTS: readonly StoryChatHints[] = ['on', 'off'];

export function normalizeConfigStoryChat(raw?: { case?: unknown; hints?: unknown } | null): ConfigStoryChat {
  const caseId: StoryChatCase = CASES.includes(raw?.case as StoryChatCase) ? (raw?.case as StoryChatCase) : 'lostfound';
  const hints: StoryChatHints = HINTS.includes(raw?.hints as StoryChatHints) ? (raw?.hints as StoryChatHints) : 'on';
  return { case: caseId, hints };
}

export interface StateStoryChat {
  config: ConfigStoryChat;
  seed: number;
  narrative: NarrativeState;
}

export type StoryChatCommand = { type: 'reply'; choiceId: string };

export interface StoryChatStep {
  state: StateStoryChat;
  events: NarrativeEvent[];
}

export function storyChatCase(config: ConfigStoryChat): StoryChatCaseDef {
  return STORY_CHAT_CASES[config.case];
}

export function createStateStoryChat(seed: number, rawConfig?: { case?: unknown; hints?: unknown } | null): StateStoryChat {
  const config = normalizeConfigStoryChat(rawConfig);
  return { config, seed, narrative: createNarrativeState(storyChatCase(config).script) };
}

export function storyChatNode(config: ConfigStoryChat, state: NarrativeState): NarrativeNode {
  return narrativeCurrentNode(storyChatCase(config).script, state);
}

export function storyChatReplies(config: ConfigStoryChat, state: NarrativeState): NarrativeChoice[] {
  return narrativeAvailableChoices(storyChatCase(config).script, state);
}

export function storyChatClues(config: ConfigStoryChat, state: NarrativeState): StoryChatClue[] {
  return storyChatCase(config).clues.filter((clue) => (state.flags[clue.flag] ?? 0) >= 1);
}

export function storyChatClueTotal(config: ConfigStoryChat): number {
  return storyChatCase(config).clues.length;
}

export function storyChatEnding(config: ConfigStoryChat, state: NarrativeState): NarrativeEnding | null {
  return narrativeEnding(storyChatCase(config).script, state);
}

export function storyChatSolved(config: ConfigStoryChat, state: NarrativeState): boolean {
  return state.endingId !== null && state.endingId === storyChatCase(config).solvedEnding;
}

export function storyChatTurns(state: NarrativeState): number {
  return state.moves;
}

export function dispatchStoryChat(state: StateStoryChat, command: StoryChatCommand): StoryChatStep {
  if (command.type !== 'reply') return { state, events: [] };
  const script = storyChatCase(state.config).script;
  const res = narrativeChoose(script, state.narrative, command.choiceId);
  if (res.state === state.narrative) return { state, events: [] };
  return { state: { ...state, narrative: res.state }, events: res.events };
}