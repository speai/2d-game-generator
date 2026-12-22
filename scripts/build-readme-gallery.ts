/**
 * 生成 README「实机截图画廊」区块：把 docs/screenshots/ 里的每一张截图都排进 README.md。
 *
 * 用法：
 *   npm run readme-gallery
 *
 * 规则：
 *  - exported-*.png 用与 scripts/build-play-index.ts 相同的「最长模板 ID 前缀」映射到模板，
 *    按 Studio 的 6 个分类分组，每张图用 <a> 链到该模板的在线试玩示例；
 *  - studio-04-templates-NN.png 归入「模板数量演进」，其余 studio-* 为生成器功能截图；
 *  - demo-* / whack-* 等归入平台与独立版；
 *  - 只有位于 <!-- AUTO:gallery:start --> 与 <!-- AUTO:gallery:end --> 之间的内容会被重写。
 *  - 任何一张 docs/screenshots/*.png 没有被收录都会报错退出（保证「一张都不浪费」）。
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, TEMPLATE_CATEGORY, TEMPLATES } from '../apps/studio/src/catalog';

interface TemplateMeta {
  id: string;
  name: string;
  badge: string;
  category: string;
  categoryLabel: string;
  example: string | null;
}

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const SHOTS_DIR = join(ROOT, 'docs/screenshots');
const EXAMPLES_DIR = join(ROOT, 'examples');
const README = join(ROOT, 'README.md');
const PLAY_BASE = 'https://2dgame.specul.com/play/';
const SITE = 'https://2dgame.specul.com/';

const START = '<!-- AUTO:gallery:start -->';
const END = '<!-- AUTO:gallery:end -->';

const CATEGORY_ORDER = CATEGORIES.filter((c) => c.id !== 'all').map((c) => String(c.id));
const CATEGORY_LABEL = new Map(CATEGORIES.map((c) => [String(c.id), c.label] as const));

const ids = TEMPLATES.map((t) => String(t.id)).sort((a, b) => b.length - a.length);
const templates = new Map(TEMPLATES.map((t) => [String(t.id), t] as const));

function idFromStem(stem: string): string | null {
  for (const id of ids) {
    if (stem === id || stem.startsWith(`${id}-`)) return id;
  }
  return null;
}

const exampleFiles = readdirSync(EXAMPLES_DIR).filter((f) => f.endsWith('.html')).sort();
const exampleByTemplate = new Map<string, string>();
for (const file of exampleFiles) {
  const id = idFromStem(file.slice(0, -'.html'.length));
  if (id && !exampleByTemplate.has(id)) exampleByTemplate.set(id, file);
}

const meta = new Map<string, TemplateMeta>();
for (const t of TEMPLATES) {
  const id = String(t.id);
  const category = String(TEMPLATE_CATEGORY[t.id] ?? 'casual');
  meta.set(id, {
    id,
    name: t.name,
    badge: t.badge,
    category,
    categoryLabel: CATEGORY_LABEL.get(category) ?? category,
    example: exampleByTemplate.get(id) ?? null,
  });
}

function esc(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

const STUDIO_CAPTION: Record<string, string> = {
  'studio-01-overview-2048.png': 'Studio 首屏：选模板 → 调规则 → 实时预览（数字合并）',
  'studio-02-whack-sakura.png': '打地鼠 · 樱花皮肤实时预览',
  'studio-03-2048-midnight.png': '数字合并 · 午夜皮肤实时预览',
  'studio-05-mobile-390.png': '390 宽手机视口下的 Studio',
  'studio-06-share-restored.png': '打开分享链接后原样恢复配置',
};
const OTHER_CAPTION: Record<string, string> = {
  'demo-2048-cream.png': '数字合并独立版 · 奶油皮肤',
  'demo-2048-noir.png': '数字合并独立版 · 暗夜皮肤',
  'whack-gameover.png': '打地鼠 · 结算画面',
};

function imgCell(href: string, src: string, alt: string, caption: string, widthPercent = 25): string {
  const link = href ? `<a href="${esc(href)}">` : '';
  const linkEnd = href ? '</a>' : '';
  return `<td align="center" width="${widthPercent}%">${link}<img src="${esc(src)}" width="100%" alt="${esc(alt)}" loading="lazy" />${linkEnd}<br/><sub>${caption}</sub></td>`;
}

function table(cells: string[], cols: number): string[] {
  const rows: string[] = [];
  for (let i = 0; i < cells.length; i += cols) {
    const chunk = cells.slice(i, i + cols);
    while (chunk.length < cols) chunk.push('<td></td>');
    rows.push(`  <tr>\n    ${chunk.join('\n    ')}\n  </tr>`);
  }
  return ['<table>', ...rows, '</table>'];
}

// ---------- 收集截图 ----------
const allFiles = readdirSync(SHOTS_DIR).filter((f) => f.endsWith('.png')).sort();
const used = new Set<string>();

const evolution: { file: string; count: number }[] = [];
const studioFeature: string[] = [];
const otherShots: string[] = [];

for (const file of allFiles) {
  if (file.startsWith('studio-')) {
    const m = /^studio-04-templates-(\d+)\.png$/.exec(file);
    if (m) evolution.push({ file, count: Number(m[1]) });
    else studioFeature.push(file);
  }
}
evolution.sort((a, b) => a.count - b.count);
otherShots.push(...allFiles.filter((f) => !f.startsWith('studio-') && !f.startsWith('exported-')));

const exportedByTemplate = new Map<string, string[]>();
const exportedUnmatched: string[] = [];
for (const file of allFiles) {
  if (!file.startsWith('exported-')) continue;
  const stem = file.slice('exported-'.length, -'.png'.length);
  const id = idFromStem(stem) ?? stem.split('-')[0] ?? '';
  if (meta.has(id)) {
    const list = exportedByTemplate.get(id) ?? [];
    list.push(file);
    exportedByTemplate.set(id, list);
  } else {
    exportedUnmatched.push(file);
  }
}

// ---------- 生成 Markdown ----------
const out: string[] = [];
out.push(START);
out.push('');
out.push(`> 本画廊由 \`npm run readme-gallery\` 扫描 \`docs/screenshots/\` 自动生成（当前 **${allFiles.length} 张**，一张不落）；新增模板或截图后重跑即可同步。每张导出成品截图都可以点击进入对应的在线试玩。`);
out.push('');

// 1) Studio
out.push(`### 生成器 Studio（${studioFeature.length + evolution.length} 张）`);
out.push('');
const featured = evolution.length ? evolution[evolution.length - 1] : null;
if (featured) {
  used.add(featured.file);
  out.push(`<p align="center"><a href="${SITE}"><img src="docs/screenshots/${featured.file}" width="100%" alt="2D Game Generator Studio：${featured.count} 个模板在线" /></a><br/><sub><b>当前首屏 · ${featured.count} 个模板在线</b>（<a href="${SITE}">2dgame.specul.com</a>，点图打开）</sub></p>`);
  out.push('');
}
const studioCells = studioFeature.map((file) => {
  used.add(file);
  const caption = STUDIO_CAPTION[file] ?? file.replace(/^studio-/, '').replace(/\.png$/, '');
  return imgCell(SITE, `docs/screenshots/${file}`, caption, `<b>${esc(caption)}</b><br/><code>${esc(file)}</code>`, 33);
});
if (studioCells.length) {
  out.push(...table(studioCells, 3));
  out.push('');
}
if (evolution.length > 1) {
  out.push(`**模板数量演进（${evolution.length - 1} 张历史快照）**`);
  out.push('');
  const evoCells = evolution.filter((e) => e.file !== featured?.file).map((e) => {
    used.add(e.file);
    return imgCell(SITE, `docs/screenshots/${e.file}`, `Studio ${e.count} 个模板在线`, `<b>${e.count} 个模板</b><br/><sub>${esc(e.file)}</sub>`, 20);
  });
  out.push(...table(evoCells, 5));
  out.push('');
}

// 2) Exported
const exportedTotal = allFiles.length ? allFiles.filter((f) => f.startsWith('exported-')).length : 0;
out.push(`### 导出成品实玩（${exportedTotal} 张）`);
out.push('');
out.push('全部为 Studio 导出的单文件 HTML 在 390×844 手机视口下的实机截图，按生成器分类分组；点图即玩。');
out.push('');
let exportedUsed = 0;
for (const cat of CATEGORY_ORDER) {
  const list = TEMPLATES.filter((t) => String(TEMPLATE_CATEGORY[t.id] ?? 'casual') === cat);
  const cells: string[] = [];
  for (const t of list) {
    const id = String(t.id);
    const shots = exportedByTemplate.get(id) ?? [];
    const m = meta.get(id);
    if (!m) continue;
    for (let i = 0; i < shots.length; i += 1) {
      const file = shots[i] as string;
      used.add(file);
      exportedUsed += 1;
      const href = m.example ? `${PLAY_BASE}${m.example}` : PLAY_BASE;
      const alt = `${m.name} 导出成品实机截图`;
      const extra = shots.length > 1 ? `（${i + 1}/${shots.length}）` : '';
      const caption = `<b>${esc(m.name)}</b>${extra} · ${esc(m.badge)}<br/><code>${esc(id)}</code>`;
      cells.push(imgCell(href, `docs/screenshots/${file}`, alt, caption, 25));
    }
  }
  if (!cells.length) continue;
  out.push(`#### ${CATEGORY_LABEL.get(cat) ?? cat}（${cells.length} 张）`);
  out.push('');
  out.push(...table(cells, 4));
  out.push('');
}
if (exportedUnmatched.length) {
  out.push(`#### 其他导出成品（${exportedUnmatched.length} 张）`);
  out.push('');
  const cells = exportedUnmatched.map((file) => {
    used.add(file);
    exportedUsed += 1;
    return imgCell(PLAY_BASE, `docs/screenshots/${file}`, file, `<sub>${esc(file)}</sub>`, 25);
  });
  out.push(...table(cells, 4));
  out.push('');
}

// 3) Other
if (otherShots.length) {
  out.push(`### 平台与独立版（${otherShots.length} 张）`);
  out.push('');
  const cells = otherShots.map((file) => {
    used.add(file);
    const caption = OTHER_CAPTION[file] ?? file.replace(/\.png$/, '');
    return imgCell(SITE, `docs/screenshots/${file}`, caption, `<b>${esc(caption)}</b><br/><code>${esc(file)}</code>`, 33);
  });
  out.push(...table(cells, 3));
  out.push('');
}

out.push('---');
out.push('');
out.push(END);

// ---------- 写回 README ----------
const readme = readFileSync(README, 'utf8');
const startIdx = readme.indexOf(START);
const endIdx = readme.indexOf(END);
if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
  console.error(`✗ README 中找不到 ${START} / ${END} 标记，请先在 README 里放好两个标记。`);
  process.exit(1);
}
const next = readme.slice(0, startIdx) + out.join('\n') + readme.slice(endIdx + END.length);
if (next !== readme) writeFileSync(README, next, 'utf8');

// ---------- 校验 ----------
const missing = allFiles.filter((f) => !used.has(f));
if (missing.length) {
  console.error(`✗ 有 ${missing.length} 张截图没有被收录：${missing.join(', ')}`);
  process.exit(1);
}
console.log(`✓ README 画廊已同步：共 ${allFiles.length} 张（Studio ${studioFeature.length + evolution.length} / 导出成品 ${exportedUsed} / 平台与独立版 ${otherShots.length}）`);
console.log(`  模板映射：${exportedByTemplate.size} 个模板有导出截图；examples ${existsSync(EXAMPLES_DIR) ? exampleByTemplate.size : 0} 个`);