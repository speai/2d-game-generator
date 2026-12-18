export { createStage, type Stage, type StageOptions } from './stage';
export { FxLayer, type BurstOptions, type FloatTextOptions } from './fx';
export { Shaker } from './shake';
export {
  VirtualStage,
  computeVirtualStage,
  clientToLogical,
  logicalToLocal,
  type VirtualStageMode,
  type VirtualStageInset,
  type VirtualStageSpec,
  type VirtualStageResizeInput,
  type VirtualStageSnapshot,
  type VirtualStagePointer,
  type VirtualStageProbe,
  type HostOffset,
  type Rect as VirtualStageRect,
  type Point as VirtualStagePoint,
} from './virtual-stage';