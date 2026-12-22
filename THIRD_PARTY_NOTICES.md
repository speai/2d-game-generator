# 第三方组件与素材声明（THIRD PARTY NOTICES）

> 版本：0.12.1 · 核查基准日：2026-12-19
> 本文件随仓库分发，用于记录本项目使用的第三方软件、素材来源及许可信息；如与具体依赖包内 `LICENSE` 冲突，以依赖包自带的许可原文为准。

## 1. 本项目自有内容

除非另有说明，本仓库中的源代码、文档、测试、模板设计、SVG 图标（`apps/*/public/*.svg`、`platforms/capacitor/resources/*.svg`）与原创四格品牌图标/启动图均以 **MIT License** 授权，版权归 2D Game Generator Contributors 所有，全文见仓库根目录 `LICENSE`。

- 原创品牌标志：深色圆角方底 + 四枚暖色圆角方块（用于 `apps/studio/public/favicon.svg`、Capacitor Android 启动图标与启动图）。
- `docs/screenshots/` 下的 54 张截图为本项目自身界面在本地构建产物上的截图，用于文档说明；截图中出现的系统 emoji 字形由操作系统字体在渲染时提供，仓库未打包任何第三方图片、照片、插画、音频或字体文件。
- 游戏内置题库/词库（成语、知识问答、中英猜词）由本项目编写或整理，不包含第三方受版权保护的题库文本；如后续新增外部题库，须在合并前登记来源与授权。

## 2. 运行时依赖（会进入构建产物或原生壳）

| 组件 | 版本 | 许可 | 版权/来源说明 |
| --- | --- | --- | --- |
| [pixi.js](https://github.com/pixijs/pixijs) | 8.23.0 | MIT | Copyright (c) 2013-2023 Mathew Groves, Chad Engler |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) | 2.0.4 | MIT | Kazuhiko Arase |
| [@capacitor/core](https://github.com/ionic-team/capacitor) 及官方插件/平台包（android、ios、app、haptics、keyboard、share、splash-screen、status-bar、cli） | 8.x（见 `platforms/capacitor/package-lock.json`，核心 8.7.1） | MIT | Copyright (c) 2017-present Drifty Co. |

Capacitor 官方脚手架默认生成的 Android 占位启动图标、启动图与自适应图标矢量**不属于本项目原创素材**。0.12.1 已用本项目原创四格图形替换本机 `platforms/capacitor/android/app/src/main/res/` 下的全部 26 个 PNG 与 3 个 XML，并把可复用的替换资源收纳到 `platforms/capacitor/resources/android/`，通过 `npm run native:icons` / `npm run native:prepare` 自动覆盖脚手架占位素材；仓库不依赖 Capacitor 或 Android 模板的商标图形作为产品图标。

## 3. 构建与测试期依赖（不随游戏运行时分发）

根 `package-lock.json` 与 `platforms/capacitor/package-lock.json` 中全部外部依赖的许可分布经脚本核查，仅包含宽松许可：MIT、ISC、BSD-3-Clause、Apache-2.0、BlueOak-1.0.0、Unlicense、0BSD；未发现 GPL / AGPL / LGPL / SSPL 等需要开源衍生作品或限制商业分发的许可。

| 直接开发依赖 | 版本 | 许可 |
| --- | --- | --- |
| vite | 7.3.8 | MIT |
| vitest | 3.2.7 | MIT |
| typescript | 5.x（见 lockfile） | Apache-2.0 |

其余传递依赖及完整版权声明保留在各自 npm 包目录内；发布闭源/商业构建时，请随安装包附带本文件及所用版本的依赖许可文本（`node_modules/<pkg>/LICENSE`）。

## 4. 玩法与视觉风格参考声明

- **数字合并（`apps/demo-2048`，模板 ID `2048`）**：2048 玩法由 Gabriele Cirulli 于 2014 年以 MIT 许可开源发布（<https://github.com/gabrielecirulli/2048>）。本项目未使用其名称作为对外游戏品牌（默认品牌已改为“数字合并”），不宣称与原作者存在合作、授权或认可关系；为审慎覆盖玩法与暖色配色方面的启发，在此附上其版权声明：

  > The MIT License (MIT)  
  > Copyright (c) 2014 Gabriele Cirulli

- 其余模板的名称、文案、关卡、图标和界面均为本项目原创或采用公有领域/通用玩法规则（如数独、扫雷、纸牌接龙、华容道、五子棋、推箱入位等通用品类名）。0.12.1 合规清理中已下线曾与第三方知名作品重名的展示名与英文名（详见 `docs/19-版权与知识产权合规审查报告.md` 的审查记录）；被替换名称仅作为历史记录保留在合规文档中，不再用于任何模板品牌、Studio 目录、导出文件名或搜索关键词。

## 5. 标准 MIT 许可文本

```text
MIT License

Copyright (c) <year> <copyright holders>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```