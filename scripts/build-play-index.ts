/**
 * 生成「在线试玩」画廊页：dist-pages/play/
 *
 * 用法（由 `npm run build:pages` 在拷完 Studio 之后调用，也可单独运行）：
 *   npm run play-index
 *
 * 做四件事：
 *  1. 把 examples/*.html 拷到 dist-pages/play/（点开即玩、可下载单文件）；
 *  2. 把 docs/screenshots/exported-*.png 按模板 ID 拷到 dist-pages/play/shots/；
 *  3. 写出 dist-pages/play/index.html（纯静态、零外部请求、移动端可用，带搜索与分类筛选）；
 *  4. 写出 dist-pages/play/manifest.json（模板 → 示例 / 截图 / 分类 的映射，供核对与后续复用）。
 *
 * 示例文件名与模板 ID 的对应关系与 scripts/export-examples.ts 一致：按最长模板 ID 前缀匹配。
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, TEMPLATE_CATEGORY, TEMPLATE_KEYWORDS, TEMPLATES } from '../apps/studio/src/catalog';

interface PlayEntry {
  id: string;
  name: string;
  badge: string;
  summary: string;
  keywords: string;
  category: string;
  categoryLabel: string;
  example: string;
  screenshot: string | null;
}

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const EXAMPLES_DIR = join(ROOT, 'examples');
const SHOTS_DIR = join(ROOT, 'docs/screenshots');
const OUT_DIR = process.env.PLAY_OUT ? process.env.PLAY_OUT : join(ROOT, 'dist-pages/play');

const ids = TEMPLATES.map((t) => t.id).sort((a, b) => b.length - a.length);

function templateIdFromName(name: string): string | null {
  for (const id of ids) {
    if (name === `${id}.html` || name.startsWith(`${id}-`)) return id;
  }
  return null;
}

/**
 * 截图文件名 → 模板 ID：与示例文件名同一套「最长模板 ID 前缀」规则，
 * 避免 exported-idle-miner.png 被短 ID `idle` 抢走。
 * 同一模板有多张截图时优先非 daily 图（每日挑战截图），再按名称排序取第一张。
 */
function buildScreenshotMap(): Map<string, string> {
  const map = new Map<string, string[]>();
  for (const file of readdirSync(SHOTS_DIR).sort()) {
    if (!file.endsWith('.png') || !file.startsWith('exported-')) continue;
    const stem = file.slice('exported-'.length, -'.png'.length);
    const id = ids.find((t) => stem === t || stem.startsWith(`${t}-`));
    if (!id) continue;
    const list = map.get(id) ?? [];
    list.push(file);
    map.set(id, list);
  }
  const picked = new Map<string, string>();
  for (const [id, list] of map) {
    const best = list.find((f) => !f.includes('daily')) ?? list[0];
    if (best) picked.set(id, best);
  }
  return picked;
}
const screenshotByTemplate = buildScreenshotMap();

function findScreenshot(id: string): string | null {
  const exact = `exported-${id}.png`;
  if (screenshotByTemplate.has(id)) return screenshotByTemplate.get(id) ?? null;
  return existsSync(join(SHOTS_DIR, exact)) ? exact : null;
}

function esc(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const categoryLabel = new Map(CATEGORIES.map((c) => [String(c.id), c.label] as const));

const exampleFiles = readdirSync(EXAMPLES_DIR).filter((f) => f.endsWith('.html')).sort();
const exampleByTemplate = new Map<string, string>();
const errors: string[] = [];

for (const file of exampleFiles) {
  const id = templateIdFromName(file);
  if (!id) {
    errors.push(`${file}: 无法匹配到模板 ID`);
    continue;
  }
  if (exampleByTemplate.has(id)) {
    errors.push(`${file}: 模板 ${id} 已有示例 ${exampleByTemplate.get(id)}`);
    continue;
  }
  exampleByTemplate.set(id, file);
}

const entries: PlayEntry[] = [];
for (const t of TEMPLATES) {
  const example = exampleByTemplate.get(t.id);
  if (!example) {
    errors.push(`模板 ${t.id}（${t.name}）缺少 examples 示例文件`);
    continue;
  }
  const category = String(TEMPLATE_CATEGORY[t.id] ?? 'casual');
  entries.push({
    id: t.id,
    name: t.name,
    badge: t.badge,
    summary: t.summary,
    keywords: [...t.features, ...TEMPLATE_KEYWORDS[t.id]].join(' '),
    category,
    categoryLabel: categoryLabel.get(category) ?? category,
    example,
    screenshot: findScreenshot(t.id),
  });
}

if (errors.length) {
  console.error(`✗ play-index: ${errors.length} 个问题：`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

// ---------- 拷贝示例与截图 ----------
mkdirSync(join(OUT_DIR, 'shots'), { recursive: true });
for (const e of entries) {
  copyFileSync(join(EXAMPLES_DIR, e.example), join(OUT_DIR, e.example));
  if (e.screenshot) {
    copyFileSync(join(SHOTS_DIR, e.screenshot), join(OUT_DIR, 'shots', `${e.id}.png`));
  }
}

const version = (JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { version?: string }).version ?? '';
const withShot = entries.filter((e) => e.screenshot).length;
const catCount = CATEGORIES.filter((c) => c.id !== 'all').length;

// ---------- 生成 index.html ----------
const sections: string[] = [];
for (const c of CATEGORIES) {
  if (c.id === 'all') continue;
  const list = entries.filter((e) => e.category === c.id);
  if (list.length === 0) continue;
  const cards = list
    .map((e) => {
      const shot = e.screenshot
        ? `<img src="./shots/${esc(e.id)}.png" alt="${esc(e.name)} 截图" width="390" height="844" loading="lazy" decoding="async" />`
        : `<div class="card__noimg" aria-hidden="true">${esc(Array.from(e.name)[0] ?? 'G')}</div>`;
      const haystack = `${e.name} ${e.badge} ${e.summary} ${e.keywords} ${e.id}`.toLowerCase();
      return `      <article class="card" data-cat="${esc(e.category)}" data-id="${esc(e.id)}" data-name="${esc(e.name)}" data-example="${esc(e.example)}" data-shot="${esc(e.screenshot ?? '')}" data-q="${esc(haystack)}">
        <div class="card__thumb">
          <a class="card__shot" href="./${esc(e.example)}" target="_blank" rel="noopener" data-play="${esc(e.id)}">
            ${shot}
          </a>
          <button type="button" class="card__fav" data-fav="${esc(e.id)}" aria-label="收藏 ${esc(e.name)}" aria-pressed="false" title="收藏这个模板">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.6 9.7l5.8-.8z"/></svg>
          </button>
        </div>
        <div class="card__body">
          <h3 class="card__title">${esc(e.name)} <span class="card__badge">${esc(e.badge)}</span></h3>
          <p class="card__summary">${esc(e.summary)}</p>
          <div class="card__actions">
            <a class="btn btn--primary" href="./${esc(e.example)}" target="_blank" rel="noopener" data-play="${esc(e.id)}">立即试玩</a>
            <a class="btn" href="./${esc(e.example)}" download>下载单文件</a>
          </div>
        </div>
      </article>`;
    })
    .join('\n');
  sections.push(`    <section class="group" id="cat-${esc(String(c.id))}" data-cat="${esc(String(c.id))}">
      <h2 class="group__title">${esc(c.label)} <span class="group__count">${list.length}</span></h2>
      <div class="grid">
${cards}
      </div>
    </section>`);
}

const chips = CATEGORIES.map((c) => {
  const n = c.id === 'all' ? entries.length : entries.filter((e) => e.category === c.id).length;
  return `<button type="button" class="chip${c.id === 'all' ? ' is-active' : ''}" data-filter="${esc(String(c.id))}">${esc(c.label)} <span>${n}</span></button>`;
}).join('\n        ');

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="theme-color" content="#f6f2ea" />
<meta name="description" content="在线试玩：${entries.length} 个原创移动端 2D 游戏模板，点开即玩，可下载零依赖单文件离线运行。" />
<title>在线试玩 · ${entries.length} 个模板 · 2D Game Generator 开源游戏底座</title>
<style>
:root{--bg:#f6f2ea;--card:#fffdf8;--ink:#221f1a;--muted:#6b6458;--line:#e3dbcc;--accent:#d9643a;--accent-ink:#fff7ef;--soft:#fff1e6;--radius:16px}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:radial-gradient(1100px 460px at 50% -180px,#ffe3cf 0,rgba(255,227,207,0) 70%),var(--bg);color:var(--ink);font-family:system-ui,-apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;line-height:1.55}
a{color:inherit}
a:focus-visible,button:focus-visible,input:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.top{position:sticky;top:0;z-index:10;background:rgba(246,242,234,.94);backdrop-filter:blur(8px);border-bottom:1px solid var(--line)}
.top__in{max-width:1180px;margin:0 auto;padding:10px 16px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.brand{display:flex;align-items:baseline;gap:10px;margin-right:auto;flex-wrap:wrap}
.brand b{font-size:18px}
.brand span{font-size:13px;color:var(--muted)}
.top a.nav{font-size:14px;text-decoration:none;padding:6px 10px;border-radius:999px;border:1px solid var(--line);background:var(--card)}
.top a.nav:hover{border-color:var(--accent)}
.hero{max-width:1180px;margin:0 auto;padding:26px 16px 8px}
.hero__kicker{display:inline-block;font-size:11px;letter-spacing:.16em;font-weight:700;color:var(--accent);background:var(--soft);border:1px solid #f4cbb3;border-radius:999px;padding:2px 10px;margin-bottom:10px}
.hero h1{margin:0 0 8px;font-size:clamp(25px,4.2vw,36px);letter-spacing:.4px;line-height:1.2}
.hero p{margin:0;color:var(--muted);max-width:780px}
.hero__stats{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}
.hero__stat{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:9px 14px;min-width:98px;display:flex;flex-direction:column;gap:1px}
.hero__stat b{font-size:21px;line-height:1.15;font-variant-numeric:tabular-nums}
.hero__stat span{font-size:12px;color:var(--muted)}
.tools{max-width:1180px;margin:0 auto;padding:14px 16px 4px;display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.search-wrap{position:relative;flex:1 1 240px;min-width:200px;max-width:380px;display:flex}
.search{flex:1;min-width:0;padding:10px 40px 10px 14px;border:1px solid var(--line);border-radius:999px;background:var(--card);font-size:15px;color:var(--ink)}
.search:focus{outline:2px solid var(--accent);outline-offset:1px}
.search-kbd{position:absolute;right:14px;top:50%;transform:translateY(-50%);display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 5px;border:1px solid var(--line);border-bottom-width:2px;border-radius:6px;background:#fff;font-size:11px;font-weight:700;color:var(--muted);pointer-events:none}
.resultbar{max-width:1180px;margin:0 auto;padding:4px 16px 0;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 12px;font-size:12px;color:var(--muted)}
.resultbar b{color:var(--ink);font-weight:700;font-variant-numeric:tabular-nums}
.resultbar .keys{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
.resultbar kbd{display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 4px;border:1px solid var(--line);border-bottom-width:2px;border-radius:5px;background:#fff;font:inherit;font-size:10.5px;font-weight:700;color:var(--ink)}
.to-top{position:fixed;right:16px;bottom:20px;z-index:26;display:grid;place-items:center;width:42px;height:42px;padding:0;border:1px solid var(--line);border-radius:50%;background:var(--card);color:var(--ink);box-shadow:0 10px 24px -12px rgba(70,45,20,.55);cursor:pointer;opacity:0;visibility:hidden;pointer-events:none;transform:translateY(8px);transition:opacity .18s,transform .18s,visibility 0s linear .18s,border-color .15s}
.to-top.is-show{opacity:1;visibility:visible;pointer-events:auto;transform:translateY(0);transition:opacity .18s,transform .18s,visibility 0s linear 0s,border-color .15s}
.to-top:hover{border-color:var(--accent)}
.to-top svg{width:18px;height:18px}
.to-top:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.tools__actions{display:flex;gap:8px;flex-wrap:wrap}
.tool-btn{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:7px 13px;border:1px solid var(--line);border-radius:999px;background:var(--card);color:var(--ink);font-size:13.5px;font-weight:600;cursor:pointer;transition:border-color .15s,background .15s,transform .15s}
.tool-btn svg{width:16px;height:16px;flex:0 0 auto}
.tool-btn:hover{border-color:var(--accent)}
.tool-btn:active{transform:scale(.97)}
.tool-btn b{font-size:12px;font-weight:700;background:var(--soft);color:var(--accent);border-radius:999px;padding:0 7px;line-height:1.6;min-width:20px;text-align:center}
.tool-btn--primary{background:var(--ink);border-color:var(--ink);color:#fff8ef}
.tool-btn--primary:hover{background:#3a342c;border-color:#3a342c}
.tool-btn--primary b{background:rgba(255,255,255,.16);color:#fff8ef}
.tool-btn.is-active{border-color:var(--accent);background:var(--soft);color:#a2431f}
.tool-btn.is-active b{background:var(--accent);color:var(--accent-ink)}
.chips{display:flex;gap:8px;flex-wrap:wrap}
.chip{border:1px solid var(--line);background:var(--card);border-radius:999px;padding:7px 12px;font-size:13px;cursor:pointer;color:var(--ink);transition:border-color .15s,background .15s}
.chip:hover{border-color:var(--accent)}
.chip span{color:var(--muted);margin-left:2px}
.chip.is-active{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
.chip.is-active span{color:inherit;opacity:.8}
.hots{flex:1 1 100%;display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;color:var(--muted)}
.hot{border:1px dashed var(--line);background:transparent;border-radius:999px;padding:3px 10px;font:inherit;font-size:12px;color:var(--ink);cursor:pointer;transition:border-color .15s,background .15s,color .15s}
.hot:hover{border-color:var(--accent);background:var(--soft);color:#a2431f}
main{max-width:1180px;margin:0 auto;padding:6px 16px 40px}
.recent{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:13px 16px 10px;margin-top:18px}
.recent[hidden]{display:none}
.recent__head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}
.recent__head h2{font-size:14px;margin:0;letter-spacing:.3px}
.link-btn{border:0;background:none;padding:2px 4px;color:var(--muted);font-size:12.5px;cursor:pointer;text-decoration:underline;text-underline-offset:2px}
.link-btn:hover{color:var(--accent)}
.recent__row{display:flex;gap:10px;overflow-x:auto;padding:2px 2px 6px;scrollbar-width:thin}
.recent__item{flex:0 0 auto;width:92px;display:flex;flex-direction:column;gap:5px;align-items:center;text-decoration:none;font-size:12px;color:var(--ink)}
.recent__item img{width:92px;height:158px;object-fit:cover;object-position:top;border-radius:11px;border:1px solid var(--line);background:#e9e2d4;display:block;transition:transform .18s,border-color .18s}
.recent__item span{max-width:92px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}
.recent__item:hover img{transform:translateY(-2px);border-color:var(--accent)}
.group{margin-top:26px}
.group[hidden]{display:none}
.group__title{font-size:18px;margin:0 0 12px;display:flex;align-items:center;gap:8px}
.group__count{font-size:12px;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:1px 8px;font-weight:500}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}
.card{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;display:flex;flex-direction:column;min-width:0;transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease}
.card[hidden]{display:none}
.card:focus-within{border-color:var(--accent);box-shadow:0 0 0 3px rgba(217,100,58,.16)}
.card__thumb{position:relative;background:#e9e2d4}
.card__shot{display:block;overflow:hidden}
.card__shot img{display:block;width:100%;height:auto;aspect-ratio:390/844;object-fit:cover;transition:transform .35s ease}
.card__fav{position:absolute;top:8px;right:8px;width:34px;height:34px;padding:0;border-radius:999px;border:1px solid rgba(255,255,255,.55);background:rgba(34,31,26,.46);backdrop-filter:blur(6px);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:transform .15s,background .15s,color .15s}
.card__fav svg{width:18px;height:18px;display:block}
.card__fav path{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round}
.card__fav:hover{transform:scale(1.07);background:rgba(34,31,26,.7)}
.card__fav.is-fav{background:#f5a623;border-color:#fff7e6;color:#fff}
.card__fav.is-fav path{fill:currentColor}
.card__noimg{aspect-ratio:390/844;display:flex;align-items:center;justify-content:center;font-size:64px;font-weight:800;color:#b9ad98}
.card__body{padding:12px 14px 14px;display:flex;flex-direction:column;gap:8px;flex:1}
.card__title{margin:0;font-size:16px;display:flex;align-items:center;gap:8px;justify-content:space-between}
.card__badge{font-size:11px;font-weight:500;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:1px 7px;white-space:nowrap}
.card__summary{margin:0;font-size:13px;color:var(--muted);flex:1}
.card__actions{display:flex;gap:8px;flex-wrap:wrap}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:36px;padding:6px 12px;border-radius:10px;border:1px solid var(--line);background:#fff;font-size:13px;text-decoration:none;color:var(--ink);transition:border-color .15s,transform .15s,box-shadow .15s}
.btn:hover{border-color:var(--accent)}
.btn:active{transform:translateY(1px)}
.btn--primary{background:var(--accent);border-color:var(--accent);color:var(--accent-ink);font-weight:600;box-shadow:0 6px 14px -8px rgba(217,100,58,.7)}
.btn--primary:hover{background:#c9562f;border-color:#c9562f}
.empty{display:none;padding:34px 12px 40px;text-align:center;color:var(--muted)}
.empty p{margin:0 0 14px}
.toast{position:fixed;left:50%;bottom:22px;transform:translate(-50%,14px);max-width:90vw;padding:9px 16px;border-radius:999px;background:rgba(34,31,26,.94);color:#fff8ef;font-size:13px;box-shadow:0 12px 30px -12px rgba(0,0,0,.55);opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;z-index:30;text-align:center}
.toast.is-show{opacity:1;transform:translate(-50%,0)}
footer{max-width:1180px;margin:0 auto;padding:18px 16px 40px;border-top:1px solid var(--line);color:var(--muted);font-size:13px;display:flex;gap:14px;flex-wrap:wrap}
footer a{color:var(--ink)}
@media (hover:hover){
  .card:hover{transform:translateY(-3px);border-color:#e6d2bb;box-shadow:0 16px 34px -22px rgba(70,45,20,.55)}
  .card:hover .card__shot img{transform:scale(1.025)}
}
@media (max-width:520px){
  .hero{padding-top:20px}
  .hero__stat{flex:1 1 calc(50% - 10px);min-width:0}
  .grid{grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px}
  .card__summary{font-size:12px}
  .card__body{padding:10px}
  .card__actions .btn{flex:1 1 auto}
  .recent__item,.recent__item img{width:82px}
  .recent__item img{height:140px}
  .recent__item span{max-width:82px}
}
@media (prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}
</style>
</head>
<body>
<header class="top">
  <div class="top__in">
    <div class="brand"><b>在线试玩</b><span>${entries.length} 个原创模板 · 点开即玩 · 可下载单文件离线运行</span></div>
    <a class="nav" href="../">🧩 去游戏生成器</a>
    <a class="nav" href="https://github.com/speai/2d-game-generator" rel="noopener">GitHub 源码</a>
  </div>
</header>
<section class="hero">
  <span class="hero__kicker">2D GAME GENERATOR · PLAYGROUND${version ? ' · v' + esc(version) : ''}</span>
  <h1>${entries.length} 个模板，点开就玩</h1>
  <p>下面每个模板都是 Studio 导出的零依赖单文件 HTML：不联网也能玩，6 套皮肤、完整音效与多屏适配。支持收藏、最近玩过与随机开玩；想改名、换肤、调规则，点右上角去「游戏生成器」重新生成一份自己的。</p>
  <div class="hero__stats" aria-label="画廊数据">
    <div class="hero__stat"><b>${entries.length}</b><span>原创模板</span></div>
    <div class="hero__stat"><b>${catCount}</b><span>主题分类</span></div>
    <div class="hero__stat"><b>${withShot}</b><span>实拍截图</span></div>
    <div class="hero__stat"><b>0</b><span>外部依赖</span></div>
  </div>
</section>
<div class="tools">
  <div class="search-wrap">
    <input class="search" id="q" type="search" placeholder="搜索模板：数独、台球、成语、拔针解谜…" autocomplete="off" aria-label="搜索模板" />
    <kbd class="search-kbd" aria-hidden="true">/</kbd>
  </div>
  <div class="tools__actions">
    <button type="button" class="tool-btn tool-btn--primary" id="random" title="从当前筛选结果里随机挑一款开玩（快捷键 R）">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1.2" fill="currentColor"/><circle cx="15" cy="15" r="1.2" fill="currentColor"/><circle cx="15" cy="9" r="1.2" fill="currentColor"/><circle cx="9" cy="15" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>
      <span>随机开玩</span>
    </button>
    <button type="button" class="tool-btn" id="fav-toggle" aria-pressed="false" title="只看我收藏的模板（快捷键 F）">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.6 9.7l5.8-.8z"/></svg>
      <span>我的收藏</span> <b id="fav-n">0</b>
    </button>
  </div>
  <div class="chips" role="group" aria-label="按分类筛选">
        ${chips}
  </div>
  <div class="hots" aria-label="热门搜索">
    <span>热门：</span>
    <button type="button" class="hot" data-hot="塔防">塔防</button>
    <button type="button" class="hot" data-hot="密室">密室</button>
    <button type="button" class="hot" data-hot="弓箭手">弓箭手</button>
    <button type="button" class="hot" data-hot="音游">音游</button>
    <button type="button" class="hot" data-hot="卡牌">卡牌</button>
    <button type="button" class="hot" data-hot="合成">合成</button>
  </div>
</div>
<div class="resultbar">
  <span id="count" aria-live="polite">共 <b>${entries.length}</b> 款模板</span>
  <span class="keys" aria-hidden="true"><kbd>/</kbd> 搜索 · <kbd>R</kbd> 随机开玩 · <kbd>F</kbd> 收藏夹 · <kbd>Esc</kbd> 清空</span>
</div>
<main id="list">
  <section class="recent" id="recent" aria-label="最近玩过" hidden>
    <div class="recent__head">
      <h2>最近玩过</h2>
      <button type="button" class="link-btn" id="recent-clear">清空记录</button>
    </div>
    <div class="recent__row" id="recent-row"></div>
  </section>
${sections.join('\n')}
  <div class="empty" id="empty">
    <p id="empty-text">没有匹配的模板，换个关键词试试。</p>
    <button type="button" class="btn" id="empty-reset">重置筛选</button>
  </div>
</main>
<footer>
  <span>© 2D Game Generator · MIT License</span>
  <a href="../">游戏生成器</a>
  <a href="https://github.com/speai/2d-game-generator" rel="noopener">GitHub</a>
  <a href="https://github.com/speai/2d-game-generator/blob/main/docs/11-新AI交接手册.md" rel="noopener">项目文档</a>
</footer>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<button type="button" class="to-top" id="to-top" aria-label="回到顶部" title="回到顶部">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>
</button>
<script>
(function(){
  var STORE_FAV='play:favs:v1',STORE_RECENT='play:recent:v1';
  var cards=Array.prototype.slice.call(document.querySelectorAll('.card'));
  var groups=Array.prototype.slice.call(document.querySelectorAll('.group'));
  var chips=Array.prototype.slice.call(document.querySelectorAll('.chip'));
  var q=document.getElementById('q'),empty=document.getElementById('empty'),emptyText=document.getElementById('empty-text');
  var favToggle=document.getElementById('fav-toggle'),favN=document.getElementById('fav-n');
  var randomBtn=document.getElementById('random'),recentEl=document.getElementById('recent'),recentRow=document.getElementById('recent-row');
  var toastEl=document.getElementById('toast');
  var countEl=document.getElementById('count');
  var toTopBtn=document.getElementById('to-top');
  var byId={};
  cards.forEach(function(c){
    byId[c.dataset.id]={name:c.dataset.name||'',example:c.dataset.example||'',shot:c.dataset.shot||''};
  });
  function readList(key){
    try{
      var v=JSON.parse(localStorage.getItem(key)||'[]');
      return Array.isArray(v)?v.filter(function(x){return typeof x==='string'&&byId[x];}):[];
    }catch(e){return [];}
  }
  function writeList(key,list){
    try{localStorage.setItem(key,JSON.stringify(list));}catch(e){}
  }
  function unique(list){
    var out=[],seen={};
    list.forEach(function(x){if(!seen[x]){seen[x]=1;out.push(x);}});
    return out;
  }
  var favs=unique(readList(STORE_FAV));
  var recents=unique(readList(STORE_RECENT)).slice(0,8);
  var cat='all',favOnly=false,toastTimer=0;
  function toast(msg){
    if(!toastEl)return;
    toastEl.textContent=msg;
    toastEl.classList.add('is-show');
    window.clearTimeout(toastTimer);
    toastTimer=window.setTimeout(function(){toastEl.classList.remove('is-show');},1700);
  }
  function syncFavUI(){
    cards.forEach(function(c){
      var on=favs.indexOf(c.dataset.id)!==-1;
      var b=c.querySelector('.card__fav');
      if(!b)return;
      b.classList.toggle('is-fav',on);
      b.setAttribute('aria-pressed',on?'true':'false');
      b.setAttribute('aria-label',(on?'取消收藏 ':'收藏 ')+c.dataset.name);
      b.title=on?'取消收藏':'收藏这个模板';
    });
    if(favN)favN.textContent=String(favs.length);
    if(favToggle)favToggle.setAttribute('aria-pressed',favOnly?'true':'false');
  }
  function renderRecent(){
    if(!recentEl||!recentRow)return;
    recentRow.textContent='';
    recents.forEach(function(id){
      var info=byId[id];
      if(!info)return;
      var a=document.createElement('a');
      a.className='recent__item';
      a.href='./'+info.example;
      a.target='_blank';
      a.rel='noopener';
      a.setAttribute('data-play',id);
      if(info.shot){
        var img=document.createElement('img');
        img.src='./shots/'+info.shot;
        img.alt='';
        img.loading='lazy';
        img.decoding='async';
        a.appendChild(img);
      }
      var s=document.createElement('span');
      s.textContent=info.name;
      a.appendChild(s);
      recentRow.appendChild(a);
    });
    recentEl.hidden=recents.length===0;
  }
  function recordPlay(id){
    if(!byId[id])return;
    recents=[id].concat(recents.filter(function(x){return x!==id;})).slice(0,8);
    writeList(STORE_RECENT,recents);
    renderRecent();
  }
  function apply(){
    var kw=(q&&q.value?q.value:'').trim().toLowerCase(),shown=0;
    groups.forEach(function(g){
      var list=Array.prototype.slice.call(g.querySelectorAll('.card')),vis=0;
      list.forEach(function(c){
        var okFav=!favOnly||favs.indexOf(c.dataset.id)!==-1;
        var okCat=favOnly?true:(cat==='all'||c.dataset.cat===cat);
        var okKw=!kw||(c.dataset.q||'').indexOf(kw)!==-1;
        var ok=okFav&&okCat&&okKw;
        if(ok){c.hidden=false;vis++;shown++;}else{c.hidden=true;}
      });
      g.hidden=vis===0;
    });
    if(empty)empty.style.display=shown?'none':'block';
    if(!shown&&emptyText){
      emptyText.textContent=(favOnly&&favs.length===0)?'还没有收藏：点卡片右上角的星标，把喜欢的模板收进来。':'没有匹配的模板，换个关键词或分类试试。';
    }
    if(favToggle)favToggle.classList.toggle('is-active',favOnly);
    if(countEl){
      countEl.textContent=shown===cards.length?'共 '+cards.length+' 款模板':'显示 '+shown+' / '+cards.length+' 款模板'+(favOnly?' · 仅收藏':'');
    }
  }
  if(q)q.addEventListener('input',apply);
  var hots=Array.prototype.slice.call(document.querySelectorAll('.hot'));
  hots.forEach(function(h){
    h.addEventListener('click',function(){
      if(q){q.value=h.dataset.hot||'';}
      apply();
      if(q){q.focus();q.select();}
    });
  });
  chips.forEach(function(ch){
    ch.addEventListener('click',function(){
      cat=ch.dataset.filter||'all';
      favOnly=false;
      chips.forEach(function(x){x.classList.toggle('is-active',x===ch);});
      syncFavUI();
      apply();
    });
  });
  cards.forEach(function(c){
    var b=c.querySelector('.card__fav');
    if(!b)return;
    b.addEventListener('click',function(e){
      e.preventDefault();
      e.stopPropagation();
      var id=c.dataset.id;
      var i=favs.indexOf(id);
      if(i===-1){favs.push(id);toast('已收藏：'+c.dataset.name);}
      else{favs.splice(i,1);toast('已取消收藏：'+c.dataset.name);}
      writeList(STORE_FAV,favs);
      syncFavUI();
      apply();
    });
  });
  if(favToggle)favToggle.addEventListener('click',function(){
    favOnly=!favOnly;
    if(favOnly&&favs.length===0)toast('还没有收藏：点卡片右上角的星标收藏模板');
    apply();
  });
  if(randomBtn)randomBtn.addEventListener('click',function(){
    var pool=cards.filter(function(c){return !c.hidden;});
    if(!pool.length){
      toast(favs.length===0&&favOnly?'先收藏几款模板再随机开玩吧':'当前筛选下没有可玩的模板');
      return;
    }
    var pick=pool[Math.floor(Math.random()*pool.length)];
    var info=byId[pick.dataset.id];
    if(!info)return;
    recordPlay(pick.dataset.id);
    toast('随机开玩：'+info.name);
    window.open('./'+info.example,'_blank','noopener');
  });
  document.addEventListener('click',function(e){
    var el=e.target&&e.target.closest?e.target.closest('[data-play]'):null;
    if(el)recordPlay(el.getAttribute('data-play'));
  });
  var resetBtn=document.getElementById('empty-reset');
  if(resetBtn)resetBtn.addEventListener('click',function(){
    if(q)q.value='';
    cat='all';
    favOnly=false;
    chips.forEach(function(x){x.classList.toggle('is-active',x.dataset.filter==='all');});
    syncFavUI();
    apply();
  });
  var clearBtn=document.getElementById('recent-clear');
  if(clearBtn)clearBtn.addEventListener('click',function(){
    recents=[];
    writeList(STORE_RECENT,recents);
    renderRecent();
    toast('已清空最近玩过');
  });
  syncFavUI();
  renderRecent();
  apply();
  function syncToTop(){
    if(!toTopBtn)return;
    var show=window.scrollY>620;
    toTopBtn.classList.toggle('is-show',show);
    toTopBtn.tabIndex=show?0:-1;
  }
  if(toTopBtn){
    window.addEventListener('scroll',syncToTop,{passive:true});
    toTopBtn.addEventListener('click',function(){
      var reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({top:0,behavior:reduced?'auto':'smooth'});
    });
    syncToTop();
  }
  document.addEventListener('keydown',function(e){
    if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey)return;
    var t=e.target,tag=t&&t.tagName?t.tagName:'';
    var typing=tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||(t&&t.isContentEditable);
    if(e.key==='Escape'&&t===q&&q&&q.value!==''){
      q.value='';
      apply();
      return;
    }
    if(typing)return;
    if(e.key==='/'){
      e.preventDefault();
      if(q){q.focus();q.select();}
      return;
    }
    var k=e.key.toLowerCase();
    if(k==='r'&&randomBtn){e.preventDefault();randomBtn.click();}
    else if(k==='f'&&favToggle){e.preventDefault();favToggle.click();}
  });
})();
</script>
</body>
</html>
`;

writeFileSync(join(OUT_DIR, 'index.html'), html, 'utf8');
writeFileSync(
  join(OUT_DIR, 'manifest.json'),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      version,
      count: entries.length,
      withScreenshot: withShot,
      categories: Object.fromEntries(CATEGORIES.filter((c) => c.id !== 'all').map((c) => [String(c.id), entries.filter((e) => e.category === c.id).length])),
      entries,
    },
    null,
    2,
  ) + '\n',
  'utf8',
);

console.log(`✓ play-index: ${entries.length} 个模板 → ${OUT_DIR.replace(`${ROOT}/`, '').replace(`${ROOT}\\`, '')}/index.html（截图 ${withShot}/${entries.length}，示例 ${readdirSync(OUT_DIR).filter((f) => f.endsWith('.html')).length} 个）`);
