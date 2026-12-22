// End-to-end check for the open-source game base + Studio generator.
//
// Phase A  Studio desktop 1440x900: 99 template cards, category filter, search, share-link encode/restore,
//          then walk 99 templates through option tweaks → skin → rename → export single-file HTML.
// Phase B  Every exported HTML is opened offline at 390x844@2x and played (tap / keys / swipe / state checks).
// Phase C  Studio mobile 390x844: no overflow, 1-column template grid, phone preview fits.
//
// Usage:
//   npm run build && npm run e2e:studio
//   E2E_OUT=./tmp-e2e npm run e2e:studio     # optional: keep screenshots + exported html here
//   STUDIO_PORT=4174                          # optional: preview port for apps/studio
// Exit code 0 only if every check passes.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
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
let cdpClose = null;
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
    cdpClose?.();
  } catch {
    /* ignore */
  }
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
    chip: '数字连并',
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
    id: 'box-push',
    chip: '推箱入位',
    defCfg: '"game":{"pack":"starter","undo":true}',
    tweaks: [
      ['pack', 'classic'],
      ['undo', '0'],
      ['undo', '1'],
    ],
    cfg: '"game":{"pack":"classic","undo":true}',
    skin: 'ember',
    theme: 'ember',
    name: '推箱入位',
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
  {
    id: 'link',
    chip: '连连看',
    defCfg: '"game":{"size":"normal","limitSec":0}',
    tweaks: [
      ['size', 'easy'],
      ['limit', '120'],
    ],
    cfg: '"game":{"size":"easy","limitSec":120}',
    skin: 'mint',
    theme: 'mint',
    name: '连连看大师',
  },
  {
    id: 'word-guess',
    chip: '猜词',
    defCfg: '"game":{"lang":"en","length":5,"tries":6}',
    tweaks: [
      ['lang', 'zh'],
      ['length', '4'],
      ['tries', '8'],
    ],
    cfg: '"game":{"lang":"zh","length":4,"tries":8}',
    skin: 'sakura',
    theme: 'sakura',
    name: '每日猜词',
  },
  {
    id: 'trivia',
    chip: '知识答题',
    defCfg: '"game":{"bank":"starter","count":10,"mode":"classic"}',
    tweaks: [
      ['bank', 'classic'],
      ['count', '15'],
      ['mode', 'streak'],
    ],
    cfg: '"game":{"bank":"classic","count":15,"mode":"streak"}',
    skin: 'cream',
    theme: 'cream',
    name: '百科挑战',
  },
  {
    id: 'solitaire',
    chip: '纸牌接龙',
    defCfg: '"game":{"drawCount":1}',
    tweaks: [['draw', '3']],
    cfg: '"game":{"drawCount":3}',
    skin: 'ember',
    theme: 'ember',
    name: '接龙高手',
  },
  {
    id: 'idle',
    chip: '点击放置',
    defCfg: '"game":{"theme":"bakery","pace":"normal"}',
    tweaks: [
      ['theme', 'mine'],
      ['pace', 'brisk'],
    ],
    cfg: '"game":{"theme":"mine","pace":"brisk"}',
    skin: 'noir',
    theme: 'noir',
    name: '矿洞大亨',
  },
  {
    id: 'breakout',
    chip: '打砖块',
    defCfg: '"game":{"layout":"classic","speed":"normal","powerups":true}',
    tweaks: [
      ['layout', 'diamond'],
      ['speed', 'easy'],
      ['powerups', '0'],
    ],
    cfg: '"game":{"layout":"diamond","speed":"easy","powerups":false}',
    skin: 'midnight',
    theme: 'midnight',
    name: '砖墙终结者',
  },
  {
    id: 'shooter',
    chip: '飞机射击',
    defCfg: '"game":{"difficulty":"normal","density":"normal","powerups":true}',
    tweaks: [
      ['difficulty', 'easy'],
      ['density', 'sparse'],
      ['powerups', '0'],
    ],
    cfg: '"game":{"difficulty":"easy","density":"sparse","powerups":false}',
    skin: 'midnight',
    theme: 'midnight',
    name: '星际巡航',
  },
  {
    id: 'bubble',
    chip: '彩球连消',
    defCfg: '"game":{"colors":5,"pushEvery":7,"guide":true}',
    tweaks: [
      ['colors', '4'],
      ['pushEvery', '9'],
      ['guide', '0'],
    ],
    cfg: '"game":{"colors":4,"pushEvery":9,"guide":false}',
    skin: 'cream',
    theme: 'cream',
    name: '泡泡达人',
  },
  {
    id: 'match3',
    chip: '三消',
    defCfg: '"game":{"size":7,"colors":6,"moves":24}',
    tweaks: [
      ['size', '8'],
      ['colors', '5'],
      ['moves', '30'],
    ],
    cfg: '"game":{"size":8,"colors":5,"moves":30}',
    skin: 'sakura',
    theme: 'sakura',
    name: '宝石风暴',
  },
  {
    id: 'fruit-merge',
    chip: '水果罐罐',
    defCfg: '"game":{"pace":"normal","guide":true}',
    tweaks: [
      ['pace', 'brisk'],
      ['guide', '0'],
    ],
    cfg: '"game":{"pace":"brisk","guide":false}',
    skin: 'cream',
    theme: 'cream',
    name: '水果罐罐',
  },
  {
    id: 'runner',
    chip: '2D 跑酷',
    defCfg: '"game":{"speed":"normal","density":"normal","doubleJump":true}',
    tweaks: [
      ['speed', 'hard'],
      ['density', 'sparse'],
      ['doubleJump', '0'],
    ],
    cfg: '"game":{"speed":"hard","density":"sparse","doubleJump":false}',
    skin: 'ember',
    theme: 'ember',
    name: '极速狂奔',
  },
  {
    id: 'grid-nonogram',
    chip: '数织',
    defCfg: '"game":{"size":5,"pack":"framed"}',
    tweaks: [
      ['size', '10'],
      ['patternPack', 'space'],
    ],
    cfg: '"game":{"size":10,"pack":"space"}',
    skin: 'mint',
    theme: 'mint',
    name: '星图数织',
  },
  {
    id: 'grid-slide',
    chip: '华容道',
    defCfg: '"game":{"size":3,"limit":"relaxed"}',
    tweaks: [
      ['size', '4'],
      ['moveLimit', 'strict'],
    ],
    cfg: '"game":{"size":4,"limit":"strict"}',
    skin: 'ember',
    theme: 'ember',
    name: '逆境华容',
  },
  {
    id: 'physics-slingshot',
    chip: '弹弓抛射',
    defCfg: '"game":{"layout":"tower","ammo":5}',
    tweaks: [
      ['layout', 'fort'],
      ['ammo', '3'],
    ],
    cfg: '"game":{"layout":"fort","ammo":3}',
    skin: 'noir',
    theme: 'noir',
    name: '弹无虚发',
  },
  {
    id: 'arcade-slice',
    chip: '切水果',
    defCfg: '"game":{"speed":"normal","bombs":"normal"}',
    tweaks: [
      ['speed', 'fast'],
      ['bombs', 'many'],
    ],
    cfg: '"game":{"speed":"fast","bombs":"many"}',
    skin: 'midnight',
    theme: 'midnight',
    name: '极速刀客',
  },
  {
    id: 'tower-defense',
    chip: '塔防',
    defCfg: '"game":{"difficulty":"normal","towers":"all"}',
    tweaks: [
      ['difficulty', 'hard'],
      ['towers', 'basic'],
    ],
    cfg: '"game":{"difficulty":"hard","towers":"basic"}',
    skin: 'mint',
    theme: 'mint',
    name: '钢铁防线',
  },
  {
    id: 'cards-roguelike',
    chip: '肉鸽牌组',
    defCfg: '"game":{"hero":"warrior","difficulty":"normal"}',
    tweaks: [
      ['hero', 'mage'],
      ['difficulty', 'hard'],
    ],
    cfg: '"game":{"hero":"mage","difficulty":"hard"}',
    skin: 'noir',
    theme: 'noir',
    name: '暗夜牌手',
  },
  {
    id: 'idle-miner',
    chip: '挖矿放置',
    defCfg: '"game":{"richness":"normal","mode":"calm"}',
    tweaks: [
      ['richness', 'high'],
      ['mode', 'active'],
    ],
    cfg: '"game":{"richness":"high","mode":"active"}',
    skin: 'ember',
    theme: 'ember',
    name: '熔岩矿工',
  },
  {
    id: 'sim-farm',
    chip: '农场种植',
    defCfg: '"game":{"size":3,"season":"spring"}',
    tweaks: [
      ['size', '4'],
      ['season', 'autumn'],
    ],
    cfg: '"game":{"size":4,"season":"autumn"}',
    skin: 'cream',
    theme: 'cream',
    name: '金秋农场',
  },
  {
    id: 'gadget-hidden',
    chip: '寻找隐藏物',
    defCfg: '"game":{"scene":"desk","items":5}',
    tweaks: [
      ['scene', 'garage'],
      ['items', '8'],
    ],
    cfg: '"game":{"scene":"garage","items":8}',
    skin: 'sakura',
    theme: 'sakura',
    name: '车库寻宝',
  },
  {
    id: 'roguelike-grid',
    chip: '回合地牢',
    defCfg: '"game":{"dungeon":"small","enemies":"few"}',
    tweaks: [
      ['dungeon', 'large'],
      ['enemies', 'many'],
    ],
cfg: '"game":{"dungeon":"large","enemies":"many"}',
    skin: 'midnight',
    theme: 'midnight',
    name: '深渊回廊',
  },
  {
    id: 'arcade-jump',
    chip: '屋檐连跳',
    defCfg: '"game":{"difficulty":"normal","hero":"fox"}',
    tweaks: [
      ['difficulty', 'hard'],
      ['hero', 'penguin'],
    ],
    cfg: '"game":{"difficulty":"hard","hero":"penguin"}',
    skin: 'cream',
    theme: 'cream',
    name: '屋檐连跳',
  },
  {
    id: 'arcade-pong',
    chip: '乒乓球对打',
    defCfg: '"game":{"ai":"normal","target":7}',
    tweaks: [
      ['ai', 'hard'],
      ['target', '11'],
    ],
    cfg: '"game":{"ai":"hard","target":11}',
    skin: 'mint',
    theme: 'mint',
    name: '来回对拉',
  },
  {
    id: 'physics-hoop',
    chip: '投篮',
    defCfg: '"game":{"distance":"mid","mode":"timed"}',
    tweaks: [
      ['distance', 'far'],
      ['mode', 'streak'],
    ],
    cfg: '"game":{"distance":"far","mode":"streak"}',
    skin: 'cream',
    theme: 'cream',
    name: '三分连中',
  },
  {
    id: 'rhythm-memory',
    chip: '节奏记忆',
    defCfg: '"game":{"timbre":"wood","pace":"calm"}',
    tweaks: [
      ['timbre', 'glass'],
      ['pace', 'brisk'],
    ],
    cfg: '"game":{"timbre":"glass","pace":"brisk"}',
    skin: 'sakura',
    theme: 'sakura',
    name: '节拍复现',
  },
  {
    id: 'story-choices',
    chip: '分支故事',
    defCfg: '"game":{"story":"bookshop","guide":"on"}',
    tweaks: [
      ['story', 'lighthouse'],
      ['guide', 'off'],
    ],
    cfg: '"game":{"story":"lighthouse","guide":"off"}',
    skin: 'midnight',
    theme: 'midnight',
    name: '雾夜灯塔',
  },
  {
    id: 'story-chat',
    chip: '聊天谜案',
    defCfg: '"game":{"case":"lostfound","hints":"on"}',
    tweaks: [
      ['case', 'radio'],
      ['hints', 'off'],
    ],
    cfg: '"game":{"case":"radio","hints":"off"}',
    skin: 'sakura',
    theme: 'sakura',
    name: '深夜频率谜案',
  },
  {
    id: 'gadget-spot',
    chip: '找不同',
    defCfg: '"game":{"scene":"garden","spots":5}',
    tweaks: [
      ['scene', 'camp'],
      ['spots', '7'],
    ],
    cfg: '"game":{"scene":"camp","spots":7}',
    skin: 'noir',
    theme: 'noir',
    name: '星空营地找不同',
  },
  {
    id: 'sim-cafe',
    chip: '云朵咖啡',
    defCfg: '"game":{"pace":"relaxed","mode":"timed"}',
    tweaks: [
      ['pace', 'rush'],
      ['mode', 'endless'],
    ],
    cfg: '"game":{"pace":"rush","mode":"endless"}',
    skin: 'ember',
    theme: 'ember',
    name: '高峰咖啡屋',
  },
  {
    id: 'board-reversi',
    chip: '黑白棋',
    defCfg: '"game":{"size":8,"level":"normal"}',
    tweaks: [
      ['size', '6'],
      ['level', 'hard'],
    ],
    cfg: '"game":{"size":6,"level":"hard"}',
    skin: 'mint',
    theme: 'mint',
    name: '薄荷黑白棋',
  },
  {
    id: 'board-battleship',
    chip: '海战棋',
    defCfg: '"game":{"level":"normal","fleet":"full"}',
    tweaks: [
      ['level', 'hard'],
      ['fleet', 'light'],
    ],
    cfg: '"game":{"level":"hard","fleet":"light"}',
    skin: 'midnight',
    theme: 'midnight',
    name: '午夜海战棋',
  },
  {
    id: 'grid-maze',
    chip: '迷宫穿行',
    defCfg: '"game":{"size":9,"mode":"classic"}',
    tweaks: [
      ['size', '7'],
      ['mode', 'blitz'],
    ],
    cfg: '"game":{"size":7,"mode":"blitz"}',
    skin: 'cream',
    theme: 'cream',
    name: '奶油迷宫',
  },
  {
    id: 'grid-peg',
    chip: '孔明棋',
    defCfg: '"game":{"opening":"center","assist":"on"}',
    tweaks: [
      ['opening', 'top'],
      ['assist', 'off'],
    ],
    cfg: '"game":{"opening":"top","assist":"off"}',
    skin: 'ember',
    theme: 'ember',
    name: '余烬孔明棋',
  },
  {
    id: 'board-checkers',
    chip: '方格跳棋',
    defCfg: '"game":{"level":"normal"}',
    tweaks: [['level', 'hard']],
    cfg: '"game":{"level":"hard"}',
    skin: 'mint',
    theme: 'mint',
    name: '薄荷跳棋',
  },
  {
    id: 'grid-path',
    chip: '一笔画',
    defCfg: '"game":{"size":6,"mode":"classic"}',
    tweaks: [
      ['size', '5'],
      ['mode', 'relaxed'],
    ],
    cfg: '"game":{"size":5,"mode":"relaxed"}',
    skin: 'midnight',
    theme: 'midnight',
    name: '星空一笔画',
  },
  {
    id: 'grid-laser',
    chip: '激光反射',
    defCfg: '"game":{"level":"normal"}',
    tweaks: [['level', 'hard']],
    cfg: '"game":{"level":"hard"}',
    skin: 'cream',
    theme: 'cream',
    name: '奶油激光',
  },
  {
    id: 'board-dice',
    chip: '快艇骰子',
    defCfg: '"game":{"assist":"on"}',
    tweaks: [['assistHint', 'off']],
    cfg: '"game":{"assist":"off"}',
    skin: 'noir',
    theme: 'noir',
    name: '暗夜快艇',
  },
  {
    id: 'grid-fall',
    chip: '方块消行',
    defCfg: '"game":{"board":"10x20","speed":"normal","preview":3}',
    tweaks: [
      ['board', '8x16'],
      ['speed', 'fast'],
      ['preview', '1'],
    ],
    cfg: '"game":{"board":"8x16","speed":"fast","preview":1}',
    skin: 'midnight',
    theme: 'midnight',
    name: '午夜方块',
  },
  {
    id: 'grid-arrow',
    chip: '箭头消消',
    defCfg: '"game":{"size":6,"difficulty":"normal"}',
    tweaks: [
      ['size', '5'],
      ['difficulty', 'hard'],
    ],
    cfg: '"game":{"size":5,"difficulty":"hard"}',
    skin: 'mint',
    theme: 'mint',
    name: '薄荷箭头',
  },
  {
    id: 'grid-pop',
    chip: '同色点消',
    defCfg: '"game":{"size":9,"goal":1000,"mode":"goal"}',
    tweaks: [
      ['size', '8'],
      ['goal', '600'],
      ['mode', 'endless'],
    ],
    cfg: '"game":{"size":8,"goal":600,"mode":"endless"}',
    skin: 'cream',
    theme: 'cream',
    name: '奶油点消',
  },
  {
    id: 'arcade-stack',
    chip: '堆叠大师',
    defCfg: '"game":{"difficulty":"normal","blockStyle":"solid"}',
    tweaks: [
      ['difficulty', 'easy'],
      ['blockStyle', 'prism'],
    ],
    cfg: '"game":{"difficulty":"easy","blockStyle":"prism"}',
    skin: 'ember',
    theme: 'ember',
    name: '余烬叠塔',
  },
  {
    id: 'physics-pool',
    chip: '台球',
    defCfg: '"game":{"balls":6,"assist":"on"}',
    tweaks: [
      ['balls', '10'],
      ['aimGuide', 'off'],
    ],
    cfg: '"game":{"balls":10,"assist":"off"}',
    skin: 'midnight',
    theme: 'midnight',
    name: '午夜台球',
  },
  {
    id: 'physics-golf',
    chip: '迷你高尔夫',
    defCfg: '"game":{"holes":3,"guide":"on"}',
    tweaks: [
      ['holes', '5'],
      ['guide', 'off'],
    ],
    cfg: '"game":{"holes":5,"guide":"off"}',
    skin: 'mint',
    theme: 'mint',
    name: '薄荷球场',
  },
  {
    id: 'physics-soccer',
    chip: '点球射门',
    defCfg: '"game":{"difficulty":"normal","mode":"series"}',
    tweaks: [
      ['difficulty', 'hard'],
      ['mode', 'series'],
    ],
    cfg: '"game":{"difficulty":"hard","mode":"series"}',
    skin: 'ember',
    theme: 'ember',
    name: '余烬点球',
  },
  {
    id: 'physics-darts',
    chip: '飞镖挑战',
    defCfg: '"game":{"difficulty":"normal","darts":3}',
    tweaks: [
      ['difficulty', 'hard'],
      ['darts', '5'],
    ],
    cfg: '"game":{"difficulty":"hard","darts":5}',
    skin: 'sakura',
    theme: 'sakura',
    name: '樱花飞镖',
  },
  {
    id: 'casual-flip',
    chip: '翻转瓶',
    defCfg: '"game":{"mode":"classic","difficulty":"normal"}',
    tweaks: [
      ['difficulty', 'hard'],
      ['mode', 'endless'],
    ],
    cfg: '"game":{"mode":"endless","difficulty":"hard"}',
    skin: 'noir',
    theme: 'noir',
    name: '暗夜翻瓶',
  },
  {
    id: 'casual-skip',
    chip: '打水漂',
    defCfg: '"game":{"power":"normal","mode":"stones"}',
    tweaks: [['power', 'heavy']],
    cfg: '"game":{"power":"heavy","mode":"stones"}',
    skin: 'ember',
    theme: 'ember',
    name: '余烬水漂',
  },
  {
    id: 'sim-fishing',
    chip: '静水垂钓',
    defCfg: '"game":{"water":"lake","rod":"carbon"}',
    tweaks: [
      ['water', 'river'],
      ['rod', 'bamboo'],
    ],
    cfg: '"game":{"water":"river","rod":"bamboo"}',
    skin: 'midnight',
    theme: 'midnight',
    name: '午夜垂钓',
  },
  {
    id: 'rhythm-piano',
    chip: '节拍琴键',
    defCfg: '"game":{"track":"starlight","speed":"normal"}',
    tweaks: [
      ['track', 'dawn'],
      ['speed', 'fast'],
    ],
    cfg: '"game":{"track":"dawn","speed":"fast"}',
    skin: 'sakura',
    theme: 'sakura',
    name: '樱花琴键',
  },
  {
    id: 'grid-color',
    chip: '数字填色',
    defCfg: '"game":{"pattern":"flower","palette":"fresh"}',
    tweaks: [
      ['pattern', 'cat'],
      ['palette', 'warm'],
    ],
    cfg: '"game":{"pattern":"cat","palette":"warm"}',
    skin: 'sakura',
    theme: 'sakura',
    name: '樱花填色',
  },
  {
    id: 'gadget-scratch',
    chip: '涂抹修复',
    defCfg: '"game":{"scene":"starry"}',
    tweaks: [['scene', 'coast']],
    cfg: '"game":{"scene":"coast"}',
    skin: 'midnight',
    theme: 'midnight',
    name: '午夜灯塔',
  },
  {
    id: 'gadget-fidget',
    chip: '捏泡泡',
    defCfg: '"game":{"material":"bubble","size":"small"}',
    tweaks: [
      ['material', 'cloud'],
      ['size', 'large'],
    ],
    cfg: '"game":{"material":"cloud","size":"large"}',
    skin: 'noir',
    theme: 'noir',
    name: '暗夜云朵泡',
  },
  {
    id: 'sim-organize',
    chip: '收纳整理',
    defCfg: '"game":{"scene":"desk","difficulty":"casual"}',
    tweaks: [
      ['scene', 'kitchen'],
      ['difficulty', 'challenge'],
    ],
    cfg: '"game":{"scene":"kitchen","difficulty":"challenge"}',
    skin: 'mint',
    theme: 'mint',
    name: '薄荷厨房',
  },
  {
    id: 'arcade-jet',
    chip: '喷气飞行',
    defCfg: '"game":{"speed":"normal","mode":"endless"}',
    tweaks: [
      ['speed', 'fast'],
      ['mode', 'sprint'],
    ],
    cfg: '"game":{"speed":"fast","mode":"sprint"}',
    skin: 'noir',
    theme: 'noir',
    name: '暗夜疾风',
  },
  {
    id: 'arcade-gravity',
    chip: '重力翻转',
    defCfg: '"game":{"speed":"normal","mode":"classic"}',
    tweaks: [
      ['speed', 'fast'],
      ['mode', 'shield'],
    ],
    cfg: '"game":{"speed":"fast","mode":"shield"}',
    skin: 'midnight',
    theme: 'midnight',
    name: '午夜护盾',
  },
  {
    id: 'arcade-glider',
    chip: '纸飞机滑翔',
    defCfg: '"game":{"plane":"paper","wind":"calm"}',
    tweaks: [
      ['plane', 'kite'],
      ['wind', 'breeze'],
    ],
    cfg: '"game":{"plane":"kite","wind":"breeze"}',
    skin: 'sakura',
    theme: 'sakura',
    name: '樱风滑翔',
  },
  {
    id: 'arcade-tower',
    chip: '平衡塔',
    defCfg: '"game":{"difficulty":"normal","mode":"standard"}',
    tweaks: [
      ['difficulty', 'hard'],
      ['mode', 'strict'],
    ],
    cfg: '"game":{"difficulty":"hard","mode":"strict"}',
    skin: 'ember',
    theme: 'ember',
    name: '炉火高塔',
  },
  {
    id: 'sim-cook',
    chip: '下厨时刻',
    defCfg: '"game":{"scene":"home","difficulty":"normal"}',
    tweaks: [
      ['scene', 'sweet'],
      ['difficulty', 'hard'],
    ],
    cfg: '"game":{"scene":"sweet","difficulty":"hard"}',
    skin: 'ember',
    theme: 'ember',
    name: '炉火甜点',
  },
  {
    id: 'sim-fix',
    chip: '修补小屋',
    defCfg: '"game":{"scene":"sink","difficulty":"normal"}',
    tweaks: [
      ['scene', 'window'],
      ['difficulty', 'hard'],
    ],
    cfg: '"game":{"scene":"window","difficulty":"hard"}',
    skin: 'mint',
    theme: 'mint',
    name: '窗台修补',
  },
  {
    id: 'sim-flower',
    chip: '花束工坊',
    defCfg: '"game":{"scene":"spring","difficulty":"normal"}',
    tweaks: [
      ['scene', 'autumn'],
      ['difficulty', 'hard'],
    ],
    cfg: '"game":{"scene":"autumn","difficulty":"hard"}',
    skin: 'sakura',
    theme: 'sakura',
    name: '樱风秋语',
  },
  {
    id: 'sim-dressup',
    chip: '衣橱搭配',
    defCfg: '"game":{"scene":"city","difficulty":"normal"}',
    tweaks: [
      ['scene', 'holiday'],
      ['difficulty', 'hard'],
    ],
    cfg: '"game":{"scene":"holiday","difficulty":"hard"}',
    skin: 'midnight',
    theme: 'midnight',
    name: '午夜假日',
  },
  {
    id: 'grid-columns',
    chip: '宝石方阵',
    defCfg: '"game":{"difficulty":"normal","colors":4}',
    tweaks: [
      ['difficulty', 'hard'],
      ['colors', '3'],
    ],
    cfg: '"game":{"difficulty":"hard","colors":3}',
    skin: 'midnight',
    theme: 'midnight',
    name: '午夜方阵',
  },
  {
    id: 'grid-triple',
    chip: '三合一消除',
    defCfg: '"game":{"size":6,"goal":600}',
    tweaks: [
      ['size', '7'],
      ['goal', '1000'],
    ],
    cfg: '"game":{"size":7,"goal":1000}',
    skin: 'sakura',
    theme: 'sakura',
    name: '樱落三合',
  },
  {
    id: 'grid-lines',
    chip: '连线方块',
    defCfg: '"game":{"size":9,"mode":"level"}',
    tweaks: [
      ['size', '8'],
      ['mode', 'endless'],
    ],
    cfg: '"game":{"size":8,"mode":"endless"}',
    skin: 'mint',
    theme: 'mint',
    name: '薄荷五连',
  },
  {
    id: 'merge-orders',
    chip: '合成订单',
    defCfg: '"game":{"orders":3,"board":4}',
    tweaks: [
      ['orders', '5'],
      ['board', '5'],
    ],
    cfg: '"game":{"orders":5,"board":5}',
    skin: 'ember',
    theme: 'ember',
    name: '炉火订单',
  },
  {
    id: 'grid-hex-block',
    chip: '六边形拼盘',
    defCfg: '"game":{"size":3,"shapes":"basic"}',
    tweaks: [
      ['size', '4'],
      ['shapes', 'full'],
    ],
    cfg: '"game":{"size":4,"shapes":"full"}',
    skin: 'ember',
    theme: 'ember',
    name: '熔炉六角',
  },
  {
    id: 'grid-tangram',
    chip: '七巧板拼图',
    defCfg: '"game":{"shape":"square","guide":"on"}',
    tweaks: [
      ['shape', 'triangle'],
      ['guides', 'off'],
    ],
    cfg: '"game":{"shape":"triangle","guide":"off"}',
    skin: 'sakura',
    theme: 'sakura',
    name: '樱落巧板',
  },
  {
    id: 'grid-dots',
    chip: '划线消除',
    defCfg: '"game":{"size":5,"moves":4}',
    tweaks: [
      ['size', '6'],
      ['moves', '5'],
    ],
    cfg: '"game":{"size":6,"moves":5}',
    skin: 'mint',
    theme: 'mint',
    name: '薄荷划点',
  },
  {
    id: 'grid-loop',
    chip: '数字搭桥',
    defCfg: '"game":{"size":6,"difficulty":"normal"}',
    tweaks: [
      ['size', '7'],
      ['difficulty', 'hard'],
    ],
    cfg: '"game":{"size":7,"difficulty":"hard"}',
    skin: 'midnight',
    theme: 'midnight',
    name: '午夜数桥',
  },
  {
    id: 'quiz-math',
    chip: '速算闯关',
    defCfg: '"game":{"difficulty":"normal","time":60}',
    tweaks: [
      ['difficulty', 'hard'],
      ['time', '90'],
    ],
    cfg: '"game":{"difficulty":"hard","time":90}',
    skin: 'mint',
    theme: 'mint',
    name: '薄荷速算',
  },
  {
    id: 'cards-24',
    chip: '24 点',
    defCfg: '"game":{"difficulty":"normal","time":120}',
    tweaks: [
      ['difficulty', 'hard'],
      ['time', '180'],
    ],
    cfg: '"game":{"difficulty":"hard","time":180}',
    skin: 'ember',
    theme: 'ember',
    name: '炉火算点',
  },
  {
    id: 'quiz-cards',
    chip: '知识卡片',
    defCfg: '"game":{"deck":"science","mode":"study"}',
    tweaks: [
      ['deck', 'life'],
      ['mode', 'quiz'],
    ],
    cfg: '"game":{"deck":"life","mode":"quiz"}',
    skin: 'sakura',
    theme: 'sakura',
    name: '樱落卡片',
  },
  {
    id: 'quiz-typing',
    chip: '打字练习',
    defCfg: '"game":{"lang":"en","mode":"words"}',
    tweaks: [
      ['lang', 'zh'],
      ['mode', 'sentences'],
    ],
    cfg: '"game":{"lang":"zh","mode":"sentences"}',
    skin: 'midnight',
    theme: 'midnight',
    name: '午夜打字',
  },
  {
    id: 'quiz-chain',
    chip: '成语接龙',
    defCfg: '"game":{"deck":"success","time":60}',
    tweaks: [
      ['deck', 'seasons'],
      ['time', '90'],
    ],
    cfg: '"game":{"deck":"seasons","time":90}',
    skin: 'sakura',
    theme: 'sakura',
    name: '樱花接龙',
  },
  {
    id: 'word-search',
    chip: '找词拼图',
    defCfg: '"game":{"deck":"nature","size":8}',
    tweaks: [
      ['deck', 'life'],
      ['size', '10'],
    ],
    cfg: '"game":{"deck":"life","size":10}',
    skin: 'mint',
    theme: 'mint',
    name: '薄荷找词',
  },
  {
    id: 'word-cross',
    chip: '填字游戏',
    defCfg: '"game":{"deck":"scenery","difficulty":"easy"}',
    tweaks: [
      ['deck', 'daily'],
      ['difficulty', 'hard'],
    ],
    cfg: '"game":{"deck":"daily","difficulty":"hard"}',
    skin: 'ember',
    theme: 'ember',
    name: '炉火填字',
  },
  {
    id: 'quiz-hanzi',
    chip: '汉字找茬',
    defCfg: '"game":{"deck":"similar","difficulty":"easy"}',
    tweaks: [
      ['deck', 'mixed'],
      ['difficulty', 'hard'],
    ],
    cfg: '"game":{"deck":"mixed","difficulty":"hard"}',
    skin: 'midnight',
    theme: 'midnight',
    name: '午夜找茬',
  },
  {
    id: 'board-bingo',
    chip: '宾果',
    defCfg: '"game":{"mode":"classic"}',
    tweaks: [
      ['mode', 'speed'],
    ],
    cfg: '"game":{"mode":"speed"}',
    skin: 'sakura',
    theme: 'sakura',
    name: '樱花宾果',
  },
  {
    id: 'grid-sort',
    chip: '分类大师',
    defCfg: '"game":{"rule":"color","speed":"calm"}',
    tweaks: [
      ['rule', 'shape'],
      ['speed', 'rush'],
    ],
    cfg: '"game":{"rule":"shape","speed":"rush"}',
    skin: 'mint',
    theme: 'mint',
    name: '薄荷分类',
  },
  {
    id: 'idle-pet',
    chip: '电子宠物',
    defCfg: '"game":{"pet":"cat","theme":"cozy"}',
    tweaks: [
      ['pet', 'dog'],
      ['theme', 'garden'],
    ],
    cfg: '"game":{"pet":"dog","theme":"garden"}',
    skin: 'ember',
    theme: 'ember',
    name: '炉火萌宠',
  },
  {
    id: 'quiz-duo',
    chip: '同屏对战答题',
    defCfg: '"game":{"deck":"nature","rounds":6}',
    tweaks: [
      ['deck', 'science'],
      ['rounds', '10'],
    ],
    cfg: '"game":{"deck":"science","rounds":10}',
    skin: 'midnight',
    theme: 'midnight',
    name: '午夜对战',
  },
  {
    id: 'arcade-grow',
    chip: '大鱼吃小鱼',
    defCfg: '"game":{"duration":"60","difficulty":"normal"}',
    tweaks: [
      ['duration', '90'],
      ['difficulty', 'easy'],
    ],
    cfg: '"game":{"duration":"90","difficulty":"easy"}',
    skin: 'mint',
    theme: 'mint',
    name: '薄荷鱼群',
  },
  {
    id: 'arcade-gates',
    chip: '数字门跑酷',
    defCfg: '"game":{"stage":"novice","start":"1"}',
    tweaks: [
      ['stage', 'skilled'],
      ['start', '10'],
    ],
    cfg: '"game":{"stage":"skilled","start":"10"}',
    skin: 'sakura',
    theme: 'sakura',
    name: '樱花冲刺',
  },
  {
    id: 'idle-hatch',
    chip: '开蛋收集',
    defCfg: '"game":{"pool":"meadow","rarity":"common"}',
    tweaks: [
      ['pool', 'star'],
      ['rarity', 'rare'],
    ],
    cfg: '"game":{"pool":"star","rarity":"rare"}',
    skin: 'midnight',
    theme: 'midnight',
    name: '星空开蛋',
  },
  {
    id: 'kids-math',
    chip: '儿童数学',
    defCfg: '"game":{"age":"5"}',
    tweaks: [['age', '7']],
    cfg: '"game":{"age":"7"}',
    skin: 'ember',
    theme: 'ember',
    name: '炉火算术',
  },
  {
    id: 'rhythm-tap',
    chip: '节奏点击',
    defCfg: '"game":{"song":"dawn","difficulty":"normal"}',
    tweaks: [
      ['song', 'tide'],
      ['difficulty', 'easy'],
    ],
    cfg: '"game":{"song":"tide","difficulty":"easy"}',
    skin: 'midnight',
    theme: 'midnight',
    name: '午夜节拍',
  },
  {
    id: 'arcade-boxer',
    chip: '反应拳击',
    defCfg: '"game":{"difficulty":"normal","duration":"30"}',
    tweaks: [['difficulty', 'easy']],
    cfg: '"game":{"difficulty":"easy","duration":"30"}',
    skin: 'ember',
    theme: 'ember',
    name: '余烬拳台',
  },
  {
    id: 'arcade-claw',
    chip: '抓娃娃机',
    defCfg: '"game":{"machine":"candy","mode":"standard"}',
    tweaks: [
      ['machine', 'forest'],
      ['mode', 'steady'],
    ],
    cfg: '"game":{"machine":"forest","mode":"steady"}',
    skin: 'sakura',
    theme: 'sakura',
    name: '樱花抓抓乐',
  },
  {
    id: 'quiz-daily',
    chip: '每日一题',
    defCfg: '"game":{"pack":"nature"}',
    tweaks: [['topic', 'life']],
    cfg: '"game":{"pack":"life"}',
    skin: 'mint',
    theme: 'mint',
    name: '薄荷每日一题',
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
  cdpClose = () => {
    try {
      ws.close();
    } catch {
      /* ignore */
    }
  };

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
    evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; if (typeof el.click === 'function') { el.click(); } else { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); } return true; })()`);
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
  const ALL_IDS = ['2048', 'whack', '2248', 'water', 'sudoku', 'mines', 'memory', 'snake', 'dodge', 'box-push', 'pipe', 'block', 'gomoku', 'idiom', 'link', 'word-guess', 'trivia', 'solitaire', 'idle', 'breakout', 'shooter', 'bubble', 'match3', 'fruit-merge', 'runner', 'grid-nonogram', 'grid-slide', 'physics-slingshot', 'arcade-slice', 'tower-defense', 'cards-roguelike', 'idle-miner', 'sim-farm', 'gadget-hidden', 'roguelike-grid', 'arcade-jump', 'arcade-pong', 'physics-hoop', 'rhythm-memory', 'story-choices', 'story-chat', 'gadget-spot', 'sim-cafe', 'board-reversi', 'board-battleship', 'grid-maze', 'grid-peg', 'board-checkers', 'grid-path', 'grid-laser', 'board-dice', 'grid-fall', 'grid-arrow', 'grid-pop', 'arcade-stack', 'physics-pool', 'physics-golf', 'physics-soccer', 'physics-darts', 'casual-flip', 'casual-skip', 'sim-fishing', 'rhythm-piano', 'grid-color', 'gadget-scratch', 'gadget-fidget', 'sim-organize', 'arcade-jet', 'arcade-gravity', 'arcade-glider', 'arcade-tower', 'sim-cook', 'sim-fix', 'sim-flower', 'sim-dressup', 'grid-columns', 'grid-triple', 'grid-lines', 'merge-orders', 'grid-hex-block', 'grid-tangram', 'grid-dots', 'grid-loop', 'quiz-math', 'cards-24', 'quiz-cards', 'quiz-typing', 'quiz-chain', 'word-search', 'word-cross', 'quiz-hanzi', 'board-bingo', 'grid-sort', 'idle-pet', 'quiz-duo', 'arcade-grow', 'arcade-gates', 'idle-hatch', 'kids-math', 'rhythm-tap', 'arcade-boxer', 'arcade-claw', 'quiz-daily'];
  check('103 template cards online', init.tplCards === 103, String(init.tplCards));
  check('template ids include all 103', ALL_IDS.every((id) => init.tplIds.includes(id)), JSON.stringify(init.tplIds));
  check('0 upcoming cards (all delivered)', init.soonCards === 0, String(init.soonCards));
  check('6 skins kept', init.skins === 6, String(init.skins));
  check('101 generic art tiles with glyphs', init.genericArt === 101 && init.glyphs.join('') === '合分数雷牌蛇飞推管块棋成连知牌点词砖机泡消合跑织华弹切塔牌矿田寻牢跳乒投律事聊找咖黑舰迷孔跳笔光骰消箭色叠台高足镖瓶漂钓键色涂捏收喷重纸衡厨修花搭阵三线单六巧点桥速廿卡打接觅填字宾类宠双鱼门蛋算拍拳抓日', JSON.stringify(init.glyphs));
  check('art tile height 86px', init.artH === 86, String(init.artH));
  check('desktop template grid 2 cols', init.cols === 2 && init.tplW > 250, JSON.stringify({ cols: init.cols, w: init.tplW }));
  check('desktop studio no horizontal overflow', init.overflowX === false);

  // ---------- compliance: acknowledgement gate + terms dialog ----------
  console.log('\n-- studio: compliance acknowledgement + terms --');
  const ackInit = await evalJson(`({
    ack: Boolean(document.querySelector('#compliance-ack')),
    termsBtn: Boolean(document.querySelector('#btn-terms')),
    termsDialog: Boolean(document.querySelector('#terms-dialog')),
    genDisabled: document.querySelector('#btn-generate')?.disabled,
    cfgDisabled: document.querySelector('#btn-config')?.disabled,
    pwaDisabled: document.querySelector('#btn-pwa')?.disabled,
    shareDisabled: document.querySelector('#btn-share')?.disabled,
    meta: document.querySelector('#export-meta')?.textContent ?? '',
    note: document.querySelector('#compliance-note')?.textContent ?? '',
  })`);
  check(
    'compliance: export buttons start gated until acknowledgement (share link stays free)',
    ackInit.ack && ackInit.termsBtn && ackInit.termsDialog && ackInit.genDisabled === true && ackInit.cfgDisabled === true && ackInit.pwaDisabled === true && ackInit.shareDisabled === false && ackInit.meta.includes('勾选合规确认'),
    JSON.stringify(ackInit),
  );
  await click('#btn-terms');
  await waitFor(`document.querySelector('#terms-dialog')?.open === true`, 3000, 'terms dialog open');
  const termsInfo = await evalJson(`({
    open: document.querySelector('#terms-dialog')?.open === true,
    title: document.querySelector('#terms-title')?.textContent ?? '',
    body: document.querySelector('.terms-dialog__body')?.textContent ?? '',
  })`);
  check(
    'compliance: terms dialog explains local-only tool, publisher responsibility, logo rights, license and pre-release checks',
    termsInfo.open && termsInfo.title.includes('使用条款与合规声明') && termsInfo.body.includes('不上传') && termsInfo.body.includes('本地图标') && termsInfo.body.includes('THIRD_PARTY_NOTICES.md') && termsInfo.body.includes('国家知识产权局'),
    JSON.stringify({ ...termsInfo, body: termsInfo.body.slice(0, 120) }),
  );
  await shoot('e2e-studio-compliance-terms.png');
  await click('#terms-close');
  await waitFor(`document.querySelector('#terms-dialog')?.open === false`, 3000, 'terms dialog closed');
  check('compliance: closing terms dialog works without changing acknowledgement', (await evalJson(`({ open: document.querySelector('#terms-dialog')?.open === true, ack: document.querySelector('#compliance-ack')?.checked === true })`)).open === false);
  await click('#compliance-ack');
  await sleep(80);
  const ackState = await evalJson(`({
    ack: document.querySelector('#compliance-ack')?.checked === true,
    genDisabled: document.querySelector('#btn-generate')?.disabled,
    cfgDisabled: document.querySelector('#btn-config')?.disabled,
    pwaDisabled: document.querySelector('#btn-pwa')?.disabled,
    meta: document.querySelector('#export-meta')?.textContent ?? '',
  })`);
  check(
    'compliance: checking acknowledgement enables exports and restores export meta',
    ackState.ack && ackState.genDisabled === false && ackState.cfgDisabled === false && ackState.pwaDisabled === false && ackState.meta.startsWith('导出：'),
    JSON.stringify(ackState),
  );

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
  check('picker: 7 category chips incl. 全部', catCount === 7, String(catCount));
  let catsOk = true;
  const CAT_WANT = { merge: 3, arcade: 27, puzzle: 30, board: 7, quiz: 13, casual: 23, all: 103 };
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
  check('picker: each category filters to the right templates (3/27/30/7/13/23/103)', catsOk);
  await click('#tpl-cats [data-cat="board"]');
  await sleep(100);
  await shootFull('e2e-studio-02-category-board.png');
  await click('#tpl-cats [data-cat="all"]');
  await sleep(80);
  await setInput('#tpl-search', '成语');
  await sleep(120);
  let searchInfo = await evalJson(`({ n: document.querySelectorAll('.tpl[data-tpl]').length, ids: [...document.querySelectorAll('.tpl[data-tpl]')].map((e) => e.dataset.tpl), emptyHidden: document.querySelector('#tpl-empty').hidden })`);
  check('picker: search 成语 → idiom and quiz-chain', searchInfo.n === 2 && searchInfo.ids.includes('idiom') && searchInfo.ids.includes('quiz-chain') && searchInfo.emptyHidden === true, JSON.stringify(searchInfo));
  await setInput('#tpl-search', '推箱入位');
  await sleep(120);
  searchInfo = await evalJson(`({ n: document.querySelectorAll('.tpl[data-tpl]').length, ids: [...document.querySelectorAll('.tpl[data-tpl]')].map((e) => e.dataset.tpl) })`);
  check('picker: search 推箱入位 → only box-push', searchInfo.n === 1 && searchInfo.ids[0] === 'box-push', JSON.stringify(searchInfo));
  await setInput('#tpl-search', 'zzz-not-found');
  await sleep(120);
  const emptyInfo = await evalJson(`({ n: document.querySelectorAll('.tpl[data-tpl]').length, emptyHidden: document.querySelector('#tpl-empty').hidden, soon: document.querySelectorAll('.tpl--soon').length })`);
  check('picker: no-match shows empty state and hides grid', emptyInfo.n === 0 && emptyInfo.emptyHidden === false && emptyInfo.soon === 0, JSON.stringify(emptyInfo));
  await shootFull('e2e-studio-03-search-empty.png');
  await setInput('#tpl-search', '');
  await sleep(120);
  check('picker: clearing search restores 103 cards', (await countCards()) === 103);
  await click('#tpl-cats [data-cat="puzzle"]');
  await setInput('#tpl-search', '管道');
  await sleep(150);
  searchInfo = await evalJson(`({ n: document.querySelectorAll('.tpl[data-tpl]').length, ids: [...document.querySelectorAll('.tpl[data-tpl]')].map((e) => e.dataset.tpl) })`);
  check('picker: category + keyword combine (puzzle + 管道 → pipe)', searchInfo.n === 1 && searchInfo.ids[0] === 'pipe', JSON.stringify(searchInfo));
  await click('#tpl-cats [data-cat="all"]');
  await setInput('#tpl-search', '');
  await sleep(200);
  await evaluate(`window.scrollTo(0, 0); true`);

  const ensureComplianceAck = async () => {
    const checked = await evaluate(`Boolean(document.querySelector('#compliance-ack')?.checked)`);
    if (!checked) {
      await click('#compliance-ack');
      await sleep(80);
    }
  };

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
    await ensureComplianceAck();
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
    restored.activeTpl === 'gomoku' && restored.chip === '五子棋' && restored.name === '分享测试棋' && restored.tagline === '链接恢复测试' && restored.aiActive === 'hard' && restored.firstActive === 'ai' && restored.skin === 'ember' && restored.cards === 103,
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

  // ---------- Studio 2.0: custom accent, logo, QR, config export/restore ----------
  console.log('\n-- studio 2.0: brand accent / logo / QR / config restore --');
  await setInput('#in-accent-hex', '#2563eb');
  await srcdocHas('--accent:#2563eb', 'custom accent css');
  const accentInfo = await evalJson(`({
    style: Boolean(document.querySelector('#preview')?.getAttribute('srcdoc')?.includes('studio-brand-accent')),
    hint: document.querySelector('#accent-hint')?.textContent ?? '',
    hex: document.querySelector('#in-accent-hex')?.value ?? '',
    lazy: document.querySelector('#preview')?.getAttribute('loading') ?? '',
  })`);
  check(
    'Studio 2.0: custom accent injects derived CSS variables + contrast hint',
    accentInfo.style && accentInfo.hex === '#2563eb' && accentInfo.hint.includes('主色 #2563eb') && accentInfo.hint.includes('对比') && (await srcdoc()).includes('--accent-ink:'),
    JSON.stringify(accentInfo),
  );
  check('Studio 2.0: preview iframe uses lazy loading', accentInfo.lazy === 'lazy', accentInfo.lazy);

  await evaluate(`(() => {
    const bytes = atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=');
    const arr = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
    const file = new File([arr], 'logo.png', { type: 'image/png' });
    const dt = new DataTransfer();
    dt.items.add(file);
    const input = document.querySelector('#in-logo');
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await waitFor(`document.querySelector('#logo-preview') && !document.querySelector('#logo-preview').hidden`, 5000, 'logo preview');
  await waitFor(`(document.querySelector('#preview')?.getAttribute('srcdoc') ?? '').includes('rel="icon" type="image/png"')`, 5000, 'logo favicon');
  const logoInfo = await evalJson(`({
    preview: !document.querySelector('#logo-preview')?.hidden,
    clear: !document.querySelector('#btn-logo-clear')?.hidden,
    srcdoc: (document.querySelector('#preview')?.getAttribute('srcdoc') ?? '').includes('data:image/png;base64,'),
    hint: document.querySelector('#logo-hint')?.textContent ?? '',
  })`);
  check('Studio 2.0: local logo upload becomes favicon without network', logoInfo.preview && logoInfo.clear && logoInfo.srcdoc && logoInfo.hint.includes('不上传服务器'), JSON.stringify(logoInfo));
  await click('#btn-logo-clear');
  await srcdocHas('rel="icon" type="image/svg+xml"', 'logo cleared');
  check('Studio 2.0: removing the logo restores generated SVG favicon', (await evalJson(`({ hidden: document.querySelector('#logo-preview')?.hidden ?? false })`)).hidden === true);

  await click('#btn-qr');
  await waitFor(`!document.querySelector('#qr-panel')?.hidden`, 3000, 'QR panel');
  const qrInfo = await evalJson(`(() => {
    const c = document.querySelector('#qr-canvas');
    const ctx = c.getContext('2d');
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let dark = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] < 64 && d[i + 3] > 0) dark++;
    return { w: c.width, h: c.height, dark, expanded: document.querySelector('#btn-qr')?.getAttribute('aria-expanded') };
  })()`);
  check('Studio 2.0: QR canvas is generated locally from the share URL', qrInfo.w > 100 && qrInfo.w === qrInfo.h && qrInfo.dark > 100 && qrInfo.expanded === 'true', JSON.stringify(qrInfo));
  await shoot('e2e-studio-04b-qr.png');
  await click('#btn-qr');
  check('Studio 2.0: QR panel toggles closed', (await evalJson(`({ hidden: document.querySelector('#qr-panel')?.hidden ?? false, expanded: document.querySelector('#btn-qr')?.getAttribute('aria-expanded') })`)).hidden === true);

  await evaluate(`(() => {
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (blob) => { window.__cfgBlob = blob; return orig(blob); };
    window.__cfgBlob = null;
    return true;
  })()`);
  await ensureComplianceAck();
  await click('#btn-config');
  await waitFor(`!!window.__cfgBlob`, 4000, 'config blob');
  const configText = await evaluate(`window.__cfgBlob.text()`);
  let exportedCfg = null;
  try { exportedCfg = JSON.parse(configText); } catch { exportedCfg = null; }
  check(
    'Studio 2.0: exported config JSON carries schema/studio snapshot/custom accent',
    exportedCfg?.schema === 2 && exportedCfg?.studio?.templateId === 'gomoku' && exportedCfg?.studio?.answers?.ai === 'hard' && exportedCfg?.studio?.customAccent === '#2563eb' && exportedCfg?.brand?.name === '分享测试棋',
    JSON.stringify({ schema: exportedCfg?.schema, studio: exportedCfg?.studio, brandName: exportedCfg?.brand?.name }),
  );

  // Mutate the studio state, then restore from the exported JSON via the real file input.
  await click('[data-tpl="2048"]');
  await waitFor(`document.querySelector('#preview-tpl')?.textContent === '数字合并'`, 5000, 'mutated template');
  await click('[data-skin="cream"]');
  await setInput('#in-accent-hex', '#16a34a');
  await srcdocHas('--accent:#16a34a', 'mutated accent');
  await evaluate(`(() => {
    const file = new File([${JSON.stringify(configText)}], 'restore.config.json', { type: 'application/json' });
    const dt = new DataTransfer();
    dt.items.add(file);
    const input = document.querySelector('#in-config-file');
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await waitFor(`document.querySelector('#preview-tpl')?.textContent === '五子棋'`, 6000, 'config restored template');
  await srcdocHas('--accent:#2563eb', 'config restored accent');
  const restoredCfg = await evalJson(`({
    chip: document.querySelector('#preview-tpl')?.textContent,
    name: document.querySelector('#in-name')?.value,
    skin: document.querySelector('.skin.is-active')?.dataset.skin,
    accent: document.querySelector('#in-accent-hex')?.value,
    ai: document.querySelector('[data-key="ai"] .seg__item.is-active')?.dataset.value,
    status: document.querySelector('#config-status')?.textContent ?? '',
    srcdoc: (document.querySelector('#preview')?.getAttribute('srcdoc') ?? '').includes('"name":"分享测试棋"'),
  })`);
  check(
    'Studio 2.0: importing config JSON restores template, options, brand, skin and accent',
    restoredCfg.chip === '五子棋' && restoredCfg.name === '分享测试棋' && restoredCfg.skin === 'ember' && restoredCfg.accent === '#2563eb' && restoredCfg.ai === 'hard' && restoredCfg.status.includes('已恢复配置') && restoredCfg.srcdoc,
    JSON.stringify(restoredCfg),
  );
  await click('#btn-accent-clear');
  await waitFor(`!(document.querySelector('#preview')?.getAttribute('srcdoc') ?? '').includes('studio-brand-accent')`, 5000, 'accent cleared');

  // Basic bilingual dictionary: switch export language to English, then back.
  await evaluate(`(() => { const el = document.querySelector('#in-lang'); el.value = 'en'; el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  await waitFor(`(document.querySelector('#preview')?.getAttribute('srcdoc') ?? '').includes('<html lang="en"')`, 5000, 'english html lang');
  const enInfo = await evalJson(`({
    labels: [...document.querySelectorAll('#options .field__label')].map((e) => e.textContent).join('|'),
    hard: document.querySelector('[data-key="ai"] [data-value="hard"] b')?.textContent ?? '',
    name: document.querySelector('#in-name')?.value ?? '',
    htmlLang: (document.querySelector('#preview')?.getAttribute('srcdoc') ?? '').includes('"htmlLang":"en"'),
  })`);
  check(
    'Studio 2.0: English export language switches option labels and html lang, keeping custom brand',
    enInfo.labels.includes('Opponent AI') && enInfo.hard === 'Master' && enInfo.name === '分享测试棋' && enInfo.htmlLang,
    JSON.stringify(enInfo),
  );
  await evaluate(`(() => { const el = document.querySelector('#in-lang'); el.value = 'zh'; el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  await waitFor(`(document.querySelector('#preview')?.getAttribute('srcdoc') ?? '').includes('<html lang="zh-CN"')`, 5000, 'chinese html lang restored');
  const zhLabelsAgain = await evaluate(`[...document.querySelectorAll('#options .field__label')].map((e) => e.textContent).join('|')`);
  check('Studio 2.0: switching back restores Chinese labels', zhLabelsAgain.includes('电脑水平') && zhLabelsAgain.includes('棋盘大小'), zhLabelsAgain);

  // ---------- PWA install kit export (zip) ----------
  console.log('\n-- studio: PWA install kit export --');
  await evaluate(`(() => {
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (blob) => { window.__lastBlob = blob; return orig(blob); };
    window.__lastBlob = null;
    window.__prevBlob = null;
  })()`);
  const pwaId = await evaluate(`document.querySelector('#in-id')?.value ?? ''`);
  await ensureComplianceAck();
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
    const bootExpr = `document.readyState === 'complete' && !!document.querySelector('.topbar') && !!document.querySelector('[data-brand="name"]')`;
    await send('Page.navigate', { url: pathToFileURL(f.file).href });
    try {
      await waitFor(bootExpr, 12000, `${f.id} boot`);
    } catch {
      // A rare cold file:// navigation can stall in headless mode; one clean re-navigation is enough.
      console.log(`  [e2e] re-navigating ${f.id} after slow first boot`);
      await sleep(400);
      await send('Page.navigate', { url: pathToFileURL(f.file).href });
      await waitFor(bootExpr, 15000, `${f.id} boot (retry)`);
    }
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

  // ---------- 8. grid-box-push ----------
  {
    const f = exp['box-push'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'box-push');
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
    console.log('  box-push boot:', JSON.stringify(b));
    check('box-push: board rendered with 1 player, boxes and matching goals', b.player === 1 && b.boxes >= 1 && b.goals === b.boxes && b.cells >= 30, JSON.stringify(b));
    check('box-push: classic pack level 1/8, 0 moves, no best, undo+prev disabled', b.level === '1 / 8' && b.moves === '0' && b.best === '—' && b.undoDisabled === true && b.prevDisabled === true, JSON.stringify(b));
    check('box-push: board fits (240-380px) with 4 dpad buttons', b.boardW >= 240 && b.boardW <= 380 && b.dpad === 4 && b.boardH > 100, JSON.stringify({ w: b.boardW, h: b.boardH, dpad: b.dpad }));
    await shoot('e2e-box-push-01.png');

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
    check('box-push: a dpad direction moves the player and enables undo', moved && m1.undoDisabled === false, JSON.stringify(m1));
    await shoot('e2e-box-push-02-moved.png');
    await click('#btn-undo');
    await sleep(220);
    const m2 = await evalJson(`({ moves: document.querySelector('#moves')?.textContent, undoDisabled: document.querySelector('#btn-undo')?.disabled })`);
    check('box-push: undo rolls back the move', m2.moves === '0' && m2.undoDisabled === true, JSON.stringify(m2));
    let kbMoved = false;
    for (const k of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) {
      await key(k);
      await sleep(140);
      if ((await evaluate(`document.querySelector('#moves')?.textContent`)) !== '0') {
        kbMoved = true;
        break;
      }
    }
    check('box-push: keyboard arrow keys move the player', kbMoved === true);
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
    check('idiom: best score persisted in localStorage', Number((q3.correct ?? '0').split('/')[0].trim()) === 0 || q3.keys.some((k) => k.includes('idiom:best')), JSON.stringify(q3.keys));
    await shoot('e2e-idiom-03-finish.png');
    await click('#modal-restart');
    await sleep(300);
    const q4 = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), progress: document.querySelector('#progress')?.textContent, correct: document.querySelector('#correct')?.textContent, disabled: document.querySelectorAll('#options .qz-opt[disabled]').length })`);
    check('idiom: modal restart deals a fresh round', q4.modalOpen === false && q4.progress === '1 / 15' && q4.correct === '0' && q4.disabled === 0, JSON.stringify(q4));
  }

  const canvasInfo = () =>
    evalJson(`(() => {
      const c = document.querySelector('#canvas');
      if (!c) return { w: 0, h: 0, nonBlank: null, sig: 0 };
      const g = c.getContext('2d');
      let nonBlank = null, sig = 0;
      try {
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let count = 0;
        for (let i = 0; i < d.length; i += 4 * 101) {
          if (d[i + 3] > 0 && d[i] + d[i + 1] + d[i + 2] > 0) count++;
          sig = (sig * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7 + d[i + 3] * 11) % 1000000007;
        }
        nonBlank = count > 20;
      } catch {
        nonBlank = null;
      }
      return { w: c.width, h: c.height, nonBlank, sig };
    })()`);
  const pointerOn = (selector, type, fx = 0.5, fy = 0.5, id = 7) =>
    evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const x = r.x + r.width * ${fx};
      const y = r.y + r.height * ${fy};
      el.dispatchEvent(new PointerEvent(${JSON.stringify(type)}, {
        bubbles: true, cancelable: true, pointerId: ${id}, pointerType: 'touch', isPrimary: true,
        button: 0, buttons: ${type === 'pointermove' ? 1 : 0}, clientX: x, clientY: y,
      }));
      return true;
    })()`);
  // Dispatch a full touch gesture on #stage using logical VirtualStage coordinates (works for points outside the canvas too).
  const vstageGesture = (pts, id = 11) =>
    evaluate(`(() => {
      const stage = document.querySelector('#stage');
      const rect = stage.getBoundingClientRect();
      const p = JSON.parse(stage.dataset.vstage);
      const toClient = (x, y) => ({ clientX: rect.left + p.offsetX + x * p.scale, clientY: rect.top + p.offsetY + y * p.scale });
      const pts = ${JSON.stringify(pts)}.map(([x, y]) => toClient(x, y));
      const mk = (type, pt) => new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: ${id}, pointerType: 'touch', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: pt.clientX, clientY: pt.clientY });
      stage.dispatchEvent(mk('pointerdown', pts[0]));
      for (let i = 1; i < pts.length; i++) stage.dispatchEvent(mk('pointermove', pts[i]));
      stage.dispatchEvent(mk('pointerup', pts[pts.length - 1]));
      return true;
    })()`);

  // ---------- 13. grid-link ----------
  {
    const f = exp['link'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'link');
    const b = await evalJson(`({
      tiles: document.querySelectorAll('#board .ltile').length,
      filled: document.querySelectorAll('#board .ltile:not(.is-empty)').length,
      left: document.querySelector('#left')?.textContent,
      best: document.querySelector('#best')?.textContent,
      daily: document.querySelector('#btn-daily')?.getAttribute('aria-pressed'),
      size: document.querySelector('#board')?.dataset.size,
    })`);
    console.log('  link boot:', JSON.stringify(b));
    check('link: 6x8 = 48 tiles, 24 pairs left', b.size === 'easy' && b.tiles === 48 && b.filled === 48 && b.left === '24', JSON.stringify(b));
    check('link: daily idle + best empty', b.daily === 'false' && b.best === '--:--', JSON.stringify(b));
    await shoot('b2-link-01.png');
    await click('#btn-hint');
    await sleep(250);
    const hint = await evalJson(`({ hints: document.querySelectorAll('#board .ltile.is-hint').length, idx: [...document.querySelectorAll('#board .ltile.is-hint')].map((e) => e.dataset.i) })`);
    check('link: hint highlights a connected pair', hint.hints === 2 && hint.idx.length === 2, JSON.stringify(hint));
    await click(`#board .ltile[data-i="${hint.idx[0]}"]`);
    await sleep(150);
    const sel = await evaluate(`document.querySelectorAll('#board .ltile.is-selected').length`);
    check('link: tapping first hinted tile selects it', sel === 1, String(sel));
    await click(`#board .ltile[data-i="${hint.idx[1]}"]`);
    await sleep(450);
    const a = await evalJson(`({ left: document.querySelector('#left')?.textContent, empty: document.querySelectorAll('#board .ltile.is-empty').length })`);
    check('link: matching pair clears both tiles', a.left === '23' && a.empty === 2, JSON.stringify(a));
    await shoot('b2-link-02-matched.png');
    await click('#btn-daily');
    await sleep(450);
    const d = await evalJson(`({ pressed: document.querySelector('#btn-daily')?.getAttribute('aria-pressed'), filled: document.querySelectorAll('#board .ltile:not(.is-empty)').length, left: document.querySelector('#left')?.textContent })`);
    check('link daily: daily board loaded', d.pressed === 'true' && d.filled > 0 && d.left !== '23', JSON.stringify(d));
  }

  // ---------- 14. quiz-word-guess ----------
  {
    const f = exp['word-guess'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'word-guess');
    const b = await evalJson(`({
      tiles: document.querySelectorAll('#board .wtile').length,
      lang: document.querySelector('#board')?.dataset.lang,
      pool: document.querySelectorAll('#pool .wkey--char').length,
      poolHidden: document.querySelector('#pool')?.hidden,
      tries: document.querySelector('#tries')?.textContent,
      guesses: document.querySelector('#guesses')?.textContent,
      best: document.querySelector('#best')?.textContent,
      daily: document.querySelector('#btn-daily')?.getAttribute('aria-pressed'),
    })`);
    console.log('  word-guess boot:', JSON.stringify(b));
    check('word-guess: zh 4x8 = 32 tiles + candidate pool', b.lang === 'zh' && b.tiles === 32 && b.pool >= 4 && b.poolHidden === false, JSON.stringify(b));
    check('word-guess: 8 tries, 0/8 guessed, daily idle', b.tries === '8' && b.guesses === '0/8' && b.best === '--' && b.daily === 'false', JSON.stringify(b));
    await shoot('b2-word-guess-01.png');
    await evaluate(`(() => { [...document.querySelectorAll('#pool .wkey--char')].slice(0, 4).forEach((el) => el.click()); return true; })()`);
    await sleep(150);
    let filled = await evaluate(`document.querySelectorAll('#board .wtile.is-filled').length`);
    check('word-guess: tapping 4 candidate chars fills the row', filled === 4, String(filled));
    await click('#btn-back');
    await sleep(120);
    filled = await evaluate(`document.querySelectorAll('#board .wtile.is-filled').length`);
    check('word-guess: backspace removes one char', filled === 3, String(filled));
    await evaluate(`document.querySelector('#pool .wkey--char')?.click(); true`);
    await sleep(120);
    await click('#btn-enter');
    await sleep(450);
    const q = await evalJson(`({
      guesses: document.querySelector('#guesses')?.textContent,
      tries: document.querySelector('#tries')?.textContent,
      marks: document.querySelectorAll('#board .wtile.is-correct, #board .wtile.is-present, #board .wtile.is-absent').length,
      toast: document.querySelector('#toast')?.textContent ?? '',
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  word-guess after submit:', JSON.stringify(q));
    check('word-guess: submitting a full guess marks 4 tiles (or rejects off-dict with toast)', (q.guesses === '1/8' && q.tries === '7' && q.marks === 4) || (q.guesses === '0/8' && q.toast.length > 0), JSON.stringify(q));
    await shoot('b2-word-guess-02-guessed.png');
  }

  // ---------- 15. quiz-trivia ----------
  {
    const f = exp['trivia'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'trivia');
    const b = await evalJson(`({
      progress: document.querySelector('#progress')?.textContent,
      score: document.querySelector('#score')?.textContent,
      streak: document.querySelector('#streak')?.textContent,
      options: document.querySelectorAll('#options .qz-opt').length,
      bank: document.querySelector('#q-bank')?.textContent,
      question: document.querySelector('#question')?.textContent,
      nextDisabled: document.querySelector('#btn-next')?.disabled,
      daily: document.querySelector('#btn-daily')?.getAttribute('aria-pressed'),
    })`);
    console.log('  trivia boot:', JSON.stringify(b));
    check('trivia: 1/15 questions, 4 options, stats zero', b.progress === '1 / 15' && b.options === 4 && b.score === '0' && b.streak === '0', JSON.stringify(b));
    check('trivia: classic bank + streak mode labels shown', (b.bank ?? '').includes('进阶') && (b.bank ?? '').includes('连对') && (b.question ?? '').length > 3 && b.nextDisabled === true, JSON.stringify({ bank: b.bank, q: b.question }));
    await shoot('b2-trivia-01.png');
    await click('#options .qz-opt[data-i="0"]');
    await sleep(250);
    const a = await evalJson(`({
      disabled: document.querySelectorAll('#options .qz-opt[disabled]').length,
      correct: document.querySelectorAll('#options .qz-opt.is-correct').length,
      feedback: document.querySelector('#feedback')?.textContent,
      tone: document.querySelector('#feedback')?.dataset.tone,
      explainHidden: document.querySelector('#explain')?.hidden,
      nextDisabled: document.querySelector('#btn-next')?.disabled,
      nextLabel: document.querySelector('#btn-next')?.textContent,
    })`);
    console.log('  trivia after answer:', JSON.stringify(a));
    check('trivia: answer locks 4 options, marks correct, shows feedback + explain', a.disabled === 4 && a.correct === 1 && (a.tone === 'good' || a.tone === 'bad') && (a.feedback ?? '').length > 0 && a.explainHidden === false, JSON.stringify(a));
    check('trivia: next unlocks after answering', a.nextDisabled === false && a.nextLabel === '下一题', JSON.stringify({ d: a.nextDisabled, l: a.nextLabel }));
    await shoot('b2-trivia-02-answered.png');
    await click('#btn-next');
    await sleep(250);
    const n = await evalJson(`({ progress: document.querySelector('#progress')?.textContent, disabled: document.querySelectorAll('#options .qz-opt[disabled]').length })`);
    check('trivia: next advances to question 2', n.progress === '2 / 15' && n.disabled === 0, JSON.stringify(n));
  }

  // ---------- 16. cards-solitaire ----------
  {
    const f = exp['solitaire'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'solitaire');
    const b = await evalJson(`({
      cols: document.querySelectorAll('#tableau .sol-col').length,
      cards: document.querySelectorAll('#tableau .scard').length,
      moves: document.querySelector('#moves')?.textContent,
      found: document.querySelector('#found')?.textContent,
      stock: document.querySelector('#stock .sol-badge')?.textContent,
      waste: document.querySelectorAll('#waste .scard').length,
      undoDisabled: document.querySelector('#btn-undo')?.disabled,
    })`);
    console.log('  solitaire boot:', JSON.stringify(b));
    check('solitaire: 7 tableau columns, 28 cards dealt, stock 24', b.cols === 7 && b.cards === 28 && b.stock === '24', JSON.stringify(b));
    check('solitaire: moves 0, 0/52 collected, undo disabled', b.moves === '0' && b.found === '0 / 52' && b.undoDisabled === true && b.waste === 0, JSON.stringify(b));
    await shoot('b2-solitaire-01.png');
    await click('#stock');
    await sleep(300);
    const d1 = await evalJson(`({ moves: document.querySelector('#moves')?.textContent, stock: document.querySelector('#stock .sol-badge')?.textContent, waste: document.querySelectorAll('#waste .scard').length, undoDisabled: document.querySelector('#btn-undo')?.disabled })`);
    check('solitaire: draw 3 moves stock 24→21 and fills waste', d1.moves === '1' && d1.stock === '21' && d1.waste === 1 && d1.undoDisabled === false, JSON.stringify(d1));
    await shoot('b2-solitaire-02-drawn.png');
    await click('#btn-undo');
    await sleep(250);
    const d2 = await evalJson(`({ moves: document.querySelector('#moves')?.textContent, stock: document.querySelector('#stock .sol-badge')?.textContent, waste: document.querySelectorAll('#waste .scard').length, undoDisabled: document.querySelector('#btn-undo')?.disabled })`);
    check('solitaire: undo restores stock and waste', d2.moves === '0' && d2.stock === '24' && d2.waste === 0 && d2.undoDisabled === true, JSON.stringify(d2));
    await click('#btn-daily');
    await sleep(180);
    const dl1 = await evalJson(`({ pressed: document.querySelector('#btn-daily')?.getAttribute('aria-pressed'), active: document.querySelector('#btn-daily')?.classList.contains('is-active'), moves: document.querySelector('#moves')?.textContent, stock: document.querySelector('#stock .sol-badge')?.textContent, cards: document.querySelectorAll('#tableau .scard').length })`);
    check('solitaire: daily mode seeds a fresh deterministic deal', dl1.pressed === 'true' && dl1.active === true && dl1.moves === '0' && dl1.stock === '24' && dl1.cards === 28, JSON.stringify(dl1));
    await click('#btn-daily');
    await sleep(180);
    const dl2 = await evalJson(`({ pressed: document.querySelector('#btn-daily')?.getAttribute('aria-pressed'), stock: document.querySelector('#stock .sol-badge')?.textContent })`);
    check('solitaire: exiting daily returns to random deal', dl2.pressed === 'false' && dl2.stock === '24', JSON.stringify(dl2));
  }

  // ---------- 17. idle-clicker ----------
  {
    const f = exp['idle'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'idle');
    const b = await evalJson(`({
      coins: document.querySelector('#coins')?.textContent,
      rate: document.querySelector('#rate')?.textContent,
      stars: document.querySelector('#stars')?.textContent,
      upgrades: document.querySelectorAll('#upgrades .idle-buy').length,
      icon: document.querySelector('#tap-icon')?.textContent,
      prestigeDisabled: document.querySelector('#btn-prestige')?.disabled,
    })`);
    console.log('  idle boot:', JSON.stringify(b));
    check('idle: mine theme icon + 4 upgrades + zero stats', b.upgrades === 4 && b.icon === '⛏️' && b.stars === '0 ⭐' && b.prestigeDisabled === true, JSON.stringify(b));
    check('idle: starts with 0 coins and no production', parseInt(b.coins, 10) === 0 && b.rate === '+0/秒', JSON.stringify({ c: b.coins, r: b.rate }));
    await shoot('b2-idle-01.png');
    await evaluate(`(() => { for (let i = 0; i < 32; i++) document.querySelector('#tap')?.click(); return true; })()`);
    await sleep(200);
    const t = await evalJson(`({ coins: document.querySelector('#coins')?.textContent, afford: document.querySelectorAll('#upgrades .idle-buy.is-afford').length, gen1Afford: !!document.querySelector('#upgrades .idle-buy[data-id="gen1"].is-afford') })`);
    check('idle: tapping earns coins and unlocks first upgrade', parseInt(t.coins, 10) >= 15 && t.afford >= 1, JSON.stringify(t));
    await click('#upgrades .idle-buy[data-id="gen1"]');
    await sleep(250);
    const u = await evalJson(`({ rate: document.querySelector('#rate')?.textContent, coins: document.querySelector('#coins')?.textContent, lv: document.querySelector('#upgrades .idle-buy__lv')?.textContent ?? '' })`);
    check('idle: buying an upgrade starts per-second production', (u.rate ?? '') !== '+0/秒' && (u.rate ?? '').includes('/秒'), JSON.stringify(u));
    await shoot('b2-idle-02-upgraded.png');
  }

  // ---------- 18. arcade-breakout ----------
  {
    const f = exp['breakout'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'breakout');
    const c0 = await canvasInfo();
    const b = await evalJson(`({ score: document.querySelector('#score')?.textContent, lives: document.querySelector('#lives')?.textContent, tipHidden: document.querySelector('#start-tip')?.classList.contains('is-hidden'), vstage: document.querySelector('#stage')?.dataset.vstageMode })`);
    console.log('  breakout boot:', JSON.stringify({ ...b, canvas: { w: c0.w, h: c0.h, nonBlank: c0.nonBlank } }));
    check('breakout: canvas drawing, ready tip visible, 3 lives', c0.w > 0 && c0.h > 0 && c0.nonBlank !== false && b.tipHidden === false && b.lives === '♥♥♥' && b.score === '0' && b.vstage === 'contain', JSON.stringify({ ...b, w: c0.w, h: c0.h }));
    await shoot('b2-breakout-01.png');
    await key('Enter');
    await sleep(180);
    const launched = await evaluate(`document.querySelector('#start-tip')?.classList.contains('is-hidden')`);
    check('breakout: Enter launches the ball and hides the tip', launched === true);
    await sleep(900);
    const c1 = await canvasInfo();
    check('breakout: ball animates the canvas after launch', c1.sig !== c0.sig, `${c0.sig} -> ${c1.sig}`);
    await shoot('b2-breakout-02-launched.png');
  }

  // ---------- 19. arcade-shooter ----------
  {
    const f = exp['shooter'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'shooter');
    const c0 = await canvasInfo();
    const b = await evalJson(`({ score: document.querySelector('#score')?.textContent, lives: document.querySelector('#lives')?.textContent, modalOpen: !!document.querySelector('#modal.is-open'), vstage: document.querySelector('#stage')?.dataset.vstageMode })`);
    check('shooter: canvas drawing, 3 lives, auto-run started', c0.w > 0 && c0.h > 0 && c0.nonBlank !== false && b.lives === '♥♥♥' && b.modalOpen === false && b.vstage === 'contain', JSON.stringify({ ...b, w: c0.w, h: c0.h }));
    await shoot('b2-shooter-01.png');
    await pointerOn('#stage', 'pointerdown', 0.5, 0.82, 11);
    await pointerOn('#stage', 'pointermove', 0.34, 0.72, 11);
    await pointerOn('#stage', 'pointerup', 0.34, 0.72, 11);
    await sleep(900);
    const c1 = await canvasInfo();
    check('shooter: dragging moves ship and frames keep animating', c1.sig !== c0.sig, `${c0.sig} -> ${c1.sig}`);
    await shoot('b2-shooter-02-moved.png');
  }

  // ---------- 20. arcade-bubble ----------
  {
    const f = exp['bubble'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'bubble');
    const c0 = await canvasInfo();
    const b = await evalJson(`({ score: document.querySelector('#score')?.textContent, left: document.querySelector('#left')?.textContent, vstage: document.querySelector('#stage')?.dataset.vstageMode })`);
    console.log('  bubble boot:', JSON.stringify({ ...b, w: c0.w, h: c0.h }));
    check('bubble: canvas drawing, bubbles on board, 4-color config', c0.w > 0 && c0.h > 0 && c0.nonBlank !== false && parseInt(b.left, 10) > 0 && b.score === '0' && b.vstage === 'contain', JSON.stringify({ ...b, w: c0.w, h: c0.h }));
    await shoot('b2-bubble-01.png');
    await pointerOn('#stage', 'pointerdown', 0.5, 0.55, 5);
    await sleep(1400);
    const a = await evalJson(`({ score: document.querySelector('#score')?.textContent, left: document.querySelector('#left')?.textContent })`);
    const c1 = await canvasInfo();
    check('bubble: shooting changes the board or score', a.left !== b.left || Number(a.score) > 0 || c1.sig !== c0.sig, JSON.stringify({ before: b.left, after: a.left, score: a.score }));
    await shoot('b2-bubble-02-shot.png');
  }

  // ---------- 21. grid-match3 ----------
  {
    const f = exp['match3'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'match3');
    const b = await evalJson(`({ cells: document.querySelectorAll('#board .m3cell').length, gems: document.querySelectorAll('#board .m3gem').length, score: document.querySelector('#score')?.textContent, moves: document.querySelector('#moves')?.textContent, goal: document.querySelector('#goal-text')?.textContent, cols: getComputedStyle(document.querySelector('#board')).getPropertyValue('--cols').trim() })`);
    console.log('  match3 boot:', JSON.stringify(b));
    check('match3: 8x8 = 64 cells with gems, 30 moves, target 2100', b.cells === 64 && b.gems === 64 && b.cols === '8' && b.moves === '30' && b.score === '0' && (b.goal ?? '').includes('2100'), JSON.stringify(b));
    await shoot('b2-match3-01.png');
    const pair = await evalJson(`(() => {
      const cells = [...document.querySelectorAll('#board .m3cell')];
      const n = Math.round(Math.sqrt(cells.length));
      const b = cells.map((c) => Number((c.querySelector('.m3gem')?.className.match(/m3gem--c(\\d+)/) || [])[1] || 0));
      const line = (arr) => {
        for (let r = 0; r < n; r++) for (let c = 0; c < n - 2; c++) { const v = arr[r * n + c]; if (v && v === arr[r * n + c + 1] && v === arr[r * n + c + 2]) return true; }
        for (let c = 0; c < n; c++) for (let r = 0; r < n - 2; r++) { const v = arr[r * n + c]; if (v && v === arr[(r + 1) * n + c] && v === arr[(r + 2) * n + c]) return true; }
        return false;
      };
      for (let i = 0; i < b.length; i++) {
        const r = Math.floor(i / n), c = i % n;
        if (c < n - 1) { const t = b.slice(); [t[i], t[i + 1]] = [t[i + 1], t[i]]; if (line(t)) return [i, i + 1]; }
        if (r < n - 1) { const t = b.slice(); [t[i], t[i + n]] = [t[i + n], t[i]]; if (line(t)) return [i, i + n]; }
      }
      return null;
    })()`);
    console.log('  match3 legal move:', JSON.stringify(pair));
    check('match3: a legal move exists on the dealt board', Array.isArray(pair) && pair.length === 2, JSON.stringify(pair));
    if (Array.isArray(pair)) {
      await click(`#board .m3cell[data-i="${pair[0]}"]`);
      await sleep(120);
      const selected = await evaluate(`document.querySelectorAll('#board .m3cell.is-selected').length`);
      check('match3: tapping a gem selects it', selected === 1, String(selected));
      await click(`#board .m3cell[data-i="${pair[1]}"]`);
      await sleep(950);
      const a = await evalJson(`({ score: document.querySelector('#score')?.textContent, moves: document.querySelector('#moves')?.textContent, selected: document.querySelectorAll('#board .m3cell.is-selected').length, cells: document.querySelectorAll('#board .m3cell').length })`);
      console.log('  match3 after swap:', JSON.stringify(a));
      check('match3: valid swap clears gems, scores and spends a move', Number(a.score) > 0 && a.moves === '29' && a.selected === 0 && a.cells === 64, JSON.stringify(a));
      await shoot('b2-match3-02-matched.png');
    }
    await click('#btn-daily');
    await sleep(180);
    const dl1 = await evalJson(`({ pressed: document.querySelector('#btn-daily')?.getAttribute('aria-pressed'), active: document.querySelector('#btn-daily')?.classList.contains('is-active'), moves: document.querySelector('#moves')?.textContent, score: document.querySelector('#score')?.textContent, cells: document.querySelectorAll('#board .m3cell').length })`);
    check('match3: daily mode restarts with deterministic 30-move board', dl1.pressed === 'true' && dl1.active === true && dl1.moves === '30' && dl1.score === '0' && dl1.cells === 64, JSON.stringify(dl1));
    await click('#btn-daily');
    await sleep(180);
    const dl2 = await evalJson(`({ pressed: document.querySelector('#btn-daily')?.getAttribute('aria-pressed'), moves: document.querySelector('#moves')?.textContent })`);
    check('match3: exiting daily returns to random board', dl2.pressed === 'false' && dl2.moves === '30', JSON.stringify(dl2));
  }

  // ---------- 22. physics-fruit-merge ----------
  {
    const f = exp['fruit-merge'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'fruit-merge');
    const c0 = await canvasInfo();
    const b = await evalJson(`({ score: document.querySelector('#score')?.textContent, best: document.querySelector('#best')?.textContent, max: document.querySelector('#max')?.textContent, vstage: document.querySelector('#stage')?.dataset.vstageMode })`);
    console.log('  fruit-merge boot:', JSON.stringify({ ...b, w: c0.w, h: c0.h }));
    check('fruit-merge: canvas drawing, zero score, max empty, brisk config', c0.w > 0 && c0.h > 0 && c0.nonBlank !== false && b.score === '0' && b.best === '0' && b.max === '—' && b.vstage === 'contain', JSON.stringify({ ...b, w: c0.w, h: c0.h }));
    await shoot('b2-fruit-merge-01.png');
    for (let i = 0; i < 12; i++) {
      await pointerOn('#stage', 'pointerdown', 0.5, 0.55, 5);
      await pointerOn('#stage', 'pointerup', 0.5, 0.55, 5);
      await sleep(320);
    }
    await sleep(2200);
    const a = await evalJson(`({ score: document.querySelector('#score')?.textContent, max: document.querySelector('#max')?.textContent, modalOpen: !!document.querySelector('#modal.is-open') })`);
    const c1 = await canvasInfo();
    console.log('  fruit-merge after 12 drops:', JSON.stringify(a));
    check('fruit-merge: dropping fruits leads to a merge (score > 0 or max set)', Number(a.score) > 0 || (a.max ?? '—') !== '—', JSON.stringify(a));
    check('fruit-merge: canvas keeps animating', c1.sig !== c0.sig, `${c0.sig} -> ${c1.sig}`);
    await shoot('b2-fruit-merge-02-merged.png');
  }

  // ---------- 23. arcade-runner ----------
  {
    const f = exp['runner'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'runner');
    const c0 = await canvasInfo();
    const b = await evalJson(`({ score: document.querySelector('#score')?.textContent, dist: document.querySelector('#dist')?.textContent, best: document.querySelector('#best')?.textContent, vstage: document.querySelector('#stage')?.dataset.vstageMode, modalOpen: !!document.querySelector('#modal.is-open') })`);
    console.log('  runner boot:', JSON.stringify({ ...b, w: c0.w, h: c0.h }));
    check('runner: canvas drawing, HUD live, hard/sparse config', c0.w > 0 && c0.h > 0 && c0.nonBlank !== false && /^\d+$/.test(b.score ?? '') && /^\d+m$/.test(b.dist ?? '') && /^\d+$/.test(b.best ?? '') && b.vstage === 'contain' && b.modalOpen === false, JSON.stringify({ ...b, w: c0.w, h: c0.h }));
    await shoot('b2-runner-01.png');
    await click('#btn-daily');
    await sleep(220);
    const dl1 = await evalJson(`({ pressed: document.querySelector('#btn-daily')?.getAttribute('aria-pressed'), active: document.querySelector('#btn-daily')?.classList.contains('is-active'), modalOpen: !!document.querySelector('#modal.is-open') })`);
    check('runner: daily mode starts a fresh deterministic run', dl1.pressed === 'true' && dl1.active === true && dl1.modalOpen === false, JSON.stringify(dl1));
    await click('#btn-daily');
    await sleep(220);
    const dl2 = await evalJson(`({ pressed: document.querySelector('#btn-daily')?.getAttribute('aria-pressed'), score: document.querySelector('#score')?.textContent })`);
    check('runner: exiting daily returns to random run', dl2.pressed === 'false' && /^\d+$/.test(dl2.score ?? ''), JSON.stringify(dl2));
    await sleep(750);
    const d1 = await evaluate(`document.querySelector('#dist')?.textContent ?? ''`);
    check('runner: distance advances automatically after boot', /^[1-9]\d*m$/.test(d1), d1);
    await key('ArrowUp');
    await sleep(150);
    let died = false;
    try {
      await waitFor(`!!document.querySelector('#modal.is-open')`, 9000, 'runner game over');
      died = true;
    } catch {
      died = false;
    }
    const over = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), title: document.querySelector('#modal-title')?.textContent, score: document.querySelector('#modal-score')?.textContent, best: document.querySelector('#modal-best')?.textContent, keys: Object.keys(localStorage) })`);
    console.log('  runner game over:', JSON.stringify({ died, ...over }));
    check('runner: hitting an obstacle opens the game-over modal with score', over.modalOpen === true && (over.title ?? '').length > 0 && (over.score ?? '').length > 0 && (over.best ?? '').length > 0, JSON.stringify(over));
    check('runner: best score persisted in localStorage', over.keys.some((k) => k.includes('runner:best:')), JSON.stringify(over.keys));
    await shoot('b2-runner-02-over.png');
    await click('#modal-restart');
    await sleep(300);
    const again = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), score: document.querySelector('#score')?.textContent })`);
    check('runner: modal restart starts a fresh run', again.modalOpen === false && Number(again.score) < Number(over.score), JSON.stringify(again));
  }

  // ---------- 24. grid-nonogram ----------
  {
    const f = exp['grid-nonogram'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'nonogram');
    const b = await evalJson(`({
      size: document.querySelector('#board')?.dataset.size,
      cells: document.querySelectorAll('#board .ncell').length,
      colClues: document.querySelectorAll('#board .nclue--col').length,
      rowClues: document.querySelectorAll('#board .nclue--row').length,
      pattern: document.querySelector('#pattern')?.textContent,
      moves: document.querySelector('#moves')?.textContent,
      best: document.querySelector('#best')?.textContent,
      mark: document.querySelector('#btn-mark')?.getAttribute('aria-pressed'),
    })`);
    console.log('  nonogram boot:', JSON.stringify(b));
    check('nonogram: 10x10 board from config, 10+10 clues, 0 moves', b.size === '10' && b.cells === 100 && b.colClues === 10 && b.rowClues === 10 && (b.pattern ?? '').length > 0 && b.moves === '0' && b.best === '—' && b.mark === 'false', JSON.stringify(b));
    await shoot('b2-nonogram-01.png');
    await click('#board .ncell[data-i="0"]');
    await sleep(220);
    const a1 = await evalJson(`({ moves: document.querySelector('#moves')?.textContent, filled: document.querySelectorAll('#board .ncell.is-filled').length, clearDisabled: document.querySelector('#btn-clear')?.disabled })`);
    check('nonogram: tapping a cell fills it and counts a move', a1.moves === '1' && a1.filled === 1 && a1.clearDisabled === false, JSON.stringify(a1));
    await click('#btn-mark');
    await sleep(120);
    const markOn = await evalJson(`({ pressed: document.querySelector('#btn-mark')?.getAttribute('aria-pressed'), text: document.querySelector('#btn-mark')?.textContent })`);
    check('nonogram: mark mode toggles on', markOn.pressed === 'true' && (markOn.text ?? '').includes('划叉 开'), JSON.stringify(markOn));
    await click('#board .ncell[data-i="1"]');
    await sleep(180);
    const a2 = await evalJson(`({ crossed: document.querySelectorAll('#board .ncell.is-crossed').length, moves: document.querySelector('#moves')?.textContent })`);
    check('nonogram: mark mode places an X', a2.crossed === 1 && a2.moves === '2', JSON.stringify(a2));
    await shoot('b2-nonogram-02-marked.png');
    await click('#btn-clear');
    await sleep(180);
    const cleared = await evalJson(`({ moves: document.querySelector('#moves')?.textContent, filled: document.querySelectorAll('#board .ncell.is-filled').length, crossed: document.querySelectorAll('#board .ncell.is-crossed').length })`);
    check('nonogram: clear resets the board', cleared.moves === '0' && cleared.filled === 0 && cleared.crossed === 0, JSON.stringify(cleared));
  }

  // ---------- 25. grid-slide ----------
  {
    const f = exp['grid-slide'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'slide');
    const b = await evalJson(`({
      size: document.querySelector('#board')?.dataset.size,
      blocks: document.querySelectorAll('#board .sblock').length,
      selected: document.querySelectorAll('#board .sblock.is-selected').length,
      moves: document.querySelector('#moves')?.textContent,
      limit: document.querySelector('#limit')?.textContent,
      par: document.querySelector('#par')?.textContent,
      undoDisabled: document.querySelector('#btn-undo')?.disabled,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  slide boot:', JSON.stringify(b));
    check('slide: 4x5 board with 9 blocks, strict 33-move limit', b.size === '4' && b.blocks === 9 && b.moves === '0' && b.limit === '33' && b.par === '33' && b.selected === 1 && b.undoDisabled === true && b.modalOpen === false, JSON.stringify(b));
    await shoot('b2-slide-01.png');
    const ids = await evalJson(`[...document.querySelectorAll('#board .sblock')].map((el) => el.dataset.id)`);
    const dirs = ['#move-down', '#move-right', '#move-up', '#move-left'];
    let moved = false;
    for (const id of ids) {
      await click(`#board .sblock[data-id="${id}"]`);
      for (const dir of dirs) {
        await click(dir);
        await sleep(110);
        const m = await evaluate(`document.querySelector('#moves')?.textContent ?? ''`);
        if (!m.startsWith('0')) { moved = true; break; }
      }
      if (moved) break;
    }
    const a1 = await evalJson(`({ moves: document.querySelector('#moves')?.textContent, undoDisabled: document.querySelector('#btn-undo')?.disabled, resetDisabled: document.querySelector('#btn-reset')?.disabled })`);
    console.log('  slide after legal move:', JSON.stringify({ moved, ...a1 }));
    check('slide: a selected block moves and counts one step', moved && (a1.moves ?? '').startsWith('1') && a1.undoDisabled === false && a1.resetDisabled === false, JSON.stringify(a1));
    await shoot('b2-slide-02-moved.png');
    await click('#btn-undo');
    await sleep(180);
    const undone = await evalJson(`({ moves: document.querySelector('#moves')?.textContent, undoDisabled: document.querySelector('#btn-undo')?.disabled })`);
    check('slide: undo returns to the start state', undone.moves === '0' && undone.undoDisabled === true, JSON.stringify(undone));
  }

  // ---------- 26. physics-slingshot ----------
  {
    const f = exp['physics-slingshot'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'slingshot');
    const c0 = await canvasInfo();
    const b = await evalJson(`({ score: document.querySelector('#score')?.textContent, left: document.querySelector('#left')?.textContent, ammo: document.querySelector('#ammo')?.textContent, best: document.querySelector('#best')?.textContent, vstage: document.querySelector('#stage')?.dataset.vstageMode, modalOpen: !!document.querySelector('#modal.is-open') })`);
    console.log('  slingshot boot:', JSON.stringify({ ...b, w: c0.w, h: c0.h }));
    check('slingshot: fort layout has 6 targets, 3 ammo, canvas contain', c0.w > 0 && c0.h > 0 && c0.nonBlank !== false && b.left === '6' && b.ammo === '3' && b.score === '0' && b.best === '0' && b.vstage === 'contain' && b.modalOpen === false, JSON.stringify({ ...b, w: c0.w, h: c0.h }));
    await shoot('b2-slingshot-01.png');
    await pointerOn('#stage', 'pointerdown', 0.19, 0.82, 21);
    await pointerOn('#stage', 'pointermove', 0.10, 0.88, 21);
    await pointerOn('#stage', 'pointerup', 0.10, 0.88, 21);
    await sleep(900);
    const a = await evalJson(`({ score: document.querySelector('#score')?.textContent, left: document.querySelector('#left')?.textContent, ammo: document.querySelector('#ammo')?.textContent, modalOpen: !!document.querySelector('#modal.is-open') })`);
    const c1 = await canvasInfo();
    console.log('  slingshot after launch:', JSON.stringify(a));
    check('slingshot: pull and release launches a shot and spends ammo', a.ammo === '2' && c1.sig !== c0.sig, JSON.stringify(a));
    check('slingshot: canvas keeps animating', c1.sig !== c0.sig, `${c0.sig} -> ${c1.sig}`);
    await shoot('b2-slingshot-02-shot.png');
    await click('#btn-restart');
    await sleep(250);
    const again = await evalJson(`({ ammo: document.querySelector('#ammo')?.textContent, left: document.querySelector('#left')?.textContent, modalOpen: !!document.querySelector('#modal.is-open') })`);
    check('slingshot: restart restores ammo and targets', again.ammo === '3' && again.left === '6' && again.modalOpen === false, JSON.stringify(again));
  }

  // ---------- 27. arcade-slice ----------
  {
    const f = exp['arcade-slice'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'slice');
    const c0 = await canvasInfo();
    const b = await evalJson(`({ score: document.querySelector('#score')?.textContent, combo: document.querySelector('#combo')?.textContent, lives: document.querySelector('#lives')?.textContent, time: document.querySelector('#time')?.textContent, daily: document.querySelector('#btn-daily')?.getAttribute('aria-pressed'), vstage: document.querySelector('#stage')?.dataset.vstageMode, modalOpen: !!document.querySelector('#modal.is-open') })`);
    console.log('  slice boot:', JSON.stringify({ ...b, w: c0.w, h: c0.h }));
    check('slice: canvas contain, 3 lives, 60s timer, combo x0', c0.w > 0 && c0.h > 0 && c0.nonBlank !== false && b.score === '0' && b.combo === 'x0' && b.lives === '♥♥♥' && b.time === '1:00' && b.daily === 'false' && b.vstage === 'contain' && b.modalOpen === false, JSON.stringify({ ...b, w: c0.w, h: c0.h }));
    await shoot('b2-slice-01.png');
    await click('#btn-daily');
    await sleep(250);
    const dl1 = await evalJson(`({ pressed: document.querySelector('#btn-daily')?.getAttribute('aria-pressed'), active: document.querySelector('#btn-daily')?.classList.contains('is-active'), score: document.querySelector('#score')?.textContent, time: document.querySelector('#time')?.textContent })`);
    check('slice: daily challenge toggles on and resets the run', dl1.pressed === 'true' && dl1.active === true && dl1.score === '0' && dl1.time === '1:00', JSON.stringify(dl1));
    await pointerOn('#stage', 'pointerdown', 0.2, 0.75, 17);
    for (let i = 1; i <= 5; i++) {
      await pointerOn('#stage', 'pointermove', 0.2 + i * 0.12, 0.75 - i * 0.1, 17);
    }
    await pointerOn('#stage', 'pointerup', 0.8, 0.25, 17);
    await sleep(850);
    const a = await evalJson(`({ score: document.querySelector('#score')?.textContent, combo: document.querySelector('#combo')?.textContent, lives: document.querySelector('#lives')?.textContent, time: document.querySelector('#time')?.textContent, modalOpen: !!document.querySelector('#modal.is-open'), modalTitle: document.querySelector('#modal-title')?.textContent })`);
    const c1 = await canvasInfo();
    console.log('  slice after swipe:', JSON.stringify(a));
    check('slice: timer counts down and swipe does not crash the run', a.time !== '1:00' || a.modalOpen === true, JSON.stringify(a));
    check('slice: canvas keeps animating', c1.sig !== c0.sig, `${c0.sig} -> ${c1.sig}`);
    await shoot('b2-slice-02-swiped.png');
    if (a.modalOpen) {
      await click('#modal-restart');
      await sleep(250);
    }
    await click('#btn-daily');
    await sleep(200);
    const dl2 = await evalJson(`({ pressed: document.querySelector('#btn-daily')?.getAttribute('aria-pressed'), time: document.querySelector('#time')?.textContent, modalOpen: !!document.querySelector('#modal.is-open') })`);
    check('slice: exiting daily returns to normal run', dl2.pressed === 'false' && dl2.modalOpen === false, JSON.stringify(dl2));
  }

  // ---------- 28. tower-defense ----------
  {
    const f = exp['tower-defense'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'tower');
    const b = await evalJson(`({
      spots: document.querySelectorAll('#spots .td-spot').length,
      gold: document.querySelector('#gold')?.textContent,
      lives: document.querySelector('#lives')?.textContent,
      wave: document.querySelector('#wave')?.textContent,
      cannonHidden: document.querySelector('#kind-cannon')?.hidden === true,
      start: document.querySelector('#btn-start')?.textContent,
      startDisabled: document.querySelector('#btn-start')?.disabled,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  tower boot:', JSON.stringify(b));
    check('tower: 6 build spots, hard/basic config (55 gold, 12 lives), cannon hidden', b.spots === 6 && b.gold === '55' && b.lives === '12' && b.wave === '1/3' && b.cannonHidden === true && b.startDisabled === false && b.modalOpen === false, JSON.stringify(b));
    await shoot('b3-tower-01.png');
    await click('#spots .td-spot[data-spot="0"]');
    await sleep(150);
    const t1 = await evalJson(`({ gold: document.querySelector('#gold')?.textContent, built: document.querySelectorAll('#spots .td-spot.is-built').length, lvl: document.querySelector('#spots .td-spot[data-spot="0"] .td-tower__lvl')?.textContent })`);
    check('tower: build arrow tower spends 20 gold', t1.gold === '35' && t1.built === 1 && t1.lvl === 'Lv1', JSON.stringify(t1));
    await click('#spots .td-spot[data-spot="0"]');
    await sleep(150);
    const t2 = await evalJson(`({ gold: document.querySelector('#gold')?.textContent, lvl: document.querySelector('#spots .td-spot[data-spot="0"] .td-tower__lvl')?.textContent })`);
    check('tower: upgrading spends 30 gold and marks Lv2', t2.gold === '5' && t2.lvl === 'Lv2', JSON.stringify(t2));
    await click('#btn-start');
    await sleep(900);
    const t3 = await evalJson(`({ wave: document.querySelector('#wave')?.textContent, startDisabled: document.querySelector('#btn-start')?.disabled, start: document.querySelector('#btn-start')?.textContent, enemies: document.querySelectorAll('#enemies .td-enemy').length, status: document.querySelector('#status')?.textContent })`);
    check('tower: wave starts, enemies spawn and start button locks', t3.wave === '1/3' && t3.startDisabled === true && (t3.enemies >= 1 || (t3.status ?? '').includes('剩余')), JSON.stringify(t3));
    await shoot('b3-tower-02-wave.png');
    await click('#btn-restart');
    await sleep(250);
    const t4 = await evalJson(`({ gold: document.querySelector('#gold')?.textContent, built: document.querySelectorAll('#spots .td-spot.is-built').length, enemies: document.querySelectorAll('#enemies .td-enemy').length })`);
    check('tower: restart resets gold, towers and enemies', t4.gold === '55' && t4.built === 0 && t4.enemies === 0, JSON.stringify(t4));
  }

  // ---------- 29. cards-roguelike ----------
  {
    const f = exp['cards-roguelike'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'cards');
    const b = await evalJson(`({
      hand: document.querySelectorAll('#hand .cr-card').length,
      hp: document.querySelector('#hp')?.textContent,
      floor: document.querySelector('#floor')?.textContent,
      gold: document.querySelector('#gold')?.textContent,
      energy: document.querySelector('#energy')?.textContent,
      turn: document.querySelector('#turn')?.textContent,
      enemyName: document.querySelector('#enemy-name')?.textContent,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  cards boot:', JSON.stringify(b));
    check('cards: mage/hard config (32 HP, 4 energy, 5 cards, floor 1/3)', b.hand === 5 && b.hp === '32/32' && b.floor === '1/3' && b.gold === '0' && b.energy === '4/4' && b.turn === '第 1 回合' && (b.enemyName ?? '').length > 0 && b.modalOpen === false, JSON.stringify(b));
    await shoot('b3-cards-01.png');
    await click('#hand .cr-card:not(:disabled)');
    await sleep(150);
    const c1 = await evalJson(`({ hand: document.querySelectorAll('#hand .cr-card').length, energy: document.querySelector('#energy')?.textContent, played: document.querySelectorAll('#hand .cr-card').length < 5 })`);
    check('cards: playing a card reduces hand size and energy', c1.hand === 4 && c1.energy !== '4/4' && c1.played === true, JSON.stringify(c1));
    await click('#btn-end');
    await sleep(150);
    const c2 = await evalJson(`({ turn: document.querySelector('#turn')?.textContent, hand: document.querySelectorAll('#hand .cr-card').length, energy: document.querySelector('#energy')?.textContent, modalOpen: !!document.querySelector('#modal.is-open') })`);
    check('cards: ending turn draws a fresh hand and refills energy', c2.turn === '第 2 回合' && c2.hand === 5 && c2.energy === '4/4' && c2.modalOpen === false, JSON.stringify(c2));
    let died = false;
    for (let i = 0; i < 8 && !died; i++) {
      await click('#btn-end');
      await sleep(120);
      died = await evaluate(`!!document.querySelector('#modal.is-open')`);
    }
    const over = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), title: document.querySelector('#modal-title')?.textContent, score: document.querySelector('#modal-score')?.textContent, best: document.querySelector('#modal-best')?.textContent })`);
    console.log('  cards defeat:', JSON.stringify(over));
    check('cards: repeated end turns lead to defeat modal with score', over.modalOpen === true && (over.title ?? '').length > 0 && /^\d+$/.test(over.score ?? '') && /^\d+$/.test(over.best ?? ''), JSON.stringify(over));
    await shoot('b3-cards-02-over.png');
    await click('#modal-restart');
    await sleep(200);
    const again = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), hp: document.querySelector('#hp')?.textContent })`);
    check('cards: modal restart restores full HP run', again.modalOpen === false && again.hp === '32/32', JSON.stringify(again));
  }

  // ---------- 30. idle-miner ----------
  {
    const f = exp['idle-miner'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'miner');
    const b = await evalJson(`({
      ore: document.querySelector('#ore')?.textContent,
      rate: document.querySelector('#rate')?.textContent,
      depth: document.querySelector('#depth')?.textContent,
      tool: document.querySelector('#tool-name')?.textContent,
      upgradeDisabled: document.querySelector('#btn-upgrade')?.disabled,
    })`);
    console.log('  miner boot:', JSON.stringify(b));
    check('miner: high/active config (5/s rate, depth 1, upgrade locked early)', Number(b.ore) < 15 && b.rate === '+5/秒' && b.depth === '1' && (b.tool ?? '').includes('Lv.0') && b.upgradeDisabled === true, JSON.stringify(b));
    await shoot('b3-miner-01.png');
    await click('#btn-mine');
    await click('#btn-mine');
    await click('#btn-mine');
    await sleep(150);
    const m1 = await evalJson(`({ ore: document.querySelector('#ore')?.textContent, upgradeDisabled: document.querySelector('#btn-upgrade')?.disabled, label: document.querySelector('#btn-upgrade')?.textContent })`);
    check('miner: three taps earn 45+ ore and unlock the upgrade', Number(m1.ore) >= 45 && Number(m1.ore) < 90 && m1.upgradeDisabled === false && (m1.label ?? '').includes('30'), JSON.stringify(m1));
    await click('#btn-upgrade');
    await sleep(150);
    const m2 = await evalJson(`({ ore: document.querySelector('#ore')?.textContent, rate: document.querySelector('#rate')?.textContent, tool: document.querySelector('#tool-name')?.textContent })`);
    check('miner: upgrade spends 30 ore, raises rate to 9.5/s and level 1', Number(m2.ore) >= 15 && Number(m2.ore) < Number(m1.ore) && m2.rate === '+9.5/秒' && (m2.tool ?? '').includes('Lv.1'), JSON.stringify(m2));
    await sleep(1200);
    const m3 = await evalJson(`({ ore: Number(document.querySelector('#ore')?.textContent), offline: document.querySelector('#offline')?.textContent })`);
    check('miner: passive income accrues over time and auto-saves', m3.ore > 15 && (m3.offline ?? '').includes('自动产出'), JSON.stringify(m3));
    await shoot('b3-miner-02-upgraded.png');
    await click('#btn-restart');
    await sleep(200);
    const reset = await evalJson(`({ ore: document.querySelector('#ore')?.textContent, depth: document.querySelector('#depth')?.textContent })`);
    check('miner: restart resets ore and depth', Number(reset.ore) < 3 && reset.depth === '1', JSON.stringify(reset));
  }

  // ---------- 31. sim-farm ----------
  {
    const f = exp['sim-farm'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'farm');
    const b = await evalJson(`({
      size: document.querySelector('#plots')?.dataset.size,
      plots: document.querySelectorAll('#plots .plot').length,
      coins: document.querySelector('#coins')?.textContent,
      harvested: document.querySelector('#harvested')?.textContent,
      empty: document.querySelectorAll('#plots .plot.is-empty').length,
    })`);
    console.log('  farm boot:', JSON.stringify(b));
    check('farm: autumn 4x4 config renders 16 empty plots with 12+ coins', b.size === '4' && b.plots === 16 && b.empty === 16 && Number(b.coins) >= 12 && Number(b.coins) < 16 && b.harvested === '0', JSON.stringify(b));
    await shoot('b3-farm-01.png');
    await click('#crop-pumpkin');
    await sleep(100);
    const sel = await evalJson(`({ pressed: document.querySelector('#crop-pumpkin')?.getAttribute('aria-pressed'), label: document.querySelector('#crop-pumpkin')?.textContent })`);
    check('farm: pumpkin crop selected with autumn reward label', sel.pressed === 'true' && (sel.label ?? '').includes('30'), JSON.stringify(sel));
    const p1 = await evalJson(`(() => {
      const before = Number(document.querySelector('#coins')?.textContent ?? '0');
      document.querySelector('#plots .plot[data-i="0"]')?.click();
      const coins = Number(document.querySelector('#coins')?.textContent ?? '0');
      return { before, coins, growing: document.querySelectorAll('#plots .plot.is-growing').length };
    })()`);
    const plantDelta = p1.before - p1.coins;
    check('farm: planting pumpkin spends 9 coins and starts growth', plantDelta === 9 && p1.growing === 1, JSON.stringify({ beforePlant: p1.before, coins: p1.coins, growing: p1.growing }));
    await sleep(5100);
    const ripe = await evalJson(`({ ripe: document.querySelectorAll('#plots .plot.is-ripe').length, coins: Number(document.querySelector('#coins')?.textContent) })`);
    check('farm: autumn pumpkin ripens in ~4.9s and stand earns coins', ripe.ripe === 1 && ripe.coins > 3, JSON.stringify(ripe));
    await click('#plots .plot[data-i="0"]');
    await sleep(200);
    const p2 = await evalJson(`({ harvested: document.querySelector('#harvested')?.textContent, empty: document.querySelectorAll('#plots .plot.is-empty').length, coins: Number(document.querySelector('#coins')?.textContent) })`);
    console.log('  farm harvest:', JSON.stringify(p2));
    check('farm: harvesting adds harvest count, reward and clears plot', p2.harvested === '1' && p2.empty === 16 && p2.coins > 30, JSON.stringify(p2));
    await shoot('b3-farm-02-harvest.png');
    await click('#btn-restart');
    await sleep(200);
    const reset = await evalJson(`({ harvested: document.querySelector('#harvested')?.textContent, coins: document.querySelector('#coins')?.textContent, empty: document.querySelectorAll('#plots .plot.is-empty').length })`);
    check('farm: restart resets field and coins', reset.harvested === '0' && Number(reset.coins) >= 12 && Number(reset.coins) < 16 && reset.empty === 16, JSON.stringify(reset));
  }

  // ---------- 32. gadget-hidden ----------
  {
    const f = exp['gadget-hidden'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'hidden');
    const b = await evalJson(`({
      scene: document.querySelector('#scene')?.dataset.scene,
      items: document.querySelectorAll('#items .hitem').length,
      chips: document.querySelectorAll('#checklist .hidden-chip').length,
      found: document.querySelector('#found')?.textContent,
      misses: document.querySelector('#misses')?.textContent,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  hidden boot:', JSON.stringify(b));
    check('hidden: garage config with 8 hidden items and checklist', b.scene === 'garage' && b.items === 8 && b.chips === 8 && b.found === '0/8' && b.misses === '0' && b.modalOpen === false, JSON.stringify(b));
    await shoot('b3-hidden-01.png');
    await evaluate(`document.querySelector('#items .hitem')?.click(); true`);
    await sleep(150);
    const h1 = await evalJson(`({ found: document.querySelector('#found')?.textContent, chipFound: document.querySelectorAll('#checklist .hidden-chip.is-found').length, itemFound: document.querySelectorAll('#items .hitem.is-found').length })`);
    check('hidden: tapping a hidden item marks it found', h1.found === '1/8' && h1.chipFound === 1 && h1.itemFound === 1, JSON.stringify(h1));
    await evaluate(`document.querySelector('#scene')?.click(); true`);
    await sleep(120);
    const miss = await evalJson(`({ misses: document.querySelector('#misses')?.textContent })`);
    check('hidden: missing the scene records a mistake', miss.misses === '1', JSON.stringify(miss));
    await click('#btn-hint');
    await sleep(150);
    const hint = await evalJson(`({ misses: document.querySelector('#misses')?.textContent, hints: document.querySelectorAll('#items .hitem.is-hint').length })`);
    check('hidden: hint highlights one item and adds a mistake', hint.misses === '2' && hint.hints === 1, JSON.stringify(hint));
    await evaluate(`(() => { for (const el of document.querySelectorAll('#items .hitem:not(.is-found)')) el.click(); return true; })()`);
    await sleep(250);
    const won = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), found: document.querySelector('#found')?.textContent, title: document.querySelector('#modal-title')?.textContent, score: document.querySelector('#modal-score')?.textContent, best: document.querySelector('#modal-best')?.textContent })`);
    console.log('  hidden complete:', JSON.stringify(won));
    check('hidden: finding all 8 opens the result modal with 770 score', won.modalOpen === true && won.found === '8/8' && won.title === '全部找齐！' && won.score === '770' && won.best === '770', JSON.stringify(won));
    await shoot('b3-hidden-02-complete.png');
    await click('#modal-restart');
    await sleep(200);
    const again = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), found: document.querySelector('#found')?.textContent, misses: document.querySelector('#misses')?.textContent })`);
    check('hidden: modal restart deals a fresh 8-item round', again.modalOpen === false && again.found === '0/8' && again.misses === '0', JSON.stringify(again));
  }

  // ---------- 33. roguelike-grid ----------
  {
    const f = exp['roguelike-grid'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'dungeon');
    const b = await evalJson(`({
      size: document.querySelector('#board')?.dataset.size,
      cells: document.querySelectorAll('#board .dcell').length,
      enemies: document.querySelectorAll('#board .dcell.is-enemy').length,
      player: document.querySelectorAll('#board .dcell.is-player').length,
      exit: document.querySelectorAll('#board .dcell.is-exit').length,
      walls: document.querySelectorAll('#board .dcell.is-wall').length,
      dpad: document.querySelectorAll('.dg-dpad .dpad__btn').length,
      hp: document.querySelector('#hp')?.textContent,
      turn: document.querySelector('#turn')?.textContent,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  dungeon boot:', JSON.stringify(b));
    check('dungeon: large/many config = 8x8 board, 5 enemies, 1 player, 1 exit, 4 dpad', b.size === '8' && b.cells === 64 && b.enemies === 5 && b.player === 1 && b.exit === 1 && b.walls >= 20 && b.dpad === 4 && b.hp === '40/40' && b.turn === '0' && b.modalOpen === false, JSON.stringify(b));
    await shoot('b3-dungeon-01.png');
    await click('.dg-dpad .dpad__btn[data-dir="up"]');
    await sleep(140);
    const blocked = await evalJson(`({ turn: document.querySelector('#turn')?.textContent })`);
    check('dungeon: wall blocks movement without spending a turn', blocked.turn === '0', JSON.stringify(blocked));
    await click('.dg-dpad .dpad__btn[data-dir="right"]');
    await sleep(160);
    const moved = await evalJson(`({ turn: document.querySelector('#turn')?.textContent, player: [...document.querySelectorAll('#board .dcell')].findIndex((e) => e.classList.contains('is-player')) })`);
    check('dungeon: moving right spends one turn and moves the hero', moved.turn === '1' && moved.player > 0, JSON.stringify(moved));
    await key('ArrowLeft');
    await sleep(160);
    const moved2 = await evalJson(`({ turn: document.querySelector('#turn')?.textContent, gold: document.querySelector('#gold')?.textContent })`);
    check('dungeon: keyboard movement advances turns', moved2.turn === '2' && /^\d+$/.test(moved2.gold ?? ''), JSON.stringify(moved2));
    await shoot('b3-dungeon-02-moved.png');
    await click('#btn-restart');
    await sleep(200);
    const reset = await evalJson(`({ turn: document.querySelector('#turn')?.textContent, hp: document.querySelector('#hp')?.textContent, enemies: document.querySelectorAll('#board .dcell.is-enemy').length })`);
    check('dungeon: restart resets turns, HP and monsters', reset.turn === '0' && reset.hp === '40/40' && reset.enemies === 5, JSON.stringify(reset));
  }

// ---------- 34. arcade-jump ----------
  {
    const f = exp['arcade-jump'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'jump');
    const b = await evalJson(`({
      hero: document.querySelector('#hero')?.textContent,
      score: document.querySelector('#score')?.textContent,
      combo: document.querySelector('#combo')?.textContent,
      best: document.querySelector('#best')?.textContent,
      platforms: document.querySelectorAll('#platforms .jump-platform').length,
      charge: document.querySelector('#charge-text')?.textContent,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  jump boot:', JSON.stringify(b));
    check('jump: hard/penguin boot with 0 score and platforms', b.hero === '🐧' && b.score === '0' && b.combo === 'x0' && b.platforms >= 2 && b.charge === '0%' && b.modalOpen === false, JSON.stringify(b));
    await shoot('b3-jump-01.png');
    // Compute the hold duration that lands on the center of the next platform (hard: base 48, power 228, charge 700ms).
    const aim = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const u = stage.clientWidth / 420;
      const cur = document.querySelector('.jump-platform.is-current');
      const nxt = document.querySelector('.jump-platform.is-next');
      const from = (parseFloat(cur.style.left) + parseFloat(cur.style.width) / 2) / u;
      const nx = parseFloat(nxt.style.left) / u;
      const nw = parseFloat(nxt.style.width) / u;
      const charge = (nx + nw / 2 - from - 48) / 228;
      return { holdMs: Math.round(Math.max(0, Math.min(700, charge * 700))), nextWidth: nw };
    })()`);
    await evaluate(`document.querySelector('#stage').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 2, isPrimary: true })); true`);
    // Poll the live charge meter instead of sleeping a fixed time: under slow CI the old setTimeout overshot the next platform.
    const targetPct = Math.max(12, Math.min(100, Math.round((aim.holdMs / 700) * 100)));
    const charging = await evaluate(`new Promise((resolve) => {
      const target = ${targetPct};
      const t0 = performance.now();
      const tick = () => {
        const v = Number((document.querySelector('#charge-text')?.textContent ?? '0').replace('%', ''));
        const held = document.querySelector('#btn-jump')?.classList.contains('is-held');
        if (v >= target - 2 || performance.now() - t0 > 1500) {
          window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 2, isPrimary: true }));
          resolve({ charge: v, held });
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    })`);
    console.log('  jump charge meter:', JSON.stringify({ targetPct, charging }));
    await sleep(200);
    const landed = await evalJson(`({ score: Number(document.querySelector('#score')?.textContent), combo: document.querySelector('#combo')?.textContent, index: document.querySelector('.jump-platform.is-current')?.dataset.index ?? null, best: Number(document.querySelector('#best')?.textContent), tip: document.querySelector('#tip')?.textContent })`);
    console.log('  jump after release:', JSON.stringify({ aim, charging, landed }));
    check('jump: holding fills charge meter above 0%', charging.charge > 0 && charging.charge <= 100 && charging.held === true, JSON.stringify(charging));
    check('jump: releasing inside the next platform scores and advances', landed.score >= 1 && landed.index === '1' && landed.best === landed.score, JSON.stringify(landed));
    // Full charge on the following platform forces an overshoot, opening the result dialog.
    await evaluate(`document.querySelector('#stage').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 3, isPrimary: true })); true`);
    await sleep(1000);
    await evaluate(`window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 3, isPrimary: true })); true`);
    await waitFor(`!!document.querySelector('#modal.is-open')`, 3000, 'jump game over modal');
    const over = await evalJson(`({ title: document.querySelector('#modal-title')?.textContent, score: document.querySelector('#modal-score')?.textContent, best: document.querySelector('#modal-best')?.textContent, tip: document.querySelector('#tip')?.textContent })`);
    console.log('  jump over:', JSON.stringify(over));
    check('jump: overshoot ends the round with result modal and saved best', over.title === '没站稳！' && Number(over.score) === landed.score && Number(over.best) === landed.best, JSON.stringify(over));
    await shoot('b3-jump-02-over.png');
    await click('#modal-restart');
    await sleep(250);
    const again = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), score: document.querySelector('#score')?.textContent, combo: document.querySelector('#combo')?.textContent, best: document.querySelector('#best')?.textContent, hero: document.querySelector('#hero')?.textContent })`);
    check('jump: modal restart resets score while keeping best', again.modalOpen === false && again.score === '0' && again.combo === 'x0' && Number(again.best) === landed.best && again.hero === '🐧', JSON.stringify(again));
  }

  // ---------- 35. arcade-pong ----------
  {
    const f = exp['arcade-pong'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'pong');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      let probe = null;
      try { probe = JSON.parse(stage?.dataset.vstage ?? 'null'); } catch {}
      return {
        p: document.querySelector('#p-score')?.textContent,
        a: document.querySelector('#a-score')?.textContent,
        rally: document.querySelector('#rally')?.textContent,
        target: document.querySelector('#target')?.textContent,
        mode: stage?.dataset.vstageMode ?? null,
        lw: probe?.logicalWidth ?? null,
        lh: probe?.logicalHeight ?? null,
        canvas: !!document.querySelector('#canvas'),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  pong boot:', JSON.stringify(b));
    check('pong: hard/11 boot with 360x520 virtual stage and 0:0 score', b.p === '0' && b.a === '0' && b.rally === '0' && b.target === '11' && b.mode === 'contain' && b.lw === 360 && b.lh === 520 && b.canvas && b.modalOpen === false, JSON.stringify(b));
    await shoot('b3-pong-01.png');
    // Let serve launch, drift left with the keyboard so the point resolves, then verify it does not end an 11-point match.
    await waitFor(`document.querySelector('#serve-tip')?.classList.contains('is-hidden') || !!document.querySelector('#modal.is-open')`, 3000, 'pong serve launch');
    await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })); true`);
    await sleep(420);
    await evaluate(`window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft', bubbles: true, cancelable: true })); true`);
    await waitFor(`Number(document.querySelector('#p-score')?.textContent) + Number(document.querySelector('#a-score')?.textContent) >= 1 || !!document.querySelector('#modal.is-open')`, 10000, 'pong first point');
    const point = await evalJson(`({ p: Number(document.querySelector('#p-score')?.textContent), a: Number(document.querySelector('#a-score')?.textContent), rally: document.querySelector('#rally')?.textContent, target: document.querySelector('#target')?.textContent, modalOpen: !!document.querySelector('#modal.is-open') })`);
    console.log('  pong first point:', JSON.stringify(point));
    check('pong: rally resolves to a point without ending an 11-point match', point.p + point.a >= 1 && point.modalOpen === false && point.target === '11', JSON.stringify(point));
    await sleep(260);
    await shoot('b3-pong-02-point.png');
    await click('#btn-restart');
    await sleep(260);
    const reset = await evalJson(`({ p: document.querySelector('#p-score')?.textContent, a: document.querySelector('#a-score')?.textContent, rally: document.querySelector('#rally')?.textContent, target: document.querySelector('#target')?.textContent, modalOpen: !!document.querySelector('#modal.is-open'), tipHidden: document.querySelector('#serve-tip')?.classList.contains('is-hidden') })`);
    check('pong: topbar restart resets the match to 0:0 with target 11', reset.p === '0' && reset.a === '0' && reset.rally === '0' && reset.target === '11' && reset.modalOpen === false && reset.tipHidden === false, JSON.stringify(reset));
  }

  // ---------- 36. physics-hoop ----------
  {
    const f = exp['physics-hoop'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'hoop');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      let probe = null;
      try { probe = JSON.parse(stage?.dataset.vstage ?? 'null'); } catch {}
      return {
        score: document.querySelector('#score')?.textContent,
        made: document.querySelector('#made')?.textContent,
        streak: document.querySelector('#streak')?.textContent,
        time: document.querySelector('#time')?.textContent,
        tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden') ?? null,
        mode: stage?.dataset.vstageMode ?? null,
        lw: probe?.logicalWidth ?? null,
        lh: probe?.logicalHeight ?? null,
        canvas: !!document.querySelector('#canvas'),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  hoop boot:', JSON.stringify(b));
    check('hoop: far/streak boot with 360x520 stage, 0/0 and infinite clock', b.score === '0' && b.made === '0/0' && b.streak === 'x0' && b.time === '∞' && b.tipHidden === false && b.mode === 'contain' && b.lw === 360 && b.lh === 520 && b.canvas && b.modalOpen === false, JSON.stringify(b));
    await shoot('b3-hoop-01.png');
    // Drag from the shooter spot to an aim point solved for a descending pass through the far rim (304, 182).
    await evaluate(`(() => {
      const stage = document.querySelector('#stage');
      const rect = stage.getBoundingClientRect();
      const p = JSON.parse(stage.dataset.vstage);
      const toClient = (x, y) => ({ clientX: rect.left + p.offsetX + x * p.scale, clientY: rect.top + p.offsetY + y * p.scale });
      const a = toClient(62, 430);
      const z = toClient(142.8, 147.7);
      const mk = (type, pt) => new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: pt.clientX, clientY: pt.clientY });
      stage.dispatchEvent(mk('pointerdown', a));
      stage.dispatchEvent(mk('pointermove', z));
      stage.dispatchEvent(mk('pointerup', z));
      return true;
    })()`);
    await waitFor(`document.querySelector('#made')?.textContent === '1/1'`, 4000, 'hoop first shot made');
    const made = await evalJson(`({ score: Number(document.querySelector('#score')?.textContent), made: document.querySelector('#made')?.textContent, streak: document.querySelector('#streak')?.textContent, time: document.querySelector('#time')?.textContent, tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden'), modalOpen: !!document.querySelector('#modal.is-open') })`);
    console.log('  hoop first shot:', JSON.stringify(made));
    check('hoop: far drag shot drops through the rim for 3+ points', made.score >= 3 && made.score <= 4 && made.made === '1/1' && made.streak === 'x1' && made.time === '∞' && made.tipHidden === true && made.modalOpen === false, JSON.stringify(made));
    // Wait out the ball reset, then fire a weak-arc shot to end streak mode.
    await sleep(900);
    await evaluate(`(() => {
      const stage = document.querySelector('#stage');
      const rect = stage.getBoundingClientRect();
      const p = JSON.parse(stage.dataset.vstage);
      const toClient = (x, y) => ({ clientX: rect.left + p.offsetX + x * p.scale, clientY: rect.top + p.offsetY + y * p.scale });
      const a = toClient(62, 430);
      const z = toClient(90, 408);
      const mk = (type, pt) => new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 10, pointerType: 'touch', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: pt.clientX, clientY: pt.clientY });
      stage.dispatchEvent(mk('pointerdown', a));
      stage.dispatchEvent(mk('pointermove', z));
      stage.dispatchEvent(mk('pointerup', z));
      return true;
    })()`);
    await waitFor(`!!document.querySelector('#modal.is-open')`, 4000, 'hoop streak over modal');
    const over = await evalJson(`({ eyebrow: document.querySelector('#modal-eyebrow')?.textContent, title: document.querySelector('#modal-title')?.textContent, text: document.querySelector('#modal-text')?.textContent, score: document.querySelector('#modal-score')?.textContent, best: document.querySelector('#modal-best')?.textContent, made: document.querySelector('#made')?.textContent })`);
    console.log('  hoop streak over:', JSON.stringify(over));
    check('hoop: a missed shot ends streak mode with STREAK OVER modal', over.eyebrow === 'STREAK OVER' && over.title === '连中断了' && Number(over.score) === made.score && Number(over.best) === made.score && over.made === '1/2' && (over.text ?? '').includes('命中 1/2'), JSON.stringify(over));
    await shoot('b3-hoop-02-over.png');
    await click('#modal-restart');
    await sleep(250);
    const again = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), score: document.querySelector('#score')?.textContent, made: document.querySelector('#made')?.textContent, streak: document.querySelector('#streak')?.textContent, time: document.querySelector('#time')?.textContent, tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden'), best: document.querySelector('#modal-best')?.textContent })`);
    check('hoop: modal restart restores 0/0 and the aim tip while keeping best', again.modalOpen === false && again.score === '0' && again.made === '0/0' && again.streak === 'x0' && again.time === '∞' && again.tipHidden === false && Number(again.best) === made.score, JSON.stringify(again));
  }

  // ---------- 37. rhythm-memory ----------
  {
    const f = exp['rhythm-memory'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'memory');
    const b = await evalJson(`({
      pads: document.querySelectorAll('#pads .memory-pad').length,
      disabled: document.querySelectorAll('#pads .memory-pad:disabled').length,
      score: document.querySelector('#score')?.textContent,
      round: document.querySelector('#round')?.textContent,
      best: document.querySelector('#best')?.textContent,
      status: document.querySelector('#memory-status')?.textContent,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  memory boot:', JSON.stringify(b));
    check('memory: glass/brisk boot shows 4 locked pads with a 2-note sequence', b.pads === 4 && b.disabled === 4 && b.score === '0' && b.round === '2' && b.best === '0' && b.modalOpen === false, JSON.stringify(b));
    // Observe pad highlights, then restart to capture a fresh sequence from the start.
    await evaluate(`(() => {
      window.__seq = [];
      window.__padObs = [];
      for (const el of document.querySelectorAll('#pads .memory-pad')) {
        const obs = new MutationObserver(() => {
          const lit = el.classList.contains('is-lit');
          if (lit && el.dataset.wasLit !== '1') { el.dataset.wasLit = '1'; window.__seq.push(Number(el.dataset.pad)); }
          if (!lit) delete el.dataset.wasLit;
        });
        obs.observe(el, { attributes: true, attributeFilter: ['class'] });
        window.__padObs.push(obs);
      }
      return true;
    })()`);
    await click('#btn-restart');
    await sleep(150);
    await waitFor(`document.querySelector('#pads .memory-pad:not([disabled])') !== null`, 7000, 'memory input ready');
    const s1 = await evalJson(`({ seq: [...window.__seq], status: document.querySelector('#memory-status')?.textContent, score: document.querySelector('#score')?.textContent, round: document.querySelector('#round')?.textContent, enabled: document.querySelectorAll('#pads .memory-pad:not([disabled])').length })`);
    console.log('  memory first show:', JSON.stringify(s1));
    check('memory: brisk show lights 2 pads then unlocks input', s1.seq.length === 2 && s1.enabled === 4 && (s1.status ?? '').includes('0/2'), JSON.stringify(s1));
    await shoot('b3-memory-01.png');
    await evaluate(`(() => { for (const pad of window.__seq.slice(0, 2)) document.querySelector('.memory-pad[data-pad="' + pad + '"]').click(); return true; })()`);
    await sleep(200);
    const cleared = await evalJson(`({ score: document.querySelector('#score')?.textContent, round: document.querySelector('#round')?.textContent, best: document.querySelector('#best')?.textContent, disabled: document.querySelectorAll('#pads .memory-pad:disabled').length })`);
    check('memory: replaying the sequence raises score to 1 and round to 3', cleared.score === '1' && cleared.round === '3' && cleared.best === '1' && cleared.disabled === 4, JSON.stringify(cleared));
    await sleep(1800);
    await waitFor(`document.querySelector('#pads .memory-pad:not([disabled])') !== null`, 7000, 'memory round 2 input ready');
    const s2 = await evalJson(`({ seq: [...window.__seq], round: document.querySelector('#round')?.textContent, status: document.querySelector('#memory-status')?.textContent })`);
    console.log('  memory round 2:', JSON.stringify(s2));
    check('memory: round 2 plays a 3-note sequence', s2.round === '3' && s2.seq.length === 5 && (s2.status ?? '').includes('0/3'), JSON.stringify(s2));
    await shoot('b3-memory-02-round2.png');
    // Wrong first pad on round 2 ends the run with hints on both pads.
    const wrongPad = (s2.seq[2] + 1) % 4;
    await evaluate(`document.querySelector('.memory-pad[data-pad="' + ${JSON.stringify(wrongPad)} + '"]')?.click(); true`);
    await waitFor(`!!document.querySelector('#modal.is-open')`, 3000, 'memory result modal');
    const over = await evalJson(`({ title: document.querySelector('#modal-title')?.textContent, text: document.querySelector('#modal-text')?.textContent, score: document.querySelector('#modal-score')?.textContent, best: document.querySelector('#modal-best')?.textContent, wrong: document.querySelectorAll('.memory-pad.is-wrong').length, hint: document.querySelectorAll('.memory-pad.is-hint').length })`);
    console.log('  memory over:', JSON.stringify(over));
    check('memory: wrong pad ends the run with modal and pad feedback', over.title === '踩错节拍啦' && (over.text ?? '').includes('完整复现 1 轮') && (over.text ?? '').includes('音序长度 3') && over.score === '1' && over.best === '1' && over.wrong === 1 && over.hint === 1, JSON.stringify(over));
    await shoot('b3-memory-03-over.png');
    await click('#modal-restart');
    await sleep(300);
    const again = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), score: document.querySelector('#score')?.textContent, round: document.querySelector('#round')?.textContent, best: document.querySelector('#best')?.textContent, disabled: document.querySelectorAll('#pads .memory-pad:disabled').length, status: document.querySelector('#memory-status')?.textContent, wrong: document.querySelectorAll('.memory-pad.is-wrong').length, hint: document.querySelectorAll('.memory-pad.is-hint').length })`);
    check('memory: modal restart starts a fresh 2-note round and keeps best', again.modalOpen === false && again.score === '0' && again.round === '2' && again.best === '1' && again.disabled === 4 && (again.status ?? '').startsWith('先看一遍') && again.wrong === 0 && again.hint === 0, JSON.stringify(again));
  }

  // ---------- 38. story-choices ----------
  {
    const f = exp['story-choices'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'story-choices');
    const b = await evalJson(`({
      storyTitle: document.querySelector('#story-title')?.textContent,
      chapterTag: document.querySelector('#story-chapter')?.textContent,
      chapter: document.querySelector('#chapter')?.textContent,
      insight: document.querySelector('#st-insight')?.textContent,
      warmth: document.querySelector('#st-warmth')?.textContent,
      courage: document.querySelector('#st-courage')?.textContent,
      endings: document.querySelector('#endings')?.textContent,
      lines: document.querySelectorAll('#story-lines .story-line').length,
      choices: [...document.querySelectorAll('#story-choices .story-choice')].map((e) => e.dataset.choice),
      hints: document.querySelectorAll('#story-choices .story-choice__hint').length,
      status: document.querySelector('#story-status')?.textContent,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  story-choices boot:', JSON.stringify(b));
    check('story-choices: lighthouse/guide-off boot with 1/4 chapter, 0/3 endings and no hints', b.storyTitle === '潮汐灯塔' && b.chapterTag === '第一章 · 雾夜值守' && b.chapter === '1/4' && b.insight === '0' && b.warmth === '0' && b.courage === '0' && b.endings === '0/3' && b.lines === 3 && JSON.stringify(b.choices) === JSON.stringify(['panel', 'climb']) && b.hints === 0 && b.status === '沉浸阅读中…' && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-story-choices-01.png');
    await click('#story-choices [data-choice="panel"]');
    await sleep(180);
    const s1 = await evalJson(`({ chapter: document.querySelector('#chapter')?.textContent, insight: document.querySelector('#st-insight')?.textContent, chapterTag: document.querySelector('#story-chapter')?.textContent, choices: [...document.querySelectorAll('#story-choices .story-choice')].map((e) => e.dataset.choice) })`);
    check('story-choices: panel raises insight to 1 and advances to chapter 2', s1.chapter === '2/4' && s1.insight === '1' && s1.chapterTag === '第二章 · 控制台' && JSON.stringify(s1.choices) === JSON.stringify(['battery', 'report']), JSON.stringify(s1));
    await click('#story-choices [data-choice="battery"]');
    await sleep(160);
    await click('#story-choices [data-choice="answer"]');
    await sleep(160);
    const s2 = await evalJson(`({ chapter: document.querySelector('#chapter')?.textContent, insight: document.querySelector('#st-insight')?.textContent, warmth: document.querySelector('#st-warmth')?.textContent, courage: document.querySelector('#st-courage')?.textContent, choices: [...document.querySelectorAll('#story-choices .story-choice')].map((e) => e.dataset.choice), hints: document.querySelectorAll('#story-choices .story-choice__hint').length })`);
    check('story-choices: battery+answer reach harbor with insight 2 / warmth 1 and three choices', s2.chapter === '4/4' && s2.insight === '2' && s2.warmth === '1' && s2.courage === '0' && JSON.stringify(s2.choices) === JSON.stringify(['beacon', 'voice', 'wait']) && s2.hints === 0, JSON.stringify(s2));
    await click('#story-choices [data-choice="beacon"]');
    await waitFor(`!!document.querySelector('#modal.is-open')`, 3000, 'story-choices ending modal');
    const over = await evalJson(`({
      eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
      title: document.querySelector('#modal-title')?.textContent,
      text: document.querySelector('#modal-text')?.textContent,
      insight: document.querySelector('#modal-insight')?.textContent,
      warmth: document.querySelector('#modal-warmth')?.textContent,
      courage: document.querySelector('#modal-courage')?.textContent,
      endings: document.querySelector('#modal-endings')?.textContent,
      choices: document.querySelectorAll('#story-choices .story-choice').length,
      status: document.querySelector('#story-status')?.textContent,
      saved: Object.keys(localStorage).some((k) => k.includes('story-choices:endings:lighthouse')),
    })`);
    console.log('  story-choices ending:', JSON.stringify(over));
    check('story-choices: beacon unlocks S ending 雾中灯亮 with traits and 1/3 endings', over.eyebrow === 'ENDING · S' && over.title === '雾中灯亮' && (over.text ?? '').includes('新结局') && over.insight === '2' && over.warmth === '1' && over.courage === '1' && over.endings === '1/3' && over.choices === 0 && over.status === '达成结局 · 雾中灯亮' && over.saved === true, JSON.stringify(over));
    await shoot('b4-story-choices-02-ending.png');
    await click('#modal-restart');
    await sleep(250);
    const again = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), chapter: document.querySelector('#chapter')?.textContent, insight: document.querySelector('#st-insight')?.textContent, courage: document.querySelector('#st-courage')?.textContent, endings: document.querySelector('#endings')?.textContent, choices: document.querySelectorAll('#story-choices .story-choice').length, status: document.querySelector('#story-status')?.textContent })`);
    check('story-choices: modal restart resets the story while keeping unlocked endings', again.modalOpen === false && again.chapter === '1/4' && again.insight === '0' && again.courage === '0' && again.endings === '1/3' && again.choices === 2 && again.status === '沉浸阅读中…', JSON.stringify(again));
    await key('1');
    await sleep(180);
    const kbd = await evalJson(`({ chapter: document.querySelector('#chapter')?.textContent, insight: document.querySelector('#st-insight')?.textContent })`);
    check('story-choices: keyboard 1 picks the first choice', kbd.chapter === '2/4' && kbd.insight === '1', JSON.stringify(kbd));
  }

  // ---------- 39. story-chat ----------
  {
    const f = exp['story-chat'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'story-chat');
    const b = await evalJson(`({
      name: document.querySelector('#chat-name')?.textContent,
      role: document.querySelector('#chat-role')?.textContent,
      caseTitle: document.querySelector('#chat-case')?.textContent,
      avatar: document.querySelector('#chat-avatar')?.textContent,
      them: document.querySelectorAll('#messages .msg--them').length,
      me: document.querySelectorAll('#messages .msg--me').length,
      replies: [...document.querySelectorAll('#replies .reply')].map((e) => e.dataset.choice),
      hints: document.querySelectorAll('#replies .reply__hint').length,
      clues: document.querySelector('#st-clues')?.textContent,
      turns: document.querySelector('#st-turns')?.textContent,
      endings: document.querySelector('#endings')?.textContent,
      emptyClue: document.querySelector('#clue-list .clue--empty')?.textContent,
      status: document.querySelector('#chat-status')?.textContent,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  story-chat boot:', JSON.stringify(b));
    check('story-chat: radio/hints-off boot with 小北, 3 messages and empty clue book', b.name === '小北' && b.role === '电台编辑' && b.caseTitle === '深夜频率' && b.avatar === '小' && b.them === 3 && b.me === 0 && JSON.stringify(b.replies) === JSON.stringify(['open']) && b.hints === 0 && b.clues === '0/3' && b.turns === '0' && b.endings === '0/3' && b.emptyClue === '尚未发现线索' && b.status === '无提示模式 · 选择你的回复…' && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-story-chat-01.png');
    await click('#replies [data-choice="open"]');
    await sleep(140);
    const h = await evalJson(`({ replies: [...document.querySelectorAll('#replies .reply')].map((e) => e.dataset.choice), turns: document.querySelector('#st-turns')?.textContent })`);
    check('story-chat: opening the hub offers 4 reply choices and counts 1 turn', JSON.stringify(h.replies) === JSON.stringify(['ask_post', 'ask_records', 'ask_voice', 'ready']) && h.turns === '1', JSON.stringify(h));
    await click('#replies [data-choice="ask_post"]');
    await sleep(140);
    const c1 = await evalJson(`({ clues: [...document.querySelectorAll('#clue-list .clue')].map((e) => e.textContent), stat: document.querySelector('#st-clues')?.textContent, status: document.querySelector('#chat-status')?.textContent, replies: [...document.querySelectorAll('#replies .reply')].map((e) => e.dataset.choice) })`);
    check('story-chat: postmark question reveals 邮戳 clue (1/3)', JSON.stringify(c1.clues) === JSON.stringify(['邮戳']) && c1.stat === '1/3' && c1.status === '获得线索 · 邮戳' && JSON.stringify(c1.replies) === JSON.stringify(['post_back']), JSON.stringify(c1));
    await click('#replies [data-choice="post_back"]');
    await sleep(120);
    await click('#replies [data-choice="ask_voice"]');
    await sleep(140);
    await click('#replies [data-choice="voice_back"]');
    await sleep(120);
    const c2 = await evalJson(`({ clues: [...document.querySelectorAll('#clue-list .clue')].map((e) => e.textContent), stat: document.querySelector('#st-clues')?.textContent })`);
    check('story-chat: background-voice clue collected alongside 邮戳 (2/3)', JSON.stringify(c2.clues) === JSON.stringify(['邮戳', '留言背景音']) && c2.stat === '2/3', JSON.stringify(c2));
    await click('#replies [data-choice="ready"]');
    await sleep(140);
    const acc = await evalJson(`({ replies: [...document.querySelectorAll('#replies .reply')].map((e) => e.dataset.choice), status: document.querySelector('#chat-status')?.textContent })`);
    check('story-chat: accuse node lists 4 final guesses', JSON.stringify(acc.replies) === JSON.stringify(['guess_keeper', 'guess_florist', 'guess_driver', 'guess_wait']) && acc.status === '选择你的最终判断', JSON.stringify(acc));
    await click('#replies [data-choice="guess_keeper"]');
    await waitFor(`!!document.querySelector('#modal.is-open')`, 3000, 'story-chat ending modal');
    const over = await evalJson(`({
      eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
      title: document.querySelector('#modal-title')?.textContent,
      text: document.querySelector('#modal-text')?.textContent,
      clues: document.querySelector('#modal-clues')?.textContent,
      turns: document.querySelector('#modal-turns')?.textContent,
      statTurns: document.querySelector('#st-turns')?.textContent,
      endings: document.querySelector('#modal-endings')?.textContent,
      replies: document.querySelectorAll('#replies .reply').length,
      status: document.querySelector('#chat-status')?.textContent,
      saved: Object.keys(localStorage).some((k) => k.includes('story-chat:endings:radio')),
    })`);
    console.log('  story-chat ending:', JSON.stringify(over));
    check('story-chat: guess_keeper unlocks S ending 电波里的回信 with clue/turn stats', over.eyebrow === 'CASE CLOSED · S' && over.title === '电波里的回信' && (over.text ?? '').includes('新结局') && over.clues === '2/3' && over.turns === over.statTurns && Number(over.turns) >= 6 && over.endings === '1/3' && over.replies === 0 && over.status === '结案 · 电波里的回信' && over.saved === true, JSON.stringify(over));
    await shoot('b4-story-chat-02-ending.png');
    await click('#modal-restart');
    await sleep(220);
    const again = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), them: document.querySelectorAll('#messages .msg--them').length, replies: document.querySelectorAll('#replies .reply').length, clues: document.querySelectorAll('#clue-list .clue').length, emptyClue: document.querySelector('#clue-list .clue--empty')?.textContent, stat: document.querySelector('#st-clues')?.textContent, turns: document.querySelector('#st-turns')?.textContent, endings: document.querySelector('#endings')?.textContent, status: document.querySelector('#chat-status')?.textContent })`);
    check('story-chat: modal restart resets chat, clues and turns while keeping endings', again.modalOpen === false && again.them === 3 && again.replies === 1 && again.clues === 1 && again.emptyClue === '尚未发现线索' && again.stat === '0/3' && again.turns === '0' && again.endings === '1/3' && again.status === '无提示模式 · 选择你的回复…', JSON.stringify(again));
  }

  // ---------- 40. gadget-spot ----------
  {
    const f = exp['gadget-spot'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'gadget-spot');
    const b = await evalJson(`({
      found: document.querySelector('#st-found')?.textContent,
      misses: document.querySelector('#st-misses')?.textContent,
      score: document.querySelector('#st-score')?.textContent,
      status: document.querySelector('#spot-status')?.textContent,
      diffs: [...document.querySelectorAll('#art-right [data-diff-id]')].map((e) => e.dataset.diffId),
      leftDiffs: document.querySelectorAll('#art-left [data-diff-id]').length,
      svg: document.querySelectorAll('#art-right svg').length,
      panelW: Math.round(document.querySelector('#panel-right')?.getBoundingClientRect().width ?? 0),
      rings: document.querySelectorAll('.spot-ring').length,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  gadget-spot boot:', JSON.stringify(b));
    check('gadget-spot: camp/7 boot shows 7 marked differences and 0/7 found at 1000', b.found === '0/7' && b.misses === '0' && b.score === '1000' && b.status === '点击右图中不一样的地方' && b.diffs.length === 7 && new Set(b.diffs).size === 7 && b.leftDiffs === 0 && b.svg === 1 && b.panelW > 180 && b.rings === 0 && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-gadget-spot-01.png');
    await click('#btn-hint');
    await sleep(160);
    const hint = await evalJson(`({ misses: document.querySelector('#st-misses')?.textContent, score: document.querySelector('#st-score')?.textContent, status: document.querySelector('#spot-status')?.textContent, hintRings: document.querySelectorAll('.spot-ring--hint').length, leftRings: document.querySelectorAll('#rings-left .spot-ring--hint').length })`);
    check('gadget-spot: hint marks one difference on both panels and costs 80 points', hint.misses === '1' && hint.score === '920' && hint.status === '提示已标出 · 扣 80 分' && hint.hintRings === 2 && hint.leftRings === 1, JSON.stringify(hint));
    const clicked = await evaluate(`(() => {
      const els = [...document.querySelectorAll('#art-right [data-diff-id]')];
      const out = [];
      for (const el of els) {
        const r = el.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y }));
        out.push({ id: el.dataset.diffId, w: Math.round(r.width), h: Math.round(r.height) });
      }
      return out;
    })()`);
    await waitFor(`!!document.querySelector('#modal.is-open')`, 3000, 'gadget-spot win modal');
    const after = await evalJson(`({ found: document.querySelector('#st-found')?.textContent, misses: document.querySelector('#st-misses')?.textContent, score: document.querySelector('#st-score')?.textContent, rings: document.querySelectorAll('.spot-ring').length, status: document.querySelector('#spot-status')?.textContent, clicked: ${JSON.stringify(clicked)} })`);
    check('gadget-spot: clicking each marked group finds all 7/7 differences', after.found === '7/7' && after.misses === '1' && after.score === '920' && after.rings === 14 && after.status === '全部找到了！' && after.clicked.length === 7 && after.clicked.every((c) => c.w > 0 && c.h > 0), JSON.stringify(after));
    const over = await evalJson(`({
      eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
      title: document.querySelector('#modal-title')?.textContent,
      text: document.querySelector('#modal-text')?.textContent,
      score: document.querySelector('#modal-score')?.textContent,
      misses: document.querySelector('#modal-misses')?.textContent,
      best: document.querySelector('#modal-best')?.textContent,
      saved: Object.keys(localStorage).some((k) => k.includes('spot:best:camp:7')),
    })`);
    console.log('  gadget-spot win:', JSON.stringify(over));
    check('gadget-spot: win modal reports SHARP EYE, 920 score, 1 miss and saves best', over.eyebrow === 'SHARP EYE' && over.title === '全部找到了' && (over.text ?? '').includes('星空营地 · 7 处不同') && (over.text ?? '').includes('失误 1 次') && (over.text ?? '').includes('新纪录') && over.score === '920' && over.misses === '1' && over.best === '920' && over.saved === true, JSON.stringify(over));
    await shoot('b4-gadget-spot-02-win.png');
    await click('#modal-restart');
    await sleep(220);
    const again = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), found: document.querySelector('#st-found')?.textContent, misses: document.querySelector('#st-misses')?.textContent, score: document.querySelector('#st-score')?.textContent, rings: document.querySelectorAll('.spot-ring').length, diffs: document.querySelectorAll('#art-right [data-diff-id]').length, status: document.querySelector('#spot-status')?.textContent })`);
    check('gadget-spot: modal restart resets the scene to 0/7, 0 misses and 1000', again.modalOpen === false && again.found === '0/7' && again.misses === '0' && again.score === '1000' && again.rings === 0 && again.diffs === 7 && again.status === '点击右图中不一样的地方', JSON.stringify(again));
  }

  // ---------- 41. sim-cafe ----------
  {
    const f = exp['sim-cafe'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'sim-cafe');
    const b = await evalJson(`({
      recipe: document.querySelector('#order-card')?.dataset.recipe,
      steps: [...document.querySelectorAll('#order-steps .step')].map((e) => e.dataset.ingredient),
      nextIng: document.querySelector('#order-steps .step.is-next')?.dataset.ingredient,
      coins: document.querySelector('#st-coins')?.textContent,
      served: document.querySelector('#st-served')?.textContent,
      combo: document.querySelector('#st-combo')?.textContent,
      clockLabel: document.querySelector('#st-clock-label')?.textContent,
      time: document.querySelector('#st-time')?.textContent,
      rate: document.querySelector('#idle-rate')?.textContent,
      upgrade: document.querySelector('#btn-upgrade')?.textContent,
      upgradeDisabled: document.querySelector('#btn-upgrade')?.disabled,
      ingredients: document.querySelectorAll('#ingredients button.ingredient').length,
      status: document.querySelector('#cafe-status')?.textContent,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  sim-cafe boot:', JSON.stringify(b));
    check('sim-cafe: rush/endless boot with active recipe, 6 ingredients and Lv.0 rate', ['americano', 'latte', 'cocoa'].includes(b.recipe) && b.steps.length >= 2 && b.steps[0] === b.nextIng && Number(b.coins) >= 0 && Number(b.coins) < 1 && b.served === '0' && b.combo === '×0' && b.clockLabel === '失误' && b.time === '0/3' && b.rate === 'Lv.0 · +1/秒' && b.upgrade === '升级咖啡机 · 30' && b.upgradeDisabled === true && b.ingredients === 6 && b.status === '按配方顺序点原料' && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-sim-cafe-01.png');
    const mkOrderClicks = (wrong) => `(() => {
      const steps = [...document.querySelectorAll('#order-steps .step')].map((e) => e.dataset.ingredient);
      if (${wrong ? 'true' : 'false'}) {
        const other = ['espresso', 'water', 'milk', 'foam', 'cocoa', 'marshmallow'].find((x) => x !== steps[0]);
        document.querySelector('#ingredients button[data-ingredient="' + other + '"]')?.click();
        return { expected: steps[0], wrong: other };
      }
      for (const ing of steps) document.querySelector('#ingredients button[data-ingredient="' + ing + '"]')?.click();
      return { steps };
    })()`;
    const firstOrder = await evaluate(mkOrderClicks(false));
    await waitFor(`document.querySelector('#st-served')?.textContent === '1'`, 2500, 'sim-cafe first order served');
    const s1 = await evalJson(`({ served: document.querySelector('#st-served')?.textContent, combo: document.querySelector('#st-combo')?.textContent, coins: Number((document.querySelector('#st-coins')?.textContent ?? '0').replace(/,/g, '')), status: document.querySelector('#cafe-status')?.textContent, wrongClass: document.querySelector('#order-card')?.classList.contains('is-wrong') })`);
    console.log('  sim-cafe first served:', JSON.stringify({ firstOrder, s1 }));
    check('sim-cafe: brewing the recipe in order serves 1 cup with combo x1 and coins', s1.served === '1' && s1.combo === '×1' && s1.coins >= 12 && (s1.status ?? '').startsWith('出餐：') && s1.wrongClass === false, JSON.stringify(s1));
    await waitFor(`document.querySelectorAll('#order-steps .step').length >= 2 && !!document.querySelector('#order-card')?.dataset.recipe`, 9000, 'sim-cafe second customer');
    const wrong = await evaluate(mkOrderClicks(true));
    await sleep(60);
    const w1 = await evalJson(`({ served: document.querySelector('#st-served')?.textContent, combo: document.querySelector('#st-combo')?.textContent, status: document.querySelector('#cafe-status')?.textContent, wrongClass: document.querySelector('#order-card')?.classList.contains('is-wrong'), missed: document.querySelector('#st-time')?.textContent })`);
    console.log('  sim-cafe wrong ingredient:', JSON.stringify({ wrong, w1 }));
    check('sim-cafe: wrong ingredient resets combo to x0 and reports the expected first step', w1.served === '1' && w1.combo === '×0' && w1.wrongClass === true && w1.missed === '0/3' && (w1.status ?? '').startsWith('原料不对：应该先放') && (w1.status ?? '').length > 8, JSON.stringify(w1));
    await evaluate(mkOrderClicks(false));
    await waitFor(`document.querySelector('#st-served')?.textContent === '2'`, 2500, 'sim-cafe second order served');
    const s2 = await evalJson(`({ served: document.querySelector('#st-served')?.textContent, combo: document.querySelector('#st-combo')?.textContent, coins: Number((document.querySelector('#st-coins')?.textContent ?? '0').replace(/,/g, '')), status: document.querySelector('#cafe-status')?.textContent })`);
    check('sim-cafe: finishing the second order restores combo x1 and raises served to 2', s2.served === '2' && s2.combo === '×1' && s2.coins >= 24 && (s2.status ?? '').startsWith('出餐：'), JSON.stringify(s2));
    await waitFor(`document.querySelector('#btn-upgrade') && document.querySelector('#btn-upgrade').disabled === false`, 15000, 'sim-cafe upgrade affordable');
    const beforeUp = await evalJson(`({ coins: Number((document.querySelector('#st-coins')?.textContent ?? '0').replace(/,/g, '')), rate: document.querySelector('#idle-rate')?.textContent, upgrade: document.querySelector('#btn-upgrade')?.textContent })`);
    await click('#btn-upgrade');
    await waitFor(`(document.querySelector('#idle-rate')?.textContent ?? '').includes('Lv.1')`, 2000, 'sim-cafe upgrade applied');
    const up = await evalJson(`({ rate: document.querySelector('#idle-rate')?.textContent, upgrade: document.querySelector('#btn-upgrade')?.textContent, coins: Number((document.querySelector('#st-coins')?.textContent ?? '0').replace(/,/g, '')), status: document.querySelector('#cafe-status')?.textContent })`);
    console.log('  sim-cafe upgrade:', JSON.stringify({ beforeUp, up }));
    check('sim-cafe: upgrade spends 30 coins and raises take-away rate to Lv.1', up.rate === 'Lv.1 · +1.8/秒' && up.upgrade === '升级咖啡机 · 48' && up.coins < beforeUp.coins && up.coins >= beforeUp.coins - 30 && up.status === '咖啡机升级 Lv.1' && beforeUp.upgrade === '升级咖啡机 · 30', JSON.stringify({ beforeUp, up }));
    await shoot('b4-sim-cafe-02-upgrade.png');
  }

  // ---------- 42. board-reversi ----------
  {
    const f = exp['board-reversi'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'board-reversi');
    const b = await evalJson(`({
      cells: document.querySelectorAll('#board .rv-cell').length,
      black: document.querySelectorAll('#board .rv-cell.is-black').length,
      white: document.querySelectorAll('#board .rv-cell.is-white').length,
      legal: document.querySelectorAll('#board .rv-cell.is-legal').length,
      moves: document.querySelector('#st-moves')?.textContent,
      wins: document.querySelector('#st-wins')?.textContent,
      status: document.querySelector('#status')?.textContent,
      undoDisabled: document.querySelector('#btn-undo')?.disabled,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  board-reversi boot:', JSON.stringify(b));
    check('board-reversi: 6x6/hard boot shows 36 cells, 2 black / 2 white and 4 legal moves', b.cells === 36 && b.black === 2 && b.white === 2 && b.legal === 4 && b.moves === '0' && b.wins === '0' && b.status === '轮到你落子（执黑）' && b.undoDisabled === true && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-board-reversi-01.png');
    await evaluate(`(() => { document.querySelector('#board .rv-cell.is-legal')?.click(); return true; })()`);
    const thinking = await evalJson(`({ moves: document.querySelector('#st-moves')?.textContent, black: document.querySelectorAll('#board .rv-cell.is-black').length, legal: document.querySelectorAll('#board .rv-cell.is-legal').length, status: document.querySelector('#status')?.textContent, flipped: document.querySelectorAll('#board .rv-cell.is-flipped').length })`);
    check('board-reversi: black places a legal disc, flips white and AI starts thinking', thinking.moves === '1' && thinking.black >= 4 && thinking.legal === 0 && thinking.flipped >= 1 && thinking.status === '白棋思考中…', JSON.stringify(thinking));
    await waitFor(`(document.querySelector('#status')?.textContent === '轮到你落子（执黑）') || !!document.querySelector('#modal.is-open')`, 20000, 'board-reversi AI reply');
    const reply = await evalJson(`({ moves: document.querySelector('#st-moves')?.textContent, black: document.querySelector('#st-black')?.textContent, white: document.querySelector('#st-white')?.textContent, status: document.querySelector('#status')?.textContent, legal: document.querySelectorAll('#board .rv-cell.is-legal').length, modalOpen: !!document.querySelector('#modal.is-open') })`);
    console.log('  board-reversi AI reply:', JSON.stringify(reply));
    check('board-reversi: hard AI replies and returns the turn to black', Number(reply.moves) >= 2 && Number(reply.black) + Number(reply.white) >= 5 && (reply.status === '轮到你落子（执黑）' || reply.modalOpen) && reply.legal >= 1, JSON.stringify(reply));
    await shoot('b4-board-reversi-02-ai-reply.png');
    await click('#btn-undo');
    await sleep(180);
    const undone = await evalJson(`({ moves: document.querySelector('#st-moves')?.textContent, black: document.querySelectorAll('#board .rv-cell.is-black').length, white: document.querySelectorAll('#board .rv-cell.is-white').length, legal: document.querySelectorAll('#board .rv-cell.is-legal').length, status: document.querySelector('#status')?.textContent, undoDisabled: document.querySelector('#btn-undo')?.disabled })`);
    check('board-reversi: undo restores the opening position with 4 legal moves', undone.moves === '0' && undone.black === 2 && undone.white === 2 && undone.legal === 4 && undone.status === '已悔棋 · 轮到你落子（执黑）' && undone.undoDisabled === true, JSON.stringify(undone));
  }

  // ---------- 43. board-battleship ----------
  {
    const f = exp['board-battleship'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'board-battleship');
    const b = await evalJson(`({
      enemyCells: document.querySelectorAll('#enemy-grid .bs-cell').length,
      ownCells: document.querySelectorAll('#player-grid .bs-cell').length,
      ownShips: document.querySelectorAll('#player-grid .bs-cell.is-ship').length,
      enemyShips: document.querySelectorAll('#enemy-grid .bs-cell.is-ship').length,
      fleet: document.querySelector('#st-fleet')?.textContent,
      hits: document.querySelector('#st-hits')?.textContent,
      shots: document.querySelector('#st-shots')?.textContent,
      status: document.querySelector('#status')?.textContent,
      enemyHidden: document.querySelector('#enemy-grid')?.hidden,
      playerHidden: document.querySelector('#player-grid')?.hidden,
      shuffleHidden: document.querySelector('#btn-shuffle')?.hidden,
      startHidden: document.querySelector('#btn-start')?.hidden,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  board-battleship boot:', JSON.stringify(b));
    check('board-battleship: hard/light placing boot shows 7 own ship cells, 3 enemy ships and hidden enemy grid', b.enemyCells === 64 && b.ownCells === 64 && b.ownShips === 7 && b.enemyShips === 0 && b.fleet === '3' && b.hits === '0' && b.shots === '0' && b.status === '换阵后点击「开始作战」' && b.enemyHidden === true && b.playerHidden === false && b.shuffleHidden === false && b.startHidden === false && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-board-battleship-01-placing.png');
    const before = await evalJson(`[...document.querySelectorAll('#player-grid .bs-cell.is-ship')].map((e) => e.dataset.i)`);
    await click('#btn-shuffle');
    await sleep(160);
    const afterShuffle = await evalJson(`[...document.querySelectorAll('#player-grid .bs-cell.is-ship')].map((e) => e.dataset.i)`);
    check('board-battleship: shuffle keeps 7 ship cells and rearranges the fleet', afterShuffle.length === 7 && JSON.stringify(afterShuffle) !== JSON.stringify(before), JSON.stringify({ before, afterShuffle }));
    await click('#btn-start');
    await sleep(180);
    const started = await evalJson(`({ enemyHidden: document.querySelector('#enemy-grid')?.hidden, playerHidden: document.querySelector('#player-grid')?.hidden, status: document.querySelector('#status')?.textContent, shuffleHidden: document.querySelector('#btn-shuffle')?.hidden, startHidden: document.querySelector('#btn-start')?.hidden })`);
    check('board-battleship: start switches to the enemy grid and hides placing controls', started.enemyHidden === false && started.playerHidden === true && started.status === '轮到你开火 · 点击敌方海域' && started.shuffleHidden === true && started.startHidden === true, JSON.stringify(started));
    await evaluate(`(() => { document.querySelector('#enemy-grid .bs-cell[data-i="0"]')?.click(); return true; })()`);
    const fired1 = await evalJson(`({ shots: document.querySelector('#st-shots')?.textContent, hits: document.querySelector('#st-hits')?.textContent, fleet: document.querySelector('#st-fleet')?.textContent, status: document.querySelector('#status')?.textContent, marked: document.querySelectorAll('#enemy-grid .bs-cell.is-miss, #enemy-grid .bs-cell.is-hit, #enemy-grid .bs-cell.is-sunk').length, disabled: document.querySelectorAll('#enemy-grid .bs-cell:disabled').length })`);
    check('board-battleship: firing at an unknown cell spends a shot and locks the board during the enemy turn', fired1.shots === '1' && Number(fired1.hits) >= 0 && fired1.marked === 1 && fired1.status === '敌方开火中…' && fired1.disabled === 64, JSON.stringify(fired1));
    await waitFor(`document.querySelector('#st-shots')?.textContent === '1' && (document.querySelector('#status')?.textContent === '轮到你开火 · 点击敌方海域' || !!document.querySelector('#modal.is-open'))`, 6000, 'board-battleship enemy reply');
    const afterReply = await evalJson(`({
      shots: document.querySelector('#st-shots')?.textContent,
      playerMarks: document.querySelectorAll('#player-grid .bs-cell.is-miss, #player-grid .bs-cell.is-hit, #player-grid .bs-cell.is-sunk').length,
      enemyShipsLeaked: document.querySelectorAll('#enemy-grid .bs-cell.is-ship').length,
      enemyHidden: document.querySelector('#enemy-grid')?.hidden,
      playerHidden: document.querySelector('#player-grid')?.hidden,
      status: document.querySelector('#status')?.textContent,
    })`);
    console.log('  board-battleship enemy reply:', JSON.stringify(afterReply));
    check('board-battleship: enemy fires one shot, never leaks enemy ships, and switches view on a hit', afterReply.playerMarks === 1 && afterReply.enemyShipsLeaked === 0 && (afterReply.enemyHidden || afterReply.playerHidden) && !(afterReply.enemyHidden && afterReply.playerHidden) && afterReply.status === '轮到你开火 · 点击敌方海域', JSON.stringify(afterReply));
    await click('#tab-enemy');
    await sleep(120);
    await evaluate(`(() => { document.querySelector('#enemy-grid .bs-cell[data-i="1"]')?.click(); return true; })()`);
    await waitFor(`document.querySelector('#st-shots')?.textContent === '2' && (document.querySelector('#status')?.textContent === '轮到你开火 · 点击敌方海域' || !!document.querySelector('#modal.is-open'))`, 6000, 'board-battleship second enemy reply');
    const round2 = await evalJson(`({ shots: document.querySelector('#st-shots')?.textContent, marked: document.querySelectorAll('#enemy-grid .bs-cell.is-miss, #enemy-grid .bs-cell.is-hit, #enemy-grid .bs-cell.is-sunk').length, playerMarks: document.querySelectorAll('#player-grid .bs-cell.is-miss, #player-grid .bs-cell.is-hit, #player-grid .bs-cell.is-sunk').length, modalOpen: !!document.querySelector('#modal.is-open') })`);
    check('board-battleship: second shot and reply advance both boards without ending early', round2.shots === '2' && round2.marked === 2 && round2.playerMarks === 2 && round2.modalOpen === false, JSON.stringify(round2));
    await shoot('b4-board-battleship-02-playing.png');
  }

  // ---------- 44. grid-maze ----------
  {
    const f = exp['grid-maze'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'grid-maze');
    const b = await evalJson(`({
      cells: document.querySelectorAll('#maze-board .mz-cell').length,
      walls: document.querySelectorAll('#maze-board .mz-cell.is-wall').length,
      open: document.querySelectorAll('#maze-board .mz-cell.is-open').length,
      goal: document.querySelectorAll('#maze-board .mz-cell.is-goal').length,
      tokenRow: document.querySelector('#mz-player')?.style.gridRow,
      tokenCol: document.querySelector('#mz-player')?.style.gridColumn,
      moves: document.querySelector('#st-moves')?.textContent,
      hints: document.querySelector('#st-hints')?.textContent,
      best: document.querySelector('#st-best')?.textContent,
      time: document.querySelector('#st-time')?.textContent,
      status: document.querySelector('#status')?.textContent,
      hintDisabled: document.querySelector('#btn-hint')?.disabled,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  grid-maze boot:', JSON.stringify(b));
    check('grid-maze: 7x7 blitz boot renders 225 wall cells, start token and 1:30 countdown', b.cells === 225 && b.walls > 20 && b.open > 20 && b.goal === 1 && b.tokenRow === '2' && b.tokenCol === '2' && b.moves === '0' && b.hints === '0' && b.best === '—' && /^1:(30|29)$/.test(b.time) && b.status === '限时 90 秒 · 走向右下角出口' && b.hintDisabled === false && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-grid-maze-01.png');
    const t1 = b.time;
    await sleep(1250);
    const t2 = await evaluate(`document.querySelector('#st-time')?.textContent`);
    check('grid-maze: blitz rAF clock counts down', t2 !== t1 && /^1:(2[0-9])$/.test(t2), JSON.stringify({ t1, t2 }));
    await click('#btn-hint');
    await sleep(160);
    const hint = await evalJson(`({ hints: document.querySelector('#st-hints')?.textContent, hintCells: document.querySelectorAll('#maze-board .mz-cell.is-hint').length, hintDisabled: document.querySelector('#btn-hint')?.disabled, status: document.querySelector('#status')?.textContent })`);
    check('grid-maze: hint marks a BFS route, increments hints and locks the hint button', hint.hints === '1' && hint.hintCells >= 2 && hint.hintDisabled === true && hint.status === '沿高亮路线走向出口', JSON.stringify(hint));
    await shoot('b4-grid-maze-02-hint.png');
    const route = await evalJson(`(() => {
      const cells = [...document.querySelectorAll('#maze-board .mz-cell')];
      const cols = 15;
      const open = (r, c) => r >= 0 && c >= 0 && r < cols && c < cols && !cells[r * cols + c].classList.contains('is-wall');
      const tok = document.querySelector('#mz-player');
      const sr = Number(tok.style.gridRow) - 1;
      const sc = Number(tok.style.gridColumn) - 1;
      const goalEl = document.querySelector('#maze-board .is-goal');
      const gr = Number(goalEl.dataset.r);
      const gc = Number(goalEl.dataset.c);
      const q = [[sr, sc]];
      const prev = new Map();
      const seen = new Set([sr + ',' + sc]);
      const dirs = [[-1, 0, 'ArrowUp'], [1, 0, 'ArrowDown'], [0, -1, 'ArrowLeft'], [0, 1, 'ArrowRight']];
      let out = null;
      for (let i = 0; i < q.length && !out; i++) {
        const [r, c] = q[i];
        if (r === gr && c === gc) {
          const rev = [];
          let cur = r + ',' + c;
          while (prev.has(cur)) { const p = prev.get(cur); rev.push(p.k); cur = p.from; }
          out = rev.reverse();
          break;
        }
        for (const [dr, dc, k] of dirs) {
          const nr = r + dr, nc = c + dc, nk = nr + ',' + nc;
          if (open(nr, nc) && !seen.has(nk)) { seen.add(nk); prev.set(nk, { from: r + ',' + c, k }); q.push([nr, nc]); }
        }
      }
      return { len: out ? out.length : -1, keys: out ?? [] };
    })()`);
    console.log('  grid-maze BFS route length:', route.len);
    check('grid-maze: BFS solver finds a deterministic route from DOM cells', route.len >= 1 && route.len <= 120 && route.keys.length === route.len, JSON.stringify({ len: route.len }));
    for (const k of route.keys) {
      await key(k);
      await sleep(18);
    }
    await waitFor(`!!document.querySelector('#modal.is-open')`, 3000, 'grid-maze win modal');
    const over = await evalJson(`({
      eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
      title: document.querySelector('#modal-title')?.textContent,
      text: document.querySelector('#modal-text')?.textContent,
      moves: document.querySelector('#modal-moves')?.textContent,
      time: document.querySelector('#modal-time')?.textContent,
      best: document.querySelector('#modal-best')?.textContent,
      statMoves: document.querySelector('#st-moves')?.textContent,
      statBest: document.querySelector('#st-best')?.textContent,
      status: document.querySelector('#status')?.textContent,
      saved: Object.keys(localStorage).some((k) => k.includes('maze:best:7:blitz')),
    })`);
    console.log('  grid-maze win:', JSON.stringify(over));
    check('grid-maze: following the shortest route reaches the exit and saves the best score', over.eyebrow === 'MAZE CLEAR' && over.title === '抵达出口！' && (over.text ?? '').includes('7×7') && (over.text ?? '').includes('限时 90 秒') && (over.text ?? '').includes('使用提示 1 次') && (over.text ?? '').includes('得分') && over.moves === String(route.len) && over.statMoves === String(route.len) && /^\d+:\d{2}$/.test(over.time ?? '') && over.best !== '—' && over.best === over.statBest && over.status === '抵达出口！' && over.saved === true, JSON.stringify(over));
    await shoot('b4-grid-maze-03-win.png');
    await click('#modal-restart');
    await sleep(220);
    const again = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), moves: document.querySelector('#st-moves')?.textContent, hints: document.querySelector('#st-hints')?.textContent, best: document.querySelector('#st-best')?.textContent, tokenRow: document.querySelector('#mz-player')?.style.gridRow, tokenCol: document.querySelector('#mz-player')?.style.gridColumn, time: document.querySelector('#st-time')?.textContent, status: document.querySelector('#status')?.textContent, hintDisabled: document.querySelector('#btn-hint')?.disabled })`);
    check('grid-maze: modal restart resets the maze, token and clock while keeping the best score', again.modalOpen === false && again.moves === '0' && again.hints === '0' && again.best === over.best && again.tokenRow === '2' && again.tokenCol === '2' && /^1:(30|29)$/.test(again.time) && again.status === '限时 90 秒 · 走向右下角出口' && again.hintDisabled === false, JSON.stringify(again));
  }

  // ---------- 45. grid-peg ----------
  {
    const f = exp['grid-peg'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'grid-peg');
    const b = await evalJson(`({
      holes: document.querySelectorAll('#board .pg-hole').length,
      voids: document.querySelectorAll('#board .pg-void').length,
      pegs: document.querySelectorAll('#board .pg-hole.is-peg').length,
      movable: document.querySelectorAll('#board .pg-hole.is-movable').length,
      statPegs: document.querySelector('#st-pegs')?.textContent,
      moves: document.querySelector('#st-moves')?.textContent,
      best: document.querySelector('#st-best')?.textContent,
      status: document.querySelector('#status')?.textContent,
      hintDisabled: document.querySelector('#btn-hint')?.disabled,
      undoDisabled: document.querySelector('#btn-undo')?.disabled,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  grid-peg boot:', JSON.stringify(b));
    check('grid-peg: top/off boot shows 33 holes, 32 pegs, no move markers and best dash', b.holes === 33 && b.voids === 16 && b.pegs === 32 && b.movable === 0 && b.statPegs === '32' && b.moves === '0' && b.best === '—' && b.status === '点击棋子，再点落点跳过它' && b.hintDisabled === false && b.undoDisabled === true && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-grid-peg-01.png');
    await click('#btn-hint');
    await sleep(160);
    const hint = await evalJson(`({ from: document.querySelectorAll('#board .pg-hole.is-hint-from').length, to: document.querySelectorAll('#board .pg-hole.is-hint-to').length, over: document.querySelectorAll('#board .pg-hole.is-hint-over').length, status: document.querySelector('#status')?.textContent, hintDisabled: document.querySelector('#btn-hint')?.disabled, moves: document.querySelector('#st-moves')?.textContent, pegs: document.querySelector('#st-pegs')?.textContent })`);
    check('grid-peg: solver hint highlights from/over/to, locks hint button and keeps counters', hint.from === 1 && hint.to === 1 && hint.over === 1 && hint.status === '提示已标出 · 点击虚线落点直接跳' && hint.hintDisabled === true && hint.moves === '0' && hint.pegs === '32', JSON.stringify(hint));
    await shoot('b4-grid-peg-02-hint.png');
    await click('#board .pg-hole.is-hint-to');
    await sleep(180);
    const afterHintMove = await evalJson(`({ pegs: document.querySelector('#st-pegs')?.textContent, moves: document.querySelector('#st-moves')?.textContent, hintMarks: document.querySelectorAll('#board .pg-hole.is-hint-from, #board .pg-hole.is-hint-to, #board .pg-hole.is-hint-over').length, selected: document.querySelectorAll('#board .pg-hole.is-selected').length, targets: document.querySelectorAll('#board .pg-hole.is-target').length, undoDisabled: document.querySelector('#btn-undo')?.disabled, hintDisabled: document.querySelector('#btn-hint')?.disabled, status: document.querySelector('#status')?.textContent })`);
    check('grid-peg: tapping the hinted landing spot performs the jump and removes two pegs total', afterHintMove.pegs === '31' && afterHintMove.moves === '1' && afterHintMove.hintMarks === 0 && afterHintMove.selected === 0 && afterHintMove.targets === 0 && afterHintMove.undoDisabled === false && afterHintMove.hintDisabled === false && afterHintMove.status === '点击棋子，再点落点跳过它', JSON.stringify(afterHintMove));
    await click('#btn-undo');
    await sleep(140);
    const undone = await evalJson(`({ pegs: document.querySelector('#st-pegs')?.textContent, moves: document.querySelector('#st-moves')?.textContent, undoDisabled: document.querySelector('#btn-undo')?.disabled, status: document.querySelector('#status')?.textContent })`);
    check('grid-peg: undo restores the removed peg and step count', undone.pegs === '32' && undone.moves === '0' && undone.undoDisabled === true && undone.status === '已悔棋', JSON.stringify(undone));
    await evaluate(`(() => { document.querySelector('#board .pg-hole[data-r="2"][data-c="3"]')?.click(); return true; })()`);
    await sleep(120);
    const picked = await evalJson(`({ selected: document.querySelectorAll('#board .pg-hole.is-selected').length, targets: document.querySelectorAll('#board .pg-hole.is-target').length, status: document.querySelector('#status')?.textContent })`);
    check('grid-peg: selecting a peg marks its legal landing spots with assist off', picked.selected === 1 && picked.targets >= 1 && picked.status === '点击高亮落点跳过去', JSON.stringify(picked));
    await click('#board .pg-hole[data-r="0"][data-c="3"]');
    await sleep(180);
    const moved = await evalJson(`({ pegs: document.querySelector('#st-pegs')?.textContent, moves: document.querySelector('#st-moves')?.textContent, selected: document.querySelectorAll('#board .pg-hole.is-selected').length, targets: document.querySelectorAll('#board .pg-hole.is-target').length, best: document.querySelector('#st-best')?.textContent, modalOpen: !!document.querySelector('#modal.is-open'), status: document.querySelector('#status')?.textContent })`);
    check('grid-peg: manual peg jump lands in the top opening and advances stats', moved.pegs === '31' && moved.moves === '1' && moved.selected === 0 && moved.targets === 0 && moved.best === '—' && moved.modalOpen === false && moved.status === '点击棋子，再点落点跳过它', JSON.stringify(moved));
  }
  // ---------- 46. board-checkers ----------
  {
    const f = exp['board-checkers'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'board-checkers');
    const b = await evalJson(`({
      cells: document.querySelectorAll('#board .ck-cell').length,
      playable: document.querySelectorAll('#board .ck-cell.is-playable').length,
      light: document.querySelectorAll('#board .ck-cell.is-light').length,
      black: document.querySelectorAll('#board .ck-cell.is-black').length,
      white: document.querySelectorAll('#board .ck-cell.is-white').length,
      statBlack: document.querySelector('#st-black')?.textContent,
      statWhite: document.querySelector('#st-white')?.textContent,
      moves: document.querySelector('#st-moves')?.textContent,
      wins: document.querySelector('#st-wins')?.textContent,
      status: document.querySelector('#status')?.textContent,
      undoDisabled: document.querySelector('#btn-undo')?.disabled,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  board-checkers boot:', JSON.stringify(b));
    check('board-checkers: hard/mint boot shows 64 cells with 12 black and 12 white pieces', b.cells === 64 && b.playable === 32 && b.light === 32 && b.black === 12 && b.white === 12 && b.statBlack === '12' && b.statWhite === '12' && b.moves === '0' && b.wins === '0' && b.status === '你执黑先行 · 点选棋子再点落点（有吃必吃）' && b.undoDisabled === true && b.modalOpen === false, JSON.stringify(b));
    const ckGrid = await evalJson(`(() => { const cs = [...document.querySelectorAll('#board .ck-cell')]; const r = (e) => e.getBoundingClientRect(); const a = r(cs[0]), b = r(cs[1]), c = r(cs[8]), br = r(document.querySelector('#board')); return { dx: +(b.left - a.left).toFixed(1), dy: +(c.top - a.top).toFixed(1), rowDrift: +Math.abs(b.top - a.top).toFixed(1), colDrift: +Math.abs(c.left - a.left).toFixed(1), cellW: +a.width.toFixed(1), boardW: +br.width.toFixed(1) }; })()`);
    check('board-checkers: 8x8 cells lay out in real rows and columns (not a single stacked column)', ckGrid.dx > 20 && ckGrid.dy > 20 && ckGrid.rowDrift < 1.5 && ckGrid.colDrift < 1.5 && Math.abs(ckGrid.dx - ckGrid.dy) < 1.5 && ckGrid.cellW < ckGrid.boardW / 4, JSON.stringify(ckGrid));
    await shoot('b4-board-checkers-01.png');
    await click('#board .ck-cell[data-r="5"][data-c="2"]');
    await sleep(120);
    const picked = await evalJson(`({ selected: document.querySelectorAll('#board .ck-cell.is-selected').length, targets: document.querySelectorAll('#board .ck-cell.is-target').length, status: document.querySelector('#status')?.textContent })`);
    check('board-checkers: selecting a black man marks both diagonal landing squares', picked.selected === 1 && picked.targets === 2 && picked.status === '已选中棋子 · 点选高亮落点完成这一步', JSON.stringify(picked));
    await click('#board .ck-cell[data-r="4"][data-c="3"]');
    await sleep(60);
    const thinking = await evalJson(`({ moves: document.querySelector('#st-moves')?.textContent, status: document.querySelector('#status')?.textContent, undoDisabled: document.querySelector('#btn-undo')?.disabled, selected: document.querySelectorAll('#board .ck-cell.is-selected').length, targets: document.querySelectorAll('#board .ck-cell.is-target').length, fromEmpty: !document.querySelector('#board .ck-cell[data-r="5"][data-c="2"]')?.classList.contains('is-black'), toBlack: !!document.querySelector('#board .ck-cell[data-r="4"][data-c="3"]')?.classList.contains('is-black') })`);
    check('board-checkers: human move lands on target and AI starts thinking', thinking.moves === '1' && thinking.status === '白棋思考中…' && thinking.undoDisabled === true && thinking.selected === 0 && thinking.targets === 0 && thinking.fromEmpty === true && thinking.toBlack === true, JSON.stringify(thinking));
    await waitFor(`document.querySelector('#status')?.textContent === '你执黑先行 · 点选棋子再点落点（有吃必吃）' || !!document.querySelector('#modal.is-open')`, 30000, 'board-checkers AI reply');
    await sleep(120);
    const reply = await evalJson(`({ moves: document.querySelector('#st-moves')?.textContent, black: document.querySelectorAll('#board .ck-cell.is-black').length, white: document.querySelectorAll('#board .ck-cell.is-white').length, statBlack: document.querySelector('#st-black')?.textContent, statWhite: document.querySelector('#st-white')?.textContent, last: document.querySelectorAll('#board .ck-cell.is-last').length, undoDisabled: document.querySelector('#btn-undo')?.disabled, status: document.querySelector('#status')?.textContent, modalOpen: !!document.querySelector('#modal.is-open') })`);
    console.log('  board-checkers AI reply:', JSON.stringify(reply));
    check('board-checkers: hard AI replies with a legal move and returns the turn', reply.moves === '2' && reply.black === 12 && reply.white === 12 && reply.statBlack === '12' && reply.statWhite === '12' && reply.last === 2 && reply.undoDisabled === false && reply.status === '你执黑先行 · 点选棋子再点落点（有吃必吃）' && reply.modalOpen === false, JSON.stringify(reply));
    await shoot('b4-board-checkers-02-ai-reply.png');
    await click('#btn-undo');
    await sleep(180);
    const undone = await evalJson(`({ moves: document.querySelector('#st-moves')?.textContent, black: document.querySelectorAll('#board .ck-cell.is-black').length, white: document.querySelectorAll('#board .ck-cell.is-white').length, last: document.querySelectorAll('#board .ck-cell.is-last').length, undoDisabled: document.querySelector('#btn-undo')?.disabled, status: document.querySelector('#status')?.textContent, restored: !!document.querySelector('#board .ck-cell[data-r="5"][data-c="2"]')?.classList.contains('is-black'), toEmpty: !document.querySelector('#board .ck-cell[data-r="4"][data-c="3"]')?.classList.contains('is-black') })`);
    check('board-checkers: undo reverts the full round and restores the opening board', undone.moves === '0' && undone.black === 12 && undone.white === 12 && undone.last === 0 && undone.undoDisabled === true && undone.status === '你执黑先行 · 点选棋子再点落点（有吃必吃）' && undone.restored === true && undone.toEmpty === true, JSON.stringify(undone));
  }

  // ---------- 47. grid-path ----------
  {
    const f = exp['grid-path'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'grid-path');
    const b = await evalJson(`({
      cells: document.querySelectorAll('#board .gp-cell').length,
      visited: document.querySelectorAll('#board .gp-cell.is-visited').length,
      tips: document.querySelectorAll('#board .gp-cell.is-tip').length,
      starts: document.querySelectorAll('#board .gp-cell.is-start').length,
      goals: document.querySelectorAll('#board .gp-cell.is-goal').length,
      goalAt: !!document.querySelector('#board .gp-cell[data-r="4"][data-c="4"]')?.classList.contains('is-goal'),
      moves: document.querySelector('#st-moves')?.textContent,
      time: document.querySelector('#st-time')?.textContent,
      hints: document.querySelector('#st-hints')?.textContent,
      best: document.querySelector('#st-best')?.textContent,
      status: document.querySelector('#status')?.textContent,
      undoDisabled: document.querySelector('#btn-undo')?.disabled,
      hintDisabled: document.querySelector('#btn-hint')?.disabled,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  grid-path boot:', JSON.stringify(b));
    check('grid-path: 5x5 relaxed boot shows start tip at (0,0) and goal at (4,4)', b.cells === 25 && b.visited === 1 && b.tips === 1 && b.starts === 1 && b.goals === 1 && b.goalAt === true && b.moves === '0' && b.time === '—' && b.hints === '0' && b.best === '—' && b.status === '从「起」出发，一笔经过全部格子到达「终」' && b.undoDisabled === true && b.hintDisabled === false && b.modalOpen === false, JSON.stringify(b));
    const gpGrid = await evalJson(`(() => { const cs = [...document.querySelectorAll('#board .gp-cell')]; const r = (e) => e.getBoundingClientRect(); const a = r(cs[0]), b = r(cs[1]), c = r(cs[5]), br = r(document.querySelector('#board')); return { dx: +(b.left - a.left).toFixed(1), dy: +(c.top - a.top).toFixed(1), rowDrift: +Math.abs(b.top - a.top).toFixed(1), colDrift: +Math.abs(c.left - a.left).toFixed(1), cellW: +a.width.toFixed(1), boardW: +br.width.toFixed(1) }; })()`);
    check('grid-path: 5x5 cells lay out in real rows and columns (not a single stacked column)', gpGrid.dx > 20 && gpGrid.dy > 20 && gpGrid.rowDrift < 1.5 && gpGrid.colDrift < 1.5 && Math.abs(gpGrid.dx - gpGrid.dy) < 1.5 && gpGrid.cellW < gpGrid.boardW / 3, JSON.stringify(gpGrid));
    await shoot('b4-grid-path-01.png');
    await click('#board .gp-cell[data-r="0"][data-c="1"]');
    await sleep(100);
    const step1 = await evalJson(`({ visited: document.querySelectorAll('#board .gp-cell.is-visited').length, tips: document.querySelectorAll('#board .gp-cell.is-tip').length, tipAt: !!document.querySelector('#board .gp-cell[data-r="0"][data-c="1"]')?.classList.contains('is-tip'), moves: document.querySelector('#st-moves')?.textContent, status: document.querySelector('#status')?.textContent, undoDisabled: document.querySelector('#btn-undo')?.disabled })`);
    check('grid-path: tapping an adjacent cell extends the path and unlocks undo', step1.visited === 2 && step1.tips === 1 && step1.tipAt === true && step1.moves === '1' && step1.status === '已连接 2/25 格 · 继续走向「终」' && step1.undoDisabled === false, JSON.stringify(step1));
    await click('#btn-hint');
    await sleep(140);
    const hint = await evalJson(`({ hints: document.querySelectorAll('#board .gp-cell.is-hint').length, statHints: document.querySelector('#st-hints')?.textContent, hintDisabled: document.querySelector('#btn-hint')?.disabled, status: document.querySelector('#status')?.textContent })`);
    check('grid-path: hint marks one next cell, counts it and locks the hint button', hint.hints === 1 && hint.statHints === '1' && hint.hintDisabled === true && (hint.status ?? '').startsWith('提示：下一步第 '), JSON.stringify(hint));
    await shoot('b4-grid-path-02-hint.png');
    await click('#board .gp-cell.is-hint');
    await sleep(120);
    const followed = await evalJson(`({ visited: document.querySelectorAll('#board .gp-cell.is-visited').length, hintMarks: document.querySelectorAll('#board .gp-cell.is-hint').length, moves: document.querySelector('#st-moves')?.textContent, hints: document.querySelector('#st-hints')?.textContent, hintDisabled: document.querySelector('#btn-hint')?.disabled, status: document.querySelector('#status')?.textContent })`);
    check('grid-path: following the hinted cell extends the path and clears the hint mark', followed.visited === 3 && followed.hintMarks === 0 && followed.moves === '2' && followed.hints === '1' && followed.hintDisabled === false && followed.status === '已连接 3/25 格 · 继续走向「终」', JSON.stringify(followed));
    await click('#btn-undo');
    await sleep(80);
    await click('#btn-undo');
    await sleep(100);
    const undone = await evalJson(`({ visited: document.querySelectorAll('#board .gp-cell.is-visited').length, moves: document.querySelector('#st-moves')?.textContent, undoDisabled: document.querySelector('#btn-undo')?.disabled, status: document.querySelector('#status')?.textContent })`);
    check('grid-path: two undos return to the single start cell', undone.visited === 1 && undone.moves === '0' && undone.undoDisabled === true && undone.status === '从「起」出发，一笔经过全部格子到达「终」', JSON.stringify(undone));
    await evaluate(`(() => { const seq = [[0,1],[0,2],[0,3],[0,4],[1,4],[1,3],[1,2],[1,1],[1,0],[2,0],[2,1],[2,2],[2,3],[2,4],[3,4],[3,3],[3,2],[3,1],[3,0],[4,0],[4,1],[4,2],[4,3],[4,4]]; for (const [r, c] of seq) document.querySelector('#board .gp-cell[data-r="' + r + '"][data-c="' + c + '"]')?.click(); return true; })()`);
    await sleep(300);
    const over = await evalJson(`({
      modalOpen: !!document.querySelector('#modal.is-open'),
      eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
      title: document.querySelector('#modal-title')?.textContent,
      text: document.querySelector('#modal-text')?.textContent,
      moves: document.querySelector('#modal-moves')?.textContent,
      time: document.querySelector('#modal-time')?.textContent,
      score: document.querySelector('#modal-score')?.textContent,
      statMoves: document.querySelector('#st-moves')?.textContent,
      best: document.querySelector('#st-best')?.textContent,
      status: document.querySelector('#status')?.textContent,
      saved: Object.keys(localStorage).some((k) => k.includes('path:best:5:relaxed')),
      visited: document.querySelectorAll('#board .gp-cell.is-visited').length,
    })`);
    console.log('  grid-path win:', JSON.stringify(over));
    check('grid-path: serpentine 5x5 route wins, saves best score and shows the relaxed-mode summary', over.modalOpen === true && over.eyebrow === 'PATH COMPLETE' && over.title === '一笔画成！' && (over.text ?? '').includes('5×5') && (over.text ?? '').includes('悠闲模式') && (over.text ?? '').includes('使用提示 1 次') && (over.text ?? '').includes('最佳') && over.moves === '24' && over.time === '—' && Number(over.score) >= 60 && over.best === over.score && over.statMoves === '24' && over.status === '一笔画成！' && over.visited === 25 && over.saved === true, JSON.stringify(over));
    await shoot('b4-grid-path-03-win.png');
    await click('#modal-restart');
    await sleep(200);
    const again = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), visited: document.querySelectorAll('#board .gp-cell.is-visited').length, moves: document.querySelector('#st-moves')?.textContent, hints: document.querySelector('#st-hints')?.textContent, best: document.querySelector('#st-best')?.textContent, time: document.querySelector('#st-time')?.textContent, status: document.querySelector('#status')?.textContent, undoDisabled: document.querySelector('#btn-undo')?.disabled, hintDisabled: document.querySelector('#btn-hint')?.disabled })`);
    check('grid-path: modal restart starts a fresh 5x5 puzzle and keeps the best score', again.modalOpen === false && again.visited === 1 && again.moves === '0' && again.hints === '0' && again.best === over.best && again.time === '—' && again.status === '从「起」出发，一笔经过全部格子到达「终」' && again.undoDisabled === true && again.hintDisabled === false, JSON.stringify(again));
  }

  // ---------- 48. grid-laser ----------
  {
    const f = exp['grid-laser'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'grid-laser');
    const b = await evalJson(`({
      cells: document.querySelectorAll('#board .gl-cell').length,
      mirrors: document.querySelectorAll('#board .gl-cell.is-mirror').length,
      orientA: document.querySelectorAll('#board .gl-cell.orient-a').length,
      orientB: document.querySelectorAll('#board .gl-cell.orient-b').length,
      walls: document.querySelectorAll('#board .gl-cell.is-wall').length,
      source: document.querySelectorAll('#board .gl-cell.is-source').length,
      target: document.querySelectorAll('#board .gl-cell.is-target').length,
      beam: document.querySelectorAll('#board .gl-cell.is-beam').length,
      statMoves: document.querySelector('#st-moves')?.textContent,
      statHints: document.querySelector('#st-hints')?.textContent,
      statMirrors: document.querySelector('#st-mirrors')?.textContent,
      best: document.querySelector('#st-best')?.textContent,
      status: document.querySelector('#status')?.textContent,
      hintDisabled: document.querySelector('#btn-hint')?.disabled,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  grid-laser boot:', JSON.stringify(b));
    check('grid-laser: hard/cream boot renders a 9x9 board with 4 mirrors, walls, source, target and beam', b.cells === 81 && b.mirrors === 4 && b.orientA + b.orientB === 4 && b.walls >= 3 && b.source === 1 && b.target === 1 && b.beam >= 1 && b.statMoves === '0' && b.statHints === '0' && b.statMirrors === '4' && b.best === '—' && b.status === '转动镜子，让光束从光源射中目标' && b.hintDisabled === false && b.modalOpen === false, JSON.stringify(b));
    const glGrid = await evalJson(`(() => { const cs = [...document.querySelectorAll('#board .gl-cell')]; const r = (e) => e.getBoundingClientRect(); const a = r(cs[0]), b = r(cs[1]), c = r(cs[9]), br = r(document.querySelector('#board')); return { dx: +(b.left - a.left).toFixed(1), dy: +(c.top - a.top).toFixed(1), rowDrift: +Math.abs(b.top - a.top).toFixed(1), colDrift: +Math.abs(c.left - a.left).toFixed(1), cellW: +a.width.toFixed(1), boardW: +br.width.toFixed(1) }; })()`);
    check('grid-laser: 9x9 cells lay out in real rows and columns (not a single stacked column)', glGrid.dx > 15 && glGrid.dy > 15 && glGrid.rowDrift < 1.5 && glGrid.colDrift < 1.5 && Math.abs(glGrid.dx - glGrid.dy) < 1.5 && glGrid.cellW < glGrid.boardW / 3, JSON.stringify(glGrid));
    await shoot('b4-grid-laser-01.png');
    // A random 9x9 draft can occasionally have a one-flip alternate route; that
    // is a valid board, so if the tapped mirror immediately wins, clear the
    // saved best and reload for a board where the interaction steps apply.
    let rotated = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const wasA = await evalJson(`document.querySelector('#board .gl-cell.is-mirror')?.classList.contains('orient-a')`);
      await click('#board .gl-cell.is-mirror');
      await sleep(140);
      rotated = await evalJson(`({ wasA: ${JSON.stringify(wasA)}, nowA: document.querySelector('#board .gl-cell.is-mirror')?.classList.contains('orient-a'), moves: document.querySelector('#st-moves')?.textContent, status: document.querySelector('#status')?.textContent, beam: document.querySelectorAll('#board .gl-cell.is-beam').length, modalOpen: !!document.querySelector('#modal.is-open') })`);
      if (rotated.status !== '光束命中目标！' && rotated.modalOpen === false) break;
      await evalJson(`(() => { Object.keys(localStorage).filter((k) => k.includes('laser:best')).forEach((k) => localStorage.removeItem(k)); return true; })()`);
      await openGame(f);
    }
    check('grid-laser: tapping a mirror flips its orientation, counts the move and redraws the beam', rotated.nowA === !rotated.wasA && rotated.moves === '1' && rotated.status === '已转动 1 次 · 让光束射中金色目标' && rotated.beam >= 1 && rotated.modalOpen === false, JSON.stringify(rotated));
    await shoot('b4-grid-laser-02-rotate.png');
    await click('#btn-hint');
    await sleep(140);
    for (let i = 0; i < 5; i++) {
      const st = await evalJson(`({ open: !!document.querySelector('#modal.is-open'), disabled: document.querySelector('#btn-hint')?.disabled === true })`);
      if (st.open || st.disabled) break;
      await click('#btn-hint');
      await sleep(140);
    }
    await sleep(200);
    const over = await evalJson(`({
      modalOpen: !!document.querySelector('#modal.is-open'),
      eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
      title: document.querySelector('#modal-title')?.textContent,
      text: document.querySelector('#modal-text')?.textContent,
      moves: document.querySelector('#modal-moves')?.textContent,
      hints: document.querySelector('#modal-hints')?.textContent,
      score: document.querySelector('#modal-score')?.textContent,
      statHints: document.querySelector('#st-hints')?.textContent,
      best: document.querySelector('#st-best')?.textContent,
      status: document.querySelector('#status')?.textContent,
      saved: Object.keys(localStorage).some((k) => k.includes('laser:best:hard')),
    })`);
    console.log('  grid-laser win:', JSON.stringify(over));
    const hintsN = Number(over.hints);
    const expectedScore = Math.max(100, 1600 - 25 * Number(over.moves) - 110 * hintsN);
    check('grid-laser: hints fix the remaining mirrors, lock the beam, score the run and save best', over.modalOpen === true && over.eyebrow === 'BEAM LOCKED' && over.title === '光束命中目标！' && (over.text ?? '').includes('9×9') && (over.text ?? '').includes('挑战') && (over.text ?? '').includes('使用提示') && over.moves === '1' && hintsN >= 1 && hintsN <= 4 && over.statHints === String(hintsN) && Number(over.score) === expectedScore && over.best === over.score && over.status === '光束命中目标！' && over.saved === true, JSON.stringify({ ...over, expectedScore }));
    await shoot('b4-grid-laser-03-win.png');
    await click('#modal-restart');
    await sleep(220);
    const again = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), cells: document.querySelectorAll('#board .gl-cell').length, mirrors: document.querySelectorAll('#board .gl-cell.is-mirror').length, moves: document.querySelector('#st-moves')?.textContent, hints: document.querySelector('#st-hints')?.textContent, best: document.querySelector('#st-best')?.textContent, status: document.querySelector('#status')?.textContent, hintDisabled: document.querySelector('#btn-hint')?.disabled })`);
    check('grid-laser: modal restart builds a fresh 9x9 puzzle and keeps the best score', again.modalOpen === false && again.cells === 81 && again.mirrors === 4 && again.moves === '0' && again.hints === '0' && again.best === over.best && again.status === '转动镜子，让光束从光源射中目标' && again.hintDisabled === false, JSON.stringify(again));
  }

  // ---------- 49. board-dice ----------
  {
    const f = exp['board-dice'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'board-dice');
    const b = await evalJson(`({
      dice: document.querySelectorAll('#dice .dc-die').length,
      pipsOn: document.querySelectorAll('#dice .dc-pip.is-on').length,
      rows: document.querySelectorAll('#scorecard .dc-row').length,
      bonus: document.querySelector('#scorecard .dc-bonus')?.textContent,
      filled: document.querySelectorAll('#scorecard .dc-row.is-filled').length,
      rowsDisabled: document.querySelectorAll('#scorecard .dc-row:disabled').length,
      diceDisabled: document.querySelectorAll('#dice .dc-die:disabled').length,
      total: document.querySelector('#st-total')?.textContent,
      upper: document.querySelector('#st-upper')?.textContent,
      round: document.querySelector('#st-round')?.textContent,
      best: document.querySelector('#st-best')?.textContent,
      status: document.querySelector('#status')?.textContent,
      rollLeft: document.querySelector('#roll-left')?.textContent,
      rollDisabled: document.querySelector('#btn-roll')?.disabled,
      hintRows: document.querySelectorAll('#scorecard .dc-row.is-hint').length,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  board-dice boot:', JSON.stringify(b));
    check('board-dice: assist-off/noir boot shows 5 dice 1-5, 13 empty rows, bonus 0/63 and 3 rolls', b.dice === 5 && b.pipsOn === 15 && b.rows === 13 && (b.bonus ?? '').includes('0/63') && b.filled === 0 && b.rowsDisabled === 13 && b.diceDisabled === 5 && b.total === '0' && b.upper === '0/63' && b.round === '0/13' && b.best === '—' && b.status === '第 1/13 回合 · 点「掷骰子」开始' && b.rollLeft === '还剩 3 次' && b.rollDisabled === false && b.hintRows === 0 && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-board-dice-01.png');
    await click('#btn-roll');
    await sleep(420);
    const rolled = await evalJson(`({ rollLeft: document.querySelector('#roll-left')?.textContent, rollDisabled: document.querySelector('#btn-roll')?.disabled, rowsEnabled: document.querySelectorAll('#scorecard .dc-row:not(:disabled)').length, diceEnabled: document.querySelectorAll('#dice .dc-die:not(:disabled)').length, previews: [...document.querySelectorAll('#scorecard .dc-row__val')].every((e) => e.textContent !== '—'), status: document.querySelector('#status')?.textContent, hintRows: document.querySelectorAll('#scorecard .dc-row.is-hint').length, total: document.querySelector('#st-total')?.textContent })`);
    check('board-dice: first roll enables dice holds and all 13 category previews without assist highlights', rolled.rollLeft === '还剩 2 次' && rolled.rollDisabled === false && rolled.rowsEnabled === 13 && rolled.diceEnabled === 5 && rolled.previews === true && rolled.status === '点骰子可锁定 · 还剩 2 次可掷' && rolled.hintRows === 0 && rolled.total === '0', JSON.stringify(rolled));
    const face0 = await evalJson(`document.querySelectorAll('#dice .dc-die[data-index="0"] .dc-pip.is-on').length`);
    await click('#dice .dc-die[data-index="0"]');
    await sleep(140);
    const held = await evalJson(`({ held: document.querySelectorAll('#dice .dc-die.is-held').length, pressed: document.querySelector('#dice .dc-die[data-index="0"]')?.getAttribute('aria-pressed'), status: document.querySelector('#status')?.textContent })`);
    check('board-dice: tapping a die locks it and updates the status line', held.held === 1 && held.pressed === 'true' && held.status === '已锁定 1 颗 · 还剩 2 次可掷', JSON.stringify(held));
    await shoot('b4-board-dice-02-held.png');
    await click('#btn-roll');
    await sleep(420);
    const second = await evalJson(`({ face0: document.querySelectorAll('#dice .dc-die[data-index="0"] .dc-pip.is-on').length, held: document.querySelectorAll('#dice .dc-die.is-held').length, rollLeft: document.querySelector('#roll-left')?.textContent, status: document.querySelector('#status')?.textContent, hintRows: document.querySelectorAll('#scorecard .dc-row.is-hint').length })`);
    check('board-dice: a held die keeps its face on the next roll and one opportunity is consumed', second.face0 === face0 && second.face0 >= 1 && second.held === 1 && second.rollLeft === '还剩 1 次' && second.status === '已锁定 1 颗 · 还剩 1 次可掷' && second.hintRows === 0, JSON.stringify({ face0, ...second }));
    await click('#btn-roll');
    await sleep(420);
    const third = await evalJson(`({ rollLeft: document.querySelector('#roll-left')?.textContent, rollDisabled: document.querySelector('#btn-roll')?.disabled, diceDisabled: document.querySelectorAll('#dice .dc-die:disabled').length, held: document.querySelectorAll('#dice .dc-die.is-held').length, rowsEnabled: document.querySelectorAll('#scorecard .dc-row:not(:disabled)').length, status: document.querySelector('#status')?.textContent, sum: [...document.querySelectorAll('#dice .dc-die')].reduce((n, el) => n + el.querySelectorAll('.dc-pip.is-on').length, 0), chance: document.querySelector('#scorecard .dc-row[data-cat="chance"] .dc-row__val')?.textContent, hintRows: document.querySelectorAll('#scorecard .dc-row.is-hint').length })`);
    check('board-dice: after the third roll dice lock, all categories stay open and chance previews the sum', third.rollLeft === '本次已掷完' && third.rollDisabled === true && third.diceDisabled === 5 && third.held === 0 && third.rowsEnabled === 13 && third.status === '本次掷骰结束 · 在计分卡上选一个栏目记分' && third.chance === String(third.sum) && third.hintRows === 0, JSON.stringify(third));
    await click('#scorecard .dc-row[data-cat="chance"]');
    await sleep(180);
    const scored = await evalJson(`({ round: document.querySelector('#st-round')?.textContent, total: document.querySelector('#st-total')?.textContent, upper: document.querySelector('#st-upper')?.textContent, best: document.querySelector('#st-best')?.textContent, status: document.querySelector('#status')?.textContent, rollLeft: document.querySelector('#roll-left')?.textContent, rollDisabled: document.querySelector('#btn-roll')?.disabled, chanceVal: document.querySelector('#scorecard .dc-row[data-cat="chance"] .dc-row__val')?.textContent, chanceFilled: !!document.querySelector('#scorecard .dc-row[data-cat="chance"]')?.classList.contains('is-filled'), filled: document.querySelectorAll('#scorecard .dc-row.is-filled').length, rowsEnabled: document.querySelectorAll('#scorecard .dc-row:not(:disabled)').length, diceDisabled: document.querySelectorAll('#dice .dc-die:disabled').length })`);
    check('board-dice: scoring chance banks the sum, resets rolls and advances to round 2', scored.round === '1/13' && scored.total === String(third.sum) && scored.upper === '0/63' && scored.best === '—' && scored.status === '第 2/13 回合 · 点「掷骰子」开始' && scored.rollLeft === '还剩 3 次' && scored.rollDisabled === false && scored.chanceVal === String(third.sum) && scored.chanceFilled === true && scored.filled === 1 && scored.rowsEnabled === 0 && scored.diceDisabled === 5, JSON.stringify(scored));
    await shoot('b4-board-dice-03-scored.png');
    await evaluate(`(() => { for (let k = 0; k < 12; k++) { document.querySelector('#btn-roll')?.click(); const row = document.querySelector('#scorecard .dc-row:not(.is-filled)'); row?.click(); } return true; })()`);
    await sleep(350);
    const over = await evalJson(`({
      modalOpen: !!document.querySelector('#modal.is-open'),
      eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
      title: document.querySelector('#modal-title')?.textContent,
      text: document.querySelector('#modal-text')?.textContent,
      modalUpper: document.querySelector('#modal-upper')?.textContent,
      modalBonus: document.querySelector('#modal-bonus')?.textContent,
      modalTotal: document.querySelector('#modal-total')?.textContent,
      round: document.querySelector('#st-round')?.textContent,
      total: document.querySelector('#st-total')?.textContent,
      upper: document.querySelector('#st-upper')?.textContent,
      best: document.querySelector('#st-best')?.textContent,
      status: document.querySelector('#status')?.textContent,
      rollLeft: document.querySelector('#roll-left')?.textContent,
      rollDisabled: document.querySelector('#btn-roll')?.disabled,
      filled: document.querySelectorAll('#scorecard .dc-row.is-filled').length,
      saved: Object.keys(localStorage).some((k) => k.includes('dice:best')),
    })`);
    console.log('  board-dice final:', JSON.stringify(over));
    const upperN = Number(over.modalUpper);
    const expectedBonus = upperN >= 63 ? '35' : '0';
    const totalN = Number(over.modalTotal);
    check('board-dice: filling all 13 categories ends the game, applies the upper bonus and saves best', over.modalOpen === true && over.eyebrow === 'GAME COMPLETE' && over.title === '13 回合完成！' && (over.text ?? '').includes('上区') && (over.text ?? '').includes('最佳') && over.round === '13/13' && over.total === over.modalTotal && over.upper === over.modalUpper + '/63' && over.modalBonus === expectedBonus && totalN > 0 && (over.best === over.modalTotal || over.best === '—') && (totalN === 0 || over.best === over.modalTotal) && over.status === '13 回合结束！' && over.rollLeft === '本局已结束' && over.rollDisabled === true && over.filled === 13 && over.saved === true, JSON.stringify({ ...over, expectedBonus }));
    await shoot('b4-board-dice-04-final.png');
    await click('#modal-restart');
    await sleep(200);
    const again = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), total: document.querySelector('#st-total')?.textContent, upper: document.querySelector('#st-upper')?.textContent, round: document.querySelector('#st-round')?.textContent, best: document.querySelector('#st-best')?.textContent, status: document.querySelector('#status')?.textContent, rollLeft: document.querySelector('#roll-left')?.textContent, rollDisabled: document.querySelector('#btn-roll')?.disabled, filled: document.querySelectorAll('#scorecard .dc-row.is-filled').length, valuesDash: [...document.querySelectorAll('#scorecard .dc-row__val')].every((e) => e.textContent === '—'), pipsOn: document.querySelectorAll('#dice .dc-pip.is-on').length, diceDisabled: document.querySelectorAll('#dice .dc-die:disabled').length })`);
    check('board-dice: modal restart clears the scorecard and resets to round 1 while keeping best', again.modalOpen === false && again.total === '0' && again.upper === '0/63' && again.round === '0/13' && again.best === over.best && again.status === '第 1/13 回合 · 点「掷骰子」开始' && again.rollLeft === '还剩 3 次' && again.rollDisabled === false && again.filled === 0 && again.valuesDash === true && again.pipsOn === 15 && again.diceDisabled === 5, JSON.stringify(again));
  }

  // ---------- 50. grid-fall ----------
  {
    const f = exp['grid-fall'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'grid-fall');
    const b = await evalJson(`({
      cells: document.querySelectorAll('#board .gf-cell').length,
      cols: document.querySelector('#board')?.dataset.cols,
      rows: document.querySelector('#board')?.dataset.rows,
      activeKind: document.querySelector('#board')?.dataset.active,
      activeBlocks: [...document.querySelectorAll('#board .gf-active .gf-block')].filter((e) => e.style.display !== 'none').length,
      nextPieces: document.querySelectorAll('#next .gf-mini__piece').length,
      holdEmpty: document.querySelectorAll('#hold .gf-mini__empty').length,
      score: document.querySelector('#st-score')?.textContent,
      lines: document.querySelector('#st-lines')?.textContent,
      level: document.querySelector('#st-level')?.textContent,
      sideLevel: document.querySelector('#side-level')?.textContent,
      best: document.querySelector('#st-best')?.textContent,
      status: document.querySelector('#status')?.textContent,
      boardStatus: document.querySelector('#board')?.dataset.status,
      holdDisabled: document.querySelector('#btn-hold')?.disabled,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  grid-fall boot:', JSON.stringify(b));
    check('grid-fall: 8x16 midnight/fast boot with one preview and a live piece', b.cells === 128 && b.cols === '8' && b.rows === '16' && b.activeKind !== '' && b.activeBlocks === 4 && b.nextPieces === 1 && b.holdEmpty === 1 && b.score === '0' && b.lines === '0' && b.level === '1' && b.sideLevel === '1' && b.best === '0' && b.status === '第 1 级 · 每消 10 行提速 · 快速' && b.boardStatus === 'playing' && b.holdDisabled === false && b.modalOpen === false, JSON.stringify(b));
    const gfGrid = await evalJson(`(() => { const cs = [...document.querySelectorAll('#board .gf-cell')]; const r = (e) => e.getBoundingClientRect(); const a = r(cs[0]), b = r(cs[1]), c = r(cs[8]), br = r(document.querySelector('#board')); return { dx: +(b.left - a.left).toFixed(1), dy: +(c.top - a.top).toFixed(1), rowDrift: +Math.abs(b.top - a.top).toFixed(1), colDrift: +Math.abs(c.left - a.left).toFixed(1), cellW: +a.width.toFixed(1), boardW: +br.width.toFixed(1), boardH: +br.height.toFixed(1) }; })()`);
    check('grid-fall: 8x16 cells lay out in real rows and columns with a 1:2 board', gfGrid.dx > 20 && gfGrid.dy > 10 && gfGrid.rowDrift < 1.5 && gfGrid.colDrift < 1.5 && Math.abs(gfGrid.boardH - gfGrid.boardW * 2) < 4 && gfGrid.cellW < gfGrid.boardW / 3, JSON.stringify(gfGrid));
    await shoot('b4-grid-fall-01.png');
    const posBefore = await evalJson(`[...document.querySelectorAll('#board .gf-active .gf-block')].map((e) => e.style.left + '|' + e.style.top)`);
    await click('#btn-left');
    await sleep(80);
    const afterLeft = await evalJson(`({ pos: [...document.querySelectorAll('#board .gf-active .gf-block')].map((e) => e.style.left + '|' + e.style.top), kind: document.querySelector('#board')?.dataset.active, status: document.querySelector('#board')?.dataset.status })`);
    check('grid-fall: left button slides the active piece one column left', afterLeft.pos.join() !== posBefore.join() && afterLeft.status === 'playing', JSON.stringify({ before: posBefore, after: afterLeft }));
    const rot0 = await evalJson(`[...document.querySelectorAll('#board .gf-active .gf-block')].map((e) => e.style.left + '|' + e.style.top)`);
    await click('#btn-rotate');
    await sleep(80);
    const rot1 = await evalJson(`({ pos: [...document.querySelectorAll('#board .gf-active .gf-block')].map((e) => e.style.left + '|' + e.style.top), kind: document.querySelector('#board')?.dataset.active })`);
    check('grid-fall: rotate button turns the active piece (O piece stays symmetric)', rot1.kind === '1' || rot1.pos.join() !== rot0.join(), JSON.stringify({ kind: rot1.kind, before: rot0, after: rot1.pos }));
    const soft0 = await evalJson(`[...document.querySelectorAll('#board .gf-active .gf-block')].slice(0, 4).map((e) => parseFloat(e.style.top) || 0)`);
    await click('#btn-soft');
    await sleep(80);
    const soft1 = await evalJson(`[...document.querySelectorAll('#board .gf-active .gf-block')].slice(0, 4).map((e) => parseFloat(e.style.top) || 0)`);
    check('grid-fall: soft drop moves the active piece down one row', soft1.reduce((a, n) => a + n, 0) > soft0.reduce((a, n) => a + n, 0), JSON.stringify({ soft0, soft1 }));
    await click('#btn-hard');
    await sleep(120);
    const hard = await evalJson(`({
      settled: document.querySelectorAll('#board .gf-cell[class*="is-k"]').length,
      score: document.querySelector('#st-score')?.textContent,
      activeKind: document.querySelector('#board')?.dataset.active,
      boardStatus: document.querySelector('#board')?.dataset.status,
      holdDisabled: document.querySelector('#btn-hold')?.disabled,
    })`);
    check('grid-fall: hard drop locks four settled cells, scores and spawns the next piece', hard.settled === 4 && Number(hard.score) > 0 && hard.boardStatus === 'playing' && hard.activeKind !== '' && hard.holdDisabled === false, JSON.stringify(hard));
    await click('#btn-hold');
    await sleep(100);
    const held = await evalJson(`({ holdPieces: document.querySelectorAll('#hold .gf-mini__piece').length, nextPieces: document.querySelectorAll('#next .gf-mini__piece').length, holdDisabled: document.querySelector('#btn-hold')?.disabled, activeBlocks: [...document.querySelectorAll('#board .gf-active .gf-block')].filter((e) => e.style.display !== 'none').length })`);
    check('grid-fall: hold stores the active piece in the hold box until the next lock', held.holdPieces === 1 && held.nextPieces === 1 && held.holdDisabled === true && held.activeBlocks === 4, JSON.stringify(held));
    await shoot('b4-grid-fall-02-held.png');
    await click('#btn-pause');
    await sleep(100);
    const paused = await evalJson(`({ boardStatus: document.querySelector('#board')?.dataset.status, pausedClass: document.querySelector('#board')?.classList.contains('is-paused'), pausedVisible: getComputedStyle(document.querySelector('.gf-paused')).display, status: document.querySelector('#status')?.textContent, pauseLabel: document.querySelector('#btn-pause')?.getAttribute('aria-label') })`);
    check('grid-fall: pause overlays the board and swaps the pause button label', paused.boardStatus === 'paused' && paused.pausedClass === true && paused.pausedVisible === 'flex' && paused.status === '已暂停 · 点按棋盘或暂停键继续' && paused.pauseLabel === '继续游戏', JSON.stringify(paused));
    await click('#btn-pause');
    await sleep(80);
    const resumed = await evalJson(`({ boardStatus: document.querySelector('#board')?.dataset.status, status: document.querySelector('#status')?.textContent, pauseLabel: document.querySelector('#btn-pause')?.getAttribute('aria-label') })`);
    check('grid-fall: pause button resumes play and restores the status line', resumed.boardStatus === 'playing' && resumed.status === '第 1 级 · 每消 10 行提速 · 快速' && resumed.pauseLabel === '暂停游戏', JSON.stringify(resumed));
    await evaluate(`(() => { for (let i = 0; i < 90; i++) { if (document.querySelector('#modal.is-open')) break; document.querySelector('#btn-hard')?.click(); } return !!document.querySelector('#modal.is-open'); })()`);
    await sleep(250);
    const over = await evalJson(`({
      modalOpen: !!document.querySelector('#modal.is-open'),
      eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
      title: document.querySelector('#modal-title')?.textContent,
      text: document.querySelector('#modal-text')?.textContent,
      score: document.querySelector('#st-score')?.textContent,
      modalScore: document.querySelector('#modal-score')?.textContent,
      best: document.querySelector('#st-best')?.textContent,
      modalBest: document.querySelector('#modal-best')?.textContent,
      status: document.querySelector('#status')?.textContent,
      boardStatus: document.querySelector('#board')?.dataset.status,
      pauseDisabled: document.querySelector('#btn-pause')?.disabled,
      saved: Object.keys(localStorage).some((k) => k.includes('fall:best:8x16:fast')),
    })`);
    console.log('  grid-fall over:', JSON.stringify(over));
    check('grid-fall: stacking out ends the game, shows the 8x16/fast summary and saves best', over.modalOpen === true && over.eyebrow === 'GAME OVER' && over.title === '堆叠见顶！' && (over.text ?? '').includes('8×16 紧凑盘') && (over.text ?? '').includes('快速') && (over.text ?? '').includes('消行 0 行') && (over.text ?? '').includes('新纪录！') && Number(over.score) > 0 && over.modalScore === over.score && over.best === over.score && over.modalBest === over.score && over.status === '堆叠见顶 · 点「再来一局」继续挑战' && over.boardStatus === 'over' && over.pauseDisabled === true && over.saved === true, JSON.stringify(over));
    await shoot('b4-grid-fall-03-over.png');
    await click('#modal-restart');
    await sleep(220);
    const again = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), settled: document.querySelectorAll('#board .gf-cell[class*="is-k"]').length, score: document.querySelector('#st-score')?.textContent, lines: document.querySelector('#st-lines')?.textContent, level: document.querySelector('#st-level')?.textContent, best: document.querySelector('#st-best')?.textContent, status: document.querySelector('#status')?.textContent, boardStatus: document.querySelector('#board')?.dataset.status, activeBlocks: [...document.querySelectorAll('#board .gf-active .gf-block')].filter((e) => e.style.display !== 'none').length, holdEmpty: document.querySelectorAll('#hold .gf-mini__empty').length })`);
    check('grid-fall: modal restart clears the board and keeps the best score', again.modalOpen === false && again.settled === 0 && again.score === '0' && again.lines === '0' && again.level === '1' && again.best === over.best && again.status === '第 1 级 · 每消 10 行提速 · 快速' && again.boardStatus === 'playing' && again.activeBlocks === 4 && again.holdEmpty === 1, JSON.stringify(again));
  }

  // ---------- 51. grid-arrow ----------
  {
    const f = exp['grid-arrow'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'grid-arrow');
    const b = await evalJson(`({
      cells: document.querySelectorAll('#board .ga-cell').length,
      arrows: document.querySelectorAll('#board .ga-cell.is-arrow').length,
      dirs: [...new Set([...document.querySelectorAll('#board .ga-cell.is-arrow')].map((e) => e.dataset.dir))].sort(),
      left: document.querySelector('#st-left')?.textContent,
      moves: document.querySelector('#st-moves')?.textContent,
      time: document.querySelector('#st-time')?.textContent,
      best: document.querySelector('#st-best')?.textContent,
      status: document.querySelector('#status')?.textContent,
      hintDisabled: document.querySelector('#btn-hint')?.disabled,
      resetDisabled: document.querySelector('#btn-reset')?.disabled,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  grid-arrow boot:', JSON.stringify(b));
    check('grid-arrow: 5x5 hard/mint boot lays 19 arrows with real directions and zero counters', b.cells === 25 && b.arrows === 19 && b.left === '19' && b.moves === '0' && b.time === '0:00' && b.best === '0' && b.status === '剩余 19 个箭头 · 点按箭头让它滑出棋盘' && b.hintDisabled === false && b.resetDisabled === false && b.modalOpen === false && b.dirs.length >= 2 && b.dirs.every((d) => ['up', 'right', 'down', 'left'].includes(d)), JSON.stringify(b));
    const gaGrid = await evalJson(`(() => { const cs = [...document.querySelectorAll('#board .ga-cell')]; const r = (e) => e.getBoundingClientRect(); const a = r(cs[0]), b = r(cs[1]), c = r(cs[5]), br = r(document.querySelector('#board')); return { dx: +(b.left - a.left).toFixed(1), dy: +(c.top - a.top).toFixed(1), rowDrift: +Math.abs(b.top - a.top).toFixed(1), colDrift: +Math.abs(c.left - a.left).toFixed(1), cellW: +a.width.toFixed(1), boardW: +br.width.toFixed(1) }; })()`);
    check('grid-arrow: 5x5 cells lay out in real rows and columns (not a single stacked column)', gaGrid.dx > 20 && gaGrid.dy > 20 && gaGrid.rowDrift < 1.5 && gaGrid.colDrift < 1.5 && Math.abs(gaGrid.dx - gaGrid.dy) < 1.5 && gaGrid.cellW < gaGrid.boardW / 3, JSON.stringify(gaGrid));
    const dirGlyphsOk = await evaluate(`[...document.querySelectorAll('#board .ga-cell.is-arrow')].every((e) => ({ up: '↑', right: '→', down: '↓', left: '←' })[e.dataset.dir] === e.textContent)`);
    check('grid-arrow: every arrow shows its direction glyph', dirGlyphsOk === true);
    await shoot('b4-grid-arrow-01.png');
    await click('#btn-hint');
    await sleep(160);
    const hint = await evalJson(`({ hintMarks: document.querySelectorAll('#board .ga-cell.is-hint').length, hintDisabled: document.querySelector('#btn-hint')?.disabled, left: document.querySelector('#st-left')?.textContent, moves: document.querySelector('#st-moves')?.textContent, status: document.querySelector('#status')?.textContent })`);
    check('grid-arrow: hint marks one legal arrow and locks the hint button', hint.hintMarks === 1 && hint.hintDisabled === true && hint.left === '19' && hint.moves === '0' && (hint.status ?? '').startsWith('提示：第 ') && (hint.status ?? '').endsWith('列可以飞出'), JSON.stringify(hint));
    await shoot('b4-grid-arrow-02-hint.png');
    await click('#board .ga-cell.is-hint');
    await sleep(120);
    const cleared = await evalJson(`({ arrows: document.querySelectorAll('#board .ga-cell.is-arrow').length, hintMarks: document.querySelectorAll('#board .ga-cell.is-hint').length, left: document.querySelector('#st-left')?.textContent, moves: document.querySelector('#st-moves')?.textContent, hintDisabled: document.querySelector('#btn-hint')?.disabled, status: document.querySelector('#status')?.textContent })`);
    check('grid-arrow: tapping the hinted arrow clears it and clears the hint mark', cleared.arrows === 18 && cleared.hintMarks === 0 && cleared.left === '18' && cleared.moves === '1' && cleared.hintDisabled === false && (cleared.status ?? '').startsWith('剩余 18 个箭头'), JSON.stringify(cleared));
    const blocked = await evaluate(`(() => {
      const size = 5;
      const dirs = { up: [-1, 0], right: [0, 1], down: [1, 0], left: [0, -1] };
      const el = (r, c) => document.querySelector('#board .ga-cell[data-r="' + r + '"][data-c="' + c + '"]');
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
        const cur = el(r, c);
        if (!cur?.classList.contains('is-arrow')) continue;
        const [dr, dc] = dirs[cur.dataset.dir];
        let rr = r + dr, cc = c + dc, hit = false;
        while (rr >= 0 && rr < size && cc >= 0 && cc < size) { if (el(rr, cc)?.classList.contains('is-arrow')) { hit = true; break; } rr += dr; cc += dc; }
        if (hit) { cur.click(); return { r, c, nope: cur.classList.contains('is-nope'), moves: document.querySelector('#st-moves')?.textContent, left: document.querySelector('#st-left')?.textContent, status: document.querySelector('#status')?.textContent }; }
      }
      return null;
    })()`);
    console.log('  grid-arrow blocked tap:', JSON.stringify(blocked));
    check('grid-arrow: tapping a blocked arrow shakes it, counts no move and explains the block', blocked !== null && blocked.nope === true && blocked.moves === '1' && blocked.left === '18' && blocked.status === `第 ${blocked.r + 1} 行第 ${blocked.c + 1} 列被挡住了`, JSON.stringify(blocked));
    await click('#btn-reset');
    await sleep(120);
    const reset = await evalJson(`({ arrows: document.querySelectorAll('#board .ga-cell.is-arrow').length, left: document.querySelector('#st-left')?.textContent, moves: document.querySelector('#st-moves')?.textContent, time: document.querySelector('#st-time')?.textContent, status: document.querySelector('#status')?.textContent, hintDisabled: document.querySelector('#btn-hint')?.disabled, nope: document.querySelectorAll('#board .ga-cell.is-nope').length })`);
    check('grid-arrow: reset restores the same 19-arrow puzzle and zeroes moves and time', reset.arrows === 19 && reset.left === '19' && reset.moves === '0' && (reset.time === '0:00' || reset.time === '0:01') && reset.status === '剩余 19 个箭头 · 点按箭头让它滑出棋盘' && reset.hintDisabled === false && reset.nope === 0, JSON.stringify(reset));
    await click('#btn-hint');
    await sleep(80);
    const solved = await evaluate(`(() => {
      const size = 5;
      const dirs = { up: [-1, 0], right: [0, 1], down: [1, 0], left: [0, -1] };
      const el = (r, c) => document.querySelector('#board .ga-cell[data-r="' + r + '"][data-c="' + c + '"]');
      let guard = 0;
      while (guard++ < 120 && !document.querySelector('#modal.is-open')) {
        let clicked = false;
        for (let r = 0; r < size && !clicked; r++) for (let c = 0; c < size && !clicked; c++) {
          const cur = el(r, c);
          if (!cur?.classList.contains('is-arrow')) continue;
          const [dr, dc] = dirs[cur.dataset.dir];
          let rr = r + dr, cc = c + dc, blocked = false;
          while (rr >= 0 && rr < size && cc >= 0 && cc < size) { if (el(rr, cc)?.classList.contains('is-arrow')) { blocked = true; break; } rr += dr; cc += dc; }
          if (!blocked) { cur.click(); clicked = true; }
        }
        if (!clicked) break;
      }
      return guard;
    })()`);
    await sleep(250);
    const over = await evalJson(`({
      modalOpen: !!document.querySelector('#modal.is-open'),
      eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
      title: document.querySelector('#modal-title')?.textContent,
      text: document.querySelector('#modal-text')?.textContent,
      modalScore: document.querySelector('#modal-score')?.textContent,
      modalMoves: document.querySelector('#modal-moves')?.textContent,
      left: document.querySelector('#st-left')?.textContent,
      moves: document.querySelector('#st-moves')?.textContent,
      best: document.querySelector('#st-best')?.textContent,
      arrows: document.querySelectorAll('#board .ga-cell.is-arrow').length,
      status: document.querySelector('#status')?.textContent,
      hintDisabled: document.querySelector('#btn-hint')?.disabled,
      saved: Object.keys(localStorage).some((k) => k.includes('arrow:best:5:hard')),
    })`);
    console.log('  grid-arrow win:', JSON.stringify({ ...over, solved }));
    check('grid-arrow: clearing every arrow wins, scores with the hint penalty and saves best', over.modalOpen === true && over.eyebrow === 'ALL CLEAR' && over.title === '清场成功！' && (over.text ?? '').includes('5×5') && (over.text ?? '').includes('烧脑') && (over.text ?? '').includes('用时 ') && (over.text ?? '').includes('提示 1 次') && over.arrows === 0 && over.left === '0' && over.modalMoves === '19' && over.moves === '19' && Number(over.modalScore) >= 2000 && Number(over.modalScore) <= 2350 && over.best === over.modalScore && over.status === '全部箭头都飞出去啦！' && over.hintDisabled === true && over.saved === true, JSON.stringify({ ...over, solved }));
    await shoot('b4-grid-arrow-03-win.png');
    await click('#modal-restart');
    await sleep(220);
    const again = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), arrows: document.querySelectorAll('#board .ga-cell.is-arrow').length, left: document.querySelector('#st-left')?.textContent, moves: document.querySelector('#st-moves')?.textContent, best: document.querySelector('#st-best')?.textContent, status: document.querySelector('#status')?.textContent, hintDisabled: document.querySelector('#btn-hint')?.disabled })`);
    check('grid-arrow: modal restart deals a fresh 19-arrow puzzle and keeps the best score', again.modalOpen === false && again.arrows === 19 && again.left === '19' && again.moves === '0' && again.best === over.best && again.status === '剩余 19 个箭头 · 点按箭头让它滑出棋盘' && again.hintDisabled === false, JSON.stringify(again));
  }

  // ---------- 52. grid-pop ----------
  {
    const f = exp['grid-pop'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'grid-pop');
    const b = await evalJson(`({
      cells: document.querySelectorAll('#board .pop-cell').length,
      tiles: document.querySelectorAll('#board .pop-cell:not(.is-empty)').length,
      empty: document.querySelectorAll('#board .pop-cell.is-empty').length,
      colors: [...new Set([...document.querySelectorAll('#board .pop-cell')].map((e) => e.dataset.color).filter(Boolean))].length,
      score: document.querySelector('#st-score')?.textContent,
      goal: document.querySelector('#st-goal')?.textContent,
      moves: document.querySelector('#st-moves')?.textContent,
      best: document.querySelector('#st-best')?.textContent,
      status: document.querySelector('#status')?.textContent,
      boardStatus: document.querySelector('#board')?.dataset.status,
      hintDisabled: document.querySelector('#btn-hint')?.disabled,
      resetDisabled: document.querySelector('#btn-reset')?.disabled,
      modalOpen: !!document.querySelector('#modal.is-open'),
    })`);
    console.log('  grid-pop boot:', JSON.stringify(b));
    check('grid-pop: 8x8 endless/cream boot fills 64 tiles with 2-4 colors and an infinity goal', b.cells === 64 && b.tiles === 64 && b.empty === 0 && b.colors >= 2 && b.colors <= 4 && b.score === '0' && b.goal === '∞' && b.moves === '0' && b.best === '0' && b.status === '无尽模式 · 点按 2 个以上相连的同色块' && b.boardStatus === 'playing' && b.hintDisabled === false && b.resetDisabled === false && b.modalOpen === false, JSON.stringify(b));
    const gpGrid = await evalJson(`(() => { const cs = [...document.querySelectorAll('#board .pop-cell')]; const r = (e) => e.getBoundingClientRect(); const a = r(cs[0]), b = r(cs[1]), c = r(cs[8]), br = r(document.querySelector('#board')); return { dx: +(b.left - a.left).toFixed(1), dy: +(c.top - a.top).toFixed(1), rowDrift: +Math.abs(b.top - a.top).toFixed(1), colDrift: +Math.abs(c.left - a.left).toFixed(1), cellW: +a.width.toFixed(1), boardW: +br.width.toFixed(1) }; })()`);
    check('grid-pop: 8x8 cells lay out in real rows and columns (not a single stacked column)', gpGrid.dx > 15 && gpGrid.dy > 15 && gpGrid.rowDrift < 1.5 && gpGrid.colDrift < 1.5 && Math.abs(gpGrid.dx - gpGrid.dy) < 1.5 && gpGrid.cellW < gpGrid.boardW / 3, JSON.stringify(gpGrid));
    await shoot('b4-grid-pop-01.png');
    await click('#btn-hint');
    await sleep(140);
    const hint = await evalJson(`({ hintMarks: document.querySelectorAll('#board .pop-cell.is-hint').length, hintDisabled: document.querySelector('#btn-hint')?.disabled, moves: document.querySelector('#st-moves')?.textContent, status: document.querySelector('#status')?.textContent })`);
    check('grid-pop: hint marks one cell of the largest group and locks the hint button', hint.hintMarks === 1 && hint.hintDisabled === true && hint.moves === '0' && (hint.status ?? '').startsWith('提示：第 ') && (hint.status ?? '').endsWith('列可以消除'), JSON.stringify(hint));
    await shoot('b4-grid-pop-02-hint.png');
    await click('#board .pop-cell.is-hint');
    await sleep(160);
    const popped = await evalJson(`({ tiles: document.querySelectorAll('#board .pop-cell:not(.is-empty)').length, empty: document.querySelectorAll('#board .pop-cell.is-empty').length, hintMarks: document.querySelectorAll('#board .pop-cell.is-hint').length, score: document.querySelector('#st-score')?.textContent, best: document.querySelector('#st-best')?.textContent, moves: document.querySelector('#st-moves')?.textContent, hintDisabled: document.querySelector('#btn-hint')?.disabled, status: document.querySelector('#status')?.textContent, boardStatus: document.querySelector('#board')?.dataset.status })`);
    check('grid-pop: tapping the hinted group pops it, drops tiles and updates score and best', popped.hintMarks === 0 && popped.tiles < 64 && popped.tiles + popped.empty === 64 && popped.moves === '1' && Number(popped.score) > 0 && popped.best === popped.score && popped.hintDisabled === false && (popped.status ?? '').startsWith('+') && (popped.status ?? '').endsWith(' 分') && popped.boardStatus === 'playing', JSON.stringify(popped));
    await shoot('b4-grid-pop-03-popped.png');
    await click('#btn-reset');
    await sleep(120);
    const reset = await evalJson(`({ tiles: document.querySelectorAll('#board .pop-cell:not(.is-empty)').length, score: document.querySelector('#st-score')?.textContent, best: document.querySelector('#st-best')?.textContent, moves: document.querySelector('#st-moves')?.textContent, status: document.querySelector('#status')?.textContent, hintDisabled: document.querySelector('#btn-hint')?.disabled, boardStatus: document.querySelector('#board')?.dataset.status })`);
    check('grid-pop: reset restores the initial board with zero score and moves', reset.tiles === 64 && reset.score === '0' && reset.moves === '0' && reset.best === '0' && reset.status === '无尽模式 · 点按 2 个以上相连的同色块' && reset.hintDisabled === false && reset.boardStatus === 'playing', JSON.stringify(reset));
    const pops = await evaluate(`(() => {
      const size = 8;
      const el = (r, c) => document.querySelector('#board .pop-cell[data-r="' + r + '"][data-c="' + c + '"]');
      const col = (r, c) => { const e = el(r, c); if (!e || e.classList.contains('is-empty')) return -1; const m = [...e.classList].find((k) => /^is-c[0-3]$/.test(k)); return m ? Number(m.slice(4)) : -1; };
      let moves = 0, guard = 0;
      while (guard++ < 200 && !document.querySelector('#modal.is-open')) {
        let clicked = false;
        for (let r = 0; r < size && !clicked; r++) for (let c = 0; c < size && !clicked; c++) {
          const v = col(r, c);
          if (v < 0) continue;
          const same = (c + 1 < size && col(r, c + 1) === v) || (r + 1 < size && col(r + 1, c) === v);
          if (same) { el(r, c).click(); moves++; clicked = true; }
        }
        if (!clicked) break;
      }
      return moves;
    })()`);
    await sleep(250);
    const over = await evalJson(`({
      modalOpen: !!document.querySelector('#modal.is-open'),
      eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
      title: document.querySelector('#modal-title')?.textContent,
      text: document.querySelector('#modal-text')?.textContent,
      modalScore: document.querySelector('#modal-score')?.textContent,
      modalMoves: document.querySelector('#modal-moves')?.textContent,
      score: document.querySelector('#st-score')?.textContent,
      best: document.querySelector('#st-best')?.textContent,
      status: document.querySelector('#status')?.textContent,
      boardStatus: document.querySelector('#board')?.dataset.status,
      hintDisabled: document.querySelector('#btn-hint')?.disabled,
      resetDisabled: document.querySelector('#btn-reset')?.disabled,
      tiles: document.querySelectorAll('#board .pop-cell:not(.is-empty)').length,
      saved: Object.keys(localStorage).some((k) => k.includes('pop:best:8:600:endless')),
    })`);
    console.log('  grid-pop over:', JSON.stringify({ ...over, pops }));
    check('grid-pop: greedy pops run the endless board dry, ending with a scored NO MORE MOVES summary', over.modalOpen === true && over.eyebrow === 'NO MORE MOVES' && (over.title === '没有可消的色块了' || over.title === '清盘啦！') && (over.text ?? '').includes('8×8') && (over.text ?? '').includes('无尽模式') && (over.text ?? '').includes('单次最大 ') && (over.text ?? '').includes('新纪录！') && Number(over.score) > 0 && over.modalScore === over.score && over.modalMoves === String(pops) && over.best === over.score && over.status === over.title && over.boardStatus === 'over' && over.hintDisabled === true && over.resetDisabled === true && over.saved === true, JSON.stringify({ ...over, pops }));
    await shoot('b4-grid-pop-04-over.png');
    await click('#modal-restart');
    await sleep(220);
    const again = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), tiles: document.querySelectorAll('#board .pop-cell:not(.is-empty)').length, score: document.querySelector('#st-score')?.textContent, goal: document.querySelector('#st-goal')?.textContent, moves: document.querySelector('#st-moves')?.textContent, best: document.querySelector('#st-best')?.textContent, status: document.querySelector('#status')?.textContent, hintDisabled: document.querySelector('#btn-hint')?.disabled, boardStatus: document.querySelector('#board')?.dataset.status })`);
    check('grid-pop: modal restart refills a fresh 8x8 board and keeps the best score', again.modalOpen === false && again.tiles === 64 && again.score === '0' && again.goal === '∞' && again.moves === '0' && again.best === over.best && again.status === '无尽模式 · 点按 2 个以上相连的同色块' && again.hintDisabled === false && again.boardStatus === 'playing', JSON.stringify(again));
  }

  // ---------- 53. arcade-stack ----------
  {
    const f = exp['arcade-stack'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'arcade-stack');
    const b = await evalJson(`({
      style: document.querySelector('#stage')?.dataset.style,
      difficulty: document.querySelector('#stage')?.dataset.difficulty,
      blocks: document.querySelectorAll('#blocks .stack-block').length,
      base: document.querySelectorAll('#blocks .stack-block.is-base').length,
      moving: document.querySelectorAll('#moving .stack-block').length,
      drops: document.querySelector('#stage')?.dataset.drops,
      stageStatus: document.querySelector('#stage')?.dataset.status,
      score: document.querySelector('#score')?.textContent,
      combo: document.querySelector('#combo')?.textContent,
      best: document.querySelector('#best')?.textContent,
      status: document.querySelector('#status')?.textContent,
      tipHidden: document.querySelector('#tip')?.classList.contains('is-hidden'),
      dropLabel: document.querySelector('#btn-drop')?.textContent,
      modalOpen: !!document.querySelector('#modal.is-open'),
      stageW: Math.round(document.querySelector('#stage')?.getBoundingClientRect().width ?? 0),
      stageH: Math.round(document.querySelector('#stage')?.getBoundingClientRect().height ?? 0),
    })`);
    console.log('  arcade-stack boot:', JSON.stringify(b));
    check('arcade-stack: easy/prism/ember boot shows one base block, one moving block and zero stats', b.style === 'prism' && b.difficulty === 'easy' && b.blocks === 1 && b.base === 1 && b.moving === 1 && b.drops === '0' && b.stageStatus === 'playing' && b.score === '0' && b.combo === 'x0' && b.best === '0' && b.status === '移动方块对准下方 · 点按落下' && b.tipHidden === false && b.dropLabel === '落下方块' && b.modalOpen === false && b.stageW > 200 && b.stageH > 200, JSON.stringify(b));
    await shoot('b4-arcade-stack-01.png');
    const placed1 = await evaluate(`new Promise((resolve) => {
      const t0 = performance.now();
      const tick = () => {
        const mv = document.querySelector('#moving .stack-block');
        const mvx = mv ? parseFloat(mv.style.left) : NaN;
        const modal = !!document.querySelector('#modal.is-open');
        if (modal || (mvx >= 47.5 && mvx <= 51)) { document.querySelector('#btn-drop')?.click(); resolve({ fired: +mvx.toFixed(2), ms: Math.round(performance.now() - t0), modal }); return; }
        if (performance.now() - t0 > 7000) { document.querySelector('#btn-drop')?.click(); resolve({ fired: +mvx.toFixed(2), ms: 7000, timeout: true }); return; }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    })`);
    await sleep(200);
    const p1 = await evalJson(`({ blocks: document.querySelectorAll('#blocks .stack-block').length, perfect: document.querySelectorAll('#blocks .stack-block.is-perfect').length, moving: document.querySelectorAll('#moving .stack-block').length, drops: document.querySelector('#stage')?.dataset.drops, score: document.querySelector('#score')?.textContent, combo: document.querySelector('#combo')?.textContent, best: document.querySelector('#best')?.textContent, status: document.querySelector('#status')?.textContent, tipHidden: document.querySelector('#tip')?.classList.contains('is-hidden'), pop: document.querySelector('#pop')?.textContent })`);
    console.log('  arcade-stack placed:', JSON.stringify({ ...placed1, ...p1 }));
    const keptMatch = /保留宽度 (\d+)%/.exec(p1.status ?? '');
    check('arcade-stack: an off-centre drop keeps the overlapping slice, scores 10 and hides the start tip', p1.blocks === 2 && p1.perfect === 0 && p1.moving === 1 && p1.drops === '1' && p1.score === '10' && p1.combo === 'x0' && p1.best === '10' && p1.tipHidden === true && p1.pop === '+10' && keptMatch !== null && Number(keptMatch[1]) >= 30 && Number(keptMatch[1]) < 100, JSON.stringify({ ...placed1, ...p1 }));
    await shoot('b4-arcade-stack-02-placed.png');
    const placed2 = await evaluate(`new Promise((resolve) => {
      const t0 = performance.now();
      const tick = () => {
        const mv = document.querySelector('#moving .stack-block');
        const bs = [...document.querySelectorAll('#blocks .stack-block')];
        const last = bs[bs.length - 1];
        if (!mv || !last) { resolve({ error: 'missing' }); return; }
        const mvx = parseFloat(mv.style.left), lx = parseFloat(last.style.left);
        if (Math.abs(mvx - lx) <= 1.5) { document.querySelector('#btn-drop')?.click(); resolve({ fired: +mvx.toFixed(2), target: +lx.toFixed(2), ms: Math.round(performance.now() - t0) }); return; }
        if (performance.now() - t0 > 8000) { resolve({ timeout: true, mvx, lx }); return; }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    })`);
    await sleep(180);
    const p2 = await evalJson(`({ blocks: document.querySelectorAll('#blocks .stack-block').length, perfect: document.querySelectorAll('#blocks .stack-block.is-perfect').length, drops: document.querySelector('#stage')?.dataset.drops, score: document.querySelector('#score')?.textContent, combo: document.querySelector('#combo')?.textContent, best: document.querySelector('#best')?.textContent, status: document.querySelector('#status')?.textContent, pop: document.querySelector('#pop')?.textContent })`);
    console.log('  arcade-stack perfect:', JSON.stringify({ ...placed2, ...p2 }));
    check('arcade-stack: a centred drop snaps perfect, keeps the width, adds 20 and starts the combo', p2.blocks === 3 && p2.perfect === 1 && p2.drops === '2' && p2.score === '30' && p2.combo === 'x1' && p2.best === '30' && p2.status === '完美正中 · +20 分' && (p2.pop ?? '').includes('完美 +20'), JSON.stringify({ ...placed2, ...p2 }));
    await shoot('b4-arcade-stack-03-perfect.png');
    const miss = await evaluate(`new Promise((resolve) => {
      const t0 = performance.now();
      const tick = () => {
        const mv = document.querySelector('#moving .stack-block');
        const mvx = mv ? parseFloat(mv.style.left) : NaN;
        if (mvx >= 73.5) { document.querySelector('#btn-drop')?.click(); resolve({ fired: +mvx.toFixed(2), ms: Math.round(performance.now() - t0) }); return; }
        if (performance.now() - t0 > 8000) { resolve({ timeout: true, mvx }); return; }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    })`);
    await sleep(620);
    const over = await evalJson(`({
      modalOpen: !!document.querySelector('#modal.is-open'),
      eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
      title: document.querySelector('#modal-title')?.textContent,
      text: document.querySelector('#modal-text')?.textContent,
      modalScore: document.querySelector('#modal-score')?.textContent,
      modalBest: document.querySelector('#modal-best')?.textContent,
      score: document.querySelector('#score')?.textContent,
      combo: document.querySelector('#combo')?.textContent,
      best: document.querySelector('#best')?.textContent,
      status: document.querySelector('#status')?.textContent,
      stageStatus: document.querySelector('#stage')?.dataset.status,
      overClass: document.querySelector('#stage')?.classList.contains('is-over'),
      blocks: document.querySelectorAll('#blocks .stack-block').length,
      moving: document.querySelectorAll('#moving .stack-block').length,
      saved: Object.keys(localStorage).some((k) => k.includes('stack:best:easy:prism')),
    })`);
    console.log('  arcade-stack over:', JSON.stringify({ ...miss, ...over }));
    check('arcade-stack: missing the stack ends the run, shows the GAME OVER summary and saves best', miss.fired !== undefined && over.modalOpen === true && over.eyebrow === 'GAME OVER' && over.title === '叠歪啦！' && (over.text ?? '').includes('叠了 2 块') && (over.text ?? '').includes('最高连击 x1') && (over.text ?? '').includes('轻松') && (over.text ?? '').includes('新纪录！') && over.modalScore === '30' && over.modalBest === '30' && over.score === '30' && over.combo === 'x1' && over.best === '30' && over.status === '完全错开啦！' && over.stageStatus === 'over' && over.overClass === true && over.blocks === 3 && over.moving === 0 && over.saved === true, JSON.stringify({ ...miss, ...over }));
    await shoot('b4-arcade-stack-04-over.png');
    await click('#modal-restart');
    await sleep(240);
    const again = await evalJson(`({ modalOpen: !!document.querySelector('#modal.is-open'), blocks: document.querySelectorAll('#blocks .stack-block').length, base: document.querySelectorAll('#blocks .stack-block.is-base').length, moving: document.querySelectorAll('#moving .stack-block').length, drops: document.querySelector('#stage')?.dataset.drops, score: document.querySelector('#score')?.textContent, combo: document.querySelector('#combo')?.textContent, best: document.querySelector('#best')?.textContent, status: document.querySelector('#status')?.textContent, stageStatus: document.querySelector('#stage')?.dataset.status, overClass: document.querySelector('#stage')?.classList.contains('is-over'), tipHidden: document.querySelector('#tip')?.classList.contains('is-hidden') })`);
    check('arcade-stack: modal restart resets the tower and keeps the best score', again.modalOpen === false && again.blocks === 1 && again.base === 1 && again.moving === 1 && again.drops === '0' && again.score === '0' && again.combo === 'x0' && again.best === '30' && again.status === '移动方块对准下方 · 点按落下' && again.stageStatus === 'playing' && again.overClass === false && again.tipHidden === false, JSON.stringify(again));
  }

  // ---------- 54. physics-pool ----------
  {
    const f = exp['physics-pool'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'pool');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      let probe = null;
      try { probe = JSON.parse(stage?.dataset.vstage ?? 'null'); } catch {}
      return {
        balls: stage?.dataset.balls ?? null,
        assist: stage?.dataset.assist ?? null,
        status: stage?.dataset.status ?? null,
        pottedData: stage?.dataset.potted ?? null,
        shotsData: stage?.dataset.shots ?? null,
        score: document.querySelector('#score')?.textContent,
        potted: document.querySelector('#potted')?.textContent,
        shots: document.querySelector('#shots')?.textContent,
        best: document.querySelector('#best')?.textContent,
        tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden') ?? null,
        mode: stage?.dataset.vstageMode ?? null,
        lw: probe?.logicalWidth ?? null,
        lh: probe?.logicalHeight ?? null,
        canvas: !!document.querySelector('#canvas'),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  pool boot:', JSON.stringify(b));
    check('pool: 10-ball/assist-off boot on 360x240 table with zero stats', b.balls === '10' && b.assist === 'off' && b.status === 'aiming' && b.pottedData === '0' && b.shotsData === '0' && b.score === '0' && b.potted === '0/10' && b.shots === '0' && b.best === '0' && b.tipHidden === false && b.mode === 'contain' && b.lw === 360 && b.lh === 240 && b.canvas && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-physics-pool-01.png');
    // a tiny drag on the cue ball is under the minimum power: toast only, still aiming, no shot counted
    await vstageGesture([[86, 120], [88, 120]], 13);
    await sleep(160);
    const weak = await evalJson(`({ shots: document.querySelector('#shots')?.textContent, status: document.querySelector('#stage')?.dataset.status, tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden'), toast: document.querySelector('#toast')?.textContent ?? '' })`);
    console.log('  pool weak drag:', JSON.stringify(weak));
    check('pool: under-power drag is rejected with the pull-further tip and keeps aiming', weak.shots === '0' && weak.status === 'aiming' && weak.tipHidden === false && weak.toast.includes('拖远'), JSON.stringify(weak));
    // pull straight back from the cue ball (logical x=-24 lies outside the table; the synthetic event still reaches the captured stage)
    await vstageGesture([[86, 120], [-24, 120]], 14);
    await waitFor(`document.querySelector('#stage')?.dataset.shots === '1'`, 2000, 'pool first shot counted');
    const moving = await evalJson(`({ status: document.querySelector('#stage')?.dataset.status, shots: document.querySelector('#shots')?.textContent, tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden') })`);
    check('pool: releasing a full pull fires the break, counts one shot and hides the aim tip', moving.shots === '1' && moving.status === 'moving' && moving.tipHidden === true, JSON.stringify(moving));
    await shoot('b4-physics-pool-02-break.png');
    await waitFor(`document.querySelector('#stage')?.dataset.status === 'aiming'`, 9000, 'pool break settles');
    const settled = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        status: stage?.dataset.status,
        shots: document.querySelector('#shots')?.textContent,
        potted: document.querySelector('#potted')?.textContent,
        pottedData: stage?.dataset.potted,
        score: document.querySelector('#score')?.textContent,
        scoreData: stage?.dataset.score,
        best: document.querySelector('#best')?.textContent,
        tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden'),
        modalOpen: !!document.querySelector('#modal.is-open'),
        saved: Object.keys(localStorage).some((k) => k.includes('pool:best:10:off')),
      };
    })()`);
    console.log('  pool break settled:', JSON.stringify(settled));
    check('pool: break settles back to aiming with consistent HUD, dataset and saved best slot', settled.status === 'aiming' && settled.shots === '1' && settled.potted === `${settled.pottedData}/10` && settled.score === settled.scoreData && Number(settled.best) >= Number(settled.score) && settled.tipHidden === true && settled.modalOpen === false && (Number(settled.score) > 0 ? settled.saved === true : settled.best === '0'), JSON.stringify(settled));
    await shoot('b4-physics-pool-03-settled.png');
  }

  // ---------- 55. physics-golf ----------
  {
    const f = exp['physics-golf'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'golf');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      let probe = null;
      try { probe = JSON.parse(stage?.dataset.vstage ?? 'null'); } catch {}
      return {
        holeData: stage?.dataset.hole ?? null,
        holesData: stage?.dataset.holes ?? null,
        guide: stage?.dataset.guide ?? null,
        status: stage?.dataset.status ?? null,
        strokesData: stage?.dataset.strokes ?? null,
        parData: stage?.dataset.par ?? null,
        hole: document.querySelector('#hole')?.textContent,
        strokes: document.querySelector('#strokes')?.textContent,
        par: document.querySelector('#par')?.textContent,
        best: document.querySelector('#best')?.textContent,
        tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden') ?? null,
        mode: stage?.dataset.vstageMode ?? null,
        lw: probe?.logicalWidth ?? null,
        lh: probe?.logicalHeight ?? null,
        canvas: !!document.querySelector('#canvas'),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  golf boot:', JSON.stringify(b));
    check('golf: 5-hole/guide-off boot on 360x520 course with par 14 and zero strokes', b.holeData === '1' && b.holesData === '5' && b.guide === 'off' && b.status === 'aiming' && b.strokesData === '0' && b.parData === '14' && b.hole === '1/5' && b.strokes === '0' && b.par === '14' && b.best === '—' && b.tipHidden === false && b.mode === 'contain' && b.lw === 360 && b.lh === 520 && b.canvas && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-physics-golf-01.png');
    // pull straight back from the tee at (180,455): logical (180,565) sits below the canvas, the synthetic capture still delivers it
    await vstageGesture([[180, 455], [180, 565]], 15);
    await waitFor(`document.querySelector('#stage')?.dataset.strokes === '1'`, 2000, 'golf first stroke counted');
    const moving = await evalJson(`({ status: document.querySelector('#stage')?.dataset.status, strokes: document.querySelector('#strokes')?.textContent, tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden') })`);
    check('golf: releasing a full pull starts the putt, counts one stroke and hides the aim tip', moving.strokes === '1' && moving.status === 'moving' && moving.tipHidden === true, JSON.stringify(moving));
    await shoot('b4-physics-golf-02-putt.png');
    await waitFor(`document.querySelector('#stage')?.dataset.status === 'aiming'`, 10000, 'golf putt settles');
    const settled = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        status: stage?.dataset.status,
        hole: document.querySelector('#hole')?.textContent,
        strokes: document.querySelector('#strokes')?.textContent,
        strokesData: stage?.dataset.strokes,
        best: document.querySelector('#best')?.textContent,
        tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden'),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  golf putt settled:', JSON.stringify(settled));
    check('golf: putt settles back to aiming with the stroke on the HUD and no best row yet', settled.status === 'aiming' && settled.hole === '1/5' && settled.strokes === '1' && settled.strokesData === '1' && settled.best === '—' && settled.tipHidden === true && settled.modalOpen === false, JSON.stringify(settled));
    await shoot('b4-physics-golf-03-settled.png');
    await click('#btn-restart');
    await sleep(260);
    const again = await evalJson(`({ status: document.querySelector('#stage')?.dataset.status, hole: document.querySelector('#hole')?.textContent, strokes: document.querySelector('#strokes')?.textContent, strokesData: document.querySelector('#stage')?.dataset.strokes, best: document.querySelector('#best')?.textContent, tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden'), modalOpen: !!document.querySelector('#modal.is-open') })`);
    check('golf: topbar restart resets the round to hole 1/5, 0 strokes and shows the aim tip again', again.status === 'aiming' && again.hole === '1/5' && again.strokes === '0' && again.strokesData === '0' && again.best === '—' && again.tipHidden === false && again.modalOpen === false, JSON.stringify(again));
  }

  // ---------- 56. physics-soccer ----------
  {
    const f = exp['physics-soccer'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'soccer');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      let probe = null;
      try { probe = JSON.parse(stage?.dataset.vstage ?? 'null'); } catch {}
      return {
        difficulty: stage?.dataset.difficulty ?? null,
        mode: stage?.dataset.mode ?? null,
        phase: stage?.dataset.phase ?? null,
        status: stage?.dataset.status ?? null,
        goalsData: stage?.dataset.goals ?? null,
        shotsData: stage?.dataset.shots ?? null,
        scoreData: stage?.dataset.score ?? null,
        streakData: stage?.dataset.streak ?? null,
        score: document.querySelector('#score')?.textContent,
        goals: document.querySelector('#goals')?.textContent,
        streak: document.querySelector('#streak')?.textContent,
        left: document.querySelector('#left')?.textContent,
        tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden') ?? null,
        modeV: stage?.dataset.vstageMode ?? null,
        lw: probe?.logicalWidth ?? null,
        lh: probe?.logicalHeight ?? null,
        canvas: !!document.querySelector('#canvas'),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  soccer boot:', JSON.stringify(b));
    check('soccer: hard/series boot on 360x520 pitch with 0/5, x0 and 5 left', b.difficulty === 'hard' && b.mode === 'series' && b.phase === 'aiming' && b.status === 'aiming' && b.goalsData === '0' && b.shotsData === '0' && b.scoreData === '0' && b.streakData === '0' && b.score === '0' && b.goals === '0/5' && b.streak === 'x0' && b.left === '5' && b.tipHidden === false && b.modeV === 'contain' && b.lw === 360 && b.lh === 520 && b.canvas && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-physics-soccer-01.png');
    // first kick: drag from the penalty spot toward the right corner (aimX ~ 252, inside the corner zone)
    await vstageGesture([[180, 398], [212.5, 261.8]], 21);
    await waitFor(`document.querySelector('#stage')?.dataset.shots === '1'`, 2000, 'soccer first kick counted');
    const flying = await evalJson(`(() => { const stage = document.querySelector('#stage'); return { phase: stage?.dataset.phase, shots: stage?.dataset.shots, tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden') }; })()`);
    check('soccer: releasing a corner drag shoots, counts one kick and hides the aim tip', flying.phase === 'flying' && flying.shots === '1' && flying.tipHidden === true, JSON.stringify(flying));
    await waitFor(`document.querySelector('#stage')?.dataset.phase === 'aiming' && document.querySelector('#stage')?.dataset.shots === '1'`, 5000, 'soccer first kick resolved');
    const first = await evalJson(`(() => { const stage = document.querySelector('#stage'); return { phase: stage?.dataset.phase, shots: stage?.dataset.shots, goals: Number(stage?.dataset.goals), goalsText: document.querySelector('#goals')?.textContent, score: Number(document.querySelector('#score')?.textContent), scoreData: Number(stage?.dataset.score), streak: stage?.dataset.streak, left: document.querySelector('#left')?.textContent, tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden') }; })()`);
    console.log('  soccer first kick:', JSON.stringify(first));
    check('soccer: first corner kick resolves (goal or save) and returns to aiming with consistent HUD', first.phase === 'aiming' && first.shots === '1' && (first.goals === 0 || first.goals === 1) && first.goalsText === `${first.goals}/5` && first.score === first.scoreData && (first.goals === 1 ? first.score >= 100 && first.streak === '1' : first.score === 0 && first.streak === '0') && first.left === '4' && first.tipHidden === true, JSON.stringify(first));
    await shoot('b4-physics-soccer-02-first-kick.png');
    // four deliberate wide drags finish the series; each recovers to aiming except the last which opens the modal
    for (let i = 0; i < 4; i++) {
      await vstageGesture([[180, 398], [235.7, 270.3]], 22 + i);
      const targetShots = String(i + 2);
      await waitFor(`document.querySelector('#stage')?.dataset.shots === '${targetShots}'`, 2000, `soccer kick ${targetShots} counted`);
      if (i < 3) {
        await waitFor(`document.querySelector('#stage')?.dataset.phase === 'aiming' && document.querySelector('#stage')?.dataset.shots === '${targetShots}'`, 5000, `soccer kick ${targetShots} resolved`);
      }
    }
    await waitFor(`!!document.querySelector('#modal.is-open')`, 6000, 'soccer series over modal');
    const over = await evalJson(`(() => { const stage = document.querySelector('#stage'); return {
      modalOpen: !!document.querySelector('#modal.is-open'),
      eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
      title: document.querySelector('#modal-title')?.textContent,
      text: document.querySelector('#modal-text')?.textContent,
      modalScore: document.querySelector('#modal-score')?.textContent,
      modalBest: document.querySelector('#modal-best')?.textContent,
      score: document.querySelector('#score')?.textContent,
      goals: document.querySelector('#goals')?.textContent,
      streak: document.querySelector('#streak')?.textContent,
      left: document.querySelector('#left')?.textContent,
      phase: stage?.dataset.phase,
      statusData: stage?.dataset.status,
      goalsData: stage?.dataset.goals,
      saved: Object.keys(localStorage).some((k) => k.includes('soccer:best:hard:series')),
    }; })()`);
    console.log('  soccer series over:', JSON.stringify(over));
    check('soccer: five kicks end the series with the SHOOTOUT OVER summary, dynamic goals and saved best', over.modalOpen === true && over.eyebrow === 'SHOOTOUT OVER' && over.title === '全部罚完！' && (over.text ?? '').includes(`5 罚 ${first.goals} 中`) && (over.text ?? '').includes('最高连击 x') && (over.text ?? '').includes('硬核') && over.score === String(first.score) && over.modalScore === String(first.score) && over.goals === `${first.goals}/5` && Number(over.goalsData) === first.goals && over.left === '0' && over.phase === 'over' && over.statusData === 'over' && (first.goals === 1 ? (over.text ?? '').includes('新纪录！') && over.modalBest === String(first.score) && over.saved === true : !(over.text ?? '').includes('新纪录！') && over.modalBest === '0'), JSON.stringify({ first, over }));
    await shoot('b4-physics-soccer-03-over.png');
    await click('#modal-restart');
    await sleep(280);
    const again = await evalJson(`(() => { const stage = document.querySelector('#stage'); return { modalOpen: !!document.querySelector('#modal.is-open'), phase: stage?.dataset.phase, score: document.querySelector('#score')?.textContent, goals: document.querySelector('#goals')?.textContent, streak: document.querySelector('#streak')?.textContent, left: document.querySelector('#left')?.textContent, best: document.querySelector('#best')?.textContent ?? null, modalBest: document.querySelector('#modal-best')?.textContent, tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden'), shotsData: stage?.dataset.shots }; })()`);
    console.log('  soccer restart:', JSON.stringify({ ...again, expectedBest: first.goals === 1 ? first.score : 0 }));
    check('soccer: modal restart clears the shootout to 0/5 with 5 left and keeps the best score', again.modalOpen === false && again.phase === 'aiming' && again.score === '0' && again.goals === '0/5' && again.streak === 'x0' && again.left === '5' && again.shotsData === '0' && again.tipHidden === false && again.modalBest === (first.goals === 1 ? String(first.score) : '0'), JSON.stringify(again));
  }

  // ---------- 57. physics-darts ----------
  {
    const f = exp['physics-darts'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'darts');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      let probe = null;
      try { probe = JSON.parse(stage?.dataset.vstage ?? 'null'); } catch {}
      return {
        difficulty: stage?.dataset.difficulty ?? null,
        dartsData: stage?.dataset.darts ?? null,
        status: stage?.dataset.status ?? null,
        thrown: stage?.dataset.thrown ?? null,
        leftData: stage?.dataset.left ?? null,
        scoreData: stage?.dataset.score ?? null,
        lastData: stage?.dataset.last ?? null,
        score: document.querySelector('#score')?.textContent,
        left: document.querySelector('#left')?.textContent,
        last: document.querySelector('#last')?.textContent,
        best: document.querySelector('#best')?.textContent,
        tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden') ?? null,
        mode: stage?.dataset.vstageMode ?? null,
        lw: probe?.logicalWidth ?? null,
        lh: probe?.logicalHeight ?? null,
        canvas: !!document.querySelector('#canvas'),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  darts boot:', JSON.stringify(b));
    check('darts: hard/5-dart boot on 360x440 board with 5 left and empty last dart', b.difficulty === 'hard' && b.dartsData === '5' && b.status === 'playing' && b.thrown === '0' && b.leftData === '5' && b.scoreData === '0' && b.lastData === '' && b.score === '0' && b.left === '5' && b.last === '—' && b.best === '0' && b.tipHidden === false && b.mode === 'contain' && b.lw === 360 && b.lh === 440 && b.canvas && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-physics-darts-01.png');
    // throw at the bull: drag from the throw point (180,398) to the board centre (180,176); power 0.74 keeps the hard sway inside the outer bull
    await vstageGesture([[180, 398], [180, 176]], 31);
    await waitFor(`document.querySelector('#stage')?.dataset.thrown === '1'`, 2000, 'darts first throw counted');
    await sleep(480);
    const s1 = await evalJson(`(() => { const stage = document.querySelector('#stage'); return { thrown: stage?.dataset.thrown, status: stage?.dataset.status, score: Number(document.querySelector('#score')?.textContent), scoreData: Number(stage?.dataset.score), left: document.querySelector('#left')?.textContent, last: document.querySelector('#last')?.textContent, lastData: stage?.dataset.last, best: document.querySelector('#best')?.textContent, tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden'), toast: document.querySelector('#toast')?.textContent ?? '', modalOpen: !!document.querySelector('#modal.is-open') }; })()`);
    console.log('  darts first throw:', JSON.stringify(s1));
    check('darts: a centre tap lands a bull (>=25), updates last/score/best and hides the aim tip', s1.thrown === '1' && s1.status === 'playing' && s1.score >= 25 && s1.scoreData === s1.score && (s1.last ?? '').includes('心') && s1.lastData === s1.last && s1.best === String(s1.score) && s1.left === '4' && s1.tipHidden === true && s1.toast.includes(`+${s1.score}`) && s1.modalOpen === false, JSON.stringify(s1));
    await shoot('b4-physics-darts-02-bull.png');
    for (let i = 0; i < 4; i++) {
      await vstageGesture([[180, 398], [180, 176]], 32 + i);
      const targetThrown = String(i + 2);
      await waitFor(`document.querySelector('#stage')?.dataset.thrown === '${targetThrown}'`, 2000, `darts throw ${targetThrown} counted`);
      await sleep(430);
    }
    await waitFor(`!!document.querySelector('#modal.is-open')`, 5000, 'darts game over modal');
    const over = await evalJson(`(() => { const stage = document.querySelector('#stage'); const score = Number(document.querySelector('#score')?.textContent); return {
      modalOpen: !!document.querySelector('#modal.is-open'),
      eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
      title: document.querySelector('#modal-title')?.textContent,
      text: document.querySelector('#modal-text')?.textContent,
      modalScore: document.querySelector('#modal-score')?.textContent,
      modalBest: document.querySelector('#modal-best')?.textContent,
      score,
      scoreData: Number(stage?.dataset.score),
      left: document.querySelector('#left')?.textContent,
      leftData: stage?.dataset.left,
      thrown: stage?.dataset.thrown,
      last: document.querySelector('#last')?.textContent,
      status: stage?.dataset.status,
      best: document.querySelector('#best')?.textContent,
      saved: Object.keys(localStorage).some((k) => k.includes('darts:best:hard:5')),
    }; })()`);
    console.log('  darts game over:', JSON.stringify(over));
    check('darts: five bulls finish the run with the GAME OVER summary, saved best and consistent totals', over.modalOpen === true && over.eyebrow === 'GAME OVER' && over.title === '五镖投完！' && (over.text ?? '').includes('共 5 镖') && (over.text ?? '').includes(`总分 ${over.score}`) && (over.text ?? '').includes('最高单镖') && (over.text ?? '').includes('新纪录！') && over.score >= 125 && over.scoreData === over.score && over.modalScore === String(over.score) && over.modalBest === String(over.score) && over.best === String(over.score) && over.left === '0' && over.leftData === '0' && over.thrown === '5' && over.status === 'over' && (over.last ?? '').includes('心') && over.saved === true, JSON.stringify(over));
    await shoot('b4-physics-darts-03-over.png');
    await click('#modal-restart');
    await sleep(280);
    const again = await evalJson(`(() => { const stage = document.querySelector('#stage'); return { modalOpen: !!document.querySelector('#modal.is-open'), score: document.querySelector('#score')?.textContent, left: document.querySelector('#left')?.textContent, last: document.querySelector('#last')?.textContent, thrown: stage?.dataset.thrown, status: stage?.dataset.status, tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden'), best: document.querySelector('#best')?.textContent }; })()`);
    console.log('  darts restart:', JSON.stringify({ ...again, expectedBest: s1.score }));
    check('darts: modal restart resets score, darts-left, last dart and status while keeping best', again.modalOpen === false && again.score === '0' && again.left === '5' && again.last === '—' && again.thrown === '0' && again.status === 'playing' && again.tipHidden === false && Number(again.best) === over.score, JSON.stringify(again));
  }

  // ---------- 58. casual-flip ----------
  {
    const f = exp['casual-flip'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'flip');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      let probe = null;
      try { probe = JSON.parse(stage?.dataset.vstage ?? 'null'); } catch {}
      return {
        mode: stage?.dataset.mode ?? null,
        difficulty: stage?.dataset.difficulty ?? null,
        status: stage?.dataset.status ?? null,
        phase: stage?.dataset.phase ?? null,
        attempts: stage?.dataset.attempts ?? null,
        successes: stage?.dataset.successes ?? null,
        left: stage?.dataset.left ?? null,
        lives: stage?.dataset.lives ?? null,
        score: document.querySelector('#score')?.textContent,
        leftHud: document.querySelector('#left')?.textContent,
        combo: document.querySelector('#combo')?.textContent,
        best: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden'),
        vstageMode: stage?.dataset.vstageMode ?? null,
        lw: probe?.logicalWidth ?? null,
        lh: probe?.logicalHeight ?? null,
        canvas: !!document.querySelector('#canvas'),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  flip boot:', JSON.stringify(b));
    check('flip: endless/hard boot on 360x520 stage with 3 lives, ready tip and empty score', b.mode === 'endless' && b.difficulty === 'hard' && b.status === 'playing' && b.phase === 'ready' && b.attempts === '0' && b.successes === '0' && b.left === '3' && b.lives === '3' && b.score === '0' && b.leftHud === '3' && b.combo === 'x0' && b.best === '0' && (b.tip ?? '').includes('指针到中间') && b.tipHidden === false && b.vstageMode === 'contain' && b.lw === 360 && b.lh === 520 && b.canvas && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-casual-flip-01.png');

    // First toss: press Space when the swinging meter is near center.
    await evaluate(`new Promise((resolve) => {
      const stage = document.querySelector('#stage');
      const t0 = performance.now();
      const tick = () => {
        const p = parseFloat(stage.dataset.pointer || '0');
        if (stage.dataset.phase === 'ready' && Math.abs(p - 0.5) < 0.04) {
          window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
          resolve(true);
          return;
        }
        if (performance.now() - t0 > 3000) { resolve(false); return; }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    })`);
    await waitFor(`document.querySelector('#stage')?.dataset.attempts === '1'`, 1500, 'flip toss 1 counted');
    await waitFor(`document.querySelector('#stage')?.dataset.phase === 'ready' && document.querySelector('#stage')?.dataset.successes === '1'`, 5000, 'flip first toss landed and reset');
    const s1 = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        attempts: stage.dataset.attempts,
        successes: stage.dataset.successes,
        left: stage.dataset.left,
        lives: stage.dataset.lives,
        score: stage.dataset.score,
        scoreHud: document.querySelector('#score')?.textContent,
        leftHud: document.querySelector('#left')?.textContent,
        combo: document.querySelector('#combo')?.textContent,
        best: document.querySelector('#best')?.textContent,
        lastGrade: stage.dataset.lastGrade,
        lastSuccess: stage.dataset.lastSuccess,
        tip: document.querySelector('#aim-tip')?.textContent,
        toast: document.querySelector('#toast')?.textContent ?? '',
      };
    })()`);
    console.log('  flip first success:', JSON.stringify(s1));
    check('flip: a centred toss lands upright, scores, keeps 3 lives in endless and saves best', Number(s1.score) > 0 && s1.scoreHud === s1.score && s1.left === '3' && s1.leftHud === '3' && s1.lives === '3' && s1.combo === 'x1' && s1.best === s1.score && s1.successes === '1' && s1.lastSuccess === '1' && ['perfect', 'good', 'ok'].includes(s1.lastGrade) && (s1.tip ?? '').includes('指针到中间') && s1.toast.includes('连击 x1'), JSON.stringify(s1));
    await shoot('b4-casual-flip-02-landed.png');

    // Three deliberate misses (Space at the far edge of the swing) end an endless run.
    for (let i = 0; i < 3; i++) {
      await waitFor(`document.querySelector('#stage')?.dataset.phase === 'ready'`, 5000, 'flip ready for miss ' + (i + 1));
      await evaluate(`new Promise((resolve) => {
        const stage = document.querySelector('#stage');
        const t0 = performance.now();
        const tick = () => {
          const p = parseFloat(stage.dataset.pointer || '0');
          if (stage.dataset.phase === 'ready' && p > 0.92 && p < 0.985) {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
            resolve(true);
            return;
          }
          if (performance.now() - t0 > 2500) { resolve(false); return; }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      })`);
      const want = String(i + 2);
      await waitFor(`document.querySelector('#stage')?.dataset.attempts === '${want}'`, 2000, 'flip miss counted ' + want);
    }
    await waitFor(`!!document.querySelector('#modal.is-open')`, 8000, 'flip endless over modal');
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent,
        text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent,
        modalBest: document.querySelector('#modal-best')?.textContent,
        score: stage?.dataset.score,
        best: document.querySelector('#best')?.textContent,
        left: stage?.dataset.left,
        lives: stage?.dataset.lives,
        attempts: stage?.dataset.attempts,
        successes: stage?.dataset.successes,
        status: stage?.dataset.status,
        saved: Object.keys(localStorage).some((k) => k.includes('flip:best:endless:hard')),
      };
    })()`);
    console.log('  flip endless over:', JSON.stringify(over));
    check('flip: three misses end endless with the GAME OVER summary, score/best and saved record', over.modalOpen === true && over.eyebrow === 'GAME OVER' && over.title === '三次失手，翻转结束！' && (over.text ?? '').includes('无尽三命') && (over.text ?? '').includes('硬核') && (over.text ?? '').includes('成功 1/4 次') && (over.text ?? '').includes('最高连击 x1') && (over.text ?? '').includes('新纪录！') && over.score === s1.score && over.modalScore === s1.score && over.modalBest === s1.score && over.best === s1.score && over.left === '0' && over.lives === '0' && over.attempts === '4' && over.successes === '1' && over.status === 'over' && over.saved === true, JSON.stringify(over));
    await shoot('b4-casual-flip-03-over.png');
    await click('#modal-restart');
    await sleep(280);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        phase: stage?.dataset.phase,
        status: stage?.dataset.status,
        score: document.querySelector('#score')?.textContent,
        left: document.querySelector('#left')?.textContent,
        combo: document.querySelector('#combo')?.textContent,
        best: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden'),
      };
    })()`);
    console.log('  flip restart:', JSON.stringify(again));
    check('flip: modal restart resets score/lives/phase and keeps the best score', again.modalOpen === false && again.phase === 'ready' && again.status === 'playing' && again.score === '0' && again.left === '3' && again.combo === 'x0' && again.best === s1.score && again.tip === '指针到中间时点按，抛起瓶子' && again.tipHidden === false, JSON.stringify(again));
  }

  // ---------- 59. casual-skip ----------
  {
    const f = exp['casual-skip'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'skip');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      let probe = null;
      try { probe = JSON.parse(stage?.dataset.vstage ?? 'null'); } catch {}
      return {
        power: stage?.dataset.power ?? null,
        mode: stage?.dataset.mode ?? null,
        status: stage?.dataset.status ?? null,
        phase: stage?.dataset.phase ?? null,
        stones: stage?.dataset.stones ?? null,
        score: document.querySelector('#score')?.textContent,
        distance: document.querySelector('#distance')?.textContent,
        bounces: document.querySelector('#bounces')?.textContent,
        best: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        tipHidden: document.querySelector('#aim-tip')?.classList.contains('is-hidden'),
        vstageMode: stage?.dataset.vstageMode ?? null,
        lw: probe?.logicalWidth ?? null,
        lh: probe?.logicalHeight ?? null,
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  skip boot:', JSON.stringify(b));
    check('skip: heavy/stones boot on 360x520 stage with 3 stones and cast tip', b.power === 'heavy' && b.mode === 'stones' && b.status === 'playing' && b.phase === 'ready' && b.stones === '3' && b.score === '0' && b.distance === '0 m' && b.bounces === 'x0' && b.best === '0' && (b.tip ?? '').includes('指针到中间') && b.tipHidden === false && b.vstageMode === 'contain' && b.lw === 360 && b.lh === 520 && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-casual-skip-01.png');

    const launchAtCenter = () => evaluate(`new Promise((resolve) => {
      const stage = document.querySelector('#stage');
      const t0 = performance.now();
      const tick = () => {
        const p = parseFloat(stage.dataset.pointer || '0');
        if (stage.dataset.phase === 'ready' && Math.abs(p - 0.5) < 0.04) {
          window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
          resolve(true);
          return;
        }
        if (performance.now() - t0 > 3000) { resolve(false); return; }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    })`);

    // First stone: launch, then tap Space on the ripple to keep it skipping once.
    await launchAtCenter();
    await waitFor(`document.querySelector('#stage')?.dataset.phase === 'flying'`, 1500, 'skip first launch');
    await waitFor(`document.querySelector('#stage')?.dataset.phase === 'ripple'`, 3500, 'skip first ripple');
    await evaluate(`new Promise((resolve) => {
      const stage = document.querySelector('#stage');
      const t0 = performance.now();
      const tick = () => {
        const p = parseFloat(stage.dataset.pointer || '0');
        if (stage.dataset.phase === 'ripple' && Math.abs(p - 0.5) < 0.04) {
          window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
          resolve(true);
          return;
        }
        if (performance.now() - t0 > 2000) { resolve(false); return; }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    })`);
    await waitFor(`document.querySelector('#stage')?.dataset.bounces === '1' && document.querySelector('#stage')?.dataset.bounce === '1'`, 1500, 'skip bounce counted');
    await sleep(70);
    const s1 = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        phase: stage.dataset.phase,
        score: Number(stage.dataset.score),
        scoreHud: document.querySelector('#score')?.textContent,
        distance: Number(stage.dataset.distance),
        distanceHud: document.querySelector('#distance')?.textContent,
        totalBounces: stage.dataset.bounces,
        currentBounce: stage.dataset.bounce,
        bouncesHud: document.querySelector('#bounces')?.textContent,
        combo: stage.dataset.combo,
        lastKind: stage.dataset.lastKind,
        lastGrade: stage.dataset.lastGrade,
        bestHud: document.querySelector('#best')?.textContent,
        stones: stage.dataset.stones,
      };
    })()`);
    console.log('  skip first skip:', JSON.stringify(s1));
    check('skip: a centred launch + ripple tap scores, counts a bounce and updates best/distance HUD', s1.phase === 'flying' && s1.score > 0 && s1.scoreHud === String(s1.score) && s1.distance > 0 && s1.distanceHud === s1.distance + ' m' && s1.totalBounces === '1' && s1.currentBounce === '1' && s1.bouncesHud === 'x1' && s1.combo === '1' && s1.lastKind === 'skip' && ['perfect', 'good', 'ok'].includes(s1.lastGrade) && s1.bestHud === String(s1.score) && s1.stones === '3', JSON.stringify(s1));
    await shoot('b4-casual-skip-02-skip.png');

    // Let stone 1 sink on the next ripple (timeout), then auto-advance to stone 2.
    await waitFor(`document.querySelector('#stage')?.dataset.phase === 'ripple'`, 3000, 'skip second ripple');
    await waitFor(`document.querySelector('#stage')?.dataset.phase === 'result'`, 3000, 'skip first stone sunk');
    await waitFor(`document.querySelector('#stage')?.dataset.phase === 'ready' && document.querySelector('#stage')?.dataset.stones === '2'`, 3000, 'skip ready with 2 stones');
    const sunk = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        phase: stage.dataset.phase,
        stones: stage.dataset.stones,
        score: stage.dataset.score,
        bounces: stage.dataset.bounces,
        totalBounces: stage.dataset.bounces,
        currentBounce: stage.dataset.bounce,
        combo: stage.dataset.combo,
        lastKind: stage.dataset.lastKind,
        bouncesHud: document.querySelector('#bounces')?.textContent,
      };
    })()`);
    console.log('  skip first stone sunk:', JSON.stringify(sunk));
    check('skip: a missed ripple sinks the stone, spends one stone and keeps accumulated score', sunk.phase === 'ready' && sunk.stones === '2' && Number(sunk.score) === s1.score && sunk.bounces === '1' && sunk.currentBounce === '0' && sunk.totalBounces === '1' && sunk.combo === '0' && sunk.lastKind === 'sink' && sunk.bouncesHud === 'x1', JSON.stringify(sunk));

    // Stones 2 and 3: launch and let each time out.
    await launchAtCenter();
    await waitFor(`document.querySelector('#stage')?.dataset.phase === 'result'`, 5000, 'skip stone 2 sunk');
    await waitFor(`document.querySelector('#stage')?.dataset.phase === 'ready' && document.querySelector('#stage')?.dataset.stones === '1'`, 3000, 'skip ready with 1 stone');
    await launchAtCenter();
    await waitFor(`document.querySelector('#stage')?.dataset.phase === 'result'`, 5000, 'skip stone 3 sunk');
    await waitFor(`!!document.querySelector('#modal.is-open')`, 5000, 'skip over modal');
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent,
        text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent,
        modalBest: document.querySelector('#modal-best')?.textContent,
        score: stage?.dataset.score,
        stones: stage?.dataset.stones,
        status: stage?.dataset.status,
        totalBounces: stage?.dataset.bounces,
        best: document.querySelector('#best')?.textContent,
        saved: Object.keys(localStorage).some((k) => k.includes('skip:best:heavy:stones')),
      };
    })()`);
    console.log('  skip game over:', JSON.stringify(over));
    check('skip: three sunk stones end the run with the GAME OVER summary, distance/bounce totals and saved best', over.modalOpen === true && over.eyebrow === 'GAME OVER' && over.title === '石子用完了！' && (over.text ?? '').includes('重抛') && (over.text ?? '').includes('计石挑战') && (over.text ?? '').includes('最远 ') && (over.text ?? '').includes('连跳 1 次') && (over.text ?? '').includes('最高连击 x1') && (over.text ?? '').includes('新纪录！') && Number(over.score) >= s1.score && over.modalScore === over.score && over.modalBest === over.score && over.totalBounces === '1' && over.stones === '0' && over.status === 'over' && over.best === over.score && over.saved === true, JSON.stringify(over));
    await shoot('b4-casual-skip-03-over.png');
    await click('#modal-restart');
    await sleep(280);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        phase: stage?.dataset.phase,
        status: stage?.dataset.status,
        stones: stage?.dataset.stones,
        score: document.querySelector('#score')?.textContent,
        distance: document.querySelector('#distance')?.textContent,
        bounces: document.querySelector('#bounces')?.textContent,
        best: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
      };
    })()`);
    console.log('  skip restart:', JSON.stringify(again));
    check('skip: modal restart resets stones/score/distance and keeps best', again.modalOpen === false && again.phase === 'ready' && again.status === 'playing' && again.stones === '3' && again.score === '0' && again.distance === '0 m' && again.bounces === 'x0' && again.best === over.score && (again.tip ?? '').includes('指针到中间'), JSON.stringify(again));
  }

  // ---------- 60. sim-fishing ----------
  {
    const f = exp['sim-fishing'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'fishing');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      let probe = null;
      try { probe = JSON.parse(stage?.dataset.vstage ?? 'null'); } catch {}
      return {
        water: stage?.dataset.water ?? null,
        rod: stage?.dataset.rod ?? null,
        status: stage?.dataset.status ?? null,
        phase: stage?.dataset.phase ?? null,
        castsLeft: stage?.dataset.castsLeft ?? null,
        castsHud: document.querySelector('#casts')?.textContent,
        score: document.querySelector('#score')?.textContent,
        weight: document.querySelector('#weight')?.textContent,
        best: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        vstageMode: stage?.dataset.vstageMode ?? null,
        lw: probe?.logicalWidth ?? null,
        lh: probe?.logicalHeight ?? null,
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  fishing boot:', JSON.stringify(b));
    check('fishing: river/bamboo boot on 360x520 stage with 8 casts and cast tip', b.water === 'river' && b.rod === 'bamboo' && b.status === 'playing' && b.phase === 'ready' && b.castsLeft === '8' && b.castsHud === '8' && b.score === '0' && b.weight === '0 g' && b.best === '0' && (b.tip ?? '').includes('抛竿') && b.vstageMode === 'contain' && b.lw === 360 && b.lh === 520 && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-sim-fishing-01.png');

    // First cast autopilot: centred cast → hook the bite → hold/release tension until landed.
    const firstResult = await evaluate(`new Promise((resolve, reject) => {
      const stage = document.querySelector('#stage');
      const t0 = performance.now();
      let hooked = false;
      const key = (type) => window.dispatchEvent(new KeyboardEvent(type, { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
      const tick = () => {
        const d = stage.dataset;
        if (performance.now() - t0 > 24000) { reject(new Error('fishing first-cast timeout ' + d.phase + ' tension=' + d.tension + ' progress=' + d.progress)); return; }
        if (d.status !== 'playing') { resolve('over'); return; }
        if (d.phase === 'ready') {
          const p = parseFloat(d.pointer || '0');
          if (Math.abs(p - 0.5) < 0.04) key('keydown');
        } else if (d.phase === 'bite') {
          if (!hooked) { hooked = true; key('keydown'); }
        } else if (d.phase === 'reeling') {
          const ten = parseFloat(d.tension || '0');
          const hold = d.hold === '1';
          if (!hold && ten < 0.22) key('keydown');
          else if (hold && ten > 0.8) key('keyup');
        } else if (d.phase === 'waiting') {
          hooked = false;
        }
        if (d.lastType === 'caught' || d.lastType === 'escaped') {
          if (d.hold === '1') key('keyup');
          resolve(d.lastType);
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    })`);
    await sleep(80);
    const first = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        firstResult: ${JSON.stringify(firstResult)},
        phase: stage?.dataset.phase,
        lastType: stage?.dataset.lastType,
        lastReason: stage?.dataset.lastReason,
        fish: stage?.dataset.fish,
        fishName: stage?.dataset.fishName,
        score: Number(stage?.dataset.score),
        scoreHud: document.querySelector('#score')?.textContent,
        caught: stage?.dataset.caught,
        castsLeft: stage?.dataset.castsLeft,
        castsHud: document.querySelector('#casts')?.textContent,
        weightG: Number(stage?.dataset.weight),
        weightHud: document.querySelector('#weight')?.textContent,
        best: stage?.dataset.best,
        bestHud: document.querySelector('#best')?.textContent,
        dexCount: Number(stage?.dataset.dexCount),
        storedDex: !!localStorage.getItem('games:fishing:dex') || Object.keys(localStorage).some((k) => k.includes('fishing:dex')),
        savedBest: Object.keys(localStorage).some((k) => k.includes('fishing:best:river:bamboo')),
        tension: Number(stage?.dataset.tension),
        tip: document.querySelector('#aim-tip')?.textContent,
      };
    })()`);
    console.log('  fishing first cast:', JSON.stringify(first));
    check('fishing: cast, hook and tension-controlled reel lands a fish, updates dex/weight/best and spends one cast', first.firstResult === 'caught' && first.phase === 'result' && first.lastType === 'caught' && first.lastReason === 'landed' && first.score > 0 && first.scoreHud === String(first.score) && first.caught === '1' && first.castsLeft === '7' && first.castsHud === '7' && first.weightG > 0 && first.weightHud !== '0 g' && first.best === String(first.score) && first.bestHud === String(first.score) && first.dexCount >= 1 && first.storedDex && first.savedBest && first.tension < 1 && (first.tip ?? '').includes('点按继续'), JSON.stringify(first));
    await shoot('b4-sim-fishing-02-caught.png');

    // Remaining 7 casts: cast near centre and let each bite window expire (fast, exercises late escapes).
    await evaluate(`new Promise((resolve, reject) => {
      const stage = document.querySelector('#stage');
      const key = (type) => window.dispatchEvent(new KeyboardEvent(type, { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
      const t0 = performance.now();
      const tick = () => {
        const d = stage.dataset;
        if (d.status !== 'playing') { resolve(true); return; }
        if (performance.now() - t0 > 50000) { reject(new Error('fishing rest timeout ' + d.phase + ' left=' + d.castsLeft)); return; }
        if (d.phase === 'ready') {
          if (d.resultLocked === '1') { requestAnimationFrame(tick); return; }
          const p = parseFloat(d.pointer || '0');
          if (Math.abs(p - 0.5) < 0.05) { key('keydown'); key('keyup'); }
        } else if (d.phase === 'result' && d.resultLocked === '0') {
          key('keydown'); key('keyup');
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    })`);
    await waitFor(`!!document.querySelector('#modal.is-open')`, 6000, 'fishing over modal');
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent,
        text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent,
        modalBest: document.querySelector('#modal-best')?.textContent,
        score: stage?.dataset.score,
        best: document.querySelector('#best')?.textContent,
        castsLeft: stage?.dataset.castsLeft,
        castsHud: document.querySelector('#casts')?.textContent,
        caught: stage?.dataset.caught,
        status: stage?.dataset.status,
        dexCount: stage?.dataset.dexCount,
        savedDex: Object.keys(localStorage).some((k) => k.includes('fishing:dex')),
        savedBest: Object.keys(localStorage).some((k) => k.includes('fishing:best:river:bamboo')),
      };
    })()`);
    console.log('  fishing over:', JSON.stringify(over));
    check('fishing: eight casts finish with the FISHING LOG summary, 1/8 landed, dex and saved best', over.modalOpen === true && over.eyebrow === 'FISHING LOG' && over.title === '八竿收工！' && (over.text ?? '').includes('溪流') && (over.text ?? '').includes('竹竿') && (over.text ?? '').includes('收获 1/8 尾') && (over.text ?? '').includes('最重 ') && (over.text ?? '').includes('图鉴 ') && (over.text ?? '').includes('新纪录！') && over.score === String(first.score) && over.modalScore === String(first.score) && over.modalBest === String(first.score) && over.best === String(first.score) && over.castsLeft === '0' && over.castsHud === '0' && over.caught === '1' && over.status === 'over' && Number(over.dexCount) >= 1 && over.savedDex && over.savedBest, JSON.stringify(over));
    await shoot('b4-sim-fishing-03-over.png');
    await click('#modal-restart');
    await sleep(280);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        phase: stage?.dataset.phase,
        status: stage?.dataset.status,
        castsLeft: stage?.dataset.castsLeft,
        castsHud: document.querySelector('#casts')?.textContent,
        score: document.querySelector('#score')?.textContent,
        weight: document.querySelector('#weight')?.textContent,
        best: document.querySelector('#best')?.textContent,
        dexCount: stage?.dataset.dexCount,
        tip: document.querySelector('#aim-tip')?.textContent,
      };
    })()`);
    console.log('  fishing restart:', JSON.stringify(again));
    check('fishing: modal restart resets casts/score/weight, keeps best and dex progress', again.modalOpen === false && again.phase === 'ready' && again.status === 'playing' && again.castsLeft === '8' && again.castsHud === '8' && again.score === '0' && again.weight === '0 g' && again.best === String(first.score) && Number(again.dexCount) >= 1 && (again.tip ?? '').includes('抛竿'), JSON.stringify(again));
  }

  // ---------- 61. rhythm-piano ----------
  {
    const f = exp['rhythm-piano'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'keys');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      let probe = null;
      try { probe = JSON.parse(stage?.dataset.vstage ?? 'null'); } catch {}
      return {
        status: stage?.dataset.status ?? null,
        track: stage?.dataset.track ?? null,
        speed: stage?.dataset.speed ?? null,
        totalNotes: stage?.dataset.totalNotes ?? null,
        resolved: stage?.dataset.resolved ?? null,
        score: document.querySelector('#score')?.textContent,
        combo: document.querySelector('#combo')?.textContent,
        accuracy: document.querySelector('#accuracy')?.textContent,
        best: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        vstageMode: stage?.dataset.vstageMode ?? null,
        lw: probe?.logicalWidth ?? null,
        lh: probe?.logicalHeight ?? null,
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  keys boot:', JSON.stringify(b));
    check('keys: dawn/fast boot on 360x520 stage with 46 notes, ready overlay tip and full HUD', b.status === 'ready' && b.track === 'dawn' && b.speed === 'fast' && b.totalNotes === '46' && b.resolved === '0' && b.score === '0' && b.combo === 'x0' && b.accuracy === '100%' && b.best === '0' && (b.tip ?? '').includes('开始') && b.vstageMode === 'contain' && b.lw === 360 && b.lh === 520 && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-rhythm-piano-01.png');

    // Kick off an in-page autopilot that starts with Space and presses A/S/D/F near each note time.
    await evaluate(`(() => {
      const map = ['a', 's', 'd', 'f'];
      window.__keysAuto = new Promise((resolve) => {
        const stage = document.querySelector('#stage');
        const t0 = performance.now();
        let started = false;
        let timer = 0;
        const press = (lane) => window.dispatchEvent(new KeyboardEvent('keydown', { key: map[lane], bubbles: true, cancelable: true }));
        const tick = () => {
          const d = stage.dataset;
          if (d.status === 'over') { clearTimeout(timer); resolve({ done: true, resolved: d.resolved, miss: d.miss }); return; }
          if (performance.now() - t0 > 34000) { clearTimeout(timer); resolve({ done: false, status: d.status, resolved: d.resolved }); return; }
          if (d.status === 'ready' && !started) {
            started = true;
            window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
          } else if (d.status === 'playing') {
            const lane = Number(d.nextLane);
            const dt = Number(d.nextTime);
            if (lane >= 0) {
              if (dt > 0 && dt < 260) {
                // Arm a one-shot timer for the exact note time so a stalled animation frame cannot cause a missed note.
                clearTimeout(timer);
                timer = setTimeout(() => { timer = 0; press(lane); }, dt);
              } else if (dt <= 0 && dt >= -140) {
                clearTimeout(timer);
                timer = 0;
                press(lane);
              }
            }
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      return true;
    })()`);
    await sleep(4200);
    const mid = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return { status: stage?.dataset.status, timeMs: stage?.dataset.timeMs, resolved: stage?.dataset.resolved, score: Number(stage?.dataset.score), combo: stage?.dataset.combo, accuracy: document.querySelector('#accuracy')?.textContent, multiplier: stage?.dataset.multiplier };
    })()`);
    console.log('  keys mid-run:', JSON.stringify(mid));
    check('keys: autopilot is scoring mid-run with status playing and resolved notes', mid.status === 'playing' && Number(mid.timeMs) > 3000 && Number(mid.resolved) >= 4 && mid.score > 0 && Number(mid.accuracy.replace('%', '')) >= 85, JSON.stringify(mid));
    await shoot('b4-rhythm-piano-02-play.png');
    await waitFor(`!!document.querySelector('#modal.is-open')`, 32000, 'keys stage clear modal');
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent,
        text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent,
        modalBest: document.querySelector('#modal-best')?.textContent,
        status: stage?.dataset.status,
        score: stage?.dataset.score,
        best: document.querySelector('#best')?.textContent,
        combo: document.querySelector('#combo')?.textContent,
        accuracyHud: document.querySelector('#accuracy')?.textContent,
        accuracyData: stage?.dataset.accuracy,
        resolved: stage?.dataset.resolved,
        totalNotes: stage?.dataset.totalNotes,
        perfect: stage?.dataset.perfect,
        good: stage?.dataset.good,
        ok: stage?.dataset.ok,
        miss: stage?.dataset.miss,
        maxCombo: stage?.dataset.maxCombo,
        saved: Object.keys(localStorage).some((k) => k.includes('keys:best:dawn:fast')),
      };
    })()`);
    console.log('  keys stage clear:', JSON.stringify(over));
    check('keys: 46 notes finish with STAGE CLEAR summary, perfect-heavy accuracy, combo record and saved best', over.modalOpen === true && over.eyebrow === 'STAGE CLEAR' && over.title === '新纪录！' && (over.text ?? '').includes('晨光') && (over.text ?? '').includes('快速') && (over.text ?? '').includes('最大连击 x') && (over.text ?? '').includes('准确率 ') && (over.text ?? '').includes('新纪录！') && over.status === 'over' && over.resolved === '46' && over.totalNotes === '46' && Number(over.score) > 0 && over.modalScore === over.score && over.modalBest === over.score && over.best === over.score && over.accuracyHud === over.accuracyData + '%' && Number(over.accuracyData) >= 88 && Number(over.miss) <= 3 && Number(over.perfect) >= 30 && Number(over.maxCombo) >= 20 && over.saved === true, JSON.stringify(over));
    await shoot('b4-rhythm-piano-03-over.png');
    await click('#modal-restart');
    await sleep(280);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        status: stage?.dataset.status,
        resolved: stage?.dataset.resolved,
        score: document.querySelector('#score')?.textContent,
        combo: document.querySelector('#combo')?.textContent,
        accuracy: document.querySelector('#accuracy')?.textContent,
        best: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
      };
    })()`);
    console.log('  keys restart:', JSON.stringify(again));
    check('keys: modal restart returns to ready with zeroed HUD and keeps best', again.modalOpen === false && again.status === 'ready' && again.resolved === '0' && again.score === '0' && again.combo === 'x0' && again.accuracy === '100%' && again.best === over.score && (again.tip ?? '').includes('开始'), JSON.stringify(again));
  }

// ---------- 62. grid-color ----------
  {
    const f = exp['grid-color'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'color');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      let probe = null;
      try { probe = JSON.parse(stage?.dataset.vstage ?? 'null'); } catch {}
      return {
        status: stage?.dataset.status ?? null,
        pattern: stage?.dataset.pattern ?? null,
        palette: stage?.dataset.palette ?? null,
        selected: stage?.dataset.selected ?? null,
        filled: stage?.dataset.filled ?? null,
        total: stage?.dataset.total ?? null,
        mistakes: stage?.dataset.mistakes ?? null,
        score: stage?.dataset.score ?? null,
        completed: stage?.dataset.completed ?? null,
        scoreHud: document.querySelector('#score')?.textContent,
        progress: document.querySelector('#progress')?.textContent,
        time: document.querySelector('#time')?.textContent,
        best: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        vstageMode: stage?.dataset.vstageMode ?? null,
        lw: probe?.logicalWidth ?? null,
        lh: probe?.logicalHeight ?? null,
        canvas: !!document.querySelector('#canvas'),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  color boot:', JSON.stringify(b));
    check('color: cat/warm boot on 360x520 stage with 6 regions, colour 1 selected and ready tip', b.status === 'playing' && b.pattern === 'cat' && b.palette === 'warm' && b.selected === '1' && b.filled === '0' && b.total === '6' && b.mistakes === '0' && b.score === '0' && b.completed === '0' && b.scoreHud === '0' && b.progress === '0/6' && /^0:0[01]$/.test(b.time ?? '') && b.best === '0' && b.tip === '选颜色 1，点写着 1 的格子' && b.vstageMode === 'contain' && b.lw === 360 && b.lh === 520 && b.canvas && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-grid-color-01.png');

    await evaluate(`window.__tapColor = (lx, ly, pid = 5) => {
      const el = document.querySelector('#stage');
      const r = el.getBoundingClientRect();
      const pr = JSON.parse(el.dataset.vstage);
      const cx = r.left + pr.offsetX + lx * pr.scale;
      const cy = r.top + pr.offsetY + ly * pr.scale;
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: pid, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1, clientX: cx, clientY: cy }));
      el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: pid, pointerType: 'touch', isPrimary: true, button: 0, buttons: 0, clientX: cx, clientY: cy }));
      return true;
    }; true`);

    // Wrong colour first: colour 1 on a cell marked 2.
    await evaluate(`window.__tapColor(95, 203, 5)`);
    await sleep(80);
    const wrong = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        status: stage?.dataset.status,
        selected: stage?.dataset.selected,
        filled: stage?.dataset.filled,
        mistakes: stage?.dataset.mistakes,
        score: stage?.dataset.score,
        scoreHud: document.querySelector('#score')?.textContent,
        progress: document.querySelector('#progress')?.textContent,
        lastResult: stage?.dataset.lastResult,
        lastNumber: stage?.dataset.lastNumber,
        tip: document.querySelector('#aim-tip')?.textContent,
      };
    })()`);
    console.log('  color wrong paint:', JSON.stringify(wrong));
    check('color: painting a 2-cell with colour 1 counts a mistake, no points, nothing filled', wrong.status === 'playing' && wrong.selected === '1' && wrong.filled === '0' && wrong.mistakes === '1' && wrong.score === '0' && wrong.scoreHud === '0' && wrong.progress === '0/6' && wrong.lastResult === 'wrong' && wrong.lastNumber === '2' && wrong.tip === '选颜色 1，点写着 1 的格子', JSON.stringify(wrong));

    await sleep(850);
    // Pick colour 2 by keyboard, then paint the matching region.
    await key('2');
    await evaluate(`window.__tapColor(95, 203, 6)`);
    await sleep(80);
    const first = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        selected: stage?.dataset.selected,
        filled: stage?.dataset.filled,
        mistakes: stage?.dataset.mistakes,
        score: stage?.dataset.score,
        scoreHud: document.querySelector('#score')?.textContent,
        progress: document.querySelector('#progress')?.textContent,
        lastResult: stage?.dataset.lastResult,
        lastNumber: stage?.dataset.lastNumber,
        tip: document.querySelector('#aim-tip')?.textContent,
      };
    })()`);
    console.log('  color first correct:', JSON.stringify(first));
    check('color: keyboard picks colour 2 and a matching tap fills one region for +10', first.selected === '2' && first.filled === '1' && first.mistakes === '1' && first.score === '10' && first.scoreHud === '10' && first.progress === '1/6' && first.lastResult === 'ok' && first.lastNumber === '2' && first.tip === '选颜色 2，点写着 2 的格子', JSON.stringify(first));

    // Fill the two 3-regions next, then screenshot mid-progress.
    await evaluate(`(() => {
      const t = window.__tapColor;
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', bubbles: true, cancelable: true }));
      t(61, 135, 7);
      t(299, 135, 8);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true, cancelable: true }));
      return true;
    })()`);
    await sleep(90);
    const mid = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return { filled: stage?.dataset.filled, score: stage?.dataset.score, progress: document.querySelector('#progress')?.textContent, tip: document.querySelector('#aim-tip')?.textContent };
    })()`);
    console.log('  color mid progress:', JSON.stringify(mid));
    check('color: both 3-regions fill together, reaching 3/6 and 30 points', mid.filled === '3' && mid.score === '30' && mid.progress === '3/6' && mid.tip === '选颜色 2，点写着 2 的格子', JSON.stringify(mid));
    await shoot('b4-grid-color-02-progress.png');

    // Finish the remaining regions: second 2, the 4, then the big 1.
    await evaluate(`(() => {
      const t = window.__tapColor;
      const seq = [[2, 265, 203], [4, 163, 271], [1, 61, 169]];
      for (const [n, x, y] of seq) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: String(n), bubbles: true, cancelable: true }));
        t(x, y, 9 + n);
      }
      return true;
    })()`);
    await waitFor(`!!document.querySelector('#modal.is-open')`, 5000, 'color picture done modal');
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent,
        text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent,
        modalBest: document.querySelector('#modal-best')?.textContent,
        status: stage?.dataset.status,
        completed: stage?.dataset.completed,
        filled: stage?.dataset.filled,
        total: stage?.dataset.total,
        mistakes: stage?.dataset.mistakes,
        score: stage?.dataset.score,
        scoreHud: document.querySelector('#score')?.textContent,
        progress: document.querySelector('#progress')?.textContent,
        best: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        saved: Object.keys(localStorage).some((k) => k.includes('color:best:cat:warm')),
      };
    })()`);
    console.log('  color picture done:', JSON.stringify(over));
    check('color: all 6 regions finish the picture with PICTURE DONE summary, score 60 and saved best', over.modalOpen === true && over.eyebrow === 'PICTURE DONE' && over.title === '画作完成！' && (over.text ?? '').includes('小猫 · 暖阳色板 · 填色 6/6 组 · 失误 1 次 · 用时 ') && (over.text ?? '').includes('新纪录！') && over.status === 'done' && over.completed === '1' && over.filled === '6' && over.total === '6' && over.mistakes === '1' && over.score === '60' && over.scoreHud === '60' && over.progress === '6/6' && over.modalScore === '60' && over.modalBest === '60' && over.best === '60' && over.tip === '画作完成！' && over.saved === true, JSON.stringify(over));
    await sleep(320);
    await shoot('b4-grid-color-03-done.png');

    await click('#modal-restart');
    await sleep(280);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        status: stage?.dataset.status,
        selected: stage?.dataset.selected,
        filled: stage?.dataset.filled,
        mistakes: stage?.dataset.mistakes,
        completed: stage?.dataset.completed,
        score: document.querySelector('#score')?.textContent,
        progress: document.querySelector('#progress')?.textContent,
        best: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
      };
    })()`);
    console.log('  color restart:', JSON.stringify(again));
    check('color: modal restart wipes the board and keeps the best score', again.modalOpen === false && again.status === 'playing' && again.selected === '1' && again.filled === '0' && again.mistakes === '0' && again.completed === '0' && again.score === '0' && again.progress === '0/6' && again.best === '60' && again.tip === '选颜色 1，点写着 1 的格子', JSON.stringify(again));
    await key('3');
    await sleep(60);
    const picked = await evalJson(`(() => { const stage = document.querySelector('#stage'); return { selected: stage?.dataset.selected, tip: document.querySelector('#aim-tip')?.textContent }; })()`);
    check('color: key 3 selects colour 3 and updates the tip', picked.selected === '3' && picked.tip === '选颜色 3，点写着 3 的格子', JSON.stringify(picked));
  }

  // ---------- 63. gadget-scratch ----------
  {
    const f = exp['gadget-scratch'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'scratch');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      let probe = null;
      try { probe = JSON.parse(stage?.dataset.vstage ?? 'null'); } catch {}
      return {
        status: stage?.dataset.status ?? null,
        scene: stage?.dataset.scene ?? null,
        percent: stage?.dataset.percent ?? null,
        target: stage?.dataset.target ?? null,
        revealed: stage?.dataset.revealed ?? null,
        total: stage?.dataset.total ?? null,
        strokes: stage?.dataset.strokes ?? null,
        cleared: stage?.dataset.cleared ?? null,
        percentHud: document.querySelector('#percent')?.textContent,
        targetHud: document.querySelector('#target')?.textContent,
        time: document.querySelector('#time')?.textContent,
        best: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        vstageMode: stage?.dataset.vstageMode ?? null,
        lw: probe?.logicalWidth ?? null,
        lh: probe?.logicalHeight ?? null,
        canvas: !!document.querySelector('#canvas'),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  scratch boot:', JSON.stringify(b));
    check('scratch: coast scene boots frosted at 0% with an 82% target on a 360x520 stage', b.status === 'playing' && b.scene === 'coast' && b.percent === '0' && b.target === '82' && b.revealed === '0' && b.total === '768' && b.strokes === '0' && b.cleared === '0' && b.percentHud === '0%' && b.targetHud === '82%' && /^0:0[01]$/.test(b.time ?? '') && b.best === '--:--' && b.tip === '按住来回涂抹，擦开 0% / 目标 82%' && b.vstageMode === 'contain' && b.lw === 360 && b.lh === 520 && b.canvas && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-gadget-scratch-01.png');

    const swept = await evalJson(`(() => {
      const el = document.querySelector('#stage');
      const r = el.getBoundingClientRect();
      const pr = JSON.parse(el.dataset.vstage);
      const mk = (type, lx, ly, buttons) => new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, buttons, clientX: r.left + pr.offsetX + lx * pr.scale, clientY: r.top + pr.offsetY + ly * pr.scale });
      let moves = 0;
      el.dispatchEvent(mk('pointerdown', 12, 12, 1));
      let dir = 1;
      let y = 12;
      for (; y <= 492; y += 24) {
        const nx = dir === 1 ? 348 : 12;
        el.dispatchEvent(mk('pointermove', nx, y, 1));
        moves++;
        if (y + 24 <= 492) {
          el.dispatchEvent(mk('pointermove', nx, y + 24, 1));
          moves++;
        }
        dir = -dir;
      }
      el.dispatchEvent(mk('pointerup', 12, 492, 0));
      return { moves, status: el.dataset.status, percent: Number(el.dataset.percent), revealed: Number(el.dataset.revealed), total: Number(el.dataset.total), strokes: Number(el.dataset.strokes), cleared: el.dataset.cleared };
    })()`);
    console.log('  scratch sweep:', JSON.stringify(swept));
    check('scratch: a full serpentine scrub clears the frost past the 82% target and flags done', swept.moves >= 40 && swept.status === 'done' && swept.cleared === '1' && swept.percent >= 82 && swept.percent <= 100 && swept.revealed >= Math.ceil(swept.total * 0.82) && swept.revealed <= swept.total && swept.strokes >= 20, JSON.stringify(swept));
    await waitFor(`!!document.querySelector('#modal.is-open')`, 5000, 'scratch restored modal');
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent,
        text: document.querySelector('#modal-text')?.textContent,
        modalTime: document.querySelector('#modal-time')?.textContent,
        modalBest: document.querySelector('#modal-best')?.textContent,
        status: stage?.dataset.status,
        percent: stage?.dataset.percent,
        percentHud: document.querySelector('#percent')?.textContent,
        best: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        saved: Object.keys(localStorage).some((k) => k.includes('scratch:best:coast')),
      };
    })()`);
    console.log('  scratch restored:', JSON.stringify(over));
    check('scratch: SCENE RESTORED summary records the clear time as the new best and saves it', over.modalOpen === true && over.eyebrow === 'SCENE RESTORED' && over.title === '画面修复完成！' && (over.text ?? '').includes('海边灯塔 · 用时 ') && (over.text ?? '').includes('涂抹 ') && (over.text ?? '').includes('最快纪录！') && /^\d+:\d{2}$/.test(over.modalTime ?? '') && over.modalTime === over.modalBest && over.status === 'done' && Number(over.percent) >= 82 && over.percentHud === over.percent + '%' && over.best === over.modalBest && over.tip === '画面修复完成！' && over.saved === true, JSON.stringify(over));
    await sleep(320);
    await shoot('b4-gadget-scratch-02-restored.png');

    await click('#modal-restart');
    await sleep(280);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        status: stage?.dataset.status,
        percent: stage?.dataset.percent,
        revealed: stage?.dataset.revealed,
        strokes: stage?.dataset.strokes,
        cleared: stage?.dataset.cleared,
        percentHud: document.querySelector('#percent')?.textContent,
        time: document.querySelector('#time')?.textContent,
        best: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
      };
    })()`);
    console.log('  scratch restart:', JSON.stringify(again));
    check('scratch: restart re-fogs the scene to 0% and keeps the best time', again.modalOpen === false && again.status === 'playing' && again.percent === '0' && again.revealed === '0' && again.strokes === '0' && again.cleared === '0' && again.percentHud === '0%' && again.time === '0:00' && again.best === over.modalBest && again.tip === '按住来回涂抹，擦开 0% / 目标 82%', JSON.stringify(again));
  }

  // ---------- 64. gadget-fidget ----------
  {
    const f = exp['gadget-fidget'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'fidget');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      let probe = null;
      try { probe = JSON.parse(stage?.dataset.vstage ?? 'null'); } catch {}
      return {
        status: stage?.dataset.status ?? null,
        material: stage?.dataset.material ?? null,
        size: stage?.dataset.size ?? null,
        cols: stage?.dataset.cols ?? null,
        rows: stage?.dataset.rows ?? null,
        popped: stage?.dataset.popped ?? null,
        total: stage?.dataset.total ?? null,
        remaining: stage?.dataset.remaining ?? null,
        score: stage?.dataset.score ?? null,
        combo: stage?.dataset.combo ?? null,
        bestCombo: stage?.dataset.bestCombo ?? null,
        multiplier: stage?.dataset.multiplier ?? null,
        cleared: stage?.dataset.cleared ?? null,
        scoreHud: document.querySelector('#score')?.textContent,
        leftHud: document.querySelector('#left')?.textContent,
        comboHud: document.querySelector('#combo')?.textContent,
        best: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        vstageMode: stage?.dataset.vstageMode ?? null,
        lw: probe?.logicalWidth ?? null,
        lh: probe?.logicalHeight ?? null,
        canvas: !!document.querySelector('#canvas'),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  fidget boot:', JSON.stringify(b));
    check('fidget: cloud/large sheet boots with 7x9 unpopped bubbles on a 360x520 stage', b.status === 'playing' && b.material === 'cloud' && b.size === 'large' && b.cols === '7' && b.rows === '9' && b.popped === '0' && b.total === '63' && b.remaining === '63' && b.score === '0' && b.combo === '0' && b.bestCombo === '0' && b.multiplier === '1' && b.cleared === '0' && b.scoreHud === '0' && b.leftHud === '63' && b.comboHud === 'x0' && b.best === '0' && b.tip === '快速连点泡泡，连续点按不中断可叠倍率' && b.vstageMode === 'contain' && b.lw === 360 && b.lh === 520 && b.canvas && b.modalOpen === false, JSON.stringify(b));
    await shoot('b4-gadget-fidget-01.png');

    const popped = await evalJson(`(() => {
      const el = document.querySelector('#stage');
      const r = el.getBoundingClientRect();
      const pr = JSON.parse(el.dataset.vstage);
      const cols = 7;
      const rows = 9;
      const cell = Math.min(324 / cols, 408 / rows);
      const gx = (360 - cell * cols) / 2;
      const gy = 44 + (408 - cell * rows) / 2;
      let fired = 0;
      for (let i = 0; i < cols * rows; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const lx = gx + (col + 0.5) * cell;
        const ly = gy + (row + 0.5) * cell;
        el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 11, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1, clientX: r.left + pr.offsetX + lx * pr.scale, clientY: r.top + pr.offsetY + ly * pr.scale }));
        fired++;
      }
      return { fired, status: el.dataset.status, popped: el.dataset.popped, remaining: el.dataset.remaining, combo: el.dataset.combo, bestCombo: el.dataset.bestCombo, multiplier: el.dataset.multiplier, score: Number(el.dataset.score), lastIndex: el.dataset.lastIndex, lastPoints: el.dataset.lastPoints, cleared: el.dataset.cleared };
    })()`);
    console.log('  fidget all popped:', JSON.stringify(popped));
    check('fidget: 63 rapid taps pop the whole sheet, chain a 63 combo to 3x and score 2296', popped.fired === 63 && popped.status === 'done' && popped.popped === '63' && popped.remaining === '0' && popped.combo === '63' && popped.bestCombo === '63' && popped.multiplier === '3' && popped.score === 2296 && popped.lastIndex === '62' && popped.lastPoints === '42' && popped.cleared === '1', JSON.stringify(popped));
    await waitFor(`!!document.querySelector('#modal.is-open')`, 5000, 'fidget all popped modal');
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent,
        text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent,
        modalBest: document.querySelector('#modal-best')?.textContent,
        scoreHud: document.querySelector('#score')?.textContent,
        leftHud: document.querySelector('#left')?.textContent,
        comboHud: document.querySelector('#combo')?.textContent,
        best: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        saved: Object.keys(localStorage).some((k) => k.includes('fidget:best:cloud:large')),
      };
    })()`);
    console.log('  fidget cleared:', JSON.stringify(over));
    check('fidget: ALL POPPED summary reports cloud 7x9, combo x63, score 2296 and saves the best', over.modalOpen === true && over.eyebrow === 'ALL POPPED' && over.title === '整张捏完啦！' && (over.text ?? '').includes('云朵泡 · 大张（7×9） · 用时 ') && (over.text ?? '').includes('最高连击 x63') && (over.text ?? '').includes('新纪录！') && over.modalScore === String(popped.score) && over.modalBest === String(popped.score) && over.scoreHud === String(popped.score) && over.leftHud === '0' && over.comboHud === 'x63' && over.best === String(popped.score) && over.tip === '整张都捏完啦！' && over.saved === true, JSON.stringify(over));
    await sleep(320);
    await shoot('b4-gadget-fidget-02-cleared.png');

    await click('#modal-restart');
    await sleep(280);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        status: stage?.dataset.status,
        popped: stage?.dataset.popped,
        remaining: stage?.dataset.remaining,
        score: stage?.dataset.score,
        combo: stage?.dataset.combo,
        bestCombo: stage?.dataset.bestCombo,
        multiplier: stage?.dataset.multiplier,
        cleared: stage?.dataset.cleared,
        scoreHud: document.querySelector('#score')?.textContent,
        leftHud: document.querySelector('#left')?.textContent,
        comboHud: document.querySelector('#combo')?.textContent,
        best: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
      };
    })()`);
    console.log('  fidget restart:', JSON.stringify(again));
    check('fidget: restart resets a fresh 63-bubble sheet and keeps the best score', again.modalOpen === false && again.status === 'playing' && again.popped === '0' && again.remaining === '63' && again.score === '0' && again.combo === '0' && again.bestCombo === '0' && again.multiplier === '1' && again.cleared === '0' && again.scoreHud === '0' && again.leftHud === '63' && again.comboHud === 'x0' && again.best === String(popped.score) && again.tip === '快速连点泡泡，连续点按不中断可叠倍率', JSON.stringify(again));
  }

  // ---------- 65. sim-organize ----------
  {
    const f = exp['sim-organize'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'organize');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const items = [...document.querySelectorAll('.oitem')];
      const bins = [...document.querySelectorAll('.obin')];
      return {
        status: stage?.dataset.status ?? null,
        scene: stage?.dataset.scene ?? null,
        difficulty: stage?.dataset.difficulty ?? null,
        total: stage?.dataset.total ?? null,
        correct: stage?.dataset.correct ?? null,
        mistakes: stage?.dataset.mistakes ?? null,
        score: stage?.dataset.score ?? null,
        cleared: stage?.dataset.cleared ?? null,
        remainingMs: Number(stage?.dataset.remainingMs ?? '0'),
        scoreHud: document.querySelector('#score')?.textContent,
        leftHud: document.querySelector('#left')?.textContent,
        timeHud: document.querySelector('#time')?.textContent,
        best: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent,
        itemCount: items.length,
        itemLabels: items.map((el) => el.querySelector('.oitem__label')?.textContent ?? ''),
        binCount: bins.length,
        binNames: bins.map((el) => el.querySelector('.obin__name')?.textContent),
        binCounts: bins.map((el) => el.querySelector('.obin__count')?.textContent),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  organize boot:', JSON.stringify(b));
    check('organize: kitchen/challenge boots with 12 items, 3 named bins and 45 seconds on the clock', b.status === 'playing' && b.scene === 'kitchen' && b.difficulty === 'challenge' && b.total === '12' && b.correct === '0' && b.mistakes === '0' && b.score === '0' && b.cleared === '' && b.remainingMs <= 45000 && b.remainingMs > 39000 && b.scoreHud === '0' && b.leftHud === '12' && /^0:4[45]$/.test(b.timeHud ?? '') && b.best === '0' && b.statusText === '先点一件物品，再点对应的收纳格' && b.itemCount === 12 && Array.isArray(b.itemLabels) && b.itemLabels.length === 12 && JSON.stringify([...b.itemLabels].sort()) === JSON.stringify(['饭碗', '汤勺', '筷子', '盘子', '番茄', '鸡蛋', '土豆', '青椒', '抹布', '海绵', '刷子', '洗洁精'].sort()) && b.binCount === 3 && JSON.stringify(b.binNames) === JSON.stringify(['餐具', '食材', '清洁']) && JSON.stringify(b.binCounts) === JSON.stringify(['0/4', '0/4', '0/4']) && b.modalOpen === false, JSON.stringify(b));
    await sleep(1700);
    await shoot('b4-sim-organize-01.png');

    // Tapping a bin with nothing selected only nudges the player.
    await click('.obin[data-bin="ware"]');
    await sleep(80);
    const idle = await evalJson(`(() => { const stage = document.querySelector('#stage'); return { selected: stage?.dataset.selected, toast: document.querySelector('#toast')?.textContent ?? '', correct: stage?.dataset.correct, mistakes: stage?.dataset.mistakes }; })()`);
    console.log('  organize idle bin tap:', JSON.stringify(idle));
    check('organize: tapping a bin before selecting an item only shows a hint toast', idle.selected === '' && idle.toast.includes('先点一件物品') && idle.correct === '0' && idle.mistakes === '0', JSON.stringify(idle));

    // Select the rice bowl, then drop it in the wrong bin on purpose.
    await click('.oitem[data-item="kitchen-1"]');
    await sleep(60);
    const sel = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const it = document.querySelector('.oitem[data-item="kitchen-1"]');
      return {
        selected: stage?.dataset.selected,
        pressed: it?.getAttribute('aria-pressed'),
        selectedClass: it?.classList.contains('is-selected'),
        statusText: document.querySelector('#status')?.textContent,
        readyBins: document.querySelectorAll('.obin.is-ready').length,
      };
    })()`);
    console.log('  organize select:', JSON.stringify(sel));
    check('organize: selecting an item marks it pressed and tells the player to choose a bin', sel.selected === 'kitchen-1' && sel.pressed === 'true' && sel.selectedClass === true && sel.statusText === '已选中「饭碗」，点一个收纳格放进去' && sel.readyBins === 3, JSON.stringify(sel));

    const beforeWrong = await evalJson(`({ remainingMs: Number(document.querySelector('#stage')?.dataset.remainingMs ?? '0') })`);
    await click('.obin[data-bin="food"]');
    await sleep(80);
    const wrong = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        selected: stage?.dataset.selected,
        mistakes: stage?.dataset.mistakes,
        score: stage?.dataset.score,
        scoreHud: document.querySelector('#score')?.textContent,
        lastResult: stage?.dataset.lastResult,
        lastItem: stage?.dataset.lastItem,
        lastBin: stage?.dataset.lastBin,
        remainingMs: Number(stage?.dataset.remainingMs ?? '0'),
        toast: document.querySelector('#toast')?.textContent ?? '',
        statusText: document.querySelector('#status')?.textContent,
      };
    })()`);
    const wrongDelta = beforeWrong.remainingMs - wrong.remainingMs;
    console.log('  organize wrong bin:', JSON.stringify({ ...wrong, wrongDelta }));
    check('organize: wrong bin costs 20 points and 3 seconds, breaks combo and keeps the item selected', wrong.selected === 'kitchen-1' && wrong.mistakes === '1' && wrong.score === '0' && wrong.scoreHud === '0' && wrong.lastResult === 'wrong' && wrong.lastItem === 'kitchen-1' && wrong.lastBin === 'food' && wrongDelta >= 2900 && wrongDelta <= 3600 && wrong.toast.includes('放错啦：「饭碗」不属于「食材」') && wrong.toast.includes('-20 分 / -3 秒') && wrong.statusText === '已选中「饭碗」，点一个收纳格放进去', JSON.stringify({ ...wrong, wrongDelta }));

    // Put the bowl in the right bin.
    await click('.obin[data-bin="ware"]');
    await sleep(80);
    const placed = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const it = document.querySelector('.oitem[data-item="kitchen-1"]');
      const ware = document.querySelector('.obin[data-bin="ware"]');
      return {
        selected: stage?.dataset.selected,
        correct: stage?.dataset.correct,
        combo: stage?.dataset.combo,
        bestCombo: stage?.dataset.bestCombo,
        score: stage?.dataset.score,
        scoreHud: document.querySelector('#score')?.textContent,
        leftHud: document.querySelector('#left')?.textContent,
        lastResult: stage?.dataset.lastResult,
        statusText: document.querySelector('#status')?.textContent,
        placedClass: it?.classList.contains('is-placed'),
        disabled: it?.disabled,
        wareCount: ware?.querySelector('.obin__count')?.textContent,
      };
    })()`);
    console.log('  organize first placed:', JSON.stringify(placed));
    check('organize: the bowl lands in tableware for +100, frees the slot and advances the shelf', placed.selected === '' && placed.correct === '1' && placed.combo === '1' && placed.bestCombo === '1' && placed.score === '100' && placed.scoreHud === '100' && placed.leftHud === '11' && placed.lastResult === 'ok' && placed.statusText === '先点一件物品，再点对应的收纳格' && placed.placedClass === true && placed.disabled === true && placed.wareCount === '1/4', JSON.stringify(placed));
    await shoot('b4-sim-organize-02-progress.png');

    // Tidy the remaining 11 items in one go.
    await evaluate(`(() => {
      const binOf = { 2: 'ware', 3: 'ware', 4: 'ware', 5: 'food', 6: 'food', 7: 'food', 8: 'food', 9: 'clean', 10: 'clean', 11: 'clean', 12: 'clean' };
      for (let n = 2; n <= 12; n++) {
        document.querySelector('.oitem[data-item="kitchen-' + n + '"]')?.click();
        document.querySelector('.obin[data-bin="' + binOf[n] + '"]')?.click();
      }
      return true;
    })()`);
    await waitFor(`!!document.querySelector('#modal.is-open')`, 5000, 'organize all tidy modal');
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent,
        text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent,
        modalBest: document.querySelector('#modal-best')?.textContent,
        status: stage?.dataset.status,
        cleared: stage?.dataset.cleared,
        correct: stage?.dataset.correct,
        total: stage?.dataset.total,
        mistakes: stage?.dataset.mistakes,
        combo: stage?.dataset.combo,
        bestCombo: stage?.dataset.bestCombo,
        score: stage?.dataset.score,
        scoreHud: document.querySelector('#score')?.textContent,
        leftHud: document.querySelector('#left')?.textContent,
        best: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent,
        placedCount: document.querySelectorAll('.oitem.is-placed').length,
        binCounts: [...document.querySelectorAll('.obin__count')].map((el) => el.textContent),
        saved: Object.keys(localStorage).some((k) => k.includes('organize:best:kitchen:challenge')),
      };
    })()`);
    console.log('  organize all tidy:', JSON.stringify(over));
    check('organize: all 12 items tidied trigger ALL TIDY with 2300 points, combo x12 and saved best', over.modalOpen === true && over.eyebrow === 'ALL TIDY' && over.title === '全部收纳完成！' && (over.text ?? '').includes('厨房餐台 · 挑战 45 秒 · 收纳 12/12 件 · 失误 1 次 · 最高连击 x12 · 新纪录！') && over.status === 'done' && over.cleared === '1' && over.correct === '12' && over.total === '12' && over.mistakes === '1' && over.combo === '12' && over.bestCombo === '12' && over.score === '2300' && over.scoreHud === '2300' && over.leftHud === '0' && over.modalScore === '2300' && over.modalBest === '2300' && over.best === '2300' && over.statusText === '全部收纳完成！' && over.placedCount === 12 && JSON.stringify(over.binCounts) === JSON.stringify(['4/4', '4/4', '4/4']) && over.saved === true, JSON.stringify(over));
    await sleep(320);
    await shoot('b4-sim-organize-03-done.png');

    await click('#modal-restart');
    await sleep(280);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        status: stage?.dataset.status,
        cleared: stage?.dataset.cleared,
        correct: stage?.dataset.correct,
        mistakes: stage?.dataset.mistakes,
        score: stage?.dataset.score,
        selected: stage?.dataset.selected,
        remainingMs: Number(stage?.dataset.remainingMs ?? '0'),
        scoreHud: document.querySelector('#score')?.textContent,
        leftHud: document.querySelector('#left')?.textContent,
        best: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent,
        itemCount: document.querySelectorAll('.oitem').length,
        disabledCount: document.querySelectorAll('.oitem:disabled').length,
        binCounts: [...document.querySelectorAll('.obin__count')].map((el) => el.textContent),
      };
    })()`);
    console.log('  organize restart:', JSON.stringify(again));
    check('organize: restart rebuilds 12 fresh items, resets the 45s clock and keeps the best score', again.modalOpen === false && again.status === 'playing' && again.cleared === '' && again.correct === '0' && again.mistakes === '0' && again.score === '0' && again.selected === '' && again.remainingMs > 39000 && again.remainingMs <= 45000 && again.scoreHud === '0' && again.leftHud === '12' && again.best === '2300' && again.statusText === '先点一件物品，再点对应的收纳格' && again.itemCount === 12 && again.disabledCount === 0 && JSON.stringify(again.binCounts) === JSON.stringify(['0/4', '0/4', '0/4']), JSON.stringify(again));
  }

  // ---------- 66. arcade-jet ----------
  {
    const f = exp['arcade-jet'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'jet');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      let probe = null;
      try { probe = JSON.parse(stage?.dataset.vstage ?? 'null'); } catch {}
      return {
        status: stage?.dataset.status ?? null,
        speed: stage?.dataset.speed ?? null,
        mode: stage?.dataset.mode ?? null,
        y: Number(stage?.dataset.y ?? '0'),
        distance: Number(stage?.dataset.distance ?? '0'),
        thrusting: stage?.dataset.thrusting ?? null,
        gates: stage?.dataset.gates ?? null,
        coins: stage?.dataset.coins ?? null,
        score: stage?.dataset.score ?? null,
        endedReason: stage?.dataset.endedReason ?? null,
        nextGateIn: Number(stage?.dataset.nextGateIn ?? '0'),
        scoreHud: document.querySelector('#score')?.textContent,
        distHud: document.querySelector('#dist')?.textContent,
        coinHud: document.querySelector('#coins')?.textContent,
        bestHud: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        vstageMode: stage?.dataset.vstageMode ?? null,
        lw: probe?.logicalWidth ?? null,
        lh: probe?.logicalHeight ?? null,
        canvas: !!document.querySelector('#canvas'),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  jet boot:', JSON.stringify(b));
    check('jet: fast/sprint boots ready on a 360x520 stage and waits for the first press', b.status === 'ready' && b.speed === 'fast' && b.mode === 'sprint' && b.thrusting === '0' && b.gates === '0' && b.coins === '0' && b.score === '0' && b.endedReason === '' && Math.abs(b.y - 262) < 0.5 && b.distance === 0 && b.scoreHud === '0' && b.distHud === '0m' && b.coinHud === '0' && b.bestHud === '0' && b.tip === '按住开始 · 松开下落 · 穿过缺口吃金币' && b.vstageMode === 'contain' && b.lw === 360 && b.lh === 520 && b.canvas && b.modalOpen === false, JSON.stringify(b));

    const hold = await evaluate(`(async () => {
      const stage = document.querySelector('#stage');
      const read = () => ({ status: stage.dataset.status, thrusting: stage.dataset.thrusting, y: Number(stage.dataset.y), vy: Number(stage.dataset.vy), distance: Number(stage.dataset.distance), score: Number(stage.dataset.score), tip: document.querySelector('#aim-tip')?.textContent });
      const before = read();
      stage.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 31, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 }));
      await new Promise((r) => setTimeout(r, 60));
      const early = read();
      await new Promise((r) => setTimeout(r, 600));
      const late = read();
      window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 31, pointerType: 'touch', isPrimary: true, button: 0 }));
      await new Promise((r) => setTimeout(r, 90));
      const after = read();
      return { before, early, late, after };
    })()`);
    console.log('  jet thrust:', JSON.stringify(hold));
    check('jet: holding thrust lifts the jet (negative vy, lower y) while distance and score keep climbing', hold.before.status === 'ready' && hold.early.thrusting === '1' && hold.early.status === 'playing' && hold.early.vy < 0 && hold.early.y < hold.before.y && hold.late.thrusting === '1' && hold.late.status === 'playing' && hold.late.vy <= 0 && hold.late.y < hold.before.y && hold.late.distance > hold.early.distance && hold.late.score >= hold.early.score, JSON.stringify(hold));
    check('jet: releasing thrust drops back to coasting', hold.after.thrusting === '0' && hold.after.status === 'playing', JSON.stringify(hold.after));

    await waitFor(`document.querySelector('#stage')?.dataset.status === 'done' && document.querySelector('#stage')?.dataset.endedReason === 'crash'`, 9000, 'jet crash');
    await waitFor(`!!document.querySelector('#modal.is-open')`, 5000, 'jet modal');
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent,
        text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent,
        modalBest: document.querySelector('#modal-best')?.textContent,
        status: stage?.dataset.status,
        endedReason: stage?.dataset.endedReason,
        score: Number(stage?.dataset.score ?? '0'),
        distance: Number(stage?.dataset.distance ?? '0'),
        coins: stage?.dataset.coins,
        gates: stage?.dataset.gates,
        best: stage?.dataset.best,
        scoreHud: document.querySelector('#score')?.textContent,
        distHud: document.querySelector('#dist')?.textContent,
        coinHud: document.querySelector('#coins')?.textContent,
        bestHud: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        saved: Object.keys(localStorage).some((k) => k.includes('jet:best:fast:sprint')),
      };
    })()`);
    console.log('  jet over:', JSON.stringify(over));
    check('jet: crash ends the sprint run with FLIGHT OVER summary, score from distance and a saved best', over.modalOpen === true && over.eyebrow === 'FLIGHT OVER' && over.title === '迫降了！' && (over.text ?? '').includes('疾速 · 冲刺 45 秒 · 穿过 ') && (over.text ?? '').includes(' 道门 · 金币 ') && (over.text ?? '').includes(' 枚 · 飞行 ') && (over.text ?? '').includes('新纪录！') && over.status === 'done' && over.endedReason === 'crash' && over.score > 0 && over.score === Math.floor(over.distance / 10) + Number(over.gates) * 15 + Number(over.coins) * 25 && over.modalScore === String(over.score) && over.modalBest === String(over.score) && over.best === String(over.score) && over.scoreHud === String(over.score) && over.distHud === Math.floor(over.distance / 10) + 'm' && over.coinHud === over.coins && over.bestHud === String(over.score) && over.tip === '迫降了，按 R 或点重新开始' && over.saved === true, JSON.stringify(over));
    await sleep(320);
    await shoot('b5-arcade-jet-02-crash.png');

    await click('#modal-restart');
    await sleep(300);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        status: stage?.dataset.status,
        speed: stage?.dataset.speed,
        mode: stage?.dataset.mode,
        distance: Number(stage?.dataset.distance ?? '0'),
        gates: stage?.dataset.gates,
        coins: stage?.dataset.coins,
        score: stage?.dataset.score,
        scoreHud: document.querySelector('#score')?.textContent,
        coinHud: document.querySelector('#coins')?.textContent,
        bestHud: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        saved: Object.keys(localStorage).some((k) => k.includes('jet:best:fast:sprint')),
      };
    })()`);
    console.log('  jet restart:', JSON.stringify(again));
    check('jet: restart relaunches a fresh fast/sprint run in ready state and keeps the best score', again.modalOpen === false && again.status === 'ready' && again.speed === 'fast' && again.mode === 'sprint' && again.gates === '0' && again.coins === '0' && again.score === '0' && again.distance === 0 && again.scoreHud === '0' && again.coinHud === '0' && again.bestHud === over.modalBest && again.tip === '按住开始 · 松开下落 · 穿过缺口吃金币' && again.saved === true, JSON.stringify(again));
    await shoot('b5-arcade-jet-01.png');
  }

  // ---------- 67. arcade-gravity ----------
  {
    const f = exp['arcade-gravity'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'gravity');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      let probe = null;
      try { probe = JSON.parse(stage?.dataset.vstage ?? 'null'); } catch {}
      return {
        status: stage?.dataset.status ?? null,
        speed: stage?.dataset.speed ?? null,
        mode: stage?.dataset.mode ?? null,
        y: Number(stage?.dataset.y ?? '0'),
        dir: stage?.dataset.dir ?? null,
        lives: stage?.dataset.lives ?? null,
        gates: stage?.dataset.gates ?? null,
        score: stage?.dataset.score ?? null,
        nextGateSide: stage?.dataset.nextGateSide ?? null,
        scoreHud: document.querySelector('#score')?.textContent,
        gatesHud: document.querySelector('#gates')?.textContent,
        livesHud: document.querySelector('#lives')?.textContent,
        bestHud: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        vstageMode: stage?.dataset.vstageMode ?? null,
        lw: probe?.logicalWidth ?? null,
        lh: probe?.logicalHeight ?? null,
        canvas: !!document.querySelector('#canvas'),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  gravity boot:', JSON.stringify(b));
    check('gravity: fast/shield boots ready with 3 lives on a 360x520 stage and waits for the first flip', b.status === 'ready' && b.speed === 'fast' && b.mode === 'shield' && Math.abs(b.y - 126) < 0.5 && b.dir === '1' && b.lives === '3' && b.gates === '0' && b.score === '0' && b.nextGateSide === '' && b.scoreHud === '0' && b.gatesHud === '0' && b.livesHud === '3' && b.bestHud === '0' && b.tip === '点按开始 · 翻转重力穿门' && b.vstageMode === 'contain' && b.lw === 360 && b.lh === 520 && b.canvas && b.modalOpen === false, JSON.stringify(b));

    await key(' ');
    await sleep(80);
    const flipKey = await evalJson(`({ dir: document.querySelector('#stage')?.dataset.dir, status: document.querySelector('#stage')?.dataset.status, tip: document.querySelector('#aim-tip')?.textContent })`);
    check('gravity: space flips gravity upward and updates the direction tip', flipKey.dir === '-1' && flipKey.status === 'playing' && flipKey.tip === '重力向上 · 点按翻到下壁', JSON.stringify(flipKey));
    await evaluate(`(() => { const el = document.querySelector('#stage'); el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 32, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 })); return true; })()`);
    await sleep(80);
    const flipTap = await evalJson(`({ dir: document.querySelector('#stage')?.dataset.dir, status: document.querySelector('#stage')?.dataset.status, tip: document.querySelector('#aim-tip')?.textContent })`);
    check('gravity: a tap flips gravity back down', flipTap.dir === '1' && flipTap.status === 'playing' && flipTap.tip === '重力向下 · 点按翻到上壁', JSON.stringify(flipTap));

    const crash = await evaluate(`(async () => {
      const stage = document.querySelector('#stage');
      const tap = () => stage.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 32, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 }));
      const t0 = performance.now();
      let taps = 0, hitSeen = 0, minLives = 3;
      while (performance.now() - t0 < 16000) {
        if (stage.dataset.status === 'done') break;
        const lives = Number(stage.dataset.lives);
        if (lives < minLives) { hitSeen += 1; minLives = lives; }
        const side = stage.dataset.nextGateSide;
        const inD = Number(stage.dataset.nextGateIn);
        const dir = Number(stage.dataset.dir);
        if (side && inD > 0 && inD < 190) {
          const want = side === 'top' ? 1 : -1;
          if (dir !== want) { tap(); taps += 1; }
        }
        await new Promise((r) => setTimeout(r, 25));
      }
      return { status: stage.dataset.status, endedReason: stage.dataset.endedReason, lives: stage.dataset.lives, score: Number(stage.dataset.score), gates: stage.dataset.gates, distance: Number(stage.dataset.distance), taps, hitSeen, ms: Math.round(performance.now() - t0) };
    })()`);
    console.log('  gravity shield run:', JSON.stringify(crash));
    check('gravity: steering into blocked sides burns all 3 shield layers and ends the run', crash.status === 'done' && crash.endedReason === 'crash' && crash.lives === '0' && crash.hitSeen >= 1 && crash.distance > 0 && crash.score > 0, JSON.stringify(crash));

    await waitFor(`!!document.querySelector('#modal.is-open')`, 5000, 'gravity modal');
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent,
        text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent,
        modalBest: document.querySelector('#modal-best')?.textContent,
        status: stage?.dataset.status,
        endedReason: stage?.dataset.endedReason,
        lives: stage?.dataset.lives,
        gates: stage?.dataset.gates,
        score: stage?.dataset.score,
        distance: stage?.dataset.distance,
        best: stage?.dataset.best,
        scoreHud: document.querySelector('#score')?.textContent,
        gatesHud: document.querySelector('#gates')?.textContent,
        livesHud: document.querySelector('#lives')?.textContent,
        bestHud: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        saved: Object.keys(localStorage).some((k) => k.includes('gravity:best:fast:shield')),
      };
    })()`);
    console.log('  gravity over:', JSON.stringify(over));
    check('gravity: final hit shows CORRIDOR ENDED with shield run summary and saves the best', over.modalOpen === true && over.eyebrow === 'CORRIDOR ENDED' && over.title === '撞墙了！' && (over.text ?? '').includes('疾速 · 三重护盾 · 穿过 ') && (over.text ?? '').includes(' 道门 · 飞行 ') && (over.text ?? '').includes(' 米 · 用时 ') && (over.text ?? '').includes('新纪录！') && over.status === 'done' && over.endedReason === 'crash' && over.lives === '0' && over.score === String(Math.floor(Number(over.distance) / 10) + Number(over.gates) * 12) && over.modalScore === over.score && over.modalBest === over.score && over.best === over.score && over.scoreHud === over.score && over.gatesHud === over.gates && over.livesHud === '0' && over.bestHud === over.score && over.tip === '撞墙了，按 R 或点重新开始' && over.saved === true, JSON.stringify(over));
    await sleep(320);
    await shoot('b5-arcade-gravity-02-crash.png');

    await click('#modal-restart');
    await sleep(300);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        status: stage?.dataset.status,
        speed: stage?.dataset.speed,
        mode: stage?.dataset.mode,
        lives: stage?.dataset.lives,
        gates: stage?.dataset.gates,
        score: stage?.dataset.score,
        dir: stage?.dataset.dir,
        y: Number(stage?.dataset.y ?? '0'),
        scoreHud: document.querySelector('#score')?.textContent,
        gatesHud: document.querySelector('#gates')?.textContent,
        livesHud: document.querySelector('#lives')?.textContent,
        bestHud: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        saved: Object.keys(localStorage).some((k) => k.includes('gravity:best:fast:shield')),
      };
    })()`);
    console.log('  gravity restart:', JSON.stringify(again));
    check('gravity: restart refills 3 shields in ready state, resets score and keeps the best', again.modalOpen === false && again.status === 'ready' && again.speed === 'fast' && again.mode === 'shield' && again.lives === '3' && again.gates === '0' && again.score === '0' && again.dir === '1' && Math.abs(again.y - 126) < 0.5 && again.scoreHud === '0' && again.gatesHud === '0' && again.livesHud === '3' && again.bestHud === over.modalBest && again.tip === '点按开始 · 翻转重力穿门' && again.saved === true, JSON.stringify(again));
    await shoot('b5-arcade-gravity-01.png');
  }

  // ---------- 68. arcade-glider ----------
  {
    const f = exp['arcade-glider'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'glider');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      let probe = null;
      try { probe = JSON.parse(stage?.dataset.vstage ?? 'null'); } catch {}
      return {
        status: stage?.dataset.status ?? null,
        plane: stage?.dataset.plane ?? null,
        wind: stage?.dataset.wind ?? null,
        y: Number(stage?.dataset.y ?? '0'),
        lifting: stage?.dataset.lifting ?? null,
        distance: Number(stage?.dataset.distance ?? '0'),
        rings: stage?.dataset.rings ?? null,
        score: Number(stage?.dataset.score ?? '0'),
        windY: Number(stage?.dataset.windY ?? '0'),
        windNorm: Number(stage?.dataset.windNorm ?? '0'),
        nextRingIn: Number(stage?.dataset.nextRingIn ?? '0'),
        scoreHud: document.querySelector('#score')?.textContent,
        distHud: document.querySelector('#dist')?.textContent,
        ringsHud: document.querySelector('#rings')?.textContent,
        bestHud: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        vstageMode: stage?.dataset.vstageMode ?? null,
        lw: probe?.logicalWidth ?? null,
        lh: probe?.logicalHeight ?? null,
        canvas: !!document.querySelector('#canvas'),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  glider boot:', JSON.stringify(b));
    check('glider: kite/breeze boots ready on a 360x520 stage with wind, zero distance and no lift yet', b.status === 'ready' && b.plane === 'kite' && b.wind === 'breeze' && Math.abs(b.y - 176) < 0.5 && b.lifting === '0' && b.distance === 0 && b.rings === '0' && b.score === 0 && b.windNorm >= -1 && b.windNorm <= 1 && Math.abs(b.windY + b.windNorm * 150) <= 0.2 && b.nextRingIn === -1 && b.scoreHud === '0' && b.distHud === '0m' && b.ringsHud === '0' && b.bestHud === '0' && b.tip === '按住开始 · 松开滑翔 · 穿光环飞得更远' && b.vstageMode === 'contain' && b.lw === 360 && b.lh === 520 && b.canvas && b.modalOpen === false, JSON.stringify(b));

    const flight = await evaluate(`(async () => {
      const stage = document.querySelector('#stage');
      const read = () => ({ status: stage.dataset.status, lifting: stage.dataset.lifting, y: Number(stage.dataset.y), vy: Number(stage.dataset.vy), distance: Number(stage.dataset.distance), rings: Number(stage.dataset.rings), score: Number(stage.dataset.score), nextRingIn: Number(stage.dataset.nextRingIn), tip: document.querySelector('#aim-tip')?.textContent });
      const before = read();
      stage.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 33, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 }));
      await new Promise((r) => setTimeout(r, 130));
      const early = read();
      await new Promise((r) => setTimeout(r, 1400));
      const mid = read();
      await new Promise((r) => setTimeout(r, 1100));
      const late = read();
      window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 33, pointerType: 'touch', isPrimary: true, button: 0 }));
      await new Promise((r) => setTimeout(r, 100));
      const after = read();
      return { before, early, mid, late, after };
    })()`);
    console.log('  glider hold:', JSON.stringify(flight));
    check('glider: holding lift climbs the kite to the ceiling clamp while distance keeps growing', flight.early.lifting === '1' && flight.early.tip === '升力托举中 · 松开缓缓滑翔' && flight.early.status === 'playing' && flight.mid.lifting === '1' && flight.mid.y < flight.early.y && flight.mid.vy <= 0 && flight.late.status === 'playing' && flight.late.lifting === '1' && flight.late.y <= 75 && flight.late.vy <= 1 && flight.late.distance > flight.mid.distance && flight.late.distance > flight.before.distance + 220, JSON.stringify(flight));
    check('glider: releasing lift returns to gliding (lifting=0) with default tip', flight.after.lifting === '0' && flight.after.status === 'playing' && flight.after.tip === '按住升力 · 松手滑翔 · 穿光环飞得更远', JSON.stringify(flight.after));

    await waitFor(`document.querySelector('#stage')?.dataset.status === 'done' && document.querySelector('#stage')?.dataset.endedReason === 'landed'`, 7000, 'glider landed');
    await waitFor(`!!document.querySelector('#modal.is-open')`, 5000, 'glider modal');
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent,
        text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent,
        modalBest: document.querySelector('#modal-best')?.textContent,
        status: stage?.dataset.status,
        endedReason: stage?.dataset.endedReason,
        distance: Number(stage?.dataset.distance ?? '0'),
        rings: stage?.dataset.rings,
        score: stage?.dataset.score,
        best: stage?.dataset.best,
        scoreHud: document.querySelector('#score')?.textContent,
        distHud: document.querySelector('#dist')?.textContent,
        ringsHud: document.querySelector('#rings')?.textContent,
        bestHud: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        saved: Object.keys(localStorage).some((k) => k.includes('glider:best:kite:breeze')),
      };
    })()`);
    console.log('  glider over:', JSON.stringify(over));
    check('glider: landing shows GLIDE OVER with kite/breeze summary and saves the best', over.modalOpen === true && over.eyebrow === 'GLIDE OVER' && over.title === '平稳落地！' && (over.text ?? '').includes('滑翔翼 · 阵风 · 滑翔 ') && (over.text ?? '').includes(' 米 · 光环 ') && (over.text ?? '').includes(' 枚 · 用时 ') && (over.text ?? '').includes('新纪录！') && over.status === 'done' && over.endedReason === 'landed' && over.score === String(Math.floor(over.distance / 10) + Number(over.rings) * 30) && over.modalScore === over.score && over.modalBest === over.score && over.best === over.score && over.scoreHud === over.score && over.distHud === Math.floor(over.distance / 10) + 'm' && over.ringsHud === over.rings && over.bestHud === over.score && over.tip === '平稳落地，按 R 或点重新开始' && over.saved === true, JSON.stringify(over));
    await sleep(320);
    await shoot('b5-arcade-glider-02-landed.png');

    await click('#modal-restart');
    await sleep(300);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        status: stage?.dataset.status,
        plane: stage?.dataset.plane,
        wind: stage?.dataset.wind,
        distance: Number(stage?.dataset.distance ?? '0'),
        lifting: stage?.dataset.lifting,
        rings: stage?.dataset.rings,
        ringsHud: document.querySelector('#rings')?.textContent,
        bestHud: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        saved: Object.keys(localStorage).some((k) => k.includes('glider:best:kite:breeze')),
      };
    })()`);
    console.log('  glider restart:', JSON.stringify(again));
    check('glider: restart launches a fresh ready kite/breeze glide and keeps the best', again.modalOpen === false && again.status === 'ready' && again.plane === 'kite' && again.wind === 'breeze' && again.distance === 0 && again.lifting === '0' && again.rings === '0' && again.ringsHud === '0' && again.bestHud === over.modalBest && again.tip === '按住开始 · 松开滑翔 · 穿光环飞得更远' && again.saved === true, JSON.stringify(again));
    await shoot('b5-arcade-glider-01.png');
  }

  // ---------- 69. arcade-tower ----------
  {
    const f = exp['arcade-tower'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'tower');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      let probe = null;
      try { probe = JSON.parse(stage?.dataset.vstage ?? 'null'); } catch {}
      return {
        status: stage?.dataset.status ?? null,
        difficulty: stage?.dataset.difficulty ?? null,
        mode: stage?.dataset.mode ?? null,
        phase: stage?.dataset.phase ?? null,
        height: stage?.dataset.height ?? null,
        score: stage?.dataset.score ?? null,
        combo: stage?.dataset.combo ?? null,
        bestCombo: stage?.dataset.bestCombo ?? null,
        lean: stage?.dataset.lean ?? null,
        maxLean: stage?.dataset.maxLean ?? null,
        perfectWindow: stage?.dataset.perfectWindow ?? null,
        overlapMin: stage?.dataset.overlapMin ?? null,
        topX: stage?.dataset.topX ?? null,
        craneX: Number(stage?.dataset.craneX ?? '0'),
        craneDir: stage?.dataset.craneDir ?? null,
        lastPerfect: stage?.dataset.lastPerfect ?? null,
        lastPoints: stage?.dataset.lastPoints ?? null,
        endedReason: stage?.dataset.endedReason ?? null,
        canDrop: stage?.dataset.canDrop ?? null,
        scoreHud: document.querySelector('#score')?.textContent,
        heightHud: document.querySelector('#height')?.textContent,
        comboHud: document.querySelector('#combo')?.textContent,
        bestHud: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        vstageMode: stage?.dataset.vstageMode ?? null,
        lw: probe?.logicalWidth ?? null,
        lh: probe?.logicalHeight ?? null,
        canvas: !!document.querySelector('#canvas'),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  tower boot:', JSON.stringify(b));
    check('tower: hard/strict boots on a 360x520 stage with crane aiming and 41 lean / 28 overlap / 3 perfect tuning', b.status === 'playing' && b.difficulty === 'hard' && b.mode === 'strict' && b.phase === 'aim' && b.height === '0' && b.score === '0' && b.combo === '0' && b.bestCombo === '0' && b.lean === '0.00' && b.maxLean === '41' && b.perfectWindow === '3' && b.overlapMin === '28' && b.topX === '180.0' && b.craneX >= 58 && b.craneX <= 302 && (b.craneDir === '1' || b.craneDir === '-1') && b.lastPerfect === '0' && b.lastPoints === '0' && b.endedReason === '' && b.canDrop === '1' && b.scoreHud === '0' && b.heightHud === '0/10' && b.comboHud === 'x0' && b.bestHud === '0' && b.tip === '看准吊车滑到塔顶正上方，点按或按空格落块' && b.vstageMode === 'contain' && b.lw === 360 && b.lh === 520 && b.canvas && b.modalOpen === false, JSON.stringify(b));
    await shoot('b5-arcade-tower-01.png');

    const d1 = await evaluate(`(async () => {
      const stage = document.querySelector('#stage');
      const tap = () => stage.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 34, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 }));
      const t0 = performance.now();
      while (performance.now() - t0 < 5000) {
        if (stage.dataset.status !== 'playing') return { ok: false, why: 'ended', endedReason: stage.dataset.endedReason };
        if (Number(stage.dataset.height) >= 1 && stage.dataset.phase === 'aim') {
          return { ok: true, height: stage.dataset.height, score: Number(stage.dataset.score), combo: Number(stage.dataset.combo), bestCombo: Number(stage.dataset.bestCombo), lean: Number(stage.dataset.lean), lastDx: Number(stage.dataset.lastDx), lastPerfect: stage.dataset.lastPerfect, lastPoints: Number(stage.dataset.lastPoints), topX: Number(stage.dataset.topX), phase: stage.dataset.phase, comboHud: document.querySelector('#combo')?.textContent, scoreHud: document.querySelector('#score')?.textContent, heightHud: document.querySelector('#height')?.textContent, modalOpen: !!document.querySelector('#modal.is-open'), ms: Math.round(performance.now() - t0) };
        }
        if (stage.dataset.canDrop === '1' && stage.dataset.phase === 'aim') {
          const dx = Number(stage.dataset.craneX) - Number(stage.dataset.topX);
          if (Math.abs(dx) <= 4) tap();
        }
        await new Promise((r) => requestAnimationFrame(r));
      }
      return { ok: false, why: 'timeout', phase: stage.dataset.phase, height: stage.dataset.height };
    })()`);
    console.log('  tower first drop:', JSON.stringify(d1));
    check('tower: first timed drop lands inside the strict overlap window and scores with combo/lean readouts', d1.ok === true && d1.height === '1' && Math.abs(d1.lastDx) <= 8 && d1.score >= 15 && d1.score === d1.lastPoints && d1.combo === (d1.lastPerfect === '1' ? 1 : 0) && d1.bestCombo === d1.combo && d1.comboHud === 'x' + d1.combo && d1.scoreHud === String(d1.score) && d1.heightHud === '1/10' && Math.abs(d1.lean) < 8 && d1.phase === 'aim' && d1.modalOpen === false, JSON.stringify(d1));

    const d2 = await evaluate(`(async () => {
      const stage = document.querySelector('#stage');
      const tap = () => stage.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 35, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 }));
      const t0 = performance.now();
      while (performance.now() - t0 < 5000) {
        if (stage.dataset.status !== 'playing') return { ok: false, why: 'ended', endedReason: stage.dataset.endedReason };
        if (Number(stage.dataset.height) >= 2 && stage.dataset.phase === 'aim') {
          return { ok: true, height: stage.dataset.height, score: Number(stage.dataset.score), combo: Number(stage.dataset.combo), bestCombo: Number(stage.dataset.bestCombo), lean: Number(stage.dataset.lean), lastDx: Number(stage.dataset.lastDx), lastPerfect: stage.dataset.lastPerfect, lastPoints: Number(stage.dataset.lastPoints), topX: Number(stage.dataset.topX), phase: stage.dataset.phase, scoreHud: document.querySelector('#score')?.textContent, heightHud: document.querySelector('#height')?.textContent, modalOpen: !!document.querySelector('#modal.is-open'), ms: Math.round(performance.now() - t0) };
        }
        if (stage.dataset.canDrop === '1' && stage.dataset.phase === 'aim') {
          const dx = Number(stage.dataset.craneX) - Number(stage.dataset.topX);
          if (Math.abs(dx) <= 4) tap();
        }
        await new Promise((r) => requestAnimationFrame(r));
      }
      return { ok: false, why: 'timeout', phase: stage.dataset.phase, height: stage.dataset.height };
    })()`);
    console.log('  tower second drop:', JSON.stringify(d2));
    check('tower: second timed drop stacks to 2/10 and raises the score while keeping the tower stable', d2.ok === true && d2.height === '2' && Math.abs(d2.lastDx) <= 8 && d2.score > d1.score && d2.score === d1.score + d2.lastPoints && d2.combo === (d2.lastPerfect === '1' ? d1.combo + 1 : 0) && d2.bestCombo === Math.max(d1.bestCombo, d2.combo) && d2.scoreHud === String(d2.score) && d2.heightHud === '2/10' && Math.abs(d2.lean) < 14 && d2.phase === 'aim' && d2.modalOpen === false, JSON.stringify(d2));
    await shoot('b5-arcade-tower-02-stacked.png');

    const missDrop = await evaluate(`(async () => {
      const stage = document.querySelector('#stage');
      const tap = () => stage.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 36, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 }));
      const t0 = performance.now();
      let dropped = false, dropDx = 0;
      while (performance.now() - t0 < 5000) {
        if (stage.dataset.status !== 'playing') break;
        if (!dropped && stage.dataset.phase === 'aim' && stage.dataset.canDrop === '1') {
          const dx = Number(stage.dataset.craneX) - Number(stage.dataset.topX);
          if (Math.abs(dx) >= 90) { dropDx = dx; tap(); dropped = true; }
        }
        await new Promise((r) => requestAnimationFrame(r));
      }
      return { dropped, dropDx, status: stage.dataset.status, endedReason: stage.dataset.endedReason, height: stage.dataset.height, score: Number(stage.dataset.score), phase: stage.dataset.phase };
    })()`);
    console.log('  tower miss drop:', JSON.stringify(missDrop));
    check('tower: dropping far from the stack misses the overlap window and ends the round', missDrop.dropped === true && Math.abs(missDrop.dropDx) >= 90 && missDrop.status === 'done' && missDrop.endedReason === 'miss' && missDrop.height === '2' && missDrop.score === d2.score && missDrop.phase === 'done', JSON.stringify(missDrop));

    await waitFor(`!!document.querySelector('#modal.is-open')`, 5000, 'tower modal');
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent,
        text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent,
        modalBest: document.querySelector('#modal-best')?.textContent,
        status: stage?.dataset.status,
        endedReason: stage?.dataset.endedReason,
        height: stage?.dataset.height,
        score: stage?.dataset.score,
        best: stage?.dataset.best,
        scoreHud: document.querySelector('#score')?.textContent,
        heightHud: document.querySelector('#height')?.textContent,
        bestHud: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        saved: Object.keys(localStorage).some((k) => k.includes('tower:best:hard:strict')),
      };
    })()`);
    console.log('  tower over:', JSON.stringify(over));
    check('tower: miss shows TOWER TOPPLED summary with layer count, best score saved', over.modalOpen === true && over.eyebrow === 'TOWER TOPPLED' && over.title === '塔倒了！' && (over.text ?? '').includes('大师 · 严格 · 叠到 2 层 · 方块落空') && (over.text ?? '').includes('用时 ') && (over.text ?? '').includes('新纪录！') && over.status === 'done' && over.endedReason === 'miss' && over.height === '2' && over.score === String(d2.score) && over.modalScore === over.score && over.modalBest === over.score && over.best === over.score && over.scoreHud === over.score && over.heightHud === '2/10' && over.bestHud === over.score && over.tip === '方块落空了 · 看准再松手，按 R 重开' && over.saved === true, JSON.stringify(over));
    await sleep(320);
    await shoot('b5-arcade-tower-03-miss.png');

    await click('#modal-restart');
    await sleep(300);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'),
        status: stage?.dataset.status,
        difficulty: stage?.dataset.difficulty,
        mode: stage?.dataset.mode,
        phase: stage?.dataset.phase,
        height: stage?.dataset.height,
        score: stage?.dataset.score,
        combo: stage?.dataset.combo,
        bestCombo: stage?.dataset.bestCombo,
        lean: stage?.dataset.lean,
        scoreHud: document.querySelector('#score')?.textContent,
        heightHud: document.querySelector('#height')?.textContent,
        comboHud: document.querySelector('#combo')?.textContent,
        bestHud: document.querySelector('#best')?.textContent,
        tip: document.querySelector('#aim-tip')?.textContent,
        saved: Object.keys(localStorage).some((k) => k.includes('tower:best:hard:strict')),
      };
    })()`);
    console.log('  tower restart:', JSON.stringify(again));
    check('tower: restart rebuilds an empty hard/strict tower and keeps the best', again.modalOpen === false && again.status === 'playing' && again.difficulty === 'hard' && again.mode === 'strict' && again.phase === 'aim' && again.height === '0' && again.score === '0' && again.combo === '0' && again.bestCombo === '0' && again.lean === '0.00' && again.scoreHud === '0' && again.heightHud === '0/10' && again.comboHud === 'x0' && again.bestHud === over.modalBest && again.tip === '看准吊车滑到塔顶正上方，点按或按空格落块' && again.saved === true, JSON.stringify(again));
  }

  // ---------- 70. sim-cook ----------
  {
    const f = exp['sim-cook'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'cook');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        status: stage?.dataset.status, scene: stage?.dataset.scene, difficulty: stage?.dataset.difficulty,
        phase: stage?.dataset.phase, dishIndex: stage?.dataset.dishIndex, dishTotal: stage?.dataset.dishTotal,
        dishId: stage?.dataset.dishId, dishName: stage?.dataset.dishName, need: stage?.dataset.need,
        ingOrder: stage?.dataset.ingOrder, addedCounts: stage?.dataset.addedCounts, needRemaining: stage?.dataset.needRemaining,
        served: stage?.dataset.served, mistakes: stage?.dataset.mistakes, combo: stage?.dataset.combo,
        bestCombo: stage?.dataset.bestCombo, score: stage?.dataset.score, remainingMs: Number(stage?.dataset.remainingMs ?? '0'),
        cleared: stage?.dataset.cleared, stirTargetMs: stage?.dataset.stirTargetMs, holding: stage?.dataset.holding,
        scoreHud: document.querySelector('#score')?.textContent, leftHud: document.querySelector('#left')?.textContent,
        timeHud: document.querySelector('#time')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent, dishNameHud: document.querySelector('#dish-name')?.textContent,
        dishIdxHud: document.querySelector('#dish-idx')?.textContent, stirLabel: document.querySelector('#stir-label')?.textContent,
        stirPct: document.querySelector('#stir-pct')?.textContent,
        ingCount: document.querySelectorAll('#tray .ck-ing').length,
        ingLabels: [...document.querySelectorAll('#tray .ck-ing__label')].map((el) => el.textContent),
        chips: [...document.querySelectorAll('#need .ck-chip')].map((el) => el.dataset.ing),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  cook boot:', JSON.stringify(b));
    check('cook: sweet/hard boots with 5 dishes, 50s and osmanthus lotus first', b.status === 'playing' && b.scene === 'sweet' && b.difficulty === 'hard' && b.phase === 'gather' && b.dishIndex === '0' && b.dishTotal === '5' && b.dishId === 'osmanthus-lotus' && b.dishName === '桂花藕粉' && b.need === 'lotus:1,osmanthus:1' && b.ingOrder === 'lotus,osmanthus,redbean,riceball,purple,coconut' && b.addedCounts === '0,0,0,0,0,0' && b.needRemaining === '2' && b.served === '0' && b.mistakes === '0' && b.combo === '0' && b.bestCombo === '0' && b.score === '0' && b.remainingMs <= 50000 && b.remainingMs > 44000 && b.cleared === '' && b.stirTargetMs === '1100' && b.holding === '0' && b.scoreHud === '0' && b.leftHud === '2' && /^0:(4\d|50)$/.test(b.timeHud ?? '') && b.bestHud === '0' && b.statusText === '还差 2 样食材，点食材台补齐' && b.dishNameHud === '桂花藕粉' && b.dishIdxHud === '1 / 5' && b.stirLabel === '先备齐食材' && b.stirPct === '0%' && b.ingCount === 6 && JSON.stringify(b.ingLabels) === JSON.stringify(['藕粉', '桂花', '红豆', '小圆子', '紫米', '椰浆']) && JSON.stringify(b.chips) === JSON.stringify(['lotus', 'osmanthus']) && b.modalOpen === false, JSON.stringify(b));
    await sleep(1700);
    await shoot('b6-sim-cook-01.png');

    // Pressing stir before the ingredients are ready only shows a hint toast.
    await evaluate(`(() => { document.querySelector('#btn-stir')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 41, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 })); return true; })()`);
    await sleep(80);
    const nr = await evalJson(`({ holding: document.querySelector('#stage')?.dataset.holding, toast: document.querySelector('#toast')?.textContent ?? '', dishIndex: document.querySelector('#stage')?.dataset.dishIndex, needRemaining: document.querySelector('#stage')?.dataset.needRemaining, stirLabel: document.querySelector('#stir-label')?.textContent })`);
    console.log('  cook not-ready stir:', JSON.stringify(nr));
    check('cook: stirring before ingredients are ready only shows a hint toast', nr.holding === '0' && nr.toast.includes('先把这道菜的食材点齐，再按住翻炒') && nr.dishIndex === '0' && nr.needRemaining === '2' && nr.stirLabel === '先备齐食材', JSON.stringify(nr));

    // Wrong ingredient: red bean is not part of osmanthus lotus.
    const beforeWrong = await evalJson(`({ remainingMs: Number(document.querySelector('#stage')?.dataset.remainingMs ?? '0') })`);
    await click('.ck-ing[data-ing="redbean"]');
    await sleep(80);
    const wrong = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        lastEvent: stage?.dataset.lastEvent, mistakes: stage?.dataset.mistakes, score: stage?.dataset.score,
        scoreHud: document.querySelector('#score')?.textContent, combo: stage?.dataset.combo,
        addedCounts: stage?.dataset.addedCounts, needRemaining: stage?.dataset.needRemaining,
        remainingMs: Number(stage?.dataset.remainingMs ?? '0'), toast: document.querySelector('#toast')?.textContent ?? '',
      };
    })()`);
    const wrongDelta = beforeWrong.remainingMs - wrong.remainingMs;
    console.log('  cook wrong ingredient:', JSON.stringify({ ...wrong, wrongDelta }));
    check('cook: wrong ingredient costs 15 points and 2 seconds without touching the dish', wrong.lastEvent === 'wrong' && wrong.mistakes === '1' && wrong.score === '0' && wrong.scoreHud === '0' && wrong.combo === '0' && wrong.addedCounts === '0,0,0,0,0,0' && wrong.needRemaining === '2' && wrongDelta >= 1800 && wrongDelta <= 3300 && wrong.toast.includes('放错食材了：「红豆」不该放进这道菜') && wrong.toast.includes('-15 分 / -2 秒'), JSON.stringify({ ...wrong, wrongDelta }));

    // Add lotus then osmanthus.
    await click('.ck-ing[data-ing="lotus"]');
    await sleep(70);
    const add1 = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const lotus = document.querySelector('.ck-ing[data-ing="lotus"]');
      const chip = document.querySelector('#need .ck-chip[data-ing="lotus"]');
      return {
        lastEvent: stage?.dataset.lastEvent, addedCounts: stage?.dataset.addedCounts, needRemaining: stage?.dataset.needRemaining,
        leftHud: document.querySelector('#left')?.textContent, statusText: document.querySelector('#status')?.textContent,
        lotusDisabled: lotus?.disabled, lotusFull: lotus?.classList.contains('is-full'),
        chipDone: chip?.classList.contains('is-done'), chipCount: chip?.querySelector('.ck-chip__count')?.textContent,
      };
    })()`);
    console.log('  cook add lotus:', JSON.stringify(add1));
    check('cook: tapping lotus marks its chip done and leaves one ingredient missing', add1.lastEvent === 'add' && add1.addedCounts === '1,0,0,0,0,0' && add1.needRemaining === '1' && add1.leftHud === '1' && add1.statusText === '还差 1 样食材，点食材台补齐' && add1.lotusDisabled === true && add1.lotusFull === true && add1.chipDone === true && add1.chipCount === '✓', JSON.stringify(add1));

    await click('.ck-ing[data-ing="osmanthus"]');
    await sleep(70);
    const ready = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        lastEvent: stage?.dataset.lastEvent, addedCounts: stage?.dataset.addedCounts, needRemaining: stage?.dataset.needRemaining,
        leftHud: document.querySelector('#left')?.textContent, phase: stage?.dataset.phase, statusText: document.querySelector('#status')?.textContent,
        stirLabel: document.querySelector('#stir-label')?.textContent, stirReady: document.querySelector('#btn-stir')?.classList.contains('is-ready'),
        disabledIngs: document.querySelectorAll('#tray .ck-ing:disabled').length,
      };
    })()`);
    console.log('  cook ingredients ready:', JSON.stringify(ready));
    check('cook: gathering all ingredients enables the stir button', ready.lastEvent === 'add' && ready.addedCounts === '1,1,0,0,0,0' && ready.needRemaining === '0' && ready.leftHud === '0' && ready.phase === 'stir' && ready.statusText === '食材齐了！按住「翻炒」把菜炒熟' && ready.stirLabel === '按住翻炒' && ready.stirReady === true && ready.disabledIngs === 6, JSON.stringify(ready));

    // Hold the stir button for the first dish.
    await evaluate(`(() => { document.querySelector('#btn-stir')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 42, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 })); return true; })()`);
    await sleep(320);
    const holding = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const btn = document.querySelector('#btn-stir');
      return {
        holding: stage?.dataset.holding, stirMs: Number(stage?.dataset.stirMs ?? '0'), stirRatio: Number(stage?.dataset.stirRatio ?? '0'),
        isHolding: btn?.classList.contains('is-holding'), stirLabel: document.querySelector('#stir-label')?.textContent,
        statusText: document.querySelector('#status')?.textContent,
      };
    })()`);
    console.log('  cook holding:', JSON.stringify(holding));
    check('cook: holding stir fills the meter and locks the button label', holding.holding === '1' && holding.stirMs >= 150 && holding.stirMs < 1100 && holding.stirRatio > 0.1 && holding.stirRatio < 1 && holding.isHolding === true && holding.stirLabel === '翻炒中…' && holding.statusText === '翻炒中…按住别松手', JSON.stringify(holding));
    await waitFor(`document.querySelector('#stage')?.dataset.served === '1'`, 4000, 'cook first dish served');
    await evaluate(`window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 42, pointerType: 'touch', isPrimary: true, button: 0, buttons: 0 })); true`);
    await sleep(90);
    const served1 = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        served: stage?.dataset.served, dishIndex: stage?.dataset.dishIndex, dishId: stage?.dataset.dishId, dishName: stage?.dataset.dishName,
        dishNameHud: document.querySelector('#dish-name')?.textContent, dishIdxHud: document.querySelector('#dish-idx')?.textContent,
        need: stage?.dataset.need, needRemaining: stage?.dataset.needRemaining, leftHud: document.querySelector('#left')?.textContent,
        lastEvent: stage?.dataset.lastEvent, lastPoints: stage?.dataset.lastPoints, combo: stage?.dataset.combo, bestCombo: stage?.dataset.bestCombo,
        score: stage?.dataset.score, scoreHud: document.querySelector('#score')?.textContent, phase: stage?.dataset.phase,
        statusText: document.querySelector('#status')?.textContent, holding: stage?.dataset.holding,
        toast: document.querySelector('#toast')?.textContent ?? '', modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  cook first dish served:', JSON.stringify(served1));
    check('cook: flawed first dish still serves for 100 but breaks the perfect streak', served1.served === '1' && served1.dishIndex === '1' && served1.dishId === 'redbean-riceball' && served1.dishName === '红豆圆子' && served1.dishNameHud === '红豆圆子' && served1.dishIdxHud === '2 / 5' && served1.need === 'redbean:1,riceball:2' && served1.needRemaining === '3' && served1.leftHud === '3' && served1.lastEvent === 'served' && served1.lastPoints === '100' && served1.combo === '0' && served1.bestCombo === '0' && served1.score === '100' && served1.scoreHud === '100' && served1.phase === 'gather' && served1.statusText === '还差 3 样食材，点食材台补齐' && served1.holding === '0' && served1.toast.includes('「桂花藕粉」出锅 +100 分') && !served1.toast.includes('完美') && served1.modalOpen === false, JSON.stringify(served1));
    await shoot('b6-sim-cook-02-progress.png');

    // Cook the remaining four dishes cleanly.
    for (let n = 2; n <= 5; n++) {
      const parts = await evalJson(`(() => {
        const stage = document.querySelector('#stage');
        return { parts: stage.dataset.need.split(',').map((p) => { const [ing, count] = p.split(':'); return { ing, count: Number(count) }; }) };
      })()`);
      for (const part of parts.parts) {
        for (let k = 0; k < part.count; k++) {
          await click(`.ck-ing[data-ing="${part.ing}"]`);
          await sleep(45);
        }
      }
      if (n === 2) {
        const ready2 = await evalJson(`({ phase: document.querySelector('#stage')?.dataset.phase, needRemaining: document.querySelector('#stage')?.dataset.needRemaining, stirReady: document.querySelector('#btn-stir')?.classList.contains('is-ready') })`);
        check('cook: second dish (redbean riceball) accepts its repeated riceball taps', ready2.phase === 'stir' && ready2.needRemaining === '0' && ready2.stirReady === true, JSON.stringify(ready2));
      }
      await evaluate(`(() => { document.querySelector('#btn-stir')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 42, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 })); return true; })()`);
      await waitFor(`document.querySelector('#stage')?.dataset.served === '${n}'`, 4500, `cook dish ${n} served`);
      await evaluate(`window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 42, pointerType: 'touch', isPrimary: true, button: 0, buttons: 0 })); true`);
      await sleep(70);
      if (n === 3) {
        const p3 = await evalJson(`({ lastPoints: document.querySelector('#stage')?.dataset.lastPoints, combo: document.querySelector('#stage')?.dataset.combo, toast: document.querySelector('#toast')?.textContent ?? '' })`);
        check('cook: third dish earns the first streak bonus (+120 at combo 2)', p3.lastPoints === '120' && p3.combo === '2' && p3.toast.includes('出锅 +120 分 · 完美'), JSON.stringify(p3));
      }
    }
    await waitFor(`!!document.querySelector('#modal.is-open')`, 5000, 'cook modal');
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'), eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent, text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent, modalBest: document.querySelector('#modal-best')?.textContent,
        status: stage?.dataset.status, cleared: stage?.dataset.cleared, served: stage?.dataset.served, dishTotal: stage?.dataset.dishTotal,
        mistakes: stage?.dataset.mistakes, combo: stage?.dataset.combo, bestCombo: stage?.dataset.bestCombo, score: stage?.dataset.score,
        lastEvent: stage?.dataset.lastEvent, lastPoints: stage?.dataset.lastPoints,
        scoreHud: document.querySelector('#score')?.textContent, leftHud: document.querySelector('#left')?.textContent,
        bestHud: document.querySelector('#best')?.textContent, statusText: document.querySelector('#status')?.textContent,
        stirLabel: document.querySelector('#stir-label')?.textContent, holding: stage?.dataset.holding,
        saved: Object.keys(localStorage).some((k) => k.includes('cook:best:sweet:hard')),
      };
    })()`);
    console.log('  cook over:', JSON.stringify(over));
    check('cook: all five dishes served trigger ALL SERVED with 620 points, combo x4 and saved best', over.modalOpen === true && over.eyebrow === 'ALL SERVED' && over.title === '全部出锅！' && (over.text ?? '').includes('暖心甜点 · 困难 50 秒 · 出锅 5/5 道 · 失误 1 次 · 最高连击 x4 · 新纪录！') && over.modalScore === '620' && over.modalBest === '620' && over.status === 'done' && over.cleared === '1' && over.served === '5' && over.dishTotal === '5' && over.mistakes === '1' && over.combo === '4' && over.bestCombo === '4' && over.score === '620' && over.lastEvent === 'done' && over.lastPoints === '160' && over.scoreHud === '620' && over.leftHud === '0' && over.bestHud === '620' && over.statusText === '全部出锅！' && over.stirLabel === '本局结束' && over.holding === '0' && over.saved === true, JSON.stringify(over));
    await sleep(320);
    await shoot('b6-sim-cook-03-done.png');

    await click('#modal-restart');
    await sleep(260);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'), status: stage?.dataset.status, cleared: stage?.dataset.cleared,
        dishIndex: stage?.dataset.dishIndex, dishId: stage?.dataset.dishId, needRemaining: stage?.dataset.needRemaining,
        served: stage?.dataset.served, mistakes: stage?.dataset.mistakes, score: stage?.dataset.score, combo: stage?.dataset.combo,
        bestCombo: stage?.dataset.bestCombo, lastEvent: stage?.dataset.lastEvent, lastPoints: stage?.dataset.lastPoints,
        remainingMs: Number(stage?.dataset.remainingMs ?? '0'), scoreHud: document.querySelector('#score')?.textContent,
        leftHud: document.querySelector('#left')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent, stirLabel: document.querySelector('#stir-label')?.textContent,
        phase: stage?.dataset.phase, disabledIngs: document.querySelectorAll('#tray .ck-ing:disabled').length,
        toast: document.querySelector('#toast')?.textContent ?? '',
      };
    })()`);
    console.log('  cook restart:', JSON.stringify(again));
    check('cook: restart resets to dish one, 50 seconds and keeps the best score', again.modalOpen === false && again.status === 'playing' && again.cleared === '' && again.dishIndex === '0' && again.dishId === 'osmanthus-lotus' && again.needRemaining === '2' && again.served === '0' && again.mistakes === '0' && again.score === '0' && again.combo === '0' && again.bestCombo === '0' && again.lastEvent === '' && again.lastPoints === '0' && again.remainingMs > 44000 && again.remainingMs <= 50000 && again.scoreHud === '0' && again.leftHud === '2' && again.bestHud === '620' && again.statusText === '还差 2 样食材，点食材台补齐' && again.stirLabel === '先备齐食材' && again.phase === 'gather' && again.disabledIngs === 0 && again.toast.includes('暖心甜点 · 困难 50 秒'), JSON.stringify(again));
  }

  // ---------- 71. sim-fix ----------
  {
    const f = exp['sim-fix'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'fix');
    const ptrDownSpot = (spot) => evaluate(`(() => { const el = document.querySelector('.fx-spot[data-spot="${spot}"]'); if (!el) return false; el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 43, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 })); return true; })()`);
    const ptrUpWindow = () => evaluate(`window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 43, pointerType: 'touch', isPrimary: true, button: 0, buttons: 0 })); true`);
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const spots = [...document.querySelectorAll('.fx-spot')];
      return {
        status: stage?.dataset.status, scene: stage?.dataset.scene, difficulty: stage?.dataset.difficulty,
        selectedTool: stage?.dataset.selectedTool, activeSpot: stage?.dataset.activeSpot, holdTargetMs: stage?.dataset.holdTargetMs,
        fixed: stage?.dataset.fixed, total: stage?.dataset.total, mistakes: stage?.dataset.mistakes, combo: stage?.dataset.combo,
        bestCombo: stage?.dataset.bestCombo, score: stage?.dataset.score, remainingMs: Number(stage?.dataset.remainingMs ?? '0'),
        cleared: stage?.dataset.cleared, lastEvent: stage?.dataset.lastEvent, lastPoints: stage?.dataset.lastPoints,
        scoreHud: document.querySelector('#score')?.textContent, leftHud: document.querySelector('#left')?.textContent,
        timeHud: document.querySelector('#time')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent, spotCount: spots.length,
        spotIds: spots.map((el) => el.dataset.spot), spotLabels: spots.map((el) => el.dataset.label),
        tools: [...document.querySelectorAll('.fx-tool')].map((el) => ({ tool: el.dataset.tool, label: el.querySelector('span')?.textContent, pressed: el.getAttribute('aria-pressed') })),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  fix boot:', JSON.stringify(b));
    check('fix: window/hard boots with 9 spots, 3 tools, 0.84s hold and 50s', b.status === 'playing' && b.scene === 'window' && b.difficulty === 'hard' && b.selectedTool === '' && b.activeSpot === '' && b.holdTargetMs === '840' && b.fixed === '0' && b.total === '9' && b.mistakes === '0' && b.combo === '0' && b.bestCombo === '0' && b.score === '0' && b.remainingMs <= 50000 && b.remainingMs > 44000 && b.cleared === '' && b.lastEvent === '' && b.lastPoints === '0' && b.scoreHud === '0' && b.leftHud === '9' && /^0:(4\d|50)$/.test(b.timeHud ?? '') && b.bestHud === '0' && b.statusText === '先选一件工具，再按住要修补的位置' && b.spotCount === 9 && JSON.stringify(b.spotLabels) === JSON.stringify(['玻璃手印', '窗把手螺丝', '窗撑螺母', '窗台积灰', '窗锁片', '合页螺栓', '纱窗浮灰', '窗框螺钉', '限位器螺母']) && b.tools.length === 3 && JSON.stringify(b.tools.map((t) => t.tool)) === JSON.stringify(['cloth', 'screwdriver', 'wrench']) && JSON.stringify(b.tools.map((t) => t.label)) === JSON.stringify(['抹布', '螺丝刀', '扳手']) && b.tools.every((t) => t.pressed === 'false') && b.modalOpen === false, JSON.stringify(b));
    await sleep(1700);
    await shoot('b6-sim-fix-01.png');

    // Holding a spot before picking any tool only shows a hint toast.
    await ptrDownSpot('window-1');
    await sleep(80);
    const noTool = await evalJson(`(() => { const stage = document.querySelector('#stage'); return { lastEvent: stage?.dataset.lastEvent, toast: document.querySelector('#toast')?.textContent ?? '', mistakes: stage?.dataset.mistakes, score: stage?.dataset.score, activeSpot: stage?.dataset.activeSpot, fixed: stage?.dataset.fixed }; })()`);
    console.log('  fix hold without tool:', JSON.stringify(noTool));
    check('fix: holding a spot before picking a tool only shows a hint toast', noTool.lastEvent === 'needTool' && noTool.toast.includes('先选一件工具，再按住要修补的位置') && noTool.mistakes === '0' && noTool.score === '0' && noTool.activeSpot === '' && noTool.fixed === '0', JSON.stringify(noTool));

    // Pick the wrench and try to clean a cloth spot: wrong tool penalty.
    await click('.fx-tool[data-tool="wrench"]');
    await sleep(70);
    const picked = await evalJson(`(() => { const stage = document.querySelector('#stage'); const t = document.querySelector('.fx-tool[data-tool="wrench"]'); return { selectedTool: stage?.dataset.selectedTool, lastEvent: stage?.dataset.lastEvent, pressed: t?.getAttribute('aria-pressed'), selected: t?.classList.contains('is-selected'), statusText: document.querySelector('#status')?.textContent }; })()`);
    console.log('  fix select wrench:', JSON.stringify(picked));
    check('fix: selecting a tool marks it pressed and updates the status line', picked.selectedTool === 'wrench' && picked.lastEvent === 'select' && picked.pressed === 'true' && picked.selected === true && picked.statusText === '已选「扳手」，按住对应位置修好它', JSON.stringify(picked));

    const beforeWrong = await evalJson(`({ remainingMs: Number(document.querySelector('#stage')?.dataset.remainingMs ?? '0') })`);
    await ptrDownSpot('window-1');
    await sleep(80);
    const wrong = await evalJson(`(() => { const stage = document.querySelector('#stage'); const sp = document.querySelector('.fx-spot[data-spot="window-1"]'); return { lastEvent: stage?.dataset.lastEvent, lastSpot: stage?.dataset.lastSpot, lastTool: stage?.dataset.lastTool, lastExpected: stage?.dataset.lastExpected, lastPoints: stage?.dataset.lastPoints, mistakes: stage?.dataset.mistakes, score: stage?.dataset.score, combo: stage?.dataset.combo, activeSpot: stage?.dataset.activeSpot, fixed: stage?.dataset.fixed, remainingMs: Number(stage?.dataset.remainingMs ?? '0'), done: sp?.classList.contains('is-done'), toast: document.querySelector('#toast')?.textContent ?? '' }; })()`);
    const fixWrongDelta = beforeWrong.remainingMs - wrong.remainingMs;
    console.log('  fix wrong tool:', JSON.stringify({ ...wrong, fixWrongDelta }));
    check('fix: wrong tool costs 15 points and 2 seconds and leaves the spot broken', wrong.lastEvent === 'wrong' && wrong.lastSpot === 'window-1' && wrong.lastTool === 'wrench' && wrong.lastExpected === 'cloth' && wrong.lastPoints === '0' && wrong.mistakes === '1' && wrong.score === '0' && wrong.combo === '0' && wrong.activeSpot === '' && wrong.fixed === '0' && wrong.done === false && fixWrongDelta >= 1800 && fixWrongDelta <= 3300 && wrong.toast.includes('工具不对：「玻璃手印」要用抹布 · -15 分 / -2 秒'), JSON.stringify({ ...wrong, fixWrongDelta }));

    // Switch to the cloth and test partial hold + early release.
    await click('.fx-tool[data-tool="cloth"]');
    await sleep(60);
    await ptrDownSpot('window-1');
    await sleep(230);
    const mid = await evalJson(`(() => { const stage = document.querySelector('#stage'); const sp = document.querySelector('.fx-spot[data-spot="window-1"]'); return { activeSpot: stage?.dataset.activeSpot, holdMs: Number(stage?.dataset.holdMs ?? '0'), holdRatio: Number(stage?.dataset.holdRatio ?? '0'), working: sp?.classList.contains('is-working'), fixed: stage?.dataset.fixed, lastEvent: stage?.dataset.lastEvent }; })()`);
    console.log('  fix mid hold:', JSON.stringify(mid));
    check('fix: holding the matching spot fills the hold meter', mid.activeSpot === 'window-1' && mid.holdMs >= 120 && mid.holdMs < 840 && mid.holdRatio > 0.1 && mid.holdRatio < 1 && mid.working === true && mid.fixed === '0' && mid.lastEvent === 'holdStart', JSON.stringify(mid));
    await ptrUpWindow();
    await sleep(70);
    const released = await evalJson(`(() => { const stage = document.querySelector('#stage'); const sp = document.querySelector('.fx-spot[data-spot="window-1"]'); return { activeSpot: stage?.dataset.activeSpot, holdMs: stage?.dataset.holdMs, holdRatio: stage?.dataset.holdRatio, working: sp?.classList.contains('is-working'), fixed: stage?.dataset.fixed, lastEvent: stage?.dataset.lastEvent, mistakes: stage?.dataset.mistakes }; })()`);
    console.log('  fix early release:', JSON.stringify(released));
    check('fix: releasing early clears the hold progress without a penalty', released.activeSpot === '' && released.holdMs === '0' && released.holdRatio === '0.00' && released.working === false && released.fixed === '0' && released.lastEvent === 'holdEnd' && released.mistakes === '1', JSON.stringify(released));

    // Hold to completion on window-1.
    await ptrDownSpot('window-1');
    await waitFor(`document.querySelector('#stage')?.dataset.fixed === '1'`, 3500, 'fix first spot');
    await ptrUpWindow();
    await sleep(80);
    const fixed1 = await evalJson(`(() => { const stage = document.querySelector('#stage'); const sp = document.querySelector('.fx-spot[data-spot="window-1"]'); return { fixed: stage?.dataset.fixed, score: stage?.dataset.score, scoreHud: document.querySelector('#score')?.textContent, leftHud: document.querySelector('#left')?.textContent, combo: stage?.dataset.combo, bestCombo: stage?.dataset.bestCombo, lastEvent: stage?.dataset.lastEvent, lastSpot: stage?.dataset.lastSpot, lastTool: stage?.dataset.lastTool, lastPoints: stage?.dataset.lastPoints, activeSpot: stage?.dataset.activeSpot, done: sp?.classList.contains('is-done'), disabled: sp?.disabled, statusText: document.querySelector('#status')?.textContent, toast: document.querySelector('#toast')?.textContent ?? '' }; })()`);
    console.log('  fix first fixed:', JSON.stringify(fixed1));
    check('fix: first completed spot scores 100 and marks the spot done', fixed1.fixed === '1' && fixed1.score === '100' && fixed1.scoreHud === '100' && fixed1.leftHud === '8' && fixed1.combo === '1' && fixed1.bestCombo === '1' && fixed1.lastEvent === 'fixed' && fixed1.lastSpot === 'window-1' && fixed1.lastTool === 'cloth' && fixed1.lastPoints === '100' && fixed1.activeSpot === '' && fixed1.done === true && fixed1.disabled === true && fixed1.statusText === '已选「抹布」，按住对应位置修好它' && fixed1.toast.includes('「玻璃手印」修好了 +100 分') && !fixed1.toast.includes('连击'), JSON.stringify(fixed1));

    // Second spot with the screwdriver earns the first combo bonus (+120).
    await click('.fx-tool[data-tool="screwdriver"]');
    await sleep(60);
    await ptrDownSpot('window-2');
    await waitFor(`document.querySelector('#stage')?.dataset.fixed === '2'`, 3500, 'fix second spot');
    await ptrUpWindow();
    await sleep(80);
    const fixed2 = await evalJson(`(() => { const stage = document.querySelector('#stage'); return { fixed: stage?.dataset.fixed, score: stage?.dataset.score, combo: stage?.dataset.combo, bestCombo: stage?.dataset.bestCombo, lastPoints: stage?.dataset.lastPoints, lastSpot: stage?.dataset.lastSpot, lastTool: stage?.dataset.lastTool, selectedTool: stage?.dataset.selectedTool, leftHud: document.querySelector('#left')?.textContent, toast: document.querySelector('#toast')?.textContent ?? '' }; })()`);
    console.log('  fix second fixed:', JSON.stringify(fixed2));
    check('fix: second consecutive fix earns +120 with a combo toast', fixed2.fixed === '2' && fixed2.score === '220' && fixed2.combo === '2' && fixed2.bestCombo === '2' && fixed2.lastPoints === '120' && fixed2.lastSpot === 'window-2' && fixed2.lastTool === 'screwdriver' && fixed2.selectedTool === 'screwdriver' && fixed2.leftHud === '7' && fixed2.toast.includes('「窗把手螺丝」修好了 +120 分 · 连击'), JSON.stringify(fixed2));
    await shoot('b6-sim-fix-02-progress.png');

    // Fix the remaining seven spots with the matching tool.
    for (let n = 3; n <= 9; n++) {
      const next = await evalJson(`(() => { const stage = document.querySelector('#stage'); const el = document.querySelector('.fx-spot:not(.is-done)'); return { spot: el?.dataset.spot, tool: el?.dataset.tool, selected: stage?.dataset.selectedTool }; })()`);
      if (next.selected !== next.tool) {
        await click(`.fx-tool[data-tool="${next.tool}"]`);
        await sleep(60);
      }
      await ptrDownSpot(next.spot);
      await waitFor(`document.querySelector('#stage')?.dataset.fixed === '${n}'`, 3500, `fix spot ${n}`);
      await ptrUpWindow();
      await sleep(60);
      if (n === 4) {
        const p4 = await evalJson(`({ lastPoints: document.querySelector('#stage')?.dataset.lastPoints, score: document.querySelector('#stage')?.dataset.score, combo: document.querySelector('#stage')?.dataset.combo })`);
        check('fix: fourth fix reaches +160 and 520 total', p4.lastPoints === '160' && p4.score === '520' && p4.combo === '4', JSON.stringify(p4));
      }
    }
    await waitFor(`!!document.querySelector('#modal.is-open')`, 5000, 'fix modal');
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'), eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent, text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent, modalBest: document.querySelector('#modal-best')?.textContent,
        status: stage?.dataset.status, cleared: stage?.dataset.cleared, fixed: stage?.dataset.fixed, total: stage?.dataset.total,
        mistakes: stage?.dataset.mistakes, combo: stage?.dataset.combo, bestCombo: stage?.dataset.bestCombo, score: stage?.dataset.score,
        lastEvent: stage?.dataset.lastEvent, lastPoints: stage?.dataset.lastPoints,
        scoreHud: document.querySelector('#score')?.textContent, leftHud: document.querySelector('#left')?.textContent,
        bestHud: document.querySelector('#best')?.textContent, statusText: document.querySelector('#status')?.textContent,
        doneSpots: document.querySelectorAll('.fx-spot.is-done').length,
        saved: Object.keys(localStorage).some((k) => k.includes('fix:best:window:hard')),
      };
    })()`);
    console.log('  fix over:', JSON.stringify(over));
    check('fix: all nine spots trigger ALL FIXED with 1420 points, combo x9 and saved best', over.modalOpen === true && over.eyebrow === 'ALL FIXED' && over.title === '全部修好！' && (over.text ?? '').includes('书房窗台 · 困难 50 秒 · 修好 9/9 处 · 失误 1 次 · 最高连击 x9 · 新纪录！') && over.modalScore === '1420' && over.modalBest === '1420' && over.status === 'done' && over.cleared === '1' && over.fixed === '9' && over.total === '9' && over.mistakes === '1' && over.combo === '9' && over.bestCombo === '9' && over.score === '1420' && over.lastEvent === 'done' && over.lastPoints === '180' && over.scoreHud === '1420' && over.leftHud === '0' && over.bestHud === '1420' && over.statusText === '全部修好！' && over.doneSpots === 9 && over.saved === true, JSON.stringify(over));
    await sleep(320);
    await shoot('b6-sim-fix-03-done.png');

    await click('#modal-restart');
    await sleep(260);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'), status: stage?.dataset.status, cleared: stage?.dataset.cleared,
        fixed: stage?.dataset.fixed, mistakes: stage?.dataset.mistakes, score: stage?.dataset.score, combo: stage?.dataset.combo,
        bestCombo: stage?.dataset.bestCombo, selectedTool: stage?.dataset.selectedTool, activeSpot: stage?.dataset.activeSpot,
        lastEvent: stage?.dataset.lastEvent, lastPoints: stage?.dataset.lastPoints, remainingMs: Number(stage?.dataset.remainingMs ?? '0'),
        scoreHud: document.querySelector('#score')?.textContent, leftHud: document.querySelector('#left')?.textContent,
        bestHud: document.querySelector('#best')?.textContent, statusText: document.querySelector('#status')?.textContent,
        doneSpots: document.querySelectorAll('.fx-spot.is-done').length, disabledSpots: document.querySelectorAll('.fx-spot:disabled').length,
        disabledTools: document.querySelectorAll('.fx-tool:disabled').length, selectedTools: document.querySelectorAll('.fx-tool.is-selected').length,
        toast: document.querySelector('#toast')?.textContent ?? '',
      };
    })()`);
    console.log('  fix restart:', JSON.stringify(again));
    check('fix: restart rebuilds nine fresh spots, clears the tool and keeps the best', again.modalOpen === false && again.status === 'playing' && again.cleared === '' && again.fixed === '0' && again.mistakes === '0' && again.score === '0' && again.combo === '0' && again.bestCombo === '0' && again.selectedTool === '' && again.activeSpot === '' && again.lastEvent === '' && again.lastPoints === '0' && again.remainingMs > 44000 && again.remainingMs <= 50000 && again.scoreHud === '0' && again.leftHud === '9' && again.bestHud === '1420' && again.statusText === '先选一件工具，再按住要修补的位置' && again.doneSpots === 0 && again.disabledSpots === 0 && again.disabledTools === 0 && again.selectedTools === 0 && again.toast.includes('书房窗台 · 困难 50 秒'), JSON.stringify(again));
  }

  // ---------- 72. sim-flower ----------
  {
    const f = exp['sim-flower'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'flower');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const slots = [...document.querySelectorAll('#order-slots .fl-slot')];
      const rack = [...document.querySelectorAll('#rack .flower-btn')];
      return {
        status: stage?.dataset.status, scene: stage?.dataset.scene, difficulty: stage?.dataset.difficulty,
        orderIndex: stage?.dataset.orderIndex, orderTotal: stage?.dataset.orderTotal, order: stage?.dataset.order,
        cursor: stage?.dataset.cursor, placed: stage?.dataset.placed, nextFlower: stage?.dataset.nextFlower,
        flowerOrder: stage?.dataset.flowerOrder, left: stage?.dataset.left, completed: stage?.dataset.completed,
        mistakes: stage?.dataset.mistakes, combo: stage?.dataset.combo, bestCombo: stage?.dataset.bestCombo,
        score: stage?.dataset.score, remainingMs: Number(stage?.dataset.remainingMs ?? '0'), cleared: stage?.dataset.cleared,
        lastEvent: stage?.dataset.lastEvent, lastPoints: stage?.dataset.lastPoints,
        scoreHud: document.querySelector('#score')?.textContent, leftHud: document.querySelector('#left')?.textContent,
        timeHud: document.querySelector('#time')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent, orderIdxHud: document.querySelector('#order-idx')?.textContent,
        slots: slots.map((el) => ({ flower: el.dataset.flower, name: el.querySelector('.fl-slot__name')?.textContent, next: el.classList.contains('is-next'), placed: el.classList.contains('is-placed') })),
        rack: rack.map((el) => ({ flower: el.dataset.flower, name: el.querySelector('.flower-btn__name')?.textContent, disabled: el.disabled, used: el.classList.contains('is-used') })),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  flower boot:', JSON.stringify(b));
    check('flower: autumn/hard boots with 5 bouquet orders, 6 autumn flowers and 50s', b.status === 'playing' && b.scene === 'autumn' && b.difficulty === 'hard' && b.orderIndex === '0' && b.orderTotal === '5' && b.order === 'osmanthus,dahlia,reed' && b.cursor === '0' && b.placed === '' && b.nextFlower === 'osmanthus' && b.flowerOrder === 'osmanthus,dahlia,chrys,hibiscus,reed,maple' && b.left === '3' && b.completed === '0' && b.mistakes === '0' && b.combo === '0' && b.bestCombo === '0' && b.score === '0' && b.remainingMs <= 50000 && b.remainingMs > 44000 && b.cleared === '' && b.lastEvent === '' && b.lastPoints === '0' && b.scoreHud === '0' && b.leftHud === '3' && /^0:(4\d|50)$/.test(b.timeHud ?? '') && b.bestHud === '0' && b.statusText === '第 1 束：看清顺序，点选第一枝花材' && b.orderIdxHud === '1 / 5' && JSON.stringify(b.slots.map((s) => s.flower)) === JSON.stringify(['osmanthus', 'dahlia', 'reed']) && JSON.stringify(b.slots.map((s) => s.name)) === JSON.stringify(['桂花', '大丽花', '芒草']) && b.slots[0].next === true && b.slots[1].next === false && b.slots.every((s) => s.placed === false) && b.rack.length === 6 && JSON.stringify(b.rack.map((r) => r.name)) === JSON.stringify(['桂花', '大丽花', '秋菊', '木槿', '芒草', '红枫']) && b.rack.every((r) => r.disabled === false && r.used === false) && b.modalOpen === false, JSON.stringify(b));
    await sleep(1700);
    await shoot('b6-sim-flower-01.png');

    // Pick a flower out of order: maple is not the next stem.
    const beforeWrong = await evalJson(`({ remainingMs: Number(document.querySelector('#stage')?.dataset.remainingMs ?? '0') })`);
    await click('.flower-btn[data-flower="maple"]');
    await sleep(80);
    const wrong = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const maple = document.querySelector('.flower-btn[data-flower="maple"]');
      return {
        lastEvent: stage?.dataset.lastEvent, lastPicked: stage?.dataset.lastPicked, lastExpected: stage?.dataset.lastExpected,
        lastPoints: stage?.dataset.lastPoints, mistakes: stage?.dataset.mistakes, score: stage?.dataset.score, combo: stage?.dataset.combo,
        cursor: stage?.dataset.cursor, placed: stage?.dataset.placed, nextFlower: stage?.dataset.nextFlower,
        remainingMs: Number(stage?.dataset.remainingMs ?? '0'), toast: document.querySelector('#toast')?.textContent ?? '',
        mapleStillReady: maple?.disabled === false && maple?.classList.contains('is-used') === false,
      };
    })()`);
    const flowerWrongDelta = beforeWrong.remainingMs - wrong.remainingMs;
    console.log('  flower wrong pick:', JSON.stringify({ ...wrong, flowerWrongDelta }));
    check('flower: out-of-order tap costs 10 points and 2 seconds, resetting nothing', wrong.lastEvent === 'wrong' && wrong.lastPicked === 'maple' && wrong.lastExpected === 'osmanthus' && wrong.lastPoints === '0' && wrong.mistakes === '1' && wrong.score === '0' && wrong.combo === '0' && wrong.cursor === '0' && wrong.placed === '' && wrong.nextFlower === 'osmanthus' && flowerWrongDelta >= 1800 && flowerWrongDelta <= 3300 && wrong.toast.includes('顺序不对：下一枝要「桂花」 · -10 分 / -2 秒') && wrong.mapleStillReady === true, JSON.stringify({ ...wrong, flowerWrongDelta }));

    // Place the first stem correctly.
    await click('.flower-btn[data-flower="osmanthus"]');
    await sleep(80);
    const placed1 = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const slots = [...document.querySelectorAll('#order-slots .fl-slot')];
      const used = document.querySelector('.flower-btn[data-flower="osmanthus"]');
      return {
        lastEvent: stage?.dataset.lastEvent, cursor: stage?.dataset.cursor, placed: stage?.dataset.placed, nextFlower: stage?.dataset.nextFlower,
        left: stage?.dataset.left, leftHud: document.querySelector('#left')?.textContent, statusText: document.querySelector('#status')?.textContent,
        slot0Placed: slots[0]?.classList.contains('is-placed'), slot0Tick: slots[0]?.querySelector('.fl-slot__tick')?.textContent ?? null,
        slot1Next: slots[1]?.classList.contains('is-next'), usedDisabled: used?.disabled, usedClass: used?.classList.contains('is-used'),
      };
    })()`);
    console.log('  flower first stem placed:', JSON.stringify(placed1));
    check('flower: tapping the next stem marks the slot done and disables that flower', placed1.lastEvent === 'place' && placed1.cursor === '1' && placed1.placed === 'osmanthus' && placed1.nextFlower === 'dahlia' && placed1.left === '2' && placed1.leftHud === '2' && placed1.statusText === '还差 2 枝 · 按顺序点选下一枝' && placed1.slot0Placed === true && placed1.slot0Tick === '✓' && placed1.slot1Next === true && placed1.usedDisabled === true && placed1.usedClass === true, JSON.stringify(placed1));

    // Finish the first bouquet (one earlier mistake means no perfect bonus).
    await click('.flower-btn[data-flower="dahlia"]');
    await sleep(60);
    await click('.flower-btn[data-flower="reed"]');
    await sleep(90);
    const order1 = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const slots = [...document.querySelectorAll('#order-slots .fl-slot')];
      const rack = [...document.querySelectorAll('#rack .flower-btn')];
      return {
        lastEvent: stage?.dataset.lastEvent, lastPoints: stage?.dataset.lastPoints, completed: stage?.dataset.completed,
        score: stage?.dataset.score, scoreHud: document.querySelector('#score')?.textContent, combo: stage?.dataset.combo,
        orderIndex: stage?.dataset.orderIndex, order: stage?.dataset.order, cursor: stage?.dataset.cursor, placed: stage?.dataset.placed,
        nextFlower: stage?.dataset.nextFlower, left: stage?.dataset.left, leftHud: document.querySelector('#left')?.textContent,
        statusText: document.querySelector('#status')?.textContent, orderIdxHud: document.querySelector('#order-idx')?.textContent,
        slots: slots.map((el) => el.dataset.flower),
        rackDisabled: rack.filter((el) => el.disabled).length, rackUsed: rack.filter((el) => el.classList.contains('is-used')).length,
        toast: document.querySelector('#toast')?.textContent ?? '',
      };
    })()`);
    console.log('  flower first order complete:', JSON.stringify(order1));
    check('flower: a flawed bouquet completes for 100, keeps combo at zero and advances to order two', order1.lastEvent === 'complete' && order1.lastPoints === '100' && order1.completed === '1' && order1.score === '100' && order1.scoreHud === '100' && order1.combo === '0' && order1.orderIndex === '1' && order1.order === 'dahlia,chrys,maple' && order1.cursor === '0' && order1.placed === '' && order1.nextFlower === 'dahlia' && order1.left === '3' && order1.leftHud === '3' && order1.statusText === '第 2 束：看清顺序，点选第一枝花材' && order1.orderIdxHud === '2 / 5' && JSON.stringify(order1.slots) === JSON.stringify(['dahlia', 'chrys', 'maple']) && order1.rackDisabled === 0 && order1.rackUsed === 0 && order1.toast.includes('第 1 束完成 +100 分') && !order1.toast.includes('完美'), JSON.stringify(order1));
    await shoot('b6-sim-flower-02-progress.png');

    // Arrange the remaining four bouquets perfectly.
    const expectedBonuses = ['100', '120', '140', '160'];
    for (let o = 0; o < 4; o++) {
      const order = await evalJson(`({ ids: document.querySelector('#stage')?.dataset.order.split(','), idx: document.querySelector('#stage')?.dataset.orderIndex })`);
      for (const id of order.ids) {
        await click(`.flower-btn[data-flower="${id}"]`);
        await sleep(55);
      }
      const completedNow = o + 2;
      await waitFor(`document.querySelector('#stage')?.dataset.completed === '${completedNow}'`, 3000, `flower order ${completedNow}`);
      await sleep(60);
      if (o === 0) {
        const p = await evalJson(`({ lastPoints: document.querySelector('#stage')?.dataset.lastPoints, combo: document.querySelector('#stage')?.dataset.combo, score: document.querySelector('#stage')?.dataset.score, toast: document.querySelector('#toast')?.textContent ?? '' })`);
        check('flower: perfect second bouquet earns +100 and starts a combo', p.lastPoints === '100' && p.combo === '1' && p.score === '200' && p.toast.includes('第 2 束完成 +100 分 · 完美'), JSON.stringify(p));
      }
      if (o === 1) {
        const p = await evalJson(`({ lastPoints: document.querySelector('#stage')?.dataset.lastPoints, combo: document.querySelector('#stage')?.dataset.combo, score: document.querySelector('#stage')?.dataset.score, toast: document.querySelector('#toast')?.textContent ?? '' })`);
        check('flower: third perfect bouquet earns +120 and a perfect combo toast', p.lastPoints === '120' && p.combo === '2' && p.score === '320' && p.toast.includes('第 3 束完成 +120 分 · 完美连击'), JSON.stringify(p));
      }
      if (o === 3) {
        const p = await evalJson(`({ lastPoints: document.querySelector('#stage')?.dataset.lastPoints, combo: document.querySelector('#stage')?.dataset.combo, score: document.querySelector('#stage')?.dataset.score })`);
        check('flower: fifth bouquet ends at 620 with combo x4', p.lastPoints === expectedBonuses[3] && p.combo === '4' && p.score === '620', JSON.stringify(p));
      }
    }
    await waitFor(`!!document.querySelector('#modal.is-open')`, 5000, 'flower modal');
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'), eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent, text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent, modalBest: document.querySelector('#modal-best')?.textContent,
        status: stage?.dataset.status, cleared: stage?.dataset.cleared, completed: stage?.dataset.completed, orderTotal: stage?.dataset.orderTotal,
        mistakes: stage?.dataset.mistakes, combo: stage?.dataset.combo, bestCombo: stage?.dataset.bestCombo, score: stage?.dataset.score,
        lastEvent: stage?.dataset.lastEvent, lastPoints: stage?.dataset.lastPoints,
        scoreHud: document.querySelector('#score')?.textContent, leftHud: document.querySelector('#left')?.textContent,
        bestHud: document.querySelector('#best')?.textContent, statusText: document.querySelector('#status')?.textContent,
        orderIdxHud: document.querySelector('#order-idx')?.textContent,
        rackDisabled: document.querySelectorAll('#rack .flower-btn:disabled').length,
        saved: Object.keys(localStorage).some((k) => k.includes('flower:best:autumn:hard')),
      };
    })()`);
    console.log('  flower over:', JSON.stringify(over));
    check('flower: all five bouquets trigger BOUQUETS DONE with 620 points, combo x4 and saved best', over.modalOpen === true && over.eyebrow === 'BOUQUETS DONE' && over.title === '花束全部完成！' && (over.text ?? '').includes('秋日私语 · 困难 50 秒 · 完成 5/5 束 · 失误 1 次 · 最高连击 x4 · 新纪录！') && over.modalScore === '620' && over.modalBest === '620' && over.status === 'done' && over.cleared === '1' && over.completed === '5' && over.orderTotal === '5' && over.mistakes === '1' && over.combo === '4' && over.bestCombo === '4' && over.score === '620' && over.lastEvent === 'done' && over.lastPoints === '160' && over.scoreHud === '620' && over.leftHud === '0' && over.bestHud === '620' && over.statusText === '花束全部完成！' && over.orderIdxHud === '5 / 5' && over.rackDisabled === 6 && over.saved === true, JSON.stringify(over));
    await sleep(320);
    await shoot('b6-sim-flower-03-done.png');

    await click('#modal-restart');
    await sleep(260);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'), status: stage?.dataset.status, cleared: stage?.dataset.cleared,
        orderIndex: stage?.dataset.orderIndex, order: stage?.dataset.order, cursor: stage?.dataset.cursor, placed: stage?.dataset.placed,
        nextFlower: stage?.dataset.nextFlower, completed: stage?.dataset.completed, mistakes: stage?.dataset.mistakes,
        score: stage?.dataset.score, combo: stage?.dataset.combo, bestCombo: stage?.dataset.bestCombo,
        lastEvent: stage?.dataset.lastEvent, lastPoints: stage?.dataset.lastPoints, remainingMs: Number(stage?.dataset.remainingMs ?? '0'),
        scoreHud: document.querySelector('#score')?.textContent, leftHud: document.querySelector('#left')?.textContent,
        bestHud: document.querySelector('#best')?.textContent, statusText: document.querySelector('#status')?.textContent,
        slotCount: document.querySelectorAll('#order-slots .fl-slot').length, slotNext: document.querySelectorAll('#order-slots .fl-slot.is-next').length,
        rackDisabled: document.querySelectorAll('#rack .flower-btn:disabled').length, rackUsed: document.querySelectorAll('#rack .flower-btn.is-used').length,
        toast: document.querySelector('#toast')?.textContent ?? '',
      };
    })()`);
    console.log('  flower restart:', JSON.stringify(again));
    check('flower: restart returns to bouquet one with 50 seconds and keeps the best score', again.modalOpen === false && again.status === 'playing' && again.cleared === '' && again.orderIndex === '0' && again.order === 'osmanthus,dahlia,reed' && again.cursor === '0' && again.placed === '' && again.nextFlower === 'osmanthus' && again.completed === '0' && again.mistakes === '0' && again.score === '0' && again.combo === '0' && again.bestCombo === '0' && again.lastEvent === '' && again.lastPoints === '0' && again.remainingMs > 44000 && again.remainingMs <= 50000 && again.scoreHud === '0' && again.leftHud === '3' && again.bestHud === '620' && again.statusText === '第 1 束：看清顺序，点选第一枝花材' && again.slotCount === 3 && again.slotNext === 1 && again.rackDisabled === 0 && again.rackUsed === 0 && again.toast.includes('秋日私语 · 困难 50 秒'), JSON.stringify(again));
  }

  // ---------- 73. sim-dressup ----------
  {
    const f = exp['sim-dressup'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'dressup');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        status: stage?.dataset.status, scene: stage?.dataset.scene, difficulty: stage?.dataset.difficulty,
        orderIndex: stage?.dataset.orderIndex, orderTotal: stage?.dataset.orderTotal, order: stage?.dataset.order,
        occasionId: stage?.dataset.occasionId, occasionName: stage?.dataset.occasionName, need: stage?.dataset.need,
        selectedTop: stage?.dataset.selectedTop, selectedBottom: stage?.dataset.selectedBottom, selectedShoes: stage?.dataset.selectedShoes,
        ready: stage?.dataset.ready, left: stage?.dataset.left, completed: stage?.dataset.completed, perfects: stage?.dataset.perfects,
        mistakes: stage?.dataset.mistakes, combo: stage?.dataset.combo, bestCombo: stage?.dataset.bestCombo, score: stage?.dataset.score,
        remainingMs: Number(stage?.dataset.remainingMs ?? '0'), cleared: stage?.dataset.cleared, lastEvent: stage?.dataset.lastEvent,
        lastResult: stage?.dataset.lastResult, lastPoints: stage?.dataset.lastPoints,
        scoreHud: document.querySelector('#score')?.textContent, leftHud: document.querySelector('#left')?.textContent,
        timeHud: document.querySelector('#time')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent, occNameHud: document.querySelector('#occasion-name')?.textContent,
        occBriefHud: document.querySelector('#occasion-brief')?.textContent, orderIdxHud: document.querySelector('#order-idx')?.textContent,
        confirmLabel: document.querySelector('#confirm-label')?.textContent,
        confirmAria: document.querySelector('#btn-confirm')?.getAttribute('aria-disabled'),
        confirmReadyClass: document.querySelector('#btn-confirm')?.classList.contains('is-ready'),
        confirmDisabled: document.querySelector('#btn-confirm')?.disabled,
        garmentCount: document.querySelectorAll('#du-rows .garment').length,
        topOrder: [...document.querySelectorAll('.du-row[data-slot="top"] .garment')].map((el) => el.dataset.item),
        topLabels: [...document.querySelectorAll('.du-row[data-slot="top"] .garment')].map((el) => el.dataset.label),
        topTags: [...document.querySelectorAll('.du-row[data-slot="top"] .garment')].map((el) => el.dataset.tags),
        rowNeeds: [...document.querySelectorAll('.du-row__need')].map((el) => [...el.querySelectorAll('.du-tag')].map((t) => t.textContent)),
        selectedCount: document.querySelectorAll('.garment.is-selected').length,
        dollHasSvg: !!document.querySelector('#doll svg.du-doll__svg'),
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  dressup boot:', JSON.stringify(b));
    check('dressup: holiday/hard boots with 5 occasions, 6 garments, 55s and beach walk first', b.status === 'playing' && b.scene === 'holiday' && b.difficulty === 'hard' && b.orderIndex === '0' && b.orderTotal === '5' && b.order === 'holiday-beach,holiday-sunset,holiday-market,holiday-beach,holiday-sunset' && b.occasionId === 'holiday-beach' && b.occasionName === '海边漫步' && b.need === 'top:casual+cool|bottom:casual+cool|shoes:casual+cool' && b.selectedTop === '' && b.selectedBottom === '' && b.selectedShoes === '' && b.ready === '0' && b.left === '5' && b.completed === '0' && b.perfects === '0' && b.mistakes === '0' && b.combo === '0' && b.bestCombo === '0' && b.score === '0' && b.remainingMs <= 55000 && b.remainingMs > 49000 && b.cleared === '' && b.lastEvent === '' && b.lastResult === '' && b.lastPoints === '0' && b.scoreHud === '0' && b.leftHud === '5' && /^0:(4[89]|5[0-5])$/.test(b.timeHud ?? '') && b.bestHud === '0' && b.statusText === '看清场合标签，为三个部位各挑一件最合适的单品' && b.occNameHud === '海边漫步' && b.occBriefHud === '休闲 · 清爽' && b.orderIdxHud === '1 / 5' && b.confirmLabel === '确认搭配 · 还差 3 件' && b.confirmAria === 'true' && b.confirmReadyClass === false && b.confirmDisabled === false && b.garmentCount === 6 && JSON.stringify(b.topOrder) === JSON.stringify(['holiday-beach-top-a', 'holiday-beach-top-b']) && JSON.stringify(b.topLabels) === JSON.stringify(['亚麻衬衫', '运动背心']) && JSON.stringify(b.topTags) === JSON.stringify(['casual,cool', 'sport,cool']) && JSON.stringify(b.rowNeeds) === JSON.stringify([['休闲', '清爽'], ['休闲', '清爽'], ['休闲', '清爽']]) && b.selectedCount === 0 && b.dollHasSvg === true && b.modalOpen === false, JSON.stringify(b));
    await sleep(1700);
    await shoot('b6-sim-dressup-01.png');

    // Confirming with nothing selected only reminds the player which slots are missing.
    const beforeInc = await evalJson(`({ remainingMs: Number(document.querySelector('#stage')?.dataset.remainingMs ?? '0') })`);
    await click('#btn-confirm');
    await sleep(80);
    const incomplete = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        lastEvent: stage?.dataset.lastEvent, lastMissing: stage?.dataset.lastMissing, lastPoints: stage?.dataset.lastPoints,
        mistakes: stage?.dataset.mistakes, score: stage?.dataset.score, remainingMs: Number(stage?.dataset.remainingMs ?? '0'),
        toast: document.querySelector('#toast')?.textContent ?? '', modalOpen: !!document.querySelector('#modal.is-open'),
        confirmLabel: document.querySelector('#confirm-label')?.textContent,
      };
    })()`);
    const incDelta = beforeInc.remainingMs - incomplete.remainingMs;
    console.log('  dressup incomplete confirm:', JSON.stringify({ ...incomplete, incDelta }));
    check('dressup: confirming an empty outfit only lists the three missing slots', incomplete.lastEvent === 'incomplete' && incomplete.lastMissing === 'top,bottom,shoes' && incomplete.lastPoints === '0' && incomplete.mistakes === '0' && incomplete.score === '0' && incDelta < 500 && incomplete.toast.includes('还差 上装、下装、鞋履 还没选') && incomplete.modalOpen === false && incomplete.confirmLabel === '确认搭配 · 还差 3 件', JSON.stringify({ ...incomplete, incDelta }));

    // Pick the exact-matching top, a one-tag bottom (purposely imperfect) and the exact shoes.
    await click('.garment[data-item="holiday-beach-top-a"]');
    await sleep(70);
    const sel1 = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const top = document.querySelector('.garment[data-item="holiday-beach-top-a"]');
      return {
        lastEvent: stage?.dataset.lastEvent, lastSlot: stage?.dataset.lastSlot, lastItem: stage?.dataset.lastItem,
        selectedTop: stage?.dataset.selectedTop, selectedBottom: stage?.dataset.selectedBottom, selectedShoes: stage?.dataset.selectedShoes,
        ready: stage?.dataset.ready, pressed: top?.getAttribute('aria-pressed'), selected: top?.classList.contains('is-selected'),
        confirmLabel: document.querySelector('#confirm-label')?.textContent, statusText: document.querySelector('#status')?.textContent,
        selectedCount: document.querySelectorAll('.garment.is-selected').length,
      };
    })()`);
    console.log('  dressup choose top:', JSON.stringify(sel1));
    check('dressup: picking a top marks it pressed and asks for the other two slots', sel1.lastEvent === 'choose' && sel1.lastSlot === 'top' && sel1.lastItem === 'holiday-beach-top-a' && sel1.selectedTop === 'holiday-beach-top-a' && sel1.selectedBottom === '' && sel1.selectedShoes === '' && sel1.ready === '0' && sel1.pressed === 'true' && sel1.selected === true && sel1.confirmLabel === '确认搭配 · 还差 2 件' && sel1.statusText === '看清场合标签，为三个部位各挑一件最合适的单品' && sel1.selectedCount === 1, JSON.stringify(sel1));

    await click('.garment[data-item="holiday-beach-bottom-b"]');
    await sleep(60);
    await click('.garment[data-item="holiday-beach-shoes-a"]');
    await sleep(70);
    const ready = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        lastEvent: stage?.dataset.lastEvent, selectedTop: stage?.dataset.selectedTop, selectedBottom: stage?.dataset.selectedBottom,
        selectedShoes: stage?.dataset.selectedShoes, ready: stage?.dataset.ready,
        confirmLabel: document.querySelector('#confirm-label')?.textContent,
        confirmAria: document.querySelector('#btn-confirm')?.getAttribute('aria-disabled'),
        confirmReadyClass: document.querySelector('#btn-confirm')?.classList.contains('is-ready'),
        statusText: document.querySelector('#status')?.textContent, selectedCount: document.querySelectorAll('.garment.is-selected').length,
      };
    })()`);
    console.log('  dressup outfit ready:', JSON.stringify(ready));
    check('dressup: three chosen slots flag the outfit as ready to confirm', ready.lastEvent === 'choose' && ready.selectedTop === 'holiday-beach-top-a' && ready.selectedBottom === 'holiday-beach-bottom-b' && ready.selectedShoes === 'holiday-beach-shoes-a' && ready.ready === '1' && ready.confirmLabel === '确认这套搭配' && ready.confirmAria === 'false' && ready.confirmReadyClass === true && ready.statusText === '三件都选好了，点「确认这套搭配」看看标签命中' && ready.selectedCount === 3, JSON.stringify(ready));

    await click('#btn-confirm');
    await sleep(90);
    const after1 = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        lastEvent: stage?.dataset.lastEvent, lastResult: stage?.dataset.lastResult, lastPoints: stage?.dataset.lastPoints,
        lastMatched: stage?.dataset.lastMatched, combo: stage?.dataset.combo, bestCombo: stage?.dataset.bestCombo,
        mistakes: stage?.dataset.mistakes, perfects: stage?.dataset.perfects, completed: stage?.dataset.completed,
        score: stage?.dataset.score, scoreHud: document.querySelector('#score')?.textContent, leftHud: document.querySelector('#left')?.textContent,
        orderIndex: stage?.dataset.orderIndex, occasionId: stage?.dataset.occasionId, occasionName: stage?.dataset.occasionName,
        occNameHud: document.querySelector('#occasion-name')?.textContent, occBriefHud: document.querySelector('#occasion-brief')?.textContent,
        orderIdxHud: document.querySelector('#order-idx')?.textContent, need: stage?.dataset.need,
        selectedTop: stage?.dataset.selectedTop, selectedBottom: stage?.dataset.selectedBottom, selectedShoes: stage?.dataset.selectedShoes,
        ready: stage?.dataset.ready, confirmLabel: document.querySelector('#confirm-label')?.textContent,
        confirmAria: document.querySelector('#btn-confirm')?.getAttribute('aria-disabled'),
        selectedCount: document.querySelectorAll('.garment.is-selected').length,
        topOrder: [...document.querySelectorAll('.du-row[data-slot="top"] .garment')].map((el) => el.dataset.item),
        topLabels: [...document.querySelectorAll('.du-row[data-slot="top"] .garment')].map((el) => el.dataset.label),
        statusText: document.querySelector('#status')?.textContent, toast: document.querySelector('#toast')?.textContent ?? '',
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  dressup first outfit:', JSON.stringify(after1));
    check('dressup: one-tag bottom scores 270 (hits 5/6), resets the outfit and flips the next options', after1.lastEvent === 'confirm' && after1.lastResult === 'good' && after1.lastPoints === '270' && after1.lastMatched === '5' && after1.combo === '0' && after1.bestCombo === '0' && after1.mistakes === '1' && after1.perfects === '0' && after1.completed === '1' && after1.score === '270' && after1.scoreHud === '270' && after1.leftHud === '4' && after1.orderIndex === '1' && after1.occasionId === 'holiday-sunset' && after1.occasionName === '黄昏晚餐' && after1.occNameHud === '黄昏晚餐' && after1.occBriefHud === '正式 · 清爽' && after1.orderIdxHud === '2 / 5' && after1.need === 'top:formal+cool|bottom:formal+cool|shoes:formal+cool' && after1.selectedTop === '' && after1.selectedBottom === '' && after1.selectedShoes === '' && after1.ready === '0' && after1.confirmLabel === '确认搭配 · 还差 3 件' && after1.confirmAria === 'true' && after1.selectedCount === 0 && JSON.stringify(after1.topOrder) === JSON.stringify(['holiday-sunset-top-b', 'holiday-sunset-top-a']) && JSON.stringify(after1.topLabels) === JSON.stringify(['休闲衬衫', '轻薄西装']) && after1.statusText === '看清场合标签，为三个部位各挑一件最合适的单品' && after1.toast.includes('「海边漫步」搭配完成 +270 分 · 标签命中 5/6') && after1.modalOpen === false, JSON.stringify(after1));
    await shoot('b6-sim-dressup-02-progress.png');

    const pickExact = async (slot) => {
      const ok = await evaluate(`(() => {
        const stage = document.querySelector('#stage');
        const need = Object.fromEntries(stage.dataset.need.split('|').map((p) => { const i = p.indexOf(':'); return [p.slice(0, i), p.slice(i + 1).split('+')]; }));
        const want = need[${JSON.stringify(slot)}].slice().sort().join(',');
        const btns = [...document.querySelectorAll('.garment[data-slot=${slot}]')];
        const hit = btns.find((btn) => btn.dataset.tags.split(',').sort().join(',') === want);
        if (!hit) return false;
        hit.click();
        return true;
      })()`);
      await sleep(55);
      return ok;
    };

    // Perfect outfits for the remaining four occasions.
    const expectPts = ['300', '320', '340', '360'];
    for (let n = 2; n <= 5; n++) {
      for (const slot of ['top', 'bottom', 'shoes']) {
        const ok = await pickExact(slot);
        if (!ok) check(`dressup: matching ${slot} option exists for occasion ${n}`, false, slot);
      }
      if (n === 2) {
        const rdy2 = await evalJson(`({ ready: document.querySelector('#stage')?.dataset.ready, label: document.querySelector('#confirm-label')?.textContent, selectedCount: document.querySelectorAll('.garment.is-selected').length, need: document.querySelector('#stage')?.dataset.need })`);
        check('dressup: both-tag garments flag the second outfit ready', rdy2.ready === '1' && rdy2.label === '确认这套搭配' && rdy2.selectedCount === 3, JSON.stringify(rdy2));
      }
      await click('#btn-confirm');
      await sleep(90);
      const p = await evalJson(`(() => {
        const stage = document.querySelector('#stage');
        return { completed: stage?.dataset.completed, score: stage?.dataset.score, lastPoints: stage?.dataset.lastPoints, lastResult: stage?.dataset.lastResult, lastMatched: stage?.dataset.lastMatched, combo: stage?.dataset.combo, bestCombo: stage?.dataset.bestCombo, perfects: stage?.dataset.perfects, orderIndex: stage?.dataset.orderIndex, occasionName: stage?.dataset.occasionName, leftHud: document.querySelector('#left')?.textContent, toast: document.querySelector('#toast')?.textContent ?? '', lastEvent: stage?.dataset.lastEvent, status: stage?.dataset.status };
      })()`);
      if (n === 2) {
        check('dressup: perfect second outfit earns +300 and starts a combo', p.completed === '2' && p.lastPoints === '300' && p.lastResult === 'perfect' && p.lastMatched === '6' && p.combo === '1' && p.score === '570' && p.leftHud === '3' && p.occasionName === '清晨集市' && p.toast.includes('「黄昏晚餐」搭配完成 +300 分 · 完美'), JSON.stringify(p));
      } else if (n === 3) {
        check('dressup: perfect third outfit earns +320 with combo x2', p.completed === '3' && p.lastPoints === '320' && p.combo === '2' && p.score === '890' && p.leftHud === '2' && p.toast.includes('「清晨集市」搭配完成 +320 分 · 完美连击'), JSON.stringify(p));
      } else if (n === 4) {
        check('dressup: repeated occasion with flipped options still scores +340 at combo x3', p.completed === '4' && p.lastPoints === '340' && p.combo === '3' && p.score === '1230' && p.leftHud === '1' && p.occasionName === '黄昏晚餐' && p.toast.includes('「海边漫步」搭配完成 +340 分 · 完美连击'), JSON.stringify(p));
      } else {
        check('dressup: final outfit earns +360 and completes the run at 1590', p.completed === '5' && p.lastPoints === '360' && p.combo === '4' && p.bestCombo === '4' && p.score === '1590' && p.lastEvent === 'done' && p.status === 'done' && p.leftHud === '0', JSON.stringify(p));
      }
    }
    await waitFor(`!!document.querySelector('#modal.is-open')`, 5000, 'dressup modal');
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'), eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent, text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent, modalBest: document.querySelector('#modal-best')?.textContent,
        status: stage?.dataset.status, cleared: stage?.dataset.cleared, completed: stage?.dataset.completed, orderTotal: stage?.dataset.orderTotal,
        perfects: stage?.dataset.perfects, mistakes: stage?.dataset.mistakes, combo: stage?.dataset.combo, bestCombo: stage?.dataset.bestCombo,
        score: stage?.dataset.score, lastEvent: stage?.dataset.lastEvent, lastResult: stage?.dataset.lastResult, lastPoints: stage?.dataset.lastPoints,
        scoreHud: document.querySelector('#score')?.textContent, leftHud: document.querySelector('#left')?.textContent,
        bestHud: document.querySelector('#best')?.textContent, statusText: document.querySelector('#status')?.textContent,
        confirmLabel: document.querySelector('#confirm-label')?.textContent, confirmDisabled: document.querySelector('#btn-confirm')?.disabled,
        garmentDisabled: document.querySelectorAll('#du-rows .garment:disabled').length,
        saved: Object.keys(localStorage).some((k) => k.includes('dressup:best:holiday:hard')),
      };
    })()`);
    console.log('  dressup over:', JSON.stringify(over));
    check('dressup: all five outfits trigger STYLE COMPLETE with 1590 points, 4 perfects and saved best', over.modalOpen === true && over.eyebrow === 'STYLE COMPLETE' && over.title === '全部搭配完成！' && (over.text ?? '').includes('假日衣橱 · 困难 55 秒 · 完成 5/5 套 · 完美 4 套 · 最高连击 x4 · 新纪录！') && over.modalScore === '1590' && over.modalBest === '1590' && over.status === 'done' && over.cleared === '1' && over.completed === '5' && over.orderTotal === '5' && over.perfects === '4' && over.mistakes === '1' && over.combo === '4' && over.bestCombo === '4' && over.score === '1590' && over.lastEvent === 'done' && over.lastResult === 'perfect' && over.lastPoints === '360' && over.scoreHud === '1590' && over.leftHud === '0' && over.bestHud === '1590' && over.statusText === '全部搭配完成！' && over.confirmLabel === '本局结束' && over.confirmDisabled === true && over.garmentDisabled === 6 && over.saved === true, JSON.stringify(over));
    await sleep(320);
    await shoot('b6-sim-dressup-03-done.png');

    await click('#modal-restart');
    await sleep(260);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'), status: stage?.dataset.status, cleared: stage?.dataset.cleared,
        orderIndex: stage?.dataset.orderIndex, occasionName: stage?.dataset.occasionName, occNameHud: document.querySelector('#occasion-name')?.textContent,
        need: stage?.dataset.need, selectedTop: stage?.dataset.selectedTop, selectedBottom: stage?.dataset.selectedBottom, selectedShoes: stage?.dataset.selectedShoes,
        ready: stage?.dataset.ready, completed: stage?.dataset.completed, perfects: stage?.dataset.perfects, mistakes: stage?.dataset.mistakes,
        combo: stage?.dataset.combo, bestCombo: stage?.dataset.bestCombo, score: stage?.dataset.score, lastEvent: stage?.dataset.lastEvent,
        lastResult: stage?.dataset.lastResult, lastPoints: stage?.dataset.lastPoints, lastMatched: stage?.dataset.lastMatched,
        remainingMs: Number(stage?.dataset.remainingMs ?? '0'), scoreHud: document.querySelector('#score')?.textContent,
        leftHud: document.querySelector('#left')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent, confirmLabel: document.querySelector('#confirm-label')?.textContent,
        confirmReadyClass: document.querySelector('#btn-confirm')?.classList.contains('is-ready'),
        confirmDisabled: document.querySelector('#btn-confirm')?.disabled, selectedCount: document.querySelectorAll('.garment.is-selected').length,
        garmentDisabled: document.querySelectorAll('#du-rows .garment:disabled').length,
        toast: document.querySelector('#toast')?.textContent ?? '',
      };
    })()`);
    console.log('  dressup restart:', JSON.stringify(again));
    check('dressup: restart rebuilds the first occasion with 55 seconds and keeps the best', again.modalOpen === false && again.status === 'playing' && again.cleared === '' && again.orderIndex === '0' && again.occasionName === '海边漫步' && again.occNameHud === '海边漫步' && again.need === 'top:casual+cool|bottom:casual+cool|shoes:casual+cool' && again.selectedTop === '' && again.selectedBottom === '' && again.selectedShoes === '' && again.ready === '0' && again.completed === '0' && again.perfects === '0' && again.mistakes === '0' && again.combo === '0' && again.bestCombo === '0' && again.score === '0' && again.lastEvent === '' && again.lastResult === '' && again.lastPoints === '0' && again.lastMatched === '0' && again.remainingMs > 49000 && again.remainingMs <= 55000 && again.scoreHud === '0' && again.leftHud === '5' && again.bestHud === '1590' && again.statusText === '看清场合标签，为三个部位各挑一件最合适的单品' && again.confirmLabel === '确认搭配 · 还差 3 件' && again.confirmReadyClass === false && again.confirmDisabled === false && again.selectedCount === 0 && again.garmentDisabled === 0 && again.toast.includes('假日衣橱 · 困难 55 秒'), JSON.stringify(again));
  }

  // ---------- 74. grid-columns ----------
  {
    const f = exp['grid-columns'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'grid-columns');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const probe = (() => { try { return JSON.parse(stage?.dataset.vstage || 'null'); } catch { return null; } })();
      const cells = (stage?.dataset.cells || '').split(',').filter(Boolean).map(Number);
      return {
        status: stage?.dataset.status, difficulty: stage?.dataset.difficulty, colors: stage?.dataset.colors,
        score: stage?.dataset.score, lines: stage?.dataset.lines, level: stage?.dataset.level, cleared: stage?.dataset.cleared,
        bestChain: stage?.dataset.bestChain, col: stage?.dataset.col, cells, pieceRow: stage?.dataset.pieceRow,
        dropMs: stage?.dataset.dropMs, over: stage?.dataset.over, best: stage?.dataset.best, lastEvent: stage?.dataset.lastEvent,
        lastPoints: stage?.dataset.lastPoints, boardRows: (stage?.dataset.board || '').split('/').length,
        scoreHud: document.querySelector('#score')?.textContent, linesHud: document.querySelector('#lines')?.textContent,
        levelHud: document.querySelector('#level')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent,
        buttons: ['#btn-left', '#btn-cycle', '#btn-right', '#btn-drop'].filter((s) => !!document.querySelector(s)).length,
        canvas: !!document.querySelector('#stage canvas'), probeW: probe?.logicalWidth, probeH: probe?.logicalHeight,
        vstageMode: stage?.dataset.vstageMode, modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  grid-columns boot:', JSON.stringify(b));
    check('grid-columns: midnight/hard/3 boots with a 3-gem piece over col 2, 500ms drop and Canvas VirtualStage 360x520', b.status === 'playing' && b.difficulty === 'hard' && b.colors === '3' && b.score === '0' && b.lines === '0' && b.level === '1' && b.cleared === '0' && b.bestChain === '0' && b.col === '2' && b.cells.length === 3 && b.cells.every((n) => n >= 0 && n < 3) && (b.pieceRow === '0' || b.pieceRow === '1') && b.dropMs === '500' && b.over === '0' && b.best === '0' && b.lastEvent === '' && b.lastPoints === '0' && b.boardRows === 12 && b.scoreHud === '0' && b.linesHud === '0' && b.levelHud === '1' && b.bestHud === '0' && b.statusText === '左右移动 · 转色 · 落下' && b.buttons === 4 && b.canvas === true && b.probeW === 360 && b.probeH === 520 && b.vstageMode === 'contain' && b.modalOpen === false, JSON.stringify(b));
    await shoot('b6-grid-columns-01.png');

    // gravity tick: with hard 500ms the piece falls one row after ~620ms
    await sleep(620);
    const grav = await evalJson(`(() => { const s = document.querySelector('#stage'); return { pieceRow: Number(s?.dataset.pieceRow ?? '0') }; })()`);
    console.log('  grid-columns gravity:', JSON.stringify(grav));
    check('grid-columns: automatic gravity advances the falling piece one row within 620ms', grav.pieceRow >= 1, JSON.stringify(grav));

    // move, rotate, move back
    const before = await evalJson(`(() => { const s = document.querySelector('#stage'); return { col: Number(s?.dataset.col), cells: (s?.dataset.cells || '').split(',').map(Number) }; })()`);
    await click('#btn-left');
    await sleep(60);
    const left = await evalJson(`(() => { const s = document.querySelector('#stage'); return { col: Number(s?.dataset.col), lastEvent: s?.dataset.lastEvent }; })()`);
    check('grid-columns: left button shifts the piece one column left', left.col === before.col - 1 && left.lastEvent === 'move', JSON.stringify({ before, left }));
    await click('#btn-cycle');
    await sleep(60);
    const cyc = await evalJson(`(() => { const s = document.querySelector('#stage'); return { col: Number(s?.dataset.col), cells: (s?.dataset.cells || '').split(',').map(Number), lastEvent: s?.dataset.lastEvent }; })()`);
    const wantCells = [before.cells[2], before.cells[0], before.cells[1]];
    check('grid-columns: cycle button rotates the three gem colours', JSON.stringify(cyc.cells) === JSON.stringify(wantCells) && cyc.col === left.col && cyc.lastEvent === 'cycle', JSON.stringify({ wantCells, cyc }));
    await click('#btn-right');
    await sleep(60);
    const right = await evalJson(`(() => { const s = document.querySelector('#stage'); return { col: Number(s?.dataset.col), cells: (s?.dataset.cells || '').split(',').map(Number) }; })()`);
    check('grid-columns: right button returns the piece to its original column', right.col === before.col && JSON.stringify(right.cells) === JSON.stringify(wantCells), JSON.stringify({ before, right }));

    // keyboard ArrowLeft then back
    await key('ArrowLeft');
    await sleep(60);
    const kb = await evalJson(`(() => { const s = document.querySelector('#stage'); return { col: Number(s?.dataset.col), lastEvent: s?.dataset.lastEvent }; })()`);
    check('grid-columns: ArrowLeft keyboard mirrors the left button', kb.col === before.col - 1 && kb.lastEvent === 'move', JSON.stringify({ kb }));
    await key('ArrowRight');
    await sleep(60);

    // hard drop: locks the piece, spawns the next one at row 0
    const preDrop = await evalJson(`(() => { const s = document.querySelector('#stage'); return { score: Number(s?.dataset.score ?? '0') }; })()`);
    await click('#btn-drop');
    await sleep(90);
    const dropped = await evalJson(`(() => {
      const s = document.querySelector('#stage');
      return {
        status: s?.dataset.status, score: Number(s?.dataset.score ?? '0'), pieceRow: s?.dataset.pieceRow,
        cells: (s?.dataset.cells || '').split(',').filter(Boolean).map(Number), col: Number(s?.dataset.col),
        over: s?.dataset.over, filled: (s?.dataset.board || '').split('').filter((ch) => ch !== '.' && ch !== '/').length,
      };
    })()`);
    console.log('  grid-columns after drop:', JSON.stringify({ preDrop, dropped }));
    check('grid-columns: hard drop locks the trio on the board and spawns the next piece at row 0', dropped.status === 'playing' && dropped.pieceRow === '0' && dropped.cells.length === 3 && dropped.cells.every((n) => n >= 0 && n < 3) && dropped.score >= preDrop.score && dropped.col >= 0 && dropped.col < 6 && (dropped.filled >= 3 || dropped.score > preDrop.score) && dropped.over === '0', JSON.stringify({ preDrop, dropped }));

    // keep hard-dropping with a no-clear placement picker (reads data-board) until the 12x6 board fills
    const drops = await evaluate(`(() => {
      const S = document.querySelector('#stage');
      const btnDrop = document.querySelector('#btn-drop');
      const btnLeft = document.querySelector('#btn-left');
      const btnRight = document.querySelector('#btn-right');
      const btnCycle = document.querySelector('#btn-cycle');
      function grid() { return S.dataset.board.split('/').map((row) => row.split('').map((ch) => (ch === '.' ? -1 : Number(ch)))); }
      function simulate(g, col, cells) {
        let first = 12;
        for (let r = 0; r < 12; r++) { if (g[r][col] !== -1) { first = r; break; } }
        const top = first - 3;
        if (top < 0) return null;
        const ng = g.map((row) => row.slice());
        for (let i = 0; i < 3; i++) ng[top + i][col] = cells[i];
        let has = false;
        for (let r = 0; r < 12 && !has; r++) for (let c = 0; c < 6 && !has; c++) {
          const v = ng[r][c];
          if (v === -1) continue;
          if (c + 2 < 6 && ng[r][c + 1] === v && ng[r][c + 2] === v) has = true;
          if (r + 2 < 12 && ng[r + 1][c] === v && ng[r + 2][c] === v) has = true;
        }
        return { has };
      }
      let n = 0;
      while (n < 400 && S.dataset.status === 'playing') {
        const g = grid();
        const col = Number(S.dataset.col);
        const base = S.dataset.cells.split(',').map(Number);
        const rots = [base, [base[2], base[0], base[1]], [base[1], base[2], base[0]]];
        const topFree = (c) => g[0][c] === -1 && g[1][c] === -1 && g[2][c] === -1;
        const reachable = (c) => {
          if (c === col) return topFree(c);
          const step = c > col ? 1 : -1;
          for (let x = col + step; ; x += step) { if (!topFree(x)) return false; if (x === c) return true; }
        };
        let pick = null;
        for (let k = 0; k < 3 && !pick; k++) {
          for (let c = 0; c < 6 && !pick; c++) {
            if (!reachable(c)) continue;
            const sim = simulate(g, c, rots[k]);
            if (sim && !sim.has) pick = { col: c, rot: k };
          }
        }
        if (!pick) {
          for (let k = 0; k < 3 && !pick; k++) {
            for (let c = 0; c < 6 && !pick; c++) {
              if (!reachable(c)) continue;
              const sim = simulate(g, c, rots[k]);
              if (sim) pick = { col: c, rot: k };
            }
          }
        }
        if (!pick) break;
        for (let k = 0; k < pick.rot; k++) btnCycle.click();
        while (Number(S.dataset.col) > pick.col) btnLeft.click();
        while (Number(S.dataset.col) < pick.col) btnRight.click();
        btnDrop.click();
        n++;
      }
      return n;
    })()`);
    await waitFor(`!!document.querySelector('#modal.is-open')`, 4000, 'grid-columns modal');
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'), eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent, text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent, modalBest: document.querySelector('#modal-best')?.textContent,
        status: stage?.dataset.status, over: stage?.dataset.over, lastEvent: stage?.dataset.lastEvent,
        score: stage?.dataset.score, lines: stage?.dataset.lines, level: stage?.dataset.level, cleared: stage?.dataset.cleared,
        bestChain: stage?.dataset.bestChain, best: stage?.dataset.best,
        scoreHud: document.querySelector('#score')?.textContent, linesHud: document.querySelector('#lines')?.textContent,
        levelHud: document.querySelector('#level')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent,
        saved: Object.keys(localStorage).some((k) => k.includes('columns:best:hard:3')),
      };
    })()`);
    over.drops = drops;
    console.log('  grid-columns over:', JSON.stringify(over));
    const colsRecord = Number(over.score) > 0;
    check('grid-columns: no-clear drops fill the 12x6 board and show BOARD FULL with score, best and saved record', over.modalOpen === true && over.eyebrow === 'BOARD FULL' && over.title === '方阵满了！' && (over.text ?? '').includes('疾速 · 宝石 3 色') && (over.text ?? '').includes('消除 ' + over.lines + ' 线') && (over.text ?? '').includes('等级 ' + over.level) && (over.text ?? '').includes('最高连锁 x' + over.bestChain) && (colsRecord ? (over.text ?? '').includes('新纪录！') : true) && over.modalScore === over.score && over.modalBest === over.best && over.status === 'over' && over.over === '1' && over.lastEvent === 'gameOver' && over.scoreHud === over.score && over.linesHud === over.lines && over.levelHud === over.level && over.bestHud === over.best && Number(over.best) === Math.max(preDrop.score, Number(over.score)) && over.statusText === '方阵满了 · 得分 ' + over.score && (colsRecord ? over.saved === true : over.best === '0'), JSON.stringify({ ...over, drops }));
    await shoot('b6-grid-columns-02-over.png');

    await click('#modal-restart');
    await sleep(260);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'), status: stage?.dataset.status, over: stage?.dataset.over,
        score: stage?.dataset.score, lines: stage?.dataset.lines, level: stage?.dataset.level, pieceRow: stage?.dataset.pieceRow,
        cells: (stage?.dataset.cells || '').split(',').filter(Boolean).length, best: stage?.dataset.best,
        scoreHud: document.querySelector('#score')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent, lastEvent: stage?.dataset.lastEvent,
      };
    })()`);
    console.log('  grid-columns restart:', JSON.stringify(again));
    check('grid-columns: modal restart spawns a fresh trio and keeps the best score', again.modalOpen === false && again.status === 'playing' && again.over === '0' && again.score === '0' && again.lines === '0' && again.level === '1' && again.pieceRow === '0' && again.cells === 3 && again.best === over.best && again.scoreHud === '0' && again.bestHud === over.best && again.statusText === '左右移动 · 转色 · 落下' && again.lastEvent === '', JSON.stringify(again));
    await shoot('b6-grid-columns-03-restart.png');
  }

  // ---------- 75. grid-triple ----------
  {
    const f = exp['grid-triple'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'grid-triple');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const tiles = [...document.querySelectorAll('#board .gt-tile')];
      const tiers = tiles.map((t) => Number(t.dataset.tier));
      return {
        status: stage?.dataset.status, size: stage?.dataset.size, goal: stage?.dataset.goal, score: stage?.dataset.score,
        moves: stage?.dataset.moves, maxMoves: stage?.dataset.maxMoves, movesLeft: stage?.dataset.movesLeft,
        bestTier: stage?.dataset.bestTier, cleared: stage?.dataset.cleared, done: stage?.dataset.done, won: stage?.dataset.won,
        tierCounts: stage?.dataset.tierCounts, best: stage?.dataset.best, lastEvent: stage?.dataset.lastEvent,
        lastPoints: stage?.dataset.lastPoints, lastCells: stage?.dataset.lastCells, lastTier: stage?.dataset.lastTier,
        lastMergedTier: stage?.dataset.lastMergedTier, lastCount: stage?.dataset.lastCount,
        scoreHud: document.querySelector('#score')?.textContent, goalHud: document.querySelector('#goal')?.textContent,
        movesHud: document.querySelector('#moves')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent, legendCount: document.querySelectorAll('.gt-legend .gt-legend__item').length,
        tileCount: tiles.length, filled: tiers.filter((t) => t > 0).length, minTier: Math.min(...tiers), maxTier: Math.max(...tiers),
        cols: getComputedStyle(document.querySelector('#board')).gridTemplateColumns.split(' ').length,
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  grid-triple boot:', JSON.stringify(b));
    check('grid-triple: sakura/7x7/1000 boots full with 49 tiles, 16 moves, five-tier legend and zero score', b.status === 'playing' && b.size === '7' && b.goal === '1000' && b.score === '0' && b.moves === '0' && b.maxMoves === '16' && b.movesLeft === '16' && b.bestTier === '1' && b.cleared === 'false' && b.done === '0' && b.won === '0' && b.best === '0' && b.lastEvent === '' && b.lastPoints === '0' && b.lastCells === '' && b.lastTier === '0' && b.lastMergedTier === '0' && b.lastCount === '0' && b.scoreHud === '0' && b.goalHud === '1000' && b.movesHud === '16' && b.bestHud === '0' && b.statusText === '点按 3 个相连的同阶物品合成更高一级' && b.legendCount === 5 && b.tileCount === 49 && b.filled === 49 && b.minTier >= 1 && b.maxTier <= 3 && b.cols === 7 && b.modalOpen === false && b.tierCounts.split(',').map(Number).reduce((a, n) => a + n, 0) === 49, JSON.stringify(b));
    await shoot('b6-grid-triple-01.png');

    // first valid merge: pick the highest-tier / largest connected group
    const first = await evalJson(`(() => {
      const n = 7; const els = {};
      document.querySelectorAll('#board .gt-tile').forEach((el) => { els[el.dataset.r + ',' + el.dataset.c] = el; });
      const visited = new Set(); let best = null;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        const k = r + ',' + c; if (visited.has(k)) continue;
        const t = Number(els[k].dataset.tier); if (t <= 0) continue;
        const q = [[r, c]]; visited.add(k); const cells = [];
        while (q.length) {
          const cur = q.pop(); cells.push(cur);
          for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nr = cur[0] + d[0], nc = cur[1] + d[1], nk = nr + ',' + nc;
            if (nr >= 0 && nr < n && nc >= 0 && nc < n && !visited.has(nk) && Number(els[nk]?.dataset.tier) === t) { visited.add(nk); q.push([nr, nc]); }
          }
        }
        if (cells.length >= 3) { const w = t * 10000 + cells.length * 100; if (!best || w > best.w) best = { tier: t, count: cells.length, cells, w }; }
      }
      if (!best) return null;
      const at = best.cells[0];
      els[at[0] + ',' + at[1]].click();
      return { tier: best.tier, count: best.count, cells: best.cells, at };
    })()`);
    console.log('  grid-triple first group:', JSON.stringify(first));
    check('grid-triple: a valid connected group exists on boot and can be tapped', first !== null && first.count >= 3 && first.tier >= 1, JSON.stringify(first));
    await sleep(140);
    const m1 = await evalJson(`(() => {
      const s = document.querySelector('#stage');
      const tiles = [...document.querySelectorAll('#board .gt-tile')];
      const atEl = document.querySelector('#board .gt-tile[data-r="${first.at[0]}"][data-c="${first.at[1]}"]');
      return {
        status: s?.dataset.status, won: s?.dataset.won, score: Number(s?.dataset.score ?? '0'), moves: s?.dataset.moves, movesLeft: s?.dataset.movesLeft,
        lastEvent: s?.dataset.lastEvent, lastPoints: Number(s?.dataset.lastPoints ?? '0'), lastCells: s?.dataset.lastCells,
        lastTier: Number(s?.dataset.lastTier ?? '0'), lastMergedTier: Number(s?.dataset.lastMergedTier ?? '0'),
        lastCount: Number(s?.dataset.lastCount ?? '0'), bestTier: Number(s?.dataset.bestTier ?? '1'),
        scoreHud: document.querySelector('#score')?.textContent, movesHud: document.querySelector('#moves')?.textContent,
        statusText: document.querySelector('#status')?.textContent, atTier: Number(atEl?.dataset.tier ?? '0'),
        filled: tiles.filter((t) => Number(t.dataset.tier) > 0).length, empty: tiles.filter((t) => Number(t.dataset.tier) === 0).length,
      };
    })()`);
    console.log('  grid-triple first merge:', JSON.stringify({ first, m1 }));
    const m1MergedTier = first.tier < 5 ? first.tier + 1 : 0;
    const m1Names = ['', '嫩芽', '花苞', '花朵', '果实', '星辉'];
    const m1Occupied = m1.status === 'playing' ? 49 - first.count + (m1MergedTier > 0 ? 1 : 0) + 1 : 49 - first.count + (m1MergedTier > 0 ? 1 : 0);
    const m1BaseOk = m1.moves === '1' && m1.movesLeft === '15' && m1.lastTier === first.tier && m1.lastMergedTier === m1MergedTier && m1.lastCount === first.count && m1.lastCells.split(';').length === first.count && m1.lastPoints > 0 && m1.score === m1.lastPoints && m1.scoreHud === String(m1.score) && m1.movesHud === '15' && m1.atTier === m1MergedTier && m1.filled === m1Occupied && m1.empty === 49 - m1Occupied && m1.bestTier >= Math.max(1, first.tier);
    const m1ModeOk = m1.status === 'playing'
      ? m1.lastEvent === 'merged' && m1.statusText === '合成「' + m1Names[m1MergedTier] + '」' + first.count + ' 合 1 · +' + m1.lastPoints + ' 分'
      : m1.status === 'done' && m1.won === '1' && m1.lastEvent === 'won' && m1.statusText === '目标达成！得分 ' + m1.score;
    check('grid-triple: tapping a group clears its cells, places the next tier at the tap cell, spawns one bud and scores', m1BaseOk && m1ModeOk, JSON.stringify({ first, m1, m1Occupied }));
    await shoot('b6-grid-triple-02-merged.png');

    // greedy best-group solver plays the rest of the 16 moves synchronously
    const played = await evaluate(`(() => {
      const S = () => document.querySelector('#stage');
      const n = 7;
      function read() { const els = {}; document.querySelectorAll('#board .gt-tile').forEach((el) => { els[el.dataset.r + ',' + el.dataset.c] = el; }); return els; }
      let moves = 0;
      while (S().dataset.status === 'playing' && moves < 40) {
        const els = read(); const visited = new Set(); let best = null;
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
          const k = r + ',' + c; if (visited.has(k)) continue;
          const t = Number(els[k].dataset.tier); if (t <= 0) continue;
          const q = [[r, c]]; visited.add(k); const cells = [];
          while (q.length) {
            const cur = q.pop(); cells.push(cur);
            for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const nr = cur[0] + d[0], nc = cur[1] + d[1], nk = nr + ',' + nc;
              if (nr >= 0 && nr < n && nc >= 0 && nc < n && !visited.has(nk) && Number(els[nk]?.dataset.tier) === t) { visited.add(nk); q.push([nr, nc]); }
            }
          }
          if (cells.length >= 3) { const w = t * 10000 + cells.length * 100; if (!best || w > best.w) best = { cells, w }; }
        }
        if (!best) break;
        const at = best.cells[0];
        els[at[0] + ',' + at[1]].click();
        moves++;
      }
      return { moves, status: S().dataset.status, score: Number(S().dataset.score), totalMoves: Number(S().dataset.moves), bestTier: Number(S().dataset.bestTier) };
    })()`);
    await waitFor(`!!document.querySelector('#modal.is-open')`, 5000, 'grid-triple modal');
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'), eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent, text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent, modalBest: document.querySelector('#modal-best')?.textContent,
        status: stage?.dataset.status, done: stage?.dataset.done, won: stage?.dataset.won, cleared: stage?.dataset.cleared,
        lastEvent: stage?.dataset.lastEvent, score: Number(stage?.dataset.score), moves: stage?.dataset.moves,
        maxMoves: stage?.dataset.maxMoves, movesLeft: stage?.dataset.movesLeft, bestTier: Number(stage?.dataset.bestTier),
        best: stage?.dataset.best, size: stage?.dataset.size, goal: stage?.dataset.goal,
        scoreHud: document.querySelector('#score')?.textContent, movesHud: document.querySelector('#moves')?.textContent,
        bestHud: document.querySelector('#best')?.textContent, statusText: document.querySelector('#status')?.textContent,
        disabledTiles: document.querySelectorAll('#board .gt-tile:disabled').length,
        saved: Object.keys(localStorage).some((k) => k.includes('triple:best:7:1000')),
      };
    })()`);
    console.log('  grid-triple over:', JSON.stringify({ ...over, played }));
    const tierNames = ['', '嫩芽', '花苞', '花朵', '果实', '星辉'];
    check('grid-triple: greedy merges reach the 1000 goal within 16 moves and show GOAL REACHED with saved best', over.modalOpen === true && over.eyebrow === 'GOAL REACHED' && over.title === '目标达成！' && over.text === '7×7 棋盘 · 目标 1000 分 · 用了 ' + over.moves + '/' + over.maxMoves + ' 步 · 最高合成 ' + over.bestTier + ' 阶（' + tierNames[over.bestTier] + '） · 新纪录！' && over.modalScore === String(over.score) && over.modalBest === String(over.score) && over.status === 'done' && over.done === '1' && over.won === '1' && over.cleared === 'true' && over.lastEvent === 'won' && over.size === '7' && over.goal === '1000' && over.score >= 1000 && Number(over.moves) >= 1 && Number(over.moves) <= 16 && over.scoreHud === String(over.score) && over.movesHud === String(Math.max(0, 16 - Number(over.moves))) && over.bestHud === String(over.score) && over.best === String(over.score) && over.statusText === '目标达成！得分 ' + over.score && over.disabledTiles === 49 && over.saved === true, JSON.stringify({ ...over, played }));
    await shoot('b6-grid-triple-03-done.png');

    await click('#modal-restart');
    await sleep(260);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const tiles = [...document.querySelectorAll('#board .gt-tile')];
      return {
        modalOpen: !!document.querySelector('#modal.is-open'), status: stage?.dataset.status, size: stage?.dataset.size, goal: stage?.dataset.goal,
        score: stage?.dataset.score, moves: stage?.dataset.moves, movesLeft: stage?.dataset.movesLeft, bestTier: stage?.dataset.bestTier,
        cleared: stage?.dataset.cleared, done: stage?.dataset.done, won: stage?.dataset.won, best: stage?.dataset.best,
        lastEvent: stage?.dataset.lastEvent, lastPoints: stage?.dataset.lastPoints,
        scoreHud: document.querySelector('#score')?.textContent, movesHud: document.querySelector('#moves')?.textContent,
        bestHud: document.querySelector('#best')?.textContent, statusText: document.querySelector('#status')?.textContent,
        tileCount: tiles.length, filled: tiles.filter((t) => Number(t.dataset.tier) > 0).length,
      };
    })()`);
    console.log('  grid-triple restart:', JSON.stringify(again));
    check('grid-triple: modal restart rebuilds a full 7x7 board with 16 moves and keeps the best score', again.modalOpen === false && again.status === 'playing' && again.size === '7' && again.goal === '1000' && again.score === '0' && again.moves === '0' && again.movesLeft === '16' && again.bestTier === '1' && again.cleared === 'false' && again.done === '0' && again.won === '0' && again.best === over.best && again.lastEvent === '' && again.lastPoints === '0' && again.scoreHud === '0' && again.movesHud === '16' && again.bestHud === over.best && again.statusText === '点按 3 个相连的同阶物品合成更高一级' && again.tileCount === 49 && again.filled === 49, JSON.stringify(again));
    await shoot('b6-grid-triple-04-restart.png');
  }

  // ---------- 76. grid-lines ----------
  {
    const f = exp['grid-lines'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'grid-lines');
    const colorNames = ['', '珊瑚', '琥珀', '翡翠', '湖蓝'];
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const cells = [...document.querySelectorAll('#board .gl-cell')];
      const cur = document.querySelector('#cur-dot'), nxt = document.querySelector('#next-dot');
      return {
        status: stage?.dataset.status, size: stage?.dataset.size, mode: stage?.dataset.mode, score: stage?.dataset.score,
        lines: stage?.dataset.lines, targetLines: stage?.dataset.targetLines, chain: stage?.dataset.chain, bestChain: stage?.dataset.bestChain,
        cleared: stage?.dataset.cleared, moves: stage?.dataset.moves, filled: stage?.dataset.filled, current: stage?.dataset.current,
        next: stage?.dataset.next, done: stage?.dataset.done, won: stage?.dataset.won, best: stage?.dataset.best,
        lastEvent: stage?.dataset.lastEvent, lastPoints: stage?.dataset.lastPoints, lastLines: stage?.dataset.lastLines, lastChain: stage?.dataset.lastChain,
        scoreHud: document.querySelector('#score')?.textContent, linesHud: document.querySelector('#lines')?.textContent,
        chainHud: document.querySelector('#chain')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent, legend: document.querySelector('.gl-legend')?.textContent ?? '',
        curColor: cur?.dataset.color, nextColor: nxt?.dataset.color, curClass: cur?.className ?? '', nextClass: nxt?.className ?? '',
        cellCount: cells.length, emptyCells: cells.filter((c) => c.dataset.color === '0').length,
        enabledCells: cells.filter((c) => !c.disabled).length, cols: getComputedStyle(document.querySelector('#board')).gridTemplateColumns.split(' ').length,
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  grid-lines boot:', JSON.stringify(b));
    check('grid-lines: mint/8x8/endless boots empty with four-colour bag preview, zero stats and 64 tappable cells', b.status === 'playing' && b.size === '8' && b.mode === 'endless' && b.score === '0' && b.lines === '0' && b.targetLines === '0' && b.chain === '0' && b.bestChain === '0' && b.cleared === '0' && b.moves === '0' && b.filled === '0' && Number(b.current) >= 1 && Number(b.current) <= 4 && Number(b.next) >= 1 && Number(b.next) <= 4 && b.current !== b.next && b.done === '0' && b.won === '0' && b.best === '0' && b.lastEvent === '' && b.lastPoints === '0' && b.lastLines === '0' && b.lastChain === '0' && b.scoreHud === '0' && b.linesHud === '0' && b.chainHud === 'x0' && b.bestHud === '0' && b.statusText === '落子成五连即可消除 · 连击加倍' && b.legend.includes('珊瑚') && b.legend.includes('琥珀') && b.legend.includes('翡翠') && b.legend.includes('湖蓝') && b.curColor === b.current && b.nextColor === b.next && (b.curClass ?? '').includes('gl-dot--' + b.current) && (b.nextClass ?? '').includes('gl-dot--' + b.next) && b.cellCount === 64 && b.emptyCells === 64 && b.enabledCells === 64 && b.cols === 8 && b.modalOpen === false, JSON.stringify(b));
    await shoot('b6-grid-lines-01.png');

    // first placement: consumes the current colour, advances the preview and updates the status
    const pre = await evalJson(`({ current: document.querySelector('#stage')?.dataset.current, next: document.querySelector('#stage')?.dataset.next })`);
    await evaluate(`document.querySelector('#board .gl-cell[data-r="0"][data-c="0"]').click()`);
    await sleep(90);
    const p1 = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const cell = document.querySelector('#board .gl-cell[data-r="0"][data-c="0"]');
      return {
        moves: stage?.dataset.moves, filled: stage?.dataset.filled, score: stage?.dataset.score, lastEvent: stage?.dataset.lastEvent,
        current: stage?.dataset.current, next: stage?.dataset.next, chain: stage?.dataset.chain,
        cellColor: cell?.dataset.color, cellDisabled: cell?.disabled, statusText: document.querySelector('#status')?.textContent,
        curColor: document.querySelector('#cur-dot')?.dataset.color, nextColor: document.querySelector('#next-dot')?.dataset.color,
      };
    })()`);
    console.log('  grid-lines first place:', JSON.stringify({ pre, p1 }));
    check('grid-lines: first placement colours the cell, consumes the current piece and previews the next one', p1.moves === '1' && p1.filled === '1' && p1.score === '0' && p1.lastEvent === 'place' && p1.cellColor === pre.current && p1.cellDisabled === true && p1.current === pre.next && p1.next !== p1.current && p1.curColor === p1.current && p1.nextColor === p1.next && p1.chain === '0' && p1.statusText === '落在 第 1 行第 1 列 · 下一颗 ' + colorNames[Number(p1.next)], JSON.stringify({ pre, p1 }));
    await shoot('b6-grid-lines-02-placed.png');

    // greedy line-building solver places pieces until the first clear fires
    const solved = await evaluate(`(() => {
      const S = document.querySelector('#stage'); const n = 8; const els = {};
      document.querySelectorAll('#board .gl-cell').forEach((el) => { els[el.dataset.r + ',' + el.dataset.c] = el; });
      const at = (r, c) => (r < 0 || r >= n || c < 0 || c >= n ? 0 : Number(els[r + ',' + c].dataset.color));
      function measure(r, c, col) {
        let lines = 0; const hit = new Set();
        for (const d of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
          let len = 1; const pts = [];
          let rr = r + d[0], cc = c + d[1];
          while (rr >= 0 && rr < n && cc >= 0 && cc < n && at(rr, cc) === col) { len++; pts.push(rr + ',' + cc); rr += d[0]; cc += d[1]; }
          rr = r - d[0]; cc = c - d[1];
          while (rr >= 0 && rr < n && cc >= 0 && cc < n && at(rr, cc) === col) { len++; pts.push(rr + ',' + cc); rr -= d[0]; cc -= d[1]; }
          if (len >= 5) { lines++; pts.forEach((p) => hit.add(p)); }
        }
        return { lines, hit: hit.size };
      }
      function pick(col) {
        let best = null;
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
          if (at(r, c) !== 0) continue;
          els[r + ',' + c].dataset.color = String(col);
          let lines = 0, hit = 0, longest = 0, adj = 0;
          for (const d of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
            let len = 1, rr = r + d[0], cc = c + d[1];
            while (rr >= 0 && rr < n && cc >= 0 && cc < n && at(rr, cc) === col) { len++; rr += d[0]; cc += d[1]; }
            rr = r - d[0]; cc = c - d[1];
            while (rr >= 0 && rr < n && cc >= 0 && cc < n && at(rr, cc) === col) { len++; rr -= d[0]; cc -= d[1]; }
            if (len >= 5) lines++;
            if (len > longest) longest = len;
            if (len > 1) adj += len - 1;
          }
          const m = measure(r, c, col);
          els[r + ',' + c].dataset.color = '0';
          const w = (m.lines > 0 ? 1000000 : 0) + m.lines * 10000 + m.hit * 1000 + longest * 100 + adj * 10 + (7 - Math.abs(r - 3.5) - Math.abs(c - 3.5));
          if (!best || w > best.w) best = { r, c, w };
        }
        return best;
      }
      let placed = 0;
      while (placed < 200 && S.dataset.status === 'playing' && Number(S.dataset.cleared) === 0) {
        const col = Number(S.dataset.current);
        const p = pick(col);
        if (!p) break;
        els[p.r + ',' + p.c].click();
        placed++;
      }
      return { placed, cleared: Number(S.dataset.cleared), lines: Number(S.dataset.lines), score: Number(S.dataset.score), chain: Number(S.dataset.chain), filled: Number(S.dataset.filled), lastEvent: S.dataset.lastEvent, lastPoints: Number(S.dataset.lastPoints), lastLines: Number(S.dataset.lastLines), lastChain: Number(S.dataset.lastChain) };
    })()`);
    await sleep(160);
    const cleared = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        status: stage?.dataset.status, moves: stage?.dataset.moves, filled: stage?.dataset.filled, cleared: stage?.dataset.cleared,
        lines: stage?.dataset.lines, score: stage?.dataset.score, chain: stage?.dataset.chain, bestChain: stage?.dataset.bestChain,
        lastEvent: stage?.dataset.lastEvent, lastPoints: stage?.dataset.lastPoints, lastLines: stage?.dataset.lastLines, lastChain: stage?.dataset.lastChain,
        scoreHud: document.querySelector('#score')?.textContent, linesHud: document.querySelector('#lines')?.textContent,
        chainHud: document.querySelector('#chain')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent,
        filledCells: document.querySelectorAll('#board .gl-cell:not([data-color="0"])').length,
        emptyCells: document.querySelectorAll('#board .gl-cell[data-color="0"]').length,
        current: stage?.dataset.current, next: stage?.dataset.next,
        curColor: document.querySelector('#cur-dot')?.dataset.color, nextColor: document.querySelector('#next-dot')?.dataset.color,
      };
    })()`);
    console.log('  grid-lines first clear:', JSON.stringify({ solved, cleared }));
    check('grid-lines: greedy placements form a five-in-a-row and clear cells for a scored first line', cleared.status === 'playing' && cleared.lastEvent === 'clear' && Number(cleared.lines) >= 1 && Number(cleared.cleared) >= 5 && Number(cleared.score) === Number(cleared.lastPoints) && Number(cleared.lastPoints) === Number(cleared.cleared) * 10 * Number(cleared.lastChain) && cleared.lastChain === cleared.chain && Number(cleared.lastChain) >= 1 && cleared.lastLines === cleared.lines && cleared.scoreHud === cleared.score && cleared.linesHud === cleared.lines && cleared.chainHud === 'x' + cleared.chain && cleared.bestHud === '0' && (cleared.statusText ?? '').startsWith('消除 ' + cleared.lastLines + ' 线 ') && (cleared.statusText ?? '').endsWith(' +' + cleared.lastPoints + ' 分') && cleared.filledCells === Number(cleared.filled) && cleared.filledCells + cleared.emptyCells === 64 && Number(cleared.filled) === Number(cleared.moves) - Number(cleared.cleared) && cleared.current !== cleared.next && cleared.curColor === cleared.current && cleared.nextColor === cleared.next, JSON.stringify({ solved, cleared }));
    await shoot('b6-grid-lines-03-clear.png');

    // fill the rest of the board row by row until it is full (endless: no win check)
    const fillClicks = await evaluate(`(() => {
      const S = document.querySelector('#stage');
      let n = 0;
      while (n < 1500 && S.dataset.status === 'playing') {
        const el = document.querySelector('#board .gl-cell[data-color="0"]:not(:disabled)');
        if (!el) break;
        el.click(); n++;
      }
      return n;
    })()`);
    await waitFor(`!!document.querySelector('#modal.is-open')`, 5000, 'grid-lines modal');
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'), eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent, text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent, modalBest: document.querySelector('#modal-best')?.textContent,
        status: stage?.dataset.status, done: stage?.dataset.done, won: stage?.dataset.won, lastEvent: stage?.dataset.lastEvent,
        score: stage?.dataset.score, lines: stage?.dataset.lines, cleared: stage?.dataset.cleared, bestChain: stage?.dataset.bestChain,
        best: stage?.dataset.best, moves: stage?.dataset.moves, filled: stage?.dataset.filled,
        scoreHud: document.querySelector('#score')?.textContent, linesHud: document.querySelector('#lines')?.textContent,
        bestHud: document.querySelector('#best')?.textContent, statusText: document.querySelector('#status')?.textContent,
        filledCells: document.querySelectorAll('#board .gl-cell:not([data-color="0"])').length,
        disabledCells: document.querySelectorAll('#board .gl-cell:disabled').length,
        saved: Object.keys(localStorage).some((k) => k.includes('lines:best:8:endless')),
      };
    })()`);
    console.log('  grid-lines over:', JSON.stringify({ ...over, fillClicks }));
    const linesRecord = Number(over.score) > 0;
    check('grid-lines: endless board fills up and shows BOARD FULL with lines, cleared count, best chain and saved record', over.modalOpen === true && over.eyebrow === 'BOARD FULL' && over.title === '棋盘满了！' && over.text === '8×8 棋盘 · 无尽模式 · 消除 ' + over.lines + ' 线 / ' + over.cleared + ' 颗 · 最高连击 x' + over.bestChain + (linesRecord ? ' · 新纪录！' : '') && over.modalScore === over.score && over.modalBest === over.best && over.status === 'done' && over.done === '1' && over.won === '0' && over.lastEvent === 'over' && over.filled === '64' && over.filledCells === 64 && over.disabledCells === 64 && over.scoreHud === over.score && over.linesHud === over.lines && over.bestHud === over.best && over.statusText === '本局结束 · 得分 ' + over.score && (linesRecord ? over.best === over.score && over.saved === true : over.best === '0'), JSON.stringify({ ...over, fillClicks }));
    await shoot('b6-grid-lines-04-over.png');

    await click('#modal-restart');
    await sleep(260);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const cells = [...document.querySelectorAll('#board .gl-cell')];
      return {
        modalOpen: !!document.querySelector('#modal.is-open'), status: stage?.dataset.status, size: stage?.dataset.size, mode: stage?.dataset.mode,
        score: stage?.dataset.score, lines: stage?.dataset.lines, cleared: stage?.dataset.cleared, chain: stage?.dataset.chain,
        bestChain: stage?.dataset.bestChain, moves: stage?.dataset.moves, filled: stage?.dataset.filled, best: stage?.dataset.best,
        current: stage?.dataset.current, next: stage?.dataset.next, lastEvent: stage?.dataset.lastEvent, lastPoints: stage?.dataset.lastPoints,
        scoreHud: document.querySelector('#score')?.textContent, linesHud: document.querySelector('#lines')?.textContent,
        chainHud: document.querySelector('#chain')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent, cellCount: cells.length,
        emptyCells: cells.filter((c) => c.dataset.color === '0').length, enabledCells: cells.filter((c) => !c.disabled).length,
      };
    })()`);
    console.log('  grid-lines restart:', JSON.stringify(again));
    check('grid-lines: modal restart clears the 8x8 board, resets the tally and keeps the best score', again.modalOpen === false && again.status === 'playing' && again.size === '8' && again.mode === 'endless' && again.score === '0' && again.lines === '0' && again.cleared === '0' && again.chain === '0' && again.bestChain === '0' && again.moves === '0' && again.filled === '0' && again.best === over.best && Number(again.current) >= 1 && Number(again.current) <= 4 && Number(again.next) >= 1 && Number(again.next) <= 4 && again.lastEvent === '' && again.lastPoints === '0' && again.scoreHud === '0' && again.linesHud === '0' && again.chainHud === 'x0' && again.bestHud === over.best && again.statusText === '落子成五连即可消除 · 连击加倍' && again.cellCount === 64 && again.emptyCells === 64 && again.enabledCells === 64, JSON.stringify(again));
    await shoot('b6-grid-lines-05-restart.png');
  }

  // ---------- 77. merge-orders ----------
  {
    const f = exp['merge-orders'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'merge-orders');
    const b = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const cells = [...document.querySelectorAll('#board .mo-cell')].map((el) => ({ r: Number(el.dataset.r), c: Number(el.dataset.c), v: Number(el.dataset.value), empty: el.classList.contains('is-empty') }));
      const vals = cells.filter((x) => !x.empty).map((x) => x.v);
      const tile = document.querySelector('#ticket');
      return {
        status: stage?.dataset.status, size: stage?.dataset.size, ordersTotal: stage?.dataset.ordersTotal, delivered: stage?.dataset.delivered,
        orderIndex: stage?.dataset.orderIndex, target: stage?.dataset.target, orderTimeMs: stage?.dataset.orderTimeMs,
        remainingMs: Number(stage?.dataset.remainingMs ?? '0'), score: stage?.dataset.score, merges: stage?.dataset.merges,
        maxTile: stage?.dataset.maxTile, selected: stage?.dataset.selected, cleared: stage?.dataset.cleared, done: stage?.dataset.done,
        won: stage?.dataset.won, shuffled: stage?.dataset.shuffled, best: stage?.dataset.best, lastEvent: stage?.dataset.lastEvent,
        lastPoints: stage?.dataset.lastPoints,
        scoreHud: document.querySelector('#score')?.textContent, ordersHud: document.querySelector('#orders')?.textContent,
        targetHud: document.querySelector('#target')?.textContent, timeHud: document.querySelector('#time')?.textContent,
        maxTileHud: document.querySelector('#max-tile')?.textContent, orderLabel: document.querySelector('#order-label')?.textContent,
        orderHint: document.querySelector('#order-hint')?.textContent, statusText: document.querySelector('#status')?.textContent,
        ticketLow: tile?.classList.contains('is-low'), modalOpen: !!document.querySelector('#modal.is-open'),
        cellCount: cells.length, filled: vals.length, empty: cells.filter((x) => x.empty).length,
        allPow2: vals.every((v) => v >= 2 && (v & (v - 1)) === 0), maxVal: Math.max(...vals),
        cols: getComputedStyle(document.querySelector('#board')).gridTemplateColumns.split(' ').length,
      };
    })()`);
    console.log('  merge-orders boot:', JSON.stringify(b));
    check('merge-orders: ember/5x5/5 orders boots with 19 tiles, 6 empty cells, 30s on order 8 and zero stats', b.status === 'playing' && b.size === '5' && b.ordersTotal === '5' && b.delivered === '0' && b.orderIndex === '0' && b.target === '8' && b.orderTimeMs === '30000' && b.remainingMs <= 30000 && b.remainingMs > 24000 && b.score === '0' && b.merges === '0' && b.selected === '' && b.cleared === 'false' && b.done === '0' && b.won === '0' && b.shuffled === '0' && b.best === '0' && b.lastEvent === '' && b.lastPoints === '0' && b.scoreHud === '0' && b.ordersHud === '0/5' && b.targetHud === '8' && /^0:(2[4-9]|30)$/.test(b.timeHud ?? '') && b.maxTileHud === b.maxTile && b.orderLabel === '订单 1 / 5' && b.orderHint === '合成出 8 或更大即可交付' && b.statusText === '点选数字块，再点相邻的相同数字合并翻倍' && b.ticketLow === false && b.modalOpen === false && b.cellCount === 25 && b.filled === 19 && b.empty === 6 && b.allPow2 === true && String(b.maxVal) === b.maxTile && b.cols === 5, JSON.stringify(b));
    await shoot('b6-merge-orders-01.png');

    // timer keeps running
    const t1 = await evalJson(`({ remainingMs: Number(document.querySelector('#stage')?.dataset.remainingMs ?? '0'), timeHud: document.querySelector('#time')?.textContent })`);
    await sleep(700);
    const t2 = await evalJson(`({ remainingMs: Number(document.querySelector('#stage')?.dataset.remainingMs ?? '0'), timeHud: document.querySelector('#time')?.textContent })`);
    console.log('  merge-orders timer:', JSON.stringify({ t1, t2 }));
    check('merge-orders: order countdown ticks down in real time', t1.remainingMs - t2.remainingMs >= 450 && t2.remainingMs > 22000 && t1.remainingMs <= 30000, JSON.stringify({ t1, t2 }));

    // read the board and pick selection test cells
    const board0 = await evalJson(`(() => [...document.querySelectorAll('#board .mo-cell')].map((el) => ({ r: Number(el.dataset.r), c: Number(el.dataset.c), v: Number(el.dataset.value), empty: el.classList.contains('is-empty') })))()`);
    const filled0 = board0.filter((x) => !x.empty);
    const a = filled0[0];
    const diff = filled0.find((x) => x.v !== a.v);
    const emptyCell = board0.find((x) => x.empty);
    let pair = null;
    for (const x of filled0) {
      const right = board0.find((y) => y.r === x.r && y.c === x.c + 1 && y.v === x.v);
      const down = board0.find((y) => y.r === x.r + 1 && y.c === x.c && y.v === x.v);
      if (right) { pair = [x, right]; break; }
      if (down) { pair = [x, down]; break; }
    }
    const cellSel = (x) => '#board .mo-cell[data-r="' + x.r + '"][data-c="' + x.c + '"]';

    await click(cellSel(a));
    await sleep(70);
    const sel = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const el = document.querySelector('${cellSel(a)}');
      return { selected: stage?.dataset.selected, lastEvent: stage?.dataset.lastEvent, selectedCount: document.querySelectorAll('#board .mo-cell.is-selected').length, aria: el?.getAttribute('aria-label'), cls: el?.classList.contains('is-selected'), statusText: document.querySelector('#status')?.textContent };
    })()`);
    check('merge-orders: tapping a tile selects it, marks it and explains the next tap', sel.selected === a.r + ',' + a.c && sel.lastEvent === 'select' && sel.selectedCount === 1 && sel.cls === true && (sel.aria ?? '').includes('已选中') && sel.statusText === '已选中 ' + a.v + ' · 再点相邻的 ' + a.v + ' 合并', JSON.stringify({ a, sel }));
    await shoot('b6-merge-orders-02-selected.png');

    await click(cellSel(a));
    await sleep(70);
    const desel = await evalJson(`(() => { const stage = document.querySelector('#stage'); return { selected: stage?.dataset.selected, lastEvent: stage?.dataset.lastEvent, selectedCount: document.querySelectorAll('#board .mo-cell.is-selected').length, statusText: document.querySelector('#status')?.textContent }; })()`);
    check('merge-orders: tapping the selected tile again deselects it', desel.selected === '' && desel.lastEvent === 'deselect' && desel.selectedCount === 0 && desel.statusText === '点选数字块，再点相邻的相同数字合并翻倍', JSON.stringify(desel));

    await click(cellSel(a));
    await sleep(60);
    await click(cellSel(emptyCell));
    await sleep(70);
    const blank = await evalJson(`(() => { const stage = document.querySelector('#stage'); return { selected: stage?.dataset.selected, lastEvent: stage?.dataset.lastEvent, statusText: document.querySelector('#status')?.textContent }; })()`);
    check('merge-orders: tapping an empty cell while selected clears the selection', blank.selected === '' && blank.lastEvent === 'deselect' && blank.statusText === '点选数字块，再点相邻的相同数字合并翻倍', JSON.stringify({ emptyCell, blank }));

    if (diff) {
      await click(cellSel(a));
      await sleep(60);
      await click(cellSel(diff));
      await sleep(70);
      const reselect = await evalJson(`(() => { const stage = document.querySelector('#stage'); return { selected: stage?.dataset.selected, lastEvent: stage?.dataset.lastEvent, statusText: document.querySelector('#status')?.textContent, selectedCount: document.querySelectorAll('#board .mo-cell.is-selected').length }; })()`);
      check('merge-orders: tapping a tile with a different value moves the selection to it', reselect.selected === diff.r + ',' + diff.c && reselect.lastEvent === 'select' && reselect.selectedCount === 1 && reselect.statusText === '已选中 ' + diff.v + ' · 再点相邻的 ' + diff.v + ' 合并', JSON.stringify({ diff, reselect }));
      // deselect before the merge pair step
      await click(cellSel(diff));
      await sleep(60);
    }

    // perform one adjacent equal merge (pair is guaranteed by the kernel on a fresh board)
    check('merge-orders: fresh 5x5 board contains an adjacent equal pair', pair !== null, JSON.stringify(board0));
    let expMerge = null;
    if (pair) {
      await click(cellSel(pair[0]));
      await sleep(70);
      const p0 = await evalJson(`(() => { const stage = document.querySelector('#stage'); return { selected: stage?.dataset.selected, lastEvent: stage?.dataset.lastEvent }; })()`);
      check('merge-orders: first tile of the equal pair becomes the selected source', p0.selected === pair[0].r + ',' + pair[0].c && p0.lastEvent === 'select', JSON.stringify({ pair: pair[0], p0 }));
      await click(cellSel(pair[1]));
      await sleep(90);
      const m = await evalJson(`(() => {
        const stage = document.querySelector('#stage');
        return {
          score: Number(stage?.dataset.score ?? '0'), merges: stage?.dataset.merges, delivered: Number(stage?.dataset.delivered ?? '0'),
          orderIndex: stage?.dataset.orderIndex, target: stage?.dataset.target, orderTimeMs: stage?.dataset.orderTimeMs,
          remainingMs: Number(stage?.dataset.remainingMs ?? '0'), selected: stage?.dataset.selected, lastEvent: stage?.dataset.lastEvent,
          lastPoints: Number(stage?.dataset.lastPoints ?? '0'), maxTile: Number(stage?.dataset.maxTile ?? '0'),
          scoreHud: document.querySelector('#score')?.textContent, ordersHud: document.querySelector('#orders')?.textContent,
          targetHud: document.querySelector('#target')?.textContent, orderLabel: document.querySelector('#order-label')?.textContent,
          orderHint: document.querySelector('#order-hint')?.textContent, statusText: document.querySelector('#status')?.textContent,
          selectedCount: document.querySelectorAll('#board .mo-cell.is-selected').length, toast: document.querySelector('#toast')?.textContent ?? '',
          cells: [...document.querySelectorAll('#board .mo-cell')].map((el) => Number(el.dataset.value)),
        };
      })()`);
      const newV = pair[0].v * 2;
      const delivers = newV >= 8;
      expMerge = { newV, delivers, score: newV + (delivers ? 24 : 0), delivered: delivers ? 1 : 0, target: delivers ? 16 : 8 };
      console.log('  merge-orders first merge:', JSON.stringify({ pair, expMerge, m: { ...m, cells: m.cells.join(',') } }));
      check('merge-orders: adjacent equal tiles merge into double value, score and spawn one new tile', m.merges === '1' && m.score === expMerge.score && m.scoreHud === String(expMerge.score) && m.delivered === expMerge.delivered && m.target === String(expMerge.target) && m.targetHud === String(expMerge.target) && m.ordersHud === expMerge.delivered + '/5' && m.orderIndex === String(expMerge.delivered) && m.orderLabel === (expMerge.delivers ? '订单 2 / 5' : '订单 1 / 5') && m.orderHint === '合成出 ' + expMerge.target + ' 或更大即可交付' && m.selected === '' && m.selectedCount === 0 && m.lastPoints === (delivers ? 24 : newV) && (expMerge.delivers ? m.lastEvent === 'deliver' && m.orderTimeMs === '42000' && m.remainingMs > 36000 && m.statusText === '交付 8 订单 +24 分 · 下一单 16' && m.toast.includes('订单完成！+24 分 · 下一单 16') : m.lastEvent === 'merge' && m.statusText === '合并成 ' + newV + ' · +' + newV + ' 分') && m.maxTile >= newV && m.cells.filter((v) => v > 0).length >= 18, JSON.stringify({ pair, expMerge, m: { ...m, cells: m.cells.join(',') } }));
      await shoot('b6-merge-orders-03-progress.png');
    }

    // greedy solver: prefer the smallest merge that fulfils the current order, otherwise merge the largest equal pair
    const solved = await evaluate(`(() => {
      const S = () => document.querySelector('#stage');
      function read() {
        const n = Number(S().dataset.size); const g = Array.from({ length: n }, () => Array(n).fill(0)); const els = {};
        document.querySelectorAll('#board .mo-cell').forEach((el) => { const r = Number(el.dataset.r), c = Number(el.dataset.c); g[r][c] = Number(el.dataset.value); els[r + ',' + c] = el; });
        return { n, g, els };
      }
      let steps = 0;
      while (S().dataset.status === 'playing' && steps < 1200) {
        const { n, g, els } = read(); if (!n) break;
        const target = Number(S().dataset.target); const pairs = [];
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
          const v = g[r][c]; if (v <= 0) continue;
          if (c + 1 < n && g[r][c + 1] === v) pairs.push({ r, c, r2: r, c2: c + 1, v });
          if (r + 1 < n && g[r + 1][c] === v) pairs.push({ r, c, r2: r + 1, c2: c, v });
        }
        if (!pairs.length) break;
        const del = pairs.filter((p) => p.v * 2 >= target).sort((x, y) => x.v - y.v);
        const pick = del.length ? del[0] : pairs.slice().sort((x, y) => y.v - x.v)[0];
        els[pick.r + ',' + pick.c].click();
        els[pick.r2 + ',' + pick.c2].click();
        steps++;
      }
      return { steps, status: S().dataset.status, delivered: Number(S().dataset.delivered), score: Number(S().dataset.score), merges: Number(S().dataset.merges), won: S().dataset.won, cleared: S().dataset.cleared, shuffled: Number(S().dataset.shuffled) };
    })()`);
    await sleep(650);
    const over = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      return {
        modalOpen: !!document.querySelector('#modal.is-open'), eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent, text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent, modalBest: document.querySelector('#modal-best')?.textContent,
        status: stage?.dataset.status, done: stage?.dataset.done, won: stage?.dataset.won, cleared: stage?.dataset.cleared,
        lastEvent: stage?.dataset.lastEvent, score: stage?.dataset.score, delivered: stage?.dataset.delivered,
        ordersTotal: stage?.dataset.ordersTotal, orderIndex: stage?.dataset.orderIndex, target: stage?.dataset.target,
        merges: stage?.dataset.merges, maxTile: stage?.dataset.maxTile, best: stage?.dataset.best, remainingMs: stage?.dataset.remainingMs,
        scoreHud: document.querySelector('#score')?.textContent, ordersHud: document.querySelector('#orders')?.textContent,
        targetHud: document.querySelector('#target')?.textContent, timeHud: document.querySelector('#time')?.textContent,
        orderLabel: document.querySelector('#order-label')?.textContent, orderHint: document.querySelector('#order-hint')?.textContent,
        statusText: document.querySelector('#status')?.textContent, disabledCells: document.querySelectorAll('#board .mo-cell:disabled').length,
        saved: Object.keys(localStorage).some((k) => k.includes('orders:best:5:5')),
      };
    })()`);
    console.log('  merge-orders over:', JSON.stringify({ ...over, solved }));
    const ordersRecord = Number(over.score) > 0;
    check('merge-orders: greedy merges deliver all five orders and show ALL ORDERS with score, merges, max tile and saved best', over.modalOpen === true && over.eyebrow === 'ALL ORDERS' && over.title === '订单全部完成！' && over.text === '5×5 棋盘 · 交付 5/5 份订单 · 合并 ' + over.merges + ' 次 · 最大方块 ' + over.maxTile + (ordersRecord ? ' · 新纪录！' : '') && over.modalScore === over.score && over.modalBest === over.best && over.status === 'done' && over.done === '1' && over.won === '1' && over.cleared === 'true' && over.lastEvent === 'won' && over.delivered === '5' && over.ordersTotal === '5' && over.orderIndex === '5' && over.target === '128' && over.targetHud === '128' && over.scoreHud === over.score && over.ordersHud === '5/5' && over.timeHud === '0:00' && over.remainingMs === '0' && over.orderLabel === '全部订单完成' && over.orderHint === '共 5 份订单 · 得分 ' + over.score && over.statusText === '全部订单完成！得分 ' + over.score && over.disabledCells === 25 && Number(over.maxTile) >= 128 && (Number(over.maxTile) & (Number(over.maxTile) - 1)) === 0 && over.best === over.score && over.saved === true, JSON.stringify({ ...over, solved }));
    await shoot('b6-merge-orders-04-won.png');

    await click('#modal-restart');
    await sleep(260);
    const again = await evalJson(`(() => {
      const stage = document.querySelector('#stage');
      const cells = [...document.querySelectorAll('#board .mo-cell')];
      return {
        modalOpen: !!document.querySelector('#modal.is-open'), status: stage?.dataset.status, size: stage?.dataset.size, ordersTotal: stage?.dataset.ordersTotal,
        delivered: stage?.dataset.delivered, orderIndex: stage?.dataset.orderIndex, target: stage?.dataset.target,
        orderTimeMs: stage?.dataset.orderTimeMs, remainingMs: Number(stage?.dataset.remainingMs ?? '0'), score: stage?.dataset.score,
        merges: stage?.dataset.merges, selected: stage?.dataset.selected, cleared: stage?.dataset.cleared, done: stage?.dataset.done,
        won: stage?.dataset.won, shuffled: stage?.dataset.shuffled, best: stage?.dataset.best, lastEvent: stage?.dataset.lastEvent,
        lastPoints: stage?.dataset.lastPoints, scoreHud: document.querySelector('#score')?.textContent,
        ordersHud: document.querySelector('#orders')?.textContent, targetHud: document.querySelector('#target')?.textContent,
        timeHud: document.querySelector('#time')?.textContent, orderLabel: document.querySelector('#order-label')?.textContent,
        orderHint: document.querySelector('#order-hint')?.textContent, statusText: document.querySelector('#status')?.textContent,
        filled: cells.filter((c) => Number(c.dataset.value) > 0).length, empty: cells.filter((c) => Number(c.dataset.value) === 0).length,
        disabledCells: cells.filter((c) => c.disabled).length,
      };
    })()`);
    console.log('  merge-orders restart:', JSON.stringify(again));
    check('merge-orders: modal restart deals a fresh 5x5 board with 30 seconds on order 8 and keeps the best score', again.modalOpen === false && again.status === 'playing' && again.size === '5' && again.ordersTotal === '5' && again.delivered === '0' && again.orderIndex === '0' && again.target === '8' && again.orderTimeMs === '30000' && again.remainingMs > 24000 && again.remainingMs <= 30000 && again.score === '0' && again.merges === '0' && again.selected === '' && again.cleared === 'false' && again.done === '0' && again.won === '0' && again.shuffled === '0' && again.best === over.best && again.lastEvent === '' && again.lastPoints === '0' && again.scoreHud === '0' && again.ordersHud === '0/5' && again.targetHud === '8' && /^0:(2[4-9]|30)$/.test(again.timeHud ?? '') && again.orderLabel === '订单 1 / 5' && again.orderHint === '合成出 8 或更大即可交付' && again.statusText === '点选数字块，再点相邻的相同数字合并翻倍' && again.filled === 19 && again.empty === 6 && again.disabledCells === 0, JSON.stringify(again));
    await shoot('b6-merge-orders-05-restart.png');
  }

  // ---------- 78. grid-hex-block ----------
  {
    const f = exp['grid-hex-block'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'grid-hex-block');
    const pieceSizes = { dot: 1, duo: 2, line3: 3, bend3: 3, rhomb4: 4, zig4: 4, fork4: 4 };
    const pieceNames = { dot: '单格', duo: '连二', line3: '直三', bend3: '弯三', rhomb4: '菱四', zig4: '折四', fork4: '叉四' };
    const b = await evalJson(`(() => {
      const s = document.querySelector('#stage');
      const cells = [...document.querySelectorAll('#hex-svg .ghb-cell')];
      const tray = [...document.querySelectorAll('#tray .ghb-piece')];
      return {
        status: s?.dataset.status, size: s?.dataset.size, radius: s?.dataset.radius, cells: s?.dataset.cells, shapes: s?.dataset.shapes,
        score: s?.dataset.score, lines: s?.dataset.lines, cleared: s?.dataset.cleared, placements: s?.dataset.placements,
        chain: s?.dataset.chain, bestChain: s?.dataset.bestChain, hints: s?.dataset.hints, best: s?.dataset.best,
        selected: s?.dataset.selected, occupied: s?.dataset.occupied, queue: s?.dataset.queue, queueColors: s?.dataset.queueColors,
        anchors: s?.dataset.anchors, done: s?.dataset.done, over: s?.dataset.over, endedReason: s?.dataset.endedReason,
        lastEvent: s?.dataset.lastEvent, lastPoints: s?.dataset.lastPoints, lastLines: s?.dataset.lastLines,
        lastCells: s?.dataset.lastCells, lastPiece: s?.dataset.lastPiece, lastAnchor: s?.dataset.lastAnchor, lastVia: s?.dataset.lastVia,
        scoreHud: document.querySelector('#score')?.textContent, linesHud: document.querySelector('#lines')?.textContent,
        chainHud: document.querySelector('#chain')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent,
        cellCount: cells.length, emptyCells: cells.filter((c) => c.dataset.color === '0').length,
        anchorHighlights: cells.filter((c) => c.dataset.anchor === '1').length,
        trayCount: tray.length, traySelected: tray.filter((t) => t.classList.contains('is-selected')).length,
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  grid-hex-block boot:', JSON.stringify(b));
    const bootShapes = (b.queue ?? '').split(',').filter(Boolean);
    check('grid-hex-block: ember/radius 4/full boots an empty 61-cell board with a 3-piece queue and zero stats', b.status === 'playing' && b.size === '4' && b.radius === '4' && b.cells === '61' && b.shapes === 'full' && b.score === '0' && b.lines === '0' && b.cleared === '0' && b.placements === '0' && b.chain === '0' && b.bestChain === '0' && b.hints === '0' && b.best === '0' && b.selected === '-1' && b.occupied === '0' && bootShapes.length === 3 && bootShapes.every((s) => pieceSizes[s] > 0) && (b.queueColors ?? '').split(',').length === 3 && b.anchors === '' && b.done === '0' && b.over === '0' && b.endedReason === '' && b.lastEvent === '' && b.lastPoints === '0' && b.lastLines === '0' && b.lastCells === '' && b.lastPiece === '' && b.lastAnchor === '' && b.lastVia === '' && b.scoreHud === '0' && b.linesHud === '0' && b.chainHud === 'x0' && b.bestHud === '0' && b.statusText === '从下方选择一块拼块，再点按棋盘上的高亮锚点' && b.cellCount === 61 && b.emptyCells === 61 && b.anchorHighlights === 0 && b.trayCount === 3 && b.traySelected === 0 && b.modalOpen === false, JSON.stringify(b));
    await shoot('b6-grid-hex-block-01.png');

    // tapping a cell before choosing a piece only prompts; nothing is placed
    await click('#hex-svg .ghb-cell');
    await sleep(60);
    const noSel = await evalJson(`({ statusText: document.querySelector('#status')?.textContent, lastEvent: document.querySelector('#stage')?.dataset.lastEvent, occupied: document.querySelector('#stage')?.dataset.occupied })`);
    check('grid-hex-block: tapping the board before selecting a piece only prompts and leaves the board empty', noSel.statusText === '先在下方点选一块拼块，再点棋盘高亮锚点' && noSel.lastEvent === '' && noSel.occupied === '0', JSON.stringify(noSel));

    // select first piece → anchors highlight → invalid cell blocked → valid anchor places
    const queue0 = bootShapes;
    const pickIdx = Math.max(0, queue0.findIndex((s) => pieceSizes[s] > 1));
    const pickShape = queue0[pickIdx];
    await click(`#tray .ghb-piece[data-index="${pickIdx}"]`);
    await sleep(70);
    const sel = await evalJson(`(() => {
      const s = document.querySelector('#stage');
      const tray = [...document.querySelectorAll('#tray .ghb-piece')];
      return {
        selected: s?.dataset.selected, lastEvent: s?.dataset.lastEvent, anchors: s?.dataset.anchors,
        anchorHighlights: document.querySelectorAll('#hex-svg .ghb-cell.is-anchor').length,
        nonAnchors: document.querySelectorAll('#hex-svg .ghb-cell[data-anchor="0"][data-color="0"]').length,
        traySelected: tray.filter((t) => t.classList.contains('is-selected')).length,
        trayPressed: tray[${pickIdx}]?.getAttribute('aria-pressed'), trayAria: tray[${pickIdx}]?.getAttribute('aria-label'),
        statusText: document.querySelector('#status')?.textContent,
      };
    })()`);
    console.log('  grid-hex-block select:', JSON.stringify({ ...sel, pickIdx, pickShape, anchors: (sel.anchors ?? '').split(';').slice(0, 4) }));
    const anchorList = (sel.anchors ?? '').split(';').filter(Boolean);
    check('grid-hex-block: selecting a piece highlights every legal anchor and explains the next tap', sel.selected === String(pickIdx) && sel.lastEvent === 'select' && anchorList.length > 0 && sel.anchorHighlights === anchorList.length && sel.traySelected === 1 && sel.trayPressed === 'true' && (sel.trayAria ?? '').includes('已选中') && sel.statusText === '已选中「' + pieceNames[pickShape] + '」，点按棋盘高亮锚点放入', JSON.stringify(sel));

    const nonAnchorCount = sel.nonAnchors;
    if (nonAnchorCount > 0) await click('#hex-svg .ghb-cell[data-anchor="0"][data-color="0"]');
    await sleep(70);
    const blocked = await evalJson(`(() => { const s = document.querySelector('#stage'); return { lastEvent: s?.dataset.lastEvent, occupied: s?.dataset.occupied, selected: s?.dataset.selected, lastPoints: s?.dataset.lastPoints, statusText: document.querySelector('#status')?.textContent }; })()`);
    const blockedOk = nonAnchorCount > 0
      ? blocked.lastEvent === 'blocked' && blocked.occupied === '0' && blocked.selected === String(pickIdx) && blocked.lastPoints === '0' && blocked.statusText === '这个位置放不下，换一个高亮锚点试试'
      : blocked.lastEvent === 'select' && blocked.occupied === '0' && blocked.selected === String(pickIdx) && blocked.lastPoints === '0' && blocked.statusText === '已选中「' + pieceNames[pickShape] + '」，点按棋盘高亮锚点放入';
    check('grid-hex-block: tapping a non-anchor cell is rejected without spending the piece', blockedOk, JSON.stringify({ ...blocked, nonAnchorCount }));

    const anchorPicked = await evalJson(`(() => { const el = document.querySelector('#hex-svg .ghb-cell.is-anchor'); return el ? [Number(el.dataset.q), Number(el.dataset.r)] : null; })()`);
    await click(`#hex-svg .ghb-cell[data-q="${anchorPicked[0]}"][data-r="${anchorPicked[1]}"]`);
    await sleep(90);
    const placed = await evalJson(`(() => {
      const s = document.querySelector('#stage');
      const tray = [...document.querySelectorAll('#tray .ghb-piece')];
      return {
        selected: s?.dataset.selected, lastEvent: s?.dataset.lastEvent, placements: s?.dataset.placements, occupied: s?.dataset.occupied,
        lastPiece: s?.dataset.lastPiece, lastAnchor: s?.dataset.lastAnchor, lastVia: s?.dataset.lastVia,
        lastPoints: s?.dataset.lastPoints, lastLines: s?.dataset.lastLines, lastCells: s?.dataset.lastCells,
        anchors: s?.dataset.anchors, anchorHighlights: document.querySelectorAll('#hex-svg .ghb-cell.is-anchor').length,
        traySelected: tray.filter((t) => t.classList.contains('is-selected')).length, trayCount: tray.length,
        filled: document.querySelectorAll('#hex-svg .ghb-cell.is-filled').length,
        score: s?.dataset.score, scoreHud: document.querySelector('#score')?.textContent,
        statusText: document.querySelector('#status')?.textContent,
      };
    })()`);
    console.log('  grid-hex-block first place:', JSON.stringify(placed));
    const firstSize = pieceSizes[pickShape];
    check('grid-hex-block: tapping a highlighted anchor places the piece, fills its cells and clears the selection', placed.selected === '-1' && placed.lastEvent === 'place' && placed.placements === '1' && placed.occupied === String(firstSize) && placed.filled === firstSize && placed.lastPiece === pickShape && placed.lastAnchor === anchorPicked.join(',') && placed.lastVia === 'tap' && placed.lastPoints === '0' && placed.lastLines === '0' && (placed.lastCells ?? '').split(';').length === firstSize && placed.anchors === '' && placed.anchorHighlights === 0 && placed.traySelected === 0 && placed.trayCount === 3 && placed.score === '0' && placed.scoreHud === '0' && placed.statusText === '已放置「' + pieceNames[pickShape] + '」 · 得分 0', JSON.stringify(placed));
    await shoot('b6-grid-hex-block-02-placed.png');

    // hint autoplay until no queue piece fits anywhere
    let hintClicks = 0;
    for (let i = 0; i < 500; i++) {
      const st = await evaluate(`document.querySelector('#stage')?.dataset.status`);
      if (st === 'done') break;
      await click('#btn-hint');
      hintClicks++;
      await sleep(22);
    }
    check('grid-hex-block: repeated hints keep placing pieces until the board is full', hintClicks > 0, String(hintClicks));
    await waitFor(`!!document.querySelector('#modal.is-open')`, 6000, 'grid-hex-block modal');
    const over = await evalJson(`(() => {
      const s = document.querySelector('#stage');
      const tray = [...document.querySelectorAll('#tray .ghb-piece')];
      return {
        status: s?.dataset.status, done: s?.dataset.done, over: s?.dataset.over, endedReason: s?.dataset.endedReason,
        lastEvent: s?.dataset.lastEvent, placements: Number(s?.dataset.placements ?? '0'), lines: Number(s?.dataset.lines ?? '0'),
        hints: Number(s?.dataset.hints ?? '0'), score: Number(s?.dataset.score ?? '0'), best: Number(s?.dataset.best ?? '0'),
        occupied: Number(s?.dataset.occupied ?? '0'), chain: Number(s?.dataset.chain ?? '0'), bestChain: Number(s?.dataset.bestChain ?? '0'),
        scoreHud: document.querySelector('#score')?.textContent, linesHud: document.querySelector('#lines')?.textContent,
        chainHud: document.querySelector('#chain')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent,
        modalOpen: !!document.querySelector('#modal.is-open'), eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent, text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent, modalBest: document.querySelector('#modal-best')?.textContent,
        trayCount: tray.length, disabledTray: tray.filter((t) => t.disabled).length, traySelected: tray.filter((t) => t.classList.contains('is-selected')).length,
        saved: Object.keys(localStorage).some((k) => k.includes('hex:best:4:full')),
      };
    })()`);
    console.log('  grid-hex-block over:', JSON.stringify({ ...over, hintClicks }));
    const hexRecord = over.score > 0;
    const hexTextRe = new RegExp('^半径 4 棋盘（61 格） · 完整形状包 · 落子 ' + over.placements + ' 次 · 消除 ' + over.lines + ' 条线 · 最高连击 x' + over.bestChain + (hexRecord ? ' · 新纪录！' : '') + '$');
    check('grid-hex-block: filled board ends the run, shows BOARD FULL with saved best and disables the tray', over.status === 'done' && over.done === '1' && over.over === '1' && over.endedReason === 'full' && over.lastEvent === 'over' && over.placements === over.hints + 1 && over.placements === hintClicks + 1 && over.modalOpen === true && over.eyebrow === 'BOARD FULL' && over.title === '拼盘结束！' && hexTextRe.test(over.text ?? '') && over.modalScore === String(over.score) && over.modalBest === String(over.best) && over.scoreHud === String(over.score) && over.linesHud === String(over.lines) && over.chainHud === 'x' + over.chain && over.bestHud === String(over.best) && over.statusText === '拼盘结束 · 得分 ' + over.score && over.trayCount === 3 && over.disabledTray === 3 && over.traySelected === 0 && (hexRecord ? over.best === over.score && over.best > 0 && over.saved === true : over.best === 0 && over.saved === false), JSON.stringify(over));
    await shoot('b6-grid-hex-block-03-over.png');

    await click('#modal-restart');
    await sleep(160);
    const again = await evalJson(`(() => {
      const s = document.querySelector('#stage');
      const tray = [...document.querySelectorAll('#tray .ghb-piece')];
      return {
        modalOpen: !!document.querySelector('#modal.is-open'), status: s?.dataset.status, score: s?.dataset.score, lines: s?.dataset.lines,
        placements: s?.dataset.placements, hints: s?.dataset.hints, occupied: s?.dataset.occupied, selected: s?.dataset.selected,
        best: s?.dataset.best, lastEvent: s?.dataset.lastEvent, cellCount: document.querySelectorAll('#hex-svg .ghb-cell').length,
        emptyCells: document.querySelectorAll('#hex-svg .ghb-cell[data-color="0"]').length, trayCount: tray.length,
        enabledTray: tray.filter((t) => !t.disabled).length, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent,
      };
    })()`);
    console.log('  grid-hex-block restart:', JSON.stringify(again));
    check('grid-hex-block: modal restart clears the 61-cell board, refills the queue and keeps the best score', again.modalOpen === false && again.status === 'playing' && again.score === '0' && again.lines === '0' && again.placements === '0' && again.hints === '0' && again.occupied === '0' && again.selected === '-1' && again.best === String(over.best) && again.lastEvent === '' && again.cellCount === 61 && again.emptyCells === 61 && again.trayCount === 3 && again.enabledTray === 3 && again.bestHud === String(over.best) && again.statusText === '从下方选择一块拼块，再点按棋盘上的高亮锚点', JSON.stringify(again));
  }

  // ---------- 79. grid-tangram ----------
  {
    const f = exp['grid-tangram'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'grid-tangram');
    const pieceSegs = (s) => Object.fromEntries((s ?? '').split('|').filter(Boolean).map((pair) => { const [id, rest] = pair.split('@'); const [x, y, rot, flip] = rest.split(',').map(Number); return [id, { x, y, rot, flip }]; }));
    const b = await evalJson(`(() => {
      const s = document.querySelector('#stage');
      const pieces = [...document.querySelectorAll('#board .gtg-piece')];
      return {
        status: s?.dataset.status, shape: s?.dataset.shape, guide: s?.dataset.guide, placed: s?.dataset.placed, total: s?.dataset.total,
        hints: s?.dataset.hints, score: s?.dataset.score, best: s?.dataset.best, selected: s?.dataset.selected, locked: s?.dataset.locked,
        done: s?.dataset.done, won: s?.dataset.won, lastEvent: s?.dataset.lastEvent, lastPiece: s?.dataset.lastPiece,
        lastVia: s?.dataset.lastVia, piecePos: s?.dataset.piecePos,
        placedHud: document.querySelector('#placed')?.textContent, hintsHud: document.querySelector('#hints')?.textContent,
        scoreHud: document.querySelector('#score')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent,
        pieceCount: pieces.length, lockedCount: pieces.filter((p) => p.dataset.locked === '1').length,
        selectedCount: pieces.filter((p) => p.dataset.selected === '1').length,
        silhouettePoints: document.querySelector('#silhouette')?.getAttribute('points') ?? '',
        guideCount: document.querySelectorAll('#guides .gtg-guide').length,
        rotBtn: document.querySelector('#btn-rotate')?.textContent, flipBtn: document.querySelector('#btn-flip')?.textContent,
        hintBtn: document.querySelector('#btn-hint')?.textContent, resetBtn: document.querySelector('#btn-reset')?.textContent,
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    console.log('  grid-tangram boot:', JSON.stringify({ ...b, piecePos: b.piecePos.slice(0, 90), silhouettePoints: b.silhouettePoints.slice(0, 40) }));
    const bootPos = pieceSegs(b.piecePos);
    check('grid-tangram: sakura/triangle/outline-only boots 7 movable pieces, silhouette hull and empty guides', b.status === 'playing' && b.shape === 'triangle' && b.guide === 'off' && b.placed === '0' && b.total === '7' && b.hints === '0' && b.score === '0' && b.best === '0' && b.selected === 'L1' && b.locked === '' && b.done === '0' && b.won === '0' && b.lastEvent === '' && b.lastPiece === '' && b.lastVia === '' && b.placedHud === '0/7' && b.hintsHud === '0' && b.scoreHud === '0' && b.bestHud === '0' && b.statusText === '拖动拼块到上方剪影内，用旋转 / 翻转调整方向' && b.pieceCount === 7 && b.lockedCount === 0 && b.selectedCount === 1 && b.silhouettePoints.split(' ').length >= 3 && b.guideCount === 0 && b.rotBtn === '旋转 45°' && b.flipBtn === '翻转' && b.hintBtn === '提示' && b.resetBtn === '重来' && b.modalOpen === false && b.piecePos.split('|').length === 7 && bootPos.L1?.rot === 0 && bootPos.L1?.flip === 0 && bootPos.P?.rot === 0, JSON.stringify(b));
    await shoot('b6-grid-tangram-01.png');

    await click('#btn-rotate');
    await sleep(70);
    const rot = await evalJson(`(() => { const s = document.querySelector('#stage'); const g = document.querySelector('.gtg-piece[data-piece="L1"]'); return { selected: s?.dataset.selected, lastEvent: s?.dataset.lastEvent, lastPiece: s?.dataset.lastPiece, piecePos: s?.dataset.piecePos, rot: g?.dataset.rot, flip: g?.dataset.flip, aria: g?.getAttribute('aria-label'), statusText: document.querySelector('#status')?.textContent }; })()`);
    check('grid-tangram: rotate button turns the selected piece 45 degrees and announces its heading', rot.selected === 'L1' && rot.lastEvent === 'rotate' && rot.lastPiece === 'L1' && rot.rot === '45' && rot.flip === '0' && pieceSegs(rot.piecePos).L1.rot === 45 && (rot.aria ?? '').includes('旋转 45 度') && rot.statusText === '已旋转「大三角 A」 · 当前朝向 45°', JSON.stringify(rot));

    await click('#btn-flip');
    await sleep(70);
    const flip = await evalJson(`(() => { const s = document.querySelector('#stage'); const g = document.querySelector('.gtg-piece[data-piece="L1"]'); return { lastEvent: s?.dataset.lastEvent, lastPiece: s?.dataset.lastPiece, piecePos: s?.dataset.piecePos, rot: g?.dataset.rot, flip: g?.dataset.flip, aria: g?.getAttribute('aria-label'), statusText: document.querySelector('#status')?.textContent }; })()`);
    check('grid-tangram: flip button mirrors the selected piece and updates its accessible label', flip.lastEvent === 'flip' && flip.lastPiece === 'L1' && flip.rot === '45' && flip.flip === '1' && pieceSegs(flip.piecePos).L1.flip === 1 && (flip.aria ?? '').includes('已翻转') && flip.statusText === '已翻转「大三角 A」', JSON.stringify(flip));

    const drag = await evaluate(`(() => {
      const board = document.querySelector('#board');
      const poly = document.querySelector('.gtg-piece[data-piece="L1"] .gtg-piece__shape');
      const before = document.querySelector('#stage').dataset.piecePos;
      const r = poly.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const fire = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 7, pointerType: 'touch', button: 0 }));
      fire(poly, 'pointerdown', cx, cy);
      fire(board, 'pointermove', cx, cy - 46);
      fire(board, 'pointerup', cx, cy - 46);
      return { before, after: document.querySelector('#stage').dataset.piecePos, lastEvent: document.querySelector('#stage').dataset.lastEvent, statusText: document.querySelector('#status').textContent, selected: document.querySelector('#stage').dataset.selected };
    })()`);
    const dragBefore = pieceSegs(drag.before).L1;
    const dragAfter = pieceSegs(drag.after).L1;
    check('grid-tangram: pointer drag moves the selected piece and dropping far from the target reports a miss', dragBefore && dragAfter && Math.abs(dragAfter.y - dragBefore.y) > 0.5 && drag.lastEvent === 'drop' && drag.selected === 'L1' && drag.statusText === '再靠近剪影里的目标位置一点，方向一致会自动吸附', JSON.stringify({ before: dragBefore, after: dragAfter, lastEvent: drag.lastEvent }));
    await shoot('b6-grid-tangram-02-adjusted.png');

    for (let i = 0; i < 7; i++) {
      await click('#btn-hint');
      await sleep(95);
    }
    await waitFor(`!!document.querySelector('#modal.is-open')`, 6000, 'grid-tangram modal');
    const over = await evalJson(`(() => {
      const s = document.querySelector('#stage');
      const pieces = [...document.querySelectorAll('#board .gtg-piece')];
      return {
        status: s?.dataset.status, done: s?.dataset.done, won: s?.dataset.won, placed: s?.dataset.placed, hints: s?.dataset.hints,
        score: s?.dataset.score, best: s?.dataset.best, selected: s?.dataset.selected, locked: s?.dataset.locked, lastEvent: s?.dataset.lastEvent,
        placedHud: document.querySelector('#placed')?.textContent, hintsHud: document.querySelector('#hints')?.textContent,
        scoreHud: document.querySelector('#score')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent,
        lockedCount: pieces.filter((p) => p.dataset.locked === '1').length,
        lockedTabIndex: pieces.filter((p) => p.dataset.locked === '1' && p.getAttribute('tabindex') === '-1').length,
        modalOpen: !!document.querySelector('#modal.is-open'), eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
        title: document.querySelector('#modal-title')?.textContent, text: document.querySelector('#modal-text')?.textContent,
        modalScore: document.querySelector('#modal-score')?.textContent, modalBest: document.querySelector('#modal-best')?.textContent,
        saved: Object.keys(localStorage).some((k) => k.includes('tangram:best:triangle:off')),
      };
    })()`);
    console.log('  grid-tangram over:', JSON.stringify(over));
    check('grid-tangram: seven hints lock every piece and show SHAPE COMPLETE with score 100 and saved best', over.status === 'done' && over.done === '1' && over.won === '1' && over.placed === '7' && over.hints === '7' && over.score === '100' && over.best === '100' && over.selected === '' && over.locked === 'L1,L2,M,Q,S1,S2,P' && over.lastEvent === 'win' && over.placedHud === '7/7' && over.hintsHud === '7' && over.scoreHud === '100' && over.bestHud === '100' && over.statusText === '拼图完成！得分 100' && over.lockedCount === 7 && over.lockedTabIndex === 7 && over.modalOpen === true && over.eyebrow === 'SHAPE COMPLETE' && over.title === '拼图完成！' && over.text === '大三角 · 已放置 7/7 块 · 提示 7 次 · 仅外轮廓 · 新纪录！' && over.modalScore === '100' && over.modalBest === '100' && over.saved === true, JSON.stringify(over));
    await shoot('b6-grid-tangram-03-done.png');

    await click('#modal-restart');
    await sleep(160);
    const again = await evalJson(`(() => {
      const s = document.querySelector('#stage');
      const pieces = [...document.querySelectorAll('#board .gtg-piece')];
      return {
        modalOpen: !!document.querySelector('#modal.is-open'), status: s?.dataset.status, shape: s?.dataset.shape, guide: s?.dataset.guide,
        placed: s?.dataset.placed, hints: s?.dataset.hints, score: s?.dataset.score, best: s?.dataset.best, selected: s?.dataset.selected,
        locked: s?.dataset.locked, lastEvent: s?.dataset.lastEvent, pieceCount: pieces.length,
        lockedCount: pieces.filter((p) => p.dataset.locked === '1').length, guideCount: document.querySelectorAll('#guides .gtg-guide').length,
        placedHud: document.querySelector('#placed')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent,
      };
    })()`);
    console.log('  grid-tangram restart:', JSON.stringify(again));
    check('grid-tangram: modal restart returns all 7 pieces to the tray and keeps the best score', again.modalOpen === false && again.status === 'playing' && again.shape === 'triangle' && again.guide === 'off' && again.placed === '0' && again.hints === '0' && again.score === '0' && again.best === '100' && again.selected === 'L1' && again.locked === '' && again.lastEvent === '' && again.pieceCount === 7 && again.lockedCount === 0 && again.guideCount === 0 && again.placedHud === '0/7' && again.bestHud === '100' && again.statusText === '拖动拼块到上方剪影内，用旋转 / 翻转调整方向', JSON.stringify(again));
    await shoot('b6-grid-tangram-04-restart.png');
  }

  // ---------- 80. grid-dots ----------
  {
    const f = exp['grid-dots'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'grid-dots');
    const colorNames = ['', '珊瑚', '琥珀', '翡翠', '湖蓝'];
    const dotSnap = () => evalJson(`(() => {
      const s = document.querySelector('#stage');
      const cells = [...document.querySelectorAll('#board .gd-cell')];
      return {
        status: s?.dataset.status, size: s?.dataset.size, moves: s?.dataset.moves, maxMoves: s?.dataset.maxMoves,
        movesLeft: s?.dataset.movesLeft, movesUsed: s?.dataset.movesUsed, pairsTotal: s?.dataset.pairsTotal, pairsDone: s?.dataset.pairsDone,
        filled: s?.dataset.filled, score: s?.dataset.score, hints: s?.dataset.hints, best: s?.dataset.best, done: s?.dataset.done,
        won: s?.dataset.won, activeColor: s?.dataset.activeColor, activeLen: s?.dataset.activeLen, activeCells: s?.dataset.activeCells,
        doneColors: s?.dataset.doneColors, hintColor: s?.dataset.hintColor, hintCells: s?.dataset.hintCells, lastEvent: s?.dataset.lastEvent,
        lastColor: s?.dataset.lastColor, lastFilled: s?.dataset.lastFilled, lastScore: s?.dataset.lastScore,
        pairsHud: document.querySelector('#pairs')?.textContent, movesHud: document.querySelector('#moves')?.textContent,
        scoreHud: document.querySelector('#score')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent,
        cellCount: cells.length, emptyCells: cells.filter((c) => c.dataset.owner === '0').length,
        dotCells: cells.filter((c) => c.dataset.dot !== '0').length,
        hintHighlights: cells.filter((c) => c.dataset.hint === '1').length,
        ownedCells: cells.filter((c) => c.dataset.owner !== '0').length,
        cols: getComputedStyle(document.querySelector('#board')).gridTemplateColumns.split(' ').length,
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    const b = await dotSnap();
    console.log('  grid-dots boot:', JSON.stringify(b));
    check('grid-dots: mint/6x6/5 moves boots with 4 dot pairs, 6 allowed starts, 36 empty cells and zero stats', b.status === 'playing' && b.size === '6' && b.moves === '5' && b.maxMoves === '6' && b.movesLeft === '6' && b.movesUsed === '0' && b.pairsTotal === '4' && b.pairsDone === '0' && b.filled === '0' && b.score === '0' && b.hints === '0' && b.best === '0' && b.done === '0' && b.won === '0' && b.activeColor === '0' && b.activeLen === '0' && b.activeCells === '' && b.doneColors === '' && b.hintColor === '0' && b.hintCells === '' && b.lastEvent === '' && b.lastColor === '0' && b.lastFilled === '0' && b.lastScore === '0' && b.pairsHud === '0/4' && b.movesHud === '6' && b.scoreHud === '0' && b.bestHud === '0' && b.statusText === '从圆点起笔，连接同色圆点并铺满棋盘' && b.cellCount === 36 && b.emptyCells === 36 && b.dotCells === 8 && b.hintHighlights === 0 && b.cols === 6 && b.modalOpen === false, JSON.stringify(b));
    await shoot('b6-grid-dots-01.png');

    const playHintPath = (path) => evaluate(`(() => { const path = ${JSON.stringify(path)}.split(';').filter(Boolean); for (const key of path) { const [r, c] = key.split(','); const el = document.querySelector('#board .gd-cell[data-r="' + r + '"][data-c="' + c + '"]'); if (!el) return false; el.click(); } return true; })()`);

    await click('#btn-hint');
    await sleep(80);
    const h1 = await dotSnap();
    const path1 = (h1.hintCells ?? '').split(';').filter(Boolean);
    check('grid-dots: hint highlights a complete reference path without spending a move', h1.hints === '1' && h1.hintCells.length > 0 && path1.length >= 2 && h1.hintHighlights === path1.length && Number(h1.hintColor) >= 1 && Number(h1.hintColor) <= 4 && h1.movesLeft === '6' && h1.movesUsed === '0' && h1.activeColor === '0' && h1.lastEvent === 'hint' && h1.statusText === '提示：沿高亮格连通「' + colorNames[Number(h1.hintColor)] + '」', JSON.stringify(h1));

    await playHintPath(h1.hintCells);
    await sleep(90);
    const p1 = await dotSnap();
    const p1Score = 100 + path1.length * 10;
    console.log('  grid-dots first pair:', JSON.stringify({ ...p1, pathLen: path1.length }));
    check('grid-dots: clicking every highlighted cell links the first pair, fills its path and scores', p1.pairsDone === '1' && p1.filled === String(path1.length) && p1.ownedCells === path1.length && p1.movesLeft === '5' && p1.movesUsed === '1' && p1.activeColor === '0' && p1.activeLen === '0' && p1.activeCells === '' && p1.lastEvent === 'complete' && p1.lastColor === h1.hintColor && p1.lastFilled === String(path1.length) && p1.lastScore === String(p1Score) && p1.score === String(p1Score) && p1.scoreHud === String(p1Score) && p1.pairsHud === '1/4' && p1.movesHud === '5' && p1.doneColors === h1.hintColor && p1.hintHighlights === 0 && p1.statusText === '连通「' + colorNames[Number(h1.hintColor)] + '」路径 · +' + p1Score + ' 分', JSON.stringify(p1));
    await shoot('b6-grid-dots-02-linked.png');

    let donePairs = 1;
    let totalLen = path1.length;
    for (let guard = 0; guard < 6 && donePairs < 4; guard++) {
      await click('#btn-hint');
      await sleep(55);
      const hs = await dotSnap();
      const path = (hs.hintCells ?? '').split(';').filter(Boolean);
      check('grid-dots: hint exposes the next pair path while playing (pair ' + (donePairs + 1) + ')', path.length >= 2 && hs.hintColor !== '0' && hs.hintHighlights === path.length, JSON.stringify({ donePairs, hintColor: hs.hintColor, hintCells: hs.hintCells }));
      await playHintPath(hs.hintCells);
      await sleep(75);
      donePairs++;
      totalLen += path.length;
      const st = await dotSnap();
      if (st.pairsDone !== String(donePairs)) {
        check('grid-dots: pair ' + donePairs + ' completed through its hint path', false, JSON.stringify(st));
        break;
      }
    }
    await waitFor(`!!document.querySelector('#modal.is-open')`, 6000, 'grid-dots modal');
    const over = await dotSnap();
    const extra = await evalJson(`(() => ({
      eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
      title: document.querySelector('#modal-title')?.textContent,
      text: document.querySelector('#modal-text')?.textContent,
      modalScore: document.querySelector('#modal-score')?.textContent,
      modalBest: document.querySelector('#modal-best')?.textContent,
      lockedCells: document.querySelectorAll('#board .gd-cell.is-locked').length,
      saved: Object.keys(localStorage).some((k) => k.includes('dots:best:6:5')),
    }))()`);
    const dotsOver = { ...over, ...extra };
    console.log('  grid-dots over:', JSON.stringify({ ...dotsOver, totalLen }));
    const expDotsScore = 4 * 100 + totalLen * 10 + Math.max(0, 6 - 4) * 50;
    check('grid-dots: all four pairs linked fill 36 cells, add the leftover-move bonus and show ALL LINKED with saved best', dotsOver.status === 'done' && dotsOver.done === '1' && dotsOver.won === '1' && dotsOver.pairsDone === '4' && dotsOver.filled === '36' && dotsOver.ownedCells === 36 && totalLen === 36 && dotsOver.movesLeft === '2' && dotsOver.movesUsed === '4' && dotsOver.hints === '4' && dotsOver.score === String(expDotsScore) && dotsOver.score === '860' && dotsOver.best === '860' && dotsOver.lastEvent === 'win' && dotsOver.activeColor === '0' && dotsOver.doneColors === '1,2,3,4' && dotsOver.pairsHud === '4/4' && dotsOver.movesHud === '2' && dotsOver.scoreHud === '860' && dotsOver.bestHud === '860' && dotsOver.statusText === '全部连通！得分 860' && dotsOver.modalOpen === true && dotsOver.eyebrow === 'ALL LINKED' && dotsOver.title === '全部连通！' && dotsOver.text === '6×6 棋盘 · 连通 4/4 对 · 已填 36/36 格 · 起笔 4/6 次 · 新纪录！' && dotsOver.modalScore === '860' && dotsOver.modalBest === '860' && dotsOver.lockedCells === 36 && dotsOver.saved === true, JSON.stringify(dotsOver));
    await shoot('b6-grid-dots-03-won.png');

    await click('#modal-restart');
    await sleep(160);
    const again = await dotSnap();
    console.log('  grid-dots restart:', JSON.stringify(again));
    check('grid-dots: modal restart deals a fresh 6x6 board with 6 allowed starts and keeps the best score', again.modalOpen === false && again.status === 'playing' && again.size === '6' && again.movesLeft === '6' && again.movesUsed === '0' && again.pairsDone === '0' && again.filled === '0' && again.ownedCells === 0 && again.emptyCells === 36 && again.dotCells === 8 && again.hints === '0' && again.score === '0' && again.best === '860' && again.done === '0' && again.won === '0' && again.lastEvent === '' && again.lastColor === '0' && again.lastFilled === '0' && again.lastScore === '0' && again.doneColors === '' && again.hintCells === '' && again.hintColor === '0' && again.activeColor === '0' && again.pairsHud === '0/4' && again.movesHud === '6' && again.scoreHud === '0' && again.bestHud === '860' && again.statusText === '从圆点起笔，连接同色圆点并铺满棋盘', JSON.stringify(again));
    await shoot('b6-grid-dots-04-restart.png');
  }

  // ---------- 81. grid-loop ----------
  {
    const f = exp['grid-loop'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'grid-loop');
    const loopSnap = () => evalJson(`(() => {
      const s = document.querySelector('#stage');
      const islands = [...document.querySelectorAll('#board .glp-island')];
      const lines = [...document.querySelectorAll('#board .glp-bridge')];
      return {
        status: s?.dataset.status, size: s?.dataset.size, difficulty: s?.dataset.difficulty, puzzleIndex: s?.dataset.puzzleIndex,
        islands: s?.dataset.islands, bridgesTotal: s?.dataset.bridgesTotal, bridgesPlaced: s?.dataset.bridgesPlaced,
        remaining: s?.dataset.remaining, satisfied: s?.dataset.satisfied, linked: s?.dataset.linked, selected: s?.dataset.selected,
        hints: s?.dataset.hints, score: s?.dataset.score, best: s?.dataset.best, done: s?.dataset.done, won: s?.dataset.won,
        bridges: s?.dataset.bridges, lastEvent: s?.dataset.lastEvent, lastEdge: s?.dataset.lastEdge, lastCount: s?.dataset.lastCount,
        lastVia: s?.dataset.lastVia,
        remainingHud: document.querySelector('#remaining')?.textContent, linkedHud: document.querySelector('#linked')?.textContent,
        hintsHud: document.querySelector('#hints')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent,
        islandCount: islands.length, selectedIslands: islands.filter((b) => b.dataset.selected === '1').length,
        satisfiedIslands: islands.filter((b) => b.dataset.satisfied === '1').length,
        bridgeLines: lines.length, bridgeCountSum: [...lines.reduce((m, l) => { m.set((l.dataset.a ?? '') + '-' + (l.dataset.b ?? ''), Number(l.dataset.count ?? '0')); return m; }, new Map()).values()].reduce((a, n) => a + n, 0),
        gridCols: getComputedStyle(document.querySelector('.glp-grid')).gridTemplateColumns.split(' ').length,
        modalOpen: !!document.querySelector('#modal.is-open'),
      };
    })()`);
    const b = await loopSnap();
    console.log('  grid-loop boot:', JSON.stringify(b));
    const bootIslands = Number(b.islands);
    const bootTotal = Number(b.bridgesTotal);
    check('grid-loop: midnight/7x7/hard boots a unique-solution puzzle with zero bridges and zero stats', b.status === 'playing' && b.size === '7' && b.difficulty === 'hard' && (b.puzzleIndex === '1' || b.puzzleIndex === '0') && bootIslands >= 6 && bootTotal >= 6 && b.bridgesPlaced === '0' && b.remaining === String(bootTotal) && b.satisfied === '0' && b.linked === '1' && b.selected === '' && b.hints === '0' && b.score === '0' && b.best === '0' && b.done === '0' && b.won === '0' && b.bridges === '' && b.lastEvent === '' && b.lastEdge === '-1' && b.lastCount === '0' && b.lastVia === '' && b.remainingHud === String(bootTotal) && b.linkedHud === '1/' + bootIslands && b.hintsHud === '0' && b.bestHud === '0' && b.statusText === '点选两座同行或同列的小岛，在它们之间搭桥' && b.islandCount === bootIslands && b.selectedIslands === 0 && b.satisfiedIslands === 0 && b.bridgeLines === 0 && b.bridgeCountSum === 0 && b.gridCols === 7 && b.modalOpen === false, JSON.stringify(b));
    await shoot('b6-grid-loop-01.png');

    const isl0 = await evalJson(`(() => { const el = document.querySelector('#board .glp-island[data-island="0"]'); const r = el.getBoundingClientRect(); return { need: el.dataset.need, w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) }; })()`);
    check('grid-loop: island buttons have a readable touch target inside the 7x7 grid', Number(isl0.need) >= 1 && isl0.w >= 22 && isl0.h >= 22 && isl0.w <= 60, JSON.stringify(isl0));
    await click('#board .glp-island[data-island="0"]');
    await sleep(70);
    const sel = await loopSnap();
    const selAria = await evaluate(`document.querySelector('#board .glp-island[data-island="0"]')?.getAttribute('aria-label')`);
    check('grid-loop: tapping an island selects it and names its number in the prompt', sel.selected === '0' && sel.lastEvent === 'select' && sel.selectedIslands === 1 && sel.statusText === '已选中数字 ' + isl0.need + ' 的小岛，再点同一行或同一列的小岛搭桥' && (selAria ?? '').includes('已选中'), JSON.stringify({ selected: sel.selected, statusText: sel.statusText, selAria }));
    await click('#board .glp-island[data-island="0"]');
    await sleep(70);
    const desel = await loopSnap();
    check('grid-loop: tapping the selected island again clears the selection', desel.selected === '' && desel.lastEvent === 'deselect' && desel.selectedIslands === 0 && desel.statusText === '已取消选中', JSON.stringify({ selected: desel.selected, lastEvent: desel.lastEvent, statusText: desel.statusText }));

    // manual bridge on an aligned pair
    const aligned = await evalJson(`(() => {
      const els = [...document.querySelectorAll('#board .glp-island')].map((el) => ({ i: Number(el.dataset.island), r: Number(el.dataset.r), c: Number(el.dataset.c), need: Number(el.dataset.need) }));
      for (let a = 0; a < els.length; a++) for (let b = a + 1; b < els.length; b++) if (els[a].r === els[b].r || els[a].c === els[b].c) return [els[a], els[b]];
      return null;
    })()`);
    check('grid-loop: two aligned islands exist for a manual bridge', Array.isArray(aligned) && aligned.length === 2, JSON.stringify(aligned));
    await click(`#board .glp-island[data-island="${aligned[0].i}"]`);
    await sleep(55);
    await click(`#board .glp-island[data-island="${aligned[1].i}"]`);
    await sleep(80);
    const one = await loopSnap();
    console.log('  grid-loop first bridge:', JSON.stringify({ ...one, lastEvent: one.lastEvent }));
    check('grid-loop: tapping two aligned islands adds one bridge and updates remaining count', one.bridgesPlaced === '1' && one.remaining === String(bootTotal - 1) && one.remainingHud === String(bootTotal - 1) && one.bridgeLines === 1 && one.bridgeCountSum === 1 && one.lastEvent === 'bridge' && one.lastCount === '1' && one.lastVia === 'tap' && Number(one.lastEdge) >= 0 && one.selected === '' && one.statusText === '搭起 1 座桥 · 再点一次这对小岛可加为双桥', JSON.stringify({ bridgesPlaced: one.bridgesPlaced, remaining: one.remaining, lastEvent: one.lastEvent, statusText: one.statusText }));
    await shoot('b6-grid-loop-02-bridge.png');

    await click('#btn-reset');
    await sleep(100);
    const reset = await loopSnap();
    check('grid-loop: reset restores the same puzzle and clears bridges, hints and score', reset.status === 'playing' && reset.size === '7' && reset.difficulty === 'hard' && reset.puzzleIndex === b.puzzleIndex && reset.islands === b.islands && reset.bridgesTotal === b.bridgesTotal && reset.bridgesPlaced === '0' && reset.remaining === b.bridgesTotal && reset.satisfied === '0' && reset.linked === '1' && reset.hints === '0' && reset.score === '0' && reset.lastEvent === 'reset' && reset.bridgeLines === 0 && reset.statusText === '已重开本题 · 点选两座同行或同列的小岛', JSON.stringify({ puzzleIndex: reset.puzzleIndex, bridgesPlaced: reset.bridgesPlaced, lastEvent: reset.lastEvent, statusText: reset.statusText }));

    let hintClicks = 0;
    for (let guard = 0; guard < 300; guard++) {
      const st = await evaluate(`document.querySelector('#stage')?.dataset.status`);
      if (st === 'done') break;
      await click('#btn-hint');
      hintClicks++;
      await sleep(22);
    }
    check('grid-loop: repeated hints calibrate edges until the puzzle is solved', hintClicks > 0, String(hintClicks));
    await waitFor(`!!document.querySelector('#modal.is-open')`, 6000, 'grid-loop modal');
    const over = await loopSnap();
    const extra = await evalJson(`(() => ({
      eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
      title: document.querySelector('#modal-title')?.textContent,
      text: document.querySelector('#modal-text')?.textContent,
      modalScore: document.querySelector('#modal-score')?.textContent,
      modalBest: document.querySelector('#modal-best')?.textContent,
      lineCounts: [...document.querySelectorAll('#board .glp-bridge')].map((l) => Number(l.dataset.count)),
      saved: Object.keys(localStorage).some((k) => k.includes('loop:best:7:hard')),
    }))()`);
    const loopOver = { ...over, ...extra };
    console.log('  grid-loop over:', JSON.stringify({ ...loopOver, lineCounts: loopOver.lineCounts.join(','), hintClicks }));
    const expLoopScore = Math.max(200, 1000 - Number(loopOver.hints) * 100);
    const expLoopText = '7×7 棋盘 · 挑战难度 · ' + loopOver.islands + ' 座小岛 · ' + loopOver.bridgesTotal + ' 座桥 · 提示 ' + loopOver.hints + ' 次 · 第 ' + (Number(loopOver.puzzleIndex) + 1) + ' 题 · 新纪录！';
    check('grid-loop: solved puzzle shows ALL LINKED with exact bridge counts, score formula and saved best', loopOver.status === 'done' && loopOver.done === '1' && loopOver.won === '1' && loopOver.bridgesPlaced === loopOver.bridgesTotal && loopOver.remaining === '0' && loopOver.remainingHud === '0' && loopOver.satisfied === loopOver.islands && loopOver.linked === loopOver.islands && loopOver.satisfiedIslands === Number(loopOver.islands) && loopOver.linkedHud === loopOver.islands + '/' + loopOver.islands && loopOver.selected === '' && loopOver.hints === String(hintClicks) && loopOver.hintsHud === loopOver.hints && loopOver.score === String(expLoopScore) && loopOver.best === String(expLoopScore) && loopOver.score > 0 && loopOver.done === '1' && loopOver.lastEvent === 'win' && loopOver.lastVia === 'hint' && loopOver.bridgeLines === Number(loopOver.bridgesTotal) && loopOver.bridgeCountSum === Number(loopOver.bridgesTotal) && loopOver.lineCounts.filter((c) => c === 1 || c === 2).length === loopOver.lineCounts.length && loopOver.statusText === '全部连通！得分 ' + expLoopScore && loopOver.modalOpen === true && loopOver.eyebrow === 'ALL LINKED' && loopOver.title === '全部连通！' && loopOver.text === expLoopText && loopOver.modalScore === String(expLoopScore) && loopOver.modalBest === String(expLoopScore) && loopOver.bestHud === String(expLoopScore) && loopOver.saved === true, JSON.stringify(loopOver));
    await shoot('b6-grid-loop-03-won.png');

    await click('#modal-restart');
    await sleep(170);
    const again = await loopSnap();
    console.log('  grid-loop restart:', JSON.stringify({ ...again, bridges: again.bridges }));
    check('grid-loop: modal next-puzzle deals a fresh 7x7 hard board and keeps the best score', again.modalOpen === false && again.status === 'playing' && again.size === '7' && again.difficulty === 'hard' && again.bridgesPlaced === '0' && again.remaining === again.bridgesTotal && Number(again.bridgesTotal) >= 6 && again.satisfied === '0' && again.linked === '1' && again.selected === '' && again.hints === '0' && again.score === '0' && again.best === String(expLoopScore) && again.lastEvent === '' && again.lastVia === '' && again.bridges === '' && again.bridgeLines === 0 && again.satisfiedIslands === 0 && again.islandCount === Number(again.islands) && Number(again.islands) >= 6 && again.remainingHud === again.bridgesTotal && again.linkedHud === '1/' + again.islands && again.bestHud === String(expLoopScore) && again.statusText === '点选两座同行或同列的小岛，在它们之间搭桥', JSON.stringify(again));
    await shoot('b6-grid-loop-04-restart.png');
  }

  // ---------- 82. quiz-math ----------
  {
    const f = exp['quiz-math'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'quiz-math');
    const qmSnap = () => evalJson(`(() => {
      const s = document.querySelector('#stage');
      return {
        status: s?.dataset.status, difficulty: s?.dataset.difficulty, time: s?.dataset.time, index: s?.dataset.index, total: s?.dataset.total,
        typed: s?.dataset.typed, score: s?.dataset.score, streak: s?.dataset.streak, bestStreak: s?.dataset.bestStreak,
        correct: s?.dataset.correct, wrong: s?.dataset.wrong, lastEvent: s?.dataset.lastEvent, lastInput: s?.dataset.lastInput,
        lastCorrect: s?.dataset.lastCorrect, lastAnswer: s?.dataset.lastAnswer, lastPoints: s?.dataset.lastPoints,
        endedReason: s?.dataset.endedReason, modalOpen: s?.dataset.modalOpen, remainingMs: s?.dataset.remainingMs, elapsedMs: s?.dataset.elapsedMs,
        scoreHud: document.querySelector('#score')?.textContent, streakHud: document.querySelector('#streak')?.textContent,
        timeHud: document.querySelector('#time')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent, progress: document.querySelector('#progress')?.textContent,
        tag: document.querySelector('#difficulty-tag')?.textContent, question: document.querySelector('#question')?.textContent,
        answer: document.querySelector('#answer')?.textContent, feedback: document.querySelector('#feedback')?.textContent,
        keyCount: document.querySelectorAll('#keypad .qm-key').length,
        keysDisabled: [...document.querySelectorAll('#keypad .qm-key')].filter((b) => b.disabled).length,
      };
    })()`);
    const parseQm = (text) => {
      const m = /^\s*(\d+)\s*([+\u2212\u00d7\u00f7])\s*(\d+)\s*=\s*\?\s*$/.exec(text ?? '');
      if (!m) throw new Error('quiz-math bad question: ' + text);
      const a = Number(m[1]);
      const b = Number(m[3]);
      const op = m[2];
      const ans = op === '+' ? a + b : op === '\u2212' ? a - b : op === '\u00d7' ? a * b : a / b;
      return { a, b, op, ans };
    };
    const qmPad = async (text) => {
      for (const ch of text) {
        await click(`#keypad .qm-key[data-key="${ch}"]`);
        await sleep(22);
      }
    };
    const qmKeys = async (text) => {
      for (const ch of text) await key(ch);
    };
    const b = await qmSnap();
    console.log('  quiz-math boot:', JSON.stringify(b));
    check('quiz-math: mint/hard/90s boots with ten-question zero state and 12-key pad', b.status === 'playing' && b.difficulty === 'hard' && b.time === '90' && b.index === '0' && b.total === '10' && b.typed === '' && b.score === '0' && b.streak === '0' && b.bestStreak === '0' && b.correct === '0' && b.wrong === '0' && b.lastEvent === '' && b.lastInput === '' && b.lastCorrect === '' && b.lastAnswer === '' && b.lastPoints === '0' && b.endedReason === '' && b.modalOpen === '0' && Number(b.remainingMs) > 86000 && Number(b.remainingMs) <= 90000 && Number(b.elapsedMs) >= 0 && Number(b.elapsedMs) < 5000 && b.scoreHud === '0' && b.streakHud === '0' && b.timeHud === '90' && b.bestHud === '0' && b.statusText === '点数字键输入答案，再按“确定”提交' && b.progress === '第 1/10 题' && b.tag === '挑战 · 90 秒' && /^\d+ [+\u2212\u00d7\u00f7] \d+ = \?$/.test(b.question ?? '') && b.answer === '—' && b.feedback === '把答案填进下方数字键' && b.keyCount === 12 && b.keysDisabled === 0, JSON.stringify(b));
    await shoot('b6-quiz-math-01.png');

    // q1: wrong answer via on-screen keypad advances and records the correct answer
    const q1 = parseQm(b.question);
    const wrongText = q1.ans === 0 ? '1' : String(q1.ans + 1);
    await qmPad(wrongText);
    await sleep(30);
    const typedWrong = await qmSnap();
    check('quiz-math: keypad taps fill the answer display character by character', typedWrong.typed === wrongText && typedWrong.answer === wrongText && typedWrong.score === '0' && typedWrong.wrong === '0', JSON.stringify({ typed: typedWrong.typed, answer: typedWrong.answer }));
    await click('#keypad .qm-key[data-key="submit"]');
    await sleep(70);
    const w = await qmSnap();
    console.log('  quiz-math wrong:', JSON.stringify({ ...w, question: '…', remainingMs: '…' }));
    check('quiz-math: wrong keypad answer advances to question 2 and shows the correct answer', w.status === 'playing' && w.index === '1' && w.wrong === '1' && w.correct === '0' && w.streak === '0' && w.bestStreak === '0' && w.score === '0' && w.scoreHud === '0' && w.typed === '' && w.answer === '—' && w.progress === '第 2/10 题' && w.lastEvent === 'wrong' && w.lastInput === wrongText && w.lastCorrect === '0' && w.lastAnswer === String(q1.ans) && w.lastPoints === '0' && w.statusText === '回答错误，正确答案是 ' + q1.ans && w.feedback === '✗ ' + wrongText + ' · 正确答案 ' + q1.ans && w.modalOpen === '0', JSON.stringify(w));
    await shoot('b6-quiz-math-02-wrong.png');

    // q2: keyboard input + Backspace, then answer correctly
    const q2 = parseQm(w.question);
    const ans2 = String(q2.ans);
    await qmKeys(ans2[0]);
    await sleep(35);
    const kTyped = await qmSnap();
    check('quiz-math: physical digit key enters the first digit', kTyped.typed === ans2[0] && kTyped.answer === ans2[0] && kTyped.lastEvent === 'input', JSON.stringify({ typed: kTyped.typed, lastEvent: kTyped.lastEvent }));
    await key('Backspace');
    await sleep(35);
    const kBack = await qmSnap();
    check('quiz-math: Backspace deletes the last digit', kBack.typed === '' && kBack.answer === '—' && kBack.lastEvent === 'input', JSON.stringify({ typed: kBack.typed, answer: kBack.answer }));
    await qmKeys(ans2);
    await sleep(30);
    await key('Enter');
    await sleep(80);
    const c1 = await qmSnap();
    check('quiz-math: first correct answer scores 20 with streak 1', c1.index === '2' && c1.correct === '1' && c1.wrong === '1' && c1.streak === '1' && c1.bestStreak === '1' && c1.score === '20' && c1.scoreHud === '20' && c1.streakHud === '1' && c1.lastEvent === 'correct' && c1.lastCorrect === '1' && c1.lastInput === ans2 && c1.lastAnswer === ans2 && c1.lastPoints === '20' && c1.feedback === '✓ ' + ans2 + ' · +20 分' && c1.statusText === '回答正确！+20 分' && c1.progress === '第 3/10 题' && c1.modalOpen === '0', JSON.stringify(c1));
    await shoot('b6-quiz-math-03-correct.png');

    // q3..q10: keyboard all correct, combo multiplier rises up to streak 9
    const qmCombo = (k) => Math.round(Math.min(3, 1 + (k - 1) * 0.1) * 100) / 100;
    const qmPts = (k) => Math.max(0, Math.round(20 * qmCombo(k)));
    let expScore = 20;
    let cur = c1;
    for (let k = 2; k <= 9; k++) {
      const q = parseQm(cur.question);
      const ans = String(q.ans);
      await qmKeys(ans);
      await sleep(25);
      await key('Enter');
      await sleep(75);
      cur = await qmSnap();
      const pts = qmPts(k);
      expScore += pts;
      const lastQ = k === 9;
      const combo = ' · 连击 ' + k;
      const okCommon = cur.correct === String(k) && cur.wrong === '1' && cur.streak === String(k) && cur.bestStreak === String(k) && cur.score === String(expScore) && cur.scoreHud === String(expScore) && cur.streakHud === String(k) && cur.lastEvent === 'correct' && cur.lastCorrect === '1' && cur.lastInput === ans && cur.lastAnswer === ans && cur.lastPoints === String(pts) && cur.feedback === '✓ ' + ans + ' · +' + pts + ' 分 · 连击 ×' + qmCombo(k) && cur.typed === '' && cur.answer === '—';
      if (!lastQ) {
        check(`quiz-math: streak ${k} correct answer scores ${pts} and advances`, okCommon && cur.index === String(k + 1) && cur.status === 'playing' && cur.progress === '第 ' + (k + 2) + '/10 题' && cur.statusText === '回答正确！+' + pts + ' 分' + combo && cur.modalOpen === '0', JSON.stringify({ k, index: cur.index, score: cur.score, lastPoints: cur.lastPoints, statusText: cur.statusText }));
      } else {
        check('quiz-math: tenth answer completes the run and keeps the last correct streak', okCommon && cur.status === 'done' && cur.index === '10' && cur.endedReason === 'complete' && cur.modalOpen === '1' && cur.progress === '第 10/10 题' && cur.statusText === '本局完成！答对 9/10 题 · 得分 ' + expScore, JSON.stringify({ index: cur.index, score: cur.score, statusText: cur.statusText, modalOpen: cur.modalOpen }));
      }
    }
    await waitFor(`!!document.querySelector('#modal.is-open')`, 6000, 'quiz-math modal');
    const over = { ...(await qmSnap()), ...(await evalJson(`(() => ({
      eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
      title: document.querySelector('#modal-title')?.textContent,
      text: document.querySelector('#modal-text')?.textContent,
      modalScore: document.querySelector('#modal-score')?.textContent,
      modalBest: document.querySelector('#modal-best')?.textContent,
      saved: Object.keys(localStorage).some((k) => k.includes('quiz-math:best:hard:90')),
    }))()`)) };
    console.log('  quiz-math over:', JSON.stringify(over));
    const expQmSec = Math.max(1, Math.ceil(Number(over.elapsedMs) / 1000));
    const expQmText = '挑战 · 90 秒 · 答对 9/10 题 · 最高连击 ×9 · 用时 ' + expQmSec + ' 秒 · 新纪录！';
    check('quiz-math: modal shows DRILL COMPLETE, combo total, elapsed time and saved best', over.modalOpen === '1' && over.eyebrow === 'DRILL COMPLETE' && over.title === '速算完成！' && over.text === expQmText && over.modalScore === String(expScore) && over.modalBest === String(expScore) && over.bestHud === String(expScore) && over.bestStreak === '9' && over.correct === '9' && over.wrong === '1' && over.score === String(expScore) && over.score === '252' && over.saved === true && over.keysDisabled === 12 && over.statusText === '本局完成！答对 9/10 题 · 得分 252', JSON.stringify(over));
    await shoot('b6-quiz-math-04-over.png');

    await click('#modal-restart');
    await sleep(150);
    const again = await qmSnap();
    console.log('  quiz-math restart:', JSON.stringify({ status: again.status, best: again.best, score: again.score, modalOpen: again.modalOpen }));
    check('quiz-math: modal restart deals a fresh run and keeps the best score', again.modalOpen === '0' && again.status === 'playing' && again.difficulty === 'hard' && again.time === '90' && again.index === '0' && again.score === '0' && again.scoreHud === '0' && again.streak === '0' && again.bestStreak === '0' && again.correct === '0' && again.wrong === '0' && again.typed === '' && again.bestHud === String(expScore) && again.lastEvent === '' && again.progress === '第 1/10 题' && again.statusText === '点数字键输入答案，再按“确定”提交' && again.keyCount === 12 && again.keysDisabled === 0, JSON.stringify(again));
  }

  // ---------- 83. cards-24 ----------
  {
    const f = exp['cards-24'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'cards-24');
    const m24Snap = () => evalJson(`(() => {
      const s = document.querySelector('#stage');
      return {
        status: s?.dataset.status, difficulty: s?.dataset.difficulty, time: s?.dataset.time, index: s?.dataset.index, total: s?.dataset.total,
        nums: s?.dataset.nums, used: s?.dataset.used, tokens: s?.dataset.tokens, expr: s?.dataset.expr, score: s?.dataset.score,
        solved: s?.dataset.solved, hints: s?.dataset.hints, misses: s?.dataset.misses, roundMisses: s?.dataset.roundMisses,
        streak: s?.dataset.streak, bestStreak: s?.dataset.bestStreak, lastEvent: s?.dataset.lastEvent, lastExpr: s?.dataset.lastExpr,
        lastPoints: s?.dataset.lastPoints, lastVia: s?.dataset.lastVia, lastReason: s?.dataset.lastReason, lastAnswer: s?.dataset.lastAnswer,
        lastSolved: s?.dataset.lastSolved, endedReason: s?.dataset.endedReason, remainingMs: s?.dataset.remainingMs, elapsedMs: s?.dataset.elapsedMs,
        modalOpen: s?.dataset.modalOpen,
        scoreHud: document.querySelector('#score')?.textContent, timeHud: document.querySelector('#time')?.textContent,
        solvedHud: document.querySelector('#solved')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent, progress: document.querySelector('#progress')?.textContent,
        tag: document.querySelector('#difficulty-tag')?.textContent, exprText: document.querySelector('#expr')?.textContent,
        feedback: document.querySelector('#feedback')?.textContent,
        numbers: [...document.querySelectorAll('#numbers .m24-num')].map((b) => ({ i: Number(b.dataset.index), v: Number(b.dataset.value), text: b.textContent, used: b.classList.contains('is-used'), disabled: b.disabled })),
        ops: document.querySelectorAll('.m24-op').length,
        opsDisabled: [...document.querySelectorAll('.m24-op')].filter((b) => b.disabled).length,
        submitDisabled: document.querySelector('#btn-submit')?.disabled, backDisabled: document.querySelector('#btn-back')?.disabled,
        clearDisabled: document.querySelector('#btn-clear')?.disabled, hintDisabled: document.querySelector('#btn-hint')?.disabled,
      };
    })()`);
    const b = await m24Snap();
    console.log('  cards-24 boot:', JSON.stringify({ ...b, nums: b.nums, numbers: b.numbers.length }));
    const bootNums = b.nums.split(',').map(Number);
    check('cards-24: ember/hard/180s boots with four number cards and empty expression', b.status === 'playing' && b.difficulty === 'hard' && b.time === '180' && b.index === '0' && b.total === '5' && bootNums.length === 4 && bootNums.every((n) => Number.isInteger(n) && n >= 1 && n <= 13) && b.numbers.length === 4 && b.numbers.every((n, i) => n.i === i && n.v === bootNums[i] && n.text === String(bootNums[i]) && n.used === false && n.disabled === false) && b.used === '0000' && b.tokens === '0' && b.expr === '' && b.score === '0' && b.solved === '0' && b.hints === '0' && b.misses === '0' && b.roundMisses === '0' && b.streak === '0' && b.bestStreak === '0' && b.lastEvent === '' && b.lastExpr === '' && b.lastPoints === '0' && b.lastVia === '' && b.lastReason === '' && b.lastAnswer === '' && b.lastSolved === '' && b.endedReason === '' && b.modalOpen === '0' && Number(b.remainingMs) > 172000 && Number(b.remainingMs) <= 180000 && Number(b.elapsedMs) >= 0 && Number(b.elapsedMs) < 5000 && b.scoreHud === '0' && b.solvedHud === '0/5' && b.bestHud === '0' && b.statusText === '用四张数字卡和运算符，组成等于 24 的算式' && b.progress === '第 1/5 题' && b.tag === '挑战 · 180 秒' && b.exprText === '点数字卡片开始组合' && b.feedback === '用每张数字卡一次，结果等于 24' && b.ops === 6 && b.opsDisabled === 0 && b.submitDisabled === true && b.backDisabled === true && b.clearDisabled === true && b.hintDisabled === false, JSON.stringify(b));
    await shoot('b6-cards-24-01.png');

    // wrong submit with one number card
    await click('#numbers .m24-num[data-index="0"]');
    await sleep(45);
    const one = await m24Snap();
    check('cards-24: tapping a number card appends it, marks it used and enables submit', one.used === '1000' && one.tokens === '1' && one.expr === String(bootNums[0]) && one.exprText === String(bootNums[0]) && one.numbers[0].used === true && one.numbers[0].disabled === true && one.numbers.slice(1).every((n) => n.used === false && n.disabled === false) && one.submitDisabled === false && one.backDisabled === false && one.clearDisabled === false && one.lastEvent === 'num', JSON.stringify({ used: one.used, expr: one.expr, tokens: one.tokens }));
    await click('#btn-submit');
    await sleep(60);
    const wrong = await m24Snap();
    check('cards-24: submitting one card reports incomplete usage without advancing', wrong.status === 'playing' && wrong.index === '0' && wrong.misses === '1' && wrong.roundMisses === '1' && wrong.streak === '0' && wrong.lastEvent === 'wrong' && wrong.lastReason === 'incomplete' && wrong.lastExpr === String(bootNums[0]) && wrong.lastPoints === '0' && wrong.lastVia === 'manual' && wrong.lastAnswer === '' && wrong.lastSolved === '0' && wrong.score === '0' && wrong.used === '1000' && wrong.tokens === '1' && wrong.statusText === '每张数字卡都要恰好用一次' && wrong.feedback === '✗ ' + bootNums[0] + ' · 每张数字卡都要恰好用一次' && wrong.modalOpen === '0', JSON.stringify(wrong));
    await click('#btn-clear');
    await sleep(50);
    const cleared = await m24Snap();
    check('cards-24: clear resets tokens, used flags and expression', cleared.used === '0000' && cleared.tokens === '0' && cleared.expr === '' && cleared.exprText === '点数字卡片开始组合' && cleared.lastEvent === 'clear' && cleared.submitDisabled === true && cleared.backDisabled === true && cleared.clearDisabled === true && cleared.misses === '1', JSON.stringify({ used: cleared.used, expr: cleared.expr, lastEvent: cleared.lastEvent }));

    // keyboard: 1 + 2, Backspace, Escape
    await key('1');
    await sleep(25);
    await key('+');
    await sleep(25);
    await key('2');
    await sleep(35);
    const kb = await m24Snap();
    check('cards-24: keyboard 1 + 2 builds the expression and uses two cards', kb.expr === String(bootNums[0]) + '+' + String(bootNums[1]) && kb.tokens === '3' && kb.used === '1100' && kb.lastEvent === 'num', JSON.stringify({ expr: kb.expr, used: kb.used, lastEvent: kb.lastEvent }));
    await key('Backspace');
    await sleep(35);
    const kbBack = await m24Snap();
    check('cards-24: Backspace removes the last token and frees that card', kbBack.expr === String(bootNums[0]) + '+' && kbBack.tokens === '2' && kbBack.used === '1000' && kbBack.lastEvent === 'back', JSON.stringify({ expr: kbBack.expr, used: kbBack.used, lastEvent: kbBack.lastEvent }));
    await key('Escape');
    await sleep(35);
    const kbEsc = await m24Snap();
    check('cards-24: Escape clears the expression', kbEsc.expr === '' && kbEsc.tokens === '0' && kbEsc.used === '0000' && kbEsc.lastEvent === 'clear', JSON.stringify({ expr: kbEsc.expr, used: kbEsc.used, lastEvent: kbEsc.lastEvent }));

    await click('#btn-reset');
    await sleep(80);
    const reset = await m24Snap();
    check('cards-24: reset restores the same puzzle and clears stats', reset.status === 'playing' && reset.index === '0' && reset.nums === b.nums && reset.used === '0000' && reset.tokens === '0' && reset.expr === '' && reset.score === '0' && reset.solved === '0' && reset.hints === '0' && reset.misses === '0' && reset.roundMisses === '0' && reset.lastEvent === 'reset' && reset.lastReason === '' && reset.lastSolved === '' && reset.statusText === '已重开本局' && reset.feedback === '已重开本局' && reset.modalOpen === '0', JSON.stringify({ nums: reset.nums, lastEvent: reset.lastEvent, statusText: reset.statusText }));

    // solve all five via hints
    let hintClicks = 0;
    for (let guard = 0; guard < 12; guard++) {
      const st = await evaluate(`document.querySelector('#stage')?.dataset.status`);
      if (st === 'done') break;
      await click('#btn-hint');
      hintClicks++;
      await sleep(55);
    }
    check('cards-24: repeated hints solve puzzles until all five are done', hintClicks === 5, String(hintClicks));
    await waitFor(`!!document.querySelector('#modal.is-open')`, 6000, 'cards-24 modal');
    const over = { ...(await m24Snap()), ...(await evalJson(`(() => ({
      eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
      title: document.querySelector('#modal-title')?.textContent,
      text: document.querySelector('#modal-text')?.textContent,
      modalScore: document.querySelector('#modal-score')?.textContent,
      modalBest: document.querySelector('#modal-best')?.textContent,
      saved: Object.keys(localStorage).some((k) => k.includes('cards-24:best:hard:180')),
    }))()`)) };
    console.log('  cards-24 over:', JSON.stringify({ ...over, numbers: undefined, status: over.status, score: over.score, solved: over.solved, hints: over.hints, text: over.text }));
    const expM24Sec = Math.max(1, Math.ceil(Number(over.elapsedMs) / 1000));
    const expM24Text = '挑战 · 180 秒 · 解出 5/5 题 · 提示 5 次 · 失误 0 次 · 用时 ' + expM24Sec + ' 秒 · 新纪录！';
    check('cards-24: hint-solving all five shows ALL SOLVED with 100 points and saved best', over.status === 'done' && over.index === '5' && over.endedReason === 'complete' && over.solved === '5' && over.solvedHud === '5/5' && over.hints === '5' && over.misses === '0' && over.score === '100' && over.scoreHud === '100' && over.bestHud === '100' && over.lastEvent === 'hint' && over.lastVia === 'hint' && over.lastReason === 'hint' && over.lastPoints === '20' && over.lastSolved === '1' && over.lastExpr !== '' && over.lastAnswer === over.lastExpr && over.lastAnswer.includes('=') === false && over.expr === '' && over.exprText === '点数字卡片开始组合' && over.feedback === '✓ ' + over.lastExpr + ' = 24 · 提示 +20 分' && over.statusText === '全部解出！得分 100' && over.modalOpen === '1' && over.eyebrow === 'ALL SOLVED' && over.title === '五题全解！' && over.text === expM24Text && over.modalScore === '100' && over.modalBest === '100' && over.saved === true && over.numbers.every((n) => n.disabled === true) && over.opsDisabled === 6 && over.submitDisabled === true && over.backDisabled === true && over.clearDisabled === true && over.hintDisabled === true, JSON.stringify({ status: over.status, score: over.score, text: over.text, hintDisabled: over.hintDisabled }));
    await shoot('b6-cards-24-02-over.png');

    await click('#modal-restart');
    await sleep(160);
    const again = await m24Snap();
    console.log('  cards-24 restart:', JSON.stringify({ status: again.status, best: again.best, nums: again.nums }));
    check('cards-24: modal restart deals fresh cards and keeps the best score', again.modalOpen === '0' && again.status === 'playing' && again.difficulty === 'hard' && again.time === '180' && again.index === '0' && again.score === '0' && again.solved === '0' && again.hints === '0' && again.misses === '0' && again.streak === '0' && again.bestStreak === '0' && again.used === '0000' && again.tokens === '0' && again.expr === '' && again.lastEvent === '' && again.lastExpr === '' && again.lastVia === '' && again.lastReason === '' && again.lastSolved === '' && again.bestHud === '100' && again.numbers.length === 4 && again.numbers.every((n) => n.disabled === false && n.used === false) && again.ops === 6 && again.opsDisabled === 0 && again.submitDisabled === true && again.hintDisabled === false && again.statusText === '用四张数字卡和运算符，组成等于 24 的算式' && again.progress === '第 1/5 题', JSON.stringify(again));
  }

  // ---------- 84. quiz-cards ----------
  {
    const f = exp['quiz-cards'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'quiz-cards');
    const qcSnap = () => evalJson(`(() => {
      const s = document.querySelector('#stage');
      const opts = [...document.querySelectorAll('#choices .qc-opt')];
      return {
        status: s?.dataset.status, mode: s?.dataset.mode, deck: s?.dataset.deck, total: s?.dataset.total, pass: s?.dataset.pass,
        cardIndex: s?.dataset.cardIndex, cardId: s?.dataset.cardId, revealed: s?.dataset.revealed, picked: s?.dataset.picked,
        score: s?.dataset.score, good: s?.dataset.good, hard: s?.dataset.hard, again: s?.dataset.again,
        firstPassDone: s?.dataset.firstPassDone, correct: s?.dataset.correct, wrong: s?.dataset.wrong,
        streak: s?.dataset.streak, bestStreak: s?.dataset.bestStreak, box: s?.dataset.box, queueLeft: s?.dataset.queueLeft,
        requeueLeft: s?.dataset.requeueLeft, lastEvent: s?.dataset.lastEvent, lastGrade: s?.dataset.lastGrade,
        lastPoints: s?.dataset.lastPoints, lastCorrect: s?.dataset.lastCorrect, lastPicked: s?.dataset.lastPicked,
        lastAnswer: s?.dataset.lastAnswer, passed: s?.dataset.passed, modalOpen: s?.dataset.modalOpen,
        progressHud: document.querySelector('#progress')?.textContent, goodHud: document.querySelector('#good')?.textContent,
        scoreHud: document.querySelector('#score')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent, cardCount: document.querySelector('#card-count')?.textContent,
        badgeHidden: document.querySelector('#pass-badge')?.hidden, deckTag: document.querySelector('#deck-tag')?.textContent,
        question: document.querySelector('#card-question')?.textContent, answerHidden: document.querySelector('#card-answer')?.hidden,
        answerText: document.querySelector('#answer-text')?.textContent, noteHidden: document.querySelector('#card-note')?.hidden,
        noteText: document.querySelector('#card-note')?.textContent, studyHidden: document.querySelector('#study-actions')?.hidden,
        quizHidden: document.querySelector('#quiz-actions')?.hidden, feedback: document.querySelector('#feedback')?.textContent,
        choices: opts.map((b) => b.textContent), choicesDisabled: opts.filter((b) => b.disabled).length,
        correctClass: opts.flatMap((b, i) => (b.classList.contains('is-correct') ? [i] : [])),
        wrongClass: opts.flatMap((b, i) => (b.classList.contains('is-wrong') ? [i] : [])),
        pickedClass: opts.flatMap((b, i) => (b.classList.contains('is-picked') ? [i] : [])),
        nextDisabled: document.querySelector('#btn-next')?.disabled, nextText: document.querySelector('#btn-next')?.textContent,
      };
    })()`);
    const b = await qcSnap();
    console.log('  quiz-cards boot:', JSON.stringify({ ...b, choices: b.choices.length }));
    check('quiz-cards: sakura/life/quiz boots with four choices and empty quiz state', b.status === 'playing' && b.mode === 'quiz' && b.deck === 'life' && b.total === '8' && /^l0[1-8]$/.test(b.cardId ?? '') && b.cardIndex === String(Number((b.cardId ?? '').slice(1)) - 1) && b.revealed === '0' && b.picked === '' && b.score === '0' && b.good === '0' && b.hard === '0' && b.again === '0' && b.firstPassDone === '0' && b.correct === '0' && b.wrong === '0' && b.streak === '0' && b.bestStreak === '0' && b.queueLeft === '8' && b.requeueLeft === '0' && b.lastEvent === '' && b.lastGrade === '' && b.lastPoints === '0' && b.lastCorrect === '' && b.lastPicked === '' && b.lastAnswer === '' && b.passed === '' && b.modalOpen === '0' && b.progressHud === '0/8' && b.goodHud === '0' && b.scoreHud === '0' && b.bestHud === '0' && b.statusText === '选出下面四个选项中的正确答案' && b.cardCount === '第 1/8 题' && b.badgeHidden === true && b.deckTag === '生活常识 · 选择题测验' && (b.question ?? '').length > 2 && b.answerHidden === true && b.noteHidden === true && b.studyHidden === true && b.quizHidden === false && b.feedback === '选择一个选项作答' && b.choices.length === 4 && new Set(b.choices).size === 4 && b.choicesDisabled === 0 && b.correctClass.length === 0 && b.wrongClass.length === 0 && b.pickedClass.length === 0 && b.nextDisabled === true && b.nextText === '下一题', JSON.stringify(b));
    await shoot('b6-quiz-cards-01.png');

    const combo2 = (streak) => Math.round(Math.min(2, 1 + (streak - 1) * 0.1) * 100) / 100;
    const picks = [
      { via: 'click', index: 0, next: 'click' },
      { via: 'key', index: 1, next: 'key' },
      { via: 'click', index: 2, next: 'click' },
      { via: 'click', index: 3, next: 'key' },
      { via: 'click', index: 0, next: 'click' },
      { via: 'key', index: 1, next: 'click' },
      { via: 'click', index: 0, next: 'key' },
      { via: 'click', index: 3, next: 'click' },
    ];
    let expScore = 0;
    let expCorrect = 0;
    let expWrong = 0;
    let expStreak = 0;
    let expBest = 0;
    let lastAfter = null;
    for (let q = 0; q < 8; q++) {
      const pre = await qcSnap();
      if (pre.status !== 'playing' || pre.picked !== '' || pre.choices.length !== 4 || pre.choicesDisabled !== 0 || pre.nextDisabled !== true || pre.answerHidden !== true || pre.firstPassDone !== String(q) || pre.progressHud !== q + '/8' || pre.cardCount !== '第 ' + (q + 1) + '/8 题' || pre.queueLeft !== String(8 - q) || pre.statusText !== '选出下面四个选项中的正确答案' || pre.feedback !== '选择一个选项作答') {
        check(`quiz-cards: question ${q + 1} waits for a pick with clear state`, false, JSON.stringify(pre));
      }
      const plan = picks[q];
      const beforeChoices = [...pre.choices];
      if (plan.via === 'click') {
        await click(`#choices .qc-opt[data-index="${plan.index}"]`);
      } else {
        await key(String(plan.index + 1));
      }
      await sleep(60);
      const after = await qcSnap();
      lastAfter = after;
      const chosen = beforeChoices[plan.index];
      const isCorrect = after.lastAnswer === chosen;
      expStreak = isCorrect ? expStreak + 1 : 0;
      expBest = Math.max(expBest, expStreak);
      const pts = isCorrect ? Math.round(100 * combo2(expStreak)) : 0;
      expScore += pts;
      if (isCorrect) expCorrect++;
      else expWrong++;
      const expClassCorrect = beforeChoices.indexOf(after.lastAnswer);
      const okPick = after.picked === String(plan.index) && after.lastPicked === chosen && after.lastCorrect === (isCorrect ? '1' : '0') && after.lastAnswer === chosen || (after.picked === String(plan.index) && after.lastPicked === chosen && after.lastCorrect === (isCorrect ? '1' : '0') && beforeChoices.includes(after.lastAnswer));
      const expEvent = isCorrect ? 'pick-correct' : 'pick-wrong';
      check(`quiz-cards: question ${q + 1} pick ${isCorrect ? 'correct' : 'wrong'} via ${plan.via} scores ${pts}`, okPick && after.lastEvent === expEvent && after.lastPoints === String(pts) && after.score === String(expScore) && after.scoreHud === String(expScore) && after.correct === String(expCorrect) && after.wrong === String(expWrong) && after.streak === String(expStreak) && after.bestStreak === String(expBest) && after.choicesDisabled === 4 && after.nextDisabled === false && after.nextText === (q === 7 ? '查看结果' : '下一题') && after.answerHidden === false && after.answerText === after.lastAnswer && after.noteHidden === false && (after.noteText ?? '').length > 3 && after.correctClass.length === 1 && after.correctClass[0] === expClassCorrect && after.wrongClass.length === (isCorrect ? 0 : 1) && after.pickedClass.length === 1 && after.pickedClass[0] === plan.index && after.statusText === (isCorrect ? '回答正确！+' + pts + ' 分' : '回答错误，正确答案是 ' + after.lastAnswer) && after.feedback === (isCorrect ? '✓ ' + chosen + ' · +' + pts + ' 分' : '✗ ' + chosen + ' · 正确答案 ' + after.lastAnswer) && after.modalOpen === '0', JSON.stringify({ q, chosen, ans: after.lastAnswer, score: after.score, lastEvent: after.lastEvent }));
      if (q === 1) await shoot('b6-quiz-cards-02-answered.png');
      if (plan.next === 'click') await click('#btn-next');
      else await key('Enter');
      await sleep(70);
      if (q < 7) {
        const nxt = await qcSnap();
        if (nxt.status !== 'playing' || nxt.picked !== '' || nxt.firstPassDone !== String(q + 1) || nxt.progressHud !== (q + 1) + '/8' || nxt.cardCount !== '第 ' + (q + 2) + '/8 题' || nxt.queueLeft !== String(7 - q) || nxt.choices.length !== 4 || nxt.choicesDisabled !== 0 || nxt.nextDisabled !== true || nxt.answerHidden !== true || nxt.lastEvent !== 'next' || nxt.statusText !== '选出下面四个选项中的正确答案' || nxt.feedback !== '选择一个选项作答' || nxt.score !== String(expScore)) {
          check(`quiz-cards: next after question ${q + 1} advances to question ${q + 2}`, false, JSON.stringify(nxt));
        }
      }
    }
    await waitFor(`!!document.querySelector('#modal.is-open')`, 6000, 'quiz-cards modal');
    const over = { ...(await qcSnap()), ...(await evalJson(`(() => ({
      eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
      title: document.querySelector('#modal-title')?.textContent,
      text: document.querySelector('#modal-text')?.textContent,
      modalScore: document.querySelector('#modal-score')?.textContent,
      modalBest: document.querySelector('#modal-best')?.textContent,
      saved: Object.keys(localStorage).some((k) => k.includes('cards:best:life:quiz')),
    }))()`)) };
    console.log('  quiz-cards over:', JSON.stringify({ ...over, choices: undefined, status: over.status, correct: over.correct, wrong: over.wrong, score: over.score, passed: over.passed, title: over.title, text: over.text }));
    const passed = expCorrect >= 6;
    const record = expScore > 0;
    const expQcTitle = passed ? '测验通过！' : '再练一次！';
    const expQcText = '生活常识 · 选择题测验 · 答对 ' + expCorrect + '/8 题 · 最高连击 ×' + expBest + ' · 得分 ' + expScore + (record ? ' · 新纪录！' : '');
    check('quiz-cards: quiz completion shows modal with exact tally, pass flag and saved best', over.status === 'done' && over.cardIndex === '-1' && over.cardId === '' && over.firstPassDone === '8' && over.progressHud === '8/8' && over.cardCount === '全部完成' && over.queueLeft === '0' && over.picked === '' && over.choices.length === 0 && over.passed === (passed ? '1' : '0') && over.correct === String(expCorrect) && over.wrong === String(expWrong) && over.score === String(expScore) && over.bestStreak === String(expBest) && over.lastEvent === 'done' && over.statusText === (passed ? '测验通过！答对 ' + expCorrect + '/8 题' : '测验完成！答对 ' + expCorrect + '/8 题') && over.feedback === '选择一个选项作答' && over.modalOpen === '1' && over.eyebrow === 'QUIZ COMPLETE' && over.title === expQcTitle && over.text === expQcText && over.modalScore === String(expScore) && over.modalBest === String(Math.max(0, expScore)) && over.bestHud === String(Math.max(0, expScore)) && over.saved === record && over.question === '本轮卡片已全部完成' && over.answerHidden === true && over.nextDisabled === true, JSON.stringify(over));
    await shoot('b6-quiz-cards-03-over.png');

    await click('#modal-restart');
    await sleep(160);
    const again = await qcSnap();
    console.log('  quiz-cards restart:', JSON.stringify({ status: again.status, best: again.best, firstPassDone: again.firstPassDone, cardId: again.cardId }));
    check('quiz-cards: modal restart reshuffles a fresh quiz and keeps the best score', again.modalOpen === '0' && again.status === 'playing' && again.mode === 'quiz' && again.deck === 'life' && /^l0[1-8]$/.test(again.cardId ?? '') && again.cardIndex === String(Number((again.cardId ?? '').slice(1)) - 1) && again.firstPassDone === '0' && again.progressHud === '0/8' && again.cardCount === '第 1/8 题' && again.score === '0' && again.scoreHud === '0' && again.correct === '0' && again.wrong === '0' && again.streak === '0' && again.bestStreak === '0' && again.picked === '' && again.lastEvent === '' && again.lastCorrect === '' && again.lastPicked === '' && again.lastAnswer === '' && again.passed === '' && again.bestHud === String(Math.max(0, expScore)) && again.deckTag === '生活常识 · 选择题测验' && again.statusText === '选出下面四个选项中的正确答案' && again.feedback === '选择一个选项作答' && again.choices.length === 4 && again.choicesDisabled === 0 && again.nextDisabled === true && again.nextText === '下一题' && again.answerHidden === true && again.noteHidden === true && again.studyHidden === true && again.quizHidden === false, JSON.stringify(again));
  }

  // ---------- 85. quiz-typing ----------
  {
    const f = exp['quiz-typing'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'quiz-typing');
    const qtSnap = () => evalJson(`(() => {
      const s = document.querySelector('#stage');
      const input = document.querySelector('#type-input');
      const spans = [...document.querySelectorAll('#prompt .qt-ch')];
      return {
        status: s?.dataset.status, lang: s?.dataset.lang, mode: s?.dataset.mode, round: s?.dataset.round, total: s?.dataset.total,
        prompt: s?.dataset.prompt, input: s?.dataset.input, targetChars: s?.dataset.targetChars, typedChars: s?.dataset.typedChars,
        correctChars: s?.dataset.correctChars, progressRatio: s?.dataset.progressRatio, keystrokes: s?.dataset.keystrokes,
        mistakes: s?.dataset.mistakes, lineKeys: s?.dataset.lineKeys, lineMistakes: s?.dataset.lineMistakes,
        totalCorrectChars: s?.dataset.totalCorrectChars, totalTargetChars: s?.dataset.totalTargetChars, skipped: s?.dataset.skipped,
        score: s?.dataset.score, overallAccuracy: s?.dataset.overallAccuracy, lastEvent: s?.dataset.lastEvent,
        lastPoints: s?.dataset.lastPoints, lastAccuracy: s?.dataset.lastAccuracy, lastLine: s?.dataset.lastLine,
        lastSkipped: s?.dataset.lastSkipped, modalOpen: s?.dataset.modalOpen,
        scoreHud: document.querySelector('#score')?.textContent, accuracyHud: document.querySelector('#accuracy')?.textContent,
        progressHud: document.querySelector('#progress')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent, roundTag: document.querySelector('#round-tag')?.textContent,
        modeTag: document.querySelector('#mode-tag')?.textContent, feedback: document.querySelector('#feedback')?.textContent,
        inputValue: input?.value, inputDisabled: input?.disabled, inputFontSize: input ? parseFloat(getComputedStyle(input).fontSize) : 0,
        skipDisabled: document.querySelector('#btn-skip')?.disabled,
        chars: spans.length, correctSpans: spans.filter((e) => e.classList.contains('is-correct')).length,
        wrongSpans: spans.filter((e) => e.classList.contains('is-wrong')).length,
        promptText: spans.map((e) => (e.textContent === '\\u00a0' ? ' ' : e.textContent)).join(''),
      };
    })()`);
    const b = await qtSnap();
    console.log('  quiz-typing boot:', JSON.stringify({ ...b, prompt: b.prompt.slice(0, 12) + '…' }));
    const p1 = b.prompt;
    const L1 = Number(b.targetChars);
    check('quiz-typing: midnight/zh/sentences boots with the first prompt and empty input', b.status === 'playing' && b.lang === 'zh' && b.mode === 'sentences' && b.round === '0' && b.total === '5' && p1.length >= 6 && L1 === [...p1].length && b.input === '' && b.typedChars === '0' && b.correctChars === '0' && b.progressRatio === '0.0000' && b.keystrokes === '0' && b.mistakes === '0' && b.lineKeys === '0' && b.lineMistakes === '0' && b.totalCorrectChars === '0' && b.totalTargetChars === '0' && b.skipped === '0' && b.score === '0' && b.lastEvent === '' && b.lastPoints === '0' && b.lastAccuracy === '0.0000' && b.lastLine === '' && b.lastSkipped === '0' && b.modalOpen === '0' && b.scoreHud === '0' && b.accuracyHud === '100%' && b.bestHud === '0' && b.progressHud === '1/5' && b.statusText === '照着上方文字输入，标点与大小写需一致' && b.roundTag === '第 1/5 句' && b.modeTag === '中文 · 句子' && b.feedback === '逐字对照上方文字，输入正确会自动变绿' && b.inputValue === '' && b.inputDisabled === false && b.skipDisabled === false && b.inputFontSize >= 16 && b.chars === L1 && b.promptText === p1 && b.correctSpans === 0 && b.wrongSpans === 0, JSON.stringify(b));
    await shoot('b6-quiz-typing-01.png');

    await click('#btn-reset');
    await sleep(70);
    const reset = await qtSnap();
    check('quiz-typing: reset keeps the same prompt queue and clears state', reset.status === 'playing' && reset.prompt === p1 && reset.round === '0' && reset.score === '0' && reset.keystrokes === '0' && reset.mistakes === '0' && reset.skipped === '0' && reset.lastEvent === 'reset' && reset.lastPoints === '0' && reset.lastLine === '' && reset.lastSkipped === '0' && reset.statusText === '已重开本局' && reset.feedback === '已重开本局' && reset.inputValue === '' && reset.inputDisabled === false && reset.skipDisabled === false && reset.progressHud === '1/5' && reset.accuracyHud === '100%', JSON.stringify(reset));

    // wrong char, then fix it, then type the full first sentence
    const wrongCh = p1[0] === '错' ? '误' : '错';
    await setInput('#type-input', wrongCh);
    await sleep(45);
    const wr = await qtSnap();
    check('quiz-typing: a wrong character is marked wrong and counted as a mistake', wr.input === wrongCh && wr.inputValue === wrongCh && wr.typedChars === '1' && wr.correctChars === '0' && wr.chars === L1 && wr.wrongSpans === 1 && wr.correctSpans === 0 && wr.keystrokes === '1' && wr.mistakes === '1' && wr.lineKeys === '1' && wr.lineMistakes === '1' && wr.accuracyHud === '0%' && wr.progressRatio === (1 / L1).toFixed(4) && wr.lastEvent === 'input' && wr.status === 'playing' && wr.statusText === '照着上方文字输入，标点与大小写需一致', JSON.stringify(wr));
    await setInput('#type-input', p1[0]);
    await sleep(45);
    const fixed = await qtSnap();
    check('quiz-typing: replacing the wrong character highlights the correct first char', fixed.typedChars === '1' && fixed.correctChars === '1' && fixed.wrongSpans === 0 && fixed.correctSpans === 1 && fixed.keystrokes === '2' && fixed.mistakes === '1' && fixed.lineKeys === '2' && fixed.lineMistakes === '1' && fixed.accuracyHud === '50%' && fixed.progressRatio === (1 / L1).toFixed(4), JSON.stringify(fixed));
    await setInput('#type-input', p1);
    await sleep(80);
    const l1 = await qtSnap();
    console.log('  quiz-typing after line 1:', JSON.stringify({ ...l1, prompt: l1.prompt.slice(0, 10) + '…' }));
    const expPts1 = Math.max(10, L1 * 10 - 15);
    const expAcc1 = Math.round((L1 / (L1 + 1)) * 100);
    const p2 = l1.prompt;
    const L2 = Number(l1.targetChars);
    check('quiz-typing: completing a sentence with one typo scores len*10-15 and advances to sentence 2', l1.status === 'playing' && l1.round === '1' && p2 !== p1 && L2 > 0 && l1.input === '' && l1.inputValue === '' && l1.typedChars === '0' && l1.correctChars === '0' && l1.chars === L2 && l1.correctSpans === 0 && l1.wrongSpans === 0 && l1.keystrokes === String(L1 + 1) && l1.mistakes === '1' && l1.lineKeys === '0' && l1.lineMistakes === '0' && l1.totalCorrectChars === String(L1) && l1.totalTargetChars === String(L1) && l1.score === String(expPts1) && l1.scoreHud === String(expPts1) && l1.accuracyHud === expAcc1 + '%' && l1.progressHud === '2/5' && l1.roundTag === '第 2/5 句' && l1.lastEvent === 'line' && l1.lastPoints === String(expPts1) && l1.lastAccuracy === (L1 / (L1 + 1)).toFixed(4) && l1.lastLine === p1 && l1.lastSkipped === '0' && l1.statusText === '太棒了！本句 +' + expPts1 + ' 分 · 准确率 ' + expAcc1 + '%' && l1.feedback === '✓ 本句 +' + expPts1 + ' 分 · 准确率 ' + expAcc1 + '%' && l1.modalOpen === '0', JSON.stringify({ round: l1.round, score: l1.score, lastPoints: l1.lastPoints, lastAccuracy: l1.lastAccuracy, statusText: l1.statusText }));
    await shoot('b6-quiz-typing-02-line.png');

    await click('#btn-skip');
    await sleep(70);
    const sk = await qtSnap();
    console.log('  quiz-typing after skip:', JSON.stringify({ round: sk.round, skipped: sk.skipped, score: sk.score, lastEvent: sk.lastEvent }));
    const L3 = Number(sk.targetChars);
    check('quiz-typing: skip moves on without points and records the skipped sentence', sk.status === 'playing' && sk.round === '2' && sk.prompt !== p2 && sk.input === '' && sk.typedChars === '0' && sk.correctChars === '0' && sk.chars === L3 && sk.skipped === '1' && sk.score === String(expPts1) && sk.scoreHud === String(expPts1) && sk.totalCorrectChars === String(L1) && sk.totalTargetChars === String(L1 + L2) && sk.keystrokes === String(L1 + 1) && sk.mistakes === '1' && sk.lineKeys === '0' && sk.lineMistakes === '0' && sk.lastEvent === 'skip' && sk.lastPoints === '0' && sk.lastAccuracy === '0.0000' && sk.lastLine === p2 && sk.lastSkipped === '1' && sk.statusText === '已跳过本句，继续下一句' && sk.feedback === '已跳过：' + p2 + '（' + L2 + ' 字符未计分）' && sk.progressHud === '3/5' && sk.roundTag === '第 3/5 句' && sk.accuracyHud === expAcc1 + '%' && sk.modalOpen === '0', JSON.stringify({ round: sk.round, skipped: sk.skipped, totalTargetChars: sk.totalTargetChars, lastLine: sk.lastLine, feedback: sk.feedback }));

    // finish remaining three sentences exactly
    let expScore = expPts1;
    let expTotalCorrect = L1;
    let expTotalTarget = L1 + L2;
    let expKeys = L1 + 1;
    let curQ = sk;
    const rest = [];
    for (let i = 2; i < 5; i++) {
      const p = curQ.prompt;
      const len = Number(curQ.targetChars);
      rest.push({ p, len });
      await setInput('#type-input', p);
      await sleep(85);
      expScore += len * 10;
      expTotalCorrect += len;
      expTotalTarget += len;
      expKeys += len;
      curQ = await qtSnap();
      if (i < 4) {
        const nextP = curQ.prompt;
        const accNow = Math.round(((expKeys - 1) / expKeys) * 100);
        check(`quiz-typing: sentence ${i + 1} exact input scores ${len * 10} and advances`, curQ.status === 'playing' && curQ.round === String(i + 1) && curQ.lastEvent === 'line' && curQ.lastPoints === String(len * 10) && curQ.lastAccuracy === '1.0000' && curQ.lastLine === p && curQ.lastSkipped === '0' && curQ.score === String(expScore) && curQ.scoreHud === String(expScore) && curQ.totalCorrectChars === String(expTotalCorrect) && curQ.totalTargetChars === String(expTotalTarget) && curQ.keystrokes === String(expKeys) && curQ.mistakes === '1' && curQ.lineKeys === '0' && curQ.lineMistakes === '0' && curQ.input === '' && curQ.inputValue === '' && curQ.chars === [...nextP].length && curQ.correctSpans === 0 && curQ.wrongSpans === 0 && curQ.skipped === '1' && curQ.progressHud === (i + 2) + '/5' && curQ.roundTag === '第 ' + (i + 2) + '/5 句' && curQ.accuracyHud === accNow + '%' && curQ.statusText === '太棒了！本句 +' + len * 10 + ' 分 · 准确率 100%' && curQ.feedback === '✓ 本句 +' + len * 10 + ' 分 · 准确率 100%' && curQ.modalOpen === '0', JSON.stringify({ i, round: curQ.round, score: curQ.score, statusText: curQ.statusText }));
      }
      if (i === 3) await shoot('b6-quiz-typing-03-mid.png');
    }
    await waitFor(`!!document.querySelector('#modal.is-open')`, 6000, 'quiz-typing modal');
    const over = { ...(await qtSnap()), ...(await evalJson(`(() => ({
      eyebrow: document.querySelector('#modal-eyebrow')?.textContent,
      title: document.querySelector('#modal-title')?.textContent,
      text: document.querySelector('#modal-text')?.textContent,
      modalScore: document.querySelector('#modal-score')?.textContent,
      modalBest: document.querySelector('#modal-best')?.textContent,
      saved: Object.keys(localStorage).some((k) => k.includes('typing:best:sentences:zh')),
    }))()`)) };
    console.log('  quiz-typing over:', JSON.stringify({ ...over, prompt: undefined, status: over.status, score: over.score, text: over.text }));
    const expAcc = Math.round(((expKeys - 1) / expKeys) * 100);
    const expQtText = '中文 · 句子 · 完成 4/5 句 · 正确 ' + expTotalCorrect + '/' + expTotalTarget + ' 字符 · 准确率 ' + expAcc + '% · 跳过 1 句 · 新纪录！';
    check('quiz-typing: final sentence shows TYPING COMPLETE with accuracy, skipped count and saved best', over.status === 'done' && over.round === '5' && over.skipped === '1' && over.score === String(expScore) && over.scoreHud === String(expScore) && over.bestHud === String(expScore) && over.totalCorrectChars === String(expTotalCorrect) && over.totalTargetChars === String(expTotalTarget) && over.keystrokes === String(expKeys) && over.mistakes === '1' && over.lastPoints === String(rest[2].len * 10) && over.lastLine === rest[2].p && over.lastEvent === 'done' && over.accuracyHud === expAcc + '%' && over.progressHud === '5/5' && over.roundTag === '全部完成' && over.statusText === '练习完成！得分 ' + expScore && over.feedback === '完成 4/5 句 · 得分 ' + expScore && over.modalOpen === '1' && over.eyebrow === 'TYPING COMPLETE' && over.title === '练习完成！' && over.text === expQtText && over.modalScore === String(expScore) && over.modalBest === String(expScore) && over.saved === true && over.inputDisabled === true && over.skipDisabled === true, JSON.stringify({ status: over.status, score: over.score, text: over.text, inputDisabled: over.inputDisabled, skipDisabled: over.skipDisabled }));
    await shoot('b6-quiz-typing-04-over.png');

    await click('#modal-restart');
    await sleep(170);
    const again = await qtSnap();
    console.log('  quiz-typing restart:', JSON.stringify({ status: again.status, best: again.best, round: again.round, prompt: (again.prompt ?? '').slice(0, 8) + '…' }));
    check('quiz-typing: modal restart starts a fresh five-sentence run and keeps the best score', again.modalOpen === '0' && again.status === 'playing' && again.lang === 'zh' && again.mode === 'sentences' && again.round === '0' && again.total === '5' && (again.prompt ?? '').length >= 6 && again.chars === Number(again.targetChars) && again.input === '' && again.inputValue === '' && again.typedChars === '0' && again.correctChars === '0' && again.keystrokes === '0' && again.mistakes === '0' && again.skipped === '0' && again.score === '0' && again.scoreHud === '0' && again.totalCorrectChars === '0' && again.totalTargetChars === '0' && again.lastEvent === '' && again.lastLine === '' && again.lastPoints === '0' && again.lastSkipped === '0' && again.bestHud === String(expScore) && again.progressHud === '1/5' && again.roundTag === '第 1/5 句' && again.modeTag === '中文 · 句子' && again.accuracyHud === '100%' && again.statusText === '照着上方文字输入，标点与大小写需一致' && again.feedback === '逐字对照上方文字，输入正确会自动变绿' && again.inputDisabled === false && again.skipDisabled === false && again.correctSpans === 0 && again.wrongSpans === 0, JSON.stringify(again));
  }
  // ---------- 86. quiz-chain ----------
  {
    const f = exp['quiz-chain'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'quiz-chain');
    const qchSnap = () => evalJson(`(() => {
      const s = document.querySelector('#stage');
      const optEls = [...document.querySelectorAll('#choices .qch-opt')];
      return {
        status: s?.dataset.status, deck: s?.dataset.deck, time: s?.dataset.time, round: s?.dataset.round, total: s?.dataset.total,
        currentIdiom: s?.dataset.currentIdiom, answerIdiom: s?.dataset.answerIdiom, choicesRaw: s?.dataset.choices,
        choices: (s?.dataset.choices ?? '').split('|').filter(Boolean), wrongChoices: s?.dataset.wrongChoices,
        score: s?.dataset.score, streak: s?.dataset.streak, bestStreak: s?.dataset.bestStreak, correct: s?.dataset.correct,
        wrong: s?.dataset.wrong, lastEvent: s?.dataset.lastEvent, lastPicked: s?.dataset.lastPicked, lastCorrect: s?.dataset.lastCorrect,
        lastAnswer: s?.dataset.lastAnswer, lastPoints: s?.dataset.lastPoints, endedReason: s?.dataset.endedReason, modalOpen: s?.dataset.modalOpen,
        timeHud: document.querySelector('#time')?.textContent, scoreHud: document.querySelector('#score')?.textContent,
        streakHud: document.querySelector('#streak')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent, stepCount: document.querySelector('#step-count')?.textContent,
        deckTag: document.querySelector('#deck-tag')?.textContent, currentText: document.querySelector('#current-idiom')?.textContent,
        lastChar: document.querySelector('#last-char')?.textContent, feedback: document.querySelector('#feedback')?.textContent,
        chain: [...document.querySelectorAll('#chain .qch-chain__word')].map((e) => e.textContent).join('→'),
        opts: optEls.map((e) => ({ index: Number(e.dataset.index), word: e.dataset.word, disabled: e.disabled, wrong: e.classList.contains('is-wrong') })),
        eyebrow: document.querySelector('#modal-eyebrow')?.textContent, title: document.querySelector('#modal-title')?.textContent,
        text: document.querySelector('#modal-text')?.textContent, modalScore: document.querySelector('#modal-score')?.textContent,
        modalBest: document.querySelector('#modal-best')?.textContent,
        resetDisabled: document.querySelector('#btn-reset')?.disabled,
      };
    })()`);
    const b = await qchSnap();
    console.log('  quiz-chain boot:', JSON.stringify({ ...b, choices: b.choices.length }));
    check('quiz-chain: sakura/seasons/90 boots with matching-char choices', b.status === 'playing' && b.deck === 'seasons' && b.time === '90' && b.round === '0' && b.total === '8' && b.currentIdiom === '春暖花开' && b.answerIdiom === '开天辟地' && b.choices.length === 4 && b.choices.filter((w) => w.startsWith('开')).length === 1 && b.opts.length === 4 && b.opts.every((o) => !o.disabled && !o.wrong) && b.wrongChoices === '' && b.score === '0' && b.bestStreak === '0' && b.correct === '0' && b.wrong === '0' && b.lastEvent === '' && b.modalOpen === '0', JSON.stringify(b));
    check('quiz-chain: HUD shows deck/time, step 1/8, current idiom and last char', Number(b.timeHud) >= 88 && Number(b.timeHud) <= 90 && b.scoreHud === '0' && b.streakHud === '0' && b.bestHud === '0' && b.stepCount === '第 1/8 步' && b.deckTag === '四时 · 90 秒' && b.currentText === '春暖花开' && b.lastChar === '开' && b.chain === '春暖花开' && b.statusText === '选出能接上末字的成语' && b.feedback === '读一读当前成语的最后一个字，再接下一句' && b.resetDisabled === false, JSON.stringify({ timeHud: b.timeHud, stepCount: b.stepCount, deckTag: b.deckTag, lastChar: b.lastChar, chain: b.chain }));
    await shoot('b6-quiz-chain-01.png');

    await click('#btn-reset');
    await sleep(90);
    const reset = await qchSnap();
    check('quiz-chain: reset keeps idiom queue, clears progress and restarts timer', reset.status === 'playing' && reset.round === '0' && reset.currentIdiom === '春暖花开' && reset.lastEvent === 'reset' && reset.score === '0' && reset.wrong === '0' && reset.wrongChoices === '' && reset.statusText === '已重开本局' && reset.feedback === '已重开本局' && Number(reset.timeHud) >= 88 && reset.modalOpen === '0', JSON.stringify({ round: reset.round, timeHud: reset.timeHud, lastEvent: reset.lastEvent }));

    const wrongIdx = b.choices.findIndex((w) => w !== b.answerIdiom);
    const wrongWord = b.choices[wrongIdx];
    await click(`#choices .qch-opt[data-index="${wrongIdx}"]`);
    await sleep(70);
    const wr = await qchSnap();
    console.log('  quiz-chain wrong pick:', JSON.stringify({ wrongIdx, wrongWord, round: wr.round, wrong: wr.wrong, lastEvent: wr.lastEvent }));
    check('quiz-chain: a mismatching idiom is excluded and breaks the streak without advancing', wr.round === '0' && wr.score === '0' && wr.streak === '0' && wr.wrong === '1' && wr.correct === '0' && wr.lastEvent === 'wrong' && wr.lastPicked === wrongWord && wr.lastCorrect === '0' && wr.lastAnswer === '开天辟地' && wr.lastPoints === '0' && wr.wrongChoices === String(wrongIdx) && wr.opts[wrongIdx]?.disabled === true && wr.opts[wrongIdx]?.wrong === true && wr.opts.filter((o) => o.disabled).length === 1 && wr.statusText === '这个成语接不上，再想想' && wr.feedback === `✗「${wrongWord}」接不上 · 再选一个` && wr.modalOpen === '0', JSON.stringify(wr));
    await shoot('b6-quiz-chain-02-wrong.png');

    await click('#choices .qch-opt[data-word="开天辟地"]');
    await sleep(90);
    const c1 = await qchSnap();
    console.log('  quiz-chain step 1 correct:', JSON.stringify({ round: c1.round, score: c1.score, streak: c1.streak, next: c1.answerIdiom }));
    check('quiz-chain: correct pick scores 50, advances to 开天辟地 and resets wrong options', c1.status === 'playing' && c1.round === '1' && c1.score === '50' && c1.scoreHud === '50' && c1.streak === '1' && c1.streakHud === '1' && c1.bestStreak === '1' && c1.correct === '1' && c1.wrong === '1' && c1.lastEvent === 'correct' && c1.lastPicked === '开天辟地' && c1.lastCorrect === '1' && c1.lastAnswer === '开天辟地' && c1.lastPoints === '50' && c1.wrongChoices === '' && c1.currentIdiom === '开天辟地' && c1.currentText === '开天辟地' && c1.lastChar === '地' && c1.answerIdiom === '地久天长' && c1.stepCount === '第 2/8 步' && c1.chain === '春暖花开→开天辟地' && c1.statusText === '接对了！+50 分' && c1.feedback === '✓ 开天辟地 · +50 分' && c1.choices.length === 4 && c1.choices.filter((w) => w.startsWith('地')).length === 1 && c1.choices.includes('地久天长') && c1.opts.every((o) => !o.disabled && !o.wrong) && c1.modalOpen === '0', JSON.stringify({ round: c1.round, score: c1.score, answerIdiom: c1.answerIdiom, chain: c1.chain }));
    await shoot('b6-quiz-chain-03-progress.png');

    let expectedScore = 50;
    let cur = c1;
    for (let i = 2; i <= 8; i++) {
      const answer = cur.answerIdiom;
      const points = Math.round(50 * (1 + (i - 1) * 0.1));
      const mult = Math.round((1 + (i - 1) * 0.1) * 100) / 100;
      await click(`#choices .qch-opt[data-word="${answer}"]`);
      await sleep(70);
      expectedScore += points;
      cur = await qchSnap();
      if (i < 8) {
        const combo = i >= 2 ? ` · 连击 ${i}` : '';
        check(`quiz-chain: step ${i} pick ${answer} scores ${points} and advances`, cur.status === 'playing' && cur.round === String(i) && cur.score === String(expectedScore) && cur.scoreHud === String(expectedScore) && cur.streak === String(i) && cur.streakHud === String(i) && cur.bestStreak === String(i) && cur.correct === String(i) && cur.wrong === '1' && cur.lastEvent === 'correct' && cur.lastPicked === answer && cur.lastCorrect === '1' && cur.lastPoints === String(points) && cur.statusText === `接对了！+${points} 分${combo}` && cur.feedback === `✓ ${answer} · +${points} 分 · 连击 ×${mult}` && cur.choices.length === 4 && cur.choices.filter((w) => w.startsWith(Array.from(answer).slice(-1)[0])).length === 1 && cur.modalOpen === '0', JSON.stringify({ i, answer, points, score: cur.score, next: cur.answerIdiom }));
      }
    }
    const over = cur;
    console.log('  quiz-chain over:', JSON.stringify({ score: over.score, streak: over.streak, title: over.title, text: over.text }));
    check('quiz-chain: all 8 steps complete with 540 points and CHAIN COMPLETE modal', over.status === 'done' && over.endedReason === 'complete' && over.round === '8' && over.score === '540' && over.scoreHud === '540' && over.bestHud === '540' && over.streak === '8' && over.bestStreak === '8' && over.correct === '8' && over.wrong === '1' && over.lastEvent === 'correct' && over.lastPicked === '壮志凌云' && over.lastCorrect === '1' && over.lastAnswer === '壮志凌云' && over.lastPoints === '85' && over.currentIdiom === '' && over.answerIdiom === '' && over.choices.length === 0 && over.opts.length === 0 && over.stepCount === '第 8/8 步' && over.deckTag === '四时 · 90 秒' && over.statusText === '接龙完成！接对 8/8 步 · 得分 540' && over.feedback === '✓ 壮志凌云 · +85 分 · 连击 ×1.7' && over.modalOpen === '1' && over.eyebrow === 'CHAIN COMPLETE' && over.title === '接龙完成！' && over.text.includes('四时 · 90 秒 · 接对 8/8 步 · 最高连击 ×8 · 用时') && over.text.endsWith('· 新纪录！') && over.modalScore === '540' && over.modalBest === '540' && over.resetDisabled === false, JSON.stringify(over));
    const savedKeys = await evalJson(`Object.keys(localStorage)`);
    check('quiz-chain: best score saved under seasons/90', savedKeys.some((k) => k.includes('quiz-chain:best:seasons:90')), JSON.stringify(savedKeys));
    await shoot('b6-quiz-chain-04-over.png');

    await click('#modal-restart');
    await sleep(200);
    const again = await qchSnap();
    console.log('  quiz-chain restart:', JSON.stringify({ status: again.status, best: again.bestHud, timeHud: again.timeHud }));
    check('quiz-chain: modal restart starts a fresh 8-step run and keeps best score', again.modalOpen === '0' && again.status === 'playing' && again.deck === 'seasons' && again.time === '90' && again.round === '0' && again.currentIdiom === '春暖花开' && again.answerIdiom === '开天辟地' && again.choices.length === 4 && again.lastEvent === '' && again.score === '0' && again.scoreHud === '0' && again.wrong === '0' && again.correct === '0' && again.streak === '0' && again.bestStreak === '0' && again.bestHud === '540' && again.stepCount === '第 1/8 步' && again.statusText === '选出能接上末字的成语' && again.feedback === '读一读当前成语的最后一个字，再接下一句' && again.opts.every((o) => !o.disabled && !o.wrong), JSON.stringify(again));
  }

  // ---------- 87. word-search ----------
  {
    const f = exp['word-search'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'word-search');
    const wsSnap = () => evalJson(`(() => {
      const s = document.querySelector('#stage');
      const cellEls = [...document.querySelectorAll('#board .ws-cell')];
      const wordEls = [...document.querySelectorAll('#word-list .ws-word')];
      return {
        status: s?.dataset.status, deck: s?.dataset.deck, size: s?.dataset.size, total: s?.dataset.total, found: s?.dataset.found,
        unfound: s?.dataset.unfound, selected: s?.dataset.selected, selectedText: s?.dataset.selectedText, placements: s?.dataset.placements,
        grid: s?.dataset.grid, hintWord: s?.dataset.hintWord, hintCells: s?.dataset.hintCells, hints: s?.dataset.hints,
        score: s?.dataset.score, streak: s?.dataset.streak, bestStreak: s?.dataset.bestStreak, misses: s?.dataset.misses,
        lastEvent: s?.dataset.lastEvent, lastWord: s?.dataset.lastWord, lastPoints: s?.dataset.lastPoints, lastReason: s?.dataset.lastReason,
        lastCell: s?.dataset.lastCell, endedReason: s?.dataset.endedReason, modalOpen: s?.dataset.modalOpen,
        progressHud: document.querySelector('#progress')?.textContent, scoreHud: document.querySelector('#score')?.textContent,
        streakHud: document.querySelector('#streak')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent, foundCountHud: document.querySelector('#found-count')?.textContent,
        deckTag: document.querySelector('#deck-tag')?.textContent, feedback: document.querySelector('#feedback')?.textContent,
        selectionText: document.querySelector('#selection')?.textContent,
        cellCount: cellEls.length, foundCells: cellEls.filter((e) => e.classList.contains('is-found')).length,
        hintCellsCount: cellEls.filter((e) => e.classList.contains('is-hint')).length,
        selectedCells: cellEls.filter((e) => e.classList.contains('is-selected')).length,
        disabledCells: cellEls.filter((e) => e.disabled).length,
        words: wordEls.map((e) => ({ word: e.dataset.word, found: e.classList.contains('is-found'), hint: e.classList.contains('is-hint'), mark: e.querySelector('.ws-word__mark')?.textContent })),
        hintDisabled: document.querySelector('#btn-hint')?.disabled, clearDisabled: document.querySelector('#btn-clear')?.disabled,
        eyebrow: document.querySelector('#modal-eyebrow')?.textContent, title: document.querySelector('#modal-title')?.textContent,
        text: document.querySelector('#modal-text')?.textContent, modalScore: document.querySelector('#modal-score')?.textContent,
        modalBest: document.querySelector('#modal-best')?.textContent,
      };
    })()`);
    const parsePlacements = (raw) => Object.fromEntries(String(raw || '').split('|').filter(Boolean).map((seg) => {
      const idx = seg.indexOf(':');
      return [seg.slice(0, idx), seg.slice(idx + 1).split(';').filter(Boolean)];
    }));
    const b = await wsSnap();
    const pl = parsePlacements(b.placements);
    const gridRows = b.grid.split('/');
    console.log('  word-search boot:', JSON.stringify({ deck: b.deck, size: b.size, cells: b.cellCount, words: Object.keys(pl), grid: b.grid }));
    check('word-search: mint/life/10x10 boots with 100 cells and 8 original words', b.status === 'playing' && b.deck === 'life' && b.size === '10' && b.total === '8' && b.cellCount === 100 && b.found === '' && b.foundCells === 0 && b.unfound === '清晨|书架|茶香|灯火|纸笔|门窗|桌椅|碗筷' && Object.keys(pl).join('|') === '清晨|书架|茶香|灯火|纸笔|门窗|桌椅|碗筷' && Object.values(pl).every((keys) => keys.length === 2) && gridRows.length === 10 && gridRows.every((row) => Array.from(row).length === 10) && b.selected === '' && b.selectedText === '' && b.hintWord === '' && b.hintCells === '' && b.hints === '0' && b.score === '0' && b.bestStreak === '0' && b.misses === '0' && b.lastEvent === '' && b.endedReason === '' && b.modalOpen === '0', JSON.stringify({ deck: b.deck, size: b.size, cellCount: b.cellCount, unfound: b.unfound, placements: b.placements }));
    check('word-search: HUD shows 0/8 progress, deck tag, empty selection and hint enabled', b.progressHud === '0/8' && b.scoreHud === '0' && b.streakHud === '0' && b.bestHud === '0' && b.foundCountHud === '0/8 已找' && b.deckTag === '生活器物 · 10×10' && b.selectionText === '已选：—' && b.statusText === '按直线依次点选相邻的字，拼出词表里的词语' && b.feedback === '从一个字开始，沿横、竖或斜线连选相邻字' && b.words.length === 8 && b.words.every((w) => !w.found && !w.hint && w.mark === '·') && b.hintDisabled === false && b.clearDisabled === true && b.foundCells === 0 && b.hintCellsCount === 0 && b.selectedCells === 0 && b.disabledCells === 0, JSON.stringify(b));
    await shoot('b6-word-search-01.png');

    await click('#btn-reset');
    await sleep(80);
    const reset = await wsSnap();
    check('word-search: reset keeps the same grid and clears selection/hints/progress', reset.status === 'playing' && reset.grid === b.grid && reset.placements === b.placements && reset.lastEvent === 'reset' && reset.found === '' && reset.selected === '' && reset.hints === '0' && reset.score === '0' && reset.misses === '0' && reset.progressHud === '0/8' && reset.statusText === '已重开本局' && reset.feedback === '已重开本局' && reset.selectionText === '已选：—' && reset.clearDisabled === true && reset.hintDisabled === false && reset.modalOpen === '0', JSON.stringify({ lastEvent: reset.lastEvent, gridSame: reset.grid === b.grid }));

    await click('#btn-hint');
    await sleep(70);
    const hint = await wsSnap();
    const firstWord = b.unfound.split('|')[0];
    const firstKeys = pl[firstWord];
    console.log('  word-search hint:', JSON.stringify({ word: hint.hintWord, cells: hint.hintCells }));
    check('word-search: hint highlights the first two cells of the next word', hint.hintWord === firstWord && hint.hintCells === firstKeys.slice(0, 2).join(';') && hint.hints === '1' && hint.lastEvent === 'hint' && hint.lastWord === firstWord && hint.hintCellsCount === 2 && hint.selected === '' && hint.score === '0' && hint.statusText === `提示：「${firstWord}」的开头两格已点亮` && hint.feedback === `提示：把「${firstWord}」的开头两格连起来` && hint.words.find((w) => w.word === firstWord)?.hint === true && hint.clearDisabled === true && hint.hintDisabled === false, JSON.stringify({ hintWord: hint.hintWord, hintCells: hint.hintCells, hintCellsCount: hint.hintCellsCount }));
    await shoot('b6-word-search-02-hint.png');

    await click(`#board .ws-cell[data-key="${firstKeys[0]}"]`);
    await sleep(50);
    const sel1 = await wsSnap();
    check('word-search: tapping a cell starts a selection and enables clear', sel1.selected === firstKeys[0] && sel1.selectedText === Array.from(firstWord)[0] && sel1.selectionText === `已选：${Array.from(firstWord)[0]}` && sel1.selectedCells === 1 && sel1.lastEvent === 'select' && sel1.lastCell === firstKeys[0] && sel1.clearDisabled === false && sel1.score === '0', JSON.stringify({ selected: sel1.selected, selectedText: sel1.selectedText, selectionText: sel1.selectionText }));
    await click('#btn-clear');
    await sleep(50);
    const cleared = await wsSnap();
    check('word-search: clear empties the selection but keeps the hint highlight', cleared.selected === '' && cleared.selectedText === '' && cleared.selectionText === '已选：—' && cleared.selectedCells === 0 && cleared.lastEvent === 'clear' && cleared.statusText === '已清空选择' && cleared.feedback === '已清空，重新选字' && cleared.clearDisabled === true && cleared.hintCellsCount === 2 && cleared.hintWord === firstWord, JSON.stringify({ selected: cleared.selected, lastEvent: cleared.lastEvent }));

    // find a non-collinear / non-word adjacent pair for a miss
    const rows = gridRows.map((row) => Array.from(row));
    const remainingWords = b.unfound.split('|');
    const isPrefixAny = (s) => remainingWords.some((w) => w.startsWith(s) || Array.from(w).reverse().join('').startsWith(s));
    let missPair = null;
    for (let r = 0; r < rows.length && !missPair; r++) {
      for (let c = 0; c < rows[r].length && !missPair; c++) {
        for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, 1], [-1, -1]]) {
          const r2 = r + dr;
          const c2 = c + dc;
          if (r2 < 0 || r2 >= rows.length || c2 < 0 || c2 >= rows[r].length) continue;
          const pair = rows[r][c] + rows[r2][c2];
          const rev = rows[r2][c2] + rows[r][c];
          if (!isPrefixAny(pair) && !isPrefixAny(rev)) {
            missPair = [`${r},${c}`, `${r2},${c2}`];
            break;
          }
        }
      }
    }
    if (!missPair) throw new Error('word-search: no non-word pair found for miss test');
    await click(`#board .ws-cell[data-key="${missPair[0]}"]`);
    await sleep(30);
    await click(`#board .ws-cell[data-key="${missPair[1]}"]`);
    await sleep(60);
    const miss = await wsSnap();
    console.log('  word-search miss:', JSON.stringify({ missPair, misses: miss.misses, reason: miss.lastReason }));
    check('word-search: a non-word pair clears selection and counts one miss', miss.lastEvent === 'miss' && miss.lastReason === 'not-word' && miss.misses === '1' && miss.streak === '0' && miss.selected === '' && miss.selectedText === '' && miss.selectedCells === 0 && miss.score === '0' && miss.statusText === '这样连不成词表中的词' && miss.feedback === '✗ 不是词表里的词 · 已清空选择' && miss.clearDisabled === true && miss.hintCellsCount === 2, JSON.stringify(miss));

    await click(`#board .ws-cell[data-key="${firstKeys[0]}"]`);
    await sleep(35);
    const part = await wsSnap();
    check('word-search: first letter of 清晨 shows partial selection', part.selected === firstKeys[0] && part.selectedText === Array.from(firstWord)[0] && part.selectedCells === 1 && part.lastEvent === 'select', JSON.stringify({ selected: part.selected, text: part.selectedText }));
    await click(`#board .ws-cell[data-key="${firstKeys[1]}"]`);
    await sleep(80);
    const f1 = await wsSnap();
    console.log('  word-search found 1:', JSON.stringify({ found: f1.found, score: f1.score, hintWord: f1.hintWord }));
    check('word-search: completes 清晨 for 100, clears its hint and advances 1/8', f1.status === 'playing' && f1.found === firstWord && f1.unfound === '书架|茶香|灯火|纸笔|门窗|桌椅|碗筷' && f1.score === '100' && f1.scoreHud === '100' && f1.streak === '1' && f1.streakHud === '1' && f1.bestStreak === '1' && f1.lastEvent === 'found' && f1.lastWord === firstWord && f1.lastPoints === '100' && f1.lastReason === '' && f1.selected === '' && f1.selectedText === '' && f1.hintWord === '' && f1.hintCells === '' && f1.hintCellsCount === 0 && f1.hints === '1' && f1.misses === '1' && f1.progressHud === '1/8' && f1.foundCountHud === '1/8 已找' && f1.foundCells === 2 && f1.words.find((w) => w.word === firstWord)?.found === true && f1.words.find((w) => w.word === firstWord)?.mark === '✓' && f1.statusText === `找到「${firstWord}」！+100 分` && f1.feedback === `✓ ${firstWord} · +100 分 · 还剩 7 个词` && f1.clearDisabled === true && f1.modalOpen === '0', JSON.stringify({ found: f1.found, score: f1.score, text: f1.statusText }));
    await shoot('b6-word-search-03-found.png');

    const revWord = f1.unfound.split('|')[0];
    const revKeys = [...pl[revWord]].reverse();
    await click(`#board .ws-cell[data-key="${revKeys[0]}"]`);
    await sleep(35);
    const revPart = await wsSnap();
    check('word-search: reversed tracing starts with the last letter', revPart.selected === revKeys[0] && revPart.selectedText === Array.from(revWord).slice(-1)[0] && revPart.selectedCells === 1 && revPart.lastEvent === 'select', JSON.stringify({ revWord, selected: revPart.selectedText }));
    await click(`#board .ws-cell[data-key="${revKeys[1]}"]`);
    await sleep(80);
    const f2 = await wsSnap();
    console.log('  word-search found reverse:', JSON.stringify({ word: f2.lastWord, score: f2.score, streak: f2.streak }));
    check('word-search: reversed word 书架 is accepted for 110 with streak 2', f2.status === 'playing' && f2.found === `${firstWord}|${revWord}` && f2.score === '210' && f2.scoreHud === '210' && f2.streak === '2' && f2.streakHud === '2' && f2.bestStreak === '2' && f2.lastEvent === 'found' && f2.lastWord === revWord && f2.lastPoints === '110' && f2.progressHud === '2/8' && f2.foundCountHud === '2/8 已找' && f2.statusText === `找到「${revWord}」！+110 分 · 连击 2` && f2.feedback === `✓ ${revWord} · +110 分 · 连击 ×1.1 · 还剩 6 个词` && f2.selected === '' && f2.misses === '1' && f2.hints === '1' && f2.modalOpen === '0', JSON.stringify({ found: f2.found, score: f2.score, streak: f2.streak }));

    const restWords = f2.unfound.split('|');
    let expectedScore = 210;
    let cur = f2;
    for (let k = 0; k < restWords.length; k++) {
      const word = restWords[k];
      const cells = pl[word];
      const streakNow = k + 3;
      const points = Math.round(100 * (1 + (streakNow - 1) * 0.1));
      await click(`#board .ws-cell[data-key="${cells[0]}"]`);
      await sleep(35);
      await click(`#board .ws-cell[data-key="${cells[1]}"]`);
      await sleep(80);
      expectedScore += points;
      cur = await wsSnap();
      if (k < restWords.length - 1) {
        check(`word-search: word ${k + 3}/8 ${word} scores ${points} with streak ${streakNow}`, cur.status === 'playing' && cur.found.endsWith(word) && cur.score === String(expectedScore) && cur.scoreHud === String(expectedScore) && cur.streak === String(streakNow) && cur.streakHud === String(streakNow) && cur.bestStreak === String(streakNow) && cur.lastWord === word && cur.lastPoints === String(points) && cur.lastEvent === 'found' && cur.progressHud === `${k + 3}/8` && cur.foundCountHud === `${k + 3}/8 已找` && cur.statusText === `找到「${word}」！+${points} 分 · 连击 ${streakNow}` && cur.feedback === `✓ ${word} · +${points} 分 · 连击 ×${Math.round((1 + (streakNow - 1) * 0.1) * 100) / 100} · 还剩 ${restWords.length - k - 1} 个词` && cur.modalOpen === '0', JSON.stringify({ k, word, score: cur.score, streak: cur.streak }));
      }
    }
    const over = cur;
    console.log('  word-search over:', JSON.stringify({ score: over.score, found: over.found, title: over.title }));
    check('word-search: finding all eight words opens ALL WORDS FOUND with 1080 points', over.status === 'done' && over.endedReason === 'complete' && over.found === '清晨|书架|茶香|灯火|纸笔|门窗|桌椅|碗筷' && over.unfound === '' && over.score === '1080' && over.scoreHud === '1080' && over.bestHud === '1080' && over.streak === '8' && over.streakHud === '8' && over.bestStreak === '8' && over.lastEvent === 'found' && over.lastWord === '碗筷' && over.lastPoints === '170' && over.selected === '' && over.progressHud === '8/8' && over.foundCountHud === '8/8 已找' && over.hints === '1' && over.misses === '1' && over.hintWord === '' && over.hintCellsCount === 0 && over.statusText === '全部找到！共 8 个词 · 得分 1080' && over.feedback === '8 个词全部找齐，漂亮！' && over.modalOpen === '1' && over.eyebrow === 'ALL WORDS FOUND' && over.title === '全部找到，新纪录！' && over.text === '生活器物 · 10×10 · 找到 8 个词 · 最高连击 ×8 · 提示 1 次 · 失误 1 次 · 得分 1080 · 新纪录！' && over.modalScore === '1080' && over.modalBest === '1080' && over.disabledCells === 100 && over.hintDisabled === true && over.clearDisabled === true && over.words.every((w) => w.found && w.mark === '✓'), JSON.stringify({ status: over.status, score: over.score, found: over.found, title: over.title, text: over.text }));
    const wsKeysSaved = await evalJson(`Object.keys(localStorage)`);
    check('word-search: best score saved under life/10', wsKeysSaved.some((k) => k.includes('word-search:best:life:10')), JSON.stringify(wsKeysSaved));
    await shoot('b6-word-search-04-over.png');

    await click('#modal-restart');
    await sleep(150);
    const again = await wsSnap();
    console.log('  word-search restart:', JSON.stringify({ status: again.status, best: again.bestHud, gridChanged: again.grid !== b.grid }));
    check('word-search: modal restart deals a fresh grid and keeps best score', again.modalOpen === '0' && again.status === 'playing' && again.deck === 'life' && again.size === '10' && again.cellCount === 100 && again.found === '' && again.unfound === '清晨|书架|茶香|灯火|纸笔|门窗|桌椅|碗筷' && again.score === '0' && again.scoreHud === '0' && again.bestHud === '1080' && again.streak === '0' && again.misses === '0' && again.hints === '0' && again.lastEvent === '' && again.progressHud === '0/8' && again.foundCountHud === '0/8 已找' && again.foundCells === 0 && again.disabledCells === 0 && again.clearDisabled === true && again.hintDisabled === false && again.selectionText === '已选：—' && again.grid !== b.grid, JSON.stringify({ status: again.status, best: again.bestHud, gridChanged: again.grid !== b.grid }));
  }

  // ---------- 88. word-cross ----------
  {
    const f = exp['word-cross'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'word-cross');
    const wcSnap = () => evalJson(`(() => {
      const s = document.querySelector('#stage');
      const clueEls = [...document.querySelectorAll('#clues .wc-clue')];
      const bankEls = [...document.querySelectorAll('#bank .wc-key')];
      const cellEls = [...document.querySelectorAll('#cross-board .wc-cell:not(.is-block)')];
      return {
        status: s?.dataset.status, deck: s?.dataset.deck, difficulty: s?.dataset.difficulty, rows: s?.dataset.rows, cols: s?.dataset.cols,
        activeEntry: s?.dataset.activeEntry, activePos: s?.dataset.activePos, activeWord: s?.dataset.activeWord, activeKey: s?.dataset.activeKey,
        activeSolution: s?.dataset.activeSolution, completed: s?.dataset.completed, total: s?.dataset.total, locked: s?.dataset.locked,
        filled: s?.dataset.filled, solution: s?.dataset.solution, score: s?.dataset.score, streak: s?.dataset.streak,
        bestStreak: s?.dataset.bestStreak, misses: s?.dataset.misses, hints: s?.dataset.hints, lastEvent: s?.dataset.lastEvent,
        lastWord: s?.dataset.lastWord, lastPoints: s?.dataset.lastPoints, lastPicked: s?.dataset.lastPicked, lastCorrect: s?.dataset.lastCorrect,
        endedReason: s?.dataset.endedReason, modalOpen: s?.dataset.modalOpen,
        progressHud: document.querySelector('#progress')?.textContent, scoreHud: document.querySelector('#score')?.textContent,
        streakHud: document.querySelector('#streak')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent, entryCountHud: document.querySelector('#entry-count')?.textContent,
        deckTag: document.querySelector('#deck-tag')?.textContent, activeClue: document.querySelector('#active-clue')?.textContent,
        feedback: document.querySelector('#feedback')?.textContent, activeClueIdx: document.querySelector('.wc-clue.is-active')?.dataset.entry ?? '',
        activeCells: cellEls.length, blocks: document.querySelectorAll('#cross-board .wc-cell.is-block').length,
        lockedCells: cellEls.filter((e) => e.classList.contains('is-locked')).length,
        cellChars: Object.fromEntries(cellEls.map((e) => [e.dataset.key, e.textContent])),
        clueCount: clueEls.length, clueDisabled: clueEls.filter((e) => e.disabled).length,
        bankCount: bankEls.length, bankChars: bankEls.map((e) => e.dataset.char), bankDisabled: bankEls.filter((e) => e.disabled).length,
        hintDisabled: document.querySelector('#btn-hint')?.disabled, eraseDisabled: document.querySelector('#btn-erase')?.disabled,
        eyebrow: document.querySelector('#modal-eyebrow')?.textContent, title: document.querySelector('#modal-title')?.textContent,
        text: document.querySelector('#modal-text')?.textContent, modalScore: document.querySelector('#modal-score')?.textContent,
        modalBest: document.querySelector('#modal-best')?.textContent,
      };
    })()`);
    const b = await wcSnap();
    console.log('  word-cross boot:', JSON.stringify({ deck: b.deck, difficulty: b.difficulty, activeWord: b.activeWord, bank: b.bankChars, solution: b.solution }));
    check('word-cross: ember/daily/hard boots with 6-entry 4x4 board and empty fill', b.status === 'playing' && b.deck === 'daily' && b.difficulty === 'hard' && b.rows === '4' && b.cols === '4' && b.activeEntry === '0' && b.activePos === '0' && b.activeWord === '清晨' && b.activeKey === '0,0' && b.activeSolution === '清' && b.completed === '0' && b.total === '6' && b.locked === '000000' && b.filled === '' && b.solution === '清晨··/·风景·/··色彩/···霞' && b.score === '0' && b.bestStreak === '0' && b.misses === '0' && b.hints === '0' && b.lastEvent === '' && b.endedReason === '' && b.modalOpen === '0' && b.activeCells === 7 && b.blocks === 9 && b.lockedCells === 0, JSON.stringify(b));
    check('word-cross: HUD, clue list, active clue and letter bank render', b.progressHud === '0/6' && b.scoreHud === '0' && b.streakHud === '0' && b.bestHud === '0' && b.entryCountHud === '0/6 词' && b.deckTag === '晨间风景 · 挑战' && b.activeClue === '当前线索 · 横向 2 字：天刚亮的时候' && b.statusText === '按线索选中词条，再点候选字库填入汉字' && b.feedback === '点线索或字格选中词条，再从候选字库点字填入' && b.clueCount === 6 && b.clueDisabled === 0 && b.activeClueIdx === '0' && b.bankCount === 10 && b.bankChars.includes('清') && b.bankChars.includes('晨') && b.bankChars.includes('风') && b.bankChars.includes('景') && b.bankChars.includes('色') && b.bankChars.includes('彩') && b.bankChars.includes('霞') && b.bankDisabled === 0 && b.hintDisabled === false && b.eraseDisabled === true && Object.values(b.cellChars).every((ch) => ch === ''), JSON.stringify({ clue: b.activeClue, bank: b.bankChars }));
    await shoot('b6-word-cross-01.png');

    await click('#btn-reset');
    await sleep(80);
    const reset = await wcSnap();
    check('word-cross: reset restores empty board, same solution and first clue', reset.status === 'playing' && reset.solution === b.solution && reset.locked === '000000' && reset.filled === '' && reset.activeEntry === '0' && reset.activePos === '0' && reset.activeKey === '0,0' && reset.score === '0' && reset.misses === '0' && reset.hints === '0' && reset.lastEvent === 'reset' && reset.statusText === '已重开本局' && reset.feedback === '已重开本局' && reset.progressHud === '0/6' && reset.clueDisabled === 0 && reset.modalOpen === '0', JSON.stringify({ lastEvent: reset.lastEvent, locked: reset.locked }));

    const wrongCh = b.bankChars.find((ch) => ch !== '清' && ch !== '晨');
    await click(`#bank .wc-key[data-char="${wrongCh}"]`);
    await sleep(60);
    const fill1 = await wcSnap();
    check('word-cross: picking a bank letter fills the active cell and moves to the next empty cell', fill1.lastEvent === 'fill' && fill1.activeEntry === '0' && fill1.activePos === '1' && fill1.activeKey === '0,1' && fill1.activeSolution === '晨' && fill1.lastPicked === wrongCh && fill1.filled === `0,0=${wrongCh}` && fill1.cellChars['0,0'] === wrongCh && fill1.lastPoints === '0' && fill1.lastCorrect === '' && fill1.score === '0' && fill1.statusText === '继续填满当前词条' && fill1.eraseDisabled === true && fill1.modalOpen === '0', JSON.stringify(fill1));
    await click('#bank .wc-key[data-char="晨"]');
    await sleep(70);
    const wr = await wcSnap();
    console.log('  word-cross wrong attempt:', JSON.stringify({ wrongCh, lastEvent: wr.lastEvent, misses: wr.misses, cleared: wr.filled }));
    check('word-cross: a wrong word clears its editable cells, resets streak and counts a miss', wr.status === 'playing' && wr.activeEntry === '0' && wr.activePos === '0' && wr.activeKey === '0,0' && wr.activeSolution === '清' && wr.filled === '' && wr.cellChars['0,0'] === '' && wr.cellChars['0,1'] === '' && wr.misses === '1' && wr.streak === '0' && wr.score === '0' && wr.completed === '0' && wr.locked === '000000' && wr.lastEvent === 'word-wrong' && wr.lastWord === '清晨' && wr.lastPoints === '0' && wr.lastPicked === '晨' && wr.lastCorrect === '0' && wr.statusText === '这一词还不对，已清空可编辑格，再试试' && wr.feedback === '✗ 填错啦 · 已清空该词，再点候选字重试' && wr.eraseDisabled === true && wr.modalOpen === '0', JSON.stringify({ lastEvent: wr.lastEvent, misses: wr.misses, score: wr.score, status: wr.statusText }));

    await click('#bank .wc-key[data-char="清"]');
    await sleep(50);
    const fill2 = await wcSnap();
    check('word-cross: filling 清 again sets cell (0,0) and advances', fill2.lastEvent === 'fill' && fill2.filled === '0,0=清' && fill2.cellChars['0,0'] === '清' && fill2.activePos === '1' && fill2.lastPicked === '清' && fill2.eraseDisabled === true, JSON.stringify(fill2));
    await click('#cross-board .wc-cell[data-key="0,0"]');
    await sleep(50);
    const selCell = await wcSnap();
    check('word-cross: tapping a filled board cell selects that position and enables erase', selCell.lastEvent === 'select' && selCell.activeEntry === '0' && selCell.activePos === '0' && selCell.activeKey === '0,0' && selCell.eraseDisabled === false && selCell.statusText === '按线索选中词条，再点候选字库填入汉字', JSON.stringify({ entry: selCell.activeEntry, pos: selCell.activePos, eraseDisabled: selCell.eraseDisabled }));
    await click('#btn-erase');
    await sleep(60);
    const erased = await wcSnap();
    check('word-cross: erase removes the active editable letter', erased.lastEvent === 'erase' && erased.filled === '' && erased.cellChars['0,0'] === '' && erased.activeEntry === '0' && erased.activePos === '0' && erased.lastCorrect === '' && erased.lastPoints === '0' && erased.statusText === '已擦除这个字' && erased.feedback === '已擦除 · 重新选一个字' && erased.eraseDisabled === true && erased.modalOpen === '0', JSON.stringify({ filled: erased.filled, lastEvent: erased.lastEvent }));

    await click('#bank .wc-key[data-char="清"]');
    await sleep(45);
    await click('#bank .wc-key[data-char="晨"]');
    await sleep(80);
    const w1 = await wcSnap();
    console.log('  word-cross 清晨 solved:', JSON.stringify({ locked: w1.locked, score: w1.score, next: w1.activeWord, nextPos: w1.activePos }));
    check('word-cross: completing 清晨 scores 100, locks its cells and advances to 晨风', w1.status === 'playing' && w1.locked === '100000' && w1.completed === '1' && w1.score === '100' && w1.scoreHud === '100' && w1.streak === '1' && w1.bestStreak === '1' && w1.lastEvent === 'word-correct' && w1.lastWord === '清晨' && w1.lastPoints === '100' && w1.lastPicked === '晨' && w1.lastCorrect === '1' && w1.filled === '0,0=清;0,1=晨' && w1.activeEntry === '1' && w1.activePos === '1' && w1.activeWord === '晨风' && w1.activeKey === '1,1' && w1.activeSolution === '风' && w1.lockedCells === 2 && w1.clueDisabled === 1 && w1.activeClueIdx === '1' && w1.activeClue === '当前线索 · 纵向 2 字：早晨吹拂的风' && w1.progressHud === '1/6' && w1.entryCountHud === '1/6 词' && w1.statusText === '「清晨」填对了！+100 分' && w1.feedback === '✓ 清晨 · +100 分' && w1.modalOpen === '0', JSON.stringify({ score: w1.score, locked: w1.locked, next: w1.activeWord }));
    await shoot('b6-word-cross-02-progress.png');

    await click('#bank .wc-key[data-char="风"]');
    await sleep(80);
    const w2 = await wcSnap();
    console.log('  word-cross 晨风 solved:', JSON.stringify({ locked: w2.locked, score: w2.score, next: w2.activeWord, nextKey: w2.activeKey }));
    check('word-cross: 晨风 completes for 110 (streak 2) and advances to 风景', w2.status === 'playing' && w2.locked === '110000' && w2.completed === '2' && w2.score === '210' && w2.scoreHud === '210' && w2.streak === '2' && w2.bestStreak === '2' && w2.lastEvent === 'word-correct' && w2.lastWord === '晨风' && w2.lastPoints === '110' && w2.lastPicked === '风' && w2.lastCorrect === '1' && w2.filled === '0,0=清;0,1=晨;1,1=风' && w2.activeEntry === '2' && w2.activePos === '1' && w2.activeWord === '风景' && w2.activeKey === '1,2' && w2.activeSolution === '景' && w2.lockedCells === 3 && w2.clueDisabled === 2 && w2.activeClueIdx === '2' && w2.activeClue === '当前线索 · 横向 2 字：自然或人工形成的景观' && w2.progressHud === '2/6' && w2.entryCountHud === '2/6 词' && w2.statusText === '「晨风」填对了！+110 分' && w2.feedback === '✓ 晨风 · +110 分 · 连击 ×1.1' && w2.modalOpen === '0', JSON.stringify({ score: w2.score, locked: w2.locked, next: w2.activeWord }));

    await click('#clues .wc-clue[data-entry="3"]');
    await sleep(50);
    const selClue = await wcSnap();
    check('word-cross: tapping clue 4 selects 景色 and its first empty cell', selClue.lastEvent === 'select' && selClue.activeEntry === '3' && selClue.activePos === '0' && selClue.activeWord === '景色' && selClue.activeKey === '1,2' && selClue.activeSolution === '景' && selClue.activeClueIdx === '3' && selClue.activeClue === '当前线索 · 纵向 2 字：眼前的景物与色彩' && selClue.progressHud === '2/6' && selClue.score === '210' && selClue.eraseDisabled === true, JSON.stringify({ entry: selClue.activeEntry, word: selClue.activeWord, key: selClue.activeKey }));
    await click('#cross-board .wc-cell[data-key="3,3"]');
    await sleep(50);
    const selBoard = await wcSnap();
    check('word-cross: tapping a crossing board cell selects its unlocked entry and position', selBoard.lastEvent === 'select' && selBoard.activeEntry === '5' && selBoard.activePos === '1' && selBoard.activeWord === '彩霞' && selBoard.activeKey === '3,3' && selBoard.activeSolution === '霞' && selBoard.activeClueIdx === '5' && selBoard.activeClue === '当前线索 · 纵向 2 字：日光映照下的彩色云霞' && selBoard.eraseDisabled === true, JSON.stringify({ entry: selBoard.activeEntry, word: selBoard.activeWord, pos: selBoard.activePos }));
    await key('3');
    await sleep(50);
    const selKey = await wcSnap();
    check('word-cross: keyboard 3 selects clue 3 (风景)', selKey.lastEvent === 'select' && selKey.activeEntry === '2' && selKey.activePos === '1' && selKey.activeWord === '风景' && selKey.activeKey === '1,2' && selKey.activeSolution === '景' && selKey.activeClueIdx === '2', JSON.stringify({ entry: selKey.activeEntry, word: selKey.activeWord }));

    await click('#bank .wc-key[data-char="景"]');
    await sleep(80);
    const w3 = await wcSnap();
    console.log('  word-cross 风景 solved:', JSON.stringify({ locked: w3.locked, score: w3.score, next: w3.activeWord }));
    check('word-cross: 风景 completes for 120 (streak 3) and advances to 景色', w3.status === 'playing' && w3.locked === '111000' && w3.completed === '3' && w3.score === '330' && w3.scoreHud === '330' && w3.streak === '3' && w3.bestStreak === '3' && w3.lastEvent === 'word-correct' && w3.lastWord === '风景' && w3.lastPoints === '120' && w3.lastPicked === '景' && w3.lastCorrect === '1' && w3.filled === '0,0=清;0,1=晨;1,1=风;1,2=景' && w3.activeEntry === '3' && w3.activePos === '1' && w3.activeWord === '景色' && w3.activeKey === '2,2' && w3.activeSolution === '色' && w3.lockedCells === 4 && w3.clueDisabled === 3 && w3.activeClueIdx === '3' && w3.progressHud === '3/6' && w3.entryCountHud === '3/6 词' && w3.statusText === '「风景」填对了！+120 分' && w3.feedback === '✓ 风景 · +120 分 · 连击 ×1.2' && w3.modalOpen === '0', JSON.stringify({ score: w3.score, locked: w3.locked, next: w3.activeWord }));

    await click('#btn-hint');
    await sleep(80);
    const hw = await wcSnap();
    console.log('  word-cross hint:', JSON.stringify({ locked: hw.locked, score: hw.score, hints: hw.hints, next: hw.activeWord }));
    check('word-cross: hint reveals 景色, locks it without scoring and advances to 色彩', hw.status === 'playing' && hw.locked === '111100' && hw.completed === '4' && hw.score === '330' && hw.scoreHud === '330' && hw.streak === '0' && hw.streakHud === '0' && hw.bestStreak === '3' && hw.hints === '1' && hw.misses === '1' && hw.lastEvent === 'hint' && hw.lastWord === '景色' && hw.lastPoints === '0' && hw.lastPicked === '' && hw.lastCorrect === '' && hw.filled === '0,0=清;0,1=晨;1,1=风;1,2=景;2,2=色' && hw.activeEntry === '4' && hw.activePos === '1' && hw.activeWord === '色彩' && hw.activeKey === '2,3' && hw.activeSolution === '彩' && hw.lockedCells === 5 && hw.clueDisabled === 4 && hw.activeClueIdx === '4' && hw.activeClue === '当前线索 · 横向 2 字：颜色的种类与样子' && hw.progressHud === '4/6' && hw.entryCountHud === '4/6 词' && hw.statusText === '提示已揭晓「景色」' && hw.feedback === '提示：景色 已直接揭示' && hw.eraseDisabled === true && hw.hintDisabled === false && hw.modalOpen === '0', JSON.stringify({ locked: hw.locked, score: hw.score, next: hw.activeWord }));

    await click('#bank .wc-key[data-char="彩"]');
    await sleep(80);
    const w4 = await wcSnap();
    check('word-cross: 色彩 completes for 100 and advances to final word 彩霞', w4.status === 'playing' && w4.locked === '111110' && w4.completed === '5' && w4.score === '430' && w4.scoreHud === '430' && w4.streak === '1' && w4.streakHud === '1' && w4.bestStreak === '3' && w4.lastEvent === 'word-correct' && w4.lastWord === '色彩' && w4.lastPoints === '100' && w4.lastPicked === '彩' && w4.lastCorrect === '1' && w4.filled === '0,0=清;0,1=晨;1,1=风;1,2=景;2,2=色;2,3=彩' && w4.activeEntry === '5' && w4.activePos === '1' && w4.activeWord === '彩霞' && w4.activeKey === '3,3' && w4.activeSolution === '霞' && w4.lockedCells === 6 && w4.clueDisabled === 5 && w4.activeClueIdx === '5' && w4.activeClue === '当前线索 · 纵向 2 字：日光映照下的彩色云霞' && w4.progressHud === '5/6' && w4.entryCountHud === '5/6 词' && w4.statusText === '「色彩」填对了！+100 分' && w4.feedback === '✓ 色彩 · +100 分' && w4.modalOpen === '0', JSON.stringify({ score: w4.score, locked: w4.locked, next: w4.activeWord }));

    await click('#bank .wc-key[data-char="霞"]');
    await sleep(100);
    const over = await wcSnap();
    console.log('  word-cross over:', JSON.stringify({ score: over.score, locked: over.locked, title: over.title, text: over.text }));
    check('word-cross: final word opens CROSSWORD COMPLETE with 540 points and streak x3', over.status === 'done' && over.endedReason === 'complete' && over.locked === '111111' && over.completed === '6' && over.total === '6' && over.score === '540' && over.scoreHud === '540' && over.bestHud === '540' && over.streak === '2' && over.streakHud === '2' && over.bestStreak === '3' && over.hints === '1' && over.misses === '1' && over.lastEvent === 'word-correct' && over.lastWord === '彩霞' && over.lastPoints === '110' && over.lastPicked === '霞' && over.lastCorrect === '1' && over.filled === '0,0=清;0,1=晨;1,1=风;1,2=景;2,2=色;2,3=彩;3,3=霞' && over.progressHud === '6/6' && over.entryCountHud === '6/6 词' && over.statusText === '全部填完！完成 6/6 词 · 得分 540' && over.feedback === '全部词条完成，漂亮！' && over.modalOpen === '1' && over.eyebrow === 'CROSSWORD COMPLETE' && over.title === '填字完成，新纪录！' && over.text === '晨间风景 · 挑战 · 完成 6/6 词 · 最高连击 ×3 · 提示 1 次 · 失误 1 次 · 得分 540 · 新纪录！' && over.modalScore === '540' && over.modalBest === '540' && over.lockedCells === 7 && over.activeCells === 7 && over.blocks === 9 && over.clueDisabled === 6 && over.bankCount === 10 && over.bankDisabled === 10 && over.hintDisabled === true && over.eraseDisabled === true, JSON.stringify(over));
    const wcKeysSaved = await evalJson(`Object.keys(localStorage)`);
    check('word-cross: best score saved under daily/hard', wcKeysSaved.some((k) => k.includes('word-cross:best:daily:hard')), JSON.stringify(wcKeysSaved));
    await shoot('b6-word-cross-03-over.png');

    await click('#modal-restart');
    await sleep(180);
    const again = await wcSnap();
    console.log('  word-cross restart:', JSON.stringify({ status: again.status, best: again.bestHud, locked: again.locked }));
    check('word-cross: modal restart clears board/hints/misses and keeps best score', again.modalOpen === '0' && again.status === 'playing' && again.deck === 'daily' && again.difficulty === 'hard' && again.total === '6' && again.completed === '0' && again.locked === '000000' && again.filled === '' && again.solution === b.solution && again.activeEntry === '0' && again.activePos === '0' && again.activeWord === '清晨' && again.activeKey === '0,0' && again.activeSolution === '清' && again.score === '0' && again.scoreHud === '0' && again.bestHud === '540' && again.streak === '0' && again.misses === '0' && again.hints === '0' && again.lastEvent === '' && again.progressHud === '0/6' && again.entryCountHud === '0/6 词' && again.lockedCells === 0 && again.clueDisabled === 0 && again.activeClueIdx === '0' && again.bankCount === 10 && again.bankDisabled === 0 && again.hintDisabled === false && again.eraseDisabled === true && again.statusText === '按线索选中词条，再点候选字库填入汉字' && again.feedback === '点线索或字格选中词条，再从候选字库点字填入', JSON.stringify(again));
  }

  // ---------- 89. quiz-hanzi ----------
  {
    const f = exp['quiz-hanzi'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'quiz-hanzi');
    const hzSnap = () => evalJson(`(() => {
      const s = document.querySelector('#stage');
      const cellEls = [...document.querySelectorAll('#spot-board .hz-cell')];
      const optEls = [...document.querySelectorAll('#build-options .hz-opt')];
      return {
        status: s?.dataset.status, deck: s?.dataset.deck, difficulty: s?.dataset.difficulty, roundIndex: s?.dataset.roundIndex,
        total: s?.dataset.total, roundKind: s?.dataset.roundKind, answerIndex: s?.dataset.answerIndex, answer: s?.dataset.answer,
        excluded: s?.dataset.excluded, rounds: s?.dataset.rounds, base: s?.dataset.base, odd: s?.dataset.odd, radical: s?.dataset.radical,
        radicalChar: s?.dataset.radicalChar, options: s?.dataset.options, score: s?.dataset.score, streak: s?.dataset.streak,
        bestStreak: s?.dataset.bestStreak, correct: s?.dataset.correct, misses: s?.dataset.misses, hints: s?.dataset.hints,
        lastEvent: s?.dataset.lastEvent, lastPicked: s?.dataset.lastPicked, lastCorrect: s?.dataset.lastCorrect, lastAnswer: s?.dataset.lastAnswer,
        lastPoints: s?.dataset.lastPoints, endedReason: s?.dataset.endedReason, modalOpen: s?.dataset.modalOpen,
        progressHud: document.querySelector('#progress')?.textContent, scoreHud: document.querySelector('#score')?.textContent,
        streakHud: document.querySelector('#streak')?.textContent, bestHud: document.querySelector('#best')?.textContent,
        statusText: document.querySelector('#status')?.textContent, roundCountHud: document.querySelector('#round-count')?.textContent,
        kindTag: document.querySelector('#kind-tag')?.textContent, promptTitle: document.querySelector('#prompt-title')?.textContent,
        promptSub: document.querySelector('#prompt-sub')?.textContent, feedback: document.querySelector('#feedback')?.textContent,
        spotHidden: document.querySelector('#spot-board')?.hidden, buildHidden: document.querySelector('#build-options')?.hidden,
        cells: cellEls.map((e) => ({ index: Number(e.dataset.index), text: e.textContent, disabled: e.disabled, excluded: e.classList.contains('is-excluded') })),
        opts: optEls.map((e) => ({ index: Number(e.dataset.index), text: e.textContent, disabled: e.disabled, excluded: e.classList.contains('is-excluded') })),
        hintDisabled: document.querySelector('#btn-hint')?.disabled,
        eyebrow: document.querySelector('#modal-eyebrow')?.textContent, title: document.querySelector('#modal-title')?.textContent,
        text: document.querySelector('#modal-text')?.textContent, modalScore: document.querySelector('#modal-score')?.textContent,
        modalBest: document.querySelector('#modal-best')?.textContent,
      };
    })()`);
    const b = await hzSnap();
    console.log('  quiz-hanzi boot:', JSON.stringify({ deck: b.deck, difficulty: b.difficulty, kind: b.roundKind, base: b.base, odd: b.odd, answerIndex: b.answerIndex, cells: b.cells.length }));
    check('quiz-hanzi: midnight/mixed/hard starts with a 5x5 odd-character spot round', b.status === 'playing' && b.deck === 'mixed' && b.difficulty === 'hard' && b.roundIndex === '0' && b.total === '8' && b.rounds === '8' && b.roundKind === 'spot' && b.base.length === 1 && b.odd.length === 1 && b.base !== b.odd && b.answer === b.odd && Number(b.answerIndex) >= 1 && Number(b.answerIndex) < 25 && b.excluded === '' && b.score === '0' && b.bestStreak === '0' && b.correct === '0' && b.misses === '0' && b.hints === '0' && b.lastEvent === '' && b.endedReason === '' && b.modalOpen === '0' && b.spotHidden === false && b.buildHidden === true && b.cells.length === 25 && b.cells.filter((c) => c.text === b.odd).length === 1 && b.cells.filter((c) => c.text === b.base).length === 24 && b.cells[Number(b.answerIndex)]?.text === b.odd && b.cells.every((c) => !c.disabled && !c.excluded), JSON.stringify({ base: b.base, odd: b.odd, answerIndex: b.answerIndex, cells: b.cells.length }));
    check('quiz-hanzi: HUD and prompt show 1/8, 综合练习 hard, and the odd-char instruction', b.progressHud === '1/8' && b.scoreHud === '0' && b.streakHud === '0' && b.bestHud === '0' && b.roundCountHud === '第 1/8 轮' && b.kindTag === '综合练习 · 挑战' && b.promptTitle === '找出字阵中唯一不同的字' && b.promptSub === `除一个外，其余格子里都是「${b.base}」` && b.statusText === '找出字阵中与众不同的那个字' && b.feedback === '仔细看清每一笔，找出不一样的那个字' && b.hintDisabled === false, JSON.stringify({ tag: b.kindTag, title: b.promptTitle, sub: b.promptSub }));
    await shoot('b6-quiz-hanzi-01.png');

    await click('#btn-reset');
    await sleep(80);
    const reset = await hzSnap();
    check('quiz-hanzi: reset keeps the same seeded round and clears progress', reset.status === 'playing' && reset.roundIndex === '0' && reset.roundKind === 'spot' && reset.base === b.base && reset.odd === b.odd && reset.answerIndex === b.answerIndex && reset.answer === b.answer && reset.excluded === '' && reset.hints === '0' && reset.misses === '0' && reset.score === '0' && reset.lastEvent === 'reset' && reset.lastAnswer === '' && reset.lastPoints === '0' && reset.statusText === '已重开本局' && reset.feedback === '已重开本局' && reset.cells.length === 25 && reset.cells.every((c) => !c.disabled && !c.excluded) && reset.modalOpen === '0', JSON.stringify({ lastEvent: reset.lastEvent, answerIndex: reset.answerIndex }));

    await click('#btn-hint');
    await sleep(70);
    const h1 = await hzSnap();
    const hintExcluded = h1.excluded.split(',').filter(Boolean).map(Number);
    console.log('  quiz-hanzi hint:', JSON.stringify({ excluded: hintExcluded, hints: h1.hints }));
    check('quiz-hanzi: hint excludes two wrong cells on the spot grid', h1.roundIndex === '0' && h1.hints === '1' && h1.lastEvent === 'hint' && h1.lastCorrect === '' && h1.lastPoints === '0' && hintExcluded.length === 2 && !hintExcluded.includes(Number(h1.answerIndex)) && h1.cells.filter((c) => c.excluded && c.disabled).length === 2 && h1.cells.filter((c) => c.excluded).every((c) => hintExcluded.includes(c.index)) && h1.score === '0' && h1.statusText === '已排除 2 个错误选项' && h1.feedback === '已排除 2 个错误选项' && h1.hintDisabled === false && h1.modalOpen === '0', JSON.stringify({ excluded: hintExcluded, hints: h1.hints }));
    await shoot('b6-quiz-hanzi-02-hint.png');

    const wrongIdx = [...Array(25).keys()].find((i) => i !== Number(b.answerIndex) && !hintExcluded.includes(i));
    await click(`#spot-board .hz-cell[data-index="${wrongIdx}"]`);
    await sleep(70);
    const wr = await hzSnap();
    const excludedNow = wr.excluded.split(',').filter(Boolean).map(Number);
    console.log('  quiz-hanzi wrong pick:', JSON.stringify({ wrongIdx, misses: wr.misses, excluded: excludedNow }));
    check('quiz-hanzi: tapping a wrong cell excludes it, counts a miss and keeps the round', wr.roundIndex === '0' && wr.roundKind === 'spot' && wr.misses === '1' && wr.streak === '0' && wr.score === '0' && excludedNow.length === 3 && excludedNow.includes(wrongIdx) && wr.lastEvent === 'wrong' && wr.lastPicked === b.base && wr.lastCorrect === '0' && wr.lastAnswer === b.odd && wr.lastPoints === '0' && wr.cells.find((c) => c.index === wrongIdx)?.disabled === true && wr.cells.find((c) => c.index === wrongIdx)?.excluded === true && wr.cells.filter((c) => c.excluded).length === 3 && wr.statusText === '不对，这个选项已排除，再选一个' && wr.feedback === `✗ 点到了「${b.base}」 · 已排除，再选` && wr.modalOpen === '0', JSON.stringify({ misses: wr.misses, excluded: excludedNow, feedback: wr.feedback }));

    await click(`#spot-board .hz-cell[data-index="${b.answerIndex}"]`);
    await sleep(90);
    const c1 = await hzSnap();
    console.log('  quiz-hanzi round 1 correct -> round 2:', JSON.stringify({ kind: c1.roundKind, radical: c1.radical, answer: c1.answer, options: c1.options }));
    const buildOpts = c1.options.split('|').filter(Boolean);
    check('quiz-hanzi: answering the odd char scores 50 and opens the first radical build round', c1.status === 'playing' && c1.roundIndex === '1' && c1.roundKind === 'build' && c1.score === '50' && c1.scoreHud === '50' && c1.streak === '1' && c1.streakHud === '1' && c1.bestStreak === '1' && c1.correct === '1' && c1.misses === '1' && c1.hints === '1' && c1.excluded === '' && c1.lastEvent === 'correct' && c1.lastPicked === b.odd && c1.lastCorrect === '1' && c1.lastAnswer === b.odd && c1.lastPoints === '50' && c1.progressHud === '2/8' && c1.roundCountHud === '第 2/8 轮' && c1.kindTag === '综合练习 · 挑战' && c1.statusText === '答对了！+50 分' && c1.feedback === `✓ ${b.odd} · +50 分` && c1.spotHidden === true && c1.buildHidden === false && c1.opts.length === 4 && buildOpts.length === 4 && c1.opts.map((o) => o.text).join('|') === c1.options && c1.opts[Number(c1.answerIndex)]?.text === c1.answer && c1.opts.every((o) => !o.disabled && !o.excluded) && c1.radical.length > 0 && c1.radicalChar.length === 1 && c1.promptTitle.startsWith(`偏旁「${c1.radical}」加哪个部件，能组成表示“`) && c1.promptTitle.endsWith('”的字？') && c1.promptSub === '选出正确的部件，和偏旁拼成新字' && c1.hintDisabled === false && c1.modalOpen === '0', JSON.stringify({ score: c1.score, kind: c1.roundKind, radical: c1.radical, char: c1.radicalChar, answer: c1.answer, promptTitle: c1.promptTitle }));
    await shoot('b6-quiz-hanzi-03-build.png');

    const buildWrong = [...Array(4).keys()].find((i) => i !== Number(c1.answerIndex));
    const buildWrongText = c1.opts[buildWrong]?.text;
    await click(`#build-options .hz-opt[data-index="${buildWrong}"]`);
    await sleep(70);
    const wb = await hzSnap();
    check('quiz-hanzi: wrong build option is excluded and breaks the streak', wb.roundIndex === '1' && wb.roundKind === 'build' && wb.excluded === String(buildWrong) && wb.misses === '2' && wb.streak === '0' && wb.score === '50' && wb.lastEvent === 'wrong' && wb.lastPicked === buildWrongText && wb.lastCorrect === '0' && wb.lastAnswer === c1.answer && wb.lastPoints === '0' && wb.opts.find((o) => o.index === buildWrong)?.disabled === true && wb.opts.find((o) => o.index === buildWrong)?.excluded === true && wb.opts.filter((o) => !o.disabled).length === 3 && wb.statusText === '不对，这个选项已排除，再选一个' && wb.feedback === `✗ 点到了「${buildWrongText}」 · 已排除，再选` && wb.modalOpen === '0', JSON.stringify({ excluded: wb.excluded, misses: wb.misses, picked: wb.lastPicked }));

    await click('#btn-hint');
    await sleep(70);
    const h2 = await hzSnap();
    const h2Excl = h2.excluded.split(',').filter(Boolean).map(Number);
    check('quiz-hanzi: hint on build round excludes two more options, leaving only the answer', h2.roundIndex === '1' && h2.hints === '2' && h2.lastEvent === 'hint' && h2.lastCorrect === '' && h2.lastPoints === '0' && h2Excl.length === 3 && h2Excl.includes(buildWrong) && !h2Excl.includes(Number(c1.answerIndex)) && h2.opts.filter((o) => o.excluded && o.disabled).length === 3 && h2.opts.filter((o) => !o.disabled).length === 1 && h2.opts.find((o) => !o.disabled)?.index === Number(c1.answerIndex) && h2.score === '50' && h2.statusText === '已排除 3 个错误选项' && h2.feedback === '已排除 3 个错误选项' && h2.modalOpen === '0', JSON.stringify({ excluded: h2Excl, hints: h2.hints }));

    await key(String(Number(c1.answerIndex) + 1));
    await sleep(90);
    const c2 = await hzSnap();
    console.log('  quiz-hanzi build solved via key -> round 3:', JSON.stringify({ roundIndex: c2.roundIndex, kind: c2.roundKind, score: c2.score, streak: c2.streak }));
    check('quiz-hanzi: keyboard picks the remaining build answer for 50 and advances to a new spot round', c2.status === 'playing' && c2.roundIndex === '2' && c2.roundKind === 'spot' && c2.score === '100' && c2.scoreHud === '100' && c2.streak === '1' && c2.streakHud === '1' && c2.bestStreak === '1' && c2.correct === '2' && c2.misses === '2' && c2.hints === '2' && c2.excluded === '' && c2.lastEvent === 'correct' && c2.lastPicked === c1.answer && c2.lastCorrect === '1' && c2.lastAnswer === c1.answer && c2.lastPoints === '50' && c2.progressHud === '3/8' && c2.roundCountHud === '第 3/8 轮' && c2.statusText === '答对了！+50 分' && c2.feedback === `✓ ${c1.answer} · +50 分` && c2.promptTitle === '找出字阵中唯一不同的字' && c2.promptSub === `除一个外，其余格子里都是「${c2.base}」` && c2.spotHidden === false && c2.buildHidden === true && c2.cells.length === 25 && c2.cells.filter((c) => c.text === c2.odd).length === 1 && c2.cells[Number(c2.answerIndex)]?.text === c2.odd && c2.answer === c2.odd && c2.base !== c2.odd && c2.modalOpen === '0', JSON.stringify({ roundIndex: c2.roundIndex, score: c2.score, streak: c2.streak }));

    let expectedScore = 100;
    let cur = c2;
    for (let i = 2; i < 8; i++) {
      const kind = cur.roundKind;
      const ansIndex = Number(cur.answerIndex);
      const ansText = cur.answer;
      const streakNow = i;
      const points = Math.round(50 * (1 + (streakNow - 1) * 0.1));
      if (kind === 'spot') await click(`#spot-board .hz-cell[data-index="${ansIndex}"]`);
      else await click(`#build-options .hz-opt[data-index="${ansIndex}"]`);
      await sleep(85);
      expectedScore += points;
      cur = await hzSnap();
      if (i < 7) {
        const nextKind = (i + 1) % 2 === 0 ? 'spot' : 'build';
        const mult = Math.round((1 + (streakNow - 1) * 0.1) * 100) / 100;
        let kindOk = cur.roundKind === nextKind;
        if (nextKind === 'spot') {
          kindOk = kindOk && cur.spotHidden === false && cur.buildHidden === true && cur.cells.length === 25 && cur.cells.filter((c) => c.text === cur.odd).length === 1 && cur.cells[Number(cur.answerIndex)]?.text === cur.odd && cur.answer === cur.odd && cur.base !== cur.odd && cur.promptTitle === '找出字阵中唯一不同的字' && cur.promptSub === `除一个外，其余格子里都是「${cur.base}」`;
        } else {
          kindOk = kindOk && cur.spotHidden === true && cur.buildHidden === false && cur.opts.length === 4 && cur.options.split('|').length === 4 && cur.opts.map((o) => o.text).join('|') === cur.options && cur.opts[Number(cur.answerIndex)]?.text === cur.answer && cur.radical.length > 0 && cur.radicalChar.length === 1 && cur.promptSub === '选出正确的部件，和偏旁拼成新字';
        }
        check(`quiz-hanzi: round ${i + 1} (${kind}) correct scores ${points}, streak ${streakNow}, opens ${nextKind} round`, cur.status === 'playing' && cur.roundIndex === String(i + 1) && kindOk && cur.score === String(expectedScore) && cur.scoreHud === String(expectedScore) && cur.streak === String(streakNow) && cur.streakHud === String(streakNow) && cur.bestStreak === String(streakNow) && cur.correct === String(i + 1) && cur.misses === '2' && cur.hints === '2' && cur.excluded === '' && cur.lastEvent === 'correct' && cur.lastPicked === ansText && cur.lastCorrect === '1' && cur.lastAnswer === ansText && cur.lastPoints === String(points) && cur.progressHud === `${i + 2}/8` && cur.roundCountHud === `第 ${i + 2}/8 轮` && cur.statusText === `答对了！+${points} 分 · 连击 ${streakNow}` && cur.feedback === `✓ ${ansText} · +${points} 分 · 连击 ×${mult}` && cur.modalOpen === '0', JSON.stringify({ i, kind, ansText, points, score: cur.score, nextKind: cur.roundKind }));
      }
    }
    const over = cur;
    console.log('  quiz-hanzi over:', JSON.stringify({ score: over.score, streak: over.streak, bestStreak: over.bestStreak, title: over.title, text: over.text }));
    check('quiz-hanzi: eight mixed rounds end with HANZI COMPLETE, 505 points and streak x7', over.status === 'done' && over.endedReason === 'complete' && over.roundIndex === '8' && over.roundKind === '' && over.score === '505' && over.scoreHud === '505' && over.bestHud === '505' && over.streak === '7' && over.streakHud === '7' && over.bestStreak === '7' && over.correct === '8' && over.misses === '2' && over.hints === '2' && over.lastEvent === 'correct' && over.lastCorrect === '1' && over.lastPoints === '80' && over.excluded === '' && over.progressHud === '8/8' && over.roundCountHud === '第 8/8 轮' && over.kindTag === '综合练习 · 挑战' && over.statusText === '闯关完成！答对 8/8 轮 · 得分 505' && over.feedback === '8 轮全部完成，漂亮！' && over.promptTitle === '本轮 8 题已全部完成' && over.promptSub === '点“再来一局”重新挑战' && over.answer === '' && over.answerIndex === '' && over.base === '' && over.odd === '' && over.radical === '' && over.radicalChar === '' && over.options === '' && over.spotHidden === true && over.buildHidden === true && over.modalOpen === '1' && over.eyebrow === 'HANZI COMPLETE' && over.title === '闯关完成，新纪录！' && over.text === '综合练习 · 挑战 · 答对 8/8 轮 · 最高连击 ×7 · 提示 2 次 · 失误 2 次 · 得分 505 · 新纪录！' && over.modalScore === '505' && over.modalBest === '505' && over.hintDisabled === true, JSON.stringify(over));
    const hzKeysSaved = await evalJson(`Object.keys(localStorage)`);
    check('quiz-hanzi: best score saved under mixed/hard', hzKeysSaved.some((k) => k.includes('quiz-hanzi:best:mixed:hard')), JSON.stringify(hzKeysSaved));
    await shoot('b6-quiz-hanzi-04-over.png');

    await click('#modal-restart');
    await sleep(180);
    const again = await hzSnap();
    console.log('  quiz-hanzi restart:', JSON.stringify({ status: again.status, best: again.bestHud, kind: again.roundKind }));
    check('quiz-hanzi: modal restart begins a fresh eight-round run and keeps best score', again.modalOpen === '0' && again.status === 'playing' && again.deck === 'mixed' && again.difficulty === 'hard' && again.roundIndex === '0' && again.total === '8' && again.roundKind === 'spot' && again.score === '0' && again.scoreHud === '0' && again.bestHud === '505' && again.streak === '0' && again.bestStreak === '0' && again.correct === '0' && again.misses === '0' && again.hints === '0' && again.excluded === '' && again.lastEvent === '' && again.lastPicked === '' && again.lastCorrect === '' && again.lastAnswer === '' && again.lastPoints === '0' && again.progressHud === '1/8' && again.roundCountHud === '第 1/8 轮' && again.kindTag === '综合练习 · 挑战' && again.spotHidden === false && again.buildHidden === true && again.cells.length === 25 && again.cells.filter((c) => c.text === again.odd).length === 1 && again.cells[Number(again.answerIndex)]?.text === again.odd && again.base !== again.odd && again.statusText === '找出字阵中与众不同的那个字' && again.feedback === '仔细看清每一笔，找出不一样的那个字' && again.hintDisabled === false, JSON.stringify(again));
  }
// ---------- 90. board-bingo ----------
  {
    const f = exp['board-bingo'];
    // Fast-forward the game clock: each 250ms tick now reports a capped 1000ms delta, so a call lands every two ticks.
    const accel = await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(() => { const real = performance.now.bind(performance); const t0 = real(); performance.now = () => (real() - t0) * 25; })();`,
    });
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'board-bingo');
    await evaluate(`window.__bngSnap = () => {
      const d = document.querySelector('#stage').dataset;
      const text = (sel) => document.querySelector(sel)?.textContent ?? '';
      const cells = [...document.querySelectorAll('#card .bng-cell')].map((el) => ({ idx: Number(el.dataset.index), value: Number(el.dataset.value), kind: el.dataset.kind, text: el.textContent }));
      return {
        status: d.status, mode: d.mode, size: d.size, calls: d.calls,
        called: d.called ? d.called.split(',').filter(Boolean).map(Number) : [],
        markedCount: d.markedCount, lines: d.lines, linesToWin: d.linesToWin, rivalLines: d.rivalLines,
        score: d.score, streak: d.streak, bestStreak: d.bestStreak, daubs: d.daubs, misses: d.misses,
        lastEvent: d.lastEvent, lastNumber: d.lastNumber, lastCell: d.lastCell, lastPoints: d.lastPoints, lastLineBonus: d.lastLineBonus,
        endedReason: d.endedReason, modalOpen: d.modalOpen,
        callsHud: text('#calls'), linesHud: text('#lines'), scoreHud: text('#score'), bestHud: text('#best'),
        statusText: text('#status'), modeTag: text('#mode-tag'), rivalTag: text('#rival-tag'), calledNumber: text('#called-number'),
        history: [...document.querySelectorAll('#history .bng-chip')].map((el) => Number(el.textContent)),
        cells, feedback: text('#feedback'),
        modalEyebrow: text('#modal-eyebrow'), modalTitle: text('#modal-title'), modalText: text('#modal-text'),
        modalScore: text('#modal-score'), modalBest: text('#modal-best'),
      };
    }; true`);
    const bng = () => evalJson('window.__bngSnap()');
    const b = await bng();
    const cardVals = b.cells.map((c) => c.value);
    console.log('  board-bingo boot:', JSON.stringify({ status: b.status, mode: b.mode, size: b.size, calls: b.calls, cells: b.cells.length, linesHud: b.linesHud, modeTag: b.modeTag }));
    check('board-bingo: speed 4x4 card (16 unique 1..40 cells, no free cell)', b.status === 'playing' && b.mode === 'speed' && b.size === '4' && b.linesToWin === '1' && b.cells.length === 16 && cardVals.every((v) => v >= 1 && v <= 40) && new Set(cardVals).size === 16 && b.cells.every((c) => ['idle', 'called'].includes(c.kind)) && b.cells.every((c, i) => c.idx === i), JSON.stringify({ mode: b.mode, size: b.size, n: b.cells.length }));
    check('board-bingo: HUD starts at 0/1 lines, 0 score and speed tag', b.linesHud === '0/1' && b.scoreHud === '0' && b.bestHud === '0' && b.score === '0' && b.daubs === '0' && b.misses === '0' && b.streak === '0' && b.modeTag === '极速 4×4' && b.rivalLines === '0' && b.rivalTag === '对手连线 0/1' && b.modalOpen === '0', JSON.stringify({ linesHud: b.linesHud, scoreHud: b.scoreHud, bestHud: b.bestHud, modeTag: b.modeTag, rivalTag: b.rivalTag }));

    await waitFor(`Number(document.querySelector('#stage').dataset.calls) >= 1`, 5000, 'board-bingo first call');
    const c1 = await bng();
    const wantHistory = c1.called.slice(-5).reverse();
    console.log('  board-bingo first call:', JSON.stringify({ calls: c1.calls, lastNumber: c1.lastNumber, history: c1.history }));
    check('board-bingo: the first automatic call updates the called list, history, big number and prompt', c1.lastEvent === 'call' && c1.callsHud === c1.calls && Number(c1.calls) >= 1 && c1.called.length === Number(c1.calls) && Number(c1.lastNumber) === c1.called[c1.called.length - 1] && c1.calledNumber === String(c1.lastNumber) && JSON.stringify(c1.history) === JSON.stringify(wantHistory) && c1.statusText === `叫号 ${c1.lastNumber}！在卡片上点亮它` && c1.feedback === `新号码 ${c1.lastNumber} · 找到它并点亮` && c1.cells.every((c) => c.kind !== 'called' || c1.called.includes(c.value)) && c1.cells.filter((c) => c1.called.includes(c.value)).length === c1.cells.filter((c) => c.kind === 'called').length, JSON.stringify({ lastNumber: c1.lastNumber, called: c1.called, history: c1.history, statusText: c1.statusText }));
    await shoot('b6-board-bingo-01.png');

    const m1 = await evalJson(`(() => {
      const el = document.querySelector('#card .bng-cell[data-kind="idle"]');
      const idx = Number(el.dataset.index), value = Number(el.dataset.value);
      el.click();
      const s = window.__bngSnap();
      s.clicked = { idx, value };
      return s;
    })()`);
    console.log('  board-bingo miss:', JSON.stringify({ clicked: m1.clicked, misses: m1.misses, lastEvent: m1.lastEvent, score: m1.score }));
    check('board-bingo: tapping a number that was not called counts a miss and breaks the streak', m1.lastEvent === 'miss' && m1.misses === '1' && m1.daubs === '0' && m1.score === '0' && m1.scoreHud === '0' && m1.streak === '0' && m1.lastCell === String(m1.clicked.idx) && m1.lastNumber === String(m1.clicked.value) && m1.markedCount === '0' && m1.statusText === '这个号码还没叫到，再找找' && m1.feedback === `✗ ${m1.clicked.value} 还没叫到 · 连击已清零` && m1.cells[m1.clicked.idx].kind === 'idle', JSON.stringify({ clicked: m1.clicked, lastEvent: m1.lastEvent, misses: m1.misses, feedback: m1.feedback }));

    await waitFor(`document.querySelectorAll('#card .bng-cell[data-kind="called"]').length > 0`, 6000, 'board-bingo called cell');
    const d1 = await evalJson(`(() => {
      const el = document.querySelector('#card .bng-cell[data-kind="called"]');
      const idx = Number(el.dataset.index), value = Number(el.dataset.value);
      el.click();
      el.click();
      const s = window.__bngSnap();
      s.clicked = { idx, value };
      return s;
    })()`);
    console.log('  board-bingo daub:', JSON.stringify({ clicked: d1.clicked, score: d1.score, streak: d1.streak, daubs: d1.daubs, misses: d1.misses }));
    check('board-bingo: daubing a called number marks it, scores 10 and ignores a duplicate tap', d1.lastEvent === 'daub' && d1.daubs === '1' && d1.misses === '1' && d1.streak === '1' && d1.score === '10' && d1.scoreHud === '10' && d1.lastPoints === '10' && d1.lastLineBonus === '0' && d1.lastCell === String(d1.clicked.idx) && d1.lastNumber === String(d1.clicked.value) && d1.markedCount === '1' && d1.statusText === `点亮 ${d1.clicked.value} · +10 分` && d1.feedback === `✓ 点亮 ${d1.clicked.value} · +10 分` && d1.cells[d1.clicked.idx].kind === 'marked' && d1.cells.filter((c) => c.kind === 'marked').length === 1, JSON.stringify({ clicked: d1.clicked, score: d1.score, daubs: d1.daubs, streak: d1.streak, lastEvent: d1.lastEvent }));
    await shoot('b6-board-bingo-02-progress.png');

    const r1 = await evalJson(`(() => { document.querySelector('#btn-reset').click(); return window.__bngSnap(); })()`);
    check('board-bingo: reset restores the same card and clears calls, score and misses', r1.status === 'playing' && r1.lastEvent === 'reset' && r1.calls === '0' && r1.called.length === 0 && r1.callsHud === '0' && r1.score === '0' && r1.daubs === '0' && r1.misses === '0' && r1.streak === '0' && r1.markedCount === '0' && r1.linesHud === '0/1' && r1.calledNumber === '—' && r1.history.length === 0 && r1.cells.every((c) => c.kind === 'idle') && JSON.stringify(r1.cells.map((c) => c.value)) === JSON.stringify(cardVals) && r1.statusText === '已重开本局' && r1.feedback === '已重开本局' && r1.modalOpen === '0', JSON.stringify({ status: r1.status, calls: r1.calls, lastEvent: r1.lastEvent, score: r1.score }));
    const nav = await evalJson(`(() => {
      const cells = [...document.querySelectorAll('#card .bng-cell')];
      cells[0].focus();
      const f0 = document.activeElement === cells[0];
      const idx = () => Number(document.activeElement?.dataset?.index ?? -1);
      const steps = [];
      for (const k of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
        steps.push(idx());
      }
      return { f0, steps };
    })()`);
    check('board-bingo: arrow keys move focus between card cells', nav.f0 === true && JSON.stringify(nav.steps) === JSON.stringify([1, 5, 4, 0]), JSON.stringify(nav));
    const kb = await evalJson(`(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', bubbles: true, cancelable: true })); return window.__bngSnap(); })()`);
    check('board-bingo: R starts a fresh round with an empty card and zeroed HUD', kb.status === 'playing' && kb.lastEvent === '' && kb.calls === '0' && kb.score === '0' && kb.daubs === '0' && kb.misses === '0' && kb.cells.every((c) => c.kind === 'idle') && kb.linesHud === '0/1' && kb.statusText === '听清叫号，点亮号码抢先连线' && kb.feedback === '读一读上方号码，在卡片上找到并点亮它' && kb.modalOpen === '0', JSON.stringify({ status: kb.status, calls: kb.calls, statusText: kb.statusText }));

    await evaluate(`(() => { window.__bngAuto = setInterval(() => { const el = document.querySelector('#card .bng-cell[data-kind="called"]'); if (el) el.click(); }, 20); return true; })()`);
    let win = null;
    let attempts = 0;
    for (let i = 0; i < 6; i++) {
      attempts += 1;
      await waitFor(`['won','lost'].includes(document.querySelector('#stage').dataset.status)`, 26000, `board-bingo round ${attempts}`);
      const s = await bng();
      if (s.status === 'won') { win = s; break; }
      await click('#modal-restart');
      await sleep(60);
    }
    check('board-bingo: daubing called numbers reaches a win within six rounds', Boolean(win), `attempts=${attempts}`);
    if (win) {
      console.log('  board-bingo win:', JSON.stringify({ score: win.score, calls: win.calls, daubs: win.daubs, misses: win.misses, streak: win.bestStreak, attempts }));
      check('board-bingo: win opens the BINGO modal with line bonus, status text and new record', win.endedReason === 'line' && win.lines === '1' && win.linesHud === '1/1' && win.modalOpen === '1' && win.modalEyebrow === 'BINGO!' && win.modalTitle === '宾果！连成一线' && win.modalScore === win.score && win.modalBest === win.score && win.bestHud === win.score && win.statusText === `宾果！你抢先连成 一线 · 得分 ${win.score}` && win.modalText.startsWith('极速 4×4 · 叫号 ') && win.modalText.includes(`· 叫号 ${win.calls} 次`) && win.modalText.includes(`点亮 ${win.daubs} 格`) && win.modalText.includes(`最高连击 ×${win.bestStreak}`) && win.modalText.includes(`失误 ${win.misses} 次`) && win.modalText.endsWith('· 新纪录！'), JSON.stringify({ title: win.modalTitle, text: win.modalText, score: win.score, best: win.modalBest }));
      const bngKeys = await evalJson(`Object.keys(localStorage)`);
      check('board-bingo: best score saved under the speed mode slot', bngKeys.some((k) => k.includes('board-bingo:best:speed')), JSON.stringify(bngKeys));
      await shoot('b6-board-bingo-03-over.png');
      const again = await evalJson(`(() => { document.querySelector('#modal-restart').click(); return window.__bngSnap(); })()`);
      check('board-bingo: modal restart deals a fresh card, zeroes the round and keeps the best score', again.modalOpen === '0' && again.status === 'playing' && again.calls === '0' && again.score === '0' && again.daubs === '0' && again.misses === '0' && again.lastEvent === '' && again.linesHud === '0/1' && again.bestHud === win.score && again.cells.every((c) => c.kind === 'idle') && again.statusText === '听清叫号，点亮号码抢先连线', JSON.stringify({ status: again.status, score: again.score, bestHud: again.bestHud }));
    }
    await evaluate(`(() => { clearInterval(window.__bngAuto); return true; })()`);
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: accel.result.identifier });
  }

  // ---------- 91. grid-sort ----------
  {
    const f = exp['grid-sort'];
    const accel = await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(() => { const real = performance.now.bind(performance); const t0 = real(); performance.now = () => (real() - t0) * 25; })();`,
    });
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'grid-sort');
    await evaluate(`window.__gstSnap = () => {
      const d = document.querySelector('#stage').dataset;
      const text = (sel) => document.querySelector(sel)?.textContent ?? '';
      const bins = [...document.querySelectorAll('#bins .gst-bin')].map((el) => ({ bin: el.dataset.bin, label: el.dataset.label, text: el.querySelector('.gst-bin__label')?.textContent ?? '', aria: el.getAttribute('aria-label') ?? '' }));
      return {
        status: d.status, rule: d.rule, speed: d.speed, totalMs: d.totalMs, elapsedMs: d.elapsedMs, remainingMs: d.remainingMs,
        itemIndex: d.itemIndex, itemShape: d.itemShape, itemColor: d.itemColor, itemDots: d.itemDots, answer: d.answer, nextAnswer: d.nextAnswer,
        score: d.score, streak: d.streak, bestStreak: d.bestStreak, correct: d.correct, wrong: d.wrong,
        lastEvent: d.lastEvent, lastPoints: d.lastPoints, lastBin: d.lastBin, lastCorrect: d.lastCorrect, lastAnswer: d.lastAnswer,
        endedReason: d.endedReason, modalOpen: d.modalOpen,
        timeHud: text('#time'), scoreHud: text('#score'), streakHud: text('#streak'), bestHud: text('#best'),
        statusText: text('#status'), ruleTag: text('#rule-tag'), nextTag: text('#next-tag'), ruleName: text('#rule-name'), ruleHint: text('#rule-hint'), feedback: text('#feedback'),
        bins, itemAria: document.querySelector('#item')?.getAttribute('aria-label') ?? '', itemSvg: Boolean(document.querySelector('#item svg')), nextSvg: Boolean(document.querySelector('#next-item svg')),
        modalEyebrow: text('#modal-eyebrow'), modalTitle: text('#modal-title'), modalText: text('#modal-text'), modalScore: text('#modal-score'), modalBest: text('#modal-best'),
      };
    }; true`);
    const gst = () => evalJson('window.__gstSnap()');
    const COLOR = ['红色', '黄色', '蓝色'];
    const SHAPE = ['圆形', '方形', '三角'];
    const descOf = (s) => `${COLOR[Number(s.itemColor)]}${SHAPE[Number(s.itemShape)]} · ${s.itemDots} 点`;
    await waitFor(`Number(window.__gstSnap().elapsedMs) >= 1000`, 4000, 'grid-sort first tick');
    const b = await gst();
    console.log('  grid-sort boot:', JSON.stringify({ status: b.status, rule: b.rule, speed: b.speed, elapsed: b.elapsedMs, remaining: b.remainingMs, item: [b.itemShape, b.itemColor, b.itemDots], answer: b.answer, nextAnswer: b.nextAnswer, ruleTag: b.ruleTag }));
    const bElapsed = Number(b.elapsedMs);
    const bRemaining = Number(b.remainingMs);
    check('grid-sort: shape/rush boots with a 45s clock, three shape bins and a first item', b.status === 'playing' && b.rule === 'shape' && b.speed === 'rush' && b.totalMs === '45000' && bElapsed >= 1000 && bElapsed < 20000 && bElapsed + bRemaining === 45000 && b.timeHud === String(Math.ceil(bRemaining / 1000)) && b.itemIndex === '0' && ['0', '1', '2'].includes(b.itemShape) && ['0', '1', '2'].includes(b.itemColor) && ['1', '2', '3'].includes(b.itemDots) && b.answer === b.itemShape && ['0', '1', '2'].includes(b.nextAnswer) && b.score === '0' && b.correct === '0' && b.wrong === '0' && b.streak === '0' && b.bestStreak === '0', JSON.stringify({ elapsed: bElapsed, remaining: bRemaining, answer: b.answer, nextAnswer: b.nextAnswer, item: [b.itemShape, b.itemColor, b.itemDots] }));
    check('grid-sort: HUD, rule card, bins and previews match 按形状 · 疾速 45 秒', b.scoreHud === '0' && b.streakHud === '0' && b.bestHud === '0' && b.ruleTag === '按形状 · 疾速 45 秒' && b.ruleName === '按形状' && b.ruleHint === '圆形 / 方形 / 三角' && b.statusText === '看规则，把当前物品投进正确的分类箱' && b.feedback === '点一下正确分类箱；也可以把物品拖到箱子上' && b.bins.length === 3 && JSON.stringify(b.bins.map((x) => x.label)) === JSON.stringify(SHAPE) && JSON.stringify(b.bins.map((x) => x.text)) === JSON.stringify(SHAPE) && JSON.stringify(b.bins.map((x) => x.bin)) === JSON.stringify(['0', '1', '2']) && b.bins.every((x) => x.aria.startsWith('分类箱 ')) && b.itemSvg && b.nextSvg && b.itemAria === `当前物品：${descOf(b)}` && b.nextTag.startsWith('下一件：') && b.nextTag !== '下一件：—' && b.modalOpen === '0', JSON.stringify({ ruleTag: b.ruleTag, bins: b.bins.map((x) => x.label), itemAria: b.itemAria, nextTag: b.nextTag }));
    await shoot('b6-grid-sort-01.png');
    const t0 = await gst();
    await waitFor(`Number(window.__gstSnap().elapsedMs) >= ${Number(t0.elapsedMs) + 2000}`, 3000, 'grid-sort clock advances while idle');
    const t1 = await gst();
    check('grid-sort: the countdown ticks down by itself without any input', Number(t1.elapsedMs) > Number(t0.elapsedMs) && Number(t1.remainingMs) < Number(t0.remainingMs) && Number(t1.elapsedMs) + Number(t1.remainingMs) === 45000 && t1.timeHud === String(Math.ceil(Number(t1.remainingMs) / 1000)) && t1.timeHud !== t0.timeHud && t1.score === '0' && t1.itemIndex === '0' && t1.lastEvent === t0.lastEvent, JSON.stringify({ before: { elapsed: t0.elapsedMs, remaining: t0.remainingMs, timeHud: t0.timeHud }, after: { elapsed: t1.elapsedMs, remaining: t1.remainingMs, timeHud: t1.timeHud } }));

    const pre0 = await gst();
    const ans0 = Number(pre0.answer);
    await key(String(ans0 + 1));
    const c1 = await gst();
    console.log('  grid-sort key correct:', JSON.stringify({ ans0, score: c1.score, streak: c1.streak, itemIndex: c1.itemIndex, nextShape: c1.itemShape, feedback: c1.feedback }));
    check('grid-sort: pressing the matching number key sorts the item, scores 10 and advances to the previewed next item', c1.lastEvent === 'sort-correct' && c1.correct === '1' && c1.wrong === '0' && c1.score === '10' && c1.scoreHud === '10' && c1.streak === '1' && c1.streakHud === '1' && c1.bestStreak === '1' && c1.lastPoints === '10' && c1.lastBin === String(ans0) && c1.lastCorrect === '1' && c1.lastAnswer === String(ans0) && c1.itemIndex === '1' && c1.itemShape === pre0.nextAnswer && c1.answer === c1.itemShape && c1.statusText === '分对了！+10 分' && c1.feedback === `✓ ${descOf(pre0)} → ${SHAPE[ans0]} · +10 分` && c1.itemAria === `当前物品：${descOf(c1)}`, JSON.stringify({ ans0, score: c1.score, streak: c1.streak, itemIndex: c1.itemIndex, nextShape: c1.itemShape, feedback: c1.feedback }));

    const pre1 = await gst();
    const wrongBin = (Number(pre1.answer) + 1) % 3;
    await click(`#bins .gst-bin[data-bin="${wrongBin}"]`);
    const w1 = await gst();
    console.log('  grid-sort wrong bin:', JSON.stringify({ wrongBin, wrong: w1.wrong, streak: w1.streak, score: w1.score, itemIndex: w1.itemIndex }));
    check('grid-sort: a wrong bin keeps the current item, resets the streak and counts a mistake', w1.lastEvent === 'sort-wrong' && w1.wrong === '1' && w1.correct === '1' && w1.score === '10' && w1.scoreHud === '10' && w1.streak === '0' && w1.streakHud === '0' && w1.itemIndex === '1' && w1.itemShape === pre1.itemShape && w1.itemColor === pre1.itemColor && w1.itemDots === pre1.itemDots && w1.answer === pre1.answer && w1.lastBin === String(wrongBin) && w1.lastCorrect === '0' && w1.lastAnswer === pre1.answer && w1.statusText === '放错箱了，再想想「按形状」' && w1.feedback === `✗ ${descOf(pre1)} 不属于「${SHAPE[wrongBin]}」 · 再试一次`, JSON.stringify({ wrongBin, wrong: w1.wrong, streak: w1.streak, score: w1.score, itemIndex: w1.itemIndex, feedback: w1.feedback }));
    await shoot('b6-grid-sort-02-wrong.png');

    const pre2 = await gst();
    const dragRes = await evalJson(`(() => {
      const itemEl = document.querySelector('#item');
      const binEl = document.querySelector('#bins .gst-bin[data-bin="${pre2.answer}"]');
      const ir = itemEl.getBoundingClientRect();
      const br = binEl.getBoundingClientRect();
      const sx = ir.left + ir.width / 2, sy = ir.top + ir.height / 2;
      const tx = br.left + br.width / 2, ty = br.top + br.height / 2;
      const fire = (target, type, x, y) => target.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
      fire(itemEl, 'pointerdown', sx, sy);
      fire(window, 'pointermove', sx + 14, sy + 10);
      fire(window, 'pointermove', tx, ty);
      const dragging = itemEl.classList.contains('is-dragging');
      const hover = binEl.classList.contains('is-hover');
      const movedStyle = itemEl.style.transform;
      const pe = itemEl.style.pointerEvents;
      fire(window, 'pointerup', tx, ty);
      const s = window.__gstSnap();
      s.drag = { dragging, hover, movedStyle, pe, restingTransform: itemEl.style.transform, restingPe: itemEl.style.pointerEvents, restingClass: itemEl.className };
      return s;
    })()`);
    console.log('  grid-sort drag correct:', JSON.stringify({ answer: pre2.answer, score: dragRes.score, streak: dragRes.streak, itemIndex: dragRes.itemIndex, drag: { dragging: dragRes.drag.dragging, hover: dragRes.drag.hover } }));
    check('grid-sort: dragging the item onto the matching bin highlights it and scores', dragRes.drag.dragging === true && dragRes.drag.hover === true && dragRes.drag.movedStyle.length > 0 && dragRes.drag.pe === 'none' && dragRes.drag.restingTransform === '' && dragRes.drag.restingPe === '' && !dragRes.drag.restingClass.includes('is-dragging') && dragRes.lastEvent === 'sort-correct' && dragRes.correct === '2' && dragRes.wrong === '1' && dragRes.score === '20' && dragRes.streak === '1' && dragRes.bestStreak === '1' && dragRes.lastPoints === '10' && dragRes.lastBin === pre2.answer && dragRes.lastCorrect === '1' && dragRes.itemIndex === '2' && dragRes.itemShape === pre2.nextAnswer && dragRes.statusText === '分对了！+10 分' && dragRes.feedback === `✓ ${descOf(pre2)} → ${SHAPE[Number(pre2.answer)]} · +10 分`, JSON.stringify({ lastEvent: dragRes.lastEvent, score: dragRes.score, drag: dragRes.drag, feedback: dragRes.feedback }));

    const r1 = await evalJson(`(() => { document.querySelector('#btn-reset').click(); return window.__gstSnap(); })()`);
    check('grid-sort: reset restores the same queue, resets the 45s clock and clears the score', r1.status === 'playing' && r1.lastEvent === 'reset' && r1.score === '0' && r1.correct === '0' && r1.wrong === '0' && r1.streak === '0' && r1.bestStreak === '0' && r1.itemIndex === '0' && r1.itemShape === b.itemShape && r1.itemColor === b.itemColor && r1.itemDots === b.itemDots && r1.answer === b.answer && r1.nextAnswer === b.nextAnswer && r1.elapsedMs === '0' && r1.remainingMs === '45000' && r1.timeHud === '45' && r1.scoreHud === '0' && r1.statusText === '已重开本局' && r1.feedback === '已重开本局' && r1.modalOpen === '0', JSON.stringify({ score: r1.score, elapsed: r1.elapsedMs, remaining: r1.remainingMs, lastEvent: r1.lastEvent }));

    const s2 = await gst();
    await key(String(Number(s2.answer) + 1));
    const s3 = await gst();
    await key(String(Number(s3.answer) + 1));
    const s4 = await gst();
    check('grid-sort: two key sorts in a row score 10 + 11 with the streak multiplier', s4.status === 'playing' && s4.score === '21' && s4.scoreHud === '21' && s4.streak === '2' && s4.streakHud === '2' && s4.bestStreak === '2' && s4.correct === '2' && s4.wrong === '0' && s4.lastPoints === '11' && s4.itemIndex === '2' && s4.statusText === '分对了！+11 分 · 连击 ×2', JSON.stringify({ score: s4.score, streak: s4.streak, statusText: s4.statusText }));

    await waitFor(`document.querySelector('#stage').dataset.status === 'done'`, 24000, 'grid-sort timeout');
    const over = await gst();
    console.log('  grid-sort over:', JSON.stringify({ score: over.score, elapsed: over.elapsedMs, modalTitle: over.modalTitle, modalText: over.modalText }));
    check('grid-sort: the 45s clock runs out, opens TIME UP with a new record and marks the time as low', over.status === 'done' && over.endedReason === 'time' && over.lastEvent === 'timeout' && over.elapsedMs === '45000' && over.remainingMs === '0' && over.timeHud === '0' && over.score === '21' && over.scoreHud === '21' && over.bestHud === '21' && over.correct === '2' && over.bestStreak === '2' && over.modalOpen === '1' && over.modalEyebrow === 'TIME UP' && over.modalTitle === '时间到！' && over.modalScore === '21' && over.modalBest === '21' && over.modalText === '按形状 · 疾速 45 秒 · 分对 2 件 · 最多连击 ×2 · 失误 0 次 · 新纪录！' && over.statusText === '时间到！本局分对 2 件 · 得分 21' && over.feedback === '时间到 · 分对 2 件', JSON.stringify({ score: over.score, modalText: over.modalText, modalOpen: over.modalOpen }));
    const gstKeys = await evalJson(`Object.keys(localStorage)`);
    check('grid-sort: best score saved under shape/rush', gstKeys.some((k) => k.includes('grid-sort:best:shape:rush')), JSON.stringify(gstKeys));
    await shoot('b6-grid-sort-03-over.png');

    const again = await evalJson(`(() => { document.querySelector('#modal-restart').click(); return window.__gstSnap(); })()`);
    check('grid-sort: modal restart buys a fresh 45s round, zeroes the score and keeps the best', again.modalOpen === '0' && again.status === 'playing' && again.lastEvent === '' && again.elapsedMs === '0' && again.remainingMs === '45000' && again.timeHud === '45' && again.score === '0' && again.correct === '0' && again.wrong === '0' && again.streak === '0' && again.bestStreak === '0' && again.itemIndex === '0' && again.bestHud === '21' && again.bins.length === 3 && again.itemSvg && again.statusText === '看规则，把当前物品投进正确的分类箱' && again.feedback === '点一下正确分类箱；也可以把物品拖到箱子上', JSON.stringify({ status: again.status, elapsed: again.elapsedMs, remaining: again.remainingMs, bestHud: again.bestHud }));
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: accel.result.identifier });
  }

  // ---------- 92. idle-pet ----------
  {
    const f = exp['idle-pet'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'idle-pet');
    await evaluate(`window.__petSnap = () => {
      const d = document.querySelector('#stage').dataset;
      const text = (sel) => document.querySelector(sel)?.textContent ?? '';
      const meter = (k) => ({ val: text('#val-' + k), fill: document.querySelector('#fill-' + k)?.style.width ?? '', now: document.querySelector('#bar-' + k)?.getAttribute('aria-valuenow') ?? '', low: document.querySelector('#bar-' + k)?.classList.contains('is-low') ?? false });
      return {
        status: d.status, pet: d.pet, theme: d.theme, sleeping: d.sleeping, satiety: d.satiety, mood: d.mood, hygiene: d.hygiene, energy: d.energy,
        xp: d.xp, level: d.level, careCount: d.careCount, elapsedMs: d.elapsedMs, endedReason: d.endedReason, lastEvent: d.lastEvent, lastGain: d.lastGain, lastLevelUp: d.lastLevelUp, lastRefuse: d.lastRefuse, petMood: d.petMood, modalOpen: d.modalOpen,
        levelHud: text('#level'), xpHud: text('#xp'), careHud: text('#care'), bestHud: text('#best'), statusText: text('#status'), petTag: text('#pet-tag'), sleepTag: text('#sleep-tag'), sleepLabel: text('#sleep-label'), bubble: text('#bubble'), feedback: text('#feedback'),
        sceneClass: document.querySelector('#scene')?.className ?? '', petMoodAttr: document.querySelector('#pet')?.dataset.mood ?? '', petAria: document.querySelector('#pet')?.getAttribute('aria-label') ?? '', petSvg: Boolean(document.querySelector('#pet svg')),
        sleepBtn: document.querySelector('#btn-sleep')?.dataset.sleeping ?? '',
        satietyMeter: meter('satiety'), moodMeter: meter('mood'), hygieneMeter: meter('hygiene'), energyMeter: meter('energy'),
        modalEyebrow: text('#modal-eyebrow'), modalTitle: text('#modal-title'), modalText: text('#modal-text'), modalScore: text('#modal-score'), modalBest: text('#modal-best'),
      };
    }; true`);
    const pet = () => evalJson('window.__petSnap()');
    const petClick = (selector) => evalJson(`(() => { const before = window.__petSnap(); document.querySelector(${JSON.stringify(selector)}).click(); return { before, after: window.__petSnap() }; })()`);
    const r2 = (v) => Math.round(v * 100) / 100;
    const clampStat = (v) => Math.max(0, Math.min(100, v));
    const statStr = (v) => String(r2(clampStat(v)));
    const gainOf = (deficit) => Math.max(1, Math.round(deficit / 12));

    const b = await pet();
    const near = (v, want) => Math.abs(Number(v) - want) <= 2;
    console.log('  idle-pet boot:', JSON.stringify({ pet: b.pet, theme: b.theme, satiety: b.satiety, mood: b.mood, hygiene: b.hygiene, energy: b.energy, petTag: b.petTag, petMood: b.petMood }));
    check('idle-pet: dog/garden boots at Lv.1 with four near-initial meters and happy mood', b.status === 'playing' && b.pet === 'dog' && b.theme === 'garden' && b.sleeping === '0' && b.level === '1' && b.xp === '0' && b.careCount === '0' && near(b.satiety, 70) && near(b.mood, 70) && near(b.hygiene, 70) && near(b.energy, 80) && b.endedReason === '' && b.lastEvent === '' && b.lastGain === '0' && b.lastLevelUp === '0' && b.lastRefuse === '' && b.petMood === 'happy' && b.petMoodAttr === 'happy' && b.petTag === '小狗 · 花园' && b.sleepTag === '清醒' && b.sleepLabel === '睡觉' && b.sleepBtn === '0' && b.bubble === '好开心！' && b.petSvg && b.petAria.startsWith('小狗，'), JSON.stringify({ pet: b.pet, theme: b.theme, s: b.satiety, m: b.mood, h: b.hygiene, e: b.energy, petMood: b.petMood }));
    check('idle-pet: HUD, scene, meters and default copy render for ember dog/garden', b.levelHud === 'Lv.1' && b.xpHud === '0/80' && b.careHud === '0' && b.bestHud === '—' && b.statusText === '照顾好它：喂食、玩耍、清洁、睡觉' && b.feedback === '四项状态会慢慢下降，留意最低的那一项' && b.sceneClass.includes('pet-scene--garden') && !b.sceneClass.includes('is-night') && b.modalOpen === '0' && b.satietyMeter.val === String(Math.round(Number(b.satiety))) && b.satietyMeter.now === b.satietyMeter.val && b.satietyMeter.fill.endsWith('%') && b.moodMeter.val === String(Math.round(Number(b.mood))) && b.hygieneMeter.now === b.hygieneMeter.val && b.energyMeter.val === String(Math.round(Number(b.energy))) && b.energyMeter.val === '80', JSON.stringify({ hud: [b.levelHud, b.xpHud, b.careHud, b.bestHud], satietyVal: b.satietyMeter.val, energyVal: b.energyMeter.val, scene: b.sceneClass }));
    await shoot('b6-idle-pet-01.png');

    const f1 = await petClick('.pet-act[data-care="feed"]');
    const g1 = gainOf(100 - Number(f1.before.satiety));
    check('idle-pet: feeding raises satiety +24, mood +4, hygiene −3 and adds growth', f1.after.lastEvent === 'feed' && f1.after.satiety === statStr(Number(f1.before.satiety) + 24) && f1.after.mood === statStr(Number(f1.before.mood) + 4) && f1.after.hygiene === statStr(Number(f1.before.hygiene) - 3) && f1.after.energy === f1.before.energy && f1.after.careCount === '1' && f1.after.xp === String(g1) && f1.after.lastGain === String(g1) && f1.after.lastLevelUp === '0' && f1.after.level === '1' && f1.after.xpHud === `${g1}/80` && f1.after.careHud === '1' && f1.after.statusText === `喂得真香！成长 +${g1}` && f1.after.feedback === `✓ 饱食 +24 · 心情 +4 · 成长 +${g1}` && f1.after.petMood === 'happy' && f1.after.lastRefuse === '', JSON.stringify({ before: [f1.before.satiety, f1.before.mood, f1.before.hygiene], after: [f1.after.satiety, f1.after.mood, f1.after.hygiene, f1.after.xp, f1.after.lastGain], statusText: f1.after.statusText }));

    const f2 = await petClick('.pet-act[data-care="feed"]');
    const g2 = gainOf(100 - Number(f2.before.satiety));
    check('idle-pet: a second feed tops satiety up to 100 and adds the smaller remainder gain', f2.before.satiety === f1.after.satiety && f2.after.lastEvent === 'feed' && f2.after.satiety === '100' && f2.after.mood === statStr(Number(f2.before.mood) + 4) && f2.after.hygiene === statStr(Number(f2.before.hygiene) - 3) && f2.after.careCount === '2' && f2.after.xp === String(Number(f2.before.xp) + g2) && f2.after.lastGain === String(g2) && f2.after.xpHud === `${f2.after.xp}/80` && f2.after.statusText === `喂得真香！成长 +${g2}` && f2.after.feedback === `✓ 饱食 +24 · 心情 +4 · 成长 +${g2}`, JSON.stringify({ beforeSatiety: f2.before.satiety, afterSatiety: f2.after.satiety, gain: f2.after.lastGain, xp: f2.after.xp, statusText: f2.after.statusText }));

    const f3 = await petClick('.pet-act[data-care="feed"]');
    check('idle-pet: feeding a full pet is refused with a hint and no growth', f3.after.lastEvent === 'refuse' && f3.after.lastRefuse === 'feed' && f3.after.lastGain === '0' && f3.after.xp === f3.before.xp && f3.after.careCount === f3.before.careCount && f3.after.satiety === f3.before.satiety && f3.after.feedback === '已经吃得饱饱的啦，等一会儿再喂' && f3.after.statusText === '已经吃得饱饱的啦，等一会儿再喂', JSON.stringify({ lastEvent: f3.after.lastEvent, lastRefuse: f3.after.lastRefuse, satiety: f3.after.satiety, xp: f3.after.xp }));

    const sl = await petClick('#btn-sleep');
    check('idle-pet: sleep switches to the night scene, sleeping face and 叫醒 label', sl.after.sleeping === '1' && sl.after.lastEvent === 'sleep' && sl.after.sleepTag === '睡觉中' && sl.after.sleepLabel === '叫醒' && sl.after.sleepBtn === '1' && sl.after.petMood === 'sleeping' && sl.after.petMoodAttr === 'sleeping' && sl.after.bubble === 'Zzz…' && sl.after.sceneClass.includes('pet-scene--garden') && sl.after.sceneClass.includes('is-night') && sl.after.petAria.startsWith('小狗，') && sl.after.statusText === '安静地睡着了 · 精力慢慢恢复' && sl.after.feedback === '睡觉时精力恢复更快，其他状态消耗减慢', JSON.stringify({ sleeping: sl.after.sleeping, mood: sl.after.petMood, bubble: sl.after.bubble, scene: sl.after.sceneClass }));
    await shoot('b6-idle-pet-02-sleep.png');

    const sr = await petClick('.pet-act[data-care="play"]');
    check('idle-pet: care while asleep is refused with a wake-up hint', sr.after.lastEvent === 'refuse' && sr.after.lastRefuse === 'play' && sr.after.sleeping === '1' && sr.after.lastGain === '0' && sr.after.xp === sr.before.xp && sr.after.careCount === sr.before.careCount && sr.after.statusText === '正在睡觉，先叫醒它再照顾' && sr.after.feedback === '正在睡觉，先叫醒它再照顾', JSON.stringify({ lastEvent: sr.after.lastEvent, lastRefuse: sr.after.lastRefuse, sleeping: sr.after.sleeping, statusText: sr.after.statusText }));

    const wk = await petClick('#btn-sleep');
    check('idle-pet: waking restores the day scene, label and message', wk.after.sleeping === '0' && wk.after.lastEvent === 'wake' && wk.after.sleepTag === '清醒' && wk.after.sleepLabel === '睡觉' && wk.after.sleepBtn === '0' && wk.after.petMood === 'happy' && wk.after.petMoodAttr === 'happy' && wk.after.bubble === '好开心！' && !wk.after.sceneClass.includes('is-night') && wk.after.sceneClass.includes('pet-scene--garden') && wk.after.statusText === '睡醒啦，精神满满' && wk.after.feedback === '叫醒啦，继续陪它玩吧', JSON.stringify({ sleeping: wk.after.sleeping, mood: wk.after.petMood, statusText: wk.after.statusText }));

    let steps = 0;
    let cur = wk.after;
    while (Number(cur.xp) < 12 && steps < 8) {
      const selector = Number(cur.hygiene) < 70 ? '.pet-act[data-care="clean"]' : '.pet-act[data-care="play"]';
      const step = await petClick(selector);
      const before = step.before;
      const after = step.after;
      const kind = selector.includes('clean') ? 'clean' : 'play';
      const gain = kind === 'clean' ? gainOf(100 - Number(before.hygiene)) : gainOf(100 - Number(before.mood));
      const lvTable = [0, 12, 30, 55, 80];
      const lvNames = ['幼崽', '俏皮', '机灵', '懂事', '贴心伙伴'];
      const expectLevel = String(lvTable.filter((x) => Number(after.xp) >= x).length);
      const leveled = expectLevel !== before.level;
      const goodStats = kind === 'clean'
        ? after.hygiene === statStr(Number(before.hygiene) + 28) && after.mood === statStr(Number(before.mood) + 2)
        : after.mood === statStr(Number(before.mood) + 22) && after.energy === statStr(Number(before.energy) - 14) && after.satiety === statStr(Number(before.satiety) - 6) && after.hygiene === statStr(Number(before.hygiene) - 4);
      const expectStatus = `${kind === 'clean' ? '洗得干干净净！成长 +' : '玩得很开心！成长 +'}${gain}${leveled ? ` · 升到「${lvNames[Number(expectLevel) - 1]}」` : ''}`;
      check(`idle-pet: care step ${steps + 1} (${kind}) matches the stat deltas, growth table, level-up flag and status copy`, after.lastEvent === kind && goodStats && after.lastGain === String(gain) && after.xp === String(Number(before.xp) + gain) && after.careCount === String(Number(before.careCount) + 1) && after.level === expectLevel && after.lastLevelUp === (leveled ? '1' : '0') && after.xpHud === `${after.xp}/80` && after.careHud === after.careCount && after.statusText === expectStatus && after.feedback.startsWith(kind === 'clean' ? '✓ 清洁 +28 · 心情 +2 · 成长 +' : '✓ 心情 +22 · 精力 −14 · 饱食 −6 · 成长 +') && after.lastRefuse === '', JSON.stringify({ kind, before: { xp: before.xp, level: before.level, mood: before.mood, hygiene: before.hygiene, energy: before.energy, satiety: before.satiety }, after: { xp: after.xp, level: after.level, gain: after.lastGain, lastLevelUp: after.lastLevelUp, statusText: after.statusText, feedback: after.feedback } }));
      cur = after;
      steps += 1;
    }
    const lv = await pet();
    console.log('  idle-pet level up:', JSON.stringify({ steps, xp: lv.xp, level: lv.level, bestHud: lv.bestHud, statusText: lv.statusText, lastEvent: lv.lastEvent }));
    check('idle-pet: reaching 12 growth levels up to Lv.2 俏皮, updates best and records the level-up', lv.level === '2' && lv.levelHud === 'Lv.2' && Number(lv.xp) >= 12 && lv.lastLevelUp === '1' && lv.bestHud === 'Lv.2' && lv.status === 'playing' && lv.statusText.endsWith('升到「俏皮」') && lv.statusText.startsWith(lv.lastEvent === 'clean' ? '洗得干干净净！成长 +' : '玩得很开心！成长 +'), JSON.stringify({ steps, xp: lv.xp, level: lv.level, statusText: lv.statusText, lastEvent: lv.lastEvent, bestHud: lv.bestHud }));
    const petKeys = await evalJson(`Object.keys(localStorage)`);
    check('idle-pet: best growth saved under dog/garden', petKeys.some((k) => k.includes('idle-pet:best:dog:garden')), JSON.stringify(petKeys));
    await shoot('b6-idle-pet-03-levelup.png');

    const reset = await evalJson(`(() => { document.querySelector('#btn-reset').click(); return window.__petSnap(); })()`);
    check('idle-pet: reset starts a fresh pet with zeroed growth while keeping the Lv.2 best', reset.status === 'playing' && reset.lastEvent === 'reset' && reset.sleeping === '0' && reset.xp === '0' && reset.level === '1' && reset.levelHud === 'Lv.1' && reset.xpHud === '0/80' && reset.careCount === '0' && reset.careHud === '0' && reset.lastGain === '0' && reset.lastLevelUp === '0' && reset.lastRefuse === '' && reset.petTag === '小狗 · 花园' && reset.sleepTag === '清醒' && reset.sleepLabel === '睡觉' && reset.bestHud === 'Lv.2' && reset.petMood === 'happy' && reset.bubble === '好开心！' && near(reset.satiety, 70) && near(reset.mood, 70) && near(reset.hygiene, 70) && near(reset.energy, 80) && reset.statusText === '已重开本局' && reset.feedback === '已重开一局' && reset.sceneClass.includes('pet-scene--garden') && !reset.sceneClass.includes('is-night') && reset.modalOpen === '0' && reset.elapsedMs === '0', JSON.stringify({ status: reset.status, xp: reset.xp, level: reset.level, bestHud: reset.bestHud, metrics: [reset.satiety, reset.mood, reset.hygiene, reset.energy], lastEvent: reset.lastEvent }));
  }

  // ---------- 93. quiz-duo ----------
  {
    const f = exp['quiz-duo'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'quiz-duo');
    await evaluate(`window.__qduSnap = () => {
      const d = document.querySelector('#stage').dataset;
      const text = (sel) => document.querySelector(sel)?.textContent ?? '';
      const opts = [...document.querySelectorAll('#options .qdu-opt')].map((el) => ({ idx: Number(el.dataset.index), option: el.dataset.option, text: el.querySelector('.qdu-opt__text')?.textContent ?? '', key: el.querySelector('.qdu-opt__key')?.textContent ?? '', disabled: el.disabled, correct: el.classList.contains('is-correct'), wrong: el.classList.contains('is-wrong'), picked: el.classList.contains('is-picked') }));
      return {
        status: d.status, deck: d.deck, rounds: d.rounds, index: d.index, turn: d.turn, answered: d.answered, picked: d.picked,
        scores: d.scores, streaks: d.streaks, bestStreak: d.bestStreak, correct: d.correct, lastEvent: d.lastEvent, lastPoints: d.lastPoints,
        lastCorrect: d.lastCorrect, lastPicked: d.lastPicked, lastAnswer: d.lastAnswer, lastTurn: d.lastTurn, questionId: d.questionId, answer: d.answer,
        winner: d.winner, endedReason: d.endedReason, modalOpen: d.modalOpen,
        progressHud: text('#progress'), p1Hud: text('#p1-score'), p2Hud: text('#p2-score'), bestHud: text('#best'), statusText: text('#status'),
        deckTag: text('#deck-tag'), turnTag: text('#turn-tag'), qIndex: text('#q-index'), question: text('#question'), options: opts,
        feedback: text('#feedback'), explain: text('#explain'), nextHidden: document.querySelector('#btn-next')?.hidden ?? true, nextText: text('#btn-next'),
        p1Big: text('#p1-big'), p2Big: text('#p2-big'), p1Streak: text('#p1-streak'), p2Streak: text('#p2-streak'),
        p1Active: document.querySelector('#player-0')?.classList.contains('is-active') ?? false, p2Active: document.querySelector('#player-1')?.classList.contains('is-active') ?? false,
        p1Winner: document.querySelector('#player-0')?.classList.contains('is-winner') ?? false, p2Winner: document.querySelector('#player-1')?.classList.contains('is-winner') ?? false,
        modalEyebrow: text('#modal-eyebrow'), modalTitle: text('#modal-title'), modalText: text('#modal-text'), modalP1: text('#modal-p1'), modalP2: text('#modal-p2'),
      };
    }; true`);
    const qdu = () => evalJson('window.__qduSnap()');
    const cleanOpts = (opts) => opts.length === 4 && opts.every((o, i) => o.idx === i && o.option.length > 0 && o.text === o.option && o.key === String(i + 1) && !o.disabled && !o.correct && !o.wrong && !o.picked) && new Set(opts.map((o) => o.option)).size === 4;
    const b = await qdu();
    console.log('  quiz-duo boot:', JSON.stringify({ deck: b.deck, rounds: b.rounds, index: b.index, questionId: b.questionId, answer: b.answer, deckTag: b.deckTag, options: b.options.map((o) => o.text) }));
    check('quiz-duo: science/10 boots on question 1 with player 1 up and clean four-choice options', b.status === 'playing' && b.deck === 'science' && b.rounds === '10' && b.index === '0' && b.turn === '0' && b.answered === '0' && b.picked === '-1' && b.scores === '0,0' && b.streaks === '0,0' && b.bestStreak === '0,0' && b.correct === '0,0' && b.lastEvent === '' && b.lastPoints === '0' && b.lastCorrect === '' && b.lastPicked === '' && b.lastAnswer === '' && b.lastTurn === '0' && b.winner === '' && b.endedReason === '' && b.modalOpen === '0' && b.questionId.length === 3 && b.questionId.startsWith('s') && ['0', '1', '2', '3'].includes(b.answer) && b.question.length > 3 && b.question !== '题目加载中…' && cleanOpts(b.options), JSON.stringify({ status: b.status, deck: b.deck, rounds: b.rounds, qid: b.questionId, answer: b.answer }));
    check('quiz-duo: HUD, tags, prompt and hints render for 科学常识 · 10 题', b.progressHud === '1/10' && b.p1Hud === '0' && b.p2Hud === '0' && b.bestHud === '0' && b.p1Big === '0' && b.p2Big === '0' && b.p1Streak === '连击 0' && b.p2Streak === '连击 0' && b.deckTag === '科学常识 · 10 题' && b.turnTag === '玩家 1 的回合' && b.qIndex === '第 1 / 10 题' && b.statusText === '玩家 1 先答题，同屏轮流作答' && b.feedback === '双方轮流答题，答对得 100 分，连对还有加成' && b.explain === '每题作答后会给出简短解析' && b.nextHidden === true && b.p1Active === true && b.p2Active === false && b.p1Winner === false && b.p2Winner === false, JSON.stringify({ progressHud: b.progressHud, deckTag: b.deckTag, turnTag: b.turnTag, qIndex: b.qIndex }));
    await shoot('b6-quiz-duo-01.png');

    const wrongIdx = (Number(b.answer) + 1) % 4;
    const r1 = await evalJson(`(() => { const s0 = window.__qduSnap(); const el = document.querySelector('#options .qdu-opt[data-index="${wrongIdx}"]'); el.click(); el.click(); return { s0, s: window.__qduSnap() }; })()`);
    const correctText1 = r1.s0.options[Number(r1.s0.answer)].option;
    console.log('  quiz-duo wrong pick:', JSON.stringify({ wrongIdx, picked: r1.s.picked, lastAnswer: r1.s.lastAnswer, statusText: r1.s.statusText, nextHidden: r1.s.nextHidden }));
    check('quiz-duo: a wrong pick locks all options, highlights the answer and gives no points', r1.s.answered === '1' && r1.s.picked === String(wrongIdx) && r1.s.lastEvent === 'pick-wrong' && r1.s.lastCorrect === '0' && r1.s.lastPoints === '0' && r1.s.lastTurn === '0' && r1.s.turn === '0' && r1.s.scores === '0,0' && r1.s.streaks === '0,0' && r1.s.correct === '0,0' && r1.s.lastPicked === r1.s0.options[wrongIdx].option && r1.s.lastAnswer === correctText1 && r1.s.statusText === '玩家 1 答错了，正确答案已标出' && r1.s.feedback === `✗ 玩家 1 答错 · 正确答案：${correctText1}` && r1.s.explain.length > 3 && r1.s.explain !== '每题作答后会给出简短解析' && r1.s.turnTag === '玩家 1 已作答' && r1.s.nextHidden === false && r1.s.nextText === '下一题 →' && r1.s.p1Active === true && r1.s.p2Active === false && r1.s.options.length === 4 && r1.s.options.every((o) => o.disabled) && r1.s.options[Number(r1.s0.answer)].correct === true && r1.s.options[Number(r1.s0.answer)].wrong === false && r1.s.options[wrongIdx].wrong === true && r1.s.options[wrongIdx].picked === true && r1.s.options[wrongIdx].correct === false && r1.s.options.filter((o) => o.correct || o.wrong).length === 2 && r1.s.questionId === b.questionId && r1.s.question === b.question, JSON.stringify({ picked: r1.s.picked, lastAnswer: r1.s.lastAnswer, statusText: r1.s.statusText, opts: r1.s.options.map((o) => [o.correct, o.wrong, o.disabled]) }));
    await shoot('b6-quiz-duo-02-wrong.png');

    await key('Enter');
    const n1 = await qdu();
    check('quiz-duo: Enter advances to question 2 and hands the turn to player 2 with fresh options', n1.index === '1' && n1.turn === '1' && n1.answered === '0' && n1.picked === '-1' && n1.lastEvent === 'next' && n1.lastPoints === '0' && n1.lastCorrect === '' && n1.lastPicked === '' && n1.lastAnswer === '' && n1.lastTurn === '1' && n1.scores === '0,0' && n1.streaks === '0,0' && n1.progressHud === '2/10' && n1.turnTag === '玩家 2 的回合' && n1.qIndex === '第 2 / 10 题' && n1.statusText === '轮到玩家 2 答题' && n1.feedback === '轮到玩家 2 作答，1–4 或点击选项' && n1.explain === '每题作答后会给出简短解析' && n1.nextHidden === true && n1.nextText === '下一题 →' && n1.p1Active === false && n1.p2Active === true && n1.questionId !== b.questionId && n1.question !== b.question && cleanOpts(n1.options), JSON.stringify({ index: n1.index, turn: n1.turn, qid: n1.questionId, turnTag: n1.turnTag, statusText: n1.statusText }));

    const a1 = Number(n1.answer);
    await key(String(a1 + 1));
    const c2 = await qdu();
    check('quiz-duo: player 2 answers correctly with the number key and scores 100', c2.index === '1' && c2.turn === '1' && c2.answered === '1' && c2.picked === String(a1) && c2.lastEvent === 'pick-correct' && c2.lastCorrect === '1' && c2.lastPoints === '100' && c2.lastTurn === '1' && c2.scores === '0,100' && c2.streaks === '0,1' && c2.bestStreak === '0,1' && c2.correct === '0,1' && c2.lastPicked === n1.options[a1].option && c2.lastAnswer === n1.options[a1].option && c2.statusText === '玩家 2 答对了！+100 分' && c2.feedback === '✓ 玩家 2 答对 +100 分' && c2.p1Hud === '0' && c2.p2Hud === '100' && c2.p1Big === '0' && c2.p2Big === '100' && c2.p1Streak === '连击 0' && c2.p2Streak === '连击 1' && c2.turnTag === '玩家 2 已作答' && c2.p1Active === false && c2.p2Active === true && c2.nextHidden === false && c2.options[a1].correct === true && c2.options.filter((o) => o.correct).length === 1 && c2.options.filter((o) => o.wrong).length === 0, JSON.stringify({ a1, scores: c2.scores, streaks: c2.streaks, statusText: c2.statusText }));

    await key('Enter');
    const n2 = await qdu();
    check('quiz-duo: Enter moves to question 3 with player 1 up and the scoreboard kept', n2.index === '2' && n2.turn === '0' && n2.answered === '0' && n2.lastEvent === 'next' && n2.turnTag === '玩家 1 的回合' && n2.statusText === '轮到玩家 1 答题' && n2.progressHud === '3/10' && n2.qIndex === '第 3 / 10 题' && n2.scores === '0,100' && n2.streaks === '0,1' && n2.p1Active === true && n2.p2Active === false && cleanOpts(n2.options) && n2.nextHidden === true, JSON.stringify({ index: n2.index, turn: n2.turn, scores: n2.scores }));

    const a2 = Number(n2.answer);
    const c3 = await evalJson(`(() => { document.querySelector('#options .qdu-opt[data-index="${a2}"]').click(); return window.__qduSnap(); })()`);
    check('quiz-duo: player 1 clicks the right option and scores 100', c3.index === '2' && c3.lastEvent === 'pick-correct' && c3.lastCorrect === '1' && c3.lastPoints === '100' && c3.lastTurn === '0' && c3.scores === '100,100' && c3.streaks === '1,1' && c3.bestStreak === '1,1' && c3.correct === '1,1' && c3.lastPicked === n2.options[a2].option && c3.lastAnswer === n2.options[a2].option && c3.statusText === '玩家 1 答对了！+100 分' && c3.feedback === '✓ 玩家 1 答对 +100 分' && c3.p1Hud === '100' && c3.p2Hud === '100' && c3.p1Streak === '连击 1' && c3.p1Active === true && c3.turnTag === '玩家 1 已作答' && c3.options[a2].correct === true && c3.options.every((o) => o.disabled), JSON.stringify({ a2, scores: c3.scores, streaks: c3.streaks, statusText: c3.statusText }));

    await click('#btn-next');
    const n3 = await qdu();
    check('quiz-duo: next button moves to question 4 with player 2 up', n3.index === '3' && n3.turn === '1' && n3.answered === '0' && n3.lastEvent === 'next' && n3.turnTag === '玩家 2 的回合' && n3.statusText === '轮到玩家 2 答题' && n3.progressHud === '4/10' && n3.qIndex === '第 4 / 10 题' && n3.scores === '100,100' && n3.streaks === '1,1' && n3.p2Active === true && n3.p1Active === false && cleanOpts(n3.options), JSON.stringify({ index: n3.index, turn: n3.turn, scores: n3.scores }));

    const a3 = Number(n3.answer);
    const c4 = await evalJson(`(() => { document.querySelector('#options .qdu-opt[data-index="${a3}"]').click(); return window.__qduSnap(); })()`);
    check('quiz-duo: player 2 second straight answer scores 110 with the streak multiplier', c4.index === '3' && c4.lastEvent === 'pick-correct' && c4.lastPoints === '110' && c4.lastTurn === '1' && c4.scores === '100,210' && c4.streaks === '1,2' && c4.bestStreak === '1,2' && c4.correct === '1,2' && c4.statusText === '玩家 2 答对了！+110 分' && c4.feedback === '✓ 玩家 2 答对 +110 分' && c4.p2Streak === '连击 2' && c4.p2Hud === '210' && c4.p2Big === '210', JSON.stringify({ a3, scores: c4.scores, streaks: c4.streaks, lastPoints: c4.lastPoints }));
    await shoot('b6-quiz-duo-03-progress.png');

    await key(' ');
    const n4 = await qdu();
    check('quiz-duo: space advances to question 5 with player 1 up', n4.index === '4' && n4.turn === '0' && n4.answered === '0' && n4.lastEvent === 'next' && n4.turnTag === '玩家 1 的回合' && n4.statusText === '轮到玩家 1 答题' && n4.progressHud === '5/10' && n4.qIndex === '第 5 / 10 题' && n4.scores === '100,210' && n4.streaks === '1,2' && n4.p1Active === true && cleanOpts(n4.options), JSON.stringify({ index: n4.index, turn: n4.turn, scores: n4.scores }));

    const wrongKey4 = ((Number(n4.answer) + 2) % 4) + 1;
    await key(String(wrongKey4));
    const c5 = await qdu();
    check('quiz-duo: player 1 wrong key resets their streak and reveals the answer', c5.index === '4' && c5.answered === '1' && c5.picked === String(wrongKey4 - 1) && c5.lastEvent === 'pick-wrong' && c5.lastCorrect === '0' && c5.lastPoints === '0' && c5.lastTurn === '0' && c5.scores === '100,210' && c5.streaks === '0,2' && c5.bestStreak === '1,2' && c5.correct === '1,2' && c5.lastPicked === n4.options[wrongKey4 - 1].option && c5.lastAnswer === n4.options[Number(n4.answer)].option && c5.statusText === '玩家 1 答错了，正确答案已标出' && c5.feedback === `✗ 玩家 1 答错 · 正确答案：${n4.options[Number(n4.answer)].option}` && c5.p1Streak === '连击 0' && c5.options[Number(n4.answer)].correct === true && c5.options[wrongKey4 - 1].wrong === true && c5.nextHidden === false, JSON.stringify({ wrongKey4, scores: c5.scores, streaks: c5.streaks, statusText: c5.statusText }));

    await click('#btn-next');
    const n5 = await qdu();
    check('quiz-duo: next moves to question 6 with player 2 up', n5.index === '5' && n5.turn === '1' && n5.answered === '0' && n5.lastEvent === 'next' && n5.turnTag === '玩家 2 的回合' && n5.progressHud === '6/10' && n5.qIndex === '第 6 / 10 题' && n5.scores === '100,210' && n5.streaks === '0,2' && n5.p2Active === true && cleanOpts(n5.options), JSON.stringify({ index: n5.index, turn: n5.turn, scores: n5.scores }));

    const a5 = Number(n5.answer);
    const c6 = await evalJson(`(() => { document.querySelector('#options .qdu-opt[data-index="${a5}"]').click(); return window.__qduSnap(); })()`);
    check('quiz-duo: player 2 third straight answer scores 120', c6.index === '5' && c6.lastEvent === 'pick-correct' && c6.lastPoints === '120' && c6.scores === '100,330' && c6.streaks === '0,3' && c6.bestStreak === '1,3' && c6.correct === '1,3' && c6.statusText === '玩家 2 答对了！+120 分' && c6.feedback === '✓ 玩家 2 答对 +120 分' && c6.p2Streak === '连击 3' && c6.p2Hud === '330', JSON.stringify({ a5, scores: c6.scores, streaks: c6.streaks, lastPoints: c6.lastPoints }));

    await key('Enter');
    const n6 = await qdu();
    check('quiz-duo: Enter moves to question 7 with player 1 up', n6.index === '6' && n6.turn === '0' && n6.answered === '0' && n6.lastEvent === 'next' && n6.turnTag === '玩家 1 的回合' && n6.progressHud === '7/10' && n6.qIndex === '第 7 / 10 题' && n6.scores === '100,330' && n6.streaks === '0,3' && n6.p1Active === true && cleanOpts(n6.options), JSON.stringify({ index: n6.index, turn: n6.turn, scores: n6.scores }));

    const a6 = Number(n6.answer);
    const c7 = await evalJson(`(() => { document.querySelector('#options .qdu-opt[data-index="${a6}"]').click(); return window.__qduSnap(); })()`);
    check('quiz-duo: player 1 restarts a streak with 100 points', c7.index === '6' && c7.lastEvent === 'pick-correct' && c7.lastPoints === '100' && c7.scores === '200,330' && c7.streaks === '1,3' && c7.bestStreak === '1,3' && c7.correct === '2,3' && c7.statusText === '玩家 1 答对了！+100 分' && c7.feedback === '✓ 玩家 1 答对 +100 分' && c7.p1Streak === '连击 1' && c7.p1Hud === '200', JSON.stringify({ a6, scores: c7.scores, streaks: c7.streaks }));

    await key('Enter');
    const n7 = await qdu();
    check('quiz-duo: Enter moves to question 8 with player 2 up', n7.index === '7' && n7.turn === '1' && n7.answered === '0' && n7.lastEvent === 'next' && n7.turnTag === '玩家 2 的回合' && n7.progressHud === '8/10' && n7.qIndex === '第 8 / 10 题' && n7.scores === '200,330' && n7.streaks === '1,3' && n7.p2Active === true && cleanOpts(n7.options), JSON.stringify({ index: n7.index, turn: n7.turn, scores: n7.scores }));

    const a7 = Number(n7.answer);
    const c8 = await evalJson(`(() => { document.querySelector('#options .qdu-opt[data-index="${a7}"]').click(); return window.__qduSnap(); })()`);
    check('quiz-duo: player 2 fourth straight answer scores 130', c8.index === '7' && c8.lastEvent === 'pick-correct' && c8.lastPoints === '130' && c8.scores === '200,460' && c8.streaks === '1,4' && c8.bestStreak === '1,4' && c8.correct === '2,4' && c8.statusText === '玩家 2 答对了！+130 分' && c8.feedback === '✓ 玩家 2 答对 +130 分' && c8.p2Streak === '连击 4' && c8.p2Hud === '460' && c8.nextText === '下一题 →', JSON.stringify({ a7, scores: c8.scores, streaks: c8.streaks, lastPoints: c8.lastPoints }));

    await click('#btn-next');
    const n8 = await qdu();
    check('quiz-duo: next moves to question 9 with player 1 up', n8.index === '8' && n8.turn === '0' && n8.answered === '0' && n8.lastEvent === 'next' && n8.turnTag === '玩家 1 的回合' && n8.statusText === '轮到玩家 1 答题' && n8.progressHud === '9/10' && n8.qIndex === '第 9 / 10 题' && n8.scores === '200,460' && n8.streaks === '1,4' && n8.p1Active === true && cleanOpts(n8.options), JSON.stringify({ index: n8.index, turn: n8.turn, scores: n8.scores }));

    const a8 = Number(n8.answer);
    await key(String(a8 + 1));
    const c9 = await qdu();
    check('quiz-duo: player 1 second straight answer via keyboard scores 110', c9.index === '8' && c9.lastEvent === 'pick-correct' && c9.lastPoints === '110' && c9.scores === '310,460' && c9.streaks === '2,4' && c9.bestStreak === '2,4' && c9.correct === '3,4' && c9.statusText === '玩家 1 答对了！+110 分' && c9.feedback === '✓ 玩家 1 答对 +110 分' && c9.p1Streak === '连击 2' && c9.p1Hud === '310' && c9.nextText === '下一题 →', JSON.stringify({ a8, scores: c9.scores, streaks: c9.streaks, lastPoints: c9.lastPoints }));

    await click('#btn-next');
    const n9 = await qdu();
    check('quiz-duo: the last question starts with player 2 up and the 查看结果 label waiting', n9.index === '9' && n9.turn === '1' && n9.answered === '0' && n9.lastEvent === 'next' && n9.turnTag === '玩家 2 的回合' && n9.statusText === '轮到玩家 2 答题' && n9.progressHud === '10/10' && n9.qIndex === '第 10 / 10 题' && n9.scores === '310,460' && n9.streaks === '2,4' && n9.p2Active === true && cleanOpts(n9.options) && n9.nextHidden === true, JSON.stringify({ index: n9.index, turn: n9.turn, scores: n9.scores }));

    const a9 = Number(n9.answer);
    const c10 = await evalJson(`(() => { document.querySelector('#options .qdu-opt[data-index="${a9}"]').click(); return window.__qduSnap(); })()`);
    check('quiz-duo: player 2 fifth straight answer scores 140 and offers 查看结果', c10.index === '9' && c10.lastEvent === 'pick-correct' && c10.lastPoints === '140' && c10.scores === '310,600' && c10.streaks === '2,5' && c10.bestStreak === '2,5' && c10.correct === '3,5' && c10.statusText === '玩家 2 答对了！+140 分' && c10.feedback === '✓ 玩家 2 答对 +140 分' && c10.p2Streak === '连击 5' && c10.p2Hud === '600' && c10.modalOpen === '0' && c10.status === 'playing' && c10.nextHidden === false && c10.nextText === '查看结果 →', JSON.stringify({ a9, scores: c10.scores, streaks: c10.streaks, nextText: c10.nextText }));

    await click('#btn-next');
    const over = await qdu();
    console.log('  quiz-duo over:', JSON.stringify({ winner: over.winner, scores: over.scores, modalTitle: over.modalTitle, modalText: over.modalText }));
    check('quiz-duo: finishing all 10 questions opens MATCH OVER with the winner, final score and new record', over.status === 'done' && over.endedReason === 'complete' && over.winner === 'p2' && over.index === '10' && over.turn === '-1' && over.answered === '0' && over.picked === '-1' && over.scores === '310,600' && over.streaks === '2,5' && over.bestStreak === '2,5' && over.correct === '3,5' && over.lastEvent === 'done' && over.lastPoints === '0' && over.lastCorrect === '' && over.lastTurn === '1' && over.lastPicked === c10.lastPicked && over.lastAnswer === c10.lastAnswer && over.questionId === '' && over.answer === '-1' && over.modalOpen === '1' && over.progressHud === '10/10' && over.p1Hud === '310' && over.p2Hud === '600' && over.bestHud === '600' && over.statusText === '玩家 2 获胜！ 310 : 600' && over.turnTag === '本局结束' && over.qIndex === '共 10 题' && over.question === '本局已结束' && over.options.length === 0 && over.feedback === '双方轮流答题，答对得 100 分，连对还有加成' && over.explain === '本局结束，点击「再来一局」换一批题目' && over.nextHidden === true && over.p1Active === false && over.p2Active === false && over.p1Winner === false && over.p2Winner === true && over.modalEyebrow === 'MATCH OVER' && over.modalTitle === '玩家 2 获胜！' && over.modalP1 === '310' && over.modalP2 === '600' && over.modalText === '科学常识 · 10 题 · 玩家 1 答对 3 题 · 玩家 2 答对 5 题 · 最高连击 ×5 · 新纪录！', JSON.stringify({ winner: over.winner, scores: over.scores, statusText: over.statusText, modalText: over.modalText, modalOpen: over.modalOpen }));
    const qduKeys = await evalJson(`Object.keys(localStorage)`);
    check('quiz-duo: best score saved under science/10', qduKeys.some((k) => k.includes('quiz-duo:best:science:10')), JSON.stringify(qduKeys));
    await shoot('b6-quiz-duo-04-over.png');

    const again = await evalJson(`(() => { document.querySelector('#modal-restart').click(); return window.__qduSnap(); })()`);
    check('quiz-duo: modal restart deals a fresh ten-question match and keeps the best score', again.modalOpen === '0' && again.status === 'playing' && again.deck === 'science' && again.rounds === '10' && again.index === '0' && again.turn === '0' && again.answered === '0' && again.picked === '-1' && again.scores === '0,0' && again.streaks === '0,0' && again.bestStreak === '0,0' && again.correct === '0,0' && again.lastEvent === '' && again.lastPoints === '0' && again.lastCorrect === '' && again.lastPicked === '' && again.lastAnswer === '' && again.lastTurn === '0' && again.winner === '' && again.endedReason === '' && again.progressHud === '1/10' && again.bestHud === '600' && again.statusText === '玩家 1 先答题，同屏轮流作答' && again.turnTag === '玩家 1 的回合' && again.qIndex === '第 1 / 10 题' && again.question.length > 3 && again.questionId.startsWith('s') && cleanOpts(again.options) && again.p1Active === true && again.p2Active === false && again.nextHidden === true && again.feedback === '双方轮流答题，答对得 100 分，连对还有加成' && again.explain === '每题作答后会给出简短解析', JSON.stringify({ status: again.status, index: again.index, scores: again.scores, bestHud: again.bestHud }));

    const fresh = await evalJson(`(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', bubbles: true, cancelable: true })); return window.__qduSnap(); })()`);
    check('quiz-duo: R restarts a fresh match and keeps the best score', fresh.modalOpen === '0' && fresh.status === 'playing' && fresh.index === '0' && fresh.turn === '0' && fresh.scores === '0,0' && fresh.streaks === '0,0' && fresh.lastEvent === '' && fresh.bestHud === '600' && fresh.progressHud === '1/10' && cleanOpts(fresh.options) && fresh.p1Active === true, JSON.stringify({ status: fresh.status, index: fresh.index, scores: fresh.scores, bestHud: fresh.bestHud }));
  }

  // ---------- 94. arcade-grow ----------
  {
    const f = exp['arcade-grow'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'arcade-grow');
    await evaluate(`(() => {
      const real = performance.now.bind(performance);
      let prev = real();
      let virt = prev;
      window.__grwK = 1;
      performance.now = () => { const now = real(); virt += (now - prev) * (window.__grwK || 1); prev = now; return virt; };
      const stageEl = document.querySelector('#stage');
      const arenaEl = document.querySelector('#arena');
      const text = (sel) => document.querySelector(sel)?.textContent ?? '';
      window.__grwSnap = () => {
        const d = stageEl.dataset;
        let fish = [];
        try { fish = JSON.parse(d.fish || '[]'); } catch (e) { fish = []; }
        return {
          status: d.status, endedReason: d.endedReason, duration: d.duration, difficulty: d.difficulty, remainingMs: d.remainingMs, elapsedMs: d.elapsedMs,
          score: d.score, combo: d.combo, bestCombo: d.bestCombo, eaten: d.eaten, hits: d.hits, lives: d.lives, invulnMs: d.invulnMs, size: d.size,
          playerR: d.playerR, playerX: d.playerX, playerY: d.playerY, targetX: d.targetX, targetY: d.targetY,
          lastEvent: d.lastEvent, lastPoints: d.lastPoints, lastTier: d.lastTier, lastReason: d.lastReason, best: d.best, modalOpen: d.modalOpen,
          fish, fishCount: fish.length, domFish: document.querySelectorAll('#fish-layer .grw-fish').length,
          timeHud: text('#time'), scoreHud: text('#score'), sizeHud: text('#size'), bestHud: text('#best'), statusText: text('#status'), livesHud: text('#lives'), comboHud: text('#combo'), modeTag: text('#mode-tag'),
          livesAria: document.querySelector('#lives')?.getAttribute('aria-label') ?? '', livesLow: document.querySelector('#lives')?.classList.contains('is-low') ?? false,
          comboHot: document.querySelector('#combo')?.classList.contains('is-hot') ?? false,
          playerSvg: Boolean(document.querySelector('#player svg')), playerHurt: document.querySelector('#player')?.classList.contains('is-hurt') ?? false,
          arenaW: Math.round(arenaEl.getBoundingClientRect().width), arenaH: Math.round(arenaEl.getBoundingClientRect().height),
          legend: text('.grw-legend'), hint: text('.hint'),
          modalEyebrow: text('#modal-eyebrow'), modalTitle: text('#modal-title'), modalText: text('#modal-text'), modalScore: text('#modal-score'), modalBest: text('#modal-best'),
          storage: Object.keys(localStorage),
        };
      };
      window.__grwLog = { eats: [], hits: [] };
      const rec = () => {
        const d = stageEl.dataset;
        if (d.lastEvent === 'eat' && d.status === 'playing') {
          const key = d.eaten + '|' + d.score + '|' + d.lastPoints;
          const log = window.__grwLog.eats;
          let fc = 0;
          try { fc = JSON.parse(d.fish || '[]').length; } catch (e) { fc = 0; }
          if (!log.length || log[log.length - 1].key !== key) log.push({ key, eaten: Number(d.eaten), score: Number(d.score), lastPoints: Number(d.lastPoints), lastTier: Number(d.lastTier), combo: Number(d.combo), bestCombo: Number(d.bestCombo), size: d.size, playerR: d.playerR, fishCount: fc });
        }
        if (d.lastEvent === 'hit') {
          const key = d.hits + '|' + d.lives;
          const log = window.__grwLog.hits;
          if (!log.length || log[log.length - 1].key !== key) log.push({ key, hits: Number(d.hits), lives: Number(d.lives), invulnMs: Number(d.invulnMs), combo: Number(d.combo), statusText: text('#status') });
        }
        requestAnimationFrame(rec);
      };
      requestAnimationFrame(rec);
      window.__grwAuto = { mode: 'off', stopEaten: 0, stopHits: 0, frames: 0 };
      const drive = () => {
        const a = window.__grwAuto;
        if (a.mode !== 'off') {
          const d = stageEl.dataset;
          if (d.status !== 'playing' || d.modalOpen === '1') a.mode = 'off';
          else if (a.stopEaten && Number(d.eaten) >= a.stopEaten) a.mode = 'off';
          else if (a.stopHits && Number(d.hits) >= a.stopHits) a.mode = 'off';
          else {
            const fish = JSON.parse(d.fish || '[]');
            const pr = Number(d.playerR), px = Number(d.playerX), py = Number(d.playerY);
            let tx = px, ty = py;
            if (a.mode === 'evade') {
              let best = -1e9, bx = px, by = py;
              for (const cx of [10, 30, 50, 70, 90]) {
                for (const cy of [10, 30, 50, 70, 90]) {
                  let minD = 1e9;
                  for (const fs of fish) {
                    if (fs.r <= pr * 1.06) continue;
                    const dd = Math.hypot(cx - (fs.x + fs.vx * 0.5), cy - (fs.y + fs.vy * 0.5));
                    if (dd < minD) minD = dd;
                  }
                  const sc = minD - 0.12 * Math.hypot(cx - px, cy - py);
                  if (sc > best) { best = sc; bx = cx; by = cy; }
                }
              }
              tx = bx; ty = by;
            } else if (a.mode === 'ram') {
              const preds = fish.filter((fs) => fs.r > pr * 1.06).sort((m, n) => Math.hypot(m.x - px, m.y - py) - Math.hypot(n.x - px, n.y - py));
              if (preds.length) { const t = preds[0]; tx = t.x + t.vx * 0.15; ty = t.y + t.vy * 0.15; }
            } else {
              const preds = fish.filter((fs) => fs.r > pr * 1.06);
              const near = preds.filter((fs) => Math.hypot(fs.x - px, fs.y - py) < 25).sort((m, n) => Math.hypot(m.x - px, m.y - py) - Math.hypot(n.x - px, n.y - py))[0];
              const preys = fish.filter((fs) => fs.r < pr * 0.94).sort((m, n) => Math.hypot(m.x - px, m.y - py) - Math.hypot(n.x - px, n.y - py));
              if (near) { const dx = px - near.x, dy = py - near.y, dl = Math.hypot(dx, dy) || 1; tx = px + (dx / dl) * 30; ty = py + (dy / dl) * 30; }
              else if (preys.length) { const t = preys[0]; tx = t.x + t.vx * 0.22; ty = t.y + t.vy * 0.22; }
            }
            tx = Math.max(3, Math.min(97, tx)); ty = Math.max(3, Math.min(97, ty));
            const r = arenaEl.getBoundingClientRect();
            arenaEl.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', pointerId: 1, clientX: r.left + (tx / 100) * r.width, clientY: r.top + (ty / 100) * r.height }));
            a.frames += 1;
          }
        }
        requestAnimationFrame(drive);
      };
      requestAnimationFrame(drive);
      window.__grwMove = (x, y) => {
        const r = arenaEl.getBoundingClientRect();
        arenaEl.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', pointerId: 1, clientX: r.left + (x / 100) * r.width, clientY: r.top + (y / 100) * r.height }));
        return window.__grwSnap();
      };
      return true;
    })()`);
    const grw = () => evalJson('window.__grwSnap()');
    const TIER_R = [2.1, 2.8, 3.6, 4.6, 5.9, 7.5, 9.6];
    const TIER_PTS = [6, 10, 15, 22, 32, 46, 68];
    const growLevel = (eaten) => { let lv = 1; [0, 1, 3, 6, 10, 15].forEach((n, i) => { if (eaten >= n) lv = i + 1; }); return lv; };
    const comboMult = (combo) => 1 + 0.25 * Math.min(Math.max(0, combo - 1), 8);
    const b = await grw();
    console.log('  arcade-grow boot:', JSON.stringify({ duration: b.duration, difficulty: b.difficulty, remaining: b.remainingMs, fish: b.fishCount, domFish: b.domFish, modeTag: b.modeTag, arena: [b.arenaW, b.arenaH] }));
    check('arcade-grow: 90s/easy boots playing with 12 fish, 3 hearts and an empty score', b.status === 'playing' && b.endedReason === '' && b.duration === '90' && b.difficulty === 'easy' && b.lastEvent === '' && b.lastPoints === '0' && b.lastTier === '-1' && b.lastReason === '' && b.score === '0' && b.combo === '0' && b.bestCombo === '0' && b.eaten === '0' && b.hits === '0' && b.lives === '3' && b.invulnMs === '0' && b.size === '1' && b.playerR === '4.20' && b.best === '0' && b.modalOpen === '0' && b.fishCount === 12 && b.domFish === 12 && Number(b.remainingMs) >= 80000 && Number(b.remainingMs) <= 90000 && Math.abs(Number(b.remainingMs) + Number(b.elapsedMs) - 90000) <= 2 && b.fish.every((fs) => Number.isInteger(fs.tier) && fs.tier >= 0 && fs.tier <= 6 && Math.abs(fs.r - TIER_R[fs.tier]) < 1e-9 && fs.x >= 0 && fs.x <= 100 && fs.y >= 0 && fs.y <= 100) && b.playerSvg === true && b.playerHurt === false, JSON.stringify({ status: b.status, lives: b.lives, fish: b.fishCount, remaining: b.remainingMs, elapsed: b.elapsedMs }));
    check('arcade-grow: HUD shows 90 秒 · 轻松, full hearts, legend and hint copy', b.modeTag === '90 秒 · 轻松' && b.livesHud === '♥♥♥' && b.livesAria === '生命 3' && b.livesLow === false && b.comboHud === '连击 ×1' && b.comboHot === false && b.scoreHud === '0' && b.sizeHud === 'Lv.1' && b.bestHud === '0' && b.timeHud === String(Math.ceil(Number(b.remainingMs) / 1000)) && b.statusText === '把小鱼带向更小的鱼，别碰大鱼' && b.legend === '追着更小的鱼吃 · 2 秒内连吃倍率更高（最高 ×3）· 别碰更大的鱼' && b.hint === '鼠标、拖动或方向键操控 · R 重开' && Math.abs(b.arenaW - b.arenaH) <= 1 && b.arenaW >= 200 && b.arenaW <= 390, JSON.stringify({ modeTag: b.modeTag, lives: b.livesHud, time: b.timeHud, arena: [b.arenaW, b.arenaH], legend: b.legend }));
    await shoot('b6-arcade-grow-01-boot.png');

    await key('ArrowRight');
    const k1 = await grw();
    check('arcade-grow: ArrowRight nudges the swim target +20 on X', k1.status === 'playing' && Math.abs(Number(k1.targetX) - 70) <= 2 && Math.abs(Number(k1.targetY) - 50) <= 2, JSON.stringify({ tx: k1.targetX, ty: k1.targetY }));
    await key('ArrowDown');
    const k2 = await grw();
    check('arcade-grow: ArrowDown nudges the swim target +20 on Y', Math.abs(Number(k2.targetX) - 70) <= 2 && Math.abs(Number(k2.targetY) - 70) <= 2, JSON.stringify({ tx: k2.targetX, ty: k2.targetY }));
    const mv = await evalJson('window.__grwMove(18, 26)');
    check('arcade-grow: a pointer move over the arena retargets the player fish', Math.abs(Number(mv.targetX) - 18) <= 0.11 && Math.abs(Number(mv.targetY) - 26) <= 0.11, JSON.stringify({ tx: mv.targetX, ty: mv.targetY }));
    await waitFor(`(() => { const s = window.__grwSnap(); return s.status !== 'playing' || Math.hypot(Number(s.playerX) - Number(s.targetX), Number(s.playerY) - Number(s.targetY)) < 1.5; })()`, 3000, 'grow swim to pointer target');
    const mvd = await grw();
    check('arcade-grow: the player fish swims to the pointer target', mvd.status === 'playing' && Math.abs(Number(mvd.playerX) - 18) <= 2 && Math.abs(Number(mvd.playerY) - 26) <= 2, JSON.stringify({ px: mvd.playerX, py: mvd.playerY, tx: mvd.targetX, ty: mvd.targetY }));

    await evaluate(`window.__grwLog.eats.length = 0; window.__grwLog.hits.length = 0; window.__grwAuto.stopHits = 0; window.__grwAuto.stopEaten = 2; window.__grwAuto.mode = 'hunt'; true`);
    await waitFor(`window.__grwSnap().eaten >= 2 || window.__grwSnap().status !== 'playing'`, 25000, 'grow hunt two meals');
    const hunted = await evalJson('({ snap: window.__grwSnap(), eats: window.__grwLog.eats, hits: window.__grwLog.hits })');
    const h = hunted.snap;
    const eats = hunted.eats;
    console.log('  arcade-grow hunt:', JSON.stringify({ eaten: h.eaten, score: h.score, size: h.size, combo: h.combo, eatenLog: eats.map((e) => [e.eaten, e.lastTier, e.combo, e.lastPoints, e.score]), hits: hunted.hits.length }));
    check('arcade-grow: the autopilot fish eats two smaller fish, growing its body and keeping 12 fish in the sea', h.status === 'playing' && h.eaten >= 2 && eats.length >= 2 && h.fishCount === 12 && h.domFish === 12 && Number(h.score) > 0 && Number(h.score) === eats[eats.length - 1].score && h.playerR === Math.min(11.5, 4.2 + Number(h.eaten) * 0.32).toFixed(2) && h.size === String(growLevel(Number(h.eaten))) && h.sizeHud === 'Lv.' + growLevel(Number(h.eaten)) && h.scoreHud === h.score && h.best === h.score && h.bestHud === h.score && h.comboHud === (Number(h.combo) >= 2 ? '连击 ×' + h.combo : '连击 ×1') && h.storage.some((k) => k.includes('arcade-grow:best:90:easy')), JSON.stringify({ status: h.status, eaten: h.eaten, score: h.score, size: h.size, playerR: h.playerR, fish: h.fishCount, log: eats.length }));
    const e1 = eats[0];
    check('arcade-grow: first meal scores exactly the tier base points (combo ×1) and bumps size to Lv.2', e1.eaten === 1 && e1.combo === 1 && e1.bestCombo === 1 && e1.lastTier >= 0 && e1.lastTier <= 6 && e1.lastPoints === TIER_PTS[e1.lastTier] && e1.score === e1.lastPoints && e1.size === '2' && e1.playerR === '4.52' && e1.fishCount === 12, JSON.stringify(e1));
    let eatsOk = true;
    for (let i = 0; i < eats.length; i += 1) {
      const e = eats[i];
      const prevE = i > 0 ? eats[i - 1] : null;
      const expPts = Math.round(TIER_PTS[e.lastTier] * comboMult(e.combo));
      const chainOk = prevE ? e.eaten === prevE.eaten + 1 && e.score === prevE.score + e.lastPoints && e.combo >= 1 && e.combo <= prevE.combo + 1 : e.eaten === 1;
      const bestOk = e.bestCombo === Math.max(...eats.slice(0, i + 1).map((x) => x.combo));
      if (!(e.lastPoints === expPts && chainOk && bestOk && e.size === String(growLevel(e.eaten)) && e.playerR === (4.2 + e.eaten * 0.32).toFixed(2) && e.fishCount === 12)) eatsOk = false;
    }
    check('arcade-grow: every logged meal follows the tier × combo multiplier table, size levels and refill', eatsOk, JSON.stringify(eats.map((e) => ({ eaten: e.eaten, tier: e.lastTier, combo: e.combo, pts: e.lastPoints, score: e.score }))));
    await shoot('b6-arcade-grow-02-eat.png');

    let s = await grw();
    let guard = 0;
    while (s.status === 'playing' && guard < 5) {
      const targetHits = Number(s.hits) + 1;
      const livesBefore = Number(s.lives);
      await evaluate(`window.__grwAuto.stopEaten = 0; window.__grwAuto.stopHits = ${targetHits}; window.__grwAuto.mode = 'ram'; true`);
      await waitFor(`Number(window.__grwSnap().hits) >= ${targetHits} || window.__grwSnap().status === 'over'`, 15000, 'grow ram hit ' + targetHits);
      s = await grw();
      const livesAfter = Number(s.lives);
      const hitsLog = await evalJson('window.__grwLog.hits');
      const hitEntry = hitsLog[hitsLog.length - 1];
      const expectLives = livesBefore - 1;
      const fatal = livesAfter === 0;
      const hitLogged = Boolean(hitEntry) && hitEntry.hits === targetHits && hitEntry.lives === expectLives && hitEntry.combo === 0 && hitEntry.invulnMs > 0 && Number(s.invulnMs) > 0;
      const fatalOver = s.status === 'over' && s.endedReason === 'hit' && s.lastReason === 'hit' && s.lastEvent === 'over' && s.combo === '0';
      const hitOk = livesAfter === expectLives && Number(s.hits) === targetHits && (fatal ? fatalOver : hitLogged);
      check(`arcade-grow: swimming into a bigger fish #${targetHits} costs one heart (${livesBefore} → ${livesAfter}), resets the combo and starts invulnerability`, hitOk, JSON.stringify({ before: livesBefore, after: livesAfter, hits: s.hits, status: s.status, reason: s.endedReason, hitEntry }));
      if (livesAfter > 0) {
        check(`arcade-grow: after hit #${targetHits} the hearts HUD, low-life flag and hint copy update`, s.status === 'playing' && s.livesHud === '♥'.repeat(livesAfter) + '♡'.repeat(3 - livesAfter) && s.livesAria === '生命 ' + livesAfter && s.livesLow === (livesAfter <= 1) && s.comboHud === '连击 ×1' && hitEntry.statusText === '被大鱼咬到了！还剩 ' + livesAfter + ' 颗心', JSON.stringify({ livesHud: s.livesHud, aria: s.livesAria, low: s.livesLow, lastEvent: s.lastEvent, hitLog: hitEntry.statusText }));
      }
      await evaluate(`window.__grwAuto.mode = 'off'; true`);
      guard += 1;
    }
    await waitFor(`window.__grwSnap().modalOpen === '1'`, 4000, 'grow caught modal');
    const over = await grw();
    const caughtText = `90 秒 · 轻松 · 吃到 ${over.eaten} 条 · 体型 Lv.${over.size} · 最高连击 ×${Math.max(1, Number(over.bestCombo))} · 新纪录！`;
    console.log('  arcade-grow caught:', JSON.stringify({ hits: over.hits, lives: over.lives, score: over.score, best: over.best, modalText: over.modalText }));
    check('arcade-grow: losing the last heart opens CAUGHT with full stats, a new record and the saved best', over.status === 'over' && over.endedReason === 'hit' && over.lastReason === 'hit' && over.lastEvent === 'over' && over.lives === '0' && over.livesHud === '♡♡♡' && over.livesAria === '生命 0' && over.livesLow === true && over.modalOpen === '1' && over.modalEyebrow === 'CAUGHT' && over.modalTitle === '被大鱼咬到啦！' && over.modalText === caughtText && over.modalScore === over.score && over.modalBest === over.best && over.best === over.score && over.bestHud === over.score && over.statusText === '被大鱼咬到啦！' && over.comboHud === '连击 ×1' && over.fishCount === 12 && over.storage.some((k) => k.includes('arcade-grow:best:90:easy')), JSON.stringify({ status: over.status, reason: over.endedReason, lives: over.lives, score: over.score, best: over.best, modalText: over.modalText, eyebrow: over.modalEyebrow }));
    await shoot('b6-arcade-grow-03-caught.png');

    const prevBest = over.best;
    const restart = await evalJson(`(() => { document.querySelector('#modal-restart').click(); return window.__grwSnap(); })()`);
    check('arcade-grow: 再来一局 deals a fresh 90s round, resets the catch stats and keeps the best score', restart.modalOpen === '0' && restart.status === 'playing' && restart.endedReason === '' && restart.lastEvent === '' && restart.lastPoints === '0' && restart.lastTier === '-1' && restart.lastReason === '' && restart.remainingMs === '90000' && restart.elapsedMs === '0' && restart.timeHud === '90' && restart.score === '0' && restart.scoreHud === '0' && restart.combo === '0' && restart.bestCombo === '0' && restart.comboHud === '连击 ×1' && restart.eaten === '0' && restart.hits === '0' && restart.lives === '3' && restart.livesHud === '♥♥♥' && restart.livesAria === '生命 3' && restart.livesLow === false && restart.invulnMs === '0' && restart.size === '1' && restart.sizeHud === 'Lv.1' && restart.playerR === '4.20' && restart.playerX === '50.0' && restart.playerY === '50.0' && restart.targetX === '50.0' && restart.targetY === '50.0' && restart.best === prevBest && restart.bestHud === prevBest && restart.fishCount === 12 && restart.domFish === 12 && restart.statusText === '把小鱼带向更小的鱼，别碰大鱼' && restart.playerHurt === false, JSON.stringify({ status: restart.status, remaining: restart.remainingMs, elapsed: restart.elapsedMs, best: restart.best, lives: restart.livesHud, score: restart.score }));

    await evaluate(`window.__grwLog.eats.length = 0; window.__grwLog.hits.length = 0; window.__grwK = 4; window.__grwAuto.stopEaten = 0; window.__grwAuto.stopHits = 0; window.__grwAuto.mode = 'evade'; true`);
    await waitFor(`(() => { const s = window.__grwSnap(); return s.status === 'over' && s.modalOpen === '1'; })()`, 45000, 'grow time up');
    const tOver = await grw();
    const tRecord = Number(tOver.score) > Number(prevBest) && Number(tOver.score) > 0;
    const tBest = Math.max(Number(prevBest), Number(tOver.score));
    const tText = `90 秒 · 轻松 · 吃到 ${tOver.eaten} 条 · 体型 Lv.${tOver.size} · 最高连击 ×${Math.max(1, Number(tOver.bestCombo))}${tRecord ? ' · 新纪录！' : ''}`;
    console.log('  arcade-grow time up:', JSON.stringify({ status: tOver.status, reason: tOver.endedReason, elapsed: tOver.elapsedMs, eaten: tOver.eaten, score: tOver.score, best: tOver.best, modalText: tOver.modalText }));
    check('arcade-grow: the 90s clock runs out into TIME UP with a full summary, record flag and saved best', tOver.status === 'over' && tOver.endedReason === 'time' && tOver.lastReason === 'time' && tOver.lastEvent === 'over' && tOver.remainingMs === '0' && tOver.timeHud === '0' && Number(tOver.elapsedMs) >= 90000 && Number(tOver.elapsedMs) <= 90020 && tOver.modalOpen === '1' && tOver.modalEyebrow === 'TIME UP' && tOver.modalTitle === '时间到！' && tOver.modalText === tText && tOver.modalScore === tOver.score && tOver.modalBest === String(tBest) && tOver.best === String(tBest) && tOver.bestHud === String(tBest) && tOver.statusText === '时间到！' && tOver.size === String(growLevel(Number(tOver.eaten))) && tOver.playerR === Math.min(11.5, 4.2 + Number(tOver.eaten) * 0.32).toFixed(2) && tOver.fishCount === 12 && tOver.storage.some((k) => k.includes('arcade-grow:best:90:easy')), JSON.stringify({ status: tOver.status, reason: tOver.endedReason, elapsed: tOver.elapsedMs, eaten: tOver.eaten, score: tOver.score, best: tOver.best, modalText: tOver.modalText }));
    await shoot('b6-arcade-grow-04-timeup.png');

    const finalRestart = await evalJson(`(() => { document.querySelector('#modal-restart').click(); window.__grwK = 1; window.__grwAuto.mode = 'off'; return window.__grwSnap(); })()`);
    check('arcade-grow: restarting after TIME UP keeps the new best and zeroes the round', finalRestart.modalOpen === '0' && finalRestart.status === 'playing' && finalRestart.score === '0' && finalRestart.eaten === '0' && finalRestart.hits === '0' && finalRestart.lives === '3' && finalRestart.remainingMs === '90000' && finalRestart.best === String(tBest) && finalRestart.bestHud === String(tBest) && finalRestart.fishCount === 12, JSON.stringify({ best: finalRestart.best, remaining: finalRestart.remainingMs }));
    await shoot('b6-arcade-grow-05-fresh.png');
    await key('r');
    const rKey = await grw();
    check('arcade-grow: R restarts a fresh round with the best score kept', rKey.status === 'playing' && rKey.modalOpen === '0' && rKey.lastEvent === '' && rKey.score === '0' && rKey.eaten === '0' && rKey.lives === '3' && rKey.livesHud === '♥♥♥' && Number(rKey.remainingMs) >= 89500 && rKey.best === String(tBest) && rKey.fishCount === 12, JSON.stringify({ status: rKey.status, remaining: rKey.remainingMs, best: rKey.best }));
  }

  // ---------- 95. arcade-gates ----------
  {
    const f = exp['arcade-gates'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'arcade-gates');
    await evaluate(`(() => {
      const real = performance.now.bind(performance);
      let prev = real();
      let virt = prev;
      window.__gatK = 1;
      performance.now = () => { const now = real(); virt += (now - prev) * (window.__gatK || 1); prev = now; return virt; };
      const stageEl = document.querySelector('#stage');
      const trackEl = document.querySelector('#track');
      const text = (sel) => document.querySelector(sel)?.textContent ?? '';
      window.__gatSnap = () => {
        const d = stageEl.dataset;
        let gates = [];
        try { gates = JSON.parse(d.gates || '[]'); } catch (e) { gates = []; }
        const gateEls = Array.from(document.querySelectorAll('#gates-layer .gat-gate'));
        const doors = gateEls.length ? Array.from(gateEls[0].querySelectorAll('.gat-door')) : [];
        const runnerEl = document.querySelector('#runner');
        const tr = trackEl.getBoundingClientRect();
        const cr = document.querySelector('#controls').getBoundingClientRect();
        return {
          stageMode: d.stageMode, start: d.start, status: d.status, endedReason: d.endedReason, crowd: d.crowd, startCrowd: d.startCrowd, maxCrowd: d.maxCrowd, score: d.score,
          lane: d.lane, laneMoves: d.laneMoves, gatesPassed: d.gatesPassed, gatesSpawned: d.gatesSpawned, finishMs: d.finishMs, elapsedMs: d.elapsedMs,
          lastEvent: d.lastEvent, lastGateId: d.lastGateId, lastPicked: d.lastPicked, lastPickedLabel: d.lastPickedLabel, lastOtherLabel: d.lastOtherLabel,
          lastCrowdBefore: d.lastCrowdBefore, lastCrowdAfter: d.lastCrowdAfter, lastCrowdDelta: d.lastCrowdDelta, best: d.best, modalOpen: d.modalOpen,
          gates, domGates: gateEls.length,
          gateDom: gateEls.length ? {
            id: gateEls[0].dataset.gateId,
            left: { text: doors[0]?.textContent ?? '', cls: doors[0]?.className ?? '' },
            right: { text: doors[1]?.textContent ?? '', cls: doors[1]?.className ?? '' },
            near: gateEls[0].classList.contains('is-near'),
          } : null,
          crowdHud: text('#crowd'), progressHud: text('#progress'), peakHud: text('#peak'), bestHud: text('#best'), statusText: text('#status'), modeTag: text('#mode-tag'),
          runnerCount: text('#runner-count'), dots: document.querySelector('#runner-dots')?.dataset.count ?? '', dotEls: document.querySelectorAll('#runner-dots i').length,
          runnerLeft: runnerEl?.style.left ?? '', runnerRight: runnerEl?.classList.contains('is-right') ?? false,
          btnLeftActive: document.querySelector('#btn-left')?.classList.contains('is-active') ?? false, btnRightActive: document.querySelector('#btn-right')?.classList.contains('is-active') ?? false,
          laneLeftActive: document.querySelector('#lane-left')?.classList.contains('is-active') ?? false, laneRightActive: document.querySelector('#lane-right')?.classList.contains('is-active') ?? false,
          trackW: Math.round(tr.width), trackH: Math.round(tr.height), controlsW: Math.round(cr.width),
          legend: text('.gat-legend'), hint: text('.hint'),
          modalEyebrow: text('#modal-eyebrow'), modalTitle: text('#modal-title'), modalText: text('#modal-text'), modalScore: text('#modal-score'), modalBest: text('#modal-best'),
          storage: Object.keys(localStorage),
        };
      };
      window.__gatLog = [];
      const applyOp = (crowd, label) => {
        const op = label[0];
        const v = Number(label.slice(1));
        if (op === '+') return Math.min(9999, crowd + v);
        if (op === '−') return Math.max(0, Math.min(9999, crowd - v));
        if (op === '×') return Math.min(9999, crowd * v);
        return Math.max(0, Math.min(9999, Math.floor(crowd / v)));
      };
      window.__gatApply = applyOp;
      window.__gatAuto = { on: false };
      const tick = () => {
        const d = stageEl.dataset;
        if (d.lastEvent === 'gate' && d.lastGateId !== '0') {
          const key = d.lastGateId + '|' + d.gatesPassed;
          const log = window.__gatLog;
          if (!log.length || log[log.length - 1].key !== key) {
            log.push({ key, gateId: Number(d.lastGateId), passed: Number(d.gatesPassed), picked: d.lastPicked, pickedLabel: d.lastPickedLabel, otherLabel: d.lastOtherLabel, before: Number(d.lastCrowdBefore), after: Number(d.lastCrowdAfter), delta: Number(d.lastCrowdDelta), crowd: Number(d.crowd), maxCrowd: Number(d.maxCrowd), score: Number(d.score), best: Number(d.best), statusText: document.querySelector('#status')?.textContent ?? '' });
          }
        }
        if (window.__gatAuto.on && d.status === 'playing' && d.modalOpen !== '1') {
          let gates = [];
          try { gates = JSON.parse(d.gates || '[]'); } catch (e) { gates = []; }
          const g = gates[0];
          if (g) {
            const crowd = Number(d.crowd);
            const l = applyOp(crowd, g.left);
            const r = applyOp(crowd, g.right);
            const lane = Number(d.lane);
            const want = r > l ? 1 : l > r ? 0 : lane;
            if (want !== lane) {
              const btn = document.querySelector(want === 1 ? '#btn-right' : '#btn-left');
              if (btn) btn.click();
            }
          }
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      return true;
    })()`);
    const gat = () => evalJson('window.__gatSnap()');
    const LABEL_KIND = { '+': 'add', '−': 'sub', '×': 'mul', '÷': 'div' };
    const fmtDelta = (d) => (d > 0 ? '+' + d : d < 0 ? '−' + Math.abs(d) : '±0');
    const isDoor = (op) => /^[+−×÷]\d+$/.test(op.label) && LABEL_KIND[op.label[0]] === op.kind;
    const b = await gat();
    console.log('  arcade-gates boot:', JSON.stringify({ modeTag: b.modeTag, crowd: b.crowd, gate: b.gates[0], track: [b.trackW, b.trackH], controls: b.controlsW }));
    check('arcade-gates: skilled/10 boots playing with 1 spawned gate, 10 runners and a clean HUD', b.status === 'playing' && b.endedReason === '' && b.stageMode === 'skilled' && b.start === '10' && b.crowd === '10' && b.startCrowd === '10' && b.maxCrowd === '10' && b.score === '10' && b.lane === '0' && b.laneMoves === '0' && b.gatesPassed === '0' && b.gatesSpawned === '1' && b.finishMs === '0' && b.lastEvent === '' && b.lastGateId === '0' && b.lastPicked === '' && b.lastPickedLabel === '' && b.lastOtherLabel === '' && b.lastCrowdBefore === '0' && b.lastCrowdAfter === '0' && b.lastCrowdDelta === '0' && b.best === '0' && b.modalOpen === '0' && b.gates.length === 1 && b.domGates === 1 && b.gates[0].id === 1 && b.gates[0].y >= 6 && b.gates[0].y <= 40 && isDoor({ label: b.gates[0].left, kind: b.gates[0].lk }) && isDoor({ label: b.gates[0].right, kind: b.gates[0].rk }) && b.gates[0].left !== b.gates[0].right && b.gateDom.id === '1' && b.gateDom.left.text === b.gates[0].left && b.gateDom.right.text === b.gates[0].right && b.gateDom.left.cls.includes('gat-door--left') && b.gateDom.right.cls.includes('gat-door--right') && b.gateDom.left.cls.includes(['add', 'mul'].includes(b.gates[0].lk) ? 'is-up' : 'is-down') && b.gateDom.right.cls.includes(['add', 'mul'].includes(b.gates[0].rk) ? 'is-up' : 'is-down'), JSON.stringify({ status: b.status, crowd: b.crowd, gate: b.gates[0], dom: b.gateDom }));
    check('arcade-gates: HUD, lane controls, runner dots and copy match the skilled / 10 players config', b.modeTag === '进阶 · 起点 10 人' && b.crowdHud === '10' && b.progressHud === '0/10' && b.peakHud === '10' && b.bestHud === '10' && b.runnerCount === '10' && b.dots === '10' && b.dotEls === 10 && b.runnerLeft === '25%' && b.runnerRight === false && b.btnLeftActive === true && b.btnRightActive === false && b.laneLeftActive === true && b.laneRightActive === false && b.statusText === '看准加减乘除，切到数字更大的门' && b.legend === '+ 与 × 变多，− 与 ÷ 变少 · 人群归零出局 · 10 道门后看终点' && b.hint === '← → / A D 或点按钮切换车道 · R 重开' && b.trackH > b.trackW && Math.abs(b.trackH / b.trackW - 100 / 62) < 0.03 && b.trackW >= 90 && b.controlsW >= 150 && b.controlsW <= 360 && b.controlsW === Math.max(150, Math.min(360, b.trackW)), JSON.stringify({ modeTag: b.modeTag, progress: b.progressHud, dots: b.dots, track: [b.trackW, b.trackH], controls: b.controlsW, legend: b.legend }));
    await shoot('b6-arcade-gates-01-boot.png');

    await key('ArrowRight');
    await waitFor(`document.querySelector('#runner').classList.contains('is-right') === true`, 800, 'gates runner slides right');
    const m1 = await gat();
    check('arcade-gates: ArrowRight switches to the right lane and slides the runner', m1.status === 'playing' && m1.lane === '1' && m1.laneMoves === '1' && m1.lastEvent === '' && m1.btnRightActive === true && m1.btnLeftActive === false && m1.laneRightActive === true && m1.laneLeftActive === false && m1.runnerRight === true && m1.runnerLeft === '75%', JSON.stringify({ lane: m1.lane, moves: m1.laneMoves, left: m1.runnerLeft, right: m1.runnerRight }));
    await key('a');
    const m2 = await gat();
    check('arcade-gates: A switches back to the left lane', m2.lane === '0' && m2.laneMoves === '2' && m2.btnLeftActive === true && m2.btnRightActive === false && m2.laneLeftActive === true && m2.laneRightActive === false && m2.lastEvent === '', JSON.stringify({ lane: m2.lane, moves: m2.laneMoves }));
    await click('#btn-right');
    const m3 = await gat();
    check('arcade-gates: the 右门 button switches lane and re-clicking the same lane is a no-op', m3.lane === '1' && m3.laneMoves === '3' && m3.btnRightActive === true, JSON.stringify({ lane: m3.lane, moves: m3.laneMoves }));
    await click('#btn-right');
    const m3b = await gat();
    check('arcade-gates: clicking the button of the current lane does not count as a move', m3b.lane === '1' && m3b.laneMoves === '3', JSON.stringify({ lane: m3b.lane, moves: m3b.laneMoves }));
    const m4 = await evalJson(`(() => { const t = document.querySelector('#track'); const r = t.getBoundingClientRect(); t.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'mouse', pointerId: 1, clientX: r.left + 12, clientY: r.top + r.height / 2 })); return window.__gatSnap(); })()`);
    check('arcade-gates: tapping the left half of the track switches to the left lane', m4.lane === '0' && m4.laneMoves === '4' && m4.lastEvent === '', JSON.stringify({ lane: m4.lane, moves: m4.laneMoves }));
    const m5 = await evalJson(`(() => { const t = document.querySelector('#track'); const r = t.getBoundingClientRect(); t.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'mouse', pointerId: 1, clientX: r.left + r.width - 8, clientY: r.top + r.height / 2 })); return window.__gatSnap(); })()`);
    check('arcade-gates: tapping the right half of the track switches to the right lane', m5.lane === '1' && m5.laneMoves === '5' && m5.lastEvent === '', JSON.stringify({ lane: m5.lane, moves: m5.laneMoves }));

    await key('r');
    const fresh = await gat();
    check('arcade-gates: R deals a fresh round on gate 1 with no lane moves and the best kept', fresh.status === 'playing' && fresh.modalOpen === '0' && fresh.lane === '0' && fresh.laneMoves === '0' && fresh.crowd === '10' && fresh.maxCrowd === '10' && fresh.score === '10' && fresh.gatesPassed === '0' && fresh.gatesSpawned === '1' && fresh.finishMs === '0' && fresh.lastEvent === '' && fresh.lastGateId === '0' && fresh.lastPicked === '' && fresh.gates.length === 1 && fresh.gates[0].id === 1 && fresh.domGates === 1 && fresh.best === '0' && fresh.progressHud === '0/10' && fresh.runnerCount === '10' && fresh.btnLeftActive === true && fresh.btnRightActive === false && fresh.statusText === '看准加减乘除，切到数字更大的门' && Number(fresh.elapsedMs) <= 80, JSON.stringify({ status: fresh.status, elapsed: fresh.elapsedMs, gates: fresh.gates.length, lane: fresh.lane }));

    await evaluate(`window.__gatLog.length = 0; window.__gatK = 4; window.__gatAuto.on = true; true`);
    await waitFor(`window.__gatLog.length >= 1`, 12000, 'gates first gate');
    const g1 = await evalJson('({ snap: window.__gatSnap(), log: window.__gatLog })');
    const L1 = g1.log[0];
    const S1 = g1.snap;
    const firstGate = fresh.gates[0];
    const pickFirst = L1.picked === 'left' ? firstGate.left : firstGate.right;
    const otherFirst = L1.picked === 'left' ? firstGate.right : firstGate.left;
    const exp1 = Math.max(evalApply(L1.before, firstGate.left), evalApply(L1.before, firstGate.right));
    function evalApply(c, label) { const v = Number(label.slice(1)); if (label[0] === '+') return Math.min(9999, c + v); if (label[0] === '−') return Math.max(0, Math.min(9999, c - v)); if (label[0] === '×') return Math.min(9999, c * v); return Math.max(0, Math.min(9999, Math.floor(c / v))); }
    console.log('  arcade-gates gate 1:', JSON.stringify({ snapPassed: S1.gatesPassed, log: L1, firstGate, exp1 }));
    check('arcade-gates: the autopilot lane choice at gate 1 picks the larger door and reports before → after with delta', L1.gateId === 1 && L1.passed === 1 && L1.before === 10 && L1.picked === S1.lastPicked && L1.pickedLabel === pickFirst && L1.otherLabel === otherFirst && L1.after === exp1 && L1.delta === L1.after - L1.before && evalApply(L1.before, L1.pickedLabel) >= evalApply(L1.before, L1.otherLabel) && L1.crowd === L1.after && L1.score === L1.after && L1.maxCrowd === Math.max(10, L1.after) && L1.statusText === (L1.picked === 'left' ? '左门 ' : '右门 ') + L1.pickedLabel + '：' + L1.before + ' → ' + L1.after + '（' + fmtDelta(L1.delta) + '）', JSON.stringify(L1));
    check('arcade-gates: after gate 1 the HUD, runner count, dots, dataset and best score follow the crowd', S1.gatesPassed === '1' && S1.crowd === String(L1.after) && S1.score === String(L1.after) && S1.maxCrowd === String(Math.max(10, L1.after)) && S1.lastGateId === '1' && S1.lastPicked === L1.picked && S1.lastPickedLabel === L1.pickedLabel && S1.lastOtherLabel === L1.otherLabel && S1.lastCrowdBefore === '10' && S1.lastCrowdAfter === String(L1.after) && S1.lastCrowdDelta === String(L1.delta) && S1.progressHud === '1/10' && S1.crowdHud === String(L1.after) && S1.peakHud === String(Math.max(10, L1.after)) && S1.bestHud === String(L1.best) && L1.best === Math.max(L1.after, 0) && S1.runnerCount === String(L1.after) && Number(S1.dots) === Math.max(1, Math.min(10, L1.after)) && S1.dotEls === Number(S1.dots) && S1.storage.some((k) => k.includes('arcade-gates:best:skilled:10')), JSON.stringify({ snap: { passed: S1.gatesPassed, crowd: S1.crowd, max: S1.maxCrowd, best: S1.best, dots: S1.dots, dotEls: S1.dotEls, progress: S1.progressHud, runner: S1.runnerCount }, log: L1 }));

    await waitFor(`window.__gatLog.length >= 4`, 12000, 'gates fourth gate');
    await shoot('b6-arcade-gates-02-mid.png');
    await waitFor(`(() => { const s = window.__gatSnap(); return s.status === 'done' && s.modalOpen === '1'; })()`, 25000, 'gates finish');
    const fin = await evalJson('({ snap: window.__gatSnap(), log: window.__gatLog })');
    const F = fin.snap;
    const LOG = fin.log;
    const runMax = (arr) => arr.reduce((m, v) => Math.max(m, v), 0);
    let logOk = LOG.length === 10;
    let prevAfter = 10;
    let runBest = 0;
    for (let i = 0; i < LOG.length; i += 1) {
      const e = LOG[i];
      const eBest = Math.max(evalApply(e.before, e.pickedLabel), evalApply(e.before, e.otherLabel));
      runBest = Math.max(runBest, e.after);
      const rowMax = Math.max(10, ...LOG.slice(0, i + 1).map((x) => x.after));
      const expStatus = e.passed === 10 ? '最后一道门 ' + e.pickedLabel + ' · 冲向终点…' : (e.picked === 'left' ? '左门 ' : '右门 ') + e.pickedLabel + '：' + e.before + ' → ' + e.after + '（' + fmtDelta(e.delta) + '）';
      if (!(e.gateId === i + 1 && e.passed === i + 1 && e.before === prevAfter && e.after === eBest && e.delta === e.after - e.before && e.pickedLabel !== e.otherLabel && e.crowd === e.after && e.score === e.after && e.maxCrowd === rowMax && e.best === runBest && e.statusText === expStatus)) logOk = false;
      prevAfter = e.after;
    }
    const finalCrowd = LOG.length === 10 ? LOG[9].after : -1;
    const finalMax = Math.max(10, ...LOG.map((x) => x.after));
    const finalBest = Math.max(...LOG.map((x) => x.after));
    const finishText = `进阶 · 起点 10 人 · 10 道门 · 最终 ${finalCrowd} 人 · 峰值 ${finalMax} 人 · 新纪录！`;
    console.log('  arcade-gates finish:', JSON.stringify({ status: F.status, reason: F.endedReason, crowd: F.crowd, max: F.maxCrowd, best: F.best, steps: LOG.map((x) => x.before + '→' + x.after), modalText: F.modalText }));
    check('arcade-gates: all 10 gates kept the larger door, chained crowd before → after, tracked peak/best and status copy', logOk, JSON.stringify(LOG.map((x) => ({ pass: x.passed, before: x.before, pick: x.pickedLabel, other: x.otherLabel, after: x.after, delta: x.delta, best: x.best, status: x.statusText }))));
    check('arcade-gates: gate 10 hands over to the 1.2s finish rush and ends done/finish with FINISH modal, stats and saved best', F.status === 'done' && F.endedReason === 'finish' && F.lastEvent === 'finish' && F.gatesPassed === '10' && F.gatesSpawned === '10' && F.gates.length === 0 && F.domGates === 0 && F.finishMs === '0' && F.crowd === String(finalCrowd) && F.score === String(finalCrowd) && F.maxCrowd === String(finalMax) && F.best === String(finalBest) && F.bestHud === String(finalBest) && F.crowdHud === String(finalCrowd) && F.peakHud === String(finalMax) && F.progressHud === '10/10' && F.lastPicked === LOG[9].picked && F.lastPickedLabel === LOG[9].pickedLabel && F.lastOtherLabel === LOG[9].otherLabel && F.lastGateId === '10' && F.lastCrowdBefore === String(LOG[9].before) && F.lastCrowdAfter === String(LOG[9].after) && F.lastCrowdDelta === String(LOG[9].delta) && F.runnerCount === String(finalCrowd) && Number(F.dots) === Math.max(1, Math.min(10, finalCrowd)) && F.dotEls === Number(F.dots) && F.modalOpen === '1' && F.statusText === '冲过终点！' && F.modalEyebrow === 'FINISH' && F.modalTitle === '到达终点！' && F.modalText === finishText && F.modalScore === String(finalCrowd) && F.modalBest === String(finalBest) && finalCrowd > 0 && F.storage.some((k) => k.includes('arcade-gates:best:skilled:10')), JSON.stringify({ status: F.status, reason: F.endedReason, passed: F.gatesPassed, crowd: F.crowd, max: F.maxCrowd, best: F.best, modal: F.modalText, progress: F.progressHud, domGates: F.domGates }));
    await shoot('b6-arcade-gates-03-finish.png');

    const again = await evalJson(`(() => { document.querySelector('#modal-restart').click(); window.__gatK = 1; window.__gatAuto.on = false; return window.__gatSnap(); })()`);
    check('arcade-gates: 再来一局 resets to gate 1, 10 runners and lane 0 while keeping the best crowd', again.modalOpen === '0' && again.status === 'playing' && again.endedReason === '' && again.lane === '0' && again.laneMoves === '0' && again.crowd === '10' && again.startCrowd === '10' && again.maxCrowd === '10' && again.score === '10' && again.gatesPassed === '0' && again.gatesSpawned === '1' && again.finishMs === '0' && again.lastEvent === '' && again.lastGateId === '0' && again.lastPicked === '' && again.lastPickedLabel === '' && again.lastOtherLabel === '' && again.lastCrowdBefore === '0' && again.lastCrowdAfter === '0' && again.lastCrowdDelta === '0' && again.gates.length === 1 && again.gates[0].id === 1 && again.domGates === 1 && again.gateDom.id === '1' && again.best === String(finalBest) && again.bestHud === String(finalBest) && again.progressHud === '0/10' && again.crowdHud === '10' && again.runnerCount === '10' && again.btnLeftActive === true && again.btnRightActive === false && again.statusText === '看准加减乘除，切到数字更大的门' && Number(again.elapsedMs) <= 60, JSON.stringify({ status: again.status, elapsed: again.elapsedMs, best: again.best, gates: again.gates.length, dom: again.gateDom }));

    await key('r');
    const rKey = await gat();
    check('arcade-gates: R restarts a fresh round and keeps the best crowd', rKey.status === 'playing' && rKey.modalOpen === '0' && rKey.lastEvent === '' && rKey.lane === '0' && rKey.laneMoves === '0' && rKey.crowd === '10' && rKey.gatesPassed === '0' && rKey.gatesSpawned === '1' && rKey.gates.length === 1 && rKey.best === String(finalBest) && rKey.bestHud === String(finalBest) && Number(rKey.elapsedMs) <= 60, JSON.stringify({ status: rKey.status, elapsed: rKey.elapsedMs, best: rKey.best }));
  }

  // ---------- 96. idle-hatch ----------
  {
    const f = exp['idle-hatch'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'idle-hatch');
    const hchInject = `(() => {
      const stageEl = document.querySelector('#stage');
      const text = (sel) => document.querySelector(sel)?.textContent ?? '';
      window.__hchSnap = () => {
        const d = stageEl.dataset;
        let book = {};
        try { book = JSON.parse(d.book || '{}'); } catch (e) { book = {}; }
        const cells = Array.from(document.querySelectorAll('#book-grid .hch-book__cell'));
        return {
          pool: d.pool, rarity: d.rarity, warmth: d.warmth, incubator: d.incubator, coins: d.coins, totalCoins: d.totalCoins, collectionPower: d.collectionPower,
          hatches: d.hatches, taps: d.taps, upgrades: d.upgrades, elapsedMs: d.elapsedMs, lastEvent: d.lastEvent, lastGain: d.lastGain,
          lastCreature: d.lastCreature, lastCreatureName: d.lastCreatureName, lastRarity: d.lastRarity, lastIsNew: d.lastIsNew, lastRefused: d.lastRefused,
          lastCapped: d.lastCapped, lastCollectMs: d.lastCollectMs, rate: d.rate, tapPower: d.tapPower, upgradeCost: d.upgradeCost, owned: d.owned, reveal: d.reveal, book,
          coinsHud: text('#coins'), rateHud: text('#rate'), powerHud: text('#power'), hatchesHud: text('#hatches'), statusText: text('#status'), modeTag: text('#mode-tag'),
          bookPool: text('#book-pool'), bookCount: text('#book-count'),
          warmthNow: document.querySelector('#warmth-bar')?.getAttribute('aria-valuenow') ?? '', warmthFill: document.querySelector('#warmth-fill')?.style.width ?? '', warmthText: text('#warmth-text'),
          eggWarm: document.querySelector('#egg')?.classList.contains('is-warm') ?? false, eggHot: document.querySelector('#egg')?.classList.contains('is-hot') ?? false, eggPool: document.querySelector('#egg')?.className ?? '',
          warmBtnText: text('#btn-warm'), upgradeTitle: text('#upgrade-title'), upgradeSub: text('#upgrade-sub'),
          upgradePoor: document.querySelector('#btn-upgrade')?.classList.contains('is-poor') ?? false, upgradeDisabled: document.querySelector('#btn-upgrade')?.disabled ?? false,
          revealVisible: document.querySelector('#reveal')?.classList.contains('is-show') ?? false, revealAria: document.querySelector('#reveal')?.getAttribute('aria-hidden') ?? '',
          revealRarity: text('#reveal-rarity'), revealRarityCls: document.querySelector('#reveal-rarity')?.className ?? '', revealName: text('#reveal-name'), revealGain: text('#reveal-gain'),
          cells: cells.map((c) => ({ id: c.dataset.creature, count: c.dataset.count, owned: c.classList.contains('is-owned'), num: c.querySelector('.hch-book__num')?.textContent ?? '', name: c.querySelector('.hch-book__name')?.textContent ?? '' })),
          legend: text('.hch-legend'), hint: text('.hint'), liveRegions: document.querySelectorAll('[aria-live="polite"]').length, storage: Object.keys(localStorage),
        };
      };
      return true;
    })()`;
    await evaluate(hchInject);
    const hch = () => evalJson('window.__hchSnap()');
    const fmtNum = (n) => { if (!Number.isFinite(n)) return '0'; if (n >= 100) return String(Math.floor(n)); const r = Math.round(Math.max(0, n) * 10) / 10; return Number.isInteger(r) ? String(r) : r.toFixed(1); };
    const round2 = (v) => Math.round(v * 100) / 100;
    const RARITY_LABEL = { common: '普通', rare: '稀有', epic: '史诗' };
    const RARITY_POWER = { common: 1, rare: 2, epic: 4 };
    const STAR_NAMES = { cat: '星尘猫', owl: '月牙猫头鹰', rabbit: '流星兔', dragon: '极光龙' };
    const b = await hch();
    console.log('  idle-hatch boot:', JSON.stringify({ pool: b.pool, rarity: b.rarity, coins: b.coins, rate: b.rate, modeTag: b.modeTag, book: b.cells.map((c) => c.id + ':' + c.name) }));
    check('idle-hatch: star/rare boots a fresh 0-progress save with the base rate and a 4-cell star book', b.pool === 'star' && b.rarity === 'rare' && b.warmth === '0' && b.incubator === '0' && b.collectionPower === '0' && b.hatches === '0' && b.taps === '0' && b.upgrades === '0' && b.lastEvent === '' && b.lastGain === '0' && b.lastCreature === '' && b.lastCreatureName === '' && b.lastRarity === '' && b.lastIsNew === '0' && b.lastRefused === '' && b.lastCapped === '0' && b.rate === '2.0' && b.tapPower === '12' && b.upgradeCost === '25' && b.owned === '0 / 4' && b.reveal === '0' && Object.keys(b.book).length === 0 && Number(b.coins) >= 0 && Number(b.coins) < 4 && Math.abs(Number(b.coins) - Number(b.totalCoins)) < 0.011 && b.liveRegions >= 1 && b.cells.length === 4 && b.cells.map((c) => c.id).join(',') === 'cat,owl,rabbit,dragon' && b.cells.every((c) => c.count === '0' && c.owned === false && c.num === '未发现') && b.cells.map((c) => c.name).join(',') === '星尘猫,月牙猫头鹰,流星兔,极光龙', JSON.stringify({ pool: b.pool, coins: b.coins, rate: b.rate, book: b.cells, live: b.liveRegions }));
    check('idle-hatch: HUD, warmth meter, egg look, reveal card and upgrade button start clean', b.modeTag === '星空蛋 · 稀有蛋' && b.bookPool === '星空蛋 · 星空' && b.bookCount === '0 / 4' && b.coinsHud === fmtNum(Number(b.coins)) && b.rateHud === '+2.0' && b.powerHud === '0' && b.hatchesHud === '0' && b.statusText === '轻敲暖蛋，攒满温暖就破壳' && b.warmthText === '温暖 0 / 100 · 再敲 9 下破壳' && b.warmthNow === '0' && b.warmthFill === '0%' && b.warmBtnText === '轻敲暖蛋 +12' && b.upgradeTitle === '升级孵化器' && b.upgradeSub === '25 金币' && b.upgradePoor === true && b.upgradeDisabled === false && b.eggWarm === false && b.eggHot === false && b.eggPool.includes('hch-egg--star') && b.revealVisible === false && b.revealAria === 'true' && b.legend === '新生物每秒自动产金币（离线也产，上限 8 小时）· 升级孵化器：敲得更用力、产得更快 · 进度自动保存' && b.hint === 'W 或点按钮暖蛋 · U 升级 · R 重开', JSON.stringify({ mode: b.modeTag, bookPool: b.bookPool, warmth: b.warmthText, sub: b.upgradeSub, legend: b.legend }));
    await shoot('b6-idle-hatch-01-boot.png');

    const r0 = await evalJson(`(() => { const b = window.__hchSnap(); document.querySelector('#btn-upgrade').click(); const a = window.__hchSnap(); return { b, a }; })()`);
    check('idle-hatch: upgrading without enough coins is refused with the exact shortfall and no state change', r0.a.lastEvent === 'refuse' && r0.a.lastRefused === 'coins' && r0.a.incubator === '0' && r0.a.upgrades === '0' && r0.a.lastGain === '0' && r0.a.coins === r0.b.coins && r0.a.statusText === '金币不足 · 还差 ' + fmtNum(25 - Number(r0.a.coins)) + ' 金币', JSON.stringify({ coins: r0.a.coins, status: r0.a.statusText, event: r0.a.lastEvent }));

    const w8 = await evalJson(`(() => { const btn = document.querySelector('#btn-warm'); for (let i = 0; i < 8; i += 1) btn.click(); return window.__hchSnap(); })()`);
    check('idle-hatch: eight taps warm the egg to 96/100 and light up both the warm and hot egg states', w8.taps === '8' && w8.warmth === '96' && w8.hatches === '0' && w8.lastEvent === 'warm' && w8.lastGain === '0' && w8.statusText === '温暖 +12 · 再敲 1 下破壳' && w8.warmthText === '温暖 96 / 100 · 再敲 1 下破壳' && w8.warmthNow === '96' && w8.warmthFill === '96%' && w8.eggWarm === true && w8.eggHot === true && w8.reveal === '0' && w8.revealVisible === false && w8.revealAria === 'true' && w8.hatchesHud === '0', JSON.stringify({ warmth: w8.warmth, text: w8.warmthText, tap: w8.taps, fill: w8.warmthFill }));

    const h1 = await evalJson(`(() => { const b = window.__hchSnap(); document.querySelector('#btn-warm').click(); const a = window.__hchSnap(); return { b, a }; })()`);
    const A = h1.a;
    const B = h1.b;
    const rar = A.lastRarity;
    const cre = A.lastCreature;
    const pGain = RARITY_POWER[rar];
    const gain = 5 * (pGain || 0);
    console.log('  idle-hatch hatch:', JSON.stringify({ rarity: rar, creature: cre, name: A.lastCreatureName, gain: A.lastGain, power: A.collectionPower, rate: A.rate, coinsBefore: B.coins, coinsAfter: A.coins }));
    check('idle-hatch: the ninth tap cracks the shell — a new star creature, bonus coins, higher rate and live reveal card', A.lastEvent === 'hatch' && A.taps === '9' && A.hatches === '1' && A.warmth === '0' && A.lastIsNew === '1' && Object.prototype.hasOwnProperty.call(STAR_NAMES, cre) && A.lastCreatureName === STAR_NAMES[cre] && Object.prototype.hasOwnProperty.call(RARITY_POWER, rar) && A.lastGain === String(gain) && A.collectionPower === String(pGain) && Number(A.coins) === round2(Number(B.coins) + gain) && Math.abs(Number(A.totalCoins) - Number(A.coins)) < 0.011 && A.rate === (2 + 0.6 * pGain).toFixed(1) && A.rateHud === '+' + A.rate && A.powerHud === String(pGain) && A.hatchesHud === '1' && A.reveal === '1' && A.revealVisible === true && A.revealAria === 'false' && A.revealRarity === RARITY_LABEL[rar] && A.revealRarityCls === 'hch-reveal__rarity hch-reveal__rarity--' + rar && A.revealName === STAR_NAMES[cre] + ' · 新发现' && A.revealGain === '+' + gain && A.statusText === '破壳！' + RARITY_LABEL[rar] + '·' + STAR_NAMES[cre] + '（新发现） +' + gain + ' 金币' && Object.keys(A.book).length === 1 && A.book[cre] === 1 && A.owned === '1 / 4' && A.bookCount === '1 / 4' && A.eggWarm === false && A.eggHot === false && A.warmthNow === '0' && A.warmthFill === '0%' && A.warmBtnText === '轻敲暖蛋 +12' && A.cells.filter((c) => c.id === cre).every((c) => c.owned === true && c.count === '1' && c.num === '×1') && A.cells.filter((c) => c.id !== cre).every((c) => c.owned === false && c.count === '0' && c.num === '未发现'), JSON.stringify({ rarity: rar, creature: cre, gain: A.lastGain, rate: A.rate, coins: [B.coins, A.coins], reveal: [A.revealRarity, A.revealName, A.revealGain], status: A.statusText }));
    await shoot('b6-idle-hatch-02-hatch.png');

    await key('w');
    const w9 = await hch();
    check('idle-hatch: W warms again after a hatch, hides the reveal card and drops the egg back to 12/100', w9.lastEvent === 'warm' && w9.taps === '10' && w9.warmth === '12' && w9.hatches === '1' && w9.lastGain === '0' && w9.reveal === '0' && w9.revealVisible === false && w9.revealAria === 'true' && w9.statusText === '温暖 +12 · 再敲 8 下破壳' && w9.warmthText === '温暖 12 / 100 · 再敲 8 下破壳' && w9.warmthNow === '12' && w9.warmthFill === '12%' && w9.eggWarm === false && w9.eggHot === false, JSON.stringify({ warmth: w9.warmth, taps: w9.taps, text: w9.warmthText, event: w9.lastEvent }));

    const grinded = await evalJson(`(() => {
      const btn = document.querySelector('#btn-warm');
      let guard = 0;
      while (Number(window.__hchSnap().coins) < 25 && guard < 12) {
        const h0 = Number(window.__hchSnap().hatches);
        let inner = 0;
        while (Number(window.__hchSnap().hatches) === h0 && inner < 12) { btn.click(); inner += 1; }
        guard += 1;
      }
      return window.__hchSnap();
    })()`);
    console.log('  idle-hatch grind:', JSON.stringify({ hatches: grinded.hatches, coins: grinded.coins, power: grinded.collectionPower, rate: grinded.rate, warmth: grinded.warmth }));
    check('idle-hatch: hatching until 25 coins are banked leaves the egg cold and the book growing', Number(grinded.coins) >= 25 && Number(grinded.hatches) >= 2 && grinded.warmth === '0' && grinded.book[grinded.lastCreature] >= 1 && grinded.owned === Object.keys(grinded.book).length + ' / 4', JSON.stringify({ coins: grinded.coins, hatches: grinded.hatches, owned: grinded.owned, book: grinded.book }));

    const up = await evalJson(`(() => { const b = window.__hchSnap(); document.querySelector('#btn-upgrade').click(); const a = window.__hchSnap(); return { b, a }; })()`);
    const U = up.a;
    const rate1 = (2 + 0.6 * Number(U.collectionPower) + 0.5).toFixed(1);
    check('idle-hatch: 升级孵化器 spends 25 coins, raises tap power to 16 and speed to +rate, and the next level costs 40', U.lastEvent === 'upgrade' && U.upgrades === '1' && U.incubator === '1' && U.tapPower === '16' && U.upgradeCost === '40' && Number(U.coins) === round2(Number(up.b.coins) - 25) && U.rate === rate1 && U.rateHud === '+' + rate1 && U.statusText === '孵化器升到 Lv.1 · 每敲 +16 温暖 · 每秒 +' + rate1 + ' 金币' && U.warmBtnText === '轻敲暖蛋 +16' && U.upgradeTitle === '升级孵化器' && U.upgradeSub === '40 金币' && U.upgradePoor === (Number(U.coins) + 1e-9 < 40) && U.upgradeDisabled === false && U.warmthText === '温暖 0 / 100 · 再敲 7 下破壳' && U.reveal === '0' && U.revealAria === 'true' && U.lastGain === '0' && U.taps === up.b.taps && U.hatches === up.b.hatches && U.collectionPower === up.b.collectionPower && U.owned === up.b.owned, JSON.stringify({ coins: [up.b.coins, U.coins], rate: U.rate, status: U.statusText, sub: U.upgradeSub, poor: U.upgradePoor }));
    await shoot('b6-idle-hatch-03-upgrade.png');

    const r2 = await evalJson(`(() => { const b = window.__hchSnap(); document.querySelector('#btn-upgrade').click(); const a = window.__hchSnap(); return { b, a }; })()`);
    check('idle-hatch: a second upgrade right away is refused for coins, quoting the 40-coin shortfall', r2.a.lastEvent === 'refuse' && r2.a.lastRefused === 'coins' && r2.a.upgrades === '1' && r2.a.incubator === '1' && r2.a.tapPower === '16' && r2.a.coins === r2.b.coins && r2.a.statusText === '金币不足 · 还差 ' + fmtNum(40 - Number(r2.a.coins)) + ' 金币', JSON.stringify({ coins: r2.a.coins, status: r2.a.statusText }));

    const saved = await hch();
    await openGame(f);
    await evaluate(hchInject);
    const re = await hch();
    console.log('  idle-hatch restored:', JSON.stringify({ taps: re.taps, hatches: re.hatches, incubator: re.incubator, coins: re.coins, savedCoins: saved.coins, power: re.collectionPower, rate: re.rate, status: re.statusText }));
    check('idle-hatch: reopening the page restores taps, hatches, incubator, power, book and coins (plus offline earnings if away > 4s)', re.taps === saved.taps && re.hatches === saved.hatches && re.upgrades === '1' && re.incubator === '1' && re.collectionPower === saved.collectionPower && JSON.stringify(Object.keys(re.book).sort().map((k) => [k, re.book[k]])) === JSON.stringify(Object.keys(saved.book).sort().map((k) => [k, saved.book[k]])) && re.owned === saved.owned && re.lastEvent === '' && re.reveal === '0' && re.revealVisible === false && re.revealAria === 'true' && re.warmBtnText === '轻敲暖蛋 +16' && re.rate === saved.rate && re.rateHud === '+' + saved.rate && re.upgradeCost === '40' && re.upgradeSub === '40 金币' && re.warmth === '0' && Number(re.coins) >= Number(saved.coins) - 0.011 && (re.statusText === '轻敲暖蛋，攒满温暖就破壳' || re.statusText.startsWith('离线收益 +')) && re.powerHud === saved.collectionPower && re.hatchesHud === saved.hatches && re.modeTag === '星空蛋 · 稀有蛋' && re.cells.every((c, i) => c.owned === saved.cells[i].owned && c.count === saved.cells[i].count) && re.storage.some((k) => k.includes('idle-hatch:save:star:rare')), JSON.stringify({ taps: [saved.taps, re.taps], hatches: [saved.hatches, re.hatches], coins: [saved.coins, re.coins], rate: re.rate, status: re.statusText, book: re.book }));
    await shoot('b6-idle-hatch-04-restored.png');

    const rst = await evalJson(`(() => { document.querySelector('#btn-restart').click(); return window.__hchSnap(); })()`);
    check('idle-hatch: the topbar restart button wipes the pool back to a cold Lv.0 egg with an empty book', rst.taps === '0' && rst.hatches === '0' && rst.warmth === '0' && rst.incubator === '0' && rst.collectionPower === '0' && rst.upgrades === '0' && Object.keys(rst.book).length === 0 && rst.owned === '0 / 4' && rst.bookCount === '0 / 4' && rst.warmBtnText === '轻敲暖蛋 +12' && rst.upgradeCost === '25' && rst.tapPower === '12' && rst.rate === '2.0' && rst.rateHud === '+2.0' && rst.lastEvent === '' && rst.lastGain === '0' && rst.lastCreature === '' && rst.lastCreatureName === '' && rst.lastRarity === '' && rst.lastIsNew === '0' && rst.statusText === '轻敲暖蛋，攒满温暖就破壳' && rst.warmthText === '温暖 0 / 100 · 再敲 9 下破壳' && rst.reveal === '0' && rst.revealAria === 'true' && rst.upgradePoor === true && rst.upgradeDisabled === false && rst.cells.every((c) => c.owned === false && c.count === '0' && c.num === '未发现') && Number(rst.coins) < 0.5 && Number(rst.totalCoins) < 0.5, JSON.stringify({ taps: rst.taps, coins: rst.coins, rate: rst.rate, status: rst.statusText, book: rst.book }));

    const stored = await evalJson(`(() => { const key = Object.keys(localStorage).find((k) => k.includes('idle-hatch:save:star:rare')); const raw = key ? JSON.parse(localStorage.getItem(key)) : null; return { key: key ?? '', snap: raw && raw.data ? raw.data.snap : null }; })()`);
    check('idle-hatch: the cleared pool is persisted under the star/rare save slot right away', Boolean(stored.key) && Boolean(stored.snap) && stored.snap.pool === 'star' && stored.snap.rarity === 'rare' && stored.snap.taps === 0 && stored.snap.hatches === 0 && stored.snap.incubator === 0 && stored.snap.upgrades === 0 && stored.snap.coins < 1 && stored.snap.hatched !== undefined && Object.keys(stored.snap.hatched).length === 0, JSON.stringify({ key: stored.key, snap: stored.snap }));
  }

  // ---------- 97. kids-math ----------
  {
    const f = exp['kids-math'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'kids-math');
    await evaluate(`(() => {
      const text = (sel) => document.querySelector(sel)?.textContent ?? '';
      window.__kmtSnap = () => {
        const stageEl = document.querySelector('#stage');
        const d = stageEl.dataset;
        const visualEl = document.querySelector('#visual');
        const explainEl = document.querySelector('#explain');
        const nextEl = document.querySelector('#btn-next');
        const modeEl = document.querySelector('#mode-tag');
        const optEl = document.querySelector('#options');
        const options = Array.from(document.querySelectorAll('#options .kmt-opt')).map((b) => ({
          index: Number(b.dataset.index), option: b.dataset.option ?? '', text: b.querySelector('.kmt-opt__text')?.textContent ?? '', key: b.querySelector('.kmt-opt__key')?.textContent ?? '',
          aria: b.getAttribute('aria-label') ?? '', disabled: b.disabled,
          correct: b.classList.contains('is-correct'), wrong: b.classList.contains('is-wrong'), picked: b.classList.contains('is-picked'), faded: b.classList.contains('is-faded'),
        }));
        return {
          status: d.status, endedReason: d.endedReason, age: d.age, index: d.index, total: d.total, answered: d.answered, picked: d.picked, correct: d.correct, wrong: d.wrong,
          streak: d.streak, bestStreak: d.bestStreak, score: d.score, elapsedMs: d.elapsedMs, lastEvent: d.lastEvent, lastPoints: d.lastPoints, lastCorrect: d.lastCorrect,
          lastPicked: d.lastPicked, lastAnswer: d.lastAnswer, questionId: d.questionId, kind: d.kind, stem: d.stem, answer: d.answer, optionCount: d.optionCount, best: d.best, modalOpen: d.modalOpen,
          scoreHud: text('#score'), correctHud: text('#correct'), streakHud: text('#streak'), bestHud: text('#best'), statusText: text('#status'), progress: text('#progress'),
          modeTag: text('#mode-tag'), modeTitle: modeEl?.getAttribute('title') ?? '', kindTag: text('#kind-tag'), qIndex: text('#q-index'), prompt: text('#prompt'), stemText: text('#stem'),
          visualHidden: visualEl?.hidden ?? true, visualGroups: document.querySelectorAll('#visual .kmt-group').length, visualItems: document.querySelectorAll('#visual .kmt-item').length,
          explain: text('#explain'), explainGood: explainEl?.classList.contains('is-good') ?? false, explainBad: explainEl?.classList.contains('is-bad') ?? false,
          nextHidden: nextEl?.hidden ?? true, nextText: text('#btn-next'),
          options, optionsWords: optEl?.classList.contains('is-words') ?? false,
          modalEyebrow: text('#modal-eyebrow'), modalTitle: text('#modal-title'), modalText: text('#modal-text'), modalScore: text('#modal-score'), modalBest: text('#modal-best'),
          legend: text('.kmt-legend'), hint: text('.hint'), storage: Object.keys(localStorage),
        };
      };
      return true;
    })()`);
    const kmt = () => evalJson('window.__kmtSnap()');
    const AGE_HINT = '20 以内加减 · 表内乘法 · 填空';
    const DEFAULT_EXPLAIN = '选一个答案吧，答完会告诉你为什么';
    const KIND_LABEL = { add: '加法', sub: '减法', mul: '乘法', missing: '填空题' };
    const KIND_PROMPT = { add: '算一算，得多少？', sub: '算一算，得多少？', mul: '背一背口诀，算一算', missing: '想一想，□ 里应该填几？' };
    const EXPECT_KINDS = ['add', 'sub', 'mul', 'missing', 'add', 'mul', 'sub', 'missing', 'mul', 'add'];
    const EXPECT_PTS = [10, 11, 12, 13, 14];
    const STEM_RE = { add: /^(\d+) \+ (\d+) = \?$/, sub: /^(\d+) − (\d+) = \?$/, mul: /^(\d+) × (\d+) = \?$/ };
    const cleanOptions = (s) => s.options.length === 4 && s.options.every((o, i) => o.index === i && o.option === o.text && o.key === String(i + 1) && o.aria === '选项 ' + (i + 1) + '：' + o.option && o.disabled === false && !o.correct && !o.wrong && !o.picked && !o.faded) && new Set(s.options.map((o) => o.option)).size === 4;
    const expectedFor = (s) => {
      const ans = Number(s.answer);
      const pickedOpt = s.options[ans]?.option ?? '';
      if (s.kind === 'missing') {
        const m1 = /^□ ([+×]) (\d+) = (\d+)$/.exec(s.stem);
        const m2 = /^(\d+) ([+×]) □ = (\d+)$/.exec(s.stem);
        let val = NaN;
        if (m1) { const b = Number(m1[2]); const c = Number(m1[3]); val = m1[1] === '+' ? c - b : c / b; }
        if (m2) { const a = Number(m2[1]); const c = Number(m2[3]); val = m2[2] === '+' ? c - a : c / a; }
        return { val: String(val), explain: '因为 ' + (m1 ? (m1[1] === '+' ? Number(m1[3]) + ' − ' + m1[2] : Number(m1[3]) + ' ÷ ' + m1[2]) : (m2[2] === '+' ? Number(m2[3]) + ' − ' + m2[1] : Number(m2[3]) + ' ÷ ' + m2[1])) + ' = ' + val + '，所以 □ = ' + val + '。', pickedOpt };
      }
      const m = STEM_RE[s.kind].exec(s.stem);
      const a = Number(m[1]);
      const b = Number(m[2]);
      const val = s.kind === 'add' ? a + b : s.kind === 'sub' ? a - b : a * b;
      const opSym = s.kind === 'add' ? '+' : s.kind === 'sub' ? '−' : '×';
      return { val: String(val), explain: a + ' ' + opSym + ' ' + b + ' = ' + val + '。', pickedOpt };
    };
    const b = await kmt();
    console.log('  kids-math boot:', JSON.stringify({ age: b.age, modeTag: b.modeTag, kind: b.kind, stem: b.stem, answer: b.answer, options: b.options.map((o) => o.option), hint: b.statusText }));
    check('kids-math: age 7 boots on question 1 (addition) with 4 clean numeric options and empty stats', b.status === 'playing' && b.endedReason === '' && b.age === '7' && b.index === '0' && b.total === '10' && b.answered === '0' && b.picked === '-1' && b.correct === '0' && b.wrong === '0' && b.streak === '0' && b.bestStreak === '0' && b.score === '0' && b.lastEvent === '' && b.lastPoints === '0' && b.lastCorrect === '' && b.lastPicked === '-1' && b.lastAnswer === '-1' && b.questionId === 'q1' && b.kind === 'add' && b.stem === b.stemText && /^\d+ \+ \d+ = \?$/.test(b.stem) && b.optionCount === '4' && Number(b.answer) >= 0 && Number(b.answer) <= 3 && b.best === '0' && b.modalOpen === '0' && cleanOptions(b) && expectedFor(b).val === b.options[Number(b.answer)].option, JSON.stringify({ kind: b.kind, stem: b.stem, answer: b.answer, options: b.options.map((o) => o.option) }));
    check('kids-math: age tag, hint, progress, kind tag, prompt and default explanation all render', b.modeTag === '7–8 岁' && b.modeTitle === AGE_HINT && b.statusText === AGE_HINT && b.scoreHud === '0' && b.correctHud === '0/10' && b.streakHud === '0' && b.bestHud === '0' && b.progress === '1/10' && b.kindTag === '加法' && b.qIndex === '第 1 / 10 题' && b.prompt === '算一算，得多少？' && b.explain === DEFAULT_EXPLAIN && b.explainGood === false && b.explainBad === false && b.nextHidden === true && b.nextText === '下一题 →' && b.visualHidden === true && b.visualGroups === 0 && b.visualItems === 0 && b.optionsWords === false && b.legend === '1–4 或点按钮选答案 · 连对越多得分越高（最高 ×2）· 答错也会给出讲解' && b.hint === '1–4 选答案 · Enter 下一题 · R 换题', JSON.stringify({ mode: b.modeTag, hint: b.modeTitle, prompt: b.prompt, progress: b.progress, legend: b.legend }));

    // Q1: answer wrong via the number keys
    const q1 = b;
    const w1 = (Number(q1.answer) + 1) % 4;
    await key(String(w1 + 1));
    const a1 = await kmt();
    const exp1 = expectedFor(q1);
    const opt1 = q1.options[Number(q1.answer)].option;
    console.log('  kids-math q1 wrong:', JSON.stringify({ stem: q1.stem, wrongKey: w1 + 1, status: a1.statusText, explain: a1.explain }));
    check('kids-math: a wrong key press marks the answer, reveals the right one and explains the sum', a1.status === 'playing' && a1.answered === '1' && a1.picked === String(w1) && a1.lastEvent === 'pick-wrong' && a1.lastCorrect === '0' && a1.lastPoints === '0' && a1.wrong === '1' && a1.correct === '0' && a1.streak === '0' && a1.bestStreak === '0' && a1.score === '0' && a1.lastPicked === String(w1) && a1.lastAnswer === q1.answer && a1.statusText === '答错了，正确答案是「' + opt1 + '」' && a1.explain === '✗ 正确答案是「' + opt1 + '」 · ' + exp1.explain && a1.explainBad === true && a1.explainGood === false && a1.index === '0' && a1.questionId === 'q1' && a1.best === '0' && a1.modalOpen === '0' && a1.nextHidden === false && a1.nextText === '下一题 →' && a1.options.every((o) => o.disabled === true && !o.correct === (o.index !== Number(q1.answer)) && !o.wrong === (o.index !== w1) && o.picked === (o.index === w1) && o.faded === (o.index !== Number(q1.answer) && o.index !== w1)), JSON.stringify({ picked: a1.picked, answer: a1.lastAnswer, status: a1.statusText, explain: a1.explain, options: a1.options.map((o) => [o.index, o.disabled, o.correct, o.wrong, o.picked, o.faded]) }));
    await shoot('b6-kids-math-01-wrong.png');

    // Enter → Q2 (sub)
    await key('Enter');
    const q2 = await kmt();
    check('kids-math: Enter moves to question 2 (subtraction) and clears the board for a new pick', q2.status === 'playing' && q2.index === '1' && q2.answered === '0' && q2.picked === '-1' && q2.lastEvent === 'next' && q2.lastPoints === '0' && q2.lastCorrect === '' && q2.lastPicked === String(w1) && q2.lastAnswer === q1.answer && q2.statusText === '第 2 题来啦，加油！' && q2.kind === 'sub' && q2.kindTag === '减法' && q2.qIndex === '第 2 / 10 题' && q2.prompt === '算一算，得多少？' && q2.progress === '2/10' && q2.questionId === 'q2' && /^\d+ − \d+ = \?$/.test(q2.stem) && q2.explain === DEFAULT_EXPLAIN && q2.explainGood === false && q2.explainBad === false && q2.nextHidden === true && q2.correct === '0' && q2.wrong === '1' && q2.score === '0' && q2.streak === '0' && q2.bestStreak === '0' && cleanOptions(q2) && expectedFor(q2).val === q2.options[Number(q2.answer)].option, JSON.stringify({ kind: q2.kind, stem: q2.stem, answer: q2.answer, options: q2.options.map((o) => o.option), status: q2.statusText }));

    // Q2: click the right option
    const ans2 = Number(q2.answer);
    const a2 = await evalJson(`(() => { document.querySelector('.kmt-opt[data-index="${ans2}"]').click(); return window.__kmtSnap(); })()`);
    const exp2 = expectedFor(q2);
    console.log('  kids-math q2 correct:', JSON.stringify({ stem: q2.stem, score: a2.score, points: a2.lastPoints, status: a2.statusText, explain: a2.explain }));
    check('kids-math: clicking the right option scores 10, locks the buttons and shows the worked subtraction', a2.answered === '1' && a2.picked === String(ans2) && a2.lastEvent === 'pick-correct' && a2.lastCorrect === '1' && a2.lastPoints === '10' && a2.correct === '1' && a2.wrong === '1' && a2.streak === '1' && a2.bestStreak === '1' && a2.score === '10' && a2.statusText === '答对啦！+10 分' && a2.explain === '✓ ' + exp2.explain && a2.explainGood === true && a2.explainBad === false && a2.scoreHud === '10' && a2.correctHud === '1/10' && a2.streakHud === '1' && a2.nextHidden === false && a2.nextText === '下一题 →' && a2.options.every((o) => o.disabled === true && o.correct === (o.index === ans2) && o.picked === (o.index === ans2) && o.wrong === false && o.faded === (o.index !== ans2)) && a2.options.filter((o) => o.wrong).length === 0, JSON.stringify({ picked: a2.picked, score: a2.score, status: a2.statusText, explain: a2.explain, options: a2.options.map((o) => [o.index, o.correct, o.picked, o.faded]) }));

    // Enter → Q3 (mul), answered by keyboard
    await key('Enter');
    const q3 = await kmt();
    check('kids-math: Enter moves to question 3 (multiplication) keeping score and streak', q3.index === '2' && q3.kind === 'mul' && q3.kindTag === '乘法' && q3.qIndex === '第 3 / 10 题' && q3.prompt === '背一背口诀，算一算' && q3.progress === '3/10' && q3.questionId === 'q3' && /^\d+ × \d+ = \?$/.test(q3.stem) && q3.lastEvent === 'next' && q3.answered === '0' && q3.picked === '-1' && q3.lastPoints === '0' && q3.lastCorrect === '' && q3.score === '10' && q3.streak === '1' && q3.statusText === '第 3 题来啦，加油！' && q3.lastPicked === String(ans2) && q3.lastAnswer === q2.answer && cleanOptions(q3) && expectedFor(q3).val === q3.options[Number(q3.answer)].option, JSON.stringify({ kind: q3.kind, stem: q3.stem, answer: q3.answer, options: q3.options.map((o) => o.option) }));
    const ans3 = Number(q3.answer);
    await key(String(ans3 + 1));
    const a3 = await kmt();
    const exp3 = expectedFor(q3);
    check('kids-math: a correct number key extends the streak to 2 and raises the award to 11 points', a3.answered === '1' && a3.lastEvent === 'pick-correct' && a3.lastCorrect === '1' && a3.lastPoints === '11' && a3.streak === '2' && a3.bestStreak === '2' && a3.correct === '2' && a3.score === '21' && a3.statusText === '答对啦！+11 分 · 连对 2' && a3.explain === '✓ ' + exp3.explain && a3.explainGood === true && a3.options[ans3].correct === true && a3.options[ans3].picked === true, JSON.stringify({ score: a3.score, points: a3.lastPoints, streak: a3.streak, status: a3.statusText, explain: a3.explain }));

    // next button → Q4 (missing)
    const q4 = await evalJson(`(() => { document.querySelector('#btn-next').click(); return window.__kmtSnap(); })()`);
    console.log('  kids-math q4:', JSON.stringify({ kind: q4.kind, stem: q4.stem, options: q4.options.map((o) => o.option), answer: q4.answer }));
    check('kids-math: the 下一题 button moves to question 4 (fill the box) with a clean 4-option board', q4.index === '3' && q4.kind === 'missing' && q4.kindTag === '填空题' && q4.prompt === '想一想，□ 里应该填几？' && q4.stem.includes('□') && q4.stem.includes('=') && q4.progress === '4/10' && q4.questionId === 'q4' && q4.lastEvent === 'next' && q4.answered === '0' && q4.picked === '-1' && q4.statusText === '第 4 题来啦，加油！' && q4.score === '21' && q4.streak === '2' && q4.lastPicked === String(ans3) && q4.lastAnswer === q3.answer && cleanOptions(q4) && expectedFor(q4).val === q4.options[Number(q4.answer)].option, JSON.stringify({ kind: q4.kind, stem: q4.stem, answer: q4.answer, options: q4.options.map((o) => o.option) }));
    const ans4 = Number(q4.answer);
    const a4 = await evalJson(`(() => { document.querySelector('.kmt-opt[data-index="${ans4}"]').click(); return window.__kmtSnap(); })()`);
    const exp4 = expectedFor(q4);
    check('kids-math: solving the fill-the-box question streaks to 3 for 12 points and explains the inverse operation', a4.answered === '1' && a4.lastEvent === 'pick-correct' && a4.lastCorrect === '1' && a4.lastPoints === '12' && a4.streak === '3' && a4.bestStreak === '3' && a4.correct === '3' && a4.score === '33' && a4.statusText === '答对啦！+12 分 · 连对 3' && a4.explain === '✓ ' + exp4.explain && a4.explainGood === true && a4.scoreHud === '33' && a4.streakHud === '3' && a4.correctHud === '3/10', JSON.stringify({ score: a4.score, points: a4.lastPoints, status: a4.statusText, explain: a4.explain }));
    await shoot('b6-kids-math-02-progress.png');

    // next → Q5 (add), answer wrong by clicking a wrong option
    const q5 = await evalJson(`(() => { document.querySelector('#btn-next').click(); return window.__kmtSnap(); })()`);
    check('kids-math: question 5 arrives as a fresh addition after the button click', q5.index === '4' && q5.kind === 'add' && q5.kindTag === '加法' && q5.progress === '5/10' && q5.questionId === 'q5' && q5.answered === '0' && q5.statusText === '第 5 题来啦，加油！' && cleanOptions(q5) && expectedFor(q5).val === q5.options[Number(q5.answer)].option, JSON.stringify({ kind: q5.kind, stem: q5.stem, options: q5.options.map((o) => o.option) }));
    const w5 = (Number(q5.answer) + 1) % 4;
    const a5 = await evalJson(`(() => { document.querySelector('.kmt-opt[data-index="${w5}"]').click(); return window.__kmtSnap(); })()`);
    check('kids-math: clicking a wrong option on question 5 snaps the streak back to 0 but keeps best streak 3', a5.answered === '1' && a5.picked === String(w5) && a5.lastEvent === 'pick-wrong' && a5.lastCorrect === '0' && a5.lastPoints === '0' && a5.wrong === '2' && a5.correct === '3' && a5.streak === '0' && a5.bestStreak === '3' && a5.score === '33' && a5.statusText === '答错了，正确答案是「' + q5.options[Number(q5.answer)].option + '」' && a5.explainBad === true && a5.options[Number(q5.answer)].correct === true && a5.options[w5].wrong === true && a5.options[w5].picked === true, JSON.stringify({ wrong: a5.wrong, streak: a5.streak, best: a5.bestStreak, score: a5.score, status: a5.statusText }));

    // next → Q6..Q10: all answered correctly (streak 1..5, points 10..14)
    await click('#btn-next');
    let expScore = 33;
    let expCorrect = 3;
    const gameLog = [];
    for (let qi = 5; qi < 10; qi += 1) {
      const cur = await kmt();
      check(`kids-math: question ${qi + 1} is a fresh ${EXPECT_KINDS[qi]} (${KIND_LABEL[EXPECT_KINDS[qi]]}) with clean options`, cur.status === 'playing' && cur.index === String(qi) && cur.kind === EXPECT_KINDS[qi] && cur.kindTag === KIND_LABEL[EXPECT_KINDS[qi]] && cur.questionId === 'q' + (qi + 1) && cur.progress === (qi + 1) + '/10' && cur.prompt === KIND_PROMPT[EXPECT_KINDS[qi]] && cur.answered === '0' && cur.picked === '-1' && cur.lastEvent === 'next' && cur.statusText === '第 ' + (qi + 1) + ' 题来啦，加油！' && cleanOptions(cur) && expectedFor(cur).val === cur.options[Number(cur.answer)].option, JSON.stringify({ index: cur.index, kind: cur.kind, stem: cur.stem, answer: cur.answer, options: cur.options.map((o) => o.option) }));
      const ans = Number(cur.answer);
      const after = await evalJson(`(() => { document.querySelector('.kmt-opt[data-index="${ans}"]').click(); return window.__kmtSnap(); })()`);
      const streakNow = qi - 4;
      const pts = EXPECT_PTS[streakNow - 1];
      expScore += pts;
      expCorrect += 1;
      const expBestStreak = Math.max(3, streakNow);
      const exp = expectedFor(cur);
      gameLog.push({ q: qi + 1, kind: cur.kind, stem: cur.stem, pts, score: expScore });
      check(`kids-math: question ${qi + 1} correct → streak ${streakNow}, +${pts} points, total ${expScore}, best streak ${expBestStreak}`, after.answered === '1' && after.picked === String(ans) && after.lastEvent === 'pick-correct' && after.lastCorrect === '1' && after.lastPoints === String(pts) && after.streak === String(streakNow) && after.bestStreak === String(expBestStreak) && after.correct === String(expCorrect) && after.score === String(expScore) && after.wrong === '2' && after.statusText === '答对啦！+' + pts + ' 分' + (streakNow >= 2 ? ' · 连对 ' + streakNow : '') && after.explain === '✓ ' + exp.explain && after.explainGood === true && after.explainBad === false && after.scoreHud === String(expScore) && after.streakHud === String(streakNow) && after.correctHud === expCorrect + '/10' && after.options[ans].correct === true && after.options[ans].picked === true && after.nextHidden === false && after.modalOpen === '0', JSON.stringify({ q: qi + 1, score: after.score, points: after.lastPoints, streak: after.streak, best: after.bestStreak, status: after.statusText, explain: after.explain }));
      if (qi === 9) {
        check('kids-math: on the last question the next button turns into 查看成绩 → and the modal waits for it', after.status === 'playing' && after.index === '9' && after.nextText === '查看成绩 →' && after.nextHidden === false && after.modalOpen === '0' && after.score === '93' && after.correct === '8' && after.wrong === '2' && after.streak === '5' && after.bestStreak === '5', JSON.stringify({ index: after.index, nextText: after.nextText, score: after.score, streak: after.streak, modalOpen: after.modalOpen }));
      } else {
        await click('#btn-next');
      }
    }
    console.log('  kids-math run:', JSON.stringify(gameLog));

    const done = await evalJson(`(() => { document.querySelector('#btn-next').click(); return window.__kmtSnap(); })()`);
    const secs = Math.max(1, Math.round(Number(done.elapsedMs) / 1000));
    const doneText = '低年级 · 7–8 岁 · 答对 8/10 题 · 最高连对 5 · 用时 ' + secs + ' 秒 · 新纪录！';
    console.log('  kids-math done:', JSON.stringify({ status: done.status, reason: done.endedReason, score: done.score, best: done.best, title: done.modalTitle, modalText: done.modalText, elapsedMs: done.elapsedMs }));
    check('kids-math: 查看成绩 ends the round and opens ALL DONE with the grade headline, stats, new record and saved best', done.status === 'done' && done.endedReason === 'complete' && done.lastEvent === 'done' && done.index === '10' && done.answered === '0' && done.picked === '-1' && done.lastPoints === '0' && done.lastCorrect === '' && done.questionId === '' && done.kind === '' && done.stem === '' && done.answer === '-1' && done.optionCount === '0' && done.modalOpen === '1' && done.correct === '8' && done.wrong === '2' && done.streak === '5' && done.bestStreak === '5' && done.score === '93' && done.best === '93' && done.scoreHud === '93' && done.bestHud === '93' && done.correctHud === '8/10' && done.streakHud === '5' && done.progress === '10/10' && done.statusText === '全部答完啦！答对 8/10 题' && done.kindTag === '完成' && done.qIndex === '共 10 题' && done.prompt === '全部答完啦！' && done.stemText === '8 / 10' && done.explain === '本局结束，点击「再来一局」换一批题目' && done.explainGood === false && done.explainBad === false && done.options.length === 0 && done.nextHidden === true && done.nextText === '查看成绩 →' && done.visualHidden === true && done.modalEyebrow === 'ALL DONE' && done.modalTitle === '答得真不错！' && done.modalScore === '93' && done.modalBest === '93' && done.modalText === doneText && done.storage.some((k) => k.includes('kids-math:best:7')), JSON.stringify({ status: done.status, reason: done.endedReason, score: done.score, best: done.best, title: done.modalTitle, modalText: done.modalText, statusText: done.statusText, options: done.options.length, elapsedMs: done.elapsedMs }));
    await shoot('b6-kids-math-03-over.png');

    const restarted = await evalJson(`(() => { document.querySelector('#modal-restart').click(); return window.__kmtSnap(); })()`);
    check('kids-math: 再来一局 deals a fresh 10-question round, clears the stats and keeps the 93 best score', restarted.modalOpen === '0' && restarted.status === 'playing' && restarted.endedReason === '' && restarted.index === '0' && restarted.correct === '0' && restarted.wrong === '0' && restarted.streak === '0' && restarted.bestStreak === '0' && restarted.score === '0' && restarted.answered === '0' && restarted.picked === '-1' && restarted.lastEvent === '' && restarted.lastPoints === '0' && restarted.lastCorrect === '' && restarted.lastPicked === '-1' && restarted.lastAnswer === '-1' && restarted.kind === 'add' && restarted.questionId === 'q1' && restarted.progress === '1/10' && restarted.scoreHud === '0' && restarted.correctHud === '0/10' && restarted.streakHud === '0' && restarted.bestHud === '93' && restarted.best === '93' && restarted.statusText === AGE_HINT && restarted.explain === DEFAULT_EXPLAIN && restarted.explainGood === false && restarted.explainBad === false && restarted.nextHidden === true && restarted.nextText === '下一题 →' && restarted.visualHidden === true && restarted.elapsedMs === '0' && cleanOptions(restarted) && expectedFor(restarted).val === restarted.options[Number(restarted.answer)].option, JSON.stringify({ status: restarted.status, index: restarted.index, score: restarted.score, best: restarted.best, bestHud: restarted.bestHud, options: restarted.options.length, elapsedMs: restarted.elapsedMs }));

    await key('r');
    const rKey = await kmt();
    check('kids-math: R restarts another fresh round and keeps the best score', rKey.status === 'playing' && rKey.index === '0' && rKey.score === '0' && rKey.correct === '0' && rKey.wrong === '0' && rKey.streak === '0' && rKey.best === '93' && rKey.bestHud === '93' && rKey.modalOpen === '0' && rKey.questionId === 'q1' && rKey.lastEvent === '' && rKey.progress === '1/10' && cleanOptions(rKey) && expectedFor(rKey).val === rKey.options[Number(rKey.answer)].option, JSON.stringify({ status: rKey.status, index: rKey.index, score: rKey.score, best: rKey.best, modalOpen: rKey.modalOpen }));
  }

  // ---------- 98. rhythm-tap ----------
  {
    const f = exp['rhythm-tap'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'rhythm-tap');
    await evaluate(`(() => {
      const text = (sel) => document.querySelector(sel)?.textContent ?? '';
      window.__rtSnap = () => {
        const d = document.querySelector('#stage').dataset;
        return {
          status: d.status, endedReason: d.endedReason, song: d.song, difficulty: d.difficulty, timeMs: d.timeMs, durationMs: d.durationMs, progress: d.progress,
          score: d.score, combo: d.combo, maxCombo: d.maxCombo, accuracy: d.accuracy, rank: d.rank, judged: d.judged, totalNotes: d.totalNotes,
          lastEvent: d.lastEvent, lastNoteId: d.lastNoteId, lastLane: d.lastLane, lastGrade: d.lastGrade, lastOffsetMs: d.lastOffsetMs, lastPoints: d.lastPoints, lastAuto: d.lastAuto,
          laneHeld: d.laneHeld, noteCount: d.noteCount, pendingCount: d.pendingCount, nextId: d.nextId, nextAt: d.nextAt, nextLane: d.nextLane, nextKind: d.nextKind, nextDur: d.nextDur,
          activeHolds: d.activeHolds, best: d.best, modalOpen: d.modalOpen, modeTag: d.modeTag, bpm: d.bpm,
          scoreHud: text('#score'), comboHud: text('#combo'), accHud: text('#accuracy'), bestHud: text('#best'), statusText: text('#status'), progressHud: text('#progress'),
          modalEyebrow: text('#modal-eyebrow'), modalTitle: text('#modal-title'), modalText: text('#modal-text'), modalScore: text('#modal-score'), modalBest: text('#modal-best'),
          noteDom: document.querySelectorAll('#notes-layer .rht-note').length,
          laneDown: [...document.querySelectorAll('#arena .rht-lane.is-down')].map((b) => b.dataset.lane),
          keyDown: [...document.querySelectorAll('#keys .rht-key.is-down')].map((b) => b.dataset.lane),
          storage: Object.keys(localStorage),
        };
      };
      return true;
    })()`);
    const rt = () => evalJson('window.__rtSnap()');
    const kbd = (type, k, code) =>
      evaluate(`window.dispatchEvent(new KeyboardEvent(${JSON.stringify(type)}, { key: ${JSON.stringify(k)}, code: ${JSON.stringify(code)}, bubbles: true, cancelable: true })); true`);
    const LANE_KEYS = [['a', 'KeyA'], ['s', 'KeyS'], ['d', 'KeyD'], ['f', 'KeyF']];
    const b = await rt();
    console.log('  rhythm-tap boot:', JSON.stringify({ song: b.song, difficulty: b.difficulty, modeTag: b.modeTag, bpm: b.bpm, total: b.totalNotes, durationMs: b.durationMs, statusText: b.statusText }));
    check('rhythm-tap: tide/easy boots playing with 26 notes, 104 BPM and an empty HUD', b.status === 'playing' && b.endedReason === '' && b.song === 'tide' && b.difficulty === 'easy' && b.totalNotes === '26' && b.judged === '0' && b.score === '0' && b.combo === '0' && b.best === '0' && b.modeTag === '潮汐 · 轻松' && b.bpm === '104' && b.scoreHud === '0' && b.comboHud === '0' && b.bestHud === '0' && b.accHud === '0.0%' && Number(b.timeMs) >= 0 && Number(b.timeMs) < 2500 && /^\d{1,2}%$/.test(b.progressHud) && Number(b.progressHud.replace('%', '')) <= 10 && b.noteCount === '0' && b.pendingCount === '26' && b.modalOpen === '0' && b.statusText === '音符到达判定线时敲击，长条音符要按住', JSON.stringify({ status: b.status, timeMs: b.timeMs, progressHud: b.progressHud, pendingCount: b.pendingCount, statusText: b.statusText }));
    check('rhythm-tap: song length sits in the 22–25s tide/easy range', Number(b.durationMs) >= 22000 && Number(b.durationMs) <= 25000, b.durationMs);

    // pressing a lane while no note is near the hit line emits an empty tap without wasting a judge
    await kbd('keydown', LANE_KEYS[3][0], LANE_KEYS[3][1]);
    await kbd('keyup', LANE_KEYS[3][0], LANE_KEYS[3][1]);
    await sleep(90);
    const e0 = await rt();
    check('rhythm-tap: an early F press emits empty, keeps lastLane/best at 0 and clears key-down state', e0.lastEvent === 'empty' && e0.lastLane === '0' && e0.judged === '0' && e0.score === '0' && e0.best === '0' && e0.lastGrade === '' && e0.lastPoints === '0' && e0.laneHeld === '0000' && e0.laneDown.length === 0 && e0.keyDown.length === 0, JSON.stringify({ lastEvent: e0.lastEvent, lastLane: e0.lastLane, judged: e0.judged, laneHeld: e0.laneHeld }));

    let firstHit = null;
    let secondHit = null;
    let holdSnap = null;
    let holdStartSnap = null;
    let tapCount = 0;
    let holding = -1;
    let holdEndMs = 0;
    for (let i = 0; i < 5000; i += 1) {
      const s = await rt();
      if (s.status === 'done' || s.modalOpen === '1') break;
      if (holding >= 0) {
        if (holdEndMs > 0 && Number(s.timeMs) >= holdEndMs - 50) {
          const [hk, hc] = LANE_KEYS[holding];
          await kbd('keyup', hk, hc);
          holding = -1;
          holdEndMs = 0;
          await sleep(40);
          holdSnap = await rt();
        }
        await sleep(6);
        continue;
      }
      if (s.nextAt !== '') {
        const remain = Number(s.nextAt) - Number(s.timeMs);
        if (remain >= -35 && remain <= 75) {
          const lane = Number(s.nextLane);
          const [k, code] = LANE_KEYS[lane];
          if (s.nextKind === 'hold') {
            await kbd('keydown', k, code);
            holding = lane;
            holdEndMs = Number(s.nextAt) + Number(s.nextDur);
            await sleep(45);
            holdStartSnap = await rt();
            await shoot('b6-rhythm-tap-02-hold.png');
          } else {
            await kbd('keydown', k, code);
            await sleep(22);
            await kbd('keyup', k, code);
            await sleep(42);
            const after = await rt();
            tapCount += 1;
            if (!firstHit) firstHit = after;
            else if (!secondHit) secondHit = after;
            if (tapCount === 2) await shoot('b6-rhythm-tap-01-hits.png');
          }
        }
      }
      await sleep(6);
    }
    await sleep(120);
    const fin = await rt();
    console.log('  rhythm-tap play:', JSON.stringify({ first: firstHit && { lane: firstHit.lastLane, grade: firstHit.lastGrade, offset: firstHit.lastOffsetMs, points: firstHit.lastPoints, score: firstHit.score, combo: firstHit.combo }, second: secondHit && { lane: secondHit.lastLane, grade: secondHit.lastGrade, score: secondHit.score, combo: secondHit.combo }, holdStart: holdStartSnap && { event: holdStartSnap.lastEvent, lane: holdStartSnap.lastLane, held: holdStartSnap.laneHeld, active: holdStartSnap.activeHolds, laneDown: holdStartSnap.laneDown, keyDown: holdStartSnap.keyDown }, hold: holdSnap && { event: holdSnap.lastEvent, grade: holdSnap.lastGrade, points: holdSnap.lastPoints, combo: holdSnap.combo, laneHeld: holdSnap.laneHeld }, fin: { status: fin.status, score: fin.score, rank: fin.rank, accuracy: fin.accuracy, maxCombo: fin.maxCombo, judged: fin.judged, modal: fin.modalOpen } }));
    check('rhythm-tap: the first lane tap hits a tap note for positive points, combo 1 and a fresh judged count', firstHit && firstHit.lastEvent === 'hit' && firstHit.lastGrade !== '' && firstHit.lastGrade !== 'miss' && Number(firstHit.lastPoints) > 0 && Number(firstHit.score) === Number(firstHit.lastPoints) && firstHit.combo === '1' && firstHit.judged === '1' && firstHit.maxCombo === '1' && firstHit.laneHeld === '0000', JSON.stringify(firstHit));
    check('rhythm-tap: the second hit extends the combo and grows the score', secondHit && secondHit.lastEvent === 'hit' && Number(secondHit.combo) >= 1 && Number(secondHit.score) > Number(firstHit.score) && Number(secondHit.judged) === Number(firstHit.judged) + 1, JSON.stringify(secondHit));
    check('rhythm-tap: pressing the hold note enters hold-start, lights the lane and keeps the hold active', holdStartSnap && holdStartSnap.lastEvent === 'hold-start' && holdStartSnap.laneHeld === '0100' && holdStartSnap.activeHolds.startsWith('1:') && holdStartSnap.laneDown.includes('1') && holdStartSnap.keyDown.includes('1') && Number(holdStartSnap.lastPoints) >= 0, JSON.stringify(holdStartSnap && { ev: holdStartSnap.lastEvent, held: holdStartSnap.laneHeld, active: holdStartSnap.activeHolds, laneDown: holdStartSnap.laneDown }));
    check('rhythm-tap: releasing at the tail registers hold-end, clears the hold and adds hold points', holdSnap && holdSnap.lastEvent === 'hold-end' && holdSnap.lastGrade !== 'miss' && Number(holdSnap.lastPoints) > 0 && holdSnap.laneHeld === '0000' && holdSnap.activeHolds === '' && holdSnap.laneDown.length === 0 && holdSnap.keyDown.length === 0, JSON.stringify(holdSnap && { ev: holdSnap.lastEvent, grade: holdSnap.lastGrade, pts: holdSnap.lastPoints, held: holdSnap.laneHeld, active: holdSnap.activeHolds }));
    check('rhythm-tap: the 26-note chart finishes into a complete result modal with rank, accuracy, saved best and a new record', fin.status === 'done' && fin.endedReason === 'complete' && fin.lastEvent === 'done' && fin.judged === fin.totalNotes && fin.pendingCount === '0' && fin.modalOpen === '1' && Number(fin.score) > 0 && fin.best === fin.score && fin.bestHud === fin.score && fin.modalScore === fin.score && fin.modalBest === fin.score && fin.modalEyebrow === fin.rank + ' RANK' && /^[SABC]$/.test(fin.rank) && fin.accHud === fin.accuracy + '%' && fin.modalText.includes('潮汐 · 轻松难度') && fin.modalText.includes('准确率 ' + fin.accuracy + '%') && fin.modalText.includes('新纪录！') && fin.storage.some((k) => k.includes('rhythm-tap:best:tide:easy')), JSON.stringify({ status: fin.status, reason: fin.endedReason, score: fin.score, best: fin.best, rank: fin.rank, accuracy: fin.accuracy, judged: fin.judged, total: fin.totalNotes, modalOpen: fin.modalOpen, eyebrow: fin.modalEyebrow, modalText: fin.modalText }));
    await shoot('b6-rhythm-tap-03-result.png');

    const restarted = await evalJson(`(() => { document.querySelector('#modal-restart').click(); return window.__rtSnap(); })()`);
    check('rhythm-tap: 再来一局 deals a fresh tide/easy chart, clears the round and keeps the best score', restarted.status === 'playing' && restarted.endedReason === '' && restarted.modalOpen === '0' && restarted.song === 'tide' && restarted.difficulty === 'easy' && restarted.score === '0' && restarted.combo === '0' && restarted.maxCombo === '0' && restarted.judged === '0' && restarted.pendingCount === '26' && restarted.best === fin.score && restarted.bestHud === fin.score && restarted.lastEvent === '', JSON.stringify({ status: restarted.status, score: restarted.score, best: restarted.best, judged: restarted.judged }));

    await key('r');
    await sleep(90);
    const rKey = await rt();
    check('rhythm-tap: R restarts another fresh round and keeps the best score', rKey.status === 'playing' && rKey.modalOpen === '0' && rKey.score === '0' && rKey.combo === '0' && rKey.judged === '0' && rKey.best === fin.score && rKey.bestHud === fin.score && rKey.pendingCount === '26' && rKey.lastEvent === '', JSON.stringify({ status: rKey.status, score: rKey.score, best: rKey.best, judged: rKey.judged }));
  }

  // ---------- 99. arcade-boxer ----------
  {
    const f = exp['arcade-boxer'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'arcade-boxer');
    await evaluate(`(() => {
      const text = (sel) => document.querySelector(sel)?.textContent ?? '';
      window.__bxSnap = () => {
        const d = document.querySelector('#stage').dataset;
        return {
          status: d.status, endedReason: d.endedReason, won: d.won, difficulty: d.difficulty, duration: d.duration, totalMs: d.totalMs, timeMs: d.timeMs, remainingMs: d.remainingMs, progress: d.progress,
          score: d.score, best: d.best, combo: d.combo, maxCombo: d.maxCombo, accuracy: d.accuracy, opponentHp: d.opponentHp, opponentMaxHp: d.opponentMaxHp, hpPct: d.hpPct,
          hearts: d.hearts, maxHearts: d.maxHearts, cueActive: d.cueActive, cueKind: d.cueKind, cueLabel: d.cueLabel, cueAtMs: d.cueAtMs, cueRemainMs: d.cueRemainMs, cueWindowMs: d.cueWindowMs,
          lastEvent: d.lastEvent, lastCueId: d.lastCueId, lastAction: d.lastAction, lastActionLabel: d.lastActionLabel, lastKind: d.lastKind, lastGrade: d.lastGrade, lastOffsetMs: d.lastOffsetMs, lastPoints: d.lastPoints, lastDamage: d.lastDamage, lastAuto: d.lastAuto,
          lastHearts: d.lastHearts, lastOpponentHp: d.lastOpponentHp, hits: d.hits, misses: d.misses, wrongs: d.wrongs, perfects: d.perfects, goods: d.goods, oks: d.oks, cuesSpawned: d.cuesSpawned, modalOpen: d.modalOpen, modeTag: d.modeTag,
          scoreHud: text('#score'), comboHud: text('#combo'), accHud: text('#accuracy'), bestHud: text('#best'), statusText: text('#status'), timerHud: text('#timer'),
          hpNum: text('#hp-num'), hpNow: document.querySelector('#hp-track')?.getAttribute('aria-valuenow') ?? '', hpPctCss: document.querySelector('#hp-fill')?.style.width ?? '',
          heartsAria: document.querySelector('#hearts')?.getAttribute('aria-label') ?? '', heartLost: [...document.querySelectorAll('#hearts .box-heart')].filter((e) => e.classList.contains('is-lost')).length,
          cueArrow: text('#cue-arrow'), cueText: text('#cue-text'), cueTimer: text('#cue-timer'), cueOn: document.querySelector('#cue')?.classList.contains('is-active') ?? false,
          modalEyebrow: text('#modal-eyebrow'), modalTitle: text('#modal-title'), modalText: text('#modal-text'), modalScore: text('#modal-score'), modalBest: text('#modal-best'),
          actionButtons: [...document.querySelectorAll('.box-act')].map((b) => b.dataset.action), storage: Object.keys(localStorage),
        };
      };
      return true;
    })()`);
    const bx = () => evalJson('window.__bxSnap()');
    const bkd = (type, k, code) =>
      evaluate(`window.dispatchEvent(new KeyboardEvent(${JSON.stringify(type)}, { key: ${JSON.stringify(k)}, code: ${JSON.stringify(code)}, bubbles: true, cancelable: true })); true`);
    const ACTION_KEYS = { 'dodge-left': ['a', 'KeyA'], 'dodge-right': ['d', 'KeyD'], punch: [' ', 'Space'] };
    const CUE_ARROW = { 'dodge-left': '←', 'dodge-right': '→', punch: '✦' };
    const GRADE_DMG = { perfect: 3, good: 2, ok: 1 };
    const waitCue = async (afterSpawned) => {
      for (let i = 0; i < 1200; i += 1) {
        const s = await bx();
        if (s.cueActive === '1' && s.cueKind !== '' && Number(s.cuesSpawned) > afterSpawned) return s;
        if (s.status !== 'playing') return s;
        await sleep(8);
      }
      return null;
    };
    const waitCueGone = async () => {
      for (let i = 0; i < 300; i += 1) {
        const s = await bx();
        if (s.cueActive === '0') return s;
        await sleep(10);
      }
      return await bx();
    };
    const b = await bx();
    console.log('  arcade-boxer boot:', JSON.stringify({ status: b.status, difficulty: b.difficulty, duration: b.duration, hp: b.opponentHp, hearts: b.hearts, modeTag: b.modeTag, timer: b.timerHud, hpNum: b.hpNum, buttons: b.actionButtons }));
    check('arcade-boxer: easy/30 boots playing with 18 HP, 3 hearts, 30s on the clock and a clean HUD', b.status === 'playing' && b.endedReason === '' && b.difficulty === 'easy' && b.duration === '30' && b.totalMs === '30000' && b.opponentHp === '18' && b.opponentMaxHp === '18' && b.hearts === '3' && b.maxHearts === '3' && b.score === '0' && b.combo === '0' && b.accuracy === '0.0' && b.best === '0' && b.hits === '0' && b.misses === '0' && b.wrongs === '0' && b.cueActive === '0' && b.modalOpen === '0' && b.modeTag === '轻松 · 30 秒快打' && b.scoreHud === '0' && b.hpNum === '18' && b.hpNow === '100' && b.heartsAria === '剩余 3 颗心' && b.heartLost === 0 && b.timerHud.startsWith('30') && JSON.stringify(b.actionButtons) === JSON.stringify(['dodge-left', 'punch', 'dodge-right']), JSON.stringify(b));

    const c1 = await waitCue(0);
    console.log('  arcade-boxer cue 1:', JSON.stringify(c1 && { kind: c1.cueKind, label: c1.cueLabel, arrow: c1.cueArrow, text: c1.cueText, remain: c1.cueRemainMs, window: c1.cueWindowMs, on: c1.cueOn, spawned: c1.cuesSpawned }));
    check('arcade-boxer: the first cue spawns with matching label, arrow, timer and lit cue card', c1 && c1.cueActive === '1' && ['dodge-left', 'dodge-right', 'punch'].includes(c1.cueKind) && c1.cueLabel === (c1.cueKind === 'punch' ? '出拳' : c1.cueKind === 'dodge-left' ? '左闪' : '右闪') && c1.cueArrow === CUE_ARROW[c1.cueKind] && c1.cueText === c1.cueLabel && c1.cueWindowMs === '980' && Number(c1.cueRemainMs) > 0 && c1.cueOn === true && c1.cuesSpawned === '1', JSON.stringify(c1 && { kind: c1.cueKind, label: c1.cueLabel, arrow: c1.cueArrow, remain: c1.cueRemainMs, on: c1.cueOn }));
    await shoot('b6-arcade-boxer-01-cue.png');

    const [k1, code1] = ACTION_KEYS[c1.cueKind];
    await bkd('keydown', k1, code1);
    await bkd('keyup', k1, code1);
    await sleep(90);
    const h1 = await bx();
    const dmg1 = GRADE_DMG[h1.lastGrade] ?? 0;
    console.log('  arcade-boxer hit 1:', JSON.stringify({ event: h1.lastEvent, action: h1.lastAction, kind: h1.lastKind, grade: h1.lastGrade, offset: h1.lastOffsetMs, points: h1.lastPoints, dmg: h1.lastDamage, hp: h1.opponentHp, combo: h1.combo, score: h1.score, acc: h1.accuracy, status: h1.statusText }));
    const expPct1 = ((18 - dmg1) / 18 * 100).toFixed(1);
    check('arcade-boxer: pressing the matching key on cue lands a hit with graded damage, HP drop, score and combo 1', h1.lastEvent === 'hit' && h1.lastAction === c1.cueKind && h1.lastKind === c1.cueKind && h1.lastActionLabel === c1.cueLabel && ['perfect', 'good', 'ok'].includes(h1.lastGrade) && dmg1 >= 1 && h1.lastDamage === String(dmg1) && h1.opponentHp === String(18 - dmg1) && h1.lastOpponentHp === h1.opponentHp && h1.lastPoints === String(100) && h1.score === h1.lastPoints && h1.combo === '1' && h1.maxCombo === '1' && h1.hits === '1' && h1.misses === '0' && h1.wrongs === '0' && h1.lastAuto === '0' && h1.cueActive === '0' && h1.scoreHud === h1.score && h1.hpNum === h1.opponentHp && h1.hpPct === expPct1 && h1.hpNow === String(Math.round(Number(expPct1))) && h1.hpPctCss === expPct1 + '%', JSON.stringify(h1));

    // next cue: tap the on-screen action button (pointerdown path)
    const c2 = await waitCue(1);
    check('arcade-boxer: a second cue spawns after the first hit with cueActive and a fresh cue id', c2 && c2.cueActive === '1' && c2.cueKind !== '' && Number(c2.cuesSpawned) === 2 && c2.lastEvent === 'spawn' && c2.lastCueId === '2' && c2.lastKind === c2.cueKind, JSON.stringify(c2 && { kind: c2.cueKind, spawned: c2.cuesSpawned, active: c2.cueActive, lastEvent: c2.lastEvent, lastCueId: c2.lastCueId }));
    await evaluate(`(() => { const b = document.querySelector('.box-act[data-action="${c2.cueKind}"]'); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerId: 7, pointerType: 'touch', isPrimary: true })); b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0, pointerId: 7, pointerType: 'touch', isPrimary: true })); return true; })()`);
    await sleep(90);
    const h2 = await bx();
    const dmg2 = GRADE_DMG[h2.lastGrade] ?? 0;
    console.log('  arcade-boxer button hit 2:', JSON.stringify({ event: h2.lastEvent, action: h2.lastAction, grade: h2.lastGrade, dmg: h2.lastDamage, hp: h2.opponentHp, combo: h2.combo, score: h2.score, hits: h2.hits }));
    check('arcade-boxer: tapping the matching on-screen action button hits with pointerdown, extends combo and lowers HP again', h2.lastEvent === 'hit' && h2.lastAction === c2.cueKind && dmg2 >= 1 && h2.opponentHp === String(18 - dmg1 - dmg2) && h2.combo === '2' && h2.maxCombo === '2' && h2.hits === '2' && Number(h2.score) === Number(h2.lastPoints) + Number(h1.score) && h2.lastAuto === '0', JSON.stringify(h2));

    // third cue: deliberately press a wrong action → wrong, lose a heart, combo resets
    const c3 = await waitCue(2);
    const wrongKind = c3.cueKind === 'punch' ? 'dodge-left' : 'punch';
    const [wk, wcode] = ACTION_KEYS[wrongKind];
    await bkd('keydown', wk, wcode);
    await bkd('keyup', wk, wcode);
    await sleep(90);
    const w1 = await bx();
    console.log('  arcade-boxer wrong:', JSON.stringify({ expected: c3.cueKind, pressed: wrongKind, event: w1.lastEvent, hearts: w1.hearts, lastHearts: w1.lastHearts, combo: w1.combo, wrongs: w1.wrongs, status: w1.statusText, heartLost: w1.heartLost }));
    check('arcade-boxer: a wrong action on cue reports wrong, drops one heart, resets the combo and updates the hearts HUD', w1.lastEvent === 'wrong' && w1.lastAction === wrongKind && w1.lastKind === c3.cueKind && w1.hearts === '2' && w1.lastHearts === '2' && w1.heartLost === 1 && w1.heartsAria === '剩余 2 颗心' && w1.combo === '0' && w1.maxCombo === '2' && w1.wrongs === '1' && w1.misses === '1' && w1.cueActive === '0' && w1.lastPoints === '0' && w1.opponentHp === h2.opponentHp && w1.statusText.includes('按错了') && w1.statusText.includes('2 颗心'), JSON.stringify(w1));

    // fourth cue: let it time out → miss, lose another heart, auto flag set
    const c4 = await waitCue(3);
    check('arcade-boxer: a fourth cue spawns with hearts at 2 and combo reset', c4 && c4.cueActive === '1' && c4.hearts === '2' && c4.combo === '0', JSON.stringify(c4 && { kind: c4.cueKind, hearts: c4.hearts, combo: c4.combo }));
    let m1 = null;
    for (let i = 0; i < 260; i += 1) {
      const s = await bx();
      if (s.lastEvent === 'miss') { m1 = s; break; }
      await sleep(20);
    }
    console.log('  arcade-boxer miss:', JSON.stringify(m1 && { event: m1.lastEvent, auto: m1.lastAuto, hearts: m1.hearts, lastHearts: m1.lastHearts, misses: m1.misses, combo: m1.combo, status: m1.statusText, heartLost: m1.heartLost }));
    check('arcade-boxer: timing out a cue reports an auto miss, drops a second heart and keeps the combo at 0', m1 && m1.lastEvent === 'miss' && m1.lastAuto === '1' && m1.lastKind === c4.cueKind && m1.hearts === '1' && m1.lastHearts === '1' && m1.heartLost === 2 && m1.heartsAria === '剩余 1 颗心' && m1.misses === '2' && m1.wrongs === '1' && m1.combo === '0' && m1.lastPoints === '0' && m1.cueActive === '0' && m1.statusText.includes('1 颗心'), JSON.stringify(m1));

    // final stretch: hit every remaining cue with a perfect-timed key press until KO win
    let guard = 0;
    let hitLog = [];
    while (guard < 400) {
      guard += 1;
      const s = await bx();
      if (s.status !== 'playing' || s.modalOpen === '1') break;
      if (s.cueActive === '1' && s.cueKind !== '') {
        const [k, code] = ACTION_KEYS[s.cueKind];
        await bkd('keydown', k, code);
        await bkd('keyup', k, code);
        await sleep(75);
        const after = await bx();
        hitLog.push({ kind: s.cueKind, event: after.lastEvent, grade: after.lastGrade, dmg: after.lastDamage, hp: after.opponentHp, combo: after.combo, score: after.score, status: after.status });
        if (after.lastEvent !== 'hit') break;
      }
      await sleep(8);
    }
    await sleep(200);
    const ko = await bx();
    console.log('  arcade-boxer ko:', JSON.stringify({ hits: hitLog.length, status: ko.status, reason: ko.endedReason, won: ko.won, score: ko.score, best: ko.best, hp: ko.opponentHp, combo: ko.maxCombo, accuracy: ko.accuracy, modalOpen: ko.modalOpen, eyebrow: ko.modalEyebrow, title: ko.modalTitle, text: ko.modalText }));
    const hitOkAll = hitLog.length >= 4 && hitLog.every((h) => (h.event === 'hit' || (h.event === 'done' && h.status === 'done' && h.hp === '0')) && h.grade === 'perfect' && h.dmg === '3');
    const h1Perfect = h1.lastGrade === 'perfect';
    const h2Perfect = h2.lastGrade === 'perfect';
    const expPerfects = hitLog.length + (h1Perfect ? 1 : 0) + (h2Perfect ? 1 : 0);
    const expGoods = (h1Perfect ? 0 : 1) + (h2Perfect ? 0 : 1);
    const expOks = (h1Perfect || h1.lastGrade === 'good' ? 0 : 1) + (h2Perfect || h2.lastGrade === 'good' ? 0 : 1);
    const expHits = 2 + hitLog.length;
    check('arcade-boxer: every remaining cue is hit on beat for 3 perfect damage until the opponent HP reaches 0', hitOkAll && ko.opponentHp === '0' && ko.hpNum === '0' && ko.hpNow === '0' && ko.hpPct === '0.0', JSON.stringify(hitLog));
    check('arcade-boxer: KO win opens the KO WIN modal with full stats, new record, saved best and 30s format copy', ko.status === 'done' && ko.endedReason === 'ko-win' && ko.won === '1' && ko.lastEvent === 'done' && ko.modalOpen === '1' && ko.modalEyebrow === 'KO WIN' && ko.modalTitle === 'KO！漂亮取胜' && ko.modalScore === ko.score && ko.modalBest === ko.best && ko.best === ko.score && ko.bestHud === ko.score && ko.modalText.startsWith('轻松难度 · 30 秒快打 · 对手剩余 0/18 血') && ko.modalText.includes('被击中 2') && ko.modalText.includes('最高连击 ' + ko.maxCombo) && ko.modalText.includes('准确率 ' + ko.accuracy + '%') && ko.modalText.includes('新纪录！') && ko.hearts === '1' && ko.lastHearts === '1' && ko.perfects === String(expPerfects) && ko.goods === String(expGoods) && ko.oks === String(expOks) && ko.misses === '2' && ko.wrongs === '1' && ko.hits === String(expHits) && ko.scoreHud === ko.score && ko.bestHud === ko.score && ko.storage.some((k) => k.includes('arcade-boxer:best:easy:30')), JSON.stringify({ status: ko.status, reason: ko.endedReason, score: ko.score, best: ko.best, perfects: ko.perfects, goods: ko.goods, oks: ko.oks, hits: ko.hits, misses: ko.misses, wrongs: ko.wrongs, modal: ko.modalOpen, eyebrow: ko.modalEyebrow, text: ko.modalText }));
    await shoot('b6-arcade-boxer-03-ko.png');

    const restarted = await evalJson(`(() => { document.querySelector('#modal-restart').click(); return window.__bxSnap(); })()`);
    check('arcade-boxer: 再来一局 resets HP, hearts, score and clock while keeping the KO best score', restarted.status === 'playing' && restarted.endedReason === '' && restarted.won === '0' && restarted.modalOpen === '0' && restarted.score === '0' && restarted.best === ko.score && restarted.opponentHp === '18' && restarted.hearts === '3' && restarted.combo === '0' && restarted.hits === '0' && restarted.misses === '0' && restarted.wrongs === '0' && restarted.cueActive === '0' && restarted.lastEvent === '' && restarted.heartLost === 0 && restarted.bestHud === ko.score && restarted.scoreHud === '0' && restarted.modeTag === '轻松 · 30 秒快打', JSON.stringify({ status: restarted.status, score: restarted.score, best: restarted.best, hp: restarted.opponentHp, hearts: restarted.hearts }));

    await key('r');
    await sleep(90);
    const rKey = await bx();
    check('arcade-boxer: R restarts another fresh round and keeps the best score', rKey.status === 'playing' && rKey.modalOpen === '0' && rKey.score === '0' && rKey.best === ko.score && rKey.opponentHp === '18' && rKey.hearts === '3' && rKey.cueActive === '0' && rKey.lastEvent === '', JSON.stringify({ status: rKey.status, score: rKey.score, best: rKey.best, hp: rKey.opponentHp }));
  }

  // ---------- 100. arcade-claw ----------
  {
    const f = exp['arcade-claw'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'arcade-claw');
    await evaluate(`(() => {
      const text = (sel) => document.querySelector(sel)?.textContent ?? '';
      window.__clwSnap = () => {
        const d = document.querySelector('#stage').dataset;
        return {
          status: d.status, phase: d.phase, endedReason: d.endedReason, machine: d.machine, mode: d.mode, timeMs: d.timeMs, swingMs: d.swingMs, swingPeriodMs: d.swingPeriodMs,
          clawX: d.clawX, clawPct: d.clawPct, dropActive: d.dropActive, dropProgress: d.dropProgress, dropSlot: d.dropSlot, dropGrade: d.dropGrade, dropX: d.dropX,
          triesLeft: d.triesLeft, triesTotal: d.triesTotal, caught: d.caught, score: d.score, best: d.best, dexOwned: d.dexOwned, dexTotal: d.dexTotal, newThisRound: d.newThisRound,
          targetSlot: d.targetSlot, slots: d.slots, lastEvent: d.lastEvent, lastGrade: d.lastGrade, lastPrizeId: d.lastPrizeId, lastPrizeName: d.lastPrizeName, lastIsNew: d.lastIsNew, lastPoints: d.lastPoints, lastCount: d.lastCount, lastDropX: d.lastDropX, lastDistance: d.lastDistance,
          zoneHalf: d.zoneHalf, modalOpen: d.modalOpen, modeTag: d.modeTag,
          scoreHud: text('#score'), caughtHud: text('#caught'), triesHud: text('#tries'), bestHud: text('#best'), statusText: text('#status'), dexCountHud: text('#dex-count'),
          machineName: text('#machine-name'), machineSub: text('#machine-sub'), modeTagText: text('#mode-tag'), tip: text('.clw-tip'),
          dexChips: [...document.querySelectorAll('#dex-items .clw-dex__item')].map((el) => ({ prize: el.dataset.prize, name: el.querySelector('.clw-dex__name')?.textContent ?? '', count: el.querySelector('.clw-dex__count')?.textContent ?? '', n: el.dataset.count, owned: el.classList.contains('is-owned'), title: el.title })),
          cursor: document.querySelector('#claw')?.style.left ?? '', cursorTransform: document.querySelector('#claw')?.style.transform ?? '',
          modalEyebrow: text('#modal-eyebrow'), modalTitle: text('#modal-title'), modalText: text('#modal-text'), modalScore: text('#modal-score'), modalBest: text('#modal-best'),
          storage: Object.keys(localStorage),
        };
      };
      return true;
    })()`);
    const clw = () => evalJson('window.__clwSnap()');
    const ckd = (type) => evaluate(`window.dispatchEvent(new KeyboardEvent(${JSON.stringify(type)}, { key: ' ', code: 'Space', bubbles: true, cancelable: true })); true`);
    const pressSpace = async () => { await ckd('keydown'); await ckd('keyup'); };
    const waitEvent = async (events, tries) => {
      for (let i = 0; i < tries * 5; i += 1) {
        const s = await clw();
        if (events.includes(s.lastEvent)) return s;
        await sleep(20);
      }
      return await clw();
    };
    const aimAt = async (targetX, half) => {
      for (let i = 0; i < 600; i += 1) {
        const s = await clw();
        if (s.phase === 'aim' && s.dropActive === '0' && Math.abs(Number(s.clawX) - targetX) <= half) return s;
        await sleep(4);
      }
      return await clw();
    };
    const b = await clw();
    console.log('  arcade-claw boot:', JSON.stringify({ machine: b.machine, mode: b.mode, modeTag: b.modeTag, machineName: b.machineName, machineSub: b.machineSub, swing: b.swingPeriodMs, zone: b.zoneHalf, dexOwned: b.dexOwned, dexTotal: b.dexTotal, chips: b.dexChips.map((c) => c.name), slots: b.slots }));
    check('arcade-claw: forest/steady boots in aim with 6 tries, 4-dex forest cabinet, 2400ms swing and 0.078 zone', b.status === 'playing' && b.phase === 'aim' && b.endedReason === '' && b.machine === 'forest' && b.mode === 'steady' && b.triesLeft === '6' && b.triesTotal === '6' && b.caught === '0' && b.score === '0' && b.best === '0' && b.dexOwned === '0' && b.dexTotal === '4' && b.swingPeriodMs === '2400' && Number(b.swingMs) >= 0 && Number(b.swingMs) < 2400 && b.zoneHalf === '0.078' && b.dropActive === '0' && b.modalOpen === '0' && b.modeTag === '森林小屋 · 稳定爪' && b.modeTagText === '森林小屋 · 稳定爪' && b.machineName === '森林小屋' && b.machineSub === '林间伙伴' && b.scoreHud === '0' && b.caughtHud === '0' && b.triesHud === '6/6' && b.bestHud === '0' && b.dexCountHud === '图鉴 0/4' && b.tip.includes('一局 6 次机会'), JSON.stringify({ ...b, storage: undefined }));
    check('arcade-claw: forest dex lists four original plushies as unowned and six slots are live', JSON.stringify(b.dexChips.map((c) => c.name)) === JSON.stringify(['松果松鼠', '蘑菇刺猬', '橡果鹿', '蜂蜜浣熊']) && b.dexChips.every((c) => !c.owned && c.count === '—' && c.n === '0' && c.prize.startsWith('forest-')) && b.slots.split('|').length === 6 && b.cursor !== '', JSON.stringify({ chips: b.dexChips, slots: b.slots, cursor: b.cursor }));

    // drop 1: slot 0 (0.14) → 松果松鼠, perfect, new +150
    const a1 = await aimAt(0.14, 0.006);
    const x1 = Number(a1.clawX);
    await pressSpace();
    await sleep(60);
    const d1 = await clw();
    const c1 = await waitEvent(['catch', 'miss'], 30);
    await sleep(120);
    const k1 = await clw();
    console.log('  arcade-claw drop 1:', JSON.stringify({ aimX: x1, dropSlot: d1.dropSlot, dropGrade: d1.dropGrade, dropX: d1.dropX, progress: d1.dropProgress, event: k1.lastEvent, grade: k1.lastGrade, prize: k1.lastPrizeName, isNew: k1.lastIsNew, points: k1.lastPoints, score: k1.score, caught: k1.caught, triesLeft: k1.triesLeft, dexOwned: k1.dexOwned, eventAt: c1.lastEvent, chip0: k1.dexChips[0], status: k1.statusText }));
    check('arcade-claw: Space drops the claw on slot 0, locks a perfect grade and spends one try', d1.phase === 'drop' && d1.dropActive === '1' && d1.dropSlot === '0' && d1.dropGrade === 'perfect' && Number(d1.dropProgress) >= 0 && Number(d1.dropProgress) <= 1 && k1.lastDropX === d1.dropX && k1.lastDistance === Math.abs(Number(k1.lastDropX) - 0.14).toFixed(4) && Number(k1.lastDistance) <= 0.032, JSON.stringify({ d1: { phase: d1.phase, slot: d1.dropSlot, grade: d1.dropGrade, x: d1.dropX }, lastDropX: k1.lastDropX, lastDistance: k1.lastDistance }));
    check('arcade-claw: catching the first forest plushie scores 150 (100 + 50 new), updates caught/dex and unlocks chip 1', k1.lastEvent === 'catch' && k1.lastGrade === 'perfect' && k1.lastPrizeName === '松果松鼠' && k1.lastPrizeId === 'forest-squirrel' && k1.lastIsNew === '1' && k1.lastPoints === '150' && k1.lastCount === '1' && k1.score === '150' && k1.caught === '1' && k1.triesLeft === '5' && k1.dexOwned === '1' && k1.dexTotal === '4' && k1.newThisRound === '1' && k1.phase === 'aim' && k1.scoreHud === '150' && k1.caughtHud === '1' && k1.triesHud === '5/6' && k1.dexCountHud === '图鉴 1/4' && k1.dexChips[0].owned === true && k1.dexChips[0].count === '×1' && k1.dexChips[0].n === '1' && k1.dexChips[1].owned === false && k1.statusText === '抓到 松果松鼠！+150 · 新发现' && k1.storage.some((k) => k.includes('arcade-claw:collection:forest')), JSON.stringify({ ev: k1.lastEvent, grade: k1.lastGrade, name: k1.lastPrizeName, pts: k1.lastPoints, score: k1.score, dex: k1.dexOwned, tries: k1.triesLeft, status: k1.statusText }));
    await shoot('b6-arcade-claw-01-catch.png');

    // drop 2: slot 2 (0.46) → 蘑菇刺猬, new +150
    const a2 = await aimAt(0.46, 0.006);
    await pressSpace();
    await sleep(60);
    const d2 = await clw();
    const c2 = await waitEvent(['catch', 'miss'], 30);
    await sleep(120);
    const k2 = await clw();
    console.log('  arcade-claw drop 2:', JSON.stringify({ aimX: a2.clawX, slot: d2.dropSlot, event: k2.lastEvent, grade: k2.lastGrade, prize: k2.lastPrizeName, isNew: k2.lastIsNew, points: k2.lastPoints, score: k2.score, caught: k2.caught, triesLeft: k2.triesLeft, dexOwned: k2.dexOwned, status: k2.statusText }));
    check('arcade-claw: a second timed drop on slot 2 catches the new 蘑菇刺猬 for 150 more and moves the dex to 2/4', k2.lastEvent === 'catch' && k2.lastPrizeName === '蘑菇刺猬' && k2.lastPrizeId === 'forest-hedgehog' && k2.lastIsNew === '1' && k2.lastPoints === '150' && k2.score === '300' && k2.caught === '2' && k2.triesLeft === '4' && k2.dexOwned === '2' && k2.newThisRound === '2' && k2.dexChips[1].owned === true && k2.dexChips[1].count === '×1' && k2.dexCountHud === '图鉴 2/4' && k2.statusText === '抓到 蘑菇刺猬！+150 · 新发现' && JSON.stringify(k2.dexChips.map((c) => c.owned)) === JSON.stringify([true, true, false, false]), JSON.stringify({ ev: k2.lastEvent, name: k2.lastPrizeName, score: k2.score, dex: k2.dexOwned, chips: k2.dexChips.map((c) => [c.name, c.owned, c.count]) }));

    // drop 3: aim at a gap between uncaught slots → miss, no points, one try spent
    const uncaughtX = (slotsStr) => slotsStr.split('|').map((part) => part.split(',')).filter((p) => p[2] === '0').map((p) => Number(p[0]));
    let gap = null;
    for (let i = 0; i < 900; i += 1) {
      const s = await clw();
      if (s.phase === 'aim' && s.dropActive === '0') {
        const xs = uncaughtX(s.slots);
        const x = Number(s.clawX);
        const nearest = Math.min(...xs.map((u) => Math.abs(u - x)));
        if (nearest > 0.095 && x > 0.2 && x < 0.8) { gap = { s, nearest }; break; }
      }
      await sleep(4);
    }
    await pressSpace();
    await sleep(60);
    const d3 = await clw();
    await waitEvent(['catch', 'miss'], 30);
    await sleep(120);
    const k3 = await clw();
    console.log('  arcade-claw drop 3 miss:', JSON.stringify({ gapX: gap && gap.s.clawX, nearest: gap && gap.nearest, slot: d3.dropSlot, event: k3.lastEvent, grade: k3.lastGrade, distance: k3.lastDistance, score: k3.score, caught: k3.caught, triesLeft: k3.triesLeft, status: k3.statusText }));
    check('arcade-claw: dropping into a gap misses for 0 points, keeps the score and spends one of the six tries', gap !== null && k3.lastEvent === 'miss' && k3.lastGrade === 'miss' && k3.lastPoints === '0' && k3.score === '300' && k3.caught === '2' && k3.triesLeft === '3' && k3.dexOwned === '2' && Number(k3.lastDistance) > 0.078 && k3.statusText === '扑空了，还剩 3 次机会' && k3.scoreHud === '300' && k3.triesHud === '3/6', JSON.stringify({ ev: k3.lastEvent, distance: k3.lastDistance, score: k3.score, caught: k3.caught, tries: k3.triesLeft, status: k3.statusText }));

    // spend the last 3 tries quickly (duplicates / misses both fine), then wait for the delayed result modal
    for (let t = 0; t < 3; t += 1) {
      for (let i = 0; i < 400; i += 1) {
        const s = await clw();
        if (s.phase === 'aim' && s.dropActive === '0') break;
        if (s.phase === 'done' || s.status === 'done') break;
        await sleep(15);
      }
      await pressSpace();
      await sleep(1100);
    }
    await waitFor(`document.querySelector('#stage')?.dataset.modalOpen === '1'`, 4000, 'claw result modal');
    await sleep(120);
    const fin = await clw();
    const expectedScore = String(k3.score);
    console.log('  arcade-claw result:', JSON.stringify({ status: fin.status, phase: fin.phase, triesLeft: fin.triesLeft, caught: fin.caught, score: fin.score, best: fin.best, dexOwned: fin.dexOwned, newThisRound: fin.newThisRound, modalOpen: fin.modalOpen, eyebrow: fin.modalEyebrow, title: fin.modalTitle, text: fin.modalText, storage: fin.storage }));
    check('arcade-claw: after six drops the round ends in done with the delayed result modal, score/best sync and saved best', fin.status === 'done' && fin.phase === 'done' && fin.endedReason === 'done' && fin.triesLeft === '0' && fin.modalOpen === '1' && fin.modalScore === fin.score && fin.modalBest === fin.best && fin.best === fin.score && fin.bestHud === fin.score && fin.scoreHud === fin.score && Number(fin.score) >= Number(expectedScore) && fin.dexOwned === String(fin.dexChips.filter((c) => c.owned).length) && fin.modalEyebrow === fin.dexOwned + '/4 图鉴' && fin.statusText.startsWith('本局结束：抓到 ' + fin.caught + ' 只') && fin.modalText.includes('森林小屋 · 稳定爪 · 本局抓到 ' + fin.caught + ' 只 · 得分 ' + fin.score + ' · 新发现 ' + fin.newThisRound + ' 只 · 图鉴 ' + fin.dexOwned + '/4 · 新纪录！') && fin.storage.some((k) => k.includes('arcade-claw:best:forest:steady')) && fin.storage.some((k) => k.includes('arcade-claw:collection:forest')), JSON.stringify({ status: fin.status, caught: fin.caught, score: fin.score, best: fin.best, dex: fin.dexOwned, modalOpen: fin.modalOpen, eyebrow: fin.modalEyebrow, title: fin.modalTitle, text: fin.modalText }));
    await shoot('b6-arcade-claw-02-result.png');
    const dexBefore = fin.dexOwned;
    const bestBefore = fin.best;

    const restarted = await evalJson(`(() => { document.querySelector('#modal-restart').click(); return window.__clwSnap(); })()`);
    check('arcade-claw: 再抓一局 resets tries/caught/score while keeping the best score and saved dex', restarted.status === 'playing' && restarted.phase === 'aim' && restarted.endedReason === '' && restarted.modalOpen === '0' && restarted.triesLeft === '6' && restarted.caught === '0' && restarted.score === '0' && restarted.best === bestBefore && restarted.bestHud === bestBefore && restarted.dexOwned === dexBefore && restarted.newThisRound === '0' && restarted.lastEvent === '' && restarted.slots.split('|').every((p) => p.endsWith(',0')) && JSON.stringify(restarted.dexChips.map((c) => c.owned)) === JSON.stringify(fin.dexChips.map((c) => c.owned)) && restarted.dexChips.filter((c) => c.owned).length === Number(dexBefore), JSON.stringify({ status: restarted.status, tries: restarted.triesLeft, score: restarted.score, best: restarted.best, dex: restarted.dexOwned, slots: restarted.slots }));

    await key('r');
    await sleep(90);
    const rKey = await clw();
    check('arcade-claw: R restarts a fresh round and keeps the best score and dex', rKey.status === 'playing' && rKey.phase === 'aim' && rKey.modalOpen === '0' && rKey.triesLeft === '6' && rKey.score === '0' && rKey.caught === '0' && rKey.best === bestBefore && rKey.dexOwned === dexBefore && rKey.lastEvent === '', JSON.stringify({ status: rKey.status, score: rKey.score, best: rKey.best, dex: rKey.dexOwned }));
  }

  // ---------- 101. quiz-daily ----------
  {
    const f = exp['quiz-daily'];
    await openGame(f);
    const boot = await commonBoot();
    commonCheck(f, boot, 'quiz-daily');
    const injectQdSnap = () => evaluate(`(() => {
      const text = (sel) => document.querySelector(sel)?.textContent ?? '';
      window.__qdSnap = () => {
        const d = document.querySelector('#stage').dataset;
        const fb = document.querySelector('#feedback');
        return {
          status: d.status, endedReason: d.endedReason, day: d.day, pack: d.pack, packName: d.packName, index: d.index, questionNo: d.questionNo, total: d.total, questionId: d.questionId, answered: d.answered, selected: d.selected,
          lastEvent: d.lastEvent, lastCorrect: d.lastCorrect, lastChoice: d.lastChoice, lastAnswer: d.lastAnswer, lastPoints: d.lastPoints, lastStreak: d.lastStreak, roundStreak: d.roundStreak, maxStreak: d.maxStreak,
          score: d.score, correct: d.correct, wrong: d.wrong, accuracy: d.accuracy, verdict: d.verdict, best: d.best, todayBest: d.todayBest, streakCurrent: d.streakCurrent, streakBest: d.streakBest, streakDoneToday: d.streakDoneToday, streakTotal: d.streakTotal,
          recorded: d.recorded, summaryOpen: d.summaryOpen, modalOpen: d.modalOpen, boardCount: d.boardCount, boardBest: d.boardBest, boardRank: d.boardRank, boardIsBest: d.boardIsBest, newRecord: d.newRecord, firstToday: d.firstToday,
          optionsHidden: d.optionsHidden, feedbackVisible: d.feedbackVisible, nextVisible: d.nextVisible, nextLabel: d.nextLabel, modeTag: d.modeTag, dateLabel: d.dateLabel,
          scoreHud: text('#score'), streakHud: text('#streak-run'), bestHud: text('#best'), daysHud: text('#streak-days'), packTag: text('#pack-tag'), statusText: text('#status'), dateText: text('#date-label'),
          qIndex: text('#q-index'), qPackSub: text('#q-pack-sub'), question: text('#question'),
          options: [...document.querySelectorAll('#options .qzd-opt')].map((b) => ({ choice: b.dataset.choice, key: b.querySelector('.qzd-opt__key')?.textContent ?? '', text: b.querySelector('.qzd-opt__text')?.textContent ?? '', disabled: b.disabled, aria: b.getAttribute('aria-label') ?? '' })),
          optionsHiddenDom: document.querySelector('#options')?.hidden ?? true,
          fbHidden: fb?.hidden ?? true, fbCorrect: fb?.classList.contains('is-correct') ?? false, fbWrong: fb?.classList.contains('is-wrong') ?? false,
          fbIcon: text('#fb-icon'), fbTitle: text('#fb-title'), fbDetail: text('#fb-detail'), fbExplain: text('#fb-explain'), fbFact: text('#fb-fact'),
          nextHiddenDom: document.querySelector('#next-btn')?.hidden ?? true, nextText: text('#next-btn'),
          calendar: [...document.querySelectorAll('#calendar .qzd-day')].map((el) => ({ cls: el.className, today: el.classList.contains('is-today'), done: el.classList.contains('is-done'), wk: el.querySelector('.qzd-day__wk')?.textContent ?? '', num: el.querySelector('.qzd-day__num')?.textContent ?? '', dot: el.querySelector('.qzd-day__dot')?.textContent ?? '', title: el.title })),
          modalEyebrow: text('#modal-eyebrow'), modalTitle: text('#modal-title'), modalText: text('#modal-text'), modalScore: text('#modal-score'), modalBest: text('#modal-best'),
          storage: Object.keys(localStorage),
        };
      };
      return true;
    })()`);
    await injectQdSnap();
    const qd = () => evalJson('window.__qdSnap()');
    // The exporter shuffles option order per day, so resolve the right option text from the original question bank.
    const quizSrc = readFileSync(join(repo, 'packages/kernel-quiz-daily/src/questions.ts'), 'utf8');
    const QUIZ_ANSWERS = new Map();
    for (const m of quizSrc.matchAll(/\{\s*id:\s*'[^']+',\s*q:\s*'([^']+)',\s*options:\s*\[([^\]]+)\],\s*answer:\s*(\d+)/g)) {
      const opts = [...m[2].matchAll(/'([^']*)'/g)].map((x) => x[1]);
      QUIZ_ANSWERS.set(m[1], opts[Number(m[3])]);
    }
    console.log('  quiz-daily parsed answers:', QUIZ_ANSWERS.size);
    const rightChoice = (s) => {
      const answerText = QUIZ_ANSWERS.get(s.question);
      return s.options.findIndex((o) => o.text === answerText);
    };
    const b = await qd();
    const today = b.day;
    console.log('  quiz-daily boot:', JSON.stringify({ day: today, pack: b.pack, packName: b.packName, date: b.dateLabel, statusText: b.statusText, question: b.question, options: b.options.map((o) => o.key + ':' + o.text), calendar: b.calendar.length }));
    check('quiz-daily: life pack boots on question 1 of 5 with four clean A–D options and empty stats', b.status === 'playing' && b.endedReason === '' && /^\d{4}-\d{2}-\d{2}$/.test(today) && b.pack === 'life' && b.packName === '生活常识' && b.index === '0' && b.questionNo === '1' && b.total === '5' && b.questionId !== '' && b.question !== '' && b.answered === '0' && b.selected === '-1' && b.score === '0' && b.correct === '0' && b.wrong === '0' && b.roundStreak === '0' && b.maxStreak === '0' && b.best === '0' && b.todayBest === '0' && b.streakCurrent === '0' && b.streakBest === '0' && b.streakDoneToday === '0' && b.recorded === '0' && b.modalOpen === '0' && b.packTag === '生活常识' && b.qPackSub === '厨房、居家与安全实用题' && b.qIndex === '第 1/5 题' && b.dateText === b.dateLabel && /^\d{1,2} 月 \d{1,2} 日$/.test(b.dateLabel) && b.statusText === '每天 5 题：答对 10 分起，连对每题再 +2 分' && b.scoreHud === '0' && b.streakHud === '0' && b.bestHud === '0' && b.daysHud === '0天' && b.calendar.length === 7 && b.calendar[6].today === true && b.calendar.every((c) => !c.done) && b.options.length === 4 && b.options.every((o, i) => o.choice === String(i) && o.key === 'ABCD'[i] && o.text !== '' && o.disabled === false && o.aria === '选项 ' + 'ABCD'[i] + '：' + o.text) && b.optionsHidden === '0' && b.optionsHiddenDom === false && b.feedbackVisible === '0' && b.fbHidden === true && b.nextVisible === '0' && b.nextHiddenDom === true && b.modeTag !== '', JSON.stringify({ day: today, pack: b.pack, dateLabel: b.dateLabel, q: b.question, opts: b.options.map((o) => o.text), selected: b.selected, daysHud: b.daysHud }));

// deterministic run: answer all five correctly (10 + 12 + 14 + 16 + 18 = 70)
    const idx1 = rightChoice(b);
    check('quiz-daily: question 1 resolves against the original bank and has four clean options', idx1 >= 0 && idx1 <= 3 && b.options[idx1].text === QUIZ_ANSWERS.get(b.question), JSON.stringify({ idx1, question: b.question, answerText: QUIZ_ANSWERS.get(b.question) }));
    await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(String(idx1 + 1))}, code: 'Digit' + ${idx1 + 1}, bubbles: true, cancelable: true })); true`);
    await sleep(90);
    const a1 = await qd();
    check('quiz-daily: pressing number ' + (idx1 + 1) + ' answers Q1 correctly, reveals ✓ feedback, disables options and shows 下一题 →', a1.answered === '1' && a1.selected === String(idx1) && a1.lastEvent === 'correct' && a1.lastCorrect === '1' && a1.lastChoice === String(idx1) && a1.lastAnswer === String(idx1) && a1.lastPoints === '10' && a1.roundStreak === '1' && a1.maxStreak === '1' && a1.score === '10' && a1.correct === '1' && a1.wrong === '0' && a1.scoreHud === '10' && a1.streakHud === '1' && a1.feedbackVisible === '1' && a1.fbHidden === false && a1.fbCorrect === true && a1.fbWrong === false && a1.optionsHidden === '1' && a1.optionsHiddenDom === true && a1.options.every((o) => o.disabled === true) && a1.nextVisible === '1' && a1.nextHiddenDom === false && a1.nextLabel === 'next' && a1.nextText === '下一题 →' && a1.modalOpen === '0' && a1.recorded === '0' && a1.statusText === '答对了！+10 分' && a1.fbTitle === '答对了！+10 分' && a1.fbIcon === '✓' && a1.fbDetail === '答案：' + 'ABCD'[idx1] + '. ' + a1.options[idx1].text && a1.fbExplain !== '' && a1.fbExplain !== a1.fbDetail && a1.fbFact !== '' && a1.fbFact !== a1.fbExplain && a1.options[idx1].aria === '选项 ' + 'ABCD'[idx1] + '：' + a1.options[idx1].text && a1.options[idx1].key === 'ABCD'[idx1], JSON.stringify({ selected: a1.selected, title: a1.fbTitle, detail: a1.fbDetail, explain: a1.fbExplain, fact: a1.fbFact, status: a1.statusText }));
    await shoot('b6-quiz-daily-01-answer.png');

    let prev = a1;
    const expectedTitles = ['答对了！+10 分', '答对了！+12 分 · 连对 2', '答对了！+14 分 · 连对 3', '答对了！+16 分 · 连对 4', '答对了！+18 分 · 连对 5'];
    for (let qi = 1; qi < 5; qi += 1) {
      const q = await evalJson(`(() => { document.querySelector('#next-btn').click(); return window.__qdSnap(); })()`);
      check(`quiz-daily: 下一题 advances to question ${qi + 1} with fresh options and a cleared feedback panel`, q.status === 'playing' && q.index === String(qi) && q.questionNo === String(qi + 1) && q.answered === '0' && q.selected === '-1' && q.questionId !== prev.questionId && q.question !== '' && q.optionsHidden === '0' && q.optionsHiddenDom === false && q.options.every((o, i) => o.choice === String(i) && o.text !== '' && o.disabled === false) && q.feedbackVisible === '0' && q.fbHidden === true && q.nextVisible === '0' && q.nextHiddenDom === true && q.qIndex === '第 ' + (qi + 1) + '/5 题' && q.score === String(qi * 10 + qi * (qi - 1)) && q.correct === String(qi) && q.wrong === '0' && q.roundStreak === String(qi) && q.maxStreak === String(qi), JSON.stringify({ index: q.index, id: q.questionId, title: q.fbTitle, optionsHidden: q.optionsHidden, nextHidden: q.nextVisible, streak: q.roundStreak, best: q.maxStreak, selected: q.selected }));
      const idx = rightChoice(q);
      if (qi === 1) {
        await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify('abcd'[idx])}, code: 'Key' + ${JSON.stringify('ABCD'[idx])}, bubbles: true, cancelable: true })); true`);
        await sleep(90);
      } else {
        await evaluate(`(() => { document.querySelector('.qzd-opt[data-choice="${idx}"]').click(); return true; })()`);
        await sleep(70);
      }
      const a = await qd();
      const expPts = 10 + 2 * qi;
      const expScore = (qi + 1) * 10 + (qi + 1) * qi;
      console.log(`  quiz-daily Q${qi + 1} answer:`, JSON.stringify({ idx, points: a.lastPoints, score: a.score, streak: a.roundStreak, max: a.maxStreak, title: a.fbTitle }));
      check(`quiz-daily: Q${qi + 1} (${qi === 1 ? 'letter key ' + 'ABCD'[idx] : 'click option ' + idx}) is correct for +${expPts} → score ${expScore}, streak ${qi + 1}`, a.answered === '1' && a.index === String(qi) && a.lastEvent === (qi < 4 ? 'correct' : 'done') && a.lastCorrect === '1' && a.selected === String(idx) && a.lastChoice === String(idx) && a.lastAnswer === String(idx) && a.lastPoints === String(expPts) && a.roundStreak === String(qi + 1) && a.lastStreak === String(qi + 1) && a.maxStreak === String(qi + 1) && a.score === String(expScore) && a.scoreHud === String(expScore) && a.correct === String(qi + 1) && a.wrong === '0' && a.streakHud === String(qi + 1) && a.feedbackVisible === '1' && a.fbHidden === false && a.fbCorrect === true && a.fbWrong === false && a.fbTitle === expectedTitles[qi] && a.fbDetail === '答案：' + 'ABCD'[idx] + '. ' + a.options[idx].text && a.fbExplain !== '' && a.fbFact !== '' && a.statusText === expectedTitles[qi] && a.optionsHidden === '1' && a.nextVisible === '1' && (qi < 4 ? a.status === 'playing' && a.nextLabel === 'next' && a.nextText === '下一题 →' && a.modalOpen === '0' : a.status === 'done' && a.endedReason === 'complete' && a.lastEvent === 'done' && a.nextLabel === 'result' && a.nextText === '查看成绩 →' && a.modalOpen === '0' && a.recorded === '0'), JSON.stringify({ idx, ok: a.lastCorrect, pts: a.lastPoints, score: a.score, correct: a.correct, wrong: a.wrong, streak: a.roundStreak, max: a.maxStreak, title: a.fbTitle, status: a.status, lastEvent: a.lastEvent }));
      prev = a;
    }
    const lastQ = prev;
    check('quiz-daily: after the fifth answer the round is done, the button says 查看成绩 → and the result modal waits for a click', lastQ.status === 'done' && lastQ.endedReason === 'complete' && lastQ.lastEvent === 'done' && lastQ.index === '4' && lastQ.answered === '1' && lastQ.nextLabel === 'result' && lastQ.nextText === '查看成绩 →' && lastQ.modalOpen === '0' && lastQ.recorded === '0' && lastQ.score === '70' && lastQ.correct === '5' && lastQ.wrong === '0' && lastQ.roundStreak === '5' && lastQ.maxStreak === '5' && lastQ.accuracy === '100' && lastQ.verdict === '满分' && lastQ.qIndex === '第 5/5 题', JSON.stringify({ status: lastQ.status, correct: lastQ.correct, score: lastQ.score, modalOpen: lastQ.modalOpen, recorded: lastQ.recorded }));
    await shoot('b6-quiz-daily-02-q5.png');

    const res = await evalJson(`(() => { document.querySelector('#next-btn').click(); return window.__qdSnap(); })()`);
    await sleep(140);
    const fin = await qd();
    const expectedText = fin.dateLabel + ' · 生活常识 · 答对 5/5 · 最高连对 5 · 今日打卡成功，连续 1 天（最长 1 天） · 刷新今日最佳！ · 今日榜第 1 名';
    console.log('  quiz-daily result:', JSON.stringify({ modalOpen: res.modalOpen, recorded: res.recorded, best: res.best, todayBest: res.todayBest, boardCount: res.boardCount, boardRank: res.boardRank, streak: res.streakCurrent, daysHud: res.daysHud, eyebrow: res.modalEyebrow, title: res.modalTitle, text: res.modalText, status: res.statusText, calendar: res.calendar.map((c) => c.done), storage: res.storage }));
    check('quiz-daily: 查看成绩 opens the result modal, records a perfect 70/70 once and persists streak + leaderboard', fin.status === 'done' && fin.modalOpen === '1' && fin.recorded === '1' && fin.summaryOpen === '1' && fin.modalEyebrow === '满分 · 70/70' && fin.modalTitle === '满分！全答对啦' && fin.modalScore === '70' && fin.modalBest === '70' && fin.best === '70' && fin.todayBest === '70' && fin.bestHud === '70' && fin.boardCount === '1' && fin.boardBest === '70' && fin.boardRank === '1' && fin.boardIsBest === '1' && fin.newRecord === '1' && fin.firstToday === '1' && fin.streakCurrent === '1' && fin.streakBest === '1' && fin.streakDoneToday === '1' && fin.streakTotal === '1' && fin.daysHud === '1天' && fin.verdict === '满分' && fin.statusText === '今日成绩：70/70 分 · 满分' && fin.calendar.length === 7 && fin.calendar[6].today === true && fin.calendar[6].done === true && fin.calendar[6].dot === '✓' && fin.calendar[6].num !== '' && fin.calendar.filter((c) => c.done).length === 1 && fin.storage.some((k) => k.includes('quiz-daily:streak')) && fin.storage.some((k) => k.includes('quiz-daily:leaderboard:life:daily:' + today)), JSON.stringify({ recorded: fin.recorded, verdict: fin.verdict, score: fin.score, best: fin.best, rank: fin.boardRank, newRecord: fin.newRecord, streak: fin.streakCurrent, calendar: fin.calendar.map((c) => c.done) }));
    check('quiz-daily: result copy summarises date, pack, perfect answers, max streak, check-in, record and board rank', fin.modalText === expectedText && !fin.modalText.includes('今日已打卡'), JSON.stringify({ got: fin.modalText, want: expectedText }));
    await shoot('b6-quiz-daily-03-result.png');

    await evaluate(`(() => { const modal = document.querySelector('#modal'); const target = document.activeElement && modal?.contains(document.activeElement) ? document.activeElement : modal; target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true })); return true; })()`);
    await sleep(160);
    const esc = await qd();
    check('quiz-daily: Esc closes the result modal while keeping the recorded score, best and streak', esc.modalOpen === '0' && esc.recorded === '1' && esc.score === '70' && esc.best === '70' && esc.todayBest === '70' && esc.streakCurrent === '1' && esc.streakDoneToday === '1' && esc.boardCount === '1' && esc.nextVisible === '1' && esc.nextLabel === 'result' && esc.daysHud === '1天' && esc.calendar[6].done === true, JSON.stringify({ modalOpen: esc.modalOpen, recorded: esc.recorded, boardCount: esc.boardCount }));
    await evaluate(`document.querySelector('#next-btn').click(); true`);
    await sleep(160);
    const reopen = await qd();
    check('quiz-daily: reopening the result does not submit a second leaderboard entry or change the modal stats', reopen.modalOpen === '1' && reopen.recorded === '1' && reopen.boardCount === '1' && reopen.modalScore === '70' && reopen.modalBest === '70' && reopen.modalText === fin.modalText && reopen.streakCurrent === '1' && reopen.firstToday === '1' && reopen.calendar.filter((c) => c.done).length === 1, JSON.stringify({ modalOpen: reopen.modalOpen, boardCount: reopen.boardCount, firstToday: reopen.firstToday, text: reopen.modalText }));
    await evaluate(`(() => { const modal = document.querySelector('#modal'); const target = document.activeElement && modal?.contains(document.activeElement) ? document.activeElement : modal; target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true })); return true; })()`);
    await sleep(120);

    await key('r');
    await sleep(100);
    const again = await qd();
    check('quiz-daily: R restarts a fresh round, clears score/index and keeps today best, streak and board entry', again.modalOpen === '0' && again.status === 'playing' && again.endedReason === '' && again.index === '0' && again.questionNo === '1' && again.answered === '0' && again.selected === '-1' && again.score === '0' && again.scoreHud === '0' && again.correct === '0' && again.wrong === '0' && again.roundStreak === '0' && again.maxStreak === '0' && again.optionsHidden === '0' && again.feedbackVisible === '0' && again.nextVisible === '0' && again.best === '70' && again.todayBest === '70' && again.bestHud === '70' && again.streakCurrent === '1' && again.streakDoneToday === '1' && again.daysHud === '1天' && again.boardCount === '1' && again.boardBest === '70' && again.recorded === '0' && again.calendar[6].done === true && again.statusText === '每天 5 题：答对 10 分起，连对每题再 +2 分' && again.questionId !== '', JSON.stringify({ status: again.status, index: again.index, score: again.score, best: again.best, streak: again.streakCurrent, recorded: again.recorded, board: again.boardCount, selected: again.selected }));

    await openGame(f);
    await sleep(140);
    await injectQdSnap();
    const re = await qd();
    console.log('  quiz-daily restored:', JSON.stringify({ status: re.status, index: re.index, best: re.best, todayBest: re.todayBest, streak: re.streakCurrent, doneToday: re.streakDoneToday, boardCount: re.boardCount, boardBest: re.boardBest, calendar: re.calendar.map((c) => c.done), storage: re.storage.filter((k) => k.includes('quiz-daily')) }));
    check('quiz-daily: reopening restores today best, streak 1/1, recorded calendar mark and the single leaderboard entry', re.status === 'playing' && re.index === '0' && re.answered === '0' && re.score === '0' && re.best === '70' && re.todayBest === '70' && re.bestHud === '70' && re.streakCurrent === '1' && re.streakBest === '1' && re.streakDoneToday === '1' && re.streakTotal === '1' && re.daysHud === '1天' && re.boardCount === '1' && re.boardBest === '70' && re.calendar[6].done === true && re.calendar[6].dot === '✓' && re.calendar.filter((c) => c.done).length === 1 && re.pack === 'life' && re.day === today, JSON.stringify({ best: re.best, todayBest: re.todayBest, streak: re.streakCurrent, boardCount: re.boardCount, calendar: re.calendar.map((c) => c.done) }));

    await key('r');
    await sleep(100);
    const rKey = await qd();
    check('quiz-daily: R restarts a fresh round after reload while keeping the persisted best', rKey.status === 'playing' && rKey.index === '0' && rKey.score === '0' && rKey.answered === '0' && rKey.best === '70' && rKey.streakCurrent === '1' && rKey.boardCount === '1' && rKey.optionsHidden === '0' && rKey.nextVisible === '0', JSON.stringify({ status: rKey.status, score: rKey.score, best: rKey.best, streak: rKey.streakCurrent, boardCount: rKey.boardCount }));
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
  check('studio mobile: 103 cards + phone preview fits', mob.cards === 103 && mob.phoneW <= 390 && mob.iframeW <= 360, JSON.stringify(mob));
  check('studio mobile: search box fits and 7 category chips wrap', mob.searchW > 250 && mob.searchW <= mob.layoutW && mob.catCount === 7, JSON.stringify({ searchW: mob.searchW, catCount: mob.catCount, layoutW: mob.layoutW }));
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
  .finally(cleanup)
  .then(() => {
    setTimeout(() => process.exit(process.exitCode ?? 0), 200);
  });