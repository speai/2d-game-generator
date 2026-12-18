#!/usr/bin/env node
// Mobile-viewport smoke test for the 2048 demo (or any app with the same selectors).
//
// Usage:
//   1) npm run build && npm run preview   (in one terminal)
//   2) npm run smoke                      (in another terminal)
//
// Launches headless Edge/Chrome through the DevTools protocol, emulates a
// 390x844@2x phone, plays with the keyboard, toggles the theme, reloads to
// verify persistence, checks for console errors and saves screenshots.
// Why not `--window-size=390,844 --screenshot`? On Windows headless browsers
// enforce a ~500px minimum window width, which crops instead of reflowing.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const url = arg('url', 'http://localhost:4173/');
const outDir = resolve(arg('out', join(tmpdir(), 'games-smoke')));
const port = 9300 + Math.floor(Math.random() * 400);

const browserCandidates = [
  process.env.EDGE_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const browser = browserCandidates.find((p) => existsSync(p));
if (!browser) {
  console.error('No Edge/Chrome found. Set EDGE_PATH or CHROME_PATH.');
  process.exit(2);
}

mkdirSync(outDir, { recursive: true });
const profileDir = mkdtempSync(join(tmpdir(), 'games-smoke-profile-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const proc = spawn(
  browser,
  [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    `--user-data-dir=${profileDir}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);

async function cleanup() {
  try {
    proc.kill();
  } catch {
    // ignore
  }
  await sleep(300);
  try {
    rmSync(profileDir, { recursive: true, force: true });
  } catch {
    // ignore (browser may still hold locks on Windows)
  }
}

async function main() {
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (res.ok) break;
    } catch {
      // not ready yet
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
      exceptions.push(msg.params.exceptionDetails?.text ?? 'exception');
    }
    if (
      msg.method === 'Runtime.consoleAPICalled' &&
      (msg.params.type === 'error' || msg.params.type === 'warning')
    ) {
      consoleErrors.push(
        `${msg.params.type}: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`,
      );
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
    return res.result?.result?.value;
  };

  const shoot = async (name) => {
    const res = await send('Page.captureScreenshot', { format: 'png' });
    const file = join(outDir, name);
    writeFileSync(file, Buffer.from(res.result.data, 'base64'));
    return file;
  };

  const virtualKeys = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };
  const press = async (key) => {
    const code = virtualKeys[key];
    const base = { key, code: key, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code };
    await send('Input.dispatchKeyEvent', { type: 'keyDown', ...base });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
  });
  await send('Page.navigate', { url });
  await sleep(2600);

  const summary = {};
  summary.viewport = await evaluate(
    '`${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}x doc=${document.documentElement.scrollWidth}`',
  );
  summary.title = await evaluate('document.title');
  summary.brandName = await evaluate(
    'document.querySelector(\'[data-brand="name"]\')?.textContent ?? ""',
  );
  summary.overflowX = await evaluate('document.documentElement.scrollWidth > window.innerWidth');
  summary.canvas = await evaluate(
    '(() => { const c = document.querySelector("#stage canvas"); return c ? `${c.width}x${c.height} css=${c.style.width}x${c.style.height}` : "missing"; })()',
  );
  summary.screenshots = [await shoot('smoke-1-initial.png')];

  const sequence = ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp'];
  for (let i = 0; i < 24; i++) {
    await press(sequence[i % sequence.length]);
    await sleep(330);
  }
  await sleep(500);
  summary.scoreAfter24Moves = await evaluate('document.querySelector("#score").textContent');
  summary.undoEnabled = await evaluate('!document.querySelector("#btn-undo").disabled');
  summary.screenshotAfterMoves = await shoot('smoke-2-after-moves.png');

  await evaluate('document.querySelector("#btn-undo").click()');
  await sleep(250);
  summary.scoreAfterUndo = await evaluate('document.querySelector("#score").textContent');

  await evaluate('document.querySelector("#btn-theme").click()');
  await sleep(600);
  summary.theme = await evaluate('document.documentElement.dataset.theme');
  summary.screenshots.push(await shoot('smoke-3-noir.png'));

  await send('Page.reload');
  await sleep(2600);
  summary.afterReload = await evaluate(
    'JSON.stringify({ score: document.querySelector("#score").textContent, best: document.querySelector("#best").textContent, theme: document.documentElement.dataset.theme })',
  );
  summary.consoleErrors = consoleErrors;
  summary.exceptions = exceptions;
  summary.ok =
    summary.canvas !== 'missing' &&
    summary.title.length > 0 &&
    summary.brandName.length > 0 &&
    summary.overflowX === false &&
    consoleErrors.length === 0 &&
    exceptions.length === 0 &&
    summary.theme === 'noir' &&
    summary.scoreAfter24Moves !== '0';

  console.log(JSON.stringify(summary, null, 2));
  ws.close();
  return summary.ok ? 0 : 1;
}

let code = 1;
try {
  code = await main();
} catch (error) {
  console.error(error);
} finally {
  await cleanup();
}
process.exit(code);