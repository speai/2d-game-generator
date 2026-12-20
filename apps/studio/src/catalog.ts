import type { ThemeName } from '@games/ui';

/** One visual skin. Colors mirror packages/ui/src/tokens.css ([data-theme="…"]). */
export interface SkinSpec {
  id: ThemeName;
  name: string;
  mood: string;
  dark: boolean;
  /** Page background (= browser theme-color / skin swatch). */
  bg: string;
  accent: string;
  /** Text color placed on top of the accent color. */
  ink: string;
  /** Canvas board color for the 2048 template swatch. */
  board: string;
}

export const SKINS: readonly SkinSpec[] = [
  { id: 'cream', name: '奶油', mood: '暖白 · 柔和护眼', dark: false, bg: '#faf8ef', accent: '#f5a623', ink: '#1b1405', board: '#b9aa99' },
  { id: 'noir', name: '暗夜', mood: '深黑 · 霓虹高亮', dark: true, bg: '#0c0f15', accent: '#fbbf24', ink: '#1b1405', board: '#1a202b' },
  { id: 'mint', name: '薄荷', mood: '清爽 · 薄荷绿', dark: false, bg: '#f0faf7', accent: '#14b8a6', ink: '#03201c', board: '#7fb3a6' },
  { id: 'sakura', name: '樱花', mood: '甜系 · 樱花粉', dark: false, bg: '#fff5f7', accent: '#ec4899', ink: '#2a0616', board: '#e3afc0' },
  { id: 'midnight', name: '午夜', mood: '深蓝 · 冷调科技', dark: true, bg: '#070b18', accent: '#60a5fa', ink: '#051226', board: '#111c33' },
  { id: 'ember', name: '余烬', mood: '暗红 · 暖调炉火', dark: true, bg: '#140d0b', accent: '#fb923c', ink: '#2a1305', board: '#2a1a15' },
];

export const THEME_COLORS: Record<ThemeName, string> = {
  cream: '#faf8ef',
  noir: '#0c0f15',
  mint: '#f0faf7',
  sakura: '#fff5f7',
  midnight: '#070b18',
  ember: '#140d0b',
};

export type TemplateId =
  | '2048'
  | 'whack'
  | '2248'
  | 'water'
  | 'sudoku'
  | 'mines'
  | 'memory'
  | 'snake'
  | 'dodge'
  | 'box-push'
  | 'pipe'
  | 'block'
  | 'gomoku'
  | 'idiom'
  | 'link'
  | 'word-guess'
  | 'trivia'
  | 'solitaire'
  | 'idle'
  | 'breakout'
  | 'shooter'
  | 'bubble'
  | 'match3'
  | 'fruit-merge'
  | 'runner'
  | 'grid-nonogram'
  | 'grid-slide'
  | 'physics-slingshot'
  | 'arcade-slice'
  | 'tower-defense'
  | 'cards-roguelike'
  | 'idle-miner'
  | 'sim-farm'
  | 'gadget-hidden'
  | 'roguelike-grid'
  | 'arcade-jump'
  | 'arcade-pong'
  | 'physics-hoop'
  | 'rhythm-memory'
  | 'story-choices'
  | 'story-chat'
  | 'gadget-spot'
  | 'sim-cafe'
  | 'board-reversi'
  | 'board-battleship'
  | 'grid-maze'
  | 'grid-peg'
  | 'board-checkers'
  | 'grid-path'
  | 'grid-laser'
  | 'board-dice'
  | 'grid-fall'
  | 'grid-arrow'
  | 'grid-pop'
  | 'arcade-stack'
  | 'physics-pool'
  | 'physics-golf'
  | 'physics-soccer'
  | 'physics-darts'
  | 'casual-flip'
  | 'casual-skip'
  | 'sim-fishing'
  | 'rhythm-piano'
  | 'grid-color'
  | 'gadget-scratch'
  | 'gadget-fidget'
  | 'sim-organize';

export type TemplateCategory = 'merge' | 'arcade' | 'puzzle' | 'board' | 'quiz' | 'casual';

export const CATEGORIES: readonly { id: TemplateCategory | 'all'; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'merge', label: '数字合并' },
  { id: 'arcade', label: '街机反应' },
  { id: 'puzzle', label: '网格益智' },
  { id: 'board', label: '棋类对弈' },
  { id: 'quiz', label: '问答知识' },
  { id: 'casual', label: '休闲创意' },
];

export const TEMPLATE_CATEGORY: Record<TemplateId, TemplateCategory> = {
  '2048': 'merge',
  '2248': 'merge',
  whack: 'arcade',
  snake: 'arcade',
  dodge: 'arcade',
  water: 'puzzle',
  sudoku: 'puzzle',
  mines: 'puzzle',
  memory: 'puzzle',
  'box-push': 'puzzle',
  pipe: 'puzzle',
  block: 'puzzle',
  gomoku: 'board',
  idiom: 'quiz',
  link: 'puzzle',
  'word-guess': 'quiz',
  trivia: 'quiz',
  solitaire: 'board',
  idle: 'casual',
  breakout: 'arcade',
  shooter: 'arcade',
  bubble: 'arcade',
  match3: 'puzzle',
  'fruit-merge': 'casual',
  runner: 'arcade',
  'grid-nonogram': 'puzzle',
  'grid-slide': 'puzzle',
  'physics-slingshot': 'arcade',
  'arcade-slice': 'arcade',
  'tower-defense': 'casual',
  'cards-roguelike': 'casual',
  'idle-miner': 'casual',
  'sim-farm': 'casual',
  'gadget-hidden': 'puzzle',
  'roguelike-grid': 'puzzle',
  'arcade-jump': 'arcade',
  'arcade-pong': 'arcade',
  'physics-hoop': 'arcade',
  'rhythm-memory': 'casual',
  'story-choices': 'casual',
  'story-chat': 'puzzle',
  'gadget-spot': 'puzzle',
  'sim-cafe': 'casual',
  'board-reversi': 'board',
  'board-battleship': 'board',
  'grid-maze': 'puzzle',
  'grid-peg': 'puzzle',
  'board-checkers': 'board',
  'grid-path': 'puzzle',
  'grid-laser': 'puzzle',
  'board-dice': 'board',
  'grid-fall': 'puzzle',
  'grid-arrow': 'puzzle',
  'grid-pop': 'puzzle',
  'arcade-stack': 'arcade',
  'physics-pool': 'arcade',
  'physics-golf': 'arcade',
  'physics-soccer': 'arcade',
  'physics-darts': 'arcade',
  'casual-flip': 'casual',
  'casual-skip': 'arcade',
  'sim-fishing': 'casual',
  'rhythm-piano': 'arcade',
  'grid-color': 'casual',
  'gadget-scratch': 'casual',
  'gadget-fidget': 'casual',
  'sim-organize': 'casual',
};

/** Extra search keywords per template (beyond name / summary / kernel / badge). */
export const TEMPLATE_KEYWORDS: Record<TemplateId, readonly string[]> = {
  '2048': ['数字', '合并', '滑动', '益智', '方格'],
  '2248': ['连并', '数字', '滑动', '合并', '斜滑'],
  whack: ['打地鼠', '地鼠', '反应', '手速', '街机', 'whack'],
  snake: ['贪吃蛇', '蛇', 'snake', '街机', '方向键'],
  dodge: ['穿越缝隙', '飞翔', '小鸟', '管道', 'dodge', '街机'],
  water: ['倒水', '排序', '试管', '分类', 'water', 'sort'],
  sudoku: ['数独', 'sudoku', '九宫格', '逻辑'],
  mines: ['扫雷', 'minesweeper', '雷', '标旗'],
  memory: ['记忆', '翻牌', '配对', 'memory', '翻翻乐'],
  'box-push': ['推箱入位', '箱子', '入位', '关卡', '滑动'],
  pipe: ['接水管', '水管', '管道', '旋转', 'pipe', '连通'],
  block: ['方块', '拼盘', 'block', '拼图', '摆块', '消除'],
  gomoku: ['五子棋', '五子', '连珠', '棋', 'gomoku', '人机', 'AI'],
  idiom: ['猜成语', '成语', '问答', 'quiz', '知识', '答题'],
  link: ['连连看', '连一连', '消除', '配对', 'link', 'onnet', '水果'],
  'word-guess': ['猜词', '猜单词', '中英', '字母', '每日', '打卡'],
  trivia: ['知识答题', '问答', '百科', '常识', 'trivia', 'quiz', '答题'],
  solitaire: ['纸牌接龙', '接龙', '纸牌', '克朗代克', 'solitaire', 'klondike', '扑克'],
  idle: ['点击放置', '放置', '挂机', '增量', 'idle', 'clicker', '转生', '经营'],
  breakout: ['打砖块', '砖块', '弹球', '街机', '挡板', '清砖'],
  shooter: ['飞机射击', '飞机', '射击', '打飞机', '弹幕', 'shooter', 'shmup', '街机'],
  bubble: ['彩球', '泡泡', '消除', '弹珠', 'bubble', '连消'],
  match3: ['三消', '消除', '宝石', 'match3', 'match-3', '连锁'],
  'fruit-merge': ['水果罐罐', '水果合成', '合成', '水果', 'merge', 'physics', '物理', '西瓜'],
  runner: ['跑酷', '2d 跑酷', '横版', '跳跃', 'runner', 'parkour', 'jump', 'endless'],
  'grid-nonogram': ['数织', 'grid-nonogram', '模板', '自定义'],
  'grid-slide': ['华容道', 'grid-slide', '模板', '自定义'],
  'physics-slingshot': ['弹弓抛射', 'physics-slingshot', '模板', '自定义'],
  'arcade-slice': ['切水果', 'arcade-slice', '模板', '自定义'],
  'tower-defense': ['塔防', 'tower-defense', '建塔', '防守', '波次', '策略'],
  'cards-roguelike': ['肉鸽', '牌组', '卡牌', 'cards-roguelike', '构筑', 'roguelike'],
  'idle-miner': ['挖矿', '放置', 'idle-miner', '离线', '矿脉', '点击'],
  'sim-farm': ['农场', '种植', 'sim-farm', '播种', '收获', '经营'],
  'gadget-hidden': ['寻物', '隐藏物品', 'gadget-hidden', '眼力', '找东西'],
  'roguelike-grid': ['回合地牢', '地牢', 'roguelike-grid', '迷宫', '回合制', 'roguelike'],
  'arcade-jump': ['屋檐连跳', '跳跃', '蓄力', '平台', '落点', '节奏'],
  'arcade-pong': ['乒乓球', '对打', '球拍', 'arcade-pong', '人机', '街机'],
  'physics-hoop': ['投篮', '篮球', '抛射', 'physics-hoop', '抛物线', '空心'],
  'rhythm-memory': ['节奏', '记忆', '音序', '音块', '复现'],
  'story-choices': ['互动小说', '分支故事', '剧情', '多结局', '文字', '选择'],
  'story-chat': ['聊天谜案', '对话', '叙事', '推理', '线索', '多结局'],
  'gadget-spot': ['找不同', '寻物', '观察', '眼力', '双图', '眼力挑战'],
  'sim-cafe': ['云朵咖啡', '咖啡馆', '经营', '模拟', '配方', '咖啡', '放置'],
  'board-reversi': ['黑白棋', '翻转棋', '夹击', '翻面', '棋', '人机', 'AI'],
  'board-battleship': ['海战棋', '舰队', '排阵', '开火', '猜位', '棋盘', '人机'],
  'grid-maze': ['迷宫', '寻路', '穿行', '完美迷宫', '限时', '方向键', '滑动'],
  'grid-peg': ['孔明棋', '跳棋', '隔子跳跃', '十字棋盘', '求解器', '必胜提示'],
  'board-checkers': ['方格跳棋', '跳棋', '斜走', '跳吃', '升王', '人机', '棋盘'],
  'grid-path': ['一笔画', '画线', '路径', '全盘', '拖动', '益智'],
  'grid-laser': ['激光反射', '激光', '反射', '镜子', '光路', '益智'],
  'board-dice': ['快艇骰子', '骰子', '快艇', '计分卡', '上区', '运气'],
  'grid-fall': ['方块消行', '下落', '消行', '叠块', '方块', '旋转', '暂存', 'gravity'],
  'grid-arrow': ['箭头消消', '箭头', '方向', '滑出', '清场', '益智'],
  'grid-pop': ['同色点消', '点消', '同色', '消除', '连消', '下落', '益智'],
  'arcade-stack': ['堆叠大师', '堆叠', '叠塔', '时机', '完美', '连击', '街机'],
  'physics-pool': ['台球', '桌球', '白球', '瞄准', '反弹', '进袋', '清台'],
  'physics-golf': ['迷你高尔夫', '高尔夫', '推杆', '球洞', '沙地', '水池', '球场', '杆数'],
  'physics-soccer': ['点球', '射门', '门将', '弧线', '足球', '罚球', '死角', '限时'],
  'physics-darts': ['飞镖', '镖盘', '红心', '靶心', '三倍', '双倍', '瞄准', '投掷'],
  'casual-flip': ['翻转瓶', '翻瓶', '翻转', '时机', '指针', '玻璃瓶', '休闲', 'flip'],
  'casual-skip': ['打水漂', '水漂', '石子', '水面', '连跳', '时机', '抛力', 'skip'],
  'sim-fishing': ['垂钓', '钓鱼', '鱼竿', '收线', '张力', '鱼图鉴', '淡水鱼', 'fishing'],
  'rhythm-piano': ['节拍', '琴键', '音游', '四轨', '音符', '五声音阶', '连击', 'rhythm'],
  'grid-color': ['数字填色', '填色', '涂色', '像素', '数字', '色板', 'color'],
  'gadget-scratch': ['涂抹修复', '涂抹', '擦雾', '刮开', '雾气', '修复', 'scratch'],
  'gadget-fidget': ['捏泡泡', '捏泡', '解压', '连击', '气泡膜', 'fidget', 'bubble'],
  'sim-organize': ['收纳整理', '收纳', '整理', '分类', '归位', 'tidy', 'organize'],
};

export interface ChoiceSpec {
  value: string;
  label: string;
  note?: string;
}

export interface OptionSpec {
  key: string;
  label: string;
  default: string;
  choices: readonly ChoiceSpec[];
}

export interface TemplateSpec {
  id: TemplateId;
  /** Runtime bundle file name under /runtimes/ (built by `npm run build:runtimes`). */
  runtime: string;
  name: string;
  badge: string;
  kernel: string;
  summary: string;
  features: readonly string[];
  defName: string;
  defTagline: string;
  defDescription: string;
  /** Generic card art: one display glyph on a two-stop gradient (used by batch-2 templates). */
  glyph: string;
  toneA: string;
  toneB: string;
  options: readonly OptionSpec[];
  /** Converts wizard answers (strings) into the template's `game` config JSON. */
  toGameConfig(answers: Record<string, string>): Record<string, unknown>;
}

export const TEMPLATES: readonly TemplateSpec[] = [
  {
    id: '2048',
    runtime: '2048.js',
    name: '数字合并',
    badge: '网格内核',
    kernel: 'kernel-grid',
    summary: '滑动合并相同数字，一路合到目标值。三秒上手，停不下来。',
    features: ['滑动 + 方向键操作', '合并粒子 / 震屏 / 音效', '10 步撤销 · 断点续玩 · 最高分'],
    defName: '数字合并',
    defTagline: '滑动合并，向更高数字进阶',
    defDescription: '滑动合并相同数字，看看你能合到多大。',
    glyph: '2',
    toneA: '#eee4da',
    toneB: '#f2b179',
    options: [
      {
        key: 'size',
        label: '棋盘大小',
        default: '4',
        choices: [
          { value: '4', label: '4 × 4', note: '经典' },
          { value: '5', label: '5 × 5', note: '大棋盘' },
          { value: '3', label: '3 × 3', note: '速战' },
        ],
      },
      {
        key: 'target',
        label: '通关目标',
        default: '2048',
        choices: [
          { value: '1024', label: '1024', note: '轻松' },
          { value: '2048', label: '2048', note: '标准' },
          { value: '4096', label: '4096', note: '硬核' },
        ],
      },
    ],
    toGameConfig: (a) => ({ size: Number(a.size), target: Number(a.target) }),
  },
  {
    id: 'whack',
    runtime: 'whack.js',
    name: '打地鼠',
    badge: '街机内核',
    kernel: 'kernel-whack',
    summary: '地鼠随机冒头，点中得分；金色地鼠三倍分，炸弹会扣分还断连击。',
    features: ['实时固定步长模拟', '连击加成 + 金鼠 + 炸弹', '音效 / 震屏 / 触觉 · 最高分'],
    defName: '打地鼠',
    defTagline: '看准了再敲',
    defDescription: '看准了再敲：连击加分、金鼠三倍、别碰炸弹。',
    glyph: '鼠',
    toneA: '#edf6ee',
    toneB: '#a06c42',
    options: [
      {
        key: 'duration',
        label: '每局时长',
        default: '30',
        choices: [
          { value: '15', label: '15 秒', note: '速战' },
          { value: '30', label: '30 秒', note: '标准' },
          { value: '45', label: '45 秒', note: '耐力' },
          { value: '60', label: '60 秒', note: '马拉松' },
        ],
      },
      {
        key: 'difficulty',
        label: '难度',
        default: 'normal',
        choices: [
          { value: 'easy', label: '轻松', note: '慢节奏 · 少炸弹' },
          { value: 'normal', label: '标准', note: '均衡' },
          { value: 'hard', label: '手速', note: '更快 · 更多炸弹' },
        ],
      },
      {
        key: 'holes',
        label: '洞位数',
        default: '9',
        choices: [
          { value: '6', label: '6 洞', note: '2 行' },
          { value: '9', label: '9 洞', note: '3 行' },
          { value: '12', label: '12 洞', note: '4 行' },
        ],
      },
    ],
    toGameConfig: (a) => ({ durationMs: Number(a.duration) * 1000, difficulty: a.difficulty, holes: Number(a.holes) }),
  },
  {
    id: '2248',
    runtime: '2248.js',
    name: '数字连并',
    badge: '网格内核',
    kernel: 'kernel-2248',
    summary: '数字合并的进阶玩法：3×3 到 5×5 棋盘，目标最高 8192，还能开启八向斜滑。',
    features: ['四向 / 八向滑动 + 方向键', '10 步撤销 · 新块弹跳 / 合并动效', '本地最高分 · 六套皮肤'],
    defName: '数字连并',
    defTagline: '滑动合并，向上冲关',
    defDescription: '滑动合并相同数字：4×4 到 5×5、目标 2048 到 8192，还能开启八向滑动。',
    glyph: '合',
    toneA: '#ffe8c2',
    toneB: '#f7b955',
    options: [
      {
        key: 'size',
        label: '棋盘大小',
        default: '4',
        choices: [
          { value: '4', label: '4 × 4', note: '经典' },
          { value: '5', label: '5 × 5', note: '大棋盘' },
          { value: '3', label: '3 × 3', note: '速战' },
        ],
      },
      {
        key: 'target',
        label: '达成目标',
        default: '2048',
        choices: [
          { value: '2048', label: '2048', note: '标准' },
          { value: '4096', label: '4096', note: '进阶' },
          { value: '8192', label: '8192', note: '硬核' },
        ],
      },
      {
        key: 'diagonals',
        label: '滑动方向',
        default: '0',
        choices: [
          { value: '0', label: '四向', note: '经典四向手感' },
          { value: '1', label: '八向', note: '斜着滑也能合并' },
        ],
      },
    ],
    toGameConfig: (a) => ({
      size: Number(a.size),
      target: Number(a.target),
      diagonals: a.diagonals === '1',
    }),
  },
  {
    id: 'water',
    runtime: 'water.js',
    name: '倒水排序',
    badge: '网格内核',
    kernel: 'kernel-water',
    summary: '点选两支试管倒水，把五颜六色的液体各归各位；每一关都由求解器验证可解。',
    features: ['求解器校验可解 · 提示一步', '20 步撤销 · 逐关升级', '零图片资源 · 六套皮肤'],
    defName: '倒水排序',
    defTagline: '倒一倒，颜色各归各位',
    defDescription: '把混在一起的彩色液体按颜色分好，倒水排序一关接一关。',
    glyph: '分',
    toneA: '#dbeafe',
    toneB: '#7dd3fc',
    options: [
      {
        key: 'colors',
        label: '颜色数量',
        default: '5',
        choices: [
          { value: '4', label: '4 色', note: '轻松' },
          { value: '5', label: '5 色', note: '标准' },
          { value: '6', label: '6 色', note: '挑战' },
        ],
      },
      {
        key: 'empties',
        label: '空管数量',
        default: '2',
        choices: [
          { value: '2', label: '2 支空管', note: '更从容' },
          { value: '1', label: '1 支空管', note: '一步都不能错' },
        ],
      },
    ],
    toGameConfig: (a) => ({ colors: Number(a.colors), empties: Number(a.empties) }),
  },
  {
    id: 'sudoku',
    runtime: 'sudoku.js',
    name: '数独',
    badge: '网格内核',
    kernel: 'kernel-sudoku',
    summary: '每道题由内核随机生成并保证唯一解；三档难度，支持笔记、擦除与计时挑战。',
    features: ['唯一解校验 · 三档难度', '笔记模式 / 提示 / 失误统计', '按难度记录最佳用时'],
    defName: '数独',
    defTagline: '九宫格，一题一解',
    defDescription: '轻松、标准、大师三档数独，支持笔记、提示和计时挑战。',
    glyph: '数',
    toneA: '#ede9fe',
    toneB: '#c4b5fd',
    options: [
      {
        key: 'difficulty',
        label: '难度',
        default: 'normal',
        choices: [
          { value: 'easy', label: '轻松', note: '42 个已知数' },
          { value: 'normal', label: '标准', note: '34 个已知数' },
          { value: 'hard', label: '大师', note: '27 个已知数' },
        ],
      },
      {
        key: 'hints',
        label: '提示次数',
        default: '3',
        choices: [
          { value: '3', label: '3 次', note: '标准' },
          { value: '5', label: '5 次', note: '更友好' },
        ],
      },
    ],
    toGameConfig: (a) => ({ difficulty: a.difficulty, hints: Number(a.hints) }),
  },
  {
    id: 'mines',
    runtime: 'mines.js',
    name: '扫雷',
    badge: '网格内核',
    kernel: 'kernel-mines',
    summary: '首点必安全的经典扫雷：零格自动扩散，长按标旗，从 9×9 一路扫到 16×16。',
    features: ['首点安全 · 零格自动扩散', '长按 / 右键 / 标旗模式', '按难度记录最佳用时'],
    defName: '扫雷',
    defTagline: '方格之间，步步为营',
    defDescription: '经典扫雷三档难度，首点必安全，支持标旗与最佳用时。',
    glyph: '雷',
    toneA: '#fee2e2',
    toneB: '#fca5a5',
    options: [
      {
        key: 'difficulty',
        label: '难度',
        default: 'easy',
        choices: [
          { value: 'easy', label: '初级', note: '9×9 · 10 雷' },
          { value: 'normal', label: '中级', note: '12×12 · 24 雷' },
          { value: 'hard', label: '高级', note: '16×16 · 40 雷' },
        ],
      },
    ],
    toGameConfig: (a) => ({ difficulty: a.difficulty }),
  },
  {
    id: 'memory',
    runtime: 'memory.js',
    name: '记忆翻牌',
    badge: '网格内核',
    kernel: 'kernel-memory',
    summary: '翻两张牌找相同图案：12 / 16 / 20 张牌，水果、动物、太空三套主题。',
    features: ['3D 翻牌动画 · 配对反馈', '三套 emoji 主题', '按牌数记录最少步数'],
    defName: '记忆翻牌',
    defTagline: '翻开回忆，配对成双',
    defDescription: '翻牌配对：12–20 张牌、水果动物太空三套主题，用最少步数全部配完。',
    glyph: '牌',
    toneA: '#fce7f3',
    toneB: '#f9a8d4',
    options: [
      {
        key: 'cards',
        label: '牌数',
        default: '16',
        choices: [
          { value: '12', label: '12 张', note: '6 对 · 轻松' },
          { value: '16', label: '16 张', note: '8 对 · 标准' },
          { value: '20', label: '20 张', note: '10 对 · 挑战' },
        ],
      },
      {
        key: 'theme',
        label: '图案主题',
        default: 'fruit',
        choices: [
          { value: 'fruit', label: '水果', note: '🍎 🍌 🍇' },
          { value: 'animal', label: '动物', note: '🐶 🐱 🐼' },
          { value: 'space', label: '太空', note: '🚀 🪐 ⭐' },
        ],
      },
    ],
    toGameConfig: (a) => ({ pairs: Number(a.cards) / 2, theme: a.theme }),
  },
  {
    id: 'snake',
    runtime: 'snake.js',
    name: '贪吃蛇',
    badge: '街机内核',
    kernel: 'kernel-snake',
    summary: '滑动、方向键或屏幕方向键操控，越吃越长；三档节奏，可开穿墙模式。',
    features: ['60Hz 固定步长模拟', '滑动 + 键盘 + 屏幕方向键', '穿墙 / 撞墙 · 本地最高分'],
    defName: '贪吃蛇',
    defTagline: '越吃越长，别咬到自己',
    defDescription: '经典贪吃蛇：16–24 格棋盘，慢 / 标准 / 快三档速度，可开启穿墙模式。',
    glyph: '蛇',
    toneA: '#dcfce7',
    toneB: '#86efac',
    options: [
      {
        key: 'size',
        label: '棋盘大小',
        default: '16',
        choices: [
          { value: '16', label: '16 × 16', note: '标准' },
          { value: '20', label: '20 × 20', note: '大棋盘' },
          { value: '24', label: '24 × 24', note: '超大' },
        ],
      },
      {
        key: 'speed',
        label: '速度',
        default: 'normal',
        choices: [
          { value: 'slow', label: '慢速', note: '220ms / 步' },
          { value: 'normal', label: '标准', note: '160ms / 步' },
          { value: 'fast', label: '快速', note: '110ms / 步' },
        ],
      },
      {
        key: 'wrap',
        label: '边界规则',
        default: '0',
        choices: [
          { value: '0', label: '撞墙结束', note: '经典' },
          { value: '1', label: '穿墙模式', note: '从另一侧钻出来' },
        ],
      },
    ],
    toGameConfig: (a) => ({ size: Number(a.size), speed: a.speed, wrap: a.wrap === '1' }),
  },
  {
    id: 'dodge',
    runtime: 'dodge.js',
    name: '穿越缝隙',
    badge: '街机内核',
    kernel: 'kernel-dodge',
    summary: '点一下起飞，穿过一道道管道缝隙；物理固定 10ms 切片，任何刷新率手感一致。',
    features: ['Canvas 2D · 跟随皮肤换配色', '点屏 / 空格 / 方向键拍翼', '三档难度 · 本地最高分'],
    defName: '穿越缝隙',
    defTagline: '轻点起飞，穿过每一道缝',
    defDescription: '轻点起飞，穿过管道缝隙，轻松、标准、硬核三档难度挑战最高分。',
    glyph: '飞',
    toneA: '#cffafe',
    toneB: '#67e8f9',
    options: [
      {
        key: 'difficulty',
        label: '难度',
        default: 'normal',
        choices: [
          { value: 'easy', label: '轻松', note: '宽缝 · 慢速' },
          { value: 'normal', label: '标准', note: '均衡' },
          { value: 'hard', label: '硬核', note: '窄缝 · 高速' },
        ],
      },
    ],
    toGameConfig: (a) => ({ difficulty: a.difficulty }),
  },
  {
    id: 'box-push',
    runtime: 'box-push.js',
    name: '推箱入位',
    badge: '网格内核',
    kernel: 'kernel-box-push',
    summary: '把所有箱子推到目标点：三档关卡包共 20 关，每一关都经求解器验证可解。',
    features: ['20 关 · 全部可解校验', '撤销 / 重开 / 滑动操作', '逐关解锁 · 进度存档'],
    defName: '推箱入位',
    defTagline: '把箱子推到目标点',
    defDescription: '三档关卡包共 20 关，支持撤销与滑动操作，逐关解锁自动存档。',
    glyph: '推',
    toneA: '#fef3c7',
    toneB: '#f59e0b',
    options: [
      {
        key: 'pack',
        label: '关卡包',
        default: 'starter',
        choices: [
          { value: 'starter', label: '入门', note: '6 关 · 轻松上手' },
          { value: 'classic', label: '经典', note: '8 关 · 标准' },
          { value: 'expert', label: '高手', note: '6 关 · 烧脑' },
        ],
      },
      {
        key: 'undo',
        label: '撤销',
        default: '1',
        choices: [
          { value: '1', label: '可撤销', note: '随意反悔' },
          { value: '0', label: '无撤销', note: '一步定生死' },
        ],
      },
    ],
    toGameConfig: (a) => ({ pack: a.pack, undo: a.undo === '1' }),
  },
  {
    id: 'pipe',
    runtime: 'pipe.js',
    name: '接水管',
    badge: '网格内核',
    kernel: 'kernel-pipe',
    summary: '旋转每一格的弯管与直管，把左上角的源头一路接通到右下角的终点。',
    features: ['4×4 – 6×6 随机生成', '右键 / Shift 反向旋转', '限时模式 · 最佳步数'],
    defName: '接水管',
    defTagline: '转一转，把水接通',
    defDescription: '旋转管道把源头和终点接通：4×4 到 6×6，可选 60 / 120 秒限时挑战。',
    glyph: '管',
    toneA: '#ccfbf1',
    toneB: '#14b8a6',
    options: [
      {
        key: 'size',
        label: '棋盘大小',
        default: '4',
        choices: [
          { value: '4', label: '4 × 4', note: '轻松' },
          { value: '5', label: '5 × 5', note: '标准' },
          { value: '6', label: '6 × 6', note: '挑战' },
        ],
      },
      {
        key: 'limit',
        label: '限时',
        default: '0',
        choices: [
          { value: '0', label: '不限时', note: '慢慢想' },
          { value: '60', label: '60 秒', note: '速战' },
          { value: '120', label: '120 秒', note: '耐力' },
        ],
      },
    ],
    toGameConfig: (a) => ({ size: Number(a.size), limitSec: Number(a.limit) }),
  },
  {
    id: 'block',
    runtime: 'block.js',
    name: '方块拼盘',
    badge: '网格内核',
    kernel: 'kernel-block',
    summary: '把三块随机形状拖进棋盘，整行整列摆满就消除；连消加倍模式越消越爽。',
    features: ['8×8 / 9×9 棋盘', '经典 / 大块两套形状', '连消加倍 · 最高分'],
    defName: '方块拼盘',
    defTagline: '拖一拖，摆满就消',
    defDescription: '拖拽方块拼满整行整列消除：经典与大块两套形状，8×8 / 9×9 棋盘，连消加倍。',
    glyph: '块',
    toneA: '#e0e7ff',
    toneB: '#6366f1',
    options: [
      {
        key: 'size',
        label: '棋盘大小',
        default: '8',
        choices: [
          { value: '8', label: '8 × 8', note: '标准' },
          { value: '9', label: '9 × 9', note: '大棋盘' },
        ],
      },
      {
        key: 'shapes',
        label: '形状包',
        default: 'classic',
        choices: [
          { value: 'classic', label: '经典', note: '16 种形状' },
          { value: 'big', label: '大块', note: '含 3×3 与 5 格长条' },
        ],
      },
      {
        key: 'mode',
        label: '计分模式',
        default: 'classic',
        choices: [
          { value: 'classic', label: '经典', note: '稳扎稳打' },
          { value: 'combo', label: '连消加倍', note: '连续清行翻倍' },
        ],
      },
    ],
    toGameConfig: (a) => ({ size: Number(a.size), shapes: a.shapes, mode: a.mode }),
  },
  {
    id: 'gomoku',
    runtime: 'gomoku.js',
    name: '五子棋',
    badge: '棋类内核',
    kernel: 'kernel-gomoku',
    summary: '经典五子棋人机对战：三档 AI 从轻松到大师，可选先手后手，支持悔棋。',
    features: ['13×13 / 15×15 棋盘', '轻松 / 标准 / 大师三档 AI', '先手后手可选 · 悔棋'],
    defName: '五子棋',
    defTagline: '落子成五，人机对弈',
    defDescription: '五子棋人机对战：13×13 或 15×15 棋盘，三档 AI，先手后手可选，支持悔棋。',
    glyph: '棋',
    toneA: '#f5e6c8',
    toneB: '#b98a4e',
    options: [
      {
        key: 'size',
        label: '棋盘大小',
        default: '13',
        choices: [
          { value: '13', label: '13 × 13', note: '经典' },
          { value: '15', label: '15 × 15', note: '标准棋盘' },
        ],
      },
      {
        key: 'ai',
        label: '电脑水平',
        default: 'normal',
        choices: [
          { value: 'easy', label: '轻松', note: '新手友好' },
          { value: 'normal', label: '标准', note: '有攻有守' },
          { value: 'hard', label: '大师', note: '会算一步回击' },
        ],
      },
      {
        key: 'first',
        label: '谁先手',
        default: 'human',
        choices: [
          { value: 'human', label: '我先手', note: '你执黑棋' },
          { value: 'ai', label: '电脑先手', note: '你执白棋' },
        ],
      },
    ],
    toGameConfig: (a) => ({ size: Number(a.size), ai: a.ai, first: a.first }),
  },
  {
    id: 'idiom',
    runtime: 'idiom.js',
    name: '猜成语',
    badge: '问答内核',
    kernel: 'kernel-idiom',
    summary: '看释义四选一猜成语：60 个常用成语分三档题库，可选首字提示，每局 10 / 15 / 20 题。',
    features: ['三档题库 · 60 个成语', '首字提示可开关', '连对计分 · 历史最佳'],
    defName: '猜成语',
    defTagline: '看释义，选成语',
    defDescription: '看释义四选一猜成语：三档题库、首字提示可开关、连对计分，每局 10–20 题。',
    glyph: '成',
    toneA: '#ffe4ec',
    toneB: '#ec4899',
    options: [
      {
        key: 'bank',
        label: '题库',
        default: 'starter',
        choices: [
          { value: 'starter', label: '入门', note: '耳熟能详的 20 个' },
          { value: 'classic', label: '进阶', note: '常用成语 20 个' },
          { value: 'master', label: '高手', note: '稍冷门 20 个' },
        ],
      },
      {
        key: 'count',
        label: '题目数量',
        default: '10',
        choices: [
          { value: '10', label: '10 题', note: '标准' },
          { value: '15', label: '15 题', note: '加长' },
          { value: '20', label: '20 题', note: '整库挑战' },
        ],
      },
      {
        key: 'hint',
        label: '首字提示',
        default: '0',
        choices: [
          { value: '0', label: '关闭', note: '全靠自己' },
          { value: '1', label: '开启', note: '显示首字 ○○○' },
        ],
      },
    ],
    toGameConfig: (a) => ({ bank: a.bank, count: Number(a.count), hint: a.hint === '1' }),
  },
  {
    id: 'link',
    runtime: 'link.js',
    name: '连连看',
    badge: '网格内核',
    kernel: 'kernel-link',
    summary: '选两个相同图案连起来：路径不超过两个拐点、可绕棋盘外圈，无解自动重排，支持每日挑战。',
    features: ['三档棋盘 6×8 / 8×10 / 8×12', '≤2 拐点寻路 · 自动重排必胜局', '提示 / 重排 / 限时 · 每日挑战打卡'],
    defName: '连连看',
    defTagline: '两个相同图案，最多拐两道弯',
    defDescription: '经典连连看：6×8 到 8×12 三档棋盘，支持限时、提示、重排与每日挑战。',
    glyph: '连',
    toneA: '#e0f2fe',
    toneB: '#38bdf8',
    options: [
      {
        key: 'size',
        label: '棋盘大小',
        default: 'normal',
        choices: [
          { value: 'easy', label: '轻松 6×8', note: '48 张牌' },
          { value: 'normal', label: '标准 8×10', note: '80 张牌' },
          { value: 'hard', label: '挑战 8×12', note: '96 张牌' },
        ],
      },
      {
        key: 'limit',
        label: '时间限制',
        default: '0',
        choices: [
          { value: '0', label: '休闲不限时', note: '慢慢想' },
          { value: '120', label: '限时 2 分钟', note: '紧凑' },
          { value: '180', label: '限时 3 分钟', note: '从容' },
        ],
      },
    ],
    toGameConfig: (a) => ({ size: a.size, limitSec: Number(a.limit) }),
  },
  {
    id: 'trivia',
    runtime: 'trivia.js',
    name: '知识答题',
    badge: '问答内核',
    kernel: 'kernel-trivia',
    summary: '四选一知识问答：入门 / 进阶 / 高手三档 60 道自编题库，答完即时给解析，可选连对加成计分与每日一答。',
    features: ['三档自编题库 · 60 道四选一', '经典 / 连对加成两种计分', '即时解析 · 每日一答打卡榜'],
    defName: '知识答题',
    defTagline: '四选一，答完看解析',
    defDescription: '四选一知识问答：三档 60 道自编题库，经典或连对加成计分，附即时解析与每日一答。',
    glyph: '知',
    toneA: '#ede9fe',
    toneB: '#8b5cf6',
    options: [
      {
        key: 'bank',
        label: '题库难度',
        default: 'starter',
        choices: [
          { value: 'starter', label: '入门', note: '生活与基础常识' },
          { value: 'classic', label: '进阶', note: '地理历史科学' },
          { value: 'master', label: '高手', note: '理化生文史综合' },
        ],
      },
      {
        key: 'count',
        label: '题目数量',
        default: '10',
        choices: [
          { value: '10', label: '10 题', note: '标准' },
          { value: '15', label: '15 题', note: '加长' },
          { value: '20', label: '20 题', note: '整库挑战' },
        ],
      },
      {
        key: 'mode',
        label: '计分模式',
        default: 'classic',
        choices: [
          { value: 'classic', label: '经典', note: '答对固定 +10' },
          { value: 'streak', label: '连对加成', note: '连对每题再 +2，最高 +20' },
        ],
      },
    ],
    toGameConfig: (a) => ({ bank: a.bank, count: Number(a.count), mode: a.mode }),
  },
  {
    id: 'solitaire',
    runtime: 'solitaire.js',
    name: '纸牌接龙',
    badge: '棋牌内核',
    kernel: 'kernel-solitaire',
    summary: '经典克朗代克纸牌接龙：七列牌阵、四色基础牌堆，发 1 张或发 3 张，自动翻牌、无限撤销与一键收牌。',
    features: ['发 1 张 / 发 3 张两种难度', '自动翻牌 · 无限撤销', '一键收牌 · 最佳步数记录'],
    defName: '纸牌接龙',
    defTagline: '经典克朗代克，发 1 张或 3 张',
    defDescription: '经典纸牌接龙：七列牌阵与四色基础牌堆，支持发 1 张 / 发 3 张、撤销与一键收牌。',
    glyph: '牌',
    toneA: '#dcfce7',
    toneB: '#16a34a',
    options: [
      {
        key: 'draw',
        label: '发牌方式',
        default: '1',
        choices: [
          { value: '1', label: '发 1 张', note: '新手友好，胜率高' },
          { value: '3', label: '发 3 张', note: '经典难度' },
        ],
      },
    ],
    toGameConfig: (a) => ({ drawCount: Number(a.draw) === 3 ? 3 : 1 }),
  },
  {
    id: 'idle',
    runtime: 'idle.js',
    name: '点击放置',
    badge: '休闲内核',
    kernel: 'kernel-idle',
    summary: '点击放置增量游戏：面包房 / 花园 / 矿洞三套主题，点击产出 + 四项升级 + 转生星级，离线自动结算。',
    features: ['三套主题 · 三档节奏', '点击 + 四项升级 · 每秒产出', '转生星级永久加成 · 离线结算'],
    defName: '点击放置',
    defTagline: '点一点，挂机也能攒资源',
    defDescription: '点击放置增量游戏：三套主题、四项升级、转生星级永久加成，离线也能结算产出。',
    glyph: '点',
    toneA: '#fef3c7',
    toneB: '#f59e0b',
    options: [
      {
        key: 'theme',
        label: '主题',
        default: 'bakery',
        choices: [
          { value: 'bakery', label: '面包房', note: '🥐 面包' },
          { value: 'garden', label: '花园', note: '🌷 花朵' },
          { value: 'mine', label: '矿洞', note: '⛏️ 矿石' },
        ],
      },
      {
        key: 'pace',
        label: '节奏',
        default: 'normal',
        choices: [
          { value: 'relaxed', label: '悠闲', note: '收益 ×1 · 离线 12 小时' },
          { value: 'normal', label: '标准', note: '收益 ×1.25 · 离线 8 小时' },
          { value: 'brisk', label: '快节奏', note: '收益 ×1.6 · 离线 4 小时' },
        ],
      },
    ],
    toGameConfig: (a) => ({ theme: a.theme, pace: a.pace }),
  },
  {
    id: 'word-guess',
    runtime: 'word-guess.js',
    name: '猜词',
    badge: '问答内核',
    kernel: 'kernel-word-guess',
    summary: '中英双语猜词：4/5 字长度、6 或 8 次机会，绿黄灰逐字反馈，支持每日同词与打卡日历。',
    features: ['中英双语 · 4/5 字长度', '绿黄灰逐字反馈 · 6/8 次机会', '每日同词 · 最佳步数 · 打卡日历'],
    defName: '猜词',
    defTagline: '六次机会，猜出今天的词',
    defDescription: '多语言猜词：中英双语、4/5 字长度、6 或 8 次机会，支持每日同词与打卡。',
    glyph: '词',
    toneA: '#dcfce7',
    toneB: '#22c55e',
    options: [
      {
        key: 'lang',
        label: '语言',
        default: 'en',
        choices: [
          { value: 'en', label: '英文', note: 'A–Z 字母词库' },
          { value: 'zh', label: '中文', note: '4/5 字词语' },
        ],
      },
      {
        key: 'length',
        label: '字数',
        default: '5',
        choices: [
          { value: '4', label: '4 字', note: '短词' },
          { value: '5', label: '5 字', note: '经典' },
        ],
      },
      {
        key: 'tries',
        label: '机会',
        default: '6',
        choices: [
          { value: '6', label: '6 次', note: '标准' },
          { value: '8', label: '8 次', note: '宽松' },
        ],
      },
    ],
    toGameConfig: (a) => ({ lang: a.lang, length: Number(a.length), tries: Number(a.tries) }),
  },
  {
    id: 'breakout',
    runtime: 'breakout.js',
    name: '打砖块',
    badge: '街机内核',
    kernel: 'kernel-breakout',
    summary: '经典打砖块：经典 / 菱形 / 堡垒三种砖阵、三档球速，挡板接球击碎整面砖墙，带加宽与多重球道具。',
    features: ['三种砖阵 · 经典 60 块砖墙', '三档球速 · 三条命通关', '加宽挡板 / 多重球道具'],
    defName: '打砖块',
    defTagline: '挡住小球，清空整面砖墙',
    defDescription: '经典打砖块：三种砖阵、三档球速，掉落加宽挡板与多重球道具，支持触控与键盘。',
    glyph: '砖',
    toneA: '#fee2e2',
    toneB: '#ef4444',
    options: [
      {
        key: 'layout',
        label: '砖阵布局',
        default: 'classic',
        choices: [
          { value: 'classic', label: '经典', note: '10×6 满墙，越往上越硬' },
          { value: 'diamond', label: '菱形', note: '中间厚两头薄' },
          { value: 'fortress', label: '堡垒', note: '外框加核心方阵' },
        ],
      },
      {
        key: 'speed',
        label: '球速',
        default: 'normal',
        choices: [
          { value: 'easy', label: '轻松', note: '慢速好接' },
          { value: 'normal', label: '标准', note: '经典节奏' },
          { value: 'hard', label: '硬核', note: '高速反应' },
        ],
      },
      {
        key: 'powerups',
        label: '掉落道具',
        default: '1',
        choices: [
          { value: '1', label: '开启', note: '加宽挡板 / 多重球' },
          { value: '0', label: '关闭', note: '纯靠手感' },
        ],
      },
    ],
    toGameConfig: (a) => ({ layout: a.layout, speed: a.speed, powerups: a.powerups === '1' }),
  },
  {
    id: 'shooter',
    runtime: 'shooter.js',
    name: '飞机射击',
    badge: '街机内核',
    kernel: 'kernel-shooter',
    summary: '竖版飞机射击：侦察机 / 蛇形机 / 炮艇三类敌机，自动开火并拾取火力升级与护盾道具，支持触控拖动与键盘。',
    features: ['三类敌机 · 难度随时间爬升', '三档难度 · 三档敌机密度', '自动开火 · 火力 Lv.3 / 护盾道具'],
    defName: '飞机射击',
    defTagline: '拖动战机，自动开火',
    defDescription: '竖版飞行射击：自动开火击落敌机，拾取火力升级与护盾，挑战最高分。',
    glyph: '机',
    toneA: '#e0f2fe',
    toneB: '#0ea5e9',
    options: [
      {
        key: 'difficulty',
        label: '难度',
        default: 'normal',
        choices: [
          { value: 'easy', label: '轻松', note: '敌机更慢、弹速更缓' },
          { value: 'normal', label: '标准', note: '经典节奏' },
          { value: 'hard', label: '硬核', note: '高速密集弹幕' },
        ],
      },
      {
        key: 'density',
        label: '敌机密度',
        default: 'normal',
        choices: [
          { value: 'sparse', label: '稀疏', note: '出怪间隔 ×1.35' },
          { value: 'normal', label: '标准', note: '标准出怪' },
          { value: 'dense', label: '密集', note: '出怪间隔 ×0.72' },
        ],
      },
      {
        key: 'powerups',
        label: '掉落道具',
        default: '1',
        choices: [
          { value: '1', label: '开启', note: '火力升级 / 护盾' },
          { value: '0', label: '关闭', note: '纯走位与射击' },
        ],
      },
    ],
    toGameConfig: (a) => ({ difficulty: a.difficulty, density: a.density, powerups: a.powerups === '1' }),
  },
  {
    id: 'bubble',
    runtime: 'bubble.js',
    name: '彩球连消',
    badge: '街机内核',
    kernel: 'kernel-bubble',
    summary: '六边形网格彩球连消：拖动瞄准、点击发射，同色三连消除并震落悬空泡泡，天花板定期下压，可选瞄准辅助线。',
    features: ['六边形 12 列错位网格', '4/5/6 色 · 三档下压节奏', '三连消除 · 悬空震落 · 瞄准辅助线'],
    defName: '彩球连消',
    defTagline: '三个同色，一起消掉',
    defDescription: '拖动瞄准发射，三个同色泡泡消除，震落悬空泡泡，小心天花板下压。',
    glyph: '泡',
    toneA: '#fce7f3',
    toneB: '#ec4899',
    options: [
      {
        key: 'colors',
        label: '配色数量',
        default: '5',
        choices: [
          { value: '4', label: '4 色', note: '轻松好凑' },
          { value: '5', label: '5 色', note: '标准' },
          { value: '6', label: '6 色', note: '挑战' },
        ],
      },
      {
        key: 'pushEvery',
        label: '天花板节奏',
        default: '7',
        choices: [
          { value: '9', label: '宽松', note: '每 9 发下压一行' },
          { value: '7', label: '标准', note: '每 7 发下压一行' },
          { value: '5', label: '紧凑', note: '每 5 发下压一行' },
        ],
      },
      {
        key: 'guide',
        label: '瞄准辅助',
        default: '1',
        choices: [
          { value: '1', label: '开启', note: '显示虚线弹道' },
          { value: '0', label: '关闭', note: '凭手感瞄准' },
        ],
      },
    ],
    toGameConfig: (a) => ({ colors: Number(a.colors), pushEvery: Number(a.pushEvery), guide: a.guide === '1' }),
  },
  {
    id: 'match3',
    runtime: 'match3.js',
    name: '三消',
    badge: '网格内核',
    kernel: 'kernel-match3',
    summary: '经典宝石三消：点选相邻两颗宝石交换，三颗同色连线消除并触发连锁加成，限步内达到目标分数，死局自动重排。',
    features: ['6×6 / 7×7 / 8×8 三档棋盘', '5 或 6 种宝石 · 形状+颜色双区分', '连锁倍率 · 死局自动重排'],
    defName: '三消',
    defTagline: '三颗同色，一起消掉',
    defDescription: '经典三消：交换相邻宝石，三颗同色连线即可消除，连锁越多得分越高，在步数用尽前达到目标分数。',
    glyph: '消',
    toneA: '#e0e7ff',
    toneB: '#6366f1',
    options: [
      {
        key: 'size',
        label: '棋盘大小',
        default: '7',
        choices: [
          { value: '6', label: '6×6', note: '目标 1000 · 22 步' },
          { value: '7', label: '7×7', note: '目标 1500 · 24 步' },
          { value: '8', label: '8×8', note: '目标 2100 · 26 步' },
        ],
      },
      {
        key: 'colors',
        label: '宝石种类',
        default: '6',
        choices: [
          { value: '5', label: '5 种', note: '轻松好凑' },
          { value: '6', label: '6 种', note: '标准挑战' },
        ],
      },
      {
        key: 'moves',
        label: '步数',
        default: '24',
        choices: [
          { value: '18', label: '18 步', note: '紧凑' },
          { value: '24', label: '24 步', note: '标准' },
          { value: '30', label: '30 步', note: '宽松' },
        ],
      },
    ],
    toGameConfig: (a) => ({ size: Number(a.size), colors: Number(a.colors), moves: Number(a.moves) }),
  },
  {
    id: 'fruit-merge',
    runtime: 'fruit-merge.js',
    name: '水果罐罐',
    badge: '物理内核',
    kernel: 'kernel-fruit-merge',
    summary: '水果罐罐：拖动落点、松手投放水果，两个相同水果碰撞合成下一级，樱桃一路合成到西瓜，水果堆过警戒线即结束。',
    features: ['真实圆形物理堆叠', '11 级水果进化 · 连锁合并', '三档节奏 · 落点辅助线'],
    defName: '水果罐罐',
    defTagline: '同种水果碰一碰，合出巨型水果',
    defDescription: '投放水果，两个相同水果碰撞合成下一级，从樱桃一路合到西瓜，别让水果堆过警戒线。',
    glyph: '合',
    toneA: '#fef3c7',
    toneB: '#f59e0b',
    options: [
      {
        key: 'pace',
        label: '节奏',
        default: 'normal',
        choices: [
          { value: 'relaxed', label: '舒缓', note: '冷却 520ms · 警戒 3 秒' },
          { value: 'normal', label: '标准', note: '冷却 380ms · 警戒 2 秒' },
          { value: 'brisk', label: '紧凑', note: '冷却 260ms · 警戒 1.5 秒' },
        ],
      },
      {
        key: 'guide',
        label: '落点辅助线',
        default: '1',
        choices: [
          { value: '1', label: '开启', note: '显示虚线落点' },
          { value: '0', label: '关闭', note: '凭感觉投放' },
        ],
      },
    ],
    toGameConfig: (a) => ({ pace: a.pace, guide: a.guide === '1' }),
  },
  {
    id: 'runner',
    runtime: 'runner.js',
    name: '2D 跑酷',
    badge: '街机内核',
    kernel: 'kernel-runner',
    summary: '2D 横版跑酷：自动向前奔跑，轻点起跳、空中再点二段跳，下滑滑铲穿过飞鸟，收集金币，速度随时间逐步加快。',
    features: ['跳跃 + 二段跳 + 滑铲', '地面尖刺 / 箱子 / 飞鸟三类障碍', '三档速度 · 三档密度 · 金币加分'],
    defName: '2D 跑酷',
    defTagline: '起跳、二段跳、滑铲，一路向前',
    defDescription: '2D 横版跑酷：自动向前奔跑，轻点起跳、空中再点二段跳，下滑滑铲穿过飞鸟，收集金币冲更远。',
    glyph: '跑',
    toneA: '#ccfbf1',
    toneB: '#14b8a6',
    options: [
      {
        key: 'speed',
        label: '奔跑速度',
        default: 'normal',
        choices: [
          { value: 'easy', label: '轻松', note: '基础速度 ×0.82' },
          { value: 'normal', label: '标准', note: '基础速度 ×1.0' },
          { value: 'hard', label: '冲刺', note: '基础速度 ×1.22' },
        ],
      },
      {
        key: 'density',
        label: '障碍密度',
        default: 'normal',
        choices: [
          { value: 'sparse', label: '稀疏', note: '间距 ×1.35' },
          { value: 'normal', label: '标准', note: '间距 ×1.0' },
          { value: 'dense', label: '密集', note: '间距 ×0.72' },
        ],
      },
      {
        key: 'doubleJump',
        label: '二段跳',
        default: '1',
        choices: [
          { value: '1', label: '开启', note: '空中可再跳一次' },
          { value: '0', label: '关闭', note: '只能地面起跳' },
        ],
      },
    ],
    toGameConfig: (a) => ({ speed: a.speed, density: a.density, doubleJump: a.doubleJump === '1' }),
  },
  {
    id: 'grid-nonogram',
    runtime: 'grid-nonogram.js',
    name: '数织',
    badge: '网格内核',
    kernel: 'kernel-nonogram',
    summary: '根据行列数字提示推理涂格，完成像素图案，三档尺寸与两套图案包。',
    features: ['行列数字提示 · 逻辑涂色成画', '5×5 / 10×10 / 15×15 三档尺寸', '两套图案包 · 划叉辅助与最少步数'],
    defName: '数织',
    defTagline: '看数字 · 涂出画',
    defDescription: '根据行列数字提示推理涂格，完成像素图案，三档尺寸与两套图案包。',
    glyph: '织',
    toneA: '#e0f2fe',
    toneB: '#7dd3fc',
    options: [
      {
        key: 'size',
        label: '盘面尺寸',
        default: '5',
        choices: [
          { value: '5', label: '5×5', note: '入门 · 21 秒内可完成' },
          { value: '10', label: '10×10', note: '标准 · 提示更长' },
          { value: '15', label: '15×15', note: '大师 · 耐心挑战' },
        ],
      },
      {
        key: 'patternPack',
        label: '图案包',
        default: 'framed',
        choices: [
          { value: 'framed', label: '生活小品', note: '爱心 / 小屋 / 小猫 / 音符 / 星星' },
          { value: 'space', label: '太空探索', note: '火箭 / 月亮 / 飞碟 / 行星 / 卫星' },
        ],
      },
    ],
    toGameConfig: (a) => ({ size: Number(a.size), pack: a.patternPack }),
  },
  {
    id: 'grid-slide',
    runtime: 'grid-slide.js',
    name: '华容道',
    badge: '网格内核',
    kernel: 'kernel-slide',
    summary: '滑动方块为主块让出出口，三档盘面与宽松/严格步数限制，支持滑动、方向键与撤销。',
    features: ['2×2 主块移出下方出口', '入门 / 经典 / 大师三档盘面', '滑动、方向键与撤销 · 严格步数限制'],
    defName: '华容道',
    defTagline: '移形换位 · 让主块出关',
    defDescription: '滑动方块为主块让出出口，三档盘面与步数挑战，支持滑动、方向键与撤销。',
    glyph: '华',
    toneA: '#ede9fe',
    toneB: '#a78bfa',
    options: [
      {
        key: 'size',
        label: '盘面',
        default: '3',
        choices: [
          { value: '3', label: '入门', note: '3×4 · 5 块 · 21 步参考' },
          { value: '4', label: '经典', note: '4×5 · 9 块 · 33 步参考' },
          { value: '5', label: '大师', note: '5×5 · 12 块 · 16 步参考' },
        ],
      },
      {
        key: 'moveLimit',
        label: '步数限制',
        default: 'relaxed',
        choices: [
          { value: 'relaxed', label: '宽松', note: '参考步数 ×2' },
          { value: 'strict', label: '严格', note: '按参考步数封顶' },
        ],
      },
    ],
    toGameConfig: (a) => ({ size: Number(a.size), limit: a.moveLimit }),
  },
  {
    id: 'physics-slingshot',
    runtime: 'physics-slingshot.js',
    name: '弹弓抛射',
    badge: '物理内核',
    kernel: 'kernel-slingshot',
    summary: '拉伸弹弓预测抛物线，击碎木箱与石台，三档布局与有限弹药。',
    features: ['@games/physics 抛物线预测与命中', '高塔 / 石桥 / 堡垒三档布局', '爆炸波及相邻目标 · 3/5/7 发弹药'],
    defName: '弹弓抛射',
    defTagline: '拉弓瞄准 · 一击中的',
    defDescription: '拉伸弹弓预测抛物线，击碎目标方块，三档布局与有限弹药。',
    glyph: '弹',
    toneA: '#ffedd5',
    toneB: '#fdba74',
    options: [
      {
        key: 'layout',
        label: '目标布局',
        default: 'tower',
        choices: [
          { value: 'tower', label: '高塔', note: '4 个目标 · 木箱与石顶' },
          { value: 'bridge', label: '石桥', note: '5 个目标 · 双柱托桥' },
          { value: 'fort', label: '堡垒', note: '6 个目标 · 石墙护核心' },
        ],
      },
      {
        key: 'ammo',
        label: '弹药数',
        default: '5',
        choices: [
          { value: '3', label: '3 发', note: '精准挑战' },
          { value: '5', label: '5 发', note: '标准' },
          { value: '7', label: '7 发', note: '宽裕' },
        ],
      },
    ],
    toGameConfig: (a) => ({ layout: a.layout, ammo: Number(a.ammo) }),
  },
  {
    id: 'arcade-slice',
    runtime: 'arcade-slice.js',
    name: '切水果',
    badge: '物理内核',
    kernel: 'kernel-slice',
    summary: '滑动切开抛起的水果，躲避炸弹并打出连击，三档节奏、炸弹密度与每日挑战。',
    features: ['@games/physics 抛射与刀光判定', '连击倍率 · 一刀多斩', '每日挑战 · 漏果扣命 · 炸弹即死'],
    defName: '切水果',
    defTagline: '刀光一闪 · 连斩成串',
    defDescription: '滑动切开抛起的水果，躲避炸弹并打出连击，三档节奏与每日挑战。',
    glyph: '切',
    toneA: '#fce7f3',
    toneB: '#f9a8d4',
    options: [
      {
        key: 'speed',
        label: '节奏',
        default: 'normal',
        choices: [
          { value: 'slow', label: '悠闲', note: '出果更慢' },
          { value: 'normal', label: '标准', note: '经典节奏' },
          { value: 'fast', label: '疾速', note: '双果更多' },
        ],
      },
      {
        key: 'bombs',
        label: '炸弹密度',
        default: 'normal',
        choices: [
          { value: 'few', label: '低', note: '偶尔出现' },
          { value: 'normal', label: '中', note: '标准' },
          { value: 'many', label: '高', note: '刀刀惊心' },
        ],
      },
    ],
    toGameConfig: (a) => ({ speed: a.speed, bombs: a.bombs }),
  },
  {
    id: 'tower-defense',
    runtime: 'tower-defense.js',
    name: '塔防',
    badge: '策略内核',
    kernel: 'kernel-tower-defense',
    summary: '沿路径布防建塔，升级箭塔与炮塔，抵挡三波进攻，三档难度与塔种限制。',
    features: ['点空位建塔 · 满 30 金币升级 Lv2', '箭塔 / 炮塔双塔种与范围伤害', '三档难度 · 3 波进攻 · 最高分记录'],
    defName: '塔防',
    defTagline: '布防建塔 · 守到最后一波',
    defDescription: '沿路径布防建塔，升级箭塔与炮塔，抵挡三波进攻。',
    glyph: '塔',
    toneA: '#ccfbf1',
    toneB: '#5eead4',
    options: [
      {
        key: 'difficulty',
        label: '难度',
        default: 'normal',
        choices: [
          { value: 'easy', label: '轻松', note: '20 生命 · 85 金币起步' },
          { value: 'normal', label: '标准', note: '15 生命 · 68 金币起步' },
          { value: 'hard', label: '困难', note: '12 生命 · 55 金币 · 怪更多更硬' },
        ],
      },
      {
        key: 'towers',
        label: '塔种',
        default: 'all',
        choices: [
          { value: 'all', label: '全部', note: '箭塔 + 炮塔' },
          { value: 'basic', label: '仅箭塔', note: '单塔种 · 更考验布防' },
        ],
      },
    ],
    toGameConfig: (a) => ({ difficulty: a.difficulty, towers: a.towers }),
  },
  {
    id: 'cards-roguelike',
    runtime: 'cards-roguelike.js',
    name: '肉鸽牌组',
    badge: '构筑内核',
    kernel: 'kernel-cards-roguelike',
    summary: '抽牌、费用、护盾与出牌，击败三层敌人并挑选奖励，开局可选战士或法师。',
    features: ['@games/deck 抽牌费用与牌库循环', '@games/roguelike 遗物与三选一奖励', '战士 / 法师双职业 · 普通 / 困难'],
    defName: '肉鸽牌组',
    defTagline: '抽牌出牌 · 逐层登顶',
    defDescription: '抽牌、费用、出牌与格挡，击败三层敌人并挑选奖励，构筑你的牌组。',
    glyph: '牌',
    toneA: '#fef3c7',
    toneB: '#fbbf24',
    options: [
      {
        key: 'hero',
        label: '职业',
        default: 'warrior',
        choices: [
          { value: 'warrior', label: '战士', note: '42 生命 · 伤害 +2' },
          { value: 'mage', label: '法师', note: '32 生命 · 4 能量 · 伤害 +1' },
        ],
      },
      {
        key: 'difficulty',
        label: '难度',
        default: 'normal',
        choices: [
          { value: 'normal', label: '普通', note: '标准敌人血量与攻击' },
          { value: 'hard', label: '困难', note: '敌人血量 ×1.35 · 攻击 ×1.25' },
        ],
      },
    ],
    toGameConfig: (a) => ({ hero: a.hero, difficulty: a.difficulty }),
  },
  {
    id: 'idle-miner',
    runtime: 'idle-miner.js',
    name: '挖矿放置',
    badge: '放置内核',
    kernel: 'kernel-idle-miner',
    summary: '点击矿脉开采矿石，升级工具提升自动产出，每 8 次下探一层并结算离线收益。',
    features: ['@games/idle 离线收益与升级曲线', '点矿即时进账 · 每 8 次下探一层', '三档矿脉冲度 · 悠闲 / 活跃两种节奏'],
    defName: '挖矿放置',
    defTagline: '点矿开采 · 离线也进账',
    defDescription: '点击矿脉开采矿石，升级工具提升自动产出，越挖越深并结算离线收益。',
    glyph: '矿',
    toneA: '#ffedd5',
    toneB: '#fdba74',
    options: [
      {
        key: 'richness',
        label: '矿脉冲度',
        default: 'normal',
        choices: [
          { value: 'low', label: '贫矿', note: '产出 ×0.6 · 升级更便宜' },
          { value: 'normal', label: '普通', note: '标准产出与成本' },
          { value: 'high', label: '富矿', note: '产出 ×2 · 升级更贵' },
        ],
      },
      {
        key: 'mode',
        label: '节奏',
        default: 'calm',
        choices: [
          { value: 'calm', label: '悠闲', note: '点击收益 ×1.2' },
          { value: 'active', label: '活跃', note: '点击收益 ×3 · 手点更赚' },
        ],
      },
    ],
    toGameConfig: (a) => ({ richness: a.richness, mode: a.mode }),
  },
  {
    id: 'sim-farm',
    runtime: 'sim-farm.js',
    name: '农场种植',
    badge: '经营内核',
    kernel: 'kernel-farm',
    summary: '在田块里播种胡萝卜、番茄与南瓜，等待成熟后收获，摊位还会持续带来收益。',
    features: ['3 / 4 格宽农田 · 三种作物与成本收益', '@games/idle 摊位自动收益与离线结算', '春季 / 秋季两季 · 秋收南瓜更值钱'],
    defName: '农场种植',
    defTagline: '播种等待 · 收获满仓',
    defDescription: '在田块里播种胡萝卜、番茄与南瓜，等待成熟后收获，摊位还会持续带来收益。',
    glyph: '田',
    toneA: '#dcfce7',
    toneB: '#86efac',
    options: [
      {
        key: 'size',
        label: '农田规模',
        default: '3',
        choices: [
          { value: '3', label: '3×3', note: '9 块田 · 入门经营' },
          { value: '4', label: '4×4', note: '16 块田 · 更多轮作' },
        ],
      },
      {
        key: 'season',
        label: '季节',
        default: 'spring',
        choices: [
          { value: 'spring', label: '春季', note: '生长标准 · 收益标准' },
          { value: 'autumn', label: '秋季', note: '生长 ×0.9（南瓜 ×0.75）· 收益 ×1.25' },
        ],
      },
    ],
    toGameConfig: (a) => ({ size: Number(a.size), season: a.season }),
  },
  {
    id: 'gadget-hidden',
    runtime: 'gadget-hidden.js',
    name: '寻找隐藏物',
    badge: '寻物内核',
    kernel: 'kernel-hidden',
    summary: '在书桌或车库场景中按清单找出隐藏的小物件，误点计入失误并影响评分。',
    features: ['书桌 / 车库双场景 · 随机物品位置', '3 / 5 / 8 件三档清单长度', '提示高亮一件 · 失误扣分 · 计时'],
    defName: '寻找隐藏物',
    defTagline: '眼力全开 · 找齐清单',
    defDescription: '在书桌或车库场景中按清单找出隐藏的小物件，误点会计入失误并影响评分。',
    glyph: '寻',
    toneA: '#fce7f3',
    toneB: '#f9a8d4',
    options: [
      {
        key: 'scene',
        label: '场景',
        default: 'desk',
        choices: [
          { value: 'desk', label: '书桌', note: '钥匙 / 回形针 / 铅笔等 8 种小物' },
          { value: 'garage', label: '车库', note: '扳手 / 螺母 / 灯泡等 8 种工具' },
        ],
      },
      {
        key: 'items',
        label: '清单数量',
        default: '5',
        choices: [
          { value: '3', label: '3 件', note: '轻松找齐' },
          { value: '5', label: '5 件', note: '标准清单' },
          { value: '8', label: '8 件', note: '眼力大考' },
        ],
      },
    ],
    toGameConfig: (a) => ({ scene: a.scene, items: Number(a.items) }),
  },
  {
    id: 'roguelike-grid',
    runtime: 'roguelike-grid.js',
    name: '回合地牢',
    badge: '地牢内核',
    kernel: 'kernel-roguelike-grid',
    summary: '在随机生成的地牢中回合制移动，攻击怪物、拾取药水与遗物并找到出口。',
    features: ['6×6 / 8×8 随机地牢与柱子布局', '@games/roguelike 伤害加成与生命成长', '回合制怪物追击 · 药水 / 遗物 · 方向键与触控'],
    defName: '回合地牢',
    defTagline: '步步为营 · 地牢寻出口',
    defDescription: '在随机生成的地牢中回合制移动，攻击怪物、拾取药水与遗物并找到出口。',
    glyph: '牢',
    toneA: '#dbeafe',
    toneB: '#93c5fd',
    options: [
      {
        key: 'dungeon',
        label: '地牢大小',
        default: 'small',
        choices: [
          { value: 'small', label: '6×6', note: '紧凑 · 一局更快' },
          { value: 'large', label: '8×8', note: '更大 · 更多周旋空间' },
        ],
      },
      {
        key: 'enemies',
        label: '怪物数量',
        default: 'few',
        choices: [
          { value: 'few', label: '少量', note: '2–3 只怪物' },
          { value: 'many', label: '密集', note: '4–5 只怪物' },
        ],
      },
    ],
    toGameConfig: (a) => ({ dungeon: a.dungeon, enemies: a.enemies }),
  },
  {
    id: 'arcade-jump',
    runtime: 'arcade-jump.js',
    name: '屋檐连跳',
    badge: '蓄力内核',
    kernel: 'kernel-jump',
    summary: '按住蓄力、松开起跳，在随机平台间连续跳跃，落点越准连击越高。',
    features: ['3 档难度 × 3 个角色，平台间距随难度变化', '落在平台中心触发完美 +3 并累积连击', '触控长按 / 空格蓄力，最高分本地保存'],
    defName: '屋檐连跳',
    defTagline: '蓄力起跳 · 正中靶心',
    defDescription: '按住蓄力、松开起跳，在平台间连续跳跃，落点越准连击越高。',
    glyph: '跳',
    toneA: '#fef3c7',
    toneB: '#fbbf24',
    options: [
      {
        key: 'difficulty',
        label: '难度',
        default: 'normal',
        choices: [
          { value: 'easy', label: '轻松', note: '平台更宽 · 蓄力更慢' },
          { value: 'normal', label: '标准', note: '常规节奏' },
          { value: 'hard', label: '硬核', note: '平台更窄 · 间距更远' },
        ],
      },
      {
        key: 'hero',
        label: '角色',
        default: 'fox',
        choices: [
          { value: 'fox', label: '小狐狸' },
          { value: 'penguin', label: '小企鹅' },
          { value: 'robot', label: '小机器人' },
        ],
      },
    ],
    toGameConfig: (a) => ({ difficulty: a.difficulty, hero: a.hero }),
  },
  {
    id: 'arcade-pong',
    runtime: 'arcade-pong.js',
    name: '乒乓球对打',
    badge: '对拉内核',
    kernel: 'kernel-pong',
    summary: '拖动球拍与电脑对手来回对拉，先拿下目标分数的一方获胜。',
    features: ['3 档电脑强度 × 7 / 11 分制', '球速随对拉加快，拍面偏移改变回球角度', '触控拖动 / 鼠标 / 方向键均可操作，冠军次数本地保存'],
    defName: '乒乓球对打',
    defTagline: '来回对拉 · 先到目标分',
    defDescription: '拖动球拍与电脑对手来回对拉，先拿下目标分数的一方获胜。',
    glyph: '乒',
    toneA: '#d1fae5',
    toneB: '#34d399',
    options: [
      {
        key: 'ai',
        label: '电脑强度',
        default: 'normal',
        choices: [
          { value: 'easy', label: '悠闲', note: '反应较慢 · 失误多' },
          { value: 'normal', label: '标准', note: '稳定跟球' },
          { value: 'hard', label: '硬核', note: '快速跟球 · 失误少' },
        ],
      },
      {
        key: 'target',
        label: '目标分',
        default: '7',
        choices: [
          { value: '7', label: '7 分', note: '短局快打' },
          { value: '11', label: '11 分', note: '标准赛制' },
        ],
      },
    ],
    toGameConfig: (a) => ({ ai: a.ai, target: Number(a.target) }),
  },
  {
    id: 'physics-hoop',
    runtime: 'physics-hoop.js',
    name: '投篮',
    badge: '抛射内核',
    kernel: 'kernel-hoop',
    summary: '拖拽蓄力把球投向篮筐，挑战定时得分或连续命中的手感。',
    features: ['3 档投篮距离 × 限时 / 连中模式', '@games/physics 抛物线预览与篮筐、篮板碰撞', '空心命中额外 +1，最高分本地保存'],
    defName: '投篮',
    defTagline: '拖拽出手 · 空心入网',
    defDescription: '拖拽蓄力把球投向篮筐，挑战定时得分或连续命中的手感。',
    glyph: '投',
    toneA: '#ffedd5',
    toneB: '#fb923c',
    options: [
      {
        key: 'distance',
        label: '投篮距离',
        default: 'mid',
        choices: [
          { value: 'near', label: '近距离', note: '2 分 · 篮筐更近' },
          { value: 'mid', label: '标准距离', note: '2 分 · 平衡手感' },
          { value: 'far', label: '三分远投', note: '3 分 · 更远更准' },
        ],
      },
      {
        key: 'mode',
        label: '模式',
        default: 'timed',
        choices: [
          { value: 'timed', label: '限时', note: '60 秒内尽量多得分' },
          { value: 'streak', label: '连中', note: '投丢一次即结束' },
        ],
      },
    ],
    toGameConfig: (a) => ({ distance: a.distance, mode: a.mode }),
  },
  {
    id: 'rhythm-memory',
    runtime: 'rhythm-memory.js',
    name: '节奏记忆',
    badge: '音序内核',
    kernel: 'kernel-rhythm-memory',
    summary: '记住四个色块依次亮起的音序并完整复现，长度会越来越长。',
    features: ['3 种音色 × 舒缓 / 轻快两档节奏', '每过一轮音序自动加长一个音', '键盘 1–4 与触控点击均可输入，最高轮数本地保存'],
    defName: '节奏记忆',
    defTagline: '记住节拍 · 复现音序',
    defDescription: '记住四个色块依次亮起的音序并完整复现，长度会越来越长。',
    glyph: '律',
    toneA: '#fce7f3',
    toneB: '#f472b6',
    options: [
      {
        key: 'timbre',
        label: '音色',
        default: 'wood',
        choices: [
          { value: 'wood', label: '木琴' },
          { value: 'glass', label: '玻璃' },
          { value: 'bubble', label: '泡泡' },
        ],
      },
      {
        key: 'pace',
        label: '节奏',
        default: 'calm',
        choices: [
          { value: 'calm', label: '舒缓', note: '间隔更长' },
          { value: 'brisk', label: '轻快', note: '节奏更快' },
        ],
      },
    ],
    toGameConfig: (a) => ({ timbre: a.timbre, pace: a.pace }),
  },
  {
    id: 'story-choices',
    runtime: 'story-choices.js',
    name: '分支故事',
    badge: '叙事内核',
    kernel: 'kernel-story-choices',
    summary: '在雨夜旧书铺与雾夜灯塔之间做出选择，收集洞察、温度与勇气，走向不同的结局。',
    features: ['@games/narrative 分支图引擎 · 2 个原创短篇', '洞察 / 温度 / 勇气三项心境，部分选项需前置条件', '每个故事 3 个结局，已读结局与选项提示可配置'],
    defName: '分支故事',
    defTagline: '一书一灯 · 每次选择都算数',
    defDescription: '在雨夜旧书铺与雾夜灯塔之间做出选择，收集洞察、温度与勇气，走向不同的结局。',
    glyph: '事',
    toneA: '#fef3c7',
    toneB: '#f59e0b',
    options: [
      {
        key: 'story',
        label: '故事',
        default: 'bookshop',
        choices: [
          { value: 'bookshop', label: '旧书铺的灯', note: '雨夜 · 一封未寄出的信' },
          { value: 'lighthouse', label: '潮汐灯塔', note: '雾夜 · 一班补给船' },
        ],
      },
      {
        key: 'guide',
        label: '选项提示',
        default: 'on',
        choices: [
          { value: 'on', label: '开启', note: '标出属性变化' },
          { value: 'off', label: '关闭', note: '沉浸阅读' },
        ],
      },
    ],
    toGameConfig: (a) => ({ story: a.story, guide: a.guide }),
  },
  {
    id: 'story-chat',
    runtime: 'story-chat.js',
    name: '聊天谜案',
    badge: '对话内核',
    kernel: 'kernel-story-chat',
    summary: '在聊天对话里问出关键线索，再决定把信任交给谁。两个原创案件，每个 3 个结局。',
    features: ['@games/narrative 分支图引擎 · 2 个原创案件', '提问解锁线索，关键选项需集齐指定证据', '聊天气泡式界面 · 线索簿 · 每个案件 3 个结局'],
    defName: '聊天谜案',
    defTagline: '对话问线索 · 找出真相',
    defDescription: '在聊天对话里问出关键线索，再决定把信任交给谁。两个原创案件，每个 3 个结局。',
    glyph: '聊',
    toneA: '#d1fae5',
    toneB: '#14b8a6',
    options: [
      {
        key: 'case',
        label: '案件',
        default: 'lostfound',
        choices: [
          { value: 'lostfound', label: '失物招领处', note: '末班车 · 一只灰色帆布包' },
          { value: 'radio', label: '深夜频率', note: '明信片 · 一位老听众' },
        ],
      },
      {
        key: 'hints',
        label: '线索提示',
        default: 'on',
        choices: [
          { value: 'on', label: '开启', note: '标出可得线索' },
          { value: 'off', label: '关闭', note: '更有挑战' },
        ],
      },
    ],
    toGameConfig: (a) => ({ case: a.case, hints: a.hints }),
  },
  {
    id: 'gadget-spot',
    runtime: 'spot-diff.js',
    name: '找不同',
    badge: '观察内核',
    kernel: 'kernel-spot',
    summary: '对比左右两幅原创几何场景，点击找出所有不同之处；提示会扣分，零失误可拿满分。',
    features: ['午后花园 / 星空营地两张原创 SVG 场景', '每局随机抽选 5 处或 7 处差异', '点击圈出 · 提示扣分 · 最佳得分本地保存'],
    defName: '找不同',
    defTagline: '两幅画里 · 找出不同',
    defDescription: '对比左右两幅原创几何场景，点击找出所有不同之处；提示会扣分，零失误可拿满分。',
    glyph: '找',
    toneA: '#fde68a',
    toneB: '#f59e0b',
    options: [
      {
        key: 'scene',
        label: '场景',
        default: 'garden',
        choices: [
          { value: 'garden', label: '午后花园', note: '暖色白天场景' },
          { value: 'camp', label: '星空营地', note: '夜色营地场景' },
        ],
      },
      {
        key: 'spots',
        label: '差异数量',
        default: '5',
        choices: [
          { value: '5', label: '5 处', note: '轻松观察' },
          { value: '7', label: '7 处', note: '眼力挑战' },
        ],
      },
    ],
    toGameConfig: (a) => ({ scene: a.scene, spots: Number(a.spots) }),
  },
  {
    id: 'sim-cafe',
    runtime: 'sim-cafe.js',
    name: '云朵咖啡',
    badge: '经营内核',
    kernel: 'kernel-cafe',
    summary: '按配方接单出餐，外带窗口自动攒金币并升级咖啡机；舒缓或高峰节奏，限时或悠闲经营。',
    features: ['美式 / 拿铁 / 热可可三种配方', '出餐连击加小费 · 点错扣耐心并清空连击', '@games/idle 外带窗口离线收益与咖啡机升级'],
    defName: '云朵咖啡',
    defTagline: '接单调制 · 慢慢经营',
    defDescription: '按配方接单出餐，外带窗口自动攒金币并升级咖啡机；舒缓或高峰节奏，限时或悠闲经营。',
    glyph: '咖',
    toneA: '#ffe4c7',
    toneB: '#fb923c',
    options: [
      {
        key: 'pace',
        label: '节奏',
        default: 'relaxed',
        choices: [
          { value: 'relaxed', label: '舒缓', note: '客人耐心更久' },
          { value: 'rush', label: '高峰', note: '客人更多、耐心更短' },
        ],
      },
      {
        key: 'mode',
        label: '经营模式',
        default: 'timed',
        choices: [
          { value: 'timed', label: '限时', note: '60 秒营业' },
          { value: 'endless', label: '悠闲经营', note: '失误满 3 次收摊' },
        ],
      },
    ],
    toGameConfig: (a) => ({ pace: a.pace, mode: a.mode }),
  },
  {
    id: 'board-reversi',
    runtime: 'board-reversi.js',
    name: '黑白棋',
    badge: '棋类内核',
    kernel: 'kernel-reversi',
    summary: '在 6×6 或 8×8 棋盘上夹击翻面，三档 AI 陪你从入门磨到深算。',
    features: ['6×6 快局 / 8×8 标准棋盘', '三档 AI：入门 / 稳健 / 深算', '自动跳过无子可落回合 · 悔棋 · 胜场记录'],
    defName: '黑白棋',
    defTagline: '夹住翻面 · 抢占棋盘',
    defDescription: '在 6×6 或 8×8 棋盘上落子，夹住对方棋子即可翻面。三档电脑对手、自动跳过无子可落的回合，先手执黑，把更多棋子留在棋盘上。',
    glyph: '黑',
    toneA: '#bbf7d0',
    toneB: '#16a34a',
    options: [
      {
        key: 'size',
        label: '棋盘大小',
        default: '8',
        choices: [
          { value: '8', label: '8 × 8', note: '标准棋盘 · 经典节奏' },
          { value: '6', label: '6 × 6', note: '快局 · 三五分钟一盘' },
        ],
      },
      {
        key: 'level',
        label: '电脑水平',
        default: 'normal',
        choices: [
          { value: 'easy', label: '入门', note: '只看眼前一步' },
          { value: 'normal', label: '稳健', note: '会算两步交换' },
          { value: 'hard', label: '深算', note: '四层搜索 · 更难对付' },
        ],
      },
    ],
    toGameConfig: (a) => ({ size: Number(a.size), level: a.level }),
  },
  {
    id: 'board-battleship',
    runtime: 'board-battleship.js',
    name: '海战棋',
    badge: '棋类内核',
    kernel: 'kernel-battleship',
    summary: '在 8×8 双棋盘上排兵布阵、轮流开火，三档 AI 与两种舰队规模等你挑战。',
    features: ['8×8 双棋盘 · 轻型 / 完整舰队', '三档 AI：随机搜索 → 猎杀追击 → 奇偶网格', '换阵与视角切换 · 命中 / 击沉反馈 · 胜场记录'],
    defName: '海战棋',
    defTagline: '排兵布阵 · 猜位开火',
    defDescription: '在 8×8 双棋盘上布置舰队，轮流开火寻找对手船只。轻型与完整两种舰队、三档电脑对手，击沉全部敌舰即可获胜。',
    glyph: '舰',
    toneA: '#bfdbfe',
    toneB: '#1d4ed8',
    options: [
      {
        key: 'level',
        label: '电脑水平',
        default: 'normal',
        choices: [
          { value: 'easy', label: '入门', note: '偶尔追打命中点' },
          { value: 'normal', label: '稳健', note: '优先追击 · 兼顾奇偶' },
          { value: 'hard', label: '深算', note: '猎杀追击 + 奇偶网格' },
        ],
      },
      {
        key: 'fleet',
        label: '舰队规模',
        default: 'full',
        choices: [
          { value: 'full', label: '完整舰队', note: '4 艘 · 4/3/3/2 格' },
          { value: 'light', label: '轻型舰队', note: '3 艘 · 3/2/2 格 · 快局' },
        ],
      },
    ],
    toGameConfig: (a) => ({ level: a.level, fleet: a.fleet }),
  },
  {
    id: 'grid-maze',
    runtime: 'grid-maze.js',
    name: '迷宫穿行',
    badge: '寻路内核',
    kernel: 'kernel-maze',
    summary: '在随机生成的完美迷宫里从左上走到右下，支持三档尺寸与 90 秒限时挑战。',
    features: ['7×7 / 9×9 / 11×11 确定性完美迷宫', '休闲 / 90 秒限时双模式', '滑动 + 方向键 + WASD · BFS 最短路线提示（扣分）'],
    defName: '迷宫穿行',
    defTagline: '穿过弯道 · 找到出口',
    defDescription: '在随机生成的完美迷宫中从左上走到右下，支持 7×7、9×9、11×11 三档尺寸，以及休闲与 90 秒限时两种模式，卡住时可使用最短路径提示。',
    glyph: '迷',
    toneA: '#fef3c7',
    toneB: '#f59e0b',
    options: [
      {
        key: 'size',
        label: '迷宫尺寸',
        default: '9',
        choices: [
          { value: '7', label: '7 × 7', note: '轻松热身' },
          { value: '9', label: '9 × 9', note: '标准体验' },
          { value: '11', label: '11 × 11', note: '进阶挑战' },
        ],
      },
      {
        key: 'mode',
        label: '模式',
        default: 'classic',
        choices: [
          { value: 'classic', label: '休闲模式', note: '不计时，慢慢想' },
          { value: 'blitz', label: '限时 90 秒', note: '倒计时冲刺，计分含用时' },
        ],
      },
    ],
    toGameConfig: (a) => ({ size: Number(a.size), mode: a.mode }),
  },
  {
    id: 'grid-peg',
    runtime: 'grid-peg.js',
    name: '孔明棋',
    badge: '求解内核',
    kernel: 'kernel-peg',
    summary: '33 孔十字棋盘上隔子跳跃，内置求解器的必胜提示带你挑战一子定局。',
    features: ['33 孔十字棋盘 · 中心 / 顶口两种开局', 'BigInt 记忆化求解器给出真正必胜提示', '可跳标记 · 悔棋 · 最少剩余子纪录'],
    defName: '孔明棋',
    defTagline: '隔子跳跃 · 留到最后一子',
    defDescription: '在 33 孔十字棋盘上隔子跳吃，被跳过的棋子随即取走。中心或顶口两种开局、可跳标记与悔棋、内置求解器提供必胜提示，目标是棋盘只剩一子。',
    glyph: '孔',
    toneA: '#ffedd5',
    toneB: '#ea580c',
    options: [
      {
        key: 'opening',
        label: '开局空位',
        default: 'center',
        choices: [
          { value: 'center', label: '中心开局', note: '经典玩法' },
          { value: 'top', label: '顶口开局', note: '从顶端开始' },
        ],
      },
      {
        key: 'assist',
        label: '可跳标记',
        default: 'on',
        choices: [
          { value: 'on', label: '开启', note: '虚线标出可跳棋子' },
          { value: 'off', label: '关闭', note: '自己寻找跳步' },
        ],
      },
    ],
    toGameConfig: (a) => ({ opening: a.opening, assist: a.assist }),
  },
  {
    id: 'board-checkers',
    runtime: 'board-checkers.js',
    name: '方格跳棋',
    badge: '棋类内核',
    kernel: 'kernel-checkers',
    summary: '在 8×8 方格上斜走、跳吃、升王，三档电脑对手陪你下完一盘休闲跳棋。',
    features: ['8×8 方格 · 兵斜前一步，王四向行走', '单跳吃子 · 有吃必吃 · 底线升王', '三档 AI：随机 / 两层 / 四层搜索 · 悔棋 · 胜场记录'],
    defName: '方格跳棋',
    defTagline: '斜走一步 · 跳过对手',
    defDescription: '在 8×8 方格棋盘上对弈：兵斜前一步，王四向行走，跳过相邻敌子即可吃掉它，有吃必吃；走到对方底线升王。三档电脑对手、悔棋与胜场记录。',
    glyph: '跳',
    toneA: '#f5ead2',
    toneB: '#8b5e34',
    options: [
      {
        key: 'level',
        label: '电脑水平',
        default: 'normal',
        choices: [
          { value: 'easy', label: '入门', note: '会走但不设防' },
          { value: 'normal', label: '稳健', note: '会算两步交换' },
          { value: 'hard', label: '深算', note: '四层搜索 · 预判吃子' },
        ],
      },
    ],
    toGameConfig: (a) => ({ level: a.level }),
  },
  {
    id: 'grid-path',
    runtime: 'grid-path.js',
    name: '一笔画',
    badge: '画线内核',
    kernel: 'kernel-path',
    summary: '从左上角起笔，一笔经过棋盘上的全部格子并停在终点。',
    features: ['5×5 / 6×6 / 7×7 三档棋盘 · 确定性生成棋盘与参考解', '按住拖动或逐格点按画线 · 撤销 · 下一步提示', '计时 / 悠闲双模式 · 根据步数、提示与用时计分'],
    defName: '一笔画',
    defTagline: '一口气走遍全盘',
    defDescription: '从左上角出发，一笔经过棋盘上的全部格子并停在终点。支持 5×5、6×6、7×7 三档棋盘，可拖动或逐格点按画线，带撤销、下一步提示与两种模式。',
    glyph: '笔',
    toneA: '#fce7f3',
    toneB: '#be185d',
    options: [
      {
        key: 'size',
        label: '棋盘大小',
        default: '6',
        choices: [
          { value: '5', label: '5 × 5', note: '轻松热身' },
          { value: '6', label: '6 × 6', note: '标准体验' },
          { value: '7', label: '7 × 7', note: '进阶挑战' },
        ],
      },
      {
        key: 'mode',
        label: '模式',
        default: 'classic',
        choices: [
          { value: 'classic', label: '计时模式', note: '记录用时并参与计分' },
          { value: 'relaxed', label: '悠闲模式', note: '不计时，慢慢想' },
        ],
      },
    ],
    toGameConfig: (a) => ({ size: Number(a.size), mode: a.mode }),
  },
  {
    id: 'grid-laser',
    runtime: 'grid-laser.js',
    name: '激光反射',
    badge: '光路内核',
    kernel: 'kernel-laser',
    summary: '转动镜子改变光束方向，让光线从光源一路折射命中目标。',
    features: ['7×7 / 8×8 / 9×9 三档关卡 · 2–4 面可转镜子', '随机生成保证有解 · 实时追踪光束路径', '提示摆正一面镜子（扣分）· 重置 · 最佳分'],
    defName: '激光反射',
    defTagline: '转一转镜子，点亮光束',
    defDescription: '转动棋盘上的镜子，让光束从光源出发、经镜子反射后命中目标。轻松、标准、挑战三档关卡，支持提示、重置与最佳分记录。',
    glyph: '光',
    toneA: '#cffafe',
    toneB: '#0e7490',
    options: [
      {
        key: 'level',
        label: '关卡难度',
        default: 'normal',
        choices: [
          { value: 'easy', label: '轻松', note: '7 × 7 · 2 面镜子' },
          { value: 'normal', label: '标准', note: '8 × 8 · 3 面镜子' },
          { value: 'hard', label: '挑战', note: '9 × 9 · 4 面镜子' },
        ],
      },
    ],
    toGameConfig: (a) => ({ level: a.level }),
  },
  {
    id: 'board-dice',
    runtime: 'board-dice.js',
    name: '快艇骰子',
    badge: '骰子内核',
    kernel: 'kernel-dice',
    summary: '五颗骰子、每回合三次机会、十三个计分栏目，冲刺快艇与上区奖励。',
    features: ['五颗骰子 · 每回合最多掷三次并锁定重掷', '13 个栏目：上区点数、三条 / 四条、葫芦、大小顺、快艇、机会', '上区满 63 分奖 35 分 · 可选最高分栏目高亮 · 最佳分记录'],
    defName: '快艇骰子',
    defTagline: '五颗骰子，十三栏挑战',
    defDescription: '掷五颗骰子，每回合最多三次机会，可锁定想保留的骰子继续重掷，再在 13 个栏目里挑一个记分。上区合计满 63 分额外奖励 35 分，十三回合后结算总分。',
    glyph: '骰',
    toneA: '#ffedd5',
    toneB: '#c2410c',
    options: [
      {
        key: 'assistHint',
        label: '记分提示',
        default: 'on',
        choices: [
          { value: 'on', label: '开启', note: '高亮当前得分最高的栏目' },
          { value: 'off', label: '关闭', note: '自己判断记分栏目' },
        ],
      },
    ],
    toGameConfig: (a) => ({ assist: a.assistHint }),
  },
  {
    id: 'grid-fall',
    runtime: 'grid-fall.js',
    name: '方块消行',
    badge: '下落内核',
    kernel: 'kernel-fall',
    summary: '移动、旋转并落下七种方块，把一行填满就能消掉得分，撑得越久掉得越快。',
    features: ['I / O / T / S / Z / J / L 七种方块 · 7-bag 公平发牌', '10×20 与 8×16 两种棋盘 · 三档初始速度 · 1 或 3 个预览', '暂存（Hold）· 落点虚影 · 旋转踢墙 · 软降 / 硬降 · 消行计分升级'],
    defName: '方块消行',
    defTagline: '叠块消行 · 越快越稳',
    defDescription: '移动、旋转并落下七种方块，把一行填满就能消掉得分。支持 10×20 与 8×16 两种棋盘、三档初始速度、1 或 3 个预览、暂存方块与落点虚影，每消 10 行升一级、下落更快。',
    glyph: '消',
    toneA: '#dbeafe',
    toneB: '#1d4ed8',
    options: [
      {
        key: 'board',
        label: '棋盘大小',
        default: '10x20',
        choices: [
          { value: '10x20', label: '10 × 20', note: '标准棋盘' },
          { value: '8x16', label: '8 × 16', note: '小棋盘 · 更快接触' },
        ],
      },
      {
        key: 'speed',
        label: '初始速度',
        default: 'normal',
        choices: [
          { value: 'slow', label: '慢速', note: '每格 1000ms 起步' },
          { value: 'normal', label: '标准', note: '每格 780ms 起步' },
          { value: 'fast', label: '快速', note: '每格 560ms 起步' },
        ],
      },
      {
        key: 'preview',
        label: '预览数量',
        default: '3',
        choices: [
          { value: '3', label: '三块预览', note: '提前规划三块' },
          { value: '1', label: '单块预览', note: '只看下一块' },
        ],
      },
    ],
    toGameConfig: (a) => ({ board: a.board, speed: a.speed, preview: Number(a.preview) }),
  },
  {
    id: 'grid-arrow',
    runtime: 'grid-arrow.js',
    name: '箭头消消',
    badge: '箭头内核',
    kernel: 'kernel-arrow',
    summary: '点按棋盘上的箭头，让它沿箭头方向滑出棋盘；前方被挡住了就先清别的箭头。',
    features: ['5×5 / 6×6 / 7×7 三档棋盘 · 三档难度 · 逆向生成保证有解', '点按飞出 · 受挡抖动提示 · 提示标出一个可飞箭头', '计时与步数 · 按步数、提示次数和用时计分 · 最佳分'],
    defName: '箭头消消',
    defTagline: '给箭头让出一条路',
    defDescription: '点亮棋盘上的箭头，让它沿箭头方向滑出棋盘；前方有箭头挡路就滑不出去。支持 5×5、6×6、7×7 三档棋盘与轻松、标准、烧脑三档难度，每局都保证有解，带提示、计时与最佳分。',
    glyph: '箭',
    toneA: '#ccfbf1',
    toneB: '#0f766e',
    options: [
      {
        key: 'size',
        label: '棋盘大小',
        default: '6',
        choices: [
          { value: '5', label: '5 × 5', note: '轻松热身' },
          { value: '6', label: '6 × 6', note: '标准体验' },
          { value: '7', label: '7 × 7', note: '进阶挑战' },
        ],
      },
      {
        key: 'difficulty',
        label: '箭头密度',
        default: 'normal',
        choices: [
          { value: 'easy', label: '轻松', note: '约一半格子是箭头' },
          { value: 'normal', label: '标准', note: '约 64% 格子是箭头' },
          { value: 'hard', label: '烧脑', note: '约 76% 格子是箭头' },
        ],
      },
    ],
    toGameConfig: (a) => ({ size: Number(a.size), difficulty: a.difficulty }),
  },
  {
    id: 'grid-pop',
    runtime: 'grid-pop.js',
    name: '同色点消',
    badge: '点消内核',
    kernel: 'kernel-pop',
    summary: '点按两个以上相连的同色色块整组消掉，上方色块下落、空列左移，朝着目标分一路连消。',
    features: ['8×8 / 9×9 / 10×10 三档棋盘 · 四色色块配形状符号', '目标分 600 / 1000 / 1600 过关 · 另有无尽高分模式', '整组计分 · 清盘额外奖励 · 最大连通组提示 · 最佳分'],
    defName: '同色点消',
    defTagline: '点中同色一串，整片一起消',
    defDescription: '点按 2 个以上相连的同色色块整组消掉，上方色块下落、空列左移。支持 8×8 至 10×10 棋盘、600 / 1000 / 1600 目标分与无尽模式，带提示与最佳分。',
    glyph: '色',
    toneA: '#ffe4e6',
    toneB: '#be123c',
    options: [
      {
        key: 'size',
        label: '棋盘大小',
        default: '9',
        choices: [
          { value: '8', label: '8 × 8', note: '轻松热身' },
          { value: '9', label: '9 × 9', note: '标准体验' },
          { value: '10', label: '10 × 10', note: '进阶挑战' },
        ],
      },
      {
        key: 'goal',
        label: '目标分数',
        default: '1000',
        choices: [
          { value: '600', label: '600 分', note: '轻松过关' },
          { value: '1000', label: '1000 分', note: '标准挑战' },
          { value: '1600', label: '1600 分', note: '高手目标' },
        ],
      },
      {
        key: 'mode',
        label: '模式',
        default: 'goal',
        choices: [
          { value: 'goal', label: '目标模式', note: '达到目标分即过关' },
          { value: 'endless', label: '无尽模式', note: '消到无路可走，冲最高分' },
        ],
      },
    ],
    toGameConfig: (a) => ({ size: Number(a.size), goal: Number(a.goal), mode: a.mode }),
  },
  {
    id: 'arcade-stack',
    runtime: 'arcade-stack.js',
    name: '堆叠大师',
    badge: '堆叠内核',
    kernel: 'kernel-stack',
    summary: '方块左右滑动，看准时机落下：越靠中心保留越宽，正中靶心还能保持原宽连续加分。',
    features: ['移动方块左右往返 · 点按舞台或按钮落下', '重叠切片保留 · 完美对齐保持宽度并累计连击', '轻松 / 标准 / 硬核三档难度 · 实心 / 棱镜两种方块样式 · 最高分'],
    defName: '堆叠大师',
    defTagline: '看准时机，一块叠一块',
    defDescription: '方块左右来回滑动，看准时机点按落下。叠得越靠中心保留的宽度越多，正中靶心还能保持原宽并累计连击加分；切得太窄或错开就结束。支持三档难度与两种方块样式。',
    glyph: '叠',
    toneA: '#fed7aa',
    toneB: '#c2410c',
    options: [
      {
        key: 'difficulty',
        label: '难度',
        default: 'normal',
        choices: [
          { value: 'easy', label: '轻松', note: '慢速 · 更宽容的完美判定' },
          { value: 'normal', label: '标准', note: '中速 · 标准判定' },
          { value: 'hard', label: '硬核', note: '快速 · 极窄完美判定' },
        ],
      },
      {
        key: 'blockStyle',
        label: '方块样式',
        default: 'solid',
        choices: [
          { value: 'solid', label: '实心', note: '渐变实心块' },
          { value: 'prism', label: '棱镜', note: '横向三段折面' },
        ],
      },
    ],
    toGameConfig: (a) => ({ difficulty: a.difficulty, blockStyle: a.blockStyle }),
  },
  {
    id: 'physics-pool',
    runtime: 'physics-pool.js',
    name: '台球',
    badge: '台球内核',
    kernel: 'kernel-pool',
    summary: '拖拽白球蓄力送杆，借库边反弹把 6 或 10 颗目标球全部打进六个袋口，单杆多进还有额外加分。',
    features: ['6 球 / 10 球两种摆球 · 蓄力拖动松手击球', '辅助瞄准线预演碰球与库边反弹 · 可关闭', '单杆多球奖励 · 白球落袋扣分 · 清台奖励 · 最佳分'],
    defName: '台球',
    defTagline: '瞄准送杆 · 一杆清台',
    defDescription: '拖拽瞄准并蓄力击球，把 6 或 10 颗目标球全部打进袋口。支持辅助瞄准线与最佳分记录。',
    glyph: '台',
    toneA: '#e0f2fe',
    toneB: '#0369a1',
    options: [
      {
        key: 'balls',
        label: '目标球数',
        default: '6',
        choices: [
          { value: '6', label: '6 球', note: '轻松清台' },
          { value: '10', label: '10 球', note: '标准三角摆球' },
        ],
      },
      {
        key: 'aimGuide',
        label: '辅助瞄准线',
        default: 'on',
        choices: [
          { value: 'on', label: '开启', note: '虚线预演碰球与库边反弹' },
          { value: 'off', label: '关闭', note: '只保留短瞄准线' },
        ],
      },
    ],
    toGameConfig: (a) => ({ balls: Number(a.balls), assist: a.aimGuide }),
  },
  {
    id: 'physics-golf',
    runtime: 'physics-golf.js',
    name: '迷你高尔夫',
    badge: '球道内核',
    kernel: 'kernel-golf',
    summary: '拖拽蓄力推杆，让小球绕过围墙、沙地与水池滚进洞杯，3 / 5 / 7 洞三档球场，杆数越少越好。',
    features: ['3 / 5 / 7 洞三档球场 · 七套原创球道布局', '围墙反弹 · 沙地减速 · 水池罚杆 · 进洞判定', '瞄准辅助线可关闭 · 每洞 8 杆上限 · 最佳杆数'],
    defName: '迷你高尔夫',
    defTagline: '越少杆 · 越快进洞',
    defDescription: '拖拽蓄力推杆，让小球绕过围墙、沙地与水池滚进洞杯。3 / 5 / 7 洞三档球场，杆数越少越好。',
    glyph: '高',
    toneA: '#dcfce7',
    toneB: '#15803d',
    options: [
      {
        key: 'holes',
        label: '球洞数',
        default: '3',
        choices: [
          { value: '3', label: '3 洞', note: '短场热身 · 标准杆 8' },
          { value: '5', label: '5 洞', note: '中巡球场 · 标准杆 14' },
          { value: '7', label: '7 洞', note: '完整球赛 · 标准杆 22' },
        ],
      },
      {
        key: 'guide',
        label: '瞄准辅助线',
        default: 'on',
        choices: [
          { value: 'on', label: '开启', note: '预演一次撞墙反弹' },
          { value: 'off', label: '关闭', note: '只显示短距离方向' },
        ],
      },
    ],
    toGameConfig: (a) => ({ holes: Number(a.holes), guide: a.guide }),
  },
  {
    id: 'physics-soccer',
    runtime: 'physics-soccer.js',
    name: '点球射门',
    badge: '点球内核',
    kernel: 'kernel-soccer',
    summary: '从罚球点拖向球门踢出弧线射门，骗过门将把球送进死角，5 球挑战与 60 秒限时两种玩法。',
    features: ['拖拽瞄准 · 松手射门 · 弧线弹道', '门将预判与扑救 · 轻松 / 标准 / 硬核三档', '死角奖励 · 连击加成 · 5 球挑战或限时 60 秒 · 最佳分'],
    defName: '点球射门',
    defTagline: '弧线兜射 · 骗过门将',
    defDescription: '拖拽瞄准球门，松手踢出带弧线的点球，骗过门将把球送进死角。三档门将强度，支持 5 球挑战与 60 秒限时。',
    glyph: '足',
    toneA: '#ffedd5',
    toneB: '#c2410c',
    options: [
      {
        key: 'difficulty',
        label: '门将难度',
        default: 'normal',
        choices: [
          { value: 'easy', label: '轻松', note: '扑救范围小 · 预判慢' },
          { value: 'normal', label: '标准', note: '均衡手感' },
          { value: 'hard', label: '硬核', note: '扑救范围大 · 预判准' },
        ],
      },
      {
        key: 'mode',
        label: '模式',
        default: 'series',
        choices: [
          { value: 'series', label: '5 球挑战', note: '主罚 5 球，比进球与得分' },
          { value: 'timed', label: '限时 60 秒', note: '连续主罚，时间到结算' },
        ],
      },
    ],
    toGameConfig: (a) => ({ difficulty: a.difficulty, mode: a.mode }),
  },
  {
    id: 'physics-darts',
    runtime: 'physics-darts.js',
    name: '飞镖挑战',
    badge: '飞镖内核',
    kernel: 'kernel-darts',
    summary: '点击或拖到靶面落点松手投镖，力度越足落点越稳；靶心、三倍区与双倍区按环计分，3 镖或 5 镖一局。',
    features: ['20 分区靶面 · 内红心 50 / 外红心 25 / 三倍 / 双倍', '蓄力越大晃动越小 · 轻松 / 标准 / 硬核三档', '每局 3 镖或 5 镖 · 落镖动画与飘字 · 最佳分记录'],
    defName: '飞镖挑战',
    defTagline: '稳住手腕 · 直取红心',
    defDescription: '拖拽锁定靶面落点再松手投镖，力度越足越稳；靶心、三倍区与双倍区按环计分，三档难度可选 3 或 5 镖。',
    glyph: '镖',
    toneA: '#fee2e2',
    toneB: '#b91c1c',
    options: [
      {
        key: 'difficulty',
        label: '难度',
        default: 'normal',
        choices: [
          { value: 'easy', label: '轻松', note: '落点晃动小' },
          { value: 'normal', label: '标准', note: '均衡手感' },
          { value: 'hard', label: '硬核', note: '落点晃动大 · 更考验力度' },
        ],
      },
      {
        key: 'darts',
        label: '每局镖数',
        default: '3',
        choices: [
          { value: '3', label: '3 镖', note: '快速一局' },
          { value: '5', label: '5 镖', note: '完整一局' },
        ],
      },
    ],
    toGameConfig: (a) => ({ difficulty: a.difficulty, darts: Number(a.darts) }),
  },
  {
    id: 'casual-flip',
    runtime: 'casual-flip.js',
    name: '翻转瓶',
    badge: '翻转内核',
    kernel: 'kernel-flip',
    summary: '看准摆动指针抛起玻璃瓶，让瓶身翻个跟头稳稳立住。经典十翻与无尽三条命两种模式，轻松 / 标准 / 硬核三档手感。',
    features: ['摆针时机判定 · 完美 / 不错 / 还行三档', '经典十翻挑战 · 无尽三条命模式', '轻松 / 标准 / 硬核三档手感 · 最佳分与新纪录'],
    defName: '翻转瓶',
    defTagline: '掐准时机 · 一翻立稳',
    defDescription: '看准摆动指针抛起玻璃瓶，让它翻个跟头稳稳立在台面上。经典十翻或无尽三条命，三档难度可选。',
    glyph: '瓶',
    toneA: '#e0f2fe',
    toneB: '#0369a1',
    options: [
      {
        key: 'mode',
        label: '模式',
        default: 'classic',
        choices: [
          { value: 'classic', label: '经典十翻', note: '连翻 10 次，成功次数越多得分越高' },
          { value: 'endless', label: '无尽挑战', note: '三条命，失手三次结束' },
        ],
      },
      {
        key: 'difficulty',
        label: '难度',
        default: 'normal',
        choices: [
          { value: 'easy', label: '轻松', note: '指针慢 · 判定宽容' },
          { value: 'normal', label: '标准', note: '均衡手感' },
          { value: 'hard', label: '硬核', note: '指针快 · 判定严格' },
        ],
      },
    ],
    toGameConfig: (a) => ({ mode: a.mode, difficulty: a.difficulty }),
  },
  {
    id: 'casual-skip',
    runtime: 'casual-skip.js',
    name: '打水漂',
    badge: '水漂内核',
    kernel: 'kernel-skip',
    summary: '看准摆动指针抛出石子，在石子触水的瞬间再次点按让它继续连跳。三档抛力与两种玩法，越跳越远，连击越高。',
    features: ['抛石时机 + 触水连跳双重判定', '轻抛 / 标准 / 重抛三档抛力各有取舍', '计石挑战（3 块）或限时 45 秒 · 距离与连跳统计'],
    defName: '打水漂',
    defTagline: '贴着水面 · 一跳再跳',
    defDescription: '看准摆动指针抛出石子，在石子触水的瞬间再次点按让它继续连跳。三档抛力与两种玩法，越跳越远，连击越高。',
    glyph: '漂',
    toneA: '#ccfbf1',
    toneB: '#0f766e',
    options: [
      {
        key: 'power',
        label: '抛力',
        default: 'normal',
        choices: [
          { value: 'light', label: '轻抛', note: '弧线短 · 得分加成 1.15 倍' },
          { value: 'normal', label: '标准', note: '均衡手感' },
          { value: 'heavy', label: '重抛', note: '飞得更远 · 得分 0.9 倍' },
        ],
      },
      {
        key: 'mode',
        label: '模式',
        default: 'stones',
        choices: [
          { value: 'stones', label: '计石挑战', note: '3 块石子，耗尽结束' },
          { value: 'timed', label: '限时 45 秒', note: '石子沉底自动补一块' },
        ],
      },
    ],
    toGameConfig: (a) => ({ power: a.power, mode: a.mode }),
  },
  {
    id: 'sim-fishing',
    runtime: 'sim-fishing.js',
    name: '静水垂钓',
    badge: '垂钓内核',
    kernel: 'kernel-fishing',
    summary: '挑选水域与鱼竿，看准指针抛竿，在浮漂下沉的瞬间提竿，再按住收线、松开泄力，用张力节奏钓起 12 种淡水鱼。',
    features: ['三片水域 · 竹竿 / 碳素竿两种手感', '抛竿时机 · 提竿窗口 · 收线张力三重操作', '12 种淡水鱼图鉴 · 8 竿一局 · 重量与得分记录'],
    defName: '静水垂钓',
    defTagline: '抛竿 · 提竿 · 收线',
    defDescription: '选一片水域、带上鱼竿，看准指针抛竿，在浮漂下沉的瞬间提竿，再按住收线、松开泄力，钓起 12 种淡水鱼。',
    glyph: '钓',
    toneA: '#dbeafe',
    toneB: '#1d4ed8',
    options: [
      {
        key: 'water',
        label: '水域',
        default: 'lake',
        choices: [
          { value: 'pond', label: '池塘', note: '鱼讯稳 · 节奏从容' },
          { value: 'lake', label: '湖泊', note: '等待略长 · 稀有度更高' },
          { value: 'river', label: '溪流', note: '咬钩更快 · 鱼儿更凶' },
        ],
      },
      {
        key: 'rod',
        label: '鱼竿',
        default: 'carbon',
        choices: [
          { value: 'bamboo', label: '竹竿', note: '张力增长更快 · 考验松手' },
          { value: 'carbon', label: '碳素竿', note: '咬钩窗口更宽 · 稀有加成' },
        ],
      },
    ],
    toGameConfig: (a) => ({ water: a.water, rod: a.rod }),
  },
  {
    id: 'rhythm-piano',
    runtime: 'rhythm-piano.js',
    name: '节拍琴键',
    badge: '节拍内核',
    kernel: 'kernel-keys',
    summary: '四轨音符随节拍下落，落到判定线时敲下 A S D F 或方向键，三首原创五声音阶曲目、三档速度，连击越高倍率越高。',
    features: ['四轨下落音符 · 完美 / 不错 / 还行 / 漏拍判定', 'A S D F · 方向键 · 点按轨道三种输入', '三首原创五声音阶曲目 · 三档速度 · 连击倍率与最佳分'],
    defName: '节拍琴键',
    defTagline: '踩准节拍 · 敲响琴键',
    defDescription: '四轨音符随节拍下落，在判定线处敲下 A S D F 或方向键得分。三首原创五声音阶曲目与三档速度，连击越高倍率越高。',
    glyph: '键',
    toneA: '#ede9fe',
    toneB: '#4f46e5',
    options: [
      {
        key: 'track',
        label: '练习曲',
        default: 'starlight',
        choices: [
          { value: 'dawn', label: '晨光', note: 'BPM 92 · 舒缓 46 音符' },
          { value: 'starlight', label: '星夜', note: 'BPM 104 · 流动 54 音符' },
          { value: 'breeze', label: '清风', note: 'BPM 118 · 明快 62 音符' },
        ],
      },
      {
        key: 'speed',
        label: '速度',
        default: 'normal',
        choices: [
          { value: 'slow', label: '慢速', note: '流速放缓 · 更从容' },
          { value: 'normal', label: '标准', note: '原速体验' },
          { value: 'fast', label: '快速', note: '流速加快 · 更紧凑' },
        ],
      },
    ],
    toGameConfig: (a) => ({ track: a.track, speed: a.speed }),
  },
  {
    id: 'grid-color',
    runtime: 'color.js',
    name: '数字填色',
    badge: '填色内核',
    kernel: 'kernel-color',
    summary: '选一种颜色，点一下写着相同数字的连通格子，整块一起填满。小花、小猫、帆船三张原创像素图和两套五色色板，填对得分，填错扣分。',
    features: ['三张原创 10×10 像素图 · 清新 / 暖阳两套色板', '同号连通区域一次填满 · 选中色高亮全部可填格', '计时与失误统计 · 每组 10 分、填错扣 4 分 · 最佳得分'],
    defName: '数字填色',
    defTagline: '选色点格 · 点亮像素小画',
    defDescription: '选一种颜色，点一下写着相同数字的连通格子，整块一起填满。三张原创像素图与两套色板，填对得分，填错扣分。',
    glyph: '色',
    toneA: '#e0f2fe',
    toneB: '#0284c7',
    options: [
      {
        key: 'pattern',
        label: '图案',
        default: 'flower',
        choices: [
          { value: 'flower', label: '小花', note: '五瓣花朵 · 柔和对称' },
          { value: 'cat', label: '小猫', note: '歪头小猫 · 圆脸胡须' },
          { value: 'sailboat', label: '帆船', note: '海面帆船 · 三角风帆' },
        ],
      },
      {
        key: 'palette',
        label: '色板',
        default: 'fresh',
        choices: [
          { value: 'fresh', label: '清新', note: '冰蓝 · 嫩绿 · 淡黄' },
          { value: 'warm', label: '暖阳', note: '橘粉 · 暖黄 · 砖红' },
        ],
      },
    ],
    toGameConfig: (a) => ({ pattern: a.pattern, palette: a.palette }),
  },
  {
    id: 'gadget-scratch',
    runtime: 'scratch.js',
    name: '涂抹修复',
    badge: '涂抹内核',
    kernel: 'kernel-scratch',
    summary: '按住屏幕来回涂抹，擦开盖在画面上的雾气，擦开八成以上就修复完成。星空小屋、海边灯塔、花园秋千三幅原创程序绘制小景，记录最快用时。',
    features: ['三幅原创程序绘制场景 · 每幅都是手写几何图形', '按住拖动连续擦除 · 24×32 遮罩实时统计覆盖率', '擦开 82% 即完成 · 雾层渐隐展示全图 · 最快用时记录'],
    defName: '涂抹修复',
    defTagline: '擦开雾气 · 露出小景',
    defDescription: '按住屏幕来回涂抹，擦开盖在画面上的雾气，擦开八成以上即修复完成。三幅原创小景与最快用时记录。',
    glyph: '涂',
    toneA: '#cffafe',
    toneB: '#0e7490',
    options: [
      {
        key: 'scene',
        label: '场景',
        default: 'starry',
        choices: [
          { value: 'starry', label: '星空小屋', note: '夜色山坡上的暖灯小屋' },
          { value: 'coast', label: '海边灯塔', note: '金色黄昏与旋转光束' },
          { value: 'garden', label: '花园秋千', note: '大树下轻轻摆动的秋千' },
        ],
      },
    ],
    toGameConfig: (a) => ({ scene: a.scene }),
  },
  {
    id: 'gadget-fidget',
    runtime: 'fidget.js',
    name: '捏泡泡',
    badge: '按压内核',
    kernel: 'kernel-fidget',
    summary: '把一整张泡泡格逐一按破：两次点按间隔不超过 0.9 秒就能保持连击，每五连击再加半倍得分，最高三倍。气泡膜、云朵泡、泡沫粒三种材质，大小两张。',
    features: ['三种材质 · 气泡膜 / 云朵泡 / 泡沫粒各有基础分', '5×7 小张 35 颗 · 7×9 大张 63 颗', '0.9 秒连击窗口 · 每 5 连击倍率 +0.5（上限 3 倍）· 最佳得分'],
    defName: '捏泡泡',
    defTagline: '一格格按下去 · 连点叠倍率',
    defDescription: '把一整张泡泡格逐一按破，一秒内连续点按叠连击倍率。三种材质、大小两张，最佳得分等你刷新。',
    glyph: '捏',
    toneA: '#fce7f3',
    toneB: '#be185d',
    options: [
      {
        key: 'material',
        label: '材质',
        default: 'bubble',
        choices: [
          { value: 'bubble', label: '气泡膜', note: '基础 10 分 · 经典圆泡' },
          { value: 'cloud', label: '云朵泡', note: '基础 14 分 · 软乎乎云团' },
          { value: 'foam', label: '泡沫粒', note: '基础 8 分 · 多孔小颗粒' },
        ],
      },
      {
        key: 'size',
        label: '尺寸',
        default: 'small',
        choices: [
          { value: 'small', label: '小张', note: '5×7 · 35 颗' },
          { value: 'large', label: '大张', note: '7×9 · 63 颗' },
        ],
      },
    ],
    toGameConfig: (a) => ({ material: a.material, size: a.size }),
  },
  {
    id: 'sim-organize',
    runtime: 'organize.js',
    name: '收纳整理',
    badge: '整理内核',
    kernel: 'kernel-organize',
    summary: '书桌、厨房、衣柜三个场景：先点一件物品，再点它该去的收纳格。放对 +100 分并累积连击，放错 -20 分又 -3 秒，限时内把台面收干净。',
    features: ['三个原创场景 · 每个场景三类收纳格、十二件物品', '标准 60 秒（9 件）· 挑战 45 秒（12 件）', '每 3 连击加分 · 放错扣分并扣 3 秒 · 最佳得分与新纪录'],
    defName: '收纳整理',
    defTagline: '选中物品 · 放进对应收纳格',
    defDescription: '先点一件物品，再点它该去的收纳格。书桌、厨房、衣柜三个场景，放对连击加分，放错扣分又扣时间。',
    glyph: '收',
    toneA: '#fef3c7',
    toneB: '#b45309',
    options: [
      {
        key: 'scene',
        label: '场景',
        default: 'desk',
        choices: [
          { value: 'desk', label: '书桌', note: '书写 / 本册 / 工具' },
          { value: 'kitchen', label: '厨房', note: '餐具 / 食材 / 清洁' },
          { value: 'wardrobe', label: '衣柜', note: '上衣 / 下装 / 配饰' },
        ],
      },
      {
        key: 'difficulty',
        label: '难度',
        default: 'casual',
        choices: [
          { value: 'casual', label: '标准 60 秒', note: '每类 3 件 · 共 9 件' },
          { value: 'challenge', label: '挑战 45 秒', note: '每类 4 件 · 共 12 件' },
        ],
      },
    ],
    toGameConfig: (a) => ({ scene: a.scene, difficulty: a.difficulty }),
  },
];

export interface UpcomingSpec {
  name: string;
  badge: string;
  note: string;
}

/** Roadmap templates (see docs/04-游戏品类与适配总表.md). Shown as disabled cards. */
export const UPCOMING: readonly UpcomingSpec[] = [];

export function templateById(id: TemplateId): TemplateSpec {
  const found = TEMPLATES.find((t) => t.id === id);
  if (!found) throw new Error(`Unknown template: ${id}`);
  return found;
}