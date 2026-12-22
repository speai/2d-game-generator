/**
 * Prepare the Capacitor native shell's web assets and configuration.
 *
 * Usage (run at repo root):
 *   npm run native:prepare -- --app demo-2048 --app-id com.example.game2048 --app-name "2048 白标" --orientation portrait
 *   npm run native:prepare -- --html examples/2048-midnight-4096.html --app-id com.example.d2048
 *   npm run native:prepare -- --list
 *
 * Copies the built app (apps/<app>/dist) or a single exported HTML into
 * platforms/capacitor/www, injects bridge/native-bridge.js and writes
 * platforms/capacitor/capacitor.config.json + updates native.config.json.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ORIENTATIONS = ['unspecified', 'portrait', 'landscape'];
export const VERSION_RE = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;
export const APP_ID_RE = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/;
export const BRIDGE_TAG = '<script src="./native-bridge.js"></script>';

export function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) out[key] = true;
    else {
      out[key] = next;
      i++;
    }
  }
  return out;
}

export function mergeNativeConfig(base, patch = {}) {
  const cfg = {
    appId: patch.appId ?? base.appId ?? 'com.example.gameshell',
    appName: patch.appName ?? base.appName ?? '2D Game Generator Shell',
    version: patch.version ?? base.version ?? '1.0.0',
    orientation: patch.orientation ?? base.orientation ?? 'unspecified',
    themeColor: patch.themeColor ?? base.themeColor ?? '#0c0f15',
  };
  if (!APP_ID_RE.test(cfg.appId)) throw new Error(`--app-id 非法：${cfg.appId}（形如 com.example.mygame）`);
  const name = String(cfg.appName ?? '').trim();
  if (!name || name.length > 40) throw new Error('--app-name 需为 1–40 个字符');
  cfg.appName = name;
  if (!VERSION_RE.test(String(cfg.version))) throw new Error(`--version 非法：${cfg.version}（形如 1.0.0）`);
  if (!ORIENTATIONS.includes(cfg.orientation)) throw new Error(`--orientation 只能是：${ORIENTATIONS.join(' / ')}`);
  if (!/^#[0-9a-fA-F]{6}$/.test(cfg.themeColor)) throw new Error(`--theme-color 非法：${cfg.themeColor}`);
  return cfg;
}

export function capacitorConfigFor(cfg) {
  return {
    appId: cfg.appId,
    appName: cfg.appName,
    webDir: 'www',
    server: { androidScheme: 'https' },
    plugins: {
      SplashScreen: {
        launchAutoHide: false,
        backgroundColor: cfg.themeColor,
        showSpinner: false,
      },
      Keyboard: {
        resize: 'body',
        resizeOnFullScreen: true,
      },
      StatusBar: {
        overlaysWebView: false,
      },
    },
    // Orientation is honored by the Android manifest / iOS project after
    // `npx cap add android|ios`; keep it here as the single source of truth.
    xGamesShell: {
      version: cfg.version,
      orientation: cfg.orientation,
    },
  };
}

/** Inject the native bridge script before </body> (idempotent). */
export function injectBridge(html) {
  if (html.includes('native-bridge.js')) return html;
  const at = html.toLowerCase().lastIndexOf('</body>');
  if (at < 0) return `${html}\n${BRIDGE_TAG}\n`;
  return `${html.slice(0, at)}${BRIDGE_TAG}\n${html.slice(at)}`;
}

/** Patch AndroidManifest.xml activity screenOrientation if present. */
export function patchAndroidManifest(xml, orientation) {
  if (!ORIENTATIONS.includes(orientation)) throw new Error(`invalid orientation: ${orientation}`);
  if (orientation === 'unspecified') return xml;
  if (/android:screenOrientation="[^"]*"/.test(xml)) {
    return xml.replace(/android:screenOrientation="[^"]*"/, `android:screenOrientation="${orientation}"`);
  }
  return xml.replace(/(<activity\b[^>]*android:name="\.MainActivity")/, `$1\n            android:screenOrientation="${orientation}"`);
}

export function listApps(root) {
  const dir = join(root, 'apps');
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(dir, d.name, 'dist', 'index.html')))
    .map((d) => d.name)
    .sort();
}

function copyDirClean(src, dest) {
  if (existsSync(dest)) rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  cpSync(src, dest, { recursive: true });
}

export function prepareNative({ root, app, html, sourceDir, appId, appName, version, orientation, themeColor, bridge = true }) {
  const shellDir = join(root, 'platforms', 'capacitor');
  const cfgPath = join(shellDir, 'native.config.json');
  const base = existsSync(cfgPath) ? JSON.parse(readFileSync(cfgPath, 'utf8')) : {};
  const cfg = mergeNativeConfig(base, { appId, appName, version, orientation, themeColor });
  const www = join(shellDir, 'www');

  let source = '';
  if (html) {
    const file = isAbsolute(html) ? html : join(root, html);
    if (!existsSync(file)) throw new Error(`HTML 不存在：${html}`);
    mkdirSync(www, { recursive: true });
    if (existsSync(join(www, 'index.html'))) rmSync(join(www, 'index.html'));
    // clear only prior generated files inside www
    for (const entry of readdirSync(www)) rmSync(join(www, entry), { recursive: true, force: true });
    const out = injectBridge(readFileSync(file, 'utf8'));
    writeFileSync(join(www, 'index.html'), out, 'utf8');
    source = html;
  } else if (app || sourceDir) {
    const distDir = sourceDir
      ? isAbsolute(sourceDir) ? sourceDir : join(root, sourceDir)
      : join(root, 'apps', app, 'dist');
    const indexFile = join(distDir, 'index.html');
    if (!existsSync(indexFile)) throw new Error(`未找到构建产物：${relative(root, indexFile)}（先运行 npm run build 或传入 --source）`);
    copyDirClean(distDir, www);
    const out = injectBridge(readFileSync(indexFile, 'utf8'));
    writeFileSync(indexFile.replace(distDir, www), out, 'utf8');
    source = app ? `apps/${app}/dist` : sourceDir;
  } else {
    throw new Error('需要 --app <已构建的 apps 目录名> 或 --html <单文件 HTML> 或 --source <dist 目录>');
  }

  if (bridge) {
    const bridgeFile = join(shellDir, 'bridge', 'native-bridge.js');
    if (existsSync(bridgeFile)) cpSync(bridgeFile, join(www, 'native-bridge.js'));
  }

  const capCfg = capacitorConfigFor(cfg);
  writeFileSync(join(shellDir, 'capacitor.config.json'), `${JSON.stringify(capCfg, null, 2)}\n`, 'utf8');
  writeFileSync(cfgPath, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');

  // If a generated Android project already exists, keep its manifest in sync.
  const manifest = join(shellDir, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
  let manifestPatched = false;
  if (existsSync(manifest)) {
    const before = readFileSync(manifest, 'utf8');
    const after = patchAndroidManifest(before, cfg.orientation);
    if (after !== before) writeFileSync(manifest, after, 'utf8');
    manifestPatched = true;
  }

  // Replace the Capacitor scaffold's placeholder icons/splash/vectors with the
  // project's original four-tile brand assets (tracked overlay under resources/android).
  const overlay = join(shellDir, 'resources', 'android');
  const androidRes = join(shellDir, 'android', 'app', 'src', 'main', 'res');
  let brandAssetsApplied = false;
  if (existsSync(overlay) && existsSync(androidRes)) {
    cpSync(overlay, androidRes, { recursive: true, force: true });
    brandAssetsApplied = true;
  }

  const files = readdirSync(www, { recursive: true, withFileTypes: true }).filter((d) => d.isFile()).length;
  return { shellDir, www, config: cfg, capacitorConfig: capCfg, source, manifestPatched, brandAssetsApplied, files };
}

function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const args = parseArgs(process.argv.slice(2));
  if (args.help || (!args.app && !args.html && !args.source && !args.list)) {
    console.log(`用法：
  npm run native:prepare -- --list
  npm run native:prepare -- --app demo-2048 --app-id com.example.mymerge --app-name "我的数字合并" --version 1.0.0 --orientation portrait
  npm run native:prepare -- --html examples/2048-midnight-4096.html --app-id com.example.d2048
  npm run native:prepare -- --source apps/demo-2048/dist ...
选项：--theme-color #0c0f15 · --no-bridge（不注入 native-bridge.js）`);
    process.exit(args.help ? 0 : 1);
  }
  if (args.list) {
    const apps = listApps(root);
    console.log(`已构建可打包的模板 app（${apps.length}）：${apps.join(', ')}`);
    return;
  }
  try {
    const result = prepareNative({
      root,
      app: typeof args.app === 'string' ? args.app : undefined,
      html: typeof args.html === 'string' ? args.html : undefined,
      sourceDir: typeof args.source === 'string' ? args.source : undefined,
      appId: args['app-id'],
      appName: args['app-name'],
      version: args.version,
      orientation: args.orientation,
      themeColor: args['theme-color'],
      bridge: !args['no-bridge'],
    });
    console.log(`✓ native shell ready: platforms/capacitor/www ← ${result.source}（${result.files} 个文件）`);
    console.log(`  appId=${result.config.appId} · appName=${result.config.appName} · version=${result.config.version} · orientation=${result.config.orientation}${result.brandAssetsApplied ? ' · 已套用原创品牌图标' : ''}`);
    console.log('下一步：');
    console.log('  cd platforms/capacitor && npm install   # Capacitor 8 需要 Node >= 22');
    console.log('  npx cap add android   # 首次生成 android/ 工程（需 Android Studio + JDK 17+、Android SDK 36）');
    console.log('  npm run native:icons  # 首次生成 android/ 后套用原创四格图标与启动图（替换 Capacitor 占位素材）');
    console.log('  npx cap sync android && cd android && ./gradlew assembleDebug');
    console.log('  已有 android/ 时本脚本会自动同步屏幕方向与原创品牌图标；详见 platforms/capacitor/README.md');
  } catch (error) {
    console.error(`native:prepare: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();