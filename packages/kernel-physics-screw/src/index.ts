/**
 * @games/kernel-physics-screw — 螺丝拆板内核（0.32.0）
 *
 * 三个主题板包（木工坊 / 钟表铺 / 飞行舱）× 两档工具盘（五槽 / 四槽），每包三关。
 * 玩家点击裸露的彩色螺丝：螺丝进入工具盘，同色三颗自动清空；一块板上的螺丝全部
 * 拧下后整板掉落，露出被压在下层的螺丝。工具盘塞满则扣一颗心，三颗心用完结束。
 * 内核纯函数、无随机、可求解；physicsScrewSolution 用 DFS 验证每关可解。
 */
import { pointInPolygon, type Point } from '@games/space';

export type ScrewPack = 'workshop' | 'watchmaker' | 'cockpit';
export type ScrewTrayMode = 'five' | 'four';
export type ScrewPhase = 'playing' | 'level-clear' | 'failed' | 'done';
export type ScrewColor = 'coral' | 'sky' | 'gold' | 'leaf';

export interface ConfigPhysicsScrew {
  pack: ScrewPack;
  tray: ScrewTrayMode;
}

export interface ScrewDef {
  id: string;
  x: number;
  y: number;
  color: ScrewColor;
  plateId: string;
}

export interface ScrewPlateDef {
  id: string;
  name: string;
  /** 0 为最底层，越大越靠上。 */
  layer: number;
  points: Point[];
  screws: ScrewDef[];
}

export interface ScrewLevelDef {
  id: string;
  name: string;
  subtitle: string;
  hint: string;
  plates: ScrewPlateDef[];
}

export interface ScrewPackSpec {
  id: ScrewPack;
  name: string;
  subtitle: string;
  seed: number;
}

export interface StatePhysicsScrew {
  seed: number;
  pack: ScrewPack;
  trayMode: ScrewTrayMode;
  trayCapacity: number;
  levelIndex: number;
  levelCount: number;
  phase: ScrewPhase;
  endedReason: string;
  hearts: number;
  maxHearts: number;
  score: number;
  totalStars: number;
  levelStars: number;
  levelFails: number;
  combo: number;
  maxCombo: number;
  trayColors: ScrewColor[];
  removedScrews: string[];
  removedPlates: string[];
  lastEvent: string;
  lastReason: string;
}

export type ScrewCommand =
  | { type: 'tap'; screwId: string }
  | { type: 'retry' }
  | { type: 'next' };

export type ScrewEvent =
  | { type: 'tap'; screwId: string; color: ScrewColor; tray: number }
  | { type: 'match'; color: ScrewColor; combo: number; score: number }
  | { type: 'plate'; plates: string[]; revealed: string[] }
  | { type: 'fail'; reason: 'tray-full'; hearts: number }
  | { type: 'retry' }
  | { type: 'clear'; level: number; stars: number; score: number }
  | { type: 'next'; level: number }
  | { type: 'done'; cleared: boolean; score: number; stars: number }
  | { type: 'invalid'; reason: string };

export interface ScrewResult {
  state: StatePhysicsScrew;
  events: ScrewEvent[];
}

export interface ScrewSummary {
  score: number;
  stars: number;
  hearts: number;
  levelsCleared: number;
  totalLevels: number;
  cleared: boolean;
  maxCombo: number;
}

export const SCREW_W = 360;
export const SCREW_H = 520;
export const SCREW_MAX_HEARTS = 3;
export const SCREW_COLORS: readonly ScrewColor[] = ['coral', 'sky', 'gold', 'leaf'];

export const SCREW_COLOR_LABELS: Record<ScrewColor, string> = {
  coral: '珊瑚红',
  sky: '天青蓝',
  gold: '琥珀金',
  leaf: '嫩叶绿',
};

export const SCREW_PACKS: Record<ScrewPack, ScrewPackSpec> = {
  workshop: { id: 'workshop', name: '木工坊', subtitle: '刨花与清漆 · 从叠木条开始', seed: 5101 },
  watchmaker: { id: 'watchmaker', name: '钟表铺', subtitle: '齿轮与表盘 · 小心被压住的机芯', seed: 5219 },
  cockpit: { id: 'cockpit', name: '飞行舱', subtitle: '铆钉与护板 · 四槽也从容不迫', seed: 5333 },
};

const PACK_IDS: readonly ScrewPack[] = ['workshop', 'watchmaker', 'cockpit'];

export function normalizeConfigPhysicsScrew(raw?: { pack?: unknown; tray?: unknown } | null): ConfigPhysicsScrew {
  const pack =
    typeof raw?.pack === 'string' && (PACK_IDS as readonly string[]).includes(raw.pack)
      ? (raw.pack as ScrewPack)
      : 'workshop';
  const tray: ScrewTrayMode = raw?.tray === 'four' ? 'four' : 'five';
  return { pack, tray };
}

export function physicsScrewSignature(state: Pick<StatePhysicsScrew, 'pack' | 'trayMode'>): string {
  return `${state.pack}:${state.trayMode}`;
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

export function screwRectPoly(x: number, y: number, w: number, h: number, cut = 16): Point[] {
  const c = Math.max(0, Math.min(cut, Math.min(w, h) / 2));
  return [
    { x: x + c, y },
    { x: x + w - c, y },
    { x: x + w, y: y + c },
    { x: x + w, y: y + h - c },
    { x: x + w - c, y: y + h },
    { x: x + c, y: y + h },
    { x, y: y + h - c },
    { x, y: y + c },
  ];
}

export function screwCirclePoly(cx: number, cy: number, r: number, segments = 24): Point[] {
  const out: Point[] = [];
  const n = Math.max(8, Math.min(40, Math.round(segments)));
  for (let i = 0; i < n; i += 1) {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2;
    out.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return out;
}

export function screwHexPoly(cx: number, cy: number, r: number, rotDeg = 0): Point[] {
  const rot = (rotDeg * Math.PI) / 180;
  const out: Point[] = [];
  for (let i = 0; i < 6; i += 1) {
    const a = rot + (Math.PI * 2 * i) / 6 - Math.PI / 2;
    out.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return out;
}

function mkPlate(
  id: string,
  name: string,
  layer: number,
  points: Point[],
  screws: ReadonlyArray<readonly [string, number, number, ScrewColor]>,
): ScrewPlateDef {
  return {
    id,
    name,
    layer,
    points,
    screws: screws.map(([sid, x, y, color]) => ({ id: sid, x, y, color, plateId: id })),
  };
}

// ---------------------------------------------------------------------------
// Levels
// ---------------------------------------------------------------------------

const WORKSHOP_LEVELS: ScrewLevelDef[] = [
  {
    id: 'workshop-1',
    name: '第一块木板',
    subtitle: '先拧最上面的两颗',
    hint: '同色螺丝凑齐三颗会自动清空；板上的螺丝全拧完，木板就会掉下去。',
    plates: [
      mkPlate('w1-a', '顶盖木板', 2, screwRectPoly(88, 64, 184, 150, 18), [
        ['w1-a1', 116, 94, 'coral'],
        ['w1-a2', 244, 94, 'coral'],
      ]),
      mkPlate('w1-b', '中层横板', 1, screwRectPoly(52, 132, 256, 208, 20), [
        ['w1-b1', 82, 300, 'coral'],
        ['w1-b2', 278, 300, 'sky'],
        ['w1-b3', 180, 182, 'coral'],
      ]),
      mkPlate('w1-c', '底座木板', 0, screwRectPoly(28, 248, 304, 232, 24), [
        ['w1-c1', 64, 350, 'sky'],
        ['w1-c2', 296, 350, 'sky'],
        ['w1-c3', 180, 446, 'sky'],
      ]),
    ],
  },
  {
    id: 'workshop-2',
    name: '十字木架',
    subtitle: '四根木条压住中间一块板',
    hint: '先拆掉顶部小盖，再让左右立柱和中间板轮流露出螺丝。',
    plates: [
      mkPlate('w2-a', '顶部小盖', 3, screwRectPoly(136, 54, 88, 104, 14), [
        ['w2-a1', 156, 80, 'coral'],
        ['w2-a2', 204, 80, 'coral'],
      ]),
      mkPlate('w2-d', '中心压板', 2, screwRectPoly(126, 132, 108, 308, 16), [
        ['w2-d1', 152, 152, 'coral'],
        ['w2-d2', 208, 152, 'gold'],
        ['w2-d3', 180, 404, 'sky'],
      ]),
      mkPlate('w2-b', '左立柱', 1, screwRectPoly(48, 100, 108, 344, 18), [
        ['w2-b1', 76, 128, 'coral'],
        ['w2-b2', 120, 128, 'coral'],
        ['w2-b3', 76, 414, 'sky'],
      ]),
      mkPlate('w2-c', '右立柱', 1, screwRectPoly(204, 100, 108, 344, 18), [
        ['w2-c1', 232, 128, 'sky'],
        ['w2-c2', 284, 128, 'sky'],
        ['w2-c3', 284, 414, 'gold'],
      ]),
      mkPlate('w2-e', '底座横梁', 0, screwRectPoly(26, 142, 308, 334, 22), [
        ['w2-e1', 58, 176, 'coral'],
        ['w2-e2', 302, 176, 'sky'],
        ['w2-e3', 58, 448, 'sky'],
        ['w2-e4', 302, 448, 'gold'],
      ]),
    ],
  },
  {
    id: 'workshop-3',
    name: '木箱叠塔',
    subtitle: '五层木箱，别让工具盘先满',
    hint: '上方木板盖住了下层螺丝；优先凑齐同色三颗，给下层腾出槽位。',
    plates: [
      mkPlate('w3-a', '塔尖圆木', 4, screwCirclePoly(180, 86, 54), [
        ['w3-a1', 156, 66, 'coral'],
        ['w3-a2', 204, 66, 'coral'],
        ['w3-a3', 180, 114, 'sky'],
      ]),
      mkPlate('w3-b', '上层方板', 3, screwRectPoly(124, 116, 112, 128, 18), [
        ['w3-b1', 150, 158, 'coral'],
        ['w3-b2', 210, 158, 'gold'],
        ['w3-b3', 180, 128, 'sky'],
      ]),
      mkPlate('w3-c', '左圆盘', 2, screwCirclePoly(106, 302, 78), [
        ['w3-c1', 66, 276, 'coral'],
        ['w3-c2', 144, 286, 'sky'],
        ['w3-c3', 140, 240, 'sky'],
      ]),
      mkPlate('w3-d', '右六角盘', 2, screwHexPoly(254, 302, 80), [
        ['w3-d1', 292, 280, 'leaf'],
        ['w3-d2', 254, 364, 'leaf'],
        ['w3-d3', 222, 236, 'coral'],
      ]),
      mkPlate('w3-e', '下横板', 1, screwRectPoly(40, 130, 280, 96, 18), [
        ['w3-e1', 72, 158, 'coral'],
        ['w3-e2', 288, 158, 'sky'],
        ['w3-e3', 180, 180, 'gold'],
      ]),
      mkPlate('w3-f', '底座大箱', 0, screwRectPoly(22, 118, 316, 382, 26), [
        ['w3-f1', 70, 160, 'sky'],
        ['w3-f2', 290, 160, 'gold'],
        ['w3-f3', 180, 470, 'gold'],
      ]),
    ],
  },
];

const WATCHMAKER_LEVELS: ScrewLevelDef[] = [
  {
    id: 'watchmaker-1',
    name: '三只齿轮',
    subtitle: '圆盘互相咬合',
    hint: '从最上面的大齿轮开始，注意下层圆盘被压住的边缘螺丝。',
    plates: [
      mkPlate('m1-a', '顶齿轮', 3, screwCirclePoly(180, 146, 84), [
        ['m1-a1', 150, 114, 'sky'],
        ['m1-a2', 210, 114, 'sky'],
        ['m1-a3', 180, 202, 'sky'],
      ]),
      mkPlate('m1-b', '左齿轮', 2, screwCirclePoly(116, 292, 88), [
        ['m1-b1', 84, 258, 'coral'],
        ['m1-b2', 138, 216, 'coral'],
        ['m1-b3', 146, 340, 'coral'],
      ]),
      mkPlate('m1-c', '右齿轮', 2, screwCirclePoly(244, 292, 88), [
        ['m1-c1', 292, 258, 'sky'],
        ['m1-c2', 222, 216, 'sky'],
        ['m1-c3', 244, 354, 'sky'],
      ]),
      mkPlate('m1-d', '表盘底托', 0, screwRectPoly(26, 238, 308, 250, 26), [
        ['m1-d1', 62, 270, 'coral'],
        ['m1-d2', 298, 270, 'coral'],
        ['m1-d3', 180, 456, 'coral'],
      ]),
    ],
  },
  {
    id: 'watchmaker-2',
    name: '表盘叠影',
    subtitle: '四只小表盘压着大机芯',
    hint: '先拆顶部小表盘，再决定先清哪一对颜色。',
    plates: [
      mkPlate('m2-a', '顶盖', 3, screwCirclePoly(180, 108, 74), [
        ['m2-a1', 154, 82, 'sky'],
        ['m2-a2', 206, 82, 'sky'],
        ['m2-a3', 180, 158, 'sky'],
      ]),
      mkPlate('m2-b', '左小盘', 2, screwCirclePoly(118, 236, 78), [
        ['m2-b1', 88, 264, 'coral'],
        ['m2-b2', 150, 166, 'coral'],
        ['m2-b3', 118, 300, 'gold'],
      ]),
      mkPlate('m2-c', '右小盘', 2, screwCirclePoly(242, 236, 78), [
        ['m2-c1', 272, 264, 'coral'],
        ['m2-c2', 210, 166, 'gold'],
        ['m2-c3', 242, 300, 'gold'],
      ]),
      mkPlate('m2-d', '下中盘', 1, screwCirclePoly(180, 350, 74), [
        ['m2-d1', 146, 306, 'leaf'],
        ['m2-d2', 214, 306, 'leaf'],
        ['m2-d3', 180, 410, 'leaf'],
      ]),
      mkPlate('m2-e', '机芯底板', 0, screwRectPoly(26, 388, 308, 104, 24), [
        ['m2-e1', 62, 424, 'leaf'],
        ['m2-e2', 180, 454, 'leaf'],
        ['m2-e3', 298, 424, 'leaf'],
      ]),
    ],
  },
  {
    id: 'watchmaker-3',
    name: '怀表机芯',
    subtitle: '六片机芯，四色轮换',
    hint: '四槽模式也能过：每凑三颗就清空，别把三种颜色各留两颗。',
    plates: [
      mkPlate('m3-a', '中心宝石盖', 4, screwHexPoly(180, 84, 52), [
        ['m3-a1', 156, 62, 'gold'],
        ['m3-a2', 204, 62, 'gold'],
        ['m3-a3', 180, 112, 'gold'],
      ]),
      mkPlate('m3-b', '上扇板', 3, screwRectPoly(118, 112, 124, 126, 20), [
        ['m3-b1', 142, 146, 'coral'],
        ['m3-b2', 218, 146, 'coral'],
        ['m3-b3', 180, 134, 'gold'],
      ]),
      mkPlate('m3-c', '左游丝盘', 2, screwCirclePoly(104, 286, 78), [
        ['m3-c1', 66, 262, 'coral'],
        ['m3-c2', 132, 330, 'gold'],
        ['m3-c3', 150, 226, 'gold'],
      ]),
      mkPlate('m3-d', '右游丝盘', 2, screwHexPoly(256, 286, 78), [
        ['m3-d1', 294, 262, 'sky'],
        ['m3-d2', 256, 346, 'sky'],
        ['m3-d3', 212, 226, 'sky'],
      ]),
      mkPlate('m3-e', '下桥板', 1, screwRectPoly(106, 314, 148, 116, 18), [
        ['m3-e1', 132, 340, 'sky'],
        ['m3-e2', 228, 340, 'leaf'],
        ['m3-e3', 180, 406, 'leaf'],
      ]),
      mkPlate('m3-f', '表壳底板', 0, screwRectPoly(20, 388, 320, 108, 22), [
        ['m3-f1', 128, 412, 'leaf'],
        ['m3-f2', 232, 412, 'sky'],
        ['m3-f3', 180, 462, 'sky'],
      ]),
    ],
  },
];

const COCKPIT_LEVELS: ScrewLevelDef[] = [
  {
    id: 'cockpit-1',
    name: '舱盖三片',
    subtitle: '六角护板叠在一起',
    hint: '先拆最上面一片六角板，它的三颗螺丝都露在外面。',
    plates: [
      mkPlate('c1-a', '顶舱盖', 2, screwHexPoly(180, 144, 86), [
        ['c1-a1', 150, 110, 'leaf'],
        ['c1-a2', 210, 110, 'leaf'],
        ['c1-a3', 180, 186, 'coral'],
      ]),
      mkPlate('c1-b', '中层护板', 1, screwRectPoly(54, 190, 252, 128, 24), [
        ['c1-b1', 86, 222, 'leaf'],
        ['c1-b2', 274, 222, 'coral'],
        ['c1-b3', 180, 214, 'coral'],
      ]),
      mkPlate('c1-c', '底层舱壁', 0, screwRectPoly(26, 300, 308, 188, 26), [
        ['c1-c1', 100, 306, 'sky'],
        ['c1-c2', 296, 404, 'sky'],
        ['c1-c3', 296, 452, 'sky'],
      ]),
    ],
  },
  {
    id: 'cockpit-2',
    name: '交叉翼板',
    subtitle: '两条翼板锁住核心',
    hint: '左右翼板各有一颗螺丝藏在顶板下面，先处理顶板。',
    plates: [
      mkPlate('c2-a', '核心顶盖', 4, screwHexPoly(180, 96, 62), [
        ['c2-a1', 152, 72, 'coral'],
        ['c2-a2', 208, 72, 'coral'],
        ['c2-a3', 180, 140, 'coral'],
      ]),
      mkPlate('c2-b', '左翼板', 3, screwRectPoly(32, 150, 144, 232, 22), [
        ['c2-b1', 60, 184, 'sky'],
        ['c2-b2', 60, 350, 'sky'],
        ['c2-b3', 160, 152, 'leaf'],
      ]),
      mkPlate('c2-c', '右翼板', 3, screwRectPoly(184, 150, 144, 232, 22), [
        ['c2-c1', 252, 184, 'leaf'],
        ['c2-c2', 300, 350, 'gold'],
        ['c2-c3', 200, 152, 'sky'],
      ]),
      mkPlate('c2-d', '核心舱', 2, screwCirclePoly(180, 296, 66), [
        ['c2-d1', 160, 244, 'gold'],
        ['c2-d2', 200, 244, 'leaf'],
        ['c2-d3', 180, 356, 'gold'],
      ]),
      mkPlate('c2-e', '底板', 1, screwRectPoly(24, 386, 312, 108, 24), [
        ['c2-e1', 64, 420, 'leaf'],
        ['c2-e2', 180, 454, 'leaf'],
        ['c2-e3', 296, 420, 'gold'],
      ]),
    ],
  },
  {
    id: 'cockpit-3',
    name: '反应堆护板',
    subtitle: '七片护板，最后的大关',
    hint: '四色螺丝会交替出现；先清掉快要凑齐三颗的颜色，再拆新露出的板。',
    plates: [
      mkPlate('c3-a', '反应堆芯', 5, screwCirclePoly(180, 86, 52), [
        ['c3-a1', 158, 64, 'coral'],
        ['c3-a2', 202, 64, 'coral'],
        ['c3-a3', 180, 122, 'coral'],
      ]),
      mkPlate('c3-b', '上护板', 4, screwRectPoly(112, 116, 136, 102, 18), [
        ['c3-b1', 138, 144, 'sky'],
        ['c3-b2', 236, 152, 'sky'],
        ['c3-b3', 180, 132, 'leaf'],
      ]),
      mkPlate('c3-c', '左六角护板', 3, screwHexPoly(106, 280, 78), [
        ['c3-c1', 70, 250, 'leaf'],
        ['c3-c2', 106, 340, 'gold'],
        ['c3-c3', 140, 214, 'sky'],
      ]),
      mkPlate('c3-d', '右六角护板', 3, screwHexPoly(254, 280, 78), [
        ['c3-d1', 290, 250, 'gold'],
        ['c3-d2', 254, 340, 'gold'],
        ['c3-d3', 220, 214, 'sky'],
      ]),
      mkPlate('c3-e', '中轴压板', 2, screwRectPoly(108, 300, 144, 112, 18), [
        ['c3-e1', 140, 324, 'sky'],
        ['c3-e2', 220, 324, 'sky'],
        ['c3-e3', 180, 396, 'leaf'],
      ]),
      mkPlate('c3-f', '下压条', 1, screwRectPoly(64, 356, 232, 72, 18), [
        ['c3-f1', 140, 384, 'leaf'],
        ['c3-f2', 220, 384, 'leaf'],
        ['c3-f3', 84, 412, 'gold'],
      ]),
      mkPlate('c3-g', '舱底大板', 0, screwRectPoly(20, 416, 320, 82, 22), [
        ['c3-g1', 130, 422, 'gold'],
        ['c3-g2', 230, 422, 'gold'],
        ['c3-g3', 180, 478, 'leaf'],
      ]),
    ],
  },
];export const SCREW_LEVELS: Record<ScrewPack, ScrewLevelDef[]> = {
  workshop: WORKSHOP_LEVELS,
  watchmaker: WATCHMAKER_LEVELS,
  cockpit: COCKPIT_LEVELS,
};

export function physicsScrewLevel(pack: ScrewPack, levelIndex: number): ScrewLevelDef {
  const list = SCREW_LEVELS[pack];
  return list[Math.max(0, Math.min(list.length - 1, Math.floor(levelIndex)))] as ScrewLevelDef;
}

export function physicsScrewAll(level: ScrewLevelDef): ScrewDef[] {
  return level.plates.flatMap((p) => p.screws);
}

export function physicsScrewPlateMap(level: ScrewLevelDef): Map<string, ScrewPlateDef> {
  return new Map(level.plates.map((p) => [p.id, p]));
}

export function physicsScrewTrayCapacity(mode: ScrewTrayMode): number {
  return mode === 'four' ? 4 : 5;
}

function makeLevelState(
  pack: ScrewPack,
  trayMode: ScrewTrayMode,
  levelIndex: number,
  carry: Pick<StatePhysicsScrew, 'seed' | 'hearts' | 'maxHearts' | 'score' | 'totalStars' | 'levelFails'>,
): StatePhysicsScrew {
  return {
    seed: carry.seed,
    pack,
    trayMode,
    trayCapacity: physicsScrewTrayCapacity(trayMode),
    levelIndex,
    levelCount: SCREW_LEVELS[pack].length,
    phase: 'playing',
    endedReason: '',
    hearts: carry.hearts,
    maxHearts: carry.maxHearts,
    score: carry.score,
    totalStars: carry.totalStars,
    levelStars: 0,
    levelFails: carry.levelFails,
    combo: 0,
    maxCombo: 0,
    trayColors: [],
    removedScrews: [],
    removedPlates: [],
    lastEvent: '',
    lastReason: '',
  };
}

export function createStatePhysicsScrew(seed: number, raw?: Partial<ConfigPhysicsScrew> | null): StatePhysicsScrew {
  const cfg = normalizeConfigPhysicsScrew(raw);
  const baseSeed = ((Number.isFinite(seed) ? Math.floor(seed) : 1) ^ SCREW_PACKS[cfg.pack].seed) >>> 0;
  return makeLevelState(cfg.pack, cfg.tray, 0, {
    seed: baseSeed,
    hearts: SCREW_MAX_HEARTS,
    maxHearts: SCREW_MAX_HEARTS,
    score: 0,
    totalStars: 0,
    levelFails: 0,
  });
}

/** 返回当前状态下所有裸露（未被上层板压住）且未拆除的螺丝 id。 */
export function physicsScrewVisibleIds(state: StatePhysicsScrew): string[] {
  const level = physicsScrewLevel(state.pack, state.levelIndex);
  const removedScrews = new Set(state.removedScrews);
  const removedPlates = new Set(state.removedPlates);
  const remaining = level.plates.filter((p) => !removedPlates.has(p.id));
  const plateMap = physicsScrewPlateMap(level);
  const visible: string[] = [];
  for (const s of physicsScrewAll(level)) {
    if (removedScrews.has(s.id)) continue;
    const own = plateMap.get(s.plateId);
    if (!own || removedPlates.has(own.id)) continue;
    let covered = false;
    for (const other of remaining) {
      if (other.id === own.id || other.layer <= own.layer) continue;
      if (pointInPolygon({ x: s.x, y: s.y }, other.points)) {
        covered = true;
        break;
      }
    }
    if (!covered) visible.push(s.id);
  }
  return visible;
}

export function physicsScrewIsVisible(state: StatePhysicsScrew, screwId: string): boolean {
  return physicsScrewVisibleIds(state).includes(screwId);
}

function starsForFails(fails: number): number {
  if (fails <= 0) return 3;
  return fails === 1 ? 2 : 1;
}

function finishTap(state: StatePhysicsScrew, screwId: string): { state: StatePhysicsScrew; events: ScrewEvent[] } | null {
  if (state.phase !== 'playing') return null;
  const level = physicsScrewLevel(state.pack, state.levelIndex);
  const all = physicsScrewAll(level);
  const screw = all.find((s) => s.id === screwId);
  if (!screw) return null;
  const visibleBefore = physicsScrewVisibleIds(state);
  if (!visibleBefore.includes(screwId)) return null;

  let removedScrews = [...state.removedScrews, screwId];
  let removedPlates = [...state.removedPlates];
  let trayColors = [...state.trayColors, screw.color];
  let score = state.score + 10;
  let combo = state.combo;
  let maxCombo = state.maxCombo;
  let lastEvent = 'tap';
  const events: ScrewEvent[] = [{ type: 'tap', screwId, color: screw.color, tray: trayColors.length }];

  // 同色三颗自动清空（可能连锁）。
  let clearedAny = false;
  for (;;) {
    const colorsInTray = SCREW_COLORS.filter((c) => trayColors.filter((t) => t === c).length >= 3);
    if (colorsInTray.length === 0) break;
    const color = colorsInTray[0] as ScrewColor;
    let toRemove = 3;
    const nextTray: ScrewColor[] = [];
    for (const c of trayColors) {
      if (c === color && toRemove > 0) {
        toRemove -= 1;
        continue;
      }
      nextTray.push(c);
    }
    trayColors = nextTray;
    combo += 1;
    maxCombo = Math.max(maxCombo, combo);
    const bonus = 40 + Math.min(40, (combo - 1) * 10);
    score += bonus;
    clearedAny = true;
    lastEvent = 'match';
    events.push({ type: 'match', color, combo, score: bonus });
  }
  if (!clearedAny && combo > 0) {
    // 未凑成三颗时保持连击，不清零。
  }

  // 板上的螺丝全部拧下 → 整板掉落（可能连锁，因为不会产生新螺丝，但保持循环稳妥）。
  const removedSet = new Set(removedScrews);
  const removedPlateSet = new Set(removedPlates);
  const fallen: string[] = [];
  for (;;) {
    let changed = false;
    for (const plate of level.plates) {
      if (removedPlateSet.has(plate.id)) continue;
      if (plate.screws.every((s) => removedSet.has(s.id))) {
        removedPlateSet.add(plate.id);
        removedPlates = [...removedPlates, plate.id];
        fallen.push(plate.id);
        score += 60;
        changed = true;
      }
    }
    if (!changed) break;
  }

  const nextBase: StatePhysicsScrew = {
    ...state,
    removedScrews,
    removedPlates,
    trayColors,
    score,
    combo,
    maxCombo,
    lastEvent,
    lastReason: '',
  };

  if (fallen.length > 0) {
    const afterVisible = physicsScrewVisibleIds(nextBase);
    const beforeSet = new Set(visibleBefore);
    const revealed = afterVisible.filter((id) => !beforeSet.has(id) && id !== screwId);
    nextBase.lastEvent = 'plate';
    events.push({ type: 'plate', plates: fallen, revealed });
  }

  // 先判定通关：最后一块板掉落后即使工具盘已满也算胜利。
  if (removedPlateSet.size === level.plates.length) {
    const stars = starsForFails(state.levelFails);
    const clearBonus = 100 + stars * 50;
    const next: StatePhysicsScrew = {
      ...nextBase,
      phase: 'level-clear',
      levelStars: stars,
      totalStars: state.totalStars + stars,
      score: nextBase.score + clearBonus,
      lastEvent: 'clear',
    };
    events.push({ type: 'clear', level: state.levelIndex, stars, score: clearBonus });
    return { state: next, events };
  }

  // 工具盘塞满且没有三连可清 → 失败。
  if (trayColors.length >= state.trayCapacity) {
    const hearts = Math.max(0, state.hearts - 1);
    const noHearts = hearts <= 0;
    const next: StatePhysicsScrew = {
      ...nextBase,
      phase: noHearts ? 'done' : 'failed',
      endedReason: noHearts ? 'no-hearts' : 'tray-full',
      hearts,
      levelFails: state.levelFails + 1,
      combo: 0,
      lastEvent: 'fail',
      lastReason: 'tray-full',
    };
    events.push({ type: 'fail', reason: 'tray-full', hearts });
    if (noHearts) events.push({ type: 'done', cleared: false, score: next.score, stars: next.totalStars });
    return { state: next, events };
  }

  return { state: nextBase, events };
}

export function dispatchPhysicsScrew(state: StatePhysicsScrew, cmd: ScrewCommand): ScrewResult {
  if (!cmd || typeof cmd !== 'object') return { state, events: [{ type: 'invalid', reason: 'command' }] };
  switch (cmd.type) {
    case 'tap': {
      if (typeof cmd.screwId !== 'string') return { state, events: [{ type: 'invalid', reason: 'screw' }] };
      const out = finishTap(state, cmd.screwId);
      if (!out) return { state, events: [{ type: 'invalid', reason: state.phase !== 'playing' ? 'phase' : 'hidden' }] };
      return out;
    }
    case 'retry': {
      if (state.phase !== 'failed') return { state, events: [{ type: 'invalid', reason: 'phase' }] };
      const reset = makeLevelState(state.pack, state.trayMode, state.levelIndex, state);
      reset.lastEvent = 'retry';
      return { state: reset, events: [{ type: 'retry' }] };
    }
    case 'next': {
      if (state.phase !== 'level-clear') return { state, events: [{ type: 'invalid', reason: 'phase' }] };
      if (state.levelIndex + 1 >= state.levelCount) {
        const done: StatePhysicsScrew = {
          ...state,
          phase: 'done',
          endedReason: 'all-clear',
          lastEvent: 'done',
        };
        return {
          state: done,
          events: [{ type: 'done', cleared: true, score: done.score, stars: done.totalStars }],
        };
      }
      const nextIndex = state.levelIndex + 1;
      const next = makeLevelState(state.pack, state.trayMode, nextIndex, {
        ...state,
        levelFails: 0,
      });
      next.lastEvent = 'next';
      return { state: next, events: [{ type: 'next', level: nextIndex }] };
    }
    default:
      return { state, events: [{ type: 'invalid', reason: 'type' }] };
  }
}

/**
 * 用 DFS 求一条通关点击顺序；返回 null 表示在该工具盘容量下无解。
 * 只依赖螺丝数量与遮挡关系，常用于单测和“提示”按钮。
 */
export function physicsScrewSolution(
  pack: ScrewPack,
  levelIndex: number,
  tray: ScrewTrayMode = 'five',
): string[] | null {
  const base = makeLevelState(pack, tray, levelIndex, {
    seed: 1,
    hearts: SCREW_MAX_HEARTS,
    maxHearts: SCREW_MAX_HEARTS,
    score: 0,
    totalStars: 0,
    levelFails: 0,
  });
  const failed = new Set<string>();
  const dfs = (state: StatePhysicsScrew): string[] | null => {
    if (state.phase === 'level-clear') return [];
    if (state.phase !== 'playing') return null;
    const trayKey = [...state.trayColors].sort().join(',');
    const key = `${[...state.removedScrews].sort().join(',')}|${trayKey}`;
    if (failed.has(key)) return null;
    const visible = physicsScrewVisibleIds(state);
    for (const id of visible) {
      const out = finishTap(state, id);
      if (!out) continue;
      if (out.state.phase !== 'playing' && out.state.phase !== 'level-clear') continue;
      const rest = dfs(out.state);
      if (rest) return [id, ...rest];
    }
    failed.add(key);
    return null;
  };
  return dfs(base);
}

export function physicsScrewSummary(state: StatePhysicsScrew): ScrewSummary {
  const cleared = state.phase === 'done' && state.endedReason === 'all-clear';
  return {
    score: state.score,
    stars: state.totalStars,
    hearts: state.hearts,
    levelsCleared: cleared ? state.levelCount : state.levelIndex,
    totalLevels: state.levelCount,
    cleared,
    maxCombo: state.maxCombo,
  };
}