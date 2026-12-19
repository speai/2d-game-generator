# `@games/capacitor-shell` — Capacitor 原生发布壳

把任意一个已构建的 `apps/<app>/dist` 或 Studio 导出的单文件 HTML 装进 Android / iOS WebView 的独立工程。**故意不加入根仓库 npm workspaces**，依赖独立安装，避免把 Capacitor 工具链塞进日常 Web 开发。

- 版本锚点：Capacitor **8.7.1** + 官方插件（App 8.1.2 / StatusBar 8.0.4 / SplashScreen 8.0.2 / Haptics 8.0.2 / Keyboard 8.0.6 / Share 8.0.3）。
- 选择 8.x 而不是 9.x：Capacitor CLI 9.2 要求 **Node ≥ 24**，本机与常见 CI 仍是 Node 22；8.x 支持 Node ≥ 22，API 与 9.x 兼容。
- 与平台契约配合：`packages/platform`（`@games/platform`）负责 Web/Capacitor 驱动；本壳的 `bridge/native-bridge.js` 对运行时暴露 `window.GamesNative`，并同步状态栏 / 启动屏 / 返回键 / 键盘 / 生命周期事件。

## 从零到 APK

在仓库根目录：

```powershell
# 1) 选一个已构建的 app（或 --html 指向 examples/ 里的单文件）
npm run build -w @games/demo-2048
npm run native:prepare -- --app demo-2048 --app-id com.example.mymerge --app-name "我的数字合并" --version 1.0.0 --orientation portrait

# 2) 首次安装壳依赖（独立目录，不污染根 node_modules）
cd platforms/capacitor
npm install

# 3) 首次生成原生工程（android/ 与 ios/ 已 gitignore，不预提交）
npx cap add android
cd ../.. && npm run native:icons && cd platforms/capacitor   # 用原创四格图标/启动图替换 Capacitor 脚手架占位素材
npx cap add ios          # 仅 macOS，需要 Xcode

# 4) 构建 / 打开
npx cap sync android
cd android
./gradlew assembleDebug   # macOS/Linux；Windows PowerShell 用 .\gradlew.bat assembleDebug
# 产物：android/app/build/outputs/apk/debug/app-debug.apk
```

`npm run native:prepare` 每次执行会：

1. 清空并复制 `platforms/capacitor/www`（来自 `apps/<app>/dist`、`--html` 或 `--source`）；
2. 往 `www/index.html` 的 `</body>` 前注入 `<script src="./native-bridge.js"></script>`（幂等）；
3. 复制 `bridge/native-bridge.js` 到 `www/native-bridge.js`；
4. 写 `capacitor.config.json` 并把最终配置回写 `native.config.json`（`appId / appName / version / orientation / themeColor` 可校验：appId 形如 `com.example.mygame`，appName 1–40 字，version semver，orientation 只能是 `unspecified / portrait / landscape`，themeColor `#rrggbb`）；
5. 若 `android/` 已存在，自动把 `AndroidManifest.xml` 的 `android:screenOrientation` 改成所选方向；
6. 若 `android/` 已存在，自动把 `resources/android/` 下的原创四格图标、启动图与自适应图标覆盖到 `android/app/src/main/res/`（26 个 PNG + 3 个 XML），替换 Capacitor 脚手架自带的占位素材。

> 原创品牌资产：母版 SVG 在 `resources/icon.svg`、`resources/icon-foreground.svg`、`resources/splash.svg`；可复用覆盖层在 `resources/android/`；需要重新生成时执行 `npm run native:icons`（Windows PowerShell 7+，依赖 `System.Drawing`）。

改了 `native.config.json` 或换了游戏后，重新执行第 1 步与 `npx cap sync android` 即可。

## 环境要求与已实测状态

| 环节 | 要求 | 本仓库验证状态（Windows / Node 22.23.2） |
| --- | --- | --- |
| `native:prepare` | Node ≥ 18 | ✅ 实跑 `--app demo-2048`：13 个文件 → `www`，bridge 注入，manifest 改 `portrait`（`native-prepare.test.ts` 4 条 + 实跑） |
| 壳依赖安装 + `cap add android` | Node ≥ 22（Capacitor 8） | ✅ `npm install` 99 包，`npx cap add android` 生成 `android/` 并识别 6 个插件（App/Haptics/Keyboard/Share/SplashScreen/StatusBar） |
| `cap sync android` | 同上 | ✅ 0.72s 完成 |
| Gradle 编译 APK | JDK 17+（建议 21）、Android SDK Platform 36（minSdk 24 / targetSdk 36） | ⚠️ **未在本机完成**：本机无 `java` / `JAVA_HOME` / `ANDROID_HOME`，`gradlew.bat --version` 报 `JAVA_HOME is not set and no 'java' command`；需在装有 Android Studio 的机器按上面第 4 步构建 |
| iOS 工程与签名 | macOS + Xcode + CocoaPods | ⚠️ **未生成、未编译**：Windows 无法运行 `cap add ios`；命令与文档已备，需在 macOS 执行 |

> 如实说明：Android 模板生成、Web 资源同步和配置注入均已实际跑通，**APK 尚未产出**（缺 JDK/Android SDK）；iOS 未在 Windows 上生成。首次在具备 Android Studio 的机器构建时，Gradle 会下载 Android Gradle Plugin 8.13.0 与 Gradle 8.14.3 及 SDK 依赖。

## 原生桥做了什么

`bridge/native-bridge.js` 是零依赖 ES5 脚本，注入到 `www/index.html` 末尾：

- `<html data-platform="capacitor">`（非原生环境写 `web` 并提前返回）；
- 监听 `<meta name="theme-color">` 的 `MutationObserver`：切皮肤时调 `StatusBar.setBackgroundColor` + `setStyle('DARK' | 'LIGHT')`（`DARK` 表示深色背景配浅色文字，即皮肤为暗色时使用）；
- `DOMContentLoaded` 后隐藏 SplashScreen，标记 `data-native-boot="ready"` 并派发 `game:native-ready`；
- Android 返回键 → 派发可取消的 `game:back`，若页面未 `preventDefault()` 则 `App.exitApp()`；
- `App.appStateChange` → `html[data-native-active]` + `game:visibility` / `game:resume`；
- 键盘 `keyboardWillShow/Hide` → `html[data-keyboard="open|closed"]`（配合 `Keyboard.resize: 'body'` 避免输入框被挡）；
- `window.GamesNative = { isNative, setStatusBarTheme(color, dark), haptic(cue) }`，`haptic` 把 `tap/select/step/hit/combo/success/fail/record/warning` 映射到 `Haptics.impact/notification`，原生不可用时退回 `navigator.vibrate`。

## 常见坑

1. **Capacitor 9 需要 Node 24**：留在 8.7.1，别随手 `npm i @capacitor/cli@latest`，否则 CLI 启动即退出。
2. **直接打开 `android/` 里旧的 `www` 副本**：资源是 `cap copy/sync` 复制过去的；每次 `native:prepare` 之后要重新 `npx cap sync android`。
3. **Android 12+ `exported` / 权限**：生成的模板已带默认配置；上架前改 `appId`（不要用 `com.example.*`）、应用名、签名，并执行 `npm run native:icons` 确认启动图标/启动图已替换为本项目原创四格资产（Capacitor 脚手架默认图标不得用于对外包）。
4. **横竖屏**：`--orientation portrait|landscape` 会改写 manifest；同时 `capacitor.config.json` 的 `xGamesShell.orientation` 留作记录（iOS 需在 Xcode 的 Device Orientation 中勾选）。
5. **安全区 / 状态栏**：`StatusBar.overlaysWebView: false` 由原生占位；游戏 CSS 已有 `viewport-fit=cover` 与 `env(safe-area-inset-*)`，不要重复叠加顶部 padding。
6. **返回键**：运行时若需要"返回主页/暂停确认"，监听 `game:back` 并 `event.preventDefault()`；否则默认退出应用。
7. **原生工程不提交**：`android/`、`ios/`、`www/`、`capacitor.config.json`、`node_modules/` 都在 `.gitignore` 中；白标产物建议在发布流水线里生成，不要把某个品牌的 APK 工程留在仓库。
8. **Studio 导出 HTML 直接打包**：`npm run native:prepare -- --html examples/2048-midnight-4096.html --app-id com.example.d2048`；单文件游戏会注入 bridge 引用 `native-bridge.js`，二者需一起在 `www/` 里（脚本已自动复制）。