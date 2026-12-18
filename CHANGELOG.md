# 更新日志

格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [SemVer](https://semver.org/lang/zh-CN/)。

## [Unreleased]

## [0.3.1] - 2026-12-18

第五批：全模板多屏适配 —— 手机、横屏、折叠屏、平板竖屏/横屏全覆盖。

### 新增

- **多屏适配自动审计** `scripts/adapt-smoke.mjs`（`npm run adapt:smoke`）：无头 Edge/Chrome 依次启动 14 个模板的独立版构建产物，在 15 个设备视口（iPhone SE 320×568、Android 360×640、iPhone 15 390×844、Pro Max 430×932、折叠屏外屏 344×882 / 内屏 673×841 / 内屏横屏 841×673、手机横屏 844×390、iPad mini / Air / 11 寸 / 12.9 寸竖屏与横屏）共 210 次加载，检查页面横向/纵向溢出、可交互控件超出视口、主区域或底部提示落到折叠线以下、启动失败；有失败时退出码 1。支持 `ONLY_GAME` / `ONLY_VP` / `SHOT` / `DEBUG` / `ADAPT_OUT`，并已接入 CI。
- 共享 token 新增 `--stage-max`（手机 440px / 平板竖屏 580px / 横屏 620px），供各模板棋盘/主区域统一读取。

### 修复与适配

- **基座 `packages/ui/src/ui.css` 新增四层响应式**：
  - 紧凑小屏竖屏（≤380×680）：收紧间距、隐藏副标题与压缩字号，320×568 不再溢出；
  - 平板/折叠屏展开竖屏（≥600px 宽）：应用最大宽度 640px、主区域 580px，顶栏与控件放大，棋盘不再卡在 520px 手机窄栏；
  - 横屏宽屏（≥640px 宽）：`#app` 改为左右双栏 grid（左棋盘 / 右侧状态、工具栏、方向键与提示），可用高度全部留给棋盘；
  - 超矮横屏（≤520px 高）：进一步压缩顶栏与标题，保证 844×390 手机横屏可用。
- **14 个模板逐一改造**（`apps/*/src/style.css`）：棋盘尺寸由「宽度单驱」改为「宽高双约束 `min(100%, --stage-max, calc(100dvh - 预留控件高度))`」，修复横屏塌陷（棋盘曾缩到 40–90px）与竖屏溢出；工具栏、数字键盘、方向键在横屏收进右栏并压缩到可点尺寸；猜成语在矮竖屏/横屏改为紧凑卡片与两列选项。
- 修复 **倒水排序** 横屏溢出（8 管 4 列两行时按行数限制管段高度，平板与横屏放大管体）；修复 **记忆翻牌** 横屏卡片网格高度溢出（宽度公式改按可用高度 ×0.78 计算）；平板竖屏棋盘由 420–460px 上限放宽到 580px 档。

### 变更

- 测试口径：单测仍为 23 文件 272 条，生成器端到端 305 项；新增多屏审计 210 次加载（14 模板 × 15 视口），当前 **0 项失败**。根 `package.json` 版本 0.3.1。

## [0.3.0] - 2026-12-18

第四批：P1 共用件三件套 —— 每日挑战/本地榜/打卡、街机工具箱、PWA 安装套件导出。

### 新增

- **每日挑战 + 本地榜 + 连续打卡**（`@games/level` 扩展）：`createLeaderboard/parseLeaderboard/submitScore/leaderboardSlot`（Top-10、升/降序、只保留更好成绩并返回名次）、`createStreak/parseStreak/markDailyDone/streakStatus/recentDays/streakSlot`、`dailyScope(day)`；坏档自动回退默认值；`test/daily.test.ts` 17 条单测。
- **数独「每日一题」**（`apps/grid-sudoku`）：工具栏新增 `#btn-daily`，同一日期 + 难度 + salt 生成全网同一道题（重开/刷新不变），完成后写入当日榜单与打卡槽 `sudoku:streak`，结算弹窗显示今日名次/是否最佳/连续天数与最近 7 天打卡格；再次点击返回随机对局。
- **街机工具箱 `@games/kit`**：`ObjectPool` 对象池、`clamp/lerp/vecLength/normalizeVec`、矩形/圆/圆角矩形碰撞与分离、`sweepCircleRect` 连续碰撞（外扩 + ray-AABB + 接触点法线）、`createSpawnerState/advanceSpawner/weightedPick` 波次调度、`InputBuffer/AxisInput/HitStop`；21 条单测。
- **Studio 导出 PWA 安装套件**：`.export-row` 下方新增 `#btn-pwa`「下载 PWA 安装套件（可装到桌面、断网可玩）」，纯前端打包 `<id>-pwa.zip`（store 不压缩、UTF-8 文件名、CRC32）：`index.html`（额外注入 manifest 链接与 `./sw.js` 注册脚本）、`manifest.webmanifest`（standalone/portrait/主题色/192·512 图标）、`sw.js`（按 brand id 隔离缓存、预缓存整套文件、cache-first + 离线回退）、`icon-192.png` / `icon-512.png`（Canvas 绘制圆角方块 + 品牌首字）、`README.txt`（部署与安装说明）。新增 `apps/studio/src/zip.ts`、`pwa.ts` 与 `apps/studio/test/pwa.test.ts` 9 条单测；`vitest.config.ts` / `tsconfig.json` 纳入 `apps/studio/test`。

### 变更

- `composeGameHtml(config, runtimeJs, look, options?)` 新增可选第 4 参 `{ pwa?: boolean }`；默认导出仍恰好 2 个内联 `<script>`，PWA 模式为 3 个且无任何外部资源。
- 端到端脚本 `scripts/e2e-studio.mjs` 扩到 **305 项检查**：新增 PWA 套件 13 项（按钮、结果横幅、浏览器真实下载 zip、zip 条目/CRC32、PWA 版 HTML 3 脚本与恢复配置、manifest 字段、SW 缓存键、PNG 192/512 尺寸校验、README）与数独每日一题 5 项（按钮、确定性出题与计时归零、未通关不写榜/打卡、刷新同题、退出回随机）。
- 单元测试扩到 23 个文件 **272 条**；根 `package.json` 版本 0.3.0。

## [0.2.0] - 2026-12-18

第三批：开源就绪 + 关卡框架 + 再上 5 个 P1 薄模板 + 生成器增强。

### 新增

- **关卡与进度包** `@games/level`：关卡包校验（`validateLevelPack`）、逐关解锁（`isLevelUnlocked`）、星级/最少步数进度存档（`createProgress` / `recordClear` / `starsForMoves` / `starsForTime` / `parseProgress`）、日期→seed 每日挑战（`dailySeed`）与日期工具（`dateKey` / `shiftDateKey` / `daysBetween`）；进度槽 `progressSlot()` 统一走白标前缀；单测覆盖。
- **5 个新模板**（全部纯 DOM/CSS，走 `kit.ts` 共享壳，生成器在线可选）：
  - 推箱子 `grid-sokoban`（`@games/kernel-sokoban`）：3 组关卡包（入门/经典/专家，关卡均经 BFS 求解器校验可解）、撤销、每关最少步数与进度存档；
  - 接水管 `grid-pipe`（`@games/kernel-pipe`）：4×4 / 5×5 / 6×6、限时三档（不限时/60s/120s）、旋转连通与流量判定、最佳步数；
  - 方块拼盘 `grid-block`（`@games/kernel-block`）：8×8 / 9×9、经典/扩充形状包、经典/连消模式、三槽补块、拖拽 ghost 与落点预览；
  - 五子棋 `grid-gomoku`（`@games/kernel-gomoku`）：三档 AI（胜点/必挡/一步搜索）、13/15 棋盘、先手/后手、悔棋、胜场记录；
  - 猜成语 `quiz-idiom`（`@games/kernel-idiom`）：三档题库（入门/经典/大师，共 60 条成语）、题量 10/15/20、首字提示开关、连对计分、历史最佳。
- **Studio 生成器增强**：模板搜索（空格分词多关键词）+ 分类筛选（全部/合并/街机/解谜/棋盘/问答）；配置编码为 `#c=<base64url>` 写入 URL，加载/刷新/粘贴即恢复全部选项，支持「复制分享链接」一键复制。
- **仓库内端到端脚本** `scripts/e2e-studio.mjs`（`npm run e2e:studio`）：无硬编码路径（仓库根由脚本位置推出，输出目录取 `E2E_OUT` 环境变量否则临时目录，`STUDIO_PORT` 可改端口），自动启停 `vite preview` + 无头 Edge/Chrome，共 **287 项检查**（14 模板、分类/搜索、分享链接往返、12 个导出成品 390×844 离线实玩）。
- **开源就绪**：MIT `LICENSE`、`CONTRIBUTING.md`、`CHANGELOG.md`、`.github/workflows/ci.yml`、`.editorconfig`。

### 变更

- `apps/studio/src/catalog.ts` 模板扩到 14 个（9 + 5），新增 `TemplateCategory` / `CATEGORIES` / `TEMPLATE_CATEGORY` 映射与 `TEMPLATE_KEYWORDS` 关键词表驱动筛选；新增模板的选项与 `toGameConfig` 映射。
- `scripts/build-runtimes.mjs` 扩到 14 个运行时；根 `package.json` 的 `build` 链追加 5 个新模板 app，新增 `e2e:studio` 脚本。
- `docs/06` 优先级数据同步：新上线 5 行改 `P0`，并重算 P0 统计（14 模板 / 161 组规则配置 / 966 种配置×皮肤 / 47 套题材包）。
- 测试扩到 20 个文件 **225 条**单测。
- `docs/` 全套同步（06 正文数字、05 生成器指南、04 进度、03 交接文档、02 目录树、README、新增 5 份 `examples/` 成品与对应截图）。

## [0.1.0] - 2026-12-16

### 新增

- **L0 平台底座** `@games/core`：确定性随机 `Rng`、固定步长 `GameLoop`、存档迁移 `SaveStore`、补间/缓动、事件、手势、回放、哈希。
- **渲染与 UI**：`@games/render`（PixiJS 8 适配）、`@games/ui`（6 套皮肤 `cream/noir/mint/sakura/midnight/ember`、应用壳、白标工具、薄模板共享壳 `kit.ts`）。
- **9 个玩法模板**：2048、打地鼠、2248 连并、倒水排序、数独、扫雷、记忆翻牌、贪吃蛇、穿越缝隙；每个模板都有独立内核包与单测（共 122 个用例）。
- **网页游戏生成器** `apps/studio`：选模板 → 调规则 → 选皮肤 → 起名 → 实时预览 → 导出单文件 HTML（27–610 KB，零外部依赖）。
- **白标 CLI** `scripts/rebrand.mjs`、独立版构建、`scripts/build-runtimes.mjs`、`scripts/mobile-smoke.mjs`。
- **文档**：`docs/01`–`06`、`examples/` 9 个可双击成品、全量 173 模板清单与产量评估。