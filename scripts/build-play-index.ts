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
import { CATEGORIES, TEMPLATE_CATEGORY, TEMPLATES } from '../apps/studio/src/catalog';

interface PlayEntry {
  id: string;
  name: string;
  badge: string;
  summary: string;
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

// ---------- 生成 index.html ----------
const sections: string[] = [];
let cardIndex = 0;
for (const c of CATEGORIES) {
  if (c.id === 'all') continue;
  const list = entries.filter((e) => e.category === c.id);
  if (list.length === 0) continue;
  const cards = list
    .map((e) => {
      cardIndex += 1;
      const shot = e.screenshot
        ? `<img src="./shots/${esc(e.id)}.png" alt="${esc(e.name)} 截图" width="390" height="844" loading="lazy" decoding="async" />`
        : `<div class="card__noimg" aria-hidden="true">${esc(Array.from(e.name)[0] ?? 'G')}</div>`;
      const haystack = `${e.name} ${e.badge} ${e.summary} ${e.id}`.toLowerCase();
      return `      <article class="card" data-cat="${esc(e.category)}" data-q="${esc(haystack)}">
        <a class="card__shot" href="./${esc(e.example)}" target="_blank" rel="noopener">
          ${shot}
        </a>
        <div class="card__body">
          <h3 class="card__title">${esc(e.name)} <span class="card__badge">${esc(e.badge)}</span></h3>
          <p class="card__summary">${esc(e.summary)}</p>
          <div class="card__actions">
            <a class="btn btn--primary" href="./${esc(e.example)}" target="_blank" rel="noopener">立即试玩</a>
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
:root{--bg:#f6f2ea;--card:#fffdf8;--ink:#221f1a;--muted:#6b6458;--line:#e3dbcc;--accent:#d9643a;--accent-ink:#fff7ef;--radius:16px}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font-family:system-ui,-apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;line-height:1.55}
a{color:inherit}
.top{position:sticky;top:0;z-index:10;background:rgba(246,242,234,.94);backdrop-filter:blur(8px);border-bottom:1px solid var(--line)}
.top__in{max-width:1180px;margin:0 auto;padding:10px 16px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.brand{display:flex;align-items:baseline;gap:10px;margin-right:auto}
.brand b{font-size:18px}
.brand span{font-size:13px;color:var(--muted)}
.top a.nav{font-size:14px;text-decoration:none;padding:6px 10px;border-radius:999px;border:1px solid var(--line);background:var(--card)}
.top a.nav:hover{border-color:var(--accent)}
.hero{max-width:1180px;margin:0 auto;padding:28px 16px 6px}
.hero h1{margin:0 0 6px;font-size:clamp(24px,4vw,34px);letter-spacing:.5px}
.hero p{margin:0;color:var(--muted);max-width:760px}
.tools{max-width:1180px;margin:0 auto;padding:14px 16px 4px;display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.search{flex:1 1 240px;min-width:200px;max-width:380px;padding:10px 14px;border:1px solid var(--line);border-radius:999px;background:var(--card);font-size:15px;color:var(--ink)}
.search:focus{outline:2px solid var(--accent);outline-offset:1px}
.chips{display:flex;gap:8px;flex-wrap:wrap}
.chip{border:1px solid var(--line);background:var(--card);border-radius:999px;padding:7px 12px;font-size:13px;cursor:pointer;color:var(--ink)}
.chip span{color:var(--muted);margin-left:2px}
.chip.is-active{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
.chip.is-active span{color:inherit;opacity:.8}
main{max-width:1180px;margin:0 auto;padding:6px 16px 40px}
.group{margin-top:26px}
.group__title{font-size:18px;margin:0 0 12px;display:flex;align-items:center;gap:8px}
.group__count{font-size:12px;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:1px 8px;font-weight:500}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}
.card{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;display:flex;flex-direction:column;min-width:0}
.card[hidden]{display:none}
.card__shot{display:block;background:#e9e2d4}
.card__shot img{display:block;width:100%;height:auto;aspect-ratio:390/844;object-fit:cover}
.card__noimg{aspect-ratio:390/844;display:flex;align-items:center;justify-content:center;font-size:64px;font-weight:800;color:#b9ad98}
.card__body{padding:12px 14px 14px;display:flex;flex-direction:column;gap:8px;flex:1}
.card__title{margin:0;font-size:16px;display:flex;align-items:center;gap:8px;justify-content:space-between}
.card__badge{font-size:11px;font-weight:500;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:1px 7px;white-space:nowrap}
.card__summary{margin:0;font-size:13px;color:var(--muted);flex:1}
.card__actions{display:flex;gap:8px;flex-wrap:wrap}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:36px;padding:6px 12px;border-radius:10px;border:1px solid var(--line);background:#fff;font-size:13px;text-decoration:none;color:var(--ink)}
.btn:hover{border-color:var(--accent)}
.btn--primary{background:var(--accent);border-color:var(--accent);color:var(--accent-ink);font-weight:600}
.empty{display:none;padding:36px 8px;text-align:center;color:var(--muted)}
footer{max-width:1180px;margin:0 auto;padding:18px 16px 40px;border-top:1px solid var(--line);color:var(--muted);font-size:13px;display:flex;gap:14px;flex-wrap:wrap}
footer a{color:var(--ink)}
@media (max-width:520px){.grid{grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px}.card__summary{font-size:12px}.card__body{padding:10px}.card__actions .btn{flex:1 1 auto}}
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
  <h1>91 个模板，点开就玩</h1>
  <p>下面每个模板都是 Studio 导出的零依赖单文件 HTML：不联网也能玩，6 套皮肤、完整音效与多屏适配。想改名、换肤、调规则，点右上角去「游戏生成器」重新生成一份自己的。</p>
</section>
<div class="tools">
  <input class="search" id="q" type="search" placeholder="搜索模板：数独、台球、成语、打字…" autocomplete="off" aria-label="搜索模板" />
  <div class="chips" role="group" aria-label="按分类筛选">
        ${chips}
  </div>
</div>
<main id="list">
${sections.join('\n')}
  <p class="empty" id="empty">没有匹配的模板，换个关键词试试。</p>
</main>
<footer>
  <span>© 2D Game Generator · MIT License</span>
  <a href="../">游戏生成器</a>
  <a href="https://github.com/speai/2d-game-generator" rel="noopener">GitHub</a>
  <a href="https://github.com/speai/2d-game-generator/blob/main/docs/11-新AI交接手册.md" rel="noopener">项目文档</a>
</footer>
<script>
(function(){
  var q=document.getElementById('q'),empty=document.getElementById('empty');
  var chips=Array.prototype.slice.call(document.querySelectorAll('.chip'));
  var groups=Array.prototype.slice.call(document.querySelectorAll('.group'));
  var cat='all';
  function apply(){
    var kw=(q.value||'').trim().toLowerCase(),shown=0;
    groups.forEach(function(g){
      var cards=Array.prototype.slice.call(g.querySelectorAll('.card')),vis=0;
      cards.forEach(function(c){
        var ok=(cat==='all'||c.dataset.cat===cat)&&(!kw||(c.dataset.q||'').indexOf(kw)!==-1);
        if(ok){c.hidden=false;vis++;shown++;}else{c.hidden=true;}
      });
      g.hidden=vis===0;
    });
    empty.style.display=shown?'none':'block';
  }
  q&&q.addEventListener('input',apply);
  chips.forEach(function(ch){ch.addEventListener('click',function(){
    cat=ch.dataset.filter||'all';
    chips.forEach(function(x){x.classList.toggle('is-active',x===ch);});
    apply();
  });});
})();
</script>
</body>
</html>
`;

writeFileSync(join(OUT_DIR, 'index.html'), html, 'utf8');
writeFileSync(join(OUT_DIR, 'manifest.json'), JSON.stringify({ generatedAt: new Date().toISOString(), count: entries.length, entries }, null, 2) + '\n', 'utf8');

const withShot = entries.filter((e) => e.screenshot).length;
console.log(`✓ play-index: ${entries.length} 个模板 → ${OUT_DIR.replace(`${ROOT}/`, '').replace(`${ROOT}\\`, '')}/index.html（截图 ${withShot}/${entries.length}，示例 ${readdirSync(OUT_DIR).filter((f) => f.endsWith('.html')).length} 个）`);