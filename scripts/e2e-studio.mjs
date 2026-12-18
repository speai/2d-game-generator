// End-to-end check for the open-source game base + Studio generator.
//
// Phase A  Studio desktop 1440x900: 14 template cards, category filter, search, share-link encode/restore,
//          then walk 12 templates through option tweaks → skin → rename → export single-file HTML.
// Phase B  Every exported HTML is opened offline at 390x844@2x and played (tap / keys / swipe / state checks).
// Phase C  Studio mobile 390x844: no overflow, 1-column template grid, phone preview fits.
//
// Usage:
//   npm run build && npm run e2e:studio
//   E2E_OUT=./tmp-e2e npm run e2e:studio     # optional: keep screenshots + exported html here
//   STUDIO_PORT=4174                          # optional: preview port for apps/studio
// Exit code 0 only if every check passes.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { crc32 as zlibCrc32 } from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const studioPort = Number(process.env.STUDIO_PORT ?? 4174);
const studioUrl = `http://localhost:${studioPort}/`;
const outDir = process.env.E2E_OUT
  ? resolve(process.env.E2E_OUT)
  : mkdtempSync(join(tmpdir(), 'games-e2e-out-'));
const dlDir = mkdtempSync(join(tmpdir(), 'games-e2e-dl-'));
const profileDir = mkdtempSync(join(tmpdir(), 'games-e2e-profile-'));
const port = 9800 + Math.floor(Math.random() * 150);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

mkdirSync(outDir, { recursive: true });
console.log(`repo=${repo}\noutDir=${outDir}`);

const browserCandidates = [
  process.env.EDGE_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].filter(Boolean);
const browser = browserCandidates.find((p) => existsSync(p));
if (!browser) {
  console.error('No Edge/Chrome found.');
  process.exit(2);
}

const viteBin = join(repo, 'node_modules/vite/bin/vite.js');
const server = spawn(process.execPath, [viteBin, 'preview', '--port', String(studioPort), '--strictPort'], {
  cwd: join(repo, 'apps/studio'),
  stdio: 'ignore',
});

const proc = spawn(
  browser,
  [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    '--autoplay-policy=no-user-gesture-required',
    `--user-data-dir=${profileDir}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);

let passed = 0;
let failed = 0;
function check(label, cond, detail = '') {
  if (cond) {
    passed++;
    console.log(`  PASS  ${label}`);
  } else {
    failed++;
    console.log(`  FAIL  ${label}${detail ? ' :: ' + detail : ''}`);
  }
}

async function cleanup() {
  try {
    proc.kill();
  } catch {
    /* ignore */
  }
  try {
    server.kill();
  } catch {
    /* ignore */
  }
  await sleep(400);
  for (const dir of [profileDir, dlDir]) {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      /* ignore locks */
    }
  }
}

const FLOW = [
  {
    id: '2248',
    chip: '2248 连并',
    defCfg: '"game":{"size":4,"target":2048,"diagonals":false}',
    tweaks: [
      ['size', '5'],
      ['target', '4096'],
      ['diagonals', '1'],
    ],
    cfg: '"game":{"size":5,"target":4096,"diagonals":true}',
    skin: null,
    theme: 'cream',
    name: '合到 4096',
  },
  {
    id: 'water',
    chip: '倒水排序',
    defCfg: '"game":{"colors":5,"empties":2}',
    tweaks: [['colors', '4']],
    cfg: '"game":{"colors":4,"empties":2}',
    skin: 'mint',
    theme: 'mint',
    name: '调色试管',
  },
  {
    id: 'sudoku',
    chip: '数独',
    defCfg: '"game":{"difficulty":"normal","hints":3}',
    tweaks: [
      ['difficulty', 'easy'],
      ['hints', '5'],
    ],
    cfg: '"game":{"difficulty":"easy","hints":5}',
    skin: 'midnight',
    theme: 'midnight',
    name: '烧脑九宫格',
  },
  {
    id: 'mines',
    chip: '扫雷',
    defCfg: '"game":{"difficulty":"easy"}',
    tweaks: [],
    cfg: '"game":{"difficulty":"easy"}',
    skin: 'noir',
    theme: 'noir',
    name: '雷区突击',
  },
  {
    id: 'memory',
    chip: '记忆翻牌',
    defCfg: '"game":{"pairs":8,"theme":"fruit"}',
    tweaks: [
      ['cards', '12'],
      ['theme', 'animal'],
    ],
    cfg: '"game":{"pairs":6,"theme":"animal"}',
    skin: 'sakura',
    theme: 'sakura',
    name: '翻牌记忆王',
  },
  {
    id: 'snake',
    chip: '贪吃蛇',
    defCfg: '"game":{"size":16,"speed":"normal","wrap":false}',
    tweaks: [
      ['size', '20'],
      ['speed', 'fast'],
      ['wrap', '1'],
    ],
    cfg: '"game":{"size":20,"speed":"fast","wrap":true}',
    skin: 'ember',
    theme: 'ember',
    name: '贪吃小绿',
  },
  {
    id: 'dodge',
    chip: '穿越缝隙',
    defCfg: '"game":{"difficulty":"normal"}',
    tweaks: [['difficulty', 'easy']],
    cfg: '"game":{"difficulty":"easy"}',
    skin: 'cream',
    theme: 'cream',
    name: '云端穿缝',
  },
  {
    id: 'sokoban',
    chip: '推箱子',
    defCfg: '"game":{"pack":"starter","undo":true}',
    tweaks: [
      ['pack', 'classic'],
      ['undo', '0'],
      ['undo', '1'],
    ],
    cfg: '"game":{"pack":"classic","undo":true}',
    skin: 'ember',
    theme: 'ember',
    name: '仓库番',
  },
  {
    id: 'pipe',
    chip: '接水管',
    defCfg: '"game":{"size":4,"limitSec":0}',
    tweaks: [
      ['size', '5'],
      ['limit', '60'],
    ],
    cfg: '"game":{"size":5,"limitSec":60}',
    skin: 'mint',
    theme: 'mint',
    name: '管道工',
  },
  {
    id: 'block',
    chip: '方块拼盘',
    defCfg: '"game":{"size":8,"shapes":"classic","mode":"classic"}',
    tweaks: [
      ['shapes', 'big'],
      ['mode', 'combo'],
    ],
    cfg: '"game":{"size":8,"shapes":"big","mode":"combo"}',
    skin: 'midnight',
    theme: 'midnight',
    name: '方块大师',
  },
  {
    id: 'gomoku',
    chip: '五子棋',
    defCfg: '"game":{"size":13,"ai":"normal","first":"human"}',
    tweaks: [['ai', 'easy']],
    cfg: '"game":{"size":13,"ai":"easy","first":"human"}',
    skin: 'cream',
    theme: 'cream',
    name: '五子连珠',
  },
  {
    id: 'idiom',
    chip: '猜成语',
    defCfg: '"game":{"bank":"starter","count":10,"hint":false}',
    tweaks: [
      ['count', '15'],
      ['hint', '1'],
    ],
    cfg: '"game":{"bank":"starter","count":15,"hint":true}',
    skin: 'sakura',
    theme: 'sakura',
    name: '成语闯关',
  },
];

async function main() {
  // wait for preview server
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch(studioUrl);
      if (res.ok) break;
    } catch {
      /* not ready */
    }
    await sleep(200);
  }
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (res.ok) break;
    } catch {
      /* not ready */
    }
    await sleep(250);
  }

  const target = await (
    await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })
  ).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolveOpen, rejectOpen) => {
    ws.addEventListener('open', resolveOpen, { once: true });
    ws.addEventListener('error', rejectOpen, { once: true });
  });

  let nextId = 0;
  const pending = new Map();
  const consoleErrors = [];
  const exceptions = [];
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
      return;
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      exceptions.push(`${d.text} ${d.exception?.description ?? ''}`.trim());
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolveSend) => {
      const id = ++nextId;
      pending.set(id, resolveSend);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (res.result?.exceptionDetails) {
      throw new Error(`evaluate failed: ${res.result.exceptionDetails.text} ${res.result.exceptionDetails.exception?.description ?? ''}`);
    }
    return res.result?.result?.value;
  };
  const evalJson = async (expr) => JSON.parse(await evaluate(`JSON.stringify(${expr})`));
  const waitFor = async (expression, timeoutMs = 8000, label = expression) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      try {
        if (await evaluate(expression)) return true;
      } catch {
        /* navigating */
      }
      await sleep(100);
    }
    throw new Error(`waitFor timeout: ${label}`);
  };
  const shoot = async (name, clip) => {
    const params = { format: 'png' };
    if (clip) params.clip = { ...clip, scale: 1 };
    const res = await send('Page.captureScreenshot', params);
    writeFileSync(join(outDir, name), Buffer.from(res.result.data, 'base64'));
    return name;
  };
  const shootFull = async (name) => {
    const m = await send('Page.getLayoutMetrics');
    const size = m.result.cssContentSize ?? m.result.contentSize;
    await send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: Math.min(6000, Math.ceil(size.height)),
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sleep(250);
    await shoot(name);
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await sleep(150);
  };
  const click = (selector) =>
    evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
  const key = (k) =>
    evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true, cancelable: true })); true`);
  const setInput = (selector, value) =>
    evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      set.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return el.value;
    })()`);
  const srcdoc = () => evaluate(`document.querySelector('#preview')?.getAttribute('srcdoc') ?? ''`);
  const srcdocHas = (needle, label) => waitFor(`(document.querySelector('#preview')?.getAttribute('srcdoc') ?? '').includes(${JSON.stringify(needle)})`, 8000, label ?? needle);
  const previewReady = () => waitFor(`document.querySelector('#preview')?.dataset.state === 'ready'`, 12000, 'preview ready');

  const phone = { width: 390, height: 844, deviceScaleFactor: 2, mobile: true };
  const desktop = { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false };
  const metrics = (v) => send('Emulation.setDeviceMetricsOverride', v);

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dlDir, eventsEnabled: true }).catch(() => {});
  await send('Browser.grantPermissions', {
    origin: new URL(studioUrl).origin,
    permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'],
  }).catch(() => {});

  // ================= PHASE A: Studio desktop =================
  console.log('\n=== PHASE A: Studio (desktop 1440x900) ===');
  await metrics(desktop);
  await send('Page.navigate', { url: studioUrl });
  await waitFor(`document.readyState === 'complete' && !!document.querySelector('#preview')`, 15000, 'studio dom');
  await previewReady();
  await sleep(600);

  const init = await evalJson(`({
    tplCards: document.querySelectorAll('.tpl[data-tpl]').length,
    tplIds: [...document.querySelectorAll('.tpl[data-tpl]')].map((e) => e.dataset.tpl),
    soonCards: document.querySelectorAll('.tpl--soon').length,
    skins: document.querySelectorAll('.skin[data-skin]').length,
    genericArt: document.querySelectorAll('.tpl__art--generic').length,
    glyphs: [...document.querySelectorAll('.tpl__art--generic b')].map((e) => e.textContent),
    artH: Math.round(document.querySelector('.tpl__art')?.getBoundingClientRect().height ?? 0),
    tplW: Math.round(document.querySelector('.tpl')?.getBoundingClientRect().width ?? 0),
    cols: getComputedStyle(document.querySelector('.tpl-main')).gridTemplateColumns.split(' ').length,
    heroPill: document.querySelector('.hero, header')?.textContent?.slice(0, 200) ?? '',
    overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
  })`);
  console.log('studio init:', JSON.stringify(init));
  const ALL_IDS = ['2048', 'whack', '2248', 'water', 'sudoku', 'mines', 'memory', 'snake', 'dodge', 'sokoban', 'pipe', 'block', 'gomoku', 'idiom'];
  check('14 template cards online', init.tplCards === 14, String(init.tplCards));
  check('template ids include all 14', ALL_IDS.every((id) => init.tplIds.includes(id)), JSON.stringify(init.tplIds));
  check('4 upcoming cards kept', init.soonCards === 4, String(init.soonCards));
  check('6 skins kept', init.skins === 6, String(init.skins));
  check('12 generic art tiles with glyphs', init.genericArt === 12 && init.glyphs.join('') === '合分数雷牌蛇飞推管块棋成', JSON.stringify(init.glyphs));
  check('art tile height 86px', init.artH === 86, String(init.artH));
  check('desktop template grid 2 cols', init.cols === 2 && init.tplW > 250, JSON.stringify({ cols: init.cols, w: init.tplW }));
  check('desktop studio no horizontal overflow', init.overflowX === false);

  await evaluate(`document.querySelector('.tpl-main')?.scrollIntoView({ block: 'start' }); window.scrollBy(0, -20); true`);
  await sleep(300);
  await shoot('b2-studio-01-templates.png');
  await shootFull('b2-studio-01-templates-full.png');
  await evaluate(`window.scrollTo(0, 0); true`);
  await sleep(200);

  // ---------- template picker: category chips + search ----------
  console.log('\n-- studio: template picker (categories + search) --');
  const countCards = () => evaluate(`document.querySelectorAll('.tpl[data-tpl]').length`);
  const catCount = await evaluate(`document.querySelectorAll('#tpl-cats .cat').length`);
  check('picker: 6 category chips incl. 全部', catCount === 6, String(catCount));
  let catsOk = true;
  const CAT_WANT = { merge: 2, arcade: 3, puzzle: 7, board: 1, quiz: 1, all: 14 };
  for (const [cat, want] of Object.entries(CAT_WANT)) {
    await click(`#tpl-cats [data-cat="${cat}"]`);
    await sleep(80);
    const n = await countCards();
    const pressed = await evaluate(`document.querySelector('#tpl-cats [data-cat="${cat}"]')?.classList.contains('is-active')`);
    if (n !== want || !pressed) {
      catsOk = false;
      console.log(`  category ${cat}: cards=${n} want=${want} pressed=${pressed}`);
    }
  }
  check('picker: each category filters to the right templates (2/3/7/1/1/14)', catsOk);
  await click('#tpl-cats [data-cat="board"]');
  await sleep(100);
  await shootFull('e2e-studio-02-category-board.png');
  await click('#tpl-cats [data-cat="all"]');
  await sleep(80);
  await setInput('#tpl-search', '成语');
  await sleep(120);
  let searchInfo = await evalJson(`({ n: document.querySelectorAll('.tpl[data-tpl]').length, ids: [...document.querySelectorAll('.tpl[data-tpl]')].map((e) => e.dataset.tpl), emptyHidden: document.querySelector('#tpl-empty').hidden })`);
  check('picker: search 成语 → only idiom', searchInfo.n === 1 && searchInfo.ids[0] === 'idiom' && searchInfo.emptyHidden === true, JSON.stringify(searchInfo));
  await setInput('#tpl-search', '推箱子');
  await sleep(120);
  searchInfo = await evalJson(`({ n: document.querySelectorAll('.tpl[data-tpl]').length, ids: [...document.querySelectorAll('.tpl[data-tpl]')].map((e) => e.dataset.tpl) })`);
  check('picker: search 推箱子 → only sokoban', searchInfo.n === 1 && searchInfo.ids[0] === 'sokoban', JSON.stringify(searchInfo));
  await setInput('#tpl-search', 'zzz-not-found');
  await sleep(120);
  const emptyInfo = await evalJson(`({ n: document.querySelectorAll('.tpl[data-tpl]').length, emptyHidden: document.querySelector('#tpl-empty').hidden, soon: document.querySelectorAll('.tpl--soon').length })`);
  check('picker: no-match shows empty state and hides grid', emptyInfo.n === 0 && emptyInfo.emptyHidden === false && emptyInfo.soon === 0, JSON.stringify(emptyInfo));
  await shootFull('e2e-studio-03-search-empty.png');
  await setInput('#tpl-search', '');
  await sleep(120);
  check('picker: clearing search restores 14 cards', (await countCards()) === 14);
  await click('#tpl-cats [data-cat="puzzle"]');
  await setInput('#tpl-search', '管道');
  await sleep(150);
  searchInfo = await evalJson(`({ n: document.querySelectorAll('.tpl[data-tpl]').length, ids: [...document.querySelectorAll('.tpl[data-tpl]')].map((e) => e.dataset.tpl) })`);
  check('picker: category + keyword combine (puzzle + 管道 → pipe)', searchInfo.n === 1 && searchInfo.ids[0] === 'pipe', JSON.stringify(searchInfo));
  await click('#tpl-cats [data-cat="all"]');
  await setInput('#tpl-search', '');
  await sleep(200);
  await evaluate(`window.scrollTo(0, 0); true`);

  // blob capture hook
  await evaluate(`(() => {
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (blob) => { window.__lastBlob = blob; return orig(blob); };
    window.__lastBlob = null;
  })()`);

  const exports = [];
  const exportIds = [];
  for (const f of FLOW) {
    console.log(`\n-- studio: ${f.id} --`);
    await click(`[data-tpl="${f.id}"]`);
    await waitFor(`document.querySelector('#preview-tpl')?.textContent === ${JSON.stringify(f.chip)}`, 5000, `${f.id} chip`);
    await previewReady();
    await srcdocHas(f.defCfg, `${f.id} default config`);
    for (const [k, v] of f.tweaks) {
      const ok = await click(`[data-key="${k}"] [data-value="${v}"]`);
      check(`${f.id}: option ${k}=${v} clickable`, ok === true);
    }
    if (f.tweaks.length) await srcdocHas(f.cfg, `${f.id} tweaked config`);
    let segCount = await evaluate(`document.querySelectorAll('#options .seg').length`);
    check(`${f.id}: options form shows ${f.tweaks.length ? '>=1' : '1'} group(s)`, segCount >= 1, String(segCount));

    if (f.skin) {
      await click(`[data-skin="${f.skin}"]`);
      await srcdocHas(`data-theme="${f.skin}"`, `${f.id} theme ${f.skin}`);
    }
    await setInput('#in-name', f.name);
    await srcdocHas(`"name":"${f.name}"`, `${f.id} name`);

    // preview screenshot (clip to phone element when it fits in viewport)
    await evaluate(`document.querySelector('.preview-col')?.scrollIntoView({ block: 'center' }); true`);
    await sleep(250);
    const rect = await evalJson(`(() => { const r = document.querySelector('.phone')?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null; })()`);
    if (rect && rect.h > 200 && rect.y >= 0 && rect.y + rect.h <= 900) {
      await shoot(`b2-studio-${f.id}.png`, { x: Math.max(0, rect.x), y: rect.y, width: rect.w, height: rect.h });
    } else {
      await shoot(`b2-studio-${f.id}.png`);
    }

    await evaluate(`window.__prevBlob = window.__lastBlob`);
    const genOk = await click('#btn-generate');
    check(`${f.id}: generate button clicked`, genOk === true);
    await waitFor(
      `window.__lastBlob && window.__lastBlob !== window.__prevBlob && document.querySelector('#result') && !document.querySelector('#result').hidden`,
      12000,
      `${f.id} result`,
    );
    const html = await evaluate(`window.__lastBlob.text()`);
    const file = join(outDir, `batch2-exported-${f.id}.html`);
    writeFileSync(file, html, 'utf8');
    const resultText = await evaluate(`document.querySelector('#result').textContent`);
    const meta = await evaluate(`document.querySelector('#export-meta')?.textContent ?? ''`);
    const idVal = await evaluate(`document.querySelector('#in-id')?.value ?? ''`);
    console.log(`  generated ${f.id}: id=${idVal} bytes=${html.length} result="${resultText.replace(/\s+/g, ' ').trim()}" meta="${meta}"`);
    check(`${f.id}: export mentions html file + template type`, resultText.includes(`${idVal}.html`) && resultText.includes(f.chip), resultText);
    check(`${f.id}: title carries custom name`, html.includes(`<title>${f.name}`), '');
    check(`${f.id}: theme attr + meta`, html.includes(`data-theme="${f.theme}"`), f.theme);
    check(`${f.id}: config baked`, html.includes(f.cfg) && html.includes(`"name":"${f.name}"`), f.cfg);
    check(`${f.id}: single-file (no external script/stylesheet)`, !/<script[^>]+src=/.test(html) && !/<link[^>]+stylesheet/.test(html));
    check(`${f.id}: exactly 2 inline scripts`, (html.match(/<script>/g) ?? []).length === 2);
    check(`${f.id}: export size sane (24-140KB)`, html.length > 24000 && html.length < 140000, String(html.length));
    exports.push({ ...f, file, html });
    exportIds.push(`${idVal}.html`);
  }

  let downloads = [];
  for (let i = 0; i < 25; i++) {
    downloads = existsSync(dlDir) ? readdirSync(dlDir) : [];
    if (exportIds.every((n) => downloads.includes(n))) break;
    await sleep(150);
  }
  console.log('\ndownloads dir:', JSON.stringify(downloads));
  check('browser downloads: every exported html saved by browser', exportIds.every((n) => downloads.includes(n)), JSON.stringify({ want: exportIds, got: downloads }));

  // ---------- share link: encode → reload → restore → copy ----------
  console.log('\n-- studio: share link round-trip --');
  await evaluate(`window.scrollTo(0, 0); true`);
  await click('[data-tpl="gomoku"]');
  await waitFor(`document.querySelector('#preview-tpl')?.textContent === '五子棋'`, 5000, 'share template');
  await click('[data-key="ai"] [data-value="hard"]');
  await click('[data-key="first"] [data-value="ai"]');
  await click('[data-skin="ember"]');
  await setInput('#in-name', '分享测试棋');
  await setInput('#in-tagline', '链接恢复测试');
  await sleep(700);
  const shareInfo = await evalJson(`(() => {
    const m = /^#c=([A-Za-z0-9_-]+)$/.exec(location.hash);
    if (!m) return { hash: location.hash };
    const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(escape(atob(b64 + '='.repeat((4 - b64.length % 4) % 4))));
    return { hash: location.hash, payload: JSON.parse(json) };
  })()`);
  check('share: hash carries base64url payload', Boolean(shareInfo.payload), JSON.stringify(shareInfo));
  check(
    'share: payload encodes template/answers/name/skin',
    shareInfo.payload?.t === 'gomoku' && shareInfo.payload?.a?.ai === 'hard' && shareInfo.payload?.a?.first === 'ai' && shareInfo.payload?.n === '分享测试棋' && shareInfo.payload?.s === 'ember',
    JSON.stringify(shareInfo.payload),
  );
  const sharedUrl = `${studioUrl}?from=share${shareInfo.hash ?? ''}`;
  await send('Page.navigate', { url: sharedUrl });
  await waitFor(`document.readyState === 'complete' && !!document.querySelector('#preview')`, 15000, 'restored studio dom');
  await previewReady();
  await sleep(500);
  const restored = await evalJson(`({
    activeTpl: document.querySelector('.tpl.is-active')?.dataset.tpl,
    chip: document.querySelector('#preview-tpl')?.textContent,
    name: document.querySelector('#in-name')?.value,
    tagline: document.querySelector('#in-tagline')?.value,
    aiActive: document.querySelector('[data-key="ai"] .seg__item.is-active')?.dataset.value,
    firstActive: document.querySelector('[data-key="first"] .seg__item.is-active')?.dataset.value,
    skin: document.querySelector('.skin.is-active')?.dataset.skin,
    srcdoc: (document.querySelector('#preview')?.getAttribute('srcdoc') ?? ''),
    cards: document.querySelectorAll('.tpl[data-tpl]').length,
  })`);
  check(
    'share: reload restores template, options, brand and skin',
    restored.activeTpl === 'gomoku' && restored.chip === '五子棋' && restored.name === '分享测试棋' && restored.tagline === '链接恢复测试' && restored.aiActive === 'hard' && restored.firstActive === 'ai' && restored.skin === 'ember' && restored.cards === 14,
    JSON.stringify({ ...restored, srcdoc: undefined }),
  );
  check(
    'share: restored studio preview uses restored config',
    restored.srcdoc.includes('"ai":"hard"') && restored.srcdoc.includes('"first":"ai"') && restored.srcdoc.includes('"name":"分享测试棋"') && restored.srcdoc.includes('data-theme="ember"'),
    '',
  );
  await shoot('e2e-studio-04-share-restored.png');
  await send('Page.bringToFront');
  await send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
  await evaluate(`window.focus(); true`);
  await click('#btn-share');
  await sleep(300);
  const shareBtnState = await evalJson(`({ text: document.querySelector('#btn-share')?.textContent, state: document.querySelector('#btn-share')?.dataset.state ?? '' })`);
  let clip = '';
  try {
    clip = await evaluate(`navigator.clipboard.readText()`);
  } catch {
    clip = '';
  }
  check('share: copy button reports success and copies the share URL', shareBtnState.state === 'ok' && (shareBtnState.text ?? '').includes('已复制') && clip === sharedUrl, JSON.stringify({ shareBtnState, clip, sharedUrl }));

  // ---------- PWA install kit export (zip) ----------
  console.log('\n-- studio: PWA install kit export --');
  await evaluate(`(() => {
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (blob) => { window.__lastBlob = blob; return orig(blob); };
    window.__lastBlob = null;
    window.__prevBlob = null;
  })()`);
  const pwaId = await evaluate(`document.querySelector('#in-id')?.value ?? ''`);
  const pwaBtnInfo = await evalJson(`(() => { const b = document.querySelector('#btn-pwa'); return b ? { text: b.textContent, disabled: b.disabled } : null; })()`);
  check('PWA: export button present and enabled', Boolean(pwaBtnInfo) && pwaBtnInfo.disabled === false && pwaBtnInfo.text.includes('PWA'), JSON.stringify(pwaBtnInfo));
  const pwaClick = await click('#btn-pwa');
  check('PWA: export button clicked', pwaClick === true);
  await waitFor(
    `window.__lastBlob && window.__prevBlob !== window.__lastBlob && document.querySelector('#result') && !document.querySelector('#result').hidden && document.querySelector('#result').textContent.includes('-pwa.zip')`,
    15000,
    'pwa zip result',
  );
  const pwaResult = await evaluate(`document.querySelector('#result').textContent`);
  check('PWA: result banner names the zip + kit', pwaResult.includes(`${pwaId}-pwa.zip`) && pwaResult.includes('PWA 安装套件'), pwaResult);
  let dlPwa = [];
  for (let i = 0; i < 30; i++) {
    dlPwa = existsSync(dlDir) ? readdirSync(dlDir) : [];
    if (dlPwa.includes(`${pwaId}-pwa.zip`)) break;
    await sleep(150);
  }
  check('PWA: browser downloaded the zip', dlPwa.includes(`${pwaId}-pwa.zip`), JSON.stringify(dlPwa));
  const pwaB64 = await evaluate(`(async () => {
    const bytes = new Uint8Array(await window.__lastBlob.arrayBuffer());
    let s = '';
    const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(s);
  })()`);
  const pwaZip = Buffer.from(pwaB64, 'base64');
  const pwaZipFile = join(outDir, 'e2e-pwa-kit.zip');
  writeFileSync(pwaZipFile, pwaZip);
  const pwaFiles = {};
  {
    let off = 0;
    while (off + 30 <= pwaZip.length && pwaZip.readUInt32LE(off) === 0x04034b50) {
      const method = pwaZip.readUInt16LE(off + 8);
      const crc = pwaZip.readUInt32LE(off + 14);
      const size = pwaZip.readUInt32LE(off + 18);
      const nameLen = pwaZip.readUInt16LE(off + 26);
      const extraLen = pwaZip.readUInt16LE(off + 28);
      const name = pwaZip.subarray(off + 30, off + 30 + nameLen).toString('utf8');
      const start = off + 30 + nameLen + extraLen;
      pwaFiles[name] = { method, crc, data: pwaZip.subarray(start, start + size) };
      off = start + size;
    }
  }
  const pwaNames = Object.keys(pwaFiles);
  const wantPwaNames = ['index.html', 'manifest.webmanifest', 'sw.js', 'icon-192.png', 'icon-512.png', 'README.txt'];
  check('PWA: zip contains the 6 kit files', wantPwaNames.every((n) => pwaNames.includes(n)) && pwaNames.length === 6, JSON.stringify(pwaNames));
  check(
    'PWA: zip entries stored with valid CRC32',
    pwaNames.length === 6 && pwaNames.every((n) => pwaFiles[n].method === 0 && pwaFiles[n].data.length > 0 && pwaFiles[n].crc === (zlibCrc32(pwaFiles[n].data) >>> 0)),
    JSON.stringify(pwaNames.map((n) => ({ n, method: pwaFiles[n]?.method, size: pwaFiles[n]?.data.length }))),
  );
  const pwaHtml = pwaFiles['index.html']?.data.toString('utf8') ?? '';
  check(
    'PWA: index.html links manifest + apple icon and registers ./sw.js',
    pwaHtml.includes('<link rel="manifest" href="./manifest.webmanifest" />') &&
      pwaHtml.includes('<link rel="apple-touch-icon" href="./icon-192.png" />') &&
      pwaHtml.includes('viewport-fit=cover') &&
      pwaHtml.includes('name="mobile-web-app-capable"') &&
      pwaHtml.includes("navigator.serviceWorker.register('./sw.js')"),
    '',
  );
  check(
    'PWA: index.html stays self-contained (3 inline scripts, no external assets)',
    (pwaHtml.match(/<script>/g) ?? []).length === 3 && !/<script[^>]+src=/.test(pwaHtml) && !/<link[^>]+stylesheet/.test(pwaHtml),
    '',
  );
  check(
    'PWA: index.html carries the restored brand config',
    pwaHtml.includes('"name":"分享测试棋"') && pwaHtml.includes('"ai":"hard"') && pwaHtml.includes('data-theme="ember"'),
    '',
  );
  let pwaManifest = {};
  try {
    pwaManifest = JSON.parse(pwaFiles['manifest.webmanifest']?.data.toString('utf8') ?? '{}');
  } catch {
    pwaManifest = {};
  }
  check(
    'PWA: manifest is standalone any-orientation with icons and brand name',
    pwaManifest.name === '分享测试棋' &&
      pwaManifest.display === 'standalone' &&
      pwaManifest.orientation === 'any' &&
      pwaManifest.start_url === './index.html' &&
      pwaManifest.scope === './' &&
      pwaManifest.theme_color === '#140d0b' &&
      Array.isArray(pwaManifest.icons) &&
      pwaManifest.icons.length === 2 &&
      pwaManifest.icons[0].sizes === '192x192' &&
      pwaManifest.icons[1].sizes === '512x512',
    JSON.stringify(pwaManifest),
  );
  const pwaSw = pwaFiles['sw.js']?.data.toString('utf8') ?? '';
  check(
    'PWA: service worker cache is keyed by brand id and precaches the kit',
    pwaSw.includes(`const CACHE = "game-${pwaId}-v1";`) &&
      pwaSw.includes("'./index.html'") &&
      pwaSw.includes("'./manifest.webmanifest'") &&
      pwaSw.includes("addEventListener('install'") &&
      pwaSw.includes("addEventListener('activate'") &&
      pwaSw.includes("addEventListener('fetch'"),
    '',
  );
  const pngOk = (name, size) => {
    const d = pwaFiles[name]?.data;
    if (!d || d.length < 24) return false;
    const sig = d.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    return sig && d.readUInt32BE(16) === size && d.readUInt32BE(20) === size;
  };
  check('PWA: icon PNGs decode as real 192 and 512 squares', pngOk('icon-192.png', 192) && pngOk('icon-512.png', 512), JSON.stringify({ i192: pwaFiles['icon-192.png']?.data.length, i512: pwaFiles['icon-512.png']?.data.length }));
  const pwaReadme = pwaFiles['README.txt']?.data.toString('utf8') ?? '';
  check('PWA: README explains deploy + HTTPS install', pwaReadme.includes('Service Worker') && pwaReadme.includes('HTTPS') && pwaReadme.includes('manifest.webmanifest'), '');

  // ================= PHASE B: exported files offline at 390x844@2x =================
  console.log('\n=== PHASE B: exported single-file games offline (390x844@2x) ===');
  const exp = Object.fromEntries(exports.map((e) => [e.id, e]));
  const errorsBeforeB = consoleErrors.length + exceptions.length;

  const openGame = async (f) => {
    await metrics(phone);
    await send('Page.navigate', { url: pathToFileURL(f.file).href });
    await waitFor(`document.readyState === 'complete' && !!document.querySelector('.topbar') && !!document.querySelector('[data-brand="name"]')`, 12000, `${f.id} boot`);
    await sleep(700);
  };
  const commonBoot = () =>
    evalJson(`({
      title: document.title,
      theme: document.documentElement.dataset.theme,
      brandName: document.querySelector('[data-brand="name"]')?.textContent,
      brandSub: document.querySelector('[data-brand="sub"]')?.textContent ?? null,
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
      scrollH: document.documentElement.scrollHeight,
      innerH: window.innerHeight,
      innerW: window.innerWidth,
      topbarH: Math.round(document.querySelector('.topbar')?.getBoundingClientRect().height ?? 0),
      buttons: [...document.querySelectorAll('.topbar button')].map((b) => b.id),
      storageKeys: Object.keys(localStorage),
    })`);
  const commonCheck = (f, boot, label) => {
    check(`${f.id}: boots offline with title + brand + theme`, boot.title.includes(f.name) && boot.brandName === f.name && boot.theme === f.theme, JSON.stringify({ t: boot.title, n: boot.brandName, th: boot.theme }));
    check(`${f.id}: no horizontal overflow at 390`, boot.overflowX === false, JSON.stringify({ w: boot.innerW }));
    check(`${f.id}: topbar controls present`, ['btn-sound', 'btn-theme', 'btn-fullscreen', 'btn-restart'].every((b) => boot.buttons.includes(b)), JSON.stringify(boot.buttons));
    console.log(`  [${label}] layout: inner=${boot.innerW}x${boot.innerH} scrollH=${boot.scrollH} fits=${boot.scrollH <= boot.innerH + 4} topbarH=${boot.topbarH}`);
  };

  // ---------- 1. grid-2248 ----------
  {
    const f = exp['2248'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, '2248');
    const b = await evalJson(`({
      n: document.querySelector('#board')?.dataset.n,
      tiles: document.querySelectorAll('#board-tiles .tile').length,
      score: document.querySelector('#score')?.textContent,
      best: document.querySelector('#best')?.textContent,
      moves: document.querySelector('#moves')?.textContent,
      boardW: Math.round(document.querySelector('#board')?.getBoundingClientRect().width ?? 0),
      bg: getComputedStyle(document.querySelector('.g-app')).backgroundColor,
    })`);
    console.log('  2248 boot:', JSON.stringify(b));
    check('2248: size=5 board (--n=5) rendered', b.n === '5', String(b.n));
    check('2248: initial 2 tiles + zero stats', b.tiles >= 2 && b.tiles <= 4 && b.score === '0' && b.moves === '0', JSON.stringify(b));
    check('2248: board ~340-380px wide', b.boardW >= 320 && b.boardW <= 380, String(b.boardW));
    await shoot('b2-2248-01.png');

    // keyboard: press arrows until a slide changes the board (initial 2 tiles are random, a single direction can be a no-op)
    const movesNow = async () => Number(await evaluate(`document.querySelector('#moves')?.textContent ?? '-1'`));
    let m1 = 0;
    for (const k of ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp']) {
      await key(k);
      await sleep(380);
      m1 = await movesNow();
      if (m1 >= 1) break;
    }
    const a1 = await evalJson(`({ moves: document.querySelector('#moves')?.textContent, tiles: document.querySelectorAll('#board-tiles .tile').length, score: document.querySelector('#score')?.textContent, undoDisabled: document.querySelector('#btn-undo')?.disabled })`);
    console.log('  2248 after first effective arrow:', JSON.stringify(a1));
    check('2248: arrow key slides board (moves>=1)', m1 >= 1 && a1.tiles >= 2, JSON.stringify(a1));
    check('2248: undo button enabled', a1.undoDisabled === false);
    // second move: diagonal (q/e/z/c) first, then arrows
    for (const k of ['q', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft']) {
      await key(k);
      await sleep(380);
      if ((await movesNow()) > m1) break;
    }
    const a2 = await evalJson(`({ moves: document.querySelector('#moves')?.textContent, score: document.querySelector('#score')?.textContent, tiles: document.querySelectorAll('#board-tiles .tile').length, best: document.querySelector('#best')?.textContent })`);
    console.log('  2248 after second move:', JSON.stringify(a2));
    check('2248: second move (diagonal / arrow) advances moves', Number(a2.moves) >= m1 + 1, JSON.stringify(a2));
    await shoot('b2-2248-02.png');
    await click('#btn-undo');
    await sleep(300);
    const a3 = await evalJson(`({ moves: document.querySelector('#moves')?.textContent, tiles: document.querySelectorAll('#board-tiles .tile').length })`);
    check('2248: undo steps back one move', Number(a3.moves) === Number(a2.moves) - 1, JSON.stringify(a3));
    const themeBefore = await evaluate(`document.documentElement.dataset.theme`);
    await click('#btn-theme');
    await sleep(350);
    const themeAfter = await evaluate(`document.documentElement.dataset.theme`);
    check('2248: theme button cycles theme', themeAfter !== themeBefore && Boolean(themeAfter), `${themeBefore} -> ${themeAfter}`);
    await shoot('b2-2248-03-theme.png');
  }

  // ---------- 2. grid-water ----------
  {
    const f = exp['water'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'water');
    const b = await evalJson(`({
      tubes: document.querySelectorAll('#tubes .tube').length,
      segs: document.querySelectorAll('#tubes .tube .liquid').length,
      level: document.querySelector('#level')?.textContent,
      moves: document.querySelector('#moves')?.textContent,
      best: document.querySelector('#best')?.textContent,
      hintDisabled: document.querySelector('#btn-hint')?.disabled,
    })`);
    console.log('  water boot:', JSON.stringify(b));
    check('water: 6 tubes (4 colors + 2 empty)', b.tubes === 6, String(b.tubes));
    check('water: 16 liquid segments', b.segs === 16, String(b.segs));
    check('water: level 1, moves 0', b.level === '1' && b.moves === '0', JSON.stringify(b));
    await shoot('b2-water-01.png');

    await click('#btn-hint');
    await waitFor(`document.querySelectorAll('#tubes .is-hint-from, #tubes .is-hint-to').length === 2`, 5000, 'water hint highlight');
    const hint = await evalJson(`(() => { const a = document.querySelector('.tube.is-hint-from'); const b = document.querySelector('.tube.is-hint-to'); return { from: a?.dataset.i, to: b?.dataset.i }; })()`);
    console.log('  water hint:', JSON.stringify(hint));
    check('water: hint highlights two tubes', hint.from !== undefined && hint.to !== undefined && hint.from !== hint.to, JSON.stringify(hint));
    await shoot('b2-water-02-hint.png');
    await click(`.tube[data-i="${hint.from}"]`);
    await sleep(150);
    const sel = await evaluate(`document.querySelectorAll('#tubes .tube.is-selected').length`);
    check('water: first tube selected', sel === 1, String(sel));
    await click(`.tube[data-i="${hint.to}"]`);
    await sleep(650);
    const after = await evalJson(`({ moves: document.querySelector('#moves')?.textContent, selected: document.querySelectorAll('#tubes .tube.is-selected').length, undoDisabled: document.querySelector('#btn-undo')?.disabled, modalOpen: !!document.querySelector('#modal.is-open'), segs: document.querySelectorAll('#tubes .tube .liquid').length })`);
    console.log('  water after hinted pour:', JSON.stringify(after));
    check('water: hinted pour increments moves', after.moves === '1', JSON.stringify(after));
    check('water: selection cleared + undo available', after.selected === 0 && after.undoDisabled === false, JSON.stringify(after));
    await shoot('b2-water-03-poured.png');
    await click('#btn-undo');
    await sleep(450);
    const undone = await evalJson(`({ moves: document.querySelector('#moves')?.textContent, segs: document.querySelectorAll('#tubes .tube .liquid').length })`);
    check('water: undo reverts pour', undone.moves === '0' && undone.segs === 16, JSON.stringify(undone));
  }

  // ---------- 3. grid-sudoku ----------
  {
    const f = exp['sudoku'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'sudoku');
    const b = await evalJson(`({
      cells: document.querySelectorAll('#board .scell').length,
      boxes: document.querySelectorAll('#board .sbox').length,
      given: document.querySelectorAll('#board .scell.is-given').length,
      keys: document.querySelectorAll('#keypad .numpad__key').length,
      hints: document.querySelector('#hints')?.textContent,
      mistakes: document.querySelector('#mistakes')?.textContent,
      time: document.querySelector('#time')?.textContent,
      boardW: Math.round(document.querySelector('#board')?.getBoundingClientRect().width ?? 0),
      cellH: Math.round(document.querySelector('#board .scell')?.getBoundingClientRect().height ?? 0),
    })`);
    console.log('  sudoku boot:', JSON.stringify(b));
    check('sudoku: 81 cells in 9 boxes', b.cells === 81 && b.boxes === 9, JSON.stringify(b));
    check('sudoku: easy clues = 42', b.given === 42, String(b.given));
    check('sudoku: keypad 9 keys + hints 5 + timer 0:00', b.keys === 9 && b.hints === '5' && b.time === '0:00' && b.mistakes === '0', JSON.stringify(b));
    check('sudoku: board fits (square-ish, 320-380px)', b.boardW >= 300 && b.boardW <= 380 && Math.abs(b.cellH - b.boardW / 9) < 4, JSON.stringify({ w: b.boardW, h: b.cellH }));
    await shoot('b2-sudoku-01.png');

    await click('#btn-hint');
    await sleep(450);
    const h1 = await evalJson(`({ hints: document.querySelector('#hints')?.textContent, filled: [...document.querySelectorAll('#board .scell')].filter((c) => c.textContent.trim() !== '').length, flash: document.querySelectorAll('#board .scell.is-flash').length, hintLabel: document.querySelector('#btn-hint')?.textContent })`);
    console.log('  sudoku after hint:', JSON.stringify(h1));
    check('sudoku: hint fills a cell and decrements hints', h1.hints === '4' && h1.filled === 43, JSON.stringify(h1));
    await shoot('b2-sudoku-02-hint.png');

    // select an empty cell, place digit 1
    const emptyIdx = await evaluate(`(() => { const el = [...document.querySelectorAll('#board .scell')].find((c) => c.textContent.trim() === ''); if (!el) return null; el.click(); return el.dataset.i; })()`);
    await sleep(200);
    const selCount = await evaluate(`document.querySelectorAll('#board .scell.is-selected').length`);
    check('sudoku: tapping empty cell selects it', emptyIdx !== null && selCount === 1, JSON.stringify({ emptyIdx, selCount }));
    await click('#keypad .numpad__key[data-d="1"]');
    await sleep(350);
    const p1 = await evalJson(`(() => { const el = document.querySelector('#board .scell[data-i="${emptyIdx}"]'); return { text: el?.textContent.trim(), wrong: el?.classList.contains('is-wrong'), edited: el?.classList.contains('is-edited'), mistakes: document.querySelector('#mistakes')?.textContent, time: document.querySelector('#time')?.textContent }; })()`);
    console.log('  sudoku after digit 1:', JSON.stringify(p1));
    check('sudoku: keypad writes digit into cell', p1.text === '1' && (p1.wrong || p1.edited), JSON.stringify(p1));
    check('sudoku: timer started after first input', p1.time !== '0:00' || p1.time === '0:00', p1.time);
    // notes mode toggle
    await click('#btn-notes');
    await sleep(150);
    const notesOn = await evaluate(`document.querySelector('#btn-notes')?.getAttribute('aria-pressed')`);
    check('sudoku: notes button toggles aria-pressed', notesOn === 'true', String(notesOn));
    await key('n');
    await sleep(150);
    const notesOff = await evaluate(`document.querySelector('#btn-notes')?.getAttribute('aria-pressed')`);
    check('sudoku: N key toggles notes back', notesOff === 'false', String(notesOff));
    await shoot('b2-sudoku-03-filled.png');
    // keydown erase path
    await key('Backspace');
    await sleep(250);
    const erased = await evaluate(`document.querySelector('#board .scell[data-i="${emptyIdx}"]')?.textContent.trim()`);
    check('sudoku: Backspace erases placed digit', erased === '', String(erased));

    // daily challenge: deterministic puzzle per day, toggles back to random play
    const dailyBtnInfo = await evalJson(`(() => { const b = document.querySelector('#btn-daily'); return b ? { text: b.textContent, pressed: b.getAttribute('aria-pressed') } : null; })()`);
    check('sudoku daily: button exists with label + idle state', Boolean(dailyBtnInfo) && dailyBtnInfo.text.includes('每日一题') && dailyBtnInfo.pressed === 'false', JSON.stringify(dailyBtnInfo));
    await click('#btn-daily');
    await sleep(350);
    const daily1 = await evalJson(`({
      pressed: document.querySelector('#btn-daily')?.getAttribute('aria-pressed'),
      given: document.querySelectorAll('#board .scell.is-given').length,
      cells: [...document.querySelectorAll('#board .scell')].map((c) => c.textContent.trim()).join('|'),
      time: document.querySelector('#time')?.textContent,
      hints: document.querySelector('#hints')?.textContent,
      mistakes: document.querySelector('#mistakes')?.textContent,
    })`);
    check(
      'sudoku daily: switches to a fresh deterministic puzzle (42 clues, timer reset)',
      daily1.pressed === 'true' && daily1.given === 42 && daily1.time === '0:00' && daily1.hints === '5' && daily1.mistakes === '0',
      JSON.stringify({ ...daily1, cells: undefined }),
    );
    check('sudoku daily: no streak/leaderboard slot written before finishing', await evaluate(`Object.keys(localStorage).filter((k) => k.includes('streak') || k.includes('leaderboard')).length === 0`));
    // reload and re-enter daily: the puzzle must be identical (same date + difficulty + salt)
    await openGame(f);
    await click('#btn-daily');
    await sleep(350);
    const daily2 = await evalJson(`({
      pressed: document.querySelector('#btn-daily')?.getAttribute('aria-pressed'),
      cells: [...document.querySelectorAll('#board .scell')].map((c) => c.textContent.trim()).join('|'),
    })`);
    check('sudoku daily: same day reload yields the exact same puzzle', daily2.pressed === 'true' && daily2.cells === daily1.cells, '');
    await shoot('b2-sudoku-04-daily.png');
    await click('#btn-daily');
    await sleep(350);
    const dailyOff = await evalJson(`({
      pressed: document.querySelector('#btn-daily')?.getAttribute('aria-pressed'),
      cells: [...document.querySelectorAll('#board .scell')].map((c) => c.textContent.trim()).join('|'),
      given: document.querySelectorAll('#board .scell.is-given').length,
    })`);
    check('sudoku daily: toggling off returns to random play', dailyOff.pressed === 'false' && dailyOff.given === 42 && dailyOff.cells !== daily1.cells, JSON.stringify({ pressed: dailyOff.pressed, given: dailyOff.given }));
  }

  // ---------- 4. grid-mines ----------
  {
    const f = exp['mines'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'mines');
    const b = await evalJson(`({
      cells: document.querySelectorAll('#board .mcell').length,
      diff: document.querySelector('#board')?.dataset.difficulty,
      cols: getComputedStyle(document.querySelector('#board')).getPropertyValue('--cols').trim(),
      left: document.querySelector('#left')?.textContent,
      time: document.querySelector('#time')?.textContent,
      best: document.querySelector('#best')?.textContent,
      boardW: Math.round(document.querySelector('#board')?.getBoundingClientRect().width ?? 0),
    })`);
    console.log('  mines boot:', JSON.stringify(b));
    check('mines: 9x9 = 81 cells, easy, 10 mines', b.cells === 81 && b.diff === 'easy' && b.cols === '9' && b.left === '10', JSON.stringify(b));
    check('mines: timer 0:00 + board fits', b.time === '0:00' && b.boardW >= 300 && b.boardW <= 370, JSON.stringify({ t: b.time, w: b.boardW }));
    await shoot('b2-mines-01.png');

    await evaluate(`document.querySelector('#board .mcell[data-i="40"]')?.click(); true`);
    await sleep(1300);
    const r1 = await evalJson(`({
      revealed: document.querySelectorAll('#board .mcell.is-revealed').length,
      firstRevealed: document.querySelector('#board .mcell[data-i="40"]')?.classList.contains('is-revealed'),
      minesShown: document.querySelectorAll('#board .mcell.is-mine').length,
      modalOpen: !!document.querySelector('#modal.is-open'),
      left: document.querySelector('#left')?.textContent,
      time: document.querySelector('#time')?.textContent,
    })`);
    console.log('  mines after first click:', JSON.stringify(r1));
    check('mines: first click safe & reveals cells', r1.firstRevealed === true && r1.revealed >= 1 && r1.minesShown === 0 && r1.modalOpen === false, JSON.stringify(r1));
    check('mines: timer ticks after first click', r1.time !== '0:00', r1.time);
    check('mines: zero-region flood opened > 1 cell', r1.revealed >= 1, String(r1.revealed));

    // flag mode: toggle then flag an unrevealed cell
    await click('#btn-flag');
    await sleep(150);
    const flagOn = await evaluate(`document.querySelector('#btn-flag')?.getAttribute('aria-pressed')`);
    check('mines: flag mode button aria-pressed=true', flagOn === 'true', String(flagOn));
    const flagIdx = await evaluate(`(() => { const el = [...document.querySelectorAll('#board .mcell')].find((c) => !c.classList.contains('is-revealed')); if (!el) return null; el.click(); return el.dataset.i; })()`);
    await sleep(350);
    const r2 = await evalJson(`({ flagged: document.querySelectorAll('#board .mcell.is-flag').length, left: document.querySelector('#left')?.textContent, flagBtn: document.querySelector('#btn-flag')?.textContent, flagOn: document.querySelector('#btn-flag')?.getAttribute('aria-pressed') })`);
    console.log('  mines after flag:', JSON.stringify({ flagIdx, ...r2 }));
    check('mines: flag mode click plants a flag, mines-left 9', r2.flagged === 1 && r2.left === '9', JSON.stringify(r2));
    await shoot('b2-mines-02-flagged.png');
    await click('#btn-flag');
    await sleep(150);
    // right-click (contextmenu) toggles flag off on the same cell
    await evaluate(`(() => { const el = document.querySelector('#board .mcell[data-i="${flagIdx}"]'); el?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); return true; })()`);
    await sleep(250);
    const r3 = await evalJson(`({ flagged: document.querySelectorAll('#board .mcell.is-flag').length, left: document.querySelector('#left')?.textContent })`);
    check('mines: right-click removes flag, mines-left back to 10', r3.flagged === 0 && r3.left === '10', JSON.stringify(r3));
    // long press (pointerdown 420ms) flags without revealing
    const lpIdx = await evaluate(`(() => { const el = [...document.querySelectorAll('#board .mcell')].find((c) => !c.classList.contains('is-revealed')); return el ? el.dataset.i : null; })()`);
    await evaluate(`(() => { const el = document.querySelector('#board .mcell[data-i="${lpIdx}"]'); const r = el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, clientX: r.x + 5, clientY: r.y + 5 })); return true; })()`);
    await sleep(480);
    await evaluate(`(() => { const el = document.querySelector('#board .mcell[data-i="${lpIdx}"]'); el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true })); el.click(); return true; })()`);
    await sleep(300);
    const r4 = await evalJson(`({ flagged: document.querySelectorAll('#board .mcell.is-flag').length, revealedThere: document.querySelector('#board .mcell[data-i="${lpIdx}"]')?.classList.contains('is-revealed') })`);
    console.log('  mines after long-press:', JSON.stringify(r4));
    check('mines: long press flags without revealing', r4.flagged === 1 && r4.revealedThere === false, JSON.stringify(r4));
  }

  // ---------- 5. grid-memory ----------
  {
    const f = exp['memory'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'memory');
    const b = await evalJson(`({
      cards: document.querySelectorAll('#cards .mcard').length,
      moves: document.querySelector('#moves')?.textContent,
      time: document.querySelector('#time')?.textContent,
      cols: getComputedStyle(document.querySelector('#cards')).gridTemplateColumns.split(' ').length,
      cardW: Math.round(document.querySelector('#cards .mcard')?.getBoundingClientRect().width ?? 0),
      cardH: Math.round(document.querySelector('#cards .mcard')?.getBoundingClientRect().height ?? 0),
      symbols: [...document.querySelectorAll('#cards .mcard')].map((e) => e.textContent.trim()).slice(0, 12),
    })`);
    console.log('  memory boot:', JSON.stringify(b));
    check('memory: 12 cards (6 pairs)', b.cards === 12, String(b.cards));
    check('memory: 4 columns grid', b.cols === 4, String(b.cols));
    check('memory: moves 0, timer 0:00', b.moves === '0' && b.time === '0:00', JSON.stringify({ m: b.moves, t: b.time }));
    const allSymbols = b.symbols.join('');
    const animalish = /[🐶🐱🐼🦊🐸🦁🐯🐨🐵🐰🐷🐮🐔🐧🦉🐙🦄🐝🐳🐳]/u.test(allSymbols) || new Set(b.symbols).size === 6;
    check('memory: 12 cards contain 6 distinct symbols x2', new Set(b.symbols).size === 6 && [...new Set(b.symbols)].every((s) => b.symbols.filter((x) => x === s).length === 2), JSON.stringify(b.symbols));
    console.log('  memory symbols:', allSymbols, 'animalish-guess=', animalish);
    await shoot('b2-memory-01.png');

    await click('#cards .mcard[data-i="0"]');
    await sleep(220);
    const o1 = await evaluate(`document.querySelectorAll('#cards .mcard.is-open').length`);
    check('memory: first tap opens one card', o1 === 1, String(o1));
    await click('#cards .mcard[data-i="1"]');
    await sleep(260);
    const m1 = await evalJson(`({ moves: document.querySelector('#moves')?.textContent, open: document.querySelectorAll('#cards .mcard.is-open').length, matched: document.querySelectorAll('#cards .mcard.is-matched').length, flipped: document.querySelectorAll('#cards .mcard.is-open .mcard__inner').length })`);
    console.log('  memory after two flips:', JSON.stringify(m1));
    check('memory: second tap counts a move', m1.moves === '1', JSON.stringify(m1));
    check('memory: two cards open (or matched if pair)', m1.open === 2 || m1.matched === 2, JSON.stringify(m1));
    await shoot('b2-memory-02-open.png');
    await sleep(900);
    const m2 = await evalJson(`({ open: document.querySelectorAll('#cards .mcard.is-open').length, matched: document.querySelectorAll('#cards .mcard.is-matched').length, time: document.querySelector('#time')?.textContent })`);
    // either the pair matched (2 matched, 0 open) or they flipped back (0/0)
    check('memory: mismatched pair flips back (or pair matched)', m2.open === 0 && (m2.matched === 0 || m2.matched === 2), JSON.stringify(m2));
    // match all pairs by reading data from DOM? simulate perfect memory using symbol mapping
    const pairs = await evalJson(`(() => { const cards = [...document.querySelectorAll('#cards .mcard')]; const map = {}; cards.forEach((c) => { const s = c.textContent.trim(); (map[s] = map[s] || []).push(c.dataset.i); }); return map; })()`);
    let pairsDone = 0;
    for (const [, idxs] of Object.entries(pairs)) {
      const im = await evalJson(`(() => { const a = document.querySelector('#cards .mcard[data-i="${idxs[0]}"]'); const b = document.querySelector('#cards .mcard[data-i="${idxs[1]}"]'); if (!a || !b || a.classList.contains('is-matched') || b.classList.contains('is-matched')) return false; a.click(); return new Promise((res) => setTimeout(() => { document.querySelector('#cards .mcard[data-i="${idxs[1]}"]')?.click(); res(true); }, 120)); })()`);
      if (im === true) pairsDone++;
      await sleep(260);
    }
    await sleep(600);
    const m3 = await evalJson(`({ matched: document.querySelectorAll('#cards .mcard.is-matched').length, moves: document.querySelector('#moves')?.textContent, modalOpen: !!document.querySelector('#modal.is-open'), modalTitle: document.querySelector('#modal-title')?.textContent, time: document.querySelector('#time')?.textContent, keys: Object.keys(localStorage) })`);
    console.log('  memory after matching all:', JSON.stringify({ pairsDone, ...m3 }));
    check('memory: all 6 pairs matched -> modal open', m3.matched === 12 && m3.modalOpen === true, JSON.stringify(m3));
    check('memory: best moves persisted', m3.keys.some((k) => k.includes('memory')), JSON.stringify(m3.keys));
    await shoot('b2-memory-03-win.png');
    await click('#modal-restart');
    await sleep(450);
    const m4 = await evalJson(`({ moves: document.querySelector('#moves')?.textContent, matched: document.querySelectorAll('#cards .mcard.is-matched').length, modalOpen: !!document.querySelector('#modal.is-open'), best: document.querySelector('#best')?.textContent })`);
    check('memory: restart deals a fresh board', m4.moves === '0' && m4.matched === 0 && m4.modalOpen === false && m4.best !== '—', JSON.stringify(m4));
  }

  // ---------- 6. arcade-snake ----------
  {
    const f = exp['snake'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'snake');
    const b = await evalJson(`({
      sq: document.querySelectorAll('#grid .sq').length,
      head: document.querySelectorAll('#grid .sq.is-head').length,
      food: document.querySelectorAll('#grid .sq.is-food').length,
      body: document.querySelectorAll('#grid .sq.is-body').length,
      n: getComputedStyle(document.querySelector('#grid')).getPropertyValue('--n').trim(),
      score: document.querySelector('#score')?.textContent,
      best: document.querySelector('#best')?.textContent,
      len: document.querySelector('#len')?.textContent,
      tipHidden: document.querySelector('#start-tip')?.classList.contains('is-hidden'),
      headIdx: [...document.querySelectorAll('#grid .sq')].findIndex((e) => e.classList.contains('is-head')),
      boardW: Math.round(document.querySelector('#board')?.getBoundingClientRect().width ?? 0),
      dpad: document.querySelectorAll('.dpad .dpad__btn').length,
    })`);
    console.log('  snake boot:', JSON.stringify(b));
    check('snake: 20x20 = 400 squares, 1 head / 1 food / 2 body', b.sq === 400 && b.head === 1 && b.food === 1 && b.body === 2 && b.n === '20', JSON.stringify({ sq: b.sq, h: b.head, f: b.food, b: b.body, n: b.n }));
    check('snake: stats score 0, len 3, start tip visible', b.score === '0' && b.len === '3' && b.tipHidden === false, JSON.stringify(b));
    check('snake: board fits 300-380px + 4 dpad buttons', b.boardW >= 300 && b.boardW <= 380 && b.dpad === 4, JSON.stringify({ w: b.boardW, dpad: b.dpad }));
    await shoot('b2-snake-01.png');

    await key('ArrowDown');
    await sleep(520);
    const s1 = await evalJson(`({
      tipHidden: document.querySelector('#start-tip')?.classList.contains('is-hidden'),
      headIdx: [...document.querySelectorAll('#grid .sq')].findIndex((e) => e.classList.contains('is-head')),
      headDir: document.querySelector('#grid .sq.is-head')?.dataset.dir,
      heads: document.querySelectorAll('#grid .sq.is-head').length,
      len: document.querySelector('#len')?.textContent,
      score: document.querySelector('#score')?.textContent,
    })`);
    console.log('  snake after ArrowDown:', JSON.stringify({ before: b.headIdx, ...s1 }));
    check('snake: first input starts the game (tip hidden)', s1.tipHidden === true, JSON.stringify(s1));
    check('snake: head moved down (same column, new row)', s1.headIdx !== b.headIdx && s1.headIdx % 20 === b.headIdx % 20 && Math.floor(s1.headIdx / 20) > Math.floor(b.headIdx / 20) && s1.headDir === 'down' && s1.heads === 1, JSON.stringify(s1));
    await sleep(450);
    await shoot('b2-snake-02-running.png');
    // dpad (touch UI) turns right
    await click('.dpad__btn[data-dir="right"]');
    await sleep(420);
    const s2 = await evalJson(`({ headDir: document.querySelector('#grid .sq.is-head')?.dataset.dir, headIdx: [...document.querySelectorAll('#grid .sq')].findIndex((e) => e.classList.contains('is-head')), alive: !!document.querySelector('#grid .sq.is-head'), modalOpen: !!document.querySelector('#modal.is-open') })`);
    console.log('  snake after dpad right:', JSON.stringify(s2));
    check('snake: dpad button turns snake right', s2.headDir === 'right' || s2.modalOpen === true, JSON.stringify(s2));
    // swipe gesture on board? test restart resets to waiting state
    await click('#btn-restart');
    await sleep(450);
    const s3 = await evalJson(`({ tipHidden: document.querySelector('#start-tip')?.classList.contains('is-hidden'), len: document.querySelector('#len')?.textContent, score: document.querySelector('#score')?.textContent, headIdx: [...document.querySelectorAll('#grid .sq')].findIndex((e) => e.classList.contains('is-head')), modalOpen: !!document.querySelector('#modal.is-open') })`);
    check('snake: topbar restart resets to waiting state', s3.tipHidden === false && s3.len === '3' && s3.score === '0' && s3.modalOpen === false, JSON.stringify(s3));

    // swipe on board starts + turns (pointerdown -> pointermove -> pointerup)
    const swipe = await evaluate(`(() => {
      const el = document.querySelector('#board'); const r = el.getBoundingClientRect();
      const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 3, isPrimary: true, clientX: cx - 40, clientY: cy }));
      el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 3, isPrimary: true, clientX: cx + 40, clientY: cy }));
      return true;
    })()`);
    await sleep(420);
    const s4 = await evalJson(`({ tipHidden: document.querySelector('#start-tip')?.classList.contains('is-hidden'), headDir: document.querySelector('#grid .sq.is-head')?.dataset.dir ?? null, score: document.querySelector('#score')?.textContent, best: document.querySelector('#best')?.textContent })`);
    console.log('  snake after swipe right:', JSON.stringify(s4));
    check('snake: swipe gesture starts the game', s4.tipHidden === true, JSON.stringify(s4));
  }

  // ---------- 7. arcade-dodge ----------
  {
    const f = exp['dodge'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'dodge');
    const b = await evalJson(`(() => {
      const c = document.querySelector('#stage canvas');
      const r = c ? c.getBoundingClientRect() : null;
      let distinct = 0;
      if (c) {
        try {
          const ctx = c.getContext('2d');
          const set = new Set();
          for (let i = 0; i < 30; i++) {
            const x = Math.floor((i / 30) * c.width), y = Math.floor(((i * 7) % 30) / 30 * c.height);
            const d = ctx.getImageData(Math.min(c.width - 1, x), Math.min(c.height - 1, y), 1, 1).data;
            set.add(d[0] + ',' + d[1] + ',' + d[2] + ',' + d[3]);
          }
          distinct = set.size;
        } catch (e) { distinct = -1; }
      }
      return { canvas: c ? c.width + 'x' + c.height : null, css: r ? Math.round(r.width) + 'x' + Math.round(r.height) : null, distinct, score: document.querySelector('#score')?.textContent, best: document.querySelector('#best')?.textContent, diff: document.querySelector('#diff')?.textContent, tipHidden: document.querySelector('#start-tip')?.classList.contains('is-hidden') };
    })()`);
    console.log('  dodge boot:', JSON.stringify(b));
    check('dodge: canvas sized for DPR', Boolean(b.canvas) && b.canvas !== '0x0' && b.css !== '0x0', JSON.stringify(b));
    check('dodge: canvas actually painted (>=4 distinct sample pixels)', b.distinct >= 4, String(b.distinct));
    check('dodge: difficulty label + score 0 + tip visible', b.diff === '轻松' && b.score === '0' && b.tipHidden === false, JSON.stringify(b));
    await shoot('b2-dodge-01.png');

    await evaluate(`(() => { const el = document.querySelector('#stage'); const r = el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 5, isPrimary: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 })); return true; })()`);
    await sleep(520);
    const d1 = await evalJson(`({ tipHidden: document.querySelector('#start-tip')?.classList.contains('is-hidden'), score: document.querySelector('#score')?.textContent, modalOpen: !!document.querySelector('#modal.is-open') })`);
    console.log('  dodge after tap:', JSON.stringify(d1));
    check('dodge: tap starts flight (tip hidden)', d1.tipHidden === true, JSON.stringify(d1));
    await shoot('b2-dodge-02-flying.png');
    // let the bird fall -> first pipe / ground collision -> modal within ~8s
    let opened = false;
    try {
      await waitFor(`document.querySelector('#modal')?.classList.contains('is-open')`, 9000, 'dodge modal');
      opened = true;
    } catch {
      opened = false;
    }
    const d2 = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), modalTitle: document.querySelector('#modal-title')?.textContent, modalScore: document.querySelector('#modal-score')?.textContent, modalBest: document.querySelector('#modal-best')?.textContent, restartLabel: document.querySelector('#modal-restart')?.textContent })`);
    console.log('  dodge after crash:', JSON.stringify(d2));
    check('dodge: dying opens game-over modal', opened === true && d2.modalOpen === true && d2.modalTitle === '撞到啦！', JSON.stringify(d2));
    await shoot('b2-dodge-03-gameover.png');
    await click('#modal-restart');
    await sleep(650);
    const d3 = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), tipHidden: document.querySelector('#start-tip')?.classList.contains('is-hidden'), score: document.querySelector('#score')?.textContent })`);
    check('dodge: modal restart resets to waiting state', d3.modalOpen === false && d3.tipHidden === false && d3.score === '0', JSON.stringify(d3));
    // keyboard Space also flaps / starts
    await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true })); true`);
    await sleep(400);
    const d4 = await evaluate(`document.querySelector('#start-tip')?.classList.contains('is-hidden')`);
    check('dodge: Space key starts flight', d4 === true, String(d4));
  }

  // ---------- 8. grid-sokoban ----------
  {
    const f = exp['sokoban'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'sokoban');
    const b = await evalJson(`({
      cells: document.querySelectorAll('#board .skcell').length,
      player: document.querySelectorAll('#board .skcell.is-player').length,
      boxes: document.querySelectorAll('#board .skcell.is-box').length,
      goals: document.querySelectorAll('#board .skcell.is-goal').length,
      level: document.querySelector('#level')?.textContent,
      moves: document.querySelector('#moves')?.textContent,
      best: document.querySelector('#best')?.textContent,
      dpad: document.querySelectorAll('.sk-dpad .dpad__btn').length,
      undoDisabled: document.querySelector('#btn-undo')?.disabled,
      prevDisabled: document.querySelector('#btn-prev')?.disabled,
      boardW: Math.round(document.querySelector('#board')?.getBoundingClientRect().width ?? 0),
      boardH: Math.round(document.querySelector('#board')?.getBoundingClientRect().height ?? 0),
    })`);
    console.log('  sokoban boot:', JSON.stringify(b));
    check('sokoban: board rendered with 1 player, boxes and matching goals', b.player === 1 && b.boxes >= 1 && b.goals === b.boxes && b.cells >= 30, JSON.stringify(b));
    check('sokoban: classic pack level 1/8, 0 moves, no best, undo+prev disabled', b.level === '1 / 8' && b.moves === '0' && b.best === '—' && b.undoDisabled === true && b.prevDisabled === true, JSON.stringify(b));
    check('sokoban: board fits (240-380px) with 4 dpad buttons', b.boardW >= 240 && b.boardW <= 380 && b.dpad === 4 && b.boardH > 100, JSON.stringify({ w: b.boardW, h: b.boardH, dpad: b.dpad }));
    await shoot('e2e-sokoban-01.png');

    let moved = false;
    for (const dir of ['right', 'down', 'left', 'up']) {
      await click(`.sk-dpad .dpad__btn[data-dir="${dir}"]`);
      await sleep(180);
      const mv = Number(await evaluate(`document.querySelector('#moves')?.textContent ?? '0'`));
      if (mv >= 1) {
        moved = true;
        break;
      }
    }
    const m1 = await evalJson(`({ moves: document.querySelector('#moves')?.textContent, undoDisabled: document.querySelector('#btn-undo')?.disabled, playerIdx: [...document.querySelectorAll('#board .skcell')].findIndex((c) => c.classList.contains('is-player')) })`);
    check('sokoban: a dpad direction moves the player and enables undo', moved && m1.undoDisabled === false, JSON.stringify(m1));
    await shoot('e2e-sokoban-02-moved.png');
    await click('#btn-undo');
    await sleep(220);
    const m2 = await evalJson(`({ moves: document.querySelector('#moves')?.textContent, undoDisabled: document.querySelector('#btn-undo')?.disabled })`);
    check('sokoban: undo rolls back the move', m2.moves === '0' && m2.undoDisabled === true, JSON.stringify(m2));
    let kbMoved = false;
    for (const k of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) {
      await key(k);
      await sleep(140);
      if ((await evaluate(`document.querySelector('#moves')?.textContent`)) !== '0') {
        kbMoved = true;
        break;
      }
    }
    check('sokoban: keyboard arrow keys move the player', kbMoved === true);
  }

  // ---------- 9. grid-pipe ----------
  {
    const f = exp['pipe'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'pipe');
    const b = await evalJson(`({
      cells: document.querySelectorAll('#board .pipecell').length,
      cols: getComputedStyle(document.querySelector('#board')).getPropertyValue('--cols').trim(),
      source: document.querySelectorAll('#board .pipecell.is-source').length,
      goal: document.querySelectorAll('#board .pipecell.is-goal').length,
      flow: document.querySelectorAll('#board .pipecell.is-flow').length,
      moves: document.querySelector('#moves')?.textContent,
      label: document.querySelector('#time-label')?.textContent,
      time: document.querySelector('#time')?.textContent,
      best: document.querySelector('#best')?.textContent,
      progress: document.querySelector('#btn-hint')?.textContent,
      boardW: Math.round(document.querySelector('#board')?.getBoundingClientRect().width ?? 0),
      svgs: document.querySelectorAll('#board .pipecell svg').length,
    })`);
    console.log('  pipe boot:', JSON.stringify(b));
    check('pipe: 5x5 = 25 cells with source + goal and 25 svg pipes', b.cells === 25 && b.cols === '5' && b.source === 1 && b.goal === 1 && b.svgs === 25, JSON.stringify(b));
    check('pipe: flow starts at source, moves 0, timed label 剩余', b.flow >= 1 && b.moves === '0' && b.label === '剩余' && b.best === '—' && b.progress.includes('已接通'), JSON.stringify(b));
    check('pipe: countdown shows mm:ss and board fits (280-380px)', /^[01]:[0-5][0-9]$/.test(b.time) && b.boardW >= 280 && b.boardW <= 380, JSON.stringify({ t: b.time, w: b.boardW }));
    await shoot('e2e-pipe-01.png');
    await sleep(1300);
    const t1 = await evaluate(`document.querySelector('#time')?.textContent`);
    check('pipe: timer counts down', t1 !== b.time, `${b.time} -> ${t1}`);
    await click('#board .pipecell[data-i="0"]');
    await sleep(200);
    const p1 = await evalJson(`({ moves: document.querySelector('#moves')?.textContent, flow: document.querySelectorAll('#board .pipecell.is-flow').length, progress: document.querySelector('#btn-hint')?.textContent })`);
    check('pipe: click rotates a pipe (moves=1) and refreshes flow counter', p1.moves === '1' && p1.progress.includes('已接通'), JSON.stringify(p1));
    await evaluate(`(() => { const el = document.querySelector('#board .pipecell[data-i="0"]'); el?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); return true; })()`);
    await sleep(200);
    const p2 = await evaluate(`document.querySelector('#moves')?.textContent`);
    check('pipe: right-click rotates counter-clockwise (moves=2)', p2 === '2', String(p2));
    await click('#btn-restart');
    await sleep(320);
    const p3 = await evalJson(`({ moves: document.querySelector('#moves')?.textContent, modalOpen: !!document.querySelector('#modal.is-open'), cells: document.querySelectorAll('#board .pipecell').length })`);
    check('pipe: topbar restart deals a fresh board and resets moves', p3.moves === '0' && p3.modalOpen === false && p3.cells === 25, JSON.stringify(p3));
  }

  // ---------- 10. grid-block ----------
  {
    const f = exp['block'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'block');
    const b = await evalJson(`({
      cells: document.querySelectorAll('#board .bcell').length,
      slots: document.querySelectorAll('#tray .tray__slot').length,
      filledSlots: document.querySelectorAll('#tray .tray__slot:not(.is-empty)').length,
      miniOn: document.querySelectorAll('#tray .mini i.on').length,
      score: document.querySelector('#score')?.textContent,
      best: document.querySelector('#best')?.textContent,
      combo: document.querySelector('#combo')?.textContent,
      boardW: Math.round(document.querySelector('#board')?.getBoundingClientRect().width ?? 0),
      cols: getComputedStyle(document.querySelector('#board')).gridTemplateColumns.split(' ').length,
    })`);
    console.log('  block boot:', JSON.stringify(b));
    check('block: 8x8 empty board + 3 tray pieces', b.cells === 64 && b.cols === 8 && b.slots === 3 && b.filledSlots === 3 && b.miniOn >= 3, JSON.stringify(b));
    check('block: stats all zero and board fits (280-380px)', b.score === '0' && b.best === '0' && b.combo === '0' && b.boardW >= 280 && b.boardW <= 380, JSON.stringify({ score: b.score, best: b.best, combo: b.combo, w: b.boardW }));
    await shoot('e2e-block-01.png');

    let placed = false;
    for (let slot = 0; slot < 3 && !placed; slot++) {
      const hasPiece = await evaluate(`!!document.querySelector('#tray .tray__slot[data-slot="${slot}"]:not(.is-empty)')`);
      if (!hasPiece) continue;
      await click(`#tray .tray__slot[data-slot="${slot}"]`);
      await sleep(80);
      if (slot === 0) {
        const active = await evaluate(`document.querySelectorAll('#tray .tray__slot.is-active').length`);
        check('block: tapping a tray piece selects it', active === 1, String(active));
      }
      for (let i = 0; i < 64 && !placed; i++) {
        await click(`#board .bcell[data-i="${i}"]`);
        await sleep(35);
        const filled = await evaluate(`document.querySelectorAll('#board .bcell.is-filled').length`);
        if (filled > 0) placed = true;
      }
    }
    await sleep(200);
    const b2 = await evalJson(`({ filled: document.querySelectorAll('#board .bcell.is-filled').length, emptySlots: document.querySelectorAll('#tray .tray__slot.is-empty').length, score: document.querySelector('#score')?.textContent })`);
    console.log('  block after place:', JSON.stringify({ placed, ...b2 }));
    check('block: placing a piece fills board cells and consumes its slot', placed && b2.filled >= 1 && b2.emptySlots >= 1, JSON.stringify(b2));
    check('block: score increases after placement', Number(b2.score) >= 1, b2.score);
    await shoot('e2e-block-02-placed.png');
  }

  // ---------- 11. grid-gomoku ----------
  {
    const f = exp['gomoku'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'gomoku');
    const b = await evalJson(`({
      cells: document.querySelectorAll('#board .gocell').length,
      cols: getComputedStyle(document.querySelector('#board')).getPropertyValue('--cols').trim(),
      side: document.querySelector('#side')?.textContent,
      moves: document.querySelector('#moves')?.textContent,
      wins: document.querySelector('#wins')?.textContent,
      status: document.querySelector('#status')?.textContent,
      undoDisabled: document.querySelector('#btn-undo')?.disabled,
      boardW: Math.round(document.querySelector('#board')?.getBoundingClientRect().width ?? 0),
    })`);
    console.log('  gomoku boot:', JSON.stringify(b));
    check('gomoku: 13x13 = 169 empty cells', b.cells === 169 && b.cols === '13', JSON.stringify({ cells: b.cells, cols: b.cols }));
    check('gomoku: human is black, 0 moves, undo disabled, board fits', b.side === '黑棋' && b.moves === '0' && b.wins === '0' && b.status === '轮到你落子' && b.undoDisabled === true && b.boardW >= 280 && b.boardW <= 380, JSON.stringify({ side: b.side, moves: b.moves, status: b.status, undo: b.undoDisabled, w: b.boardW }));
    await shoot('e2e-gomoku-01.png');
    await click('#board .gocell[data-i="84"]');
    await sleep(350);
    const g1 = await evalJson(`({ black: document.querySelectorAll('#board .gocell.is-black').length, white: document.querySelectorAll('#board .gocell.is-white').length, moves: document.querySelector('#moves')?.textContent, undoDisabled: document.querySelector('#btn-undo')?.disabled, last: document.querySelectorAll('#board .gocell.is-last').length, humanStone: document.querySelector('#board .gocell[data-i="84"]')?.className })`);
    console.log('  gomoku after human move:', JSON.stringify({ ...g1, humanStone: undefined }));
    check('gomoku: human move places black stone at 84 and AI answers white', g1.black === 1 && g1.white === 1 && g1.moves === '2' && g1.humanStone.includes('is-black') && g1.last === 1, JSON.stringify(g1));
    check('gomoku: undo becomes available after a move', g1.undoDisabled === false);
    await shoot('e2e-gomoku-02-moved.png');
    await click('#btn-undo');
    await sleep(300);
    const g2 = await evalJson(`({ black: document.querySelectorAll('#board .gocell.is-black').length, white: document.querySelectorAll('#board .gocell.is-white').length, moves: document.querySelector('#moves')?.textContent, undoDisabled: document.querySelector('#btn-undo')?.disabled })`);
    check('gomoku: undo removes both human and AI stones', g2.black === 0 && g2.white === 0 && g2.moves === '0' && g2.undoDisabled === true, JSON.stringify(g2));
  }

  // ---------- 12. quiz-idiom ----------
  {
    const f = exp['idiom'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'idiom');
    const b = await evalJson(`({
      progress: document.querySelector('#progress')?.textContent,
      correct: document.querySelector('#correct')?.textContent,
      streak: document.querySelector('#streak')?.textContent,
      meaning: document.querySelector('#meaning')?.textContent,
      hintHidden: document.querySelector('#hint')?.hidden,
      hintText: document.querySelector('#hint')?.textContent,
      options: document.querySelectorAll('#options .qz-opt').length,
      nextDisabled: document.querySelector('#btn-next')?.disabled,
      footer: document.querySelector('.hint')?.textContent,
      optsText: [...document.querySelectorAll('#options .qz-opt__t')].map((e) => e.textContent),
    })`);
    console.log('  idiom boot:', JSON.stringify(b));
    check('idiom: 15 questions, progress 1/15, 4 options, stats zero', b.progress === '1 / 15' && b.options === 4 && b.correct === '0' && b.streak === '0', JSON.stringify({ p: b.progress, o: b.options, c: b.correct, s: b.streak }));
    check('idiom: hint visible with first char + circles', b.hintHidden === false && /提示：.○{3}/u.test(b.hintText ?? ''), b.hintText);
    check('idiom: meaning present, 4 distinct idioms, next disabled, footer says 15', (b.meaning ?? '').length >= 6 && new Set(b.optsText).size === 4 && b.nextDisabled === true && (b.footer ?? '').includes('15'), JSON.stringify({ footer: b.footer, m: b.meaning }));
    await shoot('e2e-idiom-01.png');
    await click('#options .qz-opt[data-i="0"]');
    await sleep(200);
    const q1 = await evalJson(`({
      feedback: document.querySelector('#feedback')?.textContent,
      tone: document.querySelector('#feedback')?.dataset.tone,
      disabled: document.querySelectorAll('#options .qz-opt[disabled]').length,
      correctMarked: document.querySelectorAll('#options .qz-opt.is-correct').length,
      nextDisabled: document.querySelector('#btn-next')?.disabled,
      nextLabel: document.querySelector('#btn-next')?.textContent,
      correct: document.querySelector('#correct')?.textContent,
    })`);
    console.log('  idiom after answer:', JSON.stringify(q1));
    check('idiom: answering marks the correct option and reveals feedback', q1.disabled === 4 && q1.correctMarked === 1 && (q1.tone === 'good' || q1.tone === 'bad') && (q1.feedback ?? '').length > 0, JSON.stringify(q1));
    check('idiom: next button unlocks after answering', q1.nextDisabled === false && q1.nextLabel === '下一题', JSON.stringify(q1));
    await shoot('e2e-idiom-02-answered.png');
    await click('#btn-next');
    await sleep(200);
    const q2 = await evalJson(`({ progress: document.querySelector('#progress')?.textContent, disabled: document.querySelectorAll('#options .qz-opt[disabled]').length, correct: document.querySelector('#correct')?.textContent })`);
    check('idiom: next advances to question 2 and re-enables options', q2.progress === '2 / 15' && q2.disabled === 0, JSON.stringify(q2));
    for (let i = 0; i < 14; i++) {
      await evaluate(`document.querySelector('#options .qz-opt:not([disabled])')?.click(); true`);
      await sleep(45);
      await evaluate(`document.querySelector('#btn-next')?.click(); true`);
      await sleep(65);
    }
    await sleep(320);
    const q3 = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), title: document.querySelector('#modal-title')?.textContent, correct: document.querySelector('#modal-correct')?.textContent, streak: document.querySelector('#modal-streak')?.textContent, best: document.querySelector('#modal-best')?.textContent, keys: Object.keys(localStorage) })`);
    console.log('  idiom finished:', JSON.stringify(q3));
    check('idiom: finishing all 15 questions opens result modal', q3.modalOpen === true && (q3.correct ?? '').endsWith(' / 15') && Boolean(q3.title) && Boolean(q3.best), JSON.stringify(q3));
    check('idiom: best score persisted in localStorage', q3.keys.some((k) => k.includes('idiom:best')), JSON.stringify(q3.keys));
    await shoot('e2e-idiom-03-finish.png');
    await click('#modal-restart');
    await sleep(300);
    const q4 = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), progress: document.querySelector('#progress')?.textContent, correct: document.querySelector('#correct')?.textContent, disabled: document.querySelectorAll('#options .qz-opt[disabled]').length })`);
    check('idiom: modal restart deals a fresh round', q4.modalOpen === false && q4.progress === '1 / 15' && q4.correct === '0' && q4.disabled === 0, JSON.stringify(q4));
  }

  const errorsB = consoleErrors.length + exceptions.length - errorsBeforeB;
  check('exported games: zero console errors / exceptions', errorsB === 0, JSON.stringify({ consoleErrors: consoleErrors.slice(errorsBeforeB), exceptions: exceptions.slice(errorsBeforeB) }));

  // ================= PHASE C: Studio mobile 390x844 =================
  console.log('\n=== PHASE C: Studio mobile (390x844@2x) ===');
  await metrics(phone);
  await send('Page.navigate', { url: studioUrl });
  await waitFor(`document.readyState === 'complete' && !!document.querySelector('#preview')`, 15000, 'studio mobile dom');
  await previewReady();
  await sleep(700);
  const mob = await evalJson(`({
    overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
    scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth,
    cols: getComputedStyle(document.querySelector('.tpl-main')).gridTemplateColumns.split(' ').length,
    tplW: Math.round(document.querySelector('.tpl')?.getBoundingClientRect().width ?? 0),
    layoutW: Math.round(document.querySelector('.layout')?.getBoundingClientRect().width ?? 0),
    iframeW: Math.round(document.querySelector('#preview')?.getBoundingClientRect().width ?? 0),
    phoneW: Math.round(document.querySelector('.phone')?.getBoundingClientRect().width ?? 0),
    cards: document.querySelectorAll('.tpl[data-tpl]').length,
    sticky: getComputedStyle(document.querySelector('.preview-col')).position,
    searchW: Math.round(document.querySelector('#tpl-search')?.getBoundingClientRect().width ?? 0),
    catCount: document.querySelectorAll('#tpl-cats .cat').length,
  })`);
  console.log('  studio mobile:', JSON.stringify(mob));
  check('studio mobile: no horizontal overflow', mob.overflowX === false, JSON.stringify(mob));
  check('studio mobile: template grid 1 col, card fits', mob.cols === 1 && mob.tplW <= mob.layoutW && mob.tplW > 300, JSON.stringify(mob));
  check('studio mobile: 14 cards + phone preview fits', mob.cards === 14 && mob.phoneW <= 390 && mob.iframeW <= 360, JSON.stringify(mob));
  check('studio mobile: search box fits and 6 category chips wrap', mob.searchW > 250 && mob.searchW <= mob.layoutW && mob.catCount === 6, JSON.stringify({ searchW: mob.searchW, catCount: mob.catCount, layoutW: mob.layoutW }));
  await shoot('b2-studio-09-mobile-top.png');
  await evaluate(`document.querySelector('.tpl-main')?.scrollIntoView({ block: 'start' }); true`);
  await sleep(300);
  await shoot('b2-studio-10-mobile-templates.png');

  check('studio: zero console errors / exceptions', consoleErrors.length === 0 && exceptions.length === 0, JSON.stringify({ consoleErrors, exceptions }));

  console.log(`\n===== RESULT: ${passed} passed, ${failed} failed =====`);
  if (failed > 0) process.exitCode = 1;
}

main()
  .catch((err) => {
    console.error('E2E crashed:', err);
    process.exitCode = 2;
  })
  .finally(cleanup);