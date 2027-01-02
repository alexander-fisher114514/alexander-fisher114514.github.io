# 验收记录：交互式对比回归 + 多模态来源复核（2027-01-03）

验收人：OpenHands（本批规则、代码、验收同为一方，故在干净检出独立复算）
被验收提交：分支 `compare-and-multimodal`

## 一、冻结规则未被改动

从干净检出读取 `data/models/capability-board.json`：

| 项 | 值 | 规则要求 | 结论 |
|---|---|---|---|
| 维度权重 | 推理 0.5 / 代码 0.25 / Agent 0.25 | 50/25/25 | 未动 |
| 标尺 | 70–100 / 30–100 / 10–100 | 同 | 未动 |
| 题量 n | 202 / 22 / 18 | 同 | 未动 |
| 梯队门槛 | 0.9 | 同 | 未动 |
| 模拟 | seed 20270101、5000 次、5%–95% | 同 | 未动 |
| `rule_version` | v1.1 | 本批不升版 | 未动 |

## 二、独立重算（不跑仓库脚本，另写公式）

用 Python 从 `measurements.json` 按 `100 × (raw − lower) / (upper − lower)`、截断 0–100、再按权重求和，与 `capability.json` 的 23 款分数逐款比对：**0 处不符**（阈值 0.05）。

## 三、实验性专项榜独立重算

从 `measurements.json` 的 `aiarb_total.source_record.categories` 取 `spatial` / `visual`，按分数降序、同分按模型名：

| 榜 | 覆盖 | 极差 | 中位 | JSON 值 | 行序/名次 | 结论 |
|---|---|---|---|---|---|---|
| spatial_reasoning | 19/23 | 99.4 | 26.5 | 99.4 / 26.5 | 一致 | 通过 |
| visual_practice | 19/23 | 43.1 | 75.0 | 43.1 / 75.0 | 一致 | 通过 |

- 行数、逐行数值、并列名次全部一致，**0 处不符**。
- 两个榜 `counted_in_capability` 均为 `false`，`multimodal_counted` 为 `false`。
- 每行旁列的能力分与 `capability.json` 逐款相等，说明没有另算一套分。
- 缺测 4 款（Claude Opus 5.6、Claude Sonnet 5.6、Kimi K3.2 Flash、Muse Ember 1.1）点名且不占名次。

## 四、名次区间取整

23 款 `rank_low` / `rank_high` 全部为整数，且 `rank_low ≤ rank ≤ rank_high` 全部成立。取整方向为 floor/ceil，区间只会变宽。

## 五、测试与构建

- 干净检出 `npm run test`：23 + 8 + 21 + 11 + 13 + 8 + 10 + 7 = 101 条，0 fail。
- 干净检出 `npm run build`：61 页，`dist/rankings/experimental/index.html` 与 `dist/models/index.html` 正常。
- 浏览器实测（本地 dev）：勾选 2 款后对比面板渲染七项条形与「比首位低 x」；URL `?compare=` 刷新还原；`?sort=cost` 按成本升序且缺成本排最后；清空对比后卡片清空、URL 复位。

## 六、页面口径核对

- `/models/` 对比台写明「条形长度取 LiveBench 原始分，实色三项计入能力分，浅色四项只展示；能力分与误差来自能力主榜，未截断」。
- `/rankings/experimental/` 写明「不进能力分、不参与梯队与名次区间、不画进任何能力图形」，并把四个多模态候选的否掉理由逐条公开。
- 未出现雷达、预设加权分、冠军宣布。

## 七、遗留与说明

- 多模态仍不计分，等出现同时满足覆盖 ≥70%、判分可复现、有误差、许可可引用的来源再评估。
- 本批不涉及数学、事实可靠性两个暂缓项。
