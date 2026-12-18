export {
  kernelDodge,
  normalizeConfigDodge,
  DODGE_PRESETS,
  WORLD_W,
  WORLD_H,
  BIRD_X,
  BIRD_R,
  GROUND_H,
  GROUND_Y,
  PIPE_W,
  SLICE_MS,
  GAP_MARGIN_TOP,
  GAP_MARGIN_BOTTOM,
  KERNEL_ID,
  KERNEL_VERSION,
} from './kernel';
export type { DodgePreset } from './kernel';
export type {
  CommandDodge,
  ConfigDodge,
  DodgeDeathCause,
  DodgeDifficulty,
  DodgePipe,
  DodgeStatus,
  EventDodge,
  StateDodge,
} from './types';