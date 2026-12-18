export const ORIENTATIONS: string[];
export const VERSION_RE: RegExp;
export const APP_ID_RE: RegExp;
export const BRIDGE_TAG: string;
export function parseArgs(argv: string[]): Record<string, string | boolean>;
export interface NativeConfig {
  appId: string;
  appName: string;
  version: string;
  orientation: 'unspecified' | 'portrait' | 'landscape';
  themeColor: string;
}
export function mergeNativeConfig(base: Partial<NativeConfig>, patch?: Partial<NativeConfig>): NativeConfig;
export function capacitorConfigFor(cfg: NativeConfig): Record<string, unknown>;
export function injectBridge(html: string): string;
export function patchAndroidManifest(xml: string, orientation: string): string;
export function listApps(root: string): string[];
export function prepareNative(opts: {
  root: string;
  app?: string;
  html?: string;
  sourceDir?: string;
  appId?: string;
  appName?: string;
  version?: string;
  orientation?: string;
  themeColor?: string;
  bridge?: boolean;
}): { shellDir: string; www: string; config: NativeConfig; capacitorConfig: Record<string, unknown>; source: string; manifestPatched: boolean; files: number };