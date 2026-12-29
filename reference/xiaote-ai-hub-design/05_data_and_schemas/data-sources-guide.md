# 数据库参考指南与 Agent 采集 6 条硬约束

本文件统一整合自 `ai_model_database_sources.md`（即原始规划 `网站.txt` 中提及的 `ai_agent.md`），并与 `sources.yaml` 保持完全同步。

## 一、采集管线分层架构

```text
[P0/P1 合规商用数据源] ──► [Raw Snapshot 原始快照层 (带抓取时间与哈希)]
                                      │
                                      ▼
                     [清洗与映射层：canonical_model_id + 档位拆分]
                                      │
                                      ▼
                [8维归一化与校验层：P5-P95 缩尾 / 缺测置 null / 许可过滤]
                                      │
                                      ▼
             [发布层：model-card.json / radar-snapshot.json / changelog.json]
```

## 二、Agent 必须严格遵守的 6 条硬约束

1. **主键与档位必须拆开存储**：使用 `models.dev` 的 `canonical_model_id` 作为模型家族主键，思考档位（`none`/`low`/`medium`/`high`/`xhigh`/`max`）与快照版本必须作为独立配置行，禁止混写高配跑分与低配价格。
2. **严禁跨发布日期对比 Arena Elo**：Arena 的 Bradley-Terry 拟合锚点随时间漂移，历史上停投模型分数也曾出现约 85 分的漂移。Agent 仅可在**同一个 `leaderboard_publish_date` 快照内**横向计算排名，并保留样本票数/置信区间。
3. **OpenRouter 拉取与清洗规则**：拉取全量目录须附带 `?output_modalities=all`（默认仅返回文本模型）；解析 ID 时区分目录变体（`:free`、`:batch`）与请求时路由后缀（`:nitro`、`:floor`、`:exacto`），过滤极端哨兵价格以免最低价排序失真。
4. **严格执行商用/非商用开关**：只要环境标志 `COMMERCIAL_MODE = true`（站点存在返佣），采集与渲染管线**自动拦截 `commercial_ok: false` 数据源**（含 `BenchLM` CC BY-NC 4.0、`ModelDial` 实时状态接口及未经授权爬取的中文网页榜）。所有上站数据均需附带 `source_name`、`source_url` 与 `snapshot_date`。
5. **Artificial Analysis v2 防失效**：仅调用 `/api/v2/*`（旧版 `/api/data/v1/*` 已于 2026-12-16 返回 `410 Gone`），读取 `X-RateLimit-Remaining` 控制重试频率，遵守免费层每日 100 次上限与强制署名要求。
6. **遇缺失固定置 `null`，严禁补全猜测**：新模型在特定外部基准（如 `AI 十项全能`、`LiveBench` 或 `SWE-bench`）尚无公开成绩时，JSON 输出固定为 `null`，前台展示「暂无公开实测」。不同评测脚手架（harness）的成绩严禁画在同一根柱状图里。

## 三、核心来源速查（截至 2026-12-29 核实）

- **P0 底座**：`models.dev` (MIT)、`OpenRouter API`、`LiteLLM` 价格 JSON (~6.47 MB, MIT)、`Artificial Analysis v2` (署名回链)、`ModelDial` 公开雷达 (CC BY 4.0；不含非商用实时状态接口)。
- **P1 公开基准**：`Arena.ai` Parquet (CC BY 4.0)、`LiveBench` CSV/JSON (Apache-2.0)、`Epoch AI` ZIP/CSV (BibTeX)、`AI 十项全能 / 望月星逸` MIT（37 模型，更新至 2026-12-23，保留作者「偏娱乐测试」声明）。
- **P2 中文参考**：`AI Ping` (`aiping.cn`)、`DataLearnerAI`（2026-12-27 收录 108 家/1,242 模型）、`SuperCLUE`、`亿模亿样` (`gallery.arenaofbias.icu`) —— 人工摘录/外链引用为主。
- **P3 警示库**：`SWE-bench Verified` 官方更新停留在 `2026-02-26` 且趋近饱和；Pro 分数在不同脚手架间差距大（约 61.5% vs 89.9%），仅作带日期标注的历史参考。
