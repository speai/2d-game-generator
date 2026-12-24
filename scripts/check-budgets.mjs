#!/usr/bin/env node
// Performance & bundle-budget gate for the local build output.
//
// Checks (no network, no browser):
//   1) Studio own JS+CSS gzip <= 200 KB (runtimes are loaded on demand and excluded)
//   2) every template runtime <= 700 KB raw (warn > 150 KB), total <= 10 MB (warn > 2.5 MB)
//      Total cap raised 4 MB -> 5 MB in 0.17.0 (55 templates, 4160 KB), 5 MB -> 6 MB in
//      0.21.0 (71 templates, 5335 KB), 6 MB -> 7 MB in 0.24.0 (83 templates, ~6170 KB,
//      average ~74 KB), 7 MB -> 8 MB in 0.28.0 (99 templates, 7268.8 KB, average
//      ~73.4 KB), and 8 MB -> 9 MB in 0.31.0 (111 templates, 8350.7 KB, average ~75.2 KB); 0.32.0 adds 4 templates (115 templates, 8929.1 KB, average ~77.6 KB, still under 9 MB), and 9 MB -> 10 MB in 0.33.0 (119 templates, 9286.9 KB, average ~78.0 KB);
//      The total cap tracks template count (each runtime bundles @games/ui
//      + audio/dialog/a11y); the per-runtime 700 KB cap and Studio 200 KB cap are unchanged.
//   3) every exported single-file example <= 700 KB raw (warn > 200 KB)
//   4) heuristic first-interactive estimate per example <= 1500 ms (warn > 800 ms)
//
// The TTI number is a deterministic local estimate: 300ms boot + 1.2ms per KB parsed.
// 2048 bundles PixiJS by design, so it is expected to sit in the warn band (~1s, still <1.5s hard cap).
// It is meant for regressions in CI, not as a real-device benchmark.
//
// Usage: npm run budget            (after npm run build)
//        node scripts/check-budgets.mjs --json
// Set BUDGET_STRICT=1 to treat warnings as failures.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

export const BUDGETS = {
  studioGzipBytes: 200 * 1024,
  runtimeMaxRawBytes: 700 * 1024,
  runtimeWarnRawBytes: 150 * 1024,
  runtimeTotalBytes: 10 * 1024 * 1024,
  runtimeTotalWarnBytes: 2.5 * 1024 * 1024,
  exampleMaxRawBytes: 700 * 1024,
  exampleWarnRawBytes: 200 * 1024,
  exampleTtiMaxMs: 1500,
  exampleTtiWarnMs: 800,
};

const KB = 1024;

export function estimateTtiMs(rawBytes) {
  return Math.round(300 + rawBytes / KB * 1.2);
}

export function kb(bytes) {
  return Number((bytes / KB).toFixed(1));
}

function listFiles(dir, ext) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(ext))
    .map((name) => join(dir, name));
}

/**
 * Pure budget evaluation so the thresholds can be unit-tested without touching disk.
 * Input: { studioAssets: [{name, raw, gzip}], runtimes: [{name, raw}], examples: [{name, raw}] }
 */
export function evaluateBudgets(input) {
  const failures = [];
  const warnings = [];
  const rows = [];

  const studioGzip = input.studioAssets.reduce((sum, f) => sum + f.gzip, 0);
  const studioRaw = input.studioAssets.reduce((sum, f) => sum + f.raw, 0);
  rows.push({
    scope: 'studio',
    name: 'JS + CSS (gzip)',
    value: studioGzip,
    limit: BUDGETS.studioGzipBytes,
    unit: 'bytes',
    status: studioGzip > BUDGETS.studioGzipBytes ? 'fail' : 'ok',
  });
  if (studioGzip > BUDGETS.studioGzipBytes) {
    failures.push(`Studio JS+CSS gzip ${kb(studioGzip)} KB > ${kb(BUDGETS.studioGzipBytes)} KB（raw ${kb(studioRaw)} KB）`);
  }

  let runtimeTotal = 0;
  for (const f of input.runtimes) {
    runtimeTotal += f.raw;
    let status = 'ok';
    if (f.raw > BUDGETS.runtimeMaxRawBytes) {
      status = 'fail';
      failures.push(`runtime ${f.name} ${kb(f.raw)} KB > ${kb(BUDGETS.runtimeMaxRawBytes)} KB`);
    } else if (f.raw > BUDGETS.runtimeWarnRawBytes) {
      status = 'warn';
      warnings.push(`runtime ${f.name} ${kb(f.raw)} KB > 建议值 ${kb(BUDGETS.runtimeWarnRawBytes)} KB`);
    }
    rows.push({ scope: 'runtime', name: f.name, value: f.raw, limit: BUDGETS.runtimeMaxRawBytes, unit: 'bytes', status });
  }
  if (runtimeTotal > BUDGETS.runtimeTotalBytes) {
    failures.push(`runtimes 总计 ${kb(runtimeTotal)} KB > ${kb(BUDGETS.runtimeTotalBytes)} KB`);
  } else if (runtimeTotal > BUDGETS.runtimeTotalWarnBytes) {
    warnings.push(`runtimes 总计 ${kb(runtimeTotal)} KB > 建议值 ${kb(BUDGETS.runtimeTotalWarnBytes)} KB`);
  }
  rows.push({
    scope: 'runtime',
    name: `TOTAL (${input.runtimes.length} files)`,
    value: runtimeTotal,
    limit: BUDGETS.runtimeTotalBytes,
    unit: 'bytes',
    status: runtimeTotal > BUDGETS.runtimeTotalBytes ? 'fail' : runtimeTotal > BUDGETS.runtimeTotalWarnBytes ? 'warn' : 'ok',
  });

  for (const f of input.examples) {
    const tti = estimateTtiMs(f.raw);
    let status = 'ok';
    if (f.raw > BUDGETS.exampleMaxRawBytes || tti > BUDGETS.exampleTtiMaxMs) {
      status = 'fail';
      if (f.raw > BUDGETS.exampleMaxRawBytes) {
        failures.push(`example ${f.name} ${kb(f.raw)} KB > ${kb(BUDGETS.exampleMaxRawBytes)} KB`);
      }
      if (tti > BUDGETS.exampleTtiMaxMs) {
        failures.push(`example ${f.name} 估算首屏可交互 ${tti} ms > ${BUDGETS.exampleTtiMaxMs} ms`);
      }
    } else if (f.raw > BUDGETS.exampleWarnRawBytes || tti > BUDGETS.exampleTtiWarnMs) {
      status = 'warn';
      warnings.push(`example ${f.name} ${kb(f.raw)} KB / 估算 ${tti} ms 超过建议值`);
    }
    rows.push({ scope: 'example', name: f.name, value: f.raw, limit: BUDGETS.exampleMaxRawBytes, unit: 'bytes', ttiMs: tti, status });
  }

  return { rows, failures, warnings, totals: { studioGzip, studioRaw, runtimeTotal, examples: input.examples.length } };
}

export function collectBudgets(root) {
  const studioDist = join(root, 'apps', 'studio', 'dist');
  const assetsDir = join(studioDist, 'assets');
  const runtimeDirCandidates = [join(studioDist, 'runtimes'), join(root, 'apps', 'studio', 'public', 'runtimes')];
  const runtimeDir = runtimeDirCandidates.find((p) => existsSync(p));
  if (!existsSync(join(studioDist, 'index.html')) || !runtimeDir) return null;

  const studioAssets = [...listFiles(assetsDir, '.js'), ...listFiles(assetsDir, '.css')].map((p) => {
    const buf = readFileSync(p);
    return { name: p.split(/[\\/]/).pop(), raw: buf.byteLength, gzip: gzipSync(buf, { level: 9 }).byteLength };
  });
  const runtimes = listFiles(runtimeDir, '.js').map((p) => ({ name: p.split(/[\\/]/).pop(), raw: statSync(p).size }));
  const examplesDir = join(root, 'examples');
  const examples = listFiles(examplesDir, '.html').map((p) => ({ name: p.split(/[\\/]/).pop(), raw: statSync(p).size }));
  return { studioAssets, runtimes, examples };
}

function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const json = process.argv.includes('--json');
  const collected = collectBudgets(root);
  if (!collected) {
    console.error('budget: 缺少 Studio 构建产物。请先运行 npm run build。');
    process.exit(2);
  }
  const done = evaluateBudgets(collected);
  if (json) {
    console.log(JSON.stringify(done, null, 2));
  } else {
    console.log('\n== 包体与首屏预算 ==');
    for (const r of done.rows) {
      const flag = r.status === 'ok' ? '✓' : r.status === 'warn' ? '!' : '✗';
      const value = r.unit === 'bytes' ? `${kb(r.value)} KB` : `${r.value}`;
      const limit = r.unit === 'bytes' ? `${kb(r.limit)} KB` : `${r.limit}`;
      const tti = typeof r.ttiMs === 'number' ? ` · 估算 TTI ${r.ttiMs}ms` : '';
      console.log(`${flag} [${r.scope}] ${r.name}: ${value} / 上限 ${limit}${tti}`);
    }
    const studioRaw = done.rows.find((r) => r.scope === 'studio');
    if (studioRaw) console.log(`  Studio gzip 合计（不含 runtimes）${kb(done.totals.studioGzip)} KB（raw ${kb(done.totals.studioRaw)} KB）`);
    for (const w of done.warnings) console.log(`  warn: ${w}`);
    for (const e of done.failures) console.log(`  fail: ${e}`);
    console.log(
      `\n${done.failures.length ? '✗' : '✓'} budget: ${done.rows.filter((r) => r.scope === 'runtime' && r.name.startsWith('TOTAL')).length} runtime 合计 ${kb(done.totals.runtimeTotal)} KB, ${done.totals.examples} 个示例, ${done.failures.length} fail / ${done.warnings.length} warn`,
    );
  }
  const strict = process.env.BUDGET_STRICT === '1';
  if (done.failures.length > 0 || (strict && done.warnings.length > 0)) process.exit(1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}