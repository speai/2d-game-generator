# Games · 开源移动端游戏底座（白标 + 品类模板 + 网页生成器）

一套可开源、可白标的移动端 2D 游戏底座：**平台底座（`packages/*`）100% 共用，玩法按品类做成内核与模板，生成器（`apps/studio`）把模板变成用户点选即得的成品游戏**。同模板只改名字/规则/皮肤就能上线；换玩法只写一个新内核，底座照用。

当前仓库包含可运行底座、**91 款模板**（数字合并、打地鼠，12 个第一批薄模板/内核模板，以及 11 个 P1 模板：连连看、猜词、知识答题、纸牌接龙、点击放置、打砖块、飞机射击、彩球连消、三消、水果罐罐、2D 跑酷，0.9.0 新增的 4 个阶段 F 第一批模板：数织、华容道、弹弓抛射、切水果，以及 0.10.0 新增的 6 个阶段 F 第二批模板：塔防、肉鸽牌组、挖矿放置、农场种植、寻找隐藏物、回合地牢，0.11.0 新增的 4 个阶段 F 第三批模板：屋檐连跳、乒乓球对打、投篮、节奏记忆，0.12.1 完成全仓版权与知识产权合规清理，0.13.0 新增的 4 个阶段 F 第四批模板：分支故事、聊天谜案、找不同、云朵咖啡——共用新 `@games/narrative` 分支叙事框架，剧情/场景/配方 100% 原创，0.15.0 新增的 4 个阶段 F 第五批模板：黑白棋、海战棋、迷宫穿行、孔明棋——共用新 `@games/board` 棋盘/寻路/搜索底座，图形文案 100% 原创并规避注册品牌名，0.16.0 新增的 4 个阶段 F 第六批模板：方格跳棋、一笔画、激光反射、快艇骰子——共用新零依赖 `@games/grid-ui` 棋盘/网格交互层，4 个既有模板回迁，0.18.0 新增的 4 个阶段 F 第八批模板：台球、迷你高尔夫、点球射门、飞镖挑战——新增零依赖瞄准/拖拽/轨迹交互共用层 `@games/aim` 与 4 个零第三方依赖内核，全部 Canvas 2D 过程式绘制、零第三方素材，英文名 `Pool Clear / Mini Golf / Penalty Kick / Dart Board`），**6 套皮肤**、**每日挑战/本地榜/连续打卡**与**PWA 安装套件导出**，以及 **Studio 2.0 网页端游戏生成器**（0.7.0：自定义品牌主色/本地上传图标、分享链接带筛选 + 本机二维码、配置 JSON 导出/恢复、中英基础文案、PWA 更新提示、包体预算门禁；0.8.0 新增 `@games/platform` 平台契约、Capacitor 原生发布壳、PWA 安装引导与离线回退、小游戏 NO-GO 报告；0.9.0 新增 `@games/physics`、4 个新模板与可选 `@games/cloud` 离线优先云内核；0.10.0 新增 `@games/roguelike` / `@games/deck` / `@games/idle` 三个共用框架与 6 个新模板；0.11.0 新增屋檐连跳、乒乓球对打、投篮、节奏记忆 4 个体育/节奏模板；0.12.0 把 `@games/platform` 平台适配层通过 `@games/ui` 平台桥接入全部 43 个模板并修复 Web 存储驱动；0.13.0 新增分支故事、聊天谜案、找不同、云朵咖啡与 Studio 素材合规提示；0.14.0 新增自动合规门禁 `npm run compliance`、Studio 使用条款与导出合规确认，重导出 43 份示例，水果罐罐回改 `@games/physics`；0.15.0 新增 `@games/board` 共用底座与黑白棋 / 海战棋 / 迷宫穿行 / 孔明棋 4 个模板，模板 43→47，全量重导出 47 份示例；0.16.0 新增 `@games/grid-ui` 共用交互层与方格跳棋 / 一笔画 / 激光反射 / 快艇骰子 4 个模板，模板 47→51，全量重导出 51 份示例；0.17.0 新增 `kernel-fall / kernel-arrow / kernel-pop / kernel-stack` 与方块消行 / 箭头消消 / 同色点消 / 堆叠大师 4 个模板，模板 51→55，全量重导出 55 份示例；0.18.0 新增 `@games/aim`、`kernel-pool / kernel-golf / kernel-soccer / kernel-darts` 与台球 / 迷你高尔夫 / 点球射门 / 飞镖挑战 4 个模板，模板 55→59，全量重导出 59 份示例；0.19.0 新增 `@games/timing`、`kernel-flip / kernel-skip / kernel-fishing / kernel-keys` 与翻转瓶 / 打水漂 / 静水垂钓 / 节拍琴键 4 个模板，模板 59→63，全量重导出 63 份示例；0.20.0 新增 `@games/brush`、`kernel-color / kernel-scratch / kernel-fidget / kernel-organize` 与数字填色 / 涂抹修复 / 捏泡泡 / 收纳整理 4 个模板，模板 63→67，全量重导出 67 份示例；0.21.0 新增 `@games/motion`、`kernel-jet / kernel-gravity / kernel-glider / kernel-tower` 与喷气飞行 / 重力翻转 / 纸飞机滑翔 / 平衡塔 4 个模板，模板 67→71，全量重导出 71 份示例；0.22.0 新增 `@games/interact`、`kernel-cook / kernel-fix / kernel-flower / kernel-dressup` 与下厨时刻 / 修补小屋 / 花束工坊 / 衣橱搭配 4 个模板，模板 71→75，全量重导出 75 份示例；0.23.0 新增 `@games/match`、`kernel-columns / kernel-triple / kernel-lines / kernel-merge-orders` 与宝石方阵 / 三合一消除 / 连线方块 / 合成订单 4 个模板，模板 75→79，全量重导出 79 份示例；0.24.0 新增 `@games/space`、`kernel-hex-block / kernel-tangram / kernel-dots / kernel-loop` 与六边形拼盘 / 七巧板拼图 / 划线消除 / 数字搭桥 4 个模板，模板 79→83，全量重导出 83 份示例；0.25.0 新增 `@games/drill`、`kernel-quiz-math / kernel-cards-24 / kernel-quiz-cards / kernel-quiz-typing` 与速算闯关 / 24 点 / 知识卡片 / 打字练习 4 个模板，模板 83→87，全量重导出 87 份示例；0.26.0 新增 `@games/lexicon`、`kernel-quiz-chain / kernel-word-search / kernel-word-cross / kernel-quiz-hanzi` 与成语接龙 / 找词拼图 / 填字游戏 / 汉字找茬 4 个模板，模板 87→91，全量重导出 91 份示例）：搜索/按分类选玩法 → 调规则 → 挑皮肤 → 起名字 → 实时预览 → 下载单文件 HTML（零依赖、可离线双击打开）、打包 PWA 安装套件（可装到桌面、断网可玩）、复制分享链接，或经 Capacitor 壳打成 Android/iOS 工程。

![游戏生成器：91 个模板在线 + 六套皮肤 + 实时预览](docs/screenshots/studio-04-templates-91.png)

0.26.0 阶段 F 第十六批（文字 / 词趣）新模板的导出成品（离线 `file://` 390×844 实测；接龙台、字格、迷你填字盘与汉字找茬台均为原创 DOM/CSS 绘制，成语串、词表、线索与形近字/偏旁组字为通用常见词与自拟内容，英文名采用通用描述词）：

| 成语接龙（四时 · 90 秒） | 找词拼图（薄荷 · 生活器物 · 10×10） | 填字游戏（炉火 · 自然风物 · 挑战） | 汉字找茬（午夜 · 综合练习 · 挑战） |
| --- | --- | --- | --- |
| ![导出 成语接龙](docs/screenshots/exported-quiz-chain.png) | ![导出 找词拼图](docs/screenshots/exported-word-search.png) | ![导出 填字游戏](docs/screenshots/exported-word-cross.png) | ![导出 汉字找茬](docs/screenshots/exported-quiz-hanzi.png) |

0.25.0 阶段 F 第十五批（学习 / 速练）新模板的导出成品（离线 `file://` 390×844 实测；答题台、数字卡、知识卡片与打字对照均为原创 DOM/CSS 绘制，卡组与词句为自拟内容，英文名采用通用描述词）：

| 速算闯关（薄荷 · 挑战 · 90 秒） | 24 点（炉火 · 挑战 · 180 秒） | 知识卡片（樱花 · 生活常识 · 选择题测验） | 打字练习（午夜 · 中文 · 句子） |
| --- | --- | --- | --- |
| ![导出 速算闯关](docs/screenshots/exported-quiz-math.png) | ![导出 24 点](docs/screenshots/exported-cards-24.png) | ![导出 知识卡片](docs/screenshots/exported-quiz-cards.png) | ![导出 打字练习](docs/screenshots/exported-quiz-typing.png) |

0.24.0 阶段 F 第十四批（几何 / 拼图 / 连线 / 搭建）新模板的导出成品（离线 `file://` 390×844 实测；六边形棋盘、七巧板、圆点网格、小岛与桥线均为原创 DOM/CSS/SVG 绘制，英文名采用通用描述词）：

| 六边形拼盘（炉火 · 完整形状包 · 半径 4） | 七巧板拼图（樱花 · 大三角 · 仅外轮廓） | 划线消除（薄荷 · 6×6 · 5 步） | 数字搭桥（午夜 · 7×7 · 挑战） |
| --- | --- | --- | --- |
| ![导出 六边形拼盘](docs/screenshots/exported-grid-hex-block.png) | ![导出 七巧板拼图](docs/screenshots/exported-grid-tangram.png) | ![导出 划线消除](docs/screenshots/exported-grid-dots.png) | ![导出 数字搭桥](docs/screenshots/exported-grid-loop.png) |

0.23.0 阶段 F 第十三批（匹配 / 合成 / 下落）新模板的导出成品（离线 `file://` 390×844 实测；宝石、五阶樱花物品、四色方块、数字块与订单票据均为原创 Canvas/DOM/CSS 绘制，英文名采用通用描述词）：

| 宝石方阵（午夜 · 疾速 · 三色） | 三合一消除（樱花 · 宽敞棋盘 · 挑战目标） | 连线方块（薄荷 · 8×8 · 无尽） | 合成订单（炉火 · 5 份订单 · 5×5） |
| --- | --- | --- | --- |
| ![导出 宝石方阵](docs/screenshots/exported-grid-columns.png) | ![导出 三合一消除](docs/screenshots/exported-grid-triple.png) | ![导出 连线方块](docs/screenshots/exported-grid-lines.png) | ![导出 合成订单](docs/screenshots/exported-merge-orders.png) |

0.22.0 阶段 F 第十二批（模拟互动）新模板的导出成品（离线 `file://` 390×844 实测；食材、厨具、房间、工具、花朵、人偶与单品均为原创程序化 SVG 或纯 DOM/CSS 绘制，英文名采用通用描述词）：

| 下厨时刻（暖心甜点 · 困难 · 炉火甜点） | 修补小屋（书房窗台 · 困难 · 薄荷修补） | 花束工坊（秋日私语 · 困难 · 樱风秋语） | 衣橱搭配（假日衣橱 · 困难 · 午夜假日） |
| --- | --- | --- | --- |
| ![导出 下厨时刻](docs/screenshots/exported-sim-cook.png) | ![导出 修补小屋](docs/screenshots/exported-sim-fix.png) | ![导出 花束工坊](docs/screenshots/exported-sim-flower.png) | ![导出 衣橱搭配](docs/screenshots/exported-sim-dressup.png) |

0.21.0 阶段 F 第十一批（飞行与平衡）新模板的导出成品（离线 `file://` 390×844 实测；天空、水晶柱、光球、飞行器、木箱、吊车、金币与金环均为原创 Canvas 2D 过程式绘制，英文名采用通用描述词）：

| 喷气飞行（冲刺 · 快速 · 暗夜喷气） | 重力翻转（护盾 · 快速 · 午夜翻转） | 纸飞机滑翔（滑翔翼 · 微风 · 樱花滑翔） | 平衡塔（严格 · 硬核 · 余烬塔） |
| --- | --- | --- | --- |
| ![导出 喷气飞行](docs/screenshots/exported-arcade-jet.png) | ![导出 重力翻转](docs/screenshots/exported-arcade-gravity.png) | ![导出 纸飞机滑翔](docs/screenshots/exported-arcade-glider.png) | ![导出 平衡塔](docs/screenshots/exported-arcade-tower.png) |

0.20.0 阶段 F 第十批（涂绘与桌面解压）新模板的导出成品（离线 `file://` 390×844 实测；像素小猫、海岸灯塔、云朵泡与厨房收纳均为原创 Canvas 2D 过程式绘制或纯 CSS/DOM 图形，英文名采用通用描述词）：

| 数字填色（小猫 · 暖阳色板 · 樱花填色） | 涂抹修复（海边灯塔 · 午夜灯塔） | 捏泡泡（云朵泡 · 大张 · 暗夜云朵泡） | 收纳整理（厨房餐台 · 45 秒挑战 · 薄荷厨房） |
| --- | --- | --- | --- |
| ![导出 数字填色](docs/screenshots/exported-grid-color.png) | ![导出 涂抹修复](docs/screenshots/exported-gadget-scratch.png) | ![导出 捏泡泡](docs/screenshots/exported-gadget-fidget.png) | ![导出 收纳整理](docs/screenshots/exported-sim-organize.png) |

0.19.0 阶段 F 第九批（时机判定与节奏手感）新模板的导出成品（离线 `file://` 390×844 实测；瓶身、水面、鱼种、琴键、轨道与图标均为原创 Canvas 2D 过程式绘制，曲目为原创五声程序化谱面，英文名采用通用描述词）：

| 翻转瓶（无尽三命 · 硬核 · 暗夜翻瓶） | 打水漂（重抛 · 三石挑战 · 余烬水漂） | 静水垂钓（溪流 · 竹竿 · 午夜垂钓） | 节拍琴键（晨光 · 快速 · 樱花琴键） |
| --- | --- | --- | --- |
| ![导出 翻转瓶](docs/screenshots/exported-casual-flip.png) | ![导出 打水漂](docs/screenshots/exported-casual-skip.png) | ![导出 静水垂钓](docs/screenshots/exported-sim-fishing.png) | ![导出 节拍琴键](docs/screenshots/exported-rhythm-piano.png) |

0.18.0 阶段 F 第八批（体育精准弹射）新模板的导出成品（离线 `file://` 390×844 实测；台球桌、球道、球门、门将、靶面与图标均为原创 Canvas 2D 过程式绘制，英文名采用通用描述词）：

| 台球（10 球 · 关闭辅助线 · 午夜台球） | 迷你高尔夫（5 洞 · 关闭引导线 · 薄荷球场） | 点球射门（硬核 · 5 球挑战 · 余烬点球） | 飞镖挑战（硬核 · 5 镖 · 樱花飞镖） |
| --- | --- | --- | --- |
| ![导出 台球](docs/screenshots/exported-physics-pool.png) | ![导出 迷你高尔夫](docs/screenshots/exported-physics-golf.png) | ![导出 点球射门](docs/screenshots/exported-physics-soccer.png) | ![导出 飞镖挑战](docs/screenshots/exported-physics-darts.png) |

0.17.0 阶段 F 第七批（方块下落 / 箭头消除 / 同色点消 / 叠塔）新模板的导出成品（离线 `file://` 390×844 实测；方块、箭头、色块与舞台均为原创 CSS/DOM 图形，命名规避注册品牌）：

| 方块消行（8×16 · 快速 · 单块预览 · 午夜） | 箭头消消（5×5 · 烧脑 · 薄荷） | 同色点消（8×8 · 无尽 · 奶油） | 堆叠大师（轻松 · 棱镜 · 余烬） |
| --- | --- | --- | --- |
| ![导出 方块消行](docs/screenshots/exported-grid-fall.png) | ![导出 箭头消消](docs/screenshots/exported-grid-arrow.png) | ![导出 同色点消](docs/screenshots/exported-grid-pop.png) | ![导出 堆叠大师](docs/screenshots/exported-arcade-stack.png) |

0.16.0 阶段 F 第六批（网格交互 / 桌游）新模板的导出成品（离线 `file://` 390×844 实测；棋盘、棋子、骰子点阵、镜子与图标均为原创 CSS/DOM，命名规避注册品牌）：

| 方格跳棋（深算 · 薄荷） | 一笔画（5×5 · 悠闲 · 午夜） | 激光反射（挑战 · 奶油） | 快艇骰子（无提示 · 暗夜） |
| --- | --- | --- | --- |
| ![导出 方格跳棋](docs/screenshots/exported-board-checkers.png) | ![导出 一笔画](docs/screenshots/exported-grid-path.png) | ![导出 激光反射](docs/screenshots/exported-grid-laser.png) | ![导出 快艇骰子](docs/screenshots/exported-board-dice.png) |

0.15.0 阶段 F 第五批（棋盘 / 回合制 / 网格寻路）新模板的导出成品（离线 `file://` 390×844 实测；棋盘、图标与图形均为原创 CSS/DOM，命名规避注册品牌）：

| 黑白棋（6×6 · 深算 · 薄荷） | 海战棋（深算 · 轻型舰队 · 午夜） | 迷宫穿行（7×7 · 限时 90 秒 · 奶油） | 孔明棋（顶口开局 · 无辅助 · 余烬） |
| --- | --- | --- | --- |
| ![导出 黑白棋](docs/screenshots/exported-board-reversi.png) | ![导出 海战棋](docs/screenshots/exported-board-battleship.png) | ![导出 迷宫穿行](docs/screenshots/exported-grid-maze.png) | ![导出 孔明棋](docs/screenshots/exported-grid-peg.png) |

0.13.0 阶段 F 第四批（分支叙事 / 寻物 / 模拟经营）新模板的导出成品（单文件 68–72KB，离线 `file://` 390×844 实测；故事、案件、场景 SVG 与配方均为原创）：

| 分支故事（灯塔 · 无提示 · 午夜） | 聊天谜案（深夜频率 · 无提示 · 樱花） | 找不同（星空营地 · 7 处 · 暗夜） | 云朵咖啡（高峰 · 无限 · 余烬） |
| --- | --- | --- | --- |
| ![导出 分支故事](docs/screenshots/exported-story-choices.png) | ![导出 聊天谜案](docs/screenshots/exported-story-chat.png) | ![导出 找不同](docs/screenshots/exported-gadget-spot.png) | ![导出 云朵咖啡](docs/screenshots/exported-sim-cafe.png) |

0.11.0 阶段 F 第三批（体育竞速 / 节奏解压方向）新模板的导出成品（单文件 53–64KB，离线 `file://` 390×844 实测）：

| 屋檐连跳（困难 · 小企鹅 · 奶油） | 乒乓球对打（困难 · 11 分 · 薄荷） | 投篮（三分远投 · 连中 · 奶油） | 节奏记忆（玻璃 · 轻快 · 樱花） |
| --- | --- | --- | --- |
| ![导出 屋檐连跳](docs/screenshots/exported-arcade-jump.png) | ![导出 乒乓球对打](docs/screenshots/exported-arcade-pong.png) | ![导出 投篮](docs/screenshots/exported-physics-hoop.png) | ![导出 节奏记忆](docs/screenshots/exported-rhythm-memory.png) |

0.10.0 阶段 F 第二批新模板的导出成品（单文件 49–63KB，离线 `file://` 390×844 实测）：

| 塔防（困难 · 仅箭塔 · 薄荷） | 肉鸽牌组（法师 · 困难 · 暗夜） | 挖矿放置（富矿 · 活跃 · 余烬） | 农场种植（4×4 · 秋季 · 奶油） |
| --- | --- | --- | --- |
| ![导出 塔防](docs/screenshots/exported-tower-defense.png) | ![导出 肉鸽牌组](docs/screenshots/exported-cards-roguelike.png) | ![导出 挖矿放置](docs/screenshots/exported-idle-miner.png) | ![导出 农场种植](docs/screenshots/exported-sim-farm.png) |

| 寻找隐藏物（车库 · 8 件 · 樱花） | 回合地牢（大型 · 大量敌人 · 午夜） |
| --- | --- |
| ![导出 寻找隐藏物](docs/screenshots/exported-gadget-hidden.png) | ![导出 回合地牢](docs/screenshots/exported-roguelike-grid.png) |

0.9.0 阶段 F 第一批新模板的导出成品（单文件 55–68KB，离线 `file://` 390×844 实测）：

| 数织（10×10 · 太空图案包 · 薄荷） | 华容道（4×5 经典盘 · 严格步数 · 余烬） | 弹弓抛射（堡垒 · 3 发弹药 · 暗夜） | 切水果（疾速 · 高炸弹密度 · 午夜） |
| --- | --- | --- | --- |
| ![导出 数织](docs/screenshots/exported-grid-nonogram.png) | ![导出 华容道](docs/screenshots/exported-grid-slide.png) | ![导出 弹弓抛射](docs/screenshots/exported-physics-slingshot.png) | ![导出 切水果](docs/screenshots/exported-arcade-slice.png) |

第四批 11 个 P1 新模板的导出成品（生成器里改名/换肤/调规则，单文件 58–76KB，离线 `file://` 390×844 实测）：

| 连连看（6×8 · 120s · 薄荷） | 猜词（中英双语 · 4 字 · 8 次 · 樱花） | 知识答题（进阶 · 15 题 · 连对 · 奶油） | 纸牌接龙（发 3 张 · 余烬） |
| --- | --- | --- | --- |
| ![导出 连连看](docs/screenshots/exported-link-mint.png) | ![导出 猜词](docs/screenshots/exported-word-guess-sakura.png) | ![导出 知识答题](docs/screenshots/exported-trivia-cream.png) | ![导出 纸牌接龙](docs/screenshots/exported-solitaire-ember.png) |

| 点击放置（矿洞 · 快节奏 · 暗夜） | 打砖块（菱形 · 轻松 · 午夜） | 飞机射击（轻松 · 稀疏 · 午夜） | 彩球连消（4 色 · 9 发下压 · 奶油） |
| --- | --- | --- | --- |
| ![导出 点击放置](docs/screenshots/exported-idle-noir.png) | ![导出 打砖块](docs/screenshots/exported-breakout-midnight.png) | ![导出 飞机射击](docs/screenshots/exported-shooter-midnight.png) | ![导出 彩球连消](docs/screenshots/exported-bubble-cream.png) |

| 三消（8×8 · 5 色 · 30 步 · 樱花） | 水果罐罐（紧凑 · 无辅助线 · 奶油） | 2D 跑酷（冲刺 · 稀疏 · 单跳 · 余烬） |
| --- | --- | --- |
| ![导出 三消](docs/screenshots/exported-match3-sakura.png) | ![导出 水果罐罐](docs/screenshots/exported-fruit-merge-cream.png) | ![导出 2D 跑酷](docs/screenshots/exported-runner-ember.png) |

第三批 5 个模板的导出成品（生成器里改名/换肤/调规则，单文件 28–36KB，离线 `file://` 390×844 实测）：

| 推箱入位（经典 20 关 · 余烬） | 接水管（5×5 · 60 秒 · 薄荷） | 方块拼盘（8×8 · 连消 · 午夜） |
| --- | --- | --- |
| ![导出 推箱入位](docs/screenshots/exported-box-push-ember.png) | ![导出 接水管](docs/screenshots/exported-pipe-mint.png) | ![导出 方块拼盘](docs/screenshots/exported-block-midnight.png) |

| 五子棋（13 路 · 普通 AI · 奶油） | 猜成语（经典题库 · 15 题 · 提示 · 樱花） | 生成器分享链接恢复 |
| --- | --- | --- |
| ![导出 五子棋](docs/screenshots/exported-gomoku-cream.png) | ![导出 猜成语](docs/screenshots/exported-idiom-sakura.png) | ![分享链接恢复](docs/screenshots/studio-06-share-restored.png) |

前两批 9 个模板的导出成品（单文件 27–610KB）：

| 数字连并（5×5 · 4096 · 八向 · 奶油） | 倒水排序（4 色 · 2 空管 · 薄荷） | 数独（轻松 · 5 提示 · 午夜） | 扫雷（初级 · 暗夜） |
| --- | --- | --- | --- |
| ![导出 数字连并](docs/screenshots/exported-2248-cream.png) | ![导出 倒水排序](docs/screenshots/exported-water-mint.png) | ![导出 数独](docs/screenshots/exported-sudoku-midnight.png) | ![导出 扫雷](docs/screenshots/exported-mines-noir.png) |

| 记忆翻牌（12 张 · 动物 · 樱花） | 贪吃蛇（20×20 · 快速 · 穿墙 · 余烬） | 穿越缝隙（轻松 · 奶油） |
| --- | --- | --- |
| ![导出 记忆翻牌](docs/screenshots/exported-memory-sakura.png) | ![导出 贪吃蛇](docs/screenshots/exported-snake-ember.png) | ![导出 穿越缝隙](docs/screenshots/exported-dodge-cream.png) |

> 更早一批的 Studio 配置与导出截图（数字合并、打地鼠）保留在 `docs/screenshots/` 与 [生成器指南](docs/05-游戏生成器使用与扩展指南.md)。

## 快速开始

要求 Node ≥ 20.19 或 ≥ 22.12（当前环境 Node 22.23）。

```powershell
npm install
npm run dev:studio   # 网页游戏生成器（先自动构建模板运行时）：http://localhost:4174
npm run dev          # 数字合并独立模板开发：http://localhost:5173
npm run dev:whack    # 打地鼠独立模板开发
npm run dev -w @games/grid-sudoku   # 其余模板独立开发（端口 4176–4254，见下表/ docs/05）
npm test             # 单元测试：128 个文件 1353 个（含 0.26.0 新增 @games/lexicon 11 条、@games/kernel-quiz-chain 9 条、@games/kernel-word-search 12 条、@games/kernel-word-cross 10 条、@games/kernel-quiz-hanzi 9 条；0.25.0 新增 @games/drill 15 条、@games/kernel-quiz-math 8 条、@games/kernel-cards-24 8 条、@games/kernel-quiz-cards 8 条、@games/kernel-quiz-typing 8 条；0.24.0 新增 @games/space 11 条、@games/kernel-hex-block 11 条、@games/kernel-tangram 9 条、@games/kernel-dots 10 条、@games/kernel-loop 8 条；0.23.0 新增 @games/match 16 条、@games/kernel-columns 15 条、@games/kernel-triple 14 条、@games/kernel-lines 16 条、@games/kernel-merge-orders 17 条；0.22.0 新增 @games/interact 12 条、@games/kernel-cook 14 条、@games/kernel-fix 14 条、@games/kernel-flower 13 条、@games/kernel-dressup 11 条；0.21.0 新增 @games/motion 12 条、@games/kernel-jet 10 条、@games/kernel-gravity 10 条、@games/kernel-glider 9 条、@games/kernel-tower 12 条；0.20.0 新增 @games/brush 10 条、@games/kernel-color 11 条、@games/kernel-scratch 10 条、@games/kernel-fidget 8 条、@games/kernel-organize 10 条；0.19.0 新增 @games/timing 8 条、@games/kernel-flip 9 条、@games/kernel-skip 10 条、@games/kernel-fishing 9 条、@games/kernel-keys 9 条，以及 @games/aim 10、@games/kernel-pool 9、@games/kernel-golf 8、@games/kernel-soccer 10、@games/kernel-darts 6、@games/kernel-fall 8、@games/kernel-arrow 7、@games/kernel-pop 8、@games/kernel-stack 7、@games/grid-ui 3、@games/kernel-path 7、@games/kernel-laser 5、@games/kernel-checkers 5、@games/kernel-dice 5、@games/board 11、@games/kernel-reversi 6、@games/kernel-battleship 7、@games/kernel-maze 5、@games/kernel-peg 4、@games/narrative 8、@games/audio 26、@games/render VirtualStage 61、@games/platform 13、@games/ui platform 桥 5、@games/physics 16 等）
npm run typecheck    # TypeScript 严格检查
npm run build        # build:runtimes（91 个运行时）→ 91 个模板 app → studio，全部产物到各自 dist/
npm run preview:studio  # 预览构建好的生成器：http://localhost:4174
npm run preview      # 预览构建好的数字合并独立版：http://localhost:4173
npm run smoke        # 另开终端运行：数字合并的 390×844 手机视口冒烟测试（需 preview 正在运行）
npm run adapt:smoke  # 全屏与多屏适配审计：91 模板 + Studio 共 3924 次运行 0 flagged（23 视口/安全区/旋转/DPR/动态高度/长文案/弹窗/触摸/皮肤/声音/无障碍与生命周期/缩放/逻辑视口/报错），本次 0 flagged（先 npm run build）
npm run e2e:studio   # 生成器端到端：自动起 preview + 无头浏览器跑 1920/1920（含合规确认/使用条款断言；E2E_OUT=目录 可留截图/导出物）
npm run build:runtimes  # 只重建 91 个模板运行时 -> apps/studio/public/runtimes/*.js
npm run catalog      # 按 docs/data/games-catalog.mjs 刷新 docs/06 的统计表与 CSV
npm run rebrand -- --name "水果罐罐" --id merge-watermelon --theme noir   # 白标改名 CLI（独立版）
npm run create-game -- --list   # 新模板工厂：列出可克隆模板；--template 2048 --name "我的数字合并" --id my-merge --theme noir 生成并登记新 app
npm run budget       # 包体与首屏预算门禁（Studio gzip ≤200KB、runtime/示例体积、估算首屏可交互；CI 已接入）
npm run compliance   # 自动合规门禁（历史标识/禁用关键词/远程素材/字体/未登记素材/examples 自包含/依赖许可/合规文档）
npm run examples     # 用当前 Studio 合成器与最新运行时重导出全部 91 份 examples/*.html（先 build:runtimes）
npm run build:pages  # 构建在线 Demo 到 dist-pages/（GitHub Pages workflow 自动发布，Cloudflare Pages 同命令）
npm run native:prepare -- --app demo-2048 --app-id com.example.my2048 --app-name "我的数字合并" --orientation portrait   # 生成 Capacitor 壳的 www 与配置（详见 docs/12 与 platforms/capacitor/README.md）
```

## 当前有什么

### 模板（生成器里可选）

| 模板 | 内核 | 渲染 | 生成器里可调 | 独立版（端口） | 导出体积 |
| --- | --- | --- | --- | --- | --- |
| 数字合并 | `@games/kernel-2048`（回合制，纯函数可回放） | DOM HUD + PixiJS 棋盘 | 棋盘 4×4 / 5×5 / 3×3；目标 1024 / 2048 / 4096 | `apps/demo-2048`（4173） | ~629KB |
| 打地鼠 | `@games/kernel-whack`（实时 `tick`，确定性 RNG） | 纯 DOM + CSS | 每局 15 / 30 / 45 / 60 秒；难度 轻松 / 标准 / 手速；洞位 6 / 9 / 12 | `apps/arcade-whack`（4175） | ~69KB |
| 数字连并 | `@games/kernel-2248` | 纯 DOM + CSS（绝对定位方块） | 棋盘 3×3 / 4×4 / 5×5；目标 2048 / 4096 / 8192；四向 / 八向 | `apps/grid-2248`（4176） | ~62KB |
| 倒水排序 | `@games/kernel-water`（内置求解器，每关验证可解） | 纯 DOM + CSS | 颜色 4 / 5 / 6；空管 1 / 2 | `apps/grid-water`（4177） | ~61KB |
| 数独 | `@games/kernel-sudoku`（随机出题 + 唯一解校验） | 纯 DOM + CSS | 难度 轻松 / 标准 / 大师；提示 3 / 5 次 | `apps/grid-sudoku`（4178） | ~72KB |
| 扫雷 | `@games/kernel-mines`（首点安全 + 零格扩散） | 纯 DOM + CSS | 初级 9×9·10雷 / 中级 12×12·24雷 / 高级 16×16·40雷 | `apps/grid-mines`（4179） | ~62KB |
| 记忆翻牌 | `@games/kernel-memory` | 纯 DOM + CSS（3D 翻牌） | 牌数 12 / 16 / 20 张；主题 水果 / 动物 / 太空 | `apps/grid-memory`（4180） | ~59KB |
| 贪吃蛇 | `@games/kernel-snake`（60Hz 固定步长） | 纯 DOM + CSS（DOM 网格 diff） | 棋盘 16 / 20 / 24；速度 慢 / 标准 / 快；撞墙 / 穿墙 | `apps/arcade-snake`（4181） | ~64KB |
| 穿越缝隙 | `@games/kernel-dodge`（物理 10ms 切片） | Canvas 2D（跟随皮肤换配色）+ `VirtualStage` 逻辑视口 360×600 | 难度 轻松 / 标准 / 硬核 | `apps/arcade-dodge`（4182） | ~68KB |
| 推箱入位 | `@games/kernel-box-push`（内置 BFS 求解器校验可解） | 纯 DOM + CSS | 关卡包 入门 / 经典 / 专家；撤销 开 / 关 | `apps/grid-box-push`（4183） | ~67KB |
| 接水管 | `@games/kernel-pipe`（旋转连通 + 流量判定） | 纯 DOM + SVG 管件 | 棋盘 4×4 / 5×5 / 6×6；限时 不限 / 60s / 120s | `apps/grid-pipe`（4184） | ~60KB |
| 方块拼盘 | `@games/kernel-block`（三槽补块 + 行列消除） | 纯 DOM + CSS（拖拽 ghost） | 棋盘 8×8 / 9×9；形状 经典 / 扩充；模式 经典 / 连消 | `apps/grid-block`（4185） | ~64KB |
| 五子棋 | `@games/kernel-gomoku`（三档 AI） | 纯 DOM + CSS | 棋盘 13 / 15 路；AI 轻松 / 普通 / 困难；先手 人 / AI | `apps/grid-gomoku`（4186） | ~62KB |
| 猜成语 | `@games/kernel-idiom`（三档题库 60 条成语） | 纯 DOM + CSS | 题库 入门 / 经典 / 大师；题量 10 / 15 / 20；首字提示 开 / 关 | `apps/quiz-idiom`（4187） | ~66KB |
| 连连看 | `@games/kernel-link`（≤2 折线寻路 + 自动重排） | 纯 DOM + CSS（emoji 图案） | 棋盘 6×8 / 8×10 / 8×12；限时 不限 / 120s / 180s | `apps/grid-link`（4188） | ~71KB |
| 猜词 | `@games/kernel-word-guess`（中英双语词库） | 纯 DOM + CSS | 语言 中 / 英；字数 4 / 5；机会 6 / 8 | `apps/quiz-word-guess`（4189） | ~76KB |
| 知识答题 | `@games/kernel-trivia`（三档自编 60 题） | 纯 DOM + CSS | 题库 入门 / 进阶 / 高手；题量 10 / 15 / 20；计分 经典 / 连对 | `apps/quiz-trivia`（4190） | ~82KB |
| 纸牌接龙 | `@games/kernel-solitaire`（克朗代克规则） | 纯 DOM + CSS | 发牌 1 张 / 3 张 | `apps/cards-solitaire`（4191） | ~76KB |
| 点击放置 | `@games/kernel-idle`（点击/升级/转生/离线结算） | 纯 DOM + CSS | 主题 面包房 / 花园 / 矿洞；节奏 悠闲 / 标准 / 快节奏 | `apps/idle-clicker`（4192） | ~69KB |
| 打砖块 | `@games/kernel-breakout`（挡板/多球/道具） | Canvas 2D + `VirtualStage` 360×640 | 布局 经典 / 菱形 / 堡垒；球速 轻松 / 标准 / 硬核；道具 开 / 关 | `apps/arcade-breakout`（4193） | ~74KB |
| 飞机射击 | `@games/kernel-shooter`（波次/三类敌机/道具） | Canvas 2D + `VirtualStage` 360×640 | 难度 轻松 / 标准 / 硬核；密度 稀疏 / 标准 / 密集；道具 开 / 关 | `apps/arcade-shooter`（4194） | ~76KB |
| 彩球连消 | `@games/kernel-bubble`（六边形网格/悬空震落） | Canvas 2D + `VirtualStage` 360×640 | 配色 4 / 5 / 6；下压 9 / 7 / 5 发；瞄准辅助 开 / 关 | `apps/arcade-bubble`（4195） | ~73KB |
| 三消 | `@games/kernel-match3`（交换/连锁/死局重排） | 纯 DOM + CSS（形状+颜色双区分） | 棋盘 6×6 / 7×7 / 8×8；宝石 5 / 6；步数 18 / 24 / 30 | `apps/grid-match3`（4196） | ~71KB |
| 水果罐罐 | `@games/kernel-fruit-merge`（`@games/physics` 圆体物理/11 级合成） | Canvas 2D + `VirtualStage` 360×640 | 节奏 舒缓 / 标准 / 紧凑；落点辅助线 开 / 关 | `apps/physics-fruit-merge`（4197） | ~74KB |
| 2D 跑酷 | `@games/kernel-runner`（跳跃/二段跳/滑铲/金币） | Canvas 2D + `VirtualStage` 360×600 | 速度 轻松 / 标准 / 冲刺；密度 稀疏 / 标准 / 密集；二段跳 开 / 关 | `apps/arcade-runner`（4198） | ~81KB |
| 数织 | `@games/kernel-nonogram`（5×5 图案放大到 10/15、clue 判胜） | 纯 DOM + CSS | 尺寸 5 / 10 / 15；图案包 生活小品 / 太空探索 | `apps/grid-nonogram`（4188） | ~60KB |
| 华容道 | `@games/kernel-slide`（生成并验证可解的三档盘面） | 纯 DOM + CSS | 盘面 入门 / 经典 / 大师；步数限制 宽松 / 严格 | `apps/grid-slide`（4189） | ~64KB |
| 弹弓抛射 | `@games/kernel-slingshot`（`@games/physics` 闭合弹道/爆炸波及） | Canvas 2D + `VirtualStage` 360×640 | 布局 高塔 / 石桥 / 堡垒；弹药 3 / 5 / 7 | `apps/physics-slingshot`（4190） | ~73KB |
| 切水果 | `@games/kernel-slice`（`@games/physics` 抛射/线段-圆判定） | Canvas 2D + `VirtualStage` 360×640 | 节奏 悠闲 / 标准 / 疾速；炸弹密度 低 / 中 / 高；每日挑战 | `apps/arcade-slice`（4191） | ~73KB |
| 塔防 | `@games/kernel-tower-defense`（建塔/升级/3 波怪路径行进） | 纯 DOM + CSS | 难度 轻松 / 标准 / 困难；塔池 全部塔 / 仅箭塔 | `apps/tower-defense`（4199） | ~64KB |
| 肉鸽牌组 | `@games/kernel-cards-roguelike`（`@games/deck` + `@games/roguelike`，3 层） | 纯 DOM + CSS | 职业 战士 / 法师；难度 标准 / 困难 | `apps/cards-roguelike`（4200） | ~70KB |
| 挖矿放置 | `@games/kernel-idle-miner`（`@games/idle`，离线 8h） | 纯 DOM + CSS | 矿层 贫矿 / 普通 / 富矿；节奏 悠闲 / 活跃 | `apps/idle-miner`（4201） | ~56KB |
| 农场种植 | `@games/kernel-farm`（`@games/idle` 摊位，离线 4h） | 纯 DOM + CSS | 农田 3×3 / 4×4；季节 春季 / 秋季 | `apps/sim-farm`（4202） | ~58KB |
| 寻找隐藏物 | `@games/kernel-hidden`（5×4 候选网格） | 纯 DOM + CSS | 场景 书桌 / 车库；物品 3 / 5 / 8 件 | `apps/gadget-hidden`（4203） | ~62KB |
| 回合地牢 | `@games/kernel-roguelike-grid`（`@games/roguelike`，回合制） | 纯 DOM + CSS | 地牢 小型 6×6 / 大型 8×8；敌人 少量 / 大量 | `apps/roguelike-grid`（4204） | ~63KB |
| 屋檐连跳 | `@games/kernel-jump`（蓄力/完美落点/连击，纯函数可回放） | 纯 DOM + CSS（自适应相机） | 难度 轻松 / 标准 / 困难；角色 小狐狸 / 小企鹅 / 小机器人 | `apps/arcade-jump`（4205） | ~66KB |
| 乒乓球对打 | `@games/kernel-pong`（发球/反弹角/来回加速/三档 AI） | Canvas 2D + `VirtualStage` 360×520 | 对手 轻松 / 标准 / 困难；目标 7 分 / 11 分 | `apps/arcade-pong`（4206） | ~68KB |
| 投篮 | `@games/kernel-hoop`（`@games/physics` 抛射/筐网与篮板碰撞） | Canvas 2D + `VirtualStage` 360×520 | 距离 近距离 / 标准距离 / 三分远投；模式 定时 / 连中 | `apps/physics-hoop`（4207） | ~70KB |
| 节奏记忆 | `@games/kernel-rhythm-memory`（4 色块/递增音序/三种音色） | 纯 DOM + CSS | 音色 木琴 / 玻璃 / 泡泡；节奏 舒缓 / 轻快 | `apps/rhythm-memory`（4208） | ~60KB |
| 黑白棋 | `@games/kernel-reversi`（`@games/board` 搜索；自动跳过无子可落方） | 纯 DOM + CSS（原创圆形棋子与翻转高亮） | 棋盘 8×8 / 6×6；AI 入门 / 稳健 / 深算 | `apps/board-reversi`（4215） | ~62KB |
| 海战棋 | `@games/kernel-battleship`（`@games/board`；奇偶搜索 AI / 敌方舰队不入 DOM） | 纯 DOM + CSS（双 8×8 棋盘视角切换） | AI 入门 / 稳健 / 深算；舰队 完整 4 艘 / 轻型 3 艘 | `apps/board-battleship`（4216） | ~66KB |
| 迷宫穿行 | `@games/kernel-maze`（`@games/board` 随机迷宫 + BFS 提示） | 纯 DOM + CSS Grid + 键盘/滑动/方向键 | 尺寸 7×7 / 9×9 / 11×11；模式 休闲 / 限时 90 秒 | `apps/grid-maze`（4217） | ~65KB |
| 孔明棋 | `@games/kernel-peg`（BigInt 记忆化 DFS 求解提示 + 撤销） | 纯 DOM + CSS（33 孔 `button` 棋盘） | 开局 中心 / 顶口；可跳标记 开 / 关 | `apps/grid-peg`（4218） | ~63KB |
| 方块消行 | `@games/kernel-fall`（7-bag 公平发牌、旋转踢墙、锁定延迟、Hold、落点虚影） | 纯 DOM + CSS（棋盘格 + 方块色块） | 棋盘 10×20 / 8×16；速度 慢速 / 标准 / 快速；预览 三块 / 单块 | `apps/grid-fall`（4223） | ~74KB |
| 箭头消消 | `@games/kernel-arrow`（逆向生成保证有解 + 步数/提示/用时计分） | 纯 DOM + CSS（方向箭头按钮 + 提示脉冲） | 棋盘 5×5 / 6×6 / 7×7；密度 轻松 / 标准 / 烧脑 | `apps/grid-arrow`（4224） | ~62KB |
| 同色点消 | `@games/kernel-pop`（四色连通组、重力塌落、空列左移、清盘奖励） | 纯 DOM + CSS（色块渐变 + 形状符号双区分） | 棋盘 8×8 / 9×9 / 10×10；目标 600 / 1000 / 1600；模式 目标 / 无尽 | `apps/grid-pop`（4225） | ~62KB |
| 堆叠大师 | `@games/kernel-stack`（重叠切片保留宽度、完美判定与连击、逐步提速） | 纯 DOM + CSS（舞台叠块 + 完美光晕/飘字） | 难度 轻松 / 标准 / 硬核；样式 实心 / 棱镜 | `apps/arcade-stack`（4226） | ~63KB |
| 台球 | `@games/kernel-pool`（120Hz 子步碰撞、6 袋口、幽灵球/库边反弹预测） | Canvas 2D + `VirtualStage` 360×240 | 目标球 6 球 / 10 球；辅助线 开启 / 关闭 | `apps/physics-pool`（4227） | ~74KB |
| 迷你高尔夫 | `@games/kernel-golf`（围墙反弹、沙地减速、水池罚杆、7 个原创球洞） | Canvas 2D + `VirtualStage` 360×520 | 球洞 3 洞 / 5 洞 / 7 洞；引导线 开启 / 关闭 | `apps/physics-golf`（4228） | ~78KB |
| 点球射门 | `@games/kernel-soccer`（弧线门将预判、死角/连击加分、系列赛/限时） | Canvas 2D + `VirtualStage` 360×520 | 难度 轻松 / 标准 / 硬核；模式 5 球挑战 / 限时 60 秒 | `apps/physics-soccer`（4229） | ~75KB |
| 飞镖挑战 | `@games/kernel-darts`（20 分区环计分、力度衰减晃动、确定性随机） | Canvas 2D + `VirtualStage` 360×440 | 难度 轻松 / 标准 / 硬核；每局 3 镖 / 5 镖 | `apps/physics-darts`（4230） | ~74KB |
| 翻转瓶 | `@games/kernel-flip`（时机指针摆动、落地倾角判定、经典十翻/无尽三命、连击倍率） | Canvas 2D + `VirtualStage` 360×520 | 模式 经典十翻 / 无尽三命；难度 轻松 / 标准 / 硬核 | `apps/casual-flip`（4231） | ~73KB |
| 打水漂 | `@games/kernel-skip`（两段时机抛石 + 触水涟漪连跳、沉底扣石/限时） | Canvas 2D + `VirtualStage` 360×520 | 力度 轻抛 / 标准 / 重抛；模式 计石挑战 / 限时 45 秒 | `apps/casual-skip`（4232） | ~76KB |
| 静水垂钓 | `@games/kernel-fishing`（抛竿时机、咬钩窗口、收线张力、12 种原创鱼图鉴） | Canvas 2D + `VirtualStage` 360×520 | 水域 池塘 / 湖泊 / 溪流；鱼竿 竹竿 / 碳素竿 | `apps/sim-fishing`（4233） | ~87KB |
| 节拍琴键 | `@games/kernel-keys`（四轨下落、±55/110/170ms 判定、连击倍率、原创五声程序化谱面） | Canvas 2D + `VirtualStage` 360×520 | 曲目 晨光 / 星夜 / 清风；速度 慢速 / 标准 / 快速 | `apps/rhythm-piano`（4234） | ~75KB |
| 数字填色 | `@games/kernel-color`（10×10 同号连通块整块填色、错色扣分） | Canvas 2D + `VirtualStage` 360×520 | 图案 小花 / 小猫 / 帆船；色板 清新 / 暖阳 | `apps/grid-color`（4235） | ~70KB |
| 涂抹修复 | `@games/kernel-scratch`（24×32 遮罩显影、82% 覆盖率过关、最快用时） | Canvas 2D + `VirtualStage` 360×520 | 场景 星空小屋 / 海边灯塔 / 花园秋千 | `apps/gadget-scratch`（4236） | ~79KB |
| 捏泡泡 | `@games/kernel-fidget`（900ms 连击窗口、倍率上限 3×、整张结算） | Canvas 2D + `VirtualStage` 360×520 | 材质 气泡膜 / 云朵泡 / 泡沫粒；尺寸 小张 / 大张 | `apps/gadget-fidget`（4237） | ~70KB |
| 收纳整理 | `@games/kernel-organize`（12 件确定性打乱、三收纳格、连击加时加分） | 纯 DOM + CSS | 场景 书桌 / 厨房 / 衣柜；难度 休闲 60 秒 / 挑战 45 秒 | `apps/sim-organize`（4238） | ~65KB |
| 喷气飞行 | `@games/kernel-jet`（`@games/motion` 重力积分、缺口穿越、金币判定、无尽/冲刺） | Canvas 2D + `VirtualStage` 360×520 | 难度 轻松 / 标准 / 硬核；模式 无尽 / 冲刺 45 秒 | `apps/arcade-jet`（4239） | ~75KB |
| 重力翻转 | `@games/kernel-gravity`（重力方向翻转、护盾 3 命、通道穿越） | Canvas 2D + `VirtualStage` 360×520 | 难度 轻松 / 标准 / 硬核；模式 经典 1 命 / 护盾 3 命 | `apps/arcade-gravity`（4240） | ~72KB |
| 纸飞机滑翔 | `@games/kernel-glider`（升力/阻力/阵风、穿环计分、触底结算） | Canvas 2D + `VirtualStage` 360×520 | 机型 纸飞机 / 滑翔翼 / 尖翼机；风场 微风 / 阵风 | `apps/arcade-glider`（4241） | ~74KB |
| 平衡塔 | `@games/kernel-tower`（摆动吊车、重叠切片、完美连击、重心倾覆、十层封顶） | Canvas 2D + `VirtualStage` 360×520 | 难度 轻松 / 标准 / 硬核；判定 标准 / 严格 | `apps/arcade-tower`（4242） | ~75KB |

- **数字合并**：滑动/方向键/WASD、合并粒子/飘字/分级震屏/合成音效、10 步撤销、断点续玩、最高分；提示语里的目标值随配置变化。
- **打地鼠**：连击加成、金色地鼠三倍分、炸弹扣分清连击、最后 5 秒倒计时音、结算弹窗（分数/最高连击/命中与溜走）、最高分与皮肤偏好记忆、pointerdown 即时响应 + 键盘可玩。
- **数字连并**：3×3–5×5 棋盘、目标最高 8192、四向/八向滑动（八向支持斜滑与 Q/E/Z/C 键）、10 步撤销、新块弹跳/合并动效、按配置维度记最高分。
- **倒水排序**：逐关升级、每关随机生成并由求解器校验可解、提示一步、20 步撤销、最高关卡存档。
- **数独**：唯一解出题、三档难度、笔记模式（N 键）、提示、失误统计、计时、按难度记最佳用时、键盘 1–9/方向键/退格全可玩；**「每日一题」**每天同题（日期+难度决定），通关记当日榜与连续打卡、弹窗展示 7 天打卡格。
- **扫雷**：首点必安全、零格自动扩散、长按 380ms / 右键 / 标旗模式三种插旗方式、按难度记最佳用时。
- **记忆翻牌**：4 列 3D 翻牌、水果/动物/太空三套 emoji 主题、配对弹跳反馈、计时与最少步数存档。
- **贪吃蛇**：固定步长模拟、滑动棋盘 / 方向键 / 屏幕十字方向键三种输入、提前转向缓冲、穿墙模式、最高分存档；死亡弹窗与 R 键重开。
- **穿越缝隙**：点屏 / 空格 / ↑ 拍翼、Canvas 2D 场景（云、管道、小鸟、地面随皮肤换色）+ **`VirtualStage` 逻辑视口 360×600**（`contain` 等比缩放、居中留边由背景填满、指针经 `clientToLogical` 反算、`data-vstage` 探针供审计验证不拉伸）、三档难度、最高分存档。
- **推箱入位**：入门/经典/专家三包关卡（每关经 BFS 求解器验证可解）、逐关解锁与最少步数存档（走 `@games/level` 进度槽）、滑动/方向键/屏幕方向键、撤销、目标点与在点高亮、通关弹窗。
- **接水管**：随机生成保证连通解、点按旋转 + 右键/长按反向旋转、流量高亮、源/终标记、限时倒计时与三档尺寸、最佳步数存档。
- **方块拼盘**：三槽随机补块、点选托盘再点棋盘或直接拖拽（带落点 ghost 与合法性预览）、整行整列消除、连消加倍、16 色积木、最高分存档、键盘 1/2/3 选槽。
- **五子棋**：三档 AI（有胜即胜 / 必挡 / 一步回击搜索）、13/15 路棋盘、先手/后手、悔棋（可撤到己方上一手）、最后一手与胜利五连高亮、按配置记胜场。
- **猜成语**：看释义四选一，三档共 60 条成语题库、首字提示、即时对错反馈与连对计分、历史最佳、键盘 A–D/1–4 作答、Enter 下一题。
- **连连看 / 猜词 / 知识答题 / 纸牌接龙 / 点击放置（C1）**：连连看支持 ≤2 折线、提示、重排与每日挑战；猜词中英双语、绿黄灰反馈、每日同词与打卡日历（已修复自定义机会数在重开局时被重置为 6 的问题）；知识答题三档 60 题、连对加成与每日一答；纸牌接龙发 1/3 张、无限撤销、一键收牌与每日牌局；点击放置三套主题、四项升级、转生星级与离线结算。连连看 / 猜词 / 知识答题 / 纸牌接龙 / 三消 / 2D 跑酷均接入 `@games/level` 每日挑战/本地榜/打卡（0.6.1 补齐纸牌接龙、三消、跑酷），点击放置按计划只做本地进度/独立最佳存档。
- **打砖块 / 飞机射击 / 彩球连消（C2 场景类）**：打砖块三种砖阵、三条命、加宽/多重球道具；飞机射击自动开火、三类敌机、火力 Lv.3 与护盾；彩球连消六边形 12 列网格、同色三连与悬空震落、天花板下压与瞄准辅助线；三者均为 Canvas 2D + `VirtualStage`，指针/键盘双输入与最高分存档。
- **三消 / 水果罐罐 / 2D 跑酷（C3 动画休闲类）**：三消支持 6–8 棋盘、5/6 色形状+颜色双区分、连锁倍率与死局自动重排；水果罐罐用 `@games/physics` 圆体物理（11 级水果、合并连锁与警戒线，0.14.0 回改）；2D 跑酷支持跳跃/二段跳/滑铲、三类障碍、金币与逐步提速。三者均接入 `AudioDirector`、`DialogController` 与最高分存档。
- **数织 / 华容道 / 弹弓抛射 / 切水果（0.9.0 阶段 F 批次一）**：数织含行列数字线索、划叉模式/右键划叉、清空与换题、最少步数存档；华容道支持指针拖拽（22px 阈值）、点选+方向键/WASD/屏幕方向键、撤销/重置与严格步数限制；弹弓抛射用 `@games/physics` 预测抛物线与命中爆炸，含木/石/金目标 hp 与剩余弹药加分；切水果含刀光轨迹、粒子/飘分、连击倍率、漏果扣命、切炸弹即死与每日挑战。四个模板均过 43 项 adapt、导出离线实玩与预算门禁。
- **塔防 / 肉鸽牌组 / 挖矿放置 / 农场种植 / 寻找隐藏物 / 回合地牢（0.10.0 阶段 F 批次二）**：塔防 6 建塔位 × 7×5 网格 × 3 波怪，箭塔/炮塔与 30 金升级；肉鸽牌组 3 层战斗（抽牌/费用/格挡/敌人意图/三选一奖励，战士与法师两种职业）；挖矿放置点击 + 自动产出、每 8 次进深、工具升级与 8 小时离线结算；农场种植 3 种作物、3×3/4×4 田、春秋季生长与收益修正、内置 `@games/idle` 摊位；寻找隐藏物 5×4 候选网格从场景清单找 3/5/8 件，错点扣分；回合地牢石柱墙与敌人回合、遗物/药水、到达出口过关。六个模板分别使用新增共用包 `@games/roguelike` / `@games/deck` / `@games/idle`，全部过 43 项 adapt、导出离线实玩与预算门禁。
- **屋檐连跳 / 乒乓球对打 / 投篮 / 节奏记忆（0.11.0 阶段 F 批次三）**：屋檐连跳按住蓄力松开起跳、完美命中额外加分并累计连击、越界结束；乒乓球对打支持键盘/拖动/屏幕按钮移动球拍，回球角度随击球点变化、来回加速、先到 7/11 分获胜；投篮用指针拖拽瞄准，抛物线飞行、篮筐与篮板真实反弹，空心入网额外 +1，支持 60 秒定时与一击即止的连中模式；节奏记忆先亮灯并播放木琴/玻璃/泡泡音色，再按顺序复现，每过一轮音序 +1。四个模板均过 43 项 adapt、导出离线实玩与预算门禁。
- **成语接龙 / 找词拼图 / 填字游戏 / 汉字找茬（0.26.0 阶段 F 批次十六，共用 `@games/lexicon`）**：成语接龙三套自拟常见成语串（顺遂 / 四时 / 和乐，各 10 条、每局 8 步），看当前成语从四选一里选出以末字开头的下一句，错选排除并清空连击、答对按连击加分，60/90 秒限时，数字键 1–4 或 R 重开；找词拼图三套 8 个双字词表（自然风物 / 生活器物 / 动物草木）与 8×8/10×10 字格，按直线连选相邻格拼词、正向反向皆可，拼错或走偏记失误、提示点亮开头两格，全部找齐过关；填字游戏三套 4×4 迷你盘（自然风物 / 晨间风景 / 动物草木，各 6 个交叉词与自拟线索），入门 4 词含两格预填、挑战 6 词无预填，从候选字库点选填格，交叉完成自动级联锁定，提示直接揭示当前词条，支持键盘数字选字 / Backspace 擦除 / H 提示 / R 重开；汉字找茬三套各 8 轮（形近字找不同 / 偏旁组字 / 综合练习），入门 4×4、挑战 5×5，提示最多排除两个干扰项、错选排除并清空连击，兼容 1–4 选部件、H 提示与 R 重开。四个模板均为原创 DOM/CSS + 自选公共常识词与自拟线索，零第三方素材，英文通用名 `Idiom Chain / Word Search / Mini Crossword / Hanzi Spot`。
- **速算闯关 / 24 点 / 知识卡片 / 打字练习（0.25.0 阶段 F 批次十五，共用 `@games/drill`）**：速算闯关限时 60/90 秒完成十道加减乘除口算，入门/标准/挑战三档控制数字范围，连击每级 +10% 单题得分（上限 3×），支持屏幕数字键盘与实体键盘，最佳分按难度与时限保存；24 点用四张数字卡各恰好一次配合加减乘除与括号凑出 24，每轮五道保证有解的原创题，失误扣分下限 20，提示直接给出解并 +20 分；知识卡片提供自然科学 / 语言文字 / 生活常识三套各 8 张自拟卡组，翻卡记忆按认识/模糊/不认识更新盒层并重排本轮复习，选择题测验四选一即时判分、答对 6 题通过；打字练习支持英文/中文 × 单词/句子/混合，五句一组逐字对照高亮，按句长与击键失误计分并支持跳过本句。四个模板均为原创 DOM/CSS + 自拟题库，零第三方素材，英文通用名 `Speed Math / Number 24 / Knowledge Cards / Typing Practice`。
- **六边形拼盘 / 七巧板拼图 / 划线消除 / 数字搭桥（0.24.0 阶段 F 批次十四，共用 `@games/space`）**：六边形拼盘在半径 3（37 格）或半径 4（61 格）尖顶六边形棋盘上，从三块队列中选块并点按高亮锚点放入，填满三个轴向任意一条完整直线即消除，连续消除叠加连击倍率；七巧板拼图提供经典方阵、大三角与斜方板三套原创剪影，拖拽七块几何板并旋转 45°、翻转贴合，靠近目标位置且方向一致自动吸附，提示逐块放好、最少提示拿满分；划线消除在 5×5（3 对）或 6×6（4 对）棋盘上从同色圆点起笔逐格连线，全部对连通且铺满棋盘即过关，步数上限 3/4/5，提示高亮下一对设计路径且不扣步；数字搭桥内置 6×6/7×7 × 入门/标准/挑战共 12 道唯一解盘面，点选同行或同列小岛循环搭 0/1/2 座桥，满足全部数字且全连通即过关，提示逐桥校准。全部原创内联 SVG / DOM / CSS 几何图形，零第三方素材，英文通用名 `Hex Block / Tangram Puzzle / Dots & Lines / Bridge Islands`。
- **宝石方阵 / 三合一消除 / 连线方块 / 合成订单（0.23.0 阶段 F 批次十三，共用 `@games/match`）**：宝石方阵在 12×6 棋盘上左右移动并旋转三颗原创几何宝石竖条，直落堆叠，横竖三连同色即消并按连锁加倍，每 8 线升一级加速，三色/四色/五色 × 三档难度，填满结束；三合一消除点按 3 个横竖相连的同阶樱花物品合成下一阶（嫩芽→花苞→花朵→果实→星辉），组越大与阶越高分越多，补齐 1 颗一阶，有限步数内达到 600 或 1000 目标分即胜，无解自动重排；连线方块用四色圆角方块轮流落子，横竖斜任意方向连成五颗即消除（并集计分 × 连击），闯关三线胜或无尽填满止；合成订单在 5×5 或 4×4 棋盘上点选相邻同数合并翻倍，把不低于当前订单（8→16→32→64→128）的方块交付拿 +3×目标分并加时，超时、死局洗牌或完成 5 单结束。全部原创 Canvas 2D 几何宝石与纯 DOM/CSS 几何块，零第三方素材，英文通用名 `Gem Columns / Triple Merge / Line Five / Merge Orders`。
- **下厨时刻 / 修补小屋 / 花束工坊 / 衣橱搭配（0.22.0 阶段 F 批次十二，共用 `@games/interact`）**：下厨时刻按菜谱点齐食材（精确份数、任意顺序）后按住翻炒出锅，放错扣分扣时，三套菜谱 × 三档难度，按菜谱序循环多道菜；修补小屋先选抹布/螺丝刀/扳手再按住对应点位修好，松手清零，未选工具只提示、错工具扣分扣时，三套场景各 9 点；花束工坊按订单顺序点选下一枝原创程序化花朵，点错扣分扣时，三套花系 × 多束订单，整束零失误累积连击；衣橱搭配读场合两个风格标签，为上装/下装/鞋履各挑一件完全匹配的单品并确认，候选展示顺序按场次确定性翻转，单件 40+30×命中标签数，三件全中完美连击。全部原创程序化 SVG 与纯 DOM/CSS，零第三方素材，英文通用名 `Kitchen Steps / Repair Room / Bouquet Studio / Wardrobe Match`。
- **喷气飞行 / 重力翻转 / 纸飞机滑翔 / 平衡塔（0.21.0 阶段 F 批次十一，共用 `@games/motion`）**：喷气飞行按住升空/松开下落穿过水晶柱缺口，三档速度、无尽或冲刺 45 秒，穿门 +15、缺口金币 +25；重力翻转点按/空格翻转重力穿过通道，经典 1 命或护盾 3 命，撞门扣除生命与护盾；纸飞机滑翔按住升力、松开滑翔，三种机型 × 微风/阵风，穿光环 +30，触底结算；平衡塔吊车摆动时落块，三档难度 × 标准/严格完美窗口与重叠判定，完美连击加分、重心 `lean` 倾覆，十层封顶。三个实时下落模板开局为 `ready` 待发态（首次输入才起步，重开回到待发态），均为 Canvas 2D 过程式绘制 + `VirtualStage` 360×520 + 原创几何 SVG 图标，零第三方素材，英文通用名 `Jet Flight / Gravity Flip / Paper Glider / Balance Tower`。
- **数字填色 / 涂抹修复 / 捏泡泡 / 收纳整理（0.20.0 阶段 F 批次十，共用 `@games/brush`）**：数字填色 10×10 三幅原创像素图（小花 / 小猫 / 帆船）按数字连通区域填色，两套 5 色色板，错色扣 `min(4,score)`、正确 +10；涂抹修复 24×32 遮罩格（共 768 格），按住来回涂抹擦开雾气，达 82% 即修复完成并记录最快用时，三幅原创场景（星空小屋 / 海边灯塔 / 花园秋千）；捏泡泡三种材质（气泡膜 / 云朵泡 / 泡沫粒）× 小/大两张，900ms 连击窗口，每 5 连击 +0.5×（上限 3×），整张按破结算；收纳整理三场景（书桌文具 / 厨房餐台 / 衣柜收纳）每局 12 件物品归入 3 个收纳格，休闲 60 秒 / 挑战 45 秒，放对 +100（每 3 连击 +50，上限 200）、放错 -20 分并 -3 秒。四个模板为 Canvas 2D 过程式绘制或纯 CSS/DOM 图形 + 原创几何 SVG 图标，零第三方素材，英文通用名 `Color by Number / Scratch Reveal / Bubble Press / Tidy Bins`。
- **翻转瓶 / 打水漂 / 静水垂钓 / 节拍琴键（0.19.0 阶段 F 批次九，共用 `@games/timing`）**：翻转瓶在指针摆到中间时点按抛起瓶子，按落地倾角与时机档位判定，支持经典十翻与无尽三命，连击每 3 次提高得分倍率；打水漂两段时机——先抛石入水，再在触水涟漪收缩环到中间时点按连跳，三石挑战或限时 45 秒，累计最远距离与最高连击；静水垂钓 3 水域 × 2 鱼竿、8 竿一局，抛竿看时机、浮漂下沉立即提竿、按住收线蓄进度同时张力上涨、松开放线防断线，12 种原创鱼与本地图鉴；节拍琴键四轨音符随三首原创五声音阶曲目（晨光/星夜/清风）下落，键盘 A/S/D/F 或点按轨道命中，音高由 WebAudio 实时合成，连击每满 10 次提升倍率。四个模板均为 Canvas 2D 过程式绘制 + 原创几何图标，曲目为原创程序化谱面，无第三方音乐/字体/素材，英文名使用通用描述词。
- **台球 / 迷你高尔夫 / 点球射门 / 飞镖挑战（0.18.0 阶段 F 批次八，共用 `@games/aim`）**：台球拖白球反向蓄力，幽灵球 + 库边反弹预演（辅助线可关），单杆多进球奖励、白球落袋扣分回位、清台额外奖励；迷你高尔夫 7 个原创球洞（标准杆 2/3/3/3/3/4/4）、围墙反弹、沙地减速、水池罚杆、满 8 杆捡球、低杆最佳存档；点球射门从罚球点拖出弧线，门将预判扑救，死角 +25 与连击加分，5 球系列赛或限时 60 秒；飞镖挑战点按/拖到靶面投镖，硬核晃动随力度衰减，内红心 50 / 外红心 25 / 三倍 ×3 / 双倍 ×2，3 或 5 镖一局。四个模板均为 Canvas 2D 过程式绘制 + 原创几何图标，无真实球队/球员/赛事/厂商素材，英文名使用通用描述词。
- **方块消行 / 箭头消消 / 同色点消 / 堆叠大师（0.17.0 阶段 F 批次七）**：方块消行 7 种方块 + 7-bag 发牌、10×20/8×16、三档速度、1/3 预览、Hold、落点虚影、旋转踢墙、锁定延迟、每 10 行升级；箭头消消 5/6/7 阶棋盘、三档密度、逆向生成保证有解、点按飞出、受挡抖动提示、提示标格、计时与最佳分；同色点消 8/9/10 阶、四色配形状符号、600/1000/1600 目标分与无尽模式、整组计分、清盘奖励、最大连通组提示；堆叠大师 移动方块时机落下、靠中心保留宽度、完美保持原宽并累计连击、轻松/标准/硬核三档难度、实心/棱镜两种样式与最高分。四个模板均过全量 adapt、e2e 离线实玩与预算门禁，命名与图形全原创/通用并规避品牌。
- **方格跳棋 / 一笔画 / 激光反射 / 快艇骰子（0.16.0 阶段 F 批次六）**：共用新零依赖 `@games/grid-ui`（网格建格/按钮网格/事件委托/坐标反查/方向输入），`grid-maze / grid-peg / board-reversi / board-battleship` 4 个既有模板回迁。方格跳棋 8×8、三档 AI（easy 伪随机 / normal 2 层 / hard 4 层）、有吃必吃、升王、80 步无吃子判和、悔棋与胜场存档；一笔画 5×5/6×6/7×7 × 计时/悠闲、手指拖拽或逐格点按、撤销、参考解提示、最佳分存档；激光反射 7×7/8×8/9×9 与 2/3/4 面镜子、点按翻转实时重算光束、提示摆镜、最佳分存档；快艇骰子 5 骰 3 掷、锁定保留、13 栏记分、上区满 63 奖 35、最高分提示、最佳分存档。四个模板均过全量 adapt、e2e 离线实玩与预算门禁，命名与图形全原创/通用并规避品牌。
- **黑白棋 / 海战棋 / 迷宫穿行 / 孔明棋（0.15.0 阶段 F 批次五）**：共用新零依赖 `@games/board`（棋盘/邻域/BFS/随机迷宫/迭代加深 negamax+alpha-beta 搜索）。黑白棋支持 6×6/8×8、三档 AI（节点预算 2500/15000/60000）、自动跳过、50 步撤销与胜场存档；海战棋 8×8 双棋盘视角切换、完整/轻型舰队、三档 AI（easy 随机，normal/hard 奇偶+追打）、换阵与敌方舰船不入 DOM；迷宫穿行随机完美迷宫 7/9/11 尺寸、休闲/限时 90 秒、BFS 提示扣 150 分、键盘/WASD/滑动/屏幕键、最高分存档；孔明棋 33 孔中心/顶口开局、可跳标记、撤销、BigInt 记忆化 DFS 必胜提示与最少剩余子存档。四个模板均过全量 adapt、e2e 离线实玩与预算门禁，命名与图形全原创/通用并规避品牌。
- **可选云内核 `@games/cloud`（0.9.0 阶段 G，未接入运行时/Studio）**：零依赖离线优先客户端——匿名身份、本地优先存档与 outbox、确定性冲突合并、FNV-1a 回放信封、榜单提交重试与白名单远端配置；`CloudTransport` 契约可接任意自托管后端；反作弊需服务端重放内核，隐私边界见 [docs/15 隐私政策模板](docs/15-隐私政策模板.md)。详见 [docs/14 阶段 F 批次一与云能力指南](docs/14-阶段F批次一与云能力指南.md)。
- 以上 89 个薄模板/内核模板都基于 `@games/ui` 共享壳工具 `kit.ts`（统一顶栏、皮肤/静音偏好、toast）与 `@games/audio` 的 `AudioDirector`（WebAudio 合成音效 / 程序化 BGM / 静音持久化）、`DialogController`（弹窗焦点管理与 `aria-live` 成绩播报），共用 `@games/level` 进度/每日挑战/本地榜/打卡工具，零图片资源、零音频文件。
- **音频、生命周期与旗舰手感（0.5.0 阶段 B）**：全部 91 个模板接入 `@games/audio`——零素材合成音效 + 程序化 BGM（`calm` / `pulse`，弹窗时自动 `duck`）、单音增益上限防炸耳、静音开关刷新后保持；数字合并 / 打地鼠 / 贪吃蛇 / 穿越缝隙切后台自动暂停、回前台恢复（打地鼠计时冻结实测 700ms）；尊重系统 `prefers-reduced-motion`（停用震屏/粒子/位移动画，打地鼠与 dodge 关闭动态装饰）；触觉按语义分级（`tap/select/step/hit/combo/success/fail/record/warning`）并在降级环境静默；弹窗打开自动聚焦/关闭还原焦点/Tab 循环/背景 `inert`，结算成绩经 `#live-region` 播报。正式契约见 [docs/09 音频与手感契约](docs/09-音频与手感契约.md)。
- **多屏与全屏适配（0.4.0 适配 2.0）**：91 个模板支持 23 个代表视口：320×570 小屏、360–430px 主流直板、344×882 折叠屏外屏、673×841 展开内屏、480×320 / 570×320 / 667×375 / 812×375 / 932×430 / 882×344 各类手机横屏（含超矮横屏）、844×390 横屏，以及 iPad mini / Air / 11 寸 / 12.9 寸竖屏与横屏。基座 `ui.css` 提供四层响应式（紧凑竖屏 / 平板竖屏 / 横屏双栏 / 超矮横屏，横屏双栏断点 480px），横屏时棋盘在左、状态与操作在右。**全屏原生体验**：`html/body` 锁滚动、防回弹、防双击/双指缩放、禁长按菜单与文本选中，刘海与 Home 指示条四向安全区（含模态框与弹窗滚动），系统状态栏颜色跟随皮肤（缺省色回退到真实 `--bg`），顶栏在支持的环境提供「进入全屏」按钮；导出 PWA 套件后安装到主屏幕即无地址栏独立全屏、横竖屏自适应、离线可玩。**场景类适配底座 `@games/render` → `VirtualStage`**（固定逻辑坐标 + contain/cover/expand + 安全框 + 指针反算 + DPR 上限，穿越缝隙已迁移试点）。`npm run adapt:smoke` 覆盖 **3924 次运行 0 flagged（matrix 2093 + safe 273 + rotate 182 + dpr 182 + resize 182 + stress 273 + modal 273 + touch 4 + theme 91 + sound 91 + a11y 91 + zoom 182 + studio 7）：91 模板 × 23 视口 + 安全区 + 免刷新旋转 + DPR 2×/3× + 动态视口高度 + 长文案/弹窗压力 + 真实触摸 + 6 套皮肤 + 静音持久化与开关状态 + reduced-motion/Modal 焦点与 live 播报/切后台暂停 + 120%/150% 缩放等价视口 + 逻辑视口探针 + Studio 7 视口 + 运行时报错/控件重叠，当前 0 失败。正式标准见 [docs/08 屏幕适配契约](docs/08-屏幕适配契约.md)，音频与手感见 [docs/09 音频与手感契约](docs/09-音频与手感契约.md)，细化说明见 [docs/05 多屏适配节](docs/05-游戏生成器使用与扩展指南.md)。
- **Studio 2.0 与模板工厂（0.7.0 阶段 D）**：`create-game` CLI 从现有模板克隆新 app 并自动登记 build-runtimes / Studio catalog / adapt-smoke / 根 build（10 条单测；已用临时探针实跑 生成→install→build→typecheck→43 runs adapt 0 flagged）；Studio 支持自定义品牌主色（自动派生 CSS 变量 + WCAG 对比度提示）、本地上传图标（favicon + PWA 图标，不上传服务器）、分享链接 v2（模板/选项/品牌/主色/搜索/分类/语言）+ 本机 Canvas 二维码、配置 JSON schema 2 导出与恢复、中英基础文案字典（79 模板 + 全部选项键标签）、预览懒加载与切模板销毁旧运行时、PWA「有新版本，点击更新」提示；`npm run budget` 已进 CI；`npm run build:pages` + GitHub Pages workflow 可发布在线 Demo。单测 570（42 文件，0.7.0 时）、e2e 524/524、Studio 7 视口审计 0 flagged。详见 [docs/05](docs/05-游戏生成器使用与扩展指南.md)。
- **平台适配与原生发布（0.8.0 阶段 E）**：`@games/platform`（zero-dep 的 `PlatformDriver` 契约 + Web/Capacitor 驱动，12 条单测）；`platforms/capacitor` 发布壳（Capacitor 8.7.1 + 6 个官方插件，`native:prepare` 把 app dist/单文件 HTML 装入 `www` 并注入 bridge/配置/方向；已实跑依赖安装、`cap add android`、`cap sync android`；**APK 因本机无 JDK/Android SDK 未编译，iOS 需 macOS**）；Studio PWA 套件新增安装引导（`beforeinstallprompt` / iOS 分享路径提示）、断网横幅与 Service Worker 内置离线回退页；小游戏可行性报告结论 **NO-GO**。单测 586（44 文件）、e2e 524/524、Studio 7 视口 0 flagged、budget 0 fail / 2 warn。**0.12.0 已通过 `@games/ui` 平台桥接入全部 43 个模板的存档/触感/状态栏主题/生命周期钩子（单测 13 条），0.15.0 起全部 47 个、0.16.0 起全部 51 个、0.17.0 起全部 55 个、0.18.0 起全部 59 个、0.19.0 起全部 63 个、0.20.0 起全部 67 个模板、0.21.0 起全部 71 个模板、0.22.0 起全部 75 个模板、0.23.0 起全部 79 个模板、0.24.0 起全部 83 个模板、0.25.0 起全部 87 个模板、0.26.0 起全部 91 个模板均已接入**。详见 [docs/12 平台适配与原生发布指南](docs/12-平台适配与原生发布指南.md) 与 [docs/13 小游戏适配可行性报告](docs/13-小游戏适配可行性报告.md)。
- **阶段 F 第三批：体育竞速与节奏解压 4 个模板（0.11.0）**：新增 `@games/kernel-jump`（6 单测）/`@games/kernel-pong`（7）/`@games/kernel-hoop`（6，复用 `@games/physics`）/`@games/kernel-rhythm-memory`（6）与 4 个模板（屋檐连跳 4205 / 乒乓球对打 4206 / 投篮 4207 / 节奏记忆 4208，模板 35→39）；`npm test` **63 文件 744 条**、`e2e:studio` **787 项**、全量 `adapt:smoke` **1688 runs 0 flagged**、budget **0 fail / 3 warn**（Studio gzip 47.8 KB / raw 137.2 KB；39 模板 runtime 合计 2867.7 KB）、`build:pages` 43 文件 2.94 MB；`examples/` 39 份、`docs/screenshots/` 54 张。详见 [docs/17](docs/17-阶段F批次三与体育节奏模板指南.md)。
- **平台适配层接入与底座加固（0.12.0）**：新增 `packages/ui/src/platform.ts` 平台桥（`getPlatform/getActivePlatform/setActivePlatform/initPlatform/platformStorage/platformHaptic`），39 个模板存档统一走 `platformStorage`、触感走 `PlatformDriver.haptic`、状态栏主题经 `syncSystemChrome` 同步原生；`GameChrome` 暴露 `chrome.platform` 与可选 `onBack/onVisibility/onResume` 钩子；修复 0.8.0 Web 存储驱动只读 `navigator.localStorage` 导致真实浏览器退化为内存的真实缺陷（改读 `window.localStorage`）；`npm test` **64 文件 750 条**、`e2e:studio` **787/787**、全量 `adapt:smoke` **1688 runs 0 flagged**、budget **0 fail / 3 warn**（39 runtime 合计 3117.9KB）、`build:pages` 43 文件 3.18MB、examples 39 份 3.12MB。详见 [docs/18](docs/18-平台适配层接入与底座加固指南.md)。
- **版权与知识产权合规清理（0.12.1）**：完成全仓名称/素材/依赖许可核查并整改——下线与第三方知名游戏重名的中文/英文展示名及搜索关键词（如 2048 品牌位→数字合并、数字连并、屋檐连跳、水果罐罐、彩球连消、推箱入位、Word Guess、Fruit Merge、Beat Memory、Box Push、Mole Tap、Brick Buster、Bubble Match、Block Escape、Mine Clicker），内部标识 `wordle/suika/simon/sokoban` 全量改为中性 ID；Android 脚手架 26 张 PNG + 3 个 XML 占位图标/启动图/矢量替换为原创四格资产，新增 `npm run native:icons` 与 `platforms/capacitor/resources/` 覆盖层，`native:prepare` 自动套用；新增 [docs/19 合规审查报告](docs/19-版权与知识产权合规审查报告.md)、[docs/20 内容合规与素材准入规范](docs/20-内容合规与素材准入规范.md) 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)（含 2048 MIT 参考声明与全部依赖宽松许可核查）。所有新内容须先过名称/素材/许可准入。
- **合规与体验收口（0.14.0）**：新增 `scripts/check-compliance.mjs`（`npm run compliance`，进 CI）：901 个 shipped 文本文件 / 43 examples / 115 外部依赖（MIT×107 / BSD-3-Clause×3 / ISC×3 / Apache-2.0×2）0 命中 0 警告；Studio 导出卡新增合规确认复选框、使用条款对话框与导出门禁（未勾选禁生成/配置/PWA 导出，分享链接保持可用）；新增 `scripts/export-examples.ts`（`npm run examples`）重导出 43 份 examples，重拍 4 张旧改名截图（780×1688）；水果罐罐物理回改 `@games/physics`（13/13 定向测试）；全仓文档移除人工验收选项、统一“验收以自动化门禁为准”。验证：typecheck 过、单测 69 文件 786 条、`npm run compliance` PASS、`e2e:studio` 870/870、全量 `adapt:smoke` 1860 次运行 0 flagged、`budget` 0 fail / 3 warn（Studio gzip 51.2KB / raw 146.8KB；43 runtime 合计 3390.6KB）、`build:pages` 47 文件 3.46MB。
- **阶段 F 第四批：分支叙事、寻物与模拟经营 4 个模板（0.13.0）**：新增零依赖共用分支叙事引擎 `@games/narrative`（8 单测）与 4 个内核（story-choices 7 / story-chat 7 / spot 6 / cafe 8）与 4 个模板（分支故事 / 聊天谜案 / 找不同 / 云朵咖啡，模板 39→43，全部剧情/案件/场景 SVG/配方均为原创）；Studio 同步 43 卡 + 41 通用 glyph + 英文文案 + 素材合规 UI 提示；`npm test` **69 文件 786 条**、`e2e:studio` **866 项**、新模板 `adapt:smoke` **172 runs 0 flagged**、全量 `adapt:smoke` **1860 次运行 0 flagged**、budget **0 fail / 3 warn**（Studio gzip 49.9 KB / raw 143 KB；43 runtime 合计 3388.6 KB）、`build:pages` 47 文件 3.45 MB；`examples/` 43 份、`docs/screenshots/` 59 张。详见 [docs/21](docs/21-阶段F批次四与分支叙事模板指南.md)。
- **阶段 F 第二批：共用框架与 6 个 P2 模板（0.10.0）**：新增 `@games/roguelike`（6 单测）、`@games/deck`（6 单测）、`@games/idle`（6 单测）三个共用框架，6 个内核（tower-defense 6 / cards-roguelike 5 / idle-miner 4 / farm 6 / hidden 3 / roguelike-grid 5）与 6 个模板（模板 29→35）；`npm test` **59 文件 719 条**、`e2e:studio` **713 项**、全量 `adapt:smoke` **1516 runs 0 flagged**、budget **0 fail / 3 warn**（Studio gzip 46 KB / raw 131.8 KB；35 模板 runtime 合计 2636.7 KB）、`build:pages` 39 文件 2.70 MB；`examples/` 35 份、`docs/screenshots/` 49 张。详见 [docs/16](docs/16-阶段F批次二与共用框架指南.md)。
- **阶段 F 第一批 + 可选云内核（0.9.0，当轮基线）**：新增 `@games/physics`（16 单测）、4 个玩法内核（nonogram 13 / slide 14 / slingshot 14 / slice 16）与 4 个模板（模板 25→29）；新增零依赖 `@games/cloud`（12 单测，未接入运行时/Studio/无托管后端）；`npm test` **50 文件 672 条**、`e2e:studio` **597 项**、全量 `adapt:smoke` **1258 runs 0 flagged**、budget **0 fail / 2 warn**（Studio gzip 43 KB / raw 123.5 KB；29 模板 runtime 合计 2315.6 KB）、`build:pages` 33 文件 2.38 MB；`examples/` 29 份、`docs/screenshots/` 41 张。详见 [docs/14](docs/14-阶段F批次一与云能力指南.md)；阶段 F 其余共用能力（roguelike / 牌组引擎 / 放置数值）与后续 P2 模板、APK/iOS 原生构建仍如实列为未完成。
- **阶段 C 全部 P1 模板（0.6.0 / 0.6.1）**：11 个新模板全部上线，生成器「在路上」占位清空（`UPCOMING = []`）。新模板同步登记 build-runtimes、Studio catalog、adapt-smoke 与 e2e 导出成品离线实玩（0.6.0 时 e2e 508/508，0.6.1 补每日挑战后 e2e 514 项全过；全量 `adapt:smoke` 当时 1086 次 0 flagged，0.9.0 已升至 1258 次）。0.6.1 补齐三消/跑酷/纸牌接龙每日挑战（确定性每日种子 + 本地 Top-10 榜 + 连续打卡 7 天）。已知遗留（如实标注）：水果罐罐已回改 `@games/physics`；真机观察不在验收范围。完整选型与全量清单（16 大类 173 个玩法模板，当前 87 个已交付；阶段 F 持续批次）见 [全量可做游戏清单](docs/06-全量可做游戏清单与产量质量评估.md)（概览版：[游戏品类与适配总表](docs/04-游戏品类与适配总表.md)）。

### 皮肤（6 套，三浅三深）

`奶油 cream` / `暗夜 noir` / `薄荷 mint` / `樱花 sakura` / `午夜 midnight` / `余烬 ember`。生成器里选一套作为默认皮肤；玩家进游戏后点右上角月亮按钮可在 6 套间循环切换，选择会被记住（存在 `-prefs` 槽）。

### 网页游戏生成器（`apps/studio`）

- 纯静态 Vite 单页应用，不连后端：左侧 4 步配置，右侧手机样机里是真实运行时的实时预览，导出一个**单文件 HTML**（运行时 JS+CSS、品牌配置、SVG 图标全部内联，零外部请求）。
- 模板区支持**关键词搜索**（空格分词，可搜名称/玩法/特点）与**分类筛选**（全部 / 数字合并 / 街机反应 / 网格益智 / 棋类对弈 / 问答知识 / 休闲创意，共 7 个标签）；配置自动写入 URL `#c=…`，刷新、收藏或发给别人打开都能原样恢复，「复制分享链接」一键复制。
- 还能下载 `<id>.config.json`（与 `game.config.json` 同构的配置底稿），或点**「下载 PWA 安装套件」**得到 `<id>-pwa.zip`：`index.html` + `manifest.webmanifest` + `sw.js` + 192/512 PNG 图标 + 部署说明，解压丢到任意 HTTPS 静态托管即可安装到桌面、离线启动、竖屏全屏运行。0.8.0 起套件内含安装引导按钮（Android/桌面 Chromium 调起系统安装、iOS 显示分享路径提示）、断网横幅与 Service Worker 内置离线回退页。
- 详细说明、原理、如何加新模板：见 [05-游戏生成器使用与扩展指南](docs/05-游戏生成器使用与扩展指南.md)。
- **可直接双击游玩的示例成品**（就是生成器导出的那份单文件，共 91 个；0.26.0 已用最新运行时与 Studio 合成器全部重导出）：`examples/` 下
  - 阶段 F 第十六批（约 67–78KB，0.26.0）：`quiz-chain-cream-seasons-90.html`、`word-search-mint-life-10.html`、`word-cross-ember-scenery-hard.html`、`quiz-hanzi-noir-mixed-hard.html`
  - 阶段 F 第十五批（约 66–74KB，0.25.0）：`quiz-math-mint-hard-90.html`、`cards-24-ember-hard-180.html`、`quiz-cards-sakura-life-quiz.html`、`quiz-typing-midnight-zh-sentences.html`\n  - 阶段 F 第十四批（约 65–67KB，0.24.0）：`grid-hex-block-ember-full-4.html`、`grid-tangram-sakura-triangle-off.html`、`grid-dots-mint-6x6-5.html`、`grid-loop-midnight-7x7-hard.html`
  - 阶段 F 第十三批（约 63–74KB，0.23.0）：`grid-columns-midnight-hard-3.html`、`grid-triple-sakura-spacious-1000.html`、`grid-lines-mint-endless-8.html`、`merge-orders-ember-5-orders.html`
  - 阶段 F 第十二批（约 70–79KB，0.22.0）：`sim-cook-ember-sweet-hard.html`、`sim-fix-mint-window-hard.html`、`sim-flower-sakura-autumn-hard.html`、`sim-dressup-midnight-holiday-hard.html`
  - 阶段 F 第十一批（73.5–77.4KB，0.21.0）：`arcade-jet-noir-fast-sprint.html`、`arcade-gravity-midnight-fast-shield.html`、`arcade-glider-sakura-kite-breeze.html`、`arcade-tower-ember-hard-strict.html`
  - 阶段 F 第十批（67–81KB，0.20.0）：`grid-color-sakura-cat-warm.html`、`gadget-scratch-midnight-coast.html`、`gadget-fidget-noir-cloud-large.html`、`sim-organize-mint-kitchen-challenge.html`
  - 阶段 F 第九批（73–87KB，0.19.0）：`casual-flip-noir-endless-hard.html`、`casual-skip-ember-heavy-stones.html`、`sim-fishing-midnight-river-bamboo.html`、`rhythm-piano-sakura-dawn-fast.html`
  - 阶段 F 第八批（73–78KB，0.18.0）：`physics-pool-midnight-10-ball-off.html`、`physics-golf-mint-5-hole-off.html`、`physics-soccer-ember-hard-series.html`、`physics-darts-sakura-hard-5.html`
  - 阶段 F 第七批（64–76KB，0.17.0）：`grid-fall-midnight-8x16-fast.html`、`grid-arrow-mint-5x5-hard.html`、`grid-pop-cream-8x8-endless.html`、`arcade-stack-ember-easy-prism.html`
  - 阶段 F 第六批（65–67KB，0.16.0）：`board-checkers-mint-hard.html`、`grid-path-midnight-5x5-relaxed.html`、`grid-laser-cream-hard.html`、`board-dice-noir-assist-off.html`
  - 阶段 F 第五批（62–66KB，0.15.0）：`board-reversi-mint-6x6-hard.html`、`board-battleship-midnight-hard-light.html`、`grid-maze-cream-7x7-blitz.html`、`grid-peg-ember-top-assist-off.html`
  - 阶段 F 第四批（68–72KB，0.13.0）：`story-choices-midnight-lighthouse-guide-off.html`、`story-chat-sakura-radio-hints-off.html`、`gadget-spot-noir-camp-7.html`、`sim-cafe-ember-rush-endless.html`
  - 第一批：`whack-sakura-15s.html`（疯狂打地鼠 · 15 秒手速 · 樱花 · 69KB）、`2048-midnight-4096.html`（Nebula 4096 · 5×5 · 午夜 · 629KB）
  - 第二批（56–73KB）：`2248-cream-4096.html`、`water-mint-4colors.html`、`sudoku-midnight-easy.html`、`mines-noir-easy.html`、`memory-sakura-12.html`、`snake-ember-20x20.html`、`dodge-cream-easy.html`
  - 第三批（60–67KB）：`box-push-ember-classic.html`、`pipe-mint-5x5-60s.html`、`block-midnight-8x8-combo.html`、`gomoku-cream-13-easy.html`、`idiom-sakura-15-hint.html`
  - 第四批（69–82KB）：`link-mint-easy-120s.html`、`word-guess-sakura-zh-4-8.html`、`trivia-cream-classic-15-streak.html`、`solitaire-ember-draw3.html`、`idle-noir-mine-brisk.html`、`breakout-midnight-diamond.html`、`shooter-midnight-easy-sparse.html`、`bubble-cream-4colors-9push.html`、`match3-sakura-8x8-5colors-30moves.html`、`fruit-merge-cream-brisk-noguide.html`、`runner-ember-hard-sparse-1jump.html`
  - 第五批（0.9.0 新增，60–73KB）：`grid-nonogram-mint-10x10-space.html`、`grid-slide-ember-4x5-strict.html`、`physics-slingshot-noir-fort-3ammo.html`、`arcade-slice-midnight-fast-many.html`
  - 第六批（0.10.0 新增，56–70KB）：`tower-defense-mint-hard-basic.html`、`cards-roguelike-noir-mage-hard.html`、`idle-miner-ember-high-active.html`、`sim-farm-cream-4x4-autumn.html`、`gadget-hidden-sakura-garage-8.html`、`roguelike-grid-midnight-large-many.html`
  - 第七批（0.11.0 新增，60–70KB）：`arcade-jump-cream-hard-penguin.html`、`arcade-pong-mint-hard-11.html`、`physics-hoop-cream-far-streak.html`、`rhythm-memory-sakura-glass-brisk.html`

### 换名 / 白标：两条路径

1. **网页点选（给所有人）**：`npm run dev:studio` → 选模板/规则/皮肤/起名 → 下载单文件 HTML，双击就能玩，也能丢到任意静态托管。
2. **改一个 JSON（给开发者，独立版）**：模板的名字、副标题、描述、默认主题、主题色、存档槽位隔离都来自 `apps/<template>/game.config.json`；改 JSON 或 `npm run rebrand -- --name … --id … --theme …`，`npm run build` 后页面标题、`<html data-theme>`、meta 描述与主题色、品牌名、存档/偏好槽位都会跟着变。想换得更彻底，再改 `tokens.css`、`palettes.ts`、`index.html` 文案与图标即可。

> 边界说清楚：**"只改名字"对同品类模板成立**（数字合并模板改名后仍是数字合并玩法，但棋盘大小、目标值、皮肤、名字都可以换）。想变成消消乐、射击、卡牌，要写对应的玩法内核/模板——平台底座、UI 体系、生成器全部复用。

## 目录

```
packages/cloud          L0 可选云能力（0.9.0，零依赖，未接入运行时）：匿名身份/本地优先存档 outbox/确定性冲突合并/回放信封/榜单重试/白名单远端配置/CloudTransport 契约
packages/platform       L0 平台契约（0.8.0）：PlatformDriver（init/状态栏/触感/可见性/恢复/返回/分享/存储/dispose）+ Web 驱动 + Capacitor 驱动（零依赖，不污染 Web 包；0.12.0 修复真实浏览器 window.localStorage 探测并从 @games/ui 平台桥接入全部模板，0.15.0 起全部 47 模板，0.16.0 起全部 51 模板，0.17.0 起全部 55 模板，0.18.0 起全部 59 模板，0.19.0 起全部 63 模板，0.20.0 起全部 67 模板，0.21.0 起全部 71 模板，0.22.0 起全部 75 模板，0.23.0 起全部 79 模板）
packages/core           L0 平台底座：固定步长循环、随机、存档迁移、事件、补间、手势分类、回放、内核契约（零依赖）
packages/level          L0 关卡与进度：关卡包校验、逐关解锁、星级/步数存档、日期→seed 每日挑战、本地 Top-10 排行榜、连续打卡与 7 天日历
packages/physics        L1 物理与弹道（0.9.0）：圆形刚体世界、闭合弹道、线段-圆/矩形命中（供弹弓抛射/切水果）
packages/kit            L0 街机工具箱：对象池、向量/矩形/圆碰撞与分离、扫掠连续碰撞、波次生成器、输入缓冲/轴向输入/HitStop（服务打砖块/射击/跑酷/合成）
packages/audio          L0 音频内核：可注入 AudioDriver、WebAudio 驱动（懒建/限幅/包络/循环/采样/Noop 降级）、AudioDirector（静音池/声部上限/BGM 交叉淡出/duck/生命周期/素材包回退/偏好持久化）
packages/render         PixiJS 8 适配器（舞台、粒子/飘字特效层、震屏，支持 reduced-motion）+ VirtualStage 虚拟视口适配层（contain/cover/expand、安全框、指针反算、DPR、data-vstage 探针，纯数学可单测）
packages/ui             设计 token（6 套皮肤）、HUD/按钮/弹窗样式、白标与 DOM 工具、共享游戏壳 kit.ts（顶栏/Chrome + chrome.platform/生命周期钩子）、平台桥 platform.ts（单例驱动/前缀存储/平台触感）、无障碍工具 a11y.ts（reduced-motion/Haptics/announce/#live-region）、DialogController（dialog.ts，焦点/nert/播报/还原）
packages/kernel-2048    L1 网格内核：数字合并规则（纯函数、可序列化、可回放）
packages/kernel-whack   L1 街机内核：打地鼠实时规则（tick、连击、金鼠、炸弹、确定性 RNG）
packages/kernel-2248    L1 网格内核：数字连并（3–5 棋盘、四向/八向、目标 2048–8192）
packages/kernel-water   L1 网格内核：倒水排序（颜色分层、随机发牌、求解器校验与提示）
packages/kernel-sudoku  L1 网格内核：数独（随机生成、唯一解校验、笔记、错误检测）
packages/kernel-mines   L1 网格内核：扫雷（首点安全、零格扩散、标旗）
packages/kernel-memory  L1 网格内核：记忆翻牌（洗牌、翻开/配对/不匹配状态机）
packages/kernel-snake   L1 街机内核：贪吃蛇（固定步长、转向缓冲、穿墙、食物生成）
packages/kernel-dodge   L1 街机内核：穿越缝隙（10ms 物理切片、管道生成、缝隙碰撞）
packages/kernel-box-push L1 网格内核：推箱入位（关卡解析、BFS 求解校验、撤销栈）
packages/kernel-pipe    L1 网格内核：接水管（随机连通生成、旋转、流量/连通判定）
packages/kernel-block   L1 网格内核：方块拼盘（形状库、放置校验、行列消除与连消）
packages/kernel-gomoku  L1 棋类内核：五子棋（胜负判定、三档 AI）
packages/kernel-idiom   L1 问答题库内核：猜成语（三档题库、干扰项生成、出题）
packages/kernel-link / kernel-word-guess / kernel-trivia / kernel-solitaire / kernel-idle   0.6.0 新增 C1 内核（连连看 / 猜词 / 知识答题 / 纸牌接龙 / 点击放置）
packages/kernel-breakout / kernel-shooter / kernel-bubble / kernel-match3 / kernel-fruit-merge / kernel-runner   0.6.0 新增 C2/C3 内核（打砖块 / 飞机射击 / 彩球连消 / 三消 / 水果罐罐 / 2D 跑酷）
packages/kernel-nonogram / kernel-slide / kernel-slingshot / kernel-slice   0.9.0 新增阶段 F 内核（数织 / 华容道 / 弹弓抛射 / 切水果；后两者依赖 @games/physics）
packages/kernel-tower-defense / kernel-cards-roguelike / kernel-idle-miner / kernel-farm / kernel-hidden / kernel-roguelike-grid   0.10.0 新增阶段 F 内核（后四者/牌组使用 @games/roguelike·deck·idle）
packages/kernel-jump / kernel-pong / kernel-hoop / kernel-rhythm-memory   0.11.0 新增阶段 F 内核（屋檐连跳 / 乒乓球对打 / 投篮（依赖 @games/physics）/ 节奏记忆）
packages/narrative      0.13.0 新增零依赖共用分支叙事框架（纯数据叙事图、条件/效果、可用选项与结构校验）
packages/kernel-story-choices / kernel-story-chat / kernel-spot / kernel-cafe   0.13.0 新增阶段 F 内核（分支故事 / 聊天谜案（前两者依赖 @games/narrative）/ 找不同 / 云朵咖啡（依赖 @games/idle））
packages/board          0.15.0 新增零依赖共用棋盘/寻路/搜索底座（Cell/Size/DIRS/BFS/随机迷宫/迭代加深 negamax+alpha-beta searchBestMove，11 单测）
packages/kernel-reversi / kernel-battleship / kernel-maze / kernel-peg   0.15.0 新增阶段 F 内核（黑白棋 / 海战棋 / 迷宫穿行 / 孔明棋；前两者与迷宫复用 @games/board，孔明棋含 BigInt 求解提示）
packages/grid-ui        0.16.0 新增零运行时依赖棋盘/网格交互共用层（buildGrid/buildButtonGrid/bindGridClicks/cellFromPoint/bindDirectionalInput/directionFromSwipe/setClasses/setGridVars，3 单测；4 个既有模板回迁）
packages/kernel-path / kernel-laser / kernel-checkers / kernel-dice   0.16.0 新增阶段 F 内核（一笔画 7 / 激光反射 5 / 方格跳棋 5 / 快艇骰子 5 单测；path/laser/checkers 复用 @games/board 与 @games/core，dice 仅依赖 @games/core）
packages/kernel-fall / kernel-arrow / kernel-pop / kernel-stack   0.17.0 新增阶段 F 第七批内核（方块消行 8 / 箭头消消 7 / 同色点消 8 / 堆叠大师 7 单测，均零运行时依赖）
packages/aim            0.18.0 新增零依赖瞄准/拖拽/轨迹交互共用层（pull/toward、aimFromDir/steerAim/createAimStepper/chargePower、trajectoryPoints/rayCircle/rayRect/raySegment/reflect、Canvas 绘制 drawAimLine/drawDottedPath/drawPowerArc、DOM bindAimDrag，10 单测）
packages/kernel-pool / kernel-golf / kernel-soccer / kernel-darts   0.18.0 新增阶段 F 第八批内核（台球 9 / 迷你高尔夫 8 / 点球射门 10 / 飞镖挑战 6 单测；均零运行时依赖，池/高尔夫/点球/飞镖各自确定性内核）
packages/timing          0.19.0 新增零依赖时机判定/节奏交互共用层（判定窗口 55/110/170ms、档位标签与倍率、ZoneSpec 位置判定、cycle01/chargePower、createCombo/comboMultiplier/applyGrade、laneFromX/laneFromKey、semitoneFreq/scaleSemitone/PENTATONIC_MAJOR、Canvas drawTimingMeter/drawTimingRing、DOM bindTimingInput，8 单测）
packages/kernel-flip / kernel-skip / kernel-fishing / kernel-keys   0.19.0 新增阶段 F 第九批内核（翻转瓶 9 / 打水漂 10 / 静水垂钓 9 / 节拍琴键 9 单测；均仅依赖 @games/core，确定性状态机与可重放谱面）
packages/brush          0.20.0 新增零依赖画布笔触/遮罩/区域填充共用层（createMask/resetMask/maskReveal/maskCount/maskCoverage/sampleStroke/strokeReveal/cellIndexAt/floodFill/labelRegions/regionCells，10 单测）
packages/kernel-color / kernel-scratch / kernel-fidget / kernel-organize   0.20.0 新增阶段 F 第十批内核（数字填色 11 / 涂抹修复 10 / 捏泡泡 8 / 收纳整理 10 单测；color/scratch 复用 @games/brush 与 @games/core，fidget/organize 仅依赖 @games/core）
packages/motion         0.21.0 新增零运行时依赖实时运动/摆动/风场共用层（clamp/clamp01/approach、stepBodyY 无阻力积分与带阻力闭式解、stepPingPong 越界折叠、overlap1D、weightedCenter、windAt、gapWindow，12 单测）
packages/kernel-jet / kernel-gravity / kernel-glider / kernel-tower   0.21.0 新增阶段 F 第十一批内核（喷气飞行 10 / 重力翻转 10 / 纸飞机滑翔 9 / 平衡塔 12 单测；均仅依赖 @games/core，实时下落/摆动确定性可重放）
packages/interact       0.22.0 新增零运行时依赖互动原语共用层（holdProgress / hitTestTargets / matchTags / streakBonus / createLcg·lcgNext·seededShuffle / countFilled·firstEmptySlot，12 单测）
packages/match          0.23.0 新增零运行时依赖匹配/合并/下落共用层（makeGrid·cloneGrid / inGrid·areAdjacent·swapCells / lineRun·findRuns / connectedGroup·findGroups / applyGravity·refill·collapseAndRefill / pickWeighted·shuffledBag，16 单测）
packages/kernel-columns / kernel-triple / kernel-lines / kernel-merge-orders   0.23.0 新增阶段 F 第十三批内核（宝石方阵 15 / 三合一消除 14 / 连线方块 16 / 合成订单 17 单测；仅依赖 @games/match，纯状态纯函数可重放）
packages/kernel-cook / kernel-fix / kernel-flower / kernel-dressup   0.22.0 新增阶段 F 第十二批内核（下厨时刻 14 / 修补小屋 14 / 花束工坊 13 / 衣橱搭配 11 单测；仅依赖 @games/interact，纯状态纯函数可重放）
apps/demo-2048          L2 模板：2048 独立版 + 生成器运行时（shell / boot / runtime）
  └─ game.config.json   白标配置（名字/副标题/描述/id/默认主题/主题色/存储前缀）
apps/arcade-whack       L2 模板：打地鼠独立版 + 生成器运行时（纯 DOM/CSS）
apps/grid-2248          L2 模板：数字连并独立版 + 生成器运行时（纯 DOM/CSS）
apps/grid-water         L2 模板：倒水排序独立版 + 生成器运行时
apps/grid-sudoku        L2 模板：数独独立版 + 生成器运行时
apps/grid-mines         L2 模板：扫雷独立版 + 生成器运行时
apps/grid-memory        L2 模板：记忆翻牌独立版 + 生成器运行时
apps/arcade-snake       L2 模板：贪吃蛇独立版 + 生成器运行时
apps/arcade-dodge       L2 模板：穿越缝隙独立版 + 生成器运行时（Canvas 2D）
apps/grid-box-push       L2 模板：推箱入位独立版 + 生成器运行时
apps/grid-pipe          L2 模板：接水管独立版 + 生成器运行时（SVG 管件）
apps/grid-block         L2 模板：方块拼盘独立版 + 生成器运行时
apps/grid-gomoku        L2 模板：五子棋独立版 + 生成器运行时
apps/quiz-idiom         L2 模板：猜成语独立版 + 生成器运行时
apps/grid-link / quiz-word-guess / quiz-trivia / cards-solitaire / idle-clicker   0.6.0 新增 C1 模板（4188–4192）
apps/arcade-breakout / arcade-shooter / arcade-bubble / grid-match3 / physics-fruit-merge / arcade-runner   0.6.0 新增 C2/C3 模板（4193–4198，Canvas 模板复用 VirtualStage）
apps/grid-nonogram / grid-slide / physics-slingshot / arcade-slice   0.9.0 新增阶段 F 模板（4188–4191；后两者 Canvas + VirtualStage 360×640）
apps/tower-defense / cards-roguelike / idle-miner / sim-farm / gadget-hidden / roguelike-grid   0.10.0 新增阶段 F 模板（4199–4204）
apps/arcade-jump / arcade-pong / physics-hoop / rhythm-memory   0.11.0 新增阶段 F 模板（4205–4208；pong/hoop 为 Canvas + VirtualStage 360×520）
apps/story-choices / story-chat / gadget-spot / sim-cafe   0.13.0 新增阶段 F 第四批模板（4211–4214；共享 @games/narrative，找不同用原创几何 SVG，云朵咖啡复用 @games/idle）
apps/board-reversi / board-battleship / grid-maze / grid-peg   0.15.0 新增阶段 F 第五批模板（4215–4218；纯 DOM/CSS 原创图形，共享 @games/board，命名规避注册品牌）
apps/board-checkers / grid-path / grid-laser / board-dice   0.16.0 新增阶段 F 第六批模板（4219–4222；纯 DOM/CSS 原创图形与字符棋子/CSS 点阵骰子，共享 @games/grid-ui，命名规避注册品牌）
apps/grid-fall / grid-arrow / grid-pop / arcade-stack   0.17.0 新增阶段 F 第七批模板（4223–4226；纯 DOM/CSS 原创图形，命名规避注册品牌）
apps/physics-pool / physics-golf / physics-soccer / physics-darts   0.18.0 新增阶段 F 第八批模板（4227–4230；Canvas 2D + VirtualStage contain + 原创几何 SVG 图标，共享 @games/aim，英文通用名 Pool Clear / Mini Golf / Penalty Kick / Dart Board）
apps/casual-flip / casual-skip / sim-fishing / rhythm-piano   0.19.0 新增阶段 F 第九批模板（4231–4234；Canvas 2D + VirtualStage contain 360×520 + 原创几何 SVG 图标，共享 @games/timing，英文通用名 Flip Bottle / Stone Skipper / Pond Fishing / Beat Keys，原创五声程序化曲目）
apps/grid-color / gadget-scratch / gadget-fidget / sim-organize   0.20.0 新增阶段 F 第十批模板（4235–4238；数字填色 / 涂抹修复 / 捏泡泡为 Canvas 2D + VirtualStage contain 360×520，收纳整理为纯 DOM/CSS 原创图形；共享 @games/brush，英文通用名 Color by Number / Scratch Reveal / Bubble Press / Tidy Bins）
apps/arcade-jet / arcade-gravity / arcade-glider / arcade-tower   0.21.0 新增阶段 F 第十一批模板（4239–4242；Canvas 2D + VirtualStage contain 360×520 + 原创几何 SVG 图标，共享 @games/motion，英文通用名 Jet Flight / Gravity Flip / Paper Glider / Balance Tower；三个实时下落模板含 ready 待发态）
apps/sim-cook / sim-fix / sim-flower / sim-dressup   0.22.0 新增阶段 F 第十二批模板（4243–4246；纯 DOM + 原创程序化 SVG 场景/工具/花朵/人偶与单品，共享 @games/interact，英文通用名 Kitchen Steps / Repair Room / Bouquet Studio / Wardrobe Match）
apps/grid-columns / grid-triple / grid-lines / merge-orders   0.23.0 新增阶段 F 第十三批模板（4247–4250；宝石方阵为 Canvas 2D + VirtualStage 360×520，其余为纯 DOM/CSS 原创几何块，共享 @games/match，英文通用名 Gem Columns / Triple Merge / Line Five / Merge Orders）
apps/studio             L3 网页游戏生成器：catalog（模板/分类/关键词/皮肤清单）+ compose（单文件 HTML 组装）+ zip/pwa（PWA 安装套件打包）+ main（交互/搜索/分类/分享链接/PWA 导出）
  └─ public/runtimes/   构建产物：91 个 <name>.js（由 npm run build:runtimes 生成，已 gitignore）
scripts/build-runtimes.mjs  把各模板打成单文件 IIFE 运行时
scripts/mobile-smoke.mjs    手机视口冒烟测试（CDP 驱动无头 Edge/Chrome，输出截图与 JSON 结果）
scripts/adapt-smoke.mjs     全屏与多屏适配审计（91 模板 + Studio 共 3924 次运行 0 flagged：矩阵/安全区/旋转/DPR/动态高度/长内容/弹窗/触摸/皮肤/声音/无障碍/缩放/逻辑视口；壳层契约/VirtualStage 探针/重叠/报错/静音状态/Modal 焦点与播报/切后台暂停检查；失败退出码 1）
scripts/e2e-studio.mjs      生成器端到端测试（preview + 无头浏览器，1920 项检查：91 模板/7 分类搜索/分享链接/Studio 2.0 主色·图标·二维码·配置恢复·中英切换/PWA 套件/数独每日一题/每日挑战切换/91 个导出成品离线实玩）
scripts/rebrand.mjs         白标改名 CLI
scripts/create-game.mjs     模板工厂 CLI：克隆 app / 写配置 / 占位图标 / 自动登记 build-runtimes·catalog·adapt-smoke·root build
scripts/check-budgets.mjs   包体与首屏预算门禁（Studio JS+CSS gzip ≤200KB、runtime ≤700KB/总 ≤7MB、示例 ≤700KB、估算 TTI）
scripts/check-compliance.mjs 自动合规门禁（npm run compliance，CI）：历史标识/禁用关键词/远程素材/@font-face/未登记素材/examples 自包含/依赖许可/合规文档
scripts/export-examples.ts  用当前 Studio 合成器与最新运行时重导出全部 examples/*.html（npm run examples）
scripts/build-pages.mjs     构建 dist-pages/ 在线 Demo（Studio + 按需 runtimes）
scripts/native-prepare.mjs  Capacitor 壳打包脚本（0.8.0）：app dist/单文件 HTML → www + 注入 bridge + 写 Capacitor 配置 + 同步 Android 屏幕方向与原创品牌图标（0.12.1）
scripts/generate-native-icons.ps1  0.12.1 原创四格 Android 图标/启动图/自适应矢量生成脚本（npm run native:icons）
platforms/capacitor         Capacitor 8.7.1 原生发布壳（独立工程，不加入 workspaces；bridge/native-bridge.js + 原创 SVG 母版与 resources/android 覆盖层 + README；android/ios/www 不提交）
examples/                   生成器导出的示例成品（单文件 HTML，双击即玩，共 91 个）
docs/                       总体计划与核心原则、游戏基座完善计划、屏幕适配契约（唯一正式适配标准）、音频与手感契约（唯一正式音频/无障碍标准）、架构与核心边界、AI 交接文档、品类总表、生成器指南、平台适配与原生发布指南（docs/12）、小游戏可行性报告（docs/13）、阶段 F 批次一与云能力指南（docs/14）、隐私政策模板（docs/15）、阶段 F 批次二与共用框架指南（docs/16）、阶段 F 批次三与体育节奏模板指南（docs/17）、平台适配层接入与底座加固指南（docs/18）、版权与知识产权合规审查报告（docs/19）、内容合规与素材准入规范（docs/20）、阶段 F 批次四与分支叙事模板指南（docs/21）、阶段 F 批次五与棋盘寻路模板指南（docs/22）、阶段 F 批次六与网格桌游模板指南（docs/23）、阶段 F 批次七与下落消除叠塔模板指南（docs/24）、阶段 F 批次八与体育精准弹射模板指南（docs/25）、阶段 F 批次九与时机节奏模板指南（docs/26）、阶段 F 批次十与数字填色涂抹修复捏泡泡收纳整理模板指南（docs/27）、阶段 F 批次十一与喷气飞行重力翻转纸飞机滑翔平衡塔模板指南（docs/28）、阶段 F 批次十二至十六模板指南（docs/29–docs/33）、全量清单与数据、截图
.github/workflows/ci.yml    CI：typecheck · test · compliance 合规门禁 · build · budget 预算门禁 · adapt:smoke（91 模板 + Studio 多维度审计）· catalog 无漂移校验
.github/workflows/deploy-pages.yml  GitHub Pages 自动部署（npm run build:pages → dist-pages）
LICENSE / THIRD_PARTY_NOTICES.md / CONTRIBUTING.md   开源许可（MIT）、第三方组件与参考声明、贡献指南
```

## 文档

- [**新 AI 交接手册（0.26.0）**：先读这一篇——当前状态、硬约束、仓库地图、命令与基线、下一阶段开工步骤、避雷与用户协作约定](docs/11-新AI交接手册.md)
- [**项目总结报告（截至 0.26.0）**：完整交付总览、原始要求落地对应、架构决定、版本演进、适配/音频/合规证据、产能路线与自动化覆盖边界](docs/10-项目总结报告.md)
- [总体计划（v3 · 屏幕体验第一优先）：屏幕适配五条硬规则与当前基线、白标路径、品类内核选型、全品类覆盖策略与边界、P0/P1/P2 路线图、开源治理](docs/01-总体计划.md)
- [**屏幕适配契约（v1 · 0.4.0；0.5.0 增补）**：唯一正式适配标准——23 视口档位、10 项全屏壳层契约、四层响应式与核心区宽高双约束、`VirtualStage` 三模式/公式/接入约定/审计探针、Studio 适配、触控与缩放、无头 Chromium 自动化门禁与覆盖边界](docs/08-屏幕适配契约.md)
- [**音频与手感契约（v1 · 0.5.0）**：唯一正式音频/手感/无障碍标准——`@games/audio` 分层与 `AudioDirector` API、`AudioDriver` 接口、默认 38 个 cue 与 `calm`/`pulse` BGM、不炸耳四道约束、切后台生命周期、reduced-motion/`Haptics` 九种语义与降级、Modal 焦点与 `#live-region`、模板接入清单与自动审计口径](docs/09-音频与手感契约.md)
- [游戏基座完善计划（v3）：阶段 A 屏幕适配 2.0（0.4.0）、阶段 B 音频/手感（0.5.0）、阶段 C P1 11 模板（0.6.0/0.6.1）、阶段 D 生成器 2.0 / create-game（0.7.0）、阶段 E 平台适配壳（0.8.0）、阶段 F 批次一至十六（0.9.0 → 0.26.0，91 模板）已完成 → 后续为阶段 F 剩余 P2 批次与原生构建；含每阶段交付、验收门槛、1.0 标准、风险与执行顺序](docs/07-游戏基座完善计划.md)
- [阶段 F 批次一与云能力指南（0.9.0）：`@games/physics`、4 个新内核/模板、`@games/cloud` API 与离线优先同步契约、验证基线与未完成边界](docs/14-阶段F批次一与云能力指南.md)
- [平台适配层接入与底座加固指南（0.12.0）：`@games/ui` 平台桥 API、全部模板存档/触感/状态栏/生命周期接线、Web 存储驱动修复与验证基线](docs/18-平台适配层接入与底座加固指南.md)
- [**版权与知识产权合规审查报告（0.12.1）**：评估基准、角色识别、名称/图片/依赖许可风险清单与整改、法律依据核验、上线决策与残余风险](docs/19-版权与知识产权合规审查报告.md)
- [**内容合规与素材准入规范（0.12.1）**：名称三查、素材来源台账、开源许可门禁、Capacitor 原创图标流程、AI 与 Studio 用户导出提示、发版合规清单](docs/20-内容合规与素材准入规范.md)
- [**阶段 F 批次四与分支叙事模板指南（0.13.0）**：`@games/narrative` 数据图 API、4 个原创内核与模板（分支故事 / 聊天谜案 / 找不同 / 云朵咖啡）、Studio 43 卡登记、时钟与首屏修复、验证基线与如实边界](docs/21-阶段F批次四与分支叙事模板指南.md)
- [**阶段 F 批次五与棋盘寻路模板指南（0.15.0）**：`@games/board` API、黑白棋 / 海战棋 / 迷宫穿行 / 孔明棋 4 个内核与模板、Studio 47 卡登记、海战棋结算修复、验证基线与如实边界](docs/22-阶段F批次五与棋盘寻路模板指南.md)
- [**阶段 F 批次六与网格桌游模板指南（0.16.0）**：`@games/grid-ui` 交互层与 4 模板回迁、一笔画 / 激光反射 / 方格跳棋 / 快艇骰子 4 个内核与模板、Studio 51 卡登记、棋盘布局与超矮横屏修复、合规命名与验证基线](docs/23-阶段F批次六与网格桌游模板指南.md)
- [**阶段 F 批次七与下落消除叠塔模板指南（0.17.0）**：方块消行 / 箭头消消 / 同色点消 / 堆叠大师 4 个内核与模板、`grid-tetris` 改名 `grid-fall` 的商标合规调整、Studio 55 卡登记、验证基线与如实边界](docs/24-阶段F批次七与方块箭头点消叠塔模板指南.md)
- [**阶段 F 批次八与台球迷你高尔夫点球飞镖模板指南（0.18.0）**：`@games/aim` 共用瞄准/拖拽/轨迹交互层、台球 / 迷你高尔夫 / 点球射门 / 飞镖挑战 4 个内核与模板、Studio 59 卡登记、版权与命名合规口径、验证基线与如实边界](docs/25-阶段F批次八与台球迷你高尔夫点球飞镖模板指南.md)
- [**阶段 F 批次九与翻转瓶打水漂垂钓节拍琴键模板指南（0.19.0）**：`@games/timing` 共用时机判定/节奏交互层、翻转瓶 / 打水漂 / 静水垂钓 / 节拍琴键 4 个内核与模板、Studio 63 卡登记、版权与命名合规口径（通用英文名与原创五声曲目）、验证基线与如实边界](docs/26-阶段F批次九与翻转瓶打水漂垂钓节拍琴键模板指南.md)
- [**阶段 F 批次十与数字填色涂抹修复捏泡泡收纳整理模板指南（0.20.0）**：`@games/brush` 共用画布笔触/遮罩/区域填充层、数字填色 / 涂抹修复 / 捏泡泡 / 收纳整理 4 个内核与模板、Studio 67 卡登记、版权与命名合规口径（通用英文名与原创像素图/场景/材质）、验证基线与如实边界](docs/27-阶段F批次十与数字填色涂抹修复捏泡泡收纳整理模板指南.md)
- [**阶段 F 批次十三与宝石方阵三合一消除连线方块合成订单模板指南（0.23.0）**：`@games/match` 共用匹配/合并/下落层、宝石方阵 / 三合一消除 / 连线方块 / 合成订单 4 个内核与模板、Studio 79 卡登记、版权与命名合规口径（通用英文名与原创 Canvas/DOM 视觉）、验证基线与如实边界](docs/30-阶段F批次十三与宝石方阵三合一消除连线方块合成订单模板指南.md)
- [**阶段 F 批次十二与下厨时刻修补小屋花束工坊衣橱搭配模板指南（0.22.0）**：`@games/interact` 共用互动手势/命中/标签匹配/连击层、下厨时刻 / 修补小屋 / 花束工坊 / 衣橱搭配 4 个内核与模板、Studio 75 卡登记、版权与命名合规口径（通用英文名与原创程序化 SVG）、验证基线与如实边界](docs/29-阶段F批次十二与下厨时刻修补小屋花束工坊衣橱搭配模板指南.md)
- [**阶段 F 批次十一与喷气飞行重力翻转纸飞机滑翔平衡塔模板指南（0.21.0）**：`@games/motion` 共用实时运动/摆动/风场层、喷气飞行 / 重力翻转 / 纸飞机滑翔 / 平衡塔 4 个内核与模板、`ready` 待发态、Studio 71 卡登记、版权与命名合规口径（通用英文名与原创 Canvas 视觉）、验证基线与如实边界](docs/28-阶段F批次十一与喷气飞行重力翻转纸飞机滑翔平衡塔模板指南.md)
- [**阶段 F 批次十四与六边形拼盘七巧板拼图划线消除数字搭桥模板指南（0.24.0）**：`@games/space` 共用 2D 几何/网格坐标层、六边形拼盘 / 七巧板拼图 / 划线消除 / 数字搭桥 4 个内核与模板、Studio 83 卡登记、版权与命名合规口径、验证基线与如实边界](docs/31-阶段F批次十四与六边形拼盘七巧板拼图划线消除数字搭桥模板指南.md)
- [**阶段 F 批次十五与速算闯关24点知识卡片打字练习模板指南（0.25.0）**：`@games/drill` 共用速练原语层、速算闯关 / 24 点 / 知识卡片 / 打字练习 4 个内核与模板、Studio 87 卡登记、版权与命名合规口径、验证基线与如实边界](docs/32-阶段F批次十五与速算闯关24点知识卡片打字练习模板指南.md)
- [**阶段 F 批次十六与成语接龙找词拼图填字游戏汉字找茬模板指南（0.26.0）**：`@games/lexicon` 共用文字/网格原语层、成语接龙 / 找词拼图 / 填字游戏 / 汉字找茬 4 个内核与模板、Studio 91 卡登记、版权与命名合规口径、验证基线与如实边界](docs/33-阶段F批次十六与成语接龙找词拼图填字游戏汉字找茬模板指南.md)
- [第三方组件与素材声明：运行时依赖、Capacitor、2048 MIT 参考声明、宽松许可核查与 MIT 全文](THIRD_PARTY_NOTICES.md)
- [隐私政策模板（云同步可选功能，占位文本）](docs/15-隐私政策模板.md)
- [全量可做游戏清单与产量质量评估：16 大类 173 个玩法模板明细（玩法/形式/内核/可调参数/质量上限/工作量/优先级/题材包），总量分期估算、S/A/B/C 质量分级、能力补齐清单与分波路线；数据源 `docs/data/games-catalog.mjs`，Excel 版 `docs/data/games-catalog.csv`，`npm run catalog` 刷新](docs/06-全量可做游戏清单与产量质量评估.md)
- [游戏品类与适配总表：12 大类 119 行细分玩法 × 形式 × 内核/模板匹配 × 适配度 × 优先级，含形式矩阵与首发 12 模板](docs/04-游戏品类与适配总表.md)
- [游戏生成器（Studio）使用与扩展指南：四步配置、原理、单文件导出、加新模板的 6 步、验证记录](docs/05-游戏生成器使用与扩展指南.md)
- [架构与核心边界：白标层、内核契约、目录依赖、代码放哪、新增游戏步骤](docs/02-架构与核心边界.md)
- [AI 交接文档：当前状态、设计决定、环境坑、下一步清单](docs/03-AI交接文档.md)