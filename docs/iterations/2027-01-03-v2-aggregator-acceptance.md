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
