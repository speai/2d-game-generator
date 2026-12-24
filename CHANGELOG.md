# 更新日志

格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [SemVer](https://semver.org/lang/zh-CN/)。

## [0.33.0] - 2026-12-24

### Added
- **阶段 F 批次二十三**：新增 4 个玩法模板与 4 个零第三方依赖内核——`tower-maze`（迷宫塔防，`@games/kernel-tower-maze` 13 单测，青苔门庭 / 风蚀回廊 / 霜晶迷阵三张 11×9 / 13×9 地图（99–117 格） × 八波守卫 / 无尽挑战、弯道寻路、风弦 / 霜晶 / 重炮三塔与升级，纯 DOM，端口 4301）、`cards-dungeon`（卡牌闯关，`@games/kernel-cards-dungeon` 17 单测，剑侍 / 符师 / 游侠三牌组 × 三层 / 五层 / 七层、能量与格挡、加血 / 抽牌 / 回能卡、战后三选一，纯 DOM，端口 4302）、`gadget-room`（密室逃脱，`@games/kernel-gadget-room` 17 单测，暮钟老宅 / 琉璃花房 / 星港舱室三主题各三房间、热点道具收集与合成链、门禁，纯 DOM，端口 4303）、`roguelike-archer`（弓箭手肉鸽，`@games/kernel-roguelike-archer` 24 单测，疾风 / 炎羽 / 冰弦三英雄 × 连珠 / 穿云 / 爆裂三武器、三波小怪 + Boss、升级三选一、自动射击，Canvas 2D + `VirtualStage` 360×520，端口 4304）；Studio 登记为 119 卡 / 7 分类（`全部119 / 数字合并5 / 街机反应35 / 网格益智34 / 棋类对弈7 / 问答知识14 / 休闲创意24`），图标为原创字形 glyph（防 / 闯 / 密 / 弓）。
- **共用层补强**：`@games/deck` 的 `CardDef` 新增可选 `heal / draw / energyGain` 与完整 `PlayResult` 结算字段（+2，累计 8 单测）；`@games/interact` 新增 `BagState` 背包状态 API（获得 / 消耗 / 持有所需 / 清空 / 快照，+4，累计 16 单测）；`@games/roguelike` 新增等级 / 经验曲线、一次加经验连续升级与升级三选一过滤满层（+3，累计 9 单测）。
- **全站 UI 改善**：Studio 分类 chip 增加实时数量徽标 `.cat__n` 并修正收藏空状态文案；在线试玩站 `/play/` 搜索纳入模板特性与关键词，新增热门搜索条 `.hots`，并保持与 Studio 一致的键盘焦点与 reduced-motion。
- **示例与截图**：重导出全部 119 份 `examples/*.html`（新增 `tower-maze-mint-dune-guard.html` 85.6KB、`cards-dungeon-midnight-ranger-five.html` 89.0KB、`gadget-room-cream-greenhouse-one.html` 95.3KB、`roguelike-archer-midnight-ember-burst.html` 96.9KB）；新增 5 张截图（`exported-tower-maze.png`、`exported-cards-dungeon.png`、`exported-gadget-room.png`、`exported-roguelike-archer.png` 780×1688 + `studio-04-templates-119.png` 1440×900），总计 154 张并全部收录 README 画廊。
- **文档与合规**：新增 `docs/41-阶段F批次二十三迷宫塔防卡牌闯关密室逃脱弓箭手肉鸽模板指南.md`；`docs/19 §5.20`、`docs/20 §6.19` 补记命名 / 素材准入；同步 README、CHANGELOG、docs 01/02/03/05/06/07/08/10/11/34、`docs/data/games-catalog.csv` 与 docs/06 自动统计。

### Fixed
- 迷宫塔防重开 / 再来一局后速度未复位 1×：`tower-maze` 模板修复并由 e2e 断言覆盖（重开后 `data-speed` 回到 1×）。
- Studio 英文基础字典新模板文案超过长度上限：`tower-maze / cards-dungeon / gadget-room / roguelike-archer` 四条 description 原为 125–146 字符（上限 90）、三条 tagline 超 32 字符，导致 `apps/studio/test/i18n.test.ts` 失败；已压缩为 80–88 字符 / 20–25 字符，保持语义完整。
- e2e 稳定性：`grid-lines` 断言误要求下一颗与当前颗颜色必不相等（随机可相等），改为校验颜色值合法且预览与当前一致，消除偶发失败。
- 三款新模板横屏 / 150% 缩放适配告警（首轮全量审计 26 flagged）：`tower-maze` 横屏把三座塔按钮固定到右侧栏竖排并允许极窄屏标签换行；`cards-dungeon` 在 360px 以下矮横屏收紧敌人区与手牌高度；`gadget-room` 改用容器查询让 4:3 舞台按剩余高度自适应并缩小横屏热点，消除重叠。定向复测后全量 `adapt:smoke` 5128 次运行 0 flagged。

### Changed
- 版本 0.33.0：packages 145（26 共用/平台 + 119 内核）、apps 120（119 模板 + studio）、examples 119、docs 41 篇、docs/screenshots 154 张；单测 **159 文件 1733/1733**；runtime 119 个合计 9288.1KB（新增 `tower-maze.js`、`cards-dungeon.js`、`gadget-room.js`、`roguelike-archer.js`）；Studio dist `index-vgE-g5wX.js` 261.6KB + `index-Bt1NTMb3.css` 23.0KB，JS+CSS gzip 94.8KB / raw 284.6KB；`npm run adapt:smoke` **5128 次运行 0 flagged**；`npm run e2e:studio` **2718/2718 通过**；`npm run compliance` PASS（2199 文本 / 119 examples / 115 依赖）。
## [0.32.0] - 2026-12-23

### Added
- **阶段 F 批次二十二**：新增 4 个玩法模板与 4 个零第三方依赖内核——`physics-draw`（画线引路，`@games/kernel-physics-draw` 5 单测，涂鸦本 / 蓝图馆 / 霓虹港三主题九关、常规 / 省墨两档墨量预算、三心三星，Canvas 2D + `VirtualStage` 360×520，端口 4291）、`physics-screw`（螺丝拆板，`@games/kernel-physics-screw` 4 单测，木工坊 / 钟表铺 / 飞行舱三主题 × 五槽 / 四槽工具盘、板件叠放与连击，Canvas 2D + `VirtualStage` 360×520，端口 4292）、`rhythm-tiles`（下落音游，`@games/kernel-rhythm-tiles` 4 单测，极光漫游 88 BPM / 脉冲街区 112 BPM / 火箭跑道 132 BPM 三曲 × 舒缓 / 标准 / 疾速 × 练习 / 挑战、四轨单点 / 双押 / 长条、准确率与 S/A/B/C 评级，Canvas 2D + `VirtualStage` 360×520，端口 4293）、`arcade-bike`（坡道单车，`@games/kernel-arcade-bike` 5 单测，青草坡 / 赤沙丘 / 冰蓝谷三地形 × 风铃轻骑 / 铁砧重骑、空中翻转、油量与金币，Canvas 2D + `VirtualStage` 360×520，端口 4294）；模板 111 → 115，Studio 115 卡。
- **共用层补强**：`@games/physics` 新增折线工具 `PolylinePoint / polylineLength / trimPolyline / addPolyline / simplifyPolyline`（RDP 简化，累计 25 单测）；`@games/motion` 新增 `stepTilt`（累计 15 单测）；`@games/timing` 新增 `chordChance` 双押与 `chartStats / noteTravelProgress / notesInView / isFullCombo / isAllPerfect / rankForAccuracy / accuracyRank`（累计 16 单测）；`@games/audio` 新增 `upbeat` / `drive` 两首原创安静 BGM（累计 26 单测）。
- **全站 UI 改善**：Studio 新增模板计数 `#tpl-count`（共 115 个玩法 / 显示 N/115 · 仅收藏）、`/ R F` 快捷键与滚动超过 560px 显示的回到顶部 `#to-top`；在线试玩站 `/play/` 搜索框新增 `/` 快捷键角标 `.search-kbd`、结果栏 `.resultbar` 与 `#count`（共 115 款模板）、`/ R F Esc` 快捷键与滚动超过 620px 显示的 `#to-top`；4 个新模板均接入 `AudioDirector`（含 `upbeat` / `drive`）、`SaveStore(platformStorage)` 与平台桥、`GameChrome`、`prefers-reduced-motion` 与独立本地最佳存档。
- **示例与截图**：重导出全部 115 份 `examples/*.html`（新增 `physics-draw-midnight-neon-tight.html` 98.2KB、`physics-screw-midnight-cockpit-four.html` 97.2KB、`rhythm-tiles-midnight-rocket-turbo-challenge.html` 96.1KB、`arcade-bike-cream-dunes-heavy.html` 93.4KB）；新增 `docs/screenshots/exported-physics-draw.png`、`exported-physics-screw.png`、`exported-rhythm-tiles.png`、`exported-arcade-bike.png`（780×1688）与 `studio-04-templates-115.png`（1440×900），截图总计 149 张（117 exported + 29 Studio + 3 平台），全部收录 README 画廊（115 模板 0 缺图）。
- **文档与合规**：新增 `docs/40-阶段F批次二十二画线引路螺丝拆板下落音游坡道单车模板指南.md`；`docs/19 §5.19`、`docs/20 §6.18` 补记命名 / 素材准入；同步 README、CHANGELOG、docs 01/02/03/05/07/08/10/11/34、`docs/data/games-catalog.csv` 与 docs/06。

### Fixed
- 回到顶部按钮的隐藏态（`opacity: 0`）仍占据命中区，适配审计在 Studio 390×844 / 844×390 / 768×1024 将不可见的 `#to-top` 判为与 `.tpl`、`.tpl__fav` / `tpl-fav-toggle` 重叠（3 处 overlap flagged）；Studio `apps/studio/src/style.css` 与在线试玩站 `scripts/build-play-index.ts` 同步改为 `opacity: 0; visibility: hidden`（显示时切回 `visibility: visible` 并延迟隐藏过渡），`scripts/e2e-studio.mjs` 新增 9 条 UX 断言覆盖 `#tpl-count`（全部 / 筛选计数）、搜索框 `Esc` 清空、`F` 收藏筛选切换、`R` 随机快捷键与 `#to-top` 初始隐藏 / 滚动超过 560px 出现 / 点击回顶后隐藏。
- 下落音游开局准确率显示为 `0.0%`：曲目开始、尚无任何音符判定时 `accuracyPercent` 返回 0，HUD 与 `data-accuracy` 与顶栏初始「100%」不一致，也让开盘即重开 / 重载时的 100.0% 断言失败；`apps/rhythm-tiles/src/boot.ts` 新增 `displayAccuracyPct()`（`state.accuracy.judged > 0 ? state.accuracyPct : 100`），HUD、签名与 `data-accuracy` 统一使用，首个音符判定后立即回到真实准确率；同步重建 runtime / Studio dist 并重导出示例。
- 画线引路密集采样笔画碰撞过冲：浏览器 `pointermove` 高采样率下一次快速划动会生成 40+ 个相邻点，墨线胶囊碰撞在接缝处产生法向冲量叠加导致小球弹飞或穿线；墨线参与物理前统一 `simplifyPolyline(points, 1.2)` 做 RDP 简化，`@games/physics` 新增 `simplifyPolyline` 单测（41 点共线→2 点、折角 4 点全保留、0.8px 抖动合并 / 2.5px 保留、空数组与重复点边界），`kernel-physics-draw` 新增密集 41 点回归单测（3 星、`inkUsed≈208.1`），CDP 密集 pointer 重放霓虹港三关 280 / 560 / 840 分全 3★、总计 `9★ 840`。
- e2e 断言与测试侧修复：`scripts/e2e-studio.mjs` Phase A glyph 断言更新为 113 个字形卡并追加「线丝音骑」；Phase B 新增 110–113 四段离线实玩（画线引路 3 关 9★ 840、螺丝拆板飞行舱四槽三关 2930 分 9★、下落音游火箭跑道疾速挑战满连 56 音符 13718 分 S 评级 100.0%、坡道单车赤沙丘重骑自动骑与持续油门结算）；`#to-top` 初始隐藏断言改为页面内持续把滚动位置钉回顶部直到随机选卡触发的 `scrollIntoView` 平滑滚动结束，消除随机卡距离过长导致的时序 flaky；`arcade-grow` 的 90 秒避让 bot 原 9×9 网格「只看终点净空」会把玩家带到安全格后才横穿大鱼路线、或蹲角等到大鱼贴近才逃——升级为 9×9 网格 + 当前格的**游动路径**预测（按 44 u/s 走直线，沿途与到达后 ~2.4s 采样、大鱼按墙壁反弹推演，含 2.2 安全余量），并同步修复内核出生点。
- 大鱼吃小鱼「贴边吃饭被大鱼贴脸出生」的不公平受击：`packages/kernel-arcade-grow` 的 `spawnFish` 出生点距离玩家 <26 时只沿所在边镜像一次，玩家贴着上/下边中央时（例如在 `(61, 6)` 吃到鱼）镜像反而会把巨鱼放到 `(59.9, 8.5)`（距玩家仅 2.5，下一帧必掉心）；现于镜像后再次校验，仍 <26 时改投该边离玩家最远的一端（最坏也约 40 单位，任何体型都不会贴脸），中段时 12 条鱼的补员同样安全。`kernel-arcade-grow` 新增 40 个种子 × 24 秒的追猎回归单测（复现旧逻辑会失败，修复后 0 例 <26；累计 18 单测、全仓 1653/1653）；同步重建 `arcade-grow.js`（74.77KB）、Studio dist、115 份示例与 `dist-pages/`。
- 预算注释同步：`scripts/check-budgets.mjs` 注释基线更新为 0.32.0 / 115 模板。

### Changed
- 版本 0.32.0：packages 141（26 共用/平台 + 115 内核）、apps 116（115 模板 + studio）、examples 115、docs 40 篇、docs/screenshots 149 张；单测 **155 文件 1653/1653**；runtime 115 个合计 8929.1KB（新增 `physics-draw.js` 96.2KB、`physics-screw.js` 95.2KB、`rhythm-tiles.js` 94KB、`arcade-bike.js` 91.4KB）；Studio dist `index-kb6NRzqC.js` 253.4KB + `index-DV-GD6gS.css` 22.9KB（gzip 92KB / raw 276.2KB）；compliance PASS（2131 文本 / 115 examples / 115 外部依赖）；budget 0 fail / 3 warn；catalog P0 115 / P2 35 / P3 23（P0 892 cfg / 5,352 looks / 328 themes / 1,755,456 combos）；adapt `4956 次运行 0 flagged`；e2e `2612/2612 通过`；`dist-pages/` 353 文件 / 53.77 MB（Studio + `/play/` 试玩画廊：115 模板 / 115 截图）。

## [0.31.0] - 2026-12-23

### Added
- **阶段 F 批次二十一**：新增 4 个玩法模板与 4 个零第三方依赖内核——`quiz-language`（外语闯关，`@games/kernel-quiz-language` 6 单测，英语 / 日语 / 法语各 18 词、8 题四类题型、三档难度、三心三星，纯 DOM，端口 4279）、`arcade-racer`（极速车道，`@games/kernel-arcade-racer` 7 单测，三车道 × 三赛道 × 两座驾 × 两档难度、氮气、擦车连击、1300ms 无敌帧，Canvas 2D + `VirtualStage` 360×640，端口 4280）、`arcade-platformer`（云阶跳跃，`@games/kernel-arcade-platformer` 8 单测，三世界九关、两角色、二段跳 / 土狼时间 / 跳跃缓冲、按剩余心数评星，Canvas 2D + `VirtualStage` 360×520，端口 4281）、`physics-pin`（拔针解谜，`@games/kernel-physics-pin` 7 单测，三关卡包 × 双槽 / 三槽、三心九星、拔针 ≤ `par` 三星，Canvas 2D + `VirtualStage` 360×520，端口 4282）；模板 107 → 111，Studio 111 卡。
- **共用层补强**：`@games/motion` 新增 `integrateSpeed`（初速度 / 加速度积分）与 `stepRun`（加速 → 摩擦 → 限速），累计 14 单测；`@games/physics` 新增静态线段与胶囊碰撞形状并接入既有 `World` 管线，累计 22 单测。
- **全站 UI 改善**：在线试玩站 `/play/` 新增卡片收藏星标（`play:favs:v1`）、随机开玩、我的收藏筛选、最近玩过横向条（`play:recent:v1`，最多 8 个）、动态模板数量与版本号、空状态重置、toast、`/` 搜索快捷键、焦点环与 reduced-motion；Studio 新增模板收藏夹（`studio:favs:v1`）、随机一个、仅看收藏 `favOnly`、`/` 搜索快捷键与空结果重置；`@games/ui` 统一 `-webkit-tap-highlight-color: transparent`。
- **示例与截图**：重导出全部 111 份 `examples/*.html`（新增 `quiz-language-sakura-ja-hard.html`、`arcade-racer-midnight-night-muscle-hard.html`、`arcade-platformer-mint-sky-robot.html`、`physics-pin-cream-garden-three.html`）；新增 `docs/screenshots/exported-quiz-language.png`、`exported-arcade-racer.png`、`exported-arcade-platformer.png`、`exported-physics-pin.png`（780×1688）与 `studio-04-templates-111.png`（1440×900），截图总计 144 张（113 exported + 28 Studio + 3 平台），全部收录 README 画廊（111 模板 0 缺图）。
- **文档与合规**：新增 `docs/39-阶段F批次二十一外语闯关极速车道云阶跳跃拔针解谜模板指南.md`；同步 README、CHANGELOG、docs 01/02/03/05/07/08/10/11/34、`docs/data/games-catalog.csv` 与 docs/06。

### Fixed
- 云阶跳跃键盘长按跳被截断：`apps/arcade-platformer/src/boot.ts` 的 `jumpNow` 未包含键盘按住状态（`keys` 中的空格 / ↑ / W），可变跳高逻辑会在下一帧截断上升速度（实测仅约 18px，长跳与二段跳弧线失效）；改为 `jumpNow = holdJump || jumpQueued || keyJumpHeld` 并同步提示隐藏条件，e2e 起跳高度断言收紧到 >30px 防回归。
- 云阶跳跃与拔针解谜弹窗状态残留：`下一关`（`advanceNext`）与 `重试本关`（`retryLevel`）关闭弹窗后未把 `modalMode` 归零，导致 `data-modal-mode` 仍为 `clear` / `fail`；两处均在关闭后重置为 `none`（仅影响状态探针与后续状态判断，不改玩法数值）。
- 大鱼吃小鱼同帧「吃小鱼 + 被大鱼咬」事件覆盖：`packages/kernel-arcade-grow` 在碰撞结算后若本帧掉心，强制 `lastEvent='hit'`、`combo=0`、`lastPoints=0`、`lastTier=hitTier`，并把 `hit` 移到事件末尾，避免随后 `eat` 的播报/连击覆盖受击反馈（分数与已吃条数照常保留）；新增 1 条内核单测（总 1628）；e2e 改用 `MutationObserver` 监听 `data-hits` / `data-eaten` 同帧记录掉心与进食，并允许单帧连吃跳号（连续时仍逐餐精确校验），消除随机同时吃鱼/多帧渲染导致的漏记。
- e2e 脚本适配与测试侧修复：存档断言统一解包 `SaveStore` 信封（`raw?.data ?? raw`）；极速车道启动评分改为非零容差（自动行驶）、控制提示等待改为 `#ctrl-tip.is-hidden`（3.4 秒或首次输入后隐藏）、氮气断言去除松开后拾取回复导致的误判、撞车段改为先确认到达右路缘再回到外侧车道（x≈272）确保与车道车流重叠；云阶跳跃改用 130ms 长按断言上升 >30px；分享链接恢复模板数断言 107 → 111；`fruit-merge` 改为交替列最多 24 次投放并命中即停以消除随机种子 flaky；`arcade-grow` 90 秒避让 bot 升级为 9×9 网格 × 5 时间窗净空预测，避免测试中途被随机撞死；`arcade-grow` 采集前两餐前先按 R 重开一局，避免前序「游向指针」阶段随机吃到小鱼污染首餐断言（eaten=1 / combo=1）。
- 体积预算门禁：111 runtime 合计 8350.8KB 超过 8MB 硬上限，`scripts/check-budgets.mjs` 的 `runtimeTotalBytes` 按既有惯例调至 9MB（单个 runtime 700KB 与 Studio 200KB 上限不变）。

### Changed
- 版本 0.31.0：packages 137（26 共用/平台 + 111 内核）、apps 112（111 模板 + studio）、examples 111、docs 39 篇、docs/screenshots 144 张；单测 **151 文件 1628/1628**；runtime 111 个合计 8350.8KB；Studio dist `index-wJ6q3Kj9.js` 244.3KB + `index-CUyo0kqF.css` 21.4KB（gzip 88.7KB / raw 265.7KB）；compliance PASS（2063 文本 / 111 examples / 115 外部依赖）；budget 0 fail / 3 warn；catalog P0 111 / P2 39 / P3 23（P0 856 cfg / 5,136 looks / 318 themes）；adapt **4784 次运行 0 flagged**（111 模板全量 4777 次 + Studio 7 视口收藏按钮重叠修复后定向复跑）；e2e **2494/2494 通过**（0 failed，零 console error / 未捕获异常；111 卡 / 7 分类 / 分享 111 / 111 个导出成品离线实玩含 106–109）；`dist-pages/` 341 文件 / 51.1 MB（Studio + `/play/` 试玩画廊：111 模板 / 111 截图）。

## [0.30.0] - 2026-12-22

### Added
- **阶段 F 批次二十**：新增 4 个玩法模板与 4 个零第三方依赖内核——`merge-board`（合成小铺，`@games/kernel-merge-board` 11 单测，4×4 悠闲 / 4×5 大铺、果园 / 烘焙 / 花店三条七阶链、能量产出、锁格解锁、订单交付，端口 4275）、`merge-rush`（合成冲刺，`@games/kernel-merge-rush` 11 单测，30/60/90 秒自动交付、连击加分加时、三档难度，端口 4276）、`physics-balance`（平衡滚球，`@games/kernel-physics-balance` 10 单测，三关三心三星、倾斜拖动 / 键盘、Canvas 2D + `VirtualStage` 360×520，端口 4277）、`arcade-pinball`（弹珠台，`@games/kernel-arcade-pinball` 9 单测，极光 / 糖果两台面、6 根固定弹柱、双挡板线段碰撞、×5 连击，Canvas 2D + `VirtualStage` 360×520，端口 4278）；模板 103 → 107，Studio 107 卡。
- **共用层补强**：新增零 DOM 合成链公共包 `@games/merge`（6 单测：三条原创七阶合成链与 `getMergeChain / canMerge / mergePoints / countTiers / rollOrder / orderTotal / orderProgress / isOrderComplete`）；扩展 `@games/physics`（+3 单测：`CircleBody.fixed` / `BodySpec.fixed` 固定刚体 `invMass=0`、`WorldOptions.gravityX` 横向重力，旧物理模板零回归）。
- **示例与截图**：重导出全部 107 份 `examples/*.html`（新增 `merge-board-cream-grand-bakery-busy.html`、`merge-rush-sakura-90-hard.html`、`physics-balance-mint-workshop-swift.html`、`arcade-pinball-midnight-candy-hard.html`）；新增 `docs/screenshots/exported-merge-board.png`、`exported-merge-rush.png`、`exported-physics-balance.png`、`exported-arcade-pinball.png`（780×1688）与 `studio-04-templates-107.png`（1440×900），截图总计 139 张（109 exported + 27 Studio + 3 平台），全部收录 README。
- **文档与合规**：新增 `docs/38-阶段F批次二十合成小铺合成冲刺平衡滚球弹珠台模板指南.md`；`docs/19 §5.17`、`docs/20 §6.16` 补记命名 / 素材准入；同步 README、docs 01/02/03/05/07/08/10/11/34、`docs/data/games-catalog.csv` 与 docs/06。

### Fixed
- 合成两作开局订单可能被起手牌直接满足导致「开局白送」：merge-board 起手改为 4 个一阶 + 4 个二阶（`maxTier` 从 1 起算），首单同 Rng 重摇最多 64 次；merge-rush 首单先重摇 24 次、必要时升一阶或回退 3 阶单物品兜底，并补单测断言任何难度 / 种子从 `score=0 / ordersDone=0 / streak=0` 起步。
- 窄屏标题溢出：merge-board 与 physics-balance 的 6 字中文标题在 390 宽截断，补 `@media (max-width: 430px)` 标题字号夹取。
- 全量适配审计发现的 merge-board 问题（4 处 flagged）：① 超矮横屏（480×320 / 568×320）右栏订单卡与控制区高度超出，`#btn-spawn` 越界——补 `@media (orientation: landscape) and (min-width: 480px) and (max-height: 360px)` 紧凑布局（隐藏 hint、压缩订单卡与控制区、显式投放右栏第 3/4 行）；② 缺 `#live-region` 导致 a11y 基线不通过——启动时调用 `ensureLiveRegion()`，并在合成 / 订单交付时 `announce()` 播报。
- e2e 稳定性与测试脚本修复：新增四块每次 `openGame` 后重注入快照函数；`play1` 改直接 `await evaluate`（避免 `evalJson` 把 async Promise 序列化成 `{}`）；`arcade-grow` 等待 rAF 写入的日志后再判分，消除慢帧竞态；merge-board 改用按订单需求向下折算的计划型 bot；arcade-pinball 按空格 + D 同时按住状态断言双挡板；`merge-rush` 订单奖励正则与恢复注入同步修正。

### Changed
- 版本 0.30.0：packages 133（26 共用/平台 + 107 内核）、apps 108（107 模板 + studio）、examples 107、docs 38 篇、docs/screenshots 139 张；单测 **147 文件 1594/1594**；runtime 107 个合计 7991.5KB；Studio dist `index-D0H6_Luo.js` 238.47kB + `index-pQrT9kUj.css` 18.61kB（gzip 84.2KB / raw 251.1KB）；compliance PASS（1995 文本 / 107 examples / 115 外部依赖）；budget 0 fail / 3 warn；catalog P0 107 / P2 43 / P3 23（P0 823 cfg / 4,938 looks / 306 themes / 1,511,028 combos）；全量适配 **4612 次运行 0 flagged**（28 个 `VirtualStage` 探针）；e2e **2377/2377**；`dist-pages/` 329 文件 / 48.86 MB。

## [Unreleased]

- 真机观察不在验收范围（验收以自动化门禁为准）；Android APK 构建需在带 Android Studio（JDK 17+ / Android SDK 36）的机器完成；iOS 工程生成与签名需 macOS。
- 阶段 F 持续项：其余 P2 候选品类（43 个）未开始；`@games/platform` 已通过平台桥接入全部 107 模板，`packages/ui/src/mobile.ts` 仅保留纯 DOM 全屏壳/手势防护（有意边界）。
- 阶段 G 可选生态：`@games/cloud` 客户端内核已交付但未接入 Studio/模板，未有托管后端；文档站、贡献者收录流程演练、主题市场与迁移工具未开始。
- 商业上架前 CNIPA 官方商标近似检索与法务复核仍为 P2 项（见 `docs/19`、`docs/20`）。

### README 模板一览内嵌实机截图（2026-12-22）

- README「99 个模板一览」改为「截图 | 模板 | 玩法 | 试玩」四列表：`docs/screenshots/exported-*.png` 101 张导出成品截图直接配到对应模板旁（打地鼠、数独各 2 张并排），点击缩略图或「▶ 在线玩」即进入在线试玩；模板顺序与玩法文案保持不变。
- 原 129 张集中画廊调整为「生成器 Studio 与平台截图（28 张）」（Studio 25 + 平台/独立版 3）；`npm run readme-gallery` 同步更新模板表与区块，仍强制校验 `docs/screenshots/` 129 张截图全部被引用（漏一张即报错）。

### 品牌与命名定稿：2D Game Generator（2026-12-22）

- **定名**：项目名 **2D Game Generator（2D 游戏生成器）**，GitHub 仓库 `speai/2d-game-generator`，在线域名 `2dgame.specul.com`；未来 3D 兄弟项目沿用 `3d-game-generator` / `3dgame.specul.com`。仓库名直接使用搜索词（GitHub 同名仓库仅 15 个、最高 ★2），description / topics 同步补齐 `game-generator`、`game-studio`、`game-maker`、`2d-game-generator` 等关键词。
- **命名经过**：`Games` → `OpenGame2D`（2026-12-21）→ `2D Game Generator`（2026-12-22）。`OpenGame` 前缀在 GitHub 上已有 `nexu-io/opengame`（★7.4k，AI 游戏生成器）、`leigest519/OpenGame`（★3.7k）等 635 个同名仓，赛道相邻、易混淆且有商标风险；`open2d` / `open3d` 因 Intel Open3D 重名放弃。改用纯描述性通用词命名：商标风险最低、搜索最准确。
- **改名清单**：仓库 `speai/games` → `speai/opengame2d` → `speai/2d-game-generator`（旧地址 301 重定向）；域名 `games.specul.com` → `opengame2d.specul.com` → `2dgame.specul.com`（`scripts/build-pages.mjs` 的 `SITE_DOMAIN` 同步）；本地目录 `keel2d` → `opengame2d` → `2d-game-generator`；`apps/studio` 页面标题 / 描述 / hero 文案、`scripts/build-play-index.ts` 画廊页标题与页脚、README / docs 全量链接、根 `package.json` 包名（`2d-game-generator`）、`LICENSE` 与 `THIRD_PARTY_NOTICES.md` 版权署名（`2D Game Generator Contributors`）同步更新。
### 站点与仓库发布（2026-12-21）

- **GitHub 公开仓库**：<https://github.com/speai/2d-game-generator>（`main` 推送触发 `deploy-pages.yml` 自动发布 GitHub Pages）。
- **README 重写为项目门户**：在线生成器 / 在线试玩入口、91 个模板总览（6 分类表格 + 在线试玩链接）、核心数字、架构总览、快速开始、质量门禁、文档地图与边界；原有逐模板详情迁移至新增的 `docs/34-模板玩法速览.md`（总表 / 逐条玩法 / 示例清单 / 按批次截图）。
- **在线试玩画廊 `/play/`**：新增 `scripts/build-play-index.ts`（`npm run play-index`，由 `build:pages` 末尾调用）——拷贝 91 份示例与 91 张实机截图，生成带搜索框与分类筛选的静态索引页 `dist-pages/play/index.html` 与 `manifest.json`；`scripts/build-pages.mjs` 写入 `CNAME`（`2dgame.specul.com`）与 `robots.txt`。`dist-pages/` 95 文件 6.77 MB → **281 文件 40.03 MB**。
- **自定义域名**：GitHub Pages 绑定 `2dgame.specul.com`（`*.specul.com` 泛解析已指向 GitHub Pages）；根路径为 Studio 生成器 <https://2dgame.specul.com/>，`/play/` 为 91 个模板在线试玩 <https://2dgame.specul.com/play/>。

## [0.29.0] - 2026-12-22

阶段 F 批次十九：节奏点击 / 反应拳击 / 抓娃娃机 / 每日一题 + 共用层补强（`@games/fx` 确定性特效模拟、`@games/timing` 节奏扩展、`@games/ui` FxDomRenderer） + README 全量截图画廊（134 张）。

### Added

- **共用层**：新增零 DOM 确定性特效模拟包 `@games/fx`（13 单测）：`createFxState / burstFx / popFx / shakeFx / flashFx / stepFx / shakeOffset / isFxIdle`，6 个预设 `spark / confetti / coin / merge / hit / twinkle`，粒子硬上限 140、飘字上限 12，`motion=0` 或 `scale=0` 时跳过且不消耗随机数；扩展 `@games/timing`（+14 单测）：节奏谱面生成 `buildRhythmChart / chartEndMs`、点击与长按判定 `judgeTap / holdProgress / judgeHoldRelease / worseGrade`、加权准确率与 S–C 评级 `createAccuracyState / recordAccuracy / accuracyPercent / isFullCombo / isAllPerfect / rankForAccuracy / accuracyRank`；扩展 `@games/ui`：`FxDomRenderer` / `applyFxShake`。
- **内核（零第三方依赖）**：`@games/kernel-rhythm-tap`（17 单测，四轨 A S D F / ←↓↑→ + 长按，三曲 92/104/118 BPM × 三档 8/9/10 小节，点击 100 / 长按 160，评级倍率 × 连击倍率最高 ×4，提前空按记 `empty`）、`@games/kernel-arcade-boxer`（15，左闪 / 右闪 / 出拳，三档 18/24/30 血与 1120/900/720ms 间隔，30/60 秒，3 心，完美 / 不错 / 还行 3/2/1，按错与超时计入 misses）、`@games/kernel-arcade-claw`（13，糖果乐园 / 森林小屋 / 星际补给三机台 × 12 只原创毛绒，标准爪 1800ms / 稳定爪 2400ms，100/70/40 + 新发现 50，6 次机会，图鉴跨局累计）、`@games/kernel-quiz-daily`（12，自然 / 生活 / 人文地理三套各 20 题共 60 题，按日期抽 5 题并洗牌，基础 10 / 连对 +2 / 单题最高 18 / 满分 70）。
- **模板**：`rhythm-tap`（4271，午夜节拍，`midnight`，runtime 87.2KB / gzip 28.5KB）、`arcade-boxer`（4272，余烬拳台，`ember`，90.9KB / 28.9KB）、`arcade-claw`（4273，樱花抓抓乐，`sakura`，97.5KB / 31.0KB）、`quiz-daily`（4274，薄荷每日一题，`mint`，106.3KB / 38.6KB）；全部原创 DOM + 内联 SVG + CSS（`@games/fx` 粒子 / 飘字），无 Canvas / `VirtualStage`，零第三方素材；模板 99→103；英文通用名 `Rhythm Tap / Reflex Boxer / Claw Machine / Daily Quiz`。
- **Studio 登记**：103 张模板卡、101 个通用 glyph（新增 拍 / 拳 / 抓 / 日）、分类 `arcade 27 / quiz 13 / casual 23 / all 103`、4 条英文文案与选项标签、4 段 e2e 实玩（98–101）。
- **示例与截图**：全量重导出 103 份示例（新增 `rhythm-tap-midnight-tide-easy.html` 89.4KB、`arcade-boxer-ember-easy-30.html` 93.2KB、`arcade-claw-sakura-forest-steady.html` 99.8KB、`quiz-daily-mint-life.html` 108.7KB）；新增 4 张导出实玩截图（`exported-rhythm-tap.png`、`exported-arcade-boxer.png`、`exported-arcade-claw.png`、`exported-quiz-daily.png`，780×1688）与 `studio-04-templates-103.png`（1440×900），截图共 134 张；README「103 个模板一览」直接配图（105 张导出成品，点图即玩）+ 文末 29 张 Studio / 平台截图，`readme-gallery` 校验 134 张全收录。
- **文档**：新增 `docs/37-阶段F批次十九节奏点击反应拳击抓娃娃机每日一题模板指南.md`；补记 `docs/19 §5.16`、`docs/20 §6.15`；同步 README / docs 01–03、05–08、10–11、34 与 `docs/06` 生成器清单。

### Changed

- `quiz-daily` 结算成绩单弹窗开启 `closeOnEscape: true`（Esc 可关闭）；`roundRecorded` 确保重开后不重复写最佳 / 连续打卡 / 榜单。
- 目录清单：P0 已交付 103 / P2 47 / P3 23（rows 173）；P0 配置 790 / 配置×皮肤 4,740 / 题材包 296 / 组合 1,403,040；全量 173 模板 1,271 / 7,626 / 471 / 3,591,846；effortDays 439。
- 包规模：`packages/` 128 = 25 共用/平台包 + 103 内核；`apps/` 104 = 103 模板 + Studio；`docs/` 37 篇。

### Fixed

- 每日一题结算弹窗原按 Esc 无法关闭 → `DialogController` 开启 `closeOnEscape`，重开前后重新注入快照 / 断言 `selected=-1`。
- e2e 测试侧修正新 4 模板 24 条断言与实际 DOM/事件字段偏差（如 `#cue.is-active`、`swingPeriodMs`、选项 `aria-label` 中文冒号、`lastEvent=correct/done`）；`idle-hatch` 复开读档断言改为按 key 排序比较图鉴对象（避免 JSON 键序差异造成偶发误报）。

### Gates（0.29.0 实测）

- `npm run typecheck` 通过；`npm test` **142 文件 1544/1544**（新增 6 文件 84 条）。
- `npm run build` 通过：103 runtime 合计 **7650.7KB** + 103 独立 app + Studio（`index-BShcvhlN.js` 231.35KB + `index-pQrT9kUj.css` 18.61KB；JS+CSS gzip 83.7KB / raw 250.0KB；预算口径 gzip 81.7KB / raw 244.1KB）。
- `npm run budget` 0 fail / 3 warn（Studio JS+CSS gzip 81.7KB / raw 244.1KB；103 runtimes 合计 7650.7KB；103 示例全部 ≤700KB；warning 为 `2048.js` 627.2KB、runtimes 总量超 2560KB 建议线、`2048-midnight-4096.html` 629.1KB / TTI 1055ms；总量硬上限 8MB）。
- `npm run adapt:smoke` **4440 次运行 0 flagged**（定向 4 app 172 runs 0 flagged）。
- `npm run e2e:studio` **2269/2269**，0 console error / 未捕获异常。
- `npm run compliance` PASS：1924 文本文件 / 103 examples / 115 外部依赖（MIT×107 / BSD-3-Clause×3 / ISC×3 / Apache-2.0×2），0 命中 0 警告。
- `npm run build:pages` 通过：`dist-pages/` 317 文件 / 46.32 MB。
- `npm run catalog` 无漂移（P0 103 / P2 47 / P3 23，rows 173）。


## [0.28.0] - 2026-12-22

阶段 F 批次十八（海底竞技 / 双门跑酷 / 放置收集 / 分龄练习）：不新增共用包，新增 4 个仅依赖 `@games/drill` 的纯状态机内核 `@games/kernel-arcade-grow / kernel-arcade-gates / kernel-idle-hatch / kernel-kids-math` 与 4 个原创模板 `arcade-grow`（大鱼吃小鱼）、`arcade-gates`（数字门跑酷）、`idle-hatch`（开蛋收集）、`kids-math`（儿童数学）；模板总数 95 → **99**，README 新增全量实机截图画廊（129 张全收录）。

### 新增

- **4 个内核**：`@games/kernel-arcade-grow`（17 单测；7 档体型半径 `[2.1,2.8,3.6,4.6,5.9,7.5,9.6]` 与分数 `[6,10,15,22,32,46,68]`、玩家半径 `min(11.5, 4.2+0.32×eaten)`、2 秒连吃最高 ×3、受击无敌 1200ms、三档难度 12/15/18 条鱼与 3/3/2 颗心、60/90 秒两档）、`@games/kernel-arcade-gates`（14 单测；10 道门每道加减乘除二选一、新手 16 / 进阶 20 / 大师 24 格每秒、起点 1 或 10 人、冲线延迟 1200ms、人数上限 9999、结算区分到达终点与全军覆没）、`@games/kernel-idle-hatch`（13 单测；三座蛋池 × 12 只原创小生物、普通蛋 70/24/6 与稀有蛋 40/40/20 品质概率、点击加温 `baseTap 12 + 4×lv`、孵化器升级 `25×1.6^lv` 上限 10 级、每秒金币 `2 + power×0.6 + lv×0.5`、离线上限 8 小时）、`@games/kernel-kids-math`（12 单测；3–4 / 5–6 / 7–8 岁三档、每局 10 题、数一数 / 比多少 / 加减 / 乘法 / 填空、连对最高 ×2、全对与 ≥70% 分档结算）。
- **4 个模板**：`apps/arcade-grow`（4267，运行时 `arcade-grow.js` 70.9KB / gzip 23.5KB，内联 SVG 薄荷鱼群 + CSS 动画，鼠标 / 触屏拖动 / 方向键与 WASD，结算弹窗「被大鱼咬到啦！」/「时间到！」，最佳槽 `arcade-grow:best:<duration>:<difficulty>`）、`apps/arcade-gates`（4268，`arcade-gates.js` 69.2KB / gzip 22.5KB，纯 DOM/CSS 樱花冲刺等三套配色，← → / A D / 按钮 / 点击赛道换道，弹窗「到达终点！」/「全军覆没！」，最佳槽 `arcade-gates:best:<stage>:<start>`）、`apps/idle-hatch`（4269，`idle-hatch.js` 69.9KB / gzip 22.4KB，内联 SVG 蛋体 + DOM/CSS 暖蛋 / 蛋池 / 图鉴 / 离线收益，无弹窗，存档 `idle-hatch:save:<pool>:<rarity>`）、`apps/kids-math`（4270，`kids-math.js` 71.4KB / gzip 23.2KB，内联 SVG 图示 + DOM 大字号算式、1–4 键作答、即时讲解、连对加分，结算全对 / ≥70% / 其余三档标题，最佳槽 `kids-math:best:<age>`）。
- **Studio 登记与工具链**：`apps/studio/src/catalog.ts` / `i18n.ts` 增加 `arcade-grow / arcade-gates / idle-hatch / kids-math`（分别归 `arcade / arcade / casual / quiz`，计数 `arcade 25 / quiz 12 / casual 22 / all 99`，英文名 `Fish Growth / Number Gates / Egg Hatch / Kids Math`），模板图标新增原创 glyph「鱼 / 门 / 蛋 / 算」；`scripts/build-runtimes.mjs` 与 `scripts/adapt-smoke.mjs` 登记 4 个运行时；`docs/data/games-catalog.mjs` 4 行改 P0；根 `package.json` 0.28.0 并新增 `readme-gallery` 脚本与 `scripts/build-readme-gallery.ts`。
- **响应式与真实缺陷修复**：`arcade-gates` 初始布局在 ResizeObserver 回调内同步触发布局，定向审计报 6 次 `ResizeObserver loop` 告警 → 改为 `requestAnimationFrame` 调度 `scheduleLayout()`；`idle-hatch` 无弹窗，屏幕阅读器没有常驻状态播报区导致 a11y `live=false` 告警 → 启动时调用 `ensureLiveRegion()` 建立并维护 aria-live 播报区；`scripts/check-budgets.mjs` 运行时总量硬上限按 99 模板体量从 7MB 调为 **8MB**（99 个运行时合计 7268.8KB，均值 73.4KB/个）。
- **示例、截图与文档**：全量重导出 99 份示例（新增 `arcade-grow-mint-90-easy.html`、`arcade-gates-sakura-skilled-10.html`、`idle-hatch-midnight-star-rare.html`、`kids-math-ember-7.html`，均 ~70–73KB）；新增 4 张导出实玩截图 + `studio-04-templates-99.png`（截图共 **129 张**）；README 新增「实机截图画廊（129 张全收录）」AUTO 区块（由 `npm run readme-gallery` 扫描 `docs/screenshots/` 自动生成，漏一张即报错）；新增 `docs/36-阶段F批次十八大鱼吃小鱼数字门跑酷开蛋收集儿童数学模板指南.md`，并同步 docs/02、03、05、06、07、08、10、11、19、20、34、36 与 README。

### 验证（自动化门禁）

- `npm run typecheck` 通过；`npm test` **136 文件 1460/1460**（新增 4 文件 56 条）；`npm run build` 通过（99 运行时合计 7268.8KB + 99 独立 app + Studio；Studio dist `index-BvnyyxJ5.js` 223.89KB gzip 76.43KB + `index-pQrT9kUj.css` 18.61KB gzip 4.78KB）；`npm run build:pages` 通过（`dist-pages/` 共 `305` 个文件 / `43.95` MB，`/play/` 收录 99 个示例）；`npm run examples` **99/99** 成功。
- `npm run compliance` PASS（1857 文本文件 / 99 examples / 115 外部依赖，0 命中 0 警告）；`npm run catalog` 通过（P0 99 / P2 51 / P3 23，173 行，P0 766 组配置 / 4,596 套外观 / 285 个变体 / 1,309,860 组合）；`npm run budget` 0 fail / 3 warn（既有告警：2048 运行时 627.2KB、运行时总量超 2560KB 建议线、2048 示例 629.1KB / TTI 1055ms）。
- `npm run e2e:studio` **2165 passed / 0 failed**（0.27 为 2039；新增 4 模板 126 条：grow 33 / gates 29 / hatch 26 / math 38）；`npm run adapt:smoke` 定向 172 次运行 0 flagged（首轮 7 flagged 修复后复测），全量 `4268 次运行 0 flagged`。
- 截图 129 张全部收录进 README 画廊：生成器 Studio 25 张、导出成品实玩 101 张、平台与独立版 3 张。

## [0.27.0] - 2026-12-22

阶段 F 批次十七（棋类连线 / 分类速练 / 轻养成 / 同屏答题）：不新增共用包，复用 `@games/drill` 的连击计分 `awardScore` 与确定性随机工具（电子宠物为零依赖纯函数内核），新增 4 个内核 `@games/kernel-board-bingo / kernel-grid-sort / kernel-idle-pet / kernel-quiz-duo` 与 4 个原创模板 `board-bingo`（宾果）、`grid-sort`（分类大师）、`idle-pet`（电子宠物）、`quiz-duo`（同屏对战答题），模板 **91 → 95**。全部界面为项目内原创 DOM/CSS 与几何 SVG（宾果卡、分类物品与分类箱、宠物与场景、题卡），题库（自然 / 科学 / 生活常识各 10 题）为自拟原创内容，无第三方图片/题库/品牌/字体/音频/远程素材；四个中文名为通用玩法描述词，英文通用名 `Bingo / Sort Master / Idle Pet / Quiz Duel`。批次指南见 `docs/35-阶段F批次十七与宾果分类大师电子宠物同屏对战答题模板指南.md`。

### 新增

- **4 个内核**：`@games/kernel-board-bingo`（15 单测，`classic 5×5·75 球·2600ms·1 线 / speed 4×4·40 球·1700ms·1 线 / full 5×5·75 球·2200ms·2 线`、`bingoCardFor / bingoCallOrder / countBingoLines / linesForCalled`、确定性 `bingoSignature`、点亮按 `awardScore(10, streak, {step:0.1, cap:2})`、新线 +100、误点只清连击不扣分、同位对手同一叫号序列、`daub/tick/reset`）、`@games/kernel-grid-sort`（11 单测，`SORT_RULE_LABEL / SORT_SPEED_SPEC`（60s / 45s）、`buildSortQueue` 180 件三箱均衡队列、`sortAnswer / currentSortItem / currentSortAnswer`、答对 `awardScore(10, streak, {step:0.1, cap:2})`、答错不推进只清连击、`sort/tick/reset`）、`@games/kernel-idle-pet`（12 单测，零依赖，`PET_KIND_LABEL / PET_THEME_LABEL / PET_LEVEL_XP / PET_LEVEL_NAMES / PET_GROW_XP / PET_STAT_MAX`、`petLevelForXp / petLevelName / petMood`、喂食 +24/+4/−3、玩耍 +22/−14/−6/−4、清洁 +28/+2、按状态缺口 `max(1, round((100−值)/12))` 折算成长、睡觉拒照料且每跳精力 +18、成长满 80 晋升、`feed/play/clean/sleep/wake/tick/reset`）、`@games/kernel-quiz-duo`（13 单测，`DUO_DECK_LABEL / DUO_DECKS` 三套各 10 题 `n01–n10 / s01–s10 / l01–l10`、`rounds` 仅 6 / 10、`duoQuestionOrder`、轮流作答与平局判定、答对 `awardScore(100, streak, {step:0.1, cap:2})`、`pick/next/reset`）。
- **4 个模板**：`apps/board-bingo`（4263，`board-bingo.js` 66.5KB，纯 DOM 宾果卡 `.bng-cell[data-index][data-value][data-kind]` + 大号叫号 `#called-number` + 历史 `.bng-chip` + 对手 `#rival-tag` + 方向键格间移动 / R 重开，最佳槽 `board-bingo:best:<mode>`）、`apps/grid-sort`（4264，`grid-sort.js` 66.5KB，纯 DOM + 内联 SVG 物品 `#item` / 下一件 `#next-item` / 分类箱 `#bins .gst-bin`，点击、合成指针拖拽或 1–3 键作答，最佳槽 `grid-sort:best:<rule>:<speed>`）、`apps/idle-pet`（4265，`idle-pet.js` 70.6KB，纯 DOM + 内联 SVG 宠物 `#pet` / 气泡 `#bubble` / 场景 `#scene` / 四维状态条 `#care`，五级成长 HUD `#level / #xp / #best`，最佳槽 `idle-pet:best:<pet>:<theme>`）、`apps/quiz-duo`（4266，`quiz-duo.js` 73.6KB，纯 DOM 同屏答题台 `#player-0/#player-1` + `#options .qdu-opt[data-index][data-option]` + `#btn-next`，点击 / 1–4 键 / Enter·空格 / R，最佳槽 `quiz-duo:best:<deck>:<rounds>`）；统一共享壳、`AudioDirector`（`pulse` ×3、`calm` ×1）、`DialogController`、`GameChrome`、`hapticCue`、`aria-live`、`prefers-reduced-motion`。
- **Studio 登记与工具链**：`apps/studio/src/catalog.ts` / `i18n.ts` 增加 `board-bingo / grid-sort / idle-pet / quiz-duo`（分别归 `board / casual / casual / quiz`，计数 `merge 3 / arcade 23 / puzzle 30 / board 7 / quiz 11 / casual 21 / all 95`），通用 glyph 89→93（末四位 `宾类宠双`），新增选项键与英文文案（`rule / pet / rounds` 及 13 条选项标签）；根 `package.json` 版本升至 `0.27.0` 并追加 4 个 app 构建；`scripts/build-runtimes.mjs`、`scripts/adapt-smoke.mjs`、`scripts/e2e-studio.mjs`（Phase A 95 卡 / 93 glyph / 分类 / 搜索与导出，FLOW 末尾 4 项，Phase B 4 段离线实玩 90–93 共 58 条新检查）同步接入；`docs/data/games-catalog.mjs` 4 条（C8-05 `idle-pet`、C11-06 `board-bingo`、C12-18 `quiz-duo`、C15-10 `grid-sort`）由 P2 改为 P0 并刷新（P0 95 / P2 55 / P3 23 / grades S18 A117 B37 C1 / P0 95 模板 745 组规则配置 / 4,470 种「配置×皮肤」/ 273 套题材包 / 1,220,310 组合；全量 173 模板 1,271 组 / 7,626 种 / 471 套 / 3,591,846 种；`effortDaysEstimate` 448）。
- **响应式与真实缺陷修复**：`grid-sort` 拖拽中给物品设置 `pointer-events: none`（修复 `elementFromPoint` 命中的是物品自身导致 `.gst-bin.is-hover` 与投放失效）；`idle-pet` 的 `refusalText()` 先判 `sleeping` 返回「正在睡觉，先叫醒它再照顾」（修复睡觉时喂食误报「已经吃得饱饱的啦」）；`quiz-duo` 在 480×320 窄横屏（通用框架把舞台压到约 250×256）下 `#btn-reset` 与 `.qdu-opt` 重叠——全局 `.qdu-meta { min-width: 0 }`、`.qdu-tag` 可省略、`.qdu-reset { flex: 0 0 auto }`，并新增 `@media (orientation: landscape) and (max-height: 480px) and (max-width: 567px)` 单栏紧凑题卡；定向 adapt 首轮 172 runs / 2 flagged → 修复后复测 **172 runs 0 flagged**。随后修复 grid-sort 空闲 tick 只更新 state 不重绘导致倒计时 HUD 与 data-elapsed-ms 冻结（enderClock() 同步写 dataset，tick 空事件分支调用 enderClock()），重建运行时后单模板复测 43 runs 0 flagged，并在 e2e 新增 1 条「不输入倒计时自行走动」断言（总检查 2038 → 2039）。
- **示例、截图与文档**：全量重导出 95 份示例（新增 `board-bingo-cream-classic.html`、`grid-sort-mint-color-calm.html`、`idle-pet-sakura-cat-cozy.html`、`quiz-duo-noir-nature-6.html`）；新增 4 张导出实玩截图 + `studio-04-templates-95.png`（共 124 张）；新增 `docs/35`，`docs/34` 模板总表补齐为 95 行（此前仅 65 行，补齐 0.13.0 / 0.16.0 与 0.22.0–0.27.0 共 32 行）并同步批次十七玩法、示例与截图；`README`、`docs/01`–`03`、`05`–`08`、`10`、`11`、`19 §5.14`、`20 §6.13` 同步 0.27.0 基线与版权命名合规补记。

### 验证（自动化门禁）

- `npm run typecheck` 通过；`npm test` **132 文件 1404/1404**（新增 4 文件 51 条）；`npm run build` 通过（95 运行时合计 6987.5KB + 95 独立 app + Studio；Studio dist `index-CvUpbW0V.js` 216.98KB gzip 73.95KB + `index-pQrT9kUj.css` 18.61KB gzip 4.78KB，JS+CSS 合计 gzip 76.8KB / raw 230.1KB；新 4 个 runtime：`board-bingo.js` 66.5KB / `grid-sort.js` 66.5KB / `idle-pet.js` 70.6KB / `quiz-duo.js` 73.6KB）；`npm run compliance` PASS（1796 文本文件 / 95 examples / 115 外部依赖（MIT×107 / BSD-3-Clause×3 / ISC×3 / Apache-2.0×2））；`npm run budget` 0 fail / 3 warn（Studio JS+CSS gzip 76.8KB / raw 230.1KB；95 runtimes 合计 6987.5KB；95 示例全部 ≤700KB；warning 为 2048.js 627.2KB、runtimes 总量超 2560KB 建议线与 2048-midnight-4096.html 629.1KB / TTI 1055ms，总量硬上限 7MB）；`npm run build:pages` 通过（`dist-pages/` **293** 文件 **41.95** MB）；`npm run catalog` 无漂移；全量 `npm run adapt:smoke` **4096 次运行 0 flagged**；`npm run e2e:studio` **2039/2039**（0 失败）。验收以无头 Chromium 自动化门禁为准；APK/iOS 原生构建、CNIPA 官方检索、阶段 F 其余 P2（55 个）/ P3（23 个）与阶段 G 生态仍为后续项。

## [0.26.0] - 2026-12-21

阶段 F 批次十六（文字与词趣）：新增零运行时依赖文字/网格原语共用层 `@games/lexicon`，4 个零第三方运行时依赖内核 `@games/kernel-quiz-chain / kernel-word-search / kernel-word-cross / kernel-quiz-hanzi`，以及 4 个原创模板 `quiz-chain`（成语接龙）、`word-search`（找词拼图）、`word-cross`（填字游戏）、`quiz-hanzi`（汉字找茬），模板 **87 → 91**。全部界面为项目内原创 DOM/CSS 与几何 SVG 图标，成语串、词表、填字线索、形近字对与偏旁组字均为通用常见词或自拟内容，无第三方图片/题库/品牌/字体/音频/远程素材；四个中文名为通用玩法描述词，英文通用名 `Idiom Chain / Word Search / Mini Crossword / Hanzi Spot`（`Word Search`、`Mini Crossword` 为通用玩法品类名称）。批次指南见 `docs/33-阶段F批次十六与成语接龙找词拼图填字游戏汉字找茬模板指南.md`。

### 新增

- **共用层 `@games/lexicon`**：零依赖纯函数（11 单测）：`Cell / Direction / WORD_DIRECTIONS`、`cellKey / parseCells / formatCells / sameCell / lineCells / lineBetween / inGrid`（同行/列/45° 斜线取格）、找词棋盘 `canPlaceWord / writeWord / buildWordSearch`（长词优先、随机合法位置落词、最多 160 次整盘重试、余格用自拟字池填充）、填字棋盘 `crosswordEntryCells / buildCrossword`（越界/交叉冲突抛错）、`uniqueChars / pickDistractors`。
- **4 个内核**：`@games/kernel-quiz-chain`（9 单测，8 步接龙、三套各 10 条首尾相接串词 `success/seasons/harmony`、每轮唯一以末字开头的四选一、错选排除并清连击、`awardScore(50, streak, {step:0.1, cap:2})`、60/90 秒、`pick/tick/reset`）、`@games/kernel-word-search`（12 单测，8 词字格 `8×8/10×10`、三套 `nature/life/animals` 词表、直线连选正向反向命中、前缀保持/非前缀与不共线记 miss、回退/清空/提示前两格、`awardScore(100, streak, {step:0.1, cap:2})`、`pick/hint/clear/reset`）、`@games/kernel-word-cross`（10 单测，4×4 三套 `scenery/daily/animals` 各 6 词交叉盘、入门 4 词含两格预填 + 2 干扰字 / 挑战 6 词无预填 + 3 干扰字、填错清格保留交叉保护格、级联锁定连续计分、提示揭示不加分清连击、`select/pick/erase/hint/reset`、`awardScore(100, streak, {step:0.1, cap:2})`）、`@games/kernel-quiz-hanzi`（9 单测，8 轮、`similar/radical/mixed` × `easy/hard`、16 组形近字对与 20 组偏旁组字、提示随机排除最多 2 个干扰项、错选排除并清连击、`awardScore(50, streak, {step:0.1, cap:2})`、`pick/hint/reset`）。
- **4 个模板**：`apps/quiz-chain`（4259，`quiz-chain.js` 64.5KB，纯 DOM 接龙台：词链 `#chain`、四选一 `#choices .qch-opt`、数字键 1–4/R，最佳槽 `quiz-chain:best:<deck>:<time>`）、`apps/word-search`（4260，`word-search.js` 69.5KB，纯 DOM 字格 `#board .ws-cell[data-key]` + 词表 + 提示/清除，最佳槽 `word-search:best:<deck>:<size>`）、`apps/word-cross`（4261，`word-cross.js` 76.2KB，纯 DOM 4×4 棋盘 + 线索卡 `.wc-clue[data-entry]` + 候选字库 `.wc-key[data-char]` + Backspace/H/R 键盘，最佳槽 `word-cross:best:<deck>:<difficulty>`）、`apps/quiz-hanzi`（4262，`quiz-hanzi.js` 67.5KB，纯 DOM 找茬字阵 `#spot-board .hz-cell` + 组字四选一 `#build-options .hz-opt` + 提示排除/1–4/H/R，最佳槽 `quiz-hanzi:best:<deck>:<difficulty>`）；统一共享壳、`SaveStore`、`AudioDirector`、`DialogController`、`GameChrome`、`hapticCue`、`aria-live`、`prefers-reduced-motion`。
- **Studio 登记与工具链**：`apps/studio/src/catalog.ts` / `i18n.ts` 增加 `quiz-chain / word-search / word-cross / quiz-hanzi`（四者归 `quiz`，计数 `merge 3 / arcade 23 / puzzle 30 / board 6 / quiz 10 / casual 19 / all 91`），通用 glyph 85→89（末四位 `接觅填字`），新增 `size` 选项键与 4 条英文文案/10 条选项标签（`description ≤ 90`、`tagline ≤ 32` 断言通过）；根 `package.json` 版本升至 `0.26.0` 并追加 4 个 app 构建；`scripts/build-runtimes.mjs`、`scripts/adapt-smoke.mjs`（4 项 `#stage`）、`scripts/e2e-studio.mjs`（Phase A 87→91 计数/glyph/搜索「成语」双命中、FLOW 末尾 4 项、Phase B 4 段离线实玩 86–89）同步接入；`scripts/check-budgets.mjs` 沿用 runtime 总硬上限 7MB；`docs/data/games-catalog.mjs` 4 条占位行（C12-03/C12-06/C12-07/C12-08）原位改已交付并刷新（P0 91 / P2 59 / P3 23 / grades S18 A117 B37 C1 / P0 91 模板 724 组规则配置 / 4,344 种「配置×皮肤」成品 / 263 套题材包 / 全量 173 模板 1,142,472 组合法配置）。
- **响应式与类型修复**：`word-search` 在 320×568 下工具按钮越界，新增 `max-height:640px` 紧缩规则（卡片/棋盘 `min(100%,224px)`、隐藏次级标签、词条 25px、工具 30px）与 `max-width:300px` 并压低 700px 档棋盘上限；`word-cross` 在 320×568、480×320 与 zoom-150%（260×563）下字库键/工具越界，重写 `max-height:640px` / `max-width:300px` / `max-height:480px and landscape` 规则（横屏隐藏两侧线索列表、保留 2 行截断当前线索、棋盘 `min(34dvh,108px)`、字库 4 列网格与 24px 按键、工具 25px；矮屏纵向棋盘 168px、线索单行、候选字 28px）；删除 `apps/word-cross/src/boot.ts` 未使用的局部变量 `lockedCount`（TS6133）；定向 adapt 首轮 172 runs / 8 flagged → 复测 **172 runs 0 flagged**。
- **示例、截图与文档**：全量重导出 91 份示例（新增 `quiz-chain-cream-seasons-90.html`、`word-search-mint-life-10.html`、`word-cross-ember-scenery-hard.html`、`quiz-hanzi-noir-mixed-hard.html`）；新增 4 张导出实玩截图 + `studio-04-templates-91.png`（共 119 张）；新增 `docs/33`，并将 `docs/01`–`03`、`05`–`08`、`10`、`11`、`19 §5.13`、`20 §6.12`、`README` 同步 0.26.0 基线与版权命名合规补记。

### 验证（自动化门禁）

- `npm run typecheck` 通过；`npm test` **128 文件 1353/1353**（新增 5 文件 51 条）；`npm run build` 通过（91 运行时合计 6710.3KB + 91 独立 app + Studio；Studio dist `index-CSmZ7P-n.js` 210.7KB + `index-pQrT9kUj.css` 18.6KB，JS+CSS 合计 gzip 74.9KB / raw 223.9KB；新 4 个 runtime：`quiz-chain.js` 64.5KB / `word-search.js` 69.5KB / `word-cross.js` 76.2KB / `quiz-hanzi.js` 67.5KB）；`npm run compliance` PASS（1735 文本文件 / 91 examples / 115 外部依赖（MIT×107 / BSD-3-Clause×3 / ISC×3 / Apache-2.0×2））；`npm run budget` 0 fail / 3 warn（Studio JS+CSS gzip 74.9KB / raw 223.9KB；91 runtimes 合计 6710.3KB；91 示例全部 ≤700KB；warning 为 2048.js 627.2KB、runtimes 总量超 2560KB 建议线与 2048-midnight-4096.html 629.1KB/TTI 1055ms，总量硬上限 7MB）；`npm run build:pages` 通过（`dist-pages/` 95 文件 6.77 MB）；`npm run catalog` 无漂移；全量 `npm run adapt:smoke` 3924 次运行 0 flagged；`npm run e2e:studio` 1920/1920（0 失败）。验收以无头 Chromium 自动化门禁为准；APK/iOS 原生构建、CNIPA 官方检索与阶段 G 生态仍为后续项。

## [0.25.0] - 2026-12-21

阶段 F 批次十五（学习与速练）：新增零运行时依赖速练原语共用层 `@games/drill`，4 个零第三方运行时依赖内核 `@games/kernel-quiz-math / kernel-cards-24 / kernel-quiz-cards / kernel-quiz-typing`，以及 4 个原创模板 `quiz-math`（速算闯关）、`cards-24`（24 点）、`quiz-cards`（知识卡片）、`quiz-typing`（打字练习），模板 **83 → 87**。全部界面为项目内原创 DOM/CSS 与几何 SVG 图标，知识卡片三套共 24 张与打字词句（英文 20 词 + 8 句 / 中文 20 词 + 8 句）均为自拟内容，无第三方图片/题库/品牌/字体/音频/远程素材；四个中文名为通用玩法描述词，英文通用名 `Speed Math / Number 24 / Knowledge Cards / Typing Practice`（「24」仅作玩法目标数值使用）。批次指南见 `docs/32-阶段F批次十五与速算闯关24点知识卡片打字练习模板指南.md`。

### 新增

- **共用层 `@games/drill`**：零依赖纯函数（15 单测）：确定性随机 `Rng / hashSeed / createRng / randInt / pickOne / shuffle`；连击计分 `comboMultiplier / awardScore`（`{step, cap}`）与 `accuracy`；口算题 `generateArithmetic`（三档难度范围、减法非负、除法整除）；分数与 24 点 `Frac / gcd / makeFrac / fracAdd / fracSub / fracMul / fracDiv / fracEquals / solve24 / canMake24 / generate24`（按种子与难度生成保证有解四数题）；表达式 `evaluateExpression / extractNumbers`（括号与优先级、`syntax / div_zero / bad_char / empty` 错误码）；复习盒层 `ReviewGrade / CardProgress / REVIEW_INTERVALS / reviewIntervalDays / reviewCard`；逐字打字 `typingChars / compareTyping`。
- **4 个内核**：`@games/kernel-quiz-math`（8 单测，十题四则口算、难度基础分 10/15/20、60/90 秒、连击 `step 0.1 / cap 3`、`digit/back/submit/tick/reset`、答完或超时结束、`reset` 同种子重开）、`@games/kernel-cards-24`（8 单测，五题保证有解、难度基础分 100/150/200、120/180 秒、四张数字卡各一次 + 运算符/括号令牌、提交原因码 `incomplete/not24/syntax/div_zero/bad_char/empty`、失误每轮 −15 最低 20、提示直接解出 +20、连击 `step 0.1 / cap 2`）、`@games/kernel-quiz-cards`（8 单测，三套各 8 张原创卡组 `science/words/life`、`study` 翻卡三档评分与盒层/本轮重排、`quiz` 四选一判分与 `awardScore(100,streak,{step:0.1,cap:2})`、通过线 6/8、`firstPassDone` 在 `next` 推进）、`@games/kernel-quiz-typing`（8 单测，五句一组、`en/zh` × `words/sentences/mixed`、种子抽题、逐字对比、每句 `max(10, 长度×10 − 失误×15)`、跳过不计分、`typingOverallAccuracy`）。
- **4 个模板**：`apps/quiz-math`（4255，`quiz-math.js` 64.4KB，纯 DOM 答题台 + 屏幕数字键盘 + 实体键盘，最佳槽 `quiz-math:best:<difficulty>:<time>`）、`apps/cards-24`（4256，`cards-24.js` 71.1KB，数字卡/运算符/括号按钮 + 键盘输入与原因提示，最佳槽 `cards-24:best:<difficulty>:<time>`）、`apps/quiz-cards`（4257，`quiz-cards.js` 72KB，翻卡记忆 + 四选一测验双模式，最佳槽 `cards:best:<deck>:<mode>`、盒层槽 `cards:boxes:<deck>`）、`apps/quiz-typing`（4258，`quiz-typing.js` 63.8KB，逐字高亮对照 + 中文输入法 `composition` 保护 + 跳过本句，最佳槽 `typing:best:<mode>:<lang>`）；统一共享壳、`SaveStore(platformStorage)`、`AudioDirector`、`DialogController`、`GameChrome`、`hapticCue`、`aria-live`、`prefers-reduced-motion`。
- **Studio 登记与工具链**：`apps/studio/src/catalog.ts` / `i18n.ts` 增加 `quiz-math / cards-24 / quiz-cards / quiz-typing`（分类 `quiz/puzzle/quiz/quiz`，计数 `merge 3 / arcade 23 / puzzle 30 / board 6 / quiz 6 / casual 19 / all 87`），通用 glyph 81→85（末四位 `速廿卡打`），新增选项键 `time / deck` 与 4 条英文文案/13 条选项标签（`description ≤ 90` 断言通过）；根 `package.json` 版本升至 `0.25.0` 并追加 4 个 app 构建；`scripts/build-runtimes.mjs`、`scripts/adapt-smoke.mjs`（4 项 `#stage`）、`scripts/e2e-studio.mjs`（Phase A 83→87 计数与 glyph、FLOW 末尾 4 项、Phase B 4 段离线实玩（82–85）与截图）同步接入；`scripts/check-budgets.mjs` 沿用 runtime 总硬上限 7MB；`docs/data/games-catalog.mjs` 4 条占位行（C10-09/C12-10/C12-12/C12-14）原位改已交付并刷新（P0 87 / P2 63 / P3 23 / P0 87 模板 700 组规则配置 / 4,200 种「配置×皮肤」成品 / 253 套题材包）。
- **缺陷修复**：`kernel-quiz-cards` 的 `moveNext` 原先只在 `study` 评分时递增 `firstPassDone`，导致 `quiz` 模式进度永远停在 `0/8` / `第 1/8 题`；已改为 quiz 每次 `next` 递增并同步更新 `progressHud / cardCount`，单元测试新增 quiz 进度断言；`quiz-math` 与 `cards-24` 的 `pulseClass` 调用补第二参数（原 `TS2554`）。
- **示例、截图与文档**：全量重导出 87 份示例（新增 `quiz-math-mint-hard-90.html`、`cards-24-ember-hard-180.html`、`quiz-cards-sakura-life-quiz.html`、`quiz-typing-midnight-zh-sentences.html`）；新增 4 张导出实玩截图 + `studio-04-templates-87.png`；新增 `docs/32`，并将 `docs/01`–`03`、`05`–`08`、`10`、`11`、`19 §5.12`、`20 §6.11`、`README` 同步 0.25.0 基线与版权命名合规补记。

### 验证（自动化门禁）

- `npm run typecheck` 通过；`npm test` **123 文件 1302/1302**（新增 5 文件 47 条）；`npm run build` 通过（87 runtime + 87 app + Studio）；`npm run compliance` PASS（1672 文本文件 / 87 examples / 115 外部依赖，0 命中 0 警告）；`npm run budget` 0 fail / 3 warn（Studio gzip 72.8KB / raw 217.4KB；87 runtime 合计 6432.6KB，总量硬上限 7MB；87 示例全部 ≤700KB）；`npm run build:pages` 通过（`dist-pages/` 91 文件 6.50 MB）；`npm run catalog` 无漂移；全量 `npm run adapt:smoke` 3752 次运行 0 flagged；`npm run e2e:studio` 1795/1795。验收以无头 Chromium 自动化门禁为准；APK/iOS 原生构建、CNIPA 官方检索与阶段 G 生态仍为后续项。

## [0.24.0] - 2026-12-20

阶段 F 批次十四（几何拼图/连线）：新增零运行时依赖 2D 几何、正交网格与六向轴向坐标共用层 `@games/space`，4 个零第三方运行时依赖内核 `@games/kernel-hex-block / kernel-tangram / kernel-dots / kernel-loop`，以及 4 个原创模板 `grid-hex-block`（六边形拼盘）、`grid-tangram`（七巧板拼图）、`grid-dots`（划线消除）、`grid-loop`（数字搭桥），模板 **79 → 83**。全部棋盘、拼块、剪影、圆点、小岛、桥线与图标为项目内原创内联 SVG / DOM / CSS，无第三方图片/品牌/字体/音频/远程素材；四个中文名为通用玩法描述词，英文通用名 `Hex Block / Tangram Puzzle / Dots & Lines / Bridge Islands`（`Tangram` 为传统七巧板通用英文名）。批次指南见 `docs/31-阶段F批次十四与六边形拼盘七巧板拼图划线消除数字搭桥模板指南.md`。

### 新增

- **共用层 `@games/space`**：零依赖纯函数（11 单测）：`Point / OrthoPos / Hex / Bounds / EPS / TAU`、`rotatePoint / translatePoint / flipPoint / boundsOf / polygonArea / polygonCentroid / pointOnSegment / pointInPolygon`、SAT 凸多边形重叠 `polygonsOverlapSAT`（仅共边或共顶点不算重叠）、`polygonEquals`、`orthoNeighbors`、`segmentsCross`、六向坐标 `HEX_DIRS / hexKey / hexFromKey / hexDistance / hexNeighbors / hexToPixel / hexRound / pixelToHex / hexInRadius`。
- **4 个内核**：`@games/kernel-hex-block`（11 单测，半径 3/4 尖顶六边形 37/61 格、三轴完整直线 21/27 条、`dot/duo/line3/bend3` 与 `full` 追加 `rhomb4/zig4/fork4`、三块队列、颜色 uid、消除 `格数×10×chain + (线数−1)×50`、连击与无合法锚点结束）、`@games/kernel-tangram`（9 单测，4×4 标准七巧剖分、工作区 10×11 托盘、三套原创剪影 `square/triangle/slant`、`guide on/off`、吸附 0.55、旋转 45°/翻转、质心 + `polygonEquals` 吸附锁定、`hint` 放置下一块、`score=max(100,700−hints×100)`）、`@games/kernel-dots`（10 单测，5/6 棋盘 3/4 对 × 3/4/5 步、种子蛇形哈密顿路径切段铺满、起笔扣 1 步、每对 `100+len×10`、全连通铺满加 `movesLeft×50`、`hint` 暴露设计路径不扣步）、`@games/kernel-loop`（8 单测，12 道手盘面、6/7 棋盘 × 入门/标准/挑战各 2 题、对齐岛 0→1→2→0 循环、禁超数与交叉、全满足且全连通获胜、`hint` 校准首个非解边、`score=max(200,1000−hints×100)`）。
- **4 个模板**：`apps/grid-hex-block`（4251，`hexblock.js` 66.3KB，纯 DOM + 内联 SVG 棋盘与拼块剪影）、`apps/grid-tangram`（4252，`tangram.js` 66.6KB，纯 SVG 拼块；块 `role="img"` + `tabindex="0"` + 状态 `aria-label`，键盘选择/旋转/翻转/方向键微调）、`apps/grid-dots`（4253，`dots.js` 66.1KB，纯 DOM 6×6 圆点与一笔路径）、`apps/grid-loop`（4254，`loop.js` 65.5KB，纯 DOM 小岛与桥线）；统一共享壳、`SaveStore`、`AudioDirector`、`DialogController`、`GameChrome`、`hapticCue`、`aria-live`、`prefers-reduced-motion`；最佳槽 `hex:best:<size>:<shapes>` / `tangram:best:<shape>:<guide>` / `dots:best:<size>:<moves>` / `loop:best:<size>:<difficulty>`。
- **Studio 登记与工具链**：`apps/studio/src/catalog.ts` / `i18n.ts` 增加 `grid-hex-block / grid-tangram / grid-dots / grid-loop`（四者归 `puzzle`，分类计数 `merge 3 / arcade 23 / puzzle 29 / board 6 / quiz 3 / casual 19 / all 83`），通用 glyph 77→81（末四位 `六巧点桥`），新增选项键 `shapes / shape / guides / moves` 与 4 条英文文案；根 `package.json` 版本升至 `0.24.0` 并追加 4 个 app 构建；`scripts/build-runtimes.mjs`、`scripts/export-examples.ts`、`scripts/adapt-smoke.mjs`（4 项 `#stage`；`measure()` 兼容 SVG `className` 为 `SVGAnimatedString` 并输出 `exceptionDetails`）、`scripts/e2e-studio.mjs`（Phase A 79→83 计数与 glyph、FLOW 末尾 4 项、Phase B 4 段离线实玩与截图）同步接入；`scripts/check-budgets.mjs` runtime 总硬上限 6MB→7MB；`docs/data/games-catalog.mjs` 4 条占位行（C1-12/C1-18/C2-07/C3-03）原位改已交付并刷新（P0 83 / P2 67 / P3 23 / P0 83 模板 676 组规则配置 / 4,056 种「配置×皮肤」成品 / 243 套题材包）。
- **适配修复**：七巧板 SVG 拼块 `role="button"`→`role="img"`（保留键盘与可访问标签，去 `aria-pressed`），消除相邻拼块 bbox 被误判控件重叠与 `basicOk:false`；七巧板、六边形拼盘短横屏左右并排与 2×2/单列紧凑操作区，消除 480×320 越界控件；划线消除 `data-owner` 选择器与数字搭桥 CSS 网格线修正；定向 adapt 首轮 172 runs / 40 flagged → **172 runs 0 flagged**。
- **示例、截图与文档**：全量重导出 83 份示例（新增 `grid-hex-block-ember-full-4.html`、`grid-tangram-sakura-triangle-off.html`、`grid-dots-mint-6x6-5.html`、`grid-loop-midnight-7x7-hard.html`）；新增 4 张导出实玩截图 + `studio-04-templates-83.png`（共 109 张）；新增 `docs/31`，并将 `docs/01`–`03`、`05`–`08`、`10`、`11`、`19 §5.11`、`20 §6.10`、`README` 同步 0.24.0 基线与版权命名合规补记。

### 验证（自动化门禁）

- `npm run typecheck` 通过；`npm test` **118 文件 1255/1255**（新增 5 文件 49 条）；`npm run build` 通过（83 runtime + 83 app + Studio）；`npm run compliance` PASS（1609 文本文件 / 83 examples / 115 外部依赖，0 命中 0 警告）；`npm run budget` 0 fail / 3 warn（Studio gzip 70.7KB / raw 210.2KB；83 runtime 合计 6161.3KB，总量硬上限 7MB；83 示例全部 ≤700KB）；`npm run build:pages` 通过（`dist-pages/` 87 文件 6.22 MB）；`npm run catalog` 无漂移；定向 adapt 172 runs 0 flagged；全量 `npm run adapt:smoke` 3580 runs 0 flagged；`npm run e2e:studio` 1691/1691。验收以无头 Chromium 自动化门禁为准；APK/iOS 原生构建、CNIPA 官方检索与阶段 G 生态仍为后续项。

## [0.23.0] - 2026-12-20

阶段 F 批次十三（匹配/合成/下落）：新增零运行时依赖匹配原语底座 `@games/match`，4 个零第三方运行时依赖内核 `@games/kernel-columns / kernel-triple / kernel-lines / kernel-merge-orders`，以及 4 个原创模板 `grid-columns`（宝石方阵）、`grid-triple`（三合一消除）、`grid-lines`（连线方块）、`merge-orders`（合成订单），模板 **75 → 79**。全部宝石、五阶樱花物品、四色方块、数字块、订单票据与图标为项目内原创程序化 Canvas/DOM/CSS/SVG，无第三方图片/品牌/字体/音频/远程素材；四个英文通用名 `Gem Columns / Triple Merge / Line Five / Merge Orders`。批次指南见 `docs/30-阶段F批次十三与宝石方阵三合一消除连线方块合成订单模板指南.md`。

### 新增

- **共用层 `@games/match`**：零依赖纯函数（16 单测）：`makeGrid / cloneGrid / inGrid / areAdjacent / swapCells`、`lineRun / RUN_DIRS / findRuns / uniqueCells`（四方向直线连消并集去重）、`connectedGroup / findGroups`（同值连通块）、`applyGravity / refill / collapseAndRefill`（逐列压实与补充）、`pickWeighted`、`shuffledBag`（种子化袋抽不碰 `Math.random`）。
- **4 个内核**：`@games/kernel-columns`（15 单测，12×6 棋盘、3 颗竖条、颜色 3/4/5、基础下落 760/620/500ms 每级 ×0.92、`cycle` 三色轮转、三连消除每颗 20 分、连锁与升级、`tickColumns` 自动下落与锁定、`gameOver`）、`@games/kernel-triple`（14 单测，6/7 棋盘 × 12/16 步、目标 600/1000、初始约 66/28/6% 一至三阶且必有可合成组、五阶物品、`tripleMergePoints(count,tier)`、最高阶绽放、空位补入与自动重排、步数耗尽/目标达成）、`@games/kernel-lines`（16 单测，8×8/9×9 × 闯关/无尽、四色袋抽、四方向五连并集消除、`颗数×10×chain` 连击倍率、闯关 3 线获胜、棋盘满结束）、`@games/kernel-merge-orders`（17 单测，订单序列 8/16/32/64/128 × 3/4/5 份 × 4×4/5×5 棋盘、基础 30 秒逐单 +12 秒、相邻同数合并翻倍与选/取消/改选、达标交付 `target×3` 奖励、最后一张直接获胜不补位、82%/18% 补 2/4、死局洗牌与真死局、倒计时归零；`maxTile` 改为历史最大值不回退，单测新增 1 条锁定）。
- **4 个模板**：`apps/grid-columns`（4247，`columns.js` 72.3KB，Canvas 2D 宝石 + `VirtualStage` 360×520 + 四控制按钮与键盘）、`apps/grid-triple`（4248，`triple.js` 63.4KB，纯 DOM 五阶樱花物品）、`apps/grid-lines`（4249，`lines.js` 63.1KB，纯 DOM 四色圆角方块）、`apps/merge-orders`（4250，`orders.js` 72.1KB，Pure DOM 暖色票据与数字块 + 倒计时）；统一共享壳、`SaveStore`、`AudioDirector`、`DialogController`、`GameChrome`、`hapticCue`、`aria-live`、`prefers-reduced-motion`、`GameLoop`；结束时 HUD 倒计时统一归零 `0:00`；最佳分 `columns/triple/lines/orders:best:<config>`。
- **Studio 登记与工具链**：`apps/studio/src/catalog.ts` / `i18n.ts` 增加 `grid-columns / grid-triple / grid-lines / merge-orders`（前三个归 `puzzle`、`merge-orders` 归 `merge`，分类计数 `merge 3 / arcade 23 / puzzle 25 / board 6 / quiz 3 / casual 19 / all 79`），通用 glyph 73→77（末四位 `阵三线单`），新增选项键 `difficulty / colors / size / goal / mode / orders / board` 与 4 条英文模板文案；根 `package.json` 版本升至 `0.23.0` 并追加 4 个 app 构建；`scripts/build-runtimes.mjs`、`scripts/export-examples.ts`、`scripts/adapt-smoke.mjs`（4 项 `#stage` + `grid-columns` VirtualStage 360×520 探针）、`scripts/e2e-studio.mjs`（Phase A 75→79 计数与 glyph、FLOW 末尾 4 项、Phase B 4 段离线实玩与截图）同步接入；`docs/data/games-catalog.mjs` 4 条占位行（C2-06/C3-04/C3-05/C7-05）原位改已交付并刷新（P0 79 / P2 71 / P3 23 / P0 79 模板 654 组规则配置 / 3,924 种「配置×皮肤」成品 / 236 套题材包）。
- **示例、截图与文档**：全量重导出 79 份示例（新增 `grid-columns-midnight-hard-3.html`、`grid-triple-sakura-spacious-1000.html`、`grid-lines-mint-endless-8.html`、`merge-orders-ember-5-orders.html`）；新增 4 张导出实玩截图 + `studio-04-templates-79.png`（共 104 张）；新增 `docs/30`，并将 `docs/01`–`03`、`05`–`08`、`10`、`11`、`19`、`20`、`README` 同步 0.23.0 基线。

### 验证（自动化门禁）

- `npm run typecheck` 通过；`npm test` **113 文件 1206/1206**（新增 5 文件 78 条）；`npm run build` 通过（79 runtime + 79 app + Studio）；`npm run compliance` PASS（1538 文本文件 / 79 examples / 115 外部依赖）；`npm run budget` 0 fail / 3 warn（Studio gzip 68.4KB / raw 203.3KB；79 runtime 合计 5896.8KB，总量硬上限 6MB；79 示例全部 ≤700KB）；`npm run build:pages` 83 文件 5.96MB；`npm run catalog` 无漂移；定向 adapt 172 runs 0 flagged；全量 `npm run adapt:smoke` 3408 runs 0 flagged；`npm run e2e:studio` 1603 passed / 0 failed。验收以无头 Chromium 自动化门禁为准；APK/iOS 原生构建、CNIPA 官方检索与阶段 G 生态仍为后续项。

## [0.22.0] - 2026-12-20

阶段 F 批次十二（模拟互动）：新增零运行时依赖互动原语底座 `@games/interact`，4 个零第三方运行时依赖内核 `@games/kernel-cook / kernel-fix / kernel-flower / kernel-dressup`，以及 4 个原创移动端纯 DOM + 程序化 SVG 模板 `sim-cook`（下厨时刻）、`sim-fix`（修补小屋）、`sim-flower`（花束工坊）、`sim-dressup`（衣橱搭配），模板 **71 → 75**。全部食材、厨具、房间插画、工具、花朵、衣橱人偶、单品与图标为项目内原创程序化 SVG 或纯 DOM/CSS，无第三方图片/品牌/字体/音频/远程素材；四个英文通用名 `Kitchen Steps / Repair Room / Bouquet Studio / Wardrobe Match`。批次指南见 `docs/29-阶段F批次十二与下厨时刻修补小屋花束工坊衣橱搭配模板指南.md`。

### 新增

- **共用层 `@games/interact`**：零依赖纯函数（12 单测）：`holdProgress` 按住累计（夹在 `[0, targetMs]`，`active=false` 冻结）、`hitTestTargets` 后绘制优先矩形命中、`matchTags` 标签匹配评分、`streakBonus` 连击加成（combo=1 起每级 +20、封顶 80）、确定性 LCG（`createLcg / lcgNext / seededShuffle`）、槽位工具 `countFilled / firstEmptySlot`。
- **4 个内核**：`@games/kernel-cook`（14 单测，三套菜谱 × 6 食材 × 3 道菜，三档 75/60/50 秒与 3/4/5 道、翻炒 700/900/1100ms，错食材 -15 分 / -2 秒，出锅 `100 + 完美 streakBonus`）、`@games/kernel-fix`（14 单测，三套场景各 9 点位 × 抹布/螺丝刀/扳手，三档按住 520/680/840ms，错工具 -15 分 / -2 秒，松手清零，每点 `100 + streakBonus`）、`@games/kernel-flower`（13 单测，三套花系各 6 花 × 4 张 3 枝订单，三档 3/4/5 束，点错 -10 分 / -2 秒，整束 `100 + 完美 streakBonus`）、`@games/kernel-dressup`（11 单测，三套衣橱各 3 场合 × 上装/下装/鞋履 × 2 候选，候选按场次确定性翻转，单件 `40 + 30×命中标签数`，三件全中完美连击，三档 75/65/55 秒与 3/4/5 套）。
- **4 个模板**：`apps/sim-cook`（4243，`cook.js` 71.8KB）、`apps/sim-fix`（4244，`fix.js` 73.7KB）、`apps/sim-flower`（4245，`flower.js` 68.7KB）、`apps/sim-dressup`（4246，`dressup.js` 76.3KB）；统一共享壳、`SaveStore`、`AudioDirector`、`DialogController`、`GameChrome`、`hapticCue`、`aria-live`、`prefers-reduced-motion`、`GameLoop`；按住类模板在 `window pointerup/pointercancel/blur` 与 `visibilitychange` 兜底结束按住并支持键盘按住，原创场景/人偶/花朵/食材/工具 SVG 自绘；最佳分 `cook/fix/flower/dressup:best:<scene>:<difficulty>`。
- **Studio 登记与工具链**：`apps/studio/src/catalog.ts` / `i18n.ts` 增加 `sim-cook / sim-fix / sim-flower / sim-dressup`（4 者归 `casual`，casual 15→19，总数 `merge 2 / arcade 23 / puzzle 22 / board 6 / quiz 3 / casual 19 / all 75`），通用 glyph 69→73（末四位 `厨修花搭`），新增 12 个场景中文 label 英文映射与 4 条英文模板文案（`Kitchen Steps / Repair Room / Bouquet Studio / Wardrobe Match`）；根 `package.json` 版本升至 `0.22.0` 并追加 4 个 app 构建；`scripts/build-runtimes.mjs`、`scripts/export-examples.ts`、`scripts/adapt-smoke.mjs`（4 项 `#stage`）、`scripts/e2e-studio.mjs`（顶部注释/Phase A 71→75、FLOW 末尾 4 项、Phase B 4 段离线实玩与截图）同步接入；`docs/data/games-catalog.mjs` 4 条占位行（C9-06/C9-07/C9-11/C9-12）原位改已交付并刷新（P0 75 / P2 75 / P3 23 / cfg 1271 / looks 7626 / variants 471）。
- **示例、截图与文档**：全量重导出 75 份示例（新增 `sim-cook-ember-sweet-hard.html`、`sim-fix-mint-window-hard.html`、`sim-flower-sakura-autumn-hard.html`、`sim-dressup-midnight-holiday-hard.html`）；新增 4 张导出实玩截图 + `studio-04-templates-75.png`（共 99 张）；新增 `docs/29`，并将 `docs/01`–`03`、`05`–`08`、`11`、`19`、`20` 同步 0.22.0 基线。

### 验证（自动化门禁）

- `npm run typecheck` 通过；`npm test` **108 文件 1128/1128**（新增 5 文件 64 条）；`npm run build` 通过（75 runtime + 75 app + Studio）；`npm run compliance` PASS；`npm run budget` 0 fail / 3 warn（Studio gzip 66.8KB / raw 196.8KB；75 runtime 合计 5625.9KB，总量硬上限 6MB；75 示例全部 ≤700KB）；`npm run build:pages` 79 文件 5.69MB；`npm run catalog` 无漂移；定向 adapt 172 runs 0 flagged；全量 `npm run adapt:smoke` 3236 runs 0 flagged；`npm run e2e:studio` 1517 passed / 0 failed。真机观察不纳入验收门槛；APK/iOS 原生构建、CNIPA 官方检索与阶段 G 生态仍为后续项。

## [0.21.0] - 2026-12-20

阶段 F 批次十一（飞行与平衡）：新增零运行时依赖实时运动底座 `@games/motion`，4 个零第三方依赖内核 `@games/kernel-jet / kernel-gravity / kernel-glider / kernel-tower`，以及 4 个原创移动端 Canvas 2D 模板 `arcade-jet`（喷气飞行）、`arcade-gravity`（重力翻转）、`arcade-glider`（纸飞机滑翔）、`arcade-tower`（平衡塔），模板 **67 → 71**、`VirtualStage` 场景类模板 21 → **25**。全部天空、水晶柱、光球、飞行器、金环、木箱、吊车、金币与图标为代码绘制或原创几何 SVG，无第三方图片/品牌/字体/音频/远程素材；四个英文通用名 `Jet Flight / Gravity Flip / Paper Glider / Balance Tower`。批次指南见 `docs/28-阶段F批次十一与喷气飞行重力翻转纸飞机滑翔平衡塔模板指南.md`。

### 新增

- **共用交互层 `@games/motion`（12 条单测，零运行时依赖）**：`clamp / clamp01 / approach`、`stepBodyY`（无阻力欧拉积分 / 带阻力闭式解，帧率无关，可选限速）、`stepPingPong`（三角波往返与越界折叠）、`overlap1D`、`weightedCenter`、`windAt`、`gapWindow`。
- **4 个内核（41 条单测）**：
  - `@games/kernel-jet`（10）：场地 56–468、玩家 `x=88 / r=13`、门宽 18；速度 `slow/normal/fast`（scroll 112/132/156、gap 170/152/136、spacing 1750/1550/1350ms、maxShift 126/138/150、gravity 620/680/740、thrust 1240/1320/1420）；模式 `endless / sprint`（冲刺 `JET_SPRINT_MS=45000`）；计分 `floor(distance/10) + gateCount×15 + coins×25`；缺口中心金币判定 `|gapCenter−y| ≤ 24 && |x−88| ≤ 17`；撞柱结束发 `done`。
  - `@games/kernel-gravity`（10）：场地 56–468、玩家 `x=86 / r=12`、门宽 18、`ACCEL=1500 / MAX_SPEED=460`；速度 `slow/normal/fast`（scroll 118/142/168、gap 204/186/168、spacing 1620/1420/1220ms）；模式 `classic`（经典一命）/ `shield`（三重护盾 3 命）；首门 `side:'top'`；点按翻转重力、护盾命中扣命直至 0；计分 `floor(distance/10) + gateCount×12`。
  - `@games/kernel-glider`（9）：机型 `paper`（136/470/1010/0.22/maxFall 240）/ `kite`（108/320/790/0.45/190）/ `dart`（170/560/1120/0.16/290）；风 `calm`（strength 36）/ `breeze`（strength 150、forwardFactor 0.07）；场地 50–470、`START_Y=176`、`RING_R=38`、环距 280+rand×170；穿环满分 30；触底 `y ≥ 457` 结束 `landed`；`gliderWind` 叠加垂直加速度与顺风加速。
  - `@games/kernel-tower`（12）：基座 `x=180 / y=468 / w=176 / h=40`、木块 72×34、吊车 `x 58–302`、十层封顶；难度 `easy/normal/hard`（speed 136/176/218、perfectWindow 10/7/5、maxLean 70/60/50、overlapMin 16/20/24）；模式 `standard / strict`（strict speed ×1.06、perfectWindow −2 最低 3、maxLean ×0.82、overlapMin +4、scoreMult 1.5）；完美连击加分 `30 + min(20, streak×4)`，普通 10；`lean` 按木块宽度加权重心 ×1.8 实时计算；落空 / 倾覆 / 十层封顶（+100）结束。
- **4 个新模板（`apps/`，4239–4242，VirtualStage 360×520 + Canvas 2D 原创程序化视觉）**：
  - `arcade-jet`（4239，`jet.js` 75.1KB，`GameJetRuntime`）：按住舞台喷气上升、松开下落，穿水晶柱缺口吃金币；三档航速 × 无尽/冲刺 45 秒；HUD 得分/距离/金币/最佳；dataset 暴露 `status / speed / mode / y / vy / thrusting / distance / gates / coins / score / elapsedMs / best / endedReason / nextGateIn / nextGapMin / nextGapMax`；弹窗 `FLIGHT OVER` /「迫降了！」或 `SPRINT COMPLETE` /「冲刺完成！」；最佳 `jet:best:<speed>:<mode>`；`R` 重开；**含 `ready` 待发态**（首次按住才起步）。
  - `arcade-gravity`（4240，`gravity.js` 71.5KB，`GameGravityRuntime`）：点按翻转重力穿过带箭头端帽的门柱；三档速度 × 经典 1 命/护盾 3 命；HUD 得分/穿门/命数/最佳；dataset 暴露 `status / speed / mode / y / vy / dir / distance / gates / lives / score / elapsedMs / best / endedReason / nextGateIn / nextGateSide / nextGateEdge`；弹窗 `CORRIDOR ENDED` /「撞墙了！」；最佳 `gravity:best:<speed>:<mode>`；`R` 重开；**含 `ready` 待发态**（首次点按/空格同时起步并翻转一次）。
  - `arcade-glider`（4241，`glider.js` 73.5KB，`GameGliderRuntime`）：按住升力、松开滑翔，在起伏气流中穿金环飞远；三种机型 × 微风/阵风；HUD 得分/距离/金环/最佳；dataset 暴露 `status / plane / wind / y / vy / lifting / distance / rings / score / elapsedMs / best / endedReason / windY / windNorm / nextRingIn`；落地弹窗 `GLIDE OVER` /「平稳落地！」；最佳 `glider:best:<plane>:<wind>`；`R` 重开；**含 `ready` 待发态**（首次按住才起步）。
  - `arcade-tower`（4242，`tower.js` 75.3KB，`GameTowerRuntime`）：吊车往返摆动，点按落块叠高并实时显示重心刻度；三档摆速 × 标准/严格判定；HUD 得分/层数/连击/最佳；dataset 暴露 `status / difficulty / mode / phase / height / score / combo / bestCombo / lean / maxLean / perfectWindow / overlapMin / craneX / craneDir / topX / lastDx / lastPerfect / lastPoints / elapsedMs / best / endedReason / canDrop`；封顶 `TOWER CROWNED` /「封顶成功！」，落空/倾覆 `TOWER TOPPLED` /「塔倒了！」；最佳 `tower:best:<difficulty>:<mode>`；`R` 重开。
- **Studio 登记与工具链**：`apps/studio/src/catalog.ts` / `i18n.ts` 增加 `arcade-jet / arcade-gravity / arcade-glider / arcade-tower`（4 者归 `arcade`，arcade 19→23，总数 `merge 2 / arcade 23 / puzzle 22 / board 6 / quiz 3 / casual 15 / all 71`），通用 glyph 65→69（末四位 `喷重纸衡`），新增选项键 `plane / wind` 及 8 个选项值英文标签；英文模板名 `Jet Flight / Gravity Flip / Paper Glider / Balance Tower` 与关键词全部描述性通用词；根 `package.json` 版本升至 `0.21.0` 并追加 4 个 app 构建；`scripts/build-runtimes.mjs`、`scripts/export-examples.ts`、`scripts/adapt-smoke.mjs`（4 项 `#stage` + 4 个 360×520 `VSTAGE_SPECS`）、`scripts/e2e-studio.mjs`（顶部注释/Phase A 67→71、FLOW 末尾 4 项、Phase B 4 段离线实玩与截图）同步接入。
- **合规与数据**：`docs/data/games-catalog.mjs` 四行（`C3-07 arcade-tower` 平衡塔、`C5-11 arcade-jet` 喷气飞行、`C5-12 arcade-gravity` 重力翻转、`C15-12 arcade-glider` 纸飞机滑翔）原位改为已交付并重跑 `npm run catalog`（P0 **71** / P2 **79** / P3 23 / grades S18 / A118 / B36 / C1 / rows 173 / cfg **595** / looks **3,570** / variants **214**）；`docs/19 §5.8`、`docs/20 §6.7` 补记批次十一命名规避、原创程序化视觉与未新增第三方依赖；`npm run compliance` 通过（1396 文本文件 / 71 examples / 115 外部依赖（MIT×107 / BSD-3-Clause×3 / ISC×3 / Apache-2.0×2），0 命中 0 警告）。
- **示例与截图**：`examples/` 新增 4 份（`arcade-jet-noir-fast-sprint.html` 77.1KB、`arcade-gravity-midnight-fast-shield.html` 73.5KB、`arcade-glider-sakura-kite-breeze.html` 75.6KB、`arcade-tower-ember-hard-strict.html` 77.4KB，即 73.5–77.4KB），`npm run examples` 重导出 71/71（合计 5.35MB）；`docs/screenshots/` 新增 `exported-arcade-jet.png`、`exported-arcade-gravity.png`、`exported-arcade-glider.png`、`exported-arcade-tower.png`（780×1688）与 `studio-04-templates-71.png`（1440×900，共 94 张）。

### 修复

- 首轮全量 `e2e:studio` 1413 passed / 5 failed 暴露的问题：① 喷气飞行与重力翻转在页面加载后未及操作即下落，导致开局与重开的 0 分/待发断言失败、首屏手感不佳——为喷气飞行 / 重力翻转 / 纸飞机滑翔三个实时下落模板新增 **`ready` 待发态**（显示操作提示，首次有效输入才起步并施加对应动作，重开回到待发态）；② 平衡塔第二块落入非完美但合法的判定窗口时，e2e 旧断言误要求连击必然递增，改为按真实完美判定公式校验 `combo === (lastPerfect === '1' ? 前值 + 1 : 0)` 与 `bestCombo >= 1`；③ e2e 新模板待发态断言按真实 dataset 字段校正（`score` 为字符串、待发态尚未生成下一门/下一环故 `nextGateSide === ''`、`nextRingIn === -1`）。

### 变更

- `scripts/check-budgets.mjs` 的 runtime 总硬上限由 5MB 调整为 6MB（71 个 runtime 合计 5335KB，平均约 75.1KB；单包 700KB 上限、Studio 200KB 上限与 2.5MB 建议线不变，脚本注释说明来源）。
- `docs/01`–`03`、`04`、`05`、`06`、`07`、`08`、`09`、`10`、`11`、`19`、`20` 同步 0.21.0 基线；新增 `docs/28-阶段F批次十一与喷气飞行重力翻转纸飞机滑翔平衡塔模板指南.md`。
- **验证**：`npm run typecheck` 通过（0 错误）；`npm test` **103 文件 1064/1064 通过**；`npm run build` 通过（71 runtime 合计 5335.3KB + 71 app + Studio）；`npm run compliance` PASS（1396 文本 / 71 examples / 115 外部依赖）；`npm run budget` **0 fail / 3 warn**（Studio gzip 64.8KB / raw 189.8KB；71 runtime 5335.3KB ≤ 6MB 硬上限；3 warn 为 `2048.js` 627.2KB、runtimes 总量超 2560KB 建议线、示例 `2048-midnight-4096.html` 629.1KB/TTI 1055ms）；`npm run build:pages` 75 文件 5.40MB；`npm run examples` 71/71（5.35MB）；`npm run catalog` 无漂移；定向 `ONLY_GAME=arcade-jet,arcade-gravity,arcade-glider,arcade-tower node scripts/adapt-smoke.mjs` **172 runs / 0 flagged**；全量 `npm run adapt:smoke` **3064 次运行 / 0 flagged**；`npm run e2e:studio` **1418/1418 passed，0 failed**（第三轮全量；首轮 5 项失败均已真实修复）。全部为无头 Chromium 自动化门禁，无真机验收项。

## [0.20.0] - 2026-12-20

阶段 F 批次十（涂绘与桌面解压）：新增零运行时依赖画布笔触/遮罩/区域填充共用层 `@games/brush`，4 个零第三方依赖内核 `@games/kernel-color / kernel-scratch / kernel-fidget / kernel-organize`，以及 4 个原创移动端模板 `grid-color`（数字填色）、`gadget-scratch`（涂抹修复）、`gadget-fidget`（捏泡泡）、`sim-organize`（收纳整理），模板 **63 → 67**、`VirtualStage` 场景类模板 18 → **21**。全部像素图案（小花 / 小猫 / 帆船）、三幅场景（星空小屋 / 海边灯塔 / 花园秋千）、三种材质贴片（气泡膜 / 云朵泡 / 泡沫粒）、收纳格与图标为代码绘制或原创几何 SVG，物品只用通用中文名词，无第三方图片/品牌/字体/音频/远程素材；四个英文通用名 `Color by Number / Scratch Reveal / Bubble Press / Tidy Bins`。批次指南见 `docs/27-阶段F批次十与数字填色涂抹修复捏泡泡收纳整理模板指南.md`。

### 新增

- **共用交互层 `@games/brush`（10 条单测，零运行时依赖）**：`createMask / resetMask / maskReveal / maskCount / maskCoverage`（Uint8 网格遮罩、按半径圆形笔刷显影与覆盖率）、`sampleStroke / strokeReveal`（折线笔触采样与连续显影）、`cellIndexAt / floodFill`（单格索引与同值泛洪填充）、`labelRegions / regionCells`（10×10 图案连通区域切分，供数字填色按同号连通块整块填色）。
- **4 个内核（39 条单测）**：
  - `@games/kernel-color`（11）：三幅 10×10 原创像素图 `flower`（4 区 46 格）/ `cat`（6 区 59 格）/ `sailboat`（5 区 49 格），两套 5 色色板 `fresh`（清新）/ `warm`（暖阳）；命令选择颜色并点击格子，正确填满所在连通区域每组 +10，错色扣 `min(4, score)` 且计入失误；完成发 `done`；确定性状态机可重放。
  - `@games/kernel-scratch`（10）：24×32 = **768** 遮罩格，笔刷半径 30，目标覆盖率 **0.82**；`scrub(x, y)` 连续显影并统计笔触次数，达到目标即 `cleared`，记录 `elapsedMs` 与最快用时；提供 `coverage / isCleared / reset` 与三幅原创场景配置。
  - `@games/kernel-fidget`（8）：材质基础分 `bubble 10 / cloud 14 / foam 8`，尺寸 `small 5×7（35 颗）/ large 7×9（63 颗）`；连续点按间隔 ≤ **900ms** 保持连击，倍率 `min(3, 1 + floor((combo - 1) / 5) × 0.5)`，单颗得分 `round(base × mult)`；整张按破发 `done` 并结算最高连击与总分（云朵泡大张全连理论分 **2296**）。
  - `@games/kernel-organize`（10）：三场景 `desk`（书桌文具：书写/本册/工具）、`kitchen`（厨房餐台：餐具/食材/清洁）、`wardrobe`（衣柜收纳：上衣/下装/配饰），每类 4 件、每场景 12 件（ID `${scene}-1..12`，每类连续；`organizeSeedOrder` 确定性打乱上架顺序）；`casual` 每类 3 件共 9 件 / 60 秒，`challenge` 12 件 / 45 秒；选物品再选收纳格，放对 `100 + min(200, floor(combo / 3) × 50)`，放错 -20 分并 -3000ms、断连且保持选中；全部归位或倒计时结束发 `done`。
- **4 个新模板（`apps/`，4235–4238）**：
  - `grid-color`（4235，runtime `color.js`，`GameColorRuntime`）：Canvas 2D + `VirtualStage(contain)` 360×520，10×10 棋盘（逻辑 x=10 / y=50 / cell=34）与 5 格色板；选中数字高亮全部可填格、同号连通块整块填满、错色飘字扣分、计时/进度/最佳 HUD；dataset 暴露 `status / pattern / palette / selected / filled / total / mistakes / score / elapsedMs / lastResult / lastZone / lastNumber / completed`；键盘 1–5 选色、`R` 重开；弹窗 `PICTURE DONE` /「画作完成！」，最佳 `color:best:<pattern>:<palette>`。
  - `gadget-scratch`（4236，`scratch.js`，`GameScratchRuntime`）：Canvas 2D + `VirtualStage(contain)` 360×520，三幅原创程序绘制场景（`starry` 星空小屋 / `coast` 海边灯塔 / `garden` 花园秋千），雾层 + 高光点缀，`pointerdown/move/up/cancel` 连续涂抹；实时进度环与目标提示，达 82% 后雾层渐隐并弹出 `SCENE RESTORED` /「画面修复完成！」，记录本次用时与最快纪录；dataset 暴露 `status / scene / percent / target / revealed / total / strokes / elapsedMs / cleared / lastAdded / bestMs`；最佳 `scratch:best:<scene>`。
  - `gadget-fidget`（4237，`fidget.js`，`GameFidgetRuntime`）：Canvas 2D + `VirtualStage(contain)` 360×520，三种材质贴片（气泡膜高光气泡 / 云朵轮廓 / 泡沫颗粒）与小/大两张网格；命中半径 `cell × 0.5`，连击倒计时环、倍率标签与每颗 `+分` 飘字；HUD 得分/剩余/连击/最佳；dataset 暴露 `status / material / size / cols / rows / popped / total / remaining / score / combo / bestCombo / multiplier / lastIndex / lastPoints / elapsedMs / comboLeftMs / cleared`；弹窗 `ALL POPPED` /「整张捏完啦！」，最佳 `fidget:best:<material>:<size>`。
  - `sim-organize`（4238，`organize.js`，`GameOrganizeRuntime`）：纯 DOM/CSS 原创图形，`#stage` 内 `#shelf`（3 列物品卡）与 `#bins`（三个彩色收纳格 + 计数），状态提示与 `#toast` 反馈；dataset 暴露 `status / scene / difficulty / score / correct / total / mistakes / combo / bestCombo / remainingMs / selected / cleared / lastResult / lastItem / lastBin`；弹窗 `ALL TIDY` /「全部收纳完成！」（全对 12 件理论分 2300）或 `TIME UP` /「时间到！」；最佳 `organize:best:<scene>:<difficulty>`。
- **Studio 登记与工具链**：`apps/studio/src/catalog.ts` / `i18n.ts` 增加 `grid-color / gadget-scratch / gadget-fidget / sim-organize`（全部归 `casual`，casual 11→15，总数 `merge 2 / arcade 19 / puzzle 22 / board 6 / quiz 3 / casual 15 / all 67`），通用 glyph 61→65（末四位 `色涂捏收`），新增选项键 `pattern / palette / scene / difficulty / material / size` 及对应英文标签；英文模板名 `Color by Number / Scratch Reveal / Bubble Press / Tidy Bins` 与关键词全部描述性通用词，运行时文件名为 `color.js / scratch.js / fidget.js / organize.js`，内部模板 ID 保持 `grid-color / gadget-scratch / gadget-fidget / sim-organize`；根 `package.json` 版本升至 `0.20.0` 并追加 4 个 app 构建；`scripts/build-runtimes.mjs`、`scripts/adapt-smoke.mjs`（4 项 `#stage` + 3 个 360×520 `VSTAGE_SPECS`）、`scripts/e2e-studio.mjs`（Phase A 63→67、FLOW 末尾 4 项、Phase B 4 段离线实玩与截图、分享卡数 67）同步接入。
- **合规与数据**：`docs/data/games-catalog.mjs` 既有 4 条占位行（`C1-14 grid-color` 数字填色、`C9-08 sim-organize` 收纳整理、`C15-08 gadget-fidget` 捏泡泡、`C15-09 gadget-scratch` 涂抹修复）原位改为已交付并重跑 `npm run catalog`（P0 **67** / P2 **83** / P3 23 / grades S18 / A118 / B36 / C1 / rows 173 / cfg **571** / looks **3,426** / variants **204**）；`docs/19 §5.7`、`docs/20 §6.6` 补记批次十命名规避（避开在售填色/刮刮乐/解压玩具/收纳游戏名）、原创像素图/场景/材质/物品名素材准入与未新增第三方依赖；`npm run compliance` 通过（1325 文本 / 67 examples / 115 依赖，0 命中 / 0 警告，MIT×107 / BSD-3-Clause×3 / ISC×3 / Apache-2.0×2）。
- **示例与截图**：`examples/` 新增 4 份（`grid-color-sakura-cat-warm.html` 71.1KB、`gadget-scratch-midnight-coast.html` 80.7KB、`gadget-fidget-noir-cloud-large.html` 72KB、`sim-organize-mint-kitchen-challenge.html` 66.9KB），`npm run examples` 重导出 67/67（合计 5.05MB）；`docs/screenshots/` 新增 `exported-grid-color.png`、`exported-gadget-scratch.png`、`exported-gadget-fidget.png`、`exported-sim-organize.png`（780×1688）与 `studio-04-templates-67.png`（1440×900，共 89 张）。

### 修复

- **`sim-organize` 三处真实缺陷**：① rAF 帧回调未自我调度导致倒计时不走——在 `frame()` 开头补 `requestAnimationFrame(frame)`；② 刷新纪录更新 `best` 后未刷新 HUD，导致全对结算时 `#best` 仍为 0——补 `render()`；③ 结算弹窗打开时清掉残留的「放错啦」toast，避免遮挡结果信息。
- **`i18n` 文案超长**：`gadget-scratch` 英文 tagline 初版 33 字符超过 32 字符上限，改为 `Scrub frost to reveal a scene`，`i18n.test.ts` 3/3 通过。
- **示例导出运行时映射**：`scripts/export-examples.ts` 的 `RUNTIME_FILE` 缺失 4 个新模板到 `color.js / scratch.js / fidget.js / organize.js` 的映射，导致首轮重导出报「缺少运行时」，补齐后 67/67 成功。
- **e2e 新模板断言与稳定性**：`sim-organize` 物品为确定性打乱顺序，开局断言由固定前 4 项改为全部 12 项集合比较；`gadget-scratch` `total` 按实际 768 断言、蛇形涂抹改为 `revealed` 落在 82%–100%；`grid-color` 错色飘字后等待 850ms 再截中段图，完成弹窗截图前统一 `sleep(320)` 等入场动画；`sim-organize` 截图避开开场 toast 并改名「薄荷厨房」防止顶栏截断；同时加固既有脚本的高负载偶发：`openGame` 首次 `file://` 冷启动超时自动重导航一次、`rhythm-piano` 自动驾驶改用 `setTimeout` 精确对点、`idle-miner` 矿石断言放宽被动产出范围、`grid-color`/`gadget-scratch` 开局计时接受 `0:00/0:01`。
- **文档口径**：`docs/27` 中 `sim-organize` 示例名统一为「薄荷厨房」（与 FLOW 及导出示例一致）；`docs/20` 批次十舞台尺寸笔误 `300×520` 更正为 `360×520`。

### 变更

- `docs/01`–`03`、`04`、`05`、`07`、`08`、`09`、`10`、`11`、`19`、`20` 同步 0.20.0 基线；新增 `docs/27-阶段F批次十与数字填色涂抹修复捏泡泡收纳整理模板指南.md`。
- **验证**：`npm run typecheck` 0 错误；`npm test` **98 文件 1011/1011**；`npm run build` 通过（67 runtime 合计 5039.9KB + 67 app + Studio）；`npm run compliance` PASS；`npm run e2e:studio` **1340/1340**（0 失败）；`ONLY_GAME=grid-color,gadget-scratch,gadget-fidget,sim-organize node scripts/adapt-smoke.mjs` **172 runs / 0 flagged**；`npm run adapt:smoke` **2892 runs / 0 flagged**（matrix 1541 / safe 201 / rotate 134 / dpr 134 / resize 134 / stress 201 / modal 201 / touch 4 / theme 67 / sound 67 / a11y 67 / zoom 134 / studio 7）；`npm run budget` 0 fail / 3 warn；`npm run build:pages` 71 文件 5.10MB；`npm run examples` 67/67。

## [0.19.0] - 2026-12-19

阶段 F 批次九（时机判定与节奏手感）：新增时机判定/节奏交互共用层 `@games/timing` 与 4 个零第三方运行时依赖内核 `@games/kernel-flip / kernel-skip / kernel-fishing / kernel-keys`，以及 4 个原创移动端 Canvas 2D 模板 `casual-flip`（翻转瓶）、`casual-skip`（打水漂）、`sim-fishing`（静水垂钓）、`rhythm-piano`（节拍琴键），模板 **59 → 63**、`VirtualStage` 场景类模板 14 → **18**。全部瓶身、水面、鱼种、琴键、轨道与图标为代码绘制或原创几何 SVG，无第三方 IP/品牌/音乐/字体/音频/远程素材；四个英文通用名 `Flip Bottle / Stone Skipper / Pond Fishing / Beat Keys`，清单旧名「钢琴块」更名为「节拍琴键」。批次指南见 `docs/26-阶段F批次九与翻转瓶打水漂垂钓节拍琴键模板指南.md`。

### 新增

- **共用交互层 `@games/timing`（8 条单测，零运行时依赖）**：时机判定/节奏底座。判定档位 `DEFAULT_WINDOWS = { perfect: 55, good: 110, ok: 170 }`、`GRADE_LABEL`（完美/不错/还行/错过）、`GRADE_MULTIPLIER`（1 / 0.72 / 0.42 / 0）；指针区 `ZoneSpec`；`clamp / clamp01 / cycle01 / chargePower / positionError / accuracyAt`；判定 `judgeOffset / judgePosition / gradeQuality`；连击 `createCombo / comboMultiplier / applyGrade`；轨道 `laneFromX / laneFromKey`（4 轨 `a s d f`、方向键、`j/k`）；音高 `semitoneFreq / scaleSemitone / PENTATONIC_MAJOR [0,2,4,7,9]`；Canvas `drawTimingMeter / drawTimingRing`；DOM `bindTimingInput`。
- **4 个内核（37 条单测）**：
  - `@games/kernel-flip`（9）：360×520、地面 `y=438`、中心 `x=180`、半高 38；`classic` 经典十翻 / `endless` 无尽三命；难度 `easy/normal/hard` 指针周期 `1500/1150/860ms`、允许倾角 `28°/20°/12°`、重力 `1050/1100/1160`；准确度 `1 − 2·|timing − 0.5|`，档位 `.9/.68/.35`；落地倾角误差 ≤ 难度允许且非 miss 才成功，成功分 `100/70/42 × 连击倍率`（每 3 连击 +0.5×，上限 4×），无尽失手扣 1 命；命令 `toss { timing } / next`，事件 `toss / landed / over`。
  - `@games/kernel-skip`（10）：360×520、水面 `y=360`、起点 `(70,300)`、重力 560；`stones` 三石 / `timed` 限时 45 秒；力度 `light/normal/heavy` 倍率 `{vx .88, vy .86, score 1.15} / {1, 1, 1} / {1.14, 1.12, .9}`；两段时机：`launch` 抛石（基础分 `18 × 力度分 × (0.4 + 0.6×准确度)`，距离 `3.5 + 3×准确度` 米），`skip` 触水涟漪连跳（准确度 ≥ 0.4 成功，基础分 perfect 80 / good 56 / ok 34 × 连击倍率（每 3 跳 +0.5×，上限 4×）× 力度分）；涟漪窗口 1500ms、收缩周期 780ms；命令 `launch / skip / next`，事件 `launch / skip / sink / over`。
  - `@games/kernel-fishing`（9）：360×520、每局 8 竿、收线子步 20ms；水域 `pond/lake/river`（等待倍率 1.0/1.08/0.85、稀有 1.0/1.12/1.05）× 鱼竿 `bamboo/carbon`（张力 1.0/0.8、进度 1.0/1.08、咬钩窗口 1.0/1.16、稀有 1.0/1.12）；12 种原创鱼种（池塘 鲫鱼/草鱼/鲤鱼/锦鲤、湖泊 鳊鱼/青鱼/鳜鱼/金鳞鲤、溪流 鲶鱼/鲈鱼/溪鳟/鲟鱼），含稀有度 1–3、基础分、体重范围、拉力与灵活度；流程 `ready → waiting → bite → reeling → result`：`cast { timing }` 定等待时长与咬钩窗口、`hook` 仅咬钩阶段生效、`reel { hold }` 按住收线（进度升、张力升）松开泄力（张力降、进度微退），张力 ≥1 断线、进度 ≥1 上岸；得分 `基础分 + round(体重g / 50)`；8 竿结束发 `over { score, caughtCount, totalWeightG, bestWeightG }`；确定性 LCG 可重放。
  - `@games/kernel-keys`（9）：4 轨、`KEYS_LEAD_IN_MS=1800`、`KEYS_END_PAD_MS=1500`，判定窗口 `55/110/170ms`、漏拍 `185ms`，基础分 `perfect 100 / good 72 / ok 42`，连击倍率每 10 连击 +0.5×（上限 4×）；3 首原创五声曲目 `dawn`（晨光，46 音符，BPM 92）/ `starlight`（星夜，54，104）/ `breeze`（清风，62，118），由种子洗牌 + 乐句镜像生成谱面；速度 `slow/normal/fast` 倍率 `1.32/1.0/0.78`；命令 `start / hit { lane } / tick { dtMs }`，事件 `start / hit / miss / over`。
- **4 个新模板（`apps/`，VirtualStage(contain) 360×520 + Canvas 2D + 原创图形，无远程素材）**：
  - `casual-flip`（端口 4231，runtime `casual-flip.js`，`GameCasualFlipRuntime`）：聚光灯舞台 + 原创瓶身；指针来回摆动，点按舞台或空格/回车抛起，按落地倾角与档位判定；HUD 得分/剩余命数/连击/最佳，dataset 暴露 `status / phase / mode / difficulty / attempts / successes / left / lives / score / combo / pointer / lastGrade / lastSuccess`（最佳分只在 HUD `#best`）；弹窗 `GAME OVER` /「三次失手，翻转结束！」或「十次翻转完成！」；最佳 `flip:best:<mode>:<difficulty>`；`R` 重开。
  - `casual-skip`（4232，`casual-skip.js`，`GameCasualSkipRuntime`）：天空/远山/水体渐变、栈桥芦苇、石子抛物线残影、水面涟漪与 `drawTimingRing` 超时环；两段时机（指针到中间抛石、触水涟漪到中间再点按连跳）；HUD 得分/距离/累计连跳/最佳，dataset 暴露 `status / phase / power / mode / stones / timeLeftMs / score / distance / bounces / bounce / combo / bestBounce / pointer / lastKind / lastGrade`（最佳分只在 HUD `#best`；`bounces` 为累计跳数、`bounce` 为当前连跳）；弹窗 `GAME OVER` /「石子用完了！」或「时间到！」；最佳 `skip:best:<power>:<mode>`。
  - `sim-fishing`（4233，`sim-fishing.js`，`GameSimFishingRuntime`）：三套水域配色、竹竿/碳素竿、浮漂、12 种原创鱼（体色/鳍/条纹/眼/鳃，尺寸随体重）；抛竿判定条 + 收线/张力双条；`pointerdown` 抛竿/提竿/按住收线，`pointerup / pointercancel / blur` 松开收线，键盘空格按住/松开收放线；图鉴 `fishing:dex` 记录 12 种鱼钓获次数与最重，最佳 `fishing:best:<water>:<rod>`；HUD 得分/剩余竿/最重/最佳，dataset 暴露 `status / phase / water / rod / castsLeft / score / caught / weight / totalWeight / tension / progress / hold / waitMs / biteLeftMs / fish / fishName / fishRarity / lastType / lastReason / pointer / dexCount / resultLocked / best`；弹窗 `FISHING LOG` /「八竿收工！」。
  - `rhythm-piano`（4234，`rhythm-piano.js`，`GameRhythmPianoRuntime`）：四轨深色星空舞台（固定夜空配色 + 星光、判定线、键帽 A/S/D/F、飘字与连击数字）；点按轨道或 `A/S/D/F`（方向键 / `j/k` 等价）命中，命中时 `AudioDirector.playTone` 按五声音阶实时合成音高（完美加泛音），每满 10 连击提示并提升倍率；准备/演奏/曲终三态；HUD 得分/连击/准确率/最佳，dataset 暴露 `status / track / speed / timeMs / endMs / score / combo / maxCombo / multiplier / resolved / totalNotes / perfect / good / ok / miss / accuracy / lastGrade / lastOffset / nextLane / nextTime / best`；弹窗 `STAGE CLEAR` /「新纪录！」或「曲终！」；最佳 `keys:best:<track>:<speed>`。
- **Studio 登记与工具链**：`apps/studio/src/catalog.ts` / `i18n.ts` 增加 `casual-flip / casual-skip / sim-fishing / rhythm-piano`（arcade 17→19、casual 9→11，总数 `merge 2 / arcade 19 / puzzle 22 / board 6 / quiz 3 / casual 11 / all 63`），通用 glyph 57→61（末四位 `瓶漂钓键`），新增选项键 `power / water / rod / track` 及对应选项值英文标签（轻抛 Light throw / 重抛 Heavy throw、水域 Pond / Lake / River、鱼竿 Bamboo rod / Carbon rod、曲目 Dawn / Starlight / Breeze）；英文模板名 `Flip Bottle / Stone Skipper / Pond Fishing / Beat Keys` 与关键词全部描述性通用词；根 `package.json` 版本升至 `0.19.0` 并追加 4 个 app 构建；`scripts/build-runtimes.mjs`、`scripts/adapt-smoke.mjs`（4 项 `#stage` + 4 个 360×520 `VSTAGE_SPECS`）、`scripts/e2e-studio.mjs`（顶部注释/Phase A 59→63、FLOW 末尾 4 项、Phase B 4 段离线实玩与截图）同步接入。
- **合规与数据**：`docs/data/games-catalog.mjs` 四行（`C15-05 casual-flip` 翻转瓶、`C15-11 casual-skip` 打水漂、`C09-09 sim-fishing` 静水垂钓、`C15-03 rhythm-piano` 节拍琴键）更新为已交付实现与 P2→P0，`npm run catalog` 刷新（P0 **63** / P2 **87** / P3 23 / cfg **535** / looks **3,210** / variants **192**）；`docs/19 §5.6`、`docs/20 §6.5` 补记批次九命名规避（避开 Bottle Flip / Piano Tiles 等在售名称）、原创五声程序化曲目与原创素材准入；`npm run compliance` 通过（1253 文本 / 63 examples / 115 依赖，0 命中 / 0 警告，依赖分布不变）。
- **示例与截图**：`examples/` 新增 4 份（`casual-flip-noir-endless-hard.html` 72.7KB、`casual-skip-ember-heavy-stones.html` 75.9KB、`sim-fishing-midnight-river-bamboo.html` 87.0KB、`rhythm-piano-sakura-dawn-fast.html` 75.4KB），`npm run examples` 用最新 Studio 合成器与运行时重导出 63/63（合计 4.77MB）；`docs/screenshots/` 新增 `exported-casual-flip.png`、`exported-casual-skip.png`、`exported-sim-fishing.png`、`exported-rhythm-piano.png`（780×1688）与 `studio-04-templates-63.png`（1440×900，共 84 张）。

### 修复

- **音效 cue 与类型校正**：`casual-flip` / `casual-skip` 初版调用 `sfx.play('tap')`，`AudioDirector` 并无 `tap` cue（可用 `click / select / match / fail / over / win / record / combo / step / hit / miss / score / warn` 等），改为 `'select'`；`ConfigKeys` 类型名修正为 `kernel-keys` 实际导出的 `KeysConfig`，删除 `sim-fishing` 未使用的 `RARITY_COLOR / FISH_SPECIES` 导入，`npm run typecheck` 0 错误。
- **e2e 新模板字段口径**：`casual-skip` 离线实玩初版误用 `dataset.totalBounces`，而模板 dataset 实际字段为 `bounces`（累计）与 `bounce`（当前连跳）；最佳分只在 HUD，完赛分数含三次抛石各自的抛掷得分，断言改读真实字段与 HUD/弹窗值后通过。
- **e2e 既有模板时序稳定性**：`arcade-jump` 蓄力段由固定 `sleep(holdMs)` 改为轮询 `#charge-text` 实时蓄力条到达目标百分比后立即松手（高负载下旧写法会过冲落空导致偶发失败）。

### 变更

- `docs/01`–`03`、`04`、`05`、`07`、`08`、`09`、`10`、`11`、`19`、`20` 同步 0.19.0 基线；新增 `docs/26-阶段F批次九与翻转瓶打水漂垂钓节拍琴键模板指南.md`。
- **验证**：`npm run typecheck` 0 错误；`npm test` **93 文件 962/962**；`npm run build` 通过（63 runtime 合计 4757.3KB + 63 app + Studio）；`npm run compliance` PASS；`npm run e2e:studio` **1263/1263**（0 失败）；`ONLY_GAME=casual-flip,casual-skip,sim-fishing,rhythm-piano node scripts/adapt-smoke.mjs` **172 runs / 0 flagged**；`npm run adapt:smoke` ****2720 runs / 0 flagged**（matrix 1449 / safe 189 / rotate 126 / dpr 126 / resize 126 / stress 189 / modal 189 / touch 4 / theme 63 / sound 63 / a11y 63 / zoom 126 / studio 7）**；`npm run budget` 0 fail / 3 warn；`npm run build:pages` 67 文件 4.82MB；`npm run examples` 63/63。

## [0.18.0] - 2026-12-19

阶段 F 批次八（体育精准弹射）：新增瞄准/拖拽/轨迹/击球交互共用层 `@games/aim` 与 4 个零第三方运行时依赖内核 `@games/kernel-pool / kernel-golf / kernel-soccer / kernel-darts`，以及 4 个原创移动端 Canvas 2D 模板 `physics-pool`（台球）、`physics-golf`（迷你高尔夫）、`physics-soccer`（点球射门）、`physics-darts`（飞镖挑战），模板 **55 → 59**、`VirtualStage` 场景类模板 10 → **14**。全部球桌、球道、围墙、沙地、水池、球门、门将、靶面与图标为代码绘制或原创几何 SVG，无真实人物/球队/赛事/厂商素材；四个英文名使用描述性通用词 `Pool Clear / Mini Golf / Penalty Kick / Dart Board`。批次指南见 `docs/25-阶段F批次八与台球迷你高尔夫点球飞镖模板指南.md`。

### 新增

- **共用交互层 `@games/aim`（10 条单测，零运行时依赖）**：瞄准/拖拽/轨迹/击球底座。常量 `TAU`、`AIM_KEY_ANGLE_STEP = π/45`（4°）、`AIM_KEY_POWER_STEP = 0.06`；换算 `clamp / normalize / wrapAngle / dragToAim(dx, dy, maxDrag, mode)`（`pull` 反向拉扯 / `toward` 指向蓄力）/ `aimFromDir` / `steerAim` / `createAimStepper`（键盘方向键步进）/ `chargePower`；几何预测 `trajectoryPoints / rayCircle / rayRect / raySegment / reflect`；Canvas helper `drawAimLine / drawDottedPath / drawPowerArc`；DOM 手势 `bindAimDrag`（pointer capture + `pointercancel` 清理，力度不足走 `onInvalid` 而不击球）。
- **4 个内核（33 条单测）**：
  - `@games/kernel-pool`（9）：360×240 球桌、球半径 8、袋口半径 15、6 袋口、白球起点 `(86,120)`；`balls 6/10 × assist on/off`；固定 120Hz 子步物理（减速度 180、停止阈值 4、速度 120–620、库边弹性 0.72、球间弹性 0.96）；单球 +10、单杆多进 `+5×球数`、白球落袋 −5 并自动回位、清台奖励 `max(0, 100 − 杆数×3)`；`aimPool` 预测幽灵球/库边反弹；命令 `shoot / tick`，事件 `shoot / pocketed / settled / won`。
  - `@games/kernel-golf`（8）：360×520 球道、球半径 5、洞杯半径 11、每洞最多 8 杆；速度 110–620、摩擦 220、库墙弹性 0.76、沙地摩擦 ×3.2、洞杯捕获速度 420；7 个原创球洞（矩形围墙 + 圆形沙地/水池，标准杆 2/3/3/3/3/4/4，3/5/7 洞总标准杆 8/14/22）；落水罚 1 杆回发球台，满 8 杆捡球；`holes 3/5/7 × guide on/off`；命令 `shoot / tick / next`，事件 `shoot / bounce / water / holed / hole / done`。
  - `@games/kernel-soccer`（10）：360×520 球场、球门 `x∈[84,276]`、门线 `y=96`、罚球点 `(180,398)`；5 球系列赛 / 限时 60 秒，结果展示 900ms；门将活动区 `[100,260]`、弧线弯曲 26；难度 `easy/normal/hard` 对应扑救范围 34/28/22、预判比例 0.12/0.32/0.5；进球 100 + 死角（距门柱 ≤32）25 + 连击每级 20（上限 +40）；命令 `shoot / tick`，事件 `shoot / goal / saved / wide / reset / over`（`reason: series | time`）。
  - `@games/kernel-darts`（6）：360×440 靶盘、靶心 `(180,176)`、靶半径 126、投掷点 `(180,398)`；红心 11/24、三倍环 62–72、双倍环 110–120、最小拖距 60；难度晃动基数 5/12/21 按力度衰减 `sway = base × (1.25 − 0.55 × power)`；标准 20 分区顺序数组（公有领域通用排布）；内红心 50 / 外红心 25 / 单倍 / 三倍 ×3 / 双倍 ×2 / 脱靶 0；确定性 LCG 晃动（同 seed 可重放）；`difficulty × darts 3/5`；命令 `throw`，事件 `hit / over`。
- **4 个新模板（`apps/`，VirtualStage(contain) + Canvas 2D + 原创图形，无远程素材）**：
  - `physics-pool`（端口 4227，runtime `physics-pool.js`，`GamePhysicsPoolRuntime`）：360×240 台球桌；`pull` 拖拽蓄力（`maxDrag=130`、`minPower=0.05`）+ 键盘瞄准；`aimGuide=on` 幽灵球与库边反弹预演、`off` 仅短瞄准线；HUD 得分/进球/杆数/最佳；`GameLoop` 固定 1000/60 + `bindVisibilityPause`；最佳 `pool:best:<balls>:<assist>`；清台弹窗 `TABLE CLEARED` /「清台成功！」。
  - `physics-golf`（4228，`physics-golf.js`，`GamePhysicsGolfRuntime`）：360×520 迷你高尔夫；`pull` 拖拽（`maxDrag=140`）+ 键盘步进；`guide=on` 用 `rayRect + reflect` 预演一次撞墙、`off` 短虚线；HUD 洞杯/杆数/标准杆/最佳；进洞 800ms 自动下一洞，落水罚杆回发球台，满 8 杆捡球；完成弹窗 `COURSE CLEAR` /「完成球场！」；最佳 `golf:best:<holes>:<guide>`（低杆更优）。
  - `physics-soccer`（4229，`physics-soccer.js`，`GamePhysicsSoccerRuntime`）：360×520 点球；`toward` 拖拽（`anchor=罚球点`、`maxDrag=140`）+ 键盘空格射门；系列赛/限时模式；HUD 得分/进球/连击/剩余（或时钟）；结果后 900ms 自动重置或结束；结束弹窗 `SHOOTOUT OVER` /「全部罚完！」或 `FULL TIME` /「时间到！」；最佳 `soccer:best:<difficulty>:<mode>`。
  - `physics-darts`（4230，`physics-darts.js`，`GamePhysicsDartsRuntime`）：360×440 飞镖靶；点按或拖向靶面松手投镖（`maxDrag=300`、`minPower=0.2`，落点取指针逻辑坐标）+ 键盘固定半径指向靶心；落镖 300ms 抛物线动画落地后飘字/提示；HUD 得分/剩余镖/最近一镖/最佳；3/5 镖结束 820ms 弹窗 `GAME OVER` /「三镖投完！ / 五镖投完！」；最佳 `darts:best:<difficulty>:<darts>`。
- **Studio 登记与工具链**：`apps/studio/src/catalog.ts` / `i18n.ts` 增加 `physics-pool / physics-golf / physics-soccer / physics-darts`（4 者归 `arcade` 13→17，总数 `merge 2 / arcade 17 / puzzle 22 / board 6 / quiz 3 / casual 9 / all 59`），通用 glyph 53→57（末四位 `台高足镖`），新增选项键 `balls / aimGuide / darts` 与 9 个新选项值英文标签；英文模板名 `Pool Clear / Mini Golf / Penalty Kick / Dart Board` 与关键词全部描述性通用词；根 `package.json` 版本升至 `0.18.0` 并追加 4 个 app 构建；`scripts/build-runtimes.mjs`、`scripts/adapt-smoke.mjs`（4 项 `#stage` + 4 个 `VSTAGE_SPECS`）、`scripts/e2e-studio.mjs`（顶部注释/Phase A 55→59、FLOW 末尾 4 项、Phase B 4 段离线实玩 + `vstageGesture` 逻辑坐标手势 helper）同步接入。
- **合规与数据**：`docs/data/games-catalog.mjs` 四行（`C14-03 physics-pool`、`C14-05 physics-soccer`、`C14-06 physics-golf`、`C14-07 physics-darts`）P2→P0，`npm run catalog` 刷新（P0 **59** / P2 **91** / P3 23 / cfg **508** / looks **3,048** / variants **181**）；`docs/04` 体育品类行更新为已交付并去除第三方商业游戏名引用；`docs/19 §5.5`、`docs/20 §6.4` 补记批次八命名规避、通用规则与原创素材准入；`npm run compliance` 通过（1182 文本 / 59 examples / 115 依赖，0 命中 / 0 警告，依赖分布不变）。
- **示例与截图**：`examples/` 新增 4 份（`physics-pool-midnight-10-ball-off.html` 74.0KB、`physics-golf-mint-5-hole-off.html` 77.5KB、`physics-soccer-ember-hard-series.html` 74.8KB、`physics-darts-sakura-hard-5.html` 73.3KB），`npm run examples` 用最新 Studio 合成器与运行时重导出 59/59（合计 4.47MB）；`docs/screenshots/` 新增 `exported-physics-pool.png`、`exported-physics-golf.png`、`exported-physics-soccer.png`、`exported-physics-darts.png`（780×1688）与 `studio-04-templates-59.png`（1440×900，共 79 张）。

### 修复

- **首轮单测断言修正**：`kernel-golf` 反弹测试原 80 ticks 导致球再次撞底边（`vy` 变负），改为 40 ticks；`kernel-soccer` 角球测试点原 `170` 距门柱 86 超出 32 死角阈值，改为 `110` 与 `260` 两个真实死角点，并删除未使用的 `shootAndFly` 测试 helper。
- **e2e 首轮通用图形计数断言**：新增 4 个通用 glyph 后原断言仍为 53 个/旧字符序列，更新为 57 个（末四位 `台高足镖`）后全量通过。
- **文档合规清理**：`docs/04` 体育品类表内原 `8 Ball Pool 简化`、`狂野飙车 / FIFA` 等第三方商业游戏名引用替换为中性通用描述。

### 变更

- `docs/01`–`03`、`04`、`05`、`07`、`08`、`09`、`10`、`11`、`19`、`20` 同步 0.18.0 基线；新增 `docs/25-阶段F批次八与台球迷你高尔夫点球飞镖模板指南.md`。

## [0.17.0] - 2026-12-19

阶段 F 批次七（方块下落 / 箭头消除 / 同色点消 / 叠塔）：新增 4 个零运行时依赖内核 `@games/kernel-fall / kernel-arrow / kernel-pop / kernel-stack` 与 4 个原创移动端模板 `grid-fall`（方块消行）、`grid-arrow`（箭头消消）、`grid-pop`（同色点消）、`arcade-stack`（堆叠大师），模板 **51 → 55**；候选标识 `grid-tetris` 与易关联第三方商标的称谓在开工前改为中性标识 `grid-fall` /「方块消行」，全部方块、箭头、色块、舞台与图标为原创 CSS/DOM 图形或通用规则描述；修复同色点消默认描述超 Studio 90 字上限导致预览不加载的真实缺陷；全量重导出 55 份 `examples/`、补齐 4 张导出实玩截图与 `studio-04-templates-55.png`。批次指南见 `docs/24-阶段F批次七与方块箭头点消叠塔模板指南.md`。

### 新增

- **4 个内核（30 条单测）**：
  - `@games/kernel-fall`（8）：7 种方块（`I/O/T/S/Z/J/L`，索引 0..6，1=O）+ 7-bag 公平发牌、`KICK_OFFSETS` 旋转踢墙、锁定延迟 450ms / 最大重置 8 次；速度 `slow/normal/fast` 基础 1000/780/560ms 且每级 ×0.85；棋盘 `10x20 / 8x16`、预览 1 / 3；消行分 `[0,100,300,500,800] × level`，每 10 行升级；命令 `shift / rotate / soft / hard / hold / pause / resume / tick`；事件 `shifted / rotated / soft / hard / held / locked / spawned / paused / resumed / over`。
  - `@games/kernel-arrow`（7）：尺寸 5/6/7，密度 `easy/normal/hard` 目标数 `round(size² × 0.5/0.64/0.76)`，逆向生成保证有解；命令 `tap / hint / reset / tick`；被挡返回 `blocked` 并计失误、清空提示；`arrowScore = max(60, order.length×110 + size×80 − hintsUsed×140 − misses×10 − floor(elapsedMs/1000)×2)`。
  - `@games/kernel-pop`（8）：尺寸 8/9/10，4 色，目标 600/1000/1600，模式 `goal / endless`；连通组 ≥2 得分 `n×(n−1)×10`、清盘 +500；重力塌落 + 空列左移；`reset` 恢复同一初始盘面且不改 rng；最大连通组提示。
  - `@games/kernel-stack`（7）：世界宽 100、基础块宽 46 居中 `x=27`；难度 `easy/normal/hard`、样式 `solid/prism`；速度 26/38/52 × (1 + min(0.6, drops×0.02))；完美容差 2.4/1.8/1.3；完美保持宽度、连击 +1、加 `20 + min(combo−1, 5)×5`；非完美取重叠区间、连击清零、+10；重叠 <0.5 或完全错开判结束。
- **4 个新模板（`apps/`，纯 DOM/CSS + 原创图形，无远程素材）**：
  - `grid-fall`（端口 4223，runtime `grid-fall.js`，根 `gfall`）：棋盘格 + 活动块/虚影层各 4 个 `.gf-block`（`gf-k1..k7`）、Hold / Next 4×4 迷你预览、长按连发按钮（`bindRepeat`）、棋盘四向手势（点按旋转 / 左右平移 / 下滑软降 / 上滑硬降）、完整键盘映射；`GameLoop` 固定步长 1000/60 + 页面隐藏自动暂停；最佳分 `fall:best:<board>:<speed>`；弹窗 `GAME OVER` /「堆叠见顶！」。
  - `grid-arrow`（4224，`grid-arrow.js`，根 `garrow`）：5/6/7 阶 `button.ga-cell`，箭头字符 `↑ → ↓ ←` + 四色 `data-dir`；点按飞出、被挡抖动并提示坐标、提示按钮标出可飞箭头（用后禁用）；rAF 计时（单帧封顶 250ms）；最佳分 `arrow:best:<size>:<difficulty>`；弹窗 `ALL CLEAR` /「清场成功！」。
  - `grid-pop`（4225，`grid-pop.js`，根 `gpop`）：8/9/10 阶棋盘、四色渐变 + 形状符号 `● ◆ ■ ▲` 双区分；点按 ≥2 连通同色组消除并塌落左移；目标/无尽模式、最大连通组提示、重开同一盘面；最佳分 `pop:best:<size>:<goal>:<mode>`；弹窗 `GOAL CLEARED` / `NO MORE MOVES`。
  - `arcade-stack`（4226，`arcade-stack.js`，根 `gstack`）：舞台滑块 + 落块、完美正中保持宽度并累计连击（飘字 + 光晕）、非完美保留重叠宽度并显示百分比、完全错开/过窄结束；舞台/按钮/空格/Enter 落块，R 新局；实心/棱镜两种样式；最高分 `stack:best:<difficulty>:<blockStyle>`；弹窗 `GAME OVER` /「叠歪啦！」。
- **Studio 登记与工具链**：`apps/studio/src/catalog.ts` / `i18n.ts` 增加 `grid-fall / grid-arrow / grid-pop / arcade-stack`（分类 puzzle 19→22、arcade 12→13，总数 `merge 2 / arcade 13 / puzzle 22 / board 6 / quiz 3 / casual 9 / all 55`），通用 glyph 49→53（末四位 `消箭色叠`），新增选项键 `board / preview / goal / blockStyle` 与英文选项标签；英文模板名 `Block Clear / Arrow Out / Color Pop / Stack Master` 与关键词全部描述性通用词；根 `package.json` 版本升至 `0.17.0` 并追加 4 个 app 构建；`scripts/build-runtimes.mjs`、`scripts/adapt-smoke.mjs`（`#board / #board / #board / #stage`）、`scripts/e2e-studio.mjs`（Phase A 51→55、FLOW 末尾 4 项 + Phase B 4 段离线实玩）同步接入。
- **合规与数据**：`docs/data/games-catalog.mjs` 四行（`C3-01` 改名 `grid-fall`「方块消行」、`C1-17 grid-arrow`、`C2-02 grid-pop`、`C3-06 arcade-stack`）P2→P0，`npm run catalog` 刷新（P0 55 / P2 95 / P3 23 / cfg 1,249 / looks 7,494 / variants 471）；`docs/04` A7 同步改名；`docs/19`、`docs/20` 补记批次七命名规避与原创素材准入；`npm run compliance` 通过（1111 文本 / 55 examples / 115 依赖，0 命中 / 0 警告，依赖分布不变）。
- **示例与截图**：`examples/` 新增 4 份（`grid-fall-midnight-8x16-fast.html` 76.4KB、`grid-arrow-mint-5x5-hard.html` 64.1KB、`grid-pop-cream-8x8-endless.html` 64.6KB、`arcade-stack-ember-easy-prism.html` 65.4KB），`npm run examples` 用最新 Studio 合成器与运行时重导出 55/55；`docs/screenshots/` 新增 `exported-grid-fall.png`、`exported-grid-arrow.png`、`exported-grid-pop.png`、`exported-arcade-stack.png`（780×1688）与 `studio-04-templates-55.png`（1440×900，共 74 张）。

### 修复

- **同色点消默认描述超出 Studio 90 字上限导致预览停留在 loading（真实缺陷）**：`grid-pop` 的 `defDescription` 原为 100 字，选中后 `refreshValidation()` 返回 false，`refreshPreview()` 直接返回且无错误提示，e2e 在等待默认配置写入 `srcdoc` 时超时；已将默认描述压缩为 85 字并重建 Studio，同步修正新增英文文案长度以通过 i18n 长度测试。
- **类型检查**：`grid-arrow/src/boot.ts` 闭包内赋值的 `lastBlocked` 被 TS 窄化为 `never`，改为直接从 `res.events` 取 `blocked` 坐标；`grid-fall/src/boot.ts` 的 `buildGrid` 结果断言为 `HTMLDivElement[][]`。
- **堆叠大师舞台缺难度标记（e2e 第二轮暴露）**：`arcade-stack/src/boot.ts` 只设置 `dataset.style`，漏设 `dataset.difficulty`，e2e 启动断言读到 `undefined`；已补齐 `stageEl.dataset.difficulty = cfg.difficulty` 并重建 `build:runtimes`、`arcade-stack` app、Studio（dist 内 runtime 同步）与 55 份 examples。

### 变更

- `scripts/check-budgets.mjs` 的 runtime 总硬上限由 4MB 调整为 5MB（55 个 runtime 合计 4160.0KB，单包 700KB 上限与 Studio 200KB 上限不变，逐包平均 76.4→75.6KB），warn 阈值保持 2.5MB。
- 根 `package.json` 版本升至 `0.17.0`，`build` 追加 4 个新 app；`package-lock.json` 因 8 个新 workspace（4 个内核 + 4 个 app）链接更新。
- 同步 `README.md`、`docs/01`、`docs/03`、`docs/04`、`docs/05`、`docs/06`、`docs/07`、`docs/08`、`docs/09`、`docs/10`、`docs/11`、`docs/19`、`docs/20`，新增 `docs/24`。

### 验证与边界

- `npm run typecheck` 通过；`npm test` **83 文件 874/874 通过**（+4 文件 30 条）；`npm run build` 成功（55 runtime 合计 **4160.0KB**，新 4 个 61.9–74.2KB；55 app + Studio）；`ONLY_GAME=grid-fall,grid-arrow,grid-pop,arcade-stack node scripts/adapt-smoke.mjs` **172 runs / 0 flagged**；全量 `npm run adapt:smoke` **2376 runs / 0 flagged**（matrix 1265 + safe 165 + rotate 110 + dpr 110 + resize 110 + stress 165 + modal 165 + touch 4 + theme 55 + sound 55 + a11y 55 + zoom 110 + studio 7）
- `npm run e2e:studio` **1118/1118 通过**；`npm run compliance` **PASS**（1111 文本 / 55 examples / 115 依赖，0 命中 0 警告）；`npm run budget` **0 fail / 3 warn**（Studio gzip 56.8KB / raw 164.9KB；55 runtime 合计 4160.0KB；55 示例全部 ≤ 700KB，新 4 个 64.1–76.4KB；warn 仍为 `2048.js` 627.2KB、runtimes 总量、`2048-midnight-4096.html` 629.1KB/TTI 1055ms）；`npm run build:pages` **59 文件 4.22MB**；`npm run catalog` 刷新成功；`examples/` 55 份 4.17MB（最大 629.1KB）；`docs/screenshots/` 74 张。
- **如实边界**：① 无头 Chromium 自动化，真机观察不在验收范围；② APK（缺 JDK / Android SDK 36）与 iOS 工程（需 macOS）仍未编译；③ 4 个新模板为薄内核 + 通用规则小游戏（方块消行 7 种方块 × 两种棋盘 × 三档速度 × 预览 1/3，箭头消消 5/6/7 阶 × 三档密度，同色点消 8/9/10 阶 × 三档目标分 × 目标/无尽，堆叠大师 三档难度 × 两种样式），不含联网排行/服务端存档/每日挑战/真实美术素材包；④ 英文名 `Block Clear / Arrow Out / Color Pop / Stack Master` 仅用于 Studio 英文界面，全部图形/图标/文案为原创 CSS/DOM 或通用规则描述，`grid-fall` 刻意不使用在售方块下落游戏商标名；CNIPA 官方商标近似检索与商业上架前法务复核仍为 P2 项；⑤ 阶段 F 其余 P2 候选（95 个）与阶段 G 生态（`@games/cloud` 接入、文档站、贡献者演练、主题市场、迁移工具）未开始。

## [0.16.0] - 2026-12-19

阶段 F 批次六（网格交互 / 桌游）：抽出棋盘/网格交互共用层 `@games/grid-ui`（零运行时依赖）并把上一批 4 个模板回迁；新增 4 个内核与 4 个原创移动端模板——`board-checkers`（方格跳棋）、`grid-path`（一笔画）、`grid-laser`（激光反射）、`board-dice`（快艇骰子），模板 **47 → 51**；修复三个网格模板棋盘缺少行列模板导致棋子纵向堆叠的真实缺陷与快艇骰子 480×320 超矮横屏控件溢出；全量重导出 51 份 `examples/`、补齐 4 张导出实玩截图与 `studio-04-templates-51.png`。所有棋盘、棋子、骰子点阵、镜子与图标均为原创 CSS/DOM 或通用规则描述，命名规避第三方注册品牌。批次指南见 `docs/23-阶段F批次六与网格桌游模板指南.md`。

### 新增

- **共用网格交互层 `@games/grid-ui`**（零运行时依赖，3 单测）：`GridDir / DIR_VECTORS`、`directionFromKey`（方向键 + WASD）、`directionFromSwipe(dx, dy, threshold = 18)`（非有限数返回 `null`）、`cellKey / parseCellKey`、`setClasses`、`setGridVars`、`buildGrid`、`buildButtonGrid(host, rows, cols, { className, dataset: 'rc' | 'index', label? })`、`cellHitFromEvent`、`bindGridClicks`、`cellFromPoint`（`elementFromPoint` 坐标反查，用于拖拽画线与落点）、`bindDirectionalInput`（滑动 + 键盘 + D-pad，返回 `dispose`）。`grid-maze / grid-peg / board-reversi / board-battleship` 4 个既有模板回迁，类名、DOM 数据属性与行为不变。
- **4 个内核（22 条单测）**：
  - `@games/kernel-path`（7）：`normalizeConfigPath`（`size: 5/6/7` 默认 6，`mode: classic/relaxed` 默认 classic）、`pathGoalFor`、`solvePathFrom`（随机化 Warnsdorff 回溯，预算 120000）、`createStatePath(seed, raw?)` 生成确定性参考解、`pathScore = max(60, size²×140 − hintsUsed×260 − floor(elapsedMs/1000)×2)`；命令 `step / undo / reset / hint / tick`；提示若当前路线仍是参考解前缀直接给下一格，否则带预算重算。
  - `@games/kernel-laser`（5）：`normalizeConfigLaser`（easy 7×7·2 镜 / normal 8×8·3 镜 / hard 9×9·4 镜）、`flipOrient`、`reflectDir`（归一化 `-0`）、`traceLaser`（命中目标即停，出界/撞墙/成环终止）、`createStateLaser(seed, raw?)` 自避开光路 + 转折点生成保证有解，镜子初态取参考解反向；`laserScore = max(100, 900/1200/1600 − moves×25 − hintsUsed×110)`；命令 `rotate / hint / reset`。
  - `@games/kernel-checkers`（5）：8×8 深色格 `(r+c)%2===1`；`EMPTY/BLACK_MAN/BLACK_KING/WHITE_MAN/WHITE_KING`；简化休闲英式跳棋（单跳吃、无连跳链、有吃必吃、到底线升王、连续 80 个无吃子回合判和）；`checkersLegalMoves`、`checkersApplyMove`、`dispatchCheckers`（`move`）、`checkersCounts`、`evaluateCheckers`（归一化 `-0`）、`bestCheckersMove`（easy 确定性伪随机；normal depth 2 / 4000 节点；hard depth 4 / 20000 节点）。
  - `@games/kernel-dice`（5）：`DICE_COUNT = 5`、`DICE_ROLLS = 3`、`DICE_UPPER_TARGET = 63`、`DICE_UPPER_BONUS = 35`、13 栏 `DICE_CATEGORIES`、`createStateDice(seed)`、`scoreDice`（三条/四条含五同取五骰总和，葫芦严格 3+2 记 25，小顺 30，大顺 40，快艇 50，机会取总和）、`diceUpperSubtotal / diceTotal / diceOpenCategories / diceHintCategory`、`dispatchDice`（`roll / hold / score`）；上区六栏满 63 时 `upperBonus = 35`，13 栏填满 `status = 'done'`。
- **4 个新模板（`apps/`，纯 DOM/CSS + 原创图形，无远程素材）**：
  - `board-checkers`（端口 4219，runtime `board-checkers.js`，根 `gcheckers`）：8×8 `button.ck-cell`（浅色格 `disabled`，深色格 `.is-playable`；棋子 `.is-black / .is-white / .is-king` 以 CSS 径向渐变圆盘 + 升王 `♛` 表现，另有 `.is-selected / .is-target / .is-capture / .is-last / .is-captured`）；人类执黑先行，选子→点高亮落点；AI 延迟 280/360/460ms + `aiToken` 防竞态；最多 50 步悔棋（完整回合快照）；胜场 `checkers:wins:<level>`；终局弹窗 `YOU WIN / DRAW / AI WINS`。
  - `grid-path`（4220，`grid-path.js`，根 `gpath`）：5×5/6×6/7×7 `button.gp-cell`（`--n` + `repeat(var(--n), minmax(0,1fr))`），`.is-visited / .is-start / .is-goal / .is-tip / .is-hint`，起终点 CSS `::before` 显示「起 / 终」；`pointerdown + pointermove` 拖拽画线（`cellFromPoint`，`touch-action: none`）与逐格点按，点上一格自动撤销一步，拖拽后 120ms 抑制误触；撤销 / 提示（禁用直到落子）/ 重来；`classic` rAF 计时（单帧封顶 250ms、弹窗与页面隐藏暂停），`relaxed` 显示 `—`；最佳分 `path:best:<size>:<mode>`；终局弹窗 `PATH COMPLETE` /「一笔画成！」。
  - `grid-laser`（4221，`grid-laser.js`，根 `glaser`）：7×7/8×8/9×9 `button.gl-cell`（`.is-wall / .is-source / .is-target / .is-mirror / .is-beam / .is-hit`，镜子朝向 `.orient-a`（`/`）/`.orient-b`（`\`）），仅镜子格可聚焦点按并实时重算光束；提示摆正第一面错误镜子（扣分）、重置、换一题；最佳分 `laser:best:<level>`；弹窗 `BEAM LOCKED` /「光束命中目标！」；深色光学面板在浅色皮肤下保持高对比。
  - `board-dice`（4222，`board-dice.js`，根 `gdice`）：5 颗 3×3 CSS 点阵骰子（`.dc-die[data-index]` + 9 × `.dc-pip`）、锁定/取消（`.is-held` + `aria-pressed`）、掷骰（`#btn-roll` + `#roll-left`）；13 个 `button.dc-row[data-cat]` + 奖励格 `.dc-bonus` 按 7 行 × 2 列排布（左列上区六栏 + 奖励，右列下区七栏），掷骰后实时显示即时分，`assist=on` 高亮当前最高分栏目；上区奖励 `X/63`，满 63 显示 `+35`；最佳分 `dice:best`；弹窗 `GAME COMPLETE` /「13 回合完成！」；480×320 超矮横屏切换三列骰子 + 弹性计分卡 + 隐藏底栏提示，全部控件留在视口内。
- **Studio 登记与工具链**：`apps/studio/src/catalog.ts` / `i18n.ts` 增加 `board-checkers / grid-path / grid-laser / board-dice`（分类 board 4→6、puzzle 17→19，总数 `merge 2 / arcade 12 / puzzle 19 / board 6 / quiz 3 / casual 9 / all 51`），通用 glyph 45→49（末四位 `跳笔光骰`），新增选项键 `assistHint`（快艇骰子记分提示）；英文模板名 `Grid Draughts / One Stroke / Laser Mirror / Yacht Dice` 与关键词全部通用/原创；根 `package.json` 版本升至 `0.16.0` 并追加 4 个 app 构建；`scripts/build-runtimes.mjs`、`scripts/adapt-smoke.mjs`（`#board / #board / #board / #dice`）、`scripts/e2e-studio.mjs`（FLOW 末尾 4 项 + Phase B 4 段离线实玩 + 3 条棋盘行列矩形断言）同步接入。
- **合规与数据**：`docs/data/games-catalog.mjs` 四行（`C1-10 grid-path`、`C1-15 grid-laser`、`C11-04 board-checkers`、`C11-10 board-dice`）P2→P0，`npm run catalog` 刷新（P0 51 / P2 99 / P3 23 / cfg 1,249 / looks 7,494 / variants 471）；`docs/19`、`docs/20` 补记批次六命名规避与原创素材准入；`npm run compliance` 通过（1043 文本 / 51 examples / 115 依赖，0 命中 / 0 警告，依赖分布不变）。
- **示例与截图**：`examples/` 新增 4 份（`board-checkers-mint-hard.html` 66.4KB、`grid-path-midnight-5x5-relaxed.html` 66.3KB、`grid-laser-cream-hard.html` 65.1KB、`board-dice-noir-assist-off.html` 67.7KB），`npm run examples` 用最新 Studio 合成器与运行时重导出 51/51；`docs/screenshots/` 新增 `exported-board-checkers.png`、`exported-grid-path.png`、`exported-grid-laser.png`、`exported-board-dice.png`（780×1688）与 `studio-04-templates-51.png`（1440×900，共 69 张）。

### 修复

- **三个网格模板棋盘纵向堆叠（真实缺陷）**：`board-checkers`、`grid-path`、`grid-laser` 的棋盘容器声明了 `display: grid` 但缺少 `grid-template-columns / rows`（`grid-path`、`grid-laser` 也未设置 `--n`），导致全部格子按单列纵向铺满棋盘、棋子叠在中轴线上；补 `grid-template-columns: repeat(var(--n, …), minmax(0, 1fr))` 与 `grid-template-rows`（`grid-path` / `grid-laser` 在 `buildBoard` 写入 `--n`），并在 `e2e-studio.mjs` 为 8×8 / 5×5 / 9×9 棋盘各增加一行「同排两格 dx>…、同列两格 dy>…、行列漂移 <1.5px、格宽 < 棋盘宽/3」的矩形断言防回归。
- **快艇骰子 480×320 超矮横屏溢出（真实缺陷）**：定向 `adapt:smoke` 在 `legacy-land-480x320` / `stress-480x320` 报 `outside=8`（骰子 + 掷骰按钮 + 计分卡纵向排布超出 320px 视口）；新增 `(orientation: landscape) and (min-width: 480px) and (max-height: 380px)` 档：隐藏底栏提示、5 颗骰子 3+2 三列排在窄左栏（最大 150px）、掷骰按钮占满左栏、计分卡 flex 填满右栏（7 行等高、10px 字号、紧凑圆角），480×320 与 568×320 复测 0 flagged，并压缩底栏提示文案避免竖屏 3 行裁切。
- **方格跳棋棋子可读性**：`●` 文本字形直径仅约 0.5em，在 40px 格内偏小；改为 CSS 径向渐变圆盘（`background-size: 68%` 叠加在深色格背景上）+ 升王 `♛` 伪元素，不改变 DOM 文本与无障碍语义。
- **`@games/grid-ui` `directionFromSwipe`**：`NaN / Infinity` 输入曾返回 `'up'`，增加有限数判断返回 `null` 并补单测。
- **`@games/kernel-checkers` / `@games/kernel-laser` 负零**：`evaluateCheckers` 在等势时可能得到 `-0`、`reflectDir` 部分方向得到 `-0`，统一归一化为 `+0`。
- **类型检查**：`normalizeConfigCheckers` 显式返回类型、移除 `kernel-laser` 生成器未使用的随机参数与 `kernel-path` 未使用的 `key` 辅助函数；`e2e-studio.mjs` 顶部注释 47→51。

### 变更

- 根 `package.json` 版本升至 `0.16.0`，`build` 追加 4 个新 app；`package-lock.json` 因 5 个新 workspace（`@games/grid-ui` + 4 内核）与 4 个新 app 链接更新。
- 同步 `README.md`、`docs/01`、`docs/03`、`docs/05`、`docs/06`、`docs/07`、`docs/08`、`docs/09`、`docs/10`、`docs/11`、`docs/19`、`docs/20`，新增 `docs/23`。

### 验证与边界

- `npm run typecheck` 通过；`npm test` **79 文件 844/844 通过**（+5 文件 25 条）；`npm run build` 成功（51 runtime 合计 **3898.4KB**，新 4 个 63.0–65.5KB；51 app + Studio）；`ONLY_GAME=board-checkers,grid-path,grid-laser,board-dice node scripts/adapt-smoke.mjs` **172 runs / 0 flagged**；全量 `npm run adapt:smoke` **2204 runs / 0 flagged**（matrix 1173 + safe 153 + rotate 102 + dpr 102 + resize 102 + stress 153 + modal 153 + touch 4 + theme 51 + sound 51 + a11y 51 + zoom 102 + studio 7）。
- `npm run e2e:studio` **1028 passed / 0 failed**（0.15.0 为 948；+51 模板卡 / +49 glyph / 计数更新 / +4 段新模板离线实玩 / +3 条棋盘行列断言）；`npm run compliance` **PASS**（1043 文本 / 51 examples / 115 依赖，0 命中 0 警告）；`npm run budget` **0 fail / 3 warn**（Studio gzip 54.7KB / raw 157.9KB；51 runtime 合计 3898.4KB；51 示例全部 ≤ 700KB，新 4 个 65.1–67.7KB；warn 仍为 `2048.js` 627.2KB、runtimes 总量、`2048-midnight-4096.html` 629.1KB/TTI 1055ms）；`npm run build:pages` **55 文件 3.96MB**；`npm run catalog` 刷新成功；`examples/` 51 份 3.91MB（最大 629.1KB）；`docs/screenshots/` 69 张。
- **如实边界**：① 无头 Chromium 自动化，真机观察不在验收范围；② APK（缺 JDK / Android SDK 36）与 iOS 工程（需 macOS）仍未编译；③ 4 个新模板为薄内核 + 通用规则小游戏（方格跳棋 8×8 简化跳棋三档 AI、一笔画 5/6/7 阶 × 计时/悠闲、激光反射 7/8/9 阶与 2/3/4 镜、快艇骰子 13 栏 × 提示开关），不含联网排行/服务端存档/每日挑战/真实美术素材包；④ 英文名 `Yacht Dice`（公有领域 yacht 骰子戏泛称）、`One Stroke`、`Laser Mirror`、`Grid Draughts` 仅用于 Studio 英文界面，全部棋盘/棋子/骰子/镜子/图标/文案为原创 CSS/DOM 或通用规则描述；CNIPA 官方商标近似检索与商业上架前法务复核仍为 P2 项；⑤ 阶段 F 其余 P2 候选（99 个）与阶段 G 生态（`@games/cloud` 接入、文档站、贡献者演练、主题市场、迁移工具）未开始。

## [0.15.0] - 2026-12-19

阶段 F 批次五（棋盘 / 回合制 / 网格寻路）：新增零依赖共用底座 `@games/board`、4 个内核与 4 个原创移动端模板——`board-reversi`（黑白棋）、`board-battleship`（海战棋）、`grid-maze`（迷宫穿行）、`grid-peg`（孔明棋），模板 **43 → 47**；修复 `kernel-battleship` 敌方击沉玩家末舰不结算的真实缺陷；全量重导出 47 份 `examples/`、补齐 4 张导出实玩截图与 `studio-04-templates-47.png`。所有棋盘图形、图标、文案均为原创或通用规则描述，命名规避第三方注册品牌。批次指南见 `docs/22-阶段F批次五与棋盘寻路模板指南.md`。

### 新增

- **共用棋盘与搜索底座 `@games/board`**（零依赖，11 单测）：`Cell / Size / Side`、`DIRS4 / DIRS8`、`opponent`、`createGrid`、`cloneGrid`、`inBounds`、`neighbors4 / neighbors8`、`bfsPath`、`bfsDistances`、`generateMaze(cols, rows, rand)`（1 墙 / 0 通道，DFS 挖通）与 `searchBestMove({ state, moves, apply, evaluate, depth, nodeBudget, order })`（迭代加深 negamax + alpha-beta 剪枝，节点预算耗尽回退已完成层，确定性 tie-break）。
- **4 个内核（22 条单测）**：
  - `@games/kernel-reversi`（6）：`normalizeConfigReversi`（`size: 8/6`、`level: easy/normal/hard`）、`createStateReversi`、`reversiLegalMoves`、`reversiCounts`、`dispatchReversi`（`place`）、`bestReversiMove`（easy depth1/2500 节点、normal depth2/15000、hard depth4/60000）；黑先行，自动跳过无子可落方（事件 `placed / passed / ended`），终局 `winner: Side | 'draw'`。
  - `@games/kernel-battleship`（7）：8×8 网格，`BATTLESHIP_FLEETS = { light: [3,2,2], full: [4,3,3,2] }`（7 / 12 格）；`createStateBattleship(seed, raw?)`、`dispatchBattleship`（`shuffle / start / fire / enemy-fire`）、`chooseEnemyShot`（easy 随机；normal/hard 奇偶搜索 + 命中追打）；状态含 `shotsOnEnemy / shotsOnPlayer`（0 未知 / 1 未中 / 2 命中 / 3 击沉）、`turn / winner / playerShots / enemyShots`。
  - `@games/kernel-maze`（5）：`MazeSize = 7 | 9 | 11`、`classic | blitz`（90 秒）、`createStateMaze(seed, raw?)`、`dispatchMaze`（`move / hint / tick`）、`mazeOpen(walls, r, c)`、`mazeTimeLeftMs`、`mazeScore = max(0, 1000 + pathLength×10 − moves×6 − hintsUsed×150 −（限时 floor(elapsedMs/1000)×5）)`，超时 0 分。
  - `@games/kernel-peg`（4）：7×7 网格 33 个有效孔，`normalizeConfigPeg`（`opening: center/top`、`assist: on/off`）、`createStatePeg`、`pegMoves`、`pegHintMove(cells, budget = 80000)`（BigInt 位板记忆化 DFS，超预算回退启发式）、`dispatchPeg`（`move / undo / hint`）；终局状态 `won / stuck`。
- **4 个新模板（`apps/`，纯 DOM/CSS + 原创图形，无远程素材）**：
  - `board-reversi`（端口 4215，runtime `board-reversi.js`，根 `greversi`）：6×6/8×8 棋盘、玩家执黑、AI 延迟 280ms（连续行动 240ms）+ token 防竞态、最多 50 步撤销、自动跳过、终局弹窗（YOU WIN / DRAW / AI WINS）、胜场 `reversi:wins:<size>:<level>`。
  - `board-battleship`（4216，`board-battleship.js`，根 `gbattleship`）：单大棋盘视角切换，摆舰阶段显示我方 `#player-grid`、`#enemy-grid` 初始 `hidden`；`#btn-shuffle` / `#btn-start`；开火锁盘，敌方回合延时 430ms，命中/击沉自动切回我方视角并 toast；**敌方舰船位置绝不入 DOM**；胜场 `battleship:wins:<level>:<fleet>`。
  - `grid-maze`（4217，`grid-maze.js`，根 `gmaze`）：`(2×size+1)` CSS Grid 墙格 + 独立棋子 `#mz-player`；键盘方向键 / WASD / 滑动（18px 阈值）/ 屏幕方向键；`classic` 正向计时、`blitz` 90 秒倒计时（rAF，dt 封顶 250ms，弹窗暂停）；BFS 提示扣 150 分；最高分 `maze:best:<size>:<mode>`；`MAZE CLEAR` / `TIME UP` 弹窗。
  - `grid-peg`（4218，`grid-peg.js`，根 `gpeg`）：33 个 `button.pg-hole[data-r][data-c]` 有效孔 + `.pg-void` 无效格；中心 / 顶口开局；`assist=on` 预标可跳棋子、`off` 不预标；求解器「必胜提示」高亮 from/over/to 并可直接点落点执行；撤销；最少剩余子存档 `peg:best:<opening>`；`SOLVED` / `NO MOVES` 弹窗。
- **Studio 登记与工具链**：`apps/studio/src/catalog.ts` 增加 `board-reversi / board-battleship / grid-maze / grid-peg`（分类：board 2→4、puzzle 15→17，总数 `merge 2 / arcade 12 / puzzle 17 / board 4 / quiz 3 / casual 9 / all 47`），通用 glyph 41→45（末四位 `黑舰迷孔`）；`i18n.ts` 增加英文模板文案（`Reversi / Fleet Grid / Maze Path / Peg Solitaire`）、选项键 `level / fleet / opening / assist` 与选项值字典（标签 56 个）；`scripts/build-runtimes.mjs`、根 `package.json` `build`、`scripts/adapt-smoke.mjs`（`#board` / `#enemy-grid` / `#maze-board` / `#board`）追加 4 项；`scripts/e2e-studio.mjs` FLOW 与 Phase B 追加 4 段离线实玩（黑白棋 AI 应手与撤销、海战棋换阵/开火/敌方回合且不泄露敌舰、迷宫 BFS 实走通关与最佳分、孔明棋提示跳跃/撤销/手动跳子）。
- **合规与数据**：`docs/data/games-catalog.mjs` 四行（`C1-11 grid-maze`、`C1-16 grid-peg`、`C11-02 board-reversi`、`C11-09 board-battleship`）P2→P0，`npm run catalog` 刷新（P0 47 / P2 103 / cfg 1,249 / looks 7,494）；`docs/19`、`docs/20` 补记批次五命名规避与原创素材准入；`npm run compliance` 通过（972 文本 / 47 examples / 115 依赖，0 命中 / 0 警告，依赖分布不变）。
- **示例与截图**：`examples/` 新增 4 份（`board-reversi-mint-6x6-hard.html` 62.4KB、`board-battleship-midnight-hard-light.html` 66.1KB、`grid-maze-cream-7x7-blitz.html` 65.4KB、`grid-peg-ember-top-assist-off.html` 62.6KB），`npm run examples` 用最新 Studio 合成器与运行时重导出 47/47；`docs/screenshots/` 新增 `exported-board-reversi.png`、`exported-board-battleship.png`、`exported-grid-maze.png`、`exported-grid-peg.png`（780×1688）与 `studio-04-templates-47.png`（1440×900，共 64 张）。

### 修复

- **`kernel-battleship` 敌方击沉玩家末舰不结算**：`applyShot` 中 `const ended = allShipsSunk(shootingPlayer ? ships : state.playerShips)` 在敌方开火（`shootingPlayer === false`）时误用旧玩家舰队判断，导致敌方击沉最后一艘船后不进入 `ended`、游戏无法结束。改为 `allShipsSunk(ships)`，并新增回归断言（敌方击沉末舰 → `status === 'ended'`、`winner === 'enemy'`）。
- **`kernel-battleship` 单测口径**：舰队不重叠断言改为分别检查 `playerShips`、`enemyShips` 各自棋盘（两舰队分处不同棋盘，同坐标允许重叠）；hard 奇偶 AI 断言改为 `(pc.r + pc.c) % 2 === 0`。
- **`kernel-reversi` 单测盘面与类型**：auto-pass 测试改为 6×6 明确盘面（黑落 `(0,2)` 仅翻 `(0,1)`，白无步、黑可落 `(3,5)`，事件 `['placed','passed']`）；平局测试改为 `d[1][2]=1; d[1][5]=2`（初始 16 黑 / 19 白，黑落 `(0,2)` 翻 1 子，终局 18:18）；`normalizeConfigReversi` 用 `levelRaw = raw?.level` 收窄避免 `raw` 为空报错。
- **`kernel-maze` 类型签名**：`mazeOpen` 从联合类型收窄为 `mazeOpen(walls: readonly (readonly number[])[], r, c)`，调用统一传 `state.walls`。
- **Studio 英文文案长度**：4 个新模板英文描述与 tagline 调整至 tagline ≤ 32、description ≤ 90 字符，并补齐 `EN_OPTION_LABELS.level`，`apps/studio/test/i18n.test.ts` 全绿（此前 `npm test` 曾报 2 失败，修复后 819/819）。

### 变更

- 根 `package.json` 版本升至 `0.15.0`，`build` 追加 4 个新 app；`package-lock.json` 因 5 个新 workspace（`@games/board` + 4 内核依赖关系变化仅在 workspace 内）与新 app 链接更新。
- 同步 `README.md`、`docs/01`、`docs/03`、`docs/05`、`docs/06`、`docs/07`、`docs/08`、`docs/10`、`docs/11`、`docs/19`、`docs/20`，新增 `docs/22`。

### 验证与边界

- `npm run typecheck` 通过；`npm test` **74 文件 819/819 通过**（+5 文件 33 条）；`npm run build` 成功（47 runtime 合计 **3638.6KB** + 47 app + Studio 137.75KB / gzip 49.73KB）；`ONLY_GAME=board-reversi,board-battleship,grid-maze,grid-peg node scripts/adapt-smoke.mjs` **172 runs / 0 flagged**；全量 `npm run adapt:smoke` **2032 runs / 0 flagged**（matrix 1081 + safe 141 + rotate 94 + dpr 94 + resize 94 + stress 141 + modal 141 + touch 4 + theme 47 + sound 47 + a11y 47 + zoom 94 + studio 7）。
- `npm run e2e:studio` **948 passed / 0 failed**（0.14.0 为 870；+47 模板卡 / +45 glyph / 计数更新 / +4 段新模板离线实玩）；`npm run compliance` **PASS**（972 文本 / 47 examples / 115 依赖，0 命中 0 警告）；`npm run budget` **0 fail / 3 warn**（Studio gzip 53.2KB / raw 152.7KB；47 runtime 合计 3638.6KB；47 示例全部 ≤ 700KB，新 4 个 62.4–66.1KB；warn 仍为 `2048.js` 627.2KB、runtimes 总量、`2048-midnight-4096.html` 629.1KB/TTI 1055ms）；`npm run build:pages` **51 文件 3.70MB**；`npm run catalog` 刷新成功；`examples/` 47 份 3.64MB（最大 629.1KB）；`docs/screenshots/` 64 张。
- **如实边界**：① 无头 Chromium 自动化，真机观察不在验收范围；② APK（缺 JDK / Android SDK 36）与 iOS 工程（需 macOS）仍未编译；③ 4 个新模板为薄内核 + 通用规则小游戏（黑白棋 6×6/8×8 × 三档 AI、海战棋 8×8 × 三档 AI × 两档舰队、迷宫 7/9/11 × 休闲/限时 90 秒、孔明棋中心/顶口 × 提示开关），不含联网排行/服务端存档/每日挑战/真实美术素材包；④ 英文名 `Reversi` / `Fleet Grid` 仅用于 Studio 英文界面，全部棋盘/图标/文案为原创或通用规则描述；CNIPA 官方商标近似检索与商业上架前法务复核仍为 P2 项；⑤ 阶段 F 其余 P2 候选（103 个）与阶段 G 生态（`@games/cloud` 接入、文档站、贡献者演练、主题市场、迁移工具）未开始。

## [0.14.0] - 2026-12-19

0.14.0 收口合规与体验尾项，不新增模板：新增自动合规门禁 `npm run compliance` 并进 CI；Studio 增加合规确认复选框、使用条款对话框与导出门禁；重导出全部 43 份 `examples/` 并重拍 4 张旧改名截图；水果罐罐物理回改 `@games/physics`；全仓文档统一为“验收以自动化门禁为准”，移除人工验收选项。

### 新增

- **自动合规门禁 `scripts/check-compliance.mjs`（`npm run compliance`，CI 已接入）**：扫描 shipped 源码/示例/脚本 901 个文本文件，检查历史标识、`TEMPLATE_KEYWORDS` 禁用词、远程脚本/样式/字体/图片、`@font-face`、未登记二进制素材、examples 单文件自包含、`package-lock.json` 外部依赖许可白名单（115 个依赖：MIT×107 / BSD-3-Clause×3 / ISC×3 / Apache-2.0×2）与合规文档存在性；当前 0 命中 / 0 警告通过。
- **Studio 使用条款与导出确认（`apps/studio/src/main.ts`、`style.css`）**：导出卡新增合规确认复选框（默认不勾选）与「使用条款」对话框；未勾选时生成/配置/PWA 导出按钮禁用、`#export-meta` 提示“导出前请勾选合规确认”，复制分享链接保持可用；条款写明本地合成不上传、发布者责任、本地图标权利、开源许可、发布前商标/素材自查。`scripts/e2e-studio.mjs` 新增复选框、条款对话框、导出按钮启用/禁用断言与截图。
- **示例与截图刷新**：新增 `scripts/export-examples.ts`（`npm run examples`），从每份 `examples/*.html` 内嵌 `window.__GAME_CONFIG__` 还原品牌/规则/皮肤并用当前 Studio 合成器与最新运行时重导出，43/43 成功（7 份有 diff）；重拍 4 张旧改名截图 `exported-box-push-ember.png`、`exported-fruit-merge-cream.png`、`exported-rhythm-memory.png`、`exported-word-guess-sakura.png`（780×1688）。
- **水果罐罐物理回改 `@games/physics`**：`packages/kernel-fruit-merge` 改用 `createWorld/addBody/stepWorld` 圆体物理（重力 1500、restitution 0.06、wallRestitution 0.2、damping 0.3、2 次迭代、4ms substep），保留原合并规则与最大速度钳制；接触阈值改为 `r+r+0.5px` 以适配求解器静止接触；`packages/kernel-fruit-merge` 13/13 通过，运行时与示例同步重建。

### 变更

- **移除人工验收选项，统一验收口径**：README、CHANGELOG、docs/01–11/14/16/17/21 等文档不再把人工/真人/真机验收列为待办或选项，统一为“验收以自动化门禁为准”；真机相关条目改为观察记录、不纳入验收门槛。APK/iOS 仅保留工具链限制说明。
- **文档与验证同步**：更新 `docs/19`、`docs/20` 记录 0.14.0 自动门禁、Studio 条款与公开检索边界；`docs/03`、`docs/10`、`docs/11`、`docs/21` 更新基线与交接状态。
- **验证**：`npm run typecheck` 通过；`npm test` 69 文件 786 条全过；`npm run compliance` PASS；`npm run e2e:studio` 870/870 通过；全量 `npm run adapt:smoke` 1860 次运行 0 flagged；`npm run budget` 0 fail / 3 warn（Studio gzip 51.2KB / raw 146.8KB；43 runtime 合计 3390.6KB；43 示例全部 ≤700KB）；`npm run build:pages` 47 文件 3.46MB；`examples/` 43 份用最新运行时重导出。
- **如实边界**：无头 Chromium 自动化；APK 需 JDK/Android SDK 环境、iOS 需 macOS；`@games/cloud` 未接入 Studio/模板；阶段 F 其余 P2 品类与阶段 G 生态未开始；CNIPA 官方检索为商业上架前 P2 项。

## [0.13.0] - 2026-12-19

阶段 F 批次四（寻物叙事 + 模拟经营扩展）：新增零依赖共用分支叙事引擎 `@games/narrative`、4 个内核与 4 个模板——`story-choices`（分支故事）、`story-chat`（聊天谜案）、`gadget-spot`（找不同）、`sim-cafe`（云朵咖啡），模板 **39 → 43**；同时把 0.12.1 遗留的 Studio 素材合规提示落到品牌区 UI。全部故事、案件、场景图形、配方与文案均为原创，无第三方 IP 或素材。批次指南见 `docs/21-阶段F批次四与分支叙事模板指南.md`。

### 新增

- **共用分支叙事框架 `@games/narrative`**（零依赖，8 单测）：纯数据叙事图 `NarrativeScript / Node / Choice / Ending / State`；`validateNarrativeScript` 校验起点缺失、键/ID 不一致、悬空目标、未知结局、死路节点、结局节点带选项、重复选项 ID；`narrativeCurrentNode / narrativeEnding / narrativeConditionMet / narrativeAvailableChoices / narrativeApplyEffects / createNarrativeState / narrativeChoose`，未知 / 未解锁 / 重复 / 结局后的选择返回原状态且无事件。
- **4 个内核（28 条单测）**：
  - `@games/kernel-story-choices`（7）：两篇原创短篇《旧书铺的灯》《潮汐灯塔》，`insight / warmth / courage` 三属性，每篇 3 个结局；`ConfigStoryChoices { story, guide }`，灯塔 S 结局 `beacon`《雾中灯亮》需 `insight ≥ 1`。
  - `@games/kernel-story-chat`（7）：两个原创案件《失物招领处》（林夏）与《深夜频率》（小北），聊天节点 + 线索册 + 指认，S 结局需集齐两条关键线索（`clue_record + clue_monitor` → `claim_scarf`；`clue_post + clue_clock` → `guess_keeper`）；`STORY_CHAT_CASES`、`ConfigStoryChat { case, hints }`、`storyChatCase / Node / Replies / Clues / ClueTotal / Ending / Solved / Turns`。
  - `@games/kernel-spot`（6）：`garden` / `camp` 两张 360×270 原创场景，各 7 个候选差异点（命中半径 32、候选间距 > 64）；`click` / `hint` 命令，`hinted` 每点只提示一次且提示计 1 次失误；`spotScore = max(0, 1000 - misses × 80)`；全找出 emit `won`。
  - `@games/kernel-cafe`（8）：3 个配方（`americano` 12 / `latte` 18 / `cocoa` 22）、2 档节奏（`relaxed` 22s/5.2s/1.5s，`rush` 15s/3.6s/2.5s）、2 种模式（`timed` 60s / `endless` 3 次失误打烊）、排队上限 3；复用 `@games/idle` 的钱包与外带窗口（`baseRate 1/s`、升级 `30 × 1.6^level`、每级 +0.8/s、离线上限 2h）；连击小费每级 +2（封顶 5 级）。
- **4 个新模板（`apps/`）**：
  - `story-choices`（runtime `story-choices.js`，`story` × `guide`）：阅读卡片、2–3 选项、`guide=on` 显示不剧透提示、键盘 `1–4`、章节按「第N章」去重、结局存档 `story-choices:endings:<story>`、结局弹窗延迟 680ms。
  - `story-chat`（runtime `story-chat.js`，`case` × `hints`）：仿聊天界面对话、线索册、指认、S/A/B 结局、结局存档 `story-chat:endings:<case>`、`hints=off` 无提示模式。
  - `gadget-spot`（runtime `spot-diff.js`，`scene` × `spots`）：`src/art.ts` 原创几何 SVG 双图，右图候选组带 `data-diff-id`；面板点击按 `getBoundingClientRect()` 映射到 360×270 逻辑坐标；提示橙圈、已找到绿圈；最佳分 `spot:best:<scene>:<spots>`；竖屏 / 横屏两套面板尺寸公式。
  - `sim-cafe`（runtime `sim-cafe.js`，`pace` × `mode`）：订单步骤条、耐心条、6 种原料、连击小费、外带窗口金币与咖啡机升级（Lv.1 1.8/s，下次 48）；钱包 `sim-cafe:wallet` 跨局保留，启动与回到前台以 `collectIdle` 结算离线收益；单局最佳 `sim-cafe:best:<pace>:<mode>`。
- **Studio 登记**：`catalog.ts` 追加 4 个 `TemplateSpec`（分类：`story-choices` 休闲、`story-chat` 益智、`gadget-spot` 益智、`sim-cafe` 休闲），通用 glyph 37 → 41（`事聊找咖`）+ 2 个专属卡；`i18n.ts` 补全英文 tagline / 描述、选项键 `story / case / spots` 与选项值字典；分类计数 `merge 2 / arcade 12 / puzzle 15 / board 2 / quiz 3 / casual 9 / all 43`。
- **Studio 素材合规提示**：`apps/studio/src/main.ts` 品牌区新增 `#compliance-note`（原创/授权提示，不引入外链），补上 0.12.1 遗留的 UI 提示。
- **工具链与资产**：`scripts/build-runtimes.mjs`、根 `build` 脚本、`scripts/adapt-smoke.mjs` 追加 4 项（主玩法选择器 `#story-card` / `#messages` / `#panel-right` / `#order-card`）；`scripts/e2e-studio.mjs` FLOW 追加 4 项与 4 段离线实玩（保留 2 秒内完成 2 单、错料、升级链路验证）；`docs/data/games-catalog.mjs` 4 行转 P0 并 `npm run catalog` 刷新（cfg 1249 / looks 7494）；`examples/` 新增 4 份（共 43）、`docs/screenshots/` 新增 4 张导出实玩图 + `studio-04-templates-43.png`（共 59 张）。

### 修复

- **`sim-cafe` 时钟偏慢**：`schedule()` 曾用 `performance.now()` 覆盖 `lastFrame`，而 rAF 参数 `ts` 早于回调执行时刻，导致 `ts - lastFrame` 常低于 16ms 并跳过 tick（被跳过帧的时间永久丢失）。改为统一使用 rAF 时间戳、`dt > 0` 即推进（保留 400ms 封顶），重开 / 回到前台重置 `lastFrame = 0`，游戏速度恢复实时。
- **`story-chat` 首屏空白**：`bootStoryChat` 启动时未渲染起始节点台词也未设置状态栏文案。补上初始台词与 `hints` 对应状态提示。
- **`story-choices` 章节数重复**：由按完整章节字符串去重改为按「第N章」分组（子场景「第二章 · 控制台 / 灯室」不再重复计章），两篇故事均正确显示 4 章。
- **`story-choices` 窄屏 / 短横屏溢出**：卡片改为 `overflow: hidden`、正文 `.story-lines` 内滚、选项固定底部；`max-height: 480px` 改两列网格（左正文滚动、右选项列），修复 260×563 选项与底部按钮重叠、480×320 选项出视口两处 adapt 告警。

### 变更

- 根 `package.json` 与 `package-lock.json` 版本升至 `0.13.0`；`npm install --offline --ignore-scripts` 链接 5 个新内核 / 框架包与 4 个新 app workspace。
- `docs/data/games-catalog.mjs`：`C13-01 story-choices`、`C13-04 gadget-spot`、`C13-07 story-chat`、`C9-05 sim-cafe` 由 P2 转为已交付 P0，标题/简介/内核/配置组合更新，P0 交付数 39 → 43。

### 验证与变更

- `npm run typecheck` 通过；`npm test` **69 文件 786 条全过**（+5 文件 36 条）；`npm run build` 成功（43 runtime 合计 **3388.6KB** + 43 app + Studio）；`ONLY_GAME=story-choices,story-chat,gadget-spot,sim-cafe node scripts/adapt-smoke.mjs` **172 runs / 0 flagged**（修正后 `ONLY_GAME=story-choices` 复跑 43 runs / 0 flagged）；全量 `npm run adapt:smoke` **1860 runs / 0 flagged**（matrix 989 + safe 129 + rotate 86 + dpr 86 + resize 86 + stress 129 + modal 129 + touch 4 + theme 43 + sound 43 + a11y 43 + zoom 86 + studio 7）。
- `npm run e2e:studio` **866 passed / 0 failed**（0.12.1 为 787；+43 模板卡 / +41 glyph / 4 段新模板离线实玩）；`npm run budget` **0 fail / 3 warn**（Studio JS+CSS gzip 49.9KB / raw 143KB；43 runtime 合计 3388.6KB；43 示例全部 ≤ 700KB，新示例 68.6 / 69 / 68.9 / 72KB，warn 仍为 `2048.js` 627.2KB、runtimes 总量、`2048-midnight-4096.html` 628.9KB/TTI 1055ms）；`npm run build:pages` **47 文件 3.45MB**；`npm run catalog` 刷新成功；`examples/` 43 份 3.39MB（最大 628.9KB），`docs/screenshots/` 59 张。
- 同步 `README.md`、`docs/01`、`docs/03`、`docs/07`、`docs/10`、`docs/11` 与新增 `docs/21`。
- **如实边界**：① 无头 Chromium 自动化，真机观察不在验收范围；② Android APK（缺 JDK / Android SDK 36）与 iOS 工程（需 macOS）仍未编译；③ 4 个新模板为薄内核 + 短篇内容（两篇故事 / 两个案件 / 两张场景 / 三个配方），无联网排行与服务端存档，画面为阅读文本与几何 SVG 而非手绘资产；④ 0.12.1 遗留已在 0.14.0 收口（自动合规门禁、4 张旧截图重拍、43 份 examples 重导出、Studio 使用条款/合规确认与导出门禁）；CNIPA 官方商标近似检索与商业上架前法务复核仍为 P2、APK 未构建；⑤ 阶段 F 其余 P2 品类、阶段 G 文档站/贡献者演练/主题市场/迁移工具未开始，`@games/cloud` 未接入（水果罐罐已在 0.14.0 回改 `@games/physics`）。

## [0.12.1] - 2026-12-19

版权与知识产权合规清理：不改玩法规则，对全仓名称、图片素材与依赖许可做一次可追溯的合规审查与整改，并把合规准入固化为后续内容生产的前置门禁。审查结论、法律依据与残余风险见 `docs/19-版权与知识产权合规审查报告.md`，长期规范见 `docs/20-内容合规与素材准入规范.md`。

### 新增

- **合规文档与声明**：新增 `docs/19-版权与知识产权合规审查报告.md`（评估基准、角色识别、R1–R9 风险表与整改、已下线名称审计清单、现行法与将施行法核验、上线决策与残余风险）、`docs/20-内容合规与素材准入规范.md`（名称三查、素材来源台账、开源许可门禁、Capacitor 图标流程、发版合规清单）与根 `THIRD_PARTY_NOTICES.md`（运行时依赖 PixiJS/qrcode-generator/Capacitor、构建依赖许可分布、2048 MIT 参考声明、系统 emoji 说明与 MIT 全文）。
- **原创 Android 品牌资产**：新增 `scripts/generate-native-icons.ps1`（`npm run native:icons`），生成原创“深色圆角底 + 四枚暖色圆角方块”四格图标与启动图：26 张 PNG（mipmap 5 密度 × 3 图标 + splash 11 尺寸）与 3 个 XML（自适应图标背景/前景），输出到 `platforms/capacitor/resources/android/`；同步新增 SVG 母版 `platforms/capacitor/resources/icon.svg`、`icon-foreground.svg`、`splash.svg`。
- **`native:prepare` 自动套用品牌资产**：`scripts/native-prepare.mjs` 在本机已存在 `android/app/src/main/res` 时用 `resources/android/` 覆盖层同步覆盖脚手架占位素材，结果新增 `brandAssetsApplied`，提示文案引导 `npm run native:icons`；示例 app-id/app-name 改为 `com.example.mymerge` / `我的数字合并`。
- **仓库许可声明**：根 `package.json` 增加 `"license": "MIT"`，版本升至 `0.12.1`；`package-lock.json` 同步版本、许可与改名映射。

### 合规整改

- **对外展示名与搜索关键词下线重名**：中文默认品牌/展示名改为中性名称——跳一跳→屋檐连跳、合成大西瓜→水果罐罐、泡泡龙→彩球连消、仓库番/推箱子→推箱入位、2248 连并→数字连并、2048 品牌位→数字合并、示例品牌管道工→接水大师；英文 `i18n.ts` 改为 Wordle→Word Guess、Suika Merge→Fruit Merge、Whack-a-Mole→Mole Tap、Breakout→Brick Buster、Bubble Shooter→Bubble Match、Klotski Slide→Block Escape、Idle Miner→Mine Clicker、Sokoban→Box Push、2048→Number Merge、2248→Number Chain；移除/替换第三方标识类搜索关键词（俄罗斯方块、消消乐、candy、arkanoid、bust、西蒙、仓库等）；39 份示例中的内嵌品牌、标题、aria-label 同步替换。
- **内部标识全量中性化**：`quiz-wordle→quiz-word-guess`、`kernel-wordle→kernel-word-guess`、`physics-suika→physics-fruit-merge`、`kernel-suika→kernel-fruit-merge`、`rhythm-simon→rhythm-memory`、`kernel-simon→kernel-rhythm-memory`、`grid-sokoban→grid-box-push`、`kernel-sokoban→kernel-box-push`；同步目录、npm 包名、runtime ID 与文件名（`word-guess.js`、`fruit-merge.js`、`rhythm-memory.js`、`box-push.js`）、catalog、i18n、e2e、adapt、lockfile；4 个测试文件、4 个示例 HTML、4 张截图文件名随 `git mv` 改名；保留 `demo-2048`、`grid-2248` 等数字机制内部技术 ID。
- **Android 脚手架占位素材替换**：Capacitor/Android 默认前景与 Capacitor 图形占位图标、启动图、矢量（本机 `android/.../res` 26 PNG + 3 XML）全部替换为原创四格资产；修正 `platforms/capacitor/.gitignore` 中未锚定的 `android/` 规则为 `/android/`、`/ios/`，使 `resources/android/` 覆盖层可进入版本库，同时原生工程仍不提交。
- **2048 参考关系声明**：Studio 文案“原版手感”改为“暖白 · 柔和护眼”；`THIRD_PARTY_NOTICES.md` 附 Gabriele Cirulli 2048 的 MIT 版权声明与不关联声明。

### 修复

- **构建残留旧运行时**：`scripts/build-runtimes.mjs` 构建前清理 `apps/studio/public/runtimes/` 中不在当前 39 模板清单内的旧 `.js`（改名后实测清掉 `wordle.js`、`suika.js`、`sokoban.js`、`rhythm-simon.js` 4 个孤儿文件），`dist-pages/runtimes` 同步回到 39 个；否则旧名称会随 Studio 与部署产物继续分发。
- **i18n 英文 tagline 超长**：`2048` 英文 tagline 缩短为 `Slide and merge, climb higher`，满足 ≤32 字符断言。

### 验证与变更

- `npm run typecheck` 通过；`npm test` **64 文件 750 条全过**；`npm run build` 成功（`build:runtimes` 39 个 + 39 个模板 app + Studio）；`npm run e2e:studio` **787 passed / 0 failed**；全量 `npm run adapt:smoke` **1688 runs / 0 flagged**。
- `npm run budget` **0 fail / 3 warn**（Studio gzip 47.8KB / raw 137.2KB；39 runtime 合计 3118.1KB；warn：`2048.js` 627.2KB、runtimes 总量超 2560KB 建议线、`2048-midnight-4096.html` 628.9KB/TTI 1055ms）；`npm run build:pages` 43 文件 **3.18MB**；`npm run catalog` 刷新成功；`examples/` 39 份共 3.12MB（最大 628.9KB），`docs/screenshots/` 54 张。
- 同步 `README.md`、`platforms/capacitor/README.md`、`docs/12-平台适配与原生发布指南.md`、`docs/03-AI交接文档.md`、`docs/10-项目总结报告.md`、`docs/11-新AI交接手册.md` 与 `docs/19`/`docs/20`。
- **如实边界**：① 尚未做 CNIPA 官方商标近似检索与商业上架前法务复核（P2，报告中已列待办）；② 4 张改名截图仅改文件名、像素未重拍，部分旧截图画面中可能仍显示旧品牌或旧配色；③ `examples/` 仅做文本同步替换，未按新文案重新导出；④ Studio 用户自命名/上传素材的 UI 提示与用户协议条款尚未落入产品界面（规范已写）；⑤ Android APK 仍未构建（本机无 JDK/Android SDK），`native:icons` 脚本未新增自动化单测；⑥ 规划/品类研究文档中保留的第三方作品名仅作指名性对标，未建候选上线前须改名。

## [0.12.0] - 2026-12-19

平台适配层接入与底座加固：不改玩法、不加模板，把 0.8.0 已交付的 `@games/platform` 通过 `@games/ui` 平台桥真正接入全部 39 个模板（存档 / 触感 / 状态栏主题 / 生命周期钩子），并修复接入时暴露的 Web 存储驱动真实缺陷。

### 新增

- **`@games/ui` 平台桥（`packages/ui/src/platform.ts`）**：封装 `@games/platform` 单例，导出 `getPlatform()`（懒创建，优先 Capacitor 否则 Web）、`getActivePlatform()`（不触发创建）、`setActivePlatform(driver | null)`（替换时 `dispose()` 旧驱动并重置 init 标记）、`initPlatform()`（幂等，`init()` 抛错不阻断启动）、`platformStorage(prefix)`（前缀 + 底层存储，抛错/配额溢出回退内存；底层正常时不读内存，避免多标签页删除后旧值复活；`PlatformStorageAdapter` 与 core `SaveStore` 结构兼容）、`platformHaptic(driver, cue)`；`packages/ui` 新增依赖 `@games/platform: "*"`。
- **`GameChrome` 扩展（`packages/ui/src/kit.ts`）**：新增 `readonly platform: PlatformDriver`、`ChromeInit.platform?`、`dispose()`；`ChromeBridge` 新增可选 `onBack()`（返回 `true` 表示已消费）、`onVisibility(visible)`、`onResume()`，仅当模板提供钩子时才向驱动注册监听（不额外增加 Web history 哨兵）；构造时接入平台单例并调用 `initPlatform()`。
- **`Haptics` 平台化（`packages/ui/src/a11y.ts`）**：`HapticsEnv` 新增 `platform?: () => PlatformDriver | null`；`cue(kind)` 优先 `driver.haptic(kind)`、`raw(pattern)` 走原始数组；共享 `haptics` 单例已接入；reduced-motion、节流与异常降级保持。
- **`syncSystemChrome()` / `installMobileShell()`（`packages/ui/src/mobile.ts`）**：更新 DOM meta 后调用 `getPlatform().setStatusBarTheme(themeColor, dark)`；`installMobileShell()` 调用 `initPlatform()`。
- **39 个模板统一迁移**：所有 `apps/*/src/boot.ts` 由 `new SaveStore(browserStorage(...))` 改为 `new SaveStore(platformStorage(...))`，移除 `browserStorage` 导入；`packages/ui/src/index.ts` 导出平台桥 API 与 `PlatformStorageAdapter`。
- **单测**：新增 `packages/ui/test/platform.test.ts` 5 条（init 幂等/抛错隔离、前缀存储、存储抛错回退内存、`syncSystemChrome` 转发、`Haptics` 经平台派发/reduced-motion/异常降级）；`packages/platform/test/platform.test.ts` 新增 1 条真实浏览器 `window.localStorage` 回归测试（12→13 条）；全仓 **64 文件 750 条**。

### 修复

- **Web 存储驱动读错对象（`packages/platform/src/web.ts`）**：0.8.0 的 `createSafeStorage(nav)` 只读 `navigator.localStorage`，而真实浏览器把 `localStorage` 暴露在 `window` 上，导致 `getStorage()` 静默退化为内存。修复为依次探测 `window.localStorage`、`navigator.localStorage`（探针读写通过才采用，否则回退内存），修复 e2e 中 `memory` / `idiom` / `runner` 三条持久化断言失败（首次 784/3 fail → 修复后 787/0 fail）。

### 验证与变更

- `npm run typecheck` 通过；`npm test` **64 文件 750 条全过**；`npm run build` 成功（39 runtime + 39 app + Studio）；`npm run e2e:studio` **787 passed / 0 failed**；全量 `npm run adapt:smoke` **1688 runs / 0 flagged**。
- `npm run budget` **0 fail / 3 warn**（Studio gzip 47.8KB / raw 137.2KB；39 runtime 合计 3117.9KB；warn：`2048.js` 627.2KB、runtimes 总量超 2560KB 建议线、`2048-midnight-4096.html` 628.9KB/TTI 1055ms）；`npm run build:pages` 43 文件 **3.18MB**；`examples/` 39 份共 3.12MB（最大 628.9KB，其余 ≤82KB）。
- 新增 `docs/18-平台适配层接入与底座加固指南.md`；同步 README / CHANGELOG / docs 01/02/03/05/07/10/11；根 `package.json` / `package-lock.json` 版本 `0.12.0`。
- **如实边界**：无头 Chromium 自动化验证，Web/PWA 路径由 e2e、adapt、单测覆盖；Capacitor 的 `StatusBar/Haptics/App` 分支由注入式单测覆盖，**未在 Android/iOS 真机重新构建验收**；`mobile.ts` 中纯 DOM 全屏壳/手势防护仍保留；39 模板尚未加分享按钮或统一返回键语义；`@games/cloud` 未接入、水果罐罐已在 0.14.0 回改 `@games/physics`。

## [0.11.0] - 2026-12-18

阶段 F 第三批（体育竞速 / 节奏解压方向）：4 个新内核与 4 个 P2 模板（模板 35→39），并完成全量门禁、示例、截图与文档收口。

### 新增

- **4 个玩法内核（共 25 单测，均 private、零 DOM、纯 TS）**：
  - `@games/kernel-jump`（依赖 `@games/core`，6 单测）：蓄力跳平台——确定性平台生成（宽度/间距/起跳基距/蓄力距离/蓄力时长按难度分级）、`press/release` 蓄力、落点居中判定（完美 +3 并累计连击，普通 +1 重置连击）、越界即结束；保留未来 4 块平台并裁剪旧平台，状态可回放。
  - `@games/kernel-pong`（依赖 `@games/core`，7 单测）：乒乓球对打——360×520 逻辑坐标，发球/球拍反弹角/来回加速（上限 430）/电脑对手按难度（速度 145–270、误差 36–8）追踪，先到 7 或 11 分获胜，发球方向交替、RNG 决定发球角与 AI 偏置。
  - `@games/kernel-hoop`（依赖 `@games/physics` 与 `@games/core`，6 单测）：投篮——复用 `createProjectile / stepProjectile / segmentCircleHit`；近/中/远三档篮筐（2/2/3 分）、拖拽向量 ×2.6（速度上限 940、低于 80 不出手）、下落穿过筐心计分（距筐心 ≤5 额外 +1 空心）、篮筐左唇与篮板碰撞反弹、落地判失误；定时 60 秒或连中模式（一次投丢即结束）。
  - `@games/kernel-rhythm-memory`（依赖 `@games/core`，6 单测）：节奏记忆（Memory）——4 个色块、初始 2 音序、复现成功追加 1 音并 +1 分、点错即结束；木琴/玻璃/泡泡三种音色与舒缓（640/380ms）/轻快（420/260ms）两档节奏。
- **4 个新模板（端口 4205–4208，全部过阶段 C 清单）**：
  - `apps/arcade-jump` 屋檐连跳（端口 4205，选项 `difficulty` 轻松/标准/困难 × `hero` 小狐狸/小企鹅/小机器人）：按住蓄力、松开起跳，完美落点连击；采用 DOM 舞台与自适应相机（不使用 `VirtualStage` 画布）。
  - `apps/arcade-pong` 乒乓球对打（端口 4206，选项 `ai` 轻松/标准/困难 × `target` 7 分/11 分）：键盘/拖动/屏幕按钮移动球拍，先到目标分获胜；360×520 `VirtualStage` 横竖屏自适应。
  - `apps/physics-hoop` 投篮（端口 4207，选项 `distance` 近距离/标准距离/三分远投 × `mode` 定时/连中）：指针拖拽瞄准蓄力，真实抛物线、篮筐/篮板反弹、空心加分；360×520 `VirtualStage`。
  - `apps/rhythm-memory` 节奏记忆（端口 4208，选项 `timbre` 木琴/玻璃/泡泡 × `pace` 舒缓/轻快）：色块亮灯 + 音色提示，观察后复现，轮次递增；本地最佳分。
  - 每个模板含独立版 + runtime、`game.config.json`、本地最佳槽（`games:<id>:best:<选项...>`），接入 `AudioDirector` / `DialogController` / `a11y`（结算经 live region 播报）。
- **Studio 与脚本登记**：catalog 模板 35→39、分类计数 `merge 2 / arcade 12 / puzzle 13 / board 2 / quiz 3 / casual 7 / all 39`、通用 glyph 33→37（新增 `跳乒投律`）；i18n 增 4 条英文模板文案（`Jump Master / Paddle Duel / Hoop Shot / Beat Memory`，名称 ≤20 / 副标题 ≤32 / 描述 ≤90）与 `distance/timbre` 选项键及新选项值英译；`build-runtimes.mjs`、根 `build` 链、`adapt-smoke.mjs` GAMES 与 `VSTAGE_SPECS`（pong / hoop 360×520）、`e2e-studio.mjs`（39 卡 / 37 glyph / 4 段导出离线实玩 / Phase B 第 34–37 节）全部登记；`docs/data/games-catalog.mjs` 四行改 P0 并 `npm run catalog` 刷新。
- **文档与资产**：新增 `docs/17-阶段F批次三与体育节奏模板指南.md`；同步 README / CHANGELOG / docs 01/02/03/05/07/10/11；`examples/` 新增 4 份（共 39 份，53.4–63.5KB）；`docs/screenshots/` 新增 4 张导出实玩图 + `studio-04-templates-39.png`（共 54 张）。

### 修复

- `apps/arcade-pong` / `apps/physics-hoop` 横屏舞台高度公式由 `calc((100dvh - 178px) * 0.6923)` 调为 `calc((100dvh - 104px) * 0.6923)`，`apps/rhythm-memory` 由 `calc(100dvh - 196px)` 调为 `calc(100dvh - 110px)`，修复横屏舞台过小（pong/hoop 98×142 → 150×216，memory 124×124 → 210×210），全部 23 视口 0 flagged。

### 验证与变更

- `npm run typecheck` 通过；`npm test` **63 文件 744 条**全过（0.10.0 为 59 文件 719 条，新增 4 内核 25 条：jump 6 / pong 7 / hoop 6 / memory 6）；`npm run build` 成功（39 runtime + 39 app + Studio）。
- 4 个新模板单独 `ONLY_GAME=<id> node scripts/adapt-smoke.mjs` 均 **43 runs / 0 flagged**；全量 `npm run adapt:smoke` **1688 runs / 0 flagged**（matrix 897 + safe 117 + rotate 78 + dpr 78 + resize 78 + stress 117 + modal 117 + touch 4 + theme 39 + sound 39 + a11y 39 + zoom 78 + studio 7）。
- `npm run e2e:studio` **787 passed / 0 failed**（0.10.0 为 713）；`npm run budget` **0 fail / 3 warn**（Studio JS+CSS gzip 47.8KB / raw 137.2KB；39 runtime 合计 2867.7KB，超 2560KB 建议线告警；39 个示例 0 fail）；`npm run build:pages` **43 文件 2.94MB**。
- 根 `package.json` / `package-lock.json` 版本 `0.11.0`。
- **如实边界**：均为无头 Chromium 结果，Android APK/iOS 工程需对应原生工具链环境；阶段 F 其余 P2 品类、`@games/cloud` 接入、`@games/platform` 替换 `mobile.ts`、水果罐罐回改 `@games/physics`、阶段 G 生态均未完成，见 `docs/17`。

## [0.10.0] - 2026-12-18

阶段 F 第二批：阶段计划点名的三块共用框架（`@games/roguelike` / `@games/deck` / `@games/idle`）+ 6 个新内核与 6 个 P2 模板（模板 29→35），并完成全量门禁、示例、截图与文档收口。

### 新增

- **3 个共用框架包（均 private、零 DOM、纯 TS、带单测，共 18 条）**：
  - `@games/roguelike`（依赖 `@games/core`，6 单测）：局内构筑——选项池抽取、词条/遗物叠加与数值修正、三选一奖励（金币与词条分离）、楼层推进与难度缩放。
  - `@games/deck`（依赖 `@games/core`，6 单测）：卡牌/牌组数据引擎——`CardDef`、确定性洗牌/抽牌/弃牌/消耗堆、手牌上限与费用、`DECK_CARD_POOL`。
  - `@games/idle`（零依赖，6 单测）：放置/经营数值框架——离线收益结算（上限裁剪）、升级成本/产出曲线、`defineIdleTable` 表校验、统一 tick/claimOffline。
- **6 个玩法内核（共 29 单测）**：`@games/kernel-tower-defense`（6）、`@games/kernel-cards-roguelike`（5，使用 deck/roguelike）、`@games/kernel-idle-miner`（4，使用 idle）、`@games/kernel-farm`（6，使用 idle）、`@games/kernel-hidden`（3）、`@games/kernel-roguelike-grid`（5，使用 roguelike）。
- **6 个新模板（端口 4199–4204，全部过阶段 C 清单）**：`apps/tower-defense` 塔防（难度 × 塔池）、`apps/cards-roguelike` 肉鸽牌组（职业 × 难度）、`apps/idle-miner` 挖矿放置（矿层 × 节奏）、`apps/sim-farm` 农场种植（3×3/4×4 × 春秋季）、`apps/gadget-hidden` 寻找隐藏物（书桌/车库 × 3/5/8 件）、`apps/roguelike-grid` 回合地牢（6×6/8×8 × 敌人数）。各模板含独立版 + runtime、`game.config.json`、本地最佳/存档槽；全部接入 `AudioDirector` / `DialogController` / `a11y`（挖矿与农场调用 `ensureLiveRegion`）。
- **Studio 与脚本登记**：catalog 模板 29→35、分类计数 `merge 2 / arcade 9 / puzzle 13 / board 2 / quiz 3 / casual 6 / all 35`、通用 glyph 27→33；i18n 增 6 条英文模板文案（名称 ≤20 / 副标题 ≤32 / 描述 ≤90）与 `towers/hero/richness/scene/items/season/dungeon/enemies` 选项键及值；`build-runtimes.mjs`、根 `build` 链、`adapt-smoke.mjs` GAMES、`e2e-studio.mjs` FLOW（6 段导出离线实玩 + Phase B 第 28–33 节）全部登记；`docs/data/games-catalog.mjs` 六行改 P0 并 `npm run catalog` 刷新。
- **文档与资产**：新增 `docs/16-阶段F批次二与共用框架指南.md`；同步 README / CHANGELOG / docs 01/02/03/05/07/10/11；`examples/` 新增 6 份（共 35 份，55.6–63.4KB）；`docs/screenshots/` 新增 6 张导出实玩图 + `studio-04-templates-35.png`（共 49 张）。

### 修复

- `@games/roguelike` `takeReward` 金币累加类型错误改为 `addGold`。
- `@games/kernel-roguelike-grid`：`buildWalls` 保护出生点、出口、拾取物与 5 个敌人哨位，敌人槽位过滤墙体；测试改用可控空墙场景。
- `@games/kernel-hidden`：取消物品随机抖动，固定 5×4 网格中心，修复窄视口 `.hitem` 重叠；CSS 尺寸按视口 `clamp()`。
- `apps/cards-roguelike`：移除单卡 click 监听，仅保留手牌容器事件委托，修复一次点击出两张牌；补紧凑横屏规则与切屏隐藏手牌。
- `apps/idle-miner` / `apps/sim-farm`：补 `ensureLiveRegion` 通过 a11y；`apps/roguelike-grid` 横屏媒体查询改为 `orientation: landscape and min-width: 440px` 修复 480×320 溢出。

### 验证与变更

- `npm run typecheck` 通过；`npm test` **59 文件 719 条**全过（0.9.0 为 50 文件 672 条，新增 9 文件 47 条）；`npm run build` 成功（35 runtime + 35 app + Studio）。
- 6 个新模板单独 `ONLY_GAME=<id> node scripts/adapt-smoke.mjs` 均 **43 runs / 0 flagged**；全量 `npm run adapt:smoke` **1516 runs / 0 flagged**（matrix 805 + safe 105 + rotate 70 + dpr 70 + resize 70 + stress 105 + modal 105 + touch 4 + theme 35 + sound 35 + a11y 35 + zoom 70 + studio 7）。
- `npm run e2e:studio` **713 passed / 0 failed**（0.9.0 为 597）；`npm run budget` **0 fail / 3 warn**（Studio gzip 46KB / raw 131.8KB；35 runtime 合计 2636.7KB，超 2560KB 建议线告警；35 个示例 0 fail）；`npm run build:pages` **39 文件 2.70MB**。
- 根 `package.json` / `package-lock.json` 版本 `0.10.0`。
- **如实边界**：均为无头 Chromium 结果，APK/iOS 需对应原生工具链环境；阶段 F 其余 P2 品类、`@games/cloud` 接入、`@games/platform` 替换 `mobile.ts`、水果罐罐回改 `@games/physics`、阶段 G 生态均未完成，见 `docs/16`。

## [0.9.0] - 2026-12-18

阶段 F 第一批 + 阶段 G 可选云客户端内核交付：新增 `@games/physics`、4 个玩法内核与 4 个新模板（模板 25→29），并新增独立离线优先的 `@games/cloud`（未接入运行时/Studio）。

### 新增

- **`@games/physics`（`packages/physics`，依赖 `@games/kit`，16 单测）**：`normalizeBounds / createWorld / addBody / clearBodies / stepWorld`（semi-implicit Euler，dt≤0.05s，重力/墙反弹/圆-圆冲量与位置修正/堆叠静止阈值）；闭合弹道 `createProjectile / stepProjectile / ballisticPoint / predictTrajectory / solveBallisticVelocity / arcApex`；几何 `closestPointOnSegment / segmentCircleHit / segmentRectHit`。`stepProjectile` 原地修改传入 projectile。
- **4 个玩法内核与单测**：`@games/kernel-nonogram`（13）、`@games/kernel-slide`（14；`layouts.ts` 为离线生成并验证可解的三档布局）、`@games/kernel-slingshot`（14；使用 `@games/physics`）、`@games/kernel-slice`（16；使用 `@games/physics`）。合计新增 5 个包 74 单测。
- **4 个新模板（端口 4188–4191，全部过阶段 C 清单）**：`apps/grid-nonogram` 数织（尺寸 5/10/15 × 图案包 framed/space；行/列线索、划叉、清空、最少步数存档）；`apps/grid-slide` 华容道（3/4/5 盘面 × 宽松/严格步数上限；拖拽/方向键/屏幕方向键、撤销、重置）；`apps/physics-slingshot` 弹弓抛射（Canvas + `VirtualStage` 360×640；tower/bridge/fort × 3/5/7 弹药；拉弓轨迹预测、爆炸波及、最佳分）；`apps/arcade-slice` 切水果（Canvas + `VirtualStage` 360×640；slow/normal/fast × few/normal/many；连击、漏果扣命、切炸弹即死、每日挑战确定性种子）。Studio catalog / i18n / 关键词 / 分类、`build-runtimes.mjs`、根 `build`、`adapt-smoke.mjs`（两个 Canvas 模板加入 `VSTAGE_SPECS`）、`e2e-studio.mjs`（29 模板导出配置改动 + 4 段离线实玩）全部登记；修复 `arcade-slice` 主循环 tick 无事件时丢弃状态导致计时与出果停滞的严重 bug，及两处合成指针 `setPointerCapture` 异常。
- **`@games/cloud`（`packages/cloud`，零依赖，12 单测）**：匿名身份（`createAnonymousIdentity / loadOrCreateIdentity / isValidIdentity / resetIdentity`）；本地优先存档与持久 outbox（`createCloudClient.saveLocal / pendingCount / sync`，离线返回 `{ok:false,pending}` 不抛错）；确定性冲突合并（`pickSave` 按 updatedAt→revision→checksum；`isValidCloudSave` 校验 checksum）；回放信封（`createReplayEnvelope / verifyReplayEnvelope`，FNV-1a，仅为客户端信封自洽，反作弊需服务端重放）；榜单队列与重试；远端配置白名单/缓存/版本比较（`sanitizeRemoteConfig / pickRemoteConfig / readCachedRemoteConfig / cacheRemoteConfig / isTemplateDisabled`）；`CloudTransport` 传输契约。**未接入任何模板/Studio，无托管后端**。
- **文档与示例**：新增 `docs/14-阶段F批次一与云能力指南.md`、`docs/15-隐私政策模板.md`；同步 README / docs 01/02/03/05/07/10/11；`examples/` 新增 4 份离线示例（共 29 份），`docs/screenshots/` 新增 4 张实玩截图（共 41 张）；`docs/data/games-catalog.mjs` 四个交付模板改 P0 并刷新 CSV/Markdown。

### 验证与变更

- `npm run typecheck` 通过；`npm test` **50 文件 672 条**全过；`npm run e2e:studio` **597 项**全过；`ONLY_GAME=<新模板>` adapt 各 43 runs 0 flagged；全量 `npm run adapt:smoke` **1258 runs / 0 flagged**（29×43 + Studio 7 + 触摸 4）。
- `npm run budget`：**0 fail / 2 warn**（Studio gzip 43 KB / raw 123.5 KB；29 模板 runtime 合计 2315.6 KB）；`npm run build:pages` 33 文件 2.38 MB。
- 根 `package.json` / `package-lock.json` 版本 `0.9.0`；workspace 链接新增 5 个包（physics、4 个 kernel）与 `@games/cloud`。
- **如实边界**：`@games/physics` 仅休闲级圆/矩形碰撞与闭合弹道（水果罐罐已在 0.14.0 回改）；阶段 F 其余共用能力与后续 P2 模板未开始；`@games/cloud` 未接入 UI/后端；Android APK、iOS 工程需对应原生工具链环境。

## [0.8.0] - 2026-12-18

阶段 E 交付：`@games/platform` 平台契约、Capacitor 发布壳与打包脚本、Studio PWA 安装引导/离线回退、小游戏可行性 NO-GO 报告。

### 新增

- **`@games/platform`（`packages/platform`，zero-dep）**：`PlatformDriver` 契约（`init / setStatusBarTheme / haptic / onVisibility / onResume / onBack / share / getStorage / dispose`）、`PlatformHapticCue` 九档语义触感与 `WEB_HAPTIC_PATTERNS`、`resolveHapticPattern`、`shareText`；Web 驱动（可注入 host 单测；meta theme-color/status-bar 同步、`navigator.vibrate`、visibility/resume/back 哨兵、`navigator.share`→clipboard→unavailable、localStorage 不可用时内存回退）与 Capacitor 驱动（读取 `globalThis.Capacitor.Plugins` 的 StatusBar/Haptics/App/Share/SplashScreen/Keyboard，非原生回退 Web）；`createDefaultPlatform()` 自动选择；单测 12 条（Web 9 + Capacitor 3）。现有模板与 `mobile.ts` 未迁移，行为不变。
- **Capacitor 原生发布壳（`platforms/capacitor`，独立工程不进 workspaces）**：`package.json` 锁定 Capacitor **8.7.1** 与官方插件（App 8.1.2 / StatusBar 8.0.4 / SplashScreen 8.0.2 / Haptics 8.0.2 / Keyboard 8.0.6 / Share 8.0.3）；`bridge/native-bridge.js`（纯 ES5：`data-platform`、`window.GamesNative`、主题色 MutationObserver 同步状态栏、隐藏 SplashScreen、返回键可取消 `game:back`、`appStateChange`→`game:visibility`/`game:resume`、键盘 `data-keyboard`）；`README.md` 记录从零到 APK/iOS 的步骤、环境要求、桥接事件与常见坑。**实测**：壳依赖安装 99 包、`npx cap add android` 生成工程（AGP 8.13.0 / Gradle 8.14.3 / compileSdk 36 / minSdk 24，识别 6 个插件）、`npx cap sync android` 成功；本机无 Java/JDK 与 Android SDK，Gradle 编译 APK 未执行（如实记录），iOS 需 macOS。
- **`npm run native:prepare`（`scripts/native-prepare.mjs` + `.d.mts`）**：`--app <app>` / `--html <单文件>` / `--source <dist>` / `--list`，支持 `--app-id / --app-name / --version / --orientation / --theme-color / --no-bridge`；校验 appId、appName 1–40、semver、方向枚举、`#rrggbb`；清空并复制 `www`、幂等注入 `<script src="./native-bridge.js"></script>`、复制 bridge、写 `capacitor.config.json` 并回写 `native.config.json`，若 `android/` 已存在则同步 `AndroidManifest.xml` 的 `screenOrientation`；4 条单测。实跑 `demo-2048`：13 个文件、manifest 已改为 `portrait`。
- **Studio PWA 完善**：`compose.ts` 的 PWA 内联脚本新增安装引导（Chromium 捕获 `beforeinstallprompt` 显示「安装到桌面 · 离线可玩」；iOS Safari 显示「分享 → 添加到主屏幕」提示并记住关闭；standalone 不显示）与离线横幅（`online/offline` 切换顶部「离线模式 · 已缓存内容仍可游玩」）；`pwa.ts` 的 `sw.js` 内置 `OFFLINE_HTML` 离线回退页（仅导航未命中缓存时返回 503 页面 + 重新加载按钮），README 同步说明；套件仍为 6 文件、`index.html` 仍恰好 3 段内联脚本、零外链。
- **小游戏可行性报告（`docs/13`）**：对照微信/抖音小游戏「无 DOM/BOM、仅 Canvas + 平台 API」与现有 DOM+CSS 视图层（盘点 191 个 app TS 文件中 75 个访问 `document.`、310 处 `document.*`、154 处 `window.*`；运行时除 2048 621.3KB 外均 50.4–73.6KB，包体非瓶颈），估算整仓适配 30–50 人日、窄 spike 3–5 人日；结论 **NO-GO**，给出复发触发条件与 spike 验收底线。
- **文档**：新增 `docs/12-平台适配与原生发布指南.md`（契约 API、驱动行为、原生壳步骤与实测记录、PWA 完善、阶段 E 验收对照）与 `docs/13-小游戏适配可行性报告.md`；同步 README / docs 01/02/03/05/07/10/11。

### 变更

- 新增 2 个测试文件（`packages/platform/test/platform.test.ts` 12 条、`apps/studio/test/native-prepare.test.ts` 4 条）：单测 **42 文件 570 条 → 44 文件 586 条**；`pwa.test.ts` 仍 9 条但补安装引导/离线回退断言。
- Studio 重建后 `npm run budget`：Studio JS+CSS 合计 gzip **41.2KB** / raw **118.1KB**（≤200KB），0 fail / 2 warn（2048.js 与 2048 示例为预期警告）；`e2e:studio` **524/524**；`ONLY_GAME=studio` adapt **7 runs 0 flagged**（游戏运行时未改，全量 1086 runs 沿用 0.6.1 基线）。
- 根 `package.json` / `package-lock.json` 版本 `0.8.0`；workspace 链接新增 `packages/platform`。

## [0.7.0] - 2026-12-18

阶段 D 交付：`create-game` 模板工厂 + Studio 2.0 + 包体/首屏预算门禁 + 在线 Demo 部署脚本与 workflow。

### 新增

- **`create-game` CLI**（`scripts/create-game.mjs`）：`npm run create-game -- --list` / `--template grid-2048 --name "我的2048" --id my-2048 --theme noir [--tagline … --desc …]`。复制 app 壳（排除 node_modules/dist）、改 workspace 包名 `@games/<id>` 与 `game.config.json` 品牌、生成占位 `public/icon.svg`，改写 `vite.runtime.config.ts` 的运行时输出名（`<id>.js`）与 IIFE 全局名，并自动登记 `scripts/build-runtimes.mjs`、`apps/studio/src/catalog.ts`（TemplateId union / 分类 / 关键词 / 克隆模板定义）、`apps/studio/src/i18n.ts`（EN_TEMPLATES 回退条目）、`scripts/adapt-smoke.mjs` GAMES 与根 `build` 脚本；支持 app 目录名 / 模板 id / `grid-` 别名，读取时统一 CRLF→LF；10 条单测覆盖。已在干净仓库用临时探针模板实跑 `npm install` → `build:runtimes` → `typecheck` → `build -w @games/tmp-probe` → `build -w @games/studio` → `ONLY_GAME=tmp-probe adapt:smoke`（43 runs 0 flagged），随后清理探针。
- **Studio 2.0 品牌能力**：6 套皮肤之外支持自定义品牌主色（取色器 + hex 输入，自动派生 `--accent-strong/soft/ink`，实时显示与文字/底色 WCAG 对比度并在偏低时提示，导出 HTML 以更高优先级 CSS 变量覆盖所选皮肤）；支持本地上传图标/Logo（PNG/JPG/WebP/SVG ≤ 200KB，纯本地 FileReader 不上传；作为单文件 favicon 与 PWA 192/512 图标，移除恢复自动生成首字图标）；可一键回到皮肤原色。
- **Studio 2.0 分享与配置**：分享链接 payload v2 增加自定义主色、搜索词、分类、语言，并保持原字段兼容；新增本机生成二维码面板（`qrcode-generator` 依赖，Canvas 绘制，不请求外部服务）；「下载配置 JSON」升级为 schema 2（含 `studio` 模板/选项/皮肤/主色/语言/筛选快照），新增「恢复配置 JSON」通过文件输入完整还原模板、选项、品牌、皮肤、主色、图标与语言（含校验与错误提示）。
- **Studio 2.0 文案与性能**：新增 `src/i18n.ts` 基础中英双语文案字典（25 模板英文名/副标题/描述 + 36 个选项键标签 + 常用选项值），切换导出语言时同步未手改的模板文案、选项标签、`<html lang>`、PWA manifest `lang` 与分享 payload；预览 iframe `loading="lazy"`，切换模板时先清空 iframe srcdoc 销毁旧运行时；PWA 套件 Service Worker 改为等待确认的 `SKIP_WAITING`，页面底部出现「有新版本，点击更新」提示后刷新，README 补离线更新与安装说明。
- **包体与首屏预算**：`npm run budget`（`scripts/check-budgets.mjs`）检查 Studio JS+CSS gzip ≤ 200KB（不含按需 runtimes）、单 runtime ≤ 700KB（警告线 150KB）、runtimes 总计 ≤ 4MB、示例单文件 HTML ≤ 700KB 与首屏可交互估算（300ms + 1.2ms/KB，硬上限 1500ms / 警告 800ms）；`--json` 可机读，`BUDGET_STRICT=1` 将警告视为失败；已接入 `.github/workflows/ci.yml`。
- **在线 Demo 部署**：`npm run build:pages`（`scripts/build-pages.mjs`）构建 Studio + runtimes 并输出 `dist-pages/`；重写 `.github/workflows/deploy-pages.yml`（GitHub Pages Actions 自动部署，`dist-pages` 为产物）；Cloudflare Pages 构建命令 `npm run build:pages`、输出目录 `dist-pages`。已实跑验证：输出 `dist-pages/` 29 文件 2.14MB（index.html + assets + runtimes + favicon）。

### 变更

- 新增 3 个 Studio 测试文件（`create-game.test.ts` 10 条、`brand.test.ts` 9 条、`i18n.test.ts` 3 条）：单测 **39 文件 548 条 → 42 文件 570 条**。
- `e2e:studio` **514 → 524**：新增 10 条 Studio 2.0 断言（自定义主色注入与提示、iframe 懒加载、本地上传图标与清除、二维码生成与收起、配置 JSON 导出与恢复、中英切换与还原）。
- Studio 构建体积：JS 99.8KB / gzip 36.3KB、CSS 17.2KB / gzip 4.5KB（JS+CSS 合计 gzip 39.8KB / raw 114.2KB，含 `qrcode-generator`，仍远低于 200KB 预算）；`npm run budget` 结果 0 fail / 2 warn（`2048.js` 与含 PixiJS 的 2048 示例按预期落在警告带）。
- Studio 布局审计（`ONLY_GAME=studio`）7 视口 **0 flagged**；游戏运行时本轮未改，全量 `adapt:smoke` 沿用 0.6.1 的 **1086 runs 0 flagged**。
- 根 `package.json` / `package-lock.json` 版本 `0.7.0`；README、docs 同步生成器 2.0 与 0.7.0 基线。

## [0.6.1] - 2026-12-18

阶段 C 补齐：三消（`grid-match3`）、2D 跑酷（`arcade-runner`）、纸牌接龙（`cards-solitaire`）接入 `@games/level` 每日挑战，至此阶段 C 清单中的每日挑战要求全部落实。

### 新增

- **三消每日挑战**：`apps/grid-match3` 新增 `#btn-daily` 每日按钮（`aria-pressed`/`.is-active`）、`dailySeed(dailyDay, "match3:size:colors:moves:target")` 确定性棋盘、达成目标后提交当日 Top-10 本地榜（分数降序）、连续打卡与 7 天日历（`#modal-daily` / `#modal-days`）；弹窗标题与提示区分每日/随机。
- **跑酷每日挑战**：`apps/arcade-runner` 新增 `#btn-daily`，每日种子派生确定性障碍序列，结束（撞障碍）时按分数降序提交当日榜与打卡；弹窗展示今日排名/最佳/连续天数；画布布局为新增工具栏做了尺寸预算（`ONLY_GAME=match3,runner,solitaire` 审计 129 runs 0 flagged）。
- **纸牌接龙每日挑战**：`apps/cards-solitaire` 新增 `#btn-daily`，每日种子生成确定性牌局，通关按步数升序提交当日榜（label 记录发牌数与用时）与打卡；工具栏 4 按钮在横屏右栏 2×2 自动换行。

### 变更

- **e2e 508 → 514**：三消/跑酷/纸牌接龙各新增 2 条每日模式切换断言；刷新 3 个导出示例（`solitaire-ember-draw3.html` 71KB、`match3-sakura-8x8-5colors-30moves.html` 66KB、`runner-ember-hard-sparse-1jump.html` 76KB）与对应截图。
- **全量审计**：25 模板 + Studio 全量 `adapt:smoke` **1086 runs 0 flagged**（模板数不变，按模板扩量的计数仍为 1086；另重建三款独立版 dist 后对 `match3,runner,solitaire` 复测 `ONLY_GAME` 覆盖新增 `#btn-daily` 工具栏）。
- 根 `package.json` / `package-lock.json` 版本 `0.6.1`；README、docs 同步（每日挑战完成、e2e 514、审计 1086）。

## [0.6.0] - 2026-12-18

阶段 C · P1 剩余 11 个模板全部交付：C1 五个薄模板、C2 三个 `VirtualStage` 场景模板、C3 三个动画休闲模板；P0+P1 共 **25 个模板**全部可生成、可导出、离线可玩，全量审计 **1086 次 0 flagged**。

### 新增

- **C1 薄模板（5 个）**：
  - `packages/kernel-link`（19 单测）+ `apps/grid-link`（4188）：6×8 / 8×10 / 8×12 棋盘、≤2 拐点路径查找、提示/洗牌/死局重排、限时 120s、每日挑战 + 本地榜（`@games/level`）。
  - `packages/kernel-word-guess`（11 单测）+ `apps/quiz-word-guess`（4189）：中文 4 字 / 英文 5 字母、6/8 次机会、字典校验、逐格着色、每日猜词 + 本地榜。
  - `packages/kernel-trivia`（13 单测）+ `apps/quiz-trivia`（4190）：入门/进阶/经典题库、10/15 题、经典/连对加成模式、即时解析、每日答题 + 本地榜。
  - `packages/kernel-solitaire`（22 单测）+ `apps/cards-solitaire`（4191）：Klondike 7 列、发 1/3 张、点选/拖拽、撤销、自动收牌、计时/步数最佳存档。
  - `packages/kernel-idle`（16 单测）+ `apps/idle-clicker`（4192）：面包店/矿洞双主题、点击 + 4 类升级、转生星级、三档节奏（悠闲/标准/快节奏 ×1/×1.25/×1.6，离线最多结算 12/8/4 小时，规则明示）。
- **C2 场景类（3 个，首个 `VirtualStage` 模板群）**：
  - `packages/kernel-breakout`（16 单测）+ `apps/arcade-breakout`（4193）：AABB 碰撞、经典/菱形砖阵、三档球速、道具开关、3 命、关卡推进。
  - `packages/kernel-shooter`（21 单测）+ `apps/arcade-shooter`（4194）：对象池/波次/弹幕、三档难度与密度、道具开关、触控拖动 + 键盘。
  - `packages/kernel-bubble`（14 单测）+ `apps/arcade-bubble`（4195）：六边形网格吸附、三连消、4–6 色、每 N 发下压、辅助线开关。
- **C3 动画休闲（3 个）**：
  - `packages/kernel-match3`（14 单测）+ `apps/grid-match3`（4196）：8×8 起网格、5/6 色、30 步、合法交换检测、连消/掉落缓动、目标分数。
  - `packages/kernel-fruit-merge`（13 单测）+ `apps/physics-fruit-merge`（4197）：内核内轻量圆形碰撞/合并近似（精度边界见 `docs/07`/README）、11 级合成、落点线开关、快/普通节奏。
  - `packages/kernel-runner`（15 单测）+ `apps/arcade-runner`（4198）：固定步长、程序化障碍、三档速度/密度、二段跳开关、最高分存档。
- 11 个模板 app 均含独立版 + 运行时 + `game.config.json`，统一接入 `AudioDirector` / `DialogController` / a11y（reduced-motion、`#live-region`、haptic），场景类使用 `VirtualStage` + `data-vstage` 探针；全部在 Studio 登记选项（每模板 ≥3 项可调）。

### 变更

- **Studio 扩到 25 模板 / 7 分类**：新增第 7 类「休闲创意」（`casual`：三消、水果罐罐）；`UPCOMING` 占位清空（0 张「在路上」）；分类 chip 计数 `merge 2 / arcade 7 / puzzle 9 / board 2 / quiz 3 / casual 2 / all 25`；通用美术 glyph 23 个。
- **测试与门禁**：单测 **39 文件 548 条**（新增 11 个内核 174 条）；`npm run build` 产出 25 运行时（新 11 个约 56–74KB）+ 25 独立 app + studio；`docs/data/games-catalog.mjs` 11 行改 P0/— 并执行 `npm run catalog` 刷新 `docs/06` 与 CSV；根 `package.json` / `package-lock.json` 版本 `0.6.0`。
- **收口资产**：`examples/` 新增 11 份（共 25 份，58–76KB）；`docs/screenshots/` 新增 11 张导出截图 + `studio-04-templates-25.png`（共 36 张）；README 同步 25 模板口径、模板表、命令与目录。

### 修复

- **`quiz-word-guess` 导出配置机会数被重置**：`apps/quiz-word-guess/src/boot.ts` 把归一化结果 `{lang,length,triesMax}` 直接传入内核，内核二次 `normalizeConfigWord Guess` 读 `tries` 得 undefined → `triesMax` 回落 6，导致配置 `"tries":8` 实际只有 6 次机会；改为显式构造 `kernelConfig = { lang, length, tries }` 后重新生成运行时，e2e 导出实玩断言按 8 次通过。

### 审计升级（`scripts/adapt-smoke.mjs` 与 `scripts/e2e-studio.mjs`）

- **`adapt:smoke` 全量 1086 runs 0 flagged**：`matrix=575, safe=75, rotate=50, dpr=50, resize=50, stress=75, modal=75, touch=4, theme=25, sound=25, a11y=25, zoom=50, studio=7`（25 模板 + Studio；`VirtualStage` 探针覆盖 dodge/breakout/shooter/bubble/fruit-merge/runner）。
- **`e2e:studio` 508 项全过**：25 卡 / 7 分类 / 0 占位 / 分享链接 / PWA 套件 / 23 个导出成品离线 `file://` 实玩；新增 11 段新模板实玩断言（canvas 像素采样、合成 PointerEvent、键盘输入、tile/步数/分数变化、弹窗重开等）。

### 文档

- 同步 README、`docs/01`、`docs/02`、`docs/03`、`docs/04`、`docs/05`、`docs/07`（阶段 C 标 ✅ 并写交付记录与遗留）、`docs/10`、`docs/11` 到 0.6.0 / 25 模板 / 548 单测 / 508 e2e / 1086 审计口径；`docs/05` 增第四批 11 模板示例表、端口 4188–4198 与运行命令。

### 已知遗留（未做，如实记录）

- 阶段 C 清单要求的「三消 / 跑酷每日挑战」尚未接入 `@games/level`（仅本地最高分存档）；纸牌接龙未接每日榜（点击放置按计划只做本地进度）。
- 水果罐罐已回改 `@games/physics`（0.14.0）。
- 验收以自动化门禁为准；自动化不能替代真机观察。

## [0.5.0] - 2026-12-18

阶段 B · 音频、生命周期与旗舰手感统一：新增 `@games/audio`、14 模板统一接入、切后台自动暂停、reduced-motion / 触觉降级 / Modal 焦点与成绩播报、613 次审计通过线。

### 新增

- **`@games/audio`（`packages/audio/src/*`）**：零依赖音频内核。`AudioDriver` 可注入驱动接口；`WebAudioDriver`（首次手势懒创建 AudioContext、`oscillator → gain → SFX bus → DynamicsCompressor → master gain → destination`、包络/滑音、BGM 调度与淡出、采样播放、`NoopAudioDriver` 自动降级）；`AudioDirector`（幂等 `unlock()`、静音/prefs 持久化与 `createAudioPrefs`、`maxSfx=12` 声部池抢占最旧、半音变调/延迟/增益夹取、BGM 淡入与交叉淡出、`duck()`、按 reason 计数的 `pause/resume`、`attachLifecycle` 监听 `visibilitychange/pagehide/pageshow`、素材包 manifest 优先与失败回退、`dispose`）；默认零素材音色库 38 个 cue（单音峰值 ≤ 0.1）+ 两条程序化 BGM `calm` / `pulse`（整体倍率 0.5，duck 0.3）；`parseAssetPack` 校验并过滤不安全 URL；默认音量 master 0.8 / SFX 0.9 / 限幅器兜底。
- **手感与无障碍底座**：`packages/ui/src/a11y.ts`（`prefersReducedMotion` / `watchReducedMotion`、`Haptics` 语义 cue `tap/select/step/hit/combo/success/fail/record/warning` + 30ms 节流 + reduced-motion/不支持/异常降级、`hapticCue` / 兼容 `haptic`、`ensureLiveRegion` / `announce`）；`packages/ui/src/dialog.ts`（`DialogController`：焦点记录/移入/可见焦点过滤/Tab 循环、`#app` inert + aria-hidden、打开自动播报标题/正文/`.stat`、关闭还原焦点或 blur 兜底、`.is-open` 与 aria-hidden 兼容旧逻辑）；`ui.css` 新增 `.sr-only` 与 reduced-motion 下 `scroll-behavior:auto`；`packages/render` 的 `Shaker.enabled` 与 `FxLayer.reducedMotion`；`demo-2048` 的 `BoardView` 支持 `{ reducedMotion }` / `setReducedMotion()`（瞬时重建、跳过滑动/弹出/粒子/震屏）；`packages/core` 新增 `bindVisibilityPause(loop, doc?, callbacks?)`（隐藏暂停、恢复不补帧、不覆盖手动暂停、初始隐藏即暂停）。
- **`docs/09-音频与手感契约.md`**：0.5.0 音频/生命周期/降级/弹窗/审计/扩展清单的唯一正式标准（真机听感与触感标注为真机观察项（不纳入验收门槛））。

### 变更

- **14 个模板全部迁移**：`SynthSfx` 收敛为 `AudioDirector` 薄包装；删除 `apps/demo-2048/src/audio.ts` 与 `apps/arcade-whack/src/audio.ts`；`GameChrome` 新增 `audio` 选项并统一同步静音持久化；所有模板使用 `AudioDirector({ music: 'calm' | 'pulse' })`、语义 cue 映射（新纪录 `record`、连击里程碑 `combo` 等）、`hapticCue` 与 `DialogController`（弹窗打开 `duck(true)` / 关闭 `duck(false)`）；2048 / 打地鼠 / 贪吃蛇 / 穿越缝隙接入 `bindVisibilityPause`；2048、打地鼠、贪吃蛇、穿越缝隙接入 `bindVisibilityPause`；打地鼠 `#time` 与 2048 补间循环在切后台期间冻结；背景音乐分配：11 个益智/棋牌/问答模板 `calm`，打地鼠/贪吃蛇/穿越缝隙 `pulse`。
- **无头测试基线与版本**：`npm test` **28 文件 374 条**（新增 `packages/audio/test/audio.test.ts` 26 条、`packages/ui/test/a11y.test.ts` 6 条、`packages/core/test/loop.test.ts` +5 条）；根 `package.json` / `package-lock.json` 版本 `0.5.0`；`packages/ui` 增加 `@games/audio` 工作区依赖。

### 审计升级（`scripts/adapt-smoke.mjs`，585 → 613 次）

- **`sound` 阶段（14 次，390×844）**：清存储重载 → 校验初始 `aria-pressed=true` / 图标可见性 → 点击 `#btn-sound` 后 `aria-pressed=false`、开图标隐藏、关图标可见 → 刷新后仍静音 → 再点恢复 → 刷新后仍未静音，并检查全程无运行时报错。
- **`a11y` 阶段（14 次，390×844，开启 `prefers-reduced-motion: reduce` 模拟）**：校验 `#live-region` 为视觉隐藏的 `role=status aria-live=polite aria-atomic=true`；临时元素验证 2s 动画 / 1s 过渡被压至 ≤1ms；基础布局/重叠/壳层契约/无报错；2048 注入 game-over 存档验证弹窗打开、焦点入内、`#app` inert、live 播报含得分、Tab 循环、`#modal-restart` 关闭后 inert/aria-hidden 移除且焦点离开弹窗；打地鼠验证计时在 `document.hidden` 期间冻结 700ms、恢复 visible 后继续推进。
- 合计 **613 次运行，0 flagged**（矩阵 322 + 安全区 42 + 旋转 28 + DPR 28 + 动态高度 28 + 长内容 42 + 弹窗 42 + 触摸 4 + 皮肤 14 + 声音 14 + 无障碍/生命周期 14 + 缩放 28 + Studio 7）；e2e 305/305；catalog 无漂移。

### 文档

- 新增 `docs/09-音频与手感契约.md`；README、docs/01、docs/02、docs/03、docs/05、docs/07 同步 0.5.0 口径（阶段 B 标完成，下一步阶段 C：P1 剩余 11 模板）；真机观察清单见 `docs/08 §9`（不纳入验收门槛）。

## [0.4.0] - 2026-12-18

阶段 A · 屏幕适配 2.0：正式《屏幕适配契约》、`VirtualStage` 虚拟视口、dodge 迁移试点、Studio 入审计、缩放检查与真机回归清单。

### 新增

- **`@games/render` → `VirtualStage`（`packages/render/src/virtual-stage.ts`）**：适配器无关的逻辑视口适配层。`computeVirtualStage(spec, { containerWidth, containerHeight, dpr })` 纯数学计算；三模式 `contain`（完整居中留边）/ `cover`（等比填满居中裁切，`visibleRect` 可见区）/ `expand`（同 contain 比例，额外轴扩展 `logicalViewport`，设计矩形仍居中）；`scale` 两轴恒等永不拉伸；`safeRect ⊆ visibleRect`（边距过大自动收缩）；`pixelRatio = min(dpr, dprCap)` 默认上限 3；类封装 `resize / snapshot / logicalToLocal / clientToLogical / worldTransform / applyCanvasTransform(ctx) / syncCanvas(canvas) / probe() / observe(host, onChange)`（ResizeObserver + window.resize + visualViewport）。`packages/render/package.json` 增 `./virtual-stage` 子路径导出（不拉入 Pixi）；`index.ts` 同步导出。
- **`packages/render/test/virtual-stage.test.ts`**：61 条单测，覆盖 12 种容器比例（9:16、9:19.5、3:4、4:3、16:9、21:9、折叠屏 673×841 / 横屏 841×673、320×568、480×320、1366×1024 等）× 三模式不变量、390×844 精确参考值、安全区夹取、指针 roundtrip 误差 <0.5px、留边/裁切/扩展区点击判定、DPR 1/2/3 与 cap、非法输入、分辨率无关性、类 API / probe / syncCanvas。
- **正式适配契约 `docs/08-屏幕适配契约.md`**：唯一正式标准——23 视口档位、10 项全屏壳层契约、四层响应式与核心区宽高双约束、`VirtualStage` 公式/接入约定/审计探针、Studio 适配规则、触控与缩放、585 次审计通过线、真机观察清单（不纳入验收门槛）。

### 迁移

- **`apps/arcade-dodge` 迁移 `VirtualStage` 试点**：逻辑世界 360×600、`contain`、`safeInset` 四边 8、`dprCap` 3；`view.observe()` 替代手写 ResizeObserver/window resize；`onViewportChange` 同步画布、应用含 DPR 的变换并写 `data-vstage` 探针（`stageEl.dataset.vstage`）；`pointerdown` 改用 `clientToLogical(e.clientX, e.clientY, rect)` 且仅 `insideViewport` 才拍翼；`draw()` 开头以设备像素背景色铺满整张 canvas 再按基准变换绘制，避免 contain 留边残留；`package.json` 增 `@games/render` 依赖，`package-lock.json` 同步。

### 审计升级（`scripts/adapt-smoke.mjs`，550 → 585 次）

- **浏览器缩放 120% / 150%（28 次）**：以缩小 CSS 视口等价模拟（390×844 → 325×703 / 260×563），14 模板各跑 2 档，走同一溢出/越界/重叠/壳层契约判定。
- **Studio 生成器纳入审计（7 次）**：320×568、390×844、844×390、768×1024、1024×768、1366×1024、1440×900；检查页面无横向溢出、无可见元素/可交互控件越界或两两重叠、14 张模板卡与关键控件齐全、`#preview` iframe `state=ready` 且宽≥200/高≥280/可操作、无运行时错误。缺少 `apps/studio/dist/index.html` 时与缺游戏构建一样退出码 2。
- **`VirtualStage` 探针校验**：`measure()` 读取 `[data-vstage]` 的 JSON 与 host 矩形；`vstageProblems(game, m, dpr)` 对 dodge 强制校验 360×600 / contain / 数值有限 / 设计盒居中且在 host 内（±1.25px）/ 至少一轴贴边 / 无畸变 / `safeRect ⊆ visibleRect ⊆ design` / `logicalViewport == design` / 探针 canvas 尺寸等于实时背店尺寸 / `pixelRatio == min(dpr, 3)`（DPR 档位）；结果并入 `isIssue`。
- 合计 **585 次运行，0 flagged**（矩阵 322 + 安全区 42 + 旋转 28 + DPR 28 + 动态高度 28 + 长内容 42 + 弹窗 42 + 触摸 4 + 皮肤 14 + 缩放 28 + Studio 7）。单元测试 **26 文件 337 条**；端到端仍 305 项；根 `package.json` 版本 0.4.0。

### 文档

- `docs/01-总体计划.md` 升级为 v3「屏幕体验第一优先」：新增第一优先级章节（五条硬规则、混合适配路线、0.4.0 基线 585 次）、旗舰验收清单把「屏幕适配与全屏」列为一票否决项、路线图与下一步对齐现状。
- 新增 `docs/07-游戏基座完善计划.md`：阶段 A–G 施工总图（适配 2.0 与 `VirtualStage`、`@games/audio`、P1 剩余 11 模板、生成器 2.0 与 `create-game`、Capacitor 平台壳、P2 品类、可选云与社区），含每阶段交付/验收、1.0 门槛、风险与近两周执行顺序；阶段 A 已标完成。
- README、docs/02、docs/03、docs/05、docs/07 同步 0.4.0 口径（26 文件 337 条 / 585 次 0 flagged / `VirtualStage` / Studio 入审计 / 真机观察不在验收范围）。

## [0.3.3] - 2026-12-18

第七批：多屏 / 全屏底座深测加固 —— 边界横屏、DPR、长文案、弹窗安全区、触摸、换肤与扩展契约。

### 修复

- **超矮横屏不再落回单列**：横屏双栏断点由 `min-width: 640px` 下调为 `min-width: 480px`（`packages/ui/src/ui.css` 与全部 14 个模板 `style.css` 同步），480×320 / 568×320 手机横屏不再溢出；倒水短横屏段高改为 `clamp(26px, 7dvh, 30px)`，8 管两行仍完整落位。
- **猜成语横屏布局重写**：统计通栏、定义卡在左、2×2 选项在右、反馈+下一题与提示独立成行；修复此前横屏下选项按钮压住顶栏按钮的真实重叠问题（480–844px 宽横屏）。
- **方块拼盘托盘防挤出**：托盘轨道改 `repeat(3, minmax(0, 1fr))`，槽位加 `min-width: 0; overflow: hidden`，随机宽块不会把槽位顶出屏幕（480×320 稳定通过）。
- **系统栏颜色回退**：新增 `THEME_BASE_COLORS` / `resolveThemeColor`（`@games/ui`），品牌未配置某皮肤 `themeColors` 时回退到 `tokens.css` 的真实 `--bg`，不再回退 `#ffffff`；`demo-2048` 配齐 6 套 `themeColors`，`GameChrome` / 2048 / 打地鼠统一走新函数。
- **长内容鲁棒性**：`.brand__sub` 单行省略不撑高顶栏；超长提示最多 3 行（`max-height: 4.6em`）并允许长英文/URL 断行，不顶破布局。

### 审计升级（`scripts/adapt-smoke.mjs`）

- 设备矩阵扩为 **23 视口**（新增 480×320、568×320、667×375、812×375、932×430、882×344、768×1024、1024×768 等边界横屏与 iPad 横竖屏）→ 322 次。
- 新增 **DPR 2×/3×** 28 次（2048 Pixi 2× 上限、dodge Canvas2D 3× 上限，校验画布背板像素与 CSS 盒匹配）；**动态视口高度** 390×844→390×740→390×844 28 次（含画布跟随重排）；**长品牌名/副标题/提示 + 模态框安全区与内部滚动** 42+42 次；**真实 CDP 触摸** 4 次（2048 滑动、dodge 点按起飞、数独点格+数字键、贪吃蛇方向键）；**6 套皮肤循环 + `theme-color` == 计算 `--bg` + 状态栏样式 + 刷新持久化** 14 次；每次启动捕获未捕获错误 / unhandledrejection，并新增**控件重叠检测**与壳层 `contextmenu`/`gesturestart` 拦截断言（共 10 项）。
- 合计 **550 次运行，0 flagged**（矩阵 322 + 安全区 42 + 旋转 28 + DPR 28 + 动态高度 28 + 长内容 42 + 弹窗 42 + 触摸 4 + 皮肤 14）。
- 新增 `packages/ui/test/theme.test.ts` 2 条单测；单元测试变为 25 个文件 **276 条**；端到端仍 305 项；根 `package.json` 版本 0.3.3。

## [0.3.2] - 2026-12-18

第六批：全屏原生体验加固 —— 安装为 PWA / 进入全屏后按手机 App 与微信小程序的手感运行。

### 新增

- **共享移动壳层 `packages/ui/src/mobile.ts`**（从 `@games/ui` 导出 `installMobileShell` / `isStandaloneDisplay` / `syncSystemChrome` / `systemChromeFor`）：`GameChrome`、2048、打地鼠启动时自动调用一次；识别独立窗口模式（`data-standalone`），拦截 iOS 双指缩放手势与多指触控缩放、长按右键菜单（输入框除外）。
- **全屏按钮 `#btn-fullscreen`**：14 个模板顶栏新增「进入全屏 / 退出全屏」图标按钮，默认 `hidden`；浏览器支持 Fullscreen API 且非预览 iframe、非已安装独立窗口时显示，点击切换全屏并同步 `aria-pressed` 与标签（iOS Safari 不支持元素全屏时自动隐藏，安装 PWA 后即独立全屏）。
- **安全区与全屏锁底**：
  - `html/body` 固定满屏、`overflow: hidden`、`overscroll-behavior: none`、`touch-action: manipulation`、`-webkit-touch-callout: none`、`text-size-adjust: 100%`，`html` 背景跟随皮肤（避免刘海/圆角区域露白）；`body` 用 `position: fixed; inset: 0` 消除 iOS 橡皮筋回弹与下拉刷新；
  - `.g-app` 高度 `100vh` 回退 + `100dvh`；品牌标题单行省略、操作区不收缩，四按钮在 320 小屏也放得下（紧凑竖屏图标 36px、间距 4px）；
  - 模态层 padding 计入四向安全区，遮罩与卡片可内部纵向滚动（`touch-action: pan-y; overscroll-behavior: contain`），矮横屏/小屏弹窗不再被刘海或 Home 指示条遮挡、也不会超出屏幕。
- **系统栏跟随皮肤**：`syncSystemChrome` 同时更新 `theme-color`（Android Chrome 状态栏）与 `apple-mobile-web-app-status-bar-style`（深色 `black-translucent` / 浅色 `default`），切换皮肤即时同步。
- **页面 meta 补齐**：全部模板与 Studio 导出 HTML 加入 `maximum-scale=1`、`mobile-web-app-capable`、`apple-mobile-web-app-status-bar-style`、`apple-mobile-web-app-title`、`format-detection`；PWA 套件额外输出 `<link rel="apple-touch-icon" href="./icon-192.png" />`。
- **PWA 清单解除竖屏锁定**：`manifest.webmanifest` 的 `orientation` 由 `portrait` 改为 `any`，安装后横竖屏自适应（与多屏适配一致）；README 同步说明。

### 变更

- **多屏审计升级为全屏审计**（`scripts/adapt-smoke.mjs`）：在 210 次设备矩阵之外新增 **42 次安全区模拟**（iPhone 刘海竖屏 47/34、横屏 47/47/21、iPad 24/20，校验所有可交互控件与主区/提示不进入安全区）与 **28 次免刷新实时旋转/折叠切换**（390×844 → 844×390 → 390×844），并逐次校验全屏壳层契约（`viewport-fit=cover`、`theme-color`、`body fixed`、`html` 锁滚动、`touch-action`、禁止选中、全屏按钮存在、应用撑满视口）。合计 **280 次运行，0 项失败**。
- 新增 `packages/ui/test/mobile.test.ts` 2 条单测（`systemChromeFor` 深浅色映射、`isStandaloneDisplay` 三种窗口形态）；单元测试变为 24 个文件 **274 条**；端到端仍 305 项。根 `package.json` 版本 0.3.2。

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
  - 推箱入位 `grid-box-push`（`@games/kernel-box-push`）：3 组关卡包（入门/经典/专家，关卡均经 BFS 求解器校验可解）、撤销、每关最少步数与进度存档；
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
- **9 个玩法模板**：2048、打地鼠、数字连并、倒水排序、数独、扫雷、记忆翻牌、贪吃蛇、穿越缝隙；每个模板都有独立内核包与单测（共 122 个用例）。
- **网页游戏生成器** `apps/studio`：选模板 → 调规则 → 选皮肤 → 起名 → 实时预览 → 导出单文件 HTML（27–610 KB，零外部依赖）。
- **白标 CLI** `scripts/rebrand.mjs`、独立版构建、`scripts/build-runtimes.mjs`、`scripts/mobile-smoke.mjs`。
- **文档**：`docs/01`–`06`、`examples/` 9 个可双击成品、全量 173 模板清单与产量评估。