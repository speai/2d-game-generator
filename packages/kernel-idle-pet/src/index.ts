export type PetKind = 'cat' | 'dog' | 'rabbit';
export type PetTheme = 'cozy' | 'garden';

export interface ConfigIdlePet {
  pet: PetKind;
  theme: PetTheme;
}

export const PET_KIND_LABEL: Record<PetKind, string> = {
  cat: '小猫',
  dog: '小狗',
  rabbit: '小兔',
};

export const PET_THEME_LABEL: Record<PetTheme, string> = {
  cozy: '暖屋',
  garden: '花园',
};

/** XP thresholds for levels 1..5. Reaching the last threshold grows the pet up. */
export const PET_LEVEL_XP = [0, 12, 30, 55, 80] as const;

export const PET_LEVEL_NAMES = ['幼崽', '俏皮', '机灵', '懂事', '贴心伙伴'] as const;

export const PET_GROW_XP = PET_LEVEL_XP[PET_LEVEL_XP.length - 1] as number;

export const PET_STAT_MAX = 100;

export type PetCareKind = 'feed' | 'play' | 'clean';

export type ActionIdlePet =
  | { type: 'care'; kind: PetCareKind }
  | { type: 'sleep' }
  | { type: 'tick'; ms: number }
  | { type: 'reset' };

export type PetEvent = '' | 'feed' | 'play' | 'clean' | 'sleep' | 'wake' | 'refuse' | 'grown' | 'reset';

export interface StateIdlePet {
  pet: PetKind;
  theme: PetTheme;
  /** 0..100 meters. */
  satiety: number;
  mood: number;
  hygiene: number;
  energy: number;
  sleeping: boolean;
  xp: number;
  level: number;
  careCount: number;
  elapsedMs: number;
  status: 'playing' | 'grown';
  endedReason: '' | 'grown';
  lastEvent: PetEvent;
  lastGain: number;
  lastLevelUp: boolean;
  /** Which care action was refused (when lastEvent === 'refuse'). */
  lastRefuse: '' | PetCareKind | 'sleep';
}

export interface ResultIdlePet {
  state: StateIdlePet;
  events: string[];
}

export function normalizeConfigIdlePet(raw: unknown): ConfigIdlePet {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const pet: PetKind = g.pet === 'dog' || g.pet === 'rabbit' || g.pet === 'cat' ? g.pet : 'cat';
  const theme: PetTheme = g.theme === 'garden' ? 'garden' : 'cozy';
  return { pet, theme };
}

export function petLevelForXp(xp: number): number {
  let level = 1;
  for (let i = 0; i < PET_LEVEL_XP.length; i++) {
    if (xp >= (PET_LEVEL_XP[i] as number)) level = i + 1;
  }
  return Math.min(level, PET_LEVEL_XP.length);
}

export function petLevelName(level: number): string {
  const idx = Math.max(0, Math.min(PET_LEVEL_NAMES.length - 1, Math.floor(level) - 1));
  return PET_LEVEL_NAMES[idx] as string;
}

export type PetMood = 'sleeping' | 'happy' | 'calm' | 'sad';

export function petMood(state: Pick<StateIdlePet, 'sleeping' | 'satiety' | 'mood' | 'hygiene' | 'energy'>): PetMood {
  if (state.sleeping) return 'sleeping';
  const values = [state.satiety, state.mood, state.hygiene, state.energy];
  const min = Math.min(...values);
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  if (min < 25) return 'sad';
  if (avg >= 70) return 'happy';
  return 'calm';
}

function clampStat(value: number): number {
  return Math.max(0, Math.min(PET_STAT_MAX, Math.round(value * 100) / 100));
}

export function createStateIdlePet(raw?: unknown): StateIdlePet {
  const config = normalizeConfigIdlePet(raw);
  return {
    pet: config.pet,
    theme: config.theme,
    satiety: 70,
    mood: 70,
    hygiene: 70,
    energy: 80,
    sleeping: false,
    xp: 0,
    level: 1,
    careCount: 0,
    elapsedMs: 0,
    status: 'playing',
    endedReason: '',
    lastEvent: '',
    lastGain: 0,
    lastLevelUp: false,
    lastRefuse: '',
  };
}

function refused(state: StateIdlePet, kind: PetCareKind | 'sleep'): ResultIdlePet {
  return {
    state: {
      ...state,
      lastEvent: 'refuse',
      lastGain: 0,
      lastLevelUp: false,
      lastRefuse: kind,
    },
    events: ['refuse'],
  };
}

function careGain(deficit: number): number {
  return Math.max(1, Math.round(deficit / 12));
}

function finishCare(state: StateIdlePet, kind: PetCareKind, patch: Partial<StateIdlePet>, gain: number): ResultIdlePet {
  const xp = state.xp + gain;
  const level = petLevelForXp(xp);
  const leveled = level > state.level;
  const grown = xp >= PET_GROW_XP;
  const events: string[] = [kind];
  if (leveled) events.push('levelup');
  if (grown) events.push('grown');
  return {
    state: {
      ...state,
      ...patch,
      satiety: clampStat(patch.satiety ?? state.satiety),
      mood: clampStat(patch.mood ?? state.mood),
      hygiene: clampStat(patch.hygiene ?? state.hygiene),
      energy: clampStat(patch.energy ?? state.energy),
      xp,
      level,
      careCount: state.careCount + 1,
      status: grown ? 'grown' : 'playing',
      endedReason: grown ? 'grown' : '',
      lastEvent: grown ? 'grown' : kind,
      lastGain: gain,
      lastLevelUp: leveled,
      lastRefuse: '',
    },
    events,
  };
}

export function dispatchIdlePet(state: StateIdlePet, action: ActionIdlePet): ResultIdlePet {
  if (action.type === 'reset') {
    return {
      state: {
        ...createStateIdlePet({ pet: state.pet, theme: state.theme }),
        lastEvent: 'reset',
        lastGain: 0,
        lastLevelUp: false,
        lastRefuse: '',
      },
      events: ['reset'],
    };
  }
  if (state.status !== 'playing') return { state, events: [] };

  if (action.type === 'tick') {
    const ms = Math.max(0, Math.floor(Number(action.ms) || 0));
    if (!ms) return { state, events: [] };
    const minutes = ms / 60_000;
    const sleeping = state.sleeping;
    const satiety = clampStat(state.satiety - (sleeping ? 2.5 : 5) * minutes);
    const mood = clampStat(state.mood - (sleeping ? 1.5 : 4.5) * minutes);
    const hygiene = clampStat(state.hygiene - (sleeping ? 2 : 3.5) * minutes);
    const energy = clampStat(state.energy + (sleeping ? 18 : -4.5) * minutes);
    return { state: { ...state, satiety, mood, hygiene, energy, elapsedMs: state.elapsedMs + ms }, events: [] };
  }

  if (action.type === 'sleep') {
    if (state.sleeping) {
      return { state: { ...state, sleeping: false, lastEvent: 'wake', lastGain: 0, lastLevelUp: false, lastRefuse: '' }, events: ['wake'] };
    }
    return { state: { ...state, sleeping: true, lastEvent: 'sleep', lastGain: 0, lastLevelUp: false, lastRefuse: '' }, events: ['sleep'] };
  }

  if (action.type !== 'care') return { state, events: [] };
  const kind = action.kind;
  if (kind !== 'feed' && kind !== 'play' && kind !== 'clean') return { state, events: [] };
  if (state.sleeping) return refused(state, kind);

  if (kind === 'feed') {
    if (state.satiety >= 95) return refused(state, 'feed');
    const gain = careGain(100 - state.satiety);
    return finishCare(
      state,
      'feed',
      { satiety: state.satiety + 24, mood: state.mood + 4, hygiene: state.hygiene - 3 },
      gain,
    );
  }
  if (kind === 'play') {
    if (state.energy < 15) return refused(state, 'play');
    const gain = careGain(100 - state.mood);
    return finishCare(
      state,
      'play',
      { mood: state.mood + 22, energy: state.energy - 14, satiety: state.satiety - 6, hygiene: state.hygiene - 4 },
      gain,
    );
  }
  if (state.hygiene >= 95) return refused(state, 'clean');
  const gain = careGain(100 - state.hygiene);
  return finishCare(state, 'clean', { hygiene: state.hygiene + 28, mood: state.mood + 2 }, gain);
}

export function idlePetSignature(state: Pick<StateIdlePet, 'pet' | 'theme'>): string {
  return `${state.pet}:${state.theme}`;
}