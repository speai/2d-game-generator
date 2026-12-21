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
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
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

// 在线试玩画廊：examples/*.html + 截图 + 索引页 → dist-pages/play/（见 scripts/build-play-index.ts）
run(['run', 'play-index']);

// 自定义域名：*.specul.com 泛解析已指向 GitHub Pages（Cloudflare 代理），仓库只需声明 CNAME。
const SITE_DOMAIN = 'opengame2d.specul.com';
writeFileSync(join(out, 'CNAME'), `${SITE_DOMAIN}\n`, 'utf8');
writeFileSync(join(out, 'robots.txt'), 'User-agent: *\nAllow: /\n', 'utf8');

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
console.log(`  Studio 生成器: https://${SITE_DOMAIN}/`);
console.log(`  在线试玩画廊: https://${SITE_DOMAIN}/play/`);
console.log('  GitHub Pages: 推送到 main 后由 Actions “Deploy demo to Pages” 自动发布（Settings → Pages → Source: GitHub Actions）');
console.log('  Cloudflare Pages: Build command `npm run build:pages` · Output directory `dist-pages`');