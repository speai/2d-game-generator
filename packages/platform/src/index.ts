export type {
  PlatformDriver,
  PlatformHapticCue,
  PlatformHapticInput,
  PlatformStorage,
  SharePayload,
  ShareResult,
} from './types';
export { WEB_HAPTIC_PATTERNS, resolveHapticPattern, shareText } from './types';
export { createWebPlatform, type WebHost } from './web';
export {
  createCapacitorPlatform,
  type CapacitorBridge,
  type CapacitorHost,
  type CapacitorPlugins,
} from './capacitor';

import type { PlatformDriver } from './types';
import { createWebPlatform, type WebHost } from './web';
import { createCapacitorPlatform, type CapacitorHost } from './capacitor';

/**
 * Pick the best available driver for the current runtime: Capacitor when the
 * native shell injected `globalThis.Capacitor` on a native platform, otherwise
 * the web/PWA driver.
 */
export function createDefaultPlatform(host?: CapacitorHost & WebHost): PlatformDriver {
  const cap = host?.Capacitor ?? (globalThis as any).Capacitor;
  if (cap) {
    const native = typeof cap.isNativePlatform === 'function' ? Boolean(cap.isNativePlatform()) : Boolean(cap.Plugins);
    if (native) return createCapacitorPlatform(host);
  }
  return createWebPlatform(host);
}