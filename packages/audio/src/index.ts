export { AudioDirector, createAudioPrefs } from './director';
export type { AudioDirectorOptions, ToneOptions } from './director';
export {
  DEFAULT_DUCK_FACTOR,
  DEFAULT_DUCK_FADE_MS,
  DEFAULT_FADE_MS,
  DEFAULT_MASTER_VOLUME,
  DEFAULT_MAX_SFX,
  DEFAULT_MUSIC_PATTERNS,
  DEFAULT_MUSIC_VOLUME,
  DEFAULT_SFX_VOLUME,
  DEFAULT_SYNTH_LIBRARY,
  MAX_CUE_PEAK_GAIN,
  mergeLibrary,
  mergePatterns,
  parseAssetPack,
} from './library';
export { NoopAudioDriver, WebAudioDriver, createDefaultDriver } from './webaudio';
export type {
  AssetPackManifest,
  AudioDriver,
  AudioDriverState,
  AudioPrefsAdapter,
  AudioVoiceHandle,
  MusicHandle,
  MusicNote,
  MusicPattern,
  OscType,
  PlayOptions,
  PlaySampleOptions,
  PlayTonesRequest,
  StartPatternOptions,
  SynthCue,
  SynthLibrary,
  ToneSpec,
  VisibilityDocumentLike,
} from './types';