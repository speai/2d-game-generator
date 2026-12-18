// Multi-viewport adaptation smoke audit for all 14 game templates.
// Boots every built app (apps/*/dist/index.html) in headless Edge/Chrome at 15 device
// viewports (phones, landscape phones, foldable cover/inner, iPad mini/Air/Pro, landscape
// tablets) and flags: page overflow, interactive controls outside the viewport, main/hint
// below the fold, or boot failure.
//
// Usage: npm run build && npm run adapt:smoke
// Optional env: ONLY_GAME=water,memory  ONLY_VP=phone-land-844x390  SHOT=1  DEBUG=1
//               ADAPT_OUT=<dir>  (default: system tmp dir/games-adapt-audit)
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync, createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('..', import.meta.url));
const outDir = process.env.ADAPT_OUT ?? join(tmpdir(), 'games-adapt-audit');
mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browserCandidates = [
  process.env.CHROME_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const browser = browserCandidates.find((p) => existsSync(p));
if (!browser) {
  console.error('adapt-smoke: no Chromium-based browser found (set CHROME_PATH)');
  process.exit(2);
}
const profileDir = mkdtempSync(join(tmpdir(), 'games-adapt-profile-'));
const port = 9700 + Math.floor(Math.random() * 150);
const httpPort = 4300 + Math.floor(Math.random() * 150);

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
const staticServer = createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
  const filePath = normalize(join(repo, urlPath));
  if (!filePath.startsWith(repo) || !existsSync(filePath) || statSync(filePath).isDirectory()) {
    res.writeHead(404);
    res.end('nf');
    return;
  }
  res.writeHead(200, { 'content-type': MIME[extname(filePath)] ?? 'application/octet-stream' });
  createReadStream(filePath).pipe(res);
});
await new Promise((r) => staticServer.listen(httpPort, '127.0.0.1', r));

const GAMES = [
  ['2048', 'demo-2048', '#stage'],
  ['whack', 'arcade-whack', '#board'],
  ['2248', 'grid-2248', '#board'],
  ['water', 'grid-water', '#tubes'],
  ['sudoku', 'grid-sudoku', '#board'],
  ['mines', 'grid-mines', '#board'],
  ['memory', 'grid-memory', '#cards'],
  ['snake', 'arcade-snake', '#board'],
  ['dodge', 'arcade-dodge', '#stage'],
  ['sokoban', 'grid-sokoban', '#board'],
  ['pipe', 'grid-pipe', '#board'],
  ['block', 'grid-block', '#board'],
  ['gomoku', 'grid-gomoku', '#board'],
  ['idiom', 'quiz-idiom', '#options'],
].map(([id, dir, main]) => ({ id, main, url: `http://127.0.0.1:${httpPort}/apps/${dir}/dist/index.html` }));
const missing = GAMES.filter((g) => !existsSync(join(repo, 'apps', g.url.split('/apps/')[1].split('/dist')[0], 'dist', 'index.html')));
if (missing.length) {
  console.error(`adapt-smoke: missing built apps (${missing.map((g) => g.id).join(', ')}). Run npm run build first.`);
  process.exit(2);
}

// Representative device matrix (CSS px). mobile=true emulates phone/tablet viewport meta behavior.
const VIEWPORTS = [
  { name: 'iphone-se-320x568', w: 320, h: 568, mobile: true },
  { name: 'android-360x640', w: 360, h: 640, mobile: true },
  { name: 'iphone-15-390x844', w: 390, h: 844, mobile: true },
  { name: 'promax-430x932', w: 430, h: 932, mobile: true },
  { name: 'fold-cover-344x882', w: 344, h: 882, mobile: true },
  { name: 'fold-inner-673x841', w: 673, h: 841, mobile: true },
  { name: 'fold-inner-841x673-land', w: 841, h: 673, mobile: true },
  { name: 'phone-land-844x390', w: 844, h: 390, mobile: true },
  { name: 'ipad-mini-744x1133', w: 744, h: 1133, mobile: true },
  { name: 'ipad-mini-land-1133x744', w: 1133, h: 744, mobile: true },
  { name: 'ipad-820x1180', w: 820, h: 1180, mobile: true },
  { name: 'ipad-1180x820-land', w: 1180, h: 820, mobile: true },
  { name: 'ipad-pro11-834x1194', w: 834, h: 1194, mobile: true },
  { name: 'ipad-pro129-1024x1366', w: 1024, h: 1366, mobile: true },
  { name: 'ipad-pro129-land-1366x1024', w: 1366, h: 1024, mobile: true },
];

const proc = spawn(browser, [
  '--headless=new', `--remote-debugging-port=${port}`, '--disable-gpu', '--no-first-run',
  '--no-default-browser-check', '--hide-scrollbars', '--force-device-scale-factor=1',
  '--no-sandbox', `--user-data-dir=${profileDir}`, 'about:blank',
], { stdio: 'ignore' });

let exitCode = 0;
async function cleanup(code) {
  try { proc.kill(); } catch {}
  try { staticServer.close(); } catch {}
  await sleep(300);
  try { rmSync(profileDir, { recursive: true, force: true }); } catch {}
  process.exit(code);
}
process.on('SIGINT', () => cleanup(130));

for (let i = 0; i < 80; i++) {
  try { const r = await fetch(`http://127.0.0.1:${port}/json/version`); if (r.ok) break; } catch {}
  await sleep(150);
}
const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
let nextId = 0;
const pending = new Map();
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
});
const send = (method, params = {}) => new Promise((resolveSend) => {
  const id = ++nextId;
  pending.set(id, resolveSend);
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) throw new Error(`eval: ${res.result.exceptionDetails.text}`);
  return res.result?.result?.value;
};
const evalJson = async (expr) => JSON.parse(await evaluate(`JSON.stringify(${expr})`));
const metrics = (w, h, mobile) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
const shoot = async (name) => {
  const res = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(outDir, name), Buffer.from(res.result.data, 'base64'));
};

await send('Page.enable');
await send('Runtime.enable');
const results = [];
const only = process.env.ONLY_GAME ? process.env.ONLY_GAME.split(',') : null;
const onlyVp = process.env.ONLY_VP ? process.env.ONLY_VP.split(',') : null;

for (const game of GAMES) {
  if (only && !only.includes(game.id)) continue;
  for (const vp of VIEWPORTS) {
    if (onlyVp && !onlyVp.includes(vp.name)) continue;
    await metrics(vp.w, vp.h, vp.mobile);
    await send('Page.navigate', { url: game.url });
    let booted = false;
    for (let i = 0; i < 60; i++) {
      try {
        if (await evaluate(`document.readyState === 'complete' && !!document.querySelector('.topbar') && (document.querySelector('[data-brand="name"]')?.textContent ?? '').length > 0`)) { booted = true; break; }
      } catch {}
      await sleep(100);
    }
    if (!booted) { results.push({ game: game.id, vp: vp.name, booted: false }); continue; }
    await sleep(320);
    const m = await evalJson(`(() => {
      const vw = window.innerWidth, vh = window.innerHeight;
      const doc = document.documentElement;
      const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) }; };
      const app = document.querySelector('#app');
      const mainEl = document.querySelector('main');
      const board = document.querySelector(${JSON.stringify(game.main)});
      const hint = document.querySelector('.hint');
      const vis = (el) => { if (!el) return false; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
      const all = [...document.querySelectorAll('button, .btn, .icon-btn, [role="button"], .seg__item, [data-dir], .numpad__key, .qz-opt, .tray__slot, .card, .scell, .mcell')].filter((el) => vis(el) && !el.closest('.modal:not(.is-open)'));
      const small = all.filter((el) => { const r = el.getBoundingClientRect(); return r.width < 36 || r.height < 36; }).map((el) => { const r = el.getBoundingClientRect(); return { id: el.id || el.className.split(' ').slice(0,2).join('.'), w: Math.round(r.width), h: Math.round(r.height) }; });
      const outside = all.filter((el) => { const r = el.getBoundingClientRect(); return r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1; }).map((el) => el.id || el.className.split(' ').slice(0,2).join('.'));
      return {
        vw, vh,
        overflowX: doc.scrollWidth > vw + 1, scrollW: doc.scrollWidth, scrollH: doc.scrollHeight,
        overflowY: doc.scrollHeight > vh + 1,
        app: R(app), main: R(mainEl),
        board: R(board), hint: R(hint), hintHidden: !vis(hint),
        smallCount: small.length, smallSample: small.slice(0, 4),
        outsideCount: outside.length, outsideSample: outside.slice(0, 4),
      };
    })()`);
    results.push({ game: game.id, vp: vp.name, ...m });
    if (process.env.DEBUG) console.log(`DEBUG ${game.id} @ ${vp.name}:`, JSON.stringify(m));
    if (process.env.SHOT && (m.overflowX || m.overflowY || m.outsideCount > 0)) await shoot(`${game.id}-${vp.name}.png`);
  }
  console.log(`audited ${game.id}`);
}

writeFileSync(join(outDir, 'results.json'), JSON.stringify(results, null, 1));
const issues = results.filter((r) => r.booted === false || r.overflowX || r.overflowY || r.outsideCount > 0 || (r.main && r.main.b > r.vh + 1) || (r.hint && !r.hintHidden && r.hint.b > r.vh + 1));
console.log(`\nTOTAL ${results.length} runs, ${issues.length} flagged`);
for (const r of issues) {
  console.log(`- ${r.game} @ ${r.vp}: boot=${r.booted} ovX=${r.overflowX}(${r.scrollW}/${r.vw}) ovY=${r.overflowY}(${r.scrollH}/${r.vh}) app=${r.app?.w}x${r.app?.h} board=${r.board?.w}x${r.board?.h} mainB=${r.main?.b}/${r.vh} hintB=${r.hint?.b} outside=${r.outsideCount} ${JSON.stringify(r.outsideSample ?? [])} small=${r.smallCount}`);
}
console.log('\nBoard sizes by game for selected viewports:');
for (const vpName of ['iphone-se-320x568', 'iphone-15-390x844', 'fold-inner-673x841', 'ipad-820x1180', 'ipad-pro129-land-1366x1024']) {
  const rows = results.filter((r) => r.vp === vpName && r.board);
  if (rows.length) console.log(vpName + ': ' + rows.map((r) => `${r.game}=${r.board.w}x${r.board.h}`).join(' '));
}
console.log(`Results JSON: ${join(outDir, 'results.json')}`);
if (issues.length) exitCode = 1;
await cleanup(exitCode);