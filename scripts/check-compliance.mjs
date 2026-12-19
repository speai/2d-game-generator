#!/usr/bin/env node
/**
 * 合规门禁（docs/20 名称准入 / 素材准入 / 开源声明的自动检查）
 *
 * 检查项：
 *  1. 已下线历史名称 / 第三方标识不得出现在 shipped 源码、示例、资源与脚本中（合规文档与 CHANGELOG 仅作审计记录，不在扫描范围）。
 *  2. Studio 搜索关键词不得包含第三方商标或强关联词。
 *  3. apps / packages / examples 中不得引用远程脚本、样式、字体、图片；不得使用 @font-face；仓库不得混入外部字体/音频/位图素材（原创 PNG 仅允许 docs/screenshots 与 Capacitor 原创图标目录）。
 *  4. examples/*.html 必须为单文件自包含（2 段内联脚本、无外链 script/stylesheet、配置可解析）。
 *  5. 根 package-lock.json 的外部依赖必须全部使用宽松许可（不允许 GPL/AGPL/LGPL/SSPL 等）。
 *  6. 合规文档与声明文件必须存在（LICENSE、THIRD_PARTY_NOTICES.md、docs/19、docs/20）。
 *
 * 用法：node scripts/check-compliance.mjs [--json]
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const SELF = 'scripts/check-compliance.mjs';
const asJson = process.argv.includes('--json');

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'dist-pages', 'coverage', 'test-results', '.cache', '.turbo', 'android', 'ios', 'build']);
const BINARY_ONLY = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.mp3', '.wav', '.ogg', '.m4a', '.woff', '.woff2', '.ttf', '.otf', '.eot', '.zip', '.apk', '.pdf']);

const ALLOWED_PNG_PREFIXES = ['docs/screenshots/', 'platforms/capacitor/resources/android/'];
const SHIPPED_DIRS = ['apps', 'packages', 'examples', 'scripts', 'platforms/capacitor/resources'];

// 已下线/需规避的第三方标识（大小写不敏感；仅用于 shipped 表面）
const LEGACY_PATTERNS = [
  { re: /\bwordle\b/i, label: 'wordle' },
  { re: /\bsuika\b/i, label: 'suika' },
  { re: /\bsokoban\b/i, label: 'sokoban' },
  { re: /\bsimon\b/i, label: 'simon' },
  { re: /仓库番/, label: '仓库番' },
  { re: /合成大西瓜|合出大西瓜/, label: '合成大西瓜' },
  { re: /泡泡龙/, label: '泡泡龙' },
  { re: /跳一跳/, label: '跳一跳' },
];

// Studio 搜索关键词禁用词（避免把他人商标设置为搜索关键词）
const BANNED_KEYWORDS = new Set([
  '2048', '2248', '俄罗斯方块', '消消乐', 'candy', 'arkanoid', 'bust', '西蒙',
  'wordle', 'suika', 'simon', 'sokoban', '仓库', '仓库番', '泡泡龙', '跳一跳', '合成大西瓜', '合出大西瓜',
]);

// 宽松许可白名单（SPDX 表达式逐 token 检查，允许 AND / OR / WITH）
const ALLOWED_LICENSES = new Set([
  'MIT', 'MIT-0', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'BSD-3-Clause-Clear', 'Apache-2.0',
  '0BSD', 'BlueOak-1.0.0', 'Unlicense', 'CC0-1.0', 'CC-BY-4.0', 'CC-BY-3.0', 'Zlib', 'BSL-1.0', 'Python-2.0',
]);
const BANNED_LICENSE_TOKENS = ['GPL', 'AGPL', 'LGPL', 'SSPL', 'EUPL', 'OSL', 'CPAL', 'CC-BY-NC', 'CC-BY-SA', 'BUSL', 'Elastic-2.0'];

const errors = [];
const warnings = [];
const stats = {};

function fail(rule, message) {
  errors.push({ rule, message });
}
function warn(rule, message) {
  warnings.push({ rule, message });
}
function toPosix(p) {
  return p.split(sep).join('/');
}
function walk(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const ent of entries) {
    if (ent.name === '.DS_Store' || ent.name === 'Thumbs.db') continue;
    const full = join(dir, ent.name);
    if (ent.isDirectory()) {
      if (SKIP_DIRS.has(ent.name)) continue;
      walk(full, out);
    } else if (ent.isFile()) {
      out.push(full);
    }
  }
  return out;
}

// ---------- 1. 历史名称 / 第三方标识 ----------
let scannedTextFiles = 0;
const legacyHits = [];
for (const relDir of SHIPPED_DIRS) {
  const absDir = join(ROOT, relDir);
  if (!existsSync(absDir)) continue;
  for (const file of walk(absDir)) {
    const rel = toPosix(relative(ROOT, file));
    if (rel === SELF) continue;
    const ext = rel.slice(rel.lastIndexOf('.')).toLowerCase();
    if (BINARY_ONLY.has(ext) || ext === '.map' || rel.endsWith('package-lock.json')) continue;
    let text;
    try {
      text = readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    scannedTextFiles += 1;
    for (const { re, label } of LEGACY_PATTERNS) {
      const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
      let m;
      while ((m = g.exec(text)) !== null) {
        const line = text.slice(0, m.index).split('\n').length;
        legacyHits.push({ file: rel, line, label });
        if (legacyHits.length > 50) break;
      }
    }
  }
}
stats.scannedTextFiles = scannedTextFiles;
stats.legacyHits = legacyHits.length;
for (const hit of legacyHits.slice(0, 20)) {
  fail('legacy-name', `${hit.file}:${hit.line} 出现已下线/需规避标识「${hit.label}」`);
}
if (legacyHits.length > 20) warn('legacy-name', `另有 ${legacyHits.length - 20} 处命中未逐条列出`);

// ---------- 2. Studio 搜索关键词 ----------
const catalogPath = join(ROOT, 'apps/studio/src/catalog.ts');
if (!existsSync(catalogPath)) {
  fail('studio-keywords', '缺少 apps/studio/src/catalog.ts');
} else {
  const src = readFileSync(catalogPath, 'utf8');
  const start = src.indexOf('TEMPLATE_KEYWORDS');
  const end = start >= 0 ? src.indexOf('};', start) : -1;
  if (start < 0 || end < 0) {
    fail('studio-keywords', '未能定位 TEMPLATE_KEYWORDS');
  } else {
    const block = src.slice(start, end);
    // 只解析对象的每个模板数组值，避免把模板 ID 键（如 '2048'）误当关键词。
    const entries = [...block.matchAll(/(?:'[^']+'|[A-Za-z][\w-]*)\s*:\s*\[([^\]]*)\]/g)];
    let kwCount = 0;
    for (const entry of entries) {
      const kws = [...entry[1].matchAll(/['"]([^'"]+)['"]/g)].map((m) => m[1]);
      for (const kw of kws) {
        kwCount += 1;
        const hit = [...BANNED_KEYWORDS].find((b) => kw.toLowerCase() === b.toLowerCase());
        if (hit) fail('studio-keywords', `TEMPLATE_KEYWORDS 包含禁用词「${kw}」`);
      }
    }
    if (entries.length === 0) fail('studio-keywords', 'TEMPLATE_KEYWORDS 未解析到关键词数组');
    stats.studioKeywords = kwCount;
  }
}

// ---------- 3. 远程素材 / 字体 / 二进制素材 ----------
const remoteRefs = [];
const fontFaces = [];
const binaryHits = [];
function scanAssets() {
  for (const relDir of ['apps', 'packages', 'examples', 'platforms/capacitor/resources']) {
    const absDir = join(ROOT, relDir);
    if (!existsSync(absDir)) continue;
    for (const file of walk(absDir)) {
      const rel = toPosix(relative(ROOT, file));
      if (rel.endsWith('package-lock.json')) continue;
      // 测试文件允许包含反例断言（例如验证远程 logo URL 会被拒绝）与测试夹具。
      if (/(^|\/)(test|tests|__tests__)\//.test(rel) || /\.(test|spec)\.[cm]?[jt]sx?$/.test(rel)) continue;
      const ext = rel.slice(rel.lastIndexOf('.')).toLowerCase();
      if (BINARY_ONLY.has(ext) || ext === '.map') {
        if (!ext.match(/^\.(png|jpg|jpeg|gif|webp|ico|mp3|wav|ogg|m4a|woff|woff2|ttf|otf|eot|zip|apk|pdf)$/)) continue;
        const allowedPng = ext === '.png' && ALLOWED_PNG_PREFIXES.some((p) => rel.startsWith(p));
        if (!allowedPng) binaryHits.push({ file: rel, reason: '未登记的位图/音频/字体/压缩包素材' });
        continue;
      }
      if (!['.html', '.css', '.svg', '.ts', '.tsx', '.js', '.mjs'].includes(ext)) continue;
      let text;
      try {
        text = readFileSync(file, 'utf8');
      } catch {
        continue;
      }
      const htmlLike = ext === '.html' || ext === '.svg';
      const remoteAttr = htmlLike
        ? /(?:src|href)\s*=\s*["']https?:\/\/(?!www\.w3\.org\/)/i
        : null;
      const remoteCss = /(?:url\(\s*["']?|@import\s+(?:url\()?["']?)https?:\/\/(?!www\.w3\.org\/)/i;
      if ((remoteAttr && remoteAttr.test(text)) || remoteCss.test(text)) {
        remoteRefs.push({ file: rel });
      }
      if (ext !== '.html' && /@font-face\s*\{/.test(text)) {
        fontFaces.push({ file: rel });
      }
    }
  }
}
scanAssets();
stats.remoteRefs = remoteRefs.length;
stats.fontFaces = fontFaces.length;
stats.binaryHits = binaryHits.length;
for (const r of remoteRefs.slice(0, 10)) fail('remote-asset', `${r.file} 引用远程脚本/样式/图片/字体`);
for (const r of fontFaces.slice(0, 10)) fail('font-face', `${r.file} 使用 @font-face（禁止打包/引用外部字体）`);
for (const r of binaryHits.slice(0, 10)) fail('binary-asset', `${r.file}：${r.reason}`);

// ---------- 4. examples 单文件自包含 ----------
const examplesDir = join(ROOT, 'examples');
let exampleCount = 0;
if (!existsSync(examplesDir)) {
  fail('examples', '缺少 examples/ 目录');
} else {
  const examples = readdirSync(examplesDir).filter((f) => f.endsWith('.html')).sort();
  exampleCount = examples.length;
  if (exampleCount === 0) fail('examples', 'examples/ 下没有 HTML 成品');
  for (const name of examples) {
    const html = readFileSync(join(examplesDir, name), 'utf8');
    const externalScript = /<script[^>]+\bsrc\s*=/i.test(html);
    const externalCss = /<link[^>]+rel=["']?stylesheet/i.test(html);
    const inlineScripts = (html.match(/<script(?:\s[^>]*)?>/gi) ?? []).length;
    const cfgMatch = /window\.__GAME_CONFIG__=(\{.*?\});<\/script>/s.exec(html);
    let cfgOk = false;
    if (cfgMatch) {
      try {
        const cfg = JSON.parse(cfgMatch[1]);
        cfgOk = Boolean(cfg && typeof cfg === 'object' && cfg.brand && cfg.game);
      } catch {
        cfgOk = false;
      }
    }
    if (externalScript || externalCss) fail('examples', `examples/${name} 不是单文件自包含（含外链 script/stylesheet）`);
    if (inlineScripts < 2) fail('examples', `examples/${name} 内联脚本不足 2 段（实际 ${inlineScripts}）`);
    if (!cfgOk) fail('examples', `examples/${name} 缺少可解析的 window.__GAME_CONFIG__`);
  }
}
stats.examples = exampleCount;

// ---------- 5. 依赖许可 ----------
const lockPath = join(ROOT, 'package-lock.json');
let depCount = 0;
if (!existsSync(lockPath)) {
  fail('licenses', '缺少 package-lock.json');
} else {
  const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
  const pkgs = lock.packages ?? {};
  const licenses = new Map();
  for (const [key, meta] of Object.entries(pkgs)) {
    if (!key.startsWith('node_modules/')) continue;
    if (key.startsWith('node_modules/@games/')) continue;
    if (meta.link) continue;
    const pkgPath = join(ROOT, 'node_modules', key.slice('node_modules/'.length));
    let lic = meta.license;
    if (!lic && existsSync(join(pkgPath, 'package.json'))) {
      try {
        const pj = JSON.parse(readFileSync(join(pkgPath, 'package.json'), 'utf8'));
        lic = pj.license ?? (Array.isArray(pj.licenses) ? pj.licenses.map((x) => x?.type).filter(Boolean).join(' OR ') : undefined);
      } catch {
        /* ignore */
      }
    }
    if (!lic || typeof lic !== 'string') {
      warn('licenses', `依赖 ${key} 未声明 license（已跳过）`);
      continue;
    }
    depCount += 1;
    for (const token of lic.replace(/[()]/g, ' ').split(/[\s]+/)) {
      const clean = token.replace(/^\(|\)$/g, '');
      if (!clean || clean === 'AND' || clean === 'OR' || clean === 'WITH') continue;
      const upper = clean.toUpperCase();
      if (BANNED_LICENSE_TOKENS.some((b) => upper.startsWith(b.toUpperCase()))) {
        fail('licenses', `依赖 ${key} 使用限制性许可 ${lic}`);
        break;
      }
      if (!ALLOWED_LICENSES.has(clean)) {
        warn('licenses', `依赖 ${key} 许可 ${clean} 不在白名单，请复核`);
        break;
      }
    }
    const top = lic.split(/\s+OR\s+|\(/)[0]?.trim() ?? lic;
    licenses.set(top, (licenses.get(top) ?? 0) + 1);
  }
  stats.dependencies = depCount;
  stats.licenseDistribution = Object.fromEntries([...licenses.entries()].sort((a, b) => b[1] - a[1]));
}

// ---------- 6. 合规文档与声明存在性 ----------
for (const rel of ['LICENSE', 'THIRD_PARTY_NOTICES.md', 'docs/19-版权与知识产权合规审查报告.md', 'docs/20-内容合规与素材准入规范.md']) {
  if (!existsSync(join(ROOT, rel))) fail('docs', `缺少合规文件 ${rel}`);
}

// ---------- 输出 ----------
const result = { ok: errors.length === 0, errors, warnings, stats };

if (asJson) {
  console.log(JSON.stringify(result, null, 2));
} else {
  console.log('== 合规门禁检查 ==');
  console.log(`扫描文本文件：${stats.scannedTextFiles}；examples：${stats.examples}；外部依赖：${stats.dependencies ?? 0}`);
  if (stats.licenseDistribution) {
    console.log(`依赖许可分布：${Object.entries(stats.licenseDistribution).map(([k, v]) => `${k}×${v}`).join(' / ')}`);
  }
  console.log(`历史标识命中：${stats.legacyHits}；远程素材引用：${stats.remoteRefs}；@font-face：${stats.fontFaces}；未登记素材：${stats.binaryHits}`);
  if (errors.length) {
    console.log(`\n✗ FAIL：${errors.length} 个问题`);
    for (const e of errors.slice(0, 40)) console.log(`  - [${e.rule}] ${e.message}`);
    if (errors.length > 40) console.log(`  ... 另有 ${errors.length - 40} 个`);
  } else {
    console.log('\n✓ PASS：名称、关键词、远程素材、字体、示例自包含与依赖许可全部通过');
  }
  if (warnings.length) {
    console.log(`\n! ${warnings.length} 条提示`);
    for (const w of warnings.slice(0, 15)) console.log(`  - [${w.rule}] ${w.message}`);
  }
}

process.exitCode = errors.length ? 1 : 0;