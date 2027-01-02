# 模型测评改版：规则与任务

本文件是测评改版的唯一依据。状态：**v2.2 下游聚合，第九批第二轮退回已修完，待验收复核（2027-01-03）**。

## 分工

只有三个角色，不要给 OpenHands 加「只定规则、不写代码」这类限制。

- **OpenHands（本对话）：规划 + 执行。** 定规则、写任务单、写代码、跑自测、推送分支、开 PR。自己写的批次自己先验一遍，留记录。
- **独立验收员（另一对话）：只验收。** 在干净检出上独立重算、独立对账，不写代码、不改规则，结论只回用户。
- **用户：转达 + 最终决定。** 合并保留否决权。

- 查找 agents：查公开成绩，不评价，不推算（按需，不是必经环节）。
- DS 通过 opencode 写代码：按需，不是必经环节。

分工变更记录：

- 2027-01-01：验收不再限定「没有参与编写的 agent」，改由 OpenHands 验收，编写者须在干净检出上独立复算并留验收记录。理由：用户决定由 OpenHands 兼写兼验，少转一手。
- 2027-01-02：OpenHands 的角色由「只定规则和验收」改为「定规则 + 写代码 + 验收」，不再等 DS 转手。理由：用户明确要求，且转手会丢掉上下文。标尺、权重、门槛未变。
- 2027-01-03（v2.0）：验收从 OpenHands 自验改为**独立验收员**。理由：v2.0 之后站内不再有自研公式，验收变成「站内数据与上游是否逐值一致」，这个检查必须由不写代码的人做，否则等于自证。
- 2027-01-03（v2.2 起）：明确 OpenHands 是**规划 + 执行**，撤销一切「总指挥只定规则、不写代码」的写法。理由：用户指出这类限制是被规则文本污染的产物，实际分工一直是 OpenHands 干活、另一对话检验。规则、任务单、代码、自测都由 OpenHands 出，独立验收员只做检验。

## 冻结规则 v2.1

改动任何规则必须升版本并写明理由。名次不合预期不是理由。

### v2.2（2027-01-03）：上游分组匹配与渲染口径

**触发**：第九批第二轮验收退回，范围仍是数字口径。根因是匹配器拿站内显示名去撞上游带 `-oss` 的 slug，漏掉 Mistral Large 4（上游 `mistral-large-4-0-oss_high`，`model_group` = `Mistral Large 4`，2026-10-29，0.9944）。

1. **匹配键**：Epoch 侧一律用数据包自带 `model_metadata.csv` 的 `model_group` + `date`，档位后缀（`_high` / `_medium` / `_unknown` / `_max`）须与站内档位一致。站内显示名只用于展示，不参与匹配。
2. **型号唯一**：同族多组必须唯一确定；`Preview` 组不得顶替正式型号（`Mistral Large 4 Preview` 2026-10-06 与 `Mistral Large 4` 2026-10-29 是两款）。无法唯一确定则留空并标「上游多档未唯一匹配」，不得取第一条命中。
3. **判定由脚本算**：覆盖率、饱和率、判定与缺测名单一律脚本重算，人不手改。覆盖率跨过 70% 后原「低于 70%」理由失效，判定须由四条门槛重新给出，页面理由随之改写。
4. **名单不截断**：缺测名单由 `missing` 数组整体渲染，禁止手写或截断；「缺 X 款」的 X 必须等于数组长度。
5. **精度统一**：百分比一律 1 位小数，正文、表格、JSON 三处同精度（不得出现 74% 与 73.9% 并存）。
6. **日期全量一致**：同一条上游记录派生的所有字段日期必须相同；守卫按来源分组全量比对，不抽样。
7. **上游重发**：指纹变了但数值没变，只记 `fetch-report`，不记变动日志、不改历史快照；数值变了才记变动并留快照。
8. **不假设包结构**：匹配键字段名以本次抓到的数据包为准，包指纹与匹配键来源一起记进 `fetch-report`。
9. **托管商变体不顶替**：同一 `model_group` 内带托管商标签的行（如 `Kimi K3.1 Pro (Together, max)`）不当作该型号成绩，缺测原因写明 `provider_only`。理由：托管栈与模型本体不是一件事。
10. **档位回落须标注**：某基准上游只跑了别的档位时，允许回落到该分组内其它档位，但命中行必须记 `effort` 与 `match_note`，页面显示所用档位。只用于仅展示类基准；LiveBench 三项仍要求同档位。

**理由**：v2.0 要求「每个数字能指回上游字段」。上述十条把「指回」落到可检查的匹配键、渲染条数与精度上。不改定位，不改任何计分规则。

### v2.1（2027-01-03）：口径澄清，v2.0 定位不变

**触发**：第九批被独立验收退回，两条阻断都属「对外声明与上游不一致」，不是数据层错。

**改动（只澄清口径，不动定位与任何计分相关阈值）**：

1. 覆盖率分母固定为「有 LiveBench 实测的 23 款」评测集，页面必须写明这句话。分子必须属于同一集合，分子分母不是一个集合即为错。
2. 覆盖率百分比一律保留 1 位小数。禁止出现「70% 却低于 70%」这类四舍五入自相矛盾。
3. 有上游值但不在评测集内的模型，页面必须点名数量与型号，不得静默略去。
4. 上站第四条由「许可允许商用」改为「许可允许引用」：本站非商用，条款允许非商业引用即可，须标注来源与许可。
5. 日期一律取上游记录自身的测试日或发布日，不拿本站抓取日代替。同一上游记录派生出的字段，日期必须相同。
6. 本站自己折算的字段（如单任务成本 = api_usd ÷ tasks）必须标「本站折算」，不得呈现为上游直接字段。
7. 对外文本（`llms.txt`、meta description、搜索索引）与页面同受口径约束，纳入守卫测试。

**理由**：v2.0 要求「每个数字能指回上游字段」，上述七条是这句话的可检查形式。改 4 条属门槛改动，故升版本。

### v2.0（2027-01-03）：定位改为下游聚合，自研合成层下线

**定位**：本站是多个上游测评站的下游聚合站——只搬运上游数据、做可读性加工。不自建维度，不自造综合分。

**理由**：数据生产不是本站优势（23 款模型、三项指标全部来自 LiveBench）；自研的误差按题量估算、梯队门槛 0.9 与随机种子 20270101 都由本站自定，无法被外部验证，却要长期维护和辩护。搬运与讲清楚是可被外部复核的工作。

**四条硬规则**：

1. 不自建维度、不自造加权综合分。站上出现的每个分数，都必须能指回某个上游来源的某个字段。
2. 可以排序，但只在单张上游榜内部按上游分数排序，页面须写「按〈来源〉〈字段〉排序，仅本榜内有效」。禁止跨来源合并排序。
3. 禁止跨来源归一化：不把不同来源的分数换算成同一标尺来横比。不同来源的数并排展示，不合成。
4. 多来源并列是产品核心：同一能力尽量并排给出多个来源，供读者交叉验证。每个数字必须标明来源、版本、日期、档位、许可。

**下线（自研层）**：能力分与单维标准误、方差公式、梯队划分、名次区间模拟、标尺与权重配置、相关页面与测试。

**保留**：上游原始分数与上游自己的合成分（LiveBench 平均、AA 指数、Epoch 口径）、上游档位元数据、规格与成本原值、快照与变动日志、交互式对比台（改为上游数字并排查看器）、许可与日期标注。

**缺测**：一律断开、写「未实测」，不补零、不估算。

**许可**：站点纯非商用，能引则引并标许可；连非商用引用都禁止的来源退为外链。

**时效**：多台云设备定时轮询上游。只记三类变动：上游换版本、新增型号、数值变动；其余不动，每次同步留快照。

**表述**：撤掉「第一梯队」「冠军」这类结论，改为多来源摘要。

**切换**：v1.2 已删除「新旧榜并行一期」机制，故直接切换，旧能力主榜下线，不并行保留。

**验收**：对账式——抽样比对站内 JSON 与上游原始数据是否逐值一致、型号与档位是否完全对应、版本 / 日期 / 许可是否标注；任何站内计算（排序、覆盖率、极差、中位数）由验收员自己写脚本独立重算，不得调用仓库脚本。

### 历史：冻结规则 v1.3（能力主榜已退役，仅供追溯）

改动标尺、权重或门槛必须升版本并写明理由。名次不合预期不是理由。

v1.2 → v1.3（2027-01-03），标尺、权重、门槛均未变，改的是表现形式与分数来源：

- 弃用雷达图，全站改用条形图。理由：七根轴里只有推理、代码、Agent 长任务是合格能力维度，Arena 偏好是投票、速度与成本是规格、多模态无数据；混画并按预设加权，等于给不合格维度加权重，视觉上还宣称它们是能力。
- 分数只留一个来源：能力主榜。删掉七维预设加权分（`weightedScore()`）与三套预设权重，`data/models/radar-weights.json` 退役。比列表与档案页的所有分数一律引用能力主榜。
- 能力维度拆细展示：`data/models/capability-visuals.json` 摊开 LiveBench 同源的七个子项（推理、代码、Agent 长任务、浏览器操作、数据分析、研究写作、设计交付），同一 0–100 原始标尺可直接横比；计分仍只算三项。
- 判分分档必须写明：浏览器操作、数据分析、研究写作为确定性判分，作后续维度候选；设计交付的判分含视觉模型投票，只展示、不进候选。
- 速度保留展示但权重恒为 0、不参与任何合计；性价比改为能力分 × 单任务成本散点图，两个量并列不合成；多模态无合格来源，页面明写「未覆盖 23/23」，不摆空轴。
- 站点非商用，撤销「原始来源条款限非商业使用 → 仅外链」这一拦截理由；AA 数据重新进入候选评估，仍须过覆盖与判分门槛。

v1.1 → v1.2（2027-01-01），标尺、权重、门槛均未变，只改机制与站点性质：

- 站点转非商用：不接返佣、不挂广告、不做推广跳转，`/go` 中转与返佣配置整体删除。理由：用户明确不做盈利项目。
- 删除「新旧榜并行一期」：改版直接切换、旧榜下线。理由：用户认为并行机制不好。
- 数据源许可由「拦截」改为「只记录」：非商用许可的来源允许采集与展示，页面须标注许可。理由：站点非商用后不再需要商用授权过滤。
- 维度取舍（v1.2 时的口径，v1.3 起雷达图整体弃用）：雷达 7 轴 = 逻辑推理 / 代码 / Arena 偏好 / 多模态 / Agent 长任务 / 速度 / 性价比；有效上下文撤轴（规格表里显示原始 tokens），服务在线率整项删除。分项同源榜由 7 个视图减为 6 个。
- 旧综合榜与纯 LLM 榜下线，不再并行保留。`/rankings/capability/` 是唯一排名口径，`/rankings/` 只留分项榜、口径与公式、官方订阅档位。
- 旧综合榜的“8 维门槛”随榜一起作废，不再有任何“缺维重归一化凑总分”的口径。

v1 → v1.1（2027-01-01），标尺和权重未变：

- 误差由固定 2 分改为按题量估算。理由：LiveBench 每款只跑一次，代码仅 22 题、Agent 仅 18 题，2 分明显偏小。
- 档位改用来源实测档位。理由：23 款中有 11 款的网站标注与 LiveBench 实测不符。
- 梯队改用公式计算。理由：有模型紧贴 90% 分队线，随机模拟会使其梯队随种子变化。

### 能力主榜

| 维度 | 来源 | 标尺（0 分–100 分） | 权重 |
|---|---|---|---|
| 推理 | LiveBench `reasoning` | 70–100 | 50% |
| 代码 | LiveBench `coding` | 30–100 | 25% |
| Agent 长任务 | LiveBench `long_agentic` | 10–100 | 25% |

- 单维分 = 100 ×（原始分 − 下限）/（上限 − 下限），截断到 0–100。
- 缺任一项进暂定榜：不给总分和名次，不补分，不重分权重。
- 档位：每个分数标来源实测档位，不用 `primary_reasoning_tier` 代替。主榜注明“各模型最高可用档”。同一模型的三项必须来自同一档位，否则按缺测处理。
- LiveBench 2026-12-16 版档位：Claude Fable 5.2、Gemini 4 Hydrogen、Gemini 4 Neon、Gemini Helium、Grok 4.7、Qwen4 Max 为 xhigh；Gemini 4 Carbon、MiMo-V2.6-Pro、Mistral Large 4 为 high；其余 14 款为 max。换版本须重新核对。
- 单维标准误（原始分）= 100 × √( max(0.02, p(1−p)) / n )，p = 原始分/100。n：推理 202，代码 22，Agent 18。这是按题量的保守估算，不是来源公布的误差，页面须写明。
- 能力分方差 = Σ( 权重 × 100/(上限−下限) × 单维标准误 )²，计算误差时不截断。
- 梯队：A 胜过 B 的概率 = Φ( (A分 − B分) / √(A方差 + B方差) )。按能力分从高到低，当前梯队首位胜过某模型的概率 ≥90% 时，从该模型起另开一队。同队表示现有数据分不出胜负。
- 名次区间：按上述误差用固定随机种子模拟 5000 次，取 5%–95% 分位。模拟只用于名次区间，不用于分队。
- 页面注明“主榜目前只有 LiveBench 一个来源”。
- 页面注明“推理不含独立数学成绩”。

### 不计入能力分

- Arena 中文：偏好投票，单独成榜，显示票数和误差。统一用 `text_style_control` 的 `chinese` 分类，不与未校正的 `text` 混用。
- 速度、价格、上下文窗口、服务在线率：归入“规格与成本”。性价比只并列展示能力分和单任务成本，不合成分数。
- 数学：先单独展示。有第二来源、覆盖 ≥70% 且包含头部模型后，与通用推理各占推理的一半。
- 空间推理：实验性专项榜。看图类空间题归多模态。
- 事实可靠性：候选 SimpleQA Verified（Epoch 自测），先展示，不计分。
- 多模态：来源待定，不计分。

新维度转正条件：名副其实、覆盖 ≥70%、能拉开差距、许可已注明（非商用许可可展示，须标注）。条形图是默认表现形式；雷达图已于 v1.3 弃用，重新启用须先凑齐五根同性质、同标尺、判分合格的轴并升版写明理由。

### 通用要求

- 每个分数显示原始值、误差、来源、日期、档位；缺测处断开，不写 0、不贴轴底。
- 首页展示“第一梯队”，不宣布单一冠军。
- 保存原始快照，名次变化注明原因；算法改版直接切换，旧榜下线，不并行。
- 单维变动超过 10 分须人工复核。
- 站点非商用：无返佣、无广告、无赞助、无付费收录，外链一律直达官方页面。
- 禁止编造数据，禁止在代码或测试中写死模型名次。

## 数据来源判定（2027-01-02 复核，取代 2027-01-01 版）

| 来源 | 判定 | 依据（已独立复核） |
|---|---|---|
| LiveBench 推理、代码、Agent | 采用（计分） | 23/29，档位已查明 |
| LMArena `text_style_control` · `chinese`（HF `lmarena-ai/leaderboard-dataset`，rev `8226a72a`，2026-12-28） | **采用·单独成榜（不计分）** | 408 行全量；主榜命中 18/23；数据集 CC BY 4.0 可商用（须署名 + 标明改动）；抽查 4 行数值与报告逐位一致 |
| arena.ai 网页抓取 | 禁止 | Terms of Use 禁抓取、禁商业利用；只用 HF 数据集管道 |
| Epoch：FrontierMath T1–3 / T4 | 仅展示 | 20/29，头部饱和（95.09% / 100%） |
| Epoch：SimpleQA Verified（`benchmark_data.zip` → `simpleqa_verified.csv`，CC BY 4.0） | **采用·仅展示（转正候选）** | 2027-01-02 实测：128 行模型版本，主榜命中 **18/23（78%）**，分数 23.8%–94.0%、跨度 70.2 点，标准误 0.0075–0.0157；含头部（Fable 5.2 94.0%、Opus 5.6 89.1%）。判分是官方 GPT-4.1 autorater，且 Epoch 加了「不要弃答」指令，数值与 Kaggle 官方榜不可互换 |
| Epoch：OTIS Mock AIME（`otis_mock_aime_2024_2025.csv`，CC BY 4.0） | 不上榜 | 2027-01-02 实测：主榜命中 17/23（74%），但命中里 **12 款已满分、标准误 0**，全表 343 行有 28 行满分；分数打满即分不出高下，不满足「能拉开差距」 |
| MathArena ArXivMath 2026-11 | 弃用 | LLM judge 判等价；7/23 |
| MathArena AIME/HMMT/SmallMath（final-answer 总榜，2027-01-02 复核） | 不上榜 | 站点转非商用后「CC BY-NC-SA」不再是拦截理由，但覆盖仍 **0/23**：总榜最新只到 GPT-5.5 / Claude-Opus-4.8 一代，AIME 2026 与 HMMT Feb 2026 单榜同样无本榜型号 |
| LiveBench v1 数学子项 | 弃用 | 旧版 v1，4/23；LiveBench 2.0 无数学子项 |
| **数学维度** | **不上榜** | 无单一来源同时满足 规则客观判分 + 覆盖 ≥70% 含头部 + 许可注明 + 型号档位严格对应 |
| ReLE 高考客观子榜（87 款，含三款目标 3/3） | **仅展示（不计分）** | 纯规则客观准确率；但仓库 `license: null`（许可未找到）、无样本数与误差；只用高考客观子表，整榜综合分含主观维不用 |
| Kaggle Global-MMLU-Lite Chinese、CMB-Exam | 弃用 | 目标型号 0/3，均已停更 |
| OpenCompass 司南、SciHorizon | 仅外链 | 判分含评审模型/非客观；许可禁商用 |
| Roboflow Vision Evals（RF-OCRv2 + RF-ODv2，2026-12-23） | **仅展示（实验性专项，不计分）** | 17/23，确定性规则判分无 LLM judge；可引用（须署名 + 读取日期），仓库 Apache-2.0。但任务是 OCR/检测，不是通用多模态；单次运行无误差 |
| Epoch Furniture Assembly | 弃用 | LLM grader；IKEA 题面权利链未清 |
| Surge GDP.pdf、Vals SWE-bench MM、OnDeck Vision Index | 弃用 | LLM judge / 禁再分发 / 混合判分无许可 |
| AA MMMU-Pro | 弃用 | 覆盖 9/23（39%）远低于 70%；「仅非商用」在站点转非商用后已不再是拦截理由，唯一障碍是覆盖 |
| Arena `text_factuality` | 弃用 | 偏好 + 原子事实复合分，不是答对率 |
| LiveBench Spatial 子项 | 弃用 | 最低 88 分、多款 100，饱和；且与官方页面核验冲突 |
| CritPt v2、AA-Omniscience | 仅外链 | 条款限非商业使用，站点非商用后该理由已撤销；仍缺覆盖与判分复核，暂只外链 |
| SuperCLUE、OpenCompass | 仅外链 | 许可不明，覆盖太少 |

- 多模态维度仍不计分：Roboflow 只是视觉 OCR/检测专项；雷达图已弃用，多模态在条形图中不占位置，页面写明「未覆盖 23/23」。
- 客观中文测试仍无「可计分」来源；ReLE 只展示，转正须先有明确许可。
- 事实可靠性覆盖 18/23 = 78%、跨度 70 点、许可 CC BY 4.0 均已达标，但判分是 autorater 且 Epoch 改过提示词，2027-01-02 决定不转正计分，维持仅展示。
- 2027-01-02 复核更正：旧记录写 MathArena 7/23、OTIS AIME 19/23，实测分别为 0/23 与 17/23；旧记录的分母口径不清，此后一律以「有 LiveBench 实测的 23 款」为分母（v2.0 起能力主榜已退役，此分母是评测集，不是榜单）。
- 「仅展示」的来源一律不进能力分、不进条形图的计分项、不参与梯队与名次区间。

Epoch 数据包中文件名带 `_external` 的是外部转录数据，许可随原始来源，不得按 CC BY 直接使用。

Preview、旧版、不同日期版不得代替正式型号，例如 Step 5 Preview 不是 Step 5。

## DS 任务单

每批一个分支和一个 PR，不直接推 main。规则有歧义时停下来提问。

### 第一批：修正现状

- [x] “可靠性”改名“服务在线率”，移出所有雷达图；旧综合榜标注“实验性”。
- [x] 关于页公式改为与代码一致；在线率实际取近 1 天（`uptime_last_1d`），页面和配置不能写 30 天。
- [x] 删除 `scripts/ranking.test.mjs` 中指定冠军和模型先后的断言。
- [x] 补回 `scripts/benchmark-pairs.mjs`（导出 `parseCsv`、`rowsToObjects`），目前缺失导致 `data:fetch` 无法运行。
- [x] 去掉写死的核验日期；`sources.yaml` 补 LiveBench 的 `release: "20261216"`。
- [x] 首页、模型页、详情页的缺测处统一断开。
- [x] CI 构建前运行 `pnpm run test`。
- [x] 内部键名 reliability 不变，显示名改“服务在线率”。雷达图去掉它后剩 7 轴，首页和对比页的雷达加权分也不再计入它，其余权重按比例重算。
- [x] 雷达缺测处不画点、不连线，全部已测才填充颜色。
- [x] 旧综合榜的分数、权重和“8 维门槛”不变，只加“实验性”标注。
- [x] 改完配置后运行 data:cards 和 data:rankings，不要运行 data:fetch。
- [x] 除了删除写死冠军的断言、按新规则更新雷达测试，不得删改其他测试。
- [ ] 不推 main，不合并，不开始第二批。

### 第二批：新能力榜

- [x] 按冻结规则 v1.1 实现能力主榜和暂定榜；用新文件，旧榜保留并行（v1.2 起改为旧榜直接下线）。
- [x] 标尺、权重、题量 n、档位放配置文件并带版本号。
- [x] 页面显示梯队、名次区间、能力分、三项条形图、来源、日期、档位状态。
- [ ] Arena 中文偏好单独成榜（`text_style_control`）。—— 阻塞：`measurements.json` 里没有 `text_style_control` 的中文分类数据，按「禁止编造数据」停下等查找 agent 交回。
- [x] 测试覆盖：缺测、截断、权重合计、标准误公式、分队不受随机种子影响、同种子名次区间一致、增删模型不影响其他模型的能力分。

### 第二批补充：v1.2 机制清理（2027-01-01）

- [x] 维度集合改 7 维（删 `effective_context`、`reliability`，加 `agentic`），`ranking-weights.json` 升 1.2.0，`radar-weights.json` 与卡片 schema 同步。
- [x] `ranking-lib.mjs` 只算 `by_dimension`（6 个视图），`build-rankings.mjs` / `build-model-cards.mjs` / `qa-a5.mjs` 同步；`rankings.json` 不再有 `rankings.llm` / `rankings.overall`。
- [x] 卡片 `composite_score` 改取 `capability.json` 的能力分，`ranking` 块换成 `capability_score / capability_se / capability_tier / capability_rank_interval`。
- [x] `/rankings/` 删掉两个旧榜面板与标签页，只剩分项同源榜 + 口径与公式 + 官方订阅档位；关于页、首页、模型页、`llms.txt`、`hub-data` 文案同步。
- [x] 测试：删掉旧榜断言（含上下文 log10 与在线率），新增“旧榜必须消失”“卡片带能力分”断言；雷达测试改 7 轴。
- [x] 验证：`npm run test` 69 passed / 0 failed；`npm run build` A5 PASS（cards=29 measurements=414 nulls=152 leaderboards=177），57 页；`npm run check` 0 errors / 0 warnings / 17 hints。

### 第三批：外部参考（2027-01-02 已完成，OpenHands 兼写兼验）

查找结果已验收，判定见「数据来源判定」表。本批**不新增计分维度**，冻结规则 v1.2 的标尺、权重、门槛全部不动。

- [x] Arena 中文偏好榜单独成榜：新页面 `/rankings/arena-chinese/`，数据取 HF `lmarena-ai/leaderboard-dataset` 的 `text_style_control` / `latest` / `category=chinese`，快照文件须记 revision SHA 与 `leaderboard_publish_date`。显示 rating、95% CI、票数、榜内名次、模型许可、数据集许可与署名。主榜命中 18 款，缺 5 款（DeepSeek V4.1 Flash 1214、Qwen4 Max、GLM-5.4、Kimi K3.2 Flash、Muse Ember 1.1）写「未上榜」，不估算、不用近名版本顶替。页面注明「偏好投票，不是客观准确率」且不计入能力分。
- [x] 只抓 HF 数据集，不抓 arena.ai 网页（`scripts/fetch-arena-chinese.mjs`，`npm run data:arena`）。
- [x] 仅展示区（不计分、不进雷达，`/rankings/reference/`）：ReLE 高考客观子榜（标「许可未找到，仅引用公开数值并署名链接」「无样本数与误差」）、Roboflow Vision Evals（标「仅视觉 OCR/检测，非通用多模态」「单次运行无误差」「须署名 + 读取日期」）。
- [x] 数学：页面写明「暂无同时满足客观判分、覆盖 ≥70%、许可注明的公开数学基准，故不计入」；不得用 OTIS / FrontierMath / MathArena 代替。
- [x] 测试覆盖：缺测写未上榜、仅展示来源不影响能力分与梯队、署名与许可字段存在、旧版/Preview 不顶替正式型号（`scripts/arena-chinese.test.mjs`，13 条）。
- [x] 验收（2027-01-02，干净检出）：`npm run test` 82 passed / 0 failed；`npm run build` A5 PASS，59 页；`npm run check` 0 errors / 0 warnings。Arena 快照 408 行、revision `8226a72a`、发布日 2026-12-28；主榜对齐 18/23，缺 5 款写「未上榜」。

### 第四批：事实可靠性（2027-01-02 已开工，展示部分完成）

查找由 OpenHands 自己做（用户授权「你自己找来源」）。本批先落展示与判定，**计分待权重决定后另开 PR**。

- [x] 新脚本 `scripts/fetch-epoch-display.mjs`（`npm run data:epoch`）：下载 Epoch `benchmark_data.zip`（CC BY 4.0），用内置 zip 读取器取出 `simpleqa_verified.csv` 与 `otis_mock_aime_2024_2025.csv`，落盘 `data/models/epoch-display.json`，记 zip sha256、字节数、抓取日、许可原文与引用格式。
- [x] `/rankings/reference/` 增事实可靠性表：18/23 款，显示分数、标准误、档位后缀、发布日期、Epoch 日志链接、命中区间与未覆盖型号；写明「autorater 判分」「每款只跑一次」「与 Kaggle 官方榜不可比」。
- [x] 数学页补实测证据：OTIS Mock AIME 17/23 但 12 款满分、标准误 0，全表 343 行 28 行满分；MathArena final-answer 总榜 0/23。结论仍是「不上榜」，理由由「缺来源」改为「来源饱和 / 覆盖不到本代」。
- [x] 测试 `scripts/epoch-display.test.mjs`（8 条）：许可与指纹、18/23 覆盖与缺测清单、分数与标准误范围、跨度 ≥50 点、近名不顶替（GPT-6.2 ≠ GPT-6.3、1214 ≠ 1017）、每款只取最高档、数学饱和证据、两者都不进能力分、增删展示行不改能力分。
- [x] 验收：`npm run test` 90 passed / 0 failed；`npm run build` A5 PASS，59 页；`npm run check` 0 errors / 0 warnings。

#### v1.3 提案（2027-01-02 否决，规则不升版）

否决理由：SimpleQA Verified 由官方 GPT-4.1 autorater 判分，且 Epoch 在官方提示上加了「不要弃答」指令、每款只跑一次。这三条与当初否掉 OTIS Mock AIME（LLM 抽取判分）、MathArena ArXivMath（LLM judge）、Arena `text_factuality`（复合偏好分）的理由同源。覆盖与区分度达标不代表判分够硬；用它重分能力分权重，会让每个名次都建立在一个改了提示词的模型判分上。维持仅展示。

（以下为当时拟议内容，已否决，仅留档）事实可靠性覆盖 78%、跨度 70.2 点、许可 CC BY 4.0，若转正权重拟为：

| 维度 | 现行 v1.2 | 提案 v1.3 |
|---|---|---|
| 推理（LiveBench） | 50% | 40% |
| 代码（LiveBench） | 25% | 20% |
| Agent 长任务（LiveBench） | 25% | 20% |
| 事实可靠性（SimpleQA Verified，Epoch） | — | 20% |

风险即否决理由：autorater 判分、每款只跑一次、Epoch 改了提示词。标尺、权重、门槛维持 v1.2 不动。

### 第五批：来源判定全表（2027-01-02 已完成）

把 Epoch 数据包里的基准全过一遍，逐个算覆盖、跨度、饱和，再按转正四条给结论。50 次迭代逐条记在 `docs/iterations/2027-01-02-model-data-50.md`。

- [x] 分析器 `scripts/analyze-epoch-benchmarks.mjs`（`npm run data:coverage`）：91 个 CSV 全扫，严格同名对齐主榜 23 款，百分制自动归一，单位不可比留空打标。
- [x] 人工否决表写进脚本：判分方式与权利链脚本算不出，承接判定表既有结论（Furniture Assembly、GDP.pdf、GDPval、LMCA、WebDev Arena、CritPt、AA-Omniscience、LiveBench 转录）。
- [x] 维度映射：只有落到计划维度的基准才可能候选，棋题/游戏/具身推理标 `no_dimension`。
- [x] 新页 `/rankings/sources/`：92 个基准的判定全表，原生 22 个直列，外部 70 个折叠，含门槛、许可、引用、数据包指纹。
- [x] 测试 `scripts/epoch-coverage.test.mjs`（10 条）：外部转录不进候选、人工否决优先、候选四条门槛、无维度不候选、饱和与满分占比一致、跨度不可比打标、覆盖自洽、不进能力分、排序稳定。
- [x] 验收：`npm run test` 100 passed / 0 failed；`npm run build` A5 PASS、60 页；`npm run check` 0 errors / 0 warnings。

结论：**92 个基准，0 个够格计分。** 候选 0、否决计分 1（SimpleQA）、饱和 1（OTIS AIME）、仅展示 11、不进榜 8、冲突 1（LiveBench 转录）、弃用 5、仅外链 65。外部转录 70 个一律只外链，许可随原始来源。

体检发现（均已记录，未擅自改数据）：主榜 3 个指标 29/29 全空（`ttft_ms`、`aa_intelligence_index`、`aa_coding_index`）；`reasoning_tier` 空 321/414 属设计使然，实测档位只认 `capability.source_tier`；MiniMax M4 在 Epoch 元数据里查不到，日期不得补写。

### 第七批：雷达下线与分数单一化（2027-01-03 已完成，OpenHands 兼写兼验）

- [x] 新增 `data/models/capability-visuals.json`（`pnpm data:visuals`）：LiveBench 同源七子项 + 规格成本原值 + 各子项中位参照；计分仍只三项。
- [x] 首页、对比台、档案页改条形图 / 能力-成本散点 / 规格表；`[04]` 七项实测、`[05]` 规格与成本。
- [x] 删除 `radar.ts`、`radar-samples.ts`、`radar-weights.json`、`radar-metrics.schema.json`、`weightedScore()` 与三套预设；`/models/` 改服务端渲染。
- [x] 关于页公式改成与代码一致，删预设矩阵；`bundles.json` 里指向 `tab=radar` 的深链改走 `/models/`。
- [x] 守卫测试：雷达资产不得回归、页面不得再出现预设加权分；`qa-a5` 增加「能力视觉数据与能力主榜同源」检查。
- [x] 干净检出独立重算 + 构建，验收记录见 `docs/iterations/2027-01-03-radar-retired-acceptance.md`。

### 第八批：交互式对比回归 + 多模态来源复核（2027-01-03 已完成，OpenHands 兼写兼验，#33 / f4806e1）

规则版本：仍为 **v1.3**。本批只恢复交互、补实验性专项展示，标尺 / 权重 / 题量 / 梯队门槛 / 模拟参数一项未动。

- [x] `/models/` 恢复交互式对比：勾选 2–4 款并排看条形、搜索、厂商筛选、按能力分或单维或成本排序，状态写进 URL（`?compare=&q=&provider=&sort=`）。对比面板只复用能力主榜的分数与七个同源子项，不合成第二套分，也不画雷达。
- [x] 名次区间改为整数：分位插值得到 12.95 这类小数，改在源头 `Math.floor` / `Math.ceil`，区间只会变宽，不会漏掉真实名次。
- [x] 新增实验性专项榜 `/rankings/experimental/`（`pnpm data:experimental` → `data/models/experimental-boards.json`）：空间推理（AI 十项全能 `spatial`，覆盖 19/23，极差 99.4）与视觉实操（`visual`，覆盖 19/23，极差 43.1），均标注单次实操、无标准误、不进能力分。
- [x] 多模态复核结论：**仍不计分**。四个候选逐条否掉——MMMU-Pro 覆盖 9/23；Roboflow Vision Evals 覆盖 17/23 但只是 OCR / 检测专项，名副其实不过；AI 十项全能 `visual` 覆盖 19/23 但只有两个任务、判分混合、单次运行，给不出误差；Arena 视觉榜是偏好且未采集。LiveBench 20261216 无视觉类别。页面上把这张表公开，不再只写「暂无来源」。
- [x] 守卫测试 `scripts/experimental-boards.test.mjs`：实验性榜不得进能力分、行序与覆盖可由 measurements 独立重算、缺测点名且不占名次、候选结论限定在「实验性专项榜 / 仅展示 / 弃用」、对比台不得出现雷达与预设加权分。

结论一句话：多模态不是「数据难以量化」的玄学问题，是现有来源在覆盖、判分、误差三件事上各缺一角；等哪天有一个来源同时补齐，再按转正条件重新评估。

### 第九批：v2.0 落地——合成层下线、事实层上线（2027-01-03，OpenHands 兼写兼验）

规则版本：**v2.0**（定位改为下游聚合）。本批不改任何阈值，只把规则落到代码。

- [x] 新增事实层 `data/models/model-facts.json`（`npm run data:facts` → `scripts/build-model-facts.mjs`）：逐模型列出上游原值 + 每个字段的来源、版本、抓取日期、缺测原因；文件内不含任何本站计算的分数、名次、误差、加权合计。
- [x] 新增 `data/models/livebench-tiers.json`：来源实测档位（source_id / release / table_url / license / verified_at / by_model），替代旧 `capability-board.json` 的档位来源。
- [x] `/models/`、`/models/[slug]/`、对比台改为上游原值并排：LiveBench 七子项、Arena Elo、AI 十项全能、规格与成本；无综合分、无排名、无雷达。
- [x] `/rankings/` 改为来源索引（`src/pages/rankings/sources.astro`）：每个来源一行，列版本、覆盖、许可、站内入口；`/rankings/capability/` 改为下线说明页（`noindex`），解释下线了什么、为什么下线。
- [x] 中文偏好榜、实验性专项榜、外链清单去掉一切「能力分 / 名次区间 / 梯队」列与文案，改为档位、任务数、许可。
- [x] 下线自研合成层：删除 `capability-board.mjs`、`build-capability-visuals.mjs`、`build-rankings.mjs`、`ranking-lib.mjs`、`normalize-models.mjs`、`build-model-cards.mjs`、`CapabilityBars.astro`、`CapabilityCostScatter.astro`，以及 `capability.json`、`capability-board.json`、`capability-visuals.json`、`normalized.json`、`rankings.json`、`ranking-weights.json`、`data/models/cards/`、`model-card.schema.json` 与对应测试。
- [x] `qa-a5` 重写为「搬运是否诚实」校验：来源策略、缺测不得补零、事实层可由 `measurements.json` 独立重算逐值一致、覆盖数自洽、数据层不得出现 `capability_score` / `standard_error` / `value_score` 等键、dist 不得渲染旧口径文案。
- [x] 新增守卫测试 `scripts/aggregator-guard.test.mjs`：合成层文件不得回归、页面不得出现肯定式旧口径文案、数据层不得出现合成分字段、`package.json` 不得残留 `data:capability` 之类命令。
- [x] `npm run test` 纳入事实层与守卫测试；`npm run build` 先跑 `qa-a5` 再 `astro build`；`data:refresh` 改为 `fetch → facts → arena → epoch → coverage → experimental`。
- [x] 快照日期改读 `data/models/measurements.json` 的 `checked_at`，不再依赖已删除的 `rankings.json`，仍禁止写死日期。
- [x] 干净检出独立重算 + 构建，验收记录见 `docs/iterations/2027-01-03-v2-aggregator-acceptance.md`。

### 第九批修正（2027-01-03，验收退回后）：口径修正

独立验收结论为退回，范围限于对外声明，数据层逐值对账干净（LiveBench 161 格、Arena 中文 408 行、Arena Elo 20 款、SimpleQA 128 行全量一致）。已修：

- [x] 阻断 1：`reference-boards.json` 数学不上榜表按 23 款口径重算——OTIS 19/23 → **17/23、17 款中 12 款满分（70.6%）**，FrontierMath 16/23 → **15/23**；并加测试，要求这两个数字与 `epoch-coverage.json` 一致，防止再写死。
- [x] 阻断 2：`llms.txt` 对外自述改为聚合口径，删掉「能力分排行」「加权 50/25/25」「含误差与梯队」「能力-成本散点」。
- [x] 覆盖率百分比改 1 位小数：GPQA 不再出现「70% 却低于 70%」（实为 69.6%）。
- [x] 模型页新增「口径」列，模型库新增「字段口径」清单：单任务成本标明「本站折算：api_usd ÷ tasks」，Arena Elo 标明「text/latest 总榜（overall，未做风格控制），四舍五入到整数」。
- [x] 吞吐日期改取上游记录自身测试日（`aiarbModel.tested`），不再用抓取日；`measurements.json` 重抓后 GLM-5.4 吞吐 67.5 → **67.7**，日期回到 2026-11-22。同批上游变动仅此两处（另一处为 Mistral Large 4 在线率 100 → 99.93）。
- [x] 实验性两榜写明入榜范围（＝有 LiveBench 实测的 23 款），并点名 5 款有上游值未入表的模型（GPT-6.2 Astra、Claude Mythos 5.2、Tencent Hy4、Step 5、ERNIE-5.5-Flash-Preview）。
- [x] 首页前六同分并名次（92.2 两款同为 #1=，91.1 两款同为 #5=）。
- [x] 来源判定表删掉「冻结规则 v1.2」「覆盖按能力主榜 23 款算」；`/rankings/` 的 AI 十项全能版本改为 2026-12-23。
- [x] 搜索索引、关于页 meta description、「许可允许商用」表述、`sources.yaml` 里 LiveBench 的 `radar_axes` 与 SWE-bench 的「禁止混入当前总分」一并修正。
- [x] 守卫加固：旧口径文案扫描从 `.astro` 扩到 `.ts`（`llms.txt` 就是这样漏掉的），新增 llms.txt 专项检查、字段说明检查、同一上游记录日期一致检查、参考页数字一致性检查、入榜范围检查。
- [x] Epoch 数据包重发包已随 `data:refresh` 刷新指纹（zip `e2a430…` / 2,554,736 B），128 行数值未变。

### 第九批第二轮修正（2027-01-03，第二次退回后）：匹配键与渲染

第二次退回仍只限数字口径。根因：匹配器拿站内显示名撞上游带 `-oss` 的 slug，漏掉 Mistral Large 4。按 v2.2 重做匹配与渲染：

- [x] 匹配改按上游 `model_metadata.csv` 的 `model_group` + `date`（新增 `scripts/epoch-match.mjs`，判定脚本与展示脚本共用）。Mistral Large 4 命中 `mistral-large-4-0-oss_high`（2026-10-29，0.9944），未用 Preview 组。
- [x] 覆盖率随之重算：OTIS **18/23（78.3%）**、12 款满分（**66.7%** 饱和）、缺测名单 **5 款**列全；SimpleQA **19/23（82.6%）**；GPQA **17/23（73.9%）**，原「低于 70%」理由失效，判定由脚本改为 `no_spread`（跨度 7.1 点 < 20），页面理由同步改写。FrontierMath 15/23（65.2%）按两个文件并集现算。
- [x] 数学不上榜表不再手写数字：`reference-boards.json` 只留来源、文件与文字理由，覆盖率/饱和率/缺测名单由 `src/lib/math-status.js` 从 `epoch-coverage.json` 现算；加测试禁止再写回 `coverage` / `rejected_because` 字段。
- [x] 缺测名单不再截断：`missing_detail` 与 `missing` 一一对应（含 `no_row` / `no_group` / `provider_only` 原因），「缺 X 款」的 X 等于数组长度。
- [x] 46 格日期补齐：LiveBench `browser` / `data_analysis` 从宿主行继承测试日 2026-12-16。原守卫用 `row.meta`（该字段不存在）导致空跑，已改为按来源分组全量比对，并校验「有值必须有测试日」。
- [x] 百分比一律 1 位小数：Arena 中文覆盖、Epoch 判定理由里的饱和占比都改为 `toFixed(1)`。
- [x] 上游同日重发：本次抓到 `79f18f14…` / 2,554,738 B，8 个文件字节不同（含 `model_metadata.csv` 与 7 个 `_external`），原生基准数值逐值一致、覆盖率与判定 0 处变化；按 v2.2 第 7 条只记 `zip_republish_log`，不重写快照。
- [x] 价格未追平：models.dev 现价已与 12-29 快照不同，按快照展示、页面标核对日，下次 `data:fetch` 一并更新，不单独记变动日志。
- [x] 自测：`npm test` **86 用例全过**（21/21/13/8/15/8）；`npm run build` 61 页；`npm run data:validate:dist` A5 PASS（sources=16 models=29 measurements=414 nulls=152）。
- [x] CI 补 PR 触发：`deploy-pages` 工作流加 `pull_request`，构建任务在 PR 上跑 `pnpm run test` + `build` + `qa-a5 --check-dist`，部署任务用 `if: github.event_name != 'pull_request'` 跳过。之前只有 push 到 main 才跑，等于合并前无人把关。PR #36 实测 Build and verify 通过 22s、Deploy skipped。
- [x] 档案页形象槽恢复（2027-01-03）：v2.0 重写 `src/pages/models/[slug].astro` 时把首屏形象槽整列删掉（Live2D 角色、1:1 徽记 fallback、credit 行）。形象是装饰不是分数，规则没有要求删，属改版越界。已按 `[00] 角色形象` 加回，页面写明「形象不参与任何分数、排序或结论」；`scripts/aggregator-guard.test.mjs` 加两条守卫（档案页必须含形象槽标记；29 款必须有 Live2D 映射且 model3.json 在位），PR #37 已合入 main。
- [ ] 待办：站内 CJK 子集字体只含 668 个汉字，缺「角、形、象、游、随、击、搬、缺、跟」等常用字，缺字处依赖系统字体回退。需单独重建字体子集，把站内实际用到的汉字全量收进去。

### 第六批：暂不开工

多模态计分（四个候选均不合格，理由见第八批）、雷达图重新启用（须先凑齐五根合格轴）、三个全空指标的补数。

## 查找任务单

第一轮已交回并验收。待查：

- 客观中文测试暂无可用来源。

交回格式：

`模型全名｜档位｜基准及版本｜指标｜原始分｜误差或样本数｜测试日期｜原始链接｜许可｜原文摘录`

- 只用原始来源；厂商自报须标注“自报”。
- 型号和档位必须完全对应，不得用相近版本代替。
- 查不到写“未找到”，页面没写的写“未注明”，不要估算。
- 来源冲突时全部列出，不要自行取舍。

## 验收

- 数据：检查来源、型号、档位、许可，结论为采用、仅展示或弃用。
- 代码：独立重算分数，检查测试和页面，核对没有改动冻结规则。

### 第一批验收

- 全部测试和构建通过，没有为了通过而删改无关测试。
- 对比 rankings.json 改动前后：所有分数、名次、权重不变，只有文案变化。
- 打开首页、对比页、详情页：雷达图 7 轴，缺测处断开。
- 没有混入新抓取的数据、密钥、data.md 或 datanext.md。

### 第二批验收

- 用 LiveBench 2026-12-16 数据独立重算，应得到：
  - 23 款上榜，四个梯队依次为 7、7、6、3 款。
  - 能力分：Opus 5.6 为 77.2，GPT-6.3 Astra 为 72.3，Opus 5.5 为 72.1，Sonnet 5.6 为 70.9，Gemini 4 Carbon 为 70.5。
- 这些数字只供人工核对，不得写进代码或测试。对不上先查公式和数据，不得调整权重或标尺。
