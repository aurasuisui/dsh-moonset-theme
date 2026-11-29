# 文档索引

这是 Moonset 主题插件的文档总入口。仓库根还有两份面向使用者的文件：
[README](../README.md)（是什么 / 怎么装 / 怎么用 / 已知边界）与
[CHANGELOG](../CHANGELOG.md)（版本记录）。

## 现在的文档

| 文档 | 一句话说明 | 什么时候读 |
|---|---|---|
| [architecture.md](architecture.md) | 两半区职责、228 个 token 的来源、`theme.register` / `overrideTokens`、自带持久化、首帧注入，以及 **M5.2 的 adopt/再断言**（必读的坑） | 改代码、排查"主题弹回"之前 |
| [palette.md](palette.md) | 16 个源色锚点（浅/深）、A/B1/B2/B3 分类规则、22 条对比度契约的实测值、生成器用法与可复核结论 | 改配色、复核数字、审阅"是不是回落官方色" |
| [compatibility.md](compatibility.md) | 与 catppuccin 的**事实记录**：可同装、互斥掌权（源码位置）、惰性注册、`setTheme` 被包装；结论「同时只让一方掌权」 | 两个主题插件一起装、或用户报告"主题被弹回" |
| [listing.md](listing.md) | **上架记录**：提交到 awesome-dsh-plugin 的 YAML、字段取舍、icon 来源、复现步骤与维护约定 | 修改/复查上架条目 |
| [market-submission.md](market-submission.md) | **上架提报材料**：一句话简介、特性清单、截图清单、权限说明、兼容矩阵、已知限制 | 提交插件市场、或审阅“对外承诺了什么” |
| [backlog-v0.2.md](backlog-v0.2.md) | 0.1.0 已知债收拢成可排期条目：毛玻璃材质插件、环境光晕、正文颜色可调，以及 M5.1/M5.2/M6/M7 留下的技术债 | 排下一版、判断某条限制是不是已知问题 |
| [plans/v0.1.1.md](plans/v0.1.1.md) | 0.1.1 计划（**已结项**）：选中态与选区，含真机首验失败的根因 | 追溯 0.1.1 |
| [plans/v0.1.2.md](plans/v0.1.2.md) | 0.1.2 计划（**已发布**）：环境光晕、三档地面范围、深浅两套色相/强度 | 追溯 0.1.2 |
| [plans/v0.1.3.md](plans/v0.1.3.md) | 0.1.3 计划（**已发布**）：设置区可读性、轨迹步骤行按类型分色 | 追溯 0.1.3 |
| [plans/v0.1.4.md](plans/v0.1.4.md) | 0.1.4 计划（**已发布**）：玻璃材质三面、header 悬浮 | 追溯 0.1.4 |
| [plans/v0.1.5.md](plans/v0.1.5.md) | 0.1.5 计划（**已发布**）：banner 间距、编辑卡、上下文注入、失败色、导航轨染色 | 追溯 0.1.5 |
| [plans/v0.1.6.md](plans/v0.1.6.md) | 0.1.6 计划（**已发布**）：surface 双变量、代码框与卡片同色 | 追溯 0.1.6 |
| [plans/v0.1.10.md](plans/v0.1.10.md) | **当前版本计划**：AI 友好文档、市场截图、设置页署名 | 做 0.1.10 时 |
| [plans/v0.1.7.md](plans/v0.1.7.md) | 0.1.7 计划（**已发布**）：README 八节重写与上架提报材料 | 追溯 0.1.7 |
| [plans/v0.1.8.md](plans/v0.1.8.md) | **当前版本计划**：预览图重拍与配色署名 | 做 0.1.8 时 |
| [probes/v0.1.4-glass-probe.js](probes/v0.1.4-glass-probe.js) | 真机探针：`backdrop-filter` 的 D3（fixed 包含块）与 D4（滚动帧时长），整段粘进 DevTools console | 0.1.4 玻璃面验收、怀疑掉帧时 |
| [plans/v0.1.x.md](plans/v0.1.x.md) | 0.1.x **路线图**（写于 0.1.1 之前，排期已被真机反馈改写；文末有实际排期表） | 看版本脉络，不要按它的里程碑表派工 |
| [plans/v0.1.0.md](plans/v0.1.0.md) | 0.1.0 的**契约存档**：里程碑与出口条件、进度看板、已决与已知债、基线 | 追溯"为什么这么做"、审计原始口径 |

## 怎么读

1. 只是要用：读根 [README](../README.md)，看完就够。
2. 要改代码：先 [architecture.md](architecture.md)，再按改动点看
   [palette.md](palette.md)（改色）或 [compatibility.md](compatibility.md)（共存）。
3. 要审阅/复跑：每个文档的节末都有「证据」或「复核命令」，命令都可离线复现；
   [plans/v0.1.0.md](plans/v0.1.0.md) 是这些结论的原始出处。

## 证据口径

- 文档里的数字都写明**怎么重算**（命令、文件、测试名）。重算不出来的一律标
  「未验证」并指到 [backlog-v0.2.md](backlog-v0.2.md) 的对应条目。
- 0.1.0 的**真机复验已完成**（2026-11-22，桌面壳三态 + 状态行读数），证据是
  [plans/v0.1.0.md](plans/v0.1.0.md) 看板里 M7.1 那行与 [assets/previews/](../assets/previews/) 的三张截图；
  没有真机证据的条目仍按上面那条规则标注。
- 计划里的「已决」与「已知债」正文是冻结的，文档只做引用与展开，不改写它们。
