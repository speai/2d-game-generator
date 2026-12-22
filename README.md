<div align="center">

# 2D Game Generator

**2D Game Generator（2D 游戏生成器）** —— 开源、可白标的移动端 2D 游戏底座：平台底座 + 99 个玩法模板 + 6 套皮肤 + 网页游戏生成器

[![在线体验](https://img.shields.io/badge/在线体验-2dgame.specul.com-d9643a?style=for-the-badge)](https://2dgame.specul.com/)
[![在线试玩](https://img.shields.io/badge/在线试玩-99%20个模板-2ea44f?style=for-the-badge)](https://2dgame.specul.com/play/)

![License](https://img.shields.io/badge/license-MIT-blue) ![Version](https://img.shields.io/badge/version-0.28.0-orange) ![Templates](https://img.shields.io/badge/templates-99-2ea44f) ![Tests](https://img.shields.io/badge/tests-1460%20passing-brightgreen) ![Node](https://img.shields.io/badge/node-%E2%89%A5%2020.19-339933)

![游戏生成器：99 个模板在线 + 六套皮肤 + 实时预览](docs/screenshots/studio-04-templates-99.png)

**[🌐 在线生成器](https://2dgame.specul.com/) · [🎮 在线试玩](https://2dgame.specul.com/play/) · [📖 模板速览](docs/34-模板玩法速览.md) · [📋 全量清单](docs/06-全量可做游戏清单与产量质量评估.md) · [🤖 AI 交接手册](docs/11-新AI交接手册.md)**

</div>

---

## 30 秒了解

一套**可开源、可白标**的移动端 2D 游戏底座：**平台底座（`packages/*`）100% 共用，玩法按品类做成内核与模板，生成器（`apps/studio`）把模板变成用户点选即得的成品游戏**。同模板只改名字 / 规则 / 皮肤就能上线；换玩法只写一个新内核，底座照用。

- **99 个已交付模板**：从数字合并、数独、扫雷、三消到台球、塔防、肉鸽牌组、农场、分支故事、七巧板、24 点、成语接龙、宾果、分类大师、电子宠物、同屏对战答题、大鱼吃小鱼、数字门跑酷、开蛋收集、儿童数学……覆盖 16 大类全量清单 173 个玩法模板中的 99 个（余下 P2 51 个 / P3 23 个规划中）。
- **3 种形态，一份源码**：网页游戏生成器（在线选选选就出成品）· 单文件 HTML 导出（零依赖、可离线双击打开）· PWA 安装套件 / 独立 app / Capacitor 原生壳。
- **纯原创、零素材**：界面全部原创 DOM/CSS + 几何 SVG 或原创 Canvas 2D 程序化绘制；零位图、零字体文件、零音频文件、零远程请求。
- **屏幕适配与全屏体验第一优先**：23 档代表视口 × 99 模板 + Studio，自动审计 **4268 次运行 0 flagged**；音频、生命周期、无障碍、弹窗焦点统一接入共享壳。
- **合规内建**：`npm run compliance` 自动门禁（名称 / 素材 / 依赖许可 / 自包含示例），任何新模板、新素材、新依赖先过准入。

| 目录 / 产物 | 说明 |
| --- | --- |
| `packages/` **123** | 24 个共用/平台包 + 99 个 `kernel-*` 玩法内核（零 DOM、零第三方依赖，纯状态机可回放） |
| `apps/` **100** | 99 个模板 app（独立版 + 运行时入口）+ `studio` 网页游戏生成器 |
| `examples/` **99** | 99 份 Studio 导出的单文件成品（双击即玩、零外部请求） |
| `docs/` **36 篇** | 契约、交接、各批指南、合规审查、模板速览与全量清单（见 [文档地图](#文档地图)） |
| `docs/screenshots/` | 129 张实机截图（导出成品实玩 + 生成器），全部收录进下方[实机截图画廊](#实机截图画廊129-张全收录) |
| `platforms/capacitor/` | Capacitor 8.7.1 原生发布壳（Android 工程已 `cap add/sync`，APK 因本机缺 JDK/SDK 未编译） |

## 在线体验

| 入口 | 地址 | 说明 |
| --- | --- | --- |
| 🧩 **游戏生成器 Studio 2.0** | <https://2dgame.specul.com/> | 选模板 → 调规则 → 挑皮肤（6 套 / 自定义主色 / 本地图标）→ 起名 → 实时预览 → 导出单文件 HTML / 配置 JSON / PWA 安装套件 / 分享链接与二维码 |
| 🎮 **在线试玩（99 个模板）** | <https://2dgame.specul.com/play/> | 99 个模板点开即玩（带实机截图、关键词搜索、分类筛选），可下载单文件离线运行 |
| 💻 **源码仓库** | <https://github.com/speai/2d-game-generator> | 本仓库；`main` 推送后由 GitHub Actions 自动重建并发布到上面的域名 |

> 两个在线地址由 **GitHub Pages** 托管、绑定自定义域名 `2dgame.specul.com`（`*.specul.com` 泛解析已指向 GitHub Pages，无需额外 DNS 配置）。Pages 构建命令 `npm run build:pages` 产出 `dist-pages/`：根路径是 Studio，`/play/` 是试玩画廊。

## 99 个模板一览

6 个分类（与生成器的分类筛选一致）。**“▶ 在线玩”立即开玩**；每个模板的内核、渲染方式、可调规则、独立版端口、导出体积与逐条玩法见 **[docs/34 模板玩法速览](docs/34-模板玩法速览.md)**，按批次截图见 [docs/34 §4](docs/34-模板玩法速览.md#4-截图一览按交付批次0260-倒序)。

### 数字合并（3）

| 模板 | 玩法 | 试玩 |
| --- | --- | --- |
| **数字合并** | 滑动合并相同数字，一路合到目标值。三秒上手，停不下来。 | [▶ 在线玩](https://2dgame.specul.com/play/2048-midnight-4096.html) |
| **数字连并** | 数字合并的进阶玩法：3×3 到 5×5 棋盘，目标最高 8192，还能开启八向斜滑。 | [▶ 在线玩](https://2dgame.specul.com/play/2248-cream-4096.html) |
| **合成订单** | 点选数字块，再点相邻的相同数字合并翻倍；合成出当前订单数字（或更大）即自动交付并消耗方块。3 到 5 份订单依次升级，每份订单都有独立倒计时。 | [▶ 在线玩](https://2dgame.specul.com/play/merge-orders-ember-5-orders.html) |

### 街机反应（25）

| 模板 | 玩法 | 试玩 |
| --- | --- | --- |
| **打地鼠** | 地鼠随机冒头，点中得分；金色地鼠三倍分，炸弹会扣分还断连击。 | [▶ 在线玩](https://2dgame.specul.com/play/whack-sakura-15s.html) |
| **贪吃蛇** | 滑动、方向键或屏幕方向键操控，越吃越长；三档节奏，可开穿墙模式。 | [▶ 在线玩](https://2dgame.specul.com/play/snake-ember-20x20.html) |
| **穿越缝隙** | 点一下起飞，穿过一道道管道缝隙；物理固定 10ms 切片，任何刷新率手感一致。 | [▶ 在线玩](https://2dgame.specul.com/play/dodge-cream-easy.html) |
| **打砖块** | 经典打砖块：经典 / 菱形 / 堡垒三种砖阵、三档球速，挡板接球击碎整面砖墙，带加宽与多重球道具。 | [▶ 在线玩](https://2dgame.specul.com/play/breakout-midnight-diamond.html) |
| **飞机射击** | 竖版飞机射击：侦察机 / 蛇形机 / 炮艇三类敌机，自动开火并拾取火力升级与护盾道具，支持触控拖动与键盘。 | [▶ 在线玩](https://2dgame.specul.com/play/shooter-midnight-easy-sparse.html) |
| **彩球连消** | 六边形网格彩球连消：拖动瞄准、点击发射，同色三连消除并震落悬空泡泡，天花板定期下压，可选瞄准辅助线。 | [▶ 在线玩](https://2dgame.specul.com/play/bubble-cream-4colors-9push.html) |
| **2D 跑酷** | 2D 横版跑酷：自动向前奔跑，轻点起跳、空中再点二段跳，下滑滑铲穿过飞鸟，收集金币，速度随时间逐步加快。 | [▶ 在线玩](https://2dgame.specul.com/play/runner-ember-hard-sparse-1jump.html) |
| **弹弓抛射** | 拉伸弹弓预测抛物线，击碎木箱与石台，三档布局与有限弹药。 | [▶ 在线玩](https://2dgame.specul.com/play/physics-slingshot-noir-fort-3ammo.html) |
| **切水果** | 滑动切开抛起的水果，躲避炸弹并打出连击，三档节奏、炸弹密度与每日挑战。 | [▶ 在线玩](https://2dgame.specul.com/play/arcade-slice-midnight-fast-many.html) |
| **屋檐连跳** | 按住蓄力、松开起跳，在随机平台间连续跳跃，落点越准连击越高。 | [▶ 在线玩](https://2dgame.specul.com/play/arcade-jump-cream-hard-penguin.html) |
| **乒乓球对打** | 拖动球拍与电脑对手来回对拉，先拿下目标分数的一方获胜。 | [▶ 在线玩](https://2dgame.specul.com/play/arcade-pong-mint-hard-11.html) |
| **投篮** | 拖拽蓄力把球投向篮筐，挑战定时得分或连续命中的手感。 | [▶ 在线玩](https://2dgame.specul.com/play/physics-hoop-cream-far-streak.html) |
| **堆叠大师** | 方块左右滑动，看准时机落下：越靠中心保留越宽，正中靶心还能保持原宽连续加分。 | [▶ 在线玩](https://2dgame.specul.com/play/arcade-stack-ember-easy-prism.html) |
| **台球** | 拖拽白球蓄力送杆，借库边反弹把 6 或 10 颗目标球全部打进六个袋口，单杆多进还有额外加分。 | [▶ 在线玩](https://2dgame.specul.com/play/physics-pool-midnight-10-ball-off.html) |
| **迷你高尔夫** | 拖拽蓄力推杆，让小球绕过围墙、沙地与水池滚进洞杯，3 / 5 / 7 洞三档球场，杆数越少越好。 | [▶ 在线玩](https://2dgame.specul.com/play/physics-golf-mint-5-hole-off.html) |
| **点球射门** | 从罚球点拖向球门踢出弧线射门，骗过门将把球送进死角，5 球挑战与 60 秒限时两种玩法。 | [▶ 在线玩](https://2dgame.specul.com/play/physics-soccer-ember-hard-series.html) |
| **飞镖挑战** | 点击或拖到靶面落点松手投镖，力度越足落点越稳；靶心、三倍区与双倍区按环计分，3 镖或 5 镖一局。 | [▶ 在线玩](https://2dgame.specul.com/play/physics-darts-sakura-hard-5.html) |
| **打水漂** | 看准摆动指针抛出石子，在石子触水的瞬间再次点按让它继续连跳。三档抛力与两种玩法，越跳越远，连击越高。 | [▶ 在线玩](https://2dgame.specul.com/play/casual-skip-ember-heavy-stones.html) |
| **节拍琴键** | 四轨音符随节拍下落，落到判定线时敲下 A S D F 或方向键，三首原创五声音阶曲目、三档速度，连击越高倍率越高。 | [▶ 在线玩](https://2dgame.specul.com/play/rhythm-piano-sakura-dawn-fast.html) |
| **喷气飞行** | 按住屏幕喷气上升、松开下落，穿过水晶柱缺口并顺路吃金币。三档航速与无尽、冲刺两种模式，越飞越熟。 | [▶ 在线玩](https://2dgame.specul.com/play/arcade-jet-noir-fast-sprint.html) |
| **重力翻转** | 点按翻转重力，让光球在上下通道间切换，穿过与开口方向一致的障碍门。三档速度与经典、护盾两种模式。 | [▶ 在线玩](https://2dgame.specul.com/play/arcade-gravity-midnight-fast-shield.html) |
| **纸飞机滑翔** | 按住控制升力、乘着气流起伏，让纸飞机滑得越远越好，并穿过金环加分。三种机型与微风、阵风两种气流。 | [▶ 在线玩](https://2dgame.specul.com/play/arcade-glider-sakura-kite-breeze.html) |
| **平衡塔** | 看准吊车滑块滑到塔顶正上方时落块，叠得越准连击越高；但重心偏出刻度整座塔就会倒。三档摆速与两种判定。 | [▶ 在线玩](https://2dgame.specul.com/play/arcade-tower-ember-hard-strict.html) |
| **大鱼吃小鱼** | 鼠标、触屏拖动或方向键 / WASD 操控小鱼，吃掉比自己小的鱼不断变大，碰到更大的鱼会失去一颗心；2 秒内连吃倍率最高 ×3。三档难度与 60 / 90 秒两档时长。 | [▶ 在线玩](https://2dgame.specul.com/play/arcade-grow-mint-90-easy.html) |
| **数字门跑酷** | 左右切换车道，穿过写着加减乘除的数字门：+ 与 × 让人群变多，− 与 ÷ 让人群变少，归零就出局。三种难度与 1 人 / 10 人两种起点，跑完 10 道门看看能攒下多少人。 | [▶ 在线玩](https://2dgame.specul.com/play/arcade-gates-sakura-skilled-10.html) |

### 网格益智（30）

| 模板 | 玩法 | 试玩 |
| --- | --- | --- |
| **倒水排序** | 点选两支试管倒水，把五颜六色的液体各归各位；每一关都由求解器验证可解。 | [▶ 在线玩](https://2dgame.specul.com/play/water-mint-4colors.html) |
| **数独** | 每道题由内核随机生成并保证唯一解；三档难度，支持笔记、擦除与计时挑战。 | [▶ 在线玩](https://2dgame.specul.com/play/sudoku-midnight-easy.html) |
| **扫雷** | 首点必安全的经典扫雷：零格自动扩散，长按标旗，从 9×9 一路扫到 16×16。 | [▶ 在线玩](https://2dgame.specul.com/play/mines-noir-easy.html) |
| **记忆翻牌** | 翻两张牌找相同图案：12 / 16 / 20 张牌，水果、动物、太空三套主题。 | [▶ 在线玩](https://2dgame.specul.com/play/memory-sakura-12.html) |
| **推箱入位** | 把所有箱子推到目标点：三档关卡包共 20 关，每一关都经求解器验证可解。 | [▶ 在线玩](https://2dgame.specul.com/play/box-push-ember-classic.html) |
| **接水管** | 旋转每一格的弯管与直管，把左上角的源头一路接通到右下角的终点。 | [▶ 在线玩](https://2dgame.specul.com/play/pipe-mint-5x5-60s.html) |
| **方块拼盘** | 把三块随机形状拖进棋盘，整行整列摆满就消除；连消加倍模式越消越爽。 | [▶ 在线玩](https://2dgame.specul.com/play/block-midnight-8x8-combo.html) |
| **连连看** | 选两个相同图案连起来：路径不超过两个拐点、可绕棋盘外圈，无解自动重排，支持每日挑战。 | [▶ 在线玩](https://2dgame.specul.com/play/link-mint-easy-120s.html) |
| **三消** | 经典宝石三消：点选相邻两颗宝石交换，三颗同色连线消除并触发连锁加成，限步内达到目标分数，死局自动重排。 | [▶ 在线玩](https://2dgame.specul.com/play/match3-sakura-8x8-5colors-30moves.html) |
| **数织** | 根据行列数字提示推理涂格，完成像素图案，三档尺寸与两套图案包。 | [▶ 在线玩](https://2dgame.specul.com/play/grid-nonogram-mint-10x10-space.html) |
| **华容道** | 滑动方块为主块让出出口，三档盘面与宽松/严格步数限制，支持滑动、方向键与撤销。 | [▶ 在线玩](https://2dgame.specul.com/play/grid-slide-ember-4x5-strict.html) |
| **寻找隐藏物** | 在书桌或车库场景中按清单找出隐藏的小物件，误点计入失误并影响评分。 | [▶ 在线玩](https://2dgame.specul.com/play/gadget-hidden-sakura-garage-8.html) |
| **回合地牢** | 在随机生成的地牢中回合制移动，攻击怪物、拾取药水与遗物并找到出口。 | [▶ 在线玩](https://2dgame.specul.com/play/roguelike-grid-midnight-large-many.html) |
| **聊天谜案** | 在聊天对话里问出关键线索，再决定把信任交给谁。两个原创案件，每个 3 个结局。 | [▶ 在线玩](https://2dgame.specul.com/play/story-chat-sakura-radio-hints-off.html) |
| **找不同** | 对比左右两幅原创几何场景，点击找出所有不同之处；提示会扣分，零失误可拿满分。 | [▶ 在线玩](https://2dgame.specul.com/play/gadget-spot-noir-camp-7.html) |
| **迷宫穿行** | 在随机生成的完美迷宫里从左上走到右下，支持三档尺寸与 90 秒限时挑战。 | [▶ 在线玩](https://2dgame.specul.com/play/grid-maze-cream-7x7-blitz.html) |
| **孔明棋** | 33 孔十字棋盘上隔子跳跃，内置求解器的必胜提示带你挑战一子定局。 | [▶ 在线玩](https://2dgame.specul.com/play/grid-peg-ember-top-assist-off.html) |
| **一笔画** | 从左上角起笔，一笔经过棋盘上的全部格子并停在终点。 | [▶ 在线玩](https://2dgame.specul.com/play/grid-path-midnight-5x5-relaxed.html) |
| **激光反射** | 转动镜子改变光束方向，让光线从光源一路折射命中目标。 | [▶ 在线玩](https://2dgame.specul.com/play/grid-laser-cream-hard.html) |
| **方块消行** | 移动、旋转并落下七种方块，把一行填满就能消掉得分，撑得越久掉得越快。 | [▶ 在线玩](https://2dgame.specul.com/play/grid-fall-midnight-8x16-fast.html) |
| **箭头消消** | 点按棋盘上的箭头，让它沿箭头方向滑出棋盘；前方被挡住了就先清别的箭头。 | [▶ 在线玩](https://2dgame.specul.com/play/grid-arrow-mint-5x5-hard.html) |
| **同色点消** | 点按两个以上相连的同色色块整组消掉，上方色块下落、空列左移，朝着目标分一路连消。 | [▶ 在线玩](https://2dgame.specul.com/play/grid-pop-cream-8x8-endless.html) |
| **宝石方阵** | 三颗一组的竖条从顶部落下，左右移动并旋转颜色，让横竖同色三连消除。三档速度、三到五种宝石颜色，连锁消除时倍率翻倍。 | [▶ 在线玩](https://2dgame.specul.com/play/grid-columns-midnight-hard-3.html) |
| **三合一消除** | 点按三个及以上四邻接的同类物品，把它们合成为高一阶的新物品并腾出棋盘空间。五阶物品与 6×6 / 7×7 两种棋盘、两档目标分数，步数用完前达成目标即过关。 | [▶ 在线玩](https://2dgame.specul.com/play/grid-triple-sakura-spacious-1000.html) |
| **连线方块** | 四色方块轮流落下，点按空格落子；横、竖或两条斜线任一方向连成五颗即消除，连续回合消除触发连击倍率。闯关模式满 3 线过关，无尽模式棋盘填满结束。 | [▶ 在线玩](https://2dgame.specul.com/play/grid-lines-mint-endless-8.html) |
| **六边形拼盘** | 在尖顶六边形棋盘上放置多连六边形拼块：每轮三块，选中后点按高亮锚点放入。填满任意一条完整轴向直线即可消除，连续消除叠加倍率，直到没有拼块可放。 | [▶ 在线玩](https://2dgame.specul.com/play/grid-hex-block-ember-full-4.html) |
| **七巧板拼图** | 拖拽、旋转与翻转七块几何板，把七块板全部吸附进剪影轮廓。经典方阵、大三角与斜方板三套原创轮廓，可选是否显示内部分割导引。 | [▶ 在线玩](https://2dgame.specul.com/play/grid-tangram-sakura-triangle-off.html) |
| **划线消除** | 从同色圆点起笔，逐格连线到另一颗同色圆点，每条线都会占满经过的格子。所有同色对连通且棋盘铺满即过关，步数耗尽前完成挑战。 | [▶ 在线玩](https://2dgame.specul.com/play/grid-dots-mint-6x6-5.html) |
| **数字搭桥** | 在数字小岛之间搭桥：每座岛上的数字代表它需要的桥数，点选两座同行或同列对齐的小岛可循环切换 0 / 1 / 2 座桥。全部小岛满足数字且彼此连通即过关。 | [▶ 在线玩](https://2dgame.specul.com/play/grid-loop-midnight-7x7-hard.html) |
| **24 点** | 用四张数字卡和加减乘除、括号组成等于 24 的算式，每张卡恰好用一次。三档难度与 120/180 秒时限，五道保证有解的原创题；卡住可用提示直接解出。 | [▶ 在线玩](https://2dgame.specul.com/play/cards-24-ember-hard-180.html) |

### 棋类对弈（7）

| 模板 | 玩法 | 试玩 |
| --- | --- | --- |
| **五子棋** | 经典五子棋人机对战：三档 AI 从轻松到大师，可选先手后手，支持悔棋。 | [▶ 在线玩](https://2dgame.specul.com/play/gomoku-cream-13-easy.html) |
| **纸牌接龙** | 经典克朗代克纸牌接龙：七列牌阵、四色基础牌堆，发 1 张或发 3 张，自动翻牌、无限撤销与一键收牌。 | [▶ 在线玩](https://2dgame.specul.com/play/solitaire-ember-draw3.html) |
| **黑白棋** | 在 6×6 或 8×8 棋盘上夹击翻面，三档 AI 陪你从入门磨到深算。 | [▶ 在线玩](https://2dgame.specul.com/play/board-reversi-mint-6x6-hard.html) |
| **海战棋** | 在 8×8 双棋盘上排兵布阵、轮流开火，三档 AI 与两种舰队规模等你挑战。 | [▶ 在线玩](https://2dgame.specul.com/play/board-battleship-midnight-hard-light.html) |
| **方格跳棋** | 在 8×8 方格上斜走、跳吃、升王，三档电脑对手陪你下完一盘休闲跳棋。 | [▶ 在线玩](https://2dgame.specul.com/play/board-checkers-mint-hard.html) |
| **快艇骰子** | 五颗骰子、每回合三次机会、十三个计分栏目，冲刺快艇与上区奖励。 | [▶ 在线玩](https://2dgame.specul.com/play/board-dice-noir-assist-off.html) |
| **宾果** | 号码逐一点名，在卡片上点亮被叫到的格子，抢先对手连成横、竖或斜线。经典 5×5、极速 4×4、满线 5×5 三种模式，点错只断连击。 | [▶ 在线玩](https://2dgame.specul.com/play/board-bingo-cream-classic.html) |

### 问答知识（12）

| 模板 | 玩法 | 试玩 |
| --- | --- | --- |
| **猜成语** | 看释义四选一猜成语：60 个常用成语分三档题库，可选首字提示，每局 10 / 15 / 20 题。 | [▶ 在线玩](https://2dgame.specul.com/play/idiom-sakura-15-hint.html) |
| **知识答题** | 四选一知识问答：入门 / 进阶 / 高手三档 60 道自编题库，答完即时给解析，可选连对加成计分与每日一答。 | [▶ 在线玩](https://2dgame.specul.com/play/trivia-cream-classic-15-streak.html) |
| **猜词** | 中英双语猜词：4/5 字长度、6 或 8 次机会，绿黄灰逐字反馈，支持每日同词与打卡日历。 | [▶ 在线玩](https://2dgame.specul.com/play/word-guess-sakura-zh-4-8.html) |
| **速算闯关** | 限时完成十道加减乘除口算题：入门、标准、挑战三档难度控制数字范围，连击越高单题得分越多。支持屏幕数字键盘与实体键盘输入，最佳成绩按难度与时限分别保存。 | [▶ 在线玩](https://2dgame.specul.com/play/quiz-math-mint-hard-90.html) |
| **知识卡片** | 自然科学、语言文字、生活常识三套原创知识卡组，每套 8 张。翻卡记忆模式先回想再核对，按“认识 / 模糊 / 不认识”安排本轮复习并保存熟练度；选择题测验模式即时判分并累计连击。 | [▶ 在线玩](https://2dgame.specul.com/play/quiz-cards-sakura-life-quiz.html) |
| **打字练习** | 每局五句原创练习文本，支持英文 / 中文与单词 / 句子 / 混合三种模式。逐字高亮正确与错误输入，完成后自动进入下一句，按每句长度与击键失误计分，最佳成绩分别保存。 | [▶ 在线玩](https://2dgame.specul.com/play/quiz-typing-midnight-zh-sentences.html) |
| **成语接龙** | 三套自拟常见成语串，每套 10 条首尾相接。看当前成语，从四个候选中选出能接上末字的下一句；8 步，60/90 秒，连击加分。 | [▶ 在线玩](https://2dgame.specul.com/play/quiz-chain-cream-seasons-90.html) |
| **找词拼图** | 三套原创双字词表，在 8×8 或 10×10 字格中按直线连选相邻格拼出词语，正向反向都算数；8 个词全部找齐即过关，卡住可用提示。 | [▶ 在线玩](https://2dgame.specul.com/play/word-search-mint-life-10.html) |
| **填字游戏** | 三套四乘四迷你填字盘，入门四词、挑战六词。按线索选中词条，从候选字库点选汉字填入；填错自动清空可重试，提示可直接揭示当前词条。 | [▶ 在线玩](https://2dgame.specul.com/play/word-cross-ember-scenery-hard.html) |
| **汉字找茬** | 形近字找不同与偏旁组字两种玩法，三套关卡组合、入门/挑战两种规格。每局 8 轮，从字阵或部件中找出唯一正解，连击加分并可排除干扰项。 | [▶ 在线玩](https://2dgame.specul.com/play/quiz-hanzi-noir-mixed-hard.html) |
| **同屏对战答题** | 两位玩家共用一块屏幕轮流作答，从自然、科学或生活常识题库抽题。答对按连击加成计分，答错清空连击，全部答完分高者胜。 | [▶ 在线玩](https://2dgame.specul.com/play/quiz-duo-noir-nature-6.html) |
| **儿童数学** | 为 3–8 岁孩子设计的分龄数学练习：3–4 岁数一数、比多少，5–6 岁 10 以内加减，7–8 岁 20 以内加减、表内乘法和填空。每题都有图示、即时讲解和连对加分，答完 10 题给出成绩单。 | [▶ 在线玩](https://2dgame.specul.com/play/kids-math-ember-7.html) |

### 休闲创意（22）

| 模板 | 玩法 | 试玩 |
| --- | --- | --- |
| **点击放置** | 点击放置增量游戏：面包房 / 花园 / 矿洞三套主题，点击产出 + 四项升级 + 转生星级，离线自动结算。 | [▶ 在线玩](https://2dgame.specul.com/play/idle-noir-mine-brisk.html) |
| **水果罐罐** | 水果罐罐：拖动落点、松手投放水果，两个相同水果碰撞合成下一级，樱桃一路合成到西瓜，水果堆过警戒线即结束。 | [▶ 在线玩](https://2dgame.specul.com/play/fruit-merge-cream-brisk-noguide.html) |
| **塔防** | 沿路径布防建塔，升级箭塔与炮塔，抵挡三波进攻，三档难度与塔种限制。 | [▶ 在线玩](https://2dgame.specul.com/play/tower-defense-mint-hard-basic.html) |
| **肉鸽牌组** | 抽牌、费用、护盾与出牌，击败三层敌人并挑选奖励，开局可选战士或法师。 | [▶ 在线玩](https://2dgame.specul.com/play/cards-roguelike-noir-mage-hard.html) |
| **挖矿放置** | 点击矿脉开采矿石，升级工具提升自动产出，每 8 次下探一层并结算离线收益。 | [▶ 在线玩](https://2dgame.specul.com/play/idle-miner-ember-high-active.html) |
| **农场种植** | 在田块里播种胡萝卜、番茄与南瓜，等待成熟后收获，摊位还会持续带来收益。 | [▶ 在线玩](https://2dgame.specul.com/play/sim-farm-cream-4x4-autumn.html) |
| **节奏记忆** | 记住四个色块依次亮起的音序并完整复现，长度会越来越长。 | [▶ 在线玩](https://2dgame.specul.com/play/rhythm-memory-sakura-glass-brisk.html) |
| **分支故事** | 在雨夜旧书铺与雾夜灯塔之间做出选择，收集洞察、温度与勇气，走向不同的结局。 | [▶ 在线玩](https://2dgame.specul.com/play/story-choices-midnight-lighthouse-guide-off.html) |
| **云朵咖啡** | 按配方接单出餐，外带窗口自动攒金币并升级咖啡机；舒缓或高峰节奏，限时或悠闲经营。 | [▶ 在线玩](https://2dgame.specul.com/play/sim-cafe-ember-rush-endless.html) |
| **翻转瓶** | 看准摆动指针抛起玻璃瓶，让瓶身翻个跟头稳稳立住。经典十翻与无尽三条命两种模式，轻松 / 标准 / 硬核三档手感。 | [▶ 在线玩](https://2dgame.specul.com/play/casual-flip-noir-endless-hard.html) |
| **静水垂钓** | 挑选水域与鱼竿，看准指针抛竿，在浮漂下沉的瞬间提竿，再按住收线、松开泄力，用张力节奏钓起 12 种淡水鱼。 | [▶ 在线玩](https://2dgame.specul.com/play/sim-fishing-midnight-river-bamboo.html) |
| **数字填色** | 选一种颜色，点一下写着相同数字的连通格子，整块一起填满。小花、小猫、帆船三张原创像素图和两套五色色板，填对得分，填错扣分。 | [▶ 在线玩](https://2dgame.specul.com/play/grid-color-sakura-cat-warm.html) |
| **涂抹修复** | 按住屏幕来回涂抹，擦开盖在画面上的雾气，擦开八成以上就修复完成。星空小屋、海边灯塔、花园秋千三幅原创程序绘制小景，记录最快用时。 | [▶ 在线玩](https://2dgame.specul.com/play/gadget-scratch-midnight-coast.html) |
| **捏泡泡** | 把一整张泡泡格逐一按破：两次点按间隔不超过 0.9 秒就能保持连击，每五连击再加半倍得分，最高三倍。气泡膜、云朵泡、泡沫粒三种材质，大小两张。 | [▶ 在线玩](https://2dgame.specul.com/play/gadget-fidget-noir-cloud-large.html) |
| **收纳整理** | 书桌、厨房、衣柜三个场景：先点一件物品，再点它该去的收纳格。放对 +100 分并累积连击，放错 -20 分又 -3 秒，限时内把台面收干净。 | [▶ 在线玩](https://2dgame.specul.com/play/sim-organize-mint-kitchen-challenge.html) |
| **下厨时刻** | 看菜谱依次点选食材，全部备齐后按住翻炒出锅。家常小炒、清淡素菜、暖心甜点三套原创菜谱，三档限时，上错食材会扣分扣时。 | [▶ 在线玩](https://2dgame.specul.com/play/sim-cook-ember-sweet-hard.html) |
| **修补小屋** | 先选抹布、螺丝刀或扳手，再按住对应的修补点位直到进度满格。厨房水槽、书房窗台、阳台花架三处原创场景，九个点位，用错工具会扣分扣时。 | [▶ 在线玩](https://2dgame.specul.com/play/sim-fix-mint-window-hard.html) |
| **花束工坊** | 看清每束花的三枝搭配顺序，从六种原创花材里依次点选下一枝。春日花语、盛夏花园、秋日私语三套花系，整束零失误完成还有连击加分。 | [▶ 在线玩](https://2dgame.specul.com/play/sim-flower-sakura-autumn-hard.html) |
| **衣橱搭配** | 看清场合的两个风格标签，为上装、下装和鞋履各挑一件完全匹配的单品，再确认整套搭配。都市、校园、假日三组原创衣橱，三档限时。 | [▶ 在线玩](https://2dgame.specul.com/play/sim-dressup-midnight-holiday-hard.html) |
| **分类大师** | 限时把一件件物品按当前规则投进正确的分类箱：按颜色、按形状或按点数。可点击也可拖拽，答对连击越多单题分越高，放错不扣分只断连击。 | [▶ 在线玩](https://2dgame.specul.com/play/grid-sort-mint-color-calm.html) |
| **电子宠物** | 领养一只小猫、小狗或小兔，喂食、玩耍、清洁、哄睡，四项状态随时间缓慢变化。每次照料积累成长值并升级，从幼崽一路养成「贴心伙伴」。 | [▶ 在线玩](https://2dgame.specul.com/play/idle-pet-sakura-cat-cozy.html) |
| **开蛋收集** | 轻敲暖蛋攒满温暖就会破壳，随机孵化出普通、稀有或史诗品质的小动物并进入图鉴；每只新生物每秒自动产出金币，用来升级孵化器敲得更快、产得更多。三种蛋池、两档蛋质，进度自动保存并结算离线收益（上限 8 小时）。 | [▶ 在线玩](https://2dgame.specul.com/play/idle-hatch-midnight-star-rare.html) |


### 皮肤（6 套，三浅三深）

`奶油 cream` · `暗夜 noir` · `薄荷 mint` · `樱花 sakura` · `午夜 midnight` · `余烬 ember`。生成器里选一套作为默认皮肤；玩家进游戏后点右上角月亮按钮可在 6 套间循环切换并被记住（存在 `-prefs` 槽）。Studio 2.0 还支持自定义品牌主色（自动派生 CSS 变量 + WCAG 对比提示）与本地图标上传（仅本地，不上传服务器）。

### 网页游戏生成器（Studio 2.0）

- 纯静态 Vite 单页应用，不连后端：左侧 4 步配置，右侧手机样机里是真实运行时的实时预览，导出一个**单文件 HTML**（运行时 JS+CSS、品牌配置、SVG 图标全部内联，零外部请求）。
- 搜索（空格分词）+ 7 个分类标签；配置自动写入 URL `#c=…`，刷新 / 收藏 / 分享都能原样恢复；「复制分享链接」+ 本机 Canvas 二维码。
- 下载 `<id>.config.json` 配置底稿（schema 2，可导出 / 恢复），或下载 **PWA 安装套件** `<id>-pwa.zip`：`index.html` + `manifest.webmanifest` + `sw.js` + 192/512 图标 + 部署说明；含安装引导、断网横幅与离线回退页。
- 导出与 PWA 套件前必须勾选合规确认（自定义名称、图标、文案由用户负责）；分享链接保持可用。
- 详细说明、原理与「如何加新模板」：见 [docs/05 生成器使用与扩展指南](docs/05-游戏生成器使用与扩展指南.md)。

## 实机截图画廊（129 张全收录）

> 以下全部图片都是仓库内 `docs/screenshots/` 的真实截图，按「网页游戏生成器 Studio → 导出成品（点击图片即可在线试玩）→ 平台与独立版」排列，方便直接在 GitHub 上浏览整套模板的视觉效果。全部 129 张均已收录，由 `npm run readme-gallery` 自动生成与校验。

<!-- AUTO:gallery:start -->

> 本画廊由 `npm run readme-gallery` 扫描 `docs/screenshots/` 自动生成（当前 **129 张**，一张不落）；新增模板或截图后重跑即可同步。每张导出成品截图都可以点击进入对应的在线试玩。

### 生成器 Studio（25 张）

<p align="center"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-99.png" width="100%" alt="2D Game Generator Studio：99 个模板在线" /></a><br/><sub><b>当前首屏 · 99 个模板在线</b>（<a href="https://2dgame.specul.com/">2dgame.specul.com</a>，点图打开）</sub></p>

<table>
  <tr>
    <td align="center" width="33%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-01-overview-2048.png" width="100%" alt="Studio 首屏：选模板 → 调规则 → 实时预览（数字合并）" loading="lazy" /></a><br/><sub><b>Studio 首屏：选模板 → 调规则 → 实时预览（数字合并）</b><br/><code>studio-01-overview-2048.png</code></sub></td>
    <td align="center" width="33%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-02-whack-sakura.png" width="100%" alt="打地鼠 · 樱花皮肤实时预览" loading="lazy" /></a><br/><sub><b>打地鼠 · 樱花皮肤实时预览</b><br/><code>studio-02-whack-sakura.png</code></sub></td>
    <td align="center" width="33%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-03-2048-midnight.png" width="100%" alt="数字合并 · 午夜皮肤实时预览" loading="lazy" /></a><br/><sub><b>数字合并 · 午夜皮肤实时预览</b><br/><code>studio-03-2048-midnight.png</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="33%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-05-mobile-390.png" width="100%" alt="390 宽手机视口下的 Studio" loading="lazy" /></a><br/><sub><b>390 宽手机视口下的 Studio</b><br/><code>studio-05-mobile-390.png</code></sub></td>
    <td align="center" width="33%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-06-share-restored.png" width="100%" alt="打开分享链接后原样恢复配置" loading="lazy" /></a><br/><sub><b>打开分享链接后原样恢复配置</b><br/><code>studio-06-share-restored.png</code></sub></td>
    <td></td>
  </tr>
</table>

**模板数量演进（19 张历史快照）**

<table>
  <tr>
    <td align="center" width="20%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-14.png" width="100%" alt="Studio 14 个模板在线" loading="lazy" /></a><br/><sub><b>14 个模板</b><br/><sub>studio-04-templates-14.png</sub></sub></td>
    <td align="center" width="20%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-25.png" width="100%" alt="Studio 25 个模板在线" loading="lazy" /></a><br/><sub><b>25 个模板</b><br/><sub>studio-04-templates-25.png</sub></sub></td>
    <td align="center" width="20%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-29.png" width="100%" alt="Studio 29 个模板在线" loading="lazy" /></a><br/><sub><b>29 个模板</b><br/><sub>studio-04-templates-29.png</sub></sub></td>
    <td align="center" width="20%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-35.png" width="100%" alt="Studio 35 个模板在线" loading="lazy" /></a><br/><sub><b>35 个模板</b><br/><sub>studio-04-templates-35.png</sub></sub></td>
    <td align="center" width="20%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-39.png" width="100%" alt="Studio 39 个模板在线" loading="lazy" /></a><br/><sub><b>39 个模板</b><br/><sub>studio-04-templates-39.png</sub></sub></td>
  </tr>
  <tr>
    <td align="center" width="20%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-43.png" width="100%" alt="Studio 43 个模板在线" loading="lazy" /></a><br/><sub><b>43 个模板</b><br/><sub>studio-04-templates-43.png</sub></sub></td>
    <td align="center" width="20%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-47.png" width="100%" alt="Studio 47 个模板在线" loading="lazy" /></a><br/><sub><b>47 个模板</b><br/><sub>studio-04-templates-47.png</sub></sub></td>
    <td align="center" width="20%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-51.png" width="100%" alt="Studio 51 个模板在线" loading="lazy" /></a><br/><sub><b>51 个模板</b><br/><sub>studio-04-templates-51.png</sub></sub></td>
    <td align="center" width="20%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-55.png" width="100%" alt="Studio 55 个模板在线" loading="lazy" /></a><br/><sub><b>55 个模板</b><br/><sub>studio-04-templates-55.png</sub></sub></td>
    <td align="center" width="20%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-59.png" width="100%" alt="Studio 59 个模板在线" loading="lazy" /></a><br/><sub><b>59 个模板</b><br/><sub>studio-04-templates-59.png</sub></sub></td>
  </tr>
  <tr>
    <td align="center" width="20%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-63.png" width="100%" alt="Studio 63 个模板在线" loading="lazy" /></a><br/><sub><b>63 个模板</b><br/><sub>studio-04-templates-63.png</sub></sub></td>
    <td align="center" width="20%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-67.png" width="100%" alt="Studio 67 个模板在线" loading="lazy" /></a><br/><sub><b>67 个模板</b><br/><sub>studio-04-templates-67.png</sub></sub></td>
    <td align="center" width="20%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-71.png" width="100%" alt="Studio 71 个模板在线" loading="lazy" /></a><br/><sub><b>71 个模板</b><br/><sub>studio-04-templates-71.png</sub></sub></td>
    <td align="center" width="20%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-75.png" width="100%" alt="Studio 75 个模板在线" loading="lazy" /></a><br/><sub><b>75 个模板</b><br/><sub>studio-04-templates-75.png</sub></sub></td>
    <td align="center" width="20%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-79.png" width="100%" alt="Studio 79 个模板在线" loading="lazy" /></a><br/><sub><b>79 个模板</b><br/><sub>studio-04-templates-79.png</sub></sub></td>
  </tr>
  <tr>
    <td align="center" width="20%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-83.png" width="100%" alt="Studio 83 个模板在线" loading="lazy" /></a><br/><sub><b>83 个模板</b><br/><sub>studio-04-templates-83.png</sub></sub></td>
    <td align="center" width="20%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-87.png" width="100%" alt="Studio 87 个模板在线" loading="lazy" /></a><br/><sub><b>87 个模板</b><br/><sub>studio-04-templates-87.png</sub></sub></td>
    <td align="center" width="20%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-91.png" width="100%" alt="Studio 91 个模板在线" loading="lazy" /></a><br/><sub><b>91 个模板</b><br/><sub>studio-04-templates-91.png</sub></sub></td>
    <td align="center" width="20%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/studio-04-templates-95.png" width="100%" alt="Studio 95 个模板在线" loading="lazy" /></a><br/><sub><b>95 个模板</b><br/><sub>studio-04-templates-95.png</sub></sub></td>
    <td></td>
  </tr>
</table>

### 导出成品实玩（101 张）

全部为 Studio 导出的单文件 HTML 在 390×844 手机视口下的实机截图，按生成器分类分组；点图即玩。

#### 数字合并（3 张）

<table>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/2048-midnight-4096.html"><img src="docs/screenshots/exported-2048-midnight.png" width="100%" alt="数字合并 导出成品实机截图" loading="lazy" /></a><br/><sub><b>数字合并</b> · 网格内核<br/><code>2048</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/2248-cream-4096.html"><img src="docs/screenshots/exported-2248-cream.png" width="100%" alt="数字连并 导出成品实机截图" loading="lazy" /></a><br/><sub><b>数字连并</b> · 网格内核<br/><code>2248</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/merge-orders-ember-5-orders.html"><img src="docs/screenshots/exported-merge-orders.png" width="100%" alt="合成订单 导出成品实机截图" loading="lazy" /></a><br/><sub><b>合成订单</b> · 订单内核<br/><code>merge-orders</code></sub></td>
    <td></td>
  </tr>
</table>

#### 街机反应（26 张）

<table>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/whack-sakura-15s.html"><img src="docs/screenshots/exported-whack-midnight.png" width="100%" alt="打地鼠 导出成品实机截图" loading="lazy" /></a><br/><sub><b>打地鼠</b>（1/2） · 街机内核<br/><code>whack</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/whack-sakura-15s.html"><img src="docs/screenshots/exported-whack-sakura.png" width="100%" alt="打地鼠 导出成品实机截图" loading="lazy" /></a><br/><sub><b>打地鼠</b>（2/2） · 街机内核<br/><code>whack</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/snake-ember-20x20.html"><img src="docs/screenshots/exported-snake-ember.png" width="100%" alt="贪吃蛇 导出成品实机截图" loading="lazy" /></a><br/><sub><b>贪吃蛇</b> · 街机内核<br/><code>snake</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/dodge-cream-easy.html"><img src="docs/screenshots/exported-dodge-cream.png" width="100%" alt="穿越缝隙 导出成品实机截图" loading="lazy" /></a><br/><sub><b>穿越缝隙</b> · 街机内核<br/><code>dodge</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/breakout-midnight-diamond.html"><img src="docs/screenshots/exported-breakout-midnight.png" width="100%" alt="打砖块 导出成品实机截图" loading="lazy" /></a><br/><sub><b>打砖块</b> · 街机内核<br/><code>breakout</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/shooter-midnight-easy-sparse.html"><img src="docs/screenshots/exported-shooter-midnight.png" width="100%" alt="飞机射击 导出成品实机截图" loading="lazy" /></a><br/><sub><b>飞机射击</b> · 街机内核<br/><code>shooter</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/bubble-cream-4colors-9push.html"><img src="docs/screenshots/exported-bubble-cream.png" width="100%" alt="彩球连消 导出成品实机截图" loading="lazy" /></a><br/><sub><b>彩球连消</b> · 街机内核<br/><code>bubble</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/runner-ember-hard-sparse-1jump.html"><img src="docs/screenshots/exported-runner-ember.png" width="100%" alt="2D 跑酷 导出成品实机截图" loading="lazy" /></a><br/><sub><b>2D 跑酷</b> · 街机内核<br/><code>runner</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/physics-slingshot-noir-fort-3ammo.html"><img src="docs/screenshots/exported-physics-slingshot.png" width="100%" alt="弹弓抛射 导出成品实机截图" loading="lazy" /></a><br/><sub><b>弹弓抛射</b> · 物理内核<br/><code>physics-slingshot</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/arcade-slice-midnight-fast-many.html"><img src="docs/screenshots/exported-arcade-slice.png" width="100%" alt="切水果 导出成品实机截图" loading="lazy" /></a><br/><sub><b>切水果</b> · 物理内核<br/><code>arcade-slice</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/arcade-jump-cream-hard-penguin.html"><img src="docs/screenshots/exported-arcade-jump.png" width="100%" alt="屋檐连跳 导出成品实机截图" loading="lazy" /></a><br/><sub><b>屋檐连跳</b> · 蓄力内核<br/><code>arcade-jump</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/arcade-pong-mint-hard-11.html"><img src="docs/screenshots/exported-arcade-pong.png" width="100%" alt="乒乓球对打 导出成品实机截图" loading="lazy" /></a><br/><sub><b>乒乓球对打</b> · 对拉内核<br/><code>arcade-pong</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/physics-hoop-cream-far-streak.html"><img src="docs/screenshots/exported-physics-hoop.png" width="100%" alt="投篮 导出成品实机截图" loading="lazy" /></a><br/><sub><b>投篮</b> · 抛射内核<br/><code>physics-hoop</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/arcade-stack-ember-easy-prism.html"><img src="docs/screenshots/exported-arcade-stack.png" width="100%" alt="堆叠大师 导出成品实机截图" loading="lazy" /></a><br/><sub><b>堆叠大师</b> · 堆叠内核<br/><code>arcade-stack</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/physics-pool-midnight-10-ball-off.html"><img src="docs/screenshots/exported-physics-pool.png" width="100%" alt="台球 导出成品实机截图" loading="lazy" /></a><br/><sub><b>台球</b> · 台球内核<br/><code>physics-pool</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/physics-golf-mint-5-hole-off.html"><img src="docs/screenshots/exported-physics-golf.png" width="100%" alt="迷你高尔夫 导出成品实机截图" loading="lazy" /></a><br/><sub><b>迷你高尔夫</b> · 球道内核<br/><code>physics-golf</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/physics-soccer-ember-hard-series.html"><img src="docs/screenshots/exported-physics-soccer.png" width="100%" alt="点球射门 导出成品实机截图" loading="lazy" /></a><br/><sub><b>点球射门</b> · 点球内核<br/><code>physics-soccer</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/physics-darts-sakura-hard-5.html"><img src="docs/screenshots/exported-physics-darts.png" width="100%" alt="飞镖挑战 导出成品实机截图" loading="lazy" /></a><br/><sub><b>飞镖挑战</b> · 飞镖内核<br/><code>physics-darts</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/casual-skip-ember-heavy-stones.html"><img src="docs/screenshots/exported-casual-skip.png" width="100%" alt="打水漂 导出成品实机截图" loading="lazy" /></a><br/><sub><b>打水漂</b> · 水漂内核<br/><code>casual-skip</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/rhythm-piano-sakura-dawn-fast.html"><img src="docs/screenshots/exported-rhythm-piano.png" width="100%" alt="节拍琴键 导出成品实机截图" loading="lazy" /></a><br/><sub><b>节拍琴键</b> · 节拍内核<br/><code>rhythm-piano</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/arcade-jet-noir-fast-sprint.html"><img src="docs/screenshots/exported-arcade-jet.png" width="100%" alt="喷气飞行 导出成品实机截图" loading="lazy" /></a><br/><sub><b>喷气飞行</b> · 飞行内核<br/><code>arcade-jet</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/arcade-gravity-midnight-fast-shield.html"><img src="docs/screenshots/exported-arcade-gravity.png" width="100%" alt="重力翻转 导出成品实机截图" loading="lazy" /></a><br/><sub><b>重力翻转</b> · 重力内核<br/><code>arcade-gravity</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/arcade-glider-sakura-kite-breeze.html"><img src="docs/screenshots/exported-arcade-glider.png" width="100%" alt="纸飞机滑翔 导出成品实机截图" loading="lazy" /></a><br/><sub><b>纸飞机滑翔</b> · 滑翔内核<br/><code>arcade-glider</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/arcade-tower-ember-hard-strict.html"><img src="docs/screenshots/exported-arcade-tower.png" width="100%" alt="平衡塔 导出成品实机截图" loading="lazy" /></a><br/><sub><b>平衡塔</b> · 平衡内核<br/><code>arcade-tower</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/arcade-grow-mint-90-easy.html"><img src="docs/screenshots/exported-arcade-grow.png" width="100%" alt="大鱼吃小鱼 导出成品实机截图" loading="lazy" /></a><br/><sub><b>大鱼吃小鱼</b> · 海底竞技<br/><code>arcade-grow</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/arcade-gates-sakura-skilled-10.html"><img src="docs/screenshots/exported-arcade-gates.png" width="100%" alt="数字门跑酷 导出成品实机截图" loading="lazy" /></a><br/><sub><b>数字门跑酷</b> · 双门跑酷<br/><code>arcade-gates</code></sub></td>
    <td></td>
    <td></td>
  </tr>
</table>

#### 网格益智（31 张）

<table>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/water-mint-4colors.html"><img src="docs/screenshots/exported-water-mint.png" width="100%" alt="倒水排序 导出成品实机截图" loading="lazy" /></a><br/><sub><b>倒水排序</b> · 网格内核<br/><code>water</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/sudoku-midnight-easy.html"><img src="docs/screenshots/exported-sudoku-daily.png" width="100%" alt="数独 导出成品实机截图" loading="lazy" /></a><br/><sub><b>数独</b>（1/2） · 网格内核<br/><code>sudoku</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/sudoku-midnight-easy.html"><img src="docs/screenshots/exported-sudoku-midnight.png" width="100%" alt="数独 导出成品实机截图" loading="lazy" /></a><br/><sub><b>数独</b>（2/2） · 网格内核<br/><code>sudoku</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/mines-noir-easy.html"><img src="docs/screenshots/exported-mines-noir.png" width="100%" alt="扫雷 导出成品实机截图" loading="lazy" /></a><br/><sub><b>扫雷</b> · 网格内核<br/><code>mines</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/memory-sakura-12.html"><img src="docs/screenshots/exported-memory-sakura.png" width="100%" alt="记忆翻牌 导出成品实机截图" loading="lazy" /></a><br/><sub><b>记忆翻牌</b> · 网格内核<br/><code>memory</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/box-push-ember-classic.html"><img src="docs/screenshots/exported-box-push-ember.png" width="100%" alt="推箱入位 导出成品实机截图" loading="lazy" /></a><br/><sub><b>推箱入位</b> · 网格内核<br/><code>box-push</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/pipe-mint-5x5-60s.html"><img src="docs/screenshots/exported-pipe-mint.png" width="100%" alt="接水管 导出成品实机截图" loading="lazy" /></a><br/><sub><b>接水管</b> · 网格内核<br/><code>pipe</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/block-midnight-8x8-combo.html"><img src="docs/screenshots/exported-block-midnight.png" width="100%" alt="方块拼盘 导出成品实机截图" loading="lazy" /></a><br/><sub><b>方块拼盘</b> · 网格内核<br/><code>block</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/link-mint-easy-120s.html"><img src="docs/screenshots/exported-link-mint.png" width="100%" alt="连连看 导出成品实机截图" loading="lazy" /></a><br/><sub><b>连连看</b> · 网格内核<br/><code>link</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/match3-sakura-8x8-5colors-30moves.html"><img src="docs/screenshots/exported-match3-sakura.png" width="100%" alt="三消 导出成品实机截图" loading="lazy" /></a><br/><sub><b>三消</b> · 网格内核<br/><code>match3</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/grid-nonogram-mint-10x10-space.html"><img src="docs/screenshots/exported-grid-nonogram.png" width="100%" alt="数织 导出成品实机截图" loading="lazy" /></a><br/><sub><b>数织</b> · 网格内核<br/><code>grid-nonogram</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/grid-slide-ember-4x5-strict.html"><img src="docs/screenshots/exported-grid-slide.png" width="100%" alt="华容道 导出成品实机截图" loading="lazy" /></a><br/><sub><b>华容道</b> · 网格内核<br/><code>grid-slide</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/gadget-hidden-sakura-garage-8.html"><img src="docs/screenshots/exported-gadget-hidden.png" width="100%" alt="寻找隐藏物 导出成品实机截图" loading="lazy" /></a><br/><sub><b>寻找隐藏物</b> · 寻物内核<br/><code>gadget-hidden</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/roguelike-grid-midnight-large-many.html"><img src="docs/screenshots/exported-roguelike-grid.png" width="100%" alt="回合地牢 导出成品实机截图" loading="lazy" /></a><br/><sub><b>回合地牢</b> · 地牢内核<br/><code>roguelike-grid</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/story-chat-sakura-radio-hints-off.html"><img src="docs/screenshots/exported-story-chat.png" width="100%" alt="聊天谜案 导出成品实机截图" loading="lazy" /></a><br/><sub><b>聊天谜案</b> · 对话内核<br/><code>story-chat</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/gadget-spot-noir-camp-7.html"><img src="docs/screenshots/exported-gadget-spot.png" width="100%" alt="找不同 导出成品实机截图" loading="lazy" /></a><br/><sub><b>找不同</b> · 观察内核<br/><code>gadget-spot</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/grid-maze-cream-7x7-blitz.html"><img src="docs/screenshots/exported-grid-maze.png" width="100%" alt="迷宫穿行 导出成品实机截图" loading="lazy" /></a><br/><sub><b>迷宫穿行</b> · 寻路内核<br/><code>grid-maze</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/grid-peg-ember-top-assist-off.html"><img src="docs/screenshots/exported-grid-peg.png" width="100%" alt="孔明棋 导出成品实机截图" loading="lazy" /></a><br/><sub><b>孔明棋</b> · 求解内核<br/><code>grid-peg</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/grid-path-midnight-5x5-relaxed.html"><img src="docs/screenshots/exported-grid-path.png" width="100%" alt="一笔画 导出成品实机截图" loading="lazy" /></a><br/><sub><b>一笔画</b> · 画线内核<br/><code>grid-path</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/grid-laser-cream-hard.html"><img src="docs/screenshots/exported-grid-laser.png" width="100%" alt="激光反射 导出成品实机截图" loading="lazy" /></a><br/><sub><b>激光反射</b> · 光路内核<br/><code>grid-laser</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/grid-fall-midnight-8x16-fast.html"><img src="docs/screenshots/exported-grid-fall.png" width="100%" alt="方块消行 导出成品实机截图" loading="lazy" /></a><br/><sub><b>方块消行</b> · 下落内核<br/><code>grid-fall</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/grid-arrow-mint-5x5-hard.html"><img src="docs/screenshots/exported-grid-arrow.png" width="100%" alt="箭头消消 导出成品实机截图" loading="lazy" /></a><br/><sub><b>箭头消消</b> · 箭头内核<br/><code>grid-arrow</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/grid-pop-cream-8x8-endless.html"><img src="docs/screenshots/exported-grid-pop.png" width="100%" alt="同色点消 导出成品实机截图" loading="lazy" /></a><br/><sub><b>同色点消</b> · 点消内核<br/><code>grid-pop</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/grid-columns-midnight-hard-3.html"><img src="docs/screenshots/exported-grid-columns.png" width="100%" alt="宝石方阵 导出成品实机截图" loading="lazy" /></a><br/><sub><b>宝石方阵</b> · 方阵内核<br/><code>grid-columns</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/grid-triple-sakura-spacious-1000.html"><img src="docs/screenshots/exported-grid-triple.png" width="100%" alt="三合一消除 导出成品实机截图" loading="lazy" /></a><br/><sub><b>三合一消除</b> · 三合内核<br/><code>grid-triple</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/grid-lines-mint-endless-8.html"><img src="docs/screenshots/exported-grid-lines.png" width="100%" alt="连线方块 导出成品实机截图" loading="lazy" /></a><br/><sub><b>连线方块</b> · 连线内核<br/><code>grid-lines</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/grid-hex-block-ember-full-4.html"><img src="docs/screenshots/exported-grid-hex-block.png" width="100%" alt="六边形拼盘 导出成品实机截图" loading="lazy" /></a><br/><sub><b>六边形拼盘</b> · 六角内核<br/><code>grid-hex-block</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/grid-tangram-sakura-triangle-off.html"><img src="docs/screenshots/exported-grid-tangram.png" width="100%" alt="七巧板拼图 导出成品实机截图" loading="lazy" /></a><br/><sub><b>七巧板拼图</b> · 七巧内核<br/><code>grid-tangram</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/grid-dots-mint-6x6-5.html"><img src="docs/screenshots/exported-grid-dots.png" width="100%" alt="划线消除 导出成品实机截图" loading="lazy" /></a><br/><sub><b>划线消除</b> · 划点内核<br/><code>grid-dots</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/grid-loop-midnight-7x7-hard.html"><img src="docs/screenshots/exported-grid-loop.png" width="100%" alt="数字搭桥 导出成品实机截图" loading="lazy" /></a><br/><sub><b>数字搭桥</b> · 搭桥内核<br/><code>grid-loop</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/cards-24-ember-hard-180.html"><img src="docs/screenshots/exported-cards-24.png" width="100%" alt="24 点 导出成品实机截图" loading="lazy" /></a><br/><sub><b>24 点</b> · 算点内核<br/><code>cards-24</code></sub></td>
    <td></td>
  </tr>
</table>

#### 棋类对弈（7 张）

<table>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/gomoku-cream-13-easy.html"><img src="docs/screenshots/exported-gomoku-cream.png" width="100%" alt="五子棋 导出成品实机截图" loading="lazy" /></a><br/><sub><b>五子棋</b> · 棋类内核<br/><code>gomoku</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/solitaire-ember-draw3.html"><img src="docs/screenshots/exported-solitaire-ember.png" width="100%" alt="纸牌接龙 导出成品实机截图" loading="lazy" /></a><br/><sub><b>纸牌接龙</b> · 棋牌内核<br/><code>solitaire</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/board-reversi-mint-6x6-hard.html"><img src="docs/screenshots/exported-board-reversi.png" width="100%" alt="黑白棋 导出成品实机截图" loading="lazy" /></a><br/><sub><b>黑白棋</b> · 棋类内核<br/><code>board-reversi</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/board-battleship-midnight-hard-light.html"><img src="docs/screenshots/exported-board-battleship.png" width="100%" alt="海战棋 导出成品实机截图" loading="lazy" /></a><br/><sub><b>海战棋</b> · 棋类内核<br/><code>board-battleship</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/board-checkers-mint-hard.html"><img src="docs/screenshots/exported-board-checkers.png" width="100%" alt="方格跳棋 导出成品实机截图" loading="lazy" /></a><br/><sub><b>方格跳棋</b> · 棋类内核<br/><code>board-checkers</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/board-dice-noir-assist-off.html"><img src="docs/screenshots/exported-board-dice.png" width="100%" alt="快艇骰子 导出成品实机截图" loading="lazy" /></a><br/><sub><b>快艇骰子</b> · 骰子内核<br/><code>board-dice</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/board-bingo-cream-classic.html"><img src="docs/screenshots/exported-board-bingo.png" width="100%" alt="宾果 导出成品实机截图" loading="lazy" /></a><br/><sub><b>宾果</b> · 连线棋盘<br/><code>board-bingo</code></sub></td>
    <td></td>
  </tr>
</table>

#### 问答知识（12 张）

<table>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/idiom-sakura-15-hint.html"><img src="docs/screenshots/exported-idiom-sakura.png" width="100%" alt="猜成语 导出成品实机截图" loading="lazy" /></a><br/><sub><b>猜成语</b> · 问答内核<br/><code>idiom</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/trivia-cream-classic-15-streak.html"><img src="docs/screenshots/exported-trivia-cream.png" width="100%" alt="知识答题 导出成品实机截图" loading="lazy" /></a><br/><sub><b>知识答题</b> · 问答内核<br/><code>trivia</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/word-guess-sakura-zh-4-8.html"><img src="docs/screenshots/exported-word-guess-sakura.png" width="100%" alt="猜词 导出成品实机截图" loading="lazy" /></a><br/><sub><b>猜词</b> · 问答内核<br/><code>word-guess</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/quiz-math-mint-hard-90.html"><img src="docs/screenshots/exported-quiz-math.png" width="100%" alt="速算闯关 导出成品实机截图" loading="lazy" /></a><br/><sub><b>速算闯关</b> · 速算内核<br/><code>quiz-math</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/quiz-cards-sakura-life-quiz.html"><img src="docs/screenshots/exported-quiz-cards.png" width="100%" alt="知识卡片 导出成品实机截图" loading="lazy" /></a><br/><sub><b>知识卡片</b> · 卡片内核<br/><code>quiz-cards</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/quiz-typing-midnight-zh-sentences.html"><img src="docs/screenshots/exported-quiz-typing.png" width="100%" alt="打字练习 导出成品实机截图" loading="lazy" /></a><br/><sub><b>打字练习</b> · 打字内核<br/><code>quiz-typing</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/quiz-chain-cream-seasons-90.html"><img src="docs/screenshots/exported-quiz-chain.png" width="100%" alt="成语接龙 导出成品实机截图" loading="lazy" /></a><br/><sub><b>成语接龙</b> · 成语内核<br/><code>quiz-chain</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/word-search-mint-life-10.html"><img src="docs/screenshots/exported-word-search.png" width="100%" alt="找词拼图 导出成品实机截图" loading="lazy" /></a><br/><sub><b>找词拼图</b> · 找词内核<br/><code>word-search</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/word-cross-ember-scenery-hard.html"><img src="docs/screenshots/exported-word-cross.png" width="100%" alt="填字游戏 导出成品实机截图" loading="lazy" /></a><br/><sub><b>填字游戏</b> · 填字内核<br/><code>word-cross</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/quiz-hanzi-noir-mixed-hard.html"><img src="docs/screenshots/exported-quiz-hanzi.png" width="100%" alt="汉字找茬 导出成品实机截图" loading="lazy" /></a><br/><sub><b>汉字找茬</b> · 汉字内核<br/><code>quiz-hanzi</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/quiz-duo-noir-nature-6.html"><img src="docs/screenshots/exported-quiz-duo.png" width="100%" alt="同屏对战答题 导出成品实机截图" loading="lazy" /></a><br/><sub><b>同屏对战答题</b> · 双人答题<br/><code>quiz-duo</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/kids-math-ember-7.html"><img src="docs/screenshots/exported-kids-math.png" width="100%" alt="儿童数学 导出成品实机截图" loading="lazy" /></a><br/><sub><b>儿童数学</b> · 分龄练习<br/><code>kids-math</code></sub></td>
  </tr>
</table>

#### 休闲创意（22 张）

<table>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/idle-noir-mine-brisk.html"><img src="docs/screenshots/exported-idle-noir.png" width="100%" alt="点击放置 导出成品实机截图" loading="lazy" /></a><br/><sub><b>点击放置</b> · 休闲内核<br/><code>idle</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/fruit-merge-cream-brisk-noguide.html"><img src="docs/screenshots/exported-fruit-merge-cream.png" width="100%" alt="水果罐罐 导出成品实机截图" loading="lazy" /></a><br/><sub><b>水果罐罐</b> · 物理内核<br/><code>fruit-merge</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/tower-defense-mint-hard-basic.html"><img src="docs/screenshots/exported-tower-defense.png" width="100%" alt="塔防 导出成品实机截图" loading="lazy" /></a><br/><sub><b>塔防</b> · 策略内核<br/><code>tower-defense</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/cards-roguelike-noir-mage-hard.html"><img src="docs/screenshots/exported-cards-roguelike.png" width="100%" alt="肉鸽牌组 导出成品实机截图" loading="lazy" /></a><br/><sub><b>肉鸽牌组</b> · 构筑内核<br/><code>cards-roguelike</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/idle-miner-ember-high-active.html"><img src="docs/screenshots/exported-idle-miner.png" width="100%" alt="挖矿放置 导出成品实机截图" loading="lazy" /></a><br/><sub><b>挖矿放置</b> · 放置内核<br/><code>idle-miner</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/sim-farm-cream-4x4-autumn.html"><img src="docs/screenshots/exported-sim-farm.png" width="100%" alt="农场种植 导出成品实机截图" loading="lazy" /></a><br/><sub><b>农场种植</b> · 经营内核<br/><code>sim-farm</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/rhythm-memory-sakura-glass-brisk.html"><img src="docs/screenshots/exported-rhythm-memory.png" width="100%" alt="节奏记忆 导出成品实机截图" loading="lazy" /></a><br/><sub><b>节奏记忆</b> · 音序内核<br/><code>rhythm-memory</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/story-choices-midnight-lighthouse-guide-off.html"><img src="docs/screenshots/exported-story-choices.png" width="100%" alt="分支故事 导出成品实机截图" loading="lazy" /></a><br/><sub><b>分支故事</b> · 叙事内核<br/><code>story-choices</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/sim-cafe-ember-rush-endless.html"><img src="docs/screenshots/exported-sim-cafe.png" width="100%" alt="云朵咖啡 导出成品实机截图" loading="lazy" /></a><br/><sub><b>云朵咖啡</b> · 经营内核<br/><code>sim-cafe</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/casual-flip-noir-endless-hard.html"><img src="docs/screenshots/exported-casual-flip.png" width="100%" alt="翻转瓶 导出成品实机截图" loading="lazy" /></a><br/><sub><b>翻转瓶</b> · 翻转内核<br/><code>casual-flip</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/sim-fishing-midnight-river-bamboo.html"><img src="docs/screenshots/exported-sim-fishing.png" width="100%" alt="静水垂钓 导出成品实机截图" loading="lazy" /></a><br/><sub><b>静水垂钓</b> · 垂钓内核<br/><code>sim-fishing</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/grid-color-sakura-cat-warm.html"><img src="docs/screenshots/exported-grid-color.png" width="100%" alt="数字填色 导出成品实机截图" loading="lazy" /></a><br/><sub><b>数字填色</b> · 填色内核<br/><code>grid-color</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/gadget-scratch-midnight-coast.html"><img src="docs/screenshots/exported-gadget-scratch.png" width="100%" alt="涂抹修复 导出成品实机截图" loading="lazy" /></a><br/><sub><b>涂抹修复</b> · 涂抹内核<br/><code>gadget-scratch</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/gadget-fidget-noir-cloud-large.html"><img src="docs/screenshots/exported-gadget-fidget.png" width="100%" alt="捏泡泡 导出成品实机截图" loading="lazy" /></a><br/><sub><b>捏泡泡</b> · 按压内核<br/><code>gadget-fidget</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/sim-organize-mint-kitchen-challenge.html"><img src="docs/screenshots/exported-sim-organize.png" width="100%" alt="收纳整理 导出成品实机截图" loading="lazy" /></a><br/><sub><b>收纳整理</b> · 整理内核<br/><code>sim-organize</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/sim-cook-ember-sweet-hard.html"><img src="docs/screenshots/exported-sim-cook.png" width="100%" alt="下厨时刻 导出成品实机截图" loading="lazy" /></a><br/><sub><b>下厨时刻</b> · 下厨内核<br/><code>sim-cook</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/sim-fix-mint-window-hard.html"><img src="docs/screenshots/exported-sim-fix.png" width="100%" alt="修补小屋 导出成品实机截图" loading="lazy" /></a><br/><sub><b>修补小屋</b> · 修补内核<br/><code>sim-fix</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/sim-flower-sakura-autumn-hard.html"><img src="docs/screenshots/exported-sim-flower.png" width="100%" alt="花束工坊 导出成品实机截图" loading="lazy" /></a><br/><sub><b>花束工坊</b> · 花束内核<br/><code>sim-flower</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/sim-dressup-midnight-holiday-hard.html"><img src="docs/screenshots/exported-sim-dressup.png" width="100%" alt="衣橱搭配 导出成品实机截图" loading="lazy" /></a><br/><sub><b>衣橱搭配</b> · 搭配内核<br/><code>sim-dressup</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/grid-sort-mint-color-calm.html"><img src="docs/screenshots/exported-grid-sort.png" width="100%" alt="分类大师 导出成品实机截图" loading="lazy" /></a><br/><sub><b>分类大师</b> · 分类速练<br/><code>grid-sort</code></sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/idle-pet-sakura-cat-cozy.html"><img src="docs/screenshots/exported-idle-pet.png" width="100%" alt="电子宠物 导出成品实机截图" loading="lazy" /></a><br/><sub><b>电子宠物</b> · 养成内核<br/><code>idle-pet</code></sub></td>
    <td align="center" width="25%"><a href="https://2dgame.specul.com/play/idle-hatch-midnight-star-rare.html"><img src="docs/screenshots/exported-idle-hatch.png" width="100%" alt="开蛋收集 导出成品实机截图" loading="lazy" /></a><br/><sub><b>开蛋收集</b> · 放置收集<br/><code>idle-hatch</code></sub></td>
    <td></td>
    <td></td>
  </tr>
</table>

### 平台与独立版（3 张）

<table>
  <tr>
    <td align="center" width="33%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/demo-2048-cream.png" width="100%" alt="数字合并独立版 · 奶油皮肤" loading="lazy" /></a><br/><sub><b>数字合并独立版 · 奶油皮肤</b><br/><code>demo-2048-cream.png</code></sub></td>
    <td align="center" width="33%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/demo-2048-noir.png" width="100%" alt="数字合并独立版 · 暗夜皮肤" loading="lazy" /></a><br/><sub><b>数字合并独立版 · 暗夜皮肤</b><br/><code>demo-2048-noir.png</code></sub></td>
    <td align="center" width="33%"><a href="https://2dgame.specul.com/"><img src="docs/screenshots/whack-gameover.png" width="100%" alt="打地鼠 · 结算画面" loading="lazy" /></a><br/><sub><b>打地鼠 · 结算画面</b><br/><code>whack-gameover.png</code></sub></td>
  </tr>
</table>

---

<!-- AUTO:gallery:end -->

## 架构总览

```text
app (apps/<template> / studio)
 ├─▶ kernel-*（纯状态机：零 DOM / 零计时器 / 零存储 / 零第三方依赖）
 │     └─▶ 共用玩法层（physics / board / aim / timing / brush / motion / ...）
 │           └─▶ core（Rng / GameLoop / SaveStore / Tweens / EventBus / GameKernel / runReplay / bindVisibilityPause）
 ├─▶ ui（6 套皮肤 / 全屏壳 / kit / a11y / dialog / platform 桥）
 ├─▶ audio（零依赖，WebAudio 懒建，程序化合成 38 个 cue + 2 条 BGM）
 ├─▶ render（PixiJS 8.23.0 适配 + VirtualStage 逻辑视口）
 └─▶ level / platform / cloud ...
```

- **内核契约 `GameKernel`**：状态纯数据（可 JSON 序列化、可回放）、`dispatch` 纯函数、随机只走 `state.rngState` + `Rng`、不可变更新、事件只描述发生什么、`checksum` 覆盖规则状态；实时内核实现 `tick(state, dtMs)`。改内核必须同步补 `packages/kernel-*/test`。
- **24 个共用/平台包**：
  - 基础设施 7 个：`@games/core`、`@games/audio`、`@games/level`、`@games/kit`、`@games/render`、`@games/ui`、`@games/platform`
  - 玩法原语 16 个：`@games/physics`、`@games/roguelike`、`@games/deck`、`@games/idle`、`@games/narrative`、`@games/board`、`@games/grid-ui`、`@games/aim`、`@games/timing`、`@games/brush`、`@games/motion`、`@games/interact`、`@games/match`、`@games/space`、`@games/drill`、`@games/lexicon`
  - 可选云 1 个：`@games/cloud`（客户端内核，尚未接入任何模板 / Studio，无托管后端）
- **第三方运行时依赖只有 2 个**：`@games/render` 的 `pixi.js@8.23.0` 与 `apps/studio` 的 `qrcode-generator`；其余共用层与 99 个内核零第三方运行时依赖。
- **白标**：每个模板根目录一个 `game.config.json`（`id/name/tagline/description/defaultTheme/themeColors/storagePrefix`）是名称与存档槽位的唯一来源；换 `id` = 新游戏，保留 `id` 发新版 = 存档延续；存档走 `platformStorage`，不裸用 `localStorage`。

## 快速开始

要求 Node ≥ 20.19 或 ≥ 22.12（当前环境 Node 22.23）。

```powershell
npm install
npm run dev:studio    # 网页游戏生成器：http://localhost:4174（先自动构建模板运行时）
npm run dev           # 数字合并独立模板开发：http://localhost:5173
npm test              # 单元测试：136 个文件 1460 条
npm run typecheck     # TypeScript 严格检查
npm run build         # build:runtimes（99 个运行时）→ 99 个模板 app → studio
npm run compliance    # 自动合规门禁（名称 / 素材 / 依赖许可 / 示例自包含）
npm run build:pages   # 构建在线站到 dist-pages/（Studio + /play/ 试玩画廊 + CNAME）
```

| 常用命令 | 作用 |
| --- | --- |
| `npm run dev:studio` / `npm run preview:studio` | 开发 / 预览网页游戏生成器（端口 4174） |
| `npm run dev -w @games/<app>` | 单个模板独立开发（端口 4176–4270，见 [docs/34 总表](docs/34-模板玩法速览.md)） |
| `npm run adapt:smoke` | 全屏与多屏适配审计：99 模板 + Studio 共 4268 次运行 0 flagged（先 `npm run build`；全量耗时较长） |
| `npm run e2e:studio` | 生成器端到端：2165/2165（含合规确认、使用条款与 99 个导出成品离线实玩） |
| `npm run budget` | 包体与首屏预算门禁（Studio gzip ≤ 200KB、runtime ≤ 700KB / 总量硬上限 8MB、示例 ≤ 700KB、TTI ≤ 1500ms） |
| `npm run catalog` | 按 `docs/data/games-catalog.mjs` 刷新 [docs/06](docs/06-全量可做游戏清单与产量质量评估.md) 统计表与 CSV（CI 校验无漂移） |
| `npm run examples` | 用当前 Studio 合成器与最新运行时重导出全部 99 份 `examples/*.html` |
| `npm run readme-gallery` | 扫描 `docs/screenshots/` 全部 129 张截图并注入 README 实机截图画廊（有任何未收录截图会报错退出） |
| `npm run play-index` | 生成在线试玩画廊 `dist-pages/play/`（`build:pages` 已包含） |
| `npm run rebrand -- --name "水果罐罐" --id merge-watermelon --theme noir` | 白标改名 CLI（独立版） |
| `npm run create-game -- --list` | 模板工厂：从现有模板克隆新 app 并自动登记构建 / 目录 / 审计 |
| `npm run native:prepare -- --app demo-2048 --app-id com.example.my2048 --app-name "我的数字合并"` | 生成 Capacitor 壳的 www 与配置（[docs/12](docs/12-平台适配与原生发布指南.md)） |
| `npm run native:icons` | 生成原创四格 Android 图标 / 启动图覆盖层 |

## 质量门禁（0.28.0 实测基线）

| 门禁 | 命令 | 结果 |
| --- | --- | --- |
| 类型检查 | `npm run typecheck` | ✅ 通过（0 错误） |
| 单元测试 | `npm test` | ✅ **136 文件 1460/1460 通过** |
| 生产构建 | `npm run build` | ✅ 99 runtime（合计 7268.8KB）+ 99 独立 app + Studio（JS+CSS gzip 79.2KB / raw 236.8KB） |
| 包体预算 | `npm run budget` | ✅ 0 fail / 3 warn（不阻塞：`2048.js` 偏大、runtime 总量超建议线、2048 示例偏大） |
| 合规门禁 | `npm run compliance` | ✅ PASS：1857 文本 / 99 examples / 115 外部依赖（MIT×107 / BSD-3-Clause×3 / ISC×3 / Apache-2.0×2），0 命中 0 警告 |
| 全屏 / 多屏 / 声音 / 无障碍审计 | `npm run adapt:smoke` | ✅ **4268 次运行 0 flagged**（99 模板 × 23 视口、安全区、旋转、DPR、动态高度、长文案弹窗、触摸、6 套皮肤、静音持久化、reduced-motion / 焦点 / 播报 / 切后台暂停、120%/150% 缩放、26 个 VirtualStage 探针、Studio 7 视口） |
| Studio 端到端 | `npm run e2e:studio` | ✅ **2165/2165**，0 console error / 未捕获异常 |
| 清单数据 | `npm run catalog` | ✅ 无漂移：P0 99 / P2 51 / P3 23，rows 173；已交付 99 模板 766 组规则配置 / 4,596 种「配置×皮肤」/ 285 套题材包 |

> 验收只认无头 Chromium 自动化门禁；自动化未覆盖的表现不写成已通过。完整说明与证据见 [docs/10 项目总结报告](docs/10-项目总结报告.md) §5。

## 版权与内容合规

- **名称三查**：工厂内查重 → 对比第三方知名游戏 / 应用的中英文名、别名、谐音 → 商业上架前 CNIPA 官方近似检索（第 9 类软件、第 41 类游戏娱乐服务）。展示名用通用玩法描述词，英文名只用描述性通用词。
- **素材与题库**：全部原创 DOM/CSS + 几何 SVG 或原创 Canvas 2D 程序化绘制；题库 / 词表 / 线索为自选公共常识或自拟内容，不摘录教材、词典、题库或受版权保护作品。
- **依赖**：只用宽松许可（MIT / BSD / ISC / Apache-2.0），新增依赖同步 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 并跑 `npm run compliance`。
- 详细制度：[docs/19 版权与知识产权合规审查报告](docs/19-版权与知识产权合规审查报告.md)、[docs/20 内容合规与素材准入规范](docs/20-内容合规与素材准入规范.md)。

## 目录结构

```text
├─ packages/            123 个包：24 个共用/平台包 + 99 个 kernel-* 玩法内核
├─ apps/                100 个应用：99 个模板 app + studio 生成器
├─ scripts/             构建、适配审计、e2e、合规、预算、目录、示例导出、在线站构建、白标、模板工厂、原生准备
├─ docs/                01–36 文档、契约、数据（docs/data/games-catalog.*）与截图
├─ examples/            99 份 Studio 导出的单文件成品
├─ platforms/capacitor/ Capacitor 8.7.1 原生发布壳（config、bridge、原创 Android 资源覆盖层）
├─ .github/workflows/   ci.yml（typecheck / test / compliance / build / budget / catalog）与 deploy-pages.yml（GitHub Pages）
└─ README.md / CHANGELOG.md / CONTRIBUTING.md / LICENSE / THIRD_PARTY_NOTICES.md
```

## 文档地图

| 文档 | 一句话说明 |
| --- | --- |
| [01 · 总体计划](docs/01-总体计划.md) | 核心原则、屏幕适配第一优先、白标策略、路线图 |
| [02 · 架构与核心边界](docs/02-架构与核心边界.md) | 分层依赖、`GameKernel`、包边界、代码放哪、新增游戏步骤 |
| [03 · AI 交接文档](docs/03-AI交接文档.md) | 按批次累积的历史决策与踩坑词典 |
| [04 · 游戏品类与适配总表](docs/04-游戏品类与适配总表.md) | 12 大类 119 行细分玩法 × 形式 × 内核匹配 × 优先级 |
| [05 · 游戏生成器使用与扩展指南](docs/05-游戏生成器使用与扩展指南.md) | Studio 四步配置、原理、单文件导出、加新模板 6 步 |
| [06 · 全量可做游戏清单与产量质量评估](docs/06-全量可做游戏清单与产量质量评估.md) | 16 大类 173 个模板明细、S/A/B/C 分级、产能与分期（数据源 `docs/data/games-catalog.*`） |
| [07 · 游戏基座完善计划](docs/07-游戏基座完善计划.md) | 阶段 A–G 施工总图与验收门槛 |
| [08 · 屏幕适配契约](docs/08-屏幕适配契约.md) | 唯一正式适配标准：23 视口、10 项全屏壳层契约、四层响应式、`VirtualStage`、审计口径 |
| [09 · 音频与手感契约](docs/09-音频与手感契约.md) | 唯一正式音频 / 生命周期 / 无障碍标准：`AudioDirector`、38 cue、reduced-motion、弹窗焦点 |
| [10 · 项目总结报告](docs/10-项目总结报告.md) | 0.28.0 完整总结：目标 / 架构 / 批次 / 门禁证据 / 合规 / 路线图 |
| [11 · 新 AI 交接手册](docs/11-新AI交接手册.md) | 新接手先读：当前状态、硬约束、命令与基线、下一步、避雷清单 |
| [12 · 平台适配与原生发布指南](docs/12-平台适配与原生发布指南.md) | `@games/platform`、Capacitor 壳与原生发布步骤 |
| [13 · 小游戏适配可行性报告](docs/13-小游戏适配可行性报告.md) | 小游戏平台适配评估（结论 NO-GO）与复查条件 |
| [14 · 阶段 F 批次一与云能力指南](docs/14-阶段F批次一与云能力指南.md) | `@games/physics`、数织 / 华容道 / 弹弓抛射 / 切水果、`@games/cloud` |
| [15 · 隐私政策模板](docs/15-隐私政策模板.md) | 云同步可选功能的隐私政策占位文本 |
| [16 · 批次二与共用框架](docs/16-阶段F批次二与共用框架指南.md) | `roguelike / deck / idle` + 塔防 / 肉鸽牌组 / 挖矿放置 / 农场 / 寻物 / 回合地牢 |
| [17 · 批次三与体育节奏模板](docs/17-阶段F批次三与体育节奏模板指南.md) | 屋檐连跳 / 乒乓球对打 / 投篮 / 节奏记忆 |
| [18 · 平台适配层接入与底座加固](docs/18-平台适配层接入与底座加固指南.md) | `@games/ui` 平台桥接入全部模板、Web 存储驱动修复 |
| [19 · 版权与知识产权合规审查报告](docs/19-版权与知识产权合规审查报告.md) | 名称 / 素材 / 许可风险清单与整改、法条核验、各批补记 |
| [20 · 内容合规与素材准入规范](docs/20-内容合规与素材准入规范.md) | 名称三查、素材来源台账、许可门禁、发版检查表 |
| [21 · 批次四与分支叙事](docs/21-阶段F批次四与分支叙事模板指南.md) | `@games/narrative` + 分支故事 / 聊天谜案 / 找不同 / 云朵咖啡 |
| [22 · 批次五与棋盘寻路](docs/22-阶段F批次五与棋盘寻路模板指南.md) | `@games/board` + 黑白棋 / 海战棋 / 迷宫穿行 / 孔明棋 |
| [23 · 批次六与网格桌游](docs/23-阶段F批次六与网格桌游模板指南.md) | `@games/grid-ui` + 方格跳棋 / 一笔画 / 激光反射 / 快艇骰子 |
| [24 · 批次七与方块箭头点消叠塔](docs/24-阶段F批次七与方块箭头点消叠塔模板指南.md) | 方块消行 / 箭头消消 / 同色点消 / 堆叠大师 |
| [25 · 批次八与台球高尔夫点球飞镖](docs/25-阶段F批次八与台球迷你高尔夫点球飞镖模板指南.md) | `@games/aim` + 台球 / 迷你高尔夫 / 点球射门 / 飞镖挑战 |
| [26 · 批次九与翻转瓶打水漂垂钓节拍琴键](docs/26-阶段F批次九与翻转瓶打水漂垂钓节拍琴键模板指南.md) | `@games/timing` + 翻转瓶 / 打水漂 / 静水垂钓 / 节拍琴键 |
| [27 · 批次十与填色涂抹捏泡泡收纳](docs/27-阶段F批次十与数字填色涂抹修复捏泡泡收纳整理模板指南.md) | `@games/brush` + 数字填色 / 涂抹修复 / 捏泡泡 / 收纳整理 |
| [28 · 批次十一与飞行平衡](docs/28-阶段F批次十一与喷气飞行重力翻转纸飞机滑翔平衡塔模板指南.md) | `@games/motion` + 喷气飞行 / 重力翻转 / 纸飞机滑翔 / 平衡塔 |
| [29 · 批次十二与模拟互动](docs/29-阶段F批次十二与下厨时刻修补小屋花束工坊衣橱搭配模板指南.md) | `@games/interact` + 下厨时刻 / 修补小屋 / 花束工坊 / 衣橱搭配 |
| [30 · 批次十三与匹配消除](docs/30-阶段F批次十三与宝石方阵三合一消除连线方块合成订单模板指南.md) | `@games/match` + 宝石方阵 / 三合一消除 / 连线方块 / 合成订单 |
| [31 · 批次十四与几何拼图](docs/31-阶段F批次十四与六边形拼盘七巧板拼图划线消除数字搭桥模板指南.md) | `@games/space` + 六边形拼盘 / 七巧板拼图 / 划线消除 / 数字搭桥 |
| [32 · 批次十五与速练学习](docs/32-阶段F批次十五与速算闯关24点知识卡片打字练习模板指南.md) | `@games/drill` + 速算闯关 / 24 点 / 知识卡片 / 打字练习 |
| [33 · 批次十六与文字词趣](docs/33-阶段F批次十六与成语接龙找词拼图填字游戏汉字找茬模板指南.md) | `@games/lexicon` + 成语接龙 / 找词拼图 / 填字游戏 / 汉字找茬 |
| **[34 · 模板玩法速览](docs/34-模板玩法速览.md)** | **99 个模板总表（内核 / 渲染 / 可调 / 端口 / 体积）、逐条玩法、示例清单与按批次截图** |
| [36 · 阶段 F 批次十八指南](docs/36-阶段F批次十八大鱼吃小鱼数字门跑酷开蛋收集儿童数学模板指南.md) | 大鱼吃小鱼 / 数字门跑酷 / 开蛋收集 / 儿童数学四个模板（内核、设计、适配、e2e 与基线） |
| [35 · 阶段 F 批次十七指南](docs/35-阶段F批次十七与宾果分类大师电子宠物同屏对战答题模板指南.md) | `@games/drill` 复用 + 宾果 / 分类大师 / 电子宠物 / 同屏对战答题四个模板（设计、适配、e2e 与基线） |
| [CHANGELOG.md](CHANGELOG.md) | 完整版本记录（0.1.0 → 0.28.0） |
| [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) | 第三方组件、参考声明与许可全文 |
| [CONTRIBUTING.md](CONTRIBUTING.md) | 贡献指南 |

## 路线图与已知边界

- **下一步**：阶段 F 剩余 **P2 51 个**候选模板与条件成熟的 **P3 23 个**；商业上架前对最终中英文名与图标做 CNIPA 官方近似检索与法务复核。
- **原生包**：Capacitor 壳、Android 工程生成与同步已实跑，但本机缺 JDK / Android SDK，APK 未编译；iOS 工程需 macOS / Xcode，未生成未编译。
- **云与账号**：`@games/cloud` 只有客户端内核，无托管后端、无服务端校验，未接入任何模板或 Studio。
- **多语言**：Studio 中英基础字典覆盖 99 模板基础文案与选项标签；游戏运行时固定文案仍为中文。
- **验收口径**：全部以无头 Chromium 自动化门禁为唯一口径；无头 Chromium 模拟不等同于 iOS WebKit 与各厂商浏览器真机表现，未覆盖的表现不写成已通过。
- **计时与后台**：部分实时模板接入 `bindVisibilityPause`；数独 / 扫雷 / 接水管等回合制计时不随切后台冻结。

## 参与贡献

欢迎提交 issue 与 PR：新模板请按 [docs/11 交接手册](docs/11-新AI交接手册.md) §3.2 的登记清单与 §5.4 的固定流程完成（内核 → 单测 → 模板 → 登记 → 全量门禁 → 示例 / 截图 / 文档 / 版本 → 提交）；新名称、素材、词表、依赖先过 [docs/20](docs/20-内容合规与素材准入规范.md) 准入。详见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 许可

[MIT](LICENSE) © 2D Game Generator Contributors · 第三方组件与参考声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。