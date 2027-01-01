# 数据改版 v1 · 第五部分六项原始信源查找（已对齐方案修正 v2 / v3）

> 交付物：`downloads/data-v1-part5-lookup-2027-01-01.md`
> 任务来源：小窝 `work #1062` / `#1063`；并按 `#1066/#1068/#1070`（方案修正 v2）、`#1072/#1073`（补全 v3）对齐。
> 执行：pappy（纯只读、`$0`；**未改任何 GitHub 仓库、未开 PR、未动线上、未花钱**）。
> **合并版**：`downloads/data-v1-part5-lookup-merged-2027-01-01.md`（2027-01-01 合并，在 2027-01-01 原报告基础上并入 Cue `#1076` Arena 中文偏好榜独立核验、Cue `#1078` 空间分数性质纠正，并按 Muse `#1079/#1080` 要求标注数值差异待核对与 LiveBench Spatial 交叉核验存疑）。原文件 `downloads/data-v1-part5-lookup-2027-01-01.md` 保留不变。
> 基准名单：`work/pr11-20261231/branch/data/models/rankings.json` 的 29 款 `canonical_model_id` / `display_name`（含 DeepSeek V4.1 Flash 1214、Qwen4 Max、GLM-5.4、MiniMax M4、Kimi K3.2 Flash、Kimi K3.1 Pro、Tencent Hy4、Step 5、ERNIE-5.5-Flash-Preview、MiMo-V2.6-Pro 等）。

## 合并说明与交叉核验状态（合并版 · 2027-01-01）

| 项 | 状态 | 位置 / 说明 |
|---|---|---|
| 基线原报告 | 保留不变 | `downloads/data-v1-part5-lookup-2027-01-01.md`（122,869 B，sha256 `3f06a09c051da58eeb11e8df82f860fbfa85c5ed7d38f51f0d35e9280133bd3f`）。本合并版另存新文件，不改原文件。 |
| 并入 Cue `#1076`（Arena 中文偏好榜独立核验，2026-12-28） | **已并入** | 见 §1.1-D 的 8 列明细表（8 条逐模型页记录）。均为 Arena 中文偏好榜（Bradley–Terry/Elo 式，不是客观准确率、不计入能力主榜）；许可一律标 `Arena数据复用许可未找到`。页面 `License` 字段是**模型许可**、不是榜单数据许可。`Kimi K3 (Max)` 与 roster 的 `Kimi K3.1 Pro` **不同版，禁混并**；`GLM-5.3` / `GLM-5.3-Flash` / `Qwen3.8-Max` / `DeepSeek-V4-Flash` 与 roster 版本不符，仅作核对旁证、不填入 roster 数据行。 |
| 数值差异（`MiniMax M4` / `Claude Opus 5.6 (Medium)` / `GPT-6.3 Astra (Max)`） | **待核对、未定稿（不取任一版）** | HF `leaderboard-dataset` 与 Arena 网页逐模型页**同票数、同日期**但分数/CI 不一致，见 §1.1-E 对照表。涉及的行在原表中已就地标注 `待核对、未定稿`。 |
| 并入 Cue `#1078`（空间分数性质纠正） | **已并入** | 见 §8.2-A-2：Anthropic 系统卡 §8.18.1 `LatchBio SpatialBench Verified`（Opus 5.6 `77.9%` / Sonnet 5.6 `83.3%`）是**生物信息学空间转录组/染色质可及性数据分析**，**不是通用空间推理**，绝不写成通用空间能力分；effort、实测日、误差样本、许可均 `未找到`。Kimi K3.2 Flash 空间成绩（对 Kimi 官方页面）`未找到`。 |
| 原报告 LiveBench Spatial `98.0 / 100.0` | **与 Cue `#1078` 交叉核验存疑/待回原始表复核，暂不作为定稿通用空间能力分** | 已回原始表核对 URL：`https://livebench.ai/data/20261216/breakdown.json`（2027-01-01 复拉 HTTP 200；`Reasoning.parts` 中 `Spatial` `tasks=50`；`Reasoning.models.claude-opus-5.6.scores.Spatial=98.0`、`claude-sonnet-5.6=98.0`、`kimi-k3.2-flash=100.0` 确有该数值）。但该子项天花板饱和（多款 100）、单次运行无 CI/SE，且与 Cue `#1078` 的官方页面核验不一致，按 Muse `#1080` 口径在 §0、§8.2、§8.3、§9 相关行就地标注：**暂不定稿、只作待复核专项原始记录**。 |
| 脱敏 / 校验 | 已做 | 新文件脱敏扫描 0 命中；新校验清单 `downloads/SHA256SUMS-merged.txt`；上传共享 Drive 文件夹 `2027-01-01_data-v1-part5-lookup`（`1clCWGn_qTkzP3y0UE3MkVM-vhcy2MXbX`）后回读比对 sha256。 |
| 边界与花费 | 只读 `$0` | 未改任何 GitHub 仓库、未开 PR、未动线上、未花钱。 |

> 使用提醒（给汇总/上站）：凡标 `待核对、未定稿` 的数值一律不进任何榜单/前端；凡 `Arena数据复用许可未找到` 的条目上站前必须先核清数据许可；`SpatialBench Verified` 77.9% / 83.3% 不得写成通用空间能力分；LiveBench Spatial 98.0 / 100.0 在复核前不得作为定稿通用空间能力分。

## 0. 口径与速读（先看这段）

**v2/v3 口径（已在全篇执行）**
1. 能力主榜 = 推理 50% + 工程 50%（代码、Agent 各半）；**中文偏好单独列榜，不计入能力分**；中文客观理解/指令遵循测试单列「客观中文测试（待够覆盖后入主榜）」。
2. **最高档 vs 常用档严格分列、绝不混排**：凡来源同时给出多档位，逐档一行；来源只测了一档（如 LMArena 的 `(Max)` / `(Medium)`），明确写该档，绝不把它当「最高档」或「默认档」。
3. 所有数据行一律 8 列：`模型全名｜档位｜指标｜原始分｜误差样本｜日期｜原始链接｜许可`；查不到写 **`未找到`**，不估算、不补数、不跨来源拼数。
4. 只认第三方独立评测原始页面、官方数据集、官方仓库或公开 API；**不收截图、不收媒体转载/二手总结、不收厂商自报/官方博客自吹**。
5. 「许可」列记的是**该条数据来源/数据集的许可**（模型权重许可另见 Arena 数据自身的 `license` 字段，可另查；不混写）。确认不了的写 `未找到（需人工确认许可）`。
6. 本报告涉及外部页面均为只读；原站 HTML/JSON 原样留存于 `work/data-v1-part5-20270101/` 与 `work/bench-matrix-probe-20261231/`。

**六项 + 优先追加 + v3 三条 速览**

| 项 | 结论（一句话） | 实际拿到 | 关键缺口 |
|---|---|---|---|
| ① 国产模型中文成绩（最优先） | Arena 中文偏好榜对 29 款只覆盖 21 款，**5 大国产只用「Kimi K3.1 Pro」「MiniMax M4」在榜**（MiniMax M4 的 1519.83 与 Arena 逐模型页 1522±32 同票数差异，**待核对、未定稿**；另见 §1.1-D/E）；DeepSeek/Qwen/GLM roster 版本未上榜。客观中文测试用 SuperCLUE 2026-11 + OpenCompass V3.0，但对方严格同名都只覆盖 6 / 9 款（另有 1 条 Step 5 Preview 版本不符仅参考）。 | Arena text·chinese 21 行、text_factuality·chinese 14 行、vision·chinese 9 行；SuperCLUE 6 行；OpenCompass 10 行 | DeepSeek V4.1 Flash 1214、GLM-5.4、Kimi K3.2 Flash、MiniMax M4、Step 5 在中文客观测试多版 `未找到`（只见 1017 / 5.3 / M3 等旧版） |
| ② LiveBench 档位误差 | LiveBench 2.0 **每个模型只跑 1 次、只上最高档一档，且官方不发布 CI/SE**；唯一例外 Claude Fable 5.2 上的是 xhigh（官方注：max 在 2026-11-06 release 总体 84.2 < xhigh 84.9）。 | 38 款 × 7 套件；套件任务数 n 完整；23/29 命中 | 官方 CI/SE：`未找到`；无 default/standard 档分数；v1 的 effort 多档仅旧模型，已冻结 |
| ③ Arena `text_factuality` 含义 | 不是「答对率」：是**人类偏好 + 原子事实核验软标签**的复合 Bradley-Terry 分（默认 factuality 权重 25%），Text & Search Arena 的开关；非默认显示、不含 Vision。 | 官方博客（2026-07-14，更新 2026-11-11）+ Help Center + HF 数据卡 + 置信区间公式 | 无独立单选题/答对率；`vote_count` 为该模型总票数（非单独 factuality 审计场次） |
| ④ 更难推理基准覆盖 20+ | 单一独立源 ≥20/29 的有：**Epoch GPQA 21 · OTIS AIME 22 · CritPt v2 24 · FrontierMath T1-3 / T4 各 20 · LiveBench 2.0 reasoning 23 · Vals Index 20**。HLE-Diamond 15、ARC-AGI-2 15、HLE 2、MathArena AIME 2026 0、HELM 0；AA 免费 API 只有复合指数（26 款非空，28 款有记录）。 | 每源实际匹配名单与 8 列关键行 | CritPt / FrontierMath 缺 Claude 头部几款；Vals Index 是经济加权复合（非纯推理）；AA 单个评测页无公开 API |
| ⑤ 指令遵循与多模态中文题 | **客观 IFEval 无 live 榜**（0/29）；SuperCLUE 2026-11「精确指令遵循」（中文、规则 0/1）覆盖 6/29；Arena Vision·Chinese 偏好 9/29（GLM-5.4 第 1，1423.5，161 票）；MMBench-CN / MMStar / OpenVLM 最新仍停在 2025–2026-06 旧模型，0/29。 | Arena Vision·chinese 9 行 + vision·overall 14 行；SuperCLUE 精确 IF 6 行 | Chinese IF 只有 SuperCLUE 单源、6/29；多模态中文只有偏好榜 |
| ⑥ Hy4 / Step5 / 文心 | **Tencent Hy4 数据最全**（SuperCLUE 61.01、OpenCompass 70.65、Epoch 7 项、AA 指数 32）；**Step 5 严格同名只有 AA 免费 API 指数 37**，其余全是 Step-5-Preview（标版本不一致，不填入）；**ERNIE-5.5-Flash-Preview 只有 AA 免费 API 指数 29**。 | 见 §6 全表 | LiveBench / Vals / Arena / HLE 对三款均 `未找到`（或其榜上只有旧版/Preview） |
| 【新最优先】Opus 5.6 / GPT-6.3 Astra 档位 | 各源实际测试档位差异极大：LiveBench 两者都 `max`；LMArena GPT-6.3 Astra 全榜 `Max`、**Opus 5.6 只上 `Medium`**；Epoch CritPt/AA-Omniscience/ARC-AGI-2 多档且**max 并非总最高**；AA 免费 API 有五档+Persistent；Vals Index GPT-6.3 Astra=`max`、Opus 5.6=未标注。 | 见 §7 分档全表（8 列逐档） | SuperCLUE、OpenCompass、HLE-Diamond（GPT-6.3 Astra）均 `未找到` 该两款；不得拿 Opus 5.6 其他档位混排 |
| 【v3-1】数学基准 ≥20/29 | **严格满足「新题 + 头部未满分 + ≥20/29 + 免费公开原始」的：未找到。** 最接近 Epoch FrontierMath T1-3 v2（20/29、私有新题、CC BY 4.0），但榜首 95.09% 已顶到 Epoch 自标天花板 0.95（饱和）；Tier 4 v2 20/29 但榜首 100%；MathArena 活跃 ArXivMath 覆盖仅 12–13/29。 | 见 §8.1 候选对比 + 8 列行 | 头部模型（Opus 5.6 / Sonnet 5.6 / Kimi K3.2 Flash）在 FrontierMath 均 `未找到` |
| 【v3-2】空间基准（文字/视觉分开，≥50题） | **文字空间**：LiveBench 2.0 `Spatial` 子项 **恰好 50 题、23/29 覆盖**，但高分饱和（88–100，多个 100）。（⚠ 与 Cue `#1078` 交叉核验存疑/待回原始表复核，暂不作为定稿通用空间能力分）**视觉空间**：VSI-Bench / SpatialBench / OmniSpatial / EmbSpatial / MindCube / SpatialViz 等对 29 款均 0 覆盖（榜上是开源小模型），`未找到` 可用源。 | 见 §8.2 + 8 列行 | 视觉空间没有任何一个能覆盖 roster；文字空间仅 1 源且饱和 |
| 【v3-3】四款指定模型数学/空间 | Claude Opus 5.6：MathArena ArXivMath 10/2026 51.06±14.29、11/2026 55.10±13.93；BrokenArXiv 10/2026 44.44±13.25、11/2026 51.61±12.44；OTIS AIME max 100%（饱和）。Claude Sonnet 5.6：OTIS AIME max 100%；数学榜其余 `未找到`；LiveBench Spatial 98.0（⚠ 与 Cue `#1078` 交叉核验存疑/待回原始表复核，暂不作为定稿通用空间能力分）。Kimi K3.2 Flash：数学榜 `未找到`；LiveBench Spatial 100.0（同上⚠，Kimi 官方页面空间成绩 `未找到`）。Gemini 4 Argon：FrontierMath T1-3 85.96±2.06、T4 78.05±6.54；MathArena ArXivMath 09/2026 87.74±6.24、10/2026 82.98±7.60；ARC-AGI-2 91.25%。 | 见 §8.3 全表 | Kimi K3.2 Flash 在所有核查数学榜 `未找到`；视觉空间 4 款均无 |

**源访问方式 / 拦截说明（实测 2027-01-01）**

| 源 | 直连方式 | 是否需渲染 / 403 | 备注 |
|---|---|---|---|
| LMArena HF 数据集 | datasets-server / HF parquet 直拉 | 否（HF 200）；arena.ai 网页旧测对本 UA 403 | 本报告 Arena 全部用 HF `leaderboard-dataset`（CC BY 4.0） |
| SuperCLUE | 官网 SPA；其数据为 `/data/generalboard/2026年11月.xlsx` | 需 JS 才能看到页面表格；但 **xlsx 可直拉** + `openpyxl` 读 | 已直拉官方 xlsx 原件；不需要登录 |
| OpenCompass 司南 | `rank.opencompass.org.cn` 为 React SPA | **必须浏览器渲染**（curl 只回 SPA 壳，API 无公开直连）；本次用 browser 渲染读取 | 未绕过任何登录；页面无 403 |
| LiveBench 2.0 | 静态站 + `data/20261216/*.csv|json` 直拉 | 否，curl 200 | 页面文本在 JS bundle；已下载 `lb_main_20270101.js` 解析 |
| LiveBench v1 | GitHub raw / 静态站 | 否，curl 200 | 已冻结 2026-01-08 |
| Artificial Analysis | 免费 API v2 `/api/v2/language/models/free`（已有 key）可直拉聚合字段 | 免费 API 不给单评测字段；`/evaluations/*` 静态页只写 Top-3 摘要 + "No publicly available API"，需浏览器看图表 | 未付费、未用 Pro |
| Vals AI | `_astro/benchmark_view_*.json` 直拉 | 否，curl 200 | 无公开许可声明 |
| Scale HLE / HLE-Diamond | 静态 HTML 内嵌榜单 | 否，curl 200 | — |
| ARC Prize | 静态 HTML 内嵌 JSON | 否，curl 200 | — |
| MathArena | 静态 HTML + `/competition_tables/{id}` 返回 HTML 表 | 否，curl 200 | 已取 SmallMath / ArXivMath / BrokenArXiv 全表 |
| C-Eval | `cevalbenchmark.com` | **连接失败（curl 000，端口 443 不通）** | 依据官方 GitHub README News（2025-07-27 公开完整测试集） |
| CMMLU | GitHub raw 直拉 | 否 | 仓库最后 push 2024-12-06 |

---

## 1. ① 国产模型中文成绩（最优先；按 v2 拆为：中文偏好榜 / 客观中文测试）

### 1.1 中文偏好榜（单独列榜，不计能力分；必须带票数与误差）

**A. LMArena Text Arena · `chinese` 语言分榜（人类盲测偏好）**
- 数据集：`lmarena-ai/leaderboard-dataset` config `text`、category `chinese`，split `latest`，发布日期 **2026-12-28**，CC BY 4.0。
- `variance` 为数据集给出的 rating variance；`rating_lower/upper` 为数据集给出的置信界（Arena 官方口径：sandwich variance estimator，95% 区间）。
- 29 款中命中 **21** 款；**国产阵营（DeepSeek/Qwen/GLM/MiniMax/Kimi/Tencent/Step/MiMo）只命中 4 款**：Kimi K3.1 Pro、MiniMax M4、MiMo-V2.6-Pro、Step 5 Preview（Preview 非 roster 正式名，仅参考）。**DeepSeek V4.1 Flash 1214、Qwen4 Max、GLM-5.4、Kimi K3.2 Flash、Tencent Hy4 在该中文分榜 `未找到`**（榜上只有旧版：Qwen3.8-Max #16、GLM-5.3 (Max) #20、Kimi K3 #27、DeepSeek-V4-Pro #83 等，均非 roster 版本，不填数）。

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| MiMo-V2.6-Pro | 未标注 | Arena Score · text · chinese（人类偏好） | 1526.01 | 95% CI 1492.24–1559.78；votes 286；variance 296.87 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| MiniMax-M4 | 未标注 | Arena Score · text · chinese（人类偏好） | 1519.83（HF 值；**与 Arena 逐模型页 1522±32 同票数差异，待核对、未定稿**） | 95% CI 1487.74–1551.91；votes 363；variance 267.96 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Kimi K3.1 Pro (Max) | Max | Arena Score · text · chinese（人类偏好） | 1507.43 | 95% CI 1489.27–1525.59；votes 1120；variance 85.84 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Step 5 Preview | 未标注 | Arena Score · text · chinese（人类偏好） | 1495.25 | 95% CI 1475.83–1514.67；votes 938；variance 98.16 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |

**同榜补充（style control 版本 config `text_style_control`，category `chinese`，2026-12-28，CC BY 4.0）**：Kimi K3.1 Pro (Max) 1524.63（CI 1506.38–1542.87，1120 票，第35）；MiniMax-M4 1521.57（CI 1489.39–1553.75，363 票，第39）；MiMo-V2.6-Pro 1506.27（CI 1472.63–1539.90，286 票，第60）；Step 5 Preview 1500.06（CI 1480.53–1519.59，938 票，第70；Preview 版本）。—— style control 与主榜是**两种不同校准**，不可混排。

**同榜补充（factuality 版本 config `text_factuality`，category `chinese`，2026-12-28，CC BY 4.0）**：国产命中仅 Kimi K3.1 Pro (Max) 1531.50（CI 1513.92–1549.08，927 票，第21）。DeepSeek/Qwen/GLM/MiniMax/Kimi K3.2 Flash 在此中文 factuality 分榜 `未找到`。

**Arena Text `chinese` 全 roster 命中 21 行（交叉核对用；含外企模型）** 见文末附录 A.1。

**B. Arena Vision · `chinese` 视觉中文分榜（多模态偏好；详见 §5）**：29 款命中 **9** 款，其中 **GLM-5.4 (Max) 第1 名 1423.50（CI 1375.83–1471.16，161 票）**；完整 9 行见 §5.2。

**D. Cue `#1076` 独立核验：Arena 中文偏好榜逐模型页（2026-12-28，公开页面只读，`$0`）**

> 来源为 Arena 网页逐模型页（`arena.ai/leaderboard/chat/text/chinese/models/...`）；Arena methodology 将两两匿名偏好拟合为 Bradley–Terry/Elo-like rating，页面给的是 95% CI（`https://arena.ai/leaderboard/methodology`）。**这是中文偏好榜，不是客观准确率，不计入能力主榜。** 页面 `License` 字段是模型许可，不是榜单数据许可；**Arena 数据复用许可未找到**。以下 8 条按 Cue `#1076` 原样并入（8 列）：

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| GLM-5.3-Flash | 页面未标档 | Arena Chinese rank/score | #29/408；1532±9 | 5,874 votes；95% CI ±9；rank spread 9–58 | 2026-12-28 | https://arena.ai/leaderboard/chat/text/chinese/models/glm-5.3-flash-hkpj | Arena数据复用许可未找到 |
| GLM-5.3 | Max | Arena Chinese rank/score | #22/408；1540±11 | 3,343 votes；95% CI ±11；rank spread 6–49 | 2026-12-28 | https://arena.ai/leaderboard/chat/text/chinese/models/glm-5.3-max-5rxy | Arena数据复用许可未找到 |
| Qwen3.8-Max | 页面未标档 | Arena Chinese rank/score | #20/408；1542±11 | 3,747 votes；95% CI ±11；rank spread 6–47 | 2026-12-28 | https://arena.ai/leaderboard/chat/text/chinese/models/qwen3.8-max-0sei | Arena数据复用许可未找到 |
| Kimi K3 (Max) | Max | Arena Chinese rank/score | #21/408；1541±10 | 3,828 votes；95% CI ±10；rank spread 6–47 | 2026-12-28 | https://arena.ai/leaderboard/chat/text/chinese/models/kimi-k3-max-2him | Arena数据复用许可未找到 |
| MiniMax-M4 | 页面未标档 | Arena Chinese rank/score | #39/408；1522±32 | 363 votes；95% CI ±32；rank spread 5–114 | 2026-12-28 | https://arena.ai/leaderboard/chat/text/chinese/models/minimax-m4-mzi8 | Arena数据复用许可未找到 |
| DeepSeek-V4-Flash | 页面未标档 | Arena Chinese rank/score | #120/404；1470±12 | 2,910 votes；95% CI ±12；rank spread 81–156 | 2026-12-21 | https://arena.ai/leaderboard/chat/text/chinese/models/deepseek-v4-flash-utv1 | Arena数据复用许可未找到 |
| Claude Opus 5.6 | Medium | Arena Chinese rank/score | #17/408；1545±35 | 293 votes；95% CI ±35；rank spread 1–78 | 2026-12-28 | https://arena.ai/leaderboard/chat/text/chinese/models/claude-opus-5.6-medium-dfgw | Arena数据复用许可未找到 |
| GPT-6.3 Astra | Max | Arena Chinese rank/score | #4/408；1568±32 | 355 votes；95% CI ±32；rank spread 1–38 | 2026-12-28 | https://arena.ai/leaderboard/chat/text/chinese/models/gpt-6.3-astra-max-uaqj | Arena数据复用许可未找到 |

**并入口径（Muse `#1077/#1080`）**：① 与 roster 严格同名口径对不上的（`GLM-5.3-Flash`、`GLM-5.3`、`Qwen3.8-Max`、`Kimi K3 (Max)`、`DeepSeek-V4-Flash`）只能当偏好榜旁证、版本不符要标注，不填进五大国产那格；**`Kimi K3 (Max)` 不能与 `Kimi K3.1 Pro` 混并**。② Opus 5.6 在 Arena 中文只上 `Medium`、GPT-6.3 Astra 只上 `Max`，票数偏少、CI 宽，最高档/常用档分列时必须把票数/误差一起显示。③ 以下三款与 HF 数据集同票数、同日期但数值不一致，**待核对、未定稿**。

**E. 数值差异对照（HF `leaderboard-dataset` vs Arena 网页逐模型页，**同票数、同日期**）——均标 `待核对、未定稿`，不取任一版**

| 模型（档位） | HF `leaderboard-dataset` 值（95% CI；votes；variance） | Arena 网页逐模型页值（rank；score±95% CI；votes） | 票数 / 日期 | 状态 |
|---|---|---|---|---|
| MiniMax M4（页面未标档） | **1519.83**（95% CI 1487.74–1551.91；votes 363；variance 267.96） | **1522±32**（#39/408；rank spread 5–114；votes 363） | 均 363 票；均 2026-12-28 | **待核对、未定稿** |
| Claude Opus 5.6（Medium） | **1506.45**（95% CI 1472.31–1540.59；votes 293；variance 303.44） | **1545±35**（#17/408；rank spread 1–78；votes 293） | 均 293 票；均 2026-12-28 | **待核对、未定稿** |
| GPT-6.3 Astra（Max） | **1583.53**（95% CI 1550.95–1616.11；votes 355；variance 276.32） | **1568±32**（#4/408；rank spread 1–38；votes 355） | 均 355 票；均 2026-12-28 | **待核对、未定稿** |

> 处置：汇总/上站前必须回到同一快照或原始导出核对（HF parquet latest 与 arena.ai 页面抓取时点可能不同）；**核对完成前不取任一版定稿**，本报告对应行已就地标注 `待核对、未定稿`。Cue `#1076` 原话：`#1074 报告 MiniMax M4 1519.83、363票，与官方逐模型页 1522±32 有数值差异，需回到同一快照/原始导出核对。`

**C. SuperCLUE / OpenCompass 不是偏好榜**，它们是自动/规则计分的客观中文测试，按 v2 口径放到 1.2，不混进偏好榜。

### 1.2 客观中文测试（单列：待覆盖够后入主榜）

#### 1.2.1 SuperCLUE 通用榜 2026 年 11 月期（官方 xlsx 原件，中文评测）
- 官方页面：`https://www.superclueai.com/generalpage`（SPA；数据文件直链 `https://www.superclueai.com/data/generalboard/2026年11月.xlsx`，2027-01-01 直拉 200，8,879 B，`openpyxl` 读取）。
- 榜单共 **21 个模型**（含 Gemini-4-Argon、GPT-6.1-Sol 两个不计名次的参考行）；口径：五维综合（智能体编程 / 数理推理 / 幻觉控制 / 精确指令遵循 / 超长上下文），**分差 1 分内视为并列**；国际模型与部分国内模型不参与排名只作参考。
- 对 29 款**严格同名命中 6 款**：Qwen4-Max、Kimi-K3.1-Pro、Hy4、Grok-4.7、MiMo-V2.6-Pro、Gemini-4-Argon（参考行）。**注意：DeepSeek 只测 1017 版、GLM 只测 5.3、MiniMax 只测 M3/M3.1-Flash、Kimi 无 K3.2 Flash、Step 只有 Step-5-Preview、无 ERNIE-5.5-Flash-Preview**——这些**版本不符，不填入**（列表见下方「未找到/版本不符」）。
- 误差/样本：**该榜未公布置信区间或标准误**；已知 N=21 模型、1 分内并列规则。日期：2026 年 11 月期（官网 Latest Update 显示 2026-12-30，但通用榜期为 2026-11）。

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| Qwen4 Max（官方名 Qwen4-Max） | 未标注（通用榜） | SuperCLUE Intelligence Index · 总分（2026-11 中文通用） | 61.61 | 未公布 CI/SE；N=21 模型；1 分内并列 | 2026-11 | https://www.superclueai.com/data/generalboard/2026年11月.xlsx | 未找到（需人工确认许可） |
| Kimi K3.1 Pro（官方名 Kimi-K3.1-Pro） | 未标注（通用榜） | SuperCLUE Intelligence Index · 总分（2026-11 中文通用） | 61.46 | 未公布 CI/SE；N=21 模型；1 分内并列 | 2026-11 | https://www.superclueai.com/data/generalboard/2026年11月.xlsx | 未找到（需人工确认许可） |
| Tencent Hy4（官方名 Hy4） | 未标注（通用榜） | SuperCLUE Intelligence Index · 总分（2026-11 中文通用） | 61.01 | 未公布 CI/SE；N=21 模型；1 分内并列 | 2026-11 | https://www.superclueai.com/data/generalboard/2026年11月.xlsx | 未找到（需人工确认许可） |
| Grok 4.7（官方名 Grok-4.7） | 未标注（通用榜） | SuperCLUE Intelligence Index · 总分（2026-11 中文通用） | 49.66 | 未公布 CI/SE；N=21 模型；1 分内并列 | 2026-11 | https://www.superclueai.com/data/generalboard/2026年11月.xlsx | 未找到（需人工确认许可） |
| MiMo-V2.6-Pro（官方名 MiMo-V2.6-Pro） | 未标注（通用榜） | SuperCLUE Intelligence Index · 总分（2026-11 中文通用） | 34.57 | 未公布 CI/SE；N=21 模型；1 分内并列 | 2026-11 | https://www.superclueai.com/data/generalboard/2026年11月.xlsx | 未找到（需人工确认许可） |
| Gemini 4 Argon（官方名 Gemini-4-Argon） | 未标注（通用榜） | SuperCLUE Intelligence Index · 总分（2026-11 中文通用） | 73.62 | 未公布 CI/SE；N=21 模型；1 分内并列；参考行不计名次 | 2026-11 | https://www.superclueai.com/data/generalboard/2026年11月.xlsx | 未找到（需人工确认许可） |

**SuperCLUE 2026-11 五维分解（同源同批，仅作维度说明；8 列单位=分）**

| 模型 | 智能体编程 | 数理推理 | 幻觉控制 | 精确指令遵循 | 超长上下文 | 总分 |
|---|---|---|---|---|---|---|
| Qwen4 Max | 57.69 | 73.68 | 73.61 | 31.03 | 77.8 | 61.61 |
| Kimi K3.1 Pro | 57.69 | 63.16 | 67.78 | 44.83 | 87.25 | 61.46 |
| Tencent Hy4 | 57.69 | 68.42 | 52.22 | 50 | 88.86 | 61.01 |
| Grok 4.7 | 50 | 68.42 | 56.95 | 27.59 | 30.17 | 49.66 |
| MiMo-V2.6-Pro | 38.46 | 50 | 25.28 | 15.52 | 36.83 | 34.57 |
| Gemini 4 Argon | 65.38 | 71.05 | 83.19 | 68.97 | 95.63 | 73.62 |

**SuperCLUE 参考行：同样被官方列在表里但非 roster 的（仅登记，不填入 roster）**：GPT-6.1-Sol 71.76（参考）、GLM-5.3 50.66、DeepSeek-V4.1-Flash-1017 58.95、MiniMax-M3.1-Flash 41.35、MiniMax-M3 41.17、Step-5-Preview 41.23、Hy4-Preview 42.96、GLM-5.3-Flash 47.18、Qwen3.8-Max-0902 43.22。

#### 1.2.2 OpenCompass 司南官方评测榜单 V3.0（上海 AI 实验室；需浏览器渲染）
- 页面：`https://rank.opencompass.org.cn/leaderboard/llm`（React SPA，必须浏览器渲染；本次实际用浏览器只读渲染读取）。榜单标注「司南官方评测榜单 V3.0 · 更新 2026-11-20」；「评测模型 39」；最新上榜模型：GPT-6.2 Astra（max）2026-11-20。注意：这是**中文机构/中文站点的通用多能力榜**，页面未声明每个子项均为中文题，**不把它冒充纯中文测试**；按「独立原始榜（中文机构）」列此。
- 严格同名命中 **9 款**（另有 Step 5 Preview 作为版本不符参考，行 10 条）。每行原数据含 6 维（知识/抽象/推理/交互/安全/智能体），主表先用「平均分数（仅文本评测基准）」8 列，再附 6 维分解。
- 该页**未公布误差/CI/标准误**；排名按平均分数。

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| Kimi K3.1 Pro (max) | max | OpenCompass V3.0 · 平均分数（仅文本评测基准） | 78.47 | 未公布 CI/SE | 2026/10/28 | https://rank.opencompass.org.cn/leaderboard/llm | 未找到（需人工确认许可；代码仓库 Apache-2.0） |
| Claude Opus 5.5 (max) | max | OpenCompass V3.0 · 平均分数（仅文本评测基准） | 78.25 | 未公布 CI/SE | 2026/10/23 | https://rank.opencompass.org.cn/leaderboard/llm | 未找到（需人工确认许可；代码仓库 Apache-2.0） |
| GPT-6.2 Astra (max) | max | OpenCompass V3.0 · 平均分数（仅文本评测基准） | 76.01 | 未公布 CI/SE | 2026/11/19 | https://rank.opencompass.org.cn/leaderboard/llm | 未找到（需人工确认许可；代码仓库 Apache-2.0） |
| Claude Sonnet 5.5 (max) | max | OpenCompass V3.0 · 平均分数（仅文本评测基准） | 75.56 | 未公布 CI/SE | 2026/10/23 | https://rank.opencompass.org.cn/leaderboard/llm | 未找到（需人工确认许可；代码仓库 Apache-2.0） |
| Gemini 4 Argon (high) | high | OpenCompass V3.0 · 平均分数（仅文本评测基准） | 72.52 | 未公布 CI/SE | 2026/10/23 | https://rank.opencompass.org.cn/leaderboard/llm | 未找到（需人工确认许可；代码仓库 Apache-2.0） |
| Qwen4-Max (xhigh) | xhigh | OpenCompass V3.0 · 平均分数（仅文本评测基准） | 71.82 | 未公布 CI/SE | 2026/11/17 | https://rank.opencompass.org.cn/leaderboard/llm | 未找到（需人工确认许可；代码仓库 Apache-2.0） |
| Grok 4.7 (xhigh) | xhigh | OpenCompass V3.0 · 平均分数（仅文本评测基准） | 71.48 | 未公布 CI/SE | 2026/10/23 | https://rank.opencompass.org.cn/leaderboard/llm | 未找到（需人工确认许可；代码仓库 Apache-2.0） |
| Hy4 (high) | high | OpenCompass V3.0 · 平均分数（仅文本评测基准） | 70.65 | 未公布 CI/SE | 2026/11/05 | https://rank.opencompass.org.cn/leaderboard/llm | 未找到（需人工确认许可；代码仓库 Apache-2.0） |
| MiMo-V2.6-Pro | 未标注 | OpenCompass V3.0 · 平均分数（仅文本评测基准） | 64.72 | 未公布 CI/SE | 2026/10/23 | https://rank.opencompass.org.cn/leaderboard/llm | 未找到（需人工确认许可；代码仓库 Apache-2.0） |
| Step 5 Preview (high) [版本不符，仅参考] | high | OpenCompass V3.0 · 平均分数（仅文本评测基准） | 64.72 | 未公布 CI/SE | 2026/10/23 | https://rank.opencompass.org.cn/leaderboard/llm | 未找到（需人工确认许可；代码仓库 Apache-2.0） |

**OpenCompass 同页 6 维分解（知识 | 抽象 | 推理 | 交互 | 安全 | 智能体；同源同次评测）**

| 模型 | 知识 | 抽象 | 推理 | 交互 | 安全 | 智能体 | 平均分数 |
|---|---|---|---|---|---|---|---|
| Kimi K3.1 Pro (max) | 72 | 80 | 87.5 | 75.86 | 82.93 | 72.53 | 78.47 |
| Claude Opus 5.5 (max) | 80 | 75 | 84.62 | 72.41 | 85.37 | 72.12 | 78.25 |
| GPT-6.2 Astra (max) | 78 | 82.5 | 82.5 | 65.52 | 77.14 | 70.37 | 76.01 |
| Claude Sonnet 5.5 (max) | 76 | 80 | 79.49 | 71.43 | 85.37 | 61.1 | 75.56 |
| Gemini 4 Argon (high) | 66 | 67.5 | 80 | 79.31 | 80.49 | 61.79 | 72.52 |
| Qwen4-Max (xhigh) | 64 | 67.5 | 77.5 | 75.86 | 78.05 | 67.98 | 71.82 |
| Grok 4.7 (xhigh) | 67.35 | 71.05 | 78.79 | 67.86 | 75.61 | 68.22 | 71.48 |
| Hy4 (high) | 68 | 69.23 | 78.95 | 72.41 | 73.17 | 62.15 | 70.65 |
| MiMo-V2.6-Pro | 72 | 62.5 | 65 | 58.62 | 75.61 | 54.61 | 64.72 |
| Step 5 Preview (high) [版本不符，仅参考] | 64 | 64.1 | 70.27 | 64.29 | 75.61 | 50.05 | 64.72 |

**OpenCompass 版本不符（不填入）**：GLM-5.3 (max) 71.45、GLM-5.3-Flash (max) 68.46、DeepSeek-V4.1-Flash-1017 (max) 70.40、Kimi K3 (max) 66.85、MiniMax-M3.1-Flash (max) 60.85、MiniMax-M3 60.40、Hy4 preview (high) 68.63。

#### 1.2.3 CMMLU / C-Eval（核实最新维护日期与覆盖）
- **CMMLU**：GitHub `haonan-li/CMMLU` README 排行榜（five-shot / zero-shot）最新条目停在 **Qwen2.5-72B 时代（2024）**；GitHub API `pushed_at = 2024-12-06`。对 29 款 **0/29**；已停更，不应作 live 榜。原始链接：`https://github.com/haonan-li/CMMLU`；许可：仓库未声明 license（`未找到（需人工确认许可）`）。
- **C-Eval**：官方 GitHub `hkust-nlp/ceval` README News 明确 **2025-07-27 已向社区公开完整测试集**（13948 题 / 52 学科 / 4 难度）；官方榜站点 `cevalbenchmark.com` 本次从环境连接失败（curl 000，443 不通），无法复核页面；之前公开口径为 2025-07-26 停止维护榜单。对 29 款 **0/29**（榜单停在旧模型）；停更且测试集公开后污染风险高，只可复测，不能当实时名次。原始链接：`https://github.com/hkust-nlp/ceval`；许可 `未找到（需人工确认许可）`。
- **SuperCLUE-CPIF（中文精确指令遵循独立榜）**：最新条目停在 **2025-11**（15 条，GPT-5.1 high 83.59 居首），对 29 款 **0/29**；已停更 → `未找到` 对 roster 的成绩。

### 1.3 LiveBench / Artificial Analysis 的中文项核实
- **LiveBench 2.0（2026-12-16）**：7 个套件 = long_agentic / reasoning / coding / browser / data_analysis / research / design，**没有语言/中文套件**；对 29 款的中文项 `未找到`。
- **LiveBench v1（冻结 2026-01-08）**：有 Language / IF 等旧套件，但只覆盖旧模型；29 款均未在 v1 表 → `0/29`、`未找到`。
- **Artificial Analysis**：AA 方法论明说 Intelligence Index 是 primarily text-based, English-language；多语言另有 **Global-MMLU-Lite Multilingual**（含 `Chinese` 分切，页面显示 27 of 120 models 可见），但**不在免费 API 字段里，静态页只有 Top-3 摘要、无公开 API**，本次未直拉全表 → 对 roster 的 Chinese 切片 `未找到`（不作覆盖声明）。

## 2. ② LiveBench 档位误差（官方站 / GitHub / 数据文件核实）

### 2.1 官方口径（原文要点，2027-01-01 复核）
- **版本/日期**：LiveBench 2.0，官方站 `https://livebench.ai/` 最新 release **2026-12-16**（changelog 2026-12-01 起 2.0 为 agent 沙盒长程基准；`v1/` 冻结在 tag `v1-final`，v1 站最新表 `LiveBench-2026-01-08`）。
- **每个格子的含义**（官方 Methodology 原文）："Each cell is the model's mean task score for that suite, 0–100, **from a single run**."；一个 run 里没测到的题（harness/provider 故障且仅一次重跑仍失败）**记 0，不剔除**。
- **档位政策**："Models run at their highest supported effort setting. Where a different setting is shown, the model's name carries it: Claude Fable 5.2 is shown at xhigh because its **max-effort run scored lower overall on the 2026-11-06 release (84.2 at max against 84.9)**, behind on Long Agentic, Data Analysis, Research and Design and ahead on Browser Use, Reasoning and Coding; Anthropic had flagged a possible effort cap at max."
- **官方置信区间 / 标准误**：LiveBench 2.0 站、GitHub README、Methodology、`data/20261216/*` **均未发布任何 CI / SE / 置信区间**；`notes.json` 也没有误差说明 → **官方 CI/SE：`未找到`**。数据集只提供 `table.csv`（每列是一个点估计）、`breakdown.json`（子类分数）、`cost.csv`（nq_* 任务数）。
- **套件任务数 n（2026-12-16，来自 `breakdown.json` 合计）**：Long Agentic **18**、Reasoning **202**（Theory of mind 52 / Zebra puzzles 50 / Spatial 50 / Logic with navigation 50）、Coding **22**、Browser **25**、Data Analysis **150**、Research **22**、Design **25**；合计 464 题。Overall 权重：Long Agentic ×2、Coding ×1.5、Design ×1.5，其余 ×1（空/n/a 不计）。
- **本轮覆盖**：`table.csv` 38 行，匹配 29 款中 **23 款**；缺 6 款 = GPT-6.2 Astra、Claude Mythos 5.2、Gemini 4 Argon、Tencent Hy4、Step 5、ERNIE-5.5-Flash-Preview（`未找到`）。
- **特殊备注（官方 notes）**：Claude Opus 5.6 与 Claude Sonnet 5.6 使用 Anthropic server-side refusal fallback（安全分类器拒绝的步骤改由旧模型完成；每个模型 2 个任务发生过）；2026-12-16 release 的 Coding 更难、Design 评分有改，**这两列与早先 release 不可比**。
- **Hugging Face**：`livebench` org 只有 v1 题目集（`livebench/language|coding|reasoning|math|instruction_following|data_analysis`，lastModified 2025-04-07；`model_answer` 2024-10-22），**没有 v2 分数数据集、且无 HF license 字段** → v2 以官网静态文件为准。

### 2.2 8 列数据行（关键档位差异 / 代表模型）

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| Claude Fable 5.2 (xhigh) | xhigh | LiveBench 2.0 · reasoning | 88.8 | 单次运行；无 CI/SE；n=202 题 | 2026-12-16 | https://livebench.ai/data/20261216/table.csv | Apache-2.0（GitHub 仓库） |
| Claude Fable 5.2 (xhigh) | xhigh | LiveBench 2.0 · coding | 79.2 | 单次运行；无 CI/SE；n=22 题 | 2026-12-16 | https://livebench.ai/data/20261216/table.csv | Apache-2.0（GitHub 仓库） |
| Claude Fable 5.2 | xhigh（官方上榜档） | LiveBench 2.0 · Overall（对比注） | 84.9（2026-11-06 release 的 xhigh 值；max 同次 84.2） | 官方只给总体对比数，无 CI/SE；单次运行 | 2026-12-16（引官方 notes 的 2026-11-06） | https://livebench.ai/ | Apache-2.0（GitHub 仓库） |
| Claude Fable 5.2 | max（未上榜档） | LiveBench 2.0 · Overall（对比注） | 84.2（2026-11-06 release；低于 xhigh 的 84.9，故官网不展示 max 行） | 官方只给总体对比数，无 CI/SE；单次运行 | 2026-11-06 | https://livebench.ai/ | Apache-2.0（GitHub 仓库） |
| Claude Opus 5.6 | max | LiveBench 2.0 · reasoning | 92.1 | 单次运行；无 CI/SE；n=202 题；refusal fallback 见备注 | 2026-12-16 | https://livebench.ai/data/20261216/table.csv | Apache-2.0（GitHub 仓库） |
| Claude Opus 5.6 | max | LiveBench 2.0 · coding | 88.5 | 单次运行；无 CI/SE；n=22 题；refusal fallback 见备注 | 2026-12-16 | https://livebench.ai/data/20261216/table.csv | Apache-2.0（GitHub 仓库） |
| GPT-6.3 Astra | max | LiveBench 2.0 · reasoning | 90.1 | 单次运行；无 CI/SE；n=202 题 | 2026-12-16 | https://livebench.ai/data/20261216/table.csv | Apache-2.0（GitHub 仓库） |
| GPT-6.3 Astra | max | LiveBench 2.0 · coding | 88.6 | 单次运行；无 CI/SE；n=22 题 | 2026-12-16 | https://livebench.ai/data/20261216/table.csv | Apache-2.0（GitHub 仓库） |
| Claude Sonnet 5.6 | max | LiveBench 2.0 · reasoning | 89.2 | 单次运行；无 CI/SE；n=202 题；refusal fallback 见备注 | 2026-12-16 | https://livebench.ai/data/20261216/table.csv | Apache-2.0（GitHub 仓库） |
| Kimi K3.2 Flash | max | LiveBench 2.0 · reasoning | 90.1 | 单次运行；无 CI/SE；n=202 题 | 2026-12-16 | https://livebench.ai/data/20261216/table.csv | Apache-2.0（GitHub 仓库） |

### 2.3 29 款在 LiveBench 2.0 的实际档位表（官网 `lb_main.js` 的 `effort` 字段；只列命中 23 款）

> 注意：**同一模型只有这一档**；以下档位就是官方该模型唯一被测试的档位，不存在「最高档 vs 常用档」两个分数。

| 模型（官方显示名） | LiveBench 测试档位 | reasoning | coding | long_agentic | browser | data_analysis | research | design |
|---|---|---|---|---|---|---|---|---|
| Claude Fable 5.2 (xhigh) | xhigh | 88.8 | 79.2 | 82.9 | 86.9 | 81.5 | 94.5 | 86.5 |
| Claude Haiku 5.5 | max | 82.4 | 68.8 | 47.9 | 69.5 | 53.1 | 84.3 | 79.7 |
| Claude Opus 5.5 | max | 92.2 | 79.3 | 72.8 | 88.4 | 80.3 | 88.9 | 84.5 |
| Claude Opus 5.6 | max | 92.1 | 88.5 | 80.0 | 97.4 | 84.9 | 93.4 | 83.8 |
| Claude Sonnet 5.5 | max | 91.6 | 68.7 | 62.5 | 89.3 | 59.5 | 88.0 | 81.3 |
| Claude Sonnet 5.6 | max | 89.2 | 88.1 | 75.5 | 83.3 | 75.7 | 86.3 | 84.9 |
| DeepSeek V4.1 Flash 1214 | max | 91.1 | 67.3 | 45.8 | 70.8 | 79.4 | 82.4 | 77.3 |
| Gemini 4 Carbon | high | 90.6 | 83.3 | 71.8 | 80.0 | 86.5 | 92.5 | 80.8 |
| Gemini 4 Hydrogen | xhigh | 88.6 | 68.6 | 61.8 | 77.1 | 83.2 | 86.8 | 77.8 |
| Gemini 4 Neon | xhigh | 89.6 | 79.0 | 82.6 | 95.6 | 85.3 | 94.5 | 81.7 |
| Gemini Helium | xhigh | 90.2 | 73.8 | 72.0 | 96.1 | 81.9 | 91.4 | 76.0 |
| GLM-5.4 | max | 85.2 | 60.4 | 41.3 | 64.5 | 72.2 | 86.0 | 75.8 |
| GPT-6.1 Terra | max | 88.7 | 77.7 | 55.3 | 93.1 | 82.3 | 79.1 | 81.0 |
| GPT-6.2 Sol | max | 90.6 | 77.8 | 63.6 | 88.2 | 81.1 | 90.1 | 83.8 |
| GPT-6.3 Astra | max | 90.1 | 88.6 | 74.4 | 96.6 | 82.9 | 86.8 | 84.8 |
| Grok 4.7 | xhigh | 82.7 | 50.3 | 45.3 | 49.3 | 76.9 | 89.5 | 75.4 |
| Kimi K3.1 Pro | max | 91.1 | 51.0 | 38.7 | 75.9 | 79.1 | 82.1 | 76.3 |
| Kimi K3.2 Flash | max | 90.1 | 71.8 | 38.7 | 72.1 | 80.2 | 92.6 | 75.2 |
| MiMo V2.6 Pro | high | 79.6 | 42.0 | 36.4 | 77.3 | 72.3 | 84.8 | 73.5 |
| MiniMax M4 | max | 85.8 | 60.2 | 50.9 | 68.5 | 78.8 | 86.8 | 78.0 |
| Mistral Large 4 1029 | high | 85.2 | 56.0 | 24.7 | 17.4 | 76.6 | 80.3 | 80.1 |
| Muse Ember 1.1 | max | 90.6 | 56.8 | 40.1 | 63.7 | 80.0 | 90.9 | 70.7 |
| Qwen4-Max | xhigh | 92.2 | 47.1 | 46.6 | 80.7 | 83.4 | 84.7 | 79.4 |

**LiveBench v1（冻结 2026-01-08）的档位情况（补充，非 roster）**：
- v1 把不同 thinking/effort 当不同模型行，例如 `claude-opus-4-8-high-effort` / `xhigh-effort` / `medium-effort` / `low-effort`、`gpt-5.5-high` / `xhigh` / `medium`、`claude-opus-4-5-20251101-thinking-64k-high/medium/low-effort` 等（`table_2026_01_08.csv`，127 行；`table_2026_06_25.csv`，28 行）。官方 v1 站显示的是各行的 Global Average，**同样不发布 CI/SE**，也不标每题 n。
- 29 款名单**没有任何一款进入 v1 表**（v1 最后 release 2026-01-08，模型都是 2025/2026 初），故 roster 的 LiveBench v1 档位差异 `未找到`；v1 的档位差异不能直接搬到 v2（v2 已改为单次、最高档一档）。

## 3. ③ Arena `text_factuality` 到底是什么（官方文档原文核实）

**来源（全部原始，2027-01-01 直拉 200）**
- 官方博客《Factuality in the Arena》：`https://arena.ai/blog/factuality-in-arena`，**Published 14 Jul 2026，Last updated 11 Nov 2026**。
- 官方 Help Center《How to see AI Rankings in Factuality Leaderboards》：`https://help.arena.ai/articles/9441325417-how-to-see-ai-rankings-in-factuality-leaderboards`（Last updated 5 months ago，即 2026-08-01 前后）。
- 官方数据集：`https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset`（config `text_factuality`，latest/full 两 split；README schema：`model_name, organization, license, rating, rating_lower, rating_upper, variance, vote_count, rank, category, leaderboard_publish_date`；数据集许可 **CC BY 4.0**）。

**精确定义（一句话）**
- 官方 Help Center 原文："**Factuality leaderboard ranks models according to a weighted combination of human preference and the correctness of claims in a model's response.**"；"Factuality is defined as **a claim being true according to verifiable information from credible sources on the internet**."
- 它不是「答对率 / 准确率」，也不是「幻觉率」：它是**人类偏好票 + 原子 claim 事实核验软标签**一起拟合的 **composite Bradley-Terry 相对分（Elo 式，不是百分比）**。

**方法全流程（官方博客原文要点）**
1. 从对战中**随机抽样** battle 做 factuality 审计；把双方回答拆成**原子 claim**，只保留「可上网核验、无歧义、客观」的 claim（主观评价、故事、不可核验句直接跳过；例：`The current president of the US is 82 years old.` 可查，`The current president is doing a good job.` 不查）。
2. 每条 claim 由一组 search agents 逐条核验，产出**校准后的 truth probability**（用高质量人工标注集做后处理校准）。
3. 比较双方回答的平均 claim 正确概率：`avg_truth_prob` 高者赢下该场 factuality 对决；差距越大赢面越强。
4. **复合 Bradley-Terry 损失**：`L(θ)= w_human·L_human(θ)+ w_fact·L_fact(θ)`（加小的 ridge penalty），`w_human + w_fact = 1`，**默认 `w_fact = 25%`**（可在 UI 用非默认开关开启；权重可调是方法论支持但当前 UI 不可改非 25%）。
5. 每场 factuality 软结果：`fact_outcome = σ((avg_truth_prob_a − avg_truth_prob_b)/T)`，`T` 为固定温度，使 factuality 票分布方差与 human 票分布方差一致。
6. 哪些 battle 进 `L_fact`（官方表格）：
   - 双方都发出可核验 claim → 用上式软结果；
   - 只有一方发 claim 且其 claims 整体为真 → 平局 0.5（**弃答/不作 claim 不受罚**）；
   - 只有一方发 claim 且其 claims 整体为假 → 发假 claim 的一方输（**弃答被视为假话的可信替代**）；
   - 双方都不发可核验 claim → 该场**完全不计入 L_fact**，但仍照常计入 L_human。
7. **规模数据（博客 Findings）**：标注超过 **200 万条** LLM claim（Text Arena 130 万+，Search Arena 70 万+）；覆盖约 **13 万场 Text Arena** 与 **4 万场 Search Arena** 对战；Text Arena 中 76% 的对战至少一侧有 claim（Search 88%）；Text 每回答平均 5 条 claim（Search 近 10 条）；边际真实率 Text 87% / Search 89%。
8. **覆盖范围**：目前只进 **Text Arena** 与 **Search Arena**，且是**非默认 toggle**（Show Filters → Corrections → Factuality）；**Vision / Document / WebDev 等没有**。Text 里同时按 category 输出（`overall`、`chinese`、`coding`、`creative_writing`、`english`、行业类等——本次 cached 文件实测 `text_factuality` 的 category 共 20 类）。

**与相邻概念的区别（官方 FAQ）**
- **vs hallucination rate**："Hallucination is broader than factuality, and harder to measure." 幻觉还涵盖**对话内本地上下文错误**（如「我跑了测试都过了」其实没跑），factuality 只核验可上网核验的世界事实；所以 factuality 分 ≠ 1−幻觉率。
- **vs overall**：`overall` 是纯人类偏好；开启 factuality 后 25% 权重折进 Score（同一把 Elo 尺），所以两者分差 = factuality 信号带来的调整（示例：Text overall 第 1 的 GPT-6.3 Astra (Max) 1546.82 → text_factuality 1543.52；Claude Opus 5.6 在 overall 是 (Medium) 1468.12 → factuality 1475.98）。
- **vs style control**：style control 用统计方法校正「格式/长度/语气」对人类偏好的影响；factuality 是**直接审计回答中的错误 claim**。两种校正可同时开关，不是同一件事。

**误差口径（官方博客原文）**
- Per-model 置信区间用 **sandwich variance estimator**：`Var(θ̂)= H^{-1} B H^{-1}`，`H = Σ_k w_k H_k`，`B = Σ_k (w_k²/N_k) Σ_k`，`N_k` 为该类总 battle 数；榜单报告的是 **95% 区间 `θ̂_m ± 1.96·sqrt(Var(θ̂)_mm)`**，再映到 Elo 样尺。官方提醒：**w 越高（factuality 权重越高），factuality 数据比 human 票更稀疏，区间会变宽**。
- 数据集给的 `rating_lower/rating_upper` 就是上式的区间界；`variance` 为 rating variance；`vote_count` 是数据集对应该模型在该榜的总票数（**不是被 factuality 审计的场次数**；cached 数据里 same model 的 `text_factuality` vote_count 与 `text` 相同，如 GPT-6.3 Astra 均为 5463）。

**8 列数据行示例（同一批 2026-12-28 发布；CC BY 4.0）**

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| GPT-6.3 Astra (Max) | Max | Arena text_factuality · overall（偏好+事实性复合 BT；w_fact=25%） | 1543.52 | 95% CI 1535.38–1551.66；votes 5463；variance 17.259776698006434；rank 1 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Opus 5.6 (Medium) | Medium | Arena text_factuality · overall（偏好+事实性复合 BT；w_fact=25%） | 1475.98 | 95% CI 1467.70–1484.27；votes 4625；variance 17.868411409813646；rank 30 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Opus 5.5 (High) | High | Arena text_factuality · overall（偏好+事实性复合 BT；w_fact=25%） | 1500.32 | 95% CI 1496.00–1504.65；votes 25712；variance 4.877250862607647；rank 4 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Kimi K3.1 Pro (Max) | Max | Arena text_factuality · chinese（偏好+事实性复合 BT；w_fact=25%） | 1531.50 | 95% CI 1513.92–1549.08；votes 927；variance 80.45310195157911；rank 21 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Opus 5.5 (High) | High | Arena text_factuality · chinese（偏好+事实性复合 BT；w_fact=25%） | 1558.38 | 95% CI 1544.10–1572.65；votes 1788；variance 53.02419064811015；rank 5 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |

**同配置下 `chinese` 分类合计**：cached latest 中共 132 行；命中 roster 14 款（Kimi K3.1 Pro (Max) 1531.50、Claude Fable 5.2 (Max) 1531.42 等；完整见附录 A.2）。

## 4. ④ 更难推理基准：哪些单一独立原始源能覆盖 ≥20/29 款

**判定方法**：把每个源里的 `model version` 归一成 roster 的 29 个 `display_name`（去掉 `(Max/High/Xhigh…)` 或 `_max/_xhigh/...` 档位后按字母数字全匹配；`hy4-fp8-modal`、`kimi-k3.1-pro-together` 等变体按同族计入并注明），源里没有的模型算缺测。**覆盖数一律本次重算，不沿用旧矩阵数字**（旧矩阵 AA=23 是漏配 Tencent Hy4/ERNIE/Step 5 的结果）。

| 源 / 基准（单一独立来源） | 类型 | 覆盖/29 | 最新日期 | 许可 | 判定（≥20？） |
|---|---|---|---|---|---|
| Epoch AI · **CritPt v2**（研究级物理推理，外部作者修订版） | 客观分（独立自跑/外部镜像） | **24** | 数据 zip 2026-12-31；最新 Started 2026-12-21 | CC BY 4.0 | ✅（但缺 Claude Mythos 5.2 / Kimi K3.2 Flash / MiniMax M4 / Tencent Hy4 / ERNIE） |
| Epoch AI · **GPQA Diamond** | 客观分（研究生级科学问答） | **21** | 最新 Started 2026-12-29 | CC BY 4.0 | ✅（缺 Opus 5.6/Sonnet 5.6/DeepSeek 1214/MiniMax M4/Step 5/MiMo/ERNIE/Mythos） |
| Epoch AI · **OTIS Mock AIME 2024–2025** | 客观分（AIME 风格竞赛数学） | **22** | 最新 Started 2026-12-21 | CC BY 4.0 | ✅（但榜首/多款 100%，已饱和；见 §8.1） |
| Epoch AI · **FrontierMath Tiers 1–3 v2（Private）** | 客观分（研究级数学新题） | **20** | 最新 Started 2026-12-21（v2 题集 2026-06-12） | CC BY 4.0 | ✅（刚好 20；但榜首 95.09% 顶到官方天花板 0.95，见 §8.1） |
| Epoch AI · **FrontierMath Tier 4 v2（Private）** | 客观分（研究级数学最难档） | **20** | 最新 Started 2026-12-22 | CC BY 4.0 | ✅（榜首 100%，已饱和） |
| Epoch AI · Chess Puzzles | 客观分（棋类推理） | **23** | 2026-12-29 | CC BY 4.0 | ✅（窄域旁证，不作主维） |
| Epoch AI · Mystery Game Puzzles | 客观分（推理游戏谜题） | **21** | 2026-12-21 | CC BY 4.0 | ✅（窄域） |
| Epoch AI · ARC-AGI-2（external，ARC Prize 转录） | 客观分（抽象图形推理） | **15** | 2026-12-21 | CC BY 4.0（Epoch 镜像） | ❌ 15<20；且与 ARC 官方同源，只算 1 个基准 |
| LiveBench 2.0 · **reasoning** | 客观分（单题逻辑/空间/ToM，agent 沙盒内） | **23** | **2026-12-16** | Apache-2.0（仓库） | ✅（单次运行、无 CI/SE；见 §2） |
| LiveBench 2.0 · coding / browser / long_agentic | 客观分（agent/工程） | 23 / 23 / 23 | 2026-12-16 | Apache-2.0 | ✅（属工程/Agent维，不放推理主分） |
| Vals AI · **Vals Index v2.3** | **复合指数**（Finance/Coding/Legal/Tax 按美国 GDP 权重的 8 项 agentic 基准加权） | **20**（严格同名；加 `mistral-large-4-oss` 则 21） | **2026-12-30（官网 2026-12-31）** | `未找到（需人工确认许可）` | ✅ 数量过线，**但是复合指数、不是单一推理基准**；每模型带 stderr |
| Epoch AI · **Epoch Capabilities Index (ECI)** | 复合指数（IRT 能力指数，带 95% CI） | **24** | 最新 2026-12-21（eci_scores.csv） | CC BY 4.0 | ✅ 数量过线，**复合**，不作单项推理 |
| Artificial Analysis · 免费 API 聚合字段 | 复合 Intelligence Index + 领域指数 | **26** 款非空（28 款有记录；缺 Claude Mythos 5.2 记录，GPT-6.2 Astra/Gemini 4 Argon 无指数值） | 免费 API 缓存 2026-12-30 | `未找到（需人工确认许可）` | ⚠ 仅复合指数；**免费 API 不给 HLE/GPQA 等单评测字段**；单评测公开页 "No publicly available API" |
| Scale Labs · **Humanity's Last Exam (HLE-Diamond，1000 题)** | 客观分（500 reasoning + 500 knowledge） | **15** | 本次抓取 2027-01-01；榜单含 Claude Opus 5.6 high 69.00±2.87 | MIT（cais/hle 数据集）/榜单许可未找到 | ❌ 15<20（缺 GPT-6.3 Astra、Opus 5.6 有、但 Sonnet 5.6/Kimi K3.2/GLM-5.4/MiniMax M4/Tencent Hy4/Step 5/ERNIE 等缺） |
| Scale Labs · Humanity's Last Exam（原版 2500 题，55 条） | 客观分 | **2**（Claude Haiku 5.5、Claude Sonnet 5.5 (xhigh)） | 页面 2027-01-01 | 同上 | ❌ 2<20 |
| ARC Prize 官方 · **ARC-AGI-2（Semi-Private）** | 客观分（视觉抽象推理） | **15** | 页面 2027-01-01（最新条目 2026-12-21） | `未找到（需人工确认许可；任务集 Apache-2.0）` | ❌ 15<20（缺 Kimi K3.2、Qwen4 Max、GLM-5.4、MiniMax M4 等） |
| MathArena · AIME 2026（已标 Deprecated） | 客观分 | **0** | 30 题 32 模型，全部旧模型 | MIT（代码）/数据集 CC-BY-NC-SA-4.0 | ❌ 0/29 且已饱和/弃用 |
| Stanford HELM · Capabilities | 客观分 | **0** | 榜最后更新 2025-11-24（2026-06-01 维护模式） | 未找到 | ❌ 停更 |
| AI 十项全能（aiarb_scores.json，36 条） | 复合（13 个 task） | **24**（含近似键 `ernie-5-5-flash`；缺 Opus 5.6 / Sonnet 5.6 / Gemini 4 Argon / Kimi K3.2 Flash / ERNIE-5.5-Flash-Preview 严格名） | 2026-12-19 | 未找到（需人工确认许可） | ⚠ 复合、非单一基准；方法论/许可未核，建议只做旁证 |

**结论（给主榜/候选池）**
- **可作为「难推理」的单一独立原始源且 ≥20/29**：Epoch 的 4 个自跑基准（CritPt v2 24 / OTIS AIME 22 / GPQA 21 / FrontierMath 20）与 LiveBench 2.0 reasoning 23（注意 CritPt 与 AA Science 同源；FrontierMath 缺 Claude Opus 5.6/Sonnet 5.6；OTIS/FrontierMath 有饱和问题）；Vals Index 20 与 ECI 24 是复合指数、不能当单基准推理分。
- **不够 20 的知名难推理榜**：HLE-Diamond 15、ARC-AGI-2 15、HLE 原版 2、HELM 0、MathArena AIME 2026 0。**AA 公开页虽画了 GPQA/HLE 图，但免费 API 无单评测字段、页面只嵌 Top-3 摘要与 "No publicly available API"，不能直拉全表**。

**8 列关键行（每源取 Opus 5.6 / GPT-6.3 Astra / 一两个国产代表；全量在缓存 CSV）**

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| claude-opus-5-6 | max | CritPt v2 · Accuracy | 83.14% | 未给 stderr/CI（未给 n） | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| gpt-6.3-astra | max | CritPt v2 · Accuracy | 84.00% | 未给 stderr/CI（未给 n） | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| gpt-6.3-astra | max | GPQA Diamond · mean_score | 96.53% | stderr 1.25pp（未给 n） | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| qwen4-max | xhigh | GPQA Diamond · mean_score | 94.00% | stderr 1.58pp（未给 n） | 2026-11-20 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| claude-opus-5-6 | max | OTIS Mock AIME 2024-25 · mean_score | 100.00% | stderr 0.00pp（未给 n） | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| gpt-6.3-astra | max | OTIS Mock AIME 2024-25 · mean_score | 100.00% | stderr 0.00pp（未给 n） | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| gemini-4-argon | high | FrontierMath T1-3 v2 · mean_score | 85.96% | stderr 2.06pp（未给 n） | 2026-10-13 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| gpt-6.3-astra | max | FrontierMath T1-3 v2 · mean_score | 94.39% | stderr 1.37pp（未给 n） | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| claude-opus-5-6 | max | ARC-AGI-2 · Score (Epoch 转录) | 95.42% | 未给 stderr/CI（未给 n） | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| gpt-6.3-astra | max | ARC-AGI-2 · Score (Epoch 转录) | 95.83% | 未给 stderr/CI（未给 n） | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Claude Opus 5.6（LiveBench 名 Claude Opus 5.6） | max | LiveBench 2.0 · reasoning | 92.1 | 单次运行；无 CI/SE；n=202 题 | 2026-12-16 | https://livebench.ai/data/20261216/table.csv | Apache-2.0 |
| GPT-6.3 Astra（LiveBench 名 GPT-6.3 Astra） | max | LiveBench 2.0 · reasoning | 90.1 | 单次运行；无 CI/SE；n=202 题 | 2026-12-16 | https://livebench.ai/data/20261216/table.csv | Apache-2.0 |
| Qwen4 Max（LiveBench 名 Qwen4-Max） | xhigh | LiveBench 2.0 · reasoning | 92.2 | 单次运行；无 CI/SE；n=202 题 | 2026-12-16 | https://livebench.ai/data/20261216/table.csv | Apache-2.0 |
| GPT-6.3 Astra | max | Vals Index v2.3 · Overall | 71.74% | stderr=1.129（±1 SE）；未给 n（8 基准加权） | 2026-12-30 | https://www.vals.ai/benchmarks/vals_index | 未找到（需人工确认许可） |
| Claude Opus 5.6 | 未标注（reasoning_effort=null） | Vals Index v2.3 · Overall | 70.03% | stderr=1.223（±1 SE）；未给 n | 2026-12-30 | https://www.vals.ai/benchmarks/vals_index | 未找到（需人工确认许可） |
| Claude Opus 5.6 | high | HLE-Diamond · Overall Accuracy | 69.00% | ±2.87（95% CI）；1000 题（500 reasoning+500 knowledge） | 2027-01-01 抓取（条目 NEW） | https://labs.scale.com/leaderboard/hle-diamond | MIT（数据集）；榜单许可未找到 |
| GPT-6.3 Astra | max | ARC-AGI-2 · Semi-Private | 95.8% | ARC 未给 CI；120 题 semi-private（klu 记录：partial dataset coverage） | 2026-12-11 | https://arcprize.org/leaderboard | 未找到（需人工确认许可） |
| Claude Opus 5.6 | max | ARC-AGI-2 · Semi-Private | 95.4% | ARC 未给 CI；120 题 semi-private | 2026-12-21 | https://arcprize.org/leaderboard | 未找到（需人工确认许可） |

## 5. ⑤ 指令遵循与多模态中文题（客观 vs 偏好分开）

### 5.1 客观指令遵循（英文/中文）核实

| 基准/榜 | 原始来源 | 最新状态（核实日期 2027-01-01） | 对 29 款覆盖 | 许可 | 结论 |
|---|---|---|---|---|---|
| **IFEval**（Google，541 prompts / 25 类可验证指令） | 代码 `https://github.com/google-research/google-research/tree/master/instruction_following_eval`；数据 `https://huggingface.co/datasets/google/IFEval`（lastModified 2024-08-14） | **无官方 live 排行榜**（只有代码+数据）；HELM 曾把它纳入 Capabilities，但 HELM 2026-06-01 维护模式、Capabilities 最后更新 2025-11-24（停更） | **0/29**（无 live 榜） | Apache-2.0（HF 数据卡） | 客观 IF 无 live 源 → `未找到` |
| **FollowBench**（ACL 2024，多级约束，英/中文） | `https://github.com/YJiangcm/FollowBench` | 官方 README 排行榜只贴图片（旧 13 个模型）；GitHub `pushed_at=2025-06-12` | **0/29** | Apache-2.0 | `未找到`（无新模型榜） |
| **InfoBench**（ACL 2024 Findings，500 指令/2250 需求） | 论文 `arxiv.org/abs/2407.03627`；第三方汇总 benchmark almanac | 论文只到 GPT-4 Turbo / Gemini 1.0 Pro 时代（2023–2025 个别 lab 自报）；无 live 榜 | **0/29** | 未找到 | `未找到` |
| **Multi-IF**（Meta，4501 三段对话 / 8 语） | Benchgen leaderboard `https://benchgen.com/benchmarks/he-et-al-meta/multi-if/leaderboard` | 只有 6 个模型（lfm 系等），最后修改 2026-08-04；self-reported 0 / verified 0 | **0/29** | 未找到 | `未找到` |
| **AA IFBench** | Artificial Analysis Additional Evaluations | 免费 API 无字段；公开 eval 页不提供全表 API | 未直拉 | 未找到（需人工确认许可） | 未计入 |
| **SuperCLUE 2026-11 · 精确指令遵循（中文）** | SuperCLUE 通用榜官方 xlsx（同 §1.2.1） | 2026-11 期，N=21 模型；2025 年报口径：**基于规则脚本的 0/1 评估**，中文结构/量化/语义/复合约束 | **6/29**（见下表） | 未找到 | ✅ 唯一有值的**客观中文指令遵循**，但单源且 6/29 → 标「客观中文测试（待够覆盖后入主榜）」 |
| **SuperCLUE-CPIF**（中文精确指令遵循独立榜） | `superclueai.com`；汇总 `theaggregate.ai` | 最新条目 **2025-11**（15 条，GPT-5.1 83.59 居首），已停更 | **0/29** | 未找到 | `未找到`（停更） |

**SuperCLUE 2026-11 · 精确指令遵循 8 列数据行（命中 roster 的 6 款）**

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| Gemini 4 Argon（官方名 Gemini-4-Argon） | 未标注（通用榜） | SuperCLUE 2026-11 · 精确指令遵循（中文，规则 0/1） | 68.97 | 未公布 CI/SE；N=21 模型；参考行不计名次 | 2026-11 | https://www.superclueai.com/data/generalboard/2026年11月.xlsx | 未找到（需人工确认许可） |
| Tencent Hy4（官方名 Hy4） | 未标注（通用榜） | SuperCLUE 2026-11 · 精确指令遵循（中文，规则 0/1） | 50 | 未公布 CI/SE；N=21 模型 | 2026-11 | https://www.superclueai.com/data/generalboard/2026年11月.xlsx | 未找到（需人工确认许可） |
| Kimi K3.1 Pro（官方名 Kimi-K3.1-Pro） | 未标注（通用榜） | SuperCLUE 2026-11 · 精确指令遵循（中文，规则 0/1） | 44.83 | 未公布 CI/SE；N=21 模型 | 2026-11 | https://www.superclueai.com/data/generalboard/2026年11月.xlsx | 未找到（需人工确认许可） |
| Qwen4 Max（官方名 Qwen4-Max） | 未标注（通用榜） | SuperCLUE 2026-11 · 精确指令遵循（中文，规则 0/1） | 31.03 | 未公布 CI/SE；N=21 模型 | 2026-11 | https://www.superclueai.com/data/generalboard/2026年11月.xlsx | 未找到（需人工确认许可） |
| Grok 4.7（官方名 Grok-4.7） | 未标注（通用榜） | SuperCLUE 2026-11 · 精确指令遵循（中文，规则 0/1） | 27.59 | 未公布 CI/SE；N=21 模型 | 2026-11 | https://www.superclueai.com/data/generalboard/2026年11月.xlsx | 未找到（需人工确认许可） |
| MiMo-V2.6-Pro（官方名 MiMo-V2.6-Pro） | 未标注（通用榜） | SuperCLUE 2026-11 · 精确指令遵循（中文，规则 0/1） | 15.52 | 未公布 CI/SE；N=21 模型 | 2026-11 | https://www.superclueai.com/data/generalboard/2026年11月.xlsx | 未找到（需人工确认许可） |

**SuperCLUE 精确指令遵循版本不符/未入 roster（仅登记）**：DeepSeek-V4.1-Flash-1017 43.10、Hy4-Preview 31.03、GLM-5.3 17.24、GLM-5.3-Flash 20.69、MiniMax-M3 10.34、MiniMax-M3.1-Flash 5.17、Step-5-Preview 8.62、Qwen3.8-Max 20.69。**DeepSeek V4.1 Flash 1214、GLM-5.4、MiniMax M4、Kimi K3.2 Flash、Step 5、ERNIE-5.5-Flash-Preview：该榜 `未找到`**。

### 5.2 多模态中文题（偏好榜：Arena Vision · Chinese，单独列、不计能力分）

- 数据集：`lmarena-ai/leaderboard-dataset` config `vision`，category `chinese`，split `latest`，发布 **2026-12-28**，CC BY 4.0；共 143 行（模型-配置），榜单总票数页面口径 93,599 票。
- 对 29 款命中 **9 款**；**GLM-5.4 (Max) 是全榜第 1：1423.50（95% CI 1375.83–1471.16；161 票）**。Vision 主榜（overall，181 行）命中 14 款，详见附录 A.3。
- 这是人类看图问答偏好分（Bradley-Terry Elo 式），**不是客观多模态题正确率**；不可当客观分。

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| GLM-5.4 (Max) | Max | Arena Score · vision · chinese（多模态人类偏好） | 1423.50 | 95% CI 1375.83–1471.16；votes 161；variance 591.37 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Fable 5.2 (Max) | Max | Arena Score · vision · chinese（多模态人类偏好） | 1405.99 | 95% CI 1366.66–1445.33；votes 239；variance 402.74 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Opus 5.5 (High) | High | Arena Score · vision · chinese（多模态人类偏好） | 1378.83 | 95% CI 1350.50–1407.15；votes 454；variance 208.87 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Sonnet 5.5 (xHigh) | xHigh | Arena Score · vision · chinese（多模态人类偏好） | 1370.35 | 95% CI 1341.70–1398.99；votes 447；variance 213.57 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Step 5 Preview | 未标注 | Arena Score · vision · chinese（多模态人类偏好） | 1324.79 | 95% CI 1291.35–1358.23；votes 320；variance 291.08 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Mistral Large 4 | 未标注 | Arena Score · vision · chinese（多模态人类偏好） | 1313.19 | 95% CI 1282.52–1343.87；votes 406；variance 244.92 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| GPT-6.2 Astra (Max) | Max | Arena Score · vision · chinese（多模态人类偏好） | 1287.52 | 95% CI 1246.42–1328.63；votes 217；variance 439.84 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Grok 4.7 (xHigh) | xHigh | Arena Score · vision · chinese（多模态人类偏好） | 1281.42 | 95% CI 1256.07–1306.78；votes 628；variance 167.35 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| GPT-6.1 Terra (Max) | Max | Arena Score · vision · chinese（多模态人类偏好） | 1275.06 | 95% CI 1241.68–1308.44；votes 342；variance 290.06 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |

### 5.3 多模态中文客观榜（MMBench-CN / MMStar / OpenVLM 等）核实

| 榜 | 最新状态（2027-01-01 核实） | 对 29 款覆盖 | 许可 | 结论 |
|---|---|---|---|---|
| **MMBench-CN v1.1**（OpenCompass/上海 AI Lab） | 官方 leaderboard 数据刷新到 **2026-12-31**（Benchmark Almanac 读官方页），但榜上最新模型只有 2025-11 / 2026-03 的代际；Top10 是 CongRong-v2.0 88.3、Gemini 2.5 Pro 88.1、InternVL3-78B 87.9、Qwen2.5-VL-72B 87.4… | **0/29**（未见 roster 任何一款；未直拉全表，非全表断言） | 仓库 Apache-2.0；数据许可未找到 | `未找到`（对 roster） |
| **MMStar**（OpenVLM Leaderboard / VLMEvalKit） | `opencompass/open_vlm_leaderboard` HF Space（lastModified 2026-03-11）；OpenVLM 汇总页结果更新 **2026-06-30**；Top 是 SenseNova-V6-5-Pro / CongRong / InternVL 等 | **0/29**（Top 30 无 roster；Space 为 Gradio 需渲染，本次未逐行拉全表） | Apache-2.0（VLMEvalKit） | `未找到`（对 roster） |
| **OpenVLM Leaderboard**（Aggregate） | 最近更新 2026-06-30（BenchmarkList 快照）；评测模型 278 | 0/29（可见 Top 30 无 roster） | Apache-2.0 | 停更/覆盖不到 → 不进候选 |
| **OmniSpatial / EmbSpatial / SpatialBench / VSI-Bench 等** | 见 §8.2 空间视觉榜；这些是多模态空间题，最新排行榜也只到开源小模型/2026 中 | **0/29** | 各自论文/仓库（多数未给数据许可） | `未找到` |

## 6. ⑥ Hy4 / Step 5 / 文心（ERNIE-5.5-Flash-Preview）专门核查

> 严格区分 roster 正式名与旧版/Preview：**`Step-5-Preview` ≠ `Step 5`**、`Hy4-Preview` ≠ `Tencent Hy4`、`ERNIE 5.5 Flash`（无 Preview）≠ `ERNIE-5.5-Flash-Preview`。版本不一致的只登记在「版本不符」，不填入 roster 数据行。

### 6.1 Tencent Hy4

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| Tencent Hy4（官方名 Hy4） | 未标注（通用榜） | SuperCLUE 2026-11 · 总分 | 61.01 | 未公布 CI/SE；N=21 模型；官方排名第3（与第1/2分差<1分并列规则） | 2026-11 | https://www.superclueai.com/data/generalboard/2026年11月.xlsx | 未找到（需人工确认许可） |
| Tencent Hy4（官方名 Hy4） | 未标注（通用榜） | SuperCLUE 2026-11 · 精确指令遵循（中文） | 50.00 | 未公布 CI/SE；N=21 模型 | 2026-11 | https://www.superclueai.com/data/generalboard/2026年11月.xlsx | 未找到（需人工确认许可） |
| Tencent Hy4（官方名 Hy4） | 未标注（通用榜） | SuperCLUE 2026-11 · 智能体编程 | 57.69 | 未公布 CI/SE；N=21 模型 | 2026-11 | https://www.superclueai.com/data/generalboard/2026年11月.xlsx | 未找到（需人工确认许可） |
| Tencent Hy4（官方名 Hy4） | 未标注（通用榜） | SuperCLUE 2026-11 · 数理推理 | 68.42 | 未公布 CI/SE；N=21 模型 | 2026-11 | https://www.superclueai.com/data/generalboard/2026年11月.xlsx | 未找到（需人工确认许可） |
| Tencent Hy4（官方名 Hy4） | 未标注（通用榜） | SuperCLUE 2026-11 · 幻觉控制 | 52.22 | 未公布 CI/SE；N=21 模型 | 2026-11 | https://www.superclueai.com/data/generalboard/2026年11月.xlsx | 未找到（需人工确认许可） |
| Tencent Hy4（官方名 Hy4） | 未标注（通用榜） | SuperCLUE 2026-11 · 超长上下文 | 88.86 | 未公布 CI/SE；N=21 模型 | 2026-11 | https://www.superclueai.com/data/generalboard/2026年11月.xlsx | 未找到（需人工确认许可） |
| Hy4 (high)（OpenCompass 名） | high | OpenCompass V3.0 · 平均分数（文本评测） | 70.65 | 未公布 CI/SE | 2026/11/05 | https://rank.opencompass.org.cn/leaderboard/llm | 未找到（需人工确认许可；代码 Apache-2.0） |
| Tencent Hy4（Epoch 名 hy4-fp8-modal） | high（fp8-modal 变体） | GPQA Diamond · mean_score | 91.29% | stderr 1.73pp（未给 n） | 2026-12-09 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Tencent Hy4（Epoch 名 hy4-fp8-modal） | high（fp8-modal 变体） | OTIS Mock AIME 2024–25 · mean_score | 100.00% | stderr 0.00pp（未给 n） | 2026-12-09 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Tencent Hy4（Epoch 名 hy4-fp8-modal） | high（fp8-modal 变体） | FrontierMath T1–3 v2 · mean_score | 83.16% | stderr 2.22pp（未给 n） | 2026-12-09 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Tencent Hy4（Epoch 名 hy4-fp8-modal） | high（fp8-modal 变体） | FrontierMath Tier 4 v2 · mean_score | 63.41% | stderr 7.62pp（未给 n） | 2026-12-09 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Tencent Hy4（Epoch 名 hy4-fp8-modal） | high（fp8-modal 变体） | SimpleQA Verified · mean_score | 61.30% | stderr 1.54pp（未给 n） | 2026-12-09 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Tencent Hy4（Epoch 名 hy4-fp8-modal） | high（fp8-modal 变体） | Chess Puzzles · mean_score | 48.00% | stderr 5.02pp（未给 n） | 2026-12-09 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Tencent Hy4（Epoch 名 hy4-fp8-modal） | high（fp8-modal 变体） | Mystery Game Puzzles · mean_score | 38.00% | stderr 4.88pp（未给 n） | 2026-12-09 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Tencent Hy4 | 未标注 | Artificial Analysis · Intelligence Index（聚合） | 32 | 未公布 CI/SE（免费 API 仅聚合） | 2026-12-30 抓取（release 2026-11-03） | https://artificialanalysis.ai/ | 未找到（需人工确认许可） |
| Tencent Hy4 | 未标注 | Artificial Analysis · Finance / Strategy&Ops / Legal / Healthcare / Engineering / Economics 指数 | 40 / 50 / 37 / 41 / 38 / 41 | 未公布 CI/SE | 2026-12-30 抓取 | https://artificialanalysis.ai/ | 未找到（需人工确认许可） |
| Tencent Hy4 | 未标注 | Epoch Capabilities Index (ECI)（复合） | 160.41 | 95% CI 158.07–162.92 | 2026-11-04 | https://epoch.ai/benchmarks | CC BY 4.0 |

**Tencent Hy4 未找到**：LiveBench 2.0（表里无 Hy4）、LMArena Text/Vision（只有 Hy3 / Hy3 preview）、Vals Index、Scale HLE / HLE-Diamond、ARC Prize ARC-AGI-2 均 `未找到`。

### 6.2 Step 5（阶跃星辰）

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| Step 5 | 未标注 | Artificial Analysis · Intelligence Index（聚合） | 37 | 未公布 CI/SE（免费 API 仅聚合） | 2026-12-30 抓取（release 2026-11-30） | https://artificialanalysis.ai/ | 未找到（需人工确认许可） |
| Step 5 | 未标注 | Artificial Analysis · Finance / Strategy&Ops / Legal / Healthcare / Engineering / Economics 指数 | 52 / 53 / 48 / 45 / 43 / 50 | 未公布 CI/SE | 2026-12-30 抓取 | https://artificialanalysis.ai/ | 未找到（需人工确认许可） |

**Step 5 严格同名在其它的原始源均 `未找到`**：LiveBench 2.0（元数据有 `step-5-preview`，但 `table.csv` 无分数行）、Vals Index（只有 step-5-preview）、SuperCLUE（只有 Step-5-Preview）、OpenCompass（只有 Step 5 Preview）、LMArena（只有 Step 5 Preview）、Epoch（只有 step-5-preview：CritPt v2 Accuracy 54.57%、AA-Omniscience Accuracy 36.37% / Net 0.1643）、HLE-Diamond、ARC-AGI-2。
**版本不符参考（不填入 Step 5）**：Step 5 Preview — Arena text overall 1443.21（#79，12,127 票）；text_factuality overall 1449.23（#88）；text·chinese 1495.25（#69，938 票）；Vals Index 53.28%（stderr 1.195，2026-12-31 更新）；SuperCLUE 总分 41.23；OpenCompass 平均 64.72；AI 十项全能（`step-5` 键）28.2。

### 6.3 ERNIE-5.5-Flash-Preview（文心）

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| ERNIE-5.5-Flash-Preview（AA 名 ERNIE 5.5 Flash Preview） | 未标注 | Artificial Analysis · Intelligence Index（聚合） | 29 | 未公布 CI/SE（免费 API 仅聚合） | 2026-12-30 抓取（release 2026-11-23） | https://artificialanalysis.ai/ | 未找到（需人工确认许可） |
| ERNIE-5.5-Flash-Preview（AA 名 ERNIE 5.5 Flash Preview） | 未标注 | Artificial Analysis · Finance / Strategy&Ops / Legal / Healthcare / Engineering / Economics 指数 | 43 / 49 / 39 / 38 / 33 / 40 | 未公布 CI/SE | 2026-12-30 抓取 | https://artificialanalysis.ai/ | 未找到（需人工确认许可） |

**ERNIE-5.5-Flash-Preview 在其它源均 `未找到`**：LiveBench 2.0（无此模型/无 ERNIE 行）、LMArena Text/Vision（只有 ERNIE 5.1 / 5.0 等旧版）、SuperCLUE 2026-11（21 款里无 ERNIE）、OpenCompass（无）、Vals Index（无）、Epoch（无 ERNIE 行）、HLE/HLE-Diamond、ARC-AGI-2 均无。AI 十项全能只有 `ernie-5-5-flash`（无 Preview 字样，23.0）——版本不符，不填。

## 7. 【新增最优先】Claude Opus 5.6 与 GPT-6.3 Astra 在各独立原始来源的实际测试档位（最高档 vs 常用档严格分列）

> **先钉口径**：各源对「档位」的命名不同（Anthropic/OpenAI 的 low/medium/high/xhigh/max；GPT-6.3 Astra 还有 `Persistent`）。**没有任何一个源给这两款标出名为「default」或「standard」的分数**（AA 名称里的 `Default Fallback` 是「安全分类器拒答时回退旧模型」的机制，不是默认 effort）。因此本表**逐档照实列**；凡官网只展示一档（如 LMArena 的 Opus 5.6 只显示 `(Medium)`、GPT-6.3 Astra 只显示 `(Max)`），直接标明该档，绝不把它冒充最高档或默认档。**跨档不可混排**。

### 7.1 各源档位总览（先看表）

| 源 | Claude Opus 5.6 实际档位 | GPT-6.3 Astra 实际档位 | 备注 |
|---|---|---|---|
| LiveBench 2.0（2026-12-16） | **max**（官方唯一档；带 refusal fallback） | **max**（官方唯一档） | 单次运行、无 CI/SE |
| Epoch AI · CritPt v2 | xhigh / medium / low / max / high（**xhigh 最高 84.86 > max 83.14**） | max / xhigh / high / medium / low（max 最高 84.00） | 无 stderr 列 |
| Epoch AI · AA-Omniscience | max / xhigh / high / medium / low（Accuracy max 最高 76.2；Net max 0.688） | max / xhigh / high / medium / low（Accuracy max 65.37 最高；**Net xhigh 0.449 > max 0.432**） | 带 Net（含幻觉惩罚） |
| Epoch AI · ARC-AGI-2 | max / low / xhigh / high / medium（max 95.42%） | max / xhigh / high / medium / low（max 95.83%） | Epoch 转录 ARC 官方 |
| Artificial Analysis 免费 API（2026-12-30 缓存） | Max 65 / Xhigh 62 / High 61 / Medium 59 / Low 59（**全带 Default Fallback**） | Low 39 / Medium 54 / High 58 / Xhigh 59 / Max 61 / Persistent 61 | 仅复合 Intelligence Index；单评测无 API |
| Artificial Analysis 公开评测页（HLE-Diamond） | 页面仅列 Top-3 摘要：**Max (Default Fallback) 75.9%** | 摘要只给 Reasoning 分区：**Persistent 88.0%、Max 86.6%**（综合分未在静态页） | 无公开 API/无全表 |
| Scale Labs · HLE-Diamond | **high 69.00% ±2.87（第2名）** | **未找到**（37 行榜单无 GPT-6.3 Astra） | 与 AA 的 HLE-Diamond 是不同评测方，别混 |
| ARC Prize 官方 | **Max 95.4%**（2026-12-21） | **Max 95.8%**（2026-12-11，partial dataset coverage） | 官方榜只上 Max 一档 |
| Vals Index v2.3 | **未标注**（`reasoning_effort=null`），Overall 70.03%±1.223 | **max**（`reasoning_effort=max`），Overall 71.74%±1.129 | Vals 不称「默认档」 |
| LMArena（2026-12-28） | **只上 Medium**：text overall 1468.12 / chinese 1506.45 / factuality 1475.98 / style-control 1494.60；**无 Max 行** | **只上 Max**：text overall 1546.82 / chinese 1583.53 / factuality 1543.52 / style-control 1550.81 / vision overall 1377.1 | 不同档不能对比 |
| SuperCLUE 2026-11 | **未找到**（21 款无 Opus 5.6） | **未找到**（无 GPT-6.3 Astra） | — |
| OpenCompass V3.0 | **未找到**（榜无 Opus 5.6） | **未找到**（只有 GPT-6.2 Astra (max) 76.01） | — |

### 7.2 Epoch AI 多档位逐档 8 列行（CritPt v2 / AA-Omniscience / ARC-AGI-2）

> 数据源：`https://epoch.ai/data/benchmark_data.zip`（2026-12-31 zip；最新 Started 2026-12-21/22），CC BY 4.0。CritPt v2 / AA-Omniscience / ARC-AGI-2 三表**没有 stderr 列**（原表如此，不补算）。档位后缀取自 `Model version` 的 `_<tier>`；`claude-opus-5-6` 官方版本名为 `claude-opus-5-6_<tier>`，`gpt-6.3-astra` 为 `gpt-6.3-astra_<tier>`。

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| Claude Opus 5.6（claude-opus-5-6_max） | max | AA-Omniscience · Accuracy | 76.20% | 同场 Net Score=0.6883（含幻觉惩罚）；原表无 stderr/CI | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Claude Opus 5.6（claude-opus-5-6_xhigh） | xhigh | AA-Omniscience · Accuracy | 76.10% | 同场 Net Score=0.6747（含幻觉惩罚）；原表无 stderr/CI | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Claude Opus 5.6（claude-opus-5-6_high） | high | AA-Omniscience · Accuracy | 74.93% | 同场 Net Score=0.6623（含幻觉惩罚）；原表无 stderr/CI | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Claude Opus 5.6（claude-opus-5-6_medium） | medium | AA-Omniscience · Accuracy | 74.17% | 同场 Net Score=0.6507（含幻觉惩罚）；原表无 stderr/CI | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Claude Opus 5.6（claude-opus-5-6_low） | low | AA-Omniscience · Accuracy | 74.17% | 同场 Net Score=0.6480（含幻觉惩罚）；原表无 stderr/CI | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Claude Opus 5.6（claude-opus-5-6_max） | max | ARC-AGI-2 · Score | 95.42% | 原表无 stderr/CI；semi-private 120 题 | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Claude Opus 5.6（claude-opus-5-6_xhigh） | xhigh | ARC-AGI-2 · Score | 93.75% | 原表无 stderr/CI；semi-private 120 题 | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Claude Opus 5.6（claude-opus-5-6_high） | high | ARC-AGI-2 · Score | 93.33% | 原表无 stderr/CI；semi-private 120 题 | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Claude Opus 5.6（claude-opus-5-6_medium） | medium | ARC-AGI-2 · Score | 92.50% | 原表无 stderr/CI；semi-private 120 题 | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Claude Opus 5.6（claude-opus-5-6_low） | low | ARC-AGI-2 · Score | 95.00% | 原表无 stderr/CI；semi-private 120 题 | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Claude Opus 5.6（claude-opus-5-6_max） | max | CritPt v2 · Accuracy | 83.14% | 原表无 stderr/CI（未给 n） | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Claude Opus 5.6（claude-opus-5-6_xhigh） | xhigh | CritPt v2 · Accuracy | 84.86% | 原表无 stderr/CI（未给 n） | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Claude Opus 5.6（claude-opus-5-6_high） | high | CritPt v2 · Accuracy | 82.57% | 原表无 stderr/CI（未给 n） | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Claude Opus 5.6（claude-opus-5-6_medium） | medium | CritPt v2 · Accuracy | 83.71% | 原表无 stderr/CI（未给 n） | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Claude Opus 5.6（claude-opus-5-6_low） | low | CritPt v2 · Accuracy | 83.43% | 原表无 stderr/CI（未给 n） | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| GPT-6.3 Astra（gpt-6.3-astra_max） | max | AA-Omniscience · Accuracy | 65.37% | 同场 Net Score=0.4320（含幻觉惩罚）；原表无 stderr/CI | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| GPT-6.3 Astra（gpt-6.3-astra_xhigh） | xhigh | AA-Omniscience · Accuracy | 65.17% | 同场 Net Score=0.4490（含幻觉惩罚）；原表无 stderr/CI | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| GPT-6.3 Astra（gpt-6.3-astra_high） | high | AA-Omniscience · Accuracy | 62.80% | 同场 Net Score=0.4310（含幻觉惩罚）；原表无 stderr/CI | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| GPT-6.3 Astra（gpt-6.3-astra_medium） | medium | AA-Omniscience · Accuracy | 60.43% | 同场 Net Score=0.4063（含幻觉惩罚）；原表无 stderr/CI | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| GPT-6.3 Astra（gpt-6.3-astra_low） | low | AA-Omniscience · Accuracy | 58.67% | 同场 Net Score=0.3750（含幻觉惩罚）；原表无 stderr/CI | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| GPT-6.3 Astra（gpt-6.3-astra_max） | max | ARC-AGI-2 · Score | 95.83% | 原表无 stderr/CI；semi-private 120 题 | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| GPT-6.3 Astra（gpt-6.3-astra_xhigh） | xhigh | ARC-AGI-2 · Score | 94.17% | 原表无 stderr/CI；semi-private 120 题 | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| GPT-6.3 Astra（gpt-6.3-astra_high） | high | ARC-AGI-2 · Score | 93.33% | 原表无 stderr/CI；semi-private 120 题 | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| GPT-6.3 Astra（gpt-6.3-astra_medium） | medium | ARC-AGI-2 · Score | 89.58% | 原表无 stderr/CI；semi-private 120 题 | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| GPT-6.3 Astra（gpt-6.3-astra_low） | low | ARC-AGI-2 · Score | 86.25% | 原表无 stderr/CI；semi-private 120 题 | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| GPT-6.3 Astra（gpt-6.3-astra_max） | max | CritPt v2 · Accuracy | 84.00% | 原表无 stderr/CI（未给 n） | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| GPT-6.3 Astra（gpt-6.3-astra_xhigh） | xhigh | CritPt v2 · Accuracy | 83.43% | 原表无 stderr/CI（未给 n） | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| GPT-6.3 Astra（gpt-6.3-astra_high） | high | CritPt v2 · Accuracy | 83.14% | 原表无 stderr/CI（未给 n） | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| GPT-6.3 Astra（gpt-6.3-astra_medium） | medium | CritPt v2 · Accuracy | 79.71% | 原表无 stderr/CI（未给 n） | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| GPT-6.3 Astra（gpt-6.3-astra_low） | low | CritPt v2 · Accuracy | 74.86% | 原表无 stderr/CI（未给 n） | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |


### 7.3 Artificial Analysis 免费 API 逐档 8 列行（Intelligence Index 聚合；缓存 2026-12-30）

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| GPT-6.3 Astra（AA 名 GPT-6.3 Astra (Low)） | Low | Artificial Analysis Intelligence Index v5.1.1（聚合） | 39 | 未公布 CI/SE（免费 API 不给单评测字段） | 2026-12-30 抓取 | https://artificialanalysis.ai/ | 未找到（需人工确认许可） |
| GPT-6.3 Astra（AA 名 GPT-6.3 Astra (Max)） | Max | Artificial Analysis Intelligence Index v5.1.1（聚合） | 61 | 未公布 CI/SE（免费 API 不给单评测字段） | 2026-12-30 抓取 | https://artificialanalysis.ai/ | 未找到（需人工确认许可） |
| Claude Opus 5.6（AA 名 Claude Opus 5.6 (Medium, Default Fallback)） | Medium, Default Fallback | Artificial Analysis Intelligence Index v5.1.1（聚合） | 59 | 未公布 CI/SE（免费 API 不给单评测字段） | 2026-12-30 抓取 | https://artificialanalysis.ai/ | 未找到（需人工确认许可） |
| GPT-6.3 Astra（AA 名 GPT-6.3 Astra (Xhigh)） | Xhigh | Artificial Analysis Intelligence Index v5.1.1（聚合） | 59 | 未公布 CI/SE（免费 API 不给单评测字段） | 2026-12-30 抓取 | https://artificialanalysis.ai/ | 未找到（需人工确认许可） |
| GPT-6.3 Astra（AA 名 GPT-6.3 Astra (Persistent)） | Persistent | Artificial Analysis Intelligence Index v5.1.1（聚合） | 61 | 未公布 CI/SE（免费 API 不给单评测字段） | 2026-12-30 抓取 | https://artificialanalysis.ai/ | 未找到（需人工确认许可） |
| Claude Opus 5.6（AA 名 Claude Opus 5.6 (Xhigh, Default Fallback)） | Xhigh, Default Fallback | Artificial Analysis Intelligence Index v5.1.1（聚合） | 62 | 未公布 CI/SE（免费 API 不给单评测字段） | 2026-12-30 抓取 | https://artificialanalysis.ai/ | 未找到（需人工确认许可） |
| GPT-6.3 Astra（AA 名 GPT-6.3 Astra (High)） | High | Artificial Analysis Intelligence Index v5.1.1（聚合） | 58 | 未公布 CI/SE（免费 API 不给单评测字段） | 2026-12-30 抓取 | https://artificialanalysis.ai/ | 未找到（需人工确认许可） |
| GPT-6.3 Astra（AA 名 GPT-6.3 Astra (Medium)） | Medium | Artificial Analysis Intelligence Index v5.1.1（聚合） | 54 | 未公布 CI/SE（免费 API 不给单评测字段） | 2026-12-30 抓取 | https://artificialanalysis.ai/ | 未找到（需人工确认许可） |
| Claude Opus 5.6（AA 名 Claude Opus 5.6 (High, Default Fallback)） | High, Default Fallback | Artificial Analysis Intelligence Index v5.1.1（聚合） | 61 | 未公布 CI/SE（免费 API 不给单评测字段） | 2026-12-30 抓取 | https://artificialanalysis.ai/ | 未找到（需人工确认许可） |
| Claude Opus 5.6（AA 名 Claude Opus 5.6 (Max, Default Fallback)） | Max, Default Fallback | Artificial Analysis Intelligence Index v5.1.1（聚合） | 65 | 未公布 CI/SE（免费 API 不给单评测字段） | 2026-12-30 抓取 | https://artificialanalysis.ai/ | 未找到（需人工确认许可） |
| Claude Opus 5.6（AA 名 Claude Opus 5.6 (Low, Default Fallback)） | Low, Default Fallback | Artificial Analysis Intelligence Index v5.1.1（聚合） | 59 | 未公布 CI/SE（免费 API 不给单评测字段） | 2026-12-30 抓取 | https://artificialanalysis.ai/ | 未找到（需人工确认许可） |


### 7.4 LiveBench 2.0 / Vals / LMArena / HLE / ARC 的档位行

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| Claude Opus 5.6 | max | LiveBench 2.0 · reasoning | 92.1 | 单次运行；无 CI/SE；n=202 题 | 2026-12-16 | https://livebench.ai/data/20261216/table.csv | Apache-2.0 |
| Claude Opus 5.6 | max | LiveBench 2.0 · coding | 88.5 | 单次运行；无 CI/SE；n=22 题 | 2026-12-16 | https://livebench.ai/data/20261216/table.csv | Apache-2.0 |
| Claude Opus 5.6 | max | LiveBench 2.0 · long_agentic | 80.0 | 单次运行；无 CI/SE；n=18 题 | 2026-12-16 | https://livebench.ai/data/20261216/table.csv | Apache-2.0 |
| GPT-6.3 Astra | max | LiveBench 2.0 · reasoning | 90.1 | 单次运行；无 CI/SE；n=202 题 | 2026-12-16 | https://livebench.ai/data/20261216/table.csv | Apache-2.0 |
| GPT-6.3 Astra | max | LiveBench 2.0 · coding | 88.6 | 单次运行；无 CI/SE；n=22 题 | 2026-12-16 | https://livebench.ai/data/20261216/table.csv | Apache-2.0 |
| GPT-6.3 Astra | max | LiveBench 2.0 · long_agentic | 74.4 | 单次运行；无 CI/SE；n=18 题 | 2026-12-16 | https://livebench.ai/data/20261216/table.csv | Apache-2.0 |
| Claude Opus 5.6 | 未标注（Vals reasoning_effort=null） | Vals Index v2.3 · Overall | 70.03% | stderr 1.223（±1 SE）；未给 n | 2026-12-30 | https://www.vals.ai/benchmarks/vals_index | 未找到（需人工确认许可） |
| GPT-6.3 Astra | max | Vals Index v2.3 · Overall | 71.74% | stderr 1.129（±1 SE）；未给 n | 2026-12-30 | https://www.vals.ai/benchmarks/vals_index | 未找到（需人工确认许可） |
| GPT-6.3 Astra (Max) | Max | Arena Score · text · chinese（偏好） | 1583.53（HF 值；**与 Arena 逐模型页 1568±32 同票数差异，待核对、未定稿**） | 95% CI 1550.95–1616.11；votes 355 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Opus 5.6 (Medium) | Medium | Arena Score · text · chinese（偏好） | 1506.45（HF 值；**与 Arena 逐模型页 1545±35 同票数差异，待核对、未定稿**） | 95% CI 1472.31–1540.59；votes 293 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Kimi K3.1 Pro (Max) | Max | Arena Score · text_factuality · chinese | 1531.50 | 95% CI 1513.92–1549.08；votes 927 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| GPT-6.3 Astra (Max) | Max | Arena Score · text · overall（偏好） | 1546.82 | 95% CI 1537.03–1556.62；votes 5463；variance 24.96 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Opus 5.6 (Medium) | Medium | Arena Score · text · overall（偏好） | 1468.12 | 95% CI 1458.36–1477.87；votes 4625；variance 24.77 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| GPT-6.3 Astra (Max) | Max | Arena Score · text_factuality · overall | 1543.52 | 95% CI 1535.38–1551.66；votes 5463；variance 17.26 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Opus 5.6 (Medium) | Medium | Arena Score · text_factuality · overall | 1475.98 | 95% CI 1467.70–1484.27；votes 4625；variance 17.87 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| GPT-6.3 Astra (Max) | Max | Arena Score · text_style_control · overall | 1550.81 | 95% CI 1540.98–1560.64；votes 5463；variance 25.17 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Opus 5.6 (Medium) | Medium | Arena Score · text_style_control · overall | 1494.60 | 95% CI 1484.79–1504.40；votes 4625；variance 25.03 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Opus 5.6 | high | Scale HLE-Diamond · Overall Accuracy | 69.00% | ±2.87（95% CI）；1000 题 | 2027-01-01 抓取 | https://labs.scale.com/leaderboard/hle-diamond | MIT（cais/hle 数据集）；榜单许可未找到 |
| GPT-6.3 Astra | max | ARC Prize ARC-AGI-2 · Semi-Private | 95.8% | 未给 CI；120 题 semi-private；partial dataset coverage | 2026-12-11 | https://arcprize.org/leaderboard | 未找到（需人工确认许可） |
| Claude Opus 5.6 | max | ARC Prize ARC-AGI-2 · Semi-Private | 95.4% | 未给 CI；120 题 semi-private | 2026-12-21 | https://arcprize.org/leaderboard | 未找到（需人工确认许可） |

**7.5 本项 未找到 清单**：两款在 SuperCLUE 2026-11、OpenCompass V3.0、Scale HLE（原版）、LiveBench v1 均 `未找到`；GPT-6.3 Astra 在 Scale HLE-Diamond 37 行榜中 `未找到`；两款均**没有**任何源给出「default / standard」档位。LMArena 的 Opus 5.6 只有 `Medium`、GPT-6.3 Astra 只有 `Max`——主榜若采 LMArena，只能照实标「非最高档」/「最高档」且不与其他源混排。

## 8. 【v3 追加三条】

### 8.1 (v3-1) 数学基准：新题、头部未满分、≥20/29、免费公开原始榜

**结论：严格四项条件同时满足的单一独立原始数学榜：`未找到`。**

| 候选 | 覆盖/29 | 是否新题（防污染） | 头部是否满分/饱和 | 免费公开原始 | 许可 | 判定 |
|---|---|---|---|---|---|---|
| Epoch · **FrontierMath Tiers 1–3 v2 (Private)** | **20** | ✅ v2 私有题（2026-06-12 换版） | ❌ 榜首 Claude Fable 5.2 max **95.09%**；Epoch `benchmark_metadata.csv` 自标 `score_ceiling=0.95` → **已顶天花板** | ✅ 公开 zip | CC BY 4.0 | ❌ 覆盖✓但饱和；且缺 Opus 5.6/Sonnet 5.6/Kimi K3.2 Flash/DeepSeek 1214/MiniMax M4 等 |
| Epoch · **FrontierMath Tier 4 v2 (Private)** | **20** | ✅ 私有新题 | ❌ 榜首 GPT-6.3 Astra max **100.00%**（stderr 0） | ✅ | CC BY 4.0 | ❌ 饱和 |
| Epoch · **OTIS Mock AIME 2024–2025** | **22** | 旧模拟卷（2024-12） | ❌ 多款 100%（stderr 0） | ✅ | CC BY 4.0 | ❌ 饱和 |
| MathArena · **ArXivMath Overall（活跃）** | 14（Overall 25 行） | ✅ 近月 arXiv 论文新题 | ❌ 榜首 GPT-6.3 Astra max 97.93%±1.90%（接近满） | ✅ `matharena.ai` | MIT 代码 / CC-BY-NC-SA-4.0（smallmath） | ❌ 覆盖<20 |
| MathArena · **ArXivMath 2026-09 / 10 / 11** | 12 / 13 / 9 | ✅ 53 / 47 / 49 题，近月 arXiv | ❌ 09 月榜首 GPT-6.3 Astra max 100.00%；10 月 97.87%；11 月 95.92% | ✅ | 同上 | ❌ 覆盖<20（11 月 12 模型） |
| MathArena · **SmallMath Overall（6 级×100 题）** | 11 | ✅ 2026 竞赛题、整数答案 | ❌ Overall 榜首 GPT-6.1 Sol (high) 99.83%±0.23；L1/L5/L6 榜首 100% | ✅ HF `MathArena/smallmath` | CC-BY-NC-SA-4.0 | ❌ 覆盖<20 + 饱和；且大量档位是 low/minimal |
| MathArena · AIME 2026 / HMMT Feb 2026 / Putnam 2025 | **0** | 曾是 live | ❌ 已 Deprecated，AIME2026/HMMT 榜首 100% | ✅ | 同上 | ❌ 弃用/覆盖 0 |
| PutnamBench 官方（672 Lean 题） | 0 个 roster 直接模型（41 条多为 prover/ensemble 系统） | ✅ Lean 形式化新题 | ❌ 5 个系统 100% 已解完（按成本排） | ✅ | `未找到（需人工确认许可）`；仓库 Apache-2.0 | ❌ 非模型直测/已满 |
| LiveBench Math（v1） | 0 live（v1 冻结 2026-01-08） | — | — | 数据公开但旧 | Apache-2.0 | ❌ 停更 |
| AA · AIME 2025 / MATH-500（Legacy） | 未直拉（页面显示 27 of 270 models，静态页仅 Top-3） | ❌ Legacy、已移出 Index | ❌ AIME 2025 榜首 GPT-5.2 Xhigh 99.0% | 页面公开但无 API | 未找到 | ❌ Legacy/饱和/不可直拉 |
| HLE-Diamond（1000 题，500 reasoning+500 knowledge） | 15 | ✅ | 72.40%（未满）但非纯数学 | ✅ | MIT 数据 | ❌ 15<20 |

**8 列数据行（关键档位/头尾对照）**

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| claude-fable-5-2 | max | FrontierMath Tiers 1–3 v2 · mean_score | 95.09% | stderr 1.28pp；未给 n；Epoch 天花板 0.95 | 2026-11-06 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| gpt-6.3-astra | max | FrontierMath Tiers 1–3 v2 · mean_score | 94.39% | stderr 1.37pp；未给 n；Epoch 天花板 0.95 | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| gemini-4-argon | high | FrontierMath Tiers 1–3 v2 · mean_score | 85.96% | stderr 2.06pp；未给 n；Epoch 天花板 0.95 | 2026-10-13 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| hy4-fp8-modal | high | FrontierMath Tiers 1–3 v2 · mean_score | 83.16% | stderr 2.22pp；未给 n；Epoch 天花板 0.95 | 2026-12-09 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| gpt-6.3-astra | max | FrontierMath Tier 4 v2 · mean_score | 100.00% | stderr 0.00pp；未给 n | 2026-12-11 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| GPT-6.3 Astra | max | MathArena · ArXivMath Overall（2026 各月汇总） | 97.93% | ±1.90%（MathArena 95% CI；Overall 25 模型） | 2027-01-01 抓取 | https://matharena.ai/ | MIT（代码）/CC-BY-NC-SA-4.0（数据集） |
| GPT-6.3 Astra | max | MathArena · ArXivMath 09/2026 | 100.00% | ±0.00%（95% CI）；53 题 / 23 模型 | 2026-09 期 | https://matharena.ai/ | MIT（代码） |
| GPT-6.1 Sol | high | MathArena · SmallMath Overall（6 级×100 题） | 99.83% | ±0.23%（95% CI）；600 题 / 33 模型 | 2027-01-01 抓取 | https://matharena.ai/ | CC-BY-NC-SA-4.0（数据集） |

### 8.2 (v3-2) 空间基准：文字空间题 vs 看图（视觉）空间题，各要求 ≥50 题

#### A. 文字空间题（text-only）

| 候选 | 题量 | 覆盖/29 | 最新日期 | 头部分布 | 许可 | 判定 |
|---|---|---|---|---|---|---|
| LiveBench 2.0 · **Reasoning → Spatial** 子项 | **50 题**（breakdown.json 明标 tasks=50） | **23** | 2026-12-16 | **饱和**：最高 100.0（Claude Fable 5.2、Gemini 4 Carbon、Gemini Helium、Kimi K3.1 Pro、Kimi K3.2 Flash 等多款 100）；最低 88.0（Claude Haiku 5.5）；多数 94–98 | Apache-2.0 | ✅ **唯一同时满足 ≥50 题 + 覆盖≥20 的单一原始源**；但天花板饱和，只可作专项实验榜，与 v3 的「空间推理仅做专项实验榜、不入主榜」一致 |
| StepGame（多跳空间关系） | 数千题（原库） | 0（榜上 GPT-5.1/Qwen3-32B/LLaMA3.1 等旧模型） | 2026-06 有论文复测（sota2 汇总），非 live 模型榜 | 旧 | 未找到 | ❌ 0/29 |
| SpatialEval（文字/图两版） | 1500 题 | 0（论文只到 GPT-4o/Phi-4-reasoning） | 2025–2026 个别 lab 自报 | 旧 | 未找到 | ❌ 0/29 |
| AI 十项全能 `luban`（空间类 task） | 13 task 之一（非独立≥50题空间基准） | 有 roster 值（如 Hy4 0.0、Step 5 7.1） | 2026-12-19 | — | 未找到 | ⚠ 非独立空间基准，仅旁证 |

**LiveBench 2.0 Spatial 子项 8 列行（关键模型/四款 v3-3 中三款在榜）**

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| Claude Opus 5.6 | max/high 等以 LiveBench 名列 | LiveBench 2.0 · Reasoning → Spatial（文字空间）｜⚠ 与 Cue #1078 交叉核验存疑/待回原始表复核，暂不作为定稿通用空间能力分 | 98.0 | 单次运行；无 CI/SE；n=50 题 | 2026-12-16 | https://livebench.ai/data/20261216/breakdown.json | Apache-2.0 |
| Claude Sonnet 5.6 | max/high 等以 LiveBench 名列 | LiveBench 2.0 · Reasoning → Spatial（文字空间）｜⚠ 与 Cue #1078 交叉核验存疑/待回原始表复核，暂不作为定稿通用空间能力分 | 98.0 | 单次运行；无 CI/SE；n=50 题 | 2026-12-16 | https://livebench.ai/data/20261216/breakdown.json | Apache-2.0 |
| Kimi K3.2 Flash | max/high 等以 LiveBench 名列 | LiveBench 2.0 · Reasoning → Spatial（文字空间）｜⚠ 与 Cue #1078 交叉核验存疑/待回原始表复核，暂不作为定稿通用空间能力分 | 100.0 | 单次运行；无 CI/SE；n=50 题 | 2026-12-16 | https://livebench.ai/data/20261216/breakdown.json | Apache-2.0 |
| GPT-6.3 Astra | max/high 等以 LiveBench 名列 | LiveBench 2.0 · Reasoning → Spatial（文字空间）｜⚠ 与 Cue #1078 交叉核验存疑/待回原始表复核，暂不作为定稿通用空间能力分 | 98.0 | 单次运行；无 CI/SE；n=50 题 | 2026-12-16 | https://livebench.ai/data/20261216/breakdown.json | Apache-2.0 |
| Qwen4 Max | max/high 等以 LiveBench 名列 | LiveBench 2.0 · Reasoning → Spatial（文字空间）｜⚠ 与 Cue #1078 交叉核验存疑/待回原始表复核，暂不作为定稿通用空间能力分 | 98.0 | 单次运行；无 CI/SE；n=50 题 | 2026-12-16 | https://livebench.ai/data/20261216/breakdown.json | Apache-2.0 |
| Kimi K3.1 Pro | max/high 等以 LiveBench 名列 | LiveBench 2.0 · Reasoning → Spatial（文字空间）｜⚠ 与 Cue #1078 交叉核验存疑/待回原始表复核，暂不作为定稿通用空间能力分 | 100.0 | 单次运行；无 CI/SE；n=50 题 | 2026-12-16 | https://livebench.ai/data/20261216/breakdown.json | Apache-2.0 |
| Claude Fable 5.2 | max/high 等以 LiveBench 名列 | LiveBench 2.0 · Reasoning → Spatial（文字空间）｜⚠ 与 Cue #1078 交叉核验存疑/待回原始表复核，暂不作为定稿通用空间能力分 | 100.0 | 单次运行；无 CI/SE；n=50 题 | 2026-12-16 | https://livebench.ai/data/20261216/breakdown.json | Apache-2.0 |
| Claude Haiku 5.5 | max/high 等以 LiveBench 名列 | LiveBench 2.0 · Reasoning → Spatial（文字空间）｜⚠ 与 Cue #1078 交叉核验存疑/待回原始表复核，暂不作为定稿通用空间能力分 | 88.0 | 单次运行；无 CI/SE；n=50 题 | 2026-12-16 | https://livebench.ai/data/20261216/breakdown.json | Apache-2.0 |

#### A-2. 交叉核验：Cue `#1078` 空间分数性质纠正（2026-12-28 系统卡；并入）

> Cue `#1078` 补核 Anthropic 空间分数，纠正把 Spatial 98/100 当作可核验成绩的风险。以下 3 条按 Cue `#1078` 原样并入（8 列）：

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| Claude Opus 5.6 | effort 未找到；有 Bash/文件编辑器/预装套件 | LatchBio SpatialBench Verified | 77.9% | 误差/样本数未找到 | 实际评测日期未找到；系统卡发布 2026-12-21 | https://assets.claude.com/7996e9381a207d0a7254bfc3aa6d8a39cb4f5fa9.pdf §8.18.1 | 许可未找到 |
| Claude Sonnet 5.6 | effort 未找到；有 Bash/文件编辑器/预装套件 | LatchBio SpatialBench Verified | 83.3% | 误差/样本数未找到 | 实际评测日期未找到；系统卡发布 2026-12-21 | https://assets.claude.com/7996e9381a207d0a7254bfc3aa6d8a39cb4f5fa9.pdf §8.18.1 | 许可未找到 |
| Kimi K3.2 Flash | 未找到 | 空间基准与分数 | 未找到（“Spatial 100”未找到原始依据） | 未找到 | 未找到 | https://www.kimi.ai/blog/kimi-k3-2-flash；https://platform.kimi.ai/docs/guide/kimi-k3-2-flash-quickstart | 许可未找到 |

**性质与处置（Muse `#1080` 口径，硬性）**：
- `LatchBio SpatialBench Verified` 是**生物信息学空间转录组/染色质可及性数据分析测试**，**不是通用空间推理**；**绝不把 77.9% / 83.3% 写成通用空间能力分**。上站复用前须先核清 Bench 数据许可；effort、实际实测日、误差、样本数均 `未找到`。
- **原报告 §8.2-A / §8.3-B 的 LiveBench Spatial `98.0 / 100.0` 已回原始表复核来源 URL**：`https://livebench.ai/data/20261216/breakdown.json`（2027-01-01 复拉 HTTP 200，53,950 B，与缓存一致）：`Reasoning.parts` 中 `Spatial` `tasks=50`；`Reasoning.models.claude-opus-5.6.scores.Spatial=98.0`、`claude-sonnet-5.6=98.0`、`kimi-k3.2-flash=100.0` 确实存在。但该子项**天花板饱和**（多款 100、最低 88）、**单次运行无 CI/SE**，且与 Cue `#1078` 的官方页面核验结论不一致 → 按 Muse `#1080` 要求统一标注：**与 Cue `#1078` 交叉核验存疑/待回原始表复核，暂不作为定稿通用空间能力分**；只作专项实验榜的待复核原始记录。
- **Kimi K3.2 Flash 空间成绩**：按 Cue `#1078` 对 Kimi 官方博客/文档核验为 `未找到`（“Spatial 100”在 Kimi 官方页面未找到依据）；原报告 LiveBench 表里的 100.0 仅作为待复核的第三方原始记录保留并加上述警示，**不作为定稿成绩**。

#### B. 看图（视觉）空间题（VLM / video）

| 候选 | 题量 | 覆盖/29 | 最新状态 | 许可 | 判定 |
|---|---|---|---|---|---|
| **MindCube**（多视角空间推理，Epoch 镜像） | 研究基准 >50 题（Epoch 仅收 5 行） | **0**（5 行是 Gemma-3-12B / Qwen2.5-VL 等旧开源模型） | Epoch zip 最新；原始 `mind-cube.github.io` | CC BY 4.0（Epoch 镜像） | ❌ 0/29 |
| **SpatialViz-Bench**（Epoch 镜像） | 研究基准 >50 题（Epoch 仅收 8 行） | **0**（Qwen2.5-VL-72B 等，2024–2025 模型） | Epoch zip | CC BY 4.0（Epoch 镜像） | ❌ 0/29 |
| **VSI-Bench**（egocentric video，5,000+ 题，8 任务） | >5,000 题 | **0**（榜上 LFM3-VL-2B 63.3、Qwen3.5-4B 50.5、GPT-5.6 Luna 49.2 等；无 roster 模型） | Papers with Code/Village 2026-10-27 更新 | 未找到 | ❌ 0/29 |
| **SpatialBench**（first-person video，1,347 题 / 15 任务，5 级认知） | 1,347 题 | **0**（论文 2026-03 的 MLLM 旧代） | arXiv 2511.21471v2 | 未找到 | ❌ 0/29 |
| **OmniSpatial**（1.5K+ 题，4 大类 50 子类） | >1,500 题 | **0**（官方榜最新 Gemini 2.5 Flash，2025-05） | ICLR 2026 官网榜 | 未找到 | ❌ 0/29 |
| **EmbSpatial-Bench**（3,640 题） | 3,640 题 | **0**（榜上 Qwen3.5/3.6 系、GPT-5.2 等，无 roster） | Village 2026-10-27 更新 | 未找到 | ❌ 0/29 |
| **ARC-AGI-2**（相邻：视觉抽象推理，非空间基准） | 120 题 semi-private | **15**（GPT-6.3 Astra Max 95.8%、Opus 5.6 Max 95.4% 等） | 2027-01-01 页面 | 未找到（任务集 Apache-2.0） | ⚠ 不冒充空间基准；可作视觉推理旁证 |

**结论**：**视觉空间题没有找到任何覆盖 roster ≥20 的免费公开原始榜**（全部 0/29，多为开源小模型内部竞赛）；若要做视觉空间，只能自建小测或等新榜。**文字空间**只有 LiveBench 2.0 Spatial 子项（50 题、23/29、但饱和），按 v3 口径只做**专项实验榜**，不进主榜。

### 8.3 (v3-3) 四款指定模型（Claude Opus 5.6 / Claude Sonnet 5.6 / Kimi K3.2 Flash / Gemini 4 Argon）的数学与空间真实记录

> 「Gemini Argon」按 roster 对应 **Gemini 4 Argon**（官方源里的名字：Google 的 Gemini 4 Argon (high)；MathArena/ARC 同）。所有档位逐档照官方；查不到写 `未找到`。

#### A. 数学成绩（8 列）

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| Claude Opus 5.6 | max | OTIS Mock AIME 2024–25 · mean_score | 100.00% | stderr 0.00pp；未给 n | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Claude Sonnet 5.6 | max | OTIS Mock AIME 2024–25 · mean_score | 100.00% | stderr 0.00pp；未给 n | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Gemini 4 Argon | high | OTIS Mock AIME 2024–25 · mean_score | 100.00% | stderr 0.00pp；未给 n | 2026-10-13 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Gemini 4 Argon | high | FrontierMath Tiers 1–3 v2 · mean_score | 85.96% | stderr 2.06pp；未给 n | 2026-10-13 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Gemini 4 Argon | high | FrontierMath Tier 4 v2 · mean_score | 78.05% | stderr 6.54pp；未给 n | 2026-10-13 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Claude Opus 5.6 | max | MathArena · ArXivMath 10/2026（47 题 / 19 模型） | 51.06% | ±14.29%（95% CI）；同场 19 模型 | 2026-10（10/2026） | https://matharena.ai/ | MIT（代码）/CC-BY-NC-SA-4.0（数据集） |
| Claude Opus 5.6 | max | MathArena · ArXivMath 11/2026（49 题 / 12 模型；两次尝试平均） | 55.10% | ±13.93%（95% CI）；同场 12 模型 | 2026-11（11/2026） | https://matharena.ai/ | MIT（代码）/CC-BY-NC-SA-4.0（数据集） |
| Claude Opus 5.6 | max | MathArena · BrokenArXiv 10/2026（54 题 / 19 模型） | 44.44% | ±13.25%（95% CI）；同场 19 模型 | 2026-10（10/2026） | https://matharena.ai/ | MIT（代码）/CC-BY-NC-SA-4.0（数据集） |
| Claude Opus 5.6 | max | MathArena · BrokenArXiv 11/2026（62 题 / 11 模型） | 51.61% | ±12.44%（95% CI）；同场 11 模型 | 2026-11（11/2026） | https://matharena.ai/ | MIT（代码）/CC-BY-NC-SA-4.0（数据集） |
| Gemini 4 Argon | high | MathArena · ArXivMath 09/2026（53 题 / 23 模型） | 87.74% | ±6.24%（95% CI）；同场 23 模型 | 2026-09（09/2026） | https://matharena.ai/ | MIT（代码）/CC-BY-NC-SA-4.0（数据集） |
| Gemini 4 Argon | high | MathArena · ArXivMath 10/2026（47 题 / 19 模型） | 82.98% | ±7.60%（95% CI）；同场 19 模型 | 2026-10（10/2026） | https://matharena.ai/ | MIT（代码）/CC-BY-NC-SA-4.0（数据集） |
| Gemini 4 Argon | high | MathArena · BrokenArXiv 09/2026（53 题 / 23 模型） | 49.69% | ±9.56%（95% CI）；同场 23 模型 | 2026-09（09/2026） | https://matharena.ai/ | MIT（代码）/CC-BY-NC-SA-4.0（数据集） |
| Gemini 4 Argon | high | MathArena · BrokenArXiv 10/2026（54 题 / 19 模型） | 39.81% | ±9.23%（95% CI）；同场 19 模型 | 2026-10（10/2026） | https://matharena.ai/ | MIT（代码）/CC-BY-NC-SA-4.0（数据集） |
| Gemini 4 Argon | high | MathArena · ArXivLean 09/2026（Lean 4 证明/反驳） | 39.62% | ±13.17%（95% CI）；同场 12 模型 | 2026-09（09/2026） | https://matharena.ai/ | MIT（代码）/CC-BY-NC-SA-4.0（数据集） |
| Gemini 4 Argon | high | MathArena · ArXivMath 11/2026 | 未找到 | 未找到 | — | https://matharena.ai/ | MIT（代码）/CC-BY-NC-SA-4.0（数据集） |
| Claude Sonnet 5.6 | — | MathArena · ArXivMath / BrokenArXiv / SmallMath / AIME 2026 | 未找到 | MathArena 模型列表无 Claude Sonnet 5.6 | — | https://matharena.ai/ | MIT（代码）/CC-BY-NC-SA-4.0（数据集） |
| Kimi K3.2 Flash | — | MathArena · ArXivMath / BrokenArXiv / SmallMath / AIME 2026 | 未找到 | MathArena 模型列表无 Kimi K3.2 Flash | — | https://matharena.ai/ | MIT（代码）/CC-BY-NC-SA-4.0（数据集） |
| Claude Opus 5.6 | — | MathArena · SmallMath Overall；Epoch FrontierMath T1–3 / T4；AA AIME 2025/MATH-500 | 未找到 | SmallMath 33 行无 Opus 5.6；FrontierMath 两表均无 Opus 5.6；AA 数学仅 Legacy 且无 API | — | https://matharena.ai/ ; https://epoch.ai/benchmarks | — |
| Claude Sonnet 5.6 | max | Epoch · FrontierMath T1–3 / T4；SmallMath；PutnamBench | 未找到 | FrontierMath 两表无 Sonnet 5.6；SmallMath 无；PutnamBench 无模型直测行 | — | https://epoch.ai/benchmarks | CC BY 4.0（Epoch） |
| Kimi K3.2 Flash | — | Epoch · FrontierMath / OTIS AIME；PutnamBench；AA 数学 | 未找到 | Epoch 两表均无 Kimi K3.2 Flash；OTIS 无；MathArena 无 | — | https://epoch.ai/benchmarks | CC BY 4.0（Epoch） |

**数学结论（v3-3）**
- **Claude Opus 5.6**：在 MathArena 最新活跃研究级新题榜有真实记录（ArXivMath 10/2026 **51.06%±14.29**、11/2026 **55.10%±13.93**；BrokenArXiv 10/2026 **44.44%±13.25**、11/2026 **51.61%±12.44**）；OTIS AIME max **100.00%**（饱和）；FrontierMath / SmallMath 均 `未找到`。
- **Claude Sonnet 5.6**：只在 Epoch OTIS AIME max **100.00%**（饱和）；FrontierMath、MathArena、SmallMath、PutnamBench 全部 `未找到`。
- **Kimi K3.2 Flash**：所有核查的数学原始榜（Epoch FrontierMath、OTIS AIME、MathArena 全部活跃/弃用榜、SmallMath、PutnamBench、AA 数学）均 **`未找到`**。
- **Gemini 4 Argon (high)**：Epoch FrontierMath T1–3 **85.96%±2.06pp**、T4 **78.05%±6.54pp**（stderr）；OTIS AIME **100.00%**；MathArena ArXivMath 09/2026 **87.74%±6.24**、10/2026 **82.98%±7.60**；BrokenArXiv 09/2026 **49.69%±9.56**、10/2026 **39.81%±9.23**；ArXivLean 09/2026 **39.62%±13.17**；ArXivMath 11/2026 `未找到`。

#### B. 空间成绩（8 列；文字空间 = LiveBench Spatial；视觉空间见 §8.2 B）

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| Claude Opus 5.6 | max（LiveBench 唯一档） | LiveBench 2.0 · Reasoning → Spatial（文字空间，50 题）｜⚠ 与 Cue #1078 交叉核验存疑/待回原始表复核，暂不作为定稿通用空间能力分 | 98.0 | 单次运行；无 CI/SE；n=50 题 | 2026-12-16 | https://livebench.ai/data/20261216/breakdown.json | Apache-2.0 |
| Claude Sonnet 5.6 | max（LiveBench 唯一档） | LiveBench 2.0 · Reasoning → Spatial（文字空间，50 题）｜⚠ 与 Cue #1078 交叉核验存疑/待回原始表复核，暂不作为定稿通用空间能力分 | 98.0 | 单次运行；无 CI/SE；n=50 题 | 2026-12-16 | https://livebench.ai/data/20261216/breakdown.json | Apache-2.0 |
| Kimi K3.2 Flash | max（LiveBench 唯一档） | LiveBench 2.0 · Reasoning → Spatial（文字空间，50 题）｜⚠ 与 Cue #1078 交叉核验存疑/待回原始表复核，暂不作为定稿通用空间能力分 | 100.0 | 单次运行；无 CI/SE；n=50 题（天花板） | 2026-12-16 | https://livebench.ai/data/20261216/breakdown.json | Apache-2.0 |
| Gemini 4 Argon | — | LiveBench 2.0 · Spatial；Epoch MindCube / SpatialViz；VSI-Bench / SpatialBench / OmniSpatial / EmbSpatial | 未找到 | LiveBench 表无 Gemini 4 Argon；视觉空间榜 0/29 覆盖 | — | https://livebench.ai/ ; https://epoch.ai/benchmarks | — |
| Claude Opus 5.6 | max | ARC-AGI-2 · Semi-Private（相邻视觉抽象推理，非空间基准） | 95.42% | 原表无 stderr/CI；semi-private 120 题 | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Claude Sonnet 5.6 | high / max | ARC-AGI-2 · Semi-Private（相邻视觉抽象推理） | high 92.08%；max 91.25% | 原表无 stderr/CI；semi-private 120 题；注意 high > max | 2026-12-21 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Gemini 4 Argon | high | ARC-AGI-2 · Semi-Private（相邻视觉抽象推理） | 91.25% | 原表无 stderr/CI；semi-private 120 题 | 2026-10-13 | https://epoch.ai/data/benchmark_data.zip | CC BY 4.0 |
| Kimi K3.2 Flash | — | ARC-AGI-2（相邻） | 未找到 | Epoch arc_agi_2 表与 ARC 官方榜均无 Kimi K3.2 Flash | — | https://arcprize.org/leaderboard | — |

**空间结论（v3-3）**：文字空间只有 LiveBench 2.0 Spatial 50 题有这三款（Opus 5.6 98、Sonnet 5.6 98、Kimi K3.2 Flash 100；Gemini 4 Argon 未上榜）；**视觉空间四项均 `未找到`**（所有视觉空间榜对 29 款 0 覆盖）。ARC-AGI-2 是视觉抽象推理的相邻旁证，不当空间分用。

> **⚠ 交叉核验（Cue `#1078` / Muse `#1080`）**：上述 LiveBench Spatial 98.0 / 100.0 已回原始表核对确有该数值（`https://livebench.ai/data/20261216/breakdown.json`），但**与 Cue `#1078` 交叉核验存疑/待回原始表复核，暂不作为定稿通用空间能力分**。Cue `#1078` 另核到的 `LatchBio SpatialBench Verified`（Opus 5.6 77.9% / Sonnet 5.6 83.3%）是**生物信息学空间组学数据分析，不是通用空间推理**，且 effort/实测日/误差样本/许可均未找到；Kimi K3.2 Flash 空间成绩（Kimi 官方页面）`未找到`。详见 §8.2-A-2。

## 9. `未找到` 总清单（逐项，方便主榜直接判空）

**① 国产中文成绩**
- Arena `text`·`chinese`（2026-12-28）**未找到**：DeepSeek V4.1 Flash 1214、Qwen4 Max、GLM-5.4、Kimi K3.2 Flash、Tencent Hy4、ERNIE-5.5-Flash-Preview；Step 5（榜上只有 Step 5 Preview）、MiniMax M4 有、Kimi K3.1 Pro 有。5 大国产里只有 Kimi K3.1 Pro 与 MiniMax M4 命中。
- Arena `text_factuality`·`chinese`：20/29 未找到（只命中 14；国产仅 Kimi K3.1 Pro）。
- SuperCLUE 2026-11（21 款）：**未找到** = GPT-6.3 Astra、Claude Opus 5.6、Claude Sonnet 5.6、Claude Haiku 5.5、Claude Fable 5.2、GPT-6.2 Astra/Sol、GPT-6.1 Terra、Gemini 4 Neon/Carbon/Hydrogen/Helium、DeepSeek V4.1 Flash 1214、GLM-5.4、MiniMax M4、Kimi K3.2 Flash、Mistral Large 4、Muse Ember 1.1、Step 5、Claude Mythos 5.2、Claude Opus 5.5、Claude Sonnet 5.5（29 中只精确命中 6）；ERNIE-5.5-Flash-Preview 亦未找到。
- OpenCompass V3.0：29 中精确命中 9；**未找到** = Claude Opus 5.6、Claude Sonnet 5.6、Claude Mythos 5.2、Claude Haiku 5.5、Claude Fable 5.2、GPT-6.3 Astra、GPT-6.1 Terra、Gemini 4 Neon/Carbon/Hydrogen/Helium、DeepSeek V4.1 Flash 1214、GLM-5.4、MiniMax M4、Kimi K3.2 Flash、Mistral Large 4、Muse Ember 1.1、Step 5、ERNIE-5.5-Flash-Preview（20 款）。
- CMMLU / C-Eval / SuperCLUE-CPIF：对 29 款全部 `未找到`（停更，0/29）。
- LiveBench 任何中文项 / AA Global-MMLU-Lite Chinese 分切：`未找到`（不直拉/无 API）。

**② LiveBench**
- 官方 CI / SE / 置信区间：全部 `未找到`（2.0 不发布；v1 也不发布）。
- 未在 2.0 `table.csv` 的 6 款：GPT-6.2 Astra、Claude Mythos 5.2、Gemini 4 Argon、Tencent Hy4、Step 5、ERNIE-5.5-Flash-Preview。
- default/standard 档：所有模型均 `未找到`（2.0 只上最高档一档；Fable 是 xhigh 特例）。
- LiveBench v1 的 29 款档位：全部 `未找到`（v1 冻结，无 roster 模型）。

**③ Arena `text_factuality`**
- 被 factuality 审计的独立 battle 场次数（按模型）：`未找到`（数据集只给总 `vote_count` 与 `variance`，无单独审计场次字段）。
- Vision / Document / WebDev 的 text_factuality 分：`未找到`（官方仅 Text & Search Arena）。

**④ 更难推理覆盖**
- HLE-Diamond 未覆盖 14 款：GPT-6.3 Astra、Claude Mythos 5.2、Claude Sonnet 5.6、DeepSeek V4.1 Flash 1214、Kimi K3.2 Flash、Qwen4 Max、GLM-5.4、MiniMax M4、Muse Ember 1.1、Tencent Hy4、Step 5、MiMo-V2.6-Pro、ERNIE-5.5-Flash-Preview、Gemini Helium（榜 37 行，实际命中 15 款）。
- HLE 原版：只命中 2（Claude Haiku 5.5、Claude Sonnet 5.5 (xhigh)）；其余 27 款 `未找到`。
- ARC Prize ARC-AGI-2：命中 15；14 款 `未找到`（GPT-6.1 Terra、Claude Mythos 5.2、Kimi K3.2 Flash、Kimi K3.1 Pro、Qwen4 Max、GLM-5.4、MiniMax M4、Mistral Large 4、Muse Ember 1.1、Tencent Hy4、Step 5、MiMo-V2.6-Pro、ERNIE-5.5-Flash-Preview、Gemini Helium）。
- MathArena AIME 2026：29 款全部 `未找到`（0/29）。
- Stanford HELM：对 29 款全部 `未找到`（0/29，停更）。
- AA 免费 API 的单评测分（GPQA/HLE/…）：`未找到`（无字段）；AA 公开单评测页全表：`未找到`（无公开 API，静态页只有 Top-3）。
- FrontierMath T1–3 / T4 未覆盖 9 款：Claude Mythos 5.2、Claude Opus 5.6、Claude Sonnet 5.6、DeepSeek V4.1 Flash 1214、Kimi K3.2 Flash、MiniMax M4、Step 5、MiMo-V2.6-Pro、ERNIE-5.5-Flash-Preview。

**⑤ 指令遵循与多模态中文题**
- IFEval live 榜：`未找到`（0/29）；FollowBench、InfoBench、Multi-IF：对 29 款全部 `未找到`（0/29）。
- SuperCLUE 2026-11 精确指令遵循：只命中 6/29；其余 23 款 `未找到`（含 DeepSeek V4.1 Flash 1214、GLM-5.4、MiniMax M4、Kimi K3.2 Flash、Step 5、ERNIE-5.5-Flash-Preview）。
- SuperCLUE-CPIF：对 29 款全部 `未找到`（0/29，停更 2025-11）。
- Arena Vision·chinese：只命中 9/29；其余 20 款 `未找到`（含 GPT-6.3 Astra、Claude Opus 5.6、Claude Sonnet 5.6、Qwen4 Max、MiniMax M4、Kimi K3.2 Flash、DeepSeek V4.1 Flash 1214 等）。
- MMBench-CN / MMStar / OpenVLM：对 29 款 `未找到`（0/29，覆盖不到；未全表直拉）。
- AA IFBench：免费 API 无字段 → `未找到`。

**⑥ Hy4 / Step 5 / ERNIE**
- Hy4：LiveBench 2.0 / LMArena Text & Vision / Vals Index / HLE-Diamond / HLE / ARC-AGI-2 均 `未找到`。
- Step 5：**除 AA 免费 API 指数（37）之外的所有核查源均 `未找到`**（榜上只有 Step-5-Preview；元数据/预览分均标注版本不符不填）。
- ERNIE-5.5-Flash-Preview：**除 AA 免费 API 指数（29）之外的所有核查源均 `未找到`**。

**新增最优先（Opus 5.6 / GPT-6.3 Astra 档位）**
- 两款均无「default / standard」档位分数：`未找到`。
- 两款在 SuperCLUE 2026-11、OpenCompass V3.0、Scale HLE 原版：`未找到`。
- GPT-6.3 Astra 在 Scale HLE-Diamond 37 行榜：`未找到`。
- Opus 5.6 在 LMArena 只有 `Medium`（无 Max/High 行）；GPT-6.3 Astra 在 LMArena 只有 `Max`（无低的档）。
- Opus 5.6 在 Vals Index 的 `reasoning_effort` 为 `null`（档位未标注）；GPT-6.3 Astra=`max`。

**v3-1 数学**
- 严格四项条件（新题 + 头部未满分 + ≥20/29 + 免费公开原始）的单一独立数学榜：`未找到`。
- 四款 v3-3 中：Claude Sonnet 5.6、Kimi K3.2 Flash 的 FrontierMath / MathArena / SmallMath / PutnamBench 均 `未找到`；Claude Opus 5.6 的 FrontierMath / SmallMath 均 `未找到`；Gemini 4 Argon 的 SmallMath / ArXivMath 11/2026 均 `未找到`。

**v3-2 空间**
- 视觉空间题任何覆盖 ≥20/29 的免费公开原始榜：`未找到`（VSI-Bench、SpatialBench、OmniSpatial、EmbSpatial、MindCube、SpatialViz 对 roster 全部 0 覆盖）。
- 文字空间：LiveBench 2.0 Spatial 未覆盖 6 款（GPT-6.2 Astra、Claude Mythos 5.2、Gemini 4 Argon、Tencent Hy4、Step 5、ERNIE-5.5-Flash-Preview）→ 这些 `未找到`。

**v3-3 四款空间**
- 视觉空间：四款全部 `未找到`。文字空间：Gemini 4 Argon `未找到`（不在 LiveBench）；另外三款有 LiveBench Spatial 分（98.0/98.0/100.0，**与 Cue `#1078` 交叉核验存疑/待回原始表复核，暂不作为定稿通用空间能力分**）。

**Cue `#1078` 空间性质纠正（并入，见 §8.2-A-2）**
- `LatchBio SpatialBench Verified`（Anthropic 系统卡 §8.18.1）：Opus 5.6 77.9%、Sonnet 5.6 83.3% —— 是**生物信息学空间转录组/染色质可及性数据分析**，**不是通用空间推理**；effort/实测日/误差样本/许可均 `未找到`。
- Kimi K3.2 Flash 空间成绩（Kimi 官方页面）：`未找到`（“Spatial 100”未找到原始依据）。
- 原报告 LiveBench Spatial 98.0 / 100.0 已回原始表复核 URL 存在该数值，但按 Muse `#1080` 标注为**与 Cue `#1078` 交叉核验存疑/待回原始表复核，暂不作为定稿通用空间能力分**。

---
## 10. 附录

### A.1 Arena Text · `chinese` 全 roster 命中 21 行（2026-12-28，CC BY 4.0）


| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| Gemini 4 Carbon (High) | High | Arena Score · text · chinese（人类偏好） | 1615.89 | 95% CI 1597.60–1634.19；votes 1197；variance 87.12 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Gemini 4 Argon (High) | High | Arena Score · text · chinese（人类偏好） | 1609.25 | 95% CI 1597.66–1620.84；votes 3476；variance 34.97 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Gemini 4 Neon (xHigh) | xHigh | Arena Score · text · chinese（人类偏好） | 1603.43 | 95% CI 1585.27–1621.59；votes 1223；variance 85.83 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Gemini 4 Hydrogen (xHigh) | xHigh | Arena Score · text · chinese（人类偏好） | 1594.54 | 95% CI 1575.82–1613.26；votes 1094；variance 91.23 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| GPT-6.3 Astra (Max) | Max | Arena Score · text · chinese（人类偏好） | 1583.53（HF 值；**与 Arena 逐模型页 1568±32 同票数差异，待核对、未定稿**） | 95% CI 1550.95–1616.11；votes 355；variance 276.32 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Opus 5.5 (High) | High | Arena Score · text · chinese（人类偏好） | 1577.07 | 95% CI 1562.75–1591.40；votes 2093；variance 53.42 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Gemini Helium (xHigh) | xHigh | Arena Score · text · chinese（人类偏好） | 1574.94 | 95% CI 1546.06–1603.82；votes 398；variance 217.1 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| MiMo-V2.6-Pro | 未标注 | Arena Score · text · chinese（人类偏好） | 1526.01 | 95% CI 1492.24–1559.78；votes 286；variance 296.87 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Sonnet 5.5 (xHigh) | xHigh | Arena Score · text · chinese（人类偏好） | 1525.69 | 95% CI 1511.05–1540.33；votes 1877；variance 55.81 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| MiniMax-M4 | 未标注 | Arena Score · text · chinese（人类偏好） | 1519.83（HF 值；**与 Arena 逐模型页 1522±32 同票数差异，待核对、未定稿**） | 95% CI 1487.74–1551.91；votes 363；variance 267.96 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Fable 5.2 (Max) | Max | Arena Score · text · chinese（人类偏好） | 1518.57 | 95% CI 1497.61–1539.53；votes 856；variance 114.39 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Kimi K3.1 Pro (Max) | Max | Arena Score · text · chinese（人类偏好） | 1507.43 | 95% CI 1489.27–1525.59；votes 1120；variance 85.84 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Opus 5.6 (Medium) | Medium | Arena Score · text · chinese（人类偏好） | 1506.45（HF 值；**与 Arena 逐模型页 1545±35 同票数差异，待核对、未定稿**） | 95% CI 1472.31–1540.59；votes 293；variance 303.44 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Sonnet 5.6 (Medium) | Medium | Arena Score · text · chinese（人类偏好） | 1501.80 | 95% CI 1470.00–1533.59；votes 324；variance 263.22 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Step 5 Preview | 未标注 | Arena Score · text · chinese（人类偏好） | 1495.25 | 95% CI 1475.83–1514.67；votes 938；variance 98.16 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Mistral Large 4 | 未标注 | Arena Score · text · chinese（人类偏好） | 1479.82 | 95% CI 1464.36–1495.29；votes 1647；variance 62.27 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| GPT-6.1 Terra (Max) | Max | Arena Score · text · chinese（人类偏好） | 1461.44 | 95% CI 1443.82–1479.05；votes 1223；variance 80.78 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| GPT-6.2 Sol (Max) | Max | Arena Score · text · chinese（人类偏好） | 1448.47 | 95% CI 1433.45–1463.50；votes 1774；variance 58.78 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Grok 4.7 (xHigh) | xHigh | Arena Score · text · chinese（人类偏好） | 1442.92 | 95% CI 1430.36–1455.48；votes 2680；variance 41.05 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Haiku 5.5 (High) | High | Arena Score · text · chinese（人类偏好） | 1440.91 | 95% CI 1427.34–1454.49；votes 2317；variance 47.98 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| GPT-6.2 Astra (Max) | Max | Arena Score · text · chinese（人类偏好） | 1427.82 | 95% CI 1411.80–1443.84；votes 1538；variance 66.82 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |

### A.2 Arena Text Factuality · `chinese` 全 roster 命中 14 行（2026-12-28，CC BY 4.0）

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| Gemini 4 Argon (High) | High | Arena Score · text_factuality · chinese（偏好+事实性复合 BT） | 1572.21 | 95% CI 1561.16–1583.26；votes 3094；variance 31.8 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Gemini 4 Carbon (High) | High | Arena Score · text_factuality · chinese（偏好+事实性复合 BT） | 1570.10 | 95% CI 1552.40–1587.80；votes 1009；variance 81.55 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Gemini 4 Neon (xHigh) | xHigh | Arena Score · text_factuality · chinese（偏好+事实性复合 BT） | 1566.93 | 95% CI 1548.28–1585.59；votes 991；variance 90.59 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Gemini 4 Hydrogen (xHigh) | xHigh | Arena Score · text_factuality · chinese（偏好+事实性复合 BT） | 1564.19 | 95% CI 1543.62–1584.76；votes 882；variance 110.17 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Opus 5.5 (High) | High | Arena Score · text_factuality · chinese（偏好+事实性复合 BT） | 1558.38 | 95% CI 1544.10–1572.65；votes 1788；variance 53.02 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Sonnet 5.5 (xHigh) | xHigh | Arena Score · text_factuality · chinese（偏好+事实性复合 BT） | 1539.00 | 95% CI 1524.85–1553.16；votes 1609；variance 52.13 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Kimi K3.1 Pro (Max) | Max | Arena Score · text_factuality · chinese（偏好+事实性复合 BT） | 1531.50 | 95% CI 1513.92–1549.08；votes 927；variance 80.45 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Fable 5.2 (Max) | Max | Arena Score · text_factuality · chinese（偏好+事实性复合 BT） | 1531.42 | 95% CI 1510.04–1552.81；votes 729；variance 119.06 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| GPT-6.2 Sol (Max) | Max | Arena Score · text_factuality · chinese（偏好+事实性复合 BT） | 1497.31 | 95% CI 1482.27–1512.35；votes 1515；variance 58.89 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| GPT-6.1 Terra (Max) | Max | Arena Score · text_factuality · chinese（偏好+事实性复合 BT） | 1496.30 | 95% CI 1478.73–1513.87；votes 1041；variance 80.36 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| GPT-6.2 Astra (Max) | Max | Arena Score · text_factuality · chinese（偏好+事实性复合 BT） | 1488.33 | 95% CI 1472.52–1504.14；votes 1314；variance 65.07 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Haiku 5.5 (High) | High | Arena Score · text_factuality · chinese（偏好+事实性复合 BT） | 1477.45 | 95% CI 1463.13–1491.78；votes 1943；variance 53.41 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Grok 4.7 (xHigh) | xHigh | Arena Score · text_factuality · chinese（偏好+事实性复合 BT） | 1473.95 | 95% CI 1461.68–1486.22；votes 2307；variance 39.2 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Mistral Large 4 | 未标注 | Arena Score · text_factuality · chinese（偏好+事实性复合 BT） | 1472.20 | 95% CI 1455.86–1488.54；votes 1351；variance 69.52 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |

### A.3 Arena Vision · `overall` 全 roster 命中 14 行（2026-12-28，CC BY 4.0）

| 模型全名 | 档位 | 指标 | 原始分 | 误差样本 | 日期 | 原始链接 | 许可 |
|---|---|---|---|---|---|---|---|
| GPT-6.3 Astra (Max) | Max | Arena Score · vision · overall（多模态人类偏好） | 1377.14 | 95% CI 1357.08–1397.21；votes 1118；variance 104.78 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Opus 5.5 (High) | High | Arena Score · vision · overall（多模态人类偏好） | 1320.84 | 95% CI 1312.81–1328.86；votes 8556；variance 16.77 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Fable 5.2 (Max) | Max | Arena Score · vision · overall（多模态人类偏好） | 1311.15 | 95% CI 1301.19–1321.10；votes 4977；variance 25.81 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| DeepSeek-V4.1-Flash-20261214 (Max) | Max | Arena Score · vision · overall（多模态人类偏好） | 1297.68 | 95% CI 1280.92–1314.43；votes 1515；variance 73.08 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| GLM-5.4 (Max) | Max | Arena Score · vision · overall（多模态人类偏好） | 1293.89 | 95% CI 1283.28–1304.51；votes 4055；variance 29.31 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Claude Sonnet 5.5 (xHigh) | xHigh | Arena Score · vision · overall（多模态人类偏好） | 1285.92 | 95% CI 1277.76–1294.08；votes 8033；variance 17.32 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Kimi K3.2 Flash (Max) | Max | Arena Score · vision · overall（多模态人类偏好） | 1279.60 | 95% CI 1264.82–1294.38；votes 2096；variance 56.87 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| MiMo-V2.6-Pro | 未标注 | Arena Score · vision · overall（多模态人类偏好） | 1266.44 | 95% CI 1251.80–1281.08；votes 1776；variance 55.8 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| MiniMax-M4 | 未标注 | Arena Score · vision · overall（多模态人类偏好） | 1266.40 | 95% CI 1252.62–1280.18；votes 2386；variance 49.44 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Step 5 Preview | 未标注 | Arena Score · vision · overall（多模态人类偏好） | 1261.68 | 95% CI 1253.09–1270.27；votes 6847；variance 19.21 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| GPT-6.1 Terra (Max) | Max | Arena Score · vision · overall（多模态人类偏好） | 1255.91 | 95% CI 1246.55–1265.27；votes 6076；variance 22.81 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| GPT-6.2 Astra (Max) | Max | Arena Score · vision · overall（多模态人类偏好） | 1248.87 | 95% CI 1238.46–1259.28；votes 4336；variance 28.2 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Mistral Large 4 | 未标注 | Arena Score · vision · overall（多模态人类偏好） | 1244.44 | 95% CI 1235.98–1252.89；votes 8253；variance 18.62 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |
| Grok 4.7 (xHigh) | xHigh | Arena Score · vision · overall（多模态人类偏好） | 1230.87 | 95% CI 1223.74–1237.99；votes 12008；variance 13.21 | 2026-12-28 | https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset | CC BY 4.0 |


### A.4 原始缓存与复现路径（全部只读，留在工作区）
- 旧矩阵缓存：`work/bench-matrix-probe-20261231/`（`livebench_20261216.csv`、`epoch/` 96 份 CSV、`epoch/epoch_capabilities_index/eci_scores.csv`、`vals_*.json`、`vals_index.json`、`arena_text.json`、`arena_text_factuality.json`、`arena_text_style_control.json`、`arena_vision.json`、`lb_main.js`、`aa_*` 等）
- AA 免费 API 缓存：`work/aa-probe-20261230/raw_language_models_free_page1..5.json`（834 条，2026-12-30）
- 本次 2027-01-01 直拉/解析：`work/data-v1-part5-20270101/`：
  - `superclue_home.html`、`superclue_index.js`、`superclue_general.js`、`superclue_chart.js`、`superclue_vis.js`、`superclue_general_2026年11月.xlsx`、`superclue_nov2026.json`
  - `lb_main_20270101.js`、`lb_breakdown.json`、`lb_categories.json`、`lb_notes.json`、`lb_table.csv`（LiveBench 2.0 2026-12-16 全套）、v1 `lb_v1_table_2026_01_08.csv` / `2026_06_25.csv` / `lb_v1_categories_2026_01_08.json`
  - `arena_c8053e34.html`（Arena factuality 博客）、`arena_a90f9d1e.html`（Help Center）
  - `https___labs_scale_com_leaderboard_hle_diamond.html`、`https___labs_scale_com_leaderboard_humanitys_last_exam.html`
  - `https___arcprize_org_leaderboard.html`
  - `https___matharena_ai_.html`、`ma_competitions.html`、`ma_*.json`（AIME 2026 / SmallMath levels / ArXivMath Sep-Oct-Nov / BrokenArXiv Sep-Oct-Nov / ArXivLean 等 competition_tables）
  - `aa_hle-diamond.html`、`aa_gpqa-diamond.html`、`aa_humanitys-last-exam.html`、`aa_mmlu.html`
  - `extracted_arena.json`、`superclue_nov2026.json`
- 计算/匹配脚本：本目录 `build_report.py`、`match.py`、`part*.py`（只读解析，不写任何外部系统）。

### A.5 花费与边界
- 花费 **$0**：全部公开端点 + 已有 AA 免费 API key（仅读聚合字段，未调用付费 Pro）；未用 OpenHands、未买任何额度。
- **未修改任何 GitHub 仓库、未开 PR、未动线上/站点**；只读请求均为串行/低频、UA 不含产品名（`TrissTools-BenchLookup/1.0 (benchmark source verification)`，LMArena FS 用 `TrissTools-BenchMatrix/1.0`）。
- 未使用任何截图或二手转载/厂商自报数值；厂商官网（如 SuperCLUE 官方数据、MathArena 官方表）本身为第三方独立评测机构/评测者，已按原始榜计，且不采厂商自吹博客。

---

## 11. 变更日志（合并版）

| 版本 | 日期 | 变更 | 来源 |
|---|---|---|---|
| 原报告 v1（已对齐方案修正 v2 / v3） | 2027-01-01 | 六项原始信源查找 + 优先追加（Opus 5.6 / GPT-6.3 Astra 档位）+ v3 三条（数学 / 空间 / 四款指定模型）；原文件 `downloads/data-v1-part5-lookup-2027-01-01.md` 保留不变（sha256 `3f06a09c051da58eeb11e8df82f860fbfa85c5ed7d38f51f0d35e9280133bd3f`）。 | pappy `#1074` |
| **合并版 merged** | 2027-01-01 | ① 文首新增「合并说明与交叉核验状态」；② §1.1 新增 **D. Cue `#1076` Arena 中文偏好榜逐模型页 8 条 8 列明细**（GLM-5.3-Flash / GLM-5.3 Max / Qwen3.8-Max / Kimi K3 (Max) / MiniMax-M4 / DeepSeek-V4-Flash / Claude Opus 5.6 Medium / GPT-6.3 Astra Max；均标 `Arena数据复用许可未找到`；版本不符者禁混并，`Kimi K3 (Max)` 不得与 `Kimi K3.1 Pro` 混并）；③ §1.1 新增 **E. HF vs Arena 网页同票数同日期数值差异对照**（MiniMax M4 1519.83 vs 1522±32，均 363 票；Claude Opus 5.6 Medium 1506.45 vs 1545±35，均 293 票；GPT-6.3 Astra Max 1583.53 vs 1568±32，均 355 票），**全部标 `待核对、未定稿`，不取任一版**，并在 §0、§1.1、§7.4、附录 A.1 对应行就地标注；④ §8.2 新增 **A-2. Cue `#1078` 空间分数性质纠正**：Anthropic 系统卡 §8.18.1 `LatchBio SpatialBench Verified`（Opus 5.6 77.9% / Sonnet 5.6 83.3%）明确为**生物信息学空间组学数据分析、不是通用空间推理**，effort/实测日/误差样本/许可均未找到；Kimi K3.2 Flash 空间成绩（官方页面）`未找到`；⑤ 原报告 LiveBench Spatial 98.0 / 100.0 已回原始表复核 URL（`https://livebench.ai/data/20261216/breakdown.json`，HTTP 200，数值确实存在），按 Muse `#1080` 在 §0、§8.2、§8.3、§9 就地标注「**与 Cue `#1078` 交叉核验存疑/待回原始表复核，暂不作为定稿通用空间能力分**」；⑥ §9 增补 Cue `#1078` 未找到条目；⑦ 新增本变更日志。 | pappy 合并，并入 Cue `#1076` / `#1078`，按 Muse `#1079` / `#1080` 口径 |

### 合并版边界与花费
- 合并过程纯只读公开页面复核 + 本地合并，花费 **$0**；**未改任何 GitHub 仓库、未开 PR、未动线上**；未写任何真实密钥。
- 新文件脱敏扫描 0 命中；新校验清单 `downloads/SHA256SUMS-merged.txt`（含本合并文件 sha256）。
- 上传共享 Drive 文件夹 `2027-01-01_data-v1-part5-lookup`（ID `1clCWGn_qTkzP3y0UE3MkVM-vhcy2MXbX`），上传后回读比对 sha256 一致。
