#!/usr/bin/env node
// Generates the catalog tables/stats for docs/06 from docs/data/games-catalog.mjs,
// exports docs/data/games-catalog.csv, and injects the AUTO blocks into the doc.
//
// Usage: node scripts/build-game-catalog.mjs [--check]

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, GAMES, EXCLUDED, CAPABILITIES, GRADES, PRIORITIES } from '../docs/data/games-catalog.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const docPath = join(root, 'docs', '06-全量可做游戏清单与产量质量评估.md');
const csvPath = join(root, 'docs', 'data', 'games-catalog.csv');
const SKINS = 6;

// ---------- validate ----------
const errors = [];
const ids = new Set();
const slugs = new Set();
const catCodes = new Set(CATEGORIES.map((c) => c.code));
for (const row of GAMES) {
  if (row.length !== 13) errors.push(`row has ${row.length} fields: ${row[0]}`);
  const [id, slug, , , , , , , grade, effort, prio, cfg, variants] = row;
  if (ids.has(id)) errors.push(`duplicate id ${id}`);
  if (slugs.has(slug)) errors.push(`duplicate slug ${slug}`);
  ids.add(id);
  slugs.add(slug);
  if (!catCodes.has(id.slice(0, id.indexOf('-')))) errors.push(`unknown category in ${id}`);
  if (!GRADES[grade]) errors.push(`bad grade ${grade} in ${id}`);
  if (!PRIORITIES[prio]) errors.push(`bad priority ${prio} in ${id}`);
  if (!['S', 'M', 'L', 'XL', '—'].includes(effort)) errors.push(`bad effort ${effort} in ${id}`);
  if (!Number.isInteger(cfg) || cfg < 1) errors.push(`bad cfg combos in ${id}`);
  if (!Number.isInteger(variants) || variants < 1) errors.push(`bad variants in ${id}`);
}
if (errors.length) {
  console.error('Catalog validation failed:\n  ' + errors.join('\n  '));
  process.exit(1);
}

// ---------- stats ----------
const count = (list, fn) => list.reduce((m, r) => { const k = fn(r); m[k] = (m[k] ?? 0) + 1; return m; }, {});
const sum = (list, fn) => list.reduce((s, r) => s + fn(r), 0);
const pct = (n, total) => `${((n / total) * 100).toFixed(1)}%`;

const gradeCounts = count(GAMES, (r) => r[8]);
const prioCounts = count(GAMES, (r) => r[10]);
const effortCounts = count(GAMES.filter((r) => r[9] !== '—'), (r) => r[9]);
const catCounts = count(GAMES, (r) => r[0].slice(0, r[0].indexOf('-')));

function slice(priorities) {
  return GAMES.filter((r) => priorities.includes(r[10]));
}
function statsFor(rows) {
  const tpl = rows.length;
  const cfg = sum(rows, (r) => r[11]);
  const variants = sum(rows, (r) => r[12]);
  const s = rows.filter((r) => r[8] === 'S').length;
  const a = rows.filter((r) => r[8] === 'A').length;
  return {
    tpl,
    cfg,
    looks: cfg * SKINS,
    variants,
    combos: cfg * SKINS * variants,
    s,
    a,
  };
}
const fmt = (n) => n.toLocaleString('en-US');
const total = GAMES.length;
const totalStats = statsFor(GAMES);
const waves = {
  now: statsFor(slice(['P0'])),
  w1: statsFor(slice(['P0', 'P1'])),
  w2: statsFor(slice(['P0', 'P1', 'P2'])),
  all: totalStats,
};

// effort in person-days (estimate midpoints, for direction only)
const EFFORT_DAYS = { S: 1.5, M: 4.5, L: 8, XL: 15 };
const effortDays = sum(GAMES.filter((r) => r[9] !== '—'), (r) => EFFORT_DAYS[r[9]] ?? 0);

// ---------- markdown builders ----------
function rowCells(r) {
  const [id, slug, title, play, form, kernel, deps, config, grade, effort, prio, cfg, variants] = r;
  const depNote = prio === 'P0' || !deps || deps.startsWith('现有底座') ? '' : `<br><span class="dep">补：${deps}</span>`;
  return `| ${id} | **${title}**<br>\`${slug}\` | ${play} | ${form} | ${kernel}${depNote} | ${config}（${cfg}） | ${GRADES[grade].label} | ${effort} | ${prio} | ${variants} |`;
}

function catalogTables() {
  const head = '| 编号 | 游戏（模板） | 玩法与操作 | 形式 | 内核 → 依赖 | 生成器可调（组合） | 质量 | 量 | 优先 | 题材包 |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |';
  const out = [];
  for (const cat of CATEGORIES) {
    const rows = GAMES.filter((r) => r[0].startsWith(cat.code + '-'));
    const g = count(rows, (r) => r[8]);
    const mix = ['S', 'A', 'B', 'C'].filter((k) => g[k]).map((k) => `${k}×${g[k]}`).join(' / ');
    const prios = ['P0', 'P1', 'P2', 'P3'].filter((k) => rows.some((r) => r[10] === k)).join('/');
    out.push(`### ${cat.code} · ${cat.name}（${rows.length} 款｜${mix}｜${prios}）\n`);
    out.push(`> 内核：${cat.kernel}。${cat.note}\n`);
    out.push(head);
    out.push(...rows.map(rowCells));
    out.push('');
  }
  return out.join('\n').trim();
}

function statsBlock() {
  const effortDir = sum(GAMES.filter((r) => r[9] !== '—'), (r) => EFFORT_DAYS[r[9]] ?? 0);
  const lines = [];
  lines.push('| 指标 | 数值 | 说明 |');
  lines.push('| --- | --- | --- |');
  lines.push(`| 玩法模板（不同规则） | **${total}** 个 | 16 个大类；每个模板是一个独立玩法内核落点，不是换皮 |`);
  lines.push(`| 已交付 | ${waves.now.tpl} 个 | ${slice(['P0']).map((r) => `\`${r[1]}\``).join('、')} |`);
  lines.push(`| 首批 P1 | ${prioCounts.P1 ?? 0} 个 | Wave 1–2，配合底座能力补齐一起做 |`);
  lines.push(`| 第二批 P2 | ${prioCounts.P2 ?? 0} 个 | Wave 3–5，按数据/需求挑着做 |`);
  lines.push(`| 条件做 P3 | ${prioCounts.P3 ?? 0} 个 | 依赖专用能力或投入产出比待验证 |`);
  lines.push(`| 质量上限 S（旗舰） | **${gradeCounts.S}** 个（${pct(gradeCounts.S, total)}） | 目标：微信/抖音小游戏榜单中上质感 |`);
  lines.push(`| 质量上限 A（精品） | **${gradeCounts.A}** 个（${pct(gradeCounts.A, total)}） | 可独立上线、可买量的精品小游戏 |`);
  lines.push(`| 质量上限 B（合格） | **${gradeCounts.B}** 个（${pct(gradeCounts.B, total)}） | 工具/耐玩向，规则完整好用 |`);
  lines.push(`| 质量上限 C（验证） | **${gradeCounts.C}** 个（${pct(gradeCounts.C, total)}） | 只建议做可玩 Demo |`);
  lines.push(`| 规则配置组合（生成器选项） | **${fmt(totalStats.cfg)}** 种 | 所有模板的选项组合之和（如 2048 的 3 棋盘 × 3 目标 = 9） |`);
  lines.push(`| 规则配置 × 6 套皮肤 | **${fmt(totalStats.looks)}** 种 | 同一个模板，看起来/玩起来参数不同的成品 |`);
  lines.push(`| 题材/内容包（白标衍生） | **${fmt(totalStats.variants)}** 套 | 同一规则换题材、文案、美术主题，玩家眼里像另一款游戏 |`);
  lines.push(`| 全组合排列上限 | ${fmt(totalStats.combos)} 种 | 规则 × 皮肤 × 题材全排列，仅作产能上限参考，不建议对外这么宣传 |`);
  lines.push(`| 预估总工作量（P1–P3） | 约 ${Math.round(effortDays)} 人日（粗估） | S≈1.5 / M≈4.5 / L≈8 / XL≈15 人日，不含美术素材与题库内容生产 |`);
  lines.push('');
  lines.push('**分期产能（越往后越准；P1 之后边际成本递减）**\n');
  lines.push('| 阶段 | 玩法模板 | 规则配置组合 | ×6 皮肤 | 题材包 | 其中 S 级 | 其中 A 级 |');
  lines.push('| --- | --- | --- | --- | --- | --- | --- |');
  lines.push(`| 现在（P0） | ${waves.now.tpl} | ${waves.now.cfg} | ${fmt(waves.now.looks)} | ${waves.now.variants} | ${waves.now.s} | ${waves.now.a} |`);
  lines.push(`| + 首批 P1 之后 | ${waves.w1.tpl} | ${fmt(waves.w1.cfg)} | ${fmt(waves.w1.looks)} | ${waves.w1.variants} | ${waves.w1.s} | ${waves.w1.a} |`);
  lines.push(`| + 第二批 P2 之后 | ${waves.w2.tpl} | ${fmt(waves.w2.cfg)} | ${fmt(waves.w2.looks)} | ${waves.w2.variants} | ${waves.w2.s} | ${waves.w2.a} |`);
  lines.push(`| 全部做完（P1–P3） | ${waves.all.tpl} | ${fmt(waves.all.cfg)} | ${fmt(waves.all.looks)} | ${waves.all.variants} | ${waves.all.s} | ${waves.all.a} |`);
  return lines.join('\n');
}

function categorySummary() {
  const lines = ['| 大类 | 模板数 | S | A | B | C | P1 | P2 | P3 | 主力内核 |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |'];
  for (const cat of CATEGORIES) {
    const rows = GAMES.filter((r) => r[0].startsWith(cat.code + '-'));
    const g = count(rows, (r) => r[8]);
    const p = count(rows, (r) => r[10]);
    lines.push(`| ${cat.code} ${cat.name} | ${rows.length} | ${g.S ?? 0} | ${g.A ?? 0} | ${g.B ?? 0} | ${g.C ?? 0} | ${(p.P0 ?? 0) + (p.P1 ?? 0)} | ${p.P2 ?? 0} | ${p.P3 ?? 0} | ${cat.kernel} |`);
  }
  lines.push(`| **合计** | **${total}** | **${gradeCounts.S}** | **${gradeCounts.A}** | **${gradeCounts.B}** | **${gradeCounts.C}** | **${(prioCounts.P0 ?? 0) + (prioCounts.P1 ?? 0)}** | **${prioCounts.P2 ?? 0}** | **${prioCounts.P3 ?? 0}** | — |`);
  return lines.join('\n');
}

function gradeBlock() {
  const typical = { S: 'grid-match3、physics-fruit-merge、arcade-breakout、arcade-survivor、rhythm-tiles', A: 'grid-link、physics-pin、cards-solitaire、sim-restaurant、board-chess', B: 'grid-sudoku、grid-mines、quiz-math、kids-math', C: 'auto-chess（简化自走棋）' };
  const lines = ['| 等级 | 定义 | 模板数 | 占比 | 典型模板 |', '| --- | --- | --- | --- | --- |'];
  for (const k of ['S', 'A', 'B', 'C']) {
    lines.push(`| **${GRADES[k].label}** | ${GRADES[k].desc} | ${gradeCounts[k] ?? 0} | ${pct(gradeCounts[k] ?? 0, total)} | ${typical[k]} |`);
  }
  return lines.join('\n');
}

function effortBlock() {
  const names = { S: 'S ≤ 2 天', M: 'M 3–6 天', L: 'L 1–2 周', XL: 'XL > 2 周' };
  const lines = ['| 工作量 | 模板数 | 说明 |', '| --- | --- | --- |'];
  for (const k of ['S', 'M', 'L', 'XL']) {
    lines.push(`| ${names[k]} | ${effortCounts[k] ?? 0} | ${k === 'S' ? '薄模板，复制改配置为主' : k === 'M' ? '需要一个成熟内核 + 中等 UI/规则' : k === 'L' ? '新内核或内容较重的系统' : '重度系统，仅 P3 评估'} |`);
  }
  return lines.join('\n');
}

function waveBlock() {
  const lines = [];
  const p0 = slice(['P0']);
  lines.push(`**已交付（P0，${p0.length} 个）**：` + p0.map((r) => `\`${r[1]}\` ${r[2]}（${GRADES[r[8]].label}）`).join('、') + '\n');
  const p1 = slice(['P1']);
  lines.push(`**首批 P1（${p1.length} 个）**\n`);
  lines.push('| 顺序 | 模板 | 游戏 | 内核 | 质量 | 量 | 备注 |');
  lines.push('| --- | --- | --- | --- | --- | --- | --- |');
  p1.forEach((r, i) => {
    lines.push(`| ${i + 1} | \`${r[1]}\` | ${r[2]} | ${r[5]} | ${GRADES[r[8]].label} | ${r[9]} | ${r[6] && r[6] !== '现有底座' ? '补：' + r[6] : '现有底座直接做'} |`);
  });
  const p3 = slice(['P3']);
  lines.push(`\n**条件做 P3（${p3.length} 个）**：` + p3.map((r) => `\`${r[1]}\` ${r[2]}`).join('、') + '\n');
  return lines.join('\n');
}

function capabilitiesBlock() {
  const lines = ['| 能力 | 内容 | 解决什么 | 粗估 | 优先级 |', '| --- | --- | --- | --- | --- |'];
  for (const r of CAPABILITIES) lines.push(`| ${r[0]} | ${r[1]} | ${r[2]} | ${r[3]} | ${r[4]} |`);
  return lines.join('\n');
}

function excludedBlock() {
  const lines = ['| 类型 | 例子 | 为什么不做 | 若一定要做 |', '| --- | --- | --- | --- |'];
  for (const r of EXCLUDED) lines.push(`| ${r[0]} | ${r[1]} | ${r[2]} | ${r[3]} |`);
  return lines.join('\n');
}

// ---------- CSV ----------
function csvCell(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function buildCsv() {
  const catName = Object.fromEntries(CATEGORIES.map((c) => [c.code, c.name]));
  const head = ['分类', '编号', '模板代号', '游戏名', '玩法与操作', '形式', '内核', '需补能力', '生成器可调参数', '规则组合数', '质量上限', '工作量', '优先级', '题材包数'];
  const lines = [head.join(',')];
  for (const r of GAMES) {
    const [id, slug, title, play, form, kernel, deps, config, grade, effort, prio, cfg, variants] = r;
    const cat = catName[id.slice(0, id.indexOf('-'))];
    lines.push([cat, id, slug, title, play, form, kernel, prio === 'P0' ? '' : deps, config, cfg, grade, effort, prio, variants].map(csvCell).join(','));
  }
  return '\uFEFF' + lines.join('\n') + '\n';
}

// ---------- inject ----------
const blocks = {
  '<!-- AUTO:STATS -->': statsBlock(),
  '<!-- AUTO:CATEGORY-SUMMARY -->': categorySummary(),
  '<!-- AUTO:GRADES -->': gradeBlock(),
  '<!-- AUTO:EFFORT -->': effortBlock(),
  '<!-- AUTO:WAVES -->': waveBlock(),
  '<!-- AUTO:CAPABILITIES -->': capabilitiesBlock(),
  '<!-- AUTO:EXCLUDED -->': excludedBlock(),
  '<!-- AUTO:CATALOG -->': catalogTables(),
};

writeFileSync(csvPath, buildCsv(), 'utf8');

const args = process.argv.slice(2);
if (existsSync(docPath) && !args.includes('--stdout')) {
  let doc = readFileSync(docPath, 'utf8');
  const missing = [];
  for (const [marker, content] of Object.entries(blocks)) {
    const name = marker.match(/AUTO:([A-Z-]+)/)[1];
    const start = `<!-- AUTO:${name}:START -->`;
    const end = `<!-- AUTO:${name}:END -->`;
    const wrapped = `${start}\n${content}\n${end}`;
    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`${esc(start)}[\\s\\S]*?${esc(end)}`);
    if (re.test(doc)) {
      doc = doc.replace(re, () => wrapped);
    } else if (doc.includes(marker)) {
      doc = doc.replace(marker, () => wrapped);
    } else {
      missing.push(marker);
    }
  }
  writeFileSync(docPath, doc, 'utf8');
  if (missing.length) console.warn('markers not found in doc:', missing.join(', '));
  console.log(`✓ injected ${Object.keys(blocks).length - missing.length}/${Object.keys(blocks).length} blocks into ${docPath}`);
} else if (args.includes('--stdout')) {
  for (const [marker, content] of Object.entries(blocks)) {
    console.log(`\n===== ${marker} =====\n${content}`);
  }
}

console.log(JSON.stringify({
  rows: total,
  categories: CATEGORIES.length,
  grades: gradeCounts,
  priorities: prioCounts,
  effort: effortCounts,
  waves: {
    now: waves.now,
    w1: waves.w1,
    w2: waves.w2,
    all: waves.all,
  },
  effortDaysEstimate: Math.round(effortDays),
  csv: csvPath,
}, null, 2));