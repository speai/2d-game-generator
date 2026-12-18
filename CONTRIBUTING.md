# 参与贡献

感谢愿意一起把这套白标游戏底座做大。开始之前先花两分钟看完下面几条，能省很多来回。

## 环境

- Node.js 22+（开发时用的是 22.23.2），npm 10+（npm workspaces，不用 pnpm/yarn）。
- 依赖版本已锁定（TypeScript 5.9.3 / Vite 7.3.8 / Vitest 3.2.7 / PixiJS 8.23.0），不要顺手升级。

```powershell
npm install
npm run typecheck
npm test
npm run build
```

## 代码边界（硬规矩）

1. `packages/core` 和所有 `packages/kernel-*` **不许** 引入 DOM、Pixi、`@games/render`；内核只写纯 TypeScript 规则。
2. 内核状态必须可序列化（`JSON.stringify` 能存能读），随机性一律走 `@games/core` 的 `Rng`/seed，保证同一 seed 结果一致。
3. 改内核规则必须同时改/补 `packages/kernel-*/test` 的用例；新增内核至少 10 个单测。
4. 白标底线：游戏里不许写死品牌名、副标题、存档 key；品牌走 `game.config.json` / `RuntimeConfig.brand`，存档走 `SaveStore(browserStorage(brand.storagePrefix))`。
5. `apps/studio` 的实时预览是 `sandbox="allow-scripts"` 的 `srcdoc` iframe —— 不要加 `allow-same-origin`，也不要把预览改成同源。

## 新增一个薄模板（最快的路径）

薄模板 = 一个独立内核包 + 一个 11 文件的 app + Studio 登记，直接复用 `packages/ui/src/kit.ts` 的顶栏/主题/音效/触感：

1. `packages/kernel-<name>/`：`package.json`、`src/{types,kernel,index}.ts`、`test/kernel-<name>.test.ts`。
2. 复制 `apps/grid-mines`（或任意 `apps/grid-*`）为 `apps/<grid|arcade>-<name>/`，改包名、`game.config.json`、`src/shell.ts`、`src/boot.ts`、`src/runtime.ts`、`src/style.css`。
   - 每个 app 一个独立端口：`grid-*` 从 4176 往后排（`vite preview --port 418x --strictPort`）。
   - `vite.runtime.config.ts` 的输出文件名就是 Studio 的 `runtime` 字段。
3. 在 `scripts/build-runtimes.mjs` 的 `TEMPLATES` 里加一行；根 `package.json` 的 `build` 脚本串上这个 app。
4. `apps/studio/src/catalog.ts`：`TemplateId` 联合类型加 id，`TEMPLATES` 加一条（`glyph`/`toneA`/`toneB` 必填），`apps/studio/src/main.ts` 无需改动（通用美术自动生效）。
5. 更新 `docs/data/games-catalog.mjs` 对应行的状态为 `P0`、`effort` 为 `—`、`config` 与配置组合数，然后 `npm run catalog` 重新生成《06》。
6. 按《05-游戏生成器使用与扩展指南》补文档，跑 `npm run build`、`npm run e2e:studio`。

## 提交与 PR

- 提交信息用祈使句，写清楚“改了什么、为什么”，一次提交只做一件事。
- 提交前必跑：`npm run typecheck`、`npm test`、`npm run build`；涉及 UI / Studio / 导出的改动再跑 `npm run e2e:studio`（本机需要 Edge 或 Chrome，脚本会自动找）。
- 不要在仓库里留临时脚本、调试日志或 `apps/studio/public/runtimes/`（构建产物，已 gitignore）。
- 文档、注释用中文；代码标识符用英文。改行为就同步改文档，别让下一个人踩同样的坑。

## 不能提交的东西

- 任何人的账号、密钥、`.env.local`；
- 未授权的美术/音频/字体素材（当前所有图形与音效都是代码生成或 emoji，保持这样最安全）；
- 带商业 IP 的名称或形象。