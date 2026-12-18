# 更新日志

格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [SemVer](https://semver.org/lang/zh-CN/)。

## [Unreleased]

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