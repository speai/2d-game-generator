import { describe, expect, it } from 'vitest';
import {
  extractCatalogEntry,
  listTemplates,
  makeCatalogEntry,
  makePlaceholderIcon,
  patchAdaptSmoke,
  patchBuildRuntimes,
  patchCatalogTs,
  patchI18nTs,
  patchRecordEntry,
  patchRootBuildScript,
  patchRuntimeViteConfig,
  patchTemplateIdUnion,
  resolveTemplate,
} from '../../../scripts/create-game.mjs';

const catalogFixture = `export type TemplateId =
  | '2048'
  | 'link';

export type TemplateCategory = 'merge' | 'arcade' | 'puzzle' | 'board' | 'quiz' | 'casual';

export const TEMPLATE_CATEGORY: Record<TemplateId, TemplateCategory> = {
  '2048': 'merge',
  link: 'puzzle',
};

export const TEMPLATE_KEYWORDS: Record<TemplateId, readonly string[]> = {
  '2048': ['2048', '数字'],
  link: ['连连看'],
};

export const TEMPLATES: readonly TemplateSpec[] = [
  {
    id: '2048',
    runtime: '2048.js',
    name: '数字合并',
    summary: '滑动合并',
    features: ['滑动'],
    defName: '2048',
    defTagline: '滑动合并，冲击 2048',
    defDescription: '合并数字',
    glyph: '2',
    options: [],
    toGameConfig: (a) => ({ size: Number(a.size) }),
  },
  {
    id: 'link',
    runtime: 'link.js',
    name: '连连看',
    summary: '连一对',
    features: ['连线'],
    defName: '连连看',
    defTagline: '两个相同图案',
    defDescription: '经典连连看',
    glyph: '连',
    options: [],
    toGameConfig: (a) => ({ size: a.size }),
  },
];

export interface UpcomingSpec {
  name: string;
}
`;

const adaptFixture = `const GAMES = [
  ['2048', 'demo-2048', '#stage'],
  ['link', 'grid-link', '#board'],
].map(([id, dir, main]) => ({ id, main, url: 'x' }));`;

const runtimesFixture = `const TEMPLATES = [
  { app: 'apps/demo-2048', out: 'apps/studio/public/runtimes/2048.js' },
  { app: 'apps/grid-link', out: 'apps/studio/public/runtimes/link.js' },
];

const viteBin = [];`;

const pkgFixture = JSON.stringify({ scripts: { build: 'npm run build -w @games/demo-2048 && npm run build -w @games/studio' } });

describe('create-game CLI helpers', () => {
  it('lists and resolves templates by id, app dir, or grid- alias', () => {
    const templates = listTemplates(catalogFixture, adaptFixture);
    expect(templates).toHaveLength(2);
    expect(resolveTemplate(templates, 'grid-2048')?.app).toBe('demo-2048');
    expect(resolveTemplate(templates, 'demo-2048')?.id).toBe('2048');
    expect(resolveTemplate(templates, '2048')?.runtime).toBe('2048');
    expect(resolveTemplate(templates, 'nope')).toBeNull();
  });

  it('extracts one catalog entry without touching neighbours', () => {
    const entry = extractCatalogEntry(catalogFixture, '2048');
    expect(entry).toContain("id: '2048'");
    expect(entry).toContain("toGameConfig: (a) => ({ size: Number(a.size) })");
    expect(entry).not.toContain("id: 'link'");
    expect(extractCatalogEntry(catalogFixture, 'missing')).toBeNull();
  });

  it('patches union, category, keywords and appends the cloned entry', () => {
    const out = patchCatalogTs(catalogFixture, {
      baseId: '2048',
      baseRuntime: '2048',
      id: 'my-2048',
      name: '我的2048',
      tagline: '我的副标题',
      description: '我的描述',
    });
    expect(out).toContain("  | 'my-2048';\n\nexport type TemplateCategory");
    expect(out).toContain("  'my-2048': 'merge',");
    expect(out).toContain("'my-2048': ['我的2048', 'my-2048', '模板', '自定义'],");
    expect(out).toContain("    id: 'my-2048',\n    runtime: 'my-2048.js',");
    expect(out).toContain("    name: '我的2048',");
    expect(out).toContain("    defTagline: '我的副标题',");
    expect(out).toContain("    defDescription: '我的描述',");
    expect(out).toContain("    glyph: '我',");
    expect(out.match(/id: 'my-2048'/g)).toHaveLength(1);
    expect(out.indexOf("id: 'my-2048'")).toBeGreaterThan(out.indexOf("id: 'link'"));
    expect(out).toContain('export interface UpcomingSpec');
  });

  it('escapes single quotes in generated TypeScript strings', () => {
    const entry = makeCatalogEntry(extractCatalogEntry(catalogFixture, '2048') ?? '', {
      baseId: '2048',
      baseRuntime: '2048.js',
      id: 'bobs',
      name: "Bob's Game",
      tagline: "it's fine",
      description: 'd',
    });
    expect(entry).toContain("defName: 'Bob\\'s Game',");
    expect(entry).toContain("defTagline: 'it\\'s fine',");
  });

  it('adds a template id to the union and a record entry', () => {
    const union = patchTemplateIdUnion(catalogFixture, 'my-game');
    expect(union).toContain("  | 'link'\n  | 'my-game';\n\nexport type TemplateCategory");
    const rec = patchRecordEntry(catalogFixture, 'TEMPLATE_CATEGORY', 'my-game', "'casual'");
    expect(rec).toContain("  link: 'puzzle',\n  'my-game': 'casual',\n};");
  });

  it('patches runtime, adapt GAMES and root build script', () => {
    const rt = patchBuildRuntimes(runtimesFixture, 'my-2048');
    expect(rt).toContain("  { app: 'apps/my-2048', out: 'apps/studio/public/runtimes/my-2048.js' },\n];\n\nconst viteBin");
    const ad = patchAdaptSmoke(adaptFixture, 'my-2048', '#stage');
    expect(ad).toContain("  ['2048', 'demo-2048', '#stage'],\n  ['link', 'grid-link', '#board'],\n  ['my-2048', 'my-2048', '#stage'],\n].map(");
    const pkg = patchRootBuildScript(pkgFixture, 'my-2048');
    expect(pkg).toContain('npm run build -w @games/my-2048 && npm run build -w @games/studio');
    expect(patchRootBuildScript(pkg, 'my-2048')).toBe(pkg);
  });

  it('appends a fallback EN_TEMPLATES entry for the cloned template', () => {
    const i18nFixture = `export const EN_TEMPLATES: Record<TemplateId, TemplateCopy> = {
  '2048': { name: '2048', tagline: 't', description: 'd' },
};

/** English labels for every option key used in catalog.ts. */
export const EN_OPTION_LABELS = {};`;
    const out = patchI18nTs(i18nFixture, { id: 'my-block', name: "Bob's", tagline: '副标题', description: '描述' });
    expect(out).toContain("  '2048': { name: '2048', tagline: 't', description: 'd' },\n  'my-block': { name: 'Bob\\'s', tagline: '副标题', description: '描述' },\n};");
    expect(out).toContain('/** English labels for every option key used in catalog.ts. */');
    expect(() => patchI18nTs(i18nFixture, { id: '2048', name: 'x', tagline: '', description: '' })).toThrow(/already/);
  });

  it('rewrites runtime output fileName and IIFE global name', () => {
    const viteFixture = `/** Output: apps/studio/public/runtimes/block.js */
export default defineConfig({
  build: {
    lib: { name: 'GameBlockRuntime', formats: ['iife'], fileName: () => 'block.js' },
  },
});`;
    const out = patchRuntimeViteConfig(viteFixture, 'my-block');
    expect(out).toContain("fileName: () => 'my-block.js'");
    expect(out).toContain("name: 'GameMyBlockRuntime'");
    expect(out).toContain('Output: apps/studio/public/runtimes/my-block.js');
    expect(out).not.toContain("'block.js'");
    expect(() => patchRuntimeViteConfig('export default {}', 'x')).toThrow(/fileName/);
  });

  it('refuses duplicate registrations', () => {
    expect(() => patchBuildRuntimes(runtimesFixture.replace('grid-link', 'grid-link'), 'grid-link')).toThrow(/already/);
    expect(() => patchCatalogTs(catalogFixture, { baseId: '2048', baseRuntime: '2048', id: 'link', name: 'x', tagline: '', description: '' })).toThrow(/already/);
  });

  it('renders an escaped placeholder SVG icon', () => {
    const svg = makePlaceholderIcon('<我的>', 'noir', '#0c0f15');
    expect(svg).toContain('fill="#0c0f15"');
    expect(svg).toContain('&lt;');
    expect(svg).not.toContain('<我');
    expect(svg).toContain('fill="#ffffff"');
  });
});