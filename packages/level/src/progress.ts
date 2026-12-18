import type {
  ClearOutcome,
  ClearResult,
  LevelEntry,
  LevelPack,
  LevelPackIssue,
  LevelProgress,
  LevelRecord,
  PackSummary,
  UnlockMode,
} from './types';

export function createProgress(): LevelProgress {
  return { version: 1, records: {} };
}

/** Structural check for an authored pack. Returns one issue per problem found. */
export function validateLevelPack<T>(pack: LevelPack<T>): LevelPackIssue[] {
  const issues: LevelPackIssue[] = [];
  if (!pack.id.trim()) issues.push({ index: -1, message: 'pack id is empty' });
  if (pack.levels.length === 0) issues.push({ index: -1, message: 'pack has no levels' });
  const seen = new Set<string>();
  pack.levels.forEach((level, index) => {
    if (!level.id.trim()) issues.push({ index, message: 'level id is empty' });
    else if (seen.has(level.id)) issues.push({ index, message: `duplicate level id: ${level.id}` });
    seen.add(level.id);
    if (!level.name.trim()) issues.push({ index, message: 'level name is empty' });
    if (level.data === undefined || level.data === null) issues.push({ index, message: 'level data is missing' });
  });
  return issues;
}

export function levelIndex(pack: LevelPack, levelId: string): number {
  return pack.levels.findIndex((l) => l.id === levelId);
}

export function findLevel<T>(pack: LevelPack<T>, levelId: string): LevelEntry<T> | undefined {
  return pack.levels.find((l) => l.id === levelId);
}

/** Sequential packs unlock a level once the previous one has been cleared. */
export function isLevelUnlocked(pack: LevelPack, progress: LevelProgress, levelId: string, mode: UnlockMode = 'sequential'): boolean {
  if (mode === 'all') return true;
  const idx = levelIndex(pack, levelId);
  if (idx < 0) return false;
  if (idx === 0) return true;
  const prev = pack.levels[idx - 1];
  return Boolean(prev && progress.records[prev.id]);
}

export function unlockedLevelIds(pack: LevelPack, progress: LevelProgress, mode: UnlockMode = 'sequential'): string[] {
  return pack.levels.filter((l) => isLevelUnlocked(pack, progress, l.id, mode)).map((l) => l.id);
}

/**
 * Records a clear. Stars never go down; move/time bests only improve. Returns a new
 * progress object — the input is not mutated (safe for reactive stores).
 */
export function recordClear(progress: LevelProgress, levelId: string, clear: ClearResult, now = Date.now()): ClearOutcome {
  const prev = progress.records[levelId];
  const stars = Math.max(1, Math.min(3, Math.round(clear.stars))) as 1 | 2 | 3;
  const firstClear = !prev;
  const prevStars = prev?.stars ?? 0;
  const prevMoves = prev?.bestMoves;
  const prevMs = prev?.bestMs;

  const betterMoves = clear.moves !== undefined && Number.isFinite(clear.moves) && (prevMoves === undefined || clear.moves < prevMoves);
  const betterMs = clear.ms !== undefined && Number.isFinite(clear.ms) && (prevMs === undefined || clear.ms < prevMs);

  const next: LevelRecord = {
    stars: Math.max(prevStars, stars) as 1 | 2 | 3,
    completedAt: prev?.completedAt ?? now,
    clears: (prev?.clears ?? 0) + 1,
  };
  const bestMoves = betterMoves ? clear.moves : prevMoves;
  const bestMs = betterMs ? clear.ms : prevMs;
  if (bestMoves !== undefined) next.bestMoves = bestMoves;
  if (bestMs !== undefined) next.bestMs = bestMs;

  const records = { ...progress.records, [levelId]: next };
  return {
    progress: { ...progress, records, lastPlayed: levelId },
    improved: firstClear || stars > prevStars || betterMoves || betterMs,
    firstClear,
  };
}

export function starsForMoves(moves: number, par: number, maxMoves: number): 1 | 2 | 3 {
  if (moves <= par) return 3;
  if (moves <= maxMoves) return 2;
  return 1;
}

export function starsForTime(ms: number, parMs: number, maxMs: number): 1 | 2 | 3 {
  if (ms <= parMs) return 3;
  if (ms <= maxMs) return 2;
  return 1;
}

export function packSummary(pack: LevelPack, progress: LevelProgress, mode: UnlockMode = 'sequential'): PackSummary {
  let completed = 0;
  let stars = 0;
  for (const l of pack.levels) {
    const rec = progress.records[l.id];
    if (rec) {
      completed++;
      stars += rec.stars;
    }
  }
  const next = pack.levels.find((l) => !progress.records[l.id] && isLevelUnlocked(pack, progress, l.id, mode));
  return {
    total: pack.levels.length,
    completed,
    stars,
    maxStars: pack.levels.length * 3,
    nextLevelId: next?.id,
  };
}

/** Defensive parse of stored progress JSON; corrupt data yields a fresh progress. */
export function parseProgress(raw: unknown): LevelProgress {
  const fresh = createProgress();
  if (!raw || typeof raw !== 'object') return fresh;
  const obj = raw as { version?: unknown; records?: unknown; lastPlayed?: unknown };
  if (obj.version !== 1 || !obj.records || typeof obj.records !== 'object') return fresh;
  const records: Record<string, LevelRecord> = {};
  for (const [id, value] of Object.entries(obj.records as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue;
    const r = value as Partial<LevelRecord>;
    const stars = r.stars === 1 || r.stars === 2 || r.stars === 3 ? r.stars : null;
    if (!stars) continue;
    const rec: LevelRecord = {
      stars,
      completedAt: typeof r.completedAt === 'number' && Number.isFinite(r.completedAt) ? r.completedAt : 0,
      clears: typeof r.clears === 'number' && r.clears > 0 ? Math.floor(r.clears) : 1,
    };
    if (typeof r.bestMoves === 'number' && Number.isFinite(r.bestMoves)) rec.bestMoves = r.bestMoves;
    if (typeof r.bestMs === 'number' && Number.isFinite(r.bestMs)) rec.bestMs = r.bestMs;
    records[id] = rec;
  }
  return {
    version: 1,
    records,
    lastPlayed: typeof obj.lastPlayed === 'string' ? obj.lastPlayed : undefined,
  };
}

/** Stable storage slots for a template's progress. Prefix with SaveStore's own prefix. */
export function progressSlot(templateKey: string): string {
  return `${templateKey}:levels`;
}