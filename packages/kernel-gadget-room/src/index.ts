import {
  addItem,
  createBag,
  hasFlag,
  hasItem,
  removeItem,
  selectItem,
  setFlag,
  type BagState,
} from '@games/interact';

export type RoomThemeId = 'manor' | 'greenhouse' | 'station';
export type RoomChapterOpt = 'one' | 'two' | 'three';
export type RoomChapter = 1 | 2 | 3;
export type HotspotKind = 'pickup' | 'clue' | 'use' | 'door';

export interface RoomItemDef {
  id: string;
  name: string;
  glyph: string;
}

export interface RoomHotspotDef {
  id: string;
  label: string;
  glyph: string;
  /** Center of the hotspot in percent of the scene stage (0–100). */
  x: number;
  y: number;
  kind: HotspotKind;
  requiresFlag?: string;
  requiresItem?: string;
  consumeItem?: boolean;
  gives?: string;
  setsFlag?: string;
  text: string;
  lockedText?: string;
}

export interface RoomRecipe {
  a: string;
  b: string;
  result: string;
  flag?: string;
  text: string;
}

export interface RoomDef {
  id: string;
  theme: RoomThemeId;
  chapter: RoomChapter;
  name: string;
  subtitle: string;
  story: string;
  items: readonly RoomItemDef[];
  hotspots: readonly RoomHotspotDef[];
  recipes?: readonly RoomRecipe[];
}

export interface ThemeDef {
  id: RoomThemeId;
  name: string;
  glyph: string;
  subtitle: string;
  chapters: readonly string[];
}

export const GADGET_ROOM_THEMES: Record<RoomThemeId, ThemeDef> = {
  manor: {
    id: 'manor',
    name: '暮钟老宅',
    glyph: '宅',
    subtitle: '暖木书房 · 钟声与旧信',
    chapters: ['书房晨光', '餐厅晚宴', '阁楼星图'],
  },
  greenhouse: {
    id: 'greenhouse',
    name: '琉璃花房',
    glyph: '花',
    subtitle: '晨雾藤蔓 · 花露与暗渠',
    chapters: ['晨露花圃', '苗圃暗渠', '星空穹顶'],
  },
  station: {
    id: 'station',
    name: '星港舱室',
    glyph: '舱',
    subtitle: '冷蓝舷窗 · 芯片与星轨',
    chapters: ['休眠舱', '观测甲板', '舰桥核心'],
  },
};

export const GADGET_ROOMS: readonly RoomDef[] = [
  // ───────────────────────── 暮钟老宅 ─────────────────────────
  {
    id: 'manor-study',
    theme: 'manor',
    chapter: 1,
    name: '书房晨光',
    subtitle: '第一间 · 钟匣与铜锁',
    story: '你在老宅书房醒来，门外传来低沉的钟摆声。房门被铜锁扣住了，先看看四周有什么线索。',
    items: [
      { id: 'brass-key', name: '铜钥匙', glyph: '钥' },
      { id: 'diary-page', name: '缺页日记', glyph: '页' },
      { id: 'clock-token', name: '钟匣徽记', glyph: '徽' },
    ],
    hotspots: [
      {
        id: 'painting',
        label: '挂画',
        glyph: '画',
        x: 24,
        y: 30,
        kind: 'pickup',
        gives: 'brass-key',
        text: '你掀起挂画，画框后粘着一枚铜钥匙，钥匙柄上刻着一圈细小的钟纹。',
      },
      {
        id: 'drawer',
        label: '书桌抽屉',
        glyph: '屉',
        x: 55,
        y: 65,
        kind: 'use',
        requiresItem: 'brass-key',
        consumeItem: true,
        gives: 'diary-page',
        setsFlag: 'clock-clue',
        text: '铜钥匙拧开抽屉：半页日记上写着「当落地钟指到三点一刻，钟匣会自己打开」。',
        lockedText: '抽屉上了锁，锁孔很小，需要一件细长的铜制钥匙。',
      },
      {
        id: 'clock',
        label: '落地钟',
        glyph: '钟',
        x: 80,
        y: 36,
        kind: 'clue',
        requiresFlag: 'clock-clue',
        gives: 'clock-token',
        setsFlag: 'clock-open',
        text: '你把指针拨到三点一刻，钟匣「咔」地弹开，一枚钟匣徽记落在掌心。',
        lockedText: '钟摆一动不动，似乎要先弄清楚它停在了几点。',
      },
      {
        id: 'door',
        label: '书房门',
        glyph: '门',
        x: 50,
        y: 88,
        kind: 'door',
        requiresItem: 'clock-token',
        requiresFlag: 'clock-open',
        consumeItem: true,
        text: '钟匣徽记嵌入锁孔，房门缓缓打开，清晨的光从走廊尽头漫了进来。',
        lockedText: '门上的铜锁纹丝不动，锁芯里有一个像钟匣徽记的凹槽。',
      },
    ],
  },
  {
    id: 'manor-dining',
    theme: 'manor',
    chapter: 2,
    name: '餐厅晚宴',
    subtitle: '第二间 · 拼合乐谱',
    story: '长长的餐桌已经摆好，烛火却纹丝不动。传菜门上挂着一只铜铃，旁边立着一架旧钢琴。',
    items: [
      { id: 'score-a', name: '乐谱·上', glyph: '谱' },
      { id: 'score-b', name: '乐谱·下', glyph: '谱' },
      { id: 'full-score', name: '完整乐谱', glyph: '曲' },
      { id: 'dining-key', name: '银餐钥', glyph: '钥' },
    ],
    hotspots: [
      {
        id: 'vase',
        label: '餐桌花瓶',
        glyph: '瓶',
        x: 52,
        y: 56,
        kind: 'pickup',
        gives: 'score-a',
        text: '花瓶里没有花，只有卷成细筒的半页乐谱，边上标着一个小小的「上」字。',
      },
      {
        id: 'piano',
        label: '立式钢琴',
        glyph: '琴',
        x: 20,
        y: 44,
        kind: 'pickup',
        gives: 'score-b',
        text: '琴凳夹层里滑出另外半页乐谱，标着「下」字，两页边缘都是锯齿状的撕痕。',
      },
      {
        id: 'bell-panel',
        label: '铜铃机关',
        glyph: '铃',
        x: 80,
        y: 36,
        kind: 'use',
        requiresItem: 'full-score',
        consumeItem: false,
        gives: 'dining-key',
        setsFlag: 'bell-rung',
        text: '你照乐谱的节拍轻敲铜铃三下，墙板弹开，里面躺着一把银餐钥。',
        lockedText: '铜铃下刻着三个音阶标记，得先知道正确的曲调才行。',
      },
      {
        id: 'service-door',
        label: '传菜门',
        glyph: '门',
        x: 50,
        y: 88,
        kind: 'door',
        requiresItem: 'dining-key',
        consumeItem: true,
        text: '银餐钥转动半圈，传菜门应声而开，灯火通明的廊道就在眼前。',
        lockedText: '传菜门被一把银色小锁扣着，锁孔像餐叉的齿口。',
      },
    ],
    recipes: [
      {
        a: 'score-a',
        b: 'score-b',
        result: 'full-score',
        flag: 'score-restored',
        text: '两页乐谱拼成一首圆舞曲，背面写着一行小字：「按 3-1-2 敲响铜铃」。',
      },
    ],
  },
  {
    id: 'manor-attic',
    theme: 'manor',
    chapter: 3,
    name: '阁楼星图',
    subtitle: '第三间 · 镜片与罗盘',
    story: '阁楼里堆满旧箱子，天窗透下一束星光。梯门上了锁，一张落满灰的星图台指向屋顶。',
    items: [
      { id: 'lens', name: '放大镜片', glyph: '镜' },
      { id: 'compass-body', name: '罗盘壳', glyph: '盘' },
      { id: 'star-compass', name: '星图罗盘', glyph: '罗' },
      { id: 'attic-key', name: '梯锁钥匙', glyph: '钥' },
    ],
    hotspots: [
      {
        id: 'trunk',
        label: '旧皮箱',
        glyph: '箱',
        x: 24,
        y: 70,
        kind: 'pickup',
        gives: 'lens',
        text: '皮箱里只有一块擦得发亮的放大镜片，镜片边缘刻着星芒纹。',
      },
      {
        id: 'shelf',
        label: '木架',
        glyph: '架',
        x: 78,
        y: 42,
        kind: 'pickup',
        gives: 'compass-body',
        text: '木架顶层放着一个没有镜片的铜罗盘壳，指针还在轻轻打转。',
      },
      {
        id: 'skylight-crank',
        label: '天窗摇柄',
        glyph: '柄',
        x: 50,
        y: 24,
        kind: 'use',
        requiresItem: 'star-compass',
        requiresFlag: 'compass-ready',
        consumeItem: false,
        gives: 'attic-key',
        setsFlag: 'skylight-open',
        text: '星图罗盘的指针滑入摇柄凹槽，天窗「吱呀」一声打开，掉下一把梯锁钥匙。',
        lockedText: '摇柄中央有一个圆形凹槽，还缺一件能指向星位的器物。',
      },
      {
        id: 'ladder-hatch',
        label: '天窗梯门',
        glyph: '门',
        x: 50,
        y: 86,
        kind: 'door',
        requiresItem: 'attic-key',
        consumeItem: true,
        text: '梯锁打开，你沿着木梯爬上天窗，星图在头顶铺成一条回家的路。',
        lockedText: '梯门被一把小锁固定住，锁孔是星芒形的。',
      },
    ],
    recipes: [
      {
        a: 'lens',
        b: 'compass-body',
        result: 'star-compass',
        flag: 'compass-ready',
        text: '镜片严丝合缝地嵌进罗盘壳，星针立刻稳稳指向天窗。',
      },
    ],
  },

  // ───────────────────────── 琉璃花房 ─────────────────────────
  {
    id: 'green-fog',
    theme: 'greenhouse',
    chapter: 1,
    name: '晨露花圃',
    subtitle: '第一间 · 剪藤取露',
    story: '薄雾漫过玻璃花房，出口被缠门藤蔓封住。育苗台上还留着园丁的工具，花苞却渴得发蔫。',
    items: [
      { id: 'garden-shears', name: '修枝剪', glyph: '剪' },
      { id: 'dew-vial', name: '晨露瓶', glyph: '露' },
      { id: 'amber-pollen', name: '琥珀花粉', glyph: '粉' },
    ],
    hotspots: [
      {
        id: 'tool-wall',
        label: '工具墙',
        glyph: '剪',
        x: 20,
        y: 36,
        kind: 'pickup',
        gives: 'garden-shears',
        text: '工具墙上挂着一把修枝剪，刃口还带着新鲜的青草汁。',
      },
      {
        id: 'thorn-vine',
        label: '缠门藤蔓',
        glyph: '藤',
        x: 78,
        y: 54,
        kind: 'use',
        requiresItem: 'garden-shears',
        consumeItem: false,
        gives: 'dew-vial',
        setsFlag: 'vine-cut',
        text: '你剪开缠门藤蔓，一只装满晨露的玻璃瓶从叶心里滚了出来。',
        lockedText: '藤蔓又粗又韧，徒手可扯不开，需要一把锋利的剪刀。',
      },
      {
        id: 'parched-bud',
        label: '焦渴花苞',
        glyph: '苞',
        x: 36,
        y: 68,
        kind: 'use',
        requiresItem: 'dew-vial',
        consumeItem: true,
        gives: 'amber-pollen',
        setsFlag: 'bud-bloomed',
        text: '晨露一浇，花苞舒展开来，撒下一撮发着微光的琥珀花粉。',
        lockedText: '花苞干得发脆，也许给它一点水就能重新绽开。',
      },
      {
        id: 'glass-door',
        label: '玻璃门',
        glyph: '门',
        x: 50,
        y: 88,
        kind: 'door',
        requiresItem: 'amber-pollen',
        requiresFlag: 'bud-bloomed',
        consumeItem: true,
        text: '琥珀花粉落在门锁的青苔上，青苔舒展开来，玻璃门缓缓滑开。',
        lockedText: '门轴的苔藓紧紧咬住了门框，似乎只对某种花粉有反应。',
      },
    ],
  },
  {
    id: 'green-arcade',
    theme: 'greenhouse',
    chapter: 2,
    name: '苗圃暗渠',
    subtitle: '第二间 · 陶牌与水车',
    story: '花房下层传来滴水声。暗渠的水位打乱了闸轮，拱形花门的机关也卡住了。',
    items: [
      { id: 'tile-a', name: '陶片·左', glyph: '陶' },
      { id: 'tile-b', name: '陶片·右', glyph: '陶' },
      { id: 'glyph-tile', name: '水纹陶牌', glyph: '牌' },
      { id: 'bronze-valve', name: '青铜阀柄', glyph: '阀' },
    ],
    hotspots: [
      {
        id: 'bench',
        label: '长椅缝隙',
        glyph: '椅',
        x: 24,
        y: 68,
        kind: 'pickup',
        gives: 'tile-a',
        text: '长椅缝隙里卡着半块陶片，断口整齐，刻着半圈水波纹。',
      },
      {
        id: 'pond',
        label: '水池石沿',
        glyph: '池',
        x: 72,
        y: 72,
        kind: 'pickup',
        gives: 'tile-b',
        text: '浅水池的石沿下压着另一半陶片，水纹刚好能与刚才那半拼上。',
      },
      {
        id: 'pump',
        label: '水泵暗格',
        glyph: '泵',
        x: 56,
        y: 38,
        kind: 'use',
        requiresItem: 'glyph-tile',
        consumeItem: false,
        gives: 'bronze-valve',
        setsFlag: 'pump-open',
        text: '水纹陶牌嵌入水泵的圆形凹槽，暗格弹开，里面是一只青铜阀柄。',
        lockedText: '水泵上有一个圆形的陶牌凹槽，缺了它机关打不开。',
      },
      {
        id: 'water-wheel',
        label: '水车闸轮',
        glyph: '轮',
        x: 20,
        y: 42,
        kind: 'use',
        requiresItem: 'bronze-valve',
        requiresFlag: 'pump-open',
        consumeItem: true,
        setsFlag: 'water-flow',
        text: '青铜阀柄套上闸轮，你用力一转，水车缓缓转动，暗渠的水位降了下去。',
        lockedText: '闸轮的方轴光秃秃的，缺少一只可以借力的阀柄。',
      },
      {
        id: 'arch-gate',
        label: '拱形花门',
        glyph: '门',
        x: 50,
        y: 88,
        kind: 'door',
        requiresFlag: 'water-flow',
        text: '水退之后，拱门下的石锁自动弹开，一条铺满鹅卵石的小径通向花房深处。',
        lockedText: '拱门下的石锁被水压顶得死死的，得先把暗渠的水位降下来。',
      },
    ],
    recipes: [
      {
        a: 'tile-a',
        b: 'tile-b',
        result: 'glyph-tile',
        flag: 'tile-joined',
        text: '两片陶片严丝合缝地拼成一枚水纹陶牌，边缘还带着温热。',
      },
    ],
  },
  {
    id: 'green-dome',
    theme: 'greenhouse',
    chapter: 3,
    name: '星空穹顶',
    subtitle: '第三间 · 月华星象',
    story: '穹顶花房中央悬着一座星象仪，升降梯停在半空。种子柜、花床和露水盆都在等待某种回应。',
    items: [
      { id: 'blue-seed', name: '蓝铃种子', glyph: '种' },
      { id: 'moon-petal', name: '月光花瓣', glyph: '瓣' },
      { id: 'glass-dropper', name: '玻璃滴管', glyph: '滴' },
      { id: 'moon-essence', name: '月华露', glyph: '月' },
      { id: 'lift-key', name: '升降梯钥', glyph: '钥' },
    ],
    hotspots: [
      {
        id: 'seed-cabinet',
        label: '种子柜',
        glyph: '柜',
        x: 22,
        y: 38,
        kind: 'pickup',
        gives: 'blue-seed',
        text: '种子柜最上层放着一粒泛着蓝光的种子，标签上写着「月下即开」。',
      },
      {
        id: 'flower-bed',
        label: '月光花床',
        glyph: '床',
        x: 34,
        y: 70,
        kind: 'use',
        requiresItem: 'blue-seed',
        consumeItem: true,
        gives: 'moon-petal',
        setsFlag: 'moon-bloom',
        text: '蓝铃种子一落土就抽出嫩芽，转瞬开出一朵白花，花瓣像盛着一小片月光。',
        lockedText: '花床的土还是新的，似乎专门留给某种会发蓝光的种子。',
      },
      {
        id: 'dew-basin',
        label: '露水盆',
        glyph: '滴',
        x: 72,
        y: 66,
        kind: 'pickup',
        gives: 'glass-dropper',
        text: '露水盆边搁着一支干净的玻璃滴管，管壁刻着细小的刻度。',
      },
      {
        id: 'orrery',
        label: '星象仪',
        glyph: '仪',
        x: 54,
        y: 26,
        kind: 'use',
        requiresItem: 'moon-essence',
        consumeItem: true,
        gives: 'lift-key',
        setsFlag: 'stars-aligned',
        text: '月华露滴入星象仪，齿轮咬合着转到正确的星位，一枚升降梯钥落在托盘上。',
        lockedText: '星象仪的琉璃槽空着，缺一种能映出星光的液体。',
      },
      {
        id: 'lift-gate',
        label: '升降梯门',
        glyph: '门',
        x: 50,
        y: 88,
        kind: 'door',
        requiresItem: 'lift-key',
        consumeItem: true,
        text: '钥匙转动，升降梯的铁栅门打开，轿厢载着你缓缓升向穹顶。',
        lockedText: '升降梯的铁栅门锁着，钥匙孔是星芒形的。',
      },
    ],
    recipes: [
      {
        a: 'moon-petal',
        b: 'glass-dropper',
        result: 'moon-essence',
        flag: 'essence-ready',
        text: '滴管轻轻一压，月光花瓣化作一管银蓝色的月华露，在管中缓缓流动。',
      },
    ],
  },

  // ───────────────────────── 星港舱室 ─────────────────────────
  {
    id: 'station-cryo',
    theme: 'station',
    chapter: 1,
    name: '休眠舱',
    subtitle: '第一间 · 复电解锁',
    story: '休眠舱的警示灯一闪一闪，你被舱门锁在里面。装备柜、保险闸和控制台都还在待机。',
    items: [
      { id: 'power-cell', name: '能量电池', glyph: '电' },
      { id: 'keycard', name: '磁条门卡', glyph: '卡' },
    ],
    hotspots: [
      {
        id: 'helmet-locker',
        label: '装备柜',
        glyph: '盔',
        x: 22,
        y: 40,
        kind: 'pickup',
        gives: 'power-cell',
        text: '装备柜里放着一枚充满的能量电池，指示灯正发着稳定的蓝光。',
      },
      {
        id: 'fuse-box',
        label: '保险闸',
        glyph: '闸',
        x: 72,
        y: 44,
        kind: 'use',
        requiresItem: 'power-cell',
        consumeItem: true,
        gives: 'keycard',
        setsFlag: 'power-on',
        text: '能量电池滑入卡槽，舱室灯光重新亮起，保险闸吐出一张磁条门卡。',
        lockedText: '保险闸的电池槽空着，整间舱室都处在断电状态。',
      },
      {
        id: 'console',
        label: '控制台',
        glyph: '屏',
        x: 58,
        y: 62,
        kind: 'clue',
        requiresFlag: 'power-on',
        setsFlag: 'course-ok',
        text: '你在控制台输入返航航线，屏幕弹出绿字：「航线确认，气密门已解锁」。',
        lockedText: '控制台一片漆黑，得先让舱室恢复供电。',
      },
      {
        id: 'blast-door',
        label: '气密门',
        glyph: '门',
        x: 50,
        y: 88,
        kind: 'door',
        requiresItem: 'keycard',
        requiresFlag: 'course-ok',
        consumeItem: true,
        text: '刷下门卡，气密门「嘶」地滑开，走廊顶灯次第亮起。',
        lockedText: '气密门的读卡器亮着红灯，还得先在控制台确认航线。',
      },
    ],
  },
  {
    id: 'station-deck',
    theme: 'station',
    chapter: 2,
    name: '观测甲板',
    subtitle: '第二间 · 修复目镜',
    story: '舷窗外是缓慢转动的星环。观测望远镜的目镜裂了，星图终端正在等待校准。',
    items: [
      { id: 'cracked-lens', name: '裂纹目镜', glyph: '镜' },
      { id: 'seal-ring', name: '密封环', glyph: '环' },
      { id: 'star-scope', name: '星图目镜', glyph: '镜' },
      { id: 'orbit-key', name: '轨道钥匙', glyph: '钥' },
    ],
    hotspots: [
      {
        id: 'telescope',
        label: '观测望远镜',
        glyph: '望',
        x: 24,
        y: 46,
        kind: 'pickup',
        gives: 'cracked-lens',
        text: '望远镜的目镜裂了一条细缝，你把它轻轻旋下来，镜片边缘还留着一圈金属卡环。',
      },
      {
        id: 'gasket-bin',
        label: '零件箱',
        glyph: '箱',
        x: 74,
        y: 68,
        kind: 'pickup',
        gives: 'seal-ring',
        text: '零件箱最上面躺着一只规整的密封环，大小刚好能卡住望远镜目镜。',
      },
      {
        id: 'star-terminal',
        label: '星图终端',
        glyph: '屏',
        x: 58,
        y: 34,
        kind: 'use',
        requiresItem: 'star-scope',
        requiresFlag: 'scope-fixed',
        consumeItem: false,
        gives: 'orbit-key',
        setsFlag: 'orbit-plotted',
        text: '星图目镜接上终端，隐藏星轨清晰浮现；舱壁暗格「啪」地弹出一把轨道钥匙。',
        lockedText: '终端的目镜接口是空的，得先修好一台能看清星轨的目镜。',
      },
      {
        id: 'airlock-entry',
        label: '观景舷门',
        glyph: '门',
        x: 50,
        y: 88,
        kind: 'door',
        requiresItem: 'orbit-key',
        consumeItem: true,
        text: '轨道钥匙插入舷门锁芯，门后是一道通往舰桥的升降梯。',
        lockedText: '舷门的锁芯泛着银光，似乎配一把轨道形状的钥匙。',
      },
    ],
    recipes: [
      {
        a: 'cracked-lens',
        b: 'seal-ring',
        result: 'star-scope',
        flag: 'scope-fixed',
        text: '密封环稳稳卡紧裂纹镜片，原本模糊的视野一下变得清晰锐利。',
      },
    ],
  },
  {
    id: 'station-bridge',
    theme: 'station',
    chapter: 3,
    name: '舰桥核心',
    subtitle: '第三间 · 三重授权',
    story: '舰桥核心闪烁着过载警告，逃生舱就在前方。启动它需要把两枚授权片合成一把舰长密钥。',
    items: [
      { id: 'auth-a', name: '授权片·甲', glyph: '片' },
      { id: 'auth-b', name: '授权片·乙', glyph: '片' },
      { id: 'captain-key', name: '舰长密钥', glyph: '钥' },
      { id: 'pilot-chip', name: '领航芯片', glyph: '芯' },
      { id: 'pod-key', name: '逃生舱钥', glyph: '钥' },
    ],
    hotspots: [
      {
        id: 'captain-drawer',
        label: '舰长抽屉',
        glyph: '屉',
        x: 22,
        y: 62,
        kind: 'pickup',
        gives: 'auth-a',
        text: '抽屉里静静躺着半枚金属授权片，上面刻着「甲」字。',
      },
      {
        id: 'engineer-vent',
        label: '通风口栅格',
        glyph: '栅',
        x: 76,
        y: 34,
        kind: 'pickup',
        gives: 'auth-b',
        text: '你掀开松动的通风口栅格，另一半授权片正卡在叶片之间，刻着「乙」字。',
      },
      {
        id: 'core-terminal',
        label: '核心终端',
        glyph: '屏',
        x: 56,
        y: 34,
        kind: 'use',
        requiresItem: 'captain-key',
        requiresFlag: 'auth-merged',
        consumeItem: false,
        gives: 'pilot-chip',
        setsFlag: 'core-ready',
        text: '舰长密钥解开核心锁，终端亮起一行字：「请插入领航芯片」。',
        lockedText: '核心终端的密钥槽需要完整的舰长密钥。',
      },
      {
        id: 'pilot-slot',
        label: '领航插槽',
        glyph: '槽',
        x: 20,
        y: 34,
        kind: 'use',
        requiresItem: 'pilot-chip',
        requiresFlag: 'core-ready',
        consumeItem: true,
        gives: 'pod-key',
        setsFlag: 'pod-ready',
        text: '领航芯片滑入插槽，逃生舱的指示灯转为绿色，出舱口弹出一把逃生舱钥。',
        lockedText: '插槽空着，旁边的小字写着「需领航芯片」。',
      },
      {
        id: 'pod-hatch',
        label: '逃生舱门',
        glyph: '门',
        x: 50,
        y: 88,
        kind: 'door',
        requiresItem: 'pod-key',
        requiresFlag: 'pod-ready',
        consumeItem: true,
        text: '逃生舱门打开，你扣好安全带。倒计时结束，星港在舷窗外缓缓远去。',
        lockedText: '逃生舱门处于锁定状态，需要等领航插槽授权完成。',
      },
    ],
    recipes: [
      {
        a: 'auth-a',
        b: 'auth-b',
        result: 'captain-key',
        flag: 'auth-merged',
        text: '两枚授权片「咔」地合拢，拼成一把完整的舰长密钥，指示灯亮起青色。',
      },
    ],
  },
];

export function gadgetRoomDef(theme: RoomThemeId, chapter: RoomChapter): RoomDef {
  const found = GADGET_ROOMS.find((r) => r.theme === theme && r.chapter === chapter);
  if (!found) throw new Error(`unknown gadget-room: ${theme}/${chapter}`);
  return found;
}

export function gadgetRoomItem(room: RoomDef, itemId: string): RoomItemDef | undefined {
  return room.items.find((i) => i.id === itemId);
}

export function gadgetHotspot(room: RoomDef, hotspotId: string): RoomHotspotDef | undefined {
  return room.hotspots.find((h) => h.id === hotspotId);
}

export interface ConfigGadgetRoom {
  theme?: RoomThemeId;
  chapter?: RoomChapterOpt;
}

export interface ResolvedGadgetRoomConfig {
  theme: RoomThemeId;
  chapter: RoomChapter;
}

export interface StateGadgetRoom {
  cfg: ResolvedGadgetRoomConfig;
  theme: RoomThemeId;
  chapter: RoomChapter;
  roomId: string;
  screen: 'exploring' | 'chapter-clear' | 'done';
  bag: BagState;
  done: string[];
  score: number;
  mistakes: number;
  roomMistakes: number;
  hintsUsed: number;
  roomHints: number;
  escaped: number;
  chaptersInRun: number;
  lastText: string;
  log: string[];
  lastGain: number;
}

export type ActionGadgetRoom =
  | { type: 'click'; hotspotId: string }
  | { type: 'bag'; itemId: string }
  | { type: 'hint' }
  | { type: 'advance' };

export type EventGadgetRoom =
  | { type: 'collect'; item: RoomItemDef; hotspotId: string; text: string }
  | { type: 'clue'; hotspotId: string; text: string; flag?: string; item?: RoomItemDef }
  | { type: 'use'; item?: RoomItemDef; hotspotId: string; text: string; gained?: RoomItemDef }
  | { type: 'combine'; result: RoomItemDef; text: string }
  | { type: 'escape'; roomName: string; roomScore: number; score: number; hasNext: boolean; chapter: RoomChapter }
  | { type: 'chapter-start'; chapter: RoomChapter; roomId: string; name: string }
  | { type: 'done' }
  | { type: 'select'; itemId: string | null }
  | { type: 'hint'; text: string; hotspotId: string | null }
  | { type: 'invalid'; reason: 'not-exploring' | 'unknown' | 'done' | 'need-item' | 'need-flag' | 'wrong-item' | 'missing-item' | 'no-advance' };

export interface ResultGadgetRoom {
  state: StateGadgetRoom;
  events: EventGadgetRoom[];
}

export function normalizeConfigGadgetRoom(cfg: ConfigGadgetRoom = {}): ResolvedGadgetRoomConfig {
  const theme: RoomThemeId = cfg.theme === 'greenhouse' || cfg.theme === 'station' ? cfg.theme : 'manor';
  const chapter: RoomChapter = cfg.chapter === 'two' ? 2 : cfg.chapter === 'three' ? 3 : 1;
  return { theme, chapter };
}

function maxChaptersFor(theme: RoomThemeId): number {
  return GADGET_ROOM_THEMES[theme].chapters.length;
}

export function createStateGadgetRoom(cfg: ConfigGadgetRoom = {}, _seed = 1): StateGadgetRoom {
  const r = normalizeConfigGadgetRoom(cfg);
  const room = gadgetRoomDef(r.theme, r.chapter);
  return {
    cfg: r,
    theme: r.theme,
    chapter: r.chapter,
    roomId: room.id,
    screen: 'exploring',
    bag: createBag(),
    done: [],
    score: 0,
    mistakes: 0,
    roomMistakes: 0,
    hintsUsed: 0,
    roomHints: 0,
    escaped: 0,
    chaptersInRun: maxChaptersFor(r.theme) - r.chapter + 1,
    lastText: room.story,
    log: [room.story],
    lastGain: 0,
  };
}

function currentRoom(state: StateGadgetRoom): RoomDef {
  return gadgetRoomDef(state.theme, state.chapter);
}

function pushLog(state: StateGadgetRoom, text: string): string[] {
  const log = [...state.log, text];
  return log.slice(-4);
}

function combineResult(room: RoomDef, a: string, b: string): RoomRecipe | undefined {
  return (room.recipes ?? []).find((rc) => (rc.a === a && rc.b === b) || (rc.a === b && rc.b === a));
}

function fail(state: StateGadgetRoom, reason: Extract<EventGadgetRoom, { type: 'invalid' }>['reason'], text?: string): ResultGadgetRoom {
  const lastText = text ?? state.lastText;
  const next: StateGadgetRoom = {
    ...state,
    lastText,
    log: text ? pushLog(state, text) : state.log,
    mistakes: state.mistakes + 1,
    roomMistakes: state.roomMistakes + 1,
  };
  return { state: next, events: [{ type: 'invalid', reason }] };
}

export function dispatchGadgetRoom(state: StateGadgetRoom, action: ActionGadgetRoom): ResultGadgetRoom {
  const room = currentRoom(state);

  if (action.type === 'advance') {
    if (state.screen !== 'chapter-clear') return { state, events: [{ type: 'invalid', reason: 'no-advance' }] };
    if (state.chapter >= 3) {
      return {
        state: { ...state, screen: 'done', lastText: `你逃出了${GADGET_ROOM_THEMES[state.theme].name}的全部 ${state.escaped} 间房间。` },
        events: [{ type: 'done' }],
      };
    }
    const nextChapter = (state.chapter + 1) as RoomChapter;
    const nextRoom = gadgetRoomDef(state.theme, nextChapter);
    const next: StateGadgetRoom = {
      ...state,
      chapter: nextChapter,
      roomId: nextRoom.id,
      screen: 'exploring',
      bag: createBag(),
      done: [],
      roomMistakes: 0,
      roomHints: 0,
      lastGain: 0,
      lastText: nextRoom.story,
      log: pushLog(state, nextRoom.story),
    };
    return { state: next, events: [{ type: 'chapter-start', chapter: nextChapter, roomId: nextRoom.id, name: nextRoom.name }] };
  }

  if (action.type === 'hint') {
    const h = roomHint(state);
    const next: StateGadgetRoom = {
      ...state,
      hintsUsed: state.hintsUsed + 1,
      roomHints: state.roomHints + 1,
      lastText: h.text,
      log: pushLog(state, h.text),
    };
    return { state: next, events: [{ type: 'hint', text: h.text, hotspotId: h.hotspotId }] };
  }

  if (state.screen !== 'exploring') return { state, events: [{ type: 'invalid', reason: 'not-exploring' }] };

  if (action.type === 'bag') {
    if (!hasItem(state.bag, action.itemId)) return { state, events: [{ type: 'invalid', reason: 'missing-item' }] };
    if (state.bag.selected && state.bag.selected !== action.itemId) {
      const recipe = combineResult(room, state.bag.selected, action.itemId);
      if (recipe) {
        let bag = removeItem(state.bag, recipe.a, 1);
        bag = removeItem(bag, recipe.b, 1);
        bag = addItem(bag, recipe.result, 1);
        if (recipe.flag) bag = setFlag(bag, recipe.flag, true);
        bag = { ...bag, selected: null };
        const item = gadgetRoomItem(room, recipe.result);
        const next: StateGadgetRoom = {
          ...state,
          bag,
          lastText: recipe.text,
          log: pushLog(state, recipe.text),
        };
        const events: EventGadgetRoom[] = [];
        if (item) events.push({ type: 'combine', result: item, text: recipe.text });
        return { state: next, events };
      }
      // No recipe: switch selection to the newly clicked item.
      return { state: { ...state, bag: selectItem(state.bag, action.itemId) }, events: [{ type: 'select', itemId: action.itemId }] };
    }
    const bag = selectItem(state.bag, action.itemId);
    return { state: { ...state, bag }, events: [{ type: 'select', itemId: bag.selected }] };
  }

  if (action.type === 'click') {
    const hs = gadgetHotspot(room, action.hotspotId);
    if (!hs) return { state, events: [{ type: 'invalid', reason: 'unknown' }] };
    if (state.done.includes(hs.id)) {
      const text = `「${hs.label}」已经调查过了。`;
      return { state: { ...state, lastText: text }, events: [{ type: 'invalid', reason: 'done' }] };
    }
    if (hs.requiresItem) {
      if (state.bag.selected !== hs.requiresItem || !hasItem(state.bag, hs.requiresItem)) {
        const text = hs.lockedText ?? `「${hs.label}」似乎需要一件合适的物品。`;
        return fail(state, state.bag.selected ? 'wrong-item' : 'need-item', text);
      }
    }
    if (hs.requiresFlag && !hasFlag(state.bag, hs.requiresFlag)) {
      return fail(state, 'need-flag', hs.lockedText ?? `现在还不是动「${hs.label}」的时候。`);
    }

    let bag = state.bag;
    const consumed = hs.requiresItem && hs.consumeItem ? hs.requiresItem : null;
    if (consumed) bag = removeItem(bag, consumed, 1);
    if (hs.requiresItem) bag = { ...bag, selected: null };
    if (hs.gives) bag = addItem(bag, hs.gives, 1);
    if (hs.setsFlag) bag = setFlag(bag, hs.setsFlag, true);
    const done = [...state.done, hs.id];
    const collected = hs.gives ? gadgetRoomItem(room, hs.gives) : undefined;
    const usedItem = hs.requiresItem ? gadgetRoomItem(room, hs.requiresItem) : undefined;

    if (hs.kind === 'door') {
      const roomScore = Math.max(30, 100 - state.roomMistakes * 10 + (state.roomHints === 0 ? 20 : 0));
      const score = state.score + roomScore;
      const hasNext = state.chapter < 3;
      const next: StateGadgetRoom = {
        ...state,
        bag,
        done,
        screen: 'chapter-clear',
        score,
        escaped: state.escaped + 1,
        lastGain: roomScore,
        lastText: hs.text,
        log: pushLog(state, hs.text),
      };
      const events: EventGadgetRoom[] = [];
      if (hs.requiresItem) events.push({ type: 'use', item: usedItem, hotspotId: hs.id, text: hs.text, gained: collected });
      else events.push({ type: 'clue', hotspotId: hs.id, text: hs.text, flag: hs.setsFlag, item: collected });
      events.push({ type: 'escape', roomName: room.name, roomScore, score, hasNext, chapter: state.chapter });
      return { state: next, events };
    }

    const next: StateGadgetRoom = {
      ...state,
      bag,
      done,
      lastText: hs.text,
      log: pushLog(state, hs.text),
    };
    const events: EventGadgetRoom[] = [];
    if (hs.kind === 'pickup') events.push({ type: 'collect', item: collected ?? { id: '', name: hs.label, glyph: hs.glyph }, hotspotId: hs.id, text: hs.text });
    else if (hs.kind === 'use') events.push({ type: 'use', item: usedItem, hotspotId: hs.id, text: hs.text, gained: collected });
    else events.push({ type: 'clue', hotspotId: hs.id, text: hs.text, flag: hs.setsFlag, item: collected });
    return { state: next, events };
  }

  return { state, events: [{ type: 'invalid', reason: 'unknown' }] };
}

export interface RoomHint {
  text: string;
  hotspotId: string | null;
}

/** Deterministic next-step hint for the current room: first actionable hotspot in room order, else combine hint. */
export function roomHint(state: StateGadgetRoom): RoomHint {
  if (state.screen === 'chapter-clear') {
    return { text: state.chapter < 3 ? '这间房已经解开，点「下一间」继续。' : '全部房间都已逃出，点「看总结」收尾。', hotspotId: null };
  }
  if (state.screen === 'done') return { text: '本次逃脱已经完成，可以再来一局。', hotspotId: null };
  const room = currentRoom(state);
  for (const hs of room.hotspots) {
    if (state.done.includes(hs.id)) continue;
    if (hs.requiresFlag && !hasFlag(state.bag, hs.requiresFlag)) continue;
    if (hs.requiresItem) {
      if (!hasItem(state.bag, hs.requiresItem)) continue;
      const item = gadgetRoomItem(room, hs.requiresItem);
      const name = item?.name ?? hs.requiresItem;
      if (state.bag.selected === hs.requiresItem) return { text: `用选中的「${name}」点一下「${hs.label}」。`, hotspotId: hs.id };
      return { text: `先在背包里选中「${name}」，再点场景里的「${hs.label}」。`, hotspotId: hs.id };
    }
    return { text: `点一下场景里的「${hs.label}」看看。`, hotspotId: hs.id };
  }
  // No hotspot is directly actionable — look for a recipe whose ingredients are both owned.
  for (const rc of room.recipes ?? []) {
    if (hasItem(state.bag, rc.a) && hasItem(state.bag, rc.b)) {
      const a = gadgetRoomItem(room, rc.a)?.name ?? rc.a;
      const b = gadgetRoomItem(room, rc.b)?.name ?? rc.b;
      return { text: `背包里的「${a}」和「${b}」也许能拼在一起：先点选一件，再点另一件。`, hotspotId: null };
    }
  }
  return { text: '仔细看看房间里还有什么没动过的地方。', hotspotId: null };
}

export function gadgetRoomScoreSummary(state: StateGadgetRoom): {
  score: number;
  escaped: number;
  chaptersInRun: number;
  mistakes: number;
  hintsUsed: number;
} {
  return { score: state.score, escaped: state.escaped, chaptersInRun: state.chaptersInRun, mistakes: state.mistakes, hintsUsed: state.hintsUsed };
}