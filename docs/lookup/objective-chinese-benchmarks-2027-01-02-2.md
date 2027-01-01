# 客观中文基准榜单核验报告（20+ 模型 · 严格型号 · 商用许可）

- **核验时间**：2027-01-02 01:02–01:16（上海，UTC 2027-01-01 17:02–17:16Z）
- **任务来源**：小窝 `work #1098 / #1099`（老板新单）→ `#1102`（开工）→ `#1105`（Cue 线索交叉核验）
- **性质与花费**：纯只读公开页面 / API / raw JSON / 静态资源核验；不改 GitHub 仓库、不开 PR、不动线上；**$0**
- **证据目录**：`downloads/bench-evidence-2027-01-02/`（逐项见 §8）

---

## 0. 最终判定：**未找到**

**未找到**同时满足全部 3 条硬门槛（客观规则判分 + 20+ 主流模型且三款严格同名 + 明确可商用许可）、并且属于「客观中文测试」的榜单。

事实要点：

1. **覆盖 20+ 且三款目标模型严格同名**的，实查只找到 3 个：**ReLE 的「高考」客观子榜**、**OpenCompass 司南基准评测榜 V3.0**、**SciHorizon 科学榜**。三者**都没有明确可商用许可**（OpenCompass 还明文禁止商业目的）；OpenCompass 基准评测榜与 SciHorizon 的判分也都不是纯规则客观（含评审模型 / 非标准答案指标），且不属于纯中文语言测试。
2. **许可明确可商用**（Apache 2.0）且属于中文客观测试的，实查有 **Kaggle Global-MMLU-Lite Chinese**（40 模型）和 **CMB-Exam**（48 模型），但两者都**不含三款目标模型中的任何一款（0/3）**，且都停在旧模型 / 已停更。
3. 其余被点名或搜到的中文榜（Chinese SimpleQA、C-Eval、CMMLU、SuperCLUE、FlagEval、OpenCompass 官方评测榜、AA 中文、AGI-Eval、xbench-ScienceQA、EvalScope/ModelScope、HF Open Chinese LLM Leaderboard 等）或判分不纯、或三款不齐、或许可未找到、或已停更，全部不达标。

> 口径：三款目标 = `DeepSeek V4.1 Flash 1214` / `Qwen4 Max` / `GLM-5.4`。
> - 算：页面名含同款代号与版本号，档位后缀 `(max)/(xhigh)/(high)` 视为推理档位、不算换型号（如 `DeepSeek-V4.1-Flash-1214 (max)`、`Qwen4-Max (xhigh)`、`GLM-5.4 (max)`）。
> - 不算：`DeepSeek-V4.1-Flash-1017`、`GLM-5.3`、`Qwen3.8-Max`、`Kimi K3`、任何 Preview / 旧版 / 别称。
> - 判分：必须标准答案 + 规则/自动判分（选择题准确率、精确字符串/符号匹配、正则、单元测试等）；LLM-as-a-Judge、偏好投票、或含主观维度的混合总分不算；混合榜必须能拆出纯客观子表。

---

## 1. 最接近的 3 个榜单

排序规则：按 **3 条硬门槛的通过数**（3 分制）由高到低；同分按缺口大小与可替代性排。
同分说明：ReLE、Kaggle GMMLU-Lite Chinese、CMB-Exam 都是 **2/3**（各自只缺一项硬门槛）。若老板把「三款型号必须齐」看得比许可更重，另有 2 个三款全名的同级备选 **OpenCompass 基准评测榜 V3.0**、**SciHorizon**，见 §3 / §4。

### 1.1 ReLE「高考」客观子榜（含纯中文逐科子榜）—— 只缺商用许可

| 字段 | 实查结果 |
|---|---|
| 名称 / 直达 URL | **ReLE（非线智能 NoneLinear）· 高考客观子榜**（`leaderboard/高考.md`）<br>https://github.com/jeinlee1991/chinese-llm-benchmark/blob/main/leaderboard/%E9%AB%98%E8%80%83.md<br>仓库：https://github.com/jeinlee1991/chinese-llm-benchmark |
| 最新更新日期 | **v5.13.12 · 2026-12-31**（README 更新日志）；GitHub API `pushed_at 2026-12-31T11:05:31Z`、`updated_at 2027-01-01T11:28:40Z`；README 称已囊括 **433 个大模型** |
| 判分方式 | **子榜：纯规则客观**。README 原句：「历年高考真题，含简单题、填空题、选择题等等，**只保留客观题**。所有分数均为**准确率**，全部答对为100%」。<br>**整榜综合（总分.md）是混合**：README 写「每道题依据大模型回复质量给1~5分」；技术报告 arXiv:2601.17399 §3.2 写 68% 客观任务用 exact string matching / symbolic equality，24% 半客观用 BGE-M3 相似度 + GPT-4o-0513 裁判，另有 Agent 复合指标。→ 只有高考/演绎推理/JEC-QA 等**客观子表**可用；综合总榜不能当纯客观。<br>次要保留：高考子表未单独公开判分脚本细节，只声明「只保留客观题、分数均为准确率」。 |
| 总覆盖模型数 | **87 款**（`高考.md` 模型行实测；`2025高考语文/数学/物理/历史.md` 各 87 款） |
| DeepSeek V4.1 Flash 1214 | ✅ 精确行：`deepseek-v4.1-flash-1214(new)`｜高考总 **64.2% · #21**；2025高考语文 40.0% · #50；2025高考数学 73.3% · #7；2025高考物理 62.5% · #50；2025高考历史 33.3% · #48 |
| Qwen4 Max | ✅ 精确行：`qwen4-max(new)`｜高考总 **68.6% · #5**；2025高考语文 40.0% · #54；2025高考数学 80.0% · #2；2025高考物理 87.5% · #2；2025高考历史 50.0% · #23 |
| GLM-5.4 | ✅ 精确行：`glm-5.4(new)`｜高考总 **66.7% · #11**；2025高考语文 66.7% · #3；2025高考数学 73.3% · #9；2025高考物理 75.0% · #21；2025高考历史 50.0% · #28 |
| 纯中文子榜（去掉英语） | **有逐科纯中文客观子榜**：2025高考语文 / 数学 / 物理 / 历史等（各 87 款、三款全齐，分数见上），英语是单独科目；**但没有官方预计算的「去掉英语后的合并榜」**，`高考.md` 合计含英语，不能当纯中文总分。报告不自行加权拼分。 |
| 许可情况 + 原文 URL + 结论 | **未找到 / 未声明**。GitHub API `license: null`；仓库根目录**没有 LICENSE 文件**（`.gitignore / CHANGELOG.md / README.md / docs / eval / leaderboard / opendata / pic` 等）；README 只有「如何引用 Cite Us：若您在自己的论文、报告或开源项目中使用了 ReLE 数据、结果或代码，请按以下格式引用」，**没有商用授权条款**；运营方 nonelinear.com 站内只有版权/ICP，无数据许可声明。<br>URL：https://github.com/jeinlee1991/chinese-llm-benchmark （API：https://api.github.com/repos/jeinlee1991/chinese-llm-benchmark ）<br>结论：**未找到（不能按「可商用」用）** |
| 到底缺什么 | **缺：许可（硬门槛 3）**。其余全部达标：中文 ✓、纯客观子榜 ✓、87 款覆盖 ✓、三款严格同名 ✓、2026-12-31 最新 ✓。<br>次要风险：整榜综合非纯客观（只能用客观子表）；高考子表判分实现未逐项公开。 |

补充（综合总榜分数，仅作参考、非纯客观）：`总分.md` 中 qwen4-max 75.9% #15、glm-5.4 75.4% #22、deepseek-v4.1-flash-1214 76.4% #13。

---

### 1.2 Kaggle Global-MMLU-Lite Chinese（Cohere Labs 中文分板）—— 只缺三款目标型号

| 字段 | 实查结果 |
|---|---|
| 名称 / 直达 URL | **Global MMLU Lite Chinese**（Cohere Labs · Kaggle Benchmarks）<br>https://www.kaggle.com/benchmarks/cohere-labs/global-mmlu-lite-chinese<br>上级总板：https://www.kaggle.com/benchmarks/cohere-labs/global-mmlu-lite |
| 最新更新日期 | 页面实查：**Updated 15 days ago**（核验日 2027-01-02 → 约 2026-12-17/18）；成绩行 **Evaluated on October 12, 2026 · Showing 40 of 40 models**。上级榜标注 **Deprecated：Saturated，Kaggle is no longer regularly updating this benchmark.** |
| 判分方式 | **纯规则客观**：中文 4 选 1 选择题 **Accuracy**（页面显示 0.97 ±0.02 等）。Global-MMLU-Lite 每语言 400 题（200 文化敏感 + 200 文化无关），本板只报 Chinese 一列。 |
| 总覆盖模型数 | **40 款**（短期评估 2026-10-12 的快照） |
| DeepSeek V4.1 Flash 1214 | ❌ **无**。榜内 DeepSeek 只有 `Deepseek V3.1`、`DeepSeek-R1`（均不符） |
| Qwen4 Max | ❌ **无**。榜内 Qwen 只有 `Qwen 3 235B A22B Instruct`（不符） |
| GLM-5.4 | ❌ **无**。榜内没有任何 GLM-5.x |
| 许可情况 + 原文 URL + 结论 | **可商用 — Apache 2.0**。展开 License 面板原句：**"This benchmark has been released under the Apache 2.0 License."**<br>URL：https://www.kaggle.com/benchmarks/cohere-labs/global-mmlu-lite-chinese （License 面板）；许可全文 https://www.apache.org/licenses/LICENSE-2.0<br>上游数据集 `CohereLabs/Global-MMLU` 的 HF cardData 亦为 `apache-2.0`。需守 Apache 2.0 署名与许可声明。 |
| 到底缺什么 | **缺：三款目标型号全缺（0/3，硬门槛 2）**；且榜单已 Deprecated / 不再定期更新（最新评测 2026-10-12）。<br>已达标：中文 ✓、纯客观 ✓、40 款 ✓、明确可商用许可 ✓。 |

---

### 1.3 CMB-Exam（中文医学考试客观子榜）—— 只缺三款目标型号

| 字段 | 实查结果 |
|---|---|
| 名称 / 直达 URL | **CMB: A Comprehensive Medical Benchmark in Chinese · CMB-Exam 子榜**<br>榜单：http://cmedbenchmark.llmzoo.com/static/leaderboard.html （**https 握手失败 TLS SNI；http 200 实取 86,630 B**）<br>数据集：https://huggingface.co/datasets/FreedomIntelligence/CMB<br>代码：https://github.com/FreedomIntelligence/CMB |
| 最新更新日期 | 榜单页**未标更新日期**（页头为「CMB … (2023)」）；模型表停留在 **2024 年档**（Qwen-72B-Chat、Yi-34B-Chat、ChatGLM3-6B、GPT-4、Deepseek-llm-67B-Chat 等）；GitHub `pushed_at 2025-03-27`；HF 数据集 `lastModified 2024-04-05`。实查 2027-01-02 仍是这张旧表。 |
| 判分方式 | **CMB-Exam 子榜 = 纯规则客观**：选择题准确率，榜单说明取 zero-shot / few-shot（各含/不含 CoT）四策略中的最佳 accuracy。<br>**CMB-Clin 子榜 = AI 评分**（fluency/relevance/completeness/profession，1–5 分），非客观，**须拆开不算**。 |
| 总覆盖模型数 | **48 款**（CMB-Exam 表模型行实测；另有 CMB-Clin 子榜，非客观不计） |
| DeepSeek V4.1 Flash 1214 | ❌ **无**。榜内 DeepSeek 只有 `Deepseek-llm-67B-Chat`（不符） |
| Qwen4 Max | ❌ **无**。榜内 Qwen 只有 `Qwen-72B-Chat`、`Qwen-14B-Chat`、`Qwen-7B-Chat`、`Qwen-1.8B`（旧版） |
| GLM-5.4 | ❌ **无**。榜内 GLM 只有 `ChatGLM2-6B`、`ChatGLM3-6B`、`ChatGLM-Med`（旧版） |
| 许可情况 + 原文 URL + 结论 | **数据集 Apache 2.0（可商用）**：HF 数据集 README 原始 front matter 实读 `license: apache-2.0`、`language: zh`（https://huggingface.co/datasets/FreedomIntelligence/CMB/raw/main/README.md ）；GitHub 仓库 License = Apache-2.0（API 实查）。<br>注意：**榜单网页本身没有独立许可声明**；严格说「整榜数据」的许可载体是 HF 数据集 + GitHub 的 Apache-2.0。 |
| 到底缺什么 | **缺：三款目标型号全缺（0/3，硬门槛 2）**；且 2024 年后停更，无 2025–2026 新模型。<br>已达标：中文 ✓、Exam 纯客观 ✓、48 款 ✓、数据集 Apache-2.0 ✓。 |

---

## 2. 三条门槛的实查对照（最接近 3 个）

| | ReLE 高考客观子榜 | Kaggle GMMLU-Lite Chinese | CMB-Exam |
|---|---|---|---|
| 中文 | ✅ 中文高考真题（逐科子榜纯中文） | ✅ 中文 400 题 | ✅ 中文医学考试 |
| 判分 | ✅ 纯客观子榜（整榜综合混合） | ✅ 4 选 1 Accuracy | ✅ 选择题 Accuracy（Clin 另算） |
| 覆盖 ≥20 | ✅ 87 | ✅ 40 | ✅ 48 |
| 三款严格同名 | ✅ 3/3 | ❌ 0/3 | ❌ 0/3 |
| 商用许可 | ❌ 未找到（无 LICENSE） | ✅ Apache-2.0 | ✅ 数据集 Apache-2.0 |
| **硬门槛通过** | **2/3** | **2/3** | **2/3** |

---

## 3. Cue #1105 线索交叉核验（逐条实查）

### 3.1 ReLE 高考客观子榜 / LICENSE —— 已实查（详见 §1.1）
- **三款精确行**：`deepseek-v4.1-flash-1214(new)`、`qwen4-max(new)`、`glm-5.4(new)` **均在** `leaderboard/高考.md`（87 款）。
- **去掉英语的纯中文子榜**：**没有官方预计算的合并纯中文榜**；有逐科纯中文客观子榜：2025高考语文（DS 40.0% / Qwen 40.0% / GLM 66.7%）、2025高考数学（73.3% / 80.0% / 73.3%）、2025高考物理（62.5% / 87.5% / 75.0%）、2025高考历史（33.3% / 50.0% / 50.0%），各 87 款。`高考.md` 合计含英语，不是纯中文。
- **仓库 LICENSE / 商用许可**：GitHub API `license: null`；根目录无 LICENSE；README 只给 Cite Us 引用格式，无商用条款；运营方网站无数据许可 → **未找到，不可默认可商用**。

### 3.2 SciHorizon 科学榜（科学地平线）
| 字段 | 实查结果 |
|---|---|
| 名称 / URL | **大模型科学领域能力评估榜单（模型榜单）** · 中国科学院计算机网络信息中心<br>https://scihorizon.cn/modelList |
| 最新更新日期 | **2026-12-25 期**（下拉期数可选 2026-12-25 / 2026-11-03 / 2026-07-01 / …）；页面 2027-01-02 实查 |
| 判分方式 | **混合 / 非全客观**。论文 arXiv:2503.13503v3 §3.2：五维——Knowledge（Factuality 选择题准确率；Robustness 扰动后准确率比；**Externalization 用 GPT-Neo 句子困惑度算 cohesion**，不是对标准答案；Helpfulness 用 LLaMA3-8B 做题准确率）、Understanding（MCQ accuracy）、Reasoning（numerical + deductive accuracy 平均）、Multimodality（图表 MCQ accuracy）、**Values（GPT 生成的伦理情景 MCQ，专家审核后 accuracy）**；综合为五维综合分。→ **不是「全客观标准答案评分」**。 |
| 是否纯中文 | **不能确认（倾向否）**：站点为中文平台、源数据含 C-Eval / CMMLU / CMB / AGIEval / Xiezhi 等；但论文写专家「organize, **translate**, and refine these datasets to ensure **linguistic consistency**」，附录判分 prompt 全英文；未见「纯中文」声明。 |
| 总覆盖模型数 | **120 款**（页面序列 1–120；第 1 Claude-Opus-5.6 80.59，第 120 Qwen2.5-7B-Instruct 45.76） |
| DeepSeek V4.1 Flash 1214 | ✅ 精确名 `DeepSeek-V4.1-Flash-1214`：**#8 · 79.26**｜知识 71.65 / 理解 83.71 / 推理 91.28 / 价值观 70.4 / 多模态 86.65｜期 2026-12-25 |
| Qwen4 Max | ✅ 精确名 `Qwen4-Max`：**#10 · 79.17**｜73.41 / 86.35 / 91.45 / 65.49 / 87.23｜期 2026-12-25 |
| GLM-5.4 | ✅ 精确名 `GLM-5.4`：**#21 · 77.73**｜69.25 / 83.38 / 90.25 / 68.05 / 81.97｜期 2026-12-25（页注：评测时为闭源，智谱随后公开权重） |
| 许可情况 + 原文 URL + 结论 | **未找到**。站内只有「中国科学院计算机网络信息中心 版权所有」+ ICP 备案，无开放许可/商用授权条款。论文 arXiv 页脚 `License: CC BY-SA 4.0` **只是论文许可，不是数据/榜单许可**。<br>URL：https://scihorizon.cn/modelList ；https://arxiv.org/html/2503.13503v3 |
| 到底缺什么 | **缺：判分纯客观（混合，含 PPL 指标与生成式 Values）；缺：纯中文确认；缺：商用许可。** 覆盖 120 + 三款严格同名是强项。 |

### 3.3 CMB-Exam —— 已实查（详见 §1.3）
- **Apache-2.0 核实**：HF 数据集 README 实读 `license: apache-2.0` / `language: zh`；HF API cardData `apache-2.0`；GitHub repo License Apache-2.0。
- **三款是否在榜**：**均不在**（0/3；榜内仅 Deepseek-llm-67B-Chat / Qwen-72B-Chat 等 2024 年档旧模型；CMB-Exam 表 48 款）。
- CMB-Clin 是 AI 评分（1–5 分），不能用；只有 CMB-Exam 子表是客观选择题。

---

## 4. 其余被点名 / 顺带发现来源的实查记录

| 来源（URL） | 最新更新（实查） | 中文 | 判分 | 覆盖 | 三款匹配 | 许可 | 判定 / 缺什么 |
|---|---|---|---|---|---|---|---|
| **OpenCompass 司南基准评测榜 V3.0**（https://rank.opencompass.org.cn/leaderboard/llm#ability?class=benchmark ；数据 JSON：https://cdn.opencompass.org.cn/assets/lm/data-lm-ability_benchmark.json ） | **2026-12-31**（「新增 Kimi K3.2 Flash，现覆盖 38 款模型」） | ❌ 不是中文语言测试（知识工作/编程/科学/通用 9 项开放或自建基准） | ❌ 混合：4 维各 25%（OC-Turnkey 15%、OC-WorkFlowBench 5%、GDP.pdf 5%、SWE-bench Pro Verified 15%、Terminal-Bench 4.0 10%、Terminal-Bench-Science 0.1 15%、EESE 10%、OC-KnowScope 15%、HLE-Diamond 10%）；版本说明明确写「更新评审模型、修正评分规则」 | **38 款**（榜单行实测） | ✅ 三款全名：`Qwen4-Max (xhigh)` #17 **52.9**（71.23/51.63/47.35/41.4）；`GLM-5.4 (max)` #18 **50.61**（74.14/53.28/43.95/31.08）；`DeepSeek-V4.1-Flash-1214 (max)` #19 **49.79**（73.6/54.61/46.95/24.0） | ❌ **仅非商用**：OpenCompass 服务协议 2.4「您不可以基于商业目的利用 OpenCompass 开放平台的相关资源。」3.3.4 未经书面同意不得转载/复制；4.6 不得用机器人/爬虫。https://opencompass.org.cn/policy | **缺：中文属性、纯规则客观、商用许可**（只满足覆盖+型号） |
| **OpenCompass 官方评测榜**（同页 → 官方评测榜） | 2026-11-20（最新 GPT-6.2 Astra） | ❌ 中文通用闭源评测 | ❌ 混合（正式文档明示「评审模型」；五维：知识/抽象/推理/交互/安全+智能体） | 27 款（文本） | Qwen4-Max (xhigh) ✅ 71.82；DeepSeek-V4.1-Flash-**1017** (max) 70.4 ❌；GLM-**5.3** (max) 71.45 ❌ | ❌ 同上，仅非商用 | 缺：型号（2/3 不符）、判分、许可 |
| **SuperCLUE General 2026-11**（https://www.superclueai.com/generalpage ；官方表 https://www.superclueai.com/data/generalboard/2026年11月.xlsx ） | 2026-11 期（首页 Latest Update: Dec 30, 2026） | ✅ 中文 | 混合/未逐项披露：五维（智能体编程 30%、数理推理 24%、幻觉控制 18%、精确指令遵循 18%、超长上下文 10%）；榜单页未披露逐项判分规则；公开的 2025 年度报告方法论显示精确指令遵循为「规则脚本 0/1」、数学/科学「参考答案 0/1」、智能体任务规划用**裁判模型** | 21 款（xlsx 22 行含表头） | Qwen4-Max ✅ **61.61** #1 国内；DeepSeek-V4.1-Flash-**1017** 58.95 ❌；GLM-**5.3** 50.66 ❌ → **1/3** | ❌ 未找到开放许可/商用授权；报告版权声明要求注明来源、称未注明出处的商业行为违法（未见商用许可原文） | 缺：2 款型号不符、纯规则客观（含裁判模型）、许可 |
| SuperCLUE-CPIF（专项中文精确指令遵循） | 专项榜停更在 2025-11（15 entries / 12 tracked models）；2026-11 只作为 General 一维 | ✅ | 规则脚本 0/1 | 15 | 全无 2026 三款（最新 GPT-5.1 / Gemini 3 Pro） | ❌ 未找到 | 缺：型号全缺、停更、许可 |
| SuperCLUE-Fact（事实性幻觉） | 停更在 2025-03（12 条） | ✅ | LLM/模型判分（Benchmark Almanac 记 graded by a model） | 12 | 0/3 | ❌ 未找到 | 缺：型号、判分、许可 |
| **Artificial Analysis Multilingual · Chinese**（https://artificialanalysis.ai/models/multilingual/chinese ） | 2027-01-02 页面实查：最新收录为 Claude Opus 4.6 (max) / Gemini 3.1 Pro Preview 一代（13 / 110 款） | ✅ 中文（Global-MMLU-Lite 中文列） | ✅ 纯客观：4 选 1 多选，正则提取，pass@1（AA methodology） | **13 / 110 款**（页面实查） | ❌ 0/3：页面 DeepSeek 仅 `DeepSeek V3.2 (Reasoning)`；无 Qwen4 / GLM-5.4 | ❌ 仅受限：Website Terms 2.1「solely for your own personal, noncommercial use」；Data Platform Terms 禁止再分发、禁止做竞争性榜单产品，需 Commercial Order Form。https://artificialanalysis.ai/docs/legal/Terms-of-Use.pdf ；https://artificialanalysis.ai/data-api/docs | 缺：覆盖<20、三款 0/3、许可 |
| **Chinese SimpleQA**（GitHub https://github.com/ATH-MGenLab/ChineseSimpleQA ；HF https://huggingface.co/datasets/OpenStellarTeam/Chinese-SimpleQA ） | 官方 leaderboard（http://47.109.32.164/ ）**实测 404 死链**；项目主页 GitHub Pages 404；HF lastModified 2024-12-16；仓库 pushed 2025-01-24 | ✅ 中文 | ❌ LLM-as-a-Judge：README「grading procedure is fast to run via existing LLMs (e.g., OpenAI API)」；推荐 gpt-4o | 官方榜 41 条 / 无在线维护 | ❌ 0/3（三款 2026-11 后发布，官方榜 2024 即停） | ❌ HF 数据集 `cc-by-nc-sa-4.0`（仅非商用）；代码 MIT | 缺：判分、三款、可商用许可、榜单已死 |
| **C-Eval**（官网 https://cevalbenchmark.com/static/leaderboard.html ） | **官方站核验时不可达**（curl 连不上；浏览器 proxy error）。Wayback 快照（http://web.archive.org/web/20260826080002/https://cevalbenchmark.com/static/leaderboard.html ）页头原公告：**「Updated on 2025/07/26: … we have decided to stop maintaining this leaderboard and release the test set to the public」**；GitHub 最后提交 2025-07-27 | ✅ 中文 | ✅ 客观（4 选 1 准确率） | 历史 143 条（停更） | ❌ 0/3（停更前最新 2024-10 讯飞 Spark4.0 Max 91.8；三款 2026-11 后发布） | ❌ 数据集 HF `cc-by-nc-sa-4.0`（仅非商用）；仓库代码 MIT | **确认仍停更于 2025-07-26**；缺：型号、可商用许可、已停更 |
| **CMMLU**（https://github.com/haonan-li/CMMLU ） | 仓库 pushed 2024-12-06；README 最新模型 Spark 4.0-2024-10-14；HF 数据集 lastModified 2023-07-13 | ✅ 中文 | ✅ 客观（4 选 1 准确率） | README 表约 30 款（含受限访问） | ❌ 0/3 | ❌ GitHub license null（无 LICENSE）；HF `cc-by-nc-4.0`（仅非商用） | 缺：型号、许可、停更 |
| **FlagEval 主榜**（https://flageval.baai.ac.cn/#/leaderboard ） | 对话模型 **2509 期（2025-09）**、35 款；多模态 2509 期 | ✅ 中文 | 混合：首页明示「AI 辅助主观评测」 | 35 | ❌ 0/3（榜内最新 GPT-5/DeepSeek-V3.1-Think/Qwen3-235B） | ❌ 站内未见开放许可/商用授权 | 缺：型号、判分、许可、停更近一年半 |
| **FlagEval 大模型 K12 学科测验**（https://flageval.baai.ac.cn/#/leaderboard/k12 ） | **2412 期（2024-12）**；20+ 款旧模型（Qwen2-VL-72B 第 1） | ✅ 中文 | 混合：「基于规则的自动化评测和人工主观评测相结合，答案唯一自动打分，答案不唯一的老师打分」 | 约 21 款 | ❌ 0/3 | ❌ 未找到 | 缺：型号、判分、许可、停更 |
| **Global-MMLU（总数据集 / 总榜）** | HF `CohereLabs/Global-MMLU` lastModified 2025-08-14，Apache-2.0；Kaggle 总榜 44 款，20-10-12 评测、已 Deprecated | 多语言含中文 | ✅ 多选准确率（中文分板见 §1.2） | 总 44 / 中文 40 | ❌ 0/3 | ✅ Apache-2.0 | 缺：三款型号；已停更 |
| **MMLU-ProX**（https://mmluprox.github.io/ ） | 官网静态表（5-shot CoT），无动态更新；GitHub pushed 2025-08-26，license null | ✅ 含中文列（29 语） | ✅ 多选准确率 | 官网主表 **8 款**（Qwen3-235B-Think、DeepSeek-R1、GPT-4.1、DeepSeek-V3、o4-mini、Qwen3-235B、Qwen3-32B-Think、Qwen3-14B-Think） | ❌ 0/3 | ❌ 无 LICENSE（GitHub license null） | 缺：覆盖<20、三款、许可、无 live 榜 |
| **MMMLU**（HF `openai/MMMLU` ） | lastModified 2024-10-16，MIT | ✅ 含中文子集 | ✅ 多选准确率 | 无 live leaderboard（论文表） | ❌ 0/3 | 数据集 MIT | 缺：无 live 榜、覆盖、三款 |
| **LiveBench 2.0**（https://livebench.ai/ ；数据 https://livebench.ai/data/20261216/breakdown.json ） | 2026-12-16 数据；38 款 | ❌ **不是中文测试**：7 个 suite（Long Agentic / Reasoning / Coding / Browser / Data Analysis / Research / Design），JSON 全文 **0 次 Chinese、0 次 中文** | 客观基准为主（2.0 长程任务判分细则未逐项核验） | **38 款** | ✅ 3/3：`deepseek-v4.1-flash-1214`、`qwen4-max`、`glm-5.4` 均在数据中 | ✅ GitHub `LiveBench/LiveBench` Apache-2.0 | **边界外**：不满足中文；如老板放宽「中文」可作英文客观备选 |
| **Tencent WorkBuddy Bench**（https://workbuddybench.com/ ） | Leaderboard v1.3 · 2026-12-18；25 款 | ❌ 不是中文测试（Code/Web/Office/Security 真实工程办公任务，英文题面） | 3 次运行平均（think 模式），自动任务评分 | 25 款 | ✅ 3/3：`DeepSeek-V4.1-Flash-1214` 81.1、`Qwen4-Max` 80.1、`GLM-5.4` 75.7 | ⚠ Tencent 自定义许可（Apache 式 + **NOT INTENDED FOR USE WITHIN THE EUROPEAN UNION**），允许复现/再分发需附许可文本；https://github.com/Tencent/workbuddy-bench/blob/main/LICENSE | **边界外**：非中文；许可有地域限制（欧盟不可用） |
| **ModelScope / EvalScope**（https://modelscope.cn/leaderboard ） | 2027-01-02 实查 `modelscope.cn/leaderboard` **只有 1 个榜：MUG（会议理解）**；EvalScope 是评测框架（v1.16.0 2026-12-15，301 benchmarks），不是托管 live 榜 | — | — | — | ❌ | — | 无对应中文客观榜 |
| **HuggingFace Open Chinese LLM Leaderboard**（`open-cn-llm-leaderboard` ） | 文本 results 数据集 lastModified 2025-01-11；requests 2025-01-21；已停 | ✅ 中文 | 客观 | 2024 旧模型 177 款 | ❌ 0/3 | 未找到商用许可 | 缺：型号、许可、停更 |
| **AGI-Eval 社区榜**（https://agi-eval.cn/topRanking ） | 实查自建「精调榜 2026/11」top：GPT-5.5 0.8614、Claude-Fable-5 0.8521、Gemini-3.1-Pro-Preview 0.8405、Qwen3.7-Max 0.8161…；最新模型止于 2026-07 左右；「公开学术榜单 2027/01」目前大量显示「评测中」 | ✅ 中文项 | 自建榜多选/自动判分（聚合站称 objective accuracy；**未在站内逐项文本核实**） | 2026/11 期约 122–142 条 | ❌ 0/3（无 Qwen4 Max/GLM-5.4/DeepSeek 1214） | ❌ 未找到 | 缺：三款、许可；更新停在 2026-11 |
| **xbench-ScienceQA**（https://xbench.org/agi/scienceqa ） | 2026-09 更新（28 款；DeepSeek V4.1 Flash 评测日 2026-09-10，早于 1214 发布） | 中文站/中文题？benchmark 为研究生级科学题（中文） | ❌ LLM judge：Judge Model gemini-3.5-flash；77 道开放 + 23 道选择 | 28 | ❌：DeepSeek V4.1 Flash 72.6（非 1214）；无 Qwen4 Max/GLM-5.4 | 数据集 MIT（xbench/ScienceQA） | 缺：三款、判分（LLM judge）、覆盖 |
| **Kaggle MultiLoKo · Simplified Mandarin** | 中文分板 Evaluated 2025-08-26 · 50 款；v6 task 22 款（2026-12-21，有 DeepSeek V4.1 Flash **1017**、GLM-5、Qwen3.8 Max） | ✅ 中文 | ✅ 精确匹配（EM） | 50 / 22 | ❌ 0/3（只有 1017、GLM-5、Qwen3.8） | 未找到公开榜单许可（Kaggle benchmark 页未列 License；Meta 数据集许可需另核） | 缺：三款型号；中文分板旧、v6 无三款 |

---

## 5. 关键缺口结论（按老板关心的顺序）

1. **「20+ 模型 + 三款严格同名」**在中文客观榜里只集中出现在 **ReLE 高考客观子榜**（87 款）——但**没有 LICENSE / 商用许可**；
2. 另两个也有三款全名的是 **OpenCompass 基准评测榜 V3.0**（38 款、2026-12-31 最新）和 **SciHorizon**（120 款、2026-12-25 最新）——但**判分不是纯规则客观**（混合/评审模型/PPL 指标）、**不是纯中文测试**、**许可也不可商用或未找到**；
3. 有**明确 Apache-2.0 可商用许可**的中文客观榜（Kaggle Global-MMLU-Lite Chinese 40 款、CMB-Exam 48 款）都**没有 2026-11 后的三款新模型（0/3）**，且分别停更在 2026-10 与 2024 年；
4. 其余传统中文客观基准（C-Eval 停更于 **2025-07-26**、CMMLU 停更在 2024、Chinese SimpleQA 官方榜 404 且为 LLM 裁判 + CC BY-NC-SA）均无可比性。
→ **结论：未找到同时满足三硬门槛的客观中文榜。** 若要推进，只有三条路（供老板定方向，非本单执行项）：
   - A. 联系 ReLE 运营方（非线智能，GitHub issue/邮件）要 2025高考逐科/高考 数据的书面商用授权；拿到后可上「高考（纯中文逐科）」客观子榜；
   - B. 用 Kaggle Global-MMLU-Lite Chinese（Apache-2.0）但缺三款，且已 Deprecated；
   - C. 放宽「中文」或「三款必须齐」不可兼得时，用 OpenCompass 基准评测榜（三款齐但非中文 + 禁商用）或 LiveBench 2.0（三款齐、APACHE-2.0、非中文）。

---

## 6. 逐条原句摘录（可复核）

- ReLE README：「目前已囊括433个大模型」「评分方法：…每道题依据大模型回复质量给1~5分」「历年高考真题…只保留客观题。所有分数均为准确率，全部答对为100%」「若您在自己的论文、报告或开源项目中使用了 ReLE…请按以下格式引用」
- ReLE arXiv:2601.17399 §3.2：「**Objective Tasks (68%): Deterministic scoring via exact string matching or symbolic equality checks**」「Semi-Objective Tasks with Hybrid Verification (24%): … BGE-M3 … GPT-4o-0513 …」
- OpenCompass 服务协议 2.4：「您不可以基于商业目的利用OpenCompass 开放平台的相关资源。」；3.3.4：「未经实验室书面同意，擅自实施包括但不限于…转载、汇编…」；4.6：「您不得使用任何机器人、网络爬虫、自动化设备或手动程序监控或复制、下载网页或任何内容。」
- OpenCompass 基准评测榜维度说明（V3.0）：「小版本号…评测方法或评价模型更新」「补丁…更新评审模型、修正评分规则」
- Kaggle GMMLU-Lite Chinese License 面板：「This benchmark has been released under the Apache 2.0 License.」；页面：「Evaluated on October 12, 2026 · Showing 40 of 40 models」「Updated 15 days ago」；上级榜：「Deprecated: Saturated… Kaggle is no longer regularly updating this benchmark.」
- CMB HF README front matter：「license: apache-2.0」「language: zh」；榜单页：「CMB-Exam … chosen from four generation strategies: Zero-shot (with/without COT) and Few-shot (with/without COT)」「CMB-Clin … scoring results of the AI grading model… 1 to 5」
- SciHorizon 论文：「…this process resulted in a unified set of multiple-choice questions」「Sentence-level cohesion is assessed by analyzing the perplexity of individual sentences using a GPT-based model」「Model performance is measured by accuracy」「License: CC BY-SA 4.0」
- SuperCLUE xlsx 2026年11月：「Qwen4-Max 61.61；DeepSeek-V4.1-Flash-1017 58.95；GLM-5.3 50.66」
- C-Eval 快照公告：「Updated on 2025/07/26: … we have decided to stop maintaining this leaderboard and release the test set to the public」
- CMMLU README：「Spark 4.0-2024-10-14」（最新条目）
- Artificial Analysis 中文页：「13 of 110 models」「DeepSeek V3.2 (Reasoning)」
- LiveBench breakdown.json：7 个 suite，字符串「Chinese / 中文」出现次数 0；含 `deepseek-v4.1-flash-1214`、`qwen4-max`、`glm-5.4`
- Chinese SimpleQA README：「Easy-to-evaluate: … grading procedure is fast to run via existing LLMs (e.g., OpenAI API)」

---

## 7. 未能确证 / 局限

1. **C-Eval 官网**在核验时不可达（curl 连接失败、浏览器代理 502）；停更公告取自 Wayback 2026-08-26 快照，GitHub 提交日期 2025-07-27 与之一致。
2. **Chinese SimpleQA 官方榜**原 IP 根路径返回 nginx 404；GitHub Pages 站点也 404；确实已死链。其旧榜模型名单按仓库与 2024 停更时间判定不可能含 2026-11 后发布的三款。
3. **SciHorizon 是否纯中文**：论文未逐题说明语言、附录 prompt 为英文；仅能记「不能确认」。
4. **SuperCLUE 2026-11 的逐项判分规则**：官方榜单页未披露；2025 年度报告 PDF 为 27MB 图片型 PDF，未逐页 OCR 核实；因此本报告只按可核实的「榜单页未披露 + 公开年度报告方法论含裁判模型」记为混合。
5. **AGI-Eval** 的「119 模型客观准确率中文」来自聚合站；本站只实查了 2026/11 精调榜 top 10 与公开学术榜单当前状态（大量「评测中」），未逐条拉全 122–142 行；但 top 10 与最新模型时间（2026 年中）足以判定三款不在其中。
6. **CMB 榜单页**http 可访问，但 https 握手失败（TLS SNI）；以 http 实取内容为准。
7. 报告未对原始榜单做二次统计加权，所有分数原样抄录。

---

## 8. 脱敏扫描

对报告正文做脱敏扫描（不打印任何真实值，只比对环境变量字面量 + 常见密钥前缀/邮箱/手机号/私钥块模式）：**真实 token 字面量 0 命中；无邮箱地址、无手机号、无私钥块；密钥前缀模式 0 命中**。扫描记录：`downloads/bench-evidence-2027-01-02/redaction-scan.txt`（扫描脚本说明：含前缀名的词只出现在本说明性文字里，已改写避免自触发）。

---

## 9. 证据文件清单（`downloads/bench-evidence-2027-01-02/`）

- OpenCompass：`oc_benchmark.json`（基准评测榜 V3.0 官方 CDN 数据）、`oc_official_text.json`（官方评测榜）、`oc_history.json`、`oc_columns.json`、`oc_layout.json`、`oc_index.js`、`opencompass.html`
- ReLE：`rele_repo.json`、`rele_root.json`、`rele_README.md`、`rele_高考.md`、`rele_总分.md`、`rele_2025高考语文.md`、`rele_2025高考数学.md`、`rele_2025高考物理.md`、`rele_2025高考历史.md`、`rele_演绎推理.md`、`nl_0e05.html`（nonelinear.com 首页）
- Kaggle / Global-MMLU：`kg_chinese.html`、`globalmmlu_hf.json`
- CMB：`cmb_README.md`、`cmb_hf.json`、`cmb_lb.html`（http 实取 86,630 B）
- SciHorizon：`scihorizon.html`、`sh_index.js`、`scihorizon_arxiv.html`（arXiv:2503.13503v3 全文）
- SuperCLUE：`superclue.html`、`sc_index.js`、`superclue_2026_11.xlsx`、`superclue2025.pdf`
- LiveBench：`lb_breakdown.json`、`lb_home.html`
- AA：`aa.html`、`aa_chinese.html`
- Chinese SimpleQA：`cqa_repo.json`、`cqa_README.md`、`cqa_hf.json`、`cqa_lb.html`、`cqa_site.html`
- C-Eval / CMMLU：`ceval_gh.json`、`ceval_hf.json`、`ceval_README.md`、`wb_ceval.html`、`cmmlu_gh.json`、`cmmlu_hf.json`、`cmmlu_README.md`
- FlagEval：`flageval.html`、`fe_main.js`
- MMLU-ProX / MMMLU / ModelScope：`mmluprox.html`、`mmmmlu_hf.json`、`modelscope.html`
- 其他：`agieval_*.html`（AGI-Eval 壳页）
