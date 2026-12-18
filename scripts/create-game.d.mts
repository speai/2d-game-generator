export const THEMES: string[];
export interface TemplateInfo {
  id: string;
  app: string;
  main: string;
  runtime: string;
}
export function listTemplates(catalogSrc: string, adaptSrc: string): TemplateInfo[];
export function resolveTemplate(templates: TemplateInfo[], input: string): TemplateInfo | null;
export function extractCatalogEntry(src: string, templateId: string): string | null;
export function patchTemplateIdUnion(src: string, id: string): string;
export function patchRecordEntry(src: string, exportName: string, id: string, entryValue: string): string;
export function makeCatalogEntry(baseEntry: string, opts: { baseId: string; baseRuntime: string; id: string; name: string; tagline: string; description: string }): string;
export function patchCatalogTs(src: string, opts: { baseId: string; baseRuntime: string; id: string; name: string; tagline: string; description: string }): string;
export function patchI18nTs(src: string, opts: { id: string; name: string; tagline: string; description: string }): string;
export function patchBuildRuntimes(src: string, id: string): string;
export function patchAdaptSmoke(src: string, id: string, mainSelector: string): string;
export function patchRootBuildScript(pkgSrc: string, id: string): string;
export function patchRuntimeViteConfig(src: string, id: string): string;
export function makePlaceholderIcon(name: string, theme: string, themeColor: string): string;
export function createGame(opts: { root: string; template: string; id: string; name: string; theme?: string; tagline?: string; desc?: string }): { appDir: string; base: TemplateInfo; runtime: string; theme: string };