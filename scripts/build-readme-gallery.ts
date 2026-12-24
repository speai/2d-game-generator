/**
 * 同步 README 截图：
 *  1. 「全部模板一览」每个分类表（<!-- AUTO:templates:start/end -->）：
 *     从 apps/studio/src/catalog.ts + examples/ 自动生成「截图 | 模板 | 玩法 | 试玩」四列，
 *     把 docs/screenshots/exported-*.png 直接配到对应模板旁；截图与「▶ 在线玩」都指向该模板的在线示例。
 *  2. 「生成器 Studio 与平台截图」（<!-- AUTO:gallery:start/end -->）：
 *     只放 25 张生成器 Studio 截图 + 3 张平台/独立版截图（导出成品图已在上方模板表内）。
 *
 * 用法：
 *   npm run readme-gallery
 *
 * 规则：
 *  - exported-*.png 用与 scripts/build-play-index.ts 相同的「最长模板 ID 前缀」映射到模板；
 *    一张模板有多张导出截图时全部并排展示（如打地鼠、数独）。
 *  - studio-04-templates-NN.png 归入「模板数量演进」，其余 studio-* 为生成器功能截图；
 *  - demo-* / whack-* 等归入平台与独立版；
 *  - 任何一张 docs/screenshots/*.png 没有被收录都会报错退出（保证「一张都不浪费」）。
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, TEMPLATE_CATEGORY, TEMPLATES } from '../apps/studio/src/catalog';

interface TemplateMeta {
  id: string;
  name: string;
  badge: string;
  category: string;
  categoryLabel: string;
  example: string | null;
}

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const SHOTS_DIR = join(ROOT, 'docs/screenshots');
const EXAMPLES_DIR = join(ROOT, 'examples');
const README = join(ROOT, 'README.md');
const PLAY_BASE = 'https://2dgame.specul.com/play/';
const SITE = 'https://2dgame.specul.com/';

const TEMPLATES_START = '<!-- AUTO:templates:start -->';
const TEMPLATES_END = '<!-- AUTO:templates:end -->';
const START = '<!-- AUTO:gallery:start -->';
const END = '<!-- AUTO:gallery:end -->';

const CATEGORY_ORDER = CATEGORIES.filter((c) => c.id !== 'all').map((c) => String(c.id));
const CATEGORY_LABEL = new Map(CATEGORIES.map((c) => [String(c.id), c.label] as const));

const ids = TEMPLATES.map((t) => String(t.id)).sort((a, b) => b.length - a.length);
const templates = new Map(TEMPLATES.map((t) => [String(t.id), t] as const));

function idFromStem(stem: string): string | null {
  for (const id of ids) {
    if (stem === id || stem.startsWith(`${id}-`)) return id;
  }
  return null;
}

const exampleFiles = readdirSync(EXAMPLES_DIR).filter((f) => f.endsWith('.html')).sort();
const exampleByTemplate = new Map<string, string>();
for (const file of exampleFiles) {
  const id = idFromStem(file.slice(0, -'.html'.length));
  if (id && !exampleByTemplate.has(id)) exampleByTemplate.set(id, file);
}

const meta = new Map<string, TemplateMeta>();
for (const t of TEMPLATES) {
  const id = String(t.id);
  const category = String(TEMPLATE_CATEGORY[t.id] ?? 'casual');
  meta.set(id, {
    id,
    name: t.name,
    badge: t.badge,
    category,
    categoryLabel: CATEGORY_LABEL.get(category) ?? category,
    example: exampleByTemplate.get(id) ?? null,
  });
}

// 这 4 个 0.28.0 模板的 README 文案比 Studio 卡片摘要更细（保留原有精修介绍）。
const SUMMARY_OVERRIDES: Record<string, string> = {
  'arcade-grow':
    '鼠标、触屏拖动或方向键 / WASD 操控小鱼，吃掉比自己小的鱼不断变大，碰到更大的鱼会失去一颗心；2 秒内连吃倍率最高 ×3。三档难度与 60 / 90 秒两档时长。',
  'arcade-gates':
    '左右切换车道，穿过写着加减乘除的数字门：+ 与 × 让人群变多，− 与 ÷ 让人群变少，归零就出局。三种难度与 1 人 / 10 人两种起点，跑完 10 道门看看能攒下多少人。',
  'idle-hatch':
    '轻敲暖蛋攒满温暖就会破壳，随机孵化出普通、稀有或史诗品质的小动物并进入图鉴；每只新生物每秒自动产出金币，用来升级孵化器敲得更快、产得更多。三种蛋池、两档蛋质，进度自动保存并结算离线收益（上限 8 小时）。',
  'kids-math':
    '为 3–8 岁孩子设计的分龄数学练习：3–4 岁数一数、比多少，5–6 岁 10 以内加减，7–8 岁 20 以内加减、表内乘法和填空。每题都有图示、即时讲解和连对加分，答完 10 题给出成绩单。',
  'rhythm-tap':
    '四轨下落式音游：跟着节拍点按 A / S / D / F（或点击、触屏四键）击打落下的音符，长按音符要按住到尾部再松开。三首原创曲目（晨光 92 BPM / 潮汐 104 BPM / 星火 118 BPM）× 三档难度，判定分完美 / 不错 / 还行 / 错过，结算给出 S–C 评级、准确率与最高连击，最佳成绩自动保存。',
  'arcade-boxer':
    '看准提示做动作：左闪 / 右闪 / 出拳（方向键、A/D + 空格或直接点底部三个动作键），在判定窗口内及时响应就能出拳命中。反应越准伤害越高（完美 3 / 不错 2 / 还行 1），按错或被击中都扣一颗心，3 颗心归零即被 KO；三档难度 × 30/60 秒两档时长，打倒对手或时间到按剩余血量判定胜负。',
  'arcade-claw':
    '摆动的爪子对准玩偶时按下落爪（空格或触屏按钮），爪心越贴近玩偶判定越高（完美 100 / 不错 70 / 还行 40，首次收集再 +50）。三台原创机台（糖果乐园 / 森林小屋 / 星际补给）各 4 只原创毛绒玩偶，一局 6 次机会，抓到即入图鉴并永久保存；标准爪与稳定爪两种摆动节奏，越往后越考验时机。',
  'quiz-daily':
    '每天 5 道四选一题（数字 1–4 或 A–D 键作答），从自然冷知识 / 生活常识 / 人文地理三套原创题库按日期抽取，顺序每天刷新。每题给出解析与冷知识，答对从 10 分起、连对每题再 +2 分（单题最高 18 分、满分 70）；答完查看成绩即完成今日打卡，累计连续天数与今日最佳，并写入本机每日排行榜。',
  'merge-board':
    '点选同阶物品合成升阶（2 合 1），在 4×4 悠闲小铺或 4×5 大铺里完成顾客订单赚金币与分数：果园 / 烘焙 / 花店三条原创七阶合成链（面包 → 可颂 → 蛋糕 → 下午茶……），能量随时间恢复、金币可开锁格，忙碌订单节奏更紧、单笔奖励更高；开局首单不会白送，支持本地最佳成绩。',
  'merge-rush':
    '4×4 限时合成冲刺：棋子每 1.5 / 1.15 / 0.85 秒自动补货，凑齐订单即自动交付并换下一单——连击越长每单加分越高（最高 +50），还会按难度倍率奖励额外时间（最高加满本局时长）。30 / 60 / 90 秒三档时长 × 轻松 / 标准 / 高手三档难度，比分、连击与加时在一局里持续滚动。',
  'physics-balance':
    '按住画面拖动或按 WASD / 方向键倾斜盘面，让小球滚过钉板、拾起三颗星并避开底部深坑抵达星门。花园 / 齿轮工坊 / 天空三层原创关卡，稳态 / 灵动两档手感；三颗心对应三次掉坑，带星进终点即过关，集齐三星才算完美通关，成绩与重开进度独立保存。',
  'arcade-pinball':
    '经典双挡板弹珠台：A / ← 抬左挡板、D / → 抬右挡板、空格双抬，触屏可左右半屏双指同时控制。极光 / 糖果两张原创台面各 6 根弹柱，1.6 秒内连续撞柱累积最高 ×5 连击倍率；轻松 / 标准 / 高手三档每局 5 / 4 / 3 颗球，漏球扣球、用尽结算，自动记录最高分与撞柱数。',
  'quiz-language':
    '三语高频词闯关：英语 / 日语 / 法语各 18 个原创生活词，每轮 8 题，四种题型交替出现——看词选义、看义选词、听音辨词（本机语音可选）和按义拼写字母块。启蒙 / 进阶 / 挑战三档难度，连击越高倍率越高（上限 ×3）；三颗心答错扣一，按正确率评一至三星并自动保存最佳。',
  'arcade-racer':
    '三车道极速竞速：左右变道躲避车流，按住氮气加速冲刺，擦车而过累积最高 ×3 连击。三条赛道（晨光街道 / 海岸公路 / 霓虹夜路）× 两台座驾（小钢炮 / 肌肉车）× 两档难度；拾金币补氮气、撞车扣心并带 1300ms 无敌帧，三心用尽结算里程与最高分。',
  'arcade-platformer':
    '横版平台跳跃：奔跑、蓄力长跳、踩怪弹起、收集金币冲向终点风车，弹簧机甲还能空中二段跳。三个世界（晨露草原 / 回声矿洞 / 云端浮岛）各 3 关共 9 条手工路线，风铃旅人与弹簧机甲两种手感；满心过关评三星，掉光三心重试本关，三关全通刷新最佳。',
  'physics-pin':
    '拔针解谜物理机关：点击或轻触拔掉挡路插销，让彩球沿斜导板与横杆滚进同色槽，进错槽扣一颗心。三个原创关卡包（齿轮工坊 / 暖阳花园 / 星港舱室）各 3 关，双槽 / 三槽两种布局；拔针次数不超过目标步数拿三星，三关全清累计 9 星并保存最佳。',
  'physics-draw':
    '一笔画线物理引路：在画布上拖出一笔墨线，松手后小球顺着墨线滚进右侧星杯。涂鸦本 / 蓝图馆 / 霓虹港三套画风各 3 关，常规墨量与省墨两档限制；用墨不超过目标拿三星，避开尖刺与 10 秒超时，三颗心用完重来，九关全通保存最佳。',
  'physics-screw':
    '层叠木板、机芯与舱板的螺丝拆解：按顺序点掉最上层未被遮挡的螺丝，同色三颗自动从工具盘消掉加分，一块板的螺丝全拧下即整板掉落。木工坊 / 钟表铺 / 飞行舱三套主题各 3 关，五槽或四槽两档工具盘；工具盘塞满扣一颗心，零失误拆完拿三星，九关全通保存最佳。',
  'rhythm-tiles':
    '四轨下落式音游：音符落到判定线时按 D / F / J / K（或方向键 / 点触轨道），长条音符要按住到尾部；每轨可同时按住长条并处理其他轨音符。极光漫游 / 脉冲街区 / 火箭跑道三首原创曲目 × 舒缓 / 标准 / 疾速三档速度 × 练习 / 挑战两模式，判定分完美 / 很好 / 漏接，结算给出准确率与 S–C 评级，最佳成绩自动保存。',
  'arcade-bike':
    '侧视坡道越野单车：青草坡 / 赤沙丘 / 冰蓝谷三条程序化山道，风铃轻骑与铁砧重骑两台座驾。油门冲坡、腾空做后翻与前翻、松手自动回正，落地过陡或倒栽会摔车扣心；沿途拾金币与油桶，三颗心用完或油尽结算里程与最佳纪录。',
  'tower-maze':
    '迷宫格塔防：在弯道旁建塔改写敌人路线，风弦塔单体速射、霜晶塔减速、重炮塔范围溅射，点已有塔可升到 2 级。青苔门庭 / 风蚀回廊 / 霜晶迷阵三张地图 × 八波守卫 / 无尽模式；每次建塔都会校验所有敌人仍有活路，不会把怪困死，守住全部波次即通关，漏怪扣命，最佳得分自动保存。',
  'cards-dungeon':
    '回合制卡牌地牢：剑侍 / 符师 / 游侠三套十张起始牌，每回合抽满五张、花能量出攻击与技能牌，叠盾格挡、抽牌、治疗，结束回合后敌人按意图行动（攻击 / 防御 / 蓄力 / 吸取）。击败敌人后三选一加牌，三层 / 五层 / 七层三档难度，每层开局重新洗牌，血条归零即止步，最佳得分自动保存。',
  'gadget-room':
    '点击式密室逃脱：暮钟老宅 / 琉璃花房 / 星港舱室三座主题各三间房。调查场景里的物件拾取道具，选中背包物品对机关使用，或把两件物品合成新道具，逐步打开出口。提示不扣分但会失去无提示加分，失误会拉低单间评分；可选从第一 / 第二 / 第三间起步，全部逃出后结算总分与最佳纪录。',
  'roguelike-archer':
    '俯视角森林肉鸽射击：疾风游侠 / 炎羽猎手 / 冰弦哨兵三名英雄 × 连珠短弓 / 穿云长弓 / 爆裂重弩三把武器，箭矢自动瞄准最近敌人，你只需走位躲避。击杀掉落经验宝石，升级三选一从九种强化里构筑流派；撑过三波小怪后迎战 250 血的森林守卫，血条归零前把它放倒即通关，最佳得分自动保存。',
};

function esc(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function mdCell(s: string): string {
  return s.replaceAll('|', '\\|');
}

const STUDIO_CAPTION: Record<string, string> = {
  'studio-01-overview-2048.png': 'Studio 首屏：选模板 → 调规则 → 实时预览（数字合并）',
  'studio-02-whack-sakura.png': '打地鼠 · 樱花皮肤实时预览',
  'studio-03-2048-midnight.png': '数字合并 · 午夜皮肤实时预览',
  'studio-05-mobile-390.png': '390 宽手机视口下的 Studio',
  'studio-06-share-restored.png': '打开分享链接后原样恢复配置',
};
const OTHER_CAPTION: Record<string, string> = {
  'demo-2048-cream.png': '数字合并独立版 · 奶油皮肤',
  'demo-2048-noir.png': '数字合并独立版 · 暗夜皮肤',
  'whack-gameover.png': '打地鼠 · 结算画面',
};

function imgCell(href: string, src: string, alt: string, caption: string, widthPercent = 25): string {
  const link = href ? `<a href="${esc(href)}">` : '';
  const linkEnd = href ? '</a>' : '';
  return `<td align="center" width="${widthPercent}%">${link}<img src="${esc(src)}" width="100%" alt="${esc(alt)}" loading="lazy" />${linkEnd}<br/><sub>${caption}</sub></td>`;
}

function table(cells: string[], cols: number): string[] {
  const rows: string[] = [];
  for (let i = 0; i < cells.length; i += cols) {
    const chunk = cells.slice(i, i + cols);
    while (chunk.length < cols) chunk.push('<td></td>');
    rows.push(`  <tr>\n    ${chunk.join('\n    ')}\n  </tr>`);
  }
  return ['<table>', ...rows, '</table>'];
}

// ---------- 收集截图 ----------
const allFiles = readdirSync(SHOTS_DIR).filter((f) => f.endsWith('.png')).sort();
const used = new Set<string>();

const evolution: { file: string; count: number }[] = [];
const studioFeature: string[] = [];
const otherShots: string[] = [];

for (const file of allFiles) {
  if (file.startsWith('studio-')) {
    const m = /^studio-04-templates-(\d+)\.png$/.exec(file);
    if (m) evolution.push({ file, count: Number(m[1]) });
    else studioFeature.push(file);
  }
}
evolution.sort((a, b) => a.count - b.count);
otherShots.push(...allFiles.filter((f) => !f.startsWith('studio-') && !f.startsWith('exported-')));

const exportedByTemplate = new Map<string, string[]>();
const exportedUnmatched: string[] = [];
for (const file of allFiles) {
  if (!file.startsWith('exported-')) continue;
  const stem = file.slice('exported-'.length, -'.png'.length);
  const id = idFromStem(stem) ?? stem.split('-')[0] ?? '';
  if (meta.has(id)) {
    const list = exportedByTemplate.get(id) ?? [];
    list.push(file);
    exportedByTemplate.set(id, list);
  } else {
    exportedUnmatched.push(file);
  }
}

// ---------- 1) 生成「全部模板一览」表格（内嵌截图） ----------
const tplOut: string[] = [];
let exportedUsed = 0;
const templatesWithoutShot: string[] = [];

tplOut.push(TEMPLATES_START);
tplOut.push('');
tplOut.push(
  `> 本模板表由 \`npm run readme-gallery\` 扫描 \`docs/screenshots/\` 自动同步截图：共 **${TEMPLATES.length} 个模板**，每个模板都配了对应的实机截图，**点截图或“▶ 在线玩”都能直接开玩**；玩法速览与可调规则见 [docs/34](docs/34-模板玩法速览.md)。`,
);
tplOut.push('');

for (const cat of CATEGORY_ORDER) {
  const list = TEMPLATES.filter((t) => String(TEMPLATE_CATEGORY[t.id] ?? 'casual') === cat);
  if (!list.length) continue;
  const label = CATEGORY_LABEL.get(cat) ?? cat;
  tplOut.push(`### ${label}（${list.length}）`);
  tplOut.push('');
  tplOut.push('| 截图 | 模板 | 玩法 | 试玩 |');
  tplOut.push('| :---: | --- | --- | :---: |');
  for (const t of list) {
    const id = String(t.id);
    const m = meta.get(id);
    if (!m) continue;
    const shots = exportedByTemplate.get(id) ?? [];
    if (!shots.length) templatesWithoutShot.push(id);
    const href = m.example ? `${PLAY_BASE}${m.example}` : PLAY_BASE;
    const thumbW = shots.length > 1 ? 74 : 112;
    const links = shots
      .map((file, i) => {
        used.add(file);
        exportedUsed += 1;
        const alt = shots.length > 1 ? `${m.name}实机截图 ${i + 1}/${shots.length}` : `${m.name}实机截图`;
        return `<a href="${esc(href)}"><img src="docs/screenshots/${esc(file)}" width="${thumbW}" alt="${esc(alt)}" loading="lazy" /></a>`;
      })
      .join(' ');
    const desc = SUMMARY_OVERRIDES[id] ?? t.summary;
    tplOut.push(`| ${links || '—'} | **${mdCell(m.name)}** | ${mdCell(desc)} | [▶ 在线玩](${href}) |`);
  }
  tplOut.push('');
}
tplOut.push(TEMPLATES_END);

// ---------- 2) 生成「生成器 Studio 与平台截图」区块 ----------
const out: string[] = [];
const studioTotal = studioFeature.length + evolution.length;
out.push(START);
out.push('');
out.push(
  `> 本区块由 \`npm run readme-gallery\` 自动生成：\`docs/screenshots/\` 共 **${allFiles.length} 张**——其中 **${exportedUsed} 张**导出成品实玩图已直接配在上方 [${TEMPLATES.length} 个模板一览](#${TEMPLATES.length}-个模板一览) 的每个模板旁（点图即玩），下面展示 **${studioTotal + otherShots.length + exportedUnmatched.length} 张**生成器 Studio（${studioTotal} 张）与平台/独立版（${otherShots.length + exportedUnmatched.length} 张）截图，一张不落。`,
);
out.push('');

// 1) Studio
out.push(`### 生成器 Studio（${studioTotal} 张）`);
out.push('');
const featured = evolution.length ? evolution[evolution.length - 1] : null;
if (featured) {
  used.add(featured.file);
  out.push(`<p align="center"><a href="${SITE}"><img src="docs/screenshots/${featured.file}" width="100%" alt="2D Game Generator Studio：${featured.count} 个模板在线" /></a><br/><sub><b>当前首屏 · ${featured.count} 个模板在线</b>（<a href="${SITE}">2dgame.specul.com</a>，点图打开）</sub></p>`);
  out.push('');
}
const studioCells = studioFeature.map((file) => {
  used.add(file);
  const caption = STUDIO_CAPTION[file] ?? file.replace(/^studio-/, '').replace(/\.png$/, '');
  return imgCell(SITE, `docs/screenshots/${file}`, caption, `<b>${esc(caption)}</b><br/><code>${esc(file)}</code>`, 33);
});
if (studioCells.length) {
  out.push(...table(studioCells, 3));
  out.push('');
}
if (evolution.length > 1) {
  out.push(`**模板数量演进（${evolution.length - 1} 张历史快照）**`);
  out.push('');
  const evoCells = evolution.filter((e) => e.file !== featured?.file).map((e) => {
    used.add(e.file);
    return imgCell(SITE, `docs/screenshots/${e.file}`, `Studio ${e.count} 个模板在线`, `<b>${e.count} 个模板</b><br/><sub>${esc(e.file)}</sub>`, 20);
  });
  out.push(...table(evoCells, 5));
  out.push('');
}

// 2) 平台与独立版（以及任何未映射的导出图，正常应为 0）
const otherCells = otherShots.map((file) => {
  used.add(file);
  const caption = OTHER_CAPTION[file] ?? file.replace(/\.png$/, '');
  return imgCell(SITE, `docs/screenshots/${file}`, caption, `<b>${esc(caption)}</b><br/><code>${esc(file)}</code>`, 33);
});
const unmatchedCells = exportedUnmatched.map((file) => {
  used.add(file);
  return imgCell(PLAY_BASE, `docs/screenshots/${file}`, file, `<sub>${esc(file)}</sub>`, 25);
});
const platformCells = [...otherCells, ...unmatchedCells];
if (platformCells.length) {
  out.push(`### 平台与独立版（${platformCells.length} 张）`);
  out.push('');
  out.push(...table(platformCells, 3));
  out.push('');
}

out.push('---');
out.push('');
out.push(END);

// ---------- 写回 README ----------
function replaceBlock(readme: string, start: string, end: string, content: string): string {
  const s = readme.indexOf(start);
  const e = readme.indexOf(end);
  if (s === -1 || e === -1 || e < s) {
    console.error(`✗ README 中找不到 ${start} / ${end} 标记，请先在 README 里放好两个标记。`);
    process.exit(1);
  }
  return readme.slice(0, s) + content + readme.slice(e + end.length);
}

let readme = readFileSync(README, 'utf8');
readme = replaceBlock(readme, TEMPLATES_START, TEMPLATES_END, tplOut.join('\n'));
readme = replaceBlock(readme, START, END, out.join('\n'));
writeFileSync(README, readme, 'utf8');

// ---------- 校验 ----------
if (templatesWithoutShot.length) {
  console.error(`✗ 有 ${templatesWithoutShot.length} 个模板没有导出截图：${templatesWithoutShot.join(', ')}`);
  process.exit(1);
}
const missing = allFiles.filter((f) => !used.has(f));
if (missing.length) {
  console.error(`✗ 有 ${missing.length} 张截图没有被收录：${missing.join(', ')}`);
  process.exit(1);
}
console.log(
  `✓ README 截图已同步：共 ${allFiles.length} 张（模板表内嵌导出成品 ${exportedUsed} 张 / Studio ${studioTotal} 张 / 平台与独立版 ${otherShots.length + exportedUnmatched.length} 张）`,
);
console.log(`  模板表：${TEMPLATES.length} 个模板（${templatesWithoutShot.length} 个缺图）；examples ${existsSync(EXAMPLES_DIR) ? exampleByTemplate.size : 0} 个`);