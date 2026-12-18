#!/usr/bin/env node
// Builds the deployable static site (Studio + on-demand runtimes) into dist-pages/.
// Works for GitHub Pages and Cloudflare Pages (both serve static files, no server code).
//
//   npm run build:pages
//   → dist-pages/  (upload this directory, or let the bundled workflow do it)
//
// Studio uses Vite base './' so it works under a sub-path such as
// https://<user>.github.io/<repo>/ without extra configuration.

import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function run(args) {
  const res = spawnSync(npm, args, { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

run(['run', 'build:runtimes']);
run(['run', 'build', '-w', '@games/studio']);

const dist = join(root, 'apps', 'studio', 'dist');
if (!existsSync(join(dist, 'index.html'))) {
  console.error('build-pages: apps/studio/dist/index.html missing after build');
  process.exit(1);
}

const out = join(root, 'dist-pages');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(dist, out, { recursive: true });

let files = 0;
let bytes = 0;
(function scan(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) scan(full);
    else {
      files++;
      bytes += st.size;
    }
  }
})(out);

console.log(`\n✓ build-pages: dist-pages/ (${files} files, ${(bytes / 1024 / 1024).toFixed(2)} MB)`);
console.log('  GitHub Pages: push main → Actions “Deploy demo to Pages”（仓库 Settings → Pages → Source: GitHub Actions）');
console.log('  Cloudflare Pages: Build command `npm run build:pages` · Output directory `dist-pages`');