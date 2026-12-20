/**
 * @games/kernel-tangram — 七巧板拼图
 *
 * 七块标准七巧板（两块大三角、一块中三角、两块小三角、一块正方形、一块平行四边形）
 * 通过拖拽、45° 旋转与翻转吸附到剪影内部对应的目标拼块位置。
 * 剪影坐标为本项目原创求解结果，仅为传统几何拼图布局，不含任何第三方素材。
 */
import {
  EPS,
  polygonCentroid,
  polygonEquals,
  rotatePoint,
  type Point,
} from '@games/space';

export type TangramPieceId = 'L1' | 'L2' | 'M' | 'Q' | 'S1' | 'S2' | 'P';
export type TangramShape = 'square' | 'triangle' | 'slant';
export type TangramGuide = 'on' | 'off';

export interface TangramConfig {
  shape: TangramShape;
  guide: TangramGuide;
}

export interface TangramPieceState {
  id: TangramPieceId;
  x: number;
  y: number;
  /** 顺时针角度（45° 的整数倍） */
  rot: number;
  flip: boolean;
  locked: boolean;
}

export interface StateTangram {
  seed: number;
  shape: TangramShape;
  guide: TangramGuide;
  pieces: TangramPieceState[];
  targets: Record<TangramPieceId, Point[]>;
  placed: number;
  hints: number;
  score: number;
  status: 'playing' | 'done';
  lastEvent: string;
  lastPiece: TangramPieceId | null;
  lastVia: 'drag' | 'rotate' | 'hint' | null;
}

export type TangramAction =
  | { type: 'move'; id: TangramPieceId; x: number; y: number }
  | { type: 'rotate'; id: TangramPieceId; delta?: number }
  | { type: 'flip'; id: TangramPieceId }
  | { type: 'drop'; id: TangramPieceId }
  | { type: 'hint' }
  | { type: 'reset' };

export interface TangramResult {
  state: StateTangram;
  events: string[];
}

export const TANGRAM_WORKSPACE = { width: 10, height: 11 } as const;
export const TANGRAM_TRAY_OFFSET = { x: 3, y: 6.5 } as const;
export const TANGRAM_SNAP_RADIUS = 0.55;

export const TANGRAM_PIECE_ORDER: readonly TangramPieceId[] = ['L1', 'L2', 'M', 'Q', 'S1', 'S2', 'P'];

/** 经典七巧板在 4×4 正方形中的标准剖分坐标（y 向下，仅作为几何定义）。 */
const CANONICAL: Record<TangramPieceId, Point[]> = {
  L1: [
    { x: 0, y: 0 },
    { x: 4, y: 0 },
    { x: 2, y: 2 },
  ],
  L2: [
    { x: 0, y: 0 },
    { x: 2, y: 2 },
    { x: 0, y: 4 },
  ],
  M: [
    { x: 4, y: 4 },
    { x: 2, y: 4 },
    { x: 4, y: 2 },
  ],
  Q: [
    { x: 2, y: 2 },
    { x: 3, y: 1 },
    { x: 4, y: 2 },
    { x: 3, y: 3 },
  ],
  S1: [
    { x: 3, y: 1 },
    { x: 4, y: 0 },
    { x: 4, y: 2 },
  ],
  S2: [
    { x: 2, y: 2 },
    { x: 3, y: 3 },
    { x: 1, y: 3 },
  ],
  P: [
    { x: 1, y: 3 },
    { x: 3, y: 3 },
    { x: 2, y: 4 },
    { x: 0, y: 4 },
  ],
};

/** 以质心为原点的局部坐标。 */
const LOCAL: Record<TangramPieceId, Point[]> = Object.fromEntries(
  TANGRAM_PIECE_ORDER.map((id) => {
    const c = polygonCentroid(CANONICAL[id]);
    return [id, CANONICAL[id].map((p) => ({ x: p.x - c.x, y: p.y - c.y }))];
  }),
) as Record<TangramPieceId, Point[]>;

/** 三套剪影目标布局（每块板的目标多边形，坐标源自确定性几何搜索）。 */
const SHAPE_TARGETS: Record<TangramShape, Record<TangramPieceId, Point[]>> = {
  square: {
    Q: [{ x: 0, y: 2 }, { x: 1, y: 1 }, { x: 2, y: 2 }, { x: 1, y: 3 }],
    L1: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 2, y: 2 }],
    L2: [{ x: 4, y: 4 }, { x: 2, y: 2 }, { x: 4, y: 0 }],
    P: [{ x: 2, y: 4 }, { x: 4, y: 4 }, { x: 3, y: 3 }, { x: 1, y: 3 }],
    M: [{ x: 0, y: 4 }, { x: 0, y: 2 }, { x: 2, y: 4 }],
    S1: [{ x: 2, y: 2 }, { x: 3, y: 3 }, { x: 1, y: 3 }],
    S2: [{ x: 1, y: 1 }, { x: 0, y: 2 }, { x: 0, y: 0 }],
  },
  triangle: {
    Q: [{ x: 1, y: 1 }, { x: 2, y: 0 }, { x: 3, y: 1 }, { x: 2, y: 2 }],
    L1: [{ x: 4, y: 0 }, { x: 8, y: 0 }, { x: 6, y: 2 }],
    L2: [{ x: 4, y: 0 }, { x: 6, y: 2 }, { x: 4, y: 4 }],
    M: [{ x: 4, y: 0 }, { x: 4, y: 2 }, { x: 2, y: 0 }],
    P: [{ x: 4, y: 2 }, { x: 4, y: 4 }, { x: 3, y: 3 }, { x: 3, y: 1 }],
    S1: [{ x: 2, y: 2 }, { x: 3, y: 1 }, { x: 3, y: 3 }],
    S2: [{ x: 1, y: 1 }, { x: 0, y: 0 }, { x: 2, y: 0 }],
  },
  slant: {
    L1: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 2, y: 2 }],
    L2: [{ x: 4, y: 4 }, { x: 2, y: 2 }, { x: 4, y: 0 }],
    Q: [{ x: 4, y: 2 }, { x: 5, y: 1 }, { x: 6, y: 2 }, { x: 5, y: 3 }],
    M: [{ x: 4, y: 4 }, { x: 4, y: 2 }, { x: 6, y: 4 }],
    P: [{ x: 6, y: 4 }, { x: 8, y: 4 }, { x: 7, y: 3 }, { x: 5, y: 3 }],
    S1: [{ x: 6, y: 2 }, { x: 7, y: 3 }, { x: 5, y: 3 }],
    S2: [{ x: 5, y: 1 }, { x: 4, y: 2 }, { x: 4, y: 0 }],
  },
};

export const TANGRAM_SHAPES: readonly TangramShape[] = ['square', 'triangle', 'slant'];

export function normalizeConfigTangram(input?: Partial<Record<string, unknown>>): TangramConfig {
  const rawShape = String(input?.shape ?? '');
  const shape: TangramShape = rawShape === 'triangle' || rawShape === 'slant' ? rawShape : 'square';
  const guide: TangramGuide = input?.guide === 'off' ? 'off' : 'on';
  return { shape, guide };
}

/** 按当前姿态计算某块板在工作区中的多边形顶点（供渲染与命中复用）。 */
export function tangramPiecePolygon(piece: Pick<TangramPieceState, 'id' | 'x' | 'y' | 'rot' | 'flip'>): Point[] {
  const rad = (piece.rot * Math.PI) / 180;
  return LOCAL[piece.id].map((p) => {
    const mirrored = { x: piece.flip ? -p.x : p.x, y: p.y };
    const q = rotatePoint(mirrored, rad);
    return { x: q.x + piece.x, y: q.y + piece.y };
  });
}

function localTargets(shape: TangramShape): Record<TangramPieceId, Point[]> {
  const source = SHAPE_TARGETS[shape];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const pts of Object.values(source)) {
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
  }
  const dx = (TANGRAM_WORKSPACE.width - (maxX - minX)) / 2 - minX;
  const dy = 1 - minY;
  const out = {} as Record<TangramPieceId, Point[]>;
  for (const id of TANGRAM_PIECE_ORDER) {
    out[id] = source[id].map((p) => ({ x: p.x + dx, y: p.y + dy }));
  }
  return out;
}

function initialPieces(): TangramPieceState[] {
  return TANGRAM_PIECE_ORDER.map((id) => {
    const c = polygonCentroid(CANONICAL[id]);
    return {
      id,
      x: c.x + TANGRAM_TRAY_OFFSET.x,
      y: c.y + TANGRAM_TRAY_OFFSET.y,
      rot: 0,
      flip: false,
      locked: false,
    };
  });
}

export function createStateTangram(seed: number, config?: Partial<TangramConfig>): StateTangram {
  const cfg = normalizeConfigTangram(config);
  return {
    seed: Math.floor(seed) || 1,
    shape: cfg.shape,
    guide: cfg.guide,
    pieces: initialPieces(),
    targets: localTargets(cfg.shape),
    placed: 0,
    hints: 0,
    score: 0,
    status: 'playing',
    lastEvent: 'start',
    lastPiece: null,
    lastVia: null,
  };
}

export function tangramConfig(state: StateTangram): TangramConfig {
  return { shape: state.shape, guide: state.guide };
}

/** 计算某块板达到目标所需的姿态（枚举 8 个 45° 旋转 × 镜像）。 */
export function findTangramTargetPose(state: StateTangram, id: TangramPieceId): { x: number; y: number; rot: number; flip: boolean } {
  const target = state.targets[id];
  const c = polygonCentroid(target);
  for (const flip of [false, true]) {
    for (let rot = 0; rot < 360; rot += 45) {
      const poly = tangramPiecePolygon({ id, x: c.x, y: c.y, rot, flip });
      if (polygonEquals(poly, target, 1e-3)) return { x: c.x, y: c.y, rot, flip };
    }
  }
  // 理论上不会到这里；退回到目标质心与零旋转，保持状态可推进。
  return { x: c.x, y: c.y, rot: 0, flip: false };
}

function pieceIndex(state: StateTangram, id: TangramPieceId): number {
  return state.pieces.findIndex((p) => p.id === id);
}

function snapPieceIfPossible(state: StateTangram, piece: TangramPieceState): TangramPieceState | null {
  if (piece.locked) return null;
  const target = state.targets[piece.id];
  const c = polygonCentroid(target);
  if (Math.hypot(piece.x - c.x, piece.y - c.y) > TANGRAM_SNAP_RADIUS) return null;
  // 先平移到目标质心，再比较形状（允许吸附半径内的平移误差与对称等价朝向）
  const centered = tangramPiecePolygon({ id: piece.id, x: c.x, y: c.y, rot: piece.rot, flip: piece.flip });
  if (!polygonEquals(centered, target, 0.02)) return null;
  const pose = findTangramTargetPose(state, piece.id);
  return { ...piece, x: pose.x, y: pose.y, rot: pose.rot, flip: pose.flip, locked: true };
}

function applySnap(
  state: StateTangram,
  index: number,
  snapped: TangramPieceState,
  via: 'drag' | 'rotate' | 'hint',
  baseEvent: string,
  events: string[],
): TangramResult {
  const pieces = state.pieces.slice();
  pieces[index] = snapped;
  const placed = state.placed + 1;
  if (placed >= TANGRAM_PIECE_ORDER.length) {
    const score = Math.max(100, 700 - state.hints * 100);
    return {
      state: {
        ...state,
        pieces,
        placed,
        score,
        status: 'done',
        lastEvent: 'win',
        lastPiece: snapped.id,
        lastVia: via,
      },
      events: [...events, 'win'],
    };
  }
  return {
    state: {
      ...state,
      pieces,
      placed,
      score: placed * 100,
      lastEvent: baseEvent,
      lastPiece: snapped.id,
      lastVia: via,
    },
    events,
  };
}

function withPiecePatch(
  state: StateTangram,
  index: number,
  piece: TangramPieceState,
  event: string,
  via: TangramStateVia = 'drag',
): TangramResult {
  const pieces = state.pieces.slice();
  pieces[index] = piece;
  return {
    state: { ...state, pieces, lastEvent: event, lastPiece: piece.id, lastVia: via },
    events: [event],
  };
}

type TangramStateVia = 'drag' | 'rotate' | 'hint' | null;

function blocked(state: StateTangram): TangramResult {
  return { state: { ...state, lastEvent: 'blocked', lastVia: null }, events: ['blocked'] };
}

export function dispatchTangram(state: StateTangram, action: TangramAction): TangramResult {
  if (action.type === 'reset') {
    return { state: createStateTangram(state.seed, tangramConfig(state)), events: ['reset'] };
  }
  if (action.type === 'hint') {
    if (state.status !== 'playing') return blocked(state);
    const index = state.pieces.findIndex((p) => !p.locked);
    if (index < 0) return blocked(state);
    const piece = state.pieces[index];
    const pose = findTangramTargetPose(state, piece.id);
    const snapped: TangramPieceState = { ...piece, ...pose, locked: true };
    const hints = state.hints + 1;
    const next: StateTangram = { ...state, hints };
    if (next.placed + 1 >= TANGRAM_PIECE_ORDER.length) {
      const pieces = state.pieces.slice();
      pieces[index] = snapped;
      const score = Math.max(100, 700 - hints * 100);
      return {
        state: {
          ...next,
          pieces,
          placed: next.placed + 1,
          score,
          status: 'done',
          lastEvent: 'win',
          lastPiece: piece.id,
          lastVia: 'hint',
        },
        events: ['hint', 'win'],
      };
    }
    return applySnap(next, index, snapped, 'hint', 'hint', ['hint']);
  }
  const idx = pieceIndex(state, action.id);
  if (idx < 0) return blocked(state);
  const piece = state.pieces[idx];
  if (piece.locked) return blocked(state);

  if (action.type === 'move') {
    if (!Number.isFinite(action.x) || !Number.isFinite(action.y)) return blocked(state);
    const x = Math.min(TANGRAM_WORKSPACE.width, Math.max(0, action.x));
    const y = Math.min(TANGRAM_WORKSPACE.height, Math.max(0, action.y));
    return withPiecePatch(state, idx, { ...piece, x, y }, 'move');
  }
  if (action.type === 'rotate') {
    const delta = action.delta ?? 45;
    const rot = (((piece.rot + delta) % 360) + 360) % 360;
    const rotated = { ...piece, rot };
    const snapped = snapPieceIfPossible(state, rotated);
    if (snapped) return applySnap(state, idx, snapped, 'rotate', 'snap', ['rotate', 'snap']);
    return withPiecePatch(state, idx, rotated, 'rotate', 'rotate');
  }
  if (action.type === 'flip') {
    const flipped = { ...piece, flip: !piece.flip };
    const snapped = snapPieceIfPossible(state, flipped);
    if (snapped) return applySnap(state, idx, snapped, 'rotate', 'flip', ['flip', 'snap']);
    return withPiecePatch(state, idx, flipped, 'flip', 'rotate');
  }
  if (action.type === 'drop') {
    const snapped = snapPieceIfPossible(state, piece);
    if (snapped) return applySnap(state, idx, snapped, 'drag', 'snap', ['snap']);
    return withPiecePatch(state, idx, piece, 'drop', 'drag');
  }
  return blocked(state);
}

/** 已锁定板块数 / 总板数，便于 HUD 直接展示。 */
export function tangramProgress(state: StateTangram): { placed: number; total: number; locked: TangramPieceId[] } {
  return {
    placed: state.placed,
    total: TANGRAM_PIECE_ORDER.length,
    locked: state.pieces.filter((p) => p.locked).map((p) => p.id),
  };
}

/** 当前剪影的轮廓多边形（按目标各块顶点凸包近似：仅用于 UI 画外轮廓辅助线）。 */
export function tangramSilhouetteHull(state: StateTangram): Point[] {
  const pts: Point[] = [];
  for (const id of TANGRAM_PIECE_ORDER) pts.push(...state.targets[id]);
  // Andrew monotone chain 凸包（几何剪影均为凸集或接近凸，外轮廓用于发射淡背景）
  const sorted = pts.slice().sort((a, b) => (Math.abs(a.x - b.x) > EPS ? a.x - b.x : a.y - b.y));
  const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Point[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Point[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}