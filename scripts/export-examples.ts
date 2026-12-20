/**
 * 从 examples/*.html 内嵌的 window.__GAME_CONFIG__ 读取品牌与规则配置，
 * 用当前 0.14.0 的 Studio 合成器与最新运行时重新导出全部单文件示例。
 *
 * 用法：npm run examples
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { composeGameHtml, type RuntimeConfig, type SkinLook } from '../apps/studio/src/compose';
import { SKINS, TEMPLATES } from '../apps/studio/src/catalog';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const EXAMPLES_DIR = join(ROOT, 'examples');
const RUNTIMES_DIR = join(ROOT, 'apps/studio/public/runtimes');

// 运行时输出文件名与模板 ID 不同的映射（其余同名）。
const RUNTIME_FILE: Record<string, string> = {
  'gadget-spot': 'spot-diff.js',
  'grid-color': 'color.js',
  'gadget-scratch': 'scratch.js',
  'gadget-fidget': 'fidget.js',
  'sim-organize': 'organize.js',
  'arcade-jet': 'jet.js',
  'arcade-gravity': 'gravity.js',
  'arcade-glider': 'glider.js',
  'arcade-tower': 'tower.js',
  'sim-cook': 'cook.js',
  'sim-fix': 'fix.js',
  'sim-flower': 'flower.js',
  'sim-dressup': 'dressup.js',
  'grid-columns': 'columns.js',
  'grid-triple': 'triple.js',
  'grid-lines': 'lines.js',
  'merge-orders': 'orders.js',
  'grid-hex-block': 'hexblock.js',
  'grid-tangram': 'tangram.js',
  'grid-dots': 'dots.js',
  'grid-loop': 'loop.js',
};

const ids = TEMPLATES.map((t) => t.id).sort((a, b) => b.length - a.length);

function templateIdFromName(name: string): string | null {
  for (const id of ids) {
    if (name === `${id}.html` || name.startsWith(`${id}-`)) return id;
  }
  return null;
}

function extractConfig(html: string): RuntimeConfig | null {
  const m = /<script>window\.__GAME_CONFIG__=(\{.*?\});<\/script>/s.exec(html);
  if (!m) return null;
  try {
    const cfg = JSON.parse(m[1]) as RuntimeConfig;
    if (!cfg || typeof cfg !== 'object' || !cfg.brand || !cfg.game) return null;
    return cfg;
  } catch {
    return null;
  }
}

function lookFor(theme: string): SkinLook {
  const skin = SKINS.find((s) => s.id === theme) ?? SKINS[0];
  if (!skin) throw new Error('No skin available');
  return { bg: skin.bg, accent: skin.accent, ink: skin.ink, dark: skin.dark };
}

const files = readdirSync(EXAMPLES_DIR).filter((f) => f.endsWith('.html')).sort();
let updated = 0;
const errors: string[] = [];
const runtimeCache = new Map<string, string>();

for (const name of files) {
  const file = join(EXAMPLES_DIR, name);
  const before = readFileSync(file, 'utf8');
  const cfg = extractConfig(before);
  if (!cfg) {
    errors.push(`${name}: 未找到可解析的 window.__GAME_CONFIG__`);
    continue;
  }
  const tplId = templateIdFromName(name);
  if (!tplId) {
    errors.push(`${name}: 无法从文件名匹配模板 ID`);
    continue;
  }
  const runtimeFile = RUNTIME_FILE[tplId] ?? `${tplId}.js`;
  let runtimeJs = runtimeCache.get(runtimeFile);
  if (!runtimeJs) {
    try {
      runtimeJs = readFileSync(join(RUNTIMES_DIR, runtimeFile), 'utf8');
      runtimeCache.set(runtimeFile, runtimeJs);
    } catch {
      errors.push(`${name}: 缺少运行时 ${runtimeFile}（先运行 npm run build:runtimes）`);
      continue;
    }
  }
  const theme = cfg.brand.defaultTheme;
  if (!SKINS.some((s) => s.id === theme)) {
    errors.push(`${name}: 未知皮肤 ${String(theme)}`);
    continue;
  }
  const html = composeGameHtml(cfg, runtimeJs, lookFor(theme));
  writeFileSync(file, html, 'utf8');
  updated += 1;
  console.log(`  ${name}  ${(before.length / 1024).toFixed(1)}KB → ${(html.length / 1024).toFixed(1)}KB  [${tplId}]`);
}

if (errors.length) {
  console.error(`\n✗ 示例重导出失败 ${errors.length} 个：`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exitCode = 1;
} else {
  console.log(`\n✓ 已用最新运行时重导出 ${updated}/${files.length} 份示例`);
}