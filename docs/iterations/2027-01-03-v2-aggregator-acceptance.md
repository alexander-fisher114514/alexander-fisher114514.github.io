# 规则 v2.0 落地验收记录（2027-01-03）

自写批次按 v2.0 要求，在干净检出独立复算。本节记录命令、结果与留档指纹。

## 一、干净检出

```
git clone --branch eval/v2-aggregator /workspace/project/... /tmp/verify-v2
cd /tmp/verify-v2
```

克隆目录不含工作区未提交内容，`data/models/` 下无 `capability*.json`、`normalized.json`、`rankings.json`、`cards/`。

## 二、独立重算（不调用仓库脚本）

脚本只用 `catalog.json` / `measurements.json` / `pricing.json` / `livebench-tiers.json` 四个原始文件，
自行拼出事实层后与提交的 `model-facts.json` 逐值比对：

- 模型行 29 条，字段 15 个，measurements 414 行，其中缺测 152 行。
- 逐值比对：**0 处不一致**（含 LiveBench 七子项、Arena Elo、AI 十项全能、在线率、吞吐、单任务成本）。
- 档位比对：29 款与 `livebench-tiers.json` 的 `by_model` 完全一致；无实测的 6 款档位为 `null`。
- 上下文窗口比对：与 `catalog.json` 或 `pricing.json` 一致，无漂移。
- 覆盖数自洽：15 个字段的 `coverage` 与实际非空计数全部相等。
- 合成分字段：`capability_score` / `standard_error` / `value_score` / `composite_score` / `normalized_score` /
  `rank` / `rank_low` / `rank_high` / `dual_score` 在事实层中出现 **0 次**。
- `model-facts.json` sha256 前 16 位：`82f024a02dafc32d`。

## 三、干净检出内跑仓库自带检查

| 检查 | 结果 |
|---|---|
| `npm test`（6 组，77 个用例） | 18 / 21 / 13 / 8 / 10 / 7 全通过，fail 0 |
| `npx astro check` | 0 errors，0 warnings，8 hints |
| `npm run build` | 61 页构建成功 |
| `npm run data:validate:dist` | A5 PASS，sources=16 models=29 fact_rows=29 measurements=414 nulls=152 |

## 四、页面逐页检查

`curl` 取 13 个关键路径，全部 200：`/`、`/models/`、`/models/openai-gpt-6-3-astra/`、`/rankings/`、
`/rankings/capability/`、`/rankings/experimental/`、`/rankings/arena-chinese/`、`/rankings/reference/`、
`/rankings/sources/`、`/about/`、`/disclosure/`、`/llms.txt`、`/sitemap.xml`。

正文抽查：模型档案页每行都带来源、版本与日期；缺测字段在「未实测」清单里带 `missing_reason`；
`/rankings/capability/` 为下线说明页并带 `noindex`。

已知非本次问题：本地无头浏览器截图里部分中文字形缺失（未改动的 `/perks/` 同样缺字），属环境字体问题，
`dist` 里的 HTML 文本完整。

## 五、结论

- 规则层面：标尺、权重、题量、门槛、模拟参数一项未改（v2.0 已整体取消这些机制）。
- 数据层面：站内每个数字都能指回上游字段，没有本站计算的分、误差或名次。
- 代码层面：合成层脚本、数据、组件、测试全部删除；守卫测试防止回退。

## 六、第二轮：独立验收退回后的修正（2027-01-03）

独立验收结论为**退回**，范围限于对外声明两处阻断，数据层逐值对账干净（LiveBench 161 格、Arena 中文
408 行全量、Arena Elo 20 款、SimpleQA 128 行全量，0 处不一致）。

### 规则决定（v2.0 → v2.1，只澄清口径）

1. 覆盖率分母固定为「有 LiveBench 实测的 23 款」评测集，页面须写明；分子必须属于同一集合。
   保留 23 款而非改用 29 款，理由：29 款里有 6 款上游根本没有该基准的值，把它们计入分母只会让
   覆盖率变成「本站没测」的同义词，不能反映上游覆盖。
2. 覆盖率百分比一律 1 位小数，避免「70% 却低于 70%」。
3. 集外有值的模型必须点名，不得静默略去。
4. 上站第四条由「许可允许商用」改为「许可允许引用」（本站非商用），属门槛改动，故升版本。
5. 日期取上游记录自身测试日；本站折算字段必须标「本站折算」。
6. 对外文本（`llms.txt`、meta description、搜索索引）纳入守卫。

### 修正清单

| 验收问题 | 处理 |
|---|---|
| 阻断 1 OTIS 19/23、13 款满分 | 按判定表重算为 17/23、12 款满分（70.6%）；FrontierMath 16/23 → 15/23；加测试锁死与 `epoch-coverage.json` 一致 |
| 阻断 2 `llms.txt` 仍写加权综合分 | 全文改写为聚合口径；守卫扫描从 `.astro` 扩到 `.ts`，并加 llms.txt 专项检查 |
| 3 搜索索引旧口径 | 改为「评测口径与来源清单」；同批修掉 `latestHeadline` 的「能力分基线」 |
| 4 关于页 meta description | 改为下游聚合定位 |
| 5 吞吐日期取抓取日 | 改取 `aiarbModel.tested`；同记录字段日期一致性加测试 |
| 6 GLM-5.4 吞吐 67.5 | 重抓上游，取 67.7，日期回到 2026-11-22 |
| 7 单任务成本未标本站折算 | 字段说明写明「api_usd ÷ tasks」；模型页新增「口径」列，模型库新增「字段口径」清单 |
| 8 Arena Elo 未标类别 | 说明改为「text/latest 总榜（overall，未做风格控制），四舍五入到整数」；删掉「含票数与区间」的错误声明 |
| 9 实验性榜范围未写 | 写明「入榜范围＝有 LiveBench 实测的 23 款」，并点名 5 款集外有值模型 |
| 10 模型库排序无标注 | 排序控件标「仅本榜内有效」 |
| 11 关于页「许可允许商用」 | 改为「许可允许引用」 |
| 12 来源页 v1.2 与分母表述、GPQA 70% 矛盾 | 改 v2.1、写明分母含义；百分比 1 位小数（69.6%） |
| 13 AI 十项全能版本 | 改为 2026-12-23 更新 |
| 14 首页同分未并名次 | 并列显示 `#1=`、`#5=` |
| 15 零碎 | 删 `ExperimentalBoardRow.capability_score`；`sources.yaml` 去掉 `radar_axes` 与「禁止混入当前总分」；llms.txt「暂无公开实测」→「未实测」 |
| 16 Epoch 重发包指纹 | 删缓存重下，zip `e2a43035` / 2,554,736 B；92 个基准覆盖与判定逐项未变 |
| 17 models.dev 删除 deepseek 条目 | 重抓后仍从 models.dev 解析到 0.15 / 0.6，与多家上游转售条目一致，仅记录 |

### 本轮自查

- `npm run test`：**83 用例全过**（六组 21 / 21 / 13 / 8 / 12 / 8），比第一轮 77 条新增 6 条：
  llms.txt 专项、字段口径说明、同一上游记录日期一致、参考页数字与判定表一致、覆盖率百分比不矛盾、
  入榜范围与集外点名。
- `npm run check`：0 error；`npm run build`：61 页；`npm run data:validate:dist`：A5 PASS。
- 重抓上游后全站数值变动仅两处：GLM-5.4 吞吐 67.5 → 67.7、Mistral Large 4 在线率 100 → 99.93；
  23 款名单与全部档位未变（xhigh 6 / high 3 / max 14）。

## 七、第二轮退回修正（2027-01-03，规则升 v2.2）

第二次退回仍限数字口径。验收员用 `model_metadata.csv` 的 `model_group` 复算，指出 OTIS 至少 18/23，漏的是 Mistral Large 4。站内三处（页面、`reference-boards.json`、`epoch-coverage.json`）自洽，所以旧守卫测试通过——问题在匹配器，不在数字本身。

### 根因

匹配器拿站内显示名（`Mistral Large 4`）去撞上游 slug，而上游正式型号的 slug 是 `mistral-large-4-0-oss_high`，撞不上；`baseName()` 又只剥一个后缀，`-oss` 留在中间。同族还有 `Mistral Large 4 Preview`（2026-10-06）一组，靠名字更分不清。

### 改法

新增 `scripts/epoch-match.mjs`，判定脚本（`analyze-epoch-benchmarks.mjs`）与展示脚本（`fetch-epoch-display.mjs`）共用同一套对齐：

- 用 `model_metadata.csv` 建 `model_group` 索引，站内 `aliases.epoch` 优先、显示名兜底。
- 同一分组内挑行：档位一致 → 无后缀 → 同组其它档位（记 `effort_fallback` 并标注）；托管商变体（`Kimi K3.1 Pro (Together, max)`）不顶替；`Preview` 组不跨组。
- 命中行落 `model_key` / `group` / `effort` / `tested_at` / `match_note`；缺测落 `missing_detail`，原因分 `no_group` / `no_row` / `provider_only`。

### 数字变化

| 项 | 修前 | 修后 |
|---|---|---|
| OTIS 覆盖 | 17/23（74%） | **18/23（78.3%）** |
| OTIS 饱和 | 12/17（70.6%） | **12/18（66.7%）** |
| OTIS 缺测名单 | 页面只列 4 款 | **5 款列全** |
| SimpleQA 覆盖 | 18/23（78%） | **19/23（82.6%）** |
| GPQA 覆盖 | 16/23（69.6%，理由「低于 70%」） | **17/23（73.9%）**，判定改 `no_spread`（跨度 7.1 点），理由改写 |
| FrontierMath 覆盖 | 15/23（手写） | **15/23（65.2%，两文件并集现算）** |

### 其余

- 46 格日期：LiveBench `browser` / `data_analysis` 从宿主行继承 2026-12-16。旧守卫读 `row.meta`（不存在）所以空跑，改为「有值必须有测试日」+ 按来源分组全量比对。
- 数字不再手写：`src/lib/math-status.js` 现算数学不上榜表，测试禁止数据文件里再出现 `coverage` / `rejected_because`。
- 精度：Arena 中文覆盖、Epoch 判定理由的饱和占比统一 `toFixed(1)`。
- 上游重发：新指纹 `79f18f14…` / 2,554,738 B，8 个文件字节不同（含 `model_metadata.csv` 与 7 个 `_external`），原生基准数值与判定 0 处变化；按 v2.2 第 7 条只记 `zip_republish_log`。
- 价格：models.dev 现价与 12-29 快照不同，按快照展示并标核对日，下次 `data:fetch` 一并更新。

### 本轮自查

- `npm run test`：**86 用例全过**（21 / 21 / 13 / 8 / 15 / 8）。新增：分组匹配（Preview 与托管商变体不顶替）、缺测名单与明细等长、数据文件禁止手写覆盖率、FrontierMath 并集、饱和率 1 位小数。
- `npm run check` 0 error；`npm run build` 61 页；`npm run data:validate:dist` A5 PASS（414 行 / 152 空 / 0 undefined / 0 NaN）。
