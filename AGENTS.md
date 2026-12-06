# AGENTS.md

> 面向 AI 的操作手册：项目是什么、先读哪三份、出了问题查哪张表、改哪、怎么验证。
> 面向人的使用说明在 [README.md](README.md)，文档总入口在 [docs/README.md](docs/README.md)。
> 本文件里的每条路径与命令都在交付前用 `Test-Path` 与实跑核对过。

## 这是什么

Moonset（月落）是 DeepSeek Harness（DSH）Web GUI 的浅色 / 深色主题插件，npm 包名
`@aurasuisui/dsh-moonset-theme`，MIT 许可。**当前版本看 `package.json` 的 `version`**（不要在本文件里写死，它会过期）。
它向官方主题系统注册 `moonset-light` / `moonset-dark` 两个主题（各 228 个 `--dsw-*` 颜色 token），
再叠一层薄皮肤：选中态与文本选区、环境光晕、工作步骤行配色、玻璃材质、编辑卡 / 代码框 / 交付文件卡的表面色。
它用插件自带的持久化字段加 Host 半区的一次首帧注入，补上「第三方主题 id 记不住」与「首帧闪」两个官方缺口。
整条数据流不联网，皮肤层没有常驻 JS（无事件监听、无 `requestAnimationFrame`、无 observer、无定时轮询）。

## 技术栈

- **TypeScript**：`src/` 下的源码全部是 `.ts` / `.tsx`；没有手写 JS 源码。
- **tsdown**（构建）：`tsdown.config.ts` 产出 Host 半区 `lib/index.js`，`tsdown.client.ts` 产出客户端半区 `lib/client.js`；`lib/` 是构建产物，不进 git，跑一次 `pnpm build` 才有。
- **vitest**（测试）：`vitest.config.ts`，用例在 `tests/` 下的 9 个 `*.spec.ts`。**基线以 `pnpm test` 的实际输出为准**（本文件不写死数字，它会过期）。
- **宿主 plugin 形态**：两半区（Host = node 侧，Client = 浏览器侧），不是独立应用；`package.json` 的 `dsh.bundle.patch` 指向 `cordis.patch.yml`，`dsh.client.platform` 是 `web`。
- 客户端半区里对 `@deepseek-ai/*` 与 `react*` 的引用**只能**是 `import type`，值一律从 `ctx` 取（`tsdown.client.ts` 的 `PLATFORM_MODULES` 把它们外部化）。
- 配色是**生成物**：`themes/moonset-palette.json`（16 个源色）→ `scripts/generate-palettes.mjs` → `src/client/palettes.ts`（228 键 × 浅深两套）。

## 先读这三份

1. [docs/architecture.md](docs/architecture.md) —— **机制**：两半区职责与数据流（§1）、228 个 token 从哪来（§3）、`theme.register`（§4）、`overrideTokens` 跟随层（§5）、自带持久化（§6）、首帧注入（§7）、**adopt() 回声与再断言（§8，必读）**、CSS 注入白名单（§11：§11.3 允许的十类、§11.4 禁止什么、§11.5 新增门槛）。
2. [docs/palette.md](docs/palette.md) —— **配色的数字**：16 个源色锚点（§1）、A / B1 / B2 / B3 分类规则（§2，含 §2.1 的七处 token 覆盖）、22 条对比度契约的实测值（§3）、生成器用法（§5）。
3. [docs/plans/v0.1.x.md](docs/plans/v0.1.x.md) —— **版本脉络**：0.1.x 路线图与跨版本约定（§一 的 P1–P5 五条硬规则）。要查某一版的契约，去 `docs/plans/` 下该版本的计划文件（当前版是 [docs/plans/v0.1.13.md](docs/plans/v0.1.13.md)）。

## 常用命令

在仓库根（`package.json` 所在目录）执行：

| 命令 | 用途 |
|---|---|
| `pnpm test` | 跑全部 vitest；**改动前后条数必须一致**（先跑一次记下基线，不要凭本文件的数字）。 |
| `pnpm typecheck` | 源码侧类型检查（`tsc --noEmit -p tsconfig.json`），退出码 0。 |
| `pnpm typecheck:tests` | 测试侧类型检查（`tsc --noEmit -p tsconfig.vitest.json`），退出码 0。 |
| `pnpm build` | tsdown 出 `lib/index.js` + `lib/client.js`，退出码 0。 |
| `node scripts/generate-palettes.mjs` | 由 `themes/moonset-palette.json` 重生成 `src/client/palettes.ts`；跑完 `git status --short src/client/palettes.ts` 必须为空（幂等）。 |

定位用：单文件或单条断言，`-t` 是 vitest 的子串过滤——`pnpm vitest run tests/skin.spec.ts -t "whitelist budget"`。

审计脚本（都可离线跑）：

| 命令 | 用途 |
|---|---|
| `node scripts/verify-tokens.mjs` | 三方对差（冻结 / 安装态 / 退役）：期望 `missing=0 retired=1 live=228`，退出码 0。 |
| `node scripts/extract-dsw-tokens.mjs` | 只读打开安装态 `app.asar` 重取 `themes/dsw-tokens.json`；**非幂等**（`meta.extractedAt` 每次都变），跑完必须 `git checkout -- themes/dsw-tokens.json`。 |
| `node scripts/coexist-check.mjs` | 与 catppuccin 假宿主共存自检：**6/6 PASS、exit 0**（2026-11-29 修掉陈旧的按钮计数断言后复跑；末行打印设置区结构断言：14 个 button / 主题三选 / 分组标题 5/5）。**可以当门禁**——它红了就说明注册不宽容、层被误删或设置区少了主题三选；背景见 [docs/compatibility.md](docs/compatibility.md)。 |

## 症状 → 文件 → 验证

用法：先在左列找用户的原话，中间列是唯一落点（函数名 / 节号），右列是能判红的命令。

| 用户看到的现象 | 先看哪个文件的哪节 | 用哪条命令验证 |
|---|---|---|
| 主题不生效（设置里选完，界面还是官方色） | `src/client/themes.ts`（`registerMoonsetThemes`）+ `docs/architecture.md` §4 | `pnpm vitest run tests/theme.spec.ts -t "registerMoonsetThemes"` |
| 选完弹回（闪一下、切回官方主题） | `src/client/index.ts`（`handleThemeChange` / `scheduleReassert`）+ `docs/architecture.md` §8.3、§8.4 | `pnpm vitest run tests/echo.spec.ts -t "re-asserts the picked theme"` |
| 首帧闪（启动瞬间先画官方画布） | `src/boot-palette.ts`、`src/client/boot-cleanup.ts` + `docs/architecture.md` §7 | `pnpm vitest run tests/boot.spec.ts` |
| 跟随系统不跟随 | `src/client/themes.ts`（`createFollowLayer`）+ `docs/architecture.md` §5、§6 | `pnpm vitest run tests/theme.spec.ts -t "createFollowLayer"` |
| 选中态没颜色 | `src/client/skin.ts` 的 `colourRules()`（`aria-selected` 等稳定属性）+ `docs/architecture.md` §11.3 第二类 | `pnpm vitest run tests/skin.spec.ts -t "selected-item LABEL"` |
| 文字选区颜色不对 | `src/client/skin.ts` 的 `colourRules()`（`::selection`）+ `docs/architecture.md` §11.1、§11.3 第一类 | `pnpm vitest run tests/skin.spec.ts -t "documentation-site pair"` |
| 轨迹行（工作步骤行）配色不对 | `src/client/skin.ts` 的 `colourRules()`（搜 `data-variant` 的四条类声明块）+ `docs/architecture.md` §11.3 第六类、§11.7 | `pnpm vitest run tests/skin.spec.ts -t "KIND of step"` |
| 地面光晕看不见 | `src/client/skin.ts` 的 `groundRules()` / `glowAlphas()` / `darkGlowAlphas()` + `docs/architecture.md` §11.3 第三类、第五类 | `pnpm vitest run tests/skin.spec.ts -t "M2 地面范围"` |
| 玻璃没效果或点击失灵 | `src/client/skin.ts` 的 `glassRules()` + `docs/architecture.md` §11.3 第七类（P6：材质画在 `::before` 平面）；点击失灵先查选择器里 `#root` 有没有排到相位门之后 | `pnpm vitest run tests/skin.spec.ts -t "material"` |
| 代码框 banner 位置不对 | `src/client/skin.ts` 的 `surfaceRules()`（banner 那条 `top`）+ `docs/architecture.md` §11.8（落差公式 `gap = 空气 + top`） | `pnpm vitest run tests/skin.spec.ts -t "banner"` |
| 导航轨（回合刻度）颜色不对 | `src/client/skin.ts` 的 `railRules()` + `docs/architecture.md` §11.3 第九类、§11.9 | `pnpm vitest run tests/skin.spec.ts -t "rail"` |
| 表面色不对（编辑卡 / 代码框 / 交付文件卡） | `src/client/skin.ts` 的 `surfaceRules()` + `docs/architecture.md` §11.3 第十类、§11.10–§11.12 | `pnpm vitest run tests/skin.spec.ts -t "0.1.6 surface"` |
| 设置区按钮看不清（白底白字、对比度不够） | `src/client/settings-section.tsx`（`ACTIVE_BUTTON_STYLE`）+ `docs/architecture.md` §11.6 | `pnpm vitest run tests/live.spec.ts -t "设置区"` |
| 设置项的默认值或文案不对 | 默认值在 `src/client/skin.ts` 顶部常量（`DEFAULT_GLOW_SCOPE` 等），文案在 `src/client/locales.ts` | `pnpm vitest run tests/skin.spec.ts -t "ships the final defaults"` |
| 插件根本没加载（设置里没有「Moonset 主题」） | `package.json` 的 `dsh.bundle.patch` / `dsh.client.inject`、`cordis.patch.yml` + `docs/architecture.md` §2 | `pnpm vitest run tests/smoke.spec.ts` |

## 发布纪律（2026-11-30 加）

- **push / merge / tag / npm publish 都必须先拿到人的明确口令**，不许因为「改动很小」「应该没问题」就自己执行；
- **纯文档改动不发版**：README / docs / 注释这类不改变 `lib/` 产物的提交，只更新文档，不动 `package.json` 的 `version`；
- 发版才需要同步三处：`package.json` 的 `version`、`CHANGELOG.md` 的新小节、`docs/plans/` 里那一版的看板。

## 改动红线

1. **不改 `src/client/palettes.ts`**：它是 `scripts/generate-palettes.mjs` 的输出，`package.json` 的 `prepare` 钩子会在 `pnpm install` 时重新生成它。改色改 `themes/moonset-palette.json`，或改生成器里的 `TOKEN_OVERRIDES`，然后重新生成。
2. **不用 `[class*=]` 选择器**：宿主类名按构建哈希，只认稳定属性（`data-*` / `aria-*` / `[data-slot]`），判据见 `docs/architecture.md` §11.4。
3. **不写 `!important`**：皮肤表里出现即回退，`tests/skin.spec.ts` 有多条断言钉住这一点。
4. **不给皮肤加常驻 JS**：不装 scroll / resize / rAF / observer 做视觉（`docs/plans/v0.1.x.md` 的 P1）；皮肤只有一次性的样式表重建定时器。
5. **不改 `default` 分支里有契约的默认值**：地面范围「主区」、光晕「开」、浅色「柔和 90%」、深色「夜空蓝 100%」（契约见 `docs/plans/v0.1.2.md`），玻璃「开 12 px」（契约见 `docs/plans/v0.1.4.md`）。
6. **不堆第二张样式表**：要扩就改 `src/client/skin.ts` 的 `skinCss()`（P2）；新增白名单项先过 `docs/architecture.md` §11.5 的门槛。
7. **不放宽测试断言**：测试红了改代码，不改断言；条数基线以改动前那次 `pnpm test` 为准。
8. **不写死颜色**：皮肤里的颜色必须由 `var(--dsw-*)` 混出；例外只有夜空蓝锚点与四个表面 hex，见 `docs/architecture.md` §11.3 第五类 / 第十类。

## 改完怎么复核

四条门禁，全部要退出码 0：

| 门禁 | 命令 | 期望 |
|---|---|---|
| 测试 | `pnpm test` | 全部通过，且条数与改动前一致 |
| 源码类型 | `pnpm typecheck` | exit 0 |
| 测试类型 | `pnpm typecheck:tests` | exit 0 |
| 构建 | `pnpm build` | exit 0 |

外加三条：

1. **皮肤表白名单**：动皮肤 CSS 前读 `docs/architecture.md` §11.4（禁止什么：零布局、不碰宿主 DOM、不加常驻 JS）与 §11.5（新增一项的门槛）；`tests/skin.spec.ts` 的预算断言会直接判红——表长 ≤ `SHEET_BUDGET`、规则数 = `SHEET_RULES`、材质段之外零布局属性、全表无 `!important`。
2. **生成器幂等**：`node scripts/generate-palettes.mjs` 之后 `git status --short src/client/palettes.ts` 输出为空。
3. **改预览图要同步 `screenshots.json`**：`assets/previews/` 里换图、改名或调整展示顺序后，必须同时改仓库根的 [`screenshots.json`](screenshots.json)（市场卡片按它列出的相对路径、按数组顺序展示）；不同步就会让市场卡片显示旧图，或图被丢掉不显示。

## 文档地图

主文档（都在 `docs/`）：

| 文档 | 一句话 | 什么时候读 |
|---|---|---|
| [docs/README.md](docs/README.md) | 文档总入口与读法 | 找某份文档时 |
| [docs/architecture.md](docs/architecture.md) | 两半区、token 来源、注册 / 跟随 / 持久化 / 首帧、§8 adopt 回声、§11 CSS 白名单 | 改 `src/` 前 |
| [docs/palette.md](docs/palette.md) | 16 个源色锚点、A / B1 / B2 / B3 分类规则、22 条对比度实测、生成器 | 改配色、复核数字前 |
| [docs/compatibility.md](docs/compatibility.md) | 与 catppuccin 共存的事实记录（可同装、互斥掌权） | 用户报告「主题被弹回」且同时装了别的主题插件时 |
| [docs/backlog-v0.2.md](docs/backlog-v0.2.md) | 已知债 B1–B28 与「不做的三件事」 | 判断某个限制是不是已知问题、或想改它之前 |
| [docs/listing.md](docs/listing.md) | awesome-dsh-plugin 的上架记录（YAML、字段取舍、复现步骤） | 改上架条目时 |
| [docs/market-submission.md](docs/market-submission.md) | 市场提报材料：简介 / 特性 / 截图 / 权限 / 兼容矩阵 / 已知限制 | 回答「对外承诺了什么」时 |

版本契约（`docs/plans/`，每版一件）：

| 文档 | 一句话 | 什么时候读 |
|---|---|---|
| [docs/plans/v0.1.0.md](docs/plans/v0.1.0.md) | 0.1.0 契约存档：里程碑、出口条件、原始口径 | 追溯「为什么这么做」时 |
| [docs/plans/v0.1.1.md](docs/plans/v0.1.1.md) | 0.1.1 契约：选中态与文本选区（含真机首验失败的根因） | 追溯选中态 / 选区 |
| [docs/plans/v0.1.2.md](docs/plans/v0.1.2.md) | 0.1.2 契约：环境光晕与三档地面范围（默认档在此） | 改光晕 / 地面范围 |
| [docs/plans/v0.1.3.md](docs/plans/v0.1.3.md) | 0.1.3 契约：设置区可读性与轨迹步骤行按类型分色 | 改设置区配色 / 步骤行 |
| [docs/plans/v0.1.4.md](docs/plans/v0.1.4.md) | 0.1.4 契约：玻璃材质三面与 header 悬浮（默认玻璃在此） | 改玻璃 / header 几何 |
| [docs/plans/v0.1.5.md](docs/plans/v0.1.5.md) | 0.1.5 契约：banner 间距、编辑卡、上下文注入、失败色、导航轨染色 | 改 banner / 卡片 / 导航轨 |
| [docs/plans/v0.1.6.md](docs/plans/v0.1.6.md) | 0.1.6 契约：surface 双变量、代码框与卡片同色 | 改表面色 |
| [docs/plans/v0.1.7.md](docs/plans/v0.1.7.md) | 0.1.7 契约：README 八节重写与上架提报材料 | 追溯 README 结构 |
| [docs/plans/v0.1.8.md](docs/plans/v0.1.8.md) | 0.1.8 契约：预览图重拍与配色署名 | 追溯预览图 / NOTICE |
| [docs/plans/v0.1.9-listing.md](docs/plans/v0.1.9-listing.md) | 上架计划：awesome-dsh-plugin 收录（不新发版本） | 查上架流程 |
| [docs/plans/v0.1.10.md](docs/plans/v0.1.10.md) | 0.1.10 契约：AI 友好文档、市场截图、设置页署名 | 追溯 AGENTS.md 与市场截图 |
| [docs/plans/v0.1.11.md](docs/plans/v0.1.11.md) | 0.1.11 契约：文档体系清扫（去腐烂数字、修死链、路线图对齐、发布纪律） | 追溯 0.1.11 |
| [docs/plans/v0.1.12.md](docs/plans/v0.1.12.md) | 0.1.12 契约：一体外壳过渡、云雾 header、输入卡防脏与滚动区柔边 | 追溯 0.1.12 |
| [docs/plans/v0.1.13.md](docs/plans/v0.1.13.md) | 双行无缝外壳、紧凑胶囊 Header 与双圆角工作区卡片 + 三项视觉小修 | 追溯 0.1.13 |
| [docs/plans/v0.1.14.md](docs/plans/v0.1.14.md) | **当前版本契约**：Windows 标题条承接标题/徽章、主区对齐 Tab 与子智能体、品牌淡化、新会话左对齐 | 做 0.1.14 时 |
| [docs/plans/v0.1.x.md](docs/plans/v0.1.x.md) | 0.1.x 路线图：P1–P5 五条硬规则与实际排期 | 判断设计取舍时 |

真机探针（粘进 DevTools console 的整段脚本）：

| 文件 | 一句话 | 什么时候用 |
|---|---|---|
| [docs/probes/v0.1.4-glass-probe.js](docs/probes/v0.1.4-glass-probe.js) | 量 `backdrop-filter` 的 D3（fixed 包含块）与 D4（滚动帧时长） | 玻璃面验收、怀疑掉帧时 |
| [docs/probes/v0.1.5-banner-probe.js](docs/probes/v0.1.5-banner-probe.js) | 量代码框 banner 的粘附落点 | 怀疑 banner 偏移时 |

根目录另两份：[README.md](README.md)（面向使用者：是什么 / 怎么装 / 怎么用 / 已知边界）与 [CHANGELOG.md](CHANGELOG.md)（每个版本交付了什么）。
