// Multi-viewport + full-screen + robustness audit for all 14 game templates + Studio.
// Boots every built app (apps/*/dist/index.html) in headless Edge/Chrome and checks:
//  1) device matrix: 23 viewports (phones, short landscape phones, foldables, iPad portrait/landscape)
//  2) full-screen shell contract: viewport-fit=cover, locked body, no scroll/selection, fullscreen button
//  3) safe-area profiles: simulated notch / home-indicator insets (portrait + landscape + iPad)
//  4) live rotation: 390x844 -> 844x390 -> 390x844 without reload (fold / rotate resilience)
//  5) DPR 2x/3x: layout stability + canvas backing-store sharpness (Pixi cap 2x, Canvas2D cap 3x)
//  6) dynamic viewport height: 390x844 -> 390x740 -> 390x844 (browser chrome show/hide) + canvas resize
//  7) content stress: very long brand name / tagline / hint on phone + tiny landscape
//  8) modal stress: shared modal with long copy inside notch-safe content box (fits or scrolls)
//  9) touch: real CDP touch events for 2048 swipe, dodge tap, sudoku cell+pad, snake d-pad
// 10) themes: all 6 skins cycle, theme-color == computed --bg, iOS status-bar style, persistence
// 11) zoom: 120% / 150% browser zoom simulated as reduced CSS viewport (325x703 / 260x563)
// 12) VirtualStage probe: dodge logical world 360x600 is never stretched and stays centered
// 13) Studio: 7 viewports (320 phone -> 1440 desktop) no page overflow, controls in bounds, preview usable
// 14) runtime errors: uncaught errors / unhandled rejections on every boot are flagged
// 15) every game run also checks interactive controls pairwise overlap and the 10-item shell contract
// 16) sound: mute button toggles icon + aria-pressed and survives reload (unmute also survives reload)
// 17) a11y: prefers-reduced-motion CSS kicks in, #live-region is visually hidden polite status,
//     modal focus/inert/Tab-trap/announce + close restore (2048), hidden pause/resume lifecycle (whack)
// Current total: 613 runs (585 + 14 sound + 14 a11y).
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
  ['box-push', 'grid-box-push', '#board'],
  ['pipe', 'grid-pipe', '#board'],
  ['block', 'grid-block', '#board'],
  ['gomoku', 'grid-gomoku', '#board'],
  ['idiom', 'quiz-idiom', '#options'],
  ['link', 'grid-link', '#board'],
  ['word-guess', 'quiz-word-guess', '#board'],
  ['trivia', 'quiz-trivia', '#options'],
  ['solitaire', 'cards-solitaire', '#tableau'],
  ['idle', 'idle-clicker', '.idle-main'],
  ['breakout', 'arcade-breakout', '#stage'],
  ['shooter', 'arcade-shooter', '#stage'],
  ['bubble', 'arcade-bubble', '#stage'],
  ['match3', 'grid-match3', '#board'],
  ['fruit-merge', 'physics-fruit-merge', '#stage'],
  ['runner', 'arcade-runner', '#stage'],
  ['grid-nonogram', 'grid-nonogram', '#board'],
  ['grid-slide', 'grid-slide', '#board'],
  ['physics-slingshot', 'physics-slingshot', '#stage'],
  ['arcade-slice', 'arcade-slice', '#stage'],
  ['tower-defense', 'tower-defense', '#stage'],
  ['cards-roguelike', 'cards-roguelike', '#hand'],
  ['idle-miner', 'idle-miner', '#btn-mine'],
  ['sim-farm', 'sim-farm', '#plots'],
  ['gadget-hidden', 'gadget-hidden', '#scene'],
  ['roguelike-grid', 'roguelike-grid', '#board'],
  ['arcade-jump', 'arcade-jump', '#stage'],
  ['arcade-pong', 'arcade-pong', '#stage'],
  ['physics-hoop', 'physics-hoop', '#stage'],
  ['rhythm-memory', 'rhythm-memory', '#pads'],
  ['story-choices', 'story-choices', '#story-card'],
  ['story-chat', 'story-chat', '#messages'],
  ['gadget-spot', 'gadget-spot', '#panel-right'],
  ['sim-cafe', 'sim-cafe', '#order-card'],
  ['board-reversi', 'board-reversi', '#board'],
  ['board-battleship', 'board-battleship', '#enemy-grid'],
  ['grid-maze', 'grid-maze', '#maze-board'],
  ['grid-peg', 'grid-peg', '#board'],
  ['board-checkers', 'board-checkers', '#board'],
  ['grid-path', 'grid-path', '#board'],
  ['grid-laser', 'grid-laser', '#board'],
  ['board-dice', 'board-dice', '#dice'],
  ['grid-fall', 'grid-fall', '#board'],
  ['grid-arrow', 'grid-arrow', '#board'],
  ['grid-pop', 'grid-pop', '#board'],
  ['arcade-stack', 'arcade-stack', '#stage'],
  ['physics-pool', 'physics-pool', '#stage'],
  ['physics-golf', 'physics-golf', '#stage'],
  ['physics-soccer', 'physics-soccer', '#stage'],
  ['physics-darts', 'physics-darts', '#stage'],
  ['casual-flip', 'casual-flip', '#stage'],
  ['casual-skip', 'casual-skip', '#stage'],
  ['sim-fishing', 'sim-fishing', '#stage'],
  ['rhythm-piano', 'rhythm-piano', '#stage'],
  ['grid-color', 'grid-color', '#stage'],
  ['gadget-scratch', 'gadget-scratch', '#stage'],
  ['gadget-fidget', 'gadget-fidget', '#stage'],
  ['sim-organize', 'sim-organize', '#stage'],
  ['arcade-jet', 'arcade-jet', '#stage'],
  ['arcade-gravity', 'arcade-gravity', '#stage'],
  ['arcade-glider', 'arcade-glider', '#stage'],
  ['arcade-tower', 'arcade-tower', '#stage'],
  ['sim-cook', 'sim-cook', '#stage'],
  ['sim-fix', 'sim-fix', '#stage'],
  ['sim-flower', 'sim-flower', '#stage'],
  ['sim-dressup', 'sim-dressup', '#stage'],
  ['grid-columns', 'grid-columns', '#stage'],
  ['grid-triple', 'grid-triple', '#stage'],
  ['grid-lines', 'grid-lines', '#stage'],
  ['merge-orders', 'merge-orders', '#stage'],
  ['grid-hex-block', 'grid-hex-block', '#stage'],
  ['grid-tangram', 'grid-tangram', '#stage'],
  ['grid-dots', 'grid-dots', '#stage'],
  ['grid-loop', 'grid-loop', '#stage'],
  ['quiz-math', 'quiz-math', '#stage'],
  ['cards-24', 'cards-24', '#stage'],
  ['quiz-cards', 'quiz-cards', '#stage'],
  ['quiz-typing', 'quiz-typing', '#stage'],
  ['quiz-chain', 'quiz-chain', '#stage'],
  ['word-search', 'word-search', '#stage'],
  ['word-cross', 'word-cross', '#stage'],
  ['quiz-hanzi', 'quiz-hanzi', '#stage'],
  ['board-bingo', 'board-bingo', '#stage'],
  ['grid-sort', 'grid-sort', '#stage'],
  ['idle-pet', 'idle-pet', '#stage'],
  ['quiz-duo', 'quiz-duo', '#stage'],
  ['arcade-grow', 'arcade-grow', '#stage'],
  ['arcade-gates', 'arcade-gates', '#stage'],
  ['idle-hatch', 'idle-hatch', '#stage'],
  ['kids-math', 'kids-math', '#stage'],
  ['rhythm-tap', 'rhythm-tap', '#stage'],
  ['arcade-boxer', 'arcade-boxer', '#stage'],
  ['arcade-claw', 'arcade-claw', '#stage'],
  ['quiz-daily', 'quiz-daily', '#stage'],
  ['merge-board', 'merge-board', '#stage'],
  ['merge-rush', 'merge-rush', '#stage'],
  ['physics-balance', 'physics-balance', '#stage'],
  ['arcade-pinball', 'arcade-pinball', '#stage'],
  ['quiz-language', 'quiz-language', '#stage'],
  ['arcade-racer', 'arcade-racer', '#stage'],
  ['arcade-platformer', 'arcade-platformer', '#stage'],
  ['physics-pin', 'physics-pin', '#stage'],
  ['physics-draw', 'physics-draw', '#stage'],
  ['physics-screw', 'physics-screw', '#stage'],
  ['rhythm-tiles', 'rhythm-tiles', '#stage'],
  ['arcade-bike', 'arcade-bike', '#stage'],
  ['tower-maze', 'tower-maze', '#stage'],
  ['cards-dungeon', 'cards-dungeon', '#stage'],
  ['gadget-room', 'gadget-room', '#stage'],
  ['roguelike-archer', 'roguelike-archer', '#stage'],
].map(([id, dir, main]) => ({ id, main, url: `http://127.0.0.1:${httpPort}/apps/${dir}/dist/index.html` }));
const missing = GAMES.filter((g) => !existsSync(join(repo, 'apps', g.url.split('/apps/')[1].split('/dist')[0], 'dist', 'index.html')));
const studioMissing = !existsSync(join(repo, 'apps', 'studio', 'dist', 'index.html'));
if (missing.length || studioMissing) {
  const parts = [missing.length ? `missing built apps (${missing.map((g) => g.id).join(', ')})` : '', studioMissing ? 'missing built Studio (apps/studio/dist/index.html)' : ''].filter(Boolean);
  console.error(`adapt-smoke: ${parts.join('; ')}. Run npm run build first.`);
  process.exit(2);
}
const STUDIO_URL = `http://127.0.0.1:${httpPort}/apps/studio/dist/index.html`;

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
  { name: 'legacy-land-480x320', w: 480, h: 320, mobile: true },
  { name: 'iphone-se-land-568x320', w: 568, h: 320, mobile: true },
  { name: 'iphone-8-land-667x375', w: 667, h: 375, mobile: true },
  { name: 'iphone-x-land-812x375', w: 812, h: 375, mobile: true },
  { name: 'promax-land-932x430', w: 932, h: 430, mobile: true },
  { name: 'fold-cover-land-882x344', w: 882, h: 344, mobile: true },
  { name: 'ipad-mini-744x1133', w: 744, h: 1133, mobile: true },
  { name: 'ipad-mini-land-1133x744', w: 1133, h: 744, mobile: true },
  { name: 'ipad-768x1024', w: 768, h: 1024, mobile: true },
  { name: 'ipad-1024x768-land', w: 1024, h: 768, mobile: true },
  { name: 'ipad-820x1180', w: 820, h: 1180, mobile: true },
  { name: 'ipad-1180x820-land', w: 1180, h: 820, mobile: true },
  { name: 'ipad-pro11-834x1194', w: 834, h: 1194, mobile: true },
  { name: 'ipad-pro129-1024x1366', w: 1024, h: 1366, mobile: true },
  { name: 'ipad-pro129-land-1366x1024', w: 1366, h: 1024, mobile: true },
];

// Simulated safe-area insets (CSS px): iPhone notch portrait / landscape and iPad status bar.
const SAFE_PROFILES = [
  { name: 'safe-notch-390x844', w: 390, h: 844, mobile: true, top: 47, bottom: 34, left: 0, right: 0 },
  { name: 'safe-notch-844x390-land', w: 844, h: 390, mobile: true, top: 0, bottom: 21, left: 47, right: 47 },
  { name: 'safe-ipad-820x1180', w: 820, h: 1180, mobile: true, top: 24, bottom: 20, left: 0, right: 0 },
];

// Content + modal stress: standard phone, smallest portrait phone, extreme short landscape with safe insets.
const STRESS_PROFILES = [
  { name: 'stress-390x844', w: 390, h: 844, mobile: true, top: 48, bottom: 34, left: 0, right: 0 },
  { name: 'stress-320x568', w: 320, h: 568, mobile: true, top: 0, bottom: 0, left: 0, right: 0 },
  { name: 'stress-480x320', w: 480, h: 320, mobile: true, top: 0, bottom: 12, left: 24, right: 24 },
];

const THEME_EXPECT = {
  cream: '#faf8ef',
  noir: '#0c0f15',
  mint: '#f0faf7',
  sakura: '#fff5f7',
  midnight: '#070b18',
  ember: '#140d0b',
};
const DARK_SET = new Set(['noir', 'midnight', 'ember']);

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
  if (res.result?.exceptionDetails) throw new Error(`eval: ${res.result.exceptionDetails.text} ${res.result.exceptionDetails.exception?.description ?? ''}`);
  return res.result?.result?.value;
};
const evalJson = async (expr) => JSON.parse(await evaluate(`JSON.stringify(${expr})`));
const metrics = (w, h, mobile, dpr = 1) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile });
const shoot = async (name) => {
  const res = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(outDir, name), Buffer.from(res.result.data, 'base64'));
};

await send('Page.enable');
await send('Runtime.enable');
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `
    window.__adaptErrors = [];
    window.addEventListener('error', (e) => {
      if (e && e.message) window.__adaptErrors.push(String(e.message).slice(0, 200));
    });
    window.addEventListener('unhandledrejection', (e) => {
      const reason = e && e.reason;
      window.__adaptErrors.push(String((reason && reason.message) || reason || 'unhandledrejection').slice(0, 200));
    });
  `,
});

const results = [];
const only = process.env.ONLY_GAME ? process.env.ONLY_GAME.split(',') : null;
const onlyVp = process.env.ONLY_VP ? process.env.ONLY_VP.split(',') : null;

async function waitReady() {
  for (let i = 0; i < 80; i++) {
    try {
      if (await evaluate(`document.readyState === 'complete' && !!document.querySelector('.topbar') && (document.querySelector('[data-brand="name"]')?.textContent ?? '').length > 0`)) {
        await sleep(360);
        return true;
      }
    } catch {}
    await sleep(100);
  }
  return false;
}

async function bootGame(game, vp, dpr = 1) {
  await metrics(vp.w, vp.h, vp.mobile, dpr);
  await send('Page.navigate', { url: game.url });
  return waitReady();
}

async function waitStudioReady() {
  for (let i = 0; i < 150; i++) {
    try {
      if (await evaluate(`document.readyState === 'complete' && !!document.querySelector('#preview') && document.querySelector('#preview').dataset.state === 'ready'`)) {
        await sleep(220);
        return true;
      }
    } catch {}
    await sleep(100);
  }
  return false;
}

async function bootStudio(vp) {
  await metrics(vp.w, vp.h, vp.mobile, 1);
  await send('Page.navigate', { url: STUDIO_URL });
  return waitStudioReady();
}

async function measure(game, safe = null) {
  const s = safe ?? { top: 0, bottom: 0, left: 0, right: 0 };
  return evalJson(`(() => {
    const vw = window.innerWidth, vh = window.innerHeight;
    const doc = document.documentElement;
    const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) }; };
    const app = document.querySelector('#app');
    const mainEl = document.querySelector('main');
    const board = document.querySelector(${JSON.stringify(game.main)});
    const hint = document.querySelector('.hint');
    const vis = (el) => { if (!el) return false; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
    const all = [...document.querySelectorAll('button, .btn, .icon-btn, [role="button"], .seg__item, [data-dir], .numpad__key, .qz-opt, .tray__slot, .card, .scell, .mcell')].filter((el) => vis(el) && !el.closest('.modal:not(.is-open)'));
    const cn = (el) => { const c = el.className; return typeof c === 'string' ? c : el.getAttribute('class') ?? ''; };
    const small = all.filter((el) => { const r = el.getBoundingClientRect(); return r.width < 36 || r.height < 36; }).map((el) => { const r = el.getBoundingClientRect(); return { id: el.id || cn(el).split(' ').slice(0,2).join('.'), w: Math.round(r.width), h: Math.round(r.height) }; });
    const outside = all.filter((el) => { const r = el.getBoundingClientRect(); return r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1; }).map((el) => el.id || cn(el).split(' ').slice(0,2).join('.'));
    const label = (el) => el.id || (cn(el).split(' ').slice(0, 2).join('.') || el.tagName.toLowerCase());
    const overlaps = [];
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j];
        if (a.contains(b) || b.contains(a)) continue;
        const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
        const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
        const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
        if (ox > 2 && oy > 2) overlaps.push({ a: label(a), b: label(b), ox: Math.round(ox), oy: Math.round(oy) });
      }
    }
    const safeL = ${s.left}, safeT = ${s.top}, safeR = vw - ${s.right}, safeB = vh - ${s.bottom};
    const outsideSafe = ${safe ? 'true' : 'false'} ? all.filter((el) => { const r = el.getBoundingClientRect(); return r.left < safeL - 1 || r.right > safeR + 1 || r.top < safeT - 1 || r.bottom > safeB + 1; }).map((el) => el.id || cn(el).split(' ').slice(0,2).join('.')) : [];
    const csHtml = getComputedStyle(doc), csBody = getComputedStyle(document.body);
    const metaV = document.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? '';
    const ctxEv = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    document.body.dispatchEvent(ctxEv);
    const gesEv = new Event('gesturestart', { cancelable: true });
    document.dispatchEvent(gesEv);
    const shell = {
      viewportFit: metaV.includes('viewport-fit=cover') && metaV.includes('user-scalable=no'),
      themeColor: !!document.querySelector('meta[name="theme-color"]'),
      bodyFixed: csBody.position === 'fixed',
      htmlLocked: csHtml.overflow === 'hidden' && csHtml.overscrollBehavior === 'none',
      touchManip: csBody.touchAction.includes('manipulation'),
      noSelect: csBody.userSelect === 'none',
      fullscreenBtn: !!document.querySelector('#btn-fullscreen'),
      fullscreenBtnShown: !!document.querySelector('#btn-fullscreen') && !document.querySelector('#btn-fullscreen').hidden,
      appFills: !!app && Math.abs(app.getBoundingClientRect().height - vh) <= 2,
      contextMenuBlocked: ctxEv.defaultPrevented,
      gestureBlocked: gesEv.defaultPrevented,
    };
    shell.ok = ['viewportFit', 'themeColor', 'bodyFixed', 'htmlLocked', 'touchManip', 'noSelect', 'fullscreenBtn', 'appFills', 'contextMenuBlocked', 'gestureBlocked'].every((k) => shell[k]);
    const canvases = [...document.querySelectorAll('canvas')].filter((c) => vis(c)).map((c) => {
      const r = c.getBoundingClientRect();
      return { id: c.id || 'canvas', cw: c.width, ch: c.height, w: Math.round(r.width), h: Math.round(r.height) };
    });
    let vstage = null, vstageHost = null;
    const vstageEl = document.querySelector('[data-vstage]');
    if (vstageEl) {
      const vr = vstageEl.getBoundingClientRect();
      vstageHost = { w: vr.width, h: vr.height };
      try { vstage = JSON.parse(vstageEl.getAttribute('data-vstage') || 'null'); } catch { vstage = 'invalid-json'; }
    }
    return {
      vw, vh,
      overflowX: doc.scrollWidth > vw + 1, scrollW: doc.scrollWidth, scrollH: doc.scrollHeight,
      overflowY: doc.scrollHeight > vh + 1,
      app: R(app), main: R(mainEl),
      board: R(board), hint: R(hint), hintHidden: !vis(hint),
      smallCount: small.length, smallSample: small.slice(0, 4),
      outsideCount: outside.length, outsideSample: outside.slice(0, 4),
      overlapCount: overlaps.length, overlapSample: overlaps.slice(0, 4),
      outsideSafeCount: outsideSafe.length, outsideSafeSample: outsideSafe.slice(0, 4),
      topbar: R(document.querySelector('.topbar')), stats: R(document.querySelector('.stats')), foot: R(document.querySelector('.qz-foot')),
      safeOverflow: ${safe ? `true` : 'false'} ? (() => { const m = R(mainEl), h = R(hint); const hide = !hint || !vis(hint); return Boolean((m && (m.t < ${s.top} - 1 || m.b > vh - ${s.bottom} + 1)) || (h && !hide && (h.t < ${s.top} - 1 || h.b > vh - ${s.bottom} + 1))); })() : false,
      errors: (window.__adaptErrors ?? []).slice(0, 4),
      canvases,
      vstage,
      vstageHost,
      shell,
    };
  })()`);
  const vstageIssues = vstageProblems(game, m, dpr);
  if (vstageIssues.length) m.vstageIssues = vstageIssues;
  return m;
}

/** Games that publish a `data-vstage` probe (VirtualStage logical viewport), with their design size. */
const VSTAGE_SPECS = new Map([
  ['dodge', { w: 360, h: 600 }],
  ['breakout', { w: 360, h: 640 }],
  ['shooter', { w: 360, h: 640 }],
  ['bubble', { w: 360, h: 640 }],
  ['fruit-merge', { w: 360, h: 640 }],
  ['runner', { w: 360, h: 600 }],
  ['physics-slingshot', { w: 360, h: 640 }],
  ['arcade-slice', { w: 360, h: 640 }],
  ['arcade-pong', { w: 360, h: 520 }],
  ['physics-hoop', { w: 360, h: 520 }],
  ['physics-pool', { w: 360, h: 240 }],
  ['physics-golf', { w: 360, h: 520 }],
  ['physics-soccer', { w: 360, h: 520 }],
  ['physics-darts', { w: 360, h: 440 }],
  ['casual-flip', { w: 360, h: 520 }],
  ['casual-skip', { w: 360, h: 520 }],
  ['sim-fishing', { w: 360, h: 520 }],
  ['rhythm-piano', { w: 360, h: 520 }],
  ['grid-color', { w: 360, h: 520 }],
  ['gadget-scratch', { w: 360, h: 520 }],
  ['gadget-fidget', { w: 360, h: 520 }],
  ['arcade-jet', { w: 360, h: 520 }],
  ['arcade-gravity', { w: 360, h: 520 }],
  ['arcade-glider', { w: 360, h: 520 }],
  ['arcade-tower', { w: 360, h: 520 }],
  ['grid-columns', { w: 360, h: 520 }],
  ['physics-balance', { w: 360, h: 520 }],
  ['arcade-pinball', { w: 360, h: 520 }],
  ['arcade-racer', { w: 360, h: 640 }],
  ['arcade-platformer', { w: 360, h: 520 }],
  ['physics-pin', { w: 360, h: 520 }],
  ['physics-draw', { w: 360, h: 520 }],
  ['physics-screw', { w: 360, h: 520 }],
  ['rhythm-tiles', { w: 360, h: 520 }],
  ['arcade-bike', { w: 360, h: 520 }],
  ['roguelike-archer', { w: 360, h: 520 }],
]);
const VSTAGE_GAMES = new Set(VSTAGE_SPECS.keys());

/** Verify the live logical viewport mapping: no stretch, centered contain fit, safe frame inside visible. */
function vstageProblems(game, m, dpr = 1) {
  if (!VSTAGE_GAMES.has(game.id)) return [];
  const p = m.vstage;
  if (!p || typeof p !== 'object') return ['missing or invalid data-vstage probe'];
  const host = m.vstageHost;
  if (!host) return ['missing [data-vstage] host'];
  const issues = [];
  for (const k of ['logicalWidth', 'logicalHeight', 'scale', 'offsetX', 'offsetY', 'canvasWidth', 'canvasHeight', 'pixelRatio']) {
    if (!Number.isFinite(p[k])) issues.push(`probe.${k} not finite`);
  }
  if (issues.length) return issues;
  if (p.mode !== 'contain') issues.push(`unexpected mode ${p.mode}`);
  const spec = VSTAGE_SPECS.get(game.id);
  if (p.logicalWidth !== spec.w || p.logicalHeight !== spec.h) issues.push(`unexpected logical ${p.logicalWidth}x${p.logicalHeight}`);
  const drawnW = p.logicalWidth * p.scale;
  const drawnH = p.logicalHeight * p.scale;
  const eps = 1.25;
  if (p.offsetX < -eps || p.offsetY < -eps) issues.push(`negative offset ${p.offsetX.toFixed(2)},${p.offsetY.toFixed(2)}`);
  if (p.offsetX + drawnW > host.w + eps || p.offsetY + drawnH > host.h + eps) {
    issues.push(`design rect escapes host (${drawnW.toFixed(1)}x${drawnH.toFixed(1)} in ${host.w.toFixed(1)}x${host.h.toFixed(1)})`);
  }
  if (Math.abs(drawnW - host.w) > eps && Math.abs(drawnH - host.h) > eps) {
    issues.push(`contain fit not touching edge (${drawnW.toFixed(1)}x${drawnH.toFixed(1)} vs ${host.w.toFixed(1)}x${host.h.toFixed(1)})`);
  }
  if (Math.abs(p.offsetX + drawnW / 2 - host.w / 2) > eps || Math.abs(p.offsetY + drawnH / 2 - host.h / 2) > eps) {
    issues.push('design rect not centered in host');
  }
  if (Math.abs(drawnW / drawnH - p.logicalWidth / p.logicalHeight) > 1e-4) issues.push('design aspect distorted');
  const design = { x: 0, y: 0, w: p.logicalWidth, h: p.logicalHeight };
  const inside = (a, b) => Boolean(a && b) && a.x >= b.x - 0.01 && a.y >= b.y - 0.01 && a.x + a.w <= b.x + b.w + 0.01 && a.y + a.h <= b.y + b.h + 0.01;
  if (!p.visibleRect || !p.safeRect || !p.logicalViewport) {
    issues.push('probe rects missing');
  } else {
    if (!inside(p.safeRect, p.visibleRect)) issues.push('safeRect outside visibleRect');
    if (!inside(p.visibleRect, design)) issues.push('visibleRect outside design');
    if (p.mode === 'contain' && !inside(p.logicalViewport, design)) issues.push('logicalViewport outside design');
  }
  const canv = (m.canvases ?? [])[0];
  if (!canv) {
    issues.push('canvas missing');
  } else {
    if (canv.cw !== p.canvasWidth || canv.ch !== p.canvasHeight) issues.push(`probe canvas ${p.canvasWidth}x${p.canvasHeight} != live ${canv.cw}x${canv.ch}`);
    const expectedRatio = Math.min(dpr, 3);
    if (Math.abs(p.pixelRatio - expectedRatio) > 1e-6) issues.push(`pixelRatio ${p.pixelRatio} != ${expectedRatio}`);
  }
  return issues;
}

/** Canvas backing store must cover its CSS box at the expected sharpness cap. */
function canvasProblems(game, dpr, canvases) {
  const needsCanvas = game.id === '2048' || VSTAGE_GAMES.has(game.id);
  const list = canvases ?? [];
  if (needsCanvas && list.length === 0) return ['canvas missing'];
  const cap = VSTAGE_GAMES.has(game.id) ? 3 : 2;
  const expected = Math.min(dpr, cap);
  const problems = [];
  for (const c of list) {
    if (c.w < 4 || c.h < 4) continue;
    if (Math.abs(c.cw - c.w * expected) > 3 || Math.abs(c.ch - c.h * expected) > 3) {
      problems.push(`${c.id}: buffer ${c.cw}x${c.ch} vs css ${c.w}x${c.h} @x${expected}`);
    }
  }
  return problems;
}

function isIssue(r) {
  if (r.booted === false) return true;
  if (r.phase === 'touch' || r.phase === 'theme' || r.phase === 'sound' || r.phase === 'a11y') return r.ok === false;
  if (r.phase === 'modal') return r.bad === true;
  if (Array.isArray(r.errors) && r.errors.length > 0) return true;
  if (Array.isArray(r.canvasIssues) && r.canvasIssues.length > 0) return true;
  if (Array.isArray(r.vstageIssues) && r.vstageIssues.length > 0) return true;
  if (r.phase === 'studio') {
    if (!r.preview || r.preview.usable !== true) return true;
    if (r.tplCards !== GAMES.length) return true;
    if (r.wideCount > 0) return true;
  }
  if (r.overflowX || r.overflowY || r.outsideCount > 0 || r.overlapCount > 0) return true;
  if (r.main && r.main.b > r.vh + 1) return true;
  if (r.hint && !r.hintHidden && r.hint.b > r.vh + 1) return true;
  if (r.outsideSafeCount > 0 || r.safeOverflow) return true;
  if (r.shell && !r.shell.ok) return true;
  return false;
}

// ---------- 1. Device matrix ----------
for (const game of GAMES) {
  if (only && !only.includes(game.id)) continue;
  for (const vp of VIEWPORTS) {
    if (onlyVp && !onlyVp.includes(vp.name)) continue;
    const booted = await bootGame(game, vp);
    if (!booted) { results.push({ phase: 'matrix', game: game.id, vp: vp.name, booted: false }); continue; }
    const m = await measure(game);
    results.push({ phase: 'matrix', game: game.id, vp: vp.name, ...m });
    if (process.env.DEBUG) console.log(`DEBUG ${game.id} @ ${vp.name}:`, JSON.stringify({ board: m.board, main: m.main, shell: m.shell }));
    if (process.env.SHOT && isIssue({ ...m, phase: 'matrix' }) && (m.overflowX || m.overflowY || m.outsideCount > 0 || m.outsideSafeCount > 0)) await shoot(`${game.id}-${vp.name}.png`);
  }
  if (!onlyVp) console.log(`audited matrix ${game.id}`);
}

// ---------- 2. Safe-area profiles ----------
for (const game of GAMES) {
  if (only && !only.includes(game.id)) continue;
  if (onlyVp) continue; // safe-area phase runs with the full device pass or ONLY_GAME
  for (const p of SAFE_PROFILES) {
    const booted = await bootGame(game, p);
    if (!booted) { results.push({ phase: 'safe', game: game.id, vp: p.name, booted: false }); continue; }
    await evaluate(`(() => { const s = document.createElement('style'); s.textContent = ':root{--safe-top:${p.top}px !important;--safe-right:${p.right}px !important;--safe-bottom:${p.bottom}px !important;--safe-left:${p.left}px !important;}'; document.head.appendChild(s); })()`);
    await sleep(120);
    const m = await measure(game, p);
    results.push({ phase: 'safe', game: game.id, vp: p.name, safe: p, ...m });
    if (process.env.SHOT && (isIssue(m) || m.outsideSafeCount > 0)) await shoot(`${game.id}-${p.name}.png`);
  }
  console.log(`audited safe ${game.id}`);
}

// ---------- 3. Live rotation (no reload): 390x844 -> 844x390 -> 390x844 ----------
if (!onlyVp) {
  for (const game of GAMES) {
    if (only && !only.includes(game.id)) continue;
    const vpPortrait = { name: 'rotate-390x844', w: 390, h: 844, mobile: true };
    const vpLandscape = { name: 'rotate-844x390', w: 844, h: 390, mobile: true };
    if (!(await bootGame(game, vpPortrait))) { results.push({ phase: 'rotate', game: game.id, vp: 'rotate-boot', booted: false }); continue; }
    await metrics(vpLandscape.w, vpLandscape.h, true);
    await sleep(560);
    const land = await measure(game);
    results.push({ phase: 'rotate', game: game.id, vp: 'rotate-to-844x390', ...land });
    await metrics(vpPortrait.w, vpPortrait.h, true);
    await sleep(560);
    const port = await measure(game);
    results.push({ phase: 'rotate', game: game.id, vp: 'rotate-back-390x844', ...port });
    console.log(`audited rotate ${game.id}`);
  }
}

// ---------- 4. DPR 2x / 3x (layout + canvas backing store) ----------
if (!onlyVp) {
  for (const game of GAMES) {
    if (only && !only.includes(game.id)) continue;
    for (const dpr of [2, 3]) {
      const vpName = `dpr${dpr}-390x844`;
      const booted = await bootGame(game, { w: 390, h: 844, mobile: true }, dpr);
      if (!booted) { results.push({ phase: 'dpr', game: game.id, vp: vpName, dpr, booted: false }); continue; }
      await sleep(160);
      const m = await measure(game, null, dpr);
      const canvasIssues = canvasProblems(game, dpr, m.canvases);
      results.push({ phase: 'dpr', game: game.id, vp: vpName, dpr, ...m, canvasIssues });
    }
    console.log(`audited dpr ${game.id}`);
  }
}

// ---------- 5. Dynamic viewport height + canvas resize (no reload) ----------
if (!onlyVp) {
  for (const game of GAMES) {
    if (only && !only.includes(game.id)) continue;
    if (!(await bootGame(game, { w: 390, h: 844, mobile: true }))) {
      results.push({ phase: 'resize', game: game.id, vp: 'resize-boot', booted: false });
      continue;
    }
    await metrics(390, 740, true);
    await sleep(520);
    const shrunk = await measure(game);
    results.push({ phase: 'resize', game: game.id, vp: 'resize-390x740', ...shrunk, canvasIssues: canvasProblems(game, 1, shrunk.canvases) });
    await metrics(390, 844, true);
    await sleep(520);
    const restored = await measure(game);
    results.push({ phase: 'resize', game: game.id, vp: 'resize-back-390x844', ...restored, canvasIssues: canvasProblems(game, 1, restored.canvases) });
    console.log(`audited resize ${game.id}`);
  }
}

// ---------- 6 + 7. Content stress + modal stress (notch-safe, tiny landscape) ----------
if (!onlyVp) {
  const LONG_NAME = '超长品牌名称压力测试超级无敌长标题一二三四五六七八九十';
  const LONG_SUB = '这是一条非常非常非常长的副标题用来测试省略号与顶栏高度是否稳定以及操作按钮是否会被挤出屏幕';
  const LONG_HINT = '这是一条很长的玩法提示：滑动方块合并数字，达到目标分数即可过关；连续操作会触发连击加成，请合理规划每一步移动，避免棋盘被填满。'.repeat(2) + ' SUPERCALIFRAGILISTICEXPIALIDOCIOUSSUPERCALIFRAGILISTICEXPIALIDOCIOUS';
  for (const game of GAMES) {
    if (only && !only.includes(game.id)) continue;
    for (const sv of STRESS_PROFILES) {
      if (!(await bootGame(game, sv))) {
        results.push({ phase: 'stress', game: game.id, vp: sv.name, booted: false });
        continue;
      }
      await evaluate(`(() => {
        const name = document.querySelector('[data-brand="name"]');
        const sub = document.querySelector('[data-brand="tagline"]');
        const hint = document.querySelector('.hint');
        if (name) name.textContent = ${JSON.stringify(LONG_NAME)};
        if (sub) sub.textContent = ${JSON.stringify(LONG_SUB)};
        if (hint) hint.textContent = ${JSON.stringify(LONG_HINT)};
      })()`);
      await sleep(140);
      const m = await measure(game);
      results.push({ phase: 'stress', game: game.id, vp: sv.name, ...m });
      if (process.env.SHOT && isIssue({ ...m, phase: 'stress' })) await shoot(`${game.id}-${sv.name}.png`);

      // Modal stress: inject shared modal markup + simulated safe-area insets.
      await evaluate(`(() => {
        const s = document.createElement('style');
        s.textContent = ':root{--safe-top:${sv.top}px !important;--safe-right:${sv.right}px !important;--safe-bottom:${sv.bottom}px !important;--safe-left:${sv.left}px !important;}';
        document.head.appendChild(s);
        const host = document.createElement('div');
        host.id = '__adapt-modal';
        host.className = 'modal is-open';
        host.setAttribute('role', 'dialog');
        host.setAttribute('aria-modal', 'true');
        host.innerHTML = \`
          <div class="modal__card">
            <span class="modal__eyebrow">GAME OVER</span>
            <h2 class="modal__title">超长弹窗标题测试：安全区与横屏下依然完整</h2>
            <p class="modal__text">${'这是一段很长的说明文字，用来模拟真实结算弹窗在极小屏幕、字体放大和长文案下的排版压力。'.repeat(4)}</p>
            <div class="modal__scores">
              <div class="stat"><span class="stat__label">本局分数</span><span class="stat__value">12,345</span></div>
              <div class="stat"><span class="stat__label">最高分</span><span class="stat__value">98,765</span></div>
            </div>
            <div class="modal__actions">
              <button class="btn btn--primary btn--block" type="button">再来一局</button>
              <button class="btn btn--ghost btn--block" type="button">返回首页</button>
            </div>
          </div>\`;
        document.body.appendChild(host);
      })()`);
      await sleep(140);
      const modal = await evalJson(`(() => {
        const vw = window.innerWidth, vh = window.innerHeight;
        const modal = document.querySelector('#__adapt-modal');
        const card = modal?.querySelector('.modal__card');
        if (!modal || !card) return { bad: true, reason: 'modal missing' };
        const r = card.getBoundingClientRect();
        const safeL = ${sv.left}, safeT = ${sv.top}, safeR = vw - ${sv.right}, safeB = vh - ${sv.bottom};
        const within = r.left >= safeL - 1 && r.right <= safeR + 1 && r.top >= safeT - 1 && r.bottom <= safeB + 1;
        const cardOverflowX = card.scrollWidth > card.clientWidth + 1;
        const maxScroll = card.scrollHeight - card.clientHeight;
        const cs = getComputedStyle(card);
        card.scrollTop = 0;
        card.scrollTop = 99999;
        const scrolled = card.scrollTop;
        card.scrollTop = 0;
        const scrollOk = maxScroll <= 1 || ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && scrolled > 0);
        const bad = !within || cardOverflowX || !scrollOk;
        return { bad, within, cardOverflowX, scrollOk, maxScroll, scrolled, overflowY: cs.overflowY, card: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) }, safe: { left: safeL, top: safeT, right: safeR, bottom: safeB } };
      })()`);
      results.push({ phase: 'modal', game: game.id, vp: sv.name, ...modal });
      if (process.env.SHOT && modal.bad) await shoot(`${game.id}-${sv.name}-modal.png`);
    }
    console.log(`audited stress+modal ${game.id}`);
  }
}

// ---------- 8. Touch interactions (real CDP touch events) ----------
if (!onlyVp) {
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const dispatchTouch = (type, points) => send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const tapAt = async (x, y) => {
    await dispatchTouch('touchStart', [{ x: Math.round(x), y: Math.round(y), id: 1 }]);
    await sleep(45);
    await dispatchTouch('touchEnd', []);
    await sleep(240);
  };
  const swipeAt = async (x1, y1, x2, y2) => {
    await dispatchTouch('touchStart', [{ x: Math.round(x1), y: Math.round(y1), id: 1 }]);
    for (let i = 1; i <= 5; i++) {
      await dispatchTouch('touchMove', [{ x: Math.round(x1 + ((x2 - x1) * i) / 5), y: Math.round(y1 + ((y2 - y1) * i) / 5), id: 1 }]);
      await sleep(24);
    }
    await dispatchTouch('touchEnd', []);
    await sleep(280);
  };
  const touchVp = { w: 390, h: 844, mobile: true };

  // 2048: swipe tile move, persisted state must change.
  {
    const game = GAMES.find((g) => g.id === '2048');
    if (game && (!only || only.includes(game.id))) {
      let ok = false, detail = {};
      if (await bootGame(game, touchVp)) {
        await evaluate('localStorage.clear()');
        if (await bootGame(game, touchVp)) {
          const stage = await evalJson(`(() => { const r = document.querySelector('#stage').getBoundingClientRect(); return { cx: r.x + r.width / 2, cy: r.y + r.height / 2, w: r.width, h: r.height }; })()`);
          const readSave = () => evaluate(`(() => { const k = Object.keys(localStorage).find((key) => key.endsWith('-save')); return k ? localStorage.getItem(k) : ''; })()`);
          const before = await readSave();
          const dirs = [[-1, 0], [0, -1], [1, 0], [0, 1]];
          for (const [dx, dy] of dirs) {
            await swipeAt(stage.cx, stage.cy, stage.cx + dx * Math.min(140, stage.w * 0.4), stage.cy + dy * Math.min(140, stage.h * 0.4));
            const after = await readSave();
            if (after && after !== before) { ok = true; detail = { saveChanged: true, dir: [dx, dy] }; break; }
          }
          if (!ok) detail = { saveChanged: false };
        }
      }
      results.push({ phase: 'touch', game: '2048', vp: 'touch-390x844', ok, detail });
    }
  }
  // Dodge: tap to start (start tip hides).
  {
    const game = GAMES.find((g) => g.id === 'dodge');
    if (game && (!only || only.includes(game.id))) {
      let ok = false, detail = {};
      if (await bootGame(game, touchVp)) {
        const stage = await evalJson(`(() => { const r = document.querySelector('#stage').getBoundingClientRect(); return { cx: r.x + r.width / 2, cy: r.y + r.height / 2 }; })()`);
        await tapAt(stage.cx, stage.cy);
        detail = await evalJson(`(() => { const tip = document.querySelector('#start-tip'); return { tipHidden: !!tip && tip.classList.contains('is-hidden') }; })()`);
        ok = detail.tipHidden === true;
      }
      results.push({ phase: 'touch', game: 'dodge', vp: 'touch-390x844', ok, detail });
    }
  }
  // Sudoku: tap an empty cell then tap a safe digit on the numpad.
  {
    const game = GAMES.find((g) => g.id === 'sudoku');
    if (game && (!only || only.includes(game.id))) {
      let ok = false, detail = {};
      if (await bootGame(game, touchVp)) {
        const pick = await evalJson(`(() => {
          const cells = [...document.querySelectorAll('.scell')];
          const grid = cells.map((c) => c.textContent.trim());
          for (let i = 0; i < 81; i++) {
            if (cells[i].classList.contains('is-given') || grid[i]) continue;
            const r = Math.floor(i / 9), c = i % 9, br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
            const used = new Set();
            for (let k = 0; k < 9; k++) { used.add(grid[r * 9 + k]); used.add(grid[k * 9 + c]); }
            for (let rr = br; rr < br + 3; rr++) for (let cc = bc; cc < bc + 3; cc++) used.add(grid[rr * 9 + cc]);
            let d = 0;
            for (let n = 1; n <= 9; n++) if (!used.has(String(n))) { d = n; break; }
            if (!d) continue;
            const rect = cells[i].getBoundingClientRect();
            return { i, d, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
          }
          return null;
        })()`);
        if (pick) {
          await tapAt(pick.x, pick.y);
          const key = await evalJson(`(() => {
            const btn = [...document.querySelectorAll('.numpad__key')].find((b) => (b.querySelector('.numpad__digit')?.textContent ?? b.textContent).trim() === ${JSON.stringify(String(pick.d))});
            if (!btn) return null;
            const r = btn.getBoundingClientRect();
            return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
          })()`);
          if (key) {
            await tapAt(key.x, key.y);
            detail = await evalJson(`(() => { const cell = document.querySelectorAll('.scell')[${pick.i}]; return { placed: (cell?.textContent ?? '').trim(), digit: ${JSON.stringify(String(pick.d))} }; })()`);
            ok = detail.placed === detail.digit;
          } else {
            detail = { error: 'numpad key not found', pick };
          }
        } else {
          detail = { error: 'no editable cell' };
        }
      }
      results.push({ phase: 'touch', game: 'sudoku', vp: 'touch-390x844', ok, detail });
    }
  }
  // Snake: tap d-pad to start and hide the start tip.
  {
    const game = GAMES.find((g) => g.id === 'snake');
    if (game && (!only || only.includes(game.id))) {
      let ok = false, detail = {};
      if (await bootGame(game, touchVp)) {
        const btn = await evalJson(`(() => { const b = document.querySelector('.dpad__btn[data-dir="up"]'); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
        await tapAt(btn.x, btn.y);
        detail = await evalJson(`(() => { const tip = document.querySelector('#start-tip'); return { tipHidden: !!tip && tip.classList.contains('is-hidden') }; })()`);
        ok = detail.tipHidden === true;
      }
      results.push({ phase: 'touch', game: 'snake', vp: 'touch-390x844', ok, detail });
    }
  }
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });
}

// ---------- 9. Theme cycle + system chrome + persistence ----------
if (!onlyVp) {
  const themeVp = { w: 390, h: 844, mobile: true };
  const readChrome = () => evalJson(`(() => {
    const root = document.documentElement;
    const bg = getComputedStyle(root).getPropertyValue('--bg').trim().toLowerCase();
    const meta = (document.querySelector('meta[name="theme-color"]')?.getAttribute('content') ?? '').trim().toLowerCase();
    const apple = (document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.getAttribute('content') ?? '');
    return { theme: root.dataset.theme ?? '', meta, bg, apple, scheme: root.style.colorScheme };
  })()`);
  for (const game of GAMES) {
    if (only && !only.includes(game.id)) continue;
    if (!(await bootGame(game, themeVp))) {
      results.push({ phase: 'theme', game: game.id, vp: 'theme-390x844', booted: false, ok: false });
      continue;
    }
    const states = [await readChrome()];
    for (let i = 0; i < 5; i++) {
      await evaluate(`document.querySelector('#btn-theme')?.click()`);
      await sleep(130);
      states.push(await readChrome());
    }
    const seen = states.map((s) => s.theme);
    const unique = [...new Set(seen)].sort();
    const expectedThemes = Object.keys(THEME_EXPECT).sort();
    const allThemes = expectedThemes.length === unique.length && expectedThemes.every((t, i) => t === unique[i]);
    const badStates = states.filter((s) => {
      const exp = THEME_EXPECT[s.theme];
      const dark = DARK_SET.has(s.theme);
      return !exp || s.meta !== exp || s.bg !== exp || s.apple !== (dark ? 'black-translucent' : 'default') || s.scheme !== (dark ? 'dark' : 'light');
    });
    const lastTheme = seen[seen.length - 1];
    await send('Page.navigate', { url: game.url });
    const reloaded = await waitReady();
    const persisted = reloaded ? (await readChrome()).theme : '';
    const ok = allThemes && badStates.length === 0 && reloaded && persisted === lastTheme;
    results.push({ phase: 'theme', game: game.id, vp: 'theme-390x844', ok, seen, badStates, lastTheme, persisted, reloaded });
    await evaluate('localStorage.clear()');
    console.log(`audited theme ${game.id}`);
  }
}

// ---------- 10. Sound UI: mute toggle, icon swap, aria-pressed, reload persistence ----------
if (!onlyVp) {
  const soundVp = { w: 390, h: 844, mobile: true };
  const readSound = () => evalJson(`(() => {
    const btn = document.querySelector('#btn-sound');
    const on = document.querySelector('#ico-sound-on');
    const off = document.querySelector('#ico-sound-off');
    const vis = (el) => {
      if (!el) return false;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return !el.hasAttribute('hidden') && cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0;
    };
    return {
      pressed: btn?.getAttribute('aria-pressed') ?? '',
      onVis: vis(on), offVis: vis(off),
      onHidden: on?.hasAttribute('hidden') === true, offHidden: off?.hasAttribute('hidden') === true,
    };
  })()`);
  for (const game of GAMES) {
    if (only && !only.includes(game.id)) continue;
    const errs = [];
    const collectErrors = async () => {
      const e = await evaluate('(window.__adaptErrors ?? []).slice(0, 4)');
      if (Array.isArray(e)) errs.push(...e);
    };
    if (!(await bootGame(game, soundVp))) {
      results.push({ phase: 'sound', game: game.id, vp: 'sound-390x844', booted: false, ok: false });
      continue;
    }
    await collectErrors();
    await evaluate('localStorage.clear()');
    await send('Page.navigate', { url: game.url });
    if (!(await waitReady())) {
      results.push({ phase: 'sound', game: game.id, vp: 'sound-390x844', booted: false, ok: false });
      continue;
    }
    const initial = await readSound();
    await evaluate(`document.querySelector('#btn-sound')?.click()`);
    await sleep(140);
    const muted = await readSound();
    await collectErrors();
    await send('Page.navigate', { url: game.url });
    const reloadedMuted = await waitReady();
    const mutedAfterReload = reloadedMuted ? await readSound() : null;
    await evaluate(`document.querySelector('#btn-sound')?.click()`);
    await sleep(140);
    const unmuted = await readSound();
    await collectErrors();
    await send('Page.navigate', { url: game.url });
    const reloadedUnmuted = await waitReady();
    const unmutedAfterReload = reloadedUnmuted ? await readSound() : null;
    await collectErrors();
    const ok =
      !!initial && initial.pressed === 'true' && initial.onVis && !initial.offVis &&
      !!muted && muted.pressed === 'false' && !muted.onVis && muted.offVis && muted.onHidden && !muted.offHidden &&
      reloadedMuted && !!mutedAfterReload && mutedAfterReload.pressed === 'false' && mutedAfterReload.offVis && mutedAfterReload.onHidden && !mutedAfterReload.onVis &&
      !!unmuted && unmuted.pressed === 'true' && unmuted.onVis && !unmuted.offVis && unmuted.offHidden &&
      reloadedUnmuted && !!unmutedAfterReload && unmutedAfterReload.pressed === 'true' && unmutedAfterReload.onVis && !unmutedAfterReload.offVis &&
      errs.length === 0;
    results.push({
      phase: 'sound', game: game.id, vp: 'sound-390x844', ok,
      detail: { ok, initial, muted, reloadedMuted, mutedAfterReload, unmuted, reloadedUnmuted, unmutedAfterReload, errors: [...new Set(errs)] },
    });
    await evaluate('localStorage.clear()');
    console.log(`audited sound ${game.id}`);
  }
}

// ---------- 11. Accessibility: reduced motion, live region, modal focus/inert/announce, hidden lifecycle ----------
if (!onlyVp) {
  const a11yVp = { w: 390, h: 844, mobile: true };
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const readReduced = () => evalJson(`(() => {
    const reg = document.querySelector('#live-region');
    let liveHidden = false;
    if (reg) {
      const cs = getComputedStyle(reg);
      const r = reg.getBoundingClientRect();
      liveHidden = cs.position === 'absolute' && r.width <= 1.01 && r.height <= 1.01 && cs.overflow === 'hidden';
    }
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;animation:probe-spin 2s linear infinite;transition:all 1s;';
    document.body.appendChild(probe);
    const pcs = getComputedStyle(probe);
    const parseDur = (s) => Math.max(0, ...String(s || '0s').split(',').map((x) => {
      const t = x.trim(); const n = parseFloat(t) || 0; return t.endsWith('ms') ? n / 1000 : n;
    }));
    const animDur = parseDur(pcs.animationDuration);
    const transDur = parseDur(pcs.transitionDuration);
    probe.remove();
    return {
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      live: !!reg,
      liveRole: reg?.getAttribute('role') ?? '',
      liveLive: reg?.getAttribute('aria-live') ?? '',
      liveAtomic: reg?.getAttribute('aria-atomic') ?? '',
      liveHidden, animDur, transDur,
    };
  })()`);

  for (const game of GAMES) {
    if (only && !only.includes(game.id)) continue;
    if (!(await bootGame(game, a11yVp))) {
      results.push({ phase: 'a11y', game: game.id, vp: 'a11y-390x844', booted: false, ok: false });
      continue;
    }
    const m = await measure(game);
    const snap = await readReduced();
    const baseOk =
      (m.errors?.length ?? 0) === 0 && !m.overflowX && !m.overflowY &&
      m.outsideCount === 0 && m.overlapCount === 0 && m.shell?.ok === true;
    const basicOk =
      baseOk && snap.reduced && snap.live && snap.liveRole === 'status' && snap.liveLive === 'polite' &&
      snap.liveAtomic === 'true' && snap.liveHidden && snap.animDur <= 0.001 && snap.transDur <= 0.001;
    const detail = { basicOk, ...snap };
    let ok = basicOk;

    if (game.id === '2048') {
      // Inject a game-over save to verify modal focus, inert background, live score announcement,
      // Tab trap and close cleanup. Key = games: + storagePrefix + `${brand.id}-save`.
      const payload = {
        state: {
          size: 4, tiles: [], score: 128, moves: 12, target: 2048, targetReached: false,
          nextTileId: 1, rngState: 1, status: 'over',
        },
        history: [],
        best: 128,
      };
      // SaveStore wraps data in a versioned envelope: { v, savedAt, data }.
      const envelope = { v: 1, savedAt: Date.now(), data: payload };
      await evaluate(`localStorage.setItem('games:demo-2048-save', ${JSON.stringify(JSON.stringify(envelope))})`);
      await send('Page.navigate', { url: game.url });
      const ready = await waitReady();
      let modalSeen = false;
      for (let i = 0; i < 40 && ready; i++) {
        if (await evaluate(`document.querySelector('#modal')?.classList.contains('is-open') === true`)) { modalSeen = true; break; }
        await sleep(80);
      }
      const modalSnap = await evalJson(`(() => {
        const modal = document.querySelector('#modal');
        const app = document.querySelector('#app');
        const reg = document.querySelector('#live-region');
        const active = document.activeElement;
        const focusables = [...modal.querySelectorAll('button:not([disabled]):not([hidden]), a[href], input:not([disabled]):not([hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
          .filter((el) => !el.hasAttribute('hidden') && !el.closest('[hidden]') && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden');
        const last = focusables[focusables.length - 1];
        if (last) {
          last.focus();
          modal.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
        }
        const afterTab = document.activeElement;
        return {
          open: modal.classList.contains('is-open'),
          activeInside: modal.contains(active),
          activeId: active?.id ?? '',
          appInert: app.hasAttribute('inert'),
          appHidden: app.getAttribute('aria-hidden'),
          liveText: reg?.textContent ?? '',
          liveHasScore: /128/.test(reg?.textContent ?? ''),
          focusCount: focusables.length,
          trapWrapped: focusables.length === 0 || afterTab === focusables[0],
          afterTabId: afterTab?.id ?? '',
        };
      })()`);
      await evaluate(`document.querySelector('#modal-restart')?.click()`);
      await sleep(200);
      const closedSnap = await evalJson(`(() => {
        const modal = document.querySelector('#modal');
        const app = document.querySelector('#app');
        return {
          open: modal.classList.contains('is-open'),
          appInert: app.hasAttribute('inert'),
          appHidden: app.getAttribute('aria-hidden'),
          activeInside: modal.contains(document.activeElement),
          liveExists: !!document.querySelector('#live-region'),
          errors: (window.__adaptErrors ?? []).slice(0, 4),
        };
      })()`);
      const modalOk = ready && modalSeen && modalSnap.open && modalSnap.activeInside && modalSnap.appInert && modalSnap.liveHasScore && modalSnap.trapWrapped;
      const closedOk = closedSnap.open === false && closedSnap.appInert === false && closedSnap.appHidden === null && closedSnap.activeInside === false && closedSnap.liveExists && closedSnap.errors.length === 0;
      detail.modalFocus = { ready, modalSeen, modalSnap, closedSnap, modalOk, closedOk };
      ok = ok && modalOk && closedOk;
      await evaluate('localStorage.clear()');
    }

    if (game.id === 'whack') {
      // Fresh round: timer must tick, freeze while document.hidden, and resume on visible.
      await send('Page.navigate', { url: game.url });
      const wReady = await waitReady();
      const t0 = wReady ? await evaluate(`document.querySelector('#time')?.textContent ?? ''`) : '';
      await sleep(280);
      const t1 = wReady ? await evaluate(`document.querySelector('#time')?.textContent ?? ''`) : '';
      await evaluate(`(() => {
        try { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); } catch {}
        document.dispatchEvent(new Event('visibilitychange'));
      })()`);
      await sleep(90);
      const tHiddenStart = await evaluate(`document.querySelector('#time')?.textContent ?? ''`);
      await sleep(700);
      const tHiddenEnd = await evaluate(`document.querySelector('#time')?.textContent ?? ''`);
      await evaluate(`(() => {
        try { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); } catch {}
        document.dispatchEvent(new Event('visibilitychange'));
      })()`);
      await sleep(480);
      const tResumed = await evaluate(`document.querySelector('#time')?.textContent ?? ''`);
      const lifecycleOk = wReady && t0 !== '' && t1 !== t0 && tHiddenStart === tHiddenEnd && tResumed !== tHiddenEnd;
      detail.lifecycle = { t0, t1, tHiddenStart, tHiddenEnd, tResumed, lifecycleOk };
      ok = ok && lifecycleOk;
    }

    results.push({ phase: 'a11y', game: game.id, vp: 'a11y-390x844', ...m, ok, detail });
    await evaluate('localStorage.clear()');
    console.log(`audited a11y ${game.id}`);
  }
  await send('Emulation.setEmulatedMedia', { features: [] });
}

// ---------- 12. Browser zoom (120% / 150%) simulated as a reduced CSS viewport ----------
// At 150% zoom a 390x844 phone exposes a ~260x563 CSS-px layout viewport; the
// layout must reflow to the compact shell without horizontal overflow or overlaps.
if (!onlyVp) {
  const ZOOMS = [
    { name: 'zoom-120pct-325x703', w: Math.round(390 / 1.2), h: Math.round(844 / 1.2) },
    { name: 'zoom-150pct-260x563', w: Math.round(390 / 1.5), h: Math.round(844 / 1.5) },
  ];
  for (const game of GAMES) {
    if (only && !only.includes(game.id)) continue;
    for (const z of ZOOMS) {
      const booted = await bootGame(game, { ...z, mobile: true });
      if (!booted) { results.push({ phase: 'zoom', game: game.id, vp: z.name, booted: false }); continue; }
      const m = await measure(game);
      results.push({ phase: 'zoom', game: game.id, vp: z.name, ...m });
      if (process.env.SHOT && isIssue({ ...m, phase: 'zoom' })) await shoot(`${game.id}-${z.name}.png`);
    }
    console.log(`audited zoom ${game.id}`);
  }
}

// ---------- 13. Studio generator page: phone -> tablet -> desktop ----------
const STUDIO_VIEWPORTS = [
  { name: 'studio-320x568', w: 320, h: 568, mobile: true },
  { name: 'studio-390x844', w: 390, h: 844, mobile: true },
  { name: 'studio-phone-land-844x390', w: 844, h: 390, mobile: true },
  { name: 'studio-ipad-768x1024', w: 768, h: 1024, mobile: true },
  { name: 'studio-ipad-land-1024x768', w: 1024, h: 768, mobile: true },
  { name: 'studio-ipad-pro129-land-1366x1024', w: 1366, h: 1024, mobile: true },
  { name: 'studio-desktop-1440x900', w: 1440, h: 900, mobile: false },
];

async function measureStudio() {
  return evalJson(`(() => {
    const vw = window.innerWidth, vh = window.innerHeight;
    const doc = document.documentElement;
    const vis = (el) => { if (!el) return false; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
    const label = (el) => el.id || (typeof el.className === 'string' ? el.className.split(' ').slice(0, 2).join('.') : el.tagName.toLowerCase());
    const controls = [...new Set(document.querySelectorAll('button, a[href], input, select, textarea, [role="button"]'))].filter((el) => vis(el));
    const outside = controls.filter((el) => { const r = el.getBoundingClientRect(); return r.left < -1 || r.right > vw + 1; }).map(label);
    const overlaps = [];
    for (let i = 0; i < controls.length; i++) {
      for (let j = i + 1; j < controls.length; j++) {
        const a = controls[i], b = controls[j];
        if (a.contains(b) || b.contains(a)) continue;
        const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
        const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
        const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
        if (ox > 2 && oy > 2) overlaps.push({ a: label(a), b: label(b), ox: Math.round(ox), oy: Math.round(oy) });
      }
    }
    const skipTags = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'HEAD', 'TITLE', 'BR', 'NOSCRIPT']);
    const wide = [];
    for (const el of document.querySelectorAll('body *')) {
      if (skipTags.has(el.tagName)) continue;
      if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
      if (!vis(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.left < -1 || r.right > vw + 1) wide.push({ el: label(el), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) });
    }
    const iframe = document.querySelector('#preview');
    let preview = { exists: false, usable: false };
    if (iframe) {
      const r = iframe.getBoundingClientRect();
      const cs = getComputedStyle(iframe);
      preview = {
        exists: true,
        state: iframe.dataset.state ?? '',
        srcdocLen: (iframe.getAttribute('srcdoc') ?? '').length,
        w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right),
        fitsX: r.left >= -1 && r.right <= vw + 1,
        pointerEvents: cs.pointerEvents,
        usable: iframe.dataset.state === 'ready' && (iframe.getAttribute('srcdoc') ?? '').length > 64 && r.width >= 200 && r.height >= 280 && r.left >= -1 && r.right <= vw + 1 && cs.pointerEvents !== 'none',
      };
    }
    const tplCards = document.querySelectorAll('#tpl-grid .tpl[data-tpl]').length;
    const keyControls = ['#tpl-search', '#btn-generate', '#btn-share', '#btn-pwa', '#in-name'].every((s) => !!document.querySelector(s));
    return {
      vw, vh,
      overflowX: doc.scrollWidth > vw + 1, scrollW: doc.scrollWidth,
      controlsCount: controls.length,
      outsideCount: outside.length, outsideSample: outside.slice(0, 6),
      overlapCount: overlaps.length, overlapSample: overlaps.slice(0, 6),
      wideCount: wide.length, wideSample: wide.slice(0, 8),
      tplCards, keyControls, preview,
      errors: (window.__adaptErrors ?? []).slice(0, 4),
    };
  })()`);
}

if (!onlyVp && (!only || only.includes('studio'))) {
  for (const vp of STUDIO_VIEWPORTS) {
    const booted = await bootStudio(vp);
    if (!booted) { results.push({ phase: 'studio', vp: vp.name, booted: false }); continue; }
    const m = await measureStudio();
    results.push({ phase: 'studio', vp: vp.name, ...m });
    if (process.env.SHOT && isIssue({ phase: 'studio', ...m })) await shoot(`${vp.name}.png`);
  }
  console.log('audited studio');
}

writeFileSync(join(outDir, 'results.json'), JSON.stringify(results, null, 1));
const issues = results.filter(isIssue);
const byPhase = (phase) => results.filter((r) => r.phase === phase);
const counts = ['matrix', 'safe', 'rotate', 'dpr', 'resize', 'stress', 'modal', 'touch', 'theme', 'sound', 'a11y', 'zoom', 'studio']
  .map((phase) => `${phase}=${byPhase(phase).length}`)
  .join(', ');
console.log(`\nTOTAL ${results.length} runs: ${counts}, ${issues.length} flagged`);
for (const r of issues) {
  if (r.phase === 'sound' || r.phase === 'a11y') {
    console.log(`- [${r.phase}] ${r.game} @ ${r.vp}: ${JSON.stringify(r.detail ?? { ok: r.ok, booted: r.booted })}`);
    continue;
  }
  if (r.phase === 'touch' || r.phase === 'theme' || r.phase === 'modal') {
    console.log(`- [${r.phase}] ${r.game} @ ${r.vp}: ${JSON.stringify(r.detail ?? { ok: r.ok, bad: r.bad, reason: r.reason, within: r.within, cardOverflowX: r.cardOverflowX, scrollOk: r.scrollOk, seen: r.seen, badStates: r.badStates, persisted: r.persisted, lastTheme: r.lastTheme })}`);
    continue;
  }
  if (r.phase === 'studio') {
    console.log(`- [studio] ${r.vp}: boot=${r.booted} ovX=${r.overflowX}(${r.scrollW}/${r.vw}) outside=${r.outsideCount} ${JSON.stringify(r.outsideSample ?? [])} overlap=${r.overlapCount} ${JSON.stringify(r.overlapSample ?? [])} wide=${r.wideCount} ${JSON.stringify(r.wideSample ?? [])} tplCards=${r.tplCards} keyControls=${r.keyControls} preview=${JSON.stringify(r.preview ?? null)} errors=${JSON.stringify(r.errors ?? [])}`);
    continue;
  }
  console.log(`- [${r.phase}] ${r.game} @ ${r.vp}: boot=${r.booted} ovX=${r.overflowX}(${r.scrollW}/${r.vw}) ovY=${r.overflowY}(${r.scrollH}/${r.vh}) app=${r.app?.w}x${r.app?.h} board=${r.board?.w}x${r.board?.h} mainB=${r.main?.b}/${r.vh} hintB=${r.hint?.b} outside=${r.outsideCount} overlap=${r.overlapCount} ${JSON.stringify(r.overlapSample ?? [])} safeOutside=${r.outsideSafeCount} errors=${JSON.stringify(r.errors ?? [])} canvas=${JSON.stringify(r.canvasIssues ?? [])} vstage=${JSON.stringify(r.vstageIssues ?? [])} ${JSON.stringify(r.outsideSafeSample ?? r.outsideSample ?? [])} shell=${JSON.stringify(r.shell ?? null)}`);
}
console.log('\nBoard sizes by game for selected viewports:');
for (const vpName of ['iphone-se-320x568', 'iphone-15-390x844', 'fold-inner-673x841', 'ipad-820x1180', 'iphone-se-land-568x320', 'legacy-land-480x320', 'ipad-pro129-land-1366x1024']) {
  const rows = results.filter((r) => r.phase === 'matrix' && r.vp === vpName && r.board);
  if (rows.length) console.log(vpName + ': ' + rows.map((r) => `${r.game}=${r.board.w}x${r.board.h}`).join(' '));
}
if (process.env.DEBUG) {
  const shells = results.filter((r) => r.phase === 'matrix' && r.vp === 'iphone-15-390x844').map((r) => `${r.game}:${r.shell?.ok ? 'ok' : JSON.stringify(r.shell)}`);
  console.log('Shell contracts @ iphone-15-390x844: ' + shells.join(' '));
}
console.log(`Results JSON: ${join(outDir, 'results.json')}`);
if (issues.length) exitCode = 1;
await cleanup(exitCode);