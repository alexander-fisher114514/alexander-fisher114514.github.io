# 2027-01-03 · 弃用雷达图，分数收敛到单一来源（规则 v1.3）

## 起因

总指挥复核表现形式时发现两件事：

1. 雷达七根轴里只有推理、代码、Agent 长任务是合格能力维度。Arena 偏好是投票，速度与性价比是规格，多模态 23/23 无数据还占 0.10 权重。混画并按预设加权，等于给不合格维度加分。
2. 页面上有两套分：能力主榜的能力分（绝对标尺、50/25/25、带误差与梯队），和对比台用 `weightedScore()` 算的七维同侪分位加权分（随预设切换）。同一模型两处能差 20 分以上，例如 Claude Opus 5.6 的推理在榜上是 73.7，在档案页上显示 98.2。

只换图形不改这两点，等于什么都没改。

## 动作

| 动作 | 落点 |
|---|---|
| 新增条形图数据底座：LiveBench 七个子项 + 规格成本原值 | `scripts/build-capability-visuals.mjs` → `data/models/capability-visuals.json`（`npm run data:visuals`） |
| 七项条形图：计分三项实色 + 误差条，明细四项浅色，design 标「含模型投票 · 仅展示」 | `src/components/CapabilityBars.astro` |
| 能力-成本散点：x 对数成本、y 能力分、误差棒 | `src/components/CapabilityCostScatter.astro` |
| 档案页 `[04]` 换条形图，`[05]` 换成规格与成本表 | `src/pages/models/[slug].astro` |
| 对比台改为服务端渲染：能力分排行 + 散点 + 规格表，删雷达工作台与预设 | `src/pages/models/index.astro` |
| 首页雷达预览卡换成能力分前列 | `src/pages/index.astro` |
| 关于页公式改成与代码一致，删预设矩阵 | `src/pages/about.astro` |
| 退役 `radar.ts`、`radar-samples.ts`、`radar-weights.json`、`radar-metrics.schema.json`、`weightedScore()` | 删除 |
| 规则升 v1.3，写明理由 | `AGENTS.md` |

## 数据

- 七个 LiveBench 子项在 23/23 款上齐全：browser 跨度 80.0、long_agentic 58.2、coding 46.6、data_analysis 33.4、design 15.8、research 15.4、reasoning 12.6。
- 判分方式按 LiveBench 2.0 官方 `livebench/judges/README.md` 分档：browser / data_analysis / research 确定性；design 含视觉模型投票。
- 散点可画 18 款（同时有单任务成本与能力分）；TTFT 仍 0/23 有值，一律写「未实测」。

## 结论

分数只剩一个来源。这次没有改动标尺、权重、门槛，名次与能力分完全不变；变的是表现形式、「哪些维度有资格出现在同一个图形里」，以及页面上不再有第二套分。

## 校验

- `npm run test`：94 条通过（原 100 条，删掉 7 条雷达几何测试、新增 1 条单一来源守卫与 1 条能力子项口径测试）。
- `npm run check`：0 error / 0 warning。
- `npm run build`：60 页通过，dist 首页与模型页 `radar` 出现次数为 0，档案页七根条形齐全。
