#!/usr/bin/env node
// Scaffold a new white-label game app from an existing template.
//
//   npm run create-game -- --template grid-2048 --name "我的2048" --id my-2048 --theme noir
//   npm run create-game -- --list
//
// What it does:
//   1) copies apps/<base> → apps/<id> (excluding node_modules/dist)
//   2) renames the workspace package to @games/<id> and rewrites game.config.json brand
//   3) writes a placeholder icon public/icon.svg
//   4) registers the new app in scripts/build-runtimes.mjs, apps/studio/src/catalog.ts
//      and scripts/adapt-smoke.mjs GAMES, plus the root "build" script
//
// It does NOT run npm install for you (prints the next commands instead).

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const THEMES = ['cream', 'noir', 'mint', 'sakura', 'midnight', 'ember'];

const ID_RE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

function lineValue(src, key) {
  const m = new RegExp(`^\\s*${key}:\\s*'([^']*)'`, 'm').exec(src);
  return m ? m[1] : '';
}

function quoteTs(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Every template discoverable from adapt-smoke.mjs GAMES + catalog.ts. */
export function listTemplates(catalogSrc, adaptSrc) {
  const games = [...adaptSrc.matchAll(/\['([^']+)', '([^']+)', '([^']+)'\]/g)].map((m) => ({
    id: m[1],
    app: m[2],
    main: m[3],
  }));
  const out = [];
  for (const g of games) {
    const runtime = lineValue(extractCatalogEntry(catalogSrc, g.id) ?? '', 'runtime') || `${g.id}.js`;
    out.push({ ...g, runtime: runtime.replace(/\.js$/, '') });
  }
  return out;
}

/** Resolve aliases: full app dir, template id, or `grid-<id>`. */
export function resolveTemplate(templates, input) {
  const needle = String(input ?? '').trim();
  if (!needle) return null;
  return (
    templates.find((t) => t.app === needle || t.id === needle || t.app === `grid-${needle}` || `grid-${t.id}` === needle) ??
    null
  );
}

/** Extract the exact `  { ... },` object literal for one template from catalog.ts. */
export function extractCatalogEntry(src, templateId) {
  const marker = `  {\n    id: '${templateId}',`;
  const start = src.indexOf(marker);
  if (start < 0) return null;
  const end = src.indexOf('\n  },\n', start);
  if (end < 0) return null;
  return src.slice(start, end + '\n  },'.length);
}

/** Add a template id to the TemplateId union type. */
export function patchTemplateIdUnion(src, id) {
  const re = /(  \| '[^']+');\n\nexport type TemplateCategory/;
  if (!re.test(src)) throw new Error('catalog.ts: TemplateId union boundary not found');
  return src.replace(re, `$1\n  | '${quoteTs(id)}';\n\nexport type TemplateCategory`);
}

/** Add an entry to TEMPLATE_CATEGORY or TEMPLATE_KEYWORDS record literals. */
export function patchRecordEntry(src, exportName, id, entryValue) {
  const marker = `export const ${exportName}: Record<TemplateId, `;
  const start = src.indexOf(marker);
  if (start < 0) throw new Error(`catalog.ts: ${exportName} not found`);
  const open = src.indexOf('= {', start);
  const close = src.indexOf('\n};', open);
  if (open < 0 || close < 0) throw new Error(`catalog.ts: ${exportName} block end not found`);
  const before = src.slice(0, close);
  const tail = src.slice(close);
  return `${before}\n  '${quoteTs(id)}': ${entryValue},\n${tail.slice(1)}`;
}

/** Clone the base template object literal and rewrite its identity fields. */
export function makeCatalogEntry(baseEntry, opts) {
  const { baseId, baseRuntime, id, name, tagline, description } = opts;
  if (!baseEntry) throw new Error(`catalog.ts: base entry ${baseId} not found`);
  const runtimeFile = baseRuntime.endsWith('.js') ? baseRuntime : `${baseRuntime}.js`;
  let entry = baseEntry;
  entry = entry.replace(`    id: '${baseId}',`, `    id: '${quoteTs(id)}',`);
  entry = entry.replace(`    runtime: '${runtimeFile}',`, `    runtime: '${quoteTs(id)}.js',`);
  entry = entry.replace(/^    name: '[^']*',/m, `    name: '${quoteTs(name)}',`);
  entry = entry.replace(/^    summary: '[^']*',/m, `    summary: '${quoteTs(description)}',`);
  entry = entry.replace(/^    defName: '[^']*',/m, `    defName: '${quoteTs(name)}',`);
  entry = entry.replace(/^    defTagline: '[^']*',/m, `    defTagline: '${quoteTs(tagline)}',`);
  entry = entry.replace(/^    defDescription: '[^']*',/m, `    defDescription: '${quoteTs(description)}',`);
  const glyph = Array.from(name.trim())[0] ?? 'G';
  entry = entry.replace(/^    glyph: '[^']*',/m, `    glyph: '${quoteTs(glyph)}',`);
  return entry;
}

export function patchCatalogTs(src, opts) {
  const baseEntry = extractCatalogEntry(src, opts.baseId);
  if (!baseEntry) throw new Error(`catalog.ts: base template ${opts.baseId} not found`);
  if (extractCatalogEntry(src, opts.id)) throw new Error(`catalog.ts: template id ${opts.id} already registered`);
  const categoryMatch = new RegExp(`^  '${opts.baseId}': '([a-z]+)',$`, 'm').exec(src) ??
    new RegExp(`^  ${opts.baseId}: '([a-z]+)',$`, 'm').exec(src);
  const category = categoryMatch?.[1] ?? 'casual';
  let out = patchTemplateIdUnion(src, opts.id);
  out = patchRecordEntry(out, 'TEMPLATE_CATEGORY', opts.id, `'${category}'`);
  const keywords = [opts.name, opts.id, '模板', '自定义'].filter((v, i, all) => v && all.indexOf(v) === i);
  out = patchRecordEntry(out, 'TEMPLATE_KEYWORDS', opts.id, `[${keywords.map((k) => `'${quoteTs(k)}'`).join(', ')}]`);
  const entry = makeCatalogEntry(baseEntry, opts);
  const close = out.indexOf('\n];\n\nexport interface UpcomingSpec');
  if (close < 0) throw new Error('catalog.ts: TEMPLATES closing boundary not found');
  out = `${out.slice(0, close)}\n${entry}${out.slice(close)}`;
  return out;
}

/** Add a fallback English-slot entry for a newly cloned template (users can refine copy later). */
export function patchI18nTs(src, opts) {
  const { id, name, tagline, description } = opts;
  if (new RegExp(`^  '${id}': \\{`, 'm').test(src)) throw new Error(`i18n.ts: ${id} already registered`);
  const marker = '\n};\n\n/** English labels for every option key';
  const close = src.indexOf(marker);
  if (close < 0) throw new Error('i18n.ts: EN_TEMPLATES closing boundary not found');
  const line = `  '${id}': { name: '${quoteTs(name.slice(0, 20))}', tagline: '${quoteTs(tagline.slice(0, 32))}', description: '${quoteTs(description.slice(0, 90))}' },`;
  return `${src.slice(0, close)}\n${line}${src.slice(close)}`;
}

export function patchBuildRuntimes(src, id) {
  const marker = '\n];\n\nconst viteBin';
  if (!src.includes(marker)) throw new Error('build-runtimes.mjs: TEMPLATES closing boundary not found');
  if (src.includes(`'apps/${id}'`)) throw new Error(`build-runtimes.mjs: ${id} already registered`);
  return src.replace(marker, `\n  { app: 'apps/${id}', out: 'apps/studio/public/runtimes/${id}.js' },\n];\n\nconst viteBin`);
}

export function patchAdaptSmoke(src, id, mainSelector) {
  const marker = '].map(([id, dir, main]) => ({ id, main, url:';
  const at = src.indexOf(marker);
  if (at < 0) throw new Error('adapt-smoke.mjs: GAMES boundary not found');
  if (src.includes(`['${id}', '${id}',`)) throw new Error(`adapt-smoke.mjs: ${id} already registered`);
  return `${src.slice(0, at)}  ['${id}', '${id}', '${mainSelector}'],\n${src.slice(at)}`;
}

export function patchRootBuildScript(pkgSrc, id) {
  const pkg = JSON.parse(pkgSrc);
  const build = pkg.scripts?.build;
  if (typeof build !== 'string') throw new Error('package.json: build script missing');
  const entry = `npm run build -w @games/${id}`;
  if (build.includes(entry)) return pkgSrc;
  const studio = 'npm run build -w @games/studio';
  if (!build.includes(studio)) throw new Error('package.json: studio build step missing');
  pkg.scripts.build = build.replace(studio, `${entry} && ${studio}`);
  return `${JSON.stringify(pkg, null, 2)}\n`;
}

export function patchRuntimeViteConfig(src, id) {
  const name = `Game${id
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')}Runtime`;
  let out = src.replace(/(fileName:\s*\(\)\s*=>\s*')[^']+(')/, `$1${id}.js$2`);
  if (!out.includes(`'${id}.js'`)) throw new Error('vite.runtime.config.ts: fileName output not found');
  out = out.replace(/(name:\s*')[^']+(')/, `$1${name}$2`);
  out = out.replace(/(Output:\s*apps\/studio\/public\/runtimes\/)[^\s*]+(\.js)/, `$1${id}$2`);
  return out;
}

export function makePlaceholderIcon(name, theme, themeColor) {
  const glyph = escapeXml(Array.from(name.trim())[0] ?? 'G');
  const ink = theme === 'noir' || theme === 'midnight' || theme === 'ember' ? '#ffffff' : '#1b1405';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">` +
    `<rect width="128" height="128" rx="28" fill="${escapeXml(themeColor)}"/>` +
    `<text x="64" y="68" text-anchor="middle" dominant-baseline="central" font-family="system-ui,sans-serif" ` +
    `font-size="62" font-weight="800" fill="${ink}">${glyph}</text>` +
    `</svg>\n`
  );
}

function ensureTrailingNewline(text) {
  return text.endsWith('\n') ? text : `${text}\n`;
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      out[key] = next;
      i++;
    } else {
      out[key] = true;
    }
  }
  return out;
}

function readText(path) {
  return readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
}

export function createGame({ root, template, id, name, theme, tagline, desc }) {
  const catalogPath = join(root, 'apps', 'studio', 'src', 'catalog.ts');
  const adaptPath = join(root, 'scripts', 'adapt-smoke.mjs');
  const runtimesPath = join(root, 'scripts', 'build-runtimes.mjs');
  const catalogSrc = readText(catalogPath);
  const adaptSrc = readText(adaptPath);
  const runtimesSrc = readText(runtimesPath);
  const pkgPath = join(root, 'package.json');
  const pkgSrc = readText(pkgPath);

  const templates = listTemplates(catalogSrc, adaptSrc);
  const base = resolveTemplate(templates, template);
  if (!base) throw new Error(`未知模板：${template}（用 --list 查看可用模板）`);

  const cleanId = String(id ?? '').trim();
  if (!ID_RE.test(cleanId) || cleanId.length > 32) {
    throw new Error('--id 必须是小写字母开头、由小写字母/数字/连字符组成（如 my-2048），最长 32 位');
  }
  if (existsSync(join(root, 'apps', cleanId))) throw new Error(`apps/${cleanId} 已存在`);
  if (extractCatalogEntry(catalogSrc, cleanId)) throw new Error(`模板 id ${cleanId} 已在 catalog.ts 注册`);

  const cleanName = String(name ?? '').trim();
  if (!cleanName) throw new Error('缺少 --name（例如 --name "我的 2048"）');
  if (cleanName.length > 20) throw new Error('--name 最多 20 个字');
  const cleanTheme = String(theme ?? '').trim();
  if (cleanTheme && !THEMES.includes(cleanTheme)) {
    throw new Error(`--theme 只能是：${THEMES.join(' / ')}`);
  }

  const baseAppDir = join(root, 'apps', base.app);
  if (!existsSync(baseAppDir)) throw new Error(`模板目录不存在：apps/${base.app}`);
  const baseConfig = JSON.parse(readFileSync(join(baseAppDir, 'game.config.json'), 'utf8'));
  const finalTheme = cleanTheme || baseConfig.defaultTheme || 'cream';
  const finalTagline = tagline ? String(tagline).slice(0, 32) : String(baseConfig.tagline ?? '');
  const finalDesc = desc ? String(desc).slice(0, 90) : String(baseConfig.description ?? '');

  // 1) copy app shell
  const appDir = join(root, 'apps', cleanId);
  cpSync(baseAppDir, appDir, {
    recursive: true,
    filter: (src) => {
      const rel = src.slice(baseAppDir.length).replace(/\\/g, '/');
      return !rel.startsWith('/node_modules') && !rel.startsWith('/dist') && !rel.startsWith('/.vite');
    },
  });
  const copiedDist = join(appDir, 'dist');
  if (existsSync(copiedDist)) rmSync(copiedDist, { recursive: true, force: true });

  // 2) package + brand config
  const appPkgPath = join(appDir, 'package.json');
  const appPkg = JSON.parse(readFileSync(appPkgPath, 'utf8'));
  appPkg.name = `@games/${cleanId}`;
  writeFileSync(appPkgPath, `${JSON.stringify(appPkg, null, 2)}\n`, 'utf8');

  const themeColors = { ...(baseConfig.themeColors ?? {}) };
  const config = {
    ...baseConfig,
    id: cleanId,
    name: cleanName,
    tagline: finalTagline,
    description: finalDesc,
    defaultTheme: finalTheme,
    themeColors,
    storagePrefix: 'games:',
  };
  writeFileSync(join(appDir, 'game.config.json'), `${JSON.stringify(config, null, 2)}\n`, 'utf8');

  const runtimeVitePath = join(appDir, 'vite.runtime.config.ts');
  writeFileSync(runtimeVitePath, patchRuntimeViteConfig(readText(runtimeVitePath), cleanId), 'utf8');

  // 3) placeholder icon
  const iconDir = join(appDir, 'public');
  mkdirSync(iconDir, { recursive: true });
  writeFileSync(join(iconDir, 'icon.svg'), makePlaceholderIcon(cleanName, finalTheme, themeColors[finalTheme] ?? '#f5a623'), 'utf8');

  // 4) registrations
  writeFileSync(
    catalogPath,
    patchCatalogTs(catalogSrc, {
      baseId: base.id,
      baseRuntime: base.runtime,
      id: cleanId,
      name: cleanName,
      tagline: finalTagline,
      description: finalDesc,
    }),
    'utf8',
  );
  writeFileSync(runtimesPath, patchBuildRuntimes(runtimesSrc, cleanId), 'utf8');
  const i18nPath = join(root, 'apps', 'studio', 'src', 'i18n.ts');
  writeFileSync(i18nPath, patchI18nTs(readText(i18nPath), { id: cleanId, name: cleanName, tagline: finalTagline, description: finalDesc }), 'utf8');
  writeFileSync(adaptPath, patchAdaptSmoke(adaptSrc, cleanId, base.main), 'utf8');
  writeFileSync(pkgPath, patchRootBuildScript(pkgSrc, cleanId), 'utf8');

  return { appDir, base, runtime: `${cleanId}.js`, theme: finalTheme };
}

function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const args = parseArgs(process.argv.slice(2));
  if (args.help || (!args.list && !args.template)) {
    console.log(`用法：
  npm run create-game -- --template <模板> --name "<名称>" --id <my-game> [--theme cream|noir|mint|sakura|midnight|ember] [--tagline "..."] [--desc "..."]
  npm run create-game -- --list
提示：--template 可写 app 目录名（grid-2048/demo-2048/grid-link…）或模板 id（2048/link…）。`);
    process.exit(args.help ? 0 : 1);
  }
  const catalogSrc = readText(join(root, 'apps', 'studio', 'src', 'catalog.ts'));
  const adaptSrc = readText(join(root, 'scripts', 'adapt-smoke.mjs'));
  if (args.list) {
    for (const t of listTemplates(catalogSrc, adaptSrc)) {
      console.log(`${t.id.padEnd(10)} app=apps/${t.app.padEnd(18)} main=${t.main} runtime=${t.runtime}.js`);
    }
    return;
  }
  try {
    const result = createGame({
      root,
      template: args.template,
      id: args.id,
      name: args.name,
      theme: args.theme,
      tagline: args.tagline,
      desc: args.desc,
    });
    console.log(`✓ 已创建 apps/${args.id}（基于 ${result.base.app}，皮肤 ${result.theme}）`);
    console.log(`  已登记：build-runtimes → ${result.runtime} · catalog.ts · adapt-smoke · root build`);
    console.log('下一步：');
    console.log('  npm install');
    console.log(`  npm run build:runtimes && npm run build -w @games/${args.id}`);
    console.log('  npm run typecheck && npm run build -w @games/studio && npm run adapt:smoke');
  } catch (error) {
    console.error(`create-game: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}